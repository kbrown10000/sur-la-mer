import { describe, expect, it } from 'vitest';
import { BASIN_BY_ID } from '@/data/network/basins-and-aliases';
import {
  CORRIDOR_EDGES,
  CORRIDOR_EDGE_MAP,
  NETWORK_CORRIDOR_EDGES,
  getCorridorById,
  getRouteGraph,
} from '@/data/network/corridors';
import {
  FLAGSHIP_CORRIDOR_EDGES,
  FLAGSHIP_VOYAGE_SCENARIO,
} from '@/data/network/flagship-adapter';
import { NAV_NODES, NAV_NODE_MAP } from '@/data/network/nodes';
import {
  CURATED_VOYAGE_PRESETS,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
  getVoyageById,
  getVoyageLegCount,
} from '@/data/network/voyage-presets';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import { CANONICAL_PORTS } from '@/data/ports';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computePolylineDistanceNM } from '@/lib/corridor-physics';
import { findNavigableRoutes } from '@/lib/corridor-router';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import { evaluateCorridorFeasibility } from '@/lib/transit-constraints';
import { TOTAL_VOYAGE_NM } from '@/lib/voyage-math';

const MEANDERING_INLAND_EDGE_IDS = new Set([
  'tadoussac-to-quebec-city',
  'quebec-city-to-montreal',
  'montreal-to-kingston-seaway',
  'nyc-to-catskill-hudson',
  'catskill-to-oswego-erie-oswego',
  'miami-to-norfolk-icw',
  'okeechobee-waterway',
  'catskill-to-montreal-champlain-chambly',
  'kingston-to-chicago-trent-severn',
  'mobile-to-chicago-great-loop',
  'welland-to-chicago',
]);

const LEGACY_DERIVED_EDGE_IDS = new Set([
  ...FLAGSHIP_CORRIDOR_EDGES.map((e) => e.id),
  'gibraltar-to-azores-westbound',
]);

describe('Seeded Maritime Graph Integrity (50 Nodes / 70 Edges)', () => {
  it('seeds exactly 50 connected NavNodes with zero orphans and valid basinIds', () => {
    expect(NAV_NODES).toHaveLength(50);
    expect(NAV_NODE_MAP.size).toBe(50);

    const degree = new Map<string, number>();
    for (const node of NAV_NODES) {
      degree.set(node.id, 0);
      expect(BASIN_BY_ID.has(node.basinId)).toBe(true);
    }

    for (const edge of CORRIDOR_EDGES) {
      expect(
        NAV_NODE_MAP.has(edge.fromNodeId),
        `Missing fromNodeId '${edge.fromNodeId}' on '${edge.id}'`
      ).toBe(true);
      expect(
        NAV_NODE_MAP.has(edge.toNodeId),
        `Missing toNodeId '${edge.toNodeId}' on '${edge.id}'`
      ).toBe(true);
      degree.set(edge.fromNodeId, (degree.get(edge.fromNodeId) ?? 0) + 1);
      degree.set(edge.toNodeId, (degree.get(edge.toNodeId) ?? 0) + 1);
    }

    for (const [nodeId, deg] of degree.entries()) {
      expect(deg, `Orphaned node '${nodeId}' has degree 0`).toBeGreaterThanOrEqual(1);
    }
  });

  it('preserves verbatim flagship port coordinates, Bermuda non-hub flag, and Toronto berthing dossier', () => {
    for (const port of CANONICAL_PORTS) {
      const node = NAV_NODE_MAP.get(port.slug);
      expect(node).toBeDefined();
      expect(node?.portSlug).toBe(port.slug);
      expect(node?.lat).toBe(port.coordinates.lat);
      expect(node?.lon).toBe(port.coordinates.lon);
    }

    expect(NAV_NODE_MAP.get('bermuda')?.isWinterLayoverHub).toBe(false);
    expect(NAV_NODE_MAP.get('st-martin')?.isWinterLayoverHub).toBe(true);
    expect(NAV_NODE_MAP.get('antigua')?.isWinterLayoverHub).toBe(true);
    expect(NAV_NODE_MAP.get('miami')?.isWinterLayoverHub).toBe(true);

    const toronto = NAV_NODE_MAP.get('toronto')!;
    expect(toronto.lat).toBe(43.6363);
    expect(toronto.lon).toBe(-79.3915);
    expect(toronto.maxTransientLoaFt).toBe(50);
    expect(toronto.berthingNotes).toMatch(/Quay West/i);
    expect(toronto.berthingNotes).toMatch(/John Quay/i);
    expect(toronto.berthingNotes).toMatch(/HTO Park West/i);
    expect(toronto.berthingNotes).toMatch(/RCYC/i);
    expect(toronto.berthingNotes).toMatch(/Port Credit/i);
  });

  it('seeds exactly 70 CorridorEdges (11 flagship + 59 network) with valid endpoints, 12-month climatology, and verified polyline lengths', () => {
    expect(FLAGSHIP_CORRIDOR_EDGES).toHaveLength(11);
    expect(NETWORK_CORRIDOR_EDGES).toHaveLength(59);
    expect(CORRIDOR_EDGES).toHaveLength(70);
    expect(CORRIDOR_EDGE_MAP.size).toBe(70);

    for (const edge of CORRIDOR_EDGES) {
      const fromNode = NAV_NODE_MAP.get(edge.fromNodeId)!;
      const toNode = NAV_NODE_MAP.get(edge.toNodeId)!;

      // Exact endpoint anchor match
      expect(edge.waypoints.length).toBeGreaterThanOrEqual(2);
      expect(edge.waypoints[0]).toEqual([fromNode.lon, fromNode.lat]);
      expect(edge.waypoints[edge.waypoints.length - 1]).toEqual([
        toNode.lon,
        toNode.lat,
      ]);

      // 12-month climatology integrity
      expect(edge.monthly).toHaveLength(12);
      expect(edge.monthly.map((m) => m.monthIndex)).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
      ]);

      // Polyline Haversine distance verification
      const haversineNM = computePolylineDistanceNM(edge.waypoints);
      if (MEANDERING_INLAND_EDGE_IDS.has(edge.id)) {
        // Inland rivers/canals/ICW: meandered channel length >= Haversine centerline and within realistic meander factor
        const maxMeanderFactor =
          edge.id === 'mobile-to-chicago-great-loop' ? 2.0 : 1.35;
        expect(
          edge.distanceNM,
          `${edge.id}: seeded ${edge.distanceNM} NM vs Haversine ${haversineNM} NM`
        ).toBeGreaterThanOrEqual(haversineNM * 0.92);
        expect(
          edge.distanceNM,
          `${edge.id}: seeded ${edge.distanceNM} NM exceeds ${maxMeanderFactor}x Haversine ${haversineNM} NM`
        ).toBeLessThanOrEqual(haversineNM * maxMeanderFactor);
      } else {
        const tolerance = LEGACY_DERIVED_EDGE_IDS.has(edge.id) ? 0.1 : 0.08;
        const relError =
          Math.abs(haversineNM - edge.distanceNM) / edge.distanceNM;
        expect(
          relError,
          `${edge.id}: Haversine ${haversineNM} NM vs seeded ${edge.distanceNM} NM (err ${(relError * 100).toFixed(1)}%)`
        ).toBeLessThanOrEqual(tolerance);
      }
    }
  });

  it('encodes USACE Notice 2026-020 on okeechobee-waterway and SLSMC May 11-14 gap on montreal-to-kingston-seaway', () => {
    const okeechobee = getCorridorById('okeechobee-waterway')!;
    const closure = okeechobee.constraints.seasonalGates[0]?.specificClosureIso;
    expect(closure?.start).toBe('2027-03-01');
    expect(closure?.end).toBe('2027-06-30');
    expect(closure?.severity).toBe('BLOCKED');
    expect(closure?.note).toMatch(/Ortona/i);
    expect(closure?.note).toMatch(/W\.P\. Franklin/i);
    expect(okeechobee.constraints.seasonalGates[0]?.authority).toMatch(
      /2026-020/
    );

    const seaway = getCorridorById('montreal-to-kingston-seaway')!;
    expect(seaway.constraints.lockCount).toBe(7);
    const may12 = new Date(Date.UTC(2028, 4, 12));
    const may12Eval = evaluateCorridorFeasibility(
      seaway,
      SUR_LA_MER_ENVELOPE,
      may12,
      may12
    );
    expect(may12Eval.verdict).toBe('BLOCKED');
    expect(may12Eval.findings.some((f) => f.code === 'LOCK_SEASON_CLOSED')).toBe(
      true
    );

    const july1 = new Date(Date.UTC(2028, 6, 1));
    const july1Eval = evaluateCorridorFeasibility(
      seaway,
      SUR_LA_MER_ENVELOPE,
      july1,
      july1
    );
    expect(july1Eval.verdict).toBe('PASS');
  });
});

describe('9 Curated Voyage Presets, Live Timelines & Pathfinder Integration', () => {
  it('exports exactly 9 canonical presets with exact corridor distance sums, shortTitle/regionGroup, and zero Welland Canal usage on Toronto routes', () => {
    expect(CURATED_VOYAGE_PRESETS).toHaveLength(9);
    expect(CURATED_VOYAGE_PRESETS.map((p) => p.id)).toEqual([
      'sb-to-amalfi-2027',
      'sb-to-lake-america-seaway',
      'fl-to-toronto-seaway',
      'fl-to-toronto-erie',
      'gibraltar-to-toronto-trades',
      'sb-to-south-pacific',
      'gibraltar-to-greece-croatia',
      'caribbean-island-hop',
      'maine-to-greenland',
    ]);

    const expectedDistances: Record<string, number> = {
      'sb-to-amalfi-2027': TOTAL_VOYAGE_NM, // 9,350 NM
      'sb-to-lake-america-seaway': 7082,
      'fl-to-toronto-seaway': 2620,
      'fl-to-toronto-erie': 1468,
      'gibraltar-to-toronto-trades': 6600,
      'sb-to-south-pacific': 7060,
      'gibraltar-to-greece-croatia': 1820,
      'caribbean-island-hop': 940,
      'maine-to-greenland': 1880,
    };

    for (const preset of CURATED_VOYAGE_PRESETS) {
      expect(preset.shortTitle && preset.shortTitle.length > 0).toBe(true);
      expect(preset.regionGroup).toBeDefined();

      const sum = preset.corridorRefs.reduce((acc, ref) => {
        const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
        expect(edge, `Missing edge '${ref.edgeId}' in '${preset.id}'`).toBeDefined();
        return acc + edge!.distanceNM;
      }, 0);
      expect(sum, `Preset '${preset.id}' distance mismatch`).toBe(
        expectedDistances[preset.id]
      );

      if (preset.destinationNodeId === 'toronto') {
        expect(
          preset.corridorRefs.some((r) => r.edgeId.includes('welland'))
        ).toBe(false);
      }

      expect(getVoyageById(preset.id)?.id).toBe(preset.id);
      expect(getVoyageLegCount(preset.id)).toBe(preset.corridorRefs.length);
    }

    // Legacy fallback leg count stays 11
    expect(getVoyageLegCount('sb-to-amalfi-2027')).toBe(11);
    expect(getVoyageLegCount('unknown-voyage')).toBe(11);
    expect(SAILOR_PASSAGES).toHaveLength(11);
  });

  it('evaluates all 9 curated presets cleanly via computeVoyageTimeline for S/V Sur La Mer', () => {
    const flagshipTimeline = computeVoyageTimeline(
      FLAGSHIP_VOYAGE_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      FLAGSHIP_VOYAGE_SCENARIO.defaultStartDateIso
    );
    expect(flagshipTimeline.totalDistanceNM).toBe(9350);
    expect(flagshipTimeline.overallVerdict).toBe('PASS');

    const a2Timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );
    expect(a2Timeline.totalDistanceNM).toBe(7082);
    expect(a2Timeline.overallVerdict).toBe('PASS');
    expect(a2Timeline.mastUnstepRequired).toBe(false);
    expect(a2Timeline.layovers).toHaveLength(1);
    expect(a2Timeline.layovers[0].nodeId).toBe('miami');
    expect(a2Timeline.layovers[0].stayDays).toBeGreaterThanOrEqual(60);
    expect(a2Timeline.layovers[0].stayDays).toBeLessThanOrEqual(75);

    const b1Timeline = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B1_SCENARIO.defaultStartDateIso
    );
    expect(b1Timeline.totalDistanceNM).toBe(2620);
    expect(b1Timeline.totalLocks).toBe(7);
    expect(b1Timeline.overallVerdict).toBe('PASS');
    expect(b1Timeline.mastUnstepRequired).toBe(false);

    const b2Timeline = computeVoyageTimeline(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B2_SCENARIO.defaultStartDateIso
    );
    expect(b2Timeline.totalDistanceNM).toBe(1468);
    expect(b2Timeline.totalLocks).toBe(30);
    expect(b2Timeline.overallVerdict).toBe('CONDITIONAL_MAST_DOWN');
    expect(b2Timeline.mastUnstepRequired).toBe(true);

    const c1Timeline = computeVoyageTimeline(
      VOYAGE_C1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_C1_SCENARIO.defaultStartDateIso
    );
    expect(c1Timeline.totalDistanceNM).toBe(6600);
    expect(c1Timeline.overallVerdict).toBe('PASS');
    expect(c1Timeline.mastUnstepRequired).toBe(false);
    expect(c1Timeline.spansCalendarYears).toEqual([2027, 2028]);
    expect(c1Timeline.layovers).toHaveLength(1);
    expect(c1Timeline.layovers[0].nodeId).toBe('st-martin');

    // Verify all 4 Phase 4B global presets compile with mast-up PASS verdicts
    for (const [presetId, expectedNM] of [
      ['sb-to-south-pacific', 7060],
      ['gibraltar-to-greece-croatia', 1820],
      ['caribbean-island-hop', 940],
      ['maine-to-greenland', 1880],
    ] as const) {
      const scenario = getVoyageById(presetId)!;
      expect(scenario).toBeDefined();
      const tl = computeVoyageTimeline(
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        scenario.defaultStartDateIso
      );
      expect(tl.totalDistanceNM).toBe(expectedNM);
      expect(tl.overallVerdict).toBe('PASS');
      expect(tl.mastUnstepRequired).toBe(false);
    }
  });

  it('finds Pareto-distinct mast-up & mast-down corridors on the live 50-node / 70-edge graph for Voyages A, B, and C', () => {
    const graph = getRouteGraph();

    // Voyage B: Miami -> Toronto (compare-all surfaces Seaway Mast-Up + Erie/Oswego Mast-Down and rejects ICW & Chambly)
    const bSearch = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        startDateIso: '2028-05-18',
        mode: 'compare-all',
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(bSearch.candidates.length).toBeGreaterThanOrEqual(2);
    expect(
      bSearch.candidates.some((c) => !c.mastUnstepRequired)
    ).toBe(true);
    expect(
      bSearch.candidates.some((c) => c.mastUnstepRequired)
    ).toBe(true);
    const rejectedIds = bSearch.rejectedCorridors.map((r) => r.edgeId);
    expect(rejectedIds).toContain('miami-to-norfolk-icw');
    expect(rejectedIds).toContain('catskill-to-montreal-champlain-chambly');
    expect(rejectedIds).toContain('okeechobee-waterway');
    expect(rejectedIds).toContain('kingston-to-chicago-trent-severn');

    // Voyage C: Gibraltar -> Toronto departing Nov 15 synthesizes Caribbean winter layover & ranks Trade-Wind Southern Arc #1
    const cSearch = findNavigableRoutes(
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
    expect(cSearch.candidates.length).toBeGreaterThanOrEqual(1);
    const topC = cSearch.candidates[0];
    expect(topC.overallVerdict).not.toBe('BLOCKED');
    expect(topC.mastUnstepRequired).toBe(false);
    expect(topC.timeline.layovers.length).toBeGreaterThanOrEqual(1);
    expect(topC.timeline.spansCalendarYears.length).toBeGreaterThanOrEqual(2);
    expect(
      topC.scenario.corridorRefs.some((r) => r.edgeId === 'canaries-to-st-lucia-trades')
    ).toBe(true);

    // Voyage A: Santa Barbara -> Toronto mast-up-only discovers continuous Seaway path with spring staging layover
    const aSearch = findNavigableRoutes(
      {
        originNodeId: 'santa-barbara',
        destinationNodeId: 'toronto',
        startDateIso: '2027-10-28',
        mode: 'mast-up-only',
        allowMultiSeasonLayovers: true,
        maxCandidates: 2,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(aSearch.candidates.length).toBeGreaterThanOrEqual(1);
    expect(aSearch.candidates[0].overallVerdict).not.toBe('BLOCKED');
    expect(aSearch.candidates[0].mastUnstepRequired).toBe(false);
  });

  it('keeps Panama Canal playbook updated to ACP Form 4352 Rev. May 26, 2026', () => {
    const panamaPlaybook = BLUEWATER_PLAYBOOKS.find(
      (p) => p.id === 'panama-canal'
    );
    expect(panamaPlaybook).toBeDefined();
    const financeStep = panamaPlaybook?.stepsOrRules.find((s) =>
      s.title.includes('Financial Breakdown')
    );
    expect(financeStep?.description).toContain('ACP Form 4352');
    expect(financeStep?.description).toContain('$3,975');
    expect(financeStep?.description).toContain('$1,060');
    expect(financeStep?.description).toContain('$2,940');
    expect(financeStep?.description).not.toContain('$1,750');
  });

  it('has zero duplicate directed arcs across all 46 expanded edges and ranks canonical C2 South-Arc #1 on Gibraltar -> Toronto (May 15, 2028)', () => {
    const directedKeys = new Set<string>();
    for (const edge of CORRIDOR_EDGES) {
      const fwdKey = `${edge.fromNodeId}->${edge.toNodeId}`;
      expect(
        directedKeys.has(fwdKey),
        `Duplicate directed arc '${fwdKey}' on edge '${edge.id}'`
      ).toBe(false);
      directedKeys.add(fwdKey);

      if (edge.reversible) {
        const revKey = `${edge.toNodeId}->${edge.fromNodeId}`;
        expect(
          directedKeys.has(revKey),
          `Duplicate reverse directed arc '${revKey}' on edge '${edge.id}'`
        ).toBe(false);
        directedKeys.add(revKey);
      }
    }

    expect(getCorridorById('bermuda-to-horta')?.reversible).toBe(false);
    expect(getCorridorById('horta-to-gibraltar')?.reversible).toBe(false);

    const graph = getRouteGraph();
    for (const mode of ['compare-all', 'mast-up-only', 'lowest-risk'] as const) {
      const res = findNavigableRoutes(
        {
          originNodeId: 'gibraltar',
          destinationNodeId: 'toronto',
          startDateIso: '2028-05-15',
          mode,
          maxCandidates: 3,
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );
      expect(res.candidates.length).toBeGreaterThanOrEqual(1);
      const top = res.candidates[0];
      expect(top.totalDistanceNM).toBe(5190);
      expect(
        top.scenario.corridorRefs.some(
          (r) => r.edgeId === 'azores-to-bermuda-westbound'
        )
      ).toBe(true);
      expect(
        top.scenario.corridorRefs.some((r) => r.edgeId === 'bermuda-to-horta')
      ).toBe(false);
    }
  });

  it('ranks direct 2,620 NM Seaway #1 and 1,468 NM Erie-Oswego #2 for Miami -> Toronto on May 15 (no Azores boomerang)', () => {
    const bermudaHorta = getCorridorById('bermuda-to-horta')!;
    const hortaGibraltar = getCorridorById('horta-to-gibraltar')!;
    const jun15 = new Date(Date.UTC(2028, 5, 15));
    expect(
      evaluateCorridorFeasibility(bermudaHorta, SUR_LA_MER_ENVELOPE, jun15, jun15)
        .verdict
    ).toBe('CAUTION');
    expect(
      evaluateCorridorFeasibility(
        hortaGibraltar,
        SUR_LA_MER_ENVELOPE,
        jun15,
        jun15
      ).verdict
    ).toBe('CAUTION');

    const graph = getRouteGraph();
    for (const mode of ['compare-all', 'lowest-risk'] as const) {
      const res = findNavigableRoutes(
        {
          originNodeId: 'miami',
          destinationNodeId: 'toronto',
          startDateIso: '2028-05-15',
          mode,
          maxCandidates: 5,
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );
      expect(res.candidates.length).toBeGreaterThanOrEqual(2);
      expect(res.candidates[0].totalDistanceNM).toBe(2620);
      expect(res.candidates[0].mastUnstepRequired).toBe(false);
      expect(res.candidates[1].totalDistanceNM).toBe(1468);
      expect(res.candidates[1].mastUnstepRequired).toBe(true);
    }
  });

  it('keeps Great Lakes, Gaspé, and Bahamas polylines strictly clear of known land shortcuts', () => {
    const interpLatAtLon = (
      pts: [number, number][],
      targetLon: number
    ): number[] => {
      const lats: number[] = [];
      for (let i = 0; i < pts.length - 1; i += 1) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        if (
          (x1 <= targetLon && targetLon <= x2) ||
          (x2 <= targetLon && targetLon <= x1)
        ) {
          if (x1 === x2) continue;
          const t = (targetLon - x1) / (x2 - x1);
          lats.push(y1 + t * (y2 - y1));
        }
      }
      return lats;
    };

    const interpLonAtLat = (
      pts: [number, number][],
      targetLat: number
    ): number[] => {
      const lons: number[] = [];
      for (let i = 0; i < pts.length - 1; i += 1) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        if (
          (y1 <= targetLat && targetLat <= y2) ||
          (y2 <= targetLat && targetLat <= y1)
        ) {
          if (y1 === y2) continue;
          const t = (targetLat - y1) / (y2 - y1);
          lons.push(x1 + t * (x2 - x1));
        }
      }
      return lons;
    };

    // welland-to-chicago: south of Point Pelee (41.91N at -82.51W), east of Presque Isle (-83.43W at 45.28N), north of Waugoshance Pt (45.76N at -85.01W)
    const welland = getCorridorById('welland-to-chicago')!;
    const peleeLats = interpLatAtLon(welland.waypoints, -82.51).filter(
      (lat) => lat < 42.3
    );
    expect(peleeLats.length).toBeGreaterThanOrEqual(1);
    for (const lat of peleeLats) {
      expect(lat).toBeLessThan(41.91);
    }

    const presqueLons = interpLonAtLat(welland.waypoints, 45.28).filter(
      (lon) => lon > -84.5
    );
    expect(presqueLons.length).toBeGreaterThanOrEqual(1);
    for (const lon of presqueLons) {
      expect(lon).toBeGreaterThan(-83.43);
    }

    const waugoshanceWelland = interpLatAtLon(welland.waypoints, -85.01);
    expect(waugoshanceWelland.length).toBeGreaterThanOrEqual(1);
    for (const lat of waugoshanceWelland) {
      expect(lat).toBeGreaterThan(45.76);
    }

    // kingston-to-chicago-trent-severn: north/west of Emmet (45.76N at -85.00W), Charlevoix (45.32N at -85.40W), Leelanau (45.18N at -85.70W)
    const trent = getCorridorById('kingston-to-chicago-trent-severn')!;
    expect(interpLatAtLon(trent.waypoints, -85.0)[0]).toBeGreaterThan(45.76);
    expect(interpLatAtLon(trent.waypoints, -85.4)[0]).toBeGreaterThan(45.32);
    expect(interpLatAtLon(trent.waypoints, -85.7)[0]).toBeGreaterThan(45.18);

    // Cove Island (Main Channel north of 45.33°N at -81.75°W) on Trent-Severn
    const coveLats = interpLatAtLon(trent.waypoints, -81.75);
    expect(coveLats.length).toBeGreaterThanOrEqual(1);
    for (const lat of coveLats) {
      expect(lat).toBeGreaterThan(45.33);
    }

    // Island clearances on both welland-to-chicago & kingston-to-chicago-trent-severn
    for (const glEdge of [welland, trent]) {
      // Bois Blanc Island (South Channel: lat < 45.73°N at -84.45°W)
      const boisBlancLats = interpLatAtLon(glEdge.waypoints, -84.45);
      expect(boisBlancLats.length).toBeGreaterThanOrEqual(1);
      for (const lat of boisBlancLats) {
        expect(lat).toBeLessThan(45.73);
      }

      // Beaver Island (Beaver Island Passage: lon > -85.485°W at 45.65°N)
      const beaverLons = interpLonAtLat(glEdge.waypoints, 45.65).filter(
        (lon) => lon < -84.8
      );
      expect(beaverLons.length).toBeGreaterThanOrEqual(1);
      for (const lon of beaverLons) {
        expect(lon).toBeGreaterThan(-85.485);
      }

      // South Fox Island (lat < 45.38°N at -85.80°W)
      const southFoxLats = interpLatAtLon(glEdge.waypoints, -85.8);
      expect(southFoxLats.length).toBeGreaterThanOrEqual(1);
      for (const lat of southFoxLats) {
        expect(lat).toBeLessThan(45.38);
      }

      // North Manitou Island (open Lake Michigan west of island: lon < -86.05°W at 45.14°N)
      const northManitouLons = interpLonAtLat(glEdge.waypoints, 45.14).filter(
        (lon) => lon < -85.0
      );
      expect(northManitouLons.length).toBeGreaterThanOrEqual(1);
      for (const lon of northManitouLons) {
        expect(lon).toBeLessThan(-86.05);
      }
    }

    // cabot-to-tadoussac: cleanly offshore north of Sainte-Anne-des-Monts (49.13N at -66.49W)
    const cabot = getCorridorById('cabot-to-tadoussac')!;
    expect(interpLatAtLon(cabot.waypoints, -66.49)[0]).toBeGreaterThan(49.2);

    // st-martin-to-nassau: cleanly south of Eleuthera south tip (24.61N at -76.15W)
    const stMartinNassau = getCorridorById('st-martin-to-nassau')!;
    expect(interpLatAtLon(stMartinNassau.waypoints, -76.15)[0]).toBeLessThan(
      24.55
    );
  });
});
