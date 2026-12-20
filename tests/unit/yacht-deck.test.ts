import { describe, it, expect } from 'vitest';
import {
  JEANNEAU_49_SPECS,
  JEANNEAU_49_POLARS,
  DECK_COMPARTMENTS,
  SYSTEMS_CHECKLIST,
} from '@/data/yacht-specs';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  interpolatePolarSpeed,
  getPointOfSailName,
  getOptimalSailConfiguration,
  estimateDailyPassageRunNM,
  calculateVesselHeelAngle,
} from '@/lib/polar-math';
import {
  calculateProvisioningPlan,
  generateWatchSchedule,
  WATER_TANK_CAPACITY_LITERS,
  TOTAL_DIESEL_CAPACITY_LITERS,
  USABLE_DIESEL_LITERS,
} from '@/lib/provisioning-math';

describe('Jeanneau 49 Yacht Specifications & Deck Plan', () => {
  it('has valid Briand design specifications', () => {
    expect(JEANNEAU_49_SPECS.model).toContain('Jeanneau Sun Odyssey 49');
    expect(JEANNEAU_49_SPECS.designer).toBe('Philippe Briand');
    expect(JEANNEAU_49_SPECS.loaMeters).toBe(14.98);
    expect(JEANNEAU_49_SPECS.beamMeters).toBe(4.49);
    expect(JEANNEAU_49_SPECS.draftMeters).toBe(2.15);
    expect(JEANNEAU_49_SPECS.engineHorsepower).toBe(75);
    expect(JEANNEAU_49_SPECS.freshWaterCapacityLiters).toBe(700);
    expect(JEANNEAU_49_SPECS.fuelCapacityTotalLiters).toBe(360);
    expect(JEANNEAU_49_SPECS.solarCapacityWatts).toBe(800);
    expect(JEANNEAU_49_SPECS.batteryCapacityAmpHours).toBe(600);
  });

  it('contains all 7 canonical deck compartments', () => {
    expect(DECK_COMPARTMENTS.length).toBe(7);

    const ids = DECK_COMPARTMENTS.map(c => c.id);
    expect(ids).toContain('owner-suite');
    expect(ids).toContain('port-aft-cabin');
    expect(ids).toContain('starboard-aft-cabin');
    expect(ids).toContain('saloon-dinette');
    expect(ids).toContain('galley');
    expect(ids).toContain('nav-station');
    expect(ids).toContain('cockpit-transom');
  });

  it('allocates correct berth counts and dimensions', () => {
    const ownerSuite = DECK_COMPARTMENTS.find(c => c.id === 'owner-suite')!;
    expect(ownerSuite.berthCount).toBe(2);
    expect(ownerSuite.category).toBe('accommodation');
    expect(ownerSuite.features.length).toBeGreaterThanOrEqual(3);

    const portAft = DECK_COMPARTMENTS.find(c => c.id === 'port-aft-cabin')!;
    expect(portAft.berthCount).toBe(2);

    const stbdAft = DECK_COMPARTMENTS.find(c => c.id === 'starboard-aft-cabin')!;
    expect(stbdAft.berthCount).toBe(2);

    const saloon = DECK_COMPARTMENTS.find(c => c.id === 'saloon-dinette')!;
    expect(saloon.berthCount).toBe(2);

    // Operational and helm compartments have 0 sleeping berths
    const galley = DECK_COMPARTMENTS.find(c => c.id === 'galley')!;
    expect(galley.berthCount).toBe(0);

    const nav = DECK_COMPARTMENTS.find(c => c.id === 'nav-station')!;
    expect(nav.berthCount).toBe(0);

    const cockpit = DECK_COMPARTMENTS.find(c => c.id === 'cockpit-transom')!;
    expect(cockpit.berthCount).toBe(0);

    // Total berths = 8 (Owner 2 + Port 2 + Starboard 2 + Saloon 2)
    const totalBerths = DECK_COMPARTMENTS.reduce((sum, c) => sum + c.berthCount, 0);
    expect(totalBerths).toBe(8);
  });

  it('verifies systems checklist contains critical bluewater systems', () => {
    expect(SYSTEMS_CHECKLIST.length).toBeGreaterThanOrEqual(6);
    const systemIds = SYSTEMS_CHECKLIST.map(s => s.id);
    expect(systemIds).toContain('sys-sails');
    expect(systemIds).toContain('sys-engine');
    expect(systemIds).toContain('sys-water');
    expect(systemIds).toContain('sys-power');
    expect(systemIds).toContain('sys-comms');
    expect(systemIds).toContain('sys-safety');

    // Each system has spares carried
    SYSTEMS_CHECKLIST.forEach(s => {
      expect(s.sparesCarried.length).toBeGreaterThanOrEqual(3);
      expect(['nominal', 'ready', 'redundant']).toContain(s.status);
    });
  });
});

describe('Jeanneau 49 Polar Performance & VPP Math', () => {
  it('contains expected polar points of sail', () => {
    expect(JEANNEAU_49_POLARS.length).toBe(6);
    const angles = JEANNEAU_49_POLARS.map(r => r.twa);
    expect(angles).toEqual([45, 60, 90, 120, 150, 180]);
  });

  it('interpolates boat speed accurately across wind angles and speeds', () => {
    // Upwind close-hauled at 15 kts
    const speedCloseHauled = interpolatePolarSpeed(45, 15);
    expect(speedCloseHauled).toBeCloseTo(7.1, 1);

    // Beam reach at 20 kts
    const speedBeamReach = interpolatePolarSpeed(90, 20);
    expect(speedBeamReach).toBeCloseTo(8.8, 1);

    // Broad reach at 25 kts
    const speedBroadReach = interpolatePolarSpeed(120, 25);
    expect(speedBroadReach).toBeCloseTo(9.4, 1);

    // In irons (< 35°)
    expect(interpolatePolarSpeed(20, 15)).toBe(0);
  });

  it('classifies points of sail correctly', () => {
    expect(getPointOfSailName(30)).toContain('In Irons');
    expect(getPointOfSailName(45)).toBe('Close-Hauled');
    expect(getPointOfSailName(65)).toBe('Close Reach');
    expect(getPointOfSailName(90)).toBe('Beam Reach');
    expect(getPointOfSailName(125)).toBe('Broad Reach');
    expect(getPointOfSailName(155)).toBe('Deep Broad Reach');
    expect(getPointOfSailName(180)).toBe('Dead Run');
  });

  it('recommends optimal sail configurations', () => {
    const lightReacher = getOptimalSailConfiguration(90, 12);
    expect(lightReacher).toContain('Code 0');

    const heavyAir = getOptimalSailConfiguration(50, 29);
    expect(heavyAir).toContain('2nd Reef');

    const wingOnWing = getOptimalSailConfiguration(175, 16);
    expect(wingOnWing).toContain('Wing-on-Wing');
  });

  it('computes daily run and vessel heel angle', () => {
    const dailyRun = estimateDailyPassageRunNM(8.0, 0);
    expect(dailyRun).toBe(192.0); // 8 kts * 24 hrs = 192 NM

    const dailyRunWithCurrent = estimateDailyPassageRunNM(8.0, 2.5); // Gulf Stream assist
    expect(dailyRunWithCurrent).toBe(252.0); // 10.5 kts * 24 hrs = 252 NM

    const heelUpwind = calculateVesselHeelAngle(45, 20);
    expect(heelUpwind).toBeGreaterThan(10);

    const heelDeadRun = calculateVesselHeelAngle(180, 20);
    expect(heelDeadRun).toBeLessThan(5);
  });
});

describe('Provisioning & Watch-Bill Calculator', () => {
  it('calculates water autonomy and deficit/surplus accurately', () => {
    // 4 crew, 14 days, 20L/day/person, 2 hrs watermaker (120L/day)
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 14,
      dailyWaterPerPersonLiters: 20,
      watermakerHoursPerDay: 2,
    });

    expect(plan.crewCount).toBe(4);
    expect(plan.passageDays).toBe(14);
    expect(plan.totalDaysWithReserve).toBe(21); // 14 + 7 safety reserve

    // Daily crew consumption: 4 * 20 = 80 L/day
    expect(plan.water.dailyCrewConsumptionLiters).toBe(80);
    // Watermaker yields: 60 L/hr * 2 hrs = 120 L/day
    expect(plan.water.dailyWatermakerYieldLiters).toBe(120);
    // Net buffer: 120 - 80 = +40 L/day
    expect(plan.water.netDailyBufferLiters).toBe(40);
    // Tank autonomy without watermaker: 700 / 80 = 8.75 days
    expect(plan.water.waterAutonomousDays).toBeCloseTo(8.75, 2);
  });

  it('calculates diesel fuel range and motoring reserves', () => {
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 10,
    });

    expect(plan.fuel.totalCapacityLiters).toBe(TOTAL_DIESEL_CAPACITY_LITERS);
    expect(plan.fuel.usableFuelLiters).toBe(USABLE_DIESEL_LITERS);
    // Motoring range = (288 / 3.8) * 6.8 ≈ 515.4 NM
    expect(plan.fuel.motoringRangeNM).toBeCloseTo(515.4, 0);
  });

  it('calculates offshore calories for cold watchstanders', () => {
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 10,
      safetyMarginDays: 7,
      dailyCaloriesPerPerson: 3200,
    });

    // 4 crew * 3200 = 12,800 kcal/day
    expect(plan.nutrition.dailyCaloriesCrewTotal).toBe(12800);
    // Total passage calories = 12,800 * 10 = 128,000
    expect(plan.nutrition.passageCaloriesTotal).toBe(128000);
    // Total with reserve = 12,800 * 17 = 217,600
    expect(plan.nutrition.withReserveCaloriesTotal).toBe(217600);
  });

  it('generates appropriate watch rotations for 2, 3, and 4+ crew', () => {
    const watch4 = generateWatchSchedule(4);
    expect(watch4.rotationName).toContain('4-Crew Double Watch');
    expect(watch4.shifts.length).toBe(3);

    const watch3 = generateWatchSchedule(3);
    expect(watch3.rotationName).toContain('3-Crew Rolling Cycle');
    expect(watch3.shifts.length).toBe(3);

    const watch2 = generateWatchSchedule(2);
    expect(watch2.rotationName).toContain('2-Crew Traditional Watch');
    expect(watch2.shifts.length).toBe(2);
  });
});

describe('Bluewater Playbooks Structure & Content', () => {
  it('contains the 5 canonical playbooks', () => {
    expect(BLUEWATER_PLAYBOOKS.length).toBe(5);

    const playbookIds = BLUEWATER_PLAYBOOKS.map(p => p.id);
    expect(playbookIds).toContain('hurricane-avoidance');
    expect(playbookIds).toContain('panama-canal');
    expect(playbookIds).toContain('iberian-orca');
    expect(playbookIds).toContain('customs-schengen');
    expect(playbookIds).toContain('family-guest-guide');
  });

  it('verifies each playbook contains actionable steps, FAQs and pro tips', () => {
    BLUEWATER_PLAYBOOKS.forEach(pb => {
      expect(pb.title).toBeTruthy();
      expect(pb.summary).toBeTruthy();
      expect(pb.stepsOrRules.length).toBeGreaterThanOrEqual(4);
      expect(pb.proTips.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('confirms orca playbook enforces 20m depth contour and shutdown protocol', () => {
    const orcaPlaybook = BLUEWATER_PLAYBOOKS.find(p => p.id === 'iberian-orca')!;
    const allText = JSON.stringify(orcaPlaybook);
    expect(allText).toContain('20-Meter Depth Contour');
    expect(allText).toContain('Disengage autopilot');
    expect(allText).toContain('Tarifa Traffic');
  });

  it('confirms customs playbook details Schengen 90-day clock and Gibraltar exemption', () => {
    const customsPlaybook = BLUEWATER_PLAYBOOKS.find(p => p.id === 'customs-schengen')!;
    const allText = JSON.stringify(customsPlaybook);
    expect(allText).toContain('Horta');
    expect(allText).toContain('Schengen');
    expect(allText).toContain('Gibraltar is non-Schengen');
  });
});
