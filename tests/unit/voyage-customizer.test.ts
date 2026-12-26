import { describe, expect, it } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline, proposeLayoverBlocks } from '@/lib/layover-engine';
import {
  computeCrewChangeWindows,
  computeDynamicProvisioning,
  computeFuelStopLedger,
  computeLockDeadlineHeadroom,
  getCorridorAnchorageCatalog,
} from '@/lib/voyage-customizer';
import type { PlannerAnchorage } from '@/types/planner';
import type { CorridorEdge, VoyageScenario } from '@/types/routing';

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

  it('aggregates curated port-dossier anchorages, intermediate fuel stops, and matching crew custom pins per corridor (including reversed destNodeId)', () => {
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

    // Reversed corridor uses optional destNodeId so dossier stops match leg.toNodeId
    const kingstonToToronto = CORRIDOR_EDGE_MAP.get('kingston-to-toronto')!;
    const reverseCatalog = getCorridorAnchorageCatalog(
      kingstonToToronto,
      [],
      'kingston'
    );
    expect(
      reverseCatalog.some(
        (c) => c.source === 'port-dossier' && c.id.startsWith('dossier-kingston-')
      )
    ).toBe(true);
  });

  it('sanitizes NaN and Infinity anchorNightsAtDest without throwing in computeVoyageTimeline and proposeLayoverBlocks', () => {
    const hostileScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      corridorRefs: VOYAGE_B1_SCENARIO.corridorRefs.map((ref, idx) => ({
        ...ref,
        anchorNightsAtDest:
          idx === 0
            ? Number.NaN
            : idx === 1
              ? Number.POSITIVE_INFINITY
              : ref.anchorNightsAtDest,
      })),
    };

    const timeline = computeVoyageTimeline(
      hostileScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-06-01'
    );
    expect(timeline.legs[0].anchorNightsAtDest).toBe(0);
    expect(timeline.legs[1].anchorNightsAtDest).toBe(0);
    expect(Number.isFinite(timeline.totalAnchorDays)).toBe(true);
    expect(Number.isNaN(Date.parse(timeline.endDateIso))).toBe(false);

    const proposed = proposeLayoverBlocks(
      hostileScenario.corridorRefs,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-11-15'
    );
    expect(proposed.length).toBeGreaterThan(0);
    for (const lv of proposed) {
      expect(Number.isFinite(lv.minStayDays)).toBe(true);
      expect(lv.minStayDays).toBeGreaterThan(0);
      expect(lv.targetResumeMonthIndex).toBeGreaterThanOrEqual(0);
      expect(lv.targetResumeMonthIndex).toBeLessThanOrEqual(11);
    }
  });

  it('sanitizes NaN/Infinity crewCount, watermakerHrsPerDay, and motoringPct in computeDynamicProvisioning and uses vessel.freshWaterCapacityLiters', () => {
    const tl = computeVoyageTimeline(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B2_SCENARIO.defaultStartDateIso
    );

    const nanProv = computeDynamicProvisioning(
      tl,
      SUR_LA_MER_ENVELOPE,
      Number.NaN,
      Number.NaN,
      Number.NaN,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(nanProv.crewCount).toBe(4);
    expect(Number.isFinite(nanProv.offshoreWatermakerYieldLitersPerDay)).toBe(true);
    expect(nanProv.offshoreWatermakerYieldLitersPerDay).toBe(120);
    expect(Number.isFinite(nanProv.estimatedTotalFuelLiters)).toBe(true);
    expect(Number.isFinite(nanProv.refuelStopsNeeded)).toBe(true);
    expect(
      nanProv.resupplyIntervals.every((i) => Number.isFinite(i.waterNeededLiters))
    ).toBe(true);

    const infCrewProv = computeDynamicProvisioning(
      tl,
      { ...SUR_LA_MER_ENVELOPE, freshWaterCapacityLiters: 420 },
      Number.POSITIVE_INFINITY,
      2,
      35,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    // Infinity crewCount falls back to 4 (matching fullVoyagePlan.crewCount), not clamped to 8
    expect(infCrewProv.crewCount).toBe(4);
    expect(infCrewProv.resupplyIntervals[0].waterNeededLiters).toBe(
      nanProv.resupplyIntervals[0].waterNeededLiters
    );
    expect(infCrewProv.inlandRoWarning).toContain('420 L');
    expect(infCrewProv.inlandRoWarning).not.toContain('700 L');
  });

  it('handles Seaway Dec 28 -> Jan 3 year wrap, May 10 -> May 17 spanning gap, Jan year-wrapping CAUTION, and self-leg intermediate trim in computeLockDeadlineHeadroom', () => {
    const singleSeaway: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'seaway-edge-probe',
      originNodeId: 'montreal',
      destinationNodeId: 'kingston',
      corridorRefs: [
        {
          edgeId: 'montreal-to-kingston-seaway',
          direction: 'forward',
          anchorNightsAtDest: 0,
          selectedAnchorageIds: ['mid-cove'],
          intermediateNightsByStop: { 'mid-cove': 5 },
        },
      ],
      layovers: [],
    };

    // 1. Dec 28 -> Jan 3 year-crossing winter closure must report Oct 19 fall closure (2028-10-19), never a past-year spring reopen
    const decWrapTl = computeVoyageTimeline(
      singleSeaway,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-12-28'
    );
    const decHeadroom = computeLockDeadlineHeadroom(
      singleSeaway,
      decWrapTl,
      CORRIDOR_EDGE_MAP
    )[0];
    expect(decHeadroom).toBeDefined();
    expect(decHeadroom.severity).toBe('BLOCKED');
    expect(decHeadroom.isEarlyClosure).toBe(false);
    expect(decHeadroom.deadlineDateIso).toBe('2028-10-19');
    expect(decHeadroom.daysSlack).toBeLessThan(-60);

    // 2. May 10 -> May 17 spanning non-wrapping May 11-14 SLSMC closure gap reports exact -7d slack from 2028-05-11
    const mayGapTl = computeVoyageTimeline(
      singleSeaway,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-05-10'
    );
    const mayHeadroom = computeLockDeadlineHeadroom(
      singleSeaway,
      mayGapTl,
      CORRIDOR_EDGE_MAP
    )[0];
    expect(mayHeadroom).toBeDefined();
    expect(mayHeadroom.severity).toBe('BLOCKED');
    expect(mayHeadroom.deadlineDateIso).toBe('2028-05-11');
    expect(mayHeadroom.daysSlack).toBe(-7);

    // 3. Jan 17 arrival on a year-wrapping CAUTION window (11-15..03-15) resolves prior-year 2028-11-15 deadline
    const baseSeawayEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
    const wrapCautionEdge: CorridorEdge = {
      ...baseSeawayEdge,
      id: 'synthetic-wrap-caution',
      constraints: {
        ...baseSeawayEdge.constraints,
        seasonalGates: [
          {
            gateType: 'pleasure-craft-locks',
            label: 'Winter Ice Caution Gate',
            authority: 'Test Authority',
            lastVerifiedYear: 2026,
            windows: [
              {
                startMmDd: '11-15',
                endMmDd: '03-15',
                severity: 'CAUTION',
                note: 'Winter shoulder caution',
              },
            ],
          },
        ],
      },
    };
    const customEdgeMap = new Map(CORRIDOR_EDGE_MAP);
    customEdgeMap.set(wrapCautionEdge.id, wrapCautionEdge);
    const wrapCautionScenario: VoyageScenario = {
      ...singleSeaway,
      corridorRefs: [
        { edgeId: wrapCautionEdge.id, direction: 'forward', anchorNightsAtDest: 0 },
      ],
    };
    const janTl = computeVoyageTimeline(
      wrapCautionScenario,
      customEdgeMap,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2029-01-15'
    );
    const janHeadroom = computeLockDeadlineHeadroom(
      wrapCautionScenario,
      janTl,
      customEdgeMap
    )[0];
    expect(janHeadroom).toBeDefined();
    expect(janHeadroom.severity).toBe('CAUTION');
    expect(janHeadroom.deadlineDateIso).toBe('2028-11-15');
    expect(janHeadroom.daysSlack).toBeLessThan(-50);

    // 4. Self-leg intermediate nights (0 prior upstream nights + 10 self-leg intermediate nights) count toward trim advice
    const selfInterScenario: VoyageScenario = {
      ...singleSeaway,
      corridorRefs: [
        {
          edgeId: 'montreal-to-kingston-seaway',
          direction: 'forward',
          anchorNightsAtDest: 0,
          selectedAnchorageIds: ['self-cove'],
          intermediateNightsByStop: { 'self-cove': 10 },
        },
      ],
    };
    const selfInterTl = computeVoyageTimeline(
      selfInterScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-08-31'
    );
    const selfInterHeadroom = computeLockDeadlineHeadroom(
      selfInterScenario,
      selfInterTl,
      CORRIDOR_EDGE_MAP
    )[0];
    expect(selfInterHeadroom).toBeDefined();
    expect(selfInterHeadroom.status).toBe('overdue');
    expect(selfInterHeadroom.upstreamAnchorNights).toBe(10);
    expect(selfInterHeadroom.suggestion).not.toContain('Trim 0');
    expect(selfInterHeadroom.suggestion).toMatch(/Trim \d+ anchor night/i);
  });

  it('aligns corridorRefs and final destination indices when scenario contains a preceding unknown edgeId', () => {
    const scenarioWithUnknown: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'unknown-edge-alignment-probe',
      originNodeId: 'quebec-city',
      destinationNodeId: 'montreal',
      corridorRefs: [
        { edgeId: 'deprecated-unknown-edge', direction: 'forward', anchorNightsAtDest: 0 },
        {
          edgeId: 'quebec-city-to-montreal',
          direction: 'forward',
          anchorNightsAtDest: 0,
          selectedAnchorageIds: ['fuel-quebec-city-to-montreal-trois-rivieres'],
        },
      ],
      layovers: [],
    };
    const tl = computeVoyageTimeline(
      scenarioWithUnknown,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-07-01'
    );
    expect(tl.legs).toHaveLength(1);
    expect(tl.legs[0].legIndex).toBe(1);

    // Fuel ledger must inspect scenario.corridorRefs[leg.legIndex] and detect Trois-Rivières toggle
    const ledger = computeFuelStopLedger(
      scenarioWithUnknown,
      tl,
      SUR_LA_MER_ENVELOPE,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(ledger).toHaveLength(1);
    expect(ledger[0].refueledMidLeg).toBe(true);
    expect(ledger[0].toggledFuelStops).toContain('Trois-Rivières');

    // Crew-change windows must treat the final leg in timeline.legs (idx === legs.length - 1) as destination hub
    const windows = computeCrewChangeWindows(
      scenarioWithUnknown,
      tl,
      NAV_NODE_MAP
    );
    const destWindow = windows[windows.length - 1];
    expect(destWindow.nodeId).toBe('montreal');
    expect(destWindow.suitability).toBe('ideal');
    expect(destWindow.suitabilityLabel).toBe('Ideal Crew Swap (Destination Hub)');
  });

  it('orders corridor-curated stops ahead of port-dossier and fuel-stops, suppresses replaced synthetic fuel duplicates, and propagates media/vessel-fit metadata', () => {
    // 1. Tahiti -> Fiji: all 3 intermediateFuelStops replaced by curated stops
    const tahitiFiji = CORRIDOR_EDGE_MAP.get('tahiti-to-fiji')!;
    const tahitiCatalog = getCorridorAnchorageCatalog(tahitiFiji);
    const curatedStops = tahitiCatalog.filter((c) => c.source === 'corridor-curated');
    expect(curatedStops.length).toBe(5);
    expect(tahitiCatalog.some((c) => c.source === 'fuel-stop')).toBe(false);

    const boraBora = curatedStops.find((c) => c.id === 'soc-bora-bora-vaitape-lagoon')!;
    expect(boraBora).toBeDefined();
    expect(boraBora.isFuelStop).toBe(true);
    expect(boraBora.imageUrl).toBe('/images/anchorages/corridors/soc-bora-bora-vaitape-lagoon.jpg');
    expect(boraBora.anchorageProfile).toBe('mooring-field');
    expect(boraBora.mooringPolicy).toBe('mooring-only');
    expect(boraBora.skipperTip?.length).toBeGreaterThan(20);

    // Curated stops precede port-dossier stops
    const lastCuratedIdx = tahitiCatalog.reduce(
      (acc, item, idx) => (item.source === 'corridor-curated' ? idx : acc),
      -1
    );
    const firstDossierIdx = tahitiCatalog.findIndex((item) => item.source === 'port-dossier');
    expect(firstDossierIdx).toBeGreaterThan(lastCuratedIdx);

    // 2. Miami -> Charleston (if present) or St. Lawrence Seaway preserves non-replaced fuel stops
    const seawayCatalog = getCorridorAnchorageCatalog(
      CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!
    );
    expect(seawayCatalog.some((c) => c.id === 'corridor-thousand-islands')).toBe(true);
    expect(
      seawayCatalog.filter((c) => c.source === 'fuel-stop' && c.isFuelStop).length
    ).toBe(3);

    // 3. Custom pin metadata propagation (imageUrl, skipperTip, anchorageProfile, watermakerSafe)
    const customEnrichedPin: PlannerAnchorage = {
      id: 'pin-custom-enriched-1',
      voyageId: 'fl-to-toronto-seaway',
      corridorId: 'montreal-to-kingston-seaway',
      legNumber: 6,
      tier: 'custom',
      kind: 'anchorage',
      name: 'Crew Quiet Granite Bight',
      shortName: 'Granite Bight',
      lat: 44.34,
      lon: -76.12,
      formattedCoords: "44°20.40'N, 076°07.20'W",
      milepostNM: 120,
      zoneLabel: 'Crew Custom Pin',
      country: 'Canada',
      depthFt: 16,
      vhfChannel: 'Ch 68',
      skipperTip: 'Set anchor in center mud clear of granite ledges.',
      anchorageProfile: 'wild-cove',
      isFreshwaterOrTurbid: true,
      watermakerSafe: false,
      createdByHandle: 'skipper',
    };
    const withPin = getCorridorAnchorageCatalog(
      CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!,
      [customEnrichedPin]
    );
    const pinItem = withPin.find((c) => c.id === 'pin-custom-enriched-1')!;
    expect(pinItem.source).toBe('custom-pin');
    expect(pinItem.vhfChannel).toBe('Ch 68');
    expect(pinItem.anchorageProfile).toBe('wild-cove');
    expect(pinItem.isFreshwaterOrTurbid).toBe(true);
    expect(pinItem.watermakerSafe).toBe(false);
    expect(pinItem.skipperTip).toContain('granite ledges');

    // 4. Fuel ledger recognizes toggled curated fuel stop (Cap-a-l'Aigle on tadoussac-to-quebec-city)
    const curatedFuelScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'curated-fuel-stop-probe',
      originNodeId: 'tadoussac',
      destinationNodeId: 'quebec-city',
      corridorRefs: [
        {
          edgeId: 'tadoussac-to-quebec-city',
          direction: 'forward',
          anchorNightsAtDest: 0,
          selectedAnchorageIds: ['corridor-baie-saint-paul-cap-a-laigle'],
        },
      ],
      layovers: [],
    };
    const tl = computeVoyageTimeline(
      curatedFuelScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-07-01'
    );
    const ledger = computeFuelStopLedger(
      curatedFuelScenario,
      tl,
      SUR_LA_MER_ENVELOPE,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(ledger).toHaveLength(1);
    expect(ledger[0].refueledMidLeg).toBe(true);
    expect(ledger[0].toggledFuelStops).toContain("Cap-à-l'Aigle");
  });

  it('counts multi-label curated fuel stop gl-arsuk-fjord-paamiut once on qaqortoq-to-nuuk', () => {
    const greenlandSingleLeg: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'greenland-single-fuel-dedup',
      originNodeId: 'qaqortoq-greenland',
      destinationNodeId: 'nuuk-greenland',
      corridorRefs: [
        {
          edgeId: 'qaqortoq-to-nuuk',
          direction: 'forward',
          anchorNightsAtDest: 0,
          selectedAnchorageIds: ['gl-arsuk-fjord-paamiut'],
        },
      ],
      layovers: [],
    };
    const tl = computeVoyageTimeline(
      greenlandSingleLeg,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      '2028-07-15'
    );
    const ledger = computeFuelStopLedger(
      greenlandSingleLeg,
      tl,
      SUR_LA_MER_ENVELOPE,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(ledger).toHaveLength(1);
    expect(ledger[0].refueledMidLeg).toBe(true);
    expect(ledger[0].toggledFuelStops).toHaveLength(1);
  });
});
