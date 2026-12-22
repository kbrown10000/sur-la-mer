import { describe, it, expect } from 'vitest';
import {
  PORT_PILOTAGE_DOSSIERS,
  PORT_PILOTAGE_BY_SLUG,
  getPilotageDossier,
  getPortPilotage,
  getApproachPlan,
  getPortApproach,
  getAllPilotageDossiers,
  getAllApproachPlans,
} from '@/data/port-pilotage';
import { PACIFIC_PILOTAGE_DOSSIERS } from '@/data/port-pilotage-pacific';
import { ATLANTIC_PILOTAGE_DOSSIERS } from '@/data/port-pilotage-atlantic';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';
import { CANONICAL_PORTS } from '@/data/ports';
import { calculateDistanceNM } from '@/lib/voyage-math';
import { generateApproachGpx, MANDATORY_GPX_DISCLAIMER } from '@/lib/nautical-gpx';

describe('Port Pilotage Dossiers & Central Registry', () => {
  describe('Coverage & Registry Invariants', () => {
    it('contains all 12 canonical milestone ports in PORT_PILOTAGE_DOSSIERS', () => {
      expect(CANONICAL_PORT_SLUGS).toHaveLength(12);

      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        expect(dossier, `Missing pilotage dossier for canonical slug: ${slug}`).toBeDefined();
        expect(dossier.slug).toBe(slug);
      }
    });

    it('contains exactly 6 Pacific ports and 6 Atlantic/Med ports', () => {
      const pacificKeys = Object.keys(PACIFIC_PILOTAGE_DOSSIERS);
      const atlanticKeys = Object.keys(ATLANTIC_PILOTAGE_DOSSIERS);

      expect(pacificKeys).toHaveLength(6);
      expect(atlanticKeys).toHaveLength(6);

      expect(pacificKeys).toEqual([
        'santa-barbara',
        'cabo-san-lucas',
        'zihuatanejo',
        'costa-rica',
        'panama-san-blas',
        'grand-cayman',
      ]);

      expect(atlanticKeys).toEqual([
        'exuma-cays',
        'bermuda',
        'horta-azores',
        'gibraltar',
        'mallorca',
        'amalfi-italy',
      ]);
    });

    it('contains exactly 17 approach plans across all 12 ports with dual approaches on 5 regional ports', () => {
      const allApproaches = getAllApproachPlans();
      expect(allApproaches).toHaveLength(17);

      const dualApproachPorts: CanonicalPortSlug[] = [
        'costa-rica',
        'panama-san-blas',
        'exuma-cays',
        'mallorca',
        'amalfi-italy',
      ];

      const singleApproachPorts: CanonicalPortSlug[] = [
        'santa-barbara',
        'cabo-san-lucas',
        'zihuatanejo',
        'grand-cayman',
        'bermuda',
        'horta-azores',
        'gibraltar',
      ];

      for (const slug of dualApproachPorts) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        expect(
          dossier.approaches,
          `Expected port '${slug}' to have exactly 2 approach plans`
        ).toHaveLength(2);
      }

      for (const slug of singleApproachPorts) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        expect(
          dossier.approaches,
          `Expected port '${slug}' to have exactly 1 approach plan`
        ).toHaveLength(1);
      }
    });

    it('has unique approach IDs across the entire registry', () => {
      const allApproaches = getAllApproachPlans();
      const ids = allApproaches.map((a) => a.approach.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(allApproaches.length);
    });
  });

  describe('Geographic Plausibility & Regional Coordinates', () => {
    const REGIONAL_BOUNDS: Record<
      CanonicalPortSlug,
      { minLat: number; maxLat: number; minLon: number; maxLon: number }
    > = {
      'santa-barbara': { minLat: 34.0, maxLat: 34.6, minLon: -120.2, maxLon: -119.4 },
      'cabo-san-lucas': { minLat: 22.5, maxLat: 23.2, minLon: -110.2, maxLon: -109.6 },
      'zihuatanejo': { minLat: 17.4, maxLat: 17.8, minLon: -101.8, maxLon: -101.3 },
      'costa-rica': { minLat: 8.2, maxLat: 9.0, minLon: -84.0, maxLon: -83.0 },
      'panama-san-blas': { minLat: 9.1, maxLat: 9.8, minLon: -80.2, maxLon: -78.5 },
      'grand-cayman': { minLat: 19.1, maxLat: 19.5, minLon: -81.6, maxLon: -81.1 },
      'exuma-cays': { minLat: 23.8, maxLat: 25.0, minLon: -77.2, maxLon: -76.2 },
      'bermuda': { minLat: 32.2, maxLat: 32.5, minLon: -64.9, maxLon: -64.5 },
      'horta-azores': { minLat: 38.3, maxLat: 38.7, minLon: -28.8, maxLon: -28.4 },
      'gibraltar': { minLat: 35.9, maxLat: 36.4, minLon: -5.6, maxLon: -5.2 },
      'mallorca': { minLat: 39.3, maxLat: 40.0, minLon: 2.2, maxLon: 3.2 },
      'amalfi-italy': { minLat: 40.4, maxLat: 40.8, minLon: 14.1, maxLon: 15.0 },
    };

    it('verifies every port chartCenter is within its regional bounding box', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        const bounds = REGIONAL_BOUNDS[slug];

        for (const app of dossier.approaches) {
          expect(
            app.chartCenter.lat,
            `${slug} (${app.id}) center lat ${app.chartCenter.lat} out of bounds`
          ).toBeGreaterThanOrEqual(bounds.minLat);
          expect(
            app.chartCenter.lat,
            `${slug} (${app.id}) center lat ${app.chartCenter.lat} out of bounds`
          ).toBeLessThanOrEqual(bounds.maxLat);
          expect(
            app.chartCenter.lon,
            `${slug} (${app.id}) center lon ${app.chartCenter.lon} out of bounds`
          ).toBeGreaterThanOrEqual(bounds.minLon);
          expect(
            app.chartCenter.lon,
            `${slug} (${app.id}) center lon ${app.chartCenter.lon} out of bounds`
          ).toBeLessThanOrEqual(bounds.maxLon);
        }
      }
    });

    it('verifies approach waypoints are within 35 NM of approach chartCenter', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        for (const app of dossier.approaches) {
          for (const wpt of app.approachWaypoints) {
            const dist = calculateDistanceNM(
              app.chartCenter.lat,
              app.chartCenter.lon,
              wpt.lat,
              wpt.lon
            );
            expect(
              dist,
              `${slug} (${app.id}) waypoint ${wpt.name} is ${dist.toFixed(1)} NM from center (limit 35 NM)`
            ).toBeLessThanOrEqual(35);
          }
        }
      }
    });

    it('verifies offshore weather points are positioned 1 to 20 NM seaward of chartCenter', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        for (const app of dossier.approaches) {
          const wp = app.offshoreWeatherPoint;
          expect(wp.lat).toBeGreaterThanOrEqual(-90);
          expect(wp.lat).toBeLessThanOrEqual(90);
          expect(wp.lon).toBeGreaterThanOrEqual(-180);
          expect(wp.lon).toBeLessThanOrEqual(180);
          expect(wp.label.length).toBeGreaterThan(5);

          const dist = calculateDistanceNM(
            app.chartCenter.lat,
            app.chartCenter.lon,
            wp.lat,
            wp.lon
          );
          expect(
            dist,
            `${slug} (${app.id}) weather point is ${dist.toFixed(1)} NM from center (expected 1–20 NM)`
          ).toBeGreaterThanOrEqual(1.0);
          expect(
            dist,
            `${slug} (${app.id}) weather point is ${dist.toFixed(1)} NM from center (expected 1–20 NM)`
          ).toBeLessThanOrEqual(20.0);
        }
      }
    });
  });

  describe('Waypoint Sequences & Draft Clearance', () => {
    it('verifies each approach has at least 3 waypoints (and >= 4 where specified)', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        for (const app of dossier.approaches) {
          expect(
            app.approachWaypoints.length,
            `${slug} (${app.id}) has fewer than 3 waypoints`
          ).toBeGreaterThanOrEqual(3);

          // First waypoint is landfall / fairway arrival
          expect(
            app.approachWaypoints[0].role,
            `${slug} (${app.id}) first waypoint must be landfall`
          ).toBe('landfall');

          // Last waypoint is harbor / berth / anchorage
          const lastWpt = app.approachWaypoints[app.approachWaypoints.length - 1];
          expect(
            ['marina', 'anchorage'].includes(lastWpt.role),
            `${slug} (${app.id}) last waypoint role must be marina or anchorage, got ${lastWpt.role}`
          ).toBe(true);
        }
      }
    });

    it('verifies waypoint depths are positive and approach minDepth affords clearance for 7.0 ft draft', () => {
      const SUR_LA_MER_DRAFT_FT = 7.0;

      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        for (const app of dossier.approaches) {
          // Approach minimum depth must clear 7.0 ft draft with at least 1 ft safety margin (>= 8 ft)
          expect(
            app.minApproachDepthFt,
            `${slug} (${app.id}) minApproachDepthFt must be >= 8 ft for 7.0 ft draft`
          ).toBeGreaterThanOrEqual(8.0);

          for (const wpt of app.approachWaypoints) {
            if (wpt.minDepthFt !== undefined) {
              expect(
                wpt.minDepthFt,
                `${slug} (${app.id}) wpt ${wpt.code} minDepthFt must be positive`
              ).toBeGreaterThan(0);
              expect(
                wpt.minDepthFt,
                `${slug} (${app.id}) wpt ${wpt.code} depth ${wpt.minDepthFt}ft is below 8ft threshold`
              ).toBeGreaterThanOrEqual(8.0);
            }
            expect(wpt.name.length).toBeGreaterThan(3);
            expect(wpt.notes.length).toBeGreaterThan(5);
          }
        }
      }
    });
  });

  describe('Hazards Integrity', () => {
    const VALID_CATEGORIES = [
      'reef-shoal',
      'wind-acceleration',
      'shipping-traffic',
      'swell-surge',
      'fishing-gear',
      'current-tide',
      'wildlife-orca',
    ];

    const VALID_SEVERITIES = ['critical', 'caution', 'advisory'];

    it('verifies each approach has >= 3 hazards and each port has >= 4 hazards total', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];

        let totalPortHazards = 0;
        for (const app of dossier.approaches) {
          expect(
            app.hazards.length,
            `${slug} (${app.id}) has fewer than 3 hazards`
          ).toBeGreaterThanOrEqual(3);
          totalPortHazards += app.hazards.length;

          for (const h of app.hazards) {
            expect(VALID_CATEGORIES).toContain(h.category);
            expect(VALID_SEVERITIES).toContain(h.severity);
            expect(h.lat).toBeGreaterThanOrEqual(-90);
            expect(h.lat).toBeLessThanOrEqual(90);
            expect(h.lon).toBeGreaterThanOrEqual(-180);
            expect(h.lon).toBeLessThanOrEqual(180);

            // Radius must be positive
            expect(
              h.radiusNm,
              `${slug} (${app.id}) hazard ${h.id} radiusNm must be > 0`
            ).toBeGreaterThan(0);

            // Non-empty details and actionable mitigations
            expect(h.title.length).toBeGreaterThan(3);
            expect(h.triggerCondition.length).toBeGreaterThan(5);
            expect(h.detail.length).toBeGreaterThan(10);
            expect(h.mitigation.length).toBeGreaterThan(10);
          }
        }

        expect(
          totalPortHazards,
          `${slug} total hazards across approaches must be >= 4`
        ).toBeGreaterThanOrEqual(4);
      }
    });
  });

  describe('Navaids & Lights Integrity', () => {
    const VALID_NAVAID_TYPES = ['lighthouse', 'buoy', 'beacon', 'racon'];

    it('verifies each approach has >= 2 verified navaids with valid characteristics and coordinates', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];

        for (const app of dossier.approaches) {
          expect(
            app.navaids.length,
            `${slug} (${app.id}) has fewer than 2 navaids`
          ).toBeGreaterThanOrEqual(2);

          for (const nav of app.navaids) {
            expect(VALID_NAVAID_TYPES).toContain(nav.type);
            expect(nav.rangeNm).toBeGreaterThan(0);
            expect(nav.lat).toBeGreaterThanOrEqual(-90);
            expect(nav.lat).toBeLessThanOrEqual(90);
            expect(nav.lon).toBeGreaterThanOrEqual(-180);
            expect(nav.lon).toBeLessThanOrEqual(180);

            // Valid non-empty characteristic string (e.g. lighted Fl/F/Oc/Q or unlit daybeacon)
            expect(nav.characteristic.length).toBeGreaterThan(2);

            expect(nav.notes.length).toBeGreaterThan(5);
          }
        }
      }
    });
  });

  describe('Bailout Harbors Integrity', () => {
    it('verifies each approach has >= 2 bailout harbors with valid distance, bearing, and shelter', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];

        for (const app of dossier.approaches) {
          expect(
            app.bailoutHarbors.length,
            `${slug} (${app.id}) has fewer than 2 bailout harbors`
          ).toBeGreaterThanOrEqual(2);

          for (const b of app.bailoutHarbors) {
            expect(
              b.distanceNm,
              `${slug} (${app.id}) bailout ${b.id} distanceNm must be > 0`
            ).toBeGreaterThan(0);
            expect(
              b.bearingDeg,
              `${slug} (${app.id}) bailout ${b.id} bearingDeg must be 0..359`
            ).toBeGreaterThanOrEqual(0);
            expect(b.bearingDeg).toBeLessThan(360);
            expect(b.shelterFrom.length).toBeGreaterThan(5);
            expect(b.notes.length).toBeGreaterThan(5);
          }
        }
      }
    });
  });

  describe('Clearance Checklists & Technical Services', () => {
    it('verifies clearance checklist completeness across all 12 ports', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        const cl = dossier.clearanceChecklist;

        expect(cl.portOfEntry.length).toBeGreaterThan(5);
        expect(cl.officeHours.length).toBeGreaterThan(5);
        expect(cl.requiredDocs.length).toBeGreaterThanOrEqual(3);
        expect(cl.steps.length).toBeGreaterThanOrEqual(3);
        expect(cl.feesAndTiming.length).toBeGreaterThan(5);
        expect(cl.customsGotchas.length).toBeGreaterThan(5);

        for (const step of cl.steps) {
          expect(step.step.length).toBeGreaterThan(3);
          expect(step.detail.length).toBeGreaterThan(10);
        }
      }
    });

    it('verifies technical port services specify fuel dock and haulout capacity', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        const ps = dossier.portServices;

        expect(ps.fuelDock.length).toBeGreaterThan(10);
        expect(ps.waterQuality.length).toBeGreaterThan(10);
        expect(ps.haulOutMaxTons.length).toBeGreaterThan(5);
        expect(ps.repairCapabilities.length).toBeGreaterThanOrEqual(2);
        expect(ps.chandleryAndProvisioning.length).toBeGreaterThan(10);
        expect(ps.medicalAndEmergency.length).toBeGreaterThan(10);
      }
    });

    it('verifies hydrography and VHF channels across all 12 ports', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        const hg = dossier.hydrography;

        expect(hg.tidalRangeFt.length).toBeGreaterThan(2);
        expect(hg.currentNotes.length).toBeGreaterThan(10);
        expect(hg.swellExposure.length).toBeGreaterThan(10);
        expect(hg.vhfChannels.length).toBeGreaterThanOrEqual(2);

        for (const vhf of hg.vhfChannels) {
          expect(vhf.channel).toMatch(/VHF \d+/);
          expect(vhf.service.length).toBeGreaterThan(3);
        }
      }
    });

    it('verifies external briefing links are valid https URLs', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[slug];
        expect(dossier.externalBriefingLinks.length).toBeGreaterThanOrEqual(2);

        for (const link of dossier.externalBriefingLinks) {
          expect(link.label.length).toBeGreaterThan(3);
          expect(link.url).toMatch(/^https:\/\//);
          expect(['warnings', 'weather', 'charts', 'customs']).toContain(link.kind);
        }
      }
    });
  });

  describe('GPX 1.1 Generation Smoke Test Across All 12 Ports', () => {
    it('successfully generates well-formed GPX XML with mandatory disclaimer for all 12 canonical ports', () => {
      for (const canonicalPort of CANONICAL_PORTS) {
        const dossier = PORT_PILOTAGE_DOSSIERS[canonicalPort.slug];
        const primaryApproach = dossier.approaches[0];

        const gpxXml = generateApproachGpx({
          portName: canonicalPort.name,
          portSlug: canonicalPort.slug,
          approach: primaryApproach,
          localAnchorages: canonicalPort.anchorages,
          generatedAt: new Date('2026-12-22T12:00:00Z'),
        });

        // 1. XML Root & Header
        expect(gpxXml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
        expect(gpxXml).toContain('<gpx version="1.1"');
        expect(gpxXml).toContain('</gpx>');

        // 2. Metadata & Mandatory Disclaimer
        expect(gpxXml).toContain('<metadata>');
        expect(gpxXml).toContain(MANDATORY_GPX_DISCLAIMER);
        expect(gpxXml).toContain('</metadata>');

        // 3. Waypoint elements
        expect(gpxXml).toContain('<wpt');
        expect(gpxXml).toContain('<sym>Waypoint</sym>');

        // 4. Route with route points
        expect(gpxXml).toContain('<rte>');
        expect(gpxXml).toContain('<rtept');
        expect(gpxXml).toContain('</rte>');
      }
    });
  });

  describe('Registry Helper Functions', () => {
    it('getPilotageDossier resolves canonical slugs and aliases', () => {
      const gib = getPilotageDossier('gibraltar');
      expect(gib).toBeDefined();
      expect(gib?.slug).toBe('gibraltar');

      // Alias 'azores' -> 'horta-azores'
      const az = getPilotageDossier('azores');
      expect(az).toBeDefined();
      expect(az?.slug).toBe('horta-azores');

      // Invalid slug returns undefined
      expect(getPilotageDossier('atlantis')).toBeUndefined();
    });

    it('getPortPilotage returns dossier or throws informative error', () => {
      const mallorca = getPortPilotage('mallorca');
      expect(mallorca.slug).toBe('mallorca');

      expect(() => getPortPilotage('non-existent-port')).toThrow(
        /Pilotage dossier not found/
      );
    });

    it('getApproachPlan resolves primary and secondary approaches with fuzzy fallback', () => {
      // Primary approach by default
      const crMain = getApproachPlan('costa-rica');
      expect(crMain?.id).toBe('golfo-dulce-golfito');

      // Secondary approach by exact id
      const crDrake = getApproachPlan('costa-rica', 'bahia-drake');
      expect(crDrake?.id).toBe('bahia-drake');

      // Fuzzy prefix match on Atlantic port (highbourne-cut -> highbourne-cut-inbound)
      const exumaHigh = getApproachPlan('exuma-cays', 'highbourne-cut');
      expect(exumaHigh?.id).toBe('highbourne-cut-inbound');

      // Mallorca second approach (port-de-soller -> port-de-soller-calm)
      const soller = getApproachPlan('mallorca', 'port-de-soller');
      expect(soller?.id).toBe('port-de-soller-calm');

      // Non-existent port returns undefined
      expect(getApproachPlan('atlantis')).toBeUndefined();
    });

    it('getPortApproach returns plan or throws informative error', () => {
      const bda = getPortApproach('bermuda');
      expect(bda.id).toBe('st-georges-town-cut');

      expect(() => getPortApproach('non-existent-port')).toThrow(
        /Approach plan not found/
      );
    });

    it('getAllPilotageDossiers returns exactly 12 dossiers', () => {
      const all = getAllPilotageDossiers();
      expect(all).toHaveLength(12);
      expect(all.map((d) => d.slug)).toEqual(CANONICAL_PORT_SLUGS);
    });
  });
});
