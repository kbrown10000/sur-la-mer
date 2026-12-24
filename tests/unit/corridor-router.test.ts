import { describe, it, expect } from 'vitest';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { findNavigableRoutes } from '@/lib/corridor-router';
import type { CorridorEdge, NavNode, RouteGraph } from '@/types/routing';

function node(
  id: string,
  name: string,
  lat: number,
  lon: number,
  isWinterLayoverHub = false
): NavNode {
  return {
    id,
    name,
    shortName: name,
    kind: 'port',
    country: 'Test',
    customsZone: 'US',
    basinId: 'north-atlantic',
    basin: 'north_atlantic',
    waterType: 'ocean',
    lat,
    lon,
    isWinterLayoverHub,
    weatherTarget: { lat, lon, label: name, isInland: false },
  };
}

function edge(
  id: string,
  fromNodeId: string,
  toNodeId: string,
  distanceNM: number,
  overrides?: Partial<CorridorEdge>
): CorridorEdge {
  return {
    id,
    name: id,
    fromNodeId,
    toNodeId,
    reversible: true,
    sector: 'us-east-coast',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: [
      [-75, 35],
      [-70, 42],
    ],
    distanceNM,
    constraints: {
      seasonalGates: [],
      hazardTags: [],
    },
    monthly: [],
    fees: [],
    ...overrides,
  };
}

const SEA_ICE_GATE = {
  gateType: 'sea-ice-icebergs' as const,
  label: 'Gulf of St. Lawrence Sea Ice',
  windows: [
    { startMmDd: '12-01', endMmDd: '05-15', severity: 'BLOCKED' as const, note: 'Winter sea ice' },
    { startMmDd: '05-16', endMmDd: '06-15', severity: 'CAUTION' as const, note: 'Residual spring ice' },
  ],
  authority: 'CCG',
  lastVerifiedYear: 2026,
};

const SLSMC_GATE = {
  gateType: 'pleasure-craft-locks' as const,
  label: 'SLSMC Pleasure Craft Locks',
  windows: [
    { startMmDd: '10-19', endMmDd: '05-07', severity: 'BLOCKED' as const, note: 'Closed winter' },
    { startMmDd: '05-11', endMmDd: '05-14', severity: 'BLOCKED' as const, note: 'Closed pre-official gap' },
  ],
  authority: 'SLSMC',
  lastVerifiedYear: 2026,
};

const NYS_GATE = {
  gateType: 'pleasure-craft-locks' as const,
  label: 'NYS Canals Pleasure Craft Season',
  windows: [
    { startMmDd: '10-15', endMmDd: '05-14', severity: 'BLOCKED' as const, note: 'Closed winter' },
  ],
  authority: 'NYS Canal Corp',
  lastVerifiedYear: 2026,
};

const HURRICANE_GATE = {
  gateType: 'tropical-cyclone' as const,
  label: 'Atlantic Hurricane Season',
  windows: [
    { startMmDd: '06-01', endMmDd: '07-31', severity: 'CAUTION' as const, note: 'Early hurricane season' },
    { startMmDd: '08-01', endMmDd: '10-31', severity: 'BLOCKED' as const, note: 'Peak hurricane season' },
    { startMmDd: '11-01', endMmDd: '11-30', severity: 'CAUTION' as const, note: 'Late hurricane shoulder' },
  ],
  authority: 'NHC',
  lastVerifiedYear: 2026,
};

function buildTestGraph(): RouteGraph {
  const nodes = new Map<string, NavNode>([
    ['miami', node('miami', 'Miami', 25.77, -80.19, true)],
    ['norfolk', node('norfolk', 'Norfolk', 36.85, -76.29, false)],
    ['nyc', node('nyc', 'New York Harbor', 40.7, -74.02, false)],
    ['catskill', node('catskill', 'Catskill / Albany', 42.22, -73.86, false)],
    ['oswego', node('oswego', 'Oswego', 43.46, -76.51, false)],
    ['halifax', node('halifax', 'Halifax', 44.65, -63.57, false)],
    ['tadoussac', node('tadoussac', 'Tadoussac', 48.14, -69.72, false)],
    ['montreal', node('montreal', 'Montreal', 45.5, -73.55, false)],
    ['toronto', node('toronto', 'Toronto', 43.64, -79.39, false)],
    ['gibraltar', node('gibraltar', 'Gibraltar', 36.14, -5.35, false)],
    ['horta', node('horta', 'Horta, Azores', 38.53, -28.62, false)],
    ['canaries', node('canaries', 'Las Palmas', 28.14, -15.42, false)],
    ['st-lucia', node('st-lucia', 'St. Lucia', 14.07, -60.95, false)],
    ['st-martin', node('st-martin', 'St. Martin', 18.07, -63.08, true)],
    ['bermuda', node('bermuda', 'Bermuda', 32.38, -64.68, false)],
    ['isolated-island', node('isolated-island', 'Isolated Island', 0, -140, false)],
  ]);

  const edges = new Map<string, CorridorEdge>([
    // Florida -> Toronto: Seaway Mast-Up (2,620 NM)
    ['miami-to-halifax', edge('miami-to-halifax', 'miami', 'halifax', 1360)],
    ['halifax-to-tadoussac', edge('halifax-to-tadoussac', 'halifax', 'tadoussac', 700, {
      sector: 'st-lawrence-great-lakes',
      waterType: 'coastal',
      style: 'coastal-with-3day-hops',
      constraints: { seasonalGates: [SEA_ICE_GATE], hazardTags: ['sea-ice', 'icebergs-fog'] },
    })],
    ['tadoussac-to-montreal', edge('tadoussac-to-montreal', 'tadoussac', 'montreal', 250, {
      sector: 'st-lawrence-great-lakes',
      waterType: 'tidal-estuary',
      style: 'tidal-estuary',
      constraints: { tidalGateRequired: true, seasonalGates: [], hazardTags: ['strong-river-current'] },
    })],
    ['montreal-to-toronto-seaway', edge('montreal-to-toronto-seaway', 'montreal', 'toronto', 310, {
      sector: 'st-lawrence-great-lakes',
      waterType: 'inland-canal',
      style: 'canal-lock-transit',
      constraints: {
        minControllingDepthFt: 26.5,
        maxFixedAirDraftFt: 116.5,
        lockCount: 7,
        seasonalGates: [SLSMC_GATE],
        hazardTags: ['commercial-shipping'],
      },
    })],

    // Florida -> Toronto: Offshore NYC + Hudson + Eastern Erie/Oswego (1,468 NM, CONDITIONAL_MAST_DOWN)
    ['miami-to-nyc', edge('miami-to-nyc', 'miami', 'nyc', 1050)],
    ['nyc-to-catskill', edge('nyc-to-catskill', 'nyc', 'catskill', 135, {
      waterType: 'tidal-estuary',
      style: 'tidal-estuary',
      constraints: { maxFixedAirDraftFt: 135, seasonalGates: [], hazardTags: [] },
    })],
    ['catskill-to-oswego-erie', edge('catskill-to-oswego-erie', 'catskill', 'oswego', 163, {
      sector: 'inland-waterways',
      waterType: 'inland-canal',
      style: 'canal-lock-transit',
      constraints: {
        minControllingDepthFt: 14,
        maxFixedAirDraftFt: 21,
        mastUnstepPermitted: true,
        lockCount: 30,
        seasonalGates: [NYS_GATE],
        hazardTags: ['lock-overhang-risk'],
      },
    })],
    ['oswego-to-toronto', edge('oswego-to-toronto', 'oswego', 'toronto', 120, {
      sector: 'st-lawrence-great-lakes',
      waterType: 'freshwater-lake',
      style: 'freshwater-lake',
    })],

    // Blocked corridors: ICW & Chambly
    ['miami-to-norfolk-icw', edge('miami-to-norfolk-icw', 'miami', 'norfolk', 1090, {
      sector: 'inland-waterways',
      waterType: 'coastal',
      style: 'icw-coastal',
      constraints: {
        minControllingDepthFt: 7.0,
        shoalingAdvisoryFt: 6.0,
        maxFixedAirDraftFt: 56,
        limitingStructureName: 'Julia Tuttle Causeway (56 ft)',
        mastUnstepPermitted: false,
        seasonalGates: [],
        hazardTags: ['shoaling'],
      },
    })],
    ['norfolk-to-nyc', edge('norfolk-to-nyc', 'norfolk', 'nyc', 260)],
    ['catskill-to-montreal-chambly', edge('catskill-to-montreal-chambly', 'catskill', 'montreal', 220, {
      sector: 'inland-waterways',
      waterType: 'inland-canal',
      style: 'canal-lock-transit',
      constraints: {
        minControllingDepthFt: 6.5,
        maxFixedAirDraftFt: 17,
        limitingStructureName: 'Chambly Canal (6.5 ft)',
        mastUnstepPermitted: true,
        seasonalGates: [NYS_GATE],
        hazardTags: [],
      },
    })],

    // Gibraltar -> Toronto: C1 Trade-Wind Southern Arc (via st-martin winter hub) vs C2/C3 Northern Arcs
    ['gib-to-canaries', edge('gib-to-canaries', 'gibraltar', 'canaries', 700, {
      sector: 'north-atlantic-westbound',
    })],
    ['canaries-to-st-lucia-trades', edge('canaries-to-st-lucia-trades', 'canaries', 'st-lucia', 2750, {
      sector: 'north-atlantic-westbound',
      constraints: { seasonalGates: [HURRICANE_GATE], hazardTags: ['hurricane-belt'] },
    })],
    ['st-lucia-to-sxm', edge('st-lucia-to-sxm', 'st-lucia', 'st-martin', 275, {
      sector: 'caribbean',
    })],
    ['sxm-to-bermuda', edge('sxm-to-bermuda', 'st-martin', 'bermuda', 865, {
      sector: 'north-atlantic-westbound',
      constraints: { seasonalGates: [HURRICANE_GATE], hazardTags: ['hurricane-belt'] },
    })],
    ['bermuda-to-halifax', edge('bermuda-to-halifax', 'bermuda', 'halifax', 750, {
      sector: 'north-atlantic-westbound',
    })],
    ['gib-to-horta', edge('gib-to-horta', 'gibraltar', 'horta', 1030, {
      sector: 'north-atlantic-westbound',
      constraints: { seasonalGates: [], hazardTags: ['gulf-stream-north-wall'] },
    })],
    ['horta-to-bermuda', edge('horta-to-bermuda', 'horta', 'bermuda', 2150, {
      sector: 'north-atlantic-westbound',
      constraints: { seasonalGates: [], hazardTags: ['gulf-stream-north-wall'] },
    })],
    ['horta-to-halifax', edge('horta-to-halifax', 'horta', 'halifax', 1686, {
      sector: 'north-atlantic-westbound',
      constraints: { seasonalGates: [SEA_ICE_GATE], hazardTags: ['icebergs-fog', 'gulf-stream-north-wall'] },
    })],
  ]);

  return { nodes, edges };
}

describe('Two-Stage Multi-Season Pareto Corridor Pathfinder', () => {
  const graph = buildTestGraph();

  it('prunes ICW and Chambly in Stage 1 into rejectedCorridors and compares Seaway (Mast-Up) vs Erie/Oswego (Mast-Down)', () => {
    const result = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        startDateIso: '2028-06-08',
        mode: 'compare-all',
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );

    const rejectedIds = result.rejectedCorridors.map((r) => r.edgeId);
    expect(rejectedIds).toContain('miami-to-norfolk-icw');
    expect(rejectedIds).toContain('catskill-to-montreal-chambly');

    expect(result.candidates.length).toBeGreaterThanOrEqual(2);
    // #1 should be clean Mast-Up PASS via Seaway
    expect(result.candidates[0].overallVerdict).toBe('PASS');
    expect(result.candidates[0].mastUnstepRequired).toBe(false);
    expect(result.candidates[0].totalDistanceNM).toBe(2620);
    expect(result.candidates[0].label).toContain('St. Lawrence Seaway');
    expect(result.candidates[0].label).not.toContain('Erie');

    // Side-by-side Mast-Down alternative via Erie/Oswego (must NOT claim St. Lawrence Seaway)
    const erieCandidate = result.candidates.find((c) => c.mastUnstepRequired);
    expect(erieCandidate).toBeDefined();
    expect(erieCandidate?.overallVerdict).toBe('CONDITIONAL_MAST_DOWN');
    expect(erieCandidate?.totalDistanceNM).toBe(1468);
    expect(erieCandidate?.label).toContain('Erie');
    expect(erieCandidate?.label).toContain('Oswego');
    expect(erieCandidate?.label).not.toContain('St. Lawrence Seaway');
  });

  it('excludes Mast-Down Erie/Oswego when mode is mast-up-only', () => {
    const result = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        startDateIso: '2028-06-05',
        mode: 'mast-up-only',
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );

    expect(result.candidates.length).toBeGreaterThanOrEqual(1);
    expect(result.candidates.every((c) => !c.mastUnstepRequired)).toBe(true);
    expect(result.rejectedCorridors.map((r) => r.edgeId)).toContain(
      'catskill-to-oswego-erie'
    );
  });

  it('solves the Multi-Season Pathfinder Paradox: finds Voyage C1 (Gibraltar -> Toronto, Nov 15), synthesizes st-martin layover, and ranks it #1', () => {
    const result = findNavigableRoutes(
      {
        originNodeId: 'gibraltar',
        destinationNodeId: 'toronto',
        startDateIso: '2027-11-15',
        mode: 'compare-all',
        allowMultiSeasonLayovers: true,
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );

    expect(result.candidates.length).toBeGreaterThanOrEqual(1);
    const top = result.candidates[0];
    expect(top.overallVerdict).not.toBe('BLOCKED');
    expect(top.timeline.hasTemporalBlock).toBe(false);
    expect(top.scenario.layovers.length).toBeGreaterThanOrEqual(1);
    expect(top.scenario.layovers[0].nodeId).toBe('st-martin');
    expect(top.timeline.spansCalendarYears).toEqual([2027, 2028]);
    expect(top.scenario.corridorRefs.map((r) => r.edgeId)).toContain(
      'canaries-to-st-lucia-trades'
    );
  });

  it('handles disconnected nodes and unknown nodes cleanly without throwing or looping', () => {
    const disconnected = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'isolated-island',
        startDateIso: '2028-06-01',
        mode: 'compare-all',
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(disconnected.candidates).toEqual([]);
    expect(disconnected.diagnostics.length).toBeGreaterThan(0);

    const unknown = findNavigableRoutes(
      {
        originNodeId: 'nonexistent-origin',
        destinationNodeId: 'toronto',
        startDateIso: '2028-06-01',
        mode: 'compare-all',
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(unknown.candidates).toEqual([]);
    expect(unknown.diagnostics[0]).toMatch(/Unknown origin/i);
  });

  it('discovers all 4 distinct paths in a 2x2 parallel-edge multigraph and guards maxCandidates: NaN to default 3', () => {
    const multiGraph: RouteGraph = {
      nodes: new Map<string, NavNode>([
        ['a', node('a', 'Port A', 30, -80)],
        ['b', node('b', 'Port B', 34, -76)],
        ['c', node('c', 'Port C', 38, -72)],
      ]),
      edges: new Map<string, CorridorEdge>([
        ['ab-1', edge('ab-1', 'a', 'b', 100)],
        ['ab-2', edge('ab-2', 'a', 'b', 110)],
        ['bc-1', edge('bc-1', 'b', 'c', 100)],
        ['bc-2', edge('bc-2', 'b', 'c', 105)],
      ]),
    };

    const allFour = findNavigableRoutes(
      {
        originNodeId: 'a',
        destinationNodeId: 'c',
        startDateIso: '2028-06-01',
        mode: 'shortest',
        maxCandidates: 5,
      },
      multiGraph,
      SUR_LA_MER_ENVELOPE
    );
    const combinations = allFour.candidates.map((c) =>
      c.scenario.corridorRefs.map((r) => r.edgeId).join('->')
    );
    expect(combinations).toHaveLength(4);
    expect(combinations).toEqual([
      'ab-1->bc-1',
      'ab-1->bc-2',
      'ab-2->bc-1',
      'ab-2->bc-2',
    ]);

    const nanMax = findNavigableRoutes(
      {
        originNodeId: 'a',
        destinationNodeId: 'c',
        startDateIso: '2028-06-01',
        mode: 'shortest',
        maxCandidates: Number.NaN,
      },
      multiGraph,
      SUR_LA_MER_ENVELOPE
    );
    expect(nanMax.candidates).toHaveLength(3);
  });
});
