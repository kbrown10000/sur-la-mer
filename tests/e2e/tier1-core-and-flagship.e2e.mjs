import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  loadModule,
  resetAllFallbackStores,
  restoreOriginalFetch,
  makeJsonRequest,
  buildMockOpenMeteoFetch,
  buildSyntheticNavNode,
  buildSyntheticCorridorEdge,
  buildSyntheticScenario,
  buildShoalDraftVessel,
  SLSMC_2026_LOCK_GATE,
  WELLAND_2026_LOCK_GATE,
  NYS_2026_LOCK_GATE,
  ST_LAWRENCE_ICE_GATE,
  OKEECHOBEE_2027_USACE_GATE,
  ATLANTIC_HURRICANE_GATE,
} from './helpers/e2e-harness.mjs';

describe('Tier 1 — Core Engine & Flagship Feature Coverage (M1 + Flagship)', () => {
  beforeEach(async () => {
    await resetAllFallbackStores();
  });

  afterEach(() => {
    restoreOriginalFetch();
  });

  // =========================================================================
  // Feature 1: Typed Vessel Physical & Rig Envelope (7 tests)
  // =========================================================================
  describe('Feature 1 — Vessel Physical Envelope, Polars & Provisioning', () => {
    it('exports SUR_LA_MER_ENVELOPE matching resolved Jeanneau SO 49 dimensions and rig specs', async () => {
      const { SUR_LA_MER_ENVELOPE, JEANNEAU_49_SPECS } = await loadModule('@/data/yacht-specs');

      expect(SUR_LA_MER_ENVELOPE.id).toBe('jeanneau-so-49');
      expect(SUR_LA_MER_ENVELOPE.loaFt).toBeCloseTo(49.08, 2);
      expect(SUR_LA_MER_ENVELOPE.beamFt).toBeCloseTo(14.67, 2);
      expect(SUR_LA_MER_ENVELOPE.draftFt).toBeCloseTo(7.08, 2);
      expect(SUR_LA_MER_ENVELOPE.airDraftMeters).toBeCloseTo(19.66, 2);
      expect(SUR_LA_MER_ENVELOPE.airDraftFt).toBe(64.5);
      expect(SUR_LA_MER_ENVELOPE.mastheadMarginFt).toBe(2.5);
      expect(SUR_LA_MER_ENVELOPE.operationalAirDraftFt).toBe(67.0);
      expect(SUR_LA_MER_ENVELOPE.mastType).toBe('in-mast-furling');
      expect(SUR_LA_MER_ENVELOPE.mastUnsteppable).toBe(true);
      expect(SUR_LA_MER_ENVELOPE.unsteppedAirDraftFt).toBe(14.5);
      expect(SUR_LA_MER_ENVELOPE.unsteppedDeckOverhangFt).toBe(10.5);
      expect(JEANNEAU_49_SPECS.airDraftFt).toBe(64.5);
    });

    it('exports propulsion, fuel reserve, and freshwater watermaker rules on SUR_LA_MER_ENVELOPE', async () => {
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      expect(SUR_LA_MER_ENVELOPE.cruisingMotorSpeedKts).toBe(6.8);
      expect(SUR_LA_MER_ENVELOPE.maxSustainedMotorSpeedKts).toBe(7.8);
      expect(SUR_LA_MER_ENVELOPE.fuelCapacityTotalLiters).toBe(360);
      expect(SUR_LA_MER_ENVELOPE.fuelUsableLiters).toBe(288);
      expect(SUR_LA_MER_ENVELOPE.fuelBurnLph).toBe(3.8);
      expect(SUR_LA_MER_ENVELOPE.freshWaterCapacityLiters).toBe(700);
      expect(SUR_LA_MER_ENVELOPE.watermakerRateLph).toBe(60);
      expect(SUR_LA_MER_ENVELOPE.freshwaterWatermakerAllowed).toBe(false);
    });

    it('derives custom vessel envelopes via getVesselEnvelope with recalculated operational air draft', async () => {
      const { getVesselEnvelope, JEANNEAU_49_SPECS } = await loadModule('@/data/yacht-specs');

      const custom = getVesselEnvelope(
        {
          ...JEANNEAU_49_SPECS,
          airDraftFt: 52.0,
          mastheadMarginFt: 3.0,
          fuelCapacityTotalLiters: 500,
        },
        { id: 'custom-bluewater-45', name: 'S/V Custom 45' }
      );

      expect(custom.id).toBe('custom-bluewater-45');
      expect(custom.name).toBe('S/V Custom 45');
      expect(custom.operationalAirDraftFt).toBe(55.0);
      expect(custom.fuelUsableLiters).toBe(400);
    });

    it('preserves baseline Jeanneau SO 49 polar interpolation when optional polars arg is omitted', async () => {
      const { interpolatePolarSpeed } = await loadModule('@/lib/polar-math');
      const { JEANNEAU_49_POLARS } = await loadModule('@/data/yacht-specs');

      const defaultBeamReach = interpolatePolarSpeed(90, 15);
      const explicitBeamReach = interpolatePolarSpeed(90, 15, JEANNEAU_49_POLARS);
      expect(defaultBeamReach).toBeGreaterThan(6.5);
      expect(defaultBeamReach).toBeLessThan(9.5);
      expect(defaultBeamReach).toBe(explicitBeamReach);
    });

    it('threads custom vessel polars through low-wind and close-hauled recursive interpolation', async () => {
      const { interpolatePolarSpeed } = await loadModule('@/lib/polar-math');
      const { JEANNEAU_49_POLARS } = await loadModule('@/data/yacht-specs');

      const scaledPolars = JEANNEAU_49_POLARS.map((row) => ({
        ...row,
        tws10: Number((row.tws10 * 0.65).toFixed(2)),
        tws15: Number((row.tws15 * 0.65).toFixed(2)),
        tws20: Number((row.tws20 * 0.65).toFixed(2)),
        tws25: Number((row.tws25 * 0.65).toFixed(2)),
      }));

      // Test both recursive branches: TWS < 10 (5 kts) and 35 <= TWA < 45 (40 deg)
      const j49Light = interpolatePolarSpeed(90, 5);
      const customLight = interpolatePolarSpeed(90, 5, scaledPolars);
      expect(customLight).toBeGreaterThan(0);
      expect(customLight).toBeLessThan(j49Light * 0.72);

      const j49CloseHauled = interpolatePolarSpeed(40, 15);
      const customCloseHauled = interpolatePolarSpeed(40, 15, scaledPolars);
      expect(customCloseHauled).toBeGreaterThan(0);
      expect(customCloseHauled).toBeLessThan(j49CloseHauled * 0.72);
    });

    it('preserves baseline provisioning calculations when optional vessel argument is omitted', async () => {
      const {
        calculateProvisioningPlan,
        USABLE_DIESEL_LITERS,
        DIESEL_BURN_RATE_LPH,
        MOTORING_CRUISE_SPEED_KTS,
      } = await loadModule('@/lib/provisioning-math');

      const plan = calculateProvisioningPlan({ crewCount: 4, passageDays: 10 });
      const expectedCalmRange = (USABLE_DIESEL_LITERS / DIESEL_BURN_RATE_LPH) * MOTORING_CRUISE_SPEED_KTS;
      expect(plan.fuel.usableFuelLiters).toBe(288);
      expect(plan.fuel.motoringRangeNM).toBeCloseTo(expectedCalmRange, 0);
      expect(plan.water.tankCapacityLiters).toBe(700);
    });

    it('reflects custom shoal-draft vessel fuel and water capacities in calculateProvisioningPlan', async () => {
      const { calculateProvisioningPlan } = await loadModule('@/lib/provisioning-math');
      const shoalVessel = buildShoalDraftVessel();

      const baseline = calculateProvisioningPlan({ crewCount: 3, passageDays: 7 });
      const custom = calculateProvisioningPlan({ crewCount: 3, passageDays: 7 }, shoalVessel);

      expect(custom.fuel.usableFuelLiters).toBe(144);
      expect(custom.water.tankCapacityLiters).toBe(300);
      expect(custom.fuel.motoringRangeNM).toBeCloseTo((144 / 2.5) * 6.0, 0);
      expect(custom.fuel.motoringRangeNM).not.toBe(baseline.fuel.motoringRangeNM);
    });
  });

  // =========================================================================
  // Feature 3 Part A: Directed Corridor Graph & 2-Stage Pathfinder (6 tests)
  // =========================================================================
  describe('Feature 3A — 2-Stage Pareto Corridor Pathfinder (Synthetic Graph)', () => {
    function buildFloridaTorontoSyntheticGraph() {
      const nodes = new Map(
        [
          buildSyntheticNavNode({ id: 'miami', name: 'Miami, FL', isWinterLayoverHub: true, lat: 25.77, lon: -80.13 }),
          buildSyntheticNavNode({ id: 'halifax', name: 'Halifax, NS', country: 'Canada', customsZone: 'CA', lat: 44.64, lon: -63.57 }),
          buildSyntheticNavNode({ id: 'catskill', name: 'Catskill, NY', kind: 'mast-step-yard', hasMastCrane: true, lat: 42.21, lon: -73.86 }),
          buildSyntheticNavNode({ id: 'norfolk', name: 'Norfolk, VA', lat: 36.85, lon: -76.29 }),
          buildSyntheticNavNode({ id: 'toronto', name: 'Toronto, ON', country: 'Canada', customsZone: 'CA', waterType: 'freshwater-lake', lat: 43.64, lon: -79.39 }),
        ].map((n) => [n.id, n])
      );

      const edges = new Map(
        [
          // Mast-up offshore + Seaway path (2,620 NM)
          buildSyntheticCorridorEdge({
            id: 'miami-halifax',
            name: 'Miami to Halifax Offshore',
            fromNodeId: 'miami',
            toNodeId: 'halifax',
            waterType: 'ocean',
            style: 'offshore-ocean',
            distanceNM: 1360,
            waypoints: [[-80.13, 25.77], [-63.57, 44.64]],
            constraints: { seasonalGates: [], hazardTags: [] },
          }),
          buildSyntheticCorridorEdge({
            id: 'halifax-toronto-seaway',
            name: 'Halifax to Toronto via St. Lawrence Seaway',
            fromNodeId: 'halifax',
            toNodeId: 'toronto',
            waterType: 'inland-canal',
            style: 'canal-lock-transit',
            distanceNM: 1260,
            waypoints: [[-63.57, 44.64], [-79.39, 43.64]],
            intermediateFuelStops: ['Tadoussac', 'Quebec City', 'Trois-Rivières', 'Montreal'],
            constraints: {
              minControllingDepthFt: 26.5,
              maxFixedAirDraftFt: 116.5,
              lockCount: 7,
              lockTransitHoursEst: 18,
              seasonalGates: [SLSMC_2026_LOCK_GATE, ST_LAWRENCE_ICE_GATE],
              hazardTags: ['strong-river-current'],
            },
          }),
          // Mast-down Hudson/Erie path (1,468 NM)
          buildSyntheticCorridorEdge({
            id: 'miami-catskill',
            name: 'Miami to Catskill Offshore + Hudson',
            fromNodeId: 'miami',
            toNodeId: 'catskill',
            waterType: 'ocean',
            style: 'offshore-ocean',
            distanceNM: 1185,
            waypoints: [[-80.13, 25.77], [-73.86, 42.21]],
            constraints: { seasonalGates: [], hazardTags: [] },
          }),
          buildSyntheticCorridorEdge({
            id: 'catskill-toronto-erie',
            name: 'Eastern Erie & Oswego Canal to Toronto',
            fromNodeId: 'catskill',
            toNodeId: 'toronto',
            waterType: 'inland-canal',
            style: 'canal-lock-transit',
            distanceNM: 283,
            waypoints: [[-73.86, 42.21], [-79.39, 43.64]],
            constraints: {
              minControllingDepthFt: 14,
              maxFixedAirDraftFt: 21,
              limitingStructureName: 'Eastern Erie / Oswego 21 ft Fixed Bridges',
              lockCount: 30,
              lockTransitHoursEst: 36,
              mastUnstepPermitted: true,
              seasonalGates: [NYS_2026_LOCK_GATE],
              hazardTags: ['lock-overhang-risk'],
            },
          }),
          // Physically blocked ICW edge
          buildSyntheticCorridorEdge({
            id: 'miami-norfolk-icw',
            name: 'Atlantic ICW',
            fromNodeId: 'miami',
            toNodeId: 'norfolk',
            waterType: 'inland-canal',
            style: 'canal-lock-transit',
            distanceNM: 1090,
            waypoints: [[-80.13, 25.77], [-76.29, 36.85]],
            constraints: {
              minControllingDepthFt: 7,
              shoalingAdvisoryFt: 5.5,
              maxFixedAirDraftFt: 56,
              limitingStructureName: 'Julia Tuttle Causeway (56 ft)',
              mastUnstepPermitted: false,
              seasonalGates: [],
              hazardTags: ['shoaling'],
            },
          }),
          buildSyntheticCorridorEdge({
            id: 'norfolk-catskill',
            name: 'Norfolk to Catskill Coastal',
            fromNodeId: 'norfolk',
            toNodeId: 'catskill',
            waterType: 'coastal',
            distanceNM: 395,
            waypoints: [[-76.29, 36.85], [-73.86, 42.21]],
            constraints: { seasonalGates: [], hazardTags: [] },
          }),
        ].map((e) => [e.id, e])
      );

      return { nodes, edges };
    }

    it('returns both Mast-Up PASS and Mast-Down Conditional Pareto candidates in compare-all mode', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
      const graph = buildFloridaTorontoSyntheticGraph();

      const result = findNavigableRoutes(
        {
          originNodeId: 'miami',
          destinationNodeId: 'toronto',
          startDateIso: '2028-06-15',
          mode: 'compare-all',
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );

      expect(result.candidates.length).toBeGreaterThanOrEqual(2);
      const mastUp = result.candidates.find((c) => !c.mastUnstepRequired);
      const mastDown = result.candidates.find((c) => c.mastUnstepRequired);
      expect(mastUp).toBeDefined();
      expect(mastUp.overallVerdict).toBe('PASS');
      expect(mastUp.totalDistanceNM).toBe(2620);
      expect(mastDown).toBeDefined();
      expect(mastDown.overallVerdict).toBe('CONDITIONAL_MAST_DOWN');
      expect(mastDown.totalDistanceNM).toBe(1468);
    });

    it('prunes physically blocked ICW corridor into rejectedCorridors with structured reasons', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
      const graph = buildFloridaTorontoSyntheticGraph();

      const result = findNavigableRoutes(
        {
          originNodeId: 'miami',
          destinationNodeId: 'toronto',
          startDateIso: '2028-06-15',
          mode: 'compare-all',
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );

      const icwRejection = result.rejectedCorridors.find((r) => r.edgeId === 'miami-norfolk-icw');
      expect(icwRejection).toBeDefined();
      expect(icwRejection.verdict).toBe('BLOCKED');
      const codes = icwRejection.reasons.map((f) => f.code);
      expect(codes).toContain('AIR_DRAFT_BLOCKED');
      expect(codes).toContain('DRAFT_SHOAL_BLOCKED');
    });

    it('strictly excludes Mast-Down corridors when mode is mast-up-only', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
      const graph = buildFloridaTorontoSyntheticGraph();

      const result = findNavigableRoutes(
        {
          originNodeId: 'miami',
          destinationNodeId: 'toronto',
          startDateIso: '2028-06-15',
          mode: 'mast-up-only',
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );

      expect(result.candidates.length).toBeGreaterThanOrEqual(1);
      expect(result.candidates.every((c) => !c.mastUnstepRequired)).toBe(true);
      expect(result.rejectedCorridors.some((r) => r.edgeId === 'catskill-toronto-erie')).toBe(true);
    });

    it('traverses reversible edges in reverse direction cleanly without duplicating forward-only corridors', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
      const graph = buildFloridaTorontoSyntheticGraph();

      const result = findNavigableRoutes(
        {
          originNodeId: 'toronto',
          destinationNodeId: 'miami',
          startDateIso: '2028-07-01',
          mode: 'mast-up-only',
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );

      expect(result.candidates.length).toBeGreaterThanOrEqual(1);
      expect(result.candidates[0].scenario.corridorRefs.every((r) => r.direction === 'reverse')).toBe(true);
    });

    it('solves the Multi-Season Pathfinder Paradox by synthesizing a winter layover at an upstream hub instead of pruning', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        [
          buildSyntheticNavNode({ id: 'gibraltar', name: 'Gibraltar', lat: 36.14, lon: -5.35 }),
          buildSyntheticNavNode({ id: 'st-martin', name: 'St. Martin', isWinterLayoverHub: true, lat: 18.07, lon: -63.05 }),
          buildSyntheticNavNode({ id: 'halifax', name: 'Halifax, NS', lat: 44.64, lon: -63.57 }),
          buildSyntheticNavNode({ id: 'toronto', name: 'Toronto, ON', waterType: 'freshwater-lake', lat: 43.64, lon: -79.39 }),
        ].map((n) => [n.id, n])
      );

      const edges = new Map(
        [
          buildSyntheticCorridorEdge({
            id: 'gib-sxm',
            fromNodeId: 'gibraltar',
            toNodeId: 'st-martin',
            waterType: 'ocean',
            style: 'offshore-ocean',
            distanceNM: 3725,
            waypoints: [[-5.35, 36.14], [-63.05, 18.07]],
            constraints: { seasonalGates: [ATLANTIC_HURRICANE_GATE], hazardTags: ['hurricane-belt'] },
          }),
          buildSyntheticCorridorEdge({
            id: 'sxm-halifax',
            fromNodeId: 'st-martin',
            toNodeId: 'halifax',
            waterType: 'ocean',
            style: 'offshore-ocean',
            distanceNM: 1615,
            waypoints: [[-63.05, 18.07], [-63.57, 44.64]],
            constraints: { seasonalGates: [ATLANTIC_HURRICANE_GATE], hazardTags: [] },
          }),
          buildSyntheticCorridorEdge({
            id: 'halifax-toronto',
            fromNodeId: 'halifax',
            toNodeId: 'toronto',
            waterType: 'inland-canal',
            style: 'canal-lock-transit',
            distanceNM: 1260,
            waypoints: [[-63.57, 44.64], [-79.39, 43.64]],
            intermediateFuelStops: ['Tadoussac', 'Quebec City', 'Trois-Rivières', 'Montreal'],
            constraints: {
              minControllingDepthFt: 26.5,
              maxFixedAirDraftFt: 116.5,
              lockCount: 7,
              seasonalGates: [SLSMC_2026_LOCK_GATE, ST_LAWRENCE_ICE_GATE],
              hazardTags: ['sea-ice'],
            },
          }),
        ].map((e) => [e.id, e])
      );

      const result = findNavigableRoutes(
        {
          originNodeId: 'gibraltar',
          destinationNodeId: 'toronto',
          startDateIso: '2027-11-15',
          mode: 'compare-all',
          allowMultiSeasonLayovers: true,
        },
        { nodes, edges },
        SUR_LA_MER_ENVELOPE
      );

      expect(result.candidates.length).toBeGreaterThanOrEqual(1);
      const best = result.candidates[0];
      expect(best.overallVerdict).not.toBe('BLOCKED');
      expect(best.timeline.layovers.length).toBeGreaterThanOrEqual(1);
      expect(best.timeline.layovers[0].nodeId).toBe('st-martin');
      expect(best.timeline.spansCalendarYears).toEqual([2027, 2028]);
    });

    it('annotates ranked candidates with meaningful Pareto tags across shortest and mast-up axes', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
      const graph = buildFloridaTorontoSyntheticGraph();

      const result = findNavigableRoutes(
        {
          originNodeId: 'miami',
          destinationNodeId: 'toronto',
          startDateIso: '2028-06-15',
          mode: 'compare-all',
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );

      const allTags = result.candidates.flatMap((c) => c.paretoTags);
      expect(allTags).toContain('Mast-Up PASS');
      expect(allTags).toContain('Mast-Down Conditional');
      expect(allTags).toContain('Shortest Distance');
    });
  });

  // =========================================================================
  // Feature 4: Bridge, Depth, Lock & Speed Feasibility Engine (6 tests)
  // =========================================================================
  describe('Feature 4 — TransitConstraints Feasibility Engine', () => {
    it('evaluates St. Lawrence Seaway MLO as PASS while emitting INFO freshwater watermaker advisory', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const seawayEdge = buildSyntheticCorridorEdge({
        id: 'montreal-to-kingston-seaway',
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        distanceNM: 165,
        intermediateFuelStops: ['Valleyfield'],
        constraints: {
          minControllingDepthFt: 26.5,
          maxFixedAirDraftFt: 116.5,
          lockCount: 7,
          lockTransitHoursEst: 18,
          seasonalGates: [SLSMC_2026_LOCK_GATE],
          hazardTags: ['commercial-shipping'],
        },
      });

      const res = evaluateCorridorFeasibility(
        seawayEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-05T00:00:00Z'),
        new Date('2028-07-07T00:00:00Z')
      );

      expect(res.verdict).toBe('PASS');
      expect(res.hasPhysicalBlock).toBe(false);
      expect(res.hasTemporalBlock).toBe(false);
      expect(res.mastUnstepRequired).toBe(false);
      const wm = res.findings.find((f) => f.code === 'WATERMAKER_INLAND_DISABLED');
      expect(wm).toBeDefined();
      expect(wm.severity).toBe('INFO');
    });

    it('preserves PASS on Panama Canal when INFO advisories (8-kt surcharge + inland watermaker) fire', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const panamaEdge = buildSyntheticCorridorEdge({
        id: 'panama-canal-transit',
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        distanceNM: 45,
        constraints: {
          minControllingDepthFt: 39.5,
          maxFixedAirDraftFt: 190,
          maxLoaFt: 125,
          maxBeamFt: 35,
          minRequiredMotorSpeedKts: 5.0,
          standardSpeedKts: 8.0,
          lockCount: 3,
          seasonalGates: [],
          hazardTags: ['commercial-shipping'],
        },
      });

      const res = evaluateCorridorFeasibility(
        panamaEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-02-15T00:00:00Z'),
        new Date('2028-02-17T00:00:00Z')
      );

      expect(res.verdict).toBe('PASS');
      const speedInfo = res.findings.find((f) => f.code === 'STANDARD_SPEED_SURCHARGE');
      const wmInfo = res.findings.find((f) => f.code === 'WATERMAKER_INLAND_DISABLED');
      expect(speedInfo?.severity).toBe('INFO');
      expect(wmInfo?.severity).toBe('INFO');
    });

    it('marks Eastern Erie/Oswego (21 ft bridges, 14 ft depth) as CONDITIONAL_MAST_DOWN with in-mast furling overhang warning', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const erieEdge = buildSyntheticCorridorEdge({
        id: 'catskill-to-oswego-erie-oswego',
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        distanceNM: 163,
        constraints: {
          minControllingDepthFt: 14,
          maxFixedAirDraftFt: 21,
          limitingStructureName: 'Eastern Erie / Oswego 21 ft Bridges',
          lockCount: 30,
          mastUnstepPermitted: true,
          seasonalGates: [NYS_2026_LOCK_GATE],
          hazardTags: ['lock-overhang-risk'],
        },
      });

      const res = evaluateCorridorFeasibility(
        erieEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-06-15T00:00:00Z'),
        new Date('2028-06-20T00:00:00Z')
      );

      expect(res.verdict).toBe('CONDITIONAL_MAST_DOWN');
      expect(res.mastUnstepRequired).toBe(true);
      expect(res.hasPhysicalBlock).toBe(false);
      expect(res.findings.some((f) => f.code === 'AIR_DRAFT_MAST_UNSTEP_REQUIRED')).toBe(true);
      expect(res.findings.some((f) => f.code === 'MAST_FURLING_OVERHANG_WARNING')).toBe(true);
    });

    it('enforces stricter freshwater keel margin (0.75 ft) vs coastal saltwater margin (0.50 ft)', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      // 7.70 ft depth: passes coastal (7.08 + 0.50 = 7.58 <= 7.70), fails freshwater (7.08 + 0.75 = 7.83 > 7.70)
      const coastalEdge = buildSyntheticCorridorEdge({
        id: 'coastal-7-7',
        waterType: 'coastal',
        constraints: { minControllingDepthFt: 7.7, seasonalGates: [], hazardTags: [] },
      });
      const freshwaterEdge = buildSyntheticCorridorEdge({
        id: 'freshwater-7-7',
        waterType: 'freshwater-lake',
        constraints: { minControllingDepthFt: 7.7, seasonalGates: [], hazardTags: [] },
      });

      const start = new Date('2028-07-01T00:00:00Z');
      const end = new Date('2028-07-02T00:00:00Z');
      const coastalRes = evaluateCorridorFeasibility(coastalEdge, SUR_LA_MER_ENVELOPE, start, end);
      const freshRes = evaluateCorridorFeasibility(freshwaterEdge, SUR_LA_MER_ENVELOPE, start, end);

      expect(coastalRes.verdict).toBe('PASS');
      expect(freshRes.verdict).toBe('BLOCKED');
      expect(freshRes.hasPhysicalBlock).toBe(true);
      expect(freshRes.findings.some((f) => f.code === 'DRAFT_BLOCKED')).toBe(true);
    });

    it('rollupVerdict enforces strict precedence BLOCKED > CONDITIONAL_MAST_DOWN > CAUTION > PASS ignoring INFO', async () => {
      const { rollupVerdict } = await loadModule('@/lib/transit-constraints');

      expect(rollupVerdict([])).toBe('PASS');
      expect(
        rollupVerdict([{ code: 'WATERMAKER_INLAND_DISABLED', severity: 'INFO', message: 'info' }])
      ).toBe('PASS');
      expect(
        rollupVerdict([
          { code: 'WATERMAKER_INLAND_DISABLED', severity: 'INFO', message: 'info' },
          { code: 'HURRICANE_PEAK_CAUTION', severity: 'CAUTION', message: 'caution' },
        ])
      ).toBe('CAUTION');
      expect(
        rollupVerdict([
          { code: 'HURRICANE_PEAK_CAUTION', severity: 'CAUTION', message: 'caution' },
          { code: 'AIR_DRAFT_MAST_UNSTEP_REQUIRED', severity: 'CONDITIONAL_MAST_DOWN', message: 'unstep' },
        ])
      ).toBe('CONDITIONAL_MAST_DOWN');
      expect(
        rollupVerdict([
          { code: 'AIR_DRAFT_MAST_UNSTEP_REQUIRED', severity: 'CONDITIONAL_MAST_DOWN', message: 'unstep' },
          { code: 'DRAFT_BLOCKED', severity: 'BLOCKED', message: 'blocked' },
        ])
      ).toBe('BLOCKED');
    });

    it('honors skipSeasonalGates: true in Stage 1 physical checks while preserving physical blocks', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const seawayEdge = buildSyntheticCorridorEdge({
        id: 'seaway-winter',
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        distanceNM: 165,
        intermediateFuelStops: ['Valleyfield'],
        constraints: {
          minControllingDepthFt: 26.5,
          maxFixedAirDraftFt: 116.5,
          seasonalGates: [SLSMC_2026_LOCK_GATE],
          hazardTags: [],
        },
      });

      const janStart = new Date('2028-01-15T00:00:00Z');
      const janEnd = new Date('2028-01-17T00:00:00Z');
      const stage1 = evaluateCorridorFeasibility(seawayEdge, SUR_LA_MER_ENVELOPE, janStart, janEnd, {
        skipSeasonalGates: true,
      });
      const stage2 = evaluateCorridorFeasibility(seawayEdge, SUR_LA_MER_ENVELOPE, janStart, janEnd);

      expect(stage1.verdict).toBe('PASS');
      expect(stage1.hasTemporalBlock).toBe(false);
      expect(stage2.verdict).toBe('BLOCKED');
      expect(stage2.hasTemporalBlock).toBe(true);
      expect(stage2.hasPhysicalBlock).toBe(false);
    });
  });

  // =========================================================================
  // Feature 5 Part A: Unified 4-Gate Seasonal Calendar Engine (6 tests)
  // =========================================================================
  describe('Feature 5A — Unified 4-Gate Seasonal Calendar Engine', () => {
    it('evaluates year-wrapping MM-DD windows accurately across Dec 31 -> Jan 1', async () => {
      const { isMmDdInWindow } = await loadModule('@/lib/transit-constraints');

      expect(isMmDdInWindow('12-31', '10-19', '05-07')).toBe(true);
      expect(isMmDdInWindow('01-01', '10-19', '05-07')).toBe(true);
      expect(isMmDdInWindow('02-29', '10-19', '05-07')).toBe(true);
      expect(isMmDdInWindow('05-07', '10-19', '05-07')).toBe(true);
      expect(isMmDdInWindow('05-08', '10-19', '05-07')).toBe(false);
      expect(isMmDdInWindow('07-15', '10-19', '05-07')).toBe(false);
    });

    it('blocks SLSMC pleasure-craft locks in April, May 11-14 gap, and late October while allowing July', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const apr = evaluateSeasonalGates(
        [SLSMC_2026_LOCK_GATE],
        new Date('2028-04-15T00:00:00Z'),
        new Date('2028-04-16T00:00:00Z')
      );
      expect(apr.some((f) => f.code === 'LOCK_SEASON_CLOSED' && f.severity === 'BLOCKED')).toBe(true);

      const mayGap = evaluateSeasonalGates(
        [SLSMC_2026_LOCK_GATE],
        new Date('2028-05-12T00:00:00Z'),
        new Date('2028-05-13T00:00:00Z')
      );
      expect(mayGap.some((f) => f.code === 'LOCK_SEASON_CLOSED' && f.severity === 'BLOCKED')).toBe(true);

      const july = evaluateSeasonalGates(
        [SLSMC_2026_LOCK_GATE],
        new Date('2028-07-04T00:00:00Z'),
        new Date('2028-07-06T00:00:00Z')
      );
      expect(july).toHaveLength(0);
    });

    it('enforces Gulf of St. Lawrence sea ice BLOCKED in winter/spring and CAUTION in late May/early June', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const feb = evaluateSeasonalGates(
        [ST_LAWRENCE_ICE_GATE],
        new Date('2028-02-20T00:00:00Z'),
        new Date('2028-02-24T00:00:00Z')
      );
      expect(feb.some((f) => f.code === 'SEA_ICE_CLOSED' && f.severity === 'BLOCKED')).toBe(true);

      const earlyJun = evaluateSeasonalGates(
        [ST_LAWRENCE_ICE_GATE],
        new Date('2028-06-05T00:00:00Z'),
        new Date('2028-06-08T00:00:00Z')
      );
      expect(earlyJun.some((f) => f.code === 'SEA_ICE_CLOSED' && f.severity === 'CAUTION')).toBe(true);

      const lateJun = evaluateSeasonalGates(
        [ST_LAWRENCE_ICE_GATE],
        new Date('2028-06-20T00:00:00Z'),
        new Date('2028-06-23T00:00:00Z')
      );
      expect(lateJun).toHaveLength(0);
    });

    it('enforces tropical cyclone CAUTION in June/November and BLOCKED in peak Aug-Oct', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const sep = evaluateSeasonalGates(
        [ATLANTIC_HURRICANE_GATE],
        new Date('2028-09-10T00:00:00Z'),
        new Date('2028-09-14T00:00:00Z')
      );
      expect(sep.some((f) => f.code === 'HURRICANE_PEAK_CAUTION' && f.severity === 'BLOCKED')).toBe(true);

      const nov = evaluateSeasonalGates(
        [ATLANTIC_HURRICANE_GATE],
        new Date('2027-11-18T00:00:00Z'),
        new Date('2027-11-22T00:00:00Z')
      );
      expect(nov.some((f) => f.code === 'HURRICANE_PEAK_CAUTION' && f.severity === 'CAUTION')).toBe(true);

      const feb = evaluateSeasonalGates(
        [ATLANTIC_HURRICANE_GATE],
        new Date('2028-02-01T00:00:00Z'),
        new Date('2028-02-10T00:00:00Z')
      );
      expect(feb).toHaveLength(0);
    });

    it('enforces exact ISO scheduled closures (USACE Notice 2026-020: 2027-03-01..2027-06-30) only in the specified year', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const inside2027 = evaluateSeasonalGates(
        [OKEECHOBEE_2027_USACE_GATE],
        new Date('2027-04-10T00:00:00Z'),
        new Date('2027-04-12T00:00:00Z')
      );
      expect(inside2027.some((f) => f.code === 'SCHEDULED_CLOSURE' && f.severity === 'BLOCKED')).toBe(true);

      const sameDate2028 = evaluateSeasonalGates(
        [OKEECHOBEE_2027_USACE_GATE],
        new Date('2028-04-10T00:00:00Z'),
        new Date('2028-04-12T00:00:00Z')
      );
      expect(sameDate2028).toHaveLength(0);
    });

    it('flags Welland Canal late-season gap (Sep 28-Oct 2) as BLOCKED and Oct 3-25 as CAUTION', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const gap = evaluateSeasonalGates(
        [WELLAND_2026_LOCK_GATE],
        new Date('2028-09-29T00:00:00Z'),
        new Date('2028-09-30T00:00:00Z')
      );
      expect(gap.some((f) => f.code === 'LOCK_SEASON_CLOSED' && f.severity === 'BLOCKED')).toBe(true);

      const lateWeekend = evaluateSeasonalGates(
        [WELLAND_2026_LOCK_GATE],
        new Date('2028-10-14T00:00:00Z'),
        new Date('2028-10-15T00:00:00Z')
      );
      expect(lateWeekend.some((f) => f.code === 'LOCK_SEASON_CLOSED' && f.severity === 'CAUTION')).toBe(true);
    });
  });

  // =========================================================================
  // Feature 6: Multi-Season Layover Stopover Modeling (6 tests)
  // =========================================================================
  describe('Feature 6 — Multi-Season Layover Engine', () => {
    it('advances a multi-season winter layover cleanly across 2027 -> 2028 using max(target, arrive + minStay)', async () => {
      const { resolveLayoverResumeDate } = await loadModule('@/lib/layover-engine');

      const arrive = new Date('2027-12-20T00:00:00Z');
      const resume = resolveLayoverResumeDate(arrive, {
        nodeId: 'st-martin',
        reason: 'winter-ice-closure',
        minStayDays: 90,
        targetResumeMonthIndex: 4, // May
        targetResumeDay: 20,
        recommendedHarbors: ['Simpson Bay', 'Marigot'],
        note: 'Winter layover until St. Lawrence opens',
      });

      expect(resume.toISOString().slice(0, 10)).toBe('2028-05-20');
    });

    it('computes a 2-calendar-year Voyage C timeline with winter layover yielding PASS and non-zero layoverDays', async () => {
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        [
          buildSyntheticNavNode({ id: 'gibraltar', name: 'Gibraltar' }),
          buildSyntheticNavNode({ id: 'st-martin', name: 'St. Martin', isWinterLayoverHub: true }),
          buildSyntheticNavNode({ id: 'toronto', name: 'Toronto', waterType: 'freshwater-lake' }),
        ].map((n) => [n.id, n])
      );

      const edges = new Map(
        [
          buildSyntheticCorridorEdge({
            id: 'gib-sxm',
            fromNodeId: 'gibraltar',
            toNodeId: 'st-martin',
            waterType: 'ocean',
            style: 'offshore-ocean',
            distanceNM: 3725,
            constraints: { seasonalGates: [], hazardTags: [] },
          }),
          buildSyntheticCorridorEdge({
            id: 'sxm-toronto',
            fromNodeId: 'st-martin',
            toNodeId: 'toronto',
            waterType: 'inland-canal',
            style: 'canal-lock-transit',
            distanceNM: 2875,
            intermediateFuelStops: ['Bermuda', 'Halifax', 'Tadoussac', 'Quebec City', 'Trois-Rivières', 'Montreal'],
            constraints: {
              minControllingDepthFt: 26.5,
              maxFixedAirDraftFt: 116.5,
              lockCount: 7,
              seasonalGates: [SLSMC_2026_LOCK_GATE, ST_LAWRENCE_ICE_GATE],
              hazardTags: [],
            },
          }),
        ].map((e) => [e.id, e])
      );

      const scenario = buildSyntheticScenario({
        id: 'voyage-c-synthetic',
        originNodeId: 'gibraltar',
        destinationNodeId: 'toronto',
        defaultStartDateIso: '2027-11-15',
        corridorRefs: [
          { edgeId: 'gib-sxm', direction: 'forward', anchorNightsAtDest: 3 },
          { edgeId: 'sxm-toronto', direction: 'forward', anchorNightsAtDest: 0 },
        ],
        layovers: [
          {
            nodeId: 'st-martin',
            reason: 'winter-ice-closure',
            minStayDays: 100,
            targetResumeMonthIndex: 5, // June 16 (ice-clear Gulf & open SLSMC official season)
            targetResumeDay: 16,
            recommendedHarbors: ['St. Martin', 'Antigua'],
            note: 'Caribbean winter layover',
          },
        ],
      });

      const timeline = computeVoyageTimeline(scenario, edges, nodes, SUR_LA_MER_ENVELOPE, '2027-11-15');
      expect(timeline.overallVerdict).toBe('PASS');
      expect(timeline.spansCalendarYears).toEqual([2027, 2028]);
      expect(timeline.totalLayoverDays).toBeGreaterThanOrEqual(100);
      expect(timeline.totalDistanceNM).toBe(6600);
      expect(timeline.totalLocks).toBe(7);
      expect(timeline.layovers).toHaveLength(1);
    });

    it('supports Voyage A2 60-75 day spring staging layover bypassing legacy 14-night anchorage cap', async () => {
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        [
          buildSyntheticNavNode({ id: 'panama', name: 'Panama' }),
          buildSyntheticNavNode({ id: 'miami', name: 'Miami', isWinterLayoverHub: true }),
          buildSyntheticNavNode({ id: 'toronto', name: 'Toronto', waterType: 'freshwater-lake' }),
        ].map((n) => [n.id, n])
      );

      const edges = new Map(
        [
          buildSyntheticCorridorEdge({
            id: 'panama-miami',
            fromNodeId: 'panama',
            toNodeId: 'miami',
            waterType: 'ocean',
            style: 'offshore-ocean',
            distanceNM: 1222,
          }),
          buildSyntheticCorridorEdge({
            id: 'miami-toronto',
            fromNodeId: 'miami',
            toNodeId: 'toronto',
            waterType: 'inland-canal',
            style: 'canal-lock-transit',
            distanceNM: 2620,
            intermediateFuelStops: ['Halifax', 'Tadoussac', 'Quebec City', 'Trois-Rivières', 'Montreal'],
            constraints: {
              minControllingDepthFt: 26.5,
              maxFixedAirDraftFt: 116.5,
              lockCount: 7,
              seasonalGates: [SLSMC_2026_LOCK_GATE, ST_LAWRENCE_ICE_GATE],
              hazardTags: [],
            },
          }),
        ].map((e) => [e.id, e])
      );

      const scenario = buildSyntheticScenario({
        id: 'voyage-a2-spring-staging',
        originNodeId: 'panama',
        destinationNodeId: 'toronto',
        defaultStartDateIso: '2028-02-20',
        corridorRefs: [
          { edgeId: 'panama-miami', direction: 'forward', anchorNightsAtDest: 0 },
          { edgeId: 'miami-toronto', direction: 'forward', anchorNightsAtDest: 20 },
        ],
        layovers: [
          {
            nodeId: 'miami',
            reason: 'spring-staging',
            minStayDays: 65,
            targetResumeMonthIndex: 4, // May
            targetResumeDay: 20,
            recommendedHarbors: ['Miami', 'Key West', 'Nassau'],
            note: 'Spring Florida/Caribbean staging for ice-clear Seaway',
          },
        ],
      });

      const timeline = computeVoyageTimeline(scenario, edges, nodes, SUR_LA_MER_ENVELOPE, '2028-02-20');
      expect(timeline.totalLayoverDays).toBeGreaterThanOrEqual(65);
      expect(timeline.totalAnchorDays).toBe(20); // exceeds legacy 14-night cap
      expect(timeline.hasTemporalBlock).toBe(false);
    });

    it('synthesizes a layover block automatically via proposeLayoverBlocks when downstream locks are closed', async () => {
      const { proposeLayoverBlocks, computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        [
          buildSyntheticNavNode({ id: 'miami', name: 'Miami', isWinterLayoverHub: true }),
          buildSyntheticNavNode({ id: 'toronto', name: 'Toronto', waterType: 'freshwater-lake' }),
        ].map((n) => [n.id, n])
      );
      const edges = new Map(
        [
          buildSyntheticCorridorEdge({
            id: 'miami-toronto',
            fromNodeId: 'miami',
            toNodeId: 'toronto',
            waterType: 'inland-canal',
            style: 'canal-lock-transit',
            distanceNM: 2620,
            intermediateFuelStops: ['Halifax', 'Tadoussac', 'Quebec City', 'Trois-Rivières', 'Montreal'],
            constraints: {
              minControllingDepthFt: 26.5,
              maxFixedAirDraftFt: 116.5,
              lockCount: 7,
              seasonalGates: [SLSMC_2026_LOCK_GATE, ST_LAWRENCE_ICE_GATE],
              hazardTags: [],
            },
          }),
        ].map((e) => [e.id, e])
      );

      const refs = [{ edgeId: 'miami-toronto', direction: 'forward' }];
      const proposed = proposeLayoverBlocks(refs, edges, nodes, SUR_LA_MER_ENVELOPE, '2028-02-01');
      expect(proposed.length).toBeGreaterThanOrEqual(1);
      expect(proposed[0].nodeId).toBe('miami');

      const scenario = buildSyntheticScenario({
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        corridorRefs: refs,
        layovers: proposed,
      });
      const timeline = computeVoyageTimeline(scenario, edges, nodes, SUR_LA_MER_ENVELOPE, '2028-02-01');
      expect(timeline.hasTemporalBlock).toBe(false);
    });

    it('accounts for anchor nights at destination separately from underway and layover days', async () => {
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        [
          buildSyntheticNavNode({ id: 'a', name: 'A' }),
          buildSyntheticNavNode({ id: 'b', name: 'B' }),
        ].map((n) => [n.id, n])
      );
      const edges = new Map(
        [
          buildSyntheticCorridorEdge({
            id: 'a-to-b',
            fromNodeId: 'a',
            toNodeId: 'b',
            distanceNM: 240,
            waterType: 'ocean',
            style: 'offshore-ocean',
          }),
        ].map((e) => [e.id, e])
      );
      const scenario = buildSyntheticScenario({
        originNodeId: 'a',
        destinationNodeId: 'b',
        corridorRefs: [{ edgeId: 'a-to-b', direction: 'forward', anchorNightsAtDest: 5 }],
      });

      const timeline = computeVoyageTimeline(scenario, edges, nodes, SUR_LA_MER_ENVELOPE, '2028-07-01');
      expect(timeline.totalAnchorDays).toBe(5);
      expect(timeline.totalLayoverDays).toBe(0);
      expect(timeline.totalUnderwayDays).toBeGreaterThan(0);
      expect(timeline.totalElapsedDays).toBeGreaterThanOrEqual(timeline.totalAnchorDays);
    });

    it('reverses corridor endpoints correctly in TimelineLegSegment when CorridorRef direction is reverse', async () => {
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        [
          buildSyntheticNavNode({ id: 'montreal', name: 'Montreal' }),
          buildSyntheticNavNode({ id: 'kingston', name: 'Kingston' }),
        ].map((n) => [n.id, n])
      );
      const edges = new Map(
        [
          buildSyntheticCorridorEdge({
            id: 'mtl-kin',
            fromNodeId: 'montreal',
            toNodeId: 'kingston',
            reversible: true,
            distanceNM: 165,
            waypoints: [[-73.55, 45.50], [-76.48, 44.23]],
            currentVector: { uKts: 1.8, vKts: 1.4, label: 'St. Lawrence outflow' },
          }),
        ].map((e) => [e.id, e])
      );

      const forwardScenario = buildSyntheticScenario({
        originNodeId: 'montreal',
        destinationNodeId: 'kingston',
        corridorRefs: [{ edgeId: 'mtl-kin', direction: 'forward' }],
      });
      const reverseScenario = buildSyntheticScenario({
        originNodeId: 'kingston',
        destinationNodeId: 'montreal',
        corridorRefs: [{ edgeId: 'mtl-kin', direction: 'reverse' }],
      });

      const fwd = computeVoyageTimeline(forwardScenario, edges, nodes, SUR_LA_MER_ENVELOPE, '2028-07-01');
      const rev = computeVoyageTimeline(reverseScenario, edges, nodes, SUR_LA_MER_ENVELOPE, '2028-07-01');

      expect(fwd.legs[0].fromNodeId).toBe('montreal');
      expect(fwd.legs[0].toNodeId).toBe('kingston');
      expect(rev.legs[0].fromNodeId).toBe('kingston');
      expect(rev.legs[0].toNodeId).toBe('montreal');
      // Upriver (SW) opposes NE outflow; downriver (NE) gets boost
      expect(fwd.legs[0].projectedCurrentKts).toBeLessThan(0);
      expect(rev.legs[0].projectedCurrentKts).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // Feature 7 Part A: Vector Currents, Fuel Range & Bidirectional route-builder (7 tests)
  // =========================================================================
  describe('Feature 7A — 2D Vector Currents, Fuel Range & Bidirectional route-builder', () => {
    it('projects 2D current vectors accurately onto eastbound (+2.2) vs westbound (-2.2) Strait of Gibraltar bearings', async () => {
      const { projectCurrentAlongBearing } = await loadModule('@/lib/corridor-physics');

      const gibraltarInflow = { uKts: 2.2, vKts: 0.0 };
      expect(projectCurrentAlongBearing(gibraltarInflow, 90)).toBe(2.2);
      expect(projectCurrentAlongBearing(gibraltarInflow, 270)).toBe(-2.2);
      expect(projectCurrentAlongBearing(gibraltarInflow, 0)).toBe(0);
      expect(projectCurrentAlongBearing(gibraltarInflow, 180)).toBe(0);
    });

    it('projects Gulf Stream NE vector (+1.0 E, +2.3 N) to ~+2.51 kts northbound at 025°T and ~-2.51 kts southbound', async () => {
      const { projectCurrentAlongBearing } = await loadModule('@/lib/corridor-physics');

      const gulfStream = { uKts: 1.0, vKts: 2.3 };
      expect(projectCurrentAlongBearing(gulfStream, 25)).toBeCloseTo(2.51, 2);
      expect(projectCurrentAlongBearing(gulfStream, 205)).toBeCloseTo(-2.51, 2);
    });

    it('computes calm-water range 515.4 NM and St. Lawrence -2.8 kt opposing-current range 303.2 NM flagging FUEL_RANGE_EXCEEDED over 415 NM', async () => {
      const { evaluateOpposingCurrentFuelRange } = await loadModule('@/lib/corridor-physics');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const calm = evaluateOpposingCurrentFuelRange(415, SUR_LA_MER_ENVELOPE, 0);
      expect(calm.effectiveRangeNM).toBeCloseTo(515.4, 1);
      expect(calm.exceedsRange).toBe(false);
      expect(calm.impassableAgainstCurrent).toBe(false);

      const stLawrence = evaluateOpposingCurrentFuelRange(415, SUR_LA_MER_ENVELOPE, -2.8);
      expect(stLawrence.rawSogKts).toBeCloseTo(4.0, 2);
      expect(stLawrence.effectiveRangeNM).toBeCloseTo(303.2, 1);
      expect(stLawrence.exceedsRange).toBe(true);
      expect(stLawrence.impassableAgainstCurrent).toBe(false);
      expect(stLawrence.findings.some((f) => f.code === 'FUEL_RANGE_EXCEEDED')).toBe(true);
    });

    it('applies STW-before-current motor floor in evaluateDirectionalHop for St. Lawrence (-2.8 kt) and Gibraltar WB (-2.2 kt)', async () => {
      const { evaluateDirectionalHop } = await loadModule('@/lib/corridor-physics');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      // Quebec City (46.81, -71.21) -> Montreal (45.50, -73.55) ~ 127 NM SW (~233°T)
      const stLawrenceHop = evaluateDirectionalHop({
        fromLat: 46.81,
        fromLon: -71.21,
        toLat: 45.5,
        toLon: -73.55,
        windDirDeg: 233, // dead headwind
        avgWindKts: 10,
        currentVector: { uKts: 2.24, vKts: 1.68 }, // ~-2.80 kt along ~233°T
        vessel: SUR_LA_MER_ENVELOPE,
      });
      expect(stLawrenceHop.impassableAgainstCurrent).toBe(false);
      expect(stLawrenceHop.projectedCurrentKts).toBeCloseTo(-2.8, 1);
      expect(stLawrenceHop.sogKts).toBeCloseTo(4.0, 1);
      expect(stLawrenceHop.transitHours).toBeCloseTo(stLawrenceHop.distanceNM / stLawrenceHop.sogKts, 0);

      // Strait of Gibraltar westbound: (-5.35, 36.0) -> (-7.50, 36.0) (~270°T)
      const gibraltarWbHop = evaluateDirectionalHop({
        fromLat: 36.0,
        fromLon: -5.35,
        toLat: 36.0,
        toLon: -7.5,
        windDirDeg: 270,
        avgWindKts: 2, // calm -> motoring at 6.8 kts STW
        currentVector: { uKts: 2.2, vKts: 0 },
        vessel: SUR_LA_MER_ENVELOPE,
      });
      expect(gibraltarWbHop.impassableAgainstCurrent).toBe(false);
      expect(gibraltarWbHop.projectedCurrentKts).toBeCloseTo(-2.2, 1);
      expect(gibraltarWbHop.sogKts).toBeCloseTo(4.6, 1);
      expect(gibraltarWbHop.transitHours).toBeCloseTo(gibraltarWbHop.distanceNM / gibraltarWbHop.sogKts, 0);
    });

    it('preserves reverse stop order in route-builder buildPresetSelection and computeCustomRoute with preserveOrder: true', async () => {
      const { getLegAnchorageCatalog, buildPresetSelection, computeCustomRoute } = await loadModule('@/lib/route-builder');
      const { SAILOR_PASSAGES } = await loadModule('@/data/sailor-passages');
      const { evaluatePassageSeason } = await loadModule('@/lib/passage-planner');

      const leg9Passage = SAILOR_PASSAGES[8]; // Horta -> Gibraltar
      const catalog = getLegAnchorageCatalog(9);
      const startStop = catalog[catalog.length - 1]; // Gibraltar end
      const endStop = catalog[0]; // Horta start

      const selection = buildPresetSelection(catalog, 'express', startStop.id, endStop.id, {
        preserveOrder: true,
        direction: 'reverse',
      });
      expect(selection.startStopId).toBe(startStop.id);
      expect(selection.endStopId).toBe(endStop.id);
      expect(selection.selectedStopIds[0]).toBe(startStop.id);
      expect(selection.selectedStopIds[selection.selectedStopIds.length - 1]).toBe(endStop.id);

      const conditions = evaluatePassageSeason(leg9Passage, 10);
      const summary = computeCustomRoute(
        leg9Passage,
        catalog,
        selection.selectedStopIds,
        selection.nightsByStop,
        conditions,
        new Date('2027-11-15T00:00:00Z'),
        { preserveOrder: true, direction: 'reverse', currentVector: { uKts: 2.2, vKts: 0 } }
      );

      expect(summary.stops[0].id).toBe(startStop.id);
      expect(summary.stops[summary.stops.length - 1].id).toBe(endStop.id);
      expect(summary.hops[0].projectedCurrentKts).toBeLessThan(0);
    });

    it('maintains 100% legacy forward ordering when preserveOrder is omitted on route-builder', async () => {
      const { getLegAnchorageCatalog, buildPresetSelection } = await loadModule('@/lib/route-builder');

      const catalog = getLegAnchorageCatalog(1);
      const lastStop = catalog[catalog.length - 1];
      const firstStop = catalog[0];

      // Omitting options swaps inverted start/end back to forward order
      const selection = buildPresetSelection(catalog, 'direct-express', lastStop.id, firstStop.id);
      expect(selection.startStopId).toBe(firstStop.id);
      expect(selection.endStopId).toBe(lastStop.id);
    });

    it('honors data-driven isMandatoryCorner flag in buildPresetSelection for arbitrary corridors', async () => {
      const { buildPresetSelection } = await loadModule('@/lib/route-builder');

      const syntheticCatalog = [
        {
          id: 'start-bay',
          name: 'Start Bay',
          lat: 36.0,
          lon: -5.5,
          formattedCoords: "36°00.00'N, 005°30.00'W",
          milepostNM: 0,
          tier: 'featured',
          legNumber: 9,
          depthFt: 25,
          shelterNote: 'Good',
          vibeNote: 'Start',
        },
        {
          id: 'cape-corner',
          name: 'Mandatory Cape Headland',
          lat: 37.0,
          lon: -9.0,
          formattedCoords: "37°00.00'N, 009°00.00'W",
          milepostNM: 180,
          tier: 'light',
          legNumber: 9,
          depthFt: 40,
          shelterNote: 'Offshore corner',
          vibeNote: 'Headland rounding',
          isMandatoryCorner: true,
        },
        {
          id: 'dest-island',
          name: 'Dest Island',
          lat: 38.5,
          lon: -28.6,
          formattedCoords: "38°30.00'N, 028°36.00'W",
          milepostNM: 1030,
          tier: 'featured',
          legNumber: 9,
          depthFt: 30,
          shelterNote: 'Good',
          vibeNote: 'End',
        },
      ];

      const selection = buildPresetSelection(syntheticCatalog, 'direct-express', 'start-bay', 'dest-island');
      expect(selection.selectedStopIds).toContain('cape-corner');
    });
  });

  // =========================================================================
  // Feature 14: Flagship Backward Compatibility (6 tests)
  // =========================================================================
  describe('Feature 14 — Flagship Backward Compatibility (sb-to-amalfi-2027)', () => {
    it('preserves all 12 CANONICAL_PORTS, 11 SAILOR_PASSAGES, and TOTAL_VOYAGE_NM = 9350', async () => {
      const { CANONICAL_PORTS } = await loadModule('@/data/ports');
      const { SAILOR_PASSAGES } = await loadModule('@/data/sailor-passages');
      const { TOTAL_VOYAGE_NM } = await loadModule('@/lib/voyage-math');

      expect(CANONICAL_PORTS).toHaveLength(12);
      expect(CANONICAL_PORTS[0].slug).toBe('santa-barbara');
      expect(CANONICAL_PORTS[11].slug).toBe('amalfi-italy');
      expect(SAILOR_PASSAGES).toHaveLength(11);
      expect(TOTAL_VOYAGE_NM).toBe(9350);
    });

    it('preserves flagship getBoatPosition(550) and GeoJSON route/sailed/boat builders', async () => {
      const { getBoatPosition } = await loadModule('@/lib/voyage-math');
      const {
        buildPlannedRouteGeoJSON,
        buildSailedTrackGeoJSON,
        buildBoatFeatureGeoJSON,
      } = await loadModule('@/lib/globe-geojson');

      const mid = getBoatPosition(550);
      expect(Number.isFinite(mid.lat)).toBe(true);
      expect(Number.isFinite(mid.lon)).toBe(true);
      expect(mid.leg).toBe(5);

      const planned = buildPlannedRouteGeoJSON();
      expect(planned.type).toBe('Feature');
      expect(planned.geometry.type).toBe('LineString');
      expect(planned.geometry.coordinates.length).toBeGreaterThan(20);

      const sailed = buildSailedTrackGeoJSON(550);
      expect(sailed.type).toBe('Feature');
      expect(sailed.geometry.type).toBe('LineString');

      const boat = buildBoatFeatureGeoJSON(550);
      expect(boat.type).toBe('Feature');
      expect(boat.geometry.type).toBe('Point');
      expect(Number.isFinite(boat.properties.headingDeg)).toBe(true);
    });

    it('preserves screen-space Y-down Baja wind convention (vec.v > 0) in voyage-math getWindVector', async () => {
      const { getWindVector } = await loadModule('@/lib/voyage-math');

      // Baja coast (lon -112, lat 25, November): NW wind blowing toward SE -> +u (East), +v (South in screen Y-down)
      const bajaWind = getWindVector(-112, 25, 11);
      expect(bajaWind.v).toBeGreaterThan(0);
    });

    it('preserves GET /api/passages/state?leg=1 contract returning plans, customAnchorages, votes, and notes', async () => {
      const { GET } = await loadModule('@/app/api/passages/state/route');

      const res = await GET(makeJsonRequest('/api/passages/state?leg=1'));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.state.legNumber).toBe(1);
      expect(Array.isArray(json.state.plans)).toBe(true);
      expect(Array.isArray(json.state.customAnchorages)).toBe(true);
      expect(typeof json.state.votesByAnchorage).toBe('object');
      expect(typeof json.state.notesByAnchorage).toBe('object');
    });

    it('preserves GET /api/marine-weather?slug=santa-barbara returning 200 live telemetry with Cache-Control', async () => {
      const { GET } = await loadModule('@/app/api/marine-weather/route');
      const { fetchFn, calls } = buildMockOpenMeteoFetch();
      global.fetch = fetchFn;

      const res = await GET(makeJsonRequest('/api/marine-weather?slug=santa-barbara'));
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toContain('s-maxage=900');

      const json = await res.json();
      expect(json.status).toBe('live');
      expect(json.portSlug).toBe('santa-barbara');
      expect(json.approachId).toBe('sb-harbor-main');
      expect(json.current.windSpeedKts).toBe(14.5);
      expect(json.current.waveHeightFt).toBeGreaterThan(0);
      expect(calls.some((u) => u.includes('/v1/marine'))).toBe(true);
      expect(calls.some((u) => u.includes('/v1/forecast'))).toBe(true);
    });

    it('preserves GET /api/roster returning seeded flagship skipper entry without PII leakage', async () => {
      const { GET } = await loadModule('@/app/api/roster/route');

      const res = await GET();
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).not.toContain('passwordHash');
      expect(text).not.toContain('scrypt$');

      const json = JSON.parse(text);
      expect(json.success).toBe(true);
      expect(json.entries.length).toBeGreaterThanOrEqual(1);
      const skipper = json.entries.find((e) => e.status === 'skipper');
      expect(skipper).toBeDefined();
      expect(skipper.port_slugs).toHaveLength(12);
    });
  });
});
