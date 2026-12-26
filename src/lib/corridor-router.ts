import { computeAntimeridianSafeBounds } from '@/lib/geo-antimeridian';
import {
  computeVoyageTimeline,
  parseUtcIsoDate,
  proposeLayoverBlocks,
} from '@/lib/layover-engine';
import { evaluateCorridorFeasibility } from '@/lib/transit-constraints';
import type {
  CorridorEdge,
  CorridorRef,
  FeasibilityFinding,
  FeasibilityResult,
  FeasibilityVerdict,
  GeoBounds,
  NavNode,
  RankedRouteCandidate,
  RejectedCorridorDiagnostic,
  RouteGraph,
  RouteOptimizationMode,
  RouteQuery,
  RouteSearchResult,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

interface DirectedArc {
  arcKey: string;
  edge: CorridorEdge;
  direction: 'forward' | 'reverse';
  fromNodeId: string;
  toNodeId: string;
  physicalResult: FeasibilityResult;
}

interface WeightedPath {
  key: string;
  nodeIds: string[];
  arcs: DirectedArc[];
  cost: number;
}

const VERDICT_SORT_RANK: Record<FeasibilityVerdict, number> = {
  PASS: 0,
  CAUTION: 1,
  CONDITIONAL_MAST_DOWN: 2,
  BLOCKED: 3,
};

const HAZARD_RISK_WEIGHTS: Record<string, number> = {
  'icebergs-fog': 320,
  'sea-ice': 380,
  'storisen-pack-ice': 360,
  'hurricane-belt': 140,
  'meltemi-bora': 150,
  'atoll-passes': 130,
  'gap-winds': 120,
  'gulf-stream-north-wall': 110,
  'itcz-squalls': 100,
  'strong-river-current': 80,
  'lock-overhang-risk': 220,
  shoaling: 160,
  'orca-contour': 60,
  'commercial-shipping': 40,
};

function pathKey(arcs: DirectedArc[]): string {
  return arcs.map((a) => a.arcKey).join('|');
}

function dijkstraSimplePath(
  originNodeId: string,
  destNodeId: string,
  adjacency: ReadonlyMap<string, DirectedArc[]>,
  weightFn: (arc: DirectedArc) => number,
  bannedNodes: ReadonlySet<string>,
  bannedArcKeys: ReadonlySet<string>
): WeightedPath | null {
  if (bannedNodes.has(originNodeId) || bannedNodes.has(destNodeId)) {
    return null;
  }

  const dist = new Map<string, number>([[originNodeId, 0]]);
  const prevArc = new Map<string, DirectedArc>();
  const visited = new Set<string>();
  const frontier = new Set<string>([originNodeId]);

  while (frontier.size > 0) {
    let current: string | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const nodeId of frontier) {
      const d = dist.get(nodeId) ?? Number.POSITIVE_INFINITY;
      if (d < bestDist) {
        bestDist = d;
        current = nodeId;
      }
    }

    if (current === null || !Number.isFinite(bestDist)) {
      break;
    }

    frontier.delete(current);
    if (visited.has(current)) {
      continue;
    }
    visited.add(current);

    if (current === destNodeId) {
      break;
    }

    const outgoing = adjacency.get(current) ?? [];
    for (const arc of outgoing) {
      if (bannedArcKeys.has(arc.arcKey) || bannedNodes.has(arc.toNodeId)) {
        continue;
      }
      if (visited.has(arc.toNodeId)) {
        continue;
      }
      const weight = Math.max(0.01, weightFn(arc));
      const alt = bestDist + weight;
      if (alt < (dist.get(arc.toNodeId) ?? Number.POSITIVE_INFINITY)) {
        dist.set(arc.toNodeId, alt);
        prevArc.set(arc.toNodeId, arc);
        frontier.add(arc.toNodeId);
      }
    }
  }

  if (!prevArc.has(destNodeId)) {
    return null;
  }

  const arcs: DirectedArc[] = [];
  const nodeIds: string[] = [destNodeId];
  let cursor = destNodeId;
  const guard = new Set<string>([destNodeId]);

  while (cursor !== originNodeId) {
    const arc = prevArc.get(cursor);
    if (!arc || guard.has(arc.fromNodeId)) {
      return null;
    }
    arcs.push(arc);
    cursor = arc.fromNodeId;
    guard.add(cursor);
    nodeIds.push(cursor);
  }

  arcs.reverse();
  nodeIds.reverse();

  return {
    key: pathKey(arcs),
    nodeIds,
    arcs,
    cost: dist.get(destNodeId) ?? 0,
  };
}

function yenKShortestPaths(
  originNodeId: string,
  destNodeId: string,
  adjacency: ReadonlyMap<string, DirectedArc[]>,
  weightFn: (arc: DirectedArc) => number,
  k: number
): WeightedPath[] {
  const confirmed: WeightedPath[] = [];
  const confirmedKeys = new Set<string>();
  const candidates: WeightedPath[] = [];
  const candidateKeys = new Set<string>();

  const first = dijkstraSimplePath(
    originNodeId,
    destNodeId,
    adjacency,
    weightFn,
    new Set(),
    new Set()
  );
  if (!first) {
    return [];
  }

  confirmed.push(first);
  confirmedKeys.add(first.key);

  for (let i = 1; i < k; i += 1) {
    const prevPath = confirmed[i - 1];

    for (let spurIdx = 0; spurIdx < prevPath.arcs.length; spurIdx += 1) {
      const spurNode = prevPath.nodeIds[spurIdx];
      const rootNodes = prevPath.nodeIds.slice(0, spurIdx + 1);
      const rootArcs = prevPath.arcs.slice(0, spurIdx);

      const bannedArcKeys = new Set<string>();
      for (const existing of confirmed) {
        if (existing.arcs.length <= spurIdx) {
          continue;
        }
        let sameRoot = true;
        for (let r = 0; r < spurIdx; r += 1) {
          if (existing.arcs[r].arcKey !== rootArcs[r].arcKey) {
            sameRoot = false;
            break;
          }
        }
        if (sameRoot && existing.arcs[spurIdx]) {
          bannedArcKeys.add(existing.arcs[spurIdx].arcKey);
        }
      }

      const bannedNodes = new Set<string>(rootNodes.slice(0, -1));
      const spurPath = dijkstraSimplePath(
        spurNode,
        destNodeId,
        adjacency,
        weightFn,
        bannedNodes,
        bannedArcKeys
      );

      if (!spurPath) {
        continue;
      }

      const totalArcs = [...rootArcs, ...spurPath.arcs];
      const totalNodes = [...rootNodes.slice(0, -1), ...spurPath.nodeIds];
      const combinedKey = pathKey(totalArcs);
      if (confirmedKeys.has(combinedKey) || candidateKeys.has(combinedKey)) {
        continue;
      }

      const rootCost = rootArcs.reduce(
        (sum, arc) => sum + Math.max(0.01, weightFn(arc)),
        0
      );
      candidates.push({
        key: combinedKey,
        nodeIds: totalNodes,
        arcs: totalArcs,
        cost: rootCost + spurPath.cost,
      });
      candidateKeys.add(combinedKey);
    }

    if (candidates.length === 0) {
      break;
    }

    candidates.sort((a, b) => a.cost - b.cost);
    const next = candidates.shift()!;
    candidateKeys.delete(next.key);
    confirmed.push(next);
    confirmedKeys.add(next.key);
  }

  return confirmed;
}

function computeDynamicBounds(
  arcs: DirectedArc[],
  nodes: ReadonlyMap<string, NavNode>
): GeoBounds {
  const coords: [number, number][] = [];

  for (const arc of arcs) {
    for (const [lon, lat] of arc.edge.waypoints) {
      if (Number.isFinite(lon) && Number.isFinite(lat)) {
        coords.push([lon, lat]);
      }
    }
    const fromNode = nodes.get(arc.fromNodeId);
    const toNode = nodes.get(arc.toNodeId);
    if (fromNode && Number.isFinite(fromNode.lon) && Number.isFinite(fromNode.lat)) {
      coords.push([fromNode.lon, fromNode.lat]);
    }
    if (toNode && Number.isFinite(toNode.lon) && Number.isFinite(toNode.lat)) {
      coords.push([toNode.lon, toNode.lat]);
    }
  }

  if (coords.length === 0) {
    return { lonMin: -126, lonMax: 20.5, latMin: 4, latMax: 56 };
  }

  const rawBounds = computeAntimeridianSafeBounds(coords, 0);
  const lonPad = Math.max(2, (rawBounds.lonMax - rawBounds.lonMin) * 0.08);
  const latPad = Math.max(2, (rawBounds.latMax - rawBounds.latMin) * 0.08);

  const minLonLimit = rawBounds.crossesAntimeridian ? 0 : -180;
  const maxLonLimit = rawBounds.crossesAntimeridian ? 360 : 180;

  return {
    lonMin: Number(Math.max(minLonLimit, rawBounds.lonMin - lonPad).toFixed(2)),
    lonMax: Number(Math.min(maxLonLimit, rawBounds.lonMax + lonPad).toFixed(2)),
    latMin: Number(Math.max(-85, rawBounds.latMin - latPad).toFixed(2)),
    latMax: Number(Math.min(85, rawBounds.latMax + latPad).toFixed(2)),
  };
}

function buildCandidateLabel(
  originNode: NavNode,
  destNode: NavNode,
  arcs: DirectedArc[],
  timeline: VoyageTimelineResult,
  viaNodeIds: string[] = [],
  nodes?: ReadonlyMap<string, NavNode>
): string {
  const viaHints: string[] = [];
  if (viaNodeIds.length > 0 && nodes) {
    for (const vId of viaNodeIds) {
      const label = nodes.get(vId)?.shortName;
      if (label && !viaHints.includes(label)) {
        viaHints.push(label);
      }
    }
  }
  const hasSeaway = arcs.some(
    (a) =>
      a.edge.id.includes('seaway') ||
      a.edge.id.includes('st-lawrence') ||
      a.edge.id.includes('tadoussac') ||
      a.edge.id.includes('quebec')
  );
  const hasErie = arcs.some(
    (a) => a.edge.id.includes('erie') || a.edge.id.includes('oswego')
  );
  const hasTrades = arcs.some(
    (a) => a.edge.id.includes('trades') || a.edge.id.includes('canaries')
  );

  if (hasTrades && !viaHints.includes('Trade-Wind Arc')) viaHints.push('Trade-Wind Arc');
  if (hasSeaway && !viaHints.includes('St. Lawrence Seaway')) {
    viaHints.push('St. Lawrence Seaway');
  }
  if (hasErie && !viaHints.includes('Hudson / Erie–Oswego')) {
    viaHints.push('Hudson / Erie–Oswego');
  }

  const globalRegionHints: ReadonlyArray<{ pattern: RegExp; label: string }> = [
    { pattern: /hawaii|honolulu/i, label: 'Hawaii' },
    { pattern: /tahiti|marquesas|papeete/i, label: 'Tahiti' },
    { pattern: /fiji|denarau/i, label: 'Fiji' },
    { pattern: /corfu/i, label: 'Corfu' },
    { pattern: /split|dubrovnik|adriatic/i, label: 'Adriatic' },
    { pattern: /athens|aegean|cyclades/i, label: 'Aegean' },
    { pattern: /bvi|tortola/i, label: 'BVI' },
    { pattern: /grenada|grenadines/i, label: 'Grenadines' },
    { pattern: /curacao|bonaire|aruba/i, label: 'ABC Islands' },
    { pattern: /greenland|nuuk|qaqortoq/i, label: 'Greenland' },
  ];
  for (const hint of globalRegionHints) {
    const matchesArc = arcs.some(
      (a) =>
        hint.pattern.test(a.edge.id) ||
        hint.pattern.test(a.fromNodeId) ||
        hint.pattern.test(a.toNodeId)
    );
    if (
      matchesArc &&
      !viaHints.includes(hint.label) &&
      !hint.pattern.test(originNode.id) &&
      !hint.pattern.test(destNode.id)
    ) {
      viaHints.push(hint.label);
    }
  }

  if (timeline.layovers.length > 0) {
    viaHints.push(`Layover: ${timeline.layovers[0].nodeName}`);
  }
  const rigTag = timeline.mastUnstepRequired ? 'Mast-Down' : 'Mast-Up';
  const viaSuffix = viaHints.length > 0 ? ` via ${viaHints.join(' · ')}` : '';
  return `${originNode.shortName} → ${destNode.shortName}${viaSuffix} (${rigTag})`;
}

function buildRejectionSummary(
  edge: CorridorEdge,
  reasons: FeasibilityFinding[]
): string {
  if (reasons.length === 0) {
    return `${edge.name} is blocked for this vessel configuration.`;
  }
  const parts = reasons.map((r) => {
    const struct = r.limitingStructure ? `${r.limitingStructure}: ` : '';
    return `${struct}${r.code} (${r.message})`;
  });
  return `${edge.name} excluded — ${parts.join('; ')}`;
}

/**
 * Computes an effective sorting rank that prevents a route whose legs hit a BLOCKED
 * seasonal gate from "laundering" that block into an involuntary synthesized layover
 * (e.g. a 36–180 day deferral) to outrank a direct zero-layover open route (PASS or CAUTION),
 * while still allowing a layover-resolved route to beat a permanently BLOCKED route.
 */
function computeEffectiveVerdictRank(candidate: RankedRouteCandidate): number {
  const baseRank = VERDICT_SORT_RANK[candidate.overallVerdict];
  const hasAutoLayover =
    candidate.timeline.layovers.length > 0 || candidate.totalLayoverDays > 0;
  if (!hasAutoLayover || candidate.overallVerdict === 'BLOCKED') {
    return baseRank;
  }
  if (candidate.overallVerdict === 'PASS') return 1.5;
  if (candidate.overallVerdict === 'CAUTION') return 1.75;
  return 2.5;
}

function computeCandidateRiskScore(candidate: RankedRouteCandidate): number {
  let score = 0;
  for (const leg of candidate.legFeasibility) {
    for (const f of leg.findings) {
      if (f.severity === 'BLOCKED') score += 500;
      else if (f.severity === 'CONDITIONAL_MAST_DOWN') score += 120;
      else if (f.severity === 'CAUTION') score += 60;
    }
  }
  if (candidate.timeline.layovers.length > 0 || candidate.totalLayoverDays > 0) {
    const layoverCount = Math.max(1, candidate.timeline.layovers.length);
    const longDeferralPenalty = candidate.totalLayoverDays > 120 ? 120 : 0;
    score +=
      layoverCount * 180 +
      Math.min(240, Math.round(candidate.totalLayoverDays * 1.5)) +
      longDeferralPenalty;
  }
  return score;
}

function compareCandidates(
  a: RankedRouteCandidate,
  b: RankedRouteCandidate,
  mode: RouteOptimizationMode
): number {
  const aBlocked = a.overallVerdict === 'BLOCKED' ? 1 : 0;
  const bBlocked = b.overallVerdict === 'BLOCKED' ? 1 : 0;
  if (aBlocked !== bBlocked) {
    return aBlocked - bBlocked;
  }

  const aVerdictRank = computeEffectiveVerdictRank(a);
  const bVerdictRank = computeEffectiveVerdictRank(b);
  const aTotalDays = a.totalUnderwayDays + a.totalLayoverDays;
  const bTotalDays = b.totalUnderwayDays + b.totalLayoverDays;

  switch (mode) {
    case 'shortest':
      if (a.totalDistanceNM !== b.totalDistanceNM) {
        return a.totalDistanceNM - b.totalDistanceNM;
      }
      if (aVerdictRank !== bVerdictRank) return aVerdictRank - bVerdictRank;
      return aTotalDays - bTotalDays;

    case 'fastest':
      if (aTotalDays !== bTotalDays) {
        return aTotalDays - bTotalDays;
      }
      if (aVerdictRank !== bVerdictRank) return aVerdictRank - bVerdictRank;
      return a.totalDistanceNM - b.totalDistanceNM;

    case 'lowest-risk': {
      const aHasLayover = a.timeline.layovers.length > 0 || a.totalLayoverDays > 0;
      const bHasLayover = b.timeline.layovers.length > 0 || b.totalLayoverDays > 0;
      const aOpenDirect =
        !aHasLayover && (a.overallVerdict === 'PASS' || a.overallVerdict === 'CAUTION');
      const bOpenDirect =
        !bHasLayover && (b.overallVerdict === 'PASS' || b.overallVerdict === 'CAUTION');
      const aTier = aOpenDirect ? 0 : 1;
      const bTier = bOpenDirect ? 0 : 1;
      if (aTier !== bTier) return aTier - bTier;

      const aRisk = computeCandidateRiskScore(a);
      const bRisk = computeCandidateRiskScore(b);
      if (aRisk !== bRisk) return aRisk - bRisk;
      if (aVerdictRank !== bVerdictRank) return aVerdictRank - bVerdictRank;
      if (a.mastUnstepRequired !== b.mastUnstepRequired) {
        return a.mastUnstepRequired ? 1 : -1;
      }
      return a.totalDistanceNM - b.totalDistanceNM;
    }

    case 'mast-up-only':
      if (aVerdictRank !== bVerdictRank) return aVerdictRank - bVerdictRank;
      if (a.totalDistanceNM !== b.totalDistanceNM) {
        return a.totalDistanceNM - b.totalDistanceNM;
      }
      return aTotalDays - bTotalDays;

    case 'compare-all':
    default: {
      if (aVerdictRank !== bVerdictRank) return aVerdictRank - bVerdictRank;
      if (a.mastUnstepRequired !== b.mastUnstepRequired) {
        return a.mastUnstepRequired ? 1 : -1;
      }
      const aRisk = computeCandidateRiskScore(a);
      const bRisk = computeCandidateRiskScore(b);
      if (aRisk !== bRisk) return aRisk - bRisk;
      return a.totalDistanceNM - b.totalDistanceNM;
    }
  }
}

function selectParetoDistinctCandidates(
  sorted: RankedRouteCandidate[],
  maxCandidates: number,
  mode: RouteOptimizationMode
): RankedRouteCandidate[] {
  if (sorted.length <= maxCandidates) {
    return sorted;
  }

  const selected: RankedRouteCandidate[] = [sorted[0]];
  const selectedIds = new Set<string>([sorted[0].id]);

  // In compare-all mode, ensure at least one Mast-Down alternative is surfaced alongside Mast-Up if available
  if (mode === 'compare-all' && maxCandidates >= 2) {
    const firstRig = sorted[0].mastUnstepRequired;
    const altRig = sorted.find(
      (c) =>
        !selectedIds.has(c.id) &&
        c.overallVerdict !== 'BLOCKED' &&
        c.mastUnstepRequired !== firstRig
    );
    if (altRig) {
      selected.push(altRig);
      selectedIds.add(altRig.id);
    }
  }

  // Prefer Pareto-distinct routes (strictly better on distance, underway time, locks, or risk than all selected so far)
  for (const candidate of sorted) {
    if (selected.length >= maxCandidates) break;
    if (selectedIds.has(candidate.id)) continue;

    const candidateRisk = computeCandidateRiskScore(candidate);
    const bringsDistinctTradeoff = selected.every(
      (existing) =>
        candidate.totalDistanceNM < existing.totalDistanceNM * 0.95 ||
        candidate.totalUnderwayDays < existing.totalUnderwayDays * 0.95 ||
        candidate.totalLocks < existing.totalLocks ||
        candidateRisk < computeCandidateRiskScore(existing) ||
        candidate.mastUnstepRequired !== existing.mastUnstepRequired
    );

    if (bringsDistinctTradeoff) {
      selected.push(candidate);
      selectedIds.add(candidate.id);
    }
  }

  // Fill remaining slots in ranked order
  for (const candidate of sorted) {
    if (selected.length >= maxCandidates) break;
    if (selectedIds.has(candidate.id)) continue;
    selected.push(candidate);
    selectedIds.add(candidate.id);
  }

  return selected;
}

function hasCurrentBlockFinding(candidate: RankedRouteCandidate): boolean {
  return candidate.legFeasibility.some((leg) =>
    leg.findings.some(
      (f) => f.code === 'CURRENT_EXCEEDS_HULL_SPEED' && f.severity === 'BLOCKED'
    )
  );
}

function applyComparativeParetoTags(candidates: RankedRouteCandidate[]): void {
  if (candidates.length === 0) return;

  const nonBlocked = candidates.filter((c) => c.overallVerdict !== 'BLOCKED');
  const pool = nonBlocked.length > 0 ? nonBlocked : candidates;

  const minDist = Math.min(...pool.map((c) => c.totalDistanceNM));
  const minUnderway = Math.min(...pool.map((c) => c.totalUnderwayDays));
  const minRisk = Math.min(...pool.map((c) => computeCandidateRiskScore(c)));

  for (const candidate of candidates) {
    const tags = new Set<string>();
    if (!candidate.mastUnstepRequired && candidate.overallVerdict === 'PASS') {
      tags.add('Mast-Up PASS');
    } else if (candidate.mastUnstepRequired) {
      tags.add('Mast-Down Conditional');
    } else if (candidate.overallVerdict === 'CAUTION') {
      tags.add('Seasonal Caution');
    }

    if (candidate.overallVerdict === 'BLOCKED') {
      if (candidate.timeline.hasTemporalBlock) {
        tags.add('Seasonally Blocked');
      } else {
        tags.add('Current Blocked');
      }
    }

    if (candidate.timeline.layovers.length > 0) {
      tags.add('Multi-Season Layover');
    }

    if (pool.includes(candidate)) {
      if (candidate.totalDistanceNM === minDist) {
        tags.add('Shortest Distance');
      }
      if (candidate.totalUnderwayDays === minUnderway) {
        tags.add('Fastest Underway');
      }
      if (computeCandidateRiskScore(candidate) === minRisk) {
        tags.add('Lowest Weather Risk');
      }
    }

    candidate.paretoTags = Array.from(tags);
  }
}

/**
 * Two-stage multi-season Pareto route pathfinder:
 * - Stage 1 (Physical-Feasibility K-Shortest Search): prunes ONLY physical hard blocks
 *   (and CONDITIONAL_MAST_DOWN when mode === 'mast-up-only'), recording rejected corridors
 *   while leaving temporal/seasonal gates deferrable.
 * - Stage 2 (Timeline & Layover Synthesis): evaluates full 4-gate seasonal calendars via
 *   computeVoyageTimeline, synthesizes upstream isWinterLayoverHub layovers when allowed,
 *   and ranks the top Pareto-distinct candidates.
 */
export function findNavigableRoutes(
  query: RouteQuery,
  graph: RouteGraph,
  vessel: VesselEnvelope
): RouteSearchResult {
  const diagnostics: string[] = [];
  const rejectedCorridors: RejectedCorridorDiagnostic[] = [];

  const originNode = graph.nodes.get(query.originNodeId);
  const destNode = graph.nodes.get(query.destinationNodeId);

  if (!originNode) {
    diagnostics.push(`Unknown origin node '${query.originNodeId}'.`);
  }
  if (!destNode) {
    diagnostics.push(`Unknown destination node '${query.destinationNodeId}'.`);
  }
  if (!originNode || !destNode) {
    return { candidates: [], rejectedCorridors, diagnostics };
  }

  if (query.originNodeId === query.destinationNodeId) {
    diagnostics.push(
      `Origin and destination are both '${originNode.name}' — select two distinct nodes to route.`
    );
    return { candidates: [], rejectedCorridors, diagnostics };
  }

  const refDate = parseUtcIsoDate(query.startDateIso);
  const adjacency = new Map<string, DirectedArc[]>();
  const mastUpAdjacency = new Map<string, DirectedArc[]>();
  const recordedRejectedEdges = new Set<string>();

  const pushArc = (
    map: Map<string, DirectedArc[]>,
    arc: DirectedArc
  ) => {
    const list = map.get(arc.fromNodeId);
    if (list) {
      list.push(arc);
    } else {
      map.set(arc.fromNodeId, [arc]);
    }
  };

  for (const edge of graph.edges.values()) {
    const directions: Array<'forward' | 'reverse'> = edge.reversible
      ? ['forward', 'reverse']
      : ['forward'];

    for (const direction of directions) {
      const fromNodeId =
        direction === 'reverse' ? edge.toNodeId : edge.fromNodeId;
      const toNodeId =
        direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;

      if (!graph.nodes.has(fromNodeId) || !graph.nodes.has(toNodeId)) {
        continue;
      }

      const physicalResult = evaluateCorridorFeasibility(
        edge,
        vessel,
        refDate,
        refDate,
        {
          direction,
          skipSeasonalGates: true,
        }
      );

      const mastDownPruned =
        query.mode === 'mast-up-only' &&
        (physicalResult.verdict === 'CONDITIONAL_MAST_DOWN' ||
          physicalResult.mastUnstepRequired);

      if (physicalResult.hasPhysicalBlock || mastDownPruned) {
        if (!recordedRejectedEdges.has(edge.id)) {
          recordedRejectedEdges.add(edge.id);
          const reasons = physicalResult.findings.filter(
            (f) =>
              (f.severity === 'BLOCKED' && f.isPhysicalBlock) ||
              (mastDownPruned && f.severity === 'CONDITIONAL_MAST_DOWN')
          );
          rejectedCorridors.push({
            edgeId: edge.id,
            corridorName: edge.name,
            verdict: 'BLOCKED',
            reasons,
            summary: buildRejectionSummary(edge, reasons),
          });
        }
        continue;
      }

      const arc: DirectedArc = {
        arcKey: `${edge.id}:${direction}`,
        edge,
        direction,
        fromNodeId,
        toNodeId,
        physicalResult,
      };
      pushArc(adjacency, arc);
      if (!physicalResult.mastUnstepRequired) {
        pushArc(mastUpAdjacency, arc);
      }
    }
  }

  const rawMax = Number.isFinite(query.maxCandidates)
    ? (query.maxCandidates as number)
    : 3;
  const maxCandidates = Math.max(1, Math.min(10, Math.floor(rawMax)));
  const stage1K = Math.max(8, maxCandidates * 3);

  // Validate and normalize optional must-stop via waypoints
  const cleanViaNodeIds: string[] = [];
  const seenVia = new Set<string>();
  for (const rawVia of query.viaNodeIds ?? []) {
    const viaId = typeof rawVia === 'string' ? rawVia.trim() : '';
    if (!viaId || viaId === query.originNodeId || viaId === query.destinationNodeId) {
      continue;
    }
    if (!graph.nodes.has(viaId)) {
      diagnostics.push(`Unknown via waypoint node '${viaId}'.`);
      return { candidates: [], rejectedCorridors, diagnostics };
    }
    if (!seenVia.has(viaId)) {
      seenVia.add(viaId);
      cleanViaNodeIds.push(viaId);
    }
  }

  // Discover candidate simple paths across complementary Stage-1 objectives
  const discoveredByKey = new Map<string, WeightedPath>();
  const addPaths = (paths: WeightedPath[]) => {
    for (const p of paths) {
      if (!discoveredByKey.has(p.key)) {
        discoveredByKey.set(p.key, p);
      }
    }
  };

  const lowRiskWeightFn = (arc: DirectedArc) => {
    const hazardPenalty = arc.edge.constraints.hazardTags.reduce(
      (sum, tag) => sum + (HAZARD_RISK_WEIGHTS[tag] ?? 30),
      0
    );
    const mastPenalty = arc.physicalResult.mastUnstepRequired ? 1800 : 0;
    const lockPenalty = (arc.edge.constraints.lockCount ?? 0) * 25;
    const destIsHub = graph.nodes.get(arc.toNodeId)?.isWinterLayoverHub;
    const hubDiscount = destIsHub ? 0.85 : 1.0;
    return (
      (arc.edge.distanceNM * 0.45 + hazardPenalty + mastPenalty + lockPenalty) *
      hubDiscount
    );
  };

  if (cleanViaNodeIds.length === 0) {
    // Objective 1: Shortest distance (finds mast-down shortcuts & direct ocean arcs)
    addPaths(
      yenKShortestPaths(
        query.originNodeId,
        query.destinationNodeId,
        adjacency,
        (arc) => arc.edge.distanceNM,
        stage1K
      )
    );

    // Objective 2: Mast-up-only shortest (guarantees mast-up corridors appear in compare-all)
    if (query.mode !== 'mast-up-only') {
      addPaths(
        yenKShortestPaths(
          query.originNodeId,
          query.destinationNodeId,
          mastUpAdjacency,
          (arc) => arc.edge.distanceNM,
          Math.max(4, maxCandidates * 2)
        )
      );
    }

    // Objective 3: Low-risk / winter-layover-friendly (discovers trade-wind & sheltered multi-season arcs)
    addPaths(
      yenKShortestPaths(
        query.originNodeId,
        query.destinationNodeId,
        adjacency,
        lowRiskWeightFn,
        Math.max(5, maxCandidates * 2)
      )
    );
  } else {
    const waypoints = [query.originNodeId, ...cleanViaNodeIds, query.destinationNodeId];
    const segmentPathLists: WeightedPath[][] = [];

    for (let s = 0; s < waypoints.length - 1; s += 1) {
      const segFrom = waypoints[s];
      const segTo = waypoints[s + 1];
      const segByKey = new Map<string, WeightedPath>();
      const pushSegPaths = (paths: WeightedPath[]) => {
        for (const p of paths) {
          if (!segByKey.has(p.key)) {
            segByKey.set(p.key, p);
          }
        }
      };

      pushSegPaths(
        yenKShortestPaths(
          segFrom,
          segTo,
          adjacency,
          (arc) => arc.edge.distanceNM,
          4
        )
      );
      if (query.mode !== 'mast-up-only') {
        pushSegPaths(
          yenKShortestPaths(
            segFrom,
            segTo,
            mastUpAdjacency,
            (arc) => arc.edge.distanceNM,
            4
          )
        );
      }
      pushSegPaths(
        yenKShortestPaths(segFrom, segTo, adjacency, lowRiskWeightFn, 4)
      );

      const segPaths = Array.from(segByKey.values()).sort((a, b) => a.cost - b.cost);
      if (segPaths.length === 0) {
        diagnostics.push(
          `No physically navigable path connects '${graph.nodes.get(segFrom)?.shortName ?? segFrom}' to '${graph.nodes.get(segTo)?.shortName ?? segTo}' through the requested via waypoints.`
        );
        return { candidates: [], rejectedCorridors, diagnostics };
      }
      segmentPathLists.push(segPaths);
    }

    // Stitch segments sequentially into cycle-free full paths (beam-capped at 18)
    let beam: WeightedPath[] = segmentPathLists[0];
    for (let s = 1; s < segmentPathLists.length; s += 1) {
      const nextBeam: WeightedPath[] = [];
      const nextByKey = new Set<string>();
      for (const prefix of beam) {
        const prefixNodes = new Set<string>(prefix.nodeIds);
        for (const seg of segmentPathLists[s]) {
          // Allow shared junction node seg.nodeIds[0], forbid revisiting any earlier node
          let hasCycle = false;
          for (let nIdx = 1; nIdx < seg.nodeIds.length; nIdx += 1) {
            if (prefixNodes.has(seg.nodeIds[nIdx])) {
              hasCycle = true;
              break;
            }
          }
          if (hasCycle) continue;

          const totalArcs = [...prefix.arcs, ...seg.arcs];
          const combinedKey = pathKey(totalArcs);
          if (nextByKey.has(combinedKey)) continue;
          nextByKey.add(combinedKey);

          nextBeam.push({
            key: combinedKey,
            nodeIds: [...prefix.nodeIds.slice(0, -1), ...seg.nodeIds],
            arcs: totalArcs,
            cost: prefix.cost + seg.cost,
          });
        }
      }
      nextBeam.sort((a, b) => a.cost - b.cost);
      beam = nextBeam.slice(0, 18);
      if (beam.length === 0) {
        diagnostics.push(
          `Requested via waypoints (${cleanViaNodeIds.join(', ')}) cannot be connected without revisiting a port or corridor.`
        );
        return { candidates: [], rejectedCorridors, diagnostics };
      }
    }

    addPaths(beam);
  }

  if (discoveredByKey.size === 0) {
    if (rejectedCorridors.length > 0) {
      diagnostics.push(
        `No physically navigable corridor connects '${originNode.name}' to '${destNode.name}' for ${vessel.name} (${rejectedCorridors.length} corridor(s) excluded by vessel envelope or mode '${query.mode}').`
      );
    } else {
      diagnostics.push(
        `No navigable path connects '${originNode.name}' to '${destNode.name}' in the current route graph.`
      );
    }
    return { candidates: [], rejectedCorridors, diagnostics };
  }

  // Stage 2: Full timeline evaluation & multi-season layover synthesis
  const allowMultiSeason = query.allowMultiSeasonLayovers !== false;
  const evaluated: RankedRouteCandidate[] = [];
  let candidateIdx = 0;

  for (const path of discoveredByKey.values()) {
    candidateIdx += 1;
    const corridorRefs: CorridorRef[] = path.arcs.map((arc) => ({
      edgeId: arc.edge.id,
      direction: arc.direction,
      anchorNightsAtDest: 0,
    }));
    const bounds = computeDynamicBounds(path.arcs, graph.nodes);

    let scenario: VoyageScenario = {
      id: `route-${query.originNodeId}-to-${query.destinationNodeId}-${candidateIdx}`,
      slug: `route-${query.originNodeId}-to-${query.destinationNodeId}-${candidateIdx}`,
      title: `${originNode.shortName} → ${destNode.shortName}`,
      tagline: `Modeled ${query.mode} route`,
      vesselProfileId: vessel.id,
      originNodeId: query.originNodeId,
      destinationNodeId: query.destinationNodeId,
      defaultStartDateIso: query.startDateIso,
      corridorRefs,
      layovers: [],
      bounds,
    };

    let timeline = computeVoyageTimeline(
      scenario,
      graph.edges,
      graph.nodes,
      vessel,
      query.startDateIso
    );

    if (timeline.hasTemporalBlock && allowMultiSeason) {
      const synthesizedLayovers = proposeLayoverBlocks(
        corridorRefs,
        graph.edges,
        graph.nodes,
        vessel,
        query.startDateIso
      );
      if (synthesizedLayovers.length > 0) {
        scenario = {
          ...scenario,
          layovers: synthesizedLayovers,
        };
        timeline = computeVoyageTimeline(
          scenario,
          graph.edges,
          graph.nodes,
          vessel,
          query.startDateIso
        );
      }
    }

    const label = buildCandidateLabel(
      originNode,
      destNode,
      path.arcs,
      timeline,
      cleanViaNodeIds,
      graph.nodes
    );
    scenario = {
      ...scenario,
      title: label,
    };

    evaluated.push({
      id: scenario.id,
      label,
      scenario,
      overallVerdict: timeline.overallVerdict,
      totalDistanceNM: timeline.totalDistanceNM,
      totalUnderwayDays: timeline.totalUnderwayDays,
      totalLayoverDays: timeline.totalLayoverDays,
      totalLocks: timeline.totalLocks,
      mastUnstepRequired: timeline.mastUnstepRequired,
      timeline,
      legFeasibility: timeline.legFeasibility,
      paretoTags: [],
    });
  }

  evaluated.sort((a, b) => compareCandidates(a, b, query.mode));
  const selected = selectParetoDistinctCandidates(
    evaluated,
    maxCandidates,
    query.mode
  );
  applyComparativeParetoTags(selected);

  if (selected.length > 0 && selected.every((c) => c.overallVerdict === 'BLOCKED')) {
    const allCurrentOnlyBlocked = selected.every(
      (c) => !c.timeline.hasTemporalBlock && hasCurrentBlockFinding(c)
    );
    const anyCurrentOnlyBlocked = selected.some(
      (c) => !c.timeline.hasTemporalBlock && hasCurrentBlockFinding(c)
    );

    if (allCurrentOnlyBlocked) {
      diagnostics.push(
        `All physically feasible routes from '${originNode.name}' to '${destNode.name}' departing ${query.startDateIso} are blocked because opposing current exceeds the vessel's motoring headway (<= 0.5 kt SOG); wait for a favorable tidal gate or select a faster motoring vessel.`
      );
    } else if (anyCurrentOnlyBlocked) {
      diagnostics.push(
        `All physically feasible routes from '${originNode.name}' to '${destNode.name}' departing ${query.startDateIso} are blocked by either seasonal closures or opposing current exceeding motoring headway.`
      );
    } else {
      diagnostics.push(
        allowMultiSeason
          ? `All physically feasible routes from '${originNode.name}' to '${destNode.name}' departing ${query.startDateIso} encounter seasonal blocks with no upstream winter layover hub to defer arrival.`
          : `All routes departing ${query.startDateIso} encounter seasonal blocks; enable allowMultiSeasonLayovers to synthesize an upstream winter/spring layover.`
      );
    }
  }

  return {
    candidates: selected,
    rejectedCorridors,
    diagnostics,
  };
}
