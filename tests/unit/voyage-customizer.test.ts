import { describe, expect, it } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import {
  computeCrewChangeWindows,
  computeDynamicProvisioning,
  computeFuelStopLedger,
  computeLockDeadlineHeadroom,
  getCorridorAnchorageCatalog,
} from '@/lib/voyage-customizer';
import type { PlannerAnchorage } from '@/types/planner';
import type { VoyageScenario } from '@/types/routing';

describe('Phase 2: Interactive Stop Customizer & Anchorage Planner Engine', () => {
  it('flips Seaway lock deadline headroom from positive slack to overdue with trim suggestion when adding 10 upstream anchor nights', () => {
    // Late-summer departure where Montreal -> Kingston Seaway arrives Aug 31 (~8 days before Sep 8 directional restriction)
    const lateStartIso = '2028-07-19';
    const baseTimeline = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      lateStartIso
    );
    const baseHeadrooms = computeLockDeadlineHeadroom(
      VOYAGE_B1_SCENARIO,
      baseTimeline,
      CORRIDOR_EDGE_MAP
    );
    const baseSeaway = baseHeadrooms.find(
      (h) => h.edgeId === 'montreal-to-kingston-seaway'
    );
    expect(baseSeaway).toBeDefined();
    expect(baseSeaway!.daysSlack).toBeGreaterThan(0);
    expect(baseSeaway!.status).not.toBe('overdue');

    // Add +10 anchor nights at Halifax (leg 0)
    const extendedScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      corridorRefs: VOYAGE_B1_SCENARIO.corridorRefs.map((ref, idx) =>
        idx === 0
          ? { ...ref, anchorNightsAtDest: (ref.anchorNightsAtDest ?? 0) + 10 }
          : { ...ref }
      ),
    };
    const extendedTimeline = computeVoyageTimeline(
      extendedScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      lateStartIso
    );
    const extendedHeadrooms = computeLockDeadlineHeadroom(
      extendedScenario,
      extendedTimeline,
      CORRIDOR_EDGE_MAP
    );
    const overdueSeaway = extendedHeadrooms.find(
      (h) => h.edgeId === 'montreal-to-kingston-seaway'
    );
    expect(overdueSeaway).toBeDefined();
    expect(overdueSeaway!.daysSlack).toBeLessThan(0);
    expect(overdueSeaway!.status).toBe('overdue');
    expect(overdueSeaway!.suggestion).toMatch(/Trim \d+ anchor night/i);
  });

  it('advances downstream lock-closure headroom and increments totalAnchorDays via intermediateNightsByStop filtered by selectedAnchorageIds and ignoring prototype keys', () => {
    const lateStartIso = '2028-07-19';
    const baseTimeline = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      lateStartIso
    );

    const pollutedNights = Object.assign(Object.create(null), {
      'selected-cove': 11,
      'unselected-cove': 20,
      __proto__: 99,
      constructor: 88,
      prototype: 77,
    }) as Record<string, number>;

    const scenarioWithIntermediate: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      corridorRefs: VOYAGE_B1_SCENARIO.corridorRefs.map((ref, idx) =>
        idx === 2
          ? {
              ...ref,
              selectedAnchorageIds: ['selected-cove'],
              intermediateNightsByStop: pollutedNights,
            }
          : { ...ref }
      ),
    };

    const updatedTimeline = computeVoyageTimeline(
      scenarioWithIntermediate,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      lateStartIso
    );

    // Only selected-cove (11 nights) counts — unselected-cove (20) and prototype keys are ignored
    expect(updatedTimeline.totalAnchorDays).toBe(baseTimeline.totalAnchorDays + 11);
    expect(updatedTimeline.legs[2].intermediateAnchorNights).toBe(11);

    const headrooms = computeLockDeadlineHeadroom(
      scenarioWithIntermediate,
      updatedTimeline,
      CORRIDOR_EDGE_MAP
    );
    const seaway = headrooms.find(
      (h) => h.edgeId === 'montreal-to-kingston-seaway'
    );
    expect(seaway).toBeDefined();
    expect(seaway!.status).toBe('overdue');
    expect(seaway!.daysSlack).toBeLessThan(0);
  });

  it('flags <20% (<72 L) fuel reserve breach on opposing St. Lawrence upriver stretch without refuel and clears with intermediate fuel stops', () => {
    const stLawrenceOnly: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'st-lawrence-fuel-probe',
      originNodeId: 'tadoussac',
      destinationNodeId: 'kingston',
      corridorRefs: [
        { edgeId: 'tadoussac-to-quebec-city', direction: 'forward', anchorNightsAtDest: 1 },
        { edgeId: 'quebec-city-to-montreal', direction: 'forward', anchorNightsAtDest: 1 },
        { edgeId: 'montreal-to-kingston-seaway', direction: 'forward', anchorNightsAtDest: 1 },
      ],
    };
    const tl = computeVoyageTimeline(
      stLawrenceOnly,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-07-01'
    );

    // Without refueling between opposing St. Lawrence legs, cumulative burn breaches 20% (72 L) floor
    const noRefuelLedger = computeFuelStopLedger(
      stLawrenceOnly,
      tl,
      SUR_LA_MER_ENVELOPE,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      { skipDestRefuels: true }
    );
    expect(noRefuelLedger.some((row) => row.reserveBreach)).toBe(true);
    const breachedLeg = noRefuelLedger.find((row) => row.reserveBreach)!;
    expect(breachedLeg.reserveFloorLiters).toBe(72);
    expect(breachedLeg.minFuelInLegLiters).toBeLessThan(72);
    expect(breachedLeg.warning).toMatch(/72 L|20%/i);

    // With destination fuel docks enabled (Tadoussac, Quebec City, Montreal) or intermediate fuel stops toggled, reserve stays safe
    const refueledLedger = computeFuelStopLedger(
      stLawrenceOnly,
      tl,
      SUR_LA_MER_ENVELOPE,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(refueledLedger.every((row) => !row.reserveBreach)).toBe(true);
  });

  it('disables saltwater RO watermaker on inland freshwater legs and incorporates totalAnchorDays in dynamic provisioning', () => {
    const tl = computeVoyageTimeline(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B2_SCENARIO.defaultStartDateIso
    );
    const prov = computeDynamicProvisioning(
      tl,
      SUR_LA_MER_ENVELOPE,
      4,
      2,
      35,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(prov.hasInlandLegs).toBe(true);
    expect(prov.inlandRoDisabled).toBe(true);
    expect(prov.effectiveInlandWatermakerYieldLitersPerDay).toBe(0);
    expect(prov.fullVoyagePlan.water.dailyWatermakerYieldLiters).toBe(0);
    expect(prov.inlandRoWarning).toMatch(/disabled/i);
    expect(prov.totalAnchorDays).toBe(tl.totalAnchorDays);
    expect(prov.totalActiveCruisingDays).toBe(
      prov.totalUnderwayDays + prov.totalAnchorDays
    );
  });

  it('surfaces YUL, YYZ, MIA, and SXM IATA codes in crew-change windows across B1 and C1', () => {
    const b1Tl = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B1_SCENARIO.defaultStartDateIso
    );
    const b1Windows = computeCrewChangeWindows(
      VOYAGE_B1_SCENARIO,
      b1Tl,
      NAV_NODE_MAP
    );
    const b1Iatas = b1Windows.map((w) => w.iataCode).filter(Boolean);
    expect(b1Iatas).toContain('MIA');
    expect(b1Iatas).toContain('YUL');
    expect(b1Iatas).toContain('YYZ');

    const montrealWin = b1Windows.find((w) => w.iataCode === 'YUL');
    expect(montrealWin?.suitability).toBe('ideal');
    expect(montrealWin?.suitabilityLabel).toContain('Ideal Crew Swap');

    const c1Tl = computeVoyageTimeline(
      VOYAGE_C1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_C1_SCENARIO.defaultStartDateIso
    );
    const c1Windows = computeCrewChangeWindows(
      VOYAGE_C1_SCENARIO,
      c1Tl,
      NAV_NODE_MAP
    );
    const c1Iatas = c1Windows.map((w) => w.iataCode).filter(Boolean);
    expect(c1Iatas).toContain('SXM');
    expect(c1Iatas).toContain('YUL');
    expect(c1Iatas).toContain('YYZ');
  });

  it('aggregates curated port-dossier anchorages, intermediate fuel stops, and matching crew custom pins per corridor', () => {
    const seawayEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
    const customPin: PlannerAnchorage = {
      id: 'pin-cornwall-cove',
      voyageId: 'fl-to-toronto-seaway',
      corridorId: 'montreal-to-kingston-seaway',
      legNumber: 6,
      tier: 'custom',
      kind: 'anchorage',
      name: 'Cornwall Island Lee Cove',
      shortName: 'Cornwall Island Lee Cove',
      lat: 45.01,
      lon: -74.73,
      formattedCoords: "45°00.60'N, 074°43.80'W",
      milepostNM: 80,
      zoneLabel: 'Crew Custom Pin',
      country: 'Canada',
      depthFt: 18,
      createdByHandle: 'sarah',
    };

    const catalog = getCorridorAnchorageCatalog(seawayEdge, [customPin]);
    expect(catalog.some((c) => c.source === 'port-dossier')).toBe(true);
    expect(catalog.some((c) => c.source === 'fuel-stop' && c.isFuelStop)).toBe(true);
    expect(
      catalog.some((c) => c.id === 'pin-cornwall-cove' && c.source === 'custom-pin')
    ).toBe(true);
  });
});
