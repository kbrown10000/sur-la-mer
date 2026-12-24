import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  loadModule,
  resetAllFallbackStores,
  restoreOriginalFetch,
  makeJsonRequest,
  makeRawJsonRequest,
  signupAndGetCookie,
  buildSyntheticNavNode,
  buildSyntheticCorridorEdge,
  buildSyntheticScenario,
  SLSMC_2026_LOCK_GATE,
  WELLAND_2026_LOCK_GATE,
  OKEECHOBEE_2027_USACE_GATE,
} from './helpers/e2e-harness.mjs';

describe('Tier 2 — Core Engine & Flagship Boundary & Edge Cases (M1 + Flagship)', () => {
  beforeEach(async () => {
    await resetAllFallbackStores();
  });

  afterEach(() => {
    restoreOriginalFetch();
  });

  // =========================================================================
  // Feature 1 Boundaries (5 tests)
  // =========================================================================
  describe('Feature 1 Boundaries — Polars, Provisioning & Fail-Closed Air Draft', () => {
    it('returns 0 speed in interpolatePolarSpeed for no-go zone TWA < 35°, TWS <= 0, NaN, and empty polars', async () => {
      const { interpolatePolarSpeed } = await loadModule('@/lib/polar-math');

      expect(interpolatePolarSpeed(20, 15)).toBe(0);
      expect(interpolatePolarSpeed(34.9, 15)).toBe(0);
      expect(interpolatePolarSpeed(90, 0)).toBe(0);
      expect(interpolatePolarSpeed(90, -5)).toBe(0);
      expect(interpolatePolarSpeed(Number.NaN, 15)).toBe(0);
      expect(interpolatePolarSpeed(90, Number.NaN)).toBe(0);
      expect(interpolatePolarSpeed(90, 15, [])).toBe(0);
    });

    it('normalizes negative and > 180° TWA angles symmetrically in polar interpolation', async () => {
      const { interpolatePolarSpeed, normalizeTwa } = await loadModule('@/lib/polar-math');

      expect(normalizeTwa(-90)).toBe(90);
      expect(normalizeTwa(270)).toBe(90);
      expect(normalizeTwa(360)).toBe(0);
      expect(interpolatePolarSpeed(-90, 15)).toBe(interpolatePolarSpeed(90, 15));
      expect(interpolatePolarSpeed(270, 15)).toBe(interpolatePolarSpeed(90, 15));
    });

    it('clamps extreme crewCount (0 and 99) and passageDays (0 and negative) safely in calculateProvisioningPlan', async () => {
      const { calculateProvisioningPlan } = await loadModule('@/lib/provisioning-math');

      const low = calculateProvisioningPlan({ crewCount: 0, passageDays: -3 });
      expect(low.crewCount).toBe(1);
      expect(low.passageDays).toBe(1);
      expect(low.water.totalPassageWaterNeededLiters).toBeGreaterThan(0);

      const high = calculateProvisioningPlan({ crewCount: 99, passageDays: 10 });
      expect(high.crewCount).toBe(8);
    });

    it('fails closed to AIR_DRAFT_BLOCKED when mastUnsteppable is true but unsteppedAirDraftFt is omitted', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const incompleteVessel = {
        ...SUR_LA_MER_ENVELOPE,
        mastUnsteppable: true,
        unsteppedAirDraftFt: undefined,
      };
      const erieEdge = buildSyntheticCorridorEdge({
        id: 'erie-fail-closed',
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        constraints: {
          minControllingDepthFt: 14,
          maxFixedAirDraftFt: 21,
          mastUnstepPermitted: true,
          seasonalGates: [],
          hazardTags: [],
        },
      });

      const res = evaluateCorridorFeasibility(
        erieEdge,
        incompleteVessel,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-04T00:00:00Z')
      );
      expect(res.verdict).toBe('BLOCKED');
      expect(res.hasPhysicalBlock).toBe(true);
      expect(res.findings.some((f) => f.code === 'AIR_DRAFT_BLOCKED')).toBe(true);
    });

    it('handles zero watermaker rate cleanly in calculateProvisioningPlan without division-by-zero NaN', async () => {
      const { calculateProvisioningPlan } = await loadModule('@/lib/provisioning-math');

      const plan = calculateProvisioningPlan(
        { crewCount: 4, passageDays: 12 },
        { watermakerRateLph: 0, freshWaterCapacityLiters: 400 }
      );
      expect(plan.water.dailyWatermakerYieldLiters).toBe(0);
      expect(Number.isFinite(plan.water.waterAutonomousDays)).toBe(true);
      expect(plan.water.tankCapacityLiters).toBe(400);
    });
  });

  // =========================================================================
  // Feature 3 Boundaries (5 tests)
  // =========================================================================
  describe('Feature 3 Boundaries — Pathfinder Degenerate, Cyclic & Blocked Graphs', () => {
    it('returns empty candidates with actionable diagnostic when origin or destination node does not exist', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const graph = {
        nodes: new Map([['miami', buildSyntheticNavNode({ id: 'miami' })]]),
        edges: new Map(),
      };
      const res = findNavigableRoutes(
        {
          originNodeId: 'miami',
          destinationNodeId: 'atlantis',
          startDateIso: '2028-06-15',
          mode: 'compare-all',
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );

      expect(res.candidates).toEqual([]);
      expect(res.diagnostics.length).toBeGreaterThanOrEqual(1);
    });

    it('returns empty candidates cleanly without throwing when originNodeId equals destinationNodeId', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const graph = {
        nodes: new Map([['toronto', buildSyntheticNavNode({ id: 'toronto' })]]),
        edges: new Map(),
      };
      const res = findNavigableRoutes(
        {
          originNodeId: 'toronto',
          destinationNodeId: 'toronto',
          startDateIso: '2028-06-15',
          mode: 'compare-all',
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );

      expect(res.candidates).toEqual([]);
      expect(res.diagnostics.length).toBeGreaterThanOrEqual(1);
    });

    it('terminates cleanly on cyclic graphs with zero infinite loops or repeated nodes in a path', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        ['a', 'b', 'c', 'd'].map((id) => [id, buildSyntheticNavNode({ id })])
      );
      const edges = new Map(
        [
          buildSyntheticCorridorEdge({ id: 'ab', fromNodeId: 'a', toNodeId: 'b', distanceNM: 50, reversible: true }),
          buildSyntheticCorridorEdge({ id: 'bc', fromNodeId: 'b', toNodeId: 'c', distanceNM: 50, reversible: true }),
          buildSyntheticCorridorEdge({ id: 'ca', fromNodeId: 'c', toNodeId: 'a', distanceNM: 50, reversible: true }),
          buildSyntheticCorridorEdge({ id: 'cd', fromNodeId: 'c', toNodeId: 'd', distanceNM: 60, reversible: true }),
        ].map((e) => [e.id, e])
      );

      const res = findNavigableRoutes(
        {
          originNodeId: 'a',
          destinationNodeId: 'd',
          startDateIso: '2028-07-01',
          mode: 'shortest',
          maxCandidates: 5,
        },
        { nodes, edges },
        SUR_LA_MER_ENVELOPE
      );

      expect(res.candidates.length).toBeGreaterThanOrEqual(1);
      for (const candidate of res.candidates) {
        const edgeIds = candidate.scenario.corridorRefs.map((r) => r.edgeId);
        expect(new Set(edgeIds).size).toBe(edgeIds.length);
      }
    });

    it('clamps maxCandidates to [1..10] for out-of-range inputs (0 and 100)', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        ['a', 'b'].map((id) => [id, buildSyntheticNavNode({ id })])
      );
      const edges = new Map(
        Array.from({ length: 12 }, (_, idx) => {
          const edge = buildSyntheticCorridorEdge({
            id: `edge-${idx}`,
            fromNodeId: 'a',
            toNodeId: 'b',
            distanceNM: 100 + idx * 25,
          });
          return [edge.id, edge];
        })
      );

      const zeroMax = findNavigableRoutes(
        { originNodeId: 'a', destinationNodeId: 'b', startDateIso: '2028-07-01', mode: 'shortest', maxCandidates: 0 },
        { nodes, edges },
        SUR_LA_MER_ENVELOPE
      );
      expect(zeroMax.candidates.length).toBe(1);

      const hugeMax = findNavigableRoutes(
        { originNodeId: 'a', destinationNodeId: 'b', startDateIso: '2028-07-01', mode: 'shortest', maxCandidates: 100 },
        { nodes, edges },
        SUR_LA_MER_ENVELOPE
      );
      expect(hugeMax.candidates.length).toBeLessThanOrEqual(10);
    });

    it('records all blocked edges in rejectedCorridors when every connecting corridor is physically blocked', async () => {
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        ['a', 'b'].map((id) => [id, buildSyntheticNavNode({ id })])
      );
      const edges = new Map(
        [
          buildSyntheticCorridorEdge({
            id: 'shallow-chambly',
            fromNodeId: 'a',
            toNodeId: 'b',
            waterType: 'inland-canal',
            constraints: { minControllingDepthFt: 6.5, seasonalGates: [], hazardTags: [] },
          }),
          buildSyntheticCorridorEdge({
            id: 'low-bridge-icw',
            fromNodeId: 'a',
            toNodeId: 'b',
            waterType: 'coastal',
            constraints: { maxFixedAirDraftFt: 56, mastUnstepPermitted: false, seasonalGates: [], hazardTags: [] },
          }),
        ].map((e) => [e.id, e])
      );

      const res = findNavigableRoutes(
        { originNodeId: 'a', destinationNodeId: 'b', startDateIso: '2028-07-01', mode: 'compare-all' },
        { nodes, edges },
        SUR_LA_MER_ENVELOPE
      );

      expect(res.candidates).toEqual([]);
      expect(res.rejectedCorridors).toHaveLength(2);
      expect(res.diagnostics.length).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // Feature 4 Boundaries — Maritime Edge Cases #3, #4, #5, #6 (6 tests)
  // =========================================================================
  describe('Feature 4 Boundaries — Physical Clearance Edge Cases (#3, #4, #5, #6)', () => {
    it('Edge Case #3: blocks ICW at 56 ft Julia Tuttle, 64 ft Wilkerson, and 65 ft standard bridges plus 5.5-6.5 ft shoals', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const start = new Date('2028-06-15T00:00:00Z');
      const end = new Date('2028-06-20T00:00:00Z');

      for (const [bridgeFt, name] of [
        [56, 'Julia Tuttle Causeway (56 ft)'],
        [64, 'Wilkerson Creek Bridge (64 ft)'],
        [65, 'Standard Atlantic ICW Bridge (65 ft)'],
      ]) {
        const icw = buildSyntheticCorridorEdge({
          id: `icw-${bridgeFt}`,
          waterType: 'coastal',
          constraints: {
            minControllingDepthFt: 8,
            shoalingAdvisoryFt: 5.5,
            maxFixedAirDraftFt: bridgeFt,
            limitingStructureName: name,
            mastUnstepPermitted: false,
            seasonalGates: [],
            hazardTags: ['shoaling'],
          },
        });
        const res = evaluateCorridorFeasibility(icw, SUR_LA_MER_ENVELOPE, start, end);
        expect(res.verdict).toBe('BLOCKED');
        expect(res.hasPhysicalBlock).toBe(true);
        const airFinding = res.findings.find((f) => f.code === 'AIR_DRAFT_BLOCKED');
        expect(airFinding).toBeDefined();
        expect(airFinding.limitingStructure).toBe(name);
        expect(res.findings.some((f) => f.code === 'DRAFT_SHOAL_BLOCKED')).toBe(true);
      }
    });

    it('Edge Case #4: passes Western Erie 15.5 ft nominal as CONDITIONAL_MAST_DOWN and emits AIR_DRAFT_HIGH_WATER_CAUTION at 15.0 ft', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const westernErie = buildSyntheticCorridorEdge({
        id: 'western-erie',
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        distanceNM: 145,
        constraints: {
          minControllingDepthFt: 12,
          maxFixedAirDraftFt: 15.5,
          highWaterAirDraftFt: 15.0,
          limitingStructureName: 'Western Erie Low Lift Bridges (15.5 ft nom / 15.0 ft high water)',
          mastUnstepPermitted: true,
          seasonalGates: [],
          hazardTags: ['lock-overhang-risk'],
        },
      });

      const res = evaluateCorridorFeasibility(
        westernErie,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-04T00:00:00Z')
      );

      // Regulated canal pool tide buffer = 0.5 ft: 14.5 + 0.5 = 15.0 <= 15.5 nominal -> CONDITIONAL_MAST_DOWN (not BLOCKED)
      expect(res.verdict).toBe('CONDITIONAL_MAST_DOWN');
      expect(res.hasPhysicalBlock).toBe(false);
      expect(res.mastUnstepRequired).toBe(true);
      expect(res.findings.some((f) => f.code === 'AIR_DRAFT_HIGH_WATER_CAUTION')).toBe(true);
      expect(res.findings.some((f) => f.code === 'MAST_FURLING_OVERHANG_WARNING')).toBe(true);
    });

    it('Edge Case #5: hard-blocks Chambly (6.5 ft), Trent-Severn (6.0 ft), and Rideau (5.0 ft) for Sur La Mer 7.08 ft keel', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const start = new Date('2028-07-01T00:00:00Z');
      const end = new Date('2028-07-05T00:00:00Z');

      for (const [id, depthFt, bridgeFt] of [
        ['chambly-canal', 6.5, 29],
        ['trent-severn', 6.0, 22],
        ['rideau-canal', 5.0, 22],
      ]) {
        const edge = buildSyntheticCorridorEdge({
          id,
          waterType: 'inland-canal',
          style: 'canal-lock-transit',
          constraints: {
            minControllingDepthFt: depthFt,
            maxFixedAirDraftFt: bridgeFt,
            mastUnstepPermitted: true,
            seasonalGates: [],
            hazardTags: [],
          },
        });
        const res = evaluateCorridorFeasibility(edge, SUR_LA_MER_ENVELOPE, start, end);
        expect(res.verdict).toBe('BLOCKED');
        expect(res.hasPhysicalBlock).toBe(true);
        expect(res.findings.some((f) => f.code === 'DRAFT_BLOCKED')).toBe(true);
      }
    });

    it('Edge Case #6: blocks 4.5 kt vessel on Panama Canal (5 kt min) while 6.8/7.8 kt Sur La Mer receives PASS + INFO surcharge', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const panama = buildSyntheticCorridorEdge({
        id: 'panama-canal',
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        distanceNM: 45,
        constraints: {
          minControllingDepthFt: 39.5,
          maxFixedAirDraftFt: 190,
          minRequiredMotorSpeedKts: 5.0,
          standardSpeedKts: 8.0,
          seasonalGates: [],
          hazardTags: [],
        },
      });

      const slowVessel = { ...SUR_LA_MER_ENVELOPE, cruisingMotorSpeedKts: 4.5, maxSustainedMotorSpeedKts: 5.2 };
      const start = new Date('2028-02-15T00:00:00Z');
      const end = new Date('2028-02-16T00:00:00Z');

      const slowRes = evaluateCorridorFeasibility(panama, slowVessel, start, end);
      expect(slowRes.verdict).toBe('BLOCKED');
      expect(slowRes.hasPhysicalBlock).toBe(true);
      expect(slowRes.findings.some((f) => f.code === 'MIN_SPEED_BLOCKED')).toBe(true);

      const j49Res = evaluateCorridorFeasibility(panama, SUR_LA_MER_ENVELOPE, start, end);
      expect(j49Res.verdict).toBe('PASS');
      expect(j49Res.findings.some((f) => f.code === 'STANDARD_SPEED_SURCHARGE' && f.severity === 'INFO')).toBe(true);
    });

    it('emits BEAM_OR_LOA_BLOCKED when vessel LOA or beam exceeds lock chamber limits', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const start = new Date('2028-07-01T00:00:00Z');
      const end = new Date('2028-07-02T00:00:00Z');

      const shortLock = buildSyntheticCorridorEdge({
        id: 'short-lock',
        waterType: 'inland-canal',
        constraints: { maxLoaFt: 45, seasonalGates: [], hazardTags: [] },
      });
      const shortRes = evaluateCorridorFeasibility(shortLock, SUR_LA_MER_ENVELOPE, start, end);
      expect(shortRes.verdict).toBe('BLOCKED');
      expect(shortRes.hasPhysicalBlock).toBe(true);
      expect(shortRes.findings.some((f) => f.code === 'BEAM_OR_LOA_BLOCKED')).toBe(true);

      const narrowLock = buildSyntheticCorridorEdge({
        id: 'narrow-lock',
        waterType: 'inland-canal',
        constraints: { maxBeamFt: 13.5, seasonalGates: [], hazardTags: [] },
      });
      const narrowRes = evaluateCorridorFeasibility(narrowLock, SUR_LA_MER_ENVELOPE, start, end);
      expect(narrowRes.verdict).toBe('BLOCKED');
      expect(narrowRes.hasPhysicalBlock).toBe(true);
      expect(narrowRes.findings.some((f) => f.code === 'BEAM_OR_LOA_BLOCKED')).toBe(true);
    });

    it('disambiguates shoal caution band (draftFt <= shoalingAdvisoryFt <= draftFt + 1.0) as CAUTION without physical block', async () => {
      const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      // Sur La Mer draft = 7.08 ft; shoal advisory at 7.6 ft -> DRAFT_SHOAL_CAUTION
      const marginalShoal = buildSyntheticCorridorEdge({
        id: 'marginal-shoal',
        waterType: 'coastal',
        constraints: { minControllingDepthFt: 10, shoalingAdvisoryFt: 7.6, seasonalGates: [], hazardTags: ['shoaling'] },
      });

      const res = evaluateCorridorFeasibility(
        marginalShoal,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-02T00:00:00Z')
      );
      expect(res.verdict).toBe('CAUTION');
      expect(res.hasPhysicalBlock).toBe(false);
      expect(res.findings.some((f) => f.code === 'DRAFT_SHOAL_CAUTION')).toBe(true);
    });
  });

  // =========================================================================
  // Feature 5 Boundaries — Maritime Edge Case #2 + Leap Year + USACE 2026-020 (6 tests)
  // =========================================================================
  describe('Feature 5 Boundaries — Lock Date Boundaries, Leap Year & USACE Notice 2026-020', () => {
    it('Edge Case #2: enforces exact SLSMC 2026 boundaries (May 7 BLOCKED, May 9 CAUTION, May 12 BLOCKED, May 15 OPEN)', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const may7 = evaluateSeasonalGates([SLSMC_2026_LOCK_GATE], new Date('2028-05-07T00:00:00Z'), new Date('2028-05-07T00:00:00Z'));
      expect(may7[0]?.severity).toBe('BLOCKED');

      const may9 = evaluateSeasonalGates([SLSMC_2026_LOCK_GATE], new Date('2028-05-09T00:00:00Z'), new Date('2028-05-09T00:00:00Z'));
      expect(may9[0]?.severity).toBe('CAUTION');

      const may12 = evaluateSeasonalGates([SLSMC_2026_LOCK_GATE], new Date('2028-05-12T00:00:00Z'), new Date('2028-05-12T00:00:00Z'));
      expect(may12[0]?.severity).toBe('BLOCKED');
      expect(may12[0]?.code).toBe('LOCK_SEASON_CLOSED');

      const may15 = evaluateSeasonalGates([SLSMC_2026_LOCK_GATE], new Date('2028-05-15T00:00:00Z'), new Date('2028-05-15T00:00:00Z'));
      expect(may15).toHaveLength(0);
    });

    it('enforces SLSMC late-season boundary Oct 18 CAUTION vs Oct 19 & Oct 25 BLOCKED', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const oct18 = evaluateSeasonalGates([SLSMC_2026_LOCK_GATE], new Date('2028-10-18T00:00:00Z'), new Date('2028-10-18T00:00:00Z'));
      expect(oct18[0]?.severity).toBe('CAUTION');

      const oct19 = evaluateSeasonalGates([SLSMC_2026_LOCK_GATE], new Date('2028-10-19T00:00:00Z'), new Date('2028-10-19T00:00:00Z'));
      expect(oct19[0]?.severity).toBe('BLOCKED');

      const oct25 = evaluateSeasonalGates([SLSMC_2026_LOCK_GATE], new Date('2028-10-25T00:00:00Z'), new Date('2028-10-25T00:00:00Z'));
      expect(oct25[0]?.severity).toBe('BLOCKED');
    });

    it('handles leap day 2028-02-29 cleanly across wrap-around winter lock gates without date offset drift', async () => {
      const { evaluateSeasonalGates, formatUtcMmDd } = await loadModule('@/lib/transit-constraints');

      const leapDay = new Date('2028-02-29T00:00:00Z');
      expect(formatUtcMmDd(leapDay)).toBe('02-29');

      const findings = evaluateSeasonalGates(
        [SLSMC_2026_LOCK_GATE],
        new Date('2028-02-28T00:00:00Z'),
        new Date('2028-03-01T00:00:00Z')
      );
      expect(findings).toHaveLength(1);
      expect(findings[0].severity).toBe('BLOCKED');
    });

    it('enforces exact inclusive boundaries of USACE Notice 2026-020 (2027-03-01..2027-06-30)', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const beforeStart = evaluateSeasonalGates([OKEECHOBEE_2027_USACE_GATE], new Date('2027-02-28T00:00:00Z'), new Date('2027-02-28T00:00:00Z'));
      expect(beforeStart).toHaveLength(0);

      const onStart = evaluateSeasonalGates([OKEECHOBEE_2027_USACE_GATE], new Date('2027-03-01T00:00:00Z'), new Date('2027-03-01T00:00:00Z'));
      expect(onStart[0]?.code).toBe('SCHEDULED_CLOSURE');
      expect(onStart[0]?.severity).toBe('BLOCKED');

      const onEnd = evaluateSeasonalGates([OKEECHOBEE_2027_USACE_GATE], new Date('2027-06-30T00:00:00Z'), new Date('2027-06-30T00:00:00Z'));
      expect(onEnd[0]?.severity).toBe('BLOCKED');

      const afterEnd = evaluateSeasonalGates([OKEECHOBEE_2027_USACE_GATE], new Date('2027-07-01T00:00:00Z'), new Date('2027-07-01T00:00:00Z'));
      expect(afterEnd).toHaveLength(0);
    });

    it('retains worst severity (BLOCKED over CAUTION) when a multi-day transit spans both Pre-Open and Closed Gap', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      // Spans May 9 (CAUTION) -> May 12 (BLOCKED)
      const spanning = evaluateSeasonalGates(
        [SLSMC_2026_LOCK_GATE],
        new Date('2028-05-09T00:00:00Z'),
        new Date('2028-05-12T00:00:00Z')
      );
      expect(spanning).toHaveLength(1);
      expect(spanning[0].severity).toBe('BLOCKED');
    });

    it('enforces Welland Canal Sep 27 OPEN vs Sep 28-Oct 2 BLOCKED gap vs Oct 3 CAUTION', async () => {
      const { evaluateSeasonalGates } = await loadModule('@/lib/transit-constraints');

      const sep27 = evaluateSeasonalGates([WELLAND_2026_LOCK_GATE], new Date('2028-09-27T00:00:00Z'), new Date('2028-09-27T00:00:00Z'));
      expect(sep27).toHaveLength(0);

      const sep28 = evaluateSeasonalGates([WELLAND_2026_LOCK_GATE], new Date('2028-09-28T00:00:00Z'), new Date('2028-09-28T00:00:00Z'));
      expect(sep28[0]?.severity).toBe('BLOCKED');

      const oct2 = evaluateSeasonalGates([WELLAND_2026_LOCK_GATE], new Date('2028-10-02T00:00:00Z'), new Date('2028-10-02T00:00:00Z'));
      expect(oct2[0]?.severity).toBe('BLOCKED');

      const oct3 = evaluateSeasonalGates([WELLAND_2026_LOCK_GATE], new Date('2028-10-03T00:00:00Z'), new Date('2028-10-03T00:00:00Z'));
      expect(oct3[0]?.severity).toBe('CAUTION');
    });
  });

  // =========================================================================
  // Feature 6 Boundaries — Layover Engine Edge Cases (6 tests)
  // =========================================================================
  describe('Feature 6 Boundaries — Layover Date Math & Fallback Safety', () => {
    it('enforces max(targetResumeDate, arriveDate + minStayDays) when minStayDays pushes past targetResumeDate', async () => {
      const { resolveLayoverResumeDate } = await loadModule('@/lib/layover-engine');

      const arrive = new Date('2028-04-20T00:00:00Z');
      // target = May 15 (25 days later), minStayDays = 60 -> must resume June 19 (arrive + 60)
      const resume = resolveLayoverResumeDate(arrive, {
        nodeId: 'miami',
        reason: 'spring-staging',
        minStayDays: 60,
        targetResumeMonthIndex: 4,
        targetResumeDay: 15,
        recommendedHarbors: ['Miami'],
        note: 'Minimum 60d staging',
      });
      expect(resume.toISOString().slice(0, 10)).toBe('2028-06-19');
    });

    it('handles minStayDays = 0 by resuming strictly on targetResumeDate', async () => {
      const { resolveLayoverResumeDate } = await loadModule('@/lib/layover-engine');

      const arrive = new Date('2028-05-01T00:00:00Z');
      const resume = resolveLayoverResumeDate(arrive, {
        nodeId: 'halifax',
        reason: 'spring-staging',
        minStayDays: 0,
        targetResumeMonthIndex: 5, // June
        targetResumeDay: 16,
        recommendedHarbors: ['Halifax'],
        note: 'Wait for ice clear',
      });
      expect(resume.toISOString().slice(0, 10)).toBe('2028-06-16');
    });

    it('falls back deterministically on malformed ISO startDate strings without producing Invalid Date', async () => {
      const { parseUtcIsoDate } = await loadModule('@/lib/layover-engine');

      const parsed = parseUtcIsoDate('not-a-valid-date');
      expect(Number.isNaN(parsed.getTime())).toBe(false);
      expect(parsed.toISOString().slice(0, 10)).toBe('2027-10-28');
    });

    it('handles empty corridorRefs or missing edge references cleanly in computeVoyageTimeline', async () => {
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const scenario = buildSyntheticScenario({
        corridorRefs: [{ edgeId: 'nonexistent-edge', direction: 'forward' }],
      });
      const timeline = computeVoyageTimeline(scenario, new Map(), new Map(), SUR_LA_MER_ENVELOPE, '2028-07-01');
      expect(timeline.legs).toEqual([]);
      expect(timeline.totalDistanceNM).toBe(0);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('returns empty proposals cleanly when no upstream node is flagged isWinterLayoverHub', async () => {
      const { proposeLayoverBlocks } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const nodes = new Map(
        [
          buildSyntheticNavNode({ id: 'bermuda', isWinterLayoverHub: false }),
          buildSyntheticNavNode({ id: 'toronto', isWinterLayoverHub: false }),
        ].map((n) => [n.id, n])
      );
      const edges = new Map(
        [
          buildSyntheticCorridorEdge({
            id: 'bermuda-toronto',
            fromNodeId: 'bermuda',
            toNodeId: 'toronto',
            constraints: { seasonalGates: [SLSMC_2026_LOCK_GATE], hazardTags: [] },
          }),
        ].map((e) => [e.id, e])
      );

      const proposed = proposeLayoverBlocks(
        [{ edgeId: 'bermuda-toronto', direction: 'forward' }],
        edges,
        nodes,
        SUR_LA_MER_ENVELOPE,
        '2028-01-15'
      );
      expect(proposed).toEqual([]);
    });

    it('wraps calendar year forward when targetResumeMonthIndex precedes arriveDate month', async () => {
      const { resolveLayoverResumeDate } = await loadModule('@/lib/layover-engine');

      const arrive = new Date('2027-12-10T00:00:00Z');
      const resume = resolveLayoverResumeDate(arrive, {
        nodeId: 'antigua',
        reason: 'winter-ice-closure',
        minStayDays: 30,
        targetResumeMonthIndex: 4, // May of NEXT year
        targetResumeDay: 15,
        recommendedHarbors: ['Antigua'],
        note: 'Winter layover',
      });
      expect(resume.getUTCFullYear()).toBe(2028);
      expect(resume.toISOString().slice(0, 10)).toBe('2028-05-15');
    });
  });

  // =========================================================================
  // Feature 7 Boundaries — Maritime Edge Cases #8 & #12 (6 tests)
  // =========================================================================
  describe('Feature 7 Boundaries — Tadoussac Ebb, Impassable Current & Bearing Extremes (#8, #12)', () => {
    it('Edge Case #8 (marginal band): -6.0 kt Tadoussac ebb yields rawSog = +0.80 kt, 60.6 NM range, marginalHeadwayWarning without impassable', async () => {
      const { evaluateOpposingCurrentFuelRange } = await loadModule('@/lib/corridor-physics');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const res = evaluateOpposingCurrentFuelRange(110, SUR_LA_MER_ENVELOPE, -6.0);
      expect(res.rawSogKts).toBeCloseTo(0.8, 2);
      expect(res.effectiveRangeNM).toBeCloseTo(60.6, 1);
      expect(res.impassableAgainstCurrent).toBe(false);
      expect(res.marginalHeadwayWarning).toBe(true);
      expect(res.exceedsRange).toBe(true);
    });

    it('Edge Case #8 (impassable band): -6.3, -7.5, -8.0, and -9.0 kt Tadoussac peak ebb yield effectiveRangeNM = 0 and CURRENT_EXCEEDS_HULL_SPEED', async () => {
      const { evaluateOpposingCurrentFuelRange } = await loadModule('@/lib/corridor-physics');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      for (const ebbKts of [-6.3, -7.5, -8.0, -9.0]) {
        const res = evaluateOpposingCurrentFuelRange(110, SUR_LA_MER_ENVELOPE, ebbKts);
        expect(res.impassableAgainstCurrent).toBe(true);
        expect(res.effectiveSogKts).toBe(0);
        expect(res.effectiveRangeNM).toBe(0);
        expect(res.exceedsRange).toBe(true);
        const codes = res.findings.map((f) => f.code);
        expect(codes).toContain('CURRENT_EXCEEDS_HULL_SPEED');
        expect(codes).toContain('TIDAL_GATE_REQUIRED');
      }
    });

    it('route-builder computeCustomRoute flags impassableAgainstCurrent cleanly at -7.5 kt ebb without Infinity, NaN, or negative hours', async () => {
      const { getLegAnchorageCatalog, computeCustomRoute } = await loadModule('@/lib/route-builder');
      const { SAILOR_PASSAGES } = await loadModule('@/data/sailor-passages');
      const { evaluatePassageSeason } = await loadModule('@/lib/passage-planner');

      const passage = SAILOR_PASSAGES[8];
      const catalog = getLegAnchorageCatalog(9);
      const startStop = catalog[catalog.length - 1];
      const endStop = catalog[0];
      const conditions = {
        ...evaluatePassageSeason(passage, 6),
        effectiveWindKts: 2, // calm -> motoring at 6.8 kts
      };

      const summary = computeCustomRoute(
        passage,
        catalog,
        [startStop.id, endStop.id],
        {},
        conditions,
        new Date('2028-07-01T00:00:00Z'),
        {
          preserveOrder: true,
          direction: 'reverse',
          // Strong eastward current opposing westward track (~270°T)
          currentVector: { uKts: 7.8, vKts: 0 },
        }
      );

      expect(summary.hops[0].impassableAgainstCurrent).toBe(true);
      expect(summary.hops[0].sogKts).toBe(0);
      expect(summary.hops[0].sailHours).toBe(0);
      expect(Number.isFinite(summary.totalSailHours)).toBe(true);
      expect(summary.totalSailHours).toBeGreaterThanOrEqual(0);
      expect(summary.hops[0].fuelRangeWarning).toMatch(/TIDAL_GATE_REQUIRED/i);
    });

    it('Edge Case #12: reverses Gibraltar current cleanly for 090°T eastbound (+2.2) vs 270°T westbound (-2.2)', async () => {
      const { projectCurrentAlongPolyline } = await loadModule('@/lib/corridor-physics');

      const gibTrack = [
        [-6.0, 36.0],
        [-5.35, 36.0],
      ];
      const current = { uKts: 2.2, vKts: 0 };

      expect(projectCurrentAlongPolyline(current, gibTrack, 'forward')).toBeCloseTo(2.2, 1);
      expect(projectCurrentAlongPolyline(current, gibTrack, 'reverse')).toBeCloseTo(-2.2, 1);
    });

    it('handles undefined currentVector and out-of-range bearings (360°, -90°, 450°) cleanly', async () => {
      const { projectCurrentAlongBearing } = await loadModule('@/lib/corridor-physics');

      expect(projectCurrentAlongBearing(undefined, 90)).toBe(0);
      expect(projectCurrentAlongBearing({ uKts: 0, vKts: 2.0 }, 360)).toBe(2.0);
      expect(projectCurrentAlongBearing({ uKts: 2.0, vKts: 0 }, -90)).toBe(-2.0);
      expect(projectCurrentAlongBearing({ uKts: 2.0, vKts: 0 }, 450)).toBe(2.0);
    });

    it('handles 0-point and 1-point polylines safely in computePolylineDistanceNM without NaN', async () => {
      const { computePolylineDistanceNM } = await loadModule('@/lib/corridor-physics');

      expect(computePolylineDistanceNM([])).toBe(0);
      expect(computePolylineDistanceNM([[-79.39, 43.64]])).toBe(0);
      expect(computePolylineDistanceNM([[-79.39, 43.64], [-79.39, 43.64]])).toBe(0);
    });
  });

  // =========================================================================
  // Feature 14 Boundaries — Flagship API Validation, Prototype Safety & Auth (6 tests)
  // =========================================================================
  describe('Feature 14 Boundaries — Flagship API Security & Legacy Invariants', () => {
    it('rejects invalid flagship leg params (?leg=0, ?leg=12, ?leg=abc) on GET /api/passages/state with HTTP 400', async () => {
      const { GET } = await loadModule('@/app/api/passages/state/route');

      for (const query of ['leg=0', 'leg=12', 'leg=abc', '']) {
        const res = await GET(makeJsonRequest(`/api/passages/state?${query}`));
        expect(res.status).toBe(400);
      }
    });

    it('rejects out-of-range leg (?leg=99) on GET /api/legs/registrations with HTTP 400', async () => {
      const { GET } = await loadModule('@/app/api/legs/registrations/route');

      const res = await GET(makeJsonRequest('/api/legs/registrations?leg=99'));
      expect(res.status).toBe(400);
    });

    it('rejects prototype-pollution anchorageId (__proto__, constructor, toString) on POST /api/passages/votes with HTTP 400', async () => {
      const { POST } = await loadModule('@/app/api/passages/votes/route');
      const { cookie } = await signupAndGetCookie({ handle: 'sarah', displayName: 'Sarah' });

      for (const badId of ['__proto__', 'constructor', 'prototype', 'toString']) {
        const res = await POST(
          makeJsonRequest('/api/passages/votes', {
            method: 'POST',
            cookie,
            body: { anchorageId: badId, legNumber: 1 },
          })
        );
        expect(res.status).toBe(400);
      }
    });

    it('rejects raw JSON __proto__ key inside nightsByStop on POST /api/passages/plans with HTTP 400', async () => {
      const { POST } = await loadModule('@/app/api/passages/plans/route');
      const { cookie } = await signupAndGetCookie({ handle: 'sarah', displayName: 'Sarah' });

      const rawPayload = JSON.stringify({
        legNumber: 1,
        title: 'Proto Attack Plan',
        startStopId: 'santa-barbara-harbor',
        endStopId: 'medano-bay-cabo',
        selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
        monthIndex: 9,
      }).replace('}', ',"nightsByStop":{"__proto__":2}}');

      const res = await POST(
        makeRawJsonRequest('/api/passages/plans', rawPayload, { method: 'POST', cookie })
      );
      expect(res.status).toBe(400);
    });

    it('enforces 401 unauthenticated and 403 non-skipper isOfficial: true on POST /api/passages/plans', async () => {
      const { POST } = await loadModule('@/app/api/passages/plans/route');

      const payload = {
        legNumber: 1,
        title: 'Attempted Official Plan',
        startStopId: 'santa-barbara-harbor',
        endStopId: 'medano-bay-cabo',
        selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
        monthIndex: 9,
        isOfficial: true,
      };

      const unauth = await POST(makeJsonRequest('/api/passages/plans', { method: 'POST', body: payload }));
      expect(unauth.status).toBe(401);

      const { cookie } = await signupAndGetCookie({ handle: 'crewmember', displayName: 'Crew Member' });
      const forbidden = await POST(
        makeJsonRequest('/api/passages/plans', { method: 'POST', cookie, body: payload })
      );
      expect(forbidden.status).toBe(403);
    });

    it('never leaks passwordHash, scrypt$, or crew privateNote on public /api/legs/registrations or /api/roster reads', async () => {
      const { PUT, GET: regsGET } = await loadModule('@/app/api/legs/registrations/route');
      const { GET: rosterGET } = await loadModule('@/app/api/roster/route');

      const { cookie } = await signupAndGetCookie({ handle: 'maya', displayName: 'Maya' });
      const putRes = await PUT(
        makeJsonRequest('/api/legs/registrations', {
          method: 'PUT',
          cookie,
          body: {
            legNumber: 1,
            status: 'in',
            participationRole: 'sail_crew',
            partySize: 1,
            note: 'Public deck note',
            privateNote: 'TOP-SECRET-PASSPORT-9988',
          },
        })
      );
      expect(putRes.status).toBe(200);

      // Unauthenticated GET must strip privateNote
      const publicRegsRes = await regsGET(makeJsonRequest('/api/legs/registrations?leg=1'));
      const publicRegsText = await publicRegsRes.text();
      expect(publicRegsText).not.toContain('TOP-SECRET-PASSPORT-9988');
      expect(publicRegsText).not.toContain('passwordHash');
      expect(publicRegsText).not.toContain('scrypt$');

      const rosterRes = await rosterGET();
      const rosterText = await rosterRes.text();
      expect(rosterText).not.toContain('TOP-SECRET-PASSPORT-9988');
      expect(rosterText).not.toContain('passwordHash');
      expect(rosterText).not.toContain('scrypt$');
    });
  });
});
