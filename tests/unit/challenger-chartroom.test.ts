import { describe, it, expect, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  formatDDM,
  escapeXml,
  computeApproachLegs,
  partitionAnchoragesByRadius,
  buildHazardCirclePolygon,
  generateApproachGpx,
  getApproachGpxFilename,
  MANDATORY_GPX_DISCLAIMER,
} from '@/lib/nautical-gpx';
import {
  PORT_PILOTAGE_DOSSIERS,
  PORT_PILOTAGE_BY_SLUG,
  getPilotageDossier,
  getPortPilotage,
  getApproachPlan,
  getPortApproach,
  getAllApproachPlans,
} from '@/data/port-pilotage';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug, Anchorage } from '@/types/ports';
import { CANONICAL_PORTS } from '@/data/ports';
import { calculateDistanceNM, calculateBearing } from '@/lib/voyage-math';
import {
  metersToFeet,
  celsiusToFahrenheit,
  degreesToCompass,
  computeBarometerTrend,
  getPortWeatherTarget,
  normalizeOpenMeteoResponses,
  createFallbackMarineWeather,
  PORT_APPROACH_TARGETS,
} from '@/lib/marine-weather';
import { GET } from '@/app/api/marine-weather/route';
import { ApproachWaypoint, PortApproachPlan } from '@/types/pilotage';

describe('Empirical Challenger: Sailor Technical Chartroom & Passage Workbench (Gate 2)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // =========================================================================
  // 1. NAUTICAL MATH & GPX 1.1 EXPORTER PROBES
  // =========================================================================
  describe('1. Nautical Math & GPX 1.1 Exporter Robustness', () => {
    describe('formatDDM — Extreme & Boundary Coordinates', () => {
      it('formats Equator and Prime Meridian (0, 0)', () => {
        const result = formatDDM(0, 0);
        expect(result).toBe("00°00.00'N, 000°00.00'E");
      });

      it('formats extreme high latitudes (North Pole: 90°N, South Pole: -90°S)', () => {
        expect(formatDDM(90, 0)).toBe("90°00.00'N, 000°00.00'E");
        expect(formatDDM(-90, 0)).toBe("90°00.00'S, 000°00.00'E");
      });

      it('formats 180° Anti-meridian (+180°E and -180°W)', () => {
        expect(formatDDM(0, 180)).toBe("00°00.00'N, 180°00.00'E");
        expect(formatDDM(0, -180)).toBe("00°00.00'N, 180°00.00'W");
      });

      it('formats antipodal coordinates with consistent hemispherics', () => {
        const ptA = formatDDM(45.5, 120.25);
        const ptB = formatDDM(-45.5, -59.75);
        expect(ptA).toBe("45°30.00'N, 120°15.00'E");
        expect(ptB).toBe("45°30.00'S, 059°45.00'W");
      });

      it('handles minute rollover boundary at 59.999999 without producing 60.00 minutes', () => {
        const rolloverLat = formatDDM(34.999999, -119.5);
        expect(rolloverLat).toBe("35°00.00'N, 119°30.00'W");
        expect(rolloverLat).not.toContain("60.00'");
      });

      it('supports varying decimal precisions (0 to 4 places)', () => {
        expect(formatDDM(22.88, -109.91, 0)).toBe("22°53'N, 109°55'W");
        expect(formatDDM(22.88, -109.91, 1)).toBe("22°52.8'N, 109°54.6'W");
        expect(formatDDM(22.88, -109.91, 3)).toBe("22°52.800'N, 109°54.600'W");
        expect(formatDDM(22.88, -109.91, 4)).toBe("22°52.8000'N, 109°54.6000'W");
      });
    });

    describe('escapeXml — Malicious Strings & XSS Injections', () => {
      it('neutralizes HTML/script injection vectors', () => {
        const malicious = '<script>alert("XSS & exploit")</script>';
        const escaped = escapeXml(malicious);
        expect(escaped).toBe('&lt;script&gt;alert(&quot;XSS &amp; exploit&quot;)&lt;/script&gt;');
        expect(escaped).not.toContain('<script>');
        expect(escaped).not.toContain('</script>');
      });

      it('neutralizes CDATA closing tag injection vectors', () => {
        const cdataPayload = ']]><script>alert(1)</script>';
        const escaped = escapeXml(cdataPayload);
        expect(escaped).toBe(']]&gt;&lt;script&gt;alert(1)&lt;/script&gt;');
      });

      it('neutralizes single and double quotes and nested entities', () => {
        const quoteBomb = `"""'''&&<<>>`;
        const escaped = escapeXml(quoteBomb);
        expect(escaped).toBe('&quot;&quot;&quot;&apos;&apos;&apos;&amp;&amp;&lt;&lt;&gt;&gt;');
      });

      it('handles null, undefined, and non-ASCII Unicode strings safely', () => {
        expect(escapeXml('')).toBe('');
        // @ts-expect-error testing runtime robustness
        expect(escapeXml(null)).toBe('');
        // @ts-expect-error testing runtime robustness
        expect(escapeXml(undefined)).toBe('');

        const unicodeNote = 'Marina d’Arechi ⚓ 25°C & 15m/s wind';
        const escapedUnicode = escapeXml(unicodeNote);
        expect(escapedUnicode).toContain('&amp;');
        expect(escapedUnicode).toContain('Marina d’Arechi ⚓');
      });
    });

    describe('computeApproachLegs — Boundary Tracks & Coincident Points', () => {
      it('returns empty array on 0 or 1 waypoint without throwing', () => {
        expect(computeApproachLegs([])).toEqual([]);
        const singleWpt: ApproachWaypoint = {
          id: 'wpt-0',
          code: 'W0',
          name: 'Solitary Point',
          lat: 10,
          lon: -80,
          role: 'landfall',
          notes: 'Alone',
        };
        expect(computeApproachLegs([singleWpt])).toEqual([]);
      });

      it('handles identical/coincident sequential waypoints without producing NaN', () => {
        const coincidentWaypoints: ApproachWaypoint[] = [
          {
            id: 'wpt-1',
            code: 'W1',
            name: 'Same Location Alpha',
            lat: 22.88,
            lon: -109.91,
            role: 'landfall',
            notes: 'Start',
          },
          {
            id: 'wpt-2',
            code: 'W2',
            name: 'Same Location Beta',
            lat: 22.88,
            lon: -109.91,
            role: 'turning',
            notes: 'Duplicate',
          },
        ];

        const legs = computeApproachLegs(coincidentWaypoints);
        expect(legs).toHaveLength(1);
        expect(legs[0].distanceNm).toBe(0);
        expect(Number.isNaN(legs[0].distanceNm)).toBe(false);
        expect(legs[0].bearingDeg).toBe(0);
        expect(Number.isNaN(legs[0].bearingDeg)).toBe(false);
        expect(legs[0].cumulativeNm).toBe(0);
      });
    });

    describe('partitionAnchoragesByRadius — Cutoff Boundaries', () => {
      const centerLat = 34.4;
      const centerLon = -119.7;

      it('includes anchorage placed at the 30.00 NM boundary in local and excludes >30 NM in enRoute', () => {
        // Precise latitude offset for <= 30.000 NM (R = 3440.065 NM)
        const dLatDeg30 = ((30.0 - 1e-6) / 3440.065) * (180 / Math.PI);
        const dLatDeg30_1 = (30.1 / 3440.065) * (180 / Math.PI);

        const testAnchorages: Anchorage[] = [
          {
            name: 'Exact 30NM Mark',
            lat: centerLat + dLatDeg30, // <= 30.00 NM north
            lon: centerLon,
            formattedCoords: '34°54.0′N, 119°42.0′W',
            depthFt: 20,
            holding: 'Sand',
            vhfChannel: '16',
            shelterQuality: 'Fair',
            cruiserLore: 'Borderline',
            vibeBadge: 'Test',
          },
          {
            name: 'Outside 30.01 NM Mark',
            lat: centerLat + dLatDeg30_1, // ~30.1 NM north
            lon: centerLon,
            formattedCoords: '34°54.0′N, 119°42.0′W',
            depthFt: 20,
            holding: 'Sand',
            vhfChannel: '16',
            shelterQuality: 'Fair',
            cruiserLore: 'Outside',
            vibeBadge: 'Test',
          },
        ];

        const { local, enRoute } = partitionAnchoragesByRadius(
          testAnchorages,
          centerLat,
          centerLon,
          30.0
        );

        expect(local.map((a) => a.name)).toContain('Exact 30NM Mark');
        expect(enRoute.map((a) => a.name)).toContain('Outside 30.01 NM Mark');
      });

      it('handles negative or zero radius safely', () => {
        const testAnchorages: Anchorage[] = [
          {
            name: 'Coincident Point',
            lat: centerLat,
            lon: centerLon,
            formattedCoords: '34°24.0′N, 119°42.0′W',
            depthFt: 20,
            holding: 'Sand',
            vhfChannel: '16',
            shelterQuality: 'Protected',
            cruiserLore: 'Zero distance',
            vibeBadge: 'Test',
          },
        ];

        // Zero radius includes point at distance 0
        const zeroRadius = partitionAnchoragesByRadius(
          testAnchorages,
          centerLat,
          centerLon,
          0
        );
        expect(zeroRadius.local).toHaveLength(1);

        // Negative radius excludes everything
        const negRadius = partitionAnchoragesByRadius(
          testAnchorages,
          centerLat,
          centerLon,
          -5
        );
        expect(negRadius.local).toHaveLength(0);
        expect(negRadius.enRoute).toHaveLength(1);
      });
    });

    describe('buildHazardCirclePolygon — Ring Closure & NaN Immunity', () => {
      it('generates closed ring for boundary steps = 3 (triangle)', () => {
        const ring = buildHazardCirclePolygon(22.88, -109.91, 1.5, 3);
        expect(ring).toHaveLength(4);
        expect(ring[0][0]).toBe(ring[3][0]);
        expect(ring[0][1]).toBe(ring[3][1]);
        for (const [lon, lat] of ring) {
          expect(Number.isNaN(lon)).toBe(false);
          expect(Number.isNaN(lat)).toBe(false);
        }
      });

      it('produces valid 2-element fallback on invalid steps (< 3) or negative radius', () => {
        const fallbackSteps = buildHazardCirclePolygon(22.88, -109.91, 2.0, 2);
        expect(fallbackSteps).toEqual([[-109.91, 22.88], [-109.91, 22.88]]);

        const fallbackRadius = buildHazardCirclePolygon(22.88, -109.91, -1.0, 16);
        expect(fallbackRadius).toEqual([[-109.91, 22.88], [-109.91, 22.88]]);
      });

      it('maintains finite, non-NaN coordinates at extreme high latitudes (89.5°N)', () => {
        const polarRing = buildHazardCirclePolygon(89.5, 0, 5, 12);
        expect(polarRing).toHaveLength(13);
        for (const [lon, lat] of polarRing) {
          expect(Number.isFinite(lon)).toBe(true);
          expect(Number.isFinite(lat)).toBe(true);
          expect(lat).toBeLessThanOrEqual(90);
          expect(lat).toBeGreaterThanOrEqual(-90);
        }
      });
    });

    describe('generateApproachGpx — Adversarial Injection & Schema Verification', () => {
      it('escapes adversarial strings in waypoint notes, hazard details, and harbor lore', () => {
        const maliciousApproach: PortApproachPlan = {
          id: 'test-adversarial',
          label: 'Exploit <script>alert(1)</script> Approach',
          subtitle: 'A & B "testing" <xml>',
          chartCenter: { lat: 20, lon: -80, zoom: 12 },
          offshoreWeatherPoint: { lat: 19.9, lon: -80.1, label: 'Weather & Wind' },
          nightEntryVerdict: 'Daylight Only',
          nightEntryNotes: 'Warning: <hazard> & "rock"',
          minApproachDepthFt: 15,
          approachWaypoints: [
            {
              id: 'adv-1',
              code: 'ADV-1',
              name: 'Waypoint <tag> & "quote"',
              lat: 20.0,
              lon: -80.0,
              role: 'landfall',
              notes: 'Check "shoal" & <depth>',
            },
          ],
          hazards: [
            {
              id: 'adv-h1',
              title: 'Reef & Bombora <Dangerous>',
              category: 'reef-shoal',
              severity: 'critical',
              lat: 20.01,
              lon: -80.01,
              radiusNm: 0.5,
              triggerCondition: 'Swell > 2m & Tide < 1m',
              detail: 'Very shallow < 3ft "danger"',
              mitigation: 'Steer clear & rely on daylight',
            },
          ],
          navaids: [
            {
              id: 'adv-n1',
              name: 'Light <Beacon> #1',
              type: 'lighthouse',
              characteristic: 'Fl(2) W 10s',
              rangeNm: 15,
              lat: 20.02,
              lon: -80.02,
              notes: 'Clear marker & signal',
            },
          ],
          bailoutHarbors: [
            {
              id: 'adv-b1',
              name: 'Refuge "Cove" <Safe>',
              lat: 20.05,
              lon: -80.05,
              distanceNm: 3.5,
              bearingDeg: 45,
              shelterFrom: 'N & NW winds',
              notes: 'Deep sand & good holding',
            },
          ],
        };

        const gpx = generateApproachGpx({
          portName: 'Test Port <Hack>',
          portSlug: 'santa-barbara',
          approach: maliciousApproach,
          localAnchorages: [],
        });

        // Verify XML header
        expect(gpx.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
        expect(gpx).toContain(MANDATORY_GPX_DISCLAIMER);

        // Verify no unescaped dangerous tags
        expect(gpx).not.toContain('<script>');
        expect(gpx).not.toContain('<tag>');
        expect(gpx).not.toContain('<hazard>');
        expect(gpx).not.toContain('<Dangerous>');

        // Verify escaped entities are present
        expect(gpx).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
        expect(gpx).toContain('Waypoint &lt;tag&gt; &amp; &quot;quote&quot;');
        expect(gpx).toContain('Reef &amp; Bombora &lt;Dangerous&gt;');
      });
    });
  });

  // =========================================================================
  // 2. PILOTAGE REGISTRY & S/V SUR LA MER DRAFT CLEARANCE
  // =========================================================================
  describe('2. Pilotage Data Integrity & Draft Clearance Probes', () => {
    const SUR_LA_MER_DRAFT_FT = 7.0; // Jeanneau 49 deep draft (2.15 m)

    it('verifies all 17 approaches guarantee >= 7.0 ft draft clearance', () => {
      const allApproaches = getAllApproachPlans();
      expect(allApproaches).toHaveLength(17);

      for (const { portSlug, approach } of allApproaches) {
        // Minimum approach depth must safely exceed vessel draft (>= 8.0 ft provides safety buffer)
        expect(
          approach.minApproachDepthFt,
          `Approach '${approach.id}' in port '${portSlug}' has min depth ${approach.minApproachDepthFt} ft which risks grounding S/V Sur La Mer (draft 7.0 ft)`
        ).toBeGreaterThanOrEqual(SUR_LA_MER_DRAFT_FT);

        // Every defined waypoint depth must be >= 7.0 ft
        for (const wpt of approach.approachWaypoints) {
          if (wpt.minDepthFt !== undefined) {
            expect(
              wpt.minDepthFt,
              `Waypoint '${wpt.code}' in '${portSlug}/${approach.id}' depth ${wpt.minDepthFt} ft is shallower than vessel draft 7.0 ft`
            ).toBeGreaterThanOrEqual(SUR_LA_MER_DRAFT_FT);
          }
        }
      }
    });

    it('verifies regional coordinate bounding boxes for all 17 approaches', () => {
      const allApproaches = getAllApproachPlans();
      for (const { portSlug, approach } of allApproaches) {
        // Chart center must be within latitude -90..90 and longitude -180..180
        expect(approach.chartCenter.lat).toBeGreaterThanOrEqual(-90);
        expect(approach.chartCenter.lat).toBeLessThanOrEqual(90);
        expect(approach.chartCenter.lon).toBeGreaterThanOrEqual(-180);
        expect(approach.chartCenter.lon).toBeLessThanOrEqual(180);

        // Offshore weather point must be 1 to 20 NM from chart center
        const weatherDist = calculateDistanceNM(
          approach.chartCenter.lat,
          approach.chartCenter.lon,
          approach.offshoreWeatherPoint.lat,
          approach.offshoreWeatherPoint.lon
        );
        expect(
          weatherDist,
          `Weather point for ${portSlug}/${approach.id} is ${weatherDist} NM from center (expected 1-20 NM)`
        ).toBeGreaterThanOrEqual(1.0);
        expect(weatherDist).toBeLessThanOrEqual(20.0);

        // Every approach waypoint must be within 35 NM of chart center
        for (const wpt of approach.approachWaypoints) {
          const wptDist = calculateDistanceNM(
            approach.chartCenter.lat,
            approach.chartCenter.lon,
            wpt.lat,
            wpt.lon
          );
          expect(
            wptDist,
            `Waypoint ${wpt.code} is ${wptDist} NM from center (expected <= 35 NM)`
          ).toBeLessThanOrEqual(35.0);
        }
      }
    });

    it('verifies dual-approach resolution for all 5 regional ports via getApproachPlan', () => {
      const dualPorts: Array<{
        slug: CanonicalPortSlug;
        primaryExpectedId: string;
        secondaryExpectedId: string;
      }> = [
        {
          slug: 'costa-rica',
          primaryExpectedId: 'golfo-dulce-golfito',
          secondaryExpectedId: 'bahia-drake',
        },
        {
          slug: 'panama-san-blas',
          primaryExpectedId: 'shelter-bay-colon',
          secondaryExpectedId: 'san-blas-porvenir',
        },
        {
          slug: 'exuma-cays',
          primaryExpectedId: 'highbourne-cut-inbound',
          secondaryExpectedId: 'warderick-staniel-corridor',
        },
        {
          slug: 'mallorca',
          primaryExpectedId: 'palma-bay-darsena',
          secondaryExpectedId: 'port-de-soller-calm',
        },
        {
          slug: 'amalfi-italy',
          primaryExpectedId: 'salerno-marina-d-arechi',
          secondaryExpectedId: 'capri-marina-grande',
        },
      ];

      for (const item of dualPorts) {
        const primary = getApproachPlan(item.slug);
        expect(primary?.id).toBe(item.primaryExpectedId);

        const secondary = getApproachPlan(item.slug, item.secondaryExpectedId);
        expect(secondary?.id).toBe(item.secondaryExpectedId);

        expect(primary?.id).not.toBe(secondary?.id);
        expect(primary?.approachWaypoints.length).toBeGreaterThanOrEqual(3);
        expect(secondary?.approachWaypoints.length).toBeGreaterThanOrEqual(3);
      }
    });
  });

  // =========================================================================
  // 3. MARINE WEATHER PROXY & SECURITY PROBES
  // =========================================================================
  describe('3. Marine Weather Proxy, Fallback & Security Probes', () => {
    describe('SSRF & Malicious Input Sanitization', () => {
      const makeReq = (query: string): NextRequest =>
        new NextRequest(`http://localhost:3000/api/marine-weather?${query}`, { method: 'GET' });

      it('rejects path traversal attempts in port slug', async () => {
        const res = await GET(makeReq('slug=../../etc/passwd'));
        expect(res.status).toBe(400);
        const json = await res.json();
        expect(json.error).toMatch(/slug/i);
      });

      it('rejects internal IP addresses (SSRF targets) in port slug', async () => {
        const res1 = await GET(makeReq('slug=127.0.0.1'));
        expect(res1.status).toBe(400);

        const res2 = await GET(makeReq('slug=http://169.254.169.254/latest/meta-data/'));
        expect(res2.status).toBe(400);
      });

      it('rejects JavaScript prototype pollution keys in port slug or approach', async () => {
        const res1 = await GET(makeReq('slug=__proto__'));
        expect(res1.status).toBe(400);

        const res2 = await GET(makeReq('slug=constructor'));
        expect(res2.status).toBe(400);

        const res3 = await GET(makeReq('slug=cabo-san-lucas&approach=__proto__'));
        expect(res3.status).toBe(400);
      });

      it('ignores arbitrary latitude/longitude query parameter injections', async () => {
        // Query attempts to force weather route to query internal coordinates (0, 0)
        global.fetch = vi.fn().mockImplementation(async (url: string) => {
          // Open-Meteo queries must strictly use the canonical coordinates, never query params
          expect(url).not.toContain('latitude=0&longitude=0');
          return new Response(JSON.stringify({ current: {}, hourly: {} }), { status: 200 });
        });

        const res = await GET(
          makeReq('slug=cabo-san-lucas&latitude=0&longitude=0&url=http://evil.com')
        );
        expect(res.status).toBe(200);
      });
    });

    describe('Upstream Fallback & Missing Wave Grid Resilience', () => {
      it('handles null wave grid responses (coastal water points) gracefully', () => {
        const result = normalizeOpenMeteoResponses({
          slug: 'panama-san-blas',
          approachId: 'shelter-bay-canal',
          pointLabel: 'Colón Seaward',
          lat: 9.42,
          lon: -79.95,
          marineJson: null, // Coastal shallow water where wave model has no cell
          forecastJson: {
            current: {
              wind_speed_10m: 14.5,
              wind_direction_10m: 45,
              wind_gusts_10m: 19.0,
              pressure_msl: 1011.5,
            },
            hourly: {
              time: ['2026-12-22T00:00', '2026-12-22T06:00'],
              wind_speed_10m: [14.5, 16.0],
              wind_direction_10m: [45, 50],
              wind_gusts_10m: [19.0, 21.0],
              pressure_msl: [1011.5, 1012.0],
            },
          },
        });

        expect(result.status).toBe('live');
        expect(result.current.windSpeedKts).toBe(14.5);
        expect(result.current.windDirectionCompass).toBe('NE');
        expect(result.current.waveHeightFt).toBeNull();
        expect(result.current.swellHeightFt).toBeNull();
      });

      it('survives rapid upstream timeout returning HTTP 200 with status: "fallback"', async () => {
        global.fetch = vi.fn().mockRejectedValue(new Error('AbortError: signal timed out'));

        const req = new NextRequest(
          'http://localhost:3000/api/marine-weather?slug=bermuda&approach=st-georges-town-cut',
          { method: 'GET' }
        );
        const res = await GET(req);
        expect(res.status).toBe(200);

        const json = await res.json();
        expect(json.status).toBe('fallback');
        expect(json.fallbackReason).toBeTruthy();
        expect(json.current.windSpeedKts).toBeNull();
        expect(json.current.waveHeightFt).toBeNull();
        expect(json.forecast72h).toEqual([]);
      });
    });
  });

  // =========================================================================
  // 4. CROSS-SYSTEM INTEGRATION: APPROACH ID SYNCHRONIZATION PROBE
  // =========================================================================
  describe('4. Cross-System Integration: Pilotage & Marine Weather Synchronicity', () => {
    it('verifies getPortWeatherTarget resolves every approach ID in the pilotage registry', () => {
      const allApproaches = getAllApproachPlans();
      const unresolved: string[] = [];

      for (const { portSlug, approach } of allApproaches) {
        const target = getPortWeatherTarget(portSlug, approach.id);
        if (!target) {
          unresolved.push(`${portSlug} -> approach '${approach.id}'`);
        }
      }

      // Crucial Cruiser Invariant: Every approach in the pilotage dossier must be recognized
      // by getPortWeatherTarget, so LiveMarineStrip does not fail with HTTP 400 when mounted
      expect(
        unresolved,
        `The following ${unresolved.length} pilotage approach IDs cannot be resolved by getPortWeatherTarget:\n${unresolved.join('\n')}`
      ).toEqual([]);
    });

    it('verifies GET /api/marine-weather returns HTTP 200 for every approach plan in the pilotage registry', async () => {
      global.fetch = vi.fn().mockImplementation(async () => {
        return new Response(
          JSON.stringify({
            current: { wind_speed_10m: 12, wave_height: 1.0 },
            hourly: { time: ['2026-12-22T00:00'] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      });

      const allApproaches = getAllApproachPlans();
      const failedRequests: Array<{ portSlug: string; approachId: string; status: number; error: string }> = [];

      for (const { portSlug, approach } of allApproaches) {
        const req = new NextRequest(
          `http://localhost:3000/api/marine-weather?slug=${portSlug}&approach=${approach.id}`,
          { method: 'GET' }
        );
        const res = await GET(req);
        if (res.status !== 200) {
          const body = await res.json();
          failedRequests.push({
            portSlug,
            approachId: approach.id,
            status: res.status,
            error: body.error,
          });
        }
      }

      expect(
        failedRequests,
        `GET /api/marine-weather returned non-200 for ${failedRequests.length} pilotage approaches:\n${JSON.stringify(failedRequests, null, 2)}`
      ).toEqual([]);
    });
  });
});
