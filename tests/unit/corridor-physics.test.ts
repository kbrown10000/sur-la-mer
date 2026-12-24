import { describe, it, expect } from 'vitest';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  computePolylineDistanceNM,
  evaluateDirectionalHop,
  evaluateOpposingCurrentFuelRange,
  projectCurrentAlongBearing,
} from '@/lib/corridor-physics';
import { evaluatePassageSeason } from '@/lib/passage-planner';
import {
  buildPresetSelection,
  computeCustomRoute,
  getLegAnchorageCatalog,
} from '@/lib/route-builder';
import type { EvaluatedPassageConditions } from '@/types/passages';
import type { PlannerAnchorage } from '@/types/planner';

describe('Corridor Physics, Opposing-Current Fuel Range & Bidirectional Route Builder', () => {
  describe('projectCurrentAlongBearing & computePolylineDistanceNM', () => {
    it('projects Gibraltar, Gulf Stream, and St. Lawrence 2D current vectors accurately by bearing', () => {
      // Gibraltar Strait surface inflow (+2.2 kts east)
      expect(projectCurrentAlongBearing({ uKts: 2.2, vKts: 0 }, 90)).toBe(2.2);
      expect(projectCurrentAlongBearing({ uKts: 2.2, vKts: 0 }, 270)).toBe(-2.2);

      // Gulf Stream northbound (+2.51 kts at 025°T, -2.51 kts at 205°T)
      expect(projectCurrentAlongBearing({ uKts: 1.0, vKts: 2.3 }, 25)).toBe(2.51);
      expect(projectCurrentAlongBearing({ uKts: 1.0, vKts: 2.3 }, 205)).toBe(-2.51);

      // St. Lawrence upriver outflow (u=+2.4, v=+1.8, heading 235°T SW -> -3.0 kts)
      expect(projectCurrentAlongBearing({ uKts: 2.4, vKts: 1.8 }, 235)).toBe(-3.0);

      // Undefined current returns 0
      expect(projectCurrentAlongBearing(undefined, 90)).toBe(0);
    });

    it('computes accurate great-circle Haversine polyline length and handles <2 points', () => {
      expect(computePolylineDistanceNM([])).toBe(0);
      expect(computePolylineDistanceNM([[-73.5, 45.5]])).toBe(0);
      // 1 degree of latitude = ~60 NM
      const dist = computePolylineDistanceNM([
        [-70.0, 40.0],
        [-70.0, 41.0],
        [-70.0, 42.0],
      ]);
      expect(dist).toBeCloseTo(120.1, 0);
    });
  });

  describe('evaluateOpposingCurrentFuelRange (no artificial 1.5 kt SOG floor)', () => {
    it('matches calm-water 515.4 NM range and drops to 303.2 NM at -2.8 kts (exceeds 415 NM Tadoussac->Kingston)', () => {
      const calm = evaluateOpposingCurrentFuelRange(300, SUR_LA_MER_ENVELOPE, 0);
      expect(calm.rawSogKts).toBe(6.8);
      expect(calm.effectiveRangeNM).toBe(515.4);
      expect(calm.exceedsRange).toBe(false);
      expect(calm.impassableAgainstCurrent).toBe(false);

      const stLawrence = evaluateOpposingCurrentFuelRange(
        415,
        SUR_LA_MER_ENVELOPE,
        -2.8,
        { intermediateFuelStops: ['Quebec City', 'Trois-Rivières', 'Montreal'] }
      );
      expect(stLawrence.rawSogKts).toBe(4.0);
      expect(stLawrence.effectiveSogKts).toBe(4.0);
      expect(stLawrence.effectiveRangeNM).toBe(303.2);
      expect(stLawrence.exceedsRange).toBe(true);
      expect(stLawrence.impassableAgainstCurrent).toBe(false);
      expect(stLawrence.marginalHeadwayWarning).toBe(false);
      expect(stLawrence.findings.some((f) => f.code === 'FUEL_RANGE_EXCEEDED')).toBe(true);
    });

    it('flags impassableAgainstCurrent with 0 NM range and CURRENT_EXCEEDS_HULL_SPEED + TIDAL_GATE_REQUIRED for -6.3 to -9.0 kts', () => {
      for (const ebbKts of [-6.3, -7.5, -8.0, -9.0]) {
        const res = evaluateOpposingCurrentFuelRange(110, SUR_LA_MER_ENVELOPE, ebbKts);
        expect(res.impassableAgainstCurrent).toBe(true);
        expect(res.effectiveSogKts).toBe(0);
        expect(res.effectiveRangeNM).toBe(0);
        expect(res.exceedsRange).toBe(true);
        expect(res.findings.map((f) => f.code)).toContain('CURRENT_EXCEEDS_HULL_SPEED');
        expect(res.findings.map((f) => f.code)).toContain('TIDAL_GATE_REQUIRED');
      }
    });

    it('returns true reduced range with marginalHeadwayWarning for -5.4 to -6.2 kts (e.g., -6.0 kts -> 0.80 kt, 60.6 NM)', () => {
      const marginal = evaluateOpposingCurrentFuelRange(110, SUR_LA_MER_ENVELOPE, -6.0);
      expect(marginal.impassableAgainstCurrent).toBe(false);
      expect(marginal.rawSogKts).toBe(0.8);
      expect(marginal.effectiveSogKts).toBe(0.8);
      expect(marginal.effectiveRangeNM).toBe(60.6);
      expect(marginal.marginalHeadwayWarning).toBe(true);
      expect(marginal.exceedsRange).toBe(true);
      expect(marginal.warningMessage).toMatch(/Marginal headway/i);

      const edgeLow = evaluateOpposingCurrentFuelRange(50, SUR_LA_MER_ENVELOPE, -6.2);
      expect(edgeLow.impassableAgainstCurrent).toBe(false);
      expect(edgeLow.marginalHeadwayWarning).toBe(true);

      const edgeHigh = evaluateOpposingCurrentFuelRange(50, SUR_LA_MER_ENVELOPE, -5.4);
      expect(edgeHigh.impassableAgainstCurrent).toBe(false);
      expect(edgeHigh.marginalHeadwayWarning).toBe(true);
    });
  });

  describe('evaluateDirectionalHop', () => {
    it('evaluates directional hop speed, current projection, and impassable ebb cleanly', () => {
      // Equatorial due-west hop has exact initial great-circle bearing 270°T
      const eqHop = evaluateDirectionalHop({
        fromLat: 0,
        fromLon: -5.35,
        toLat: 0,
        toLon: -7.68, // ~140 NM due West
        vessel: SUR_LA_MER_ENVELOPE,
        windDirDeg: 270,
        avgWindKts: 0,
        currentVector: { uKts: 2.2, vKts: 0 }, // eastbound inflow -> -2.2 kts opposing westbound
      });
      expect(eqHop.bearingDeg).toBe(270);
      expect(eqHop.projectedCurrentKts).toBe(-2.2);
      expect(eqHop.sogKts).toBe(4.6);
      expect(eqHop.impassableAgainstCurrent).toBe(false);
      expect(eqHop.transitHours).toBeGreaterThan(25);

      // 36°N Strait of Gibraltar westbound great-circle hop (~271°T initial azimuth)
      const gibHop = evaluateDirectionalHop({
        fromLat: 36.0,
        fromLon: -5.35,
        toLat: 36.0,
        toLon: -8.23,
        vessel: SUR_LA_MER_ENVELOPE,
        windDirDeg: 270,
        avgWindKts: 0,
        currentVector: { uKts: 2.2, vKts: 0 },
      });
      expect(gibHop.bearingDeg).toBeGreaterThanOrEqual(270);
      expect(gibHop.bearingDeg).toBeLessThanOrEqual(272);
      expect(gibHop.projectedCurrentKts).toBeCloseTo(-2.2, 1);
      expect(gibHop.sogKts).toBeCloseTo(4.6, 1);
    });
  });

  describe('Bidirectional route-builder.ts (preserveOrder, isMandatoryCorner, STW-before-current)', () => {
    const leg9Passage = SAILOR_PASSAGES[8]; // Horta -> Gibraltar
    const leg9Catalog = getLegAnchorageCatalog(9);
    const leg9Conditions = evaluatePassageSeason(leg9Passage, leg9Passage.plannedMonthIndex);

    it('preserves reverse stop ordering (Gibraltar -> Horta) when preserveOrder: true while keeping default forward sorting', () => {
      const reversePreset = buildPresetSelection(
        leg9Catalog,
        'classic',
        'gibraltar-ocean-village-rock',
        'horta-marina-peter-cafe',
        { preserveOrder: true }
      );
      expect(reversePreset.startStopId).toBe('gibraltar-ocean-village-rock');
      expect(reversePreset.endStopId).toBe('horta-marina-peter-cafe');
      expect(reversePreset.selectedStopIds[0]).toBe('gibraltar-ocean-village-rock');
      expect(
        reversePreset.selectedStopIds[reversePreset.selectedStopIds.length - 1]
      ).toBe('horta-marina-peter-cafe');

      const reverseRoute = computeCustomRoute(
        leg9Passage,
        leg9Catalog,
        ['gibraltar-ocean-village-rock', 'sagres-cape-st-vincent', 'horta-marina-peter-cafe'],
        { 'sagres-cape-st-vincent': 1, 'horta-marina-peter-cafe': 3 },
        leg9Conditions,
        undefined,
        {
          preserveOrder: true,
          defaultStartDate: new Date('2027-11-15T12:00:00Z'),
        }
      );

      expect(reverseRoute.stops.map((s) => s.id)).toEqual([
        'gibraltar-ocean-village-rock',
        'sagres-cape-st-vincent',
        'horta-marina-peter-cafe',
      ]);
      expect(reverseRoute.startDateIso).toBe('2027-11-15T12:00:00.000Z');
      // Westbound headings should be roughly West (240°..315°T)
      expect(reverseRoute.hops[0].bearingDeg).toBeGreaterThan(220);
      expect(reverseRoute.hops[0].bearingDeg).toBeLessThan(330);
    });

    it('includes stops marked isMandatoryCorner in express presets', () => {
      const syntheticCatalog: PlannerAnchorage[] = [
        {
          id: 'start-port',
          legNumber: 9,
          tier: 'featured',
          kind: 'harbor',
          isDeparturePort: true,
          name: 'Start Port',
          shortName: 'Start',
          lat: 40,
          lon: -74,
          formattedCoords: "40°00.00'N, 074°00.00'W",
          milepostNM: 0,
          zoneLabel: 'Start',
          country: 'US',
        },
        {
          id: 'offshore-wp',
          legNumber: 9,
          tier: 'light',
          kind: 'waypoint',
          name: 'Offshore WP',
          shortName: 'WP',
          lat: 41,
          lon: -70,
          formattedCoords: "41°00.00'N, 070°00.00'W",
          milepostNM: 180,
          zoneLabel: 'Offshore',
          country: 'US',
        },
        {
          id: 'cape-corner',
          legNumber: 9,
          tier: 'featured',
          kind: 'anchorage',
          isMandatoryCorner: true,
          name: 'Cape Corner',
          shortName: 'Cape Corner',
          lat: 43,
          lon: -66,
          formattedCoords: "43°00.00'N, 066°00.00'W",
          milepostNM: 360,
          zoneLabel: 'Corner',
          country: 'CA',
        },
        {
          id: 'end-port',
          legNumber: 9,
          tier: 'featured',
          kind: 'harbor',
          name: 'End Port',
          shortName: 'End',
          lat: 44.65,
          lon: -63.57,
          formattedCoords: "44°39.00'N, 063°34.20'W",
          milepostNM: 500,
          zoneLabel: 'End',
          country: 'CA',
        },
      ];

      const express = buildPresetSelection(syntheticCatalog, 'express');
      expect(express.selectedStopIds).toContain('cape-corner');
    });

    it('applies STW-before-current physics and <=0.5 kt impassable guard when options.currentVector is supplied', () => {
      // Exact 140.0 NM due North hop (lat 45.0 -> 47.331667, lon -70.0)
      const stopSouth: PlannerAnchorage = {
        id: 'south-pt',
        legNumber: 9,
        tier: 'custom',
        kind: 'harbor',
        name: 'South Point',
        shortName: 'South',
        lat: 45.0,
        lon: -70.0,
        formattedCoords: "45°00.00'N, 070°00.00'W",
        milepostNM: 0,
        zoneLabel: 'River',
        country: 'CA',
      };
      const stopNorth: PlannerAnchorage = {
        ...stopSouth,
        id: 'north-pt',
        name: 'North Point',
        shortName: 'North',
        lat: 45.0 + 140 / 60.04, // ~140.0 NM due North (bearing 000°T)
        milepostNM: 140,
      };
      const calmConds: EvaluatedPassageConditions = {
        ...leg9Conditions,
        windDirDeg: 0,
        avgWindKts: 0,
      };
      const headwind10Conds: EvaluatedPassageConditions = {
        ...leg9Conditions,
        windDirDeg: 0, // dead headwind on 000°T
        avgWindKts: 10,
      };

      // 1. Calm + -2.8 kt St. Lawrence outflow -> 6.8 - 2.8 = 4.0 kts (~35.0 hrs for 140 NM)
      const calmRiver = computeCustomRoute(
        leg9Passage,
        [stopSouth, stopNorth],
        ['south-pt', 'north-pt'],
        {},
        calmConds,
        undefined,
        { currentVector: { uKts: 0, vKts: -2.8 }, vessel: SUR_LA_MER_ENVELOPE }
      );
      expect(calmRiver.hops[0].projectedCurrentKts).toBe(-2.8);
      expect(calmRiver.hops[0].sogKts).toBe(4.0);
      expect(calmRiver.hops[0].sailHours).toBeCloseTo(35.0, 0);
      expect(calmRiver.hops[0].impassableAgainstCurrent).toBe(false);

      // 2. 10 kt headwind + -2.8 kt outflow -> STW = 6.8, SOG = 4.0 kts (~35.0 hrs, never negative!)
      const headwindRiver = computeCustomRoute(
        leg9Passage,
        [stopSouth, stopNorth],
        ['south-pt', 'north-pt'],
        {},
        headwind10Conds,
        undefined,
        { currentVector: { uKts: 0, vKts: -2.8 }, vessel: SUR_LA_MER_ENVELOPE }
      );
      expect(headwindRiver.hops[0].sogKts).toBe(4.0);
      expect(headwindRiver.hops[0].sailHours).toBeCloseTo(35.0, 0);

      // 3. Calm + -2.2 kt Gibraltar WB -> 6.8 - 2.2 = 4.6 kts (~30.4 hrs for 140 NM)
      const gibWb = computeCustomRoute(
        leg9Passage,
        [stopSouth, stopNorth],
        ['south-pt', 'north-pt'],
        {},
        calmConds,
        undefined,
        { currentVector: { uKts: 0, vKts: -2.2 }, vessel: SUR_LA_MER_ENVELOPE }
      );
      expect(gibWb.hops[0].sogKts).toBe(4.6);
      expect(gibWb.hops[0].sailHours).toBeCloseTo(30.4, 0);

      // 4. -7.5 kt Tadoussac peak ebb -> impassableAgainstCurrent, sogKts = 0, sailHours = 0 (never NaN/Infinity/negative)
      const peakEbb = computeCustomRoute(
        leg9Passage,
        [stopSouth, stopNorth],
        ['south-pt', 'north-pt'],
        {},
        calmConds,
        undefined,
        { currentVector: { uKts: 0, vKts: -7.5 }, vessel: SUR_LA_MER_ENVELOPE }
      );
      expect(peakEbb.hops[0].impassableAgainstCurrent).toBe(true);
      expect(peakEbb.hops[0].sogKts).toBe(0);
      expect(peakEbb.hops[0].sailHours).toBe(0);
      expect(Number.isFinite(peakEbb.hops[0].sailHours)).toBe(true);
      expect(peakEbb.hops[0].fuelRangeWarning).toMatch(/TIDAL_GATE_REQUIRED/i);
    });

    it('rounds rawSogKts to avoid IEEE-754 0.50 kt self-contradiction (8.3 + -7.8) and suppresses diesel fuelRangeWarning on pure-sailing beam reaches', () => {
      const stopSouth: PlannerAnchorage = {
        id: 'south-pt',
        legNumber: 9,
        tier: 'custom',
        kind: 'harbor',
        name: 'South Point',
        shortName: 'South',
        lat: 20.0,
        lon: -60.0,
        formattedCoords: "20°00.00'N, 060°00.00'W",
        milepostNM: 0,
        zoneLabel: 'Offshore',
        country: 'US',
      };
      const stopNorthShort: PlannerAnchorage = {
        ...stopSouth,
        id: 'north-short',
        lat: 20.0 + 140 / 60.04,
        milepostNM: 140,
      };
      const stopNorthLong: PlannerAnchorage = {
        ...stopSouth,
        id: 'north-long',
        lat: 33.33, // ~800 NM due North
        milepostNM: 800,
      };

      const calmConds: EvaluatedPassageConditions = {
        ...leg9Conditions,
        windDirDeg: 0,
        avgWindKts: 0,
      };
      // 8.3 + (-7.8) === 0.5000000000000009 in raw IEEE-754 float64; must cleanly trigger <= 0.50 impassable guard
      const exactCutoff = computeCustomRoute(
        leg9Passage,
        [stopSouth, stopNorthShort],
        ['south-pt', 'north-short'],
        {},
        calmConds,
        undefined,
        {
          currentVector: { uKts: 0, vKts: -7.8 },
          vessel: { ...SUR_LA_MER_ENVELOPE, cruisingMotorSpeedKts: 8.3 },
        }
      );
      expect(exactCutoff.hops[0].impassableAgainstCurrent).toBe(true);
      expect(exactCutoff.hops[0].sogKts).toBe(0);
      expect(exactCutoff.hops[0].sailHours).toBe(0);
      expect(exactCutoff.hops[0].fuelRangeWarning).toMatch(/TIDAL_GATE_REQUIRED/i);

      // 800 NM pure-sailing beam reach (wind 090°T @ 15 kts, heading 000°T) with assisting current:
      // must NOT emit a false diesel fuelRangeWarning
      const beamReachConds: EvaluatedPassageConditions = {
        ...leg9Conditions,
        windDirDeg: 90,
        avgWindKts: 15,
      };
      const offshoreBeamReach = computeCustomRoute(
        leg9Passage,
        [stopSouth, stopNorthLong],
        ['south-pt', 'north-long'],
        {},
        beamReachConds,
        undefined,
        {
          currentVector: { uKts: 0, vKts: 0.5 },
          vessel: SUR_LA_MER_ENVELOPE,
        }
      );
      expect(offshoreBeamReach.hops[0].isMotorSailFloor).toBe(false);
      expect(offshoreBeamReach.hops[0].impassableAgainstCurrent).toBe(false);
      expect(offshoreBeamReach.hops[0].fuelRangeWarning).toBeUndefined();
    });

    it('preserves isMandatoryCorner stops in express presets even when catalog has zero kind: waypoint stops', () => {
      const noWaypointCatalog: PlannerAnchorage[] = [
        {
          id: 'start-harbor',
          legNumber: 9,
          tier: 'featured',
          kind: 'harbor',
          isDeparturePort: true,
          name: 'Start Harbor',
          shortName: 'Start',
          lat: 34.0,
          lon: -76.0,
          formattedCoords: "34°00.00'N, 076°00.00'W",
          milepostNM: 0,
          zoneLabel: 'Coast',
          country: 'US',
        },
        {
          id: 'cape-hatteras-corner',
          legNumber: 9,
          tier: 'light',
          kind: 'anchorage',
          isMandatoryCorner: true,
          name: 'Cape Hatteras Corner',
          shortName: 'Hatteras',
          lat: 35.25,
          lon: -75.53,
          formattedCoords: "35°15.00'N, 075°31.80'W",
          milepostNM: 80,
          zoneLabel: 'Cape',
          country: 'US',
        },
        {
          id: 'end-harbor',
          legNumber: 9,
          tier: 'featured',
          kind: 'harbor',
          name: 'End Harbor',
          shortName: 'End',
          lat: 36.85,
          lon: -76.29,
          formattedCoords: "36°51.00'N, 076°17.40'W",
          milepostNM: 160,
          zoneLabel: 'Coast',
          country: 'US',
        },
      ];

      const express = buildPresetSelection(noWaypointCatalog, 'express');
      expect(express.selectedStopIds).toEqual([
        'start-harbor',
        'cape-hatteras-corner',
        'end-harbor',
      ]);
    });
  });
});
