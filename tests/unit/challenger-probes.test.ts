import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/rsvp/route';
import { GET } from '@/app/api/roster/route';
import {
  normalizeTwa,
  getPointOfSailName,
  interpolatePolarSpeed,
  getOptimalSailConfiguration,
  calculateVesselHeelAngle,
  estimateDailyPassageRunNM,
} from '@/lib/polar-math';
import {
  calculateProvisioningPlan,
  generateWatchSchedule,
  WATER_TANK_CAPACITY_LITERS,
  TOTAL_DIESEL_CAPACITY_LITERS,
  USABLE_DIESEL_LITERS,
} from '@/lib/provisioning-math';
import { CANONICAL_PORTS } from '@/data/ports';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';
import {
  LAT_MIN,
  LAT_MAX,
  LON_MIN,
  LON_MAX,
  TOTAL_VOYAGE_NM,
} from '@/lib/voyage-math';
import { RosterListResponse, RsvpSubmissionResponse } from '@/types/rsvp';

describe('Teamwork Challenger Gate 2: Empirical Boundary & Stress Probes', () => {
  beforeEach(() => {
    if (globalThis.__surLaMerRosterStore) {
      globalThis.__surLaMerRosterStore = [];
    }
    if (globalThis.__surLaMerRateLimits) {
      globalThis.__surLaMerRateLimits.clear();
    }
  });

  const createRsvpRequest = (body: unknown, ip = '10.88.0.1'): NextRequest => {
    return new NextRequest('http://localhost:3000/api/rsvp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': ip,
      },
      body: JSON.stringify(body),
    });
  };

  // =========================================================================
  // 1. MATH EDGE CASES & BOUNDARIES
  // =========================================================================
  describe('1. Math Edge Cases: Polar & Aerodynamic Boundaries', () => {
    describe('Boundary Wind Angles (0°, 40°, 180°, 360°, negatives, multi-rotations)', () => {
      it('verifies angle normalization on exact cardinal and multi-rotation boundaries', () => {
        expect(normalizeTwa(0)).toBe(0);
        expect(normalizeTwa(360)).toBe(0);
        expect(normalizeTwa(-360)).toBe(0);
        expect(normalizeTwa(720)).toBe(0);

        expect(normalizeTwa(40)).toBe(40);
        expect(normalizeTwa(-40)).toBe(40);
        expect(normalizeTwa(320)).toBe(40); // 360 - 320 = 40
        expect(normalizeTwa(400)).toBe(40); // 400 % 360 = 40

        expect(normalizeTwa(180)).toBe(180);
        expect(normalizeTwa(-180)).toBe(180);
        expect(normalizeTwa(540)).toBe(180); // 540 % 360 = 180
      });

      it('classifies point of sail on tight angular boundaries', () => {
        expect(getPointOfSailName(0)).toBe('In Irons (No-Go Zone)');
        expect(getPointOfSailName(34.9)).toBe('In Irons (No-Go Zone)');
        expect(getPointOfSailName(37.9)).toBe('In Irons (No-Go Zone)');
        expect(getPointOfSailName(38)).toBe('Close-Hauled');
        expect(getPointOfSailName(40)).toBe('Close-Hauled');
        expect(getPointOfSailName(52)).toBe('Close-Hauled');
        expect(getPointOfSailName(52.1)).toBe('Close Reach');
        expect(getPointOfSailName(75)).toBe('Close Reach');
        expect(getPointOfSailName(75.1)).toBe('Beam Reach');
        expect(getPointOfSailName(105)).toBe('Beam Reach');
        expect(getPointOfSailName(105.1)).toBe('Broad Reach');
        expect(getPointOfSailName(135)).toBe('Broad Reach');
        expect(getPointOfSailName(135.1)).toBe('Deep Broad Reach');
        expect(getPointOfSailName(165)).toBe('Deep Broad Reach');
        expect(getPointOfSailName(165.1)).toBe('Dead Run');
        expect(getPointOfSailName(180)).toBe('Dead Run');
        expect(getPointOfSailName(360)).toBe('In Irons (No-Go Zone)');
      });

      it('verifies polar speeds at angle boundaries: 0°, 40°, 180°, 360°', () => {
        // At 0° (In Irons): Boat speed must be 0 regardless of wind speed
        for (const tws of [5, 10, 15, 20, 25, 40]) {
          expect(interpolatePolarSpeed(0, tws)).toBe(0);
          expect(interpolatePolarSpeed(360, tws)).toBe(0);
          expect(interpolatePolarSpeed(-360, tws)).toBe(0);
        }

        // At 40°: In the ramp zone (35° to 45°); must be non-zero and lower than 45°
        const speed40_tws15 = interpolatePolarSpeed(40, 15);
        const speed45_tws15 = interpolatePolarSpeed(45, 15);
        expect(speed40_tws15).toBeGreaterThan(0);
        expect(speed40_tws15).toBeLessThan(speed45_tws15);
        // Ramp fraction at 40° is (40-35)/(45-35) = 0.5
        expect(speed40_tws15).toBeCloseTo(speed45_tws15 * 0.5, 1);

        // At 180°: Dead run exact matrix points
        expect(interpolatePolarSpeed(180, 10)).toBeCloseTo(5.0, 1);
        expect(interpolatePolarSpeed(180, 15)).toBeCloseTo(6.5, 1);
        expect(interpolatePolarSpeed(180, 20)).toBeCloseTo(7.6, 1);
        expect(interpolatePolarSpeed(180, 25)).toBeCloseTo(8.3, 1);
      });
    });

    describe('Extreme Wind Speeds (0 kt, 60 kts, negative wind)', () => {
      it('handles 0 kt and negative wind speeds gracefully', () => {
        expect(interpolatePolarSpeed(90, 0)).toBe(0);
        expect(interpolatePolarSpeed(120, -10)).toBe(0);
        expect(interpolatePolarSpeed(180, 0)).toBe(0);

        expect(calculateVesselHeelAngle(45, 0)).toBe(0);
        expect(calculateVesselHeelAngle(90, -5)).toBe(0);
      });

      it('handles extreme gale/storm wind speeds (60 kts) with safe plateau / reefing factors', () => {
        // In 60 kt wind, boat speed must remain bounded and non-negative
        const upwindSpeed60 = interpolatePolarSpeed(45, 60);
        const beamSpeed60 = interpolatePolarSpeed(90, 60);
        const downwindSpeed60 = interpolatePolarSpeed(150, 60);

        expect(upwindSpeed60).toBeGreaterThan(0);
        expect(upwindSpeed60).toBeLessThanOrEqual(12); // physically realistic for J49
        expect(beamSpeed60).toBeGreaterThan(0);
        expect(beamSpeed60).toBeLessThanOrEqual(14);
        expect(downwindSpeed60).toBeGreaterThan(0);
        expect(downwindSpeed60).toBeLessThanOrEqual(14);

        // Optimal sail config in storm conditions (60 kts) suggests heavy air mode
        const sailStorm = getOptimalSailConfiguration(90, 60);
        expect(sailStorm).toContain('2nd Reef');
        expect(sailStorm).toContain('Heavy Air Mode');

        // Heel angle must clamp at maximum safe heel (32 degrees)
        const heelAngle60 = calculateVesselHeelAngle(45, 60);
        expect(heelAngle60).toBe(32);
      });

      it('handles adverse current exceeding boat speed in day run calculations', () => {
        // When adverse current (-8 kts) exceeds boat speed (6 kts), SOG clamps to 0
        const runAdverse = estimateDailyPassageRunNM(6.0, -8.0);
        expect(runAdverse).toBe(0.0);

        // Favorable current (8 kts boat + 2.5 kts Gulf Stream = 10.5 kts SOG)
        const runFavorable = estimateDailyPassageRunNM(8.0, 2.5);
        expect(runFavorable).toBe(252.0); // 10.5 * 24
      });
    });

    describe('Provisioning Limits: 1 Person vs 8 People & 1 Day vs 60 Days', () => {
      it('calculates solo short hop boundary (1 person, 1 day)', () => {
        const plan = calculateProvisioningPlan({
          crewCount: 1,
          passageDays: 1,
        });

        expect(plan.crewCount).toBe(1);
        expect(plan.passageDays).toBe(1);
        // Default 7 safety margin days -> total 8 days
        expect(plan.totalDaysWithReserve).toBe(8);

        // Water: 1 person * 20 L/day = 20 L/day; 8 days = 160 L total
        expect(plan.water.dailyCrewConsumptionLiters).toBe(20);
        expect(plan.water.totalPassageWaterNeededLiters).toBe(160);
        // Rainman watermaker produces 120 L/day -> net buffer = +100 L/day
        expect(plan.water.netDailyBufferLiters).toBe(100);
        // Autonomy from 700L tank alone = 700 / 20 = 35 days
        expect(plan.water.waterAutonomousDays).toBe(35);

        // Calories: 1 person * 3200 kcal/day * 8 days = 25,600 kcal
        expect(plan.nutrition.dailyCaloriesCrewTotal).toBe(3200);
        expect(plan.nutrition.withReserveCaloriesTotal).toBe(25600);

        // Watch schedule for solo/double crew
        expect(plan.watchSchedule.rotationName).toContain('2-Crew Traditional Watch');
      });

      it('calculates full expedition maximum capacity (8 people, 60 days)', () => {
        const plan = calculateProvisioningPlan({
          crewCount: 8,
          passageDays: 60,
        });

        expect(plan.crewCount).toBe(8);
        expect(plan.passageDays).toBe(60);
        // 60 days + 7 safety days = 67 days
        expect(plan.totalDaysWithReserve).toBe(67);

        // Water: 8 people * 20 L/day = 160 L/day; 67 days = 10,720 L total
        expect(plan.water.dailyCrewConsumptionLiters).toBe(160);
        expect(plan.water.totalPassageWaterNeededLiters).toBe(10720);
        // Watermaker yield = 120 L/day -> deficit of -40 L/day against tank buffer
        expect(plan.water.netDailyBufferLiters).toBe(-40);
        // Autonomy from 700L tank alone = 700 / 160 = 4.38 days
        expect(plan.water.waterAutonomousDays).toBeCloseTo(4.38, 2);

        // Nutrition: 8 * 3200 = 25,600 kcal/day; * 67 days = 1,715,200 kcal
        expect(plan.nutrition.dailyCaloriesCrewTotal).toBe(25600);
        expect(plan.nutrition.withReserveCaloriesTotal).toBe(1715200);
        // Dry goods: 67 * 8 * 0.85 = 455.6 kg
        expect(plan.nutrition.dryGoodsKgEstimate).toBe(455.6);
        // Protein meals: 67 * 8 * 3 = 1608 servings
        expect(plan.nutrition.proteinServingsTotal).toBe(1608);

        // Watch schedule for 8 crew uses 4-Crew Double Watch
        expect(plan.watchSchedule.rotationName).toContain('4-Crew Double Watch');
      });

      it('strictly clamps out-of-range inputs (crewCount <= 0, > 8, negative passageDays)', () => {
        // Crew clamped to [1, 8]
        const planMinCrew = calculateProvisioningPlan({ crewCount: 0, passageDays: 5 });
        expect(planMinCrew.crewCount).toBe(1);

        const planNegCrew = calculateProvisioningPlan({ crewCount: -5, passageDays: 5 });
        expect(planNegCrew.crewCount).toBe(1);

        const planMaxCrew = calculateProvisioningPlan({ crewCount: 20, passageDays: 5 });
        expect(planMaxCrew.crewCount).toBe(8);

        // Passage days clamped to >= 1
        const planZeroDays = calculateProvisioningPlan({ crewCount: 4, passageDays: 0 });
        expect(planZeroDays.passageDays).toBe(1);

        const planNegDays = calculateProvisioningPlan({ crewCount: 4, passageDays: -10 });
        expect(planNegDays.passageDays).toBe(1);

        // Planned fuel burn never exceeds usable diesel (288 L)
        const planHighMotor = calculateProvisioningPlan({
          crewCount: 4,
          passageDays: 60,
          motoringPercentage: 100, // 100% of 60 days
        });
        expect(planHighMotor.fuel.plannedFuelBurnLiters).toBe(USABLE_DIESEL_LITERS);
        expect(planHighMotor.fuel.remainingReserveLiters).toBe(0);
      });
    });
  });

  // =========================================================================
  // 2. API STRESS & SECURITY PROBES
  // =========================================================================
  describe('2. API Stress & Security: Honeypot, Injection, Extreme Length & Concurrency', () => {
    describe('Honeypot Anti-Spam Variants', () => {
      it('silently drops honeypot spam with 200 OK without adding to roster', async () => {
        const honeypotPayloads = [
          'https://spam-domain.biz',
          '<script>alert("xss")</script>',
          '1234567890',
          'random_string_bot_marker',
        ];

        for (const hp of honeypotPayloads) {
          const body = {
            displayName: 'Spammer Bot',
            email: 'bot@spam.com',
            participationType: 'sail_leg',
            portSlugs: ['santa-barbara'],
            partySize: 1,
            website: hp,
          };

          const req = createRsvpRequest(body, `192.168.10.${Math.floor(Math.random() * 200)}`);
          const res = await POST(req);

          expect(res.status).toBe(200);
          const json = (await res.json()) as RsvpSubmissionResponse;
          expect(json.success).toBe(true);
          expect(json.entry).toBeUndefined(); // no entry returned
        }
      });

      it('rejects honeypot containing whitespace-only string via Zod schema (400 Bad Request)', async () => {
        const body = {
          displayName: 'Whitespace Bot',
          email: 'ws@bot.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
          website: '   ', // whitespace only fails rawWebsite.trim().length > 0 but fails zod max(0)
        };

        const req = createRsvpRequest(body, '10.99.1.5');
        const res = await POST(req);
        expect(res.status).toBe(400);
      });
    });

    describe('SQL Injection Payloads', () => {
      it('safely handles SQL injection strings in text fields as literal text without execution', async () => {
        const sqlPayloads = [
          "Robert'); DROP TABLE roster_entries;--",
          "' OR '1'='1",
          "' UNION SELECT * FROM rsvp_contacts--",
          "admin'--",
          "'; EXEC xp_cmdshell('dir');--",
        ];

        for (let i = 0; i < sqlPayloads.length; i++) {
          const sql = sqlPayloads[i];
          const body = {
            displayName: `Sailor ${sql.substring(0, 45)}`, // ensure length <= 60
            email: `sqli_test_${i}@domain.org`,
            participationType: 'both',
            portSlugs: ['cabo-san-lucas'],
            partySize: 2,
            hypeNote: `Hype: ${sql.substring(0, 100)}`,
            privateNotes: `Private: ${sql.substring(0, 200)}`,
          };

          const req = createRsvpRequest(body, `10.77.${i}.1`);
          const res = await POST(req);

          // Should successfully store as safe literal string without error
          expect(res.status).toBe(201);
          const json = (await res.json()) as RsvpSubmissionResponse;
          expect(json.success).toBe(true);
          expect(json.entry?.display_name).toContain('Sailor');
        }
      });

      it('rejects SQL injection attempts in email, portSlugs, and partySize', async () => {
        // SQL injection in email
        const badEmailReq = createRsvpRequest({
          displayName: 'Test Sailor',
          email: "admin' OR 1=1--@domain.com",
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
        }, '10.77.99.1');
        const resEmail = await POST(badEmailReq);
        expect(resEmail.status).toBe(400);

        // SQL injection in portSlugs
        const badPortReq = createRsvpRequest({
          displayName: 'Test Sailor',
          email: 'valid@domain.com',
          participationType: 'sail_leg',
          portSlugs: ["'; DROP TABLE roster_entries; --"],
          partySize: 1,
        }, '10.77.99.2');
        const resPort = await POST(badPortReq);
        expect(resPort.status).toBe(400);

        // SQL injection in partySize
        const badPartyReq = createRsvpRequest({
          displayName: 'Test Sailor',
          email: 'valid@domain.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: "1; DROP TABLE roster_entries;",
        }, '10.77.99.3');
        const resParty = await POST(badPartyReq);
        expect(resParty.status).toBe(400);
      });
    });

    describe('Extreme Character Length Submissions', () => {
      it('enforces displayName length bounds: min 2, max 60', async () => {
        // 1 char -> reject (min 2)
        const resShort = await POST(createRsvpRequest({
          displayName: 'A',
          email: 'a@test.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
        }, '10.55.1.1'));
        expect(resShort.status).toBe(400);

        // Exactly 60 chars -> accept
        const name60 = 'A'.repeat(60);
        const res60 = await POST(createRsvpRequest({
          displayName: name60,
          email: 'valid60@test.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
        }, '10.55.1.2'));
        expect(res60.status).toBe(201);

        // 61 chars -> reject
        const name61 = 'A'.repeat(61);
        const res61 = await POST(createRsvpRequest({
          displayName: name61,
          email: 'valid61@test.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
        }, '10.55.1.3'));
        expect(res61.status).toBe(400);

        // 10,000 chars -> reject
        const name10k = 'A'.repeat(10000);
        const res10k = await POST(createRsvpRequest({
          displayName: name10k,
          email: 'valid10k@test.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
        }, '10.55.1.4'));
        expect(res10k.status).toBe(400);
      });

      it('enforces email length bound: max 100', async () => {
        // 101 char email -> reject
        const localPart = 'a'.repeat(90);
        const email101 = `${localPart}@test101.com`; // > 100 chars
        const resEmailLong = await POST(createRsvpRequest({
          displayName: 'Long Email Sailor',
          email: email101,
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
        }, '10.55.2.1'));
        expect(resEmailLong.status).toBe(400);
      });

      it('enforces phone length bound: max 30', async () => {
        // 30 char phone -> accept
        const phone30 = '+1' + '0'.repeat(28);
        const resPhone30 = await POST(createRsvpRequest({
          displayName: 'Phone Sailor',
          email: 'phone30@test.com',
          phone: phone30,
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
        }, '10.55.3.1'));
        expect(resPhone30.status).toBe(201);

        // 31 char phone -> reject
        const phone31 = '+1' + '0'.repeat(29);
        const resPhone31 = await POST(createRsvpRequest({
          displayName: 'Phone Sailor 2',
          email: 'phone31@test.com',
          phone: phone31,
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
        }, '10.55.3.2'));
        expect(resPhone31.status).toBe(400);
      });

      it('enforces hypeNote (max 280) and privateNotes (max 500) boundaries', async () => {
        // hypeNote: 280 -> 201; 281 -> 400
        const hype280 = 'H'.repeat(280);
        const resHype280 = await POST(createRsvpRequest({
          displayName: 'Hype Sailor',
          email: 'hype280@test.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
          hypeNote: hype280,
        }, '10.55.4.1'));
        expect(resHype280.status).toBe(201);

        const hype281 = 'H'.repeat(281);
        const resHype281 = await POST(createRsvpRequest({
          displayName: 'Hype Sailor 2',
          email: 'hype281@test.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
          hypeNote: hype281,
        }, '10.55.4.2'));
        expect(resHype281.status).toBe(400);

        // privateNotes: 500 -> 201; 501 -> 400
        const notes500 = 'P'.repeat(500);
        const resNotes500 = await POST(createRsvpRequest({
          displayName: 'Notes Sailor',
          email: 'notes500@test.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
          privateNotes: notes500,
        }, '10.55.4.3'));
        expect(resNotes500.status).toBe(201);

        const notes501 = 'P'.repeat(501);
        const resNotes501 = await POST(createRsvpRequest({
          displayName: 'Notes Sailor 2',
          email: 'notes501@test.com',
          participationType: 'sail_leg',
          portSlugs: ['santa-barbara'],
          partySize: 1,
          privateNotes: notes501,
        }, '10.55.4.4'));
        expect(resNotes501.status).toBe(400);
      });
    });

    describe('Rapid Concurrent Requests to Rate Limiter', () => {
      it('precisely limits concurrent bursts: exactly 5 succeed (201) and 15 are blocked (429)', async () => {
        const testIp = '198.51.100.42';
        const totalConcurrentRequests = 20;

        const requestPromises = Array.from({ length: totalConcurrentRequests }, (_, i) => {
          const req = createRsvpRequest({
            displayName: `Concurrent Sailor ${i}`,
            email: `concurrent_${i}@voyage.org`,
            participationType: 'both',
            portSlugs: ['santa-barbara'],
            partySize: 1,
          }, testIp);

          return POST(req);
        });

        const responses = await Promise.all(requestPromises);

        const statusCounts = responses.reduce((acc, res) => {
          acc[res.status] = (acc[res.status] || 0) + 1;
          return acc;
        }, {} as Record<number, number>);

        // Exactly 5 should be 201 Created
        expect(statusCounts[201]).toBe(5);
        // Exactly 15 should be 429 Too Many Requests
        expect(statusCounts[429]).toBe(15);

        // Requests from a completely independent IP are NOT blocked by the first IP's rate limit
        const independentIpReq = createRsvpRequest({
          displayName: 'Independent Sailor',
          email: 'independent@voyage.org',
          participationType: 'sail_leg',
          portSlugs: ['bermuda'],
          partySize: 2,
        }, '198.51.100.99');

        const independentRes = await POST(independentIpReq);
        expect(independentRes.status).toBe(201);
      });
    });
  });

  // =========================================================================
  // 3. ROUTE INTEGRITY PROBES
  // =========================================================================
  describe('3. Route Integrity: 12 Canonical Ports Completeness & Geometry', () => {
    it('verifies all 12 ports have complete schema fields and match canonical slugs', () => {
      expect(CANONICAL_PORTS).toHaveLength(12);

      CANONICAL_PORTS.forEach((port, index) => {
        expect(port.id).toBe(index);
        expect(port.slug).toBe(CANONICAL_PORT_SLUGS[index]);
        expect(port.orderNumber).toBe(String(index + 1).padStart(2, '0'));

        // Text fields
        expect(port.shortName.trim().length).toBeGreaterThan(0);
        expect(port.name.trim().length).toBeGreaterThan(0);
        expect(port.region.trim().length).toBeGreaterThan(0);
        expect(port.arrivalWindow.trim().length).toBeGreaterThan(0);
        expect(port.tagline.trim().length).toBeGreaterThan(0);
        expect(port.whyRegretMissing.trim().length).toBeGreaterThan(0);
        expect(port.signatureDrink.trim().length).toBeGreaterThan(0);

        // Numeric fields
        expect(port.cumNM).toBeGreaterThanOrEqual(0);
        expect(port.passageDays).toBeGreaterThanOrEqual(0);
        expect(port.hurricaneRiskPct).toBeGreaterThanOrEqual(0);
        expect(port.peakDangerPct).toBeGreaterThanOrEqual(0);
        expect(port.funIndex).toBeGreaterThanOrEqual(80);
        expect(port.funIndex).toBeLessThanOrEqual(100);

        // Palette
        expect(port.palette.primary).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(port.palette.secondary).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(port.palette.accent).toMatch(/^#[0-9a-fA-F]{6}$/);
      });
    });

    it('verifies all coordinates for ports and anchorages are strictly within Mercator canvas bounds', () => {
      CANONICAL_PORTS.forEach((port) => {
        // Port coordinates
        expect(port.coordinates.lat).toBeGreaterThanOrEqual(LAT_MIN);
        expect(port.coordinates.lat).toBeLessThanOrEqual(LAT_MAX);
        expect(port.coordinates.lon).toBeGreaterThanOrEqual(LON_MIN);
        expect(port.coordinates.lon).toBeLessThanOrEqual(LON_MAX);

        // Anchorages: at least 3 per port
        expect(port.anchorages.length).toBeGreaterThanOrEqual(3);
        port.anchorages.forEach((anchorage) => {
          expect(anchorage.name.trim().length).toBeGreaterThan(0);
          expect(anchorage.depthFt).toBeGreaterThan(0);
          expect(anchorage.holding.trim().length).toBeGreaterThan(0);
          expect(anchorage.shelterQuality.trim().length).toBeGreaterThan(0);
          expect(anchorage.vhfChannel.trim().length).toBeGreaterThan(0);
          expect(anchorage.cruiserLore.trim().length).toBeGreaterThan(0);
          expect(anchorage.vibeBadge.trim().length).toBeGreaterThan(0);

          expect(anchorage.lat).toBeGreaterThanOrEqual(LAT_MIN);
          expect(anchorage.lat).toBeLessThanOrEqual(LAT_MAX);
          expect(anchorage.lon).toBeGreaterThanOrEqual(LON_MIN);
          expect(anchorage.lon).toBeLessThanOrEqual(LON_MAX);
        });
      });
    });

    it('verifies all ports have complete sailor dossiers, seasonal events, and family guides', () => {
      CANONICAL_PORTS.forEach((port) => {
        // Sailor dossier
        const sd = port.sailorDossier;
        expect(sd.polarTwa).toBeGreaterThanOrEqual(40);
        expect(sd.polarTwa).toBeLessThanOrEqual(180);
        expect(sd.sailRecommendation.trim().length).toBeGreaterThan(0);
        expect(sd.prevailingWind.trim().length).toBeGreaterThan(0);
        expect(sd.seaState.trim().length).toBeGreaterThan(0);
        expect(sd.hazards.length).toBeGreaterThanOrEqual(1);
        expect(sd.customsClearance.trim().length).toBeGreaterThan(0);
        expect(sd.fuelWaterChandlery.trim().length).toBeGreaterThan(0);
        expect(sd.skipperProTip.trim().length).toBeGreaterThan(0);

        // Seasonal events
        expect(port.seasonalEvents.length).toBeGreaterThanOrEqual(1);
        port.seasonalEvents.forEach((ev) => {
          expect(ev.name.trim().length).toBeGreaterThan(0);
          expect(ev.dateRange.trim().length).toBeGreaterThan(0);
          expect(ev.description.trim().length).toBeGreaterThan(0);
          expect(ev.category.trim().length).toBeGreaterThan(0);
        });

        // Family guide & lodging
        const fg = port.familyGuide;
        expect(fg.nearestAirport.trim().length).toBeGreaterThan(0);
        expect(fg.flightTimeFromCa.trim().length).toBeGreaterThan(0);
        expect(fg.airportTransfer.trim().length).toBeGreaterThan(0);
        expect(fg.signatureDrink.trim().length).toBeGreaterThan(0);
        expect(fg.signatureDish.trim().length).toBeGreaterThan(0);
        expect(fg.estDailyBudgetUsd).toBeGreaterThan(0);

        expect(fg.lodging.length).toBeGreaterThanOrEqual(2);
        fg.lodging.forEach((lodge) => {
          expect(lodge.name.trim().length).toBeGreaterThan(0);
          expect(lodge.distanceToBoat.trim().length).toBeGreaterThan(0);
          expect(lodge.description.trim().length).toBeGreaterThan(0);
          expect(['$', '$$', '$$$', '$$$$']).toContain(lodge.priceTier);
          if (lodge.bookingUrl) {
            expect(lodge.bookingUrl).toMatch(/^https:\/\//);
          }
        });

        expect(fg.adventures.length).toBeGreaterThanOrEqual(2);
        fg.adventures.forEach((adv) => {
          expect(adv.title.trim().length).toBeGreaterThan(0);
          expect(adv.desc.trim().length).toBeGreaterThan(0);
          expect(adv.icon.trim().length).toBeGreaterThan(0);
          expect(adv.tag.trim().length).toBeGreaterThan(0);
        });
      });
    });

    it('verifies unbroken route progression from Santa Barbara (0 NM) to Italy (9,350 NM)', () => {
      expect(CANONICAL_PORTS[0].slug).toBe('santa-barbara');
      expect(CANONICAL_PORTS[0].cumNM).toBe(0);

      expect(CANONICAL_PORTS[11].slug).toBe('amalfi-italy');
      expect(CANONICAL_PORTS[11].cumNM).toBe(TOTAL_VOYAGE_NM);

      let runningNM = 0;
      CANONICAL_PORTS.forEach((port) => {
        runningNM += port.legNM;
        expect(port.cumNM).toBe(runningNM);
      });
      expect(runningNM).toBe(9350);
    });
  });
});
