import { projectCurrentAlongPolyline } from '@/lib/corridor-physics';
import {
  combineVerdicts,
  evaluateCorridorFeasibility,
  evaluateSeasonalGates,
  formatUtcIsoDate,
} from '@/lib/transit-constraints';
import type {
  CorridorEdge,
  CorridorRef,
  FeasibilityResult,
  LayoverBlock,
  NavNode,
  TimelineLayoverSegment,
  TimelineLegSegment,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

const MS_PER_HOUR = 3600_000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const MAX_SYNTHESIZED_LAYOVERS = 3;
const MAX_SEARCH_DAYS = 366;

/**
 * Parses an ISO date string ('YYYY-MM-DD' or full ISO timestamp) into a UTC Date.
 */
export function parseUtcIsoDate(iso: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  }
  const parsed = new Date(iso);
  if (Number.isFinite(parsed.getTime())) {
    return parsed;
  }
  return new Date(Date.UTC(2027, 9, 28, 0, 0, 0));
}

export function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

export function addUtcHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * MS_PER_HOUR);
}

/**
 * Computes the deterministic resume date for a LayoverBlock:
 * 1. minDepartDate = addUtcDays(arriveDate, layover.minStayDays)
 * 2. targetResumeDate = UTC(targetYear, targetResumeMonthIndex, targetResumeDay ?? 15),
 *    starting at arriveYear, advancing targetYear by 1 if target calendar day is strictly before
 *    arriveDate's calendar day, and advancing one additional year if minDepartDate lands within
 *    24h before (targetYear + 1)'s target date.
 * 3. resumeDate = max(targetResumeDate, minDepartDate)
 */
export function resolveLayoverResumeDate(
  arriveDate: Date,
  layover: LayoverBlock
): Date {
  const minStayDays = Math.max(0, Number.isFinite(layover.minStayDays) ? layover.minStayDays : 0);
  const minDepartDate = addUtcDays(arriveDate, minStayDays);

  const arriveYear = arriveDate.getUTCFullYear();
  const arriveDayStartMs = Date.UTC(
    arriveYear,
    arriveDate.getUTCMonth(),
    arriveDate.getUTCDate(),
    0,
    0,
    0
  );

  const targetMonth = Math.max(0, Math.min(11, Math.floor(layover.targetResumeMonthIndex)));
  const targetDay = Math.max(1, Math.min(31, Math.floor(layover.targetResumeDay ?? 15)));

  let targetYear = arriveYear;
  let targetMs = Date.UTC(targetYear, targetMonth, targetDay, 0, 0, 0);
  if (targetMs < arriveDayStartMs) {
    targetYear += 1;
    targetMs = Date.UTC(targetYear, targetMonth, targetDay, 0, 0, 0);
  }
  const nextYearTargetMs = Date.UTC(targetYear + 1, targetMonth, targetDay, 0, 0, 0);
  if (minDepartDate.getTime() > nextYearTargetMs - MS_PER_DAY) {
    targetMs = nextYearTargetMs;
  }

  return new Date(Math.max(targetMs, minDepartDate.getTime()));
}

const FORBIDDEN_INTERMEDIATE_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'tolocalestring',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

/**
 * Sums non-negative integer nights from ref.intermediateNightsByStop, filtered to
 * ref.selectedAnchorageIds when present and ignoring prototype keys.
 */
export function computeIntermediateAnchorNights(ref: CorridorRef): number {
  const raw = ref.intermediateNightsByStop;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return 0;
  }
  const selectedSet = Array.isArray(ref.selectedAnchorageIds)
    ? new Set(ref.selectedAnchorageIds)
    : null;
  let total = 0;
  for (const [stopId, nights] of Object.entries(raw)) {
    if (FORBIDDEN_INTERMEDIATE_KEYS.has(stopId.toLowerCase())) {
      continue;
    }
    if (selectedSet !== null && !selectedSet.has(stopId)) {
      continue;
    }
    if (typeof nights === 'number' && Number.isFinite(nights) && nights > 0) {
      total += Math.max(0, Math.round(nights));
    }
  }
  return total;
}

function collectCalendarYears(startDate: Date, endDate: Date): number[] {
  const startYear = startDate.getUTCFullYear();
  const endYear = Math.max(startYear, endDate.getUTCFullYear());
  const years: number[] = [];
  for (let y = startYear; y <= endYear; y += 1) {
    years.push(y);
  }
  return years;
}

/**
 * Advances a multi-year UTC timeline cursor across all legs, anchor stays (no 14-night cap),
 * and seasonal LayoverBlocks of a VoyageScenario, evaluating full 4-gate feasibility per leg.
 */
export function computeVoyageTimeline(
  scenario: VoyageScenario,
  edgeMap: ReadonlyMap<string, CorridorEdge>,
  nodeMap: ReadonlyMap<string, NavNode>,
  vessel: VesselEnvelope,
  startDateIso: string
): VoyageTimelineResult {
  const startDate = parseUtcIsoDate(startDateIso || scenario.defaultStartDateIso);
  let cursor = new Date(startDate.getTime());

  const legs: TimelineLegSegment[] = [];
  const layovers: TimelineLayoverSegment[] = [];
  const usedLayoverIndices = new Set<number>();

  const applyMatchingLayovers = (nodeId: string) => {
    for (let idx = 0; idx < scenario.layovers.length; idx += 1) {
      if (usedLayoverIndices.has(idx)) {
        continue;
      }
      const block = scenario.layovers[idx];
      if (block.nodeId !== nodeId) {
        continue;
      }
      usedLayoverIndices.add(idx);
      const arriveAtLayover = new Date(cursor.getTime());
      const resumeDate = resolveLayoverResumeDate(arriveAtLayover, block);
      const stayDays = Number(
        Math.max(0, (resumeDate.getTime() - arriveAtLayover.getTime()) / MS_PER_DAY).toFixed(1)
      );
      layovers.push({
        nodeId: block.nodeId,
        nodeName: nodeMap.get(block.nodeId)?.name ?? block.nodeId,
        reason: block.reason,
        arriveDateIso: arriveAtLayover.toISOString(),
        resumeDateIso: resumeDate.toISOString(),
        stayDays,
        minStayDays: block.minStayDays,
        targetResumeMonthIndex: block.targetResumeMonthIndex,
        targetResumeDay: block.targetResumeDay ?? 15,
        recommendedHarbors: [...block.recommendedHarbors],
        note: block.note,
      });
      cursor = resumeDate;
    }
  };

  // Support an explicit pre-departure layover on the origin node if configured and not also a leg destination
  const destNodeIds = new Set<string>();
  for (const ref of scenario.corridorRefs) {
    const edge = edgeMap.get(ref.edgeId);
    if (!edge) continue;
    destNodeIds.add(ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId);
  }
  if (!destNodeIds.has(scenario.originNodeId)) {
    applyMatchingLayovers(scenario.originNodeId);
  }

  let totalUnderwayHours = 0;
  let totalAnchorDays = 0;
  let totalDistanceNM = 0;
  let totalLocks = 0;

  for (let i = 0; i < scenario.corridorRefs.length; i += 1) {
    const ref = scenario.corridorRefs[i];
    const edge = edgeMap.get(ref.edgeId);
    if (!edge) {
      continue;
    }

    const fromNodeId = ref.direction === 'reverse' ? edge.toNodeId : edge.fromNodeId;
    const toNodeId = ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;
    const projectedCurrentKts = projectCurrentAlongPolyline(
      edge.currentVector,
      edge.waypoints,
      ref.direction
    );

    // Determine physical duration first so seasonal gates evaluate the exact [depart, arrive] span
    const durationProbe = evaluateCorridorFeasibility(
      edge,
      vessel,
      cursor,
      cursor,
      {
        direction: ref.direction,
        skipSeasonalGates: true,
      }
    );
    const underwayHours = durationProbe.estimatedTransitHours;
    const intermediateNights = computeIntermediateAnchorNights(ref);
    const departDate = new Date(cursor.getTime());
    const arriveDate = addUtcDays(
      addUtcHours(departDate, underwayHours),
      intermediateNights
    );

    const feasibility = evaluateCorridorFeasibility(
      edge,
      vessel,
      departDate,
      arriveDate,
      {
        direction: ref.direction,
      }
    );

    const anchorNights =
      typeof ref.anchorNightsAtDest === 'number' &&
      Number.isFinite(ref.anchorNightsAtDest)
        ? Math.max(0, Math.round(ref.anchorNightsAtDest))
        : 0;
    const lockCount = edge.constraints.lockCount ?? 0;

    legs.push({
      legIndex: i,
      edgeId: edge.id,
      corridorName: edge.name,
      fromNodeId,
      toNodeId,
      direction: ref.direction,
      distanceNM: edge.distanceNM,
      lockCount,
      departDateIso: departDate.toISOString(),
      arriveDateIso: arriveDate.toISOString(),
      underwayHours,
      underwayDays: Number((underwayHours / 24).toFixed(2)),
      anchorNightsAtDest: anchorNights,
      ...(intermediateNights > 0
        ? { intermediateAnchorNights: intermediateNights }
        : {}),
      projectedCurrentKts,
      feasibility,
    });

    totalUnderwayHours += underwayHours;
    totalAnchorDays += anchorNights + intermediateNights;
    totalDistanceNM += edge.distanceNM;
    totalLocks += lockCount;

    cursor = addUtcDays(arriveDate, anchorNights);
    applyMatchingLayovers(toNodeId);
  }

  const endDate = new Date(cursor.getTime());
  const legFeasibility: FeasibilityResult[] = legs.map((l) => l.feasibility);
  const totalUnderwayDays = Number((totalUnderwayHours / 24).toFixed(1));
  const totalLayoverDays = Number(
    layovers.reduce((sum, item) => sum + item.stayDays, 0).toFixed(1)
  );
  const totalElapsedDays = Number(
    Math.max(0, (endDate.getTime() - startDate.getTime()) / MS_PER_DAY).toFixed(1)
  );

  return {
    scenarioId: scenario.id,
    startDateIso: startDate.toISOString(),
    endDateIso: endDate.toISOString(),
    totalUnderwayDays,
    totalAnchorDays,
    totalLayoverDays,
    totalElapsedDays,
    totalDistanceNM: Number(totalDistanceNM.toFixed(1)),
    totalLocks,
    spansCalendarYears: collectCalendarYears(startDate, endDate),
    legs,
    layovers,
    legFeasibility,
    overallVerdict: combineVerdicts(legFeasibility.map((f) => f.verdict)),
    hasPhysicalBlock: legFeasibility.some((f) => f.hasPhysicalBlock),
    hasTemporalBlock: legFeasibility.some((f) => f.hasTemporalBlock),
    mastUnstepRequired: legFeasibility.some((f) => f.mastUnstepRequired),
  };
}

function inferLayoverReason(
  blockedLeg: TimelineLegSegment,
  arriveDate: Date
): LayoverBlock['reason'] {
  const codes = new Set(blockedLeg.feasibility.findings.map((f) => f.code));
  if (codes.has('HURRICANE_PEAK_CAUTION') && !codes.has('LOCK_SEASON_CLOSED') && !codes.has('SEA_ICE_CLOSED')) {
    return 'hurricane-season';
  }
  const month = arriveDate.getUTCMonth();
  // Spring staging (Feb–Apr) vs winter layover (Oct–Jan)
  if (month >= 1 && month <= 3) {
    return 'spring-staging';
  }
  return 'winter-ice-closure';
}

function buildTempScenario(
  corridorRefs: CorridorRef[],
  edgeMap: ReadonlyMap<string, CorridorEdge>,
  vessel: VesselEnvelope,
  startDateIso: string,
  layovers: LayoverBlock[]
): VoyageScenario {
  const firstRef = corridorRefs.find((r) => edgeMap.has(r.edgeId));
  let lastRef: CorridorRef | undefined;
  for (let i = corridorRefs.length - 1; i >= 0; i -= 1) {
    if (edgeMap.has(corridorRefs[i].edgeId)) {
      lastRef = corridorRefs[i];
      break;
    }
  }
  const firstEdge = firstRef ? edgeMap.get(firstRef.edgeId) : undefined;
  const lastEdge = lastRef ? edgeMap.get(lastRef.edgeId) : undefined;

  const originNodeId =
    firstRef && firstEdge
      ? firstRef.direction === 'reverse'
        ? firstEdge.toNodeId
        : firstEdge.fromNodeId
      : '';
  const destinationNodeId =
    lastRef && lastEdge
      ? lastRef.direction === 'reverse'
        ? lastEdge.fromNodeId
        : lastEdge.toNodeId
      : '';

  return {
    id: 'synthesized-timeline-probe',
    slug: 'synthesized-timeline-probe',
    title: 'Synthesized Timeline Probe',
    tagline: '',
    vesselProfileId: vessel.id,
    originNodeId,
    destinationNodeId,
    defaultStartDateIso: startDateIso,
    corridorRefs,
    layovers,
    bounds: { lonMin: -180, lonMax: 180, latMin: -60, latMax: 70 },
  };
}

/**
 * Automatically synthesizes LayoverBlocks at upstream isWinterLayoverHub nodes
 * whenever a corridor sequence hits deferrable seasonal blocks (e.g., sea ice or closed locks),
 * advancing the calendar clock to the earliest open window for downstream legs.
 */
export function proposeLayoverBlocks(
  corridorRefs: CorridorRef[],
  edgeMap: ReadonlyMap<string, CorridorEdge>,
  nodeMap: ReadonlyMap<string, NavNode>,
  vessel: VesselEnvelope,
  startDateIso: string
): LayoverBlock[] {
  if (!corridorRefs || corridorRefs.length === 0) {
    return [];
  }

  const proposed: LayoverBlock[] = [];
  const usedHubIds = new Set<string>();

  for (let attempt = 0; attempt < MAX_SYNTHESIZED_LAYOVERS; attempt += 1) {
    const probeScenario = buildTempScenario(
      corridorRefs,
      edgeMap,
      vessel,
      startDateIso,
      proposed
    );
    const timeline = computeVoyageTimeline(
      probeScenario,
      edgeMap,
      nodeMap,
      vessel,
      startDateIso
    );

    if (!timeline.hasTemporalBlock) {
      break;
    }

    const blockedIdx = timeline.legs.findIndex(
      (leg) => leg.feasibility.hasTemporalBlock
    );
    if (blockedIdx < 0) {
      break;
    }

    // Locate the nearest upstream node with isWinterLayoverHub === true
    let selectedHubNodeId: string | null = null;
    let hubArriveDate: Date | null = null;
    let hubAfterLegIdx = -1;
    const upstreamHubNames: string[] = [];

    for (let k = blockedIdx - 1; k >= 0; k -= 1) {
      const candidateId = timeline.legs[k].toNodeId;
      const node = nodeMap.get(candidateId);
      if (node?.isWinterLayoverHub) {
        if (!upstreamHubNames.includes(node.name)) {
          upstreamHubNames.push(node.name);
        }
        if (selectedHubNodeId === null && !usedHubIds.has(candidateId)) {
          selectedHubNodeId = candidateId;
          hubAfterLegIdx = timeline.legs[k].legIndex;
          hubArriveDate = addUtcDays(
            parseUtcIsoDate(timeline.legs[k].arriveDateIso),
            timeline.legs[k].anchorNightsAtDest
          );
        }
      }
    }

    // Also allow origin node if it is a winter layover hub and no intermediate hub was found
    if (selectedHubNodeId === null && timeline.legs.length > 0) {
      const originId = timeline.legs[0].fromNodeId;
      const originNode = nodeMap.get(originId);
      if (originNode?.isWinterLayoverHub && !usedHubIds.has(originId)) {
        selectedHubNodeId = originId;
        hubAfterLegIdx = -1;
        hubArriveDate = parseUtcIsoDate(startDateIso);
        upstreamHubNames.push(originNode.name);
      }
    }

    if (!selectedHubNodeId || !hubArriveDate) {
      break;
    }

    usedHubIds.add(selectedHubNodeId);
    const downstreamRefs = corridorRefs.slice(hubAfterLegIdx + 1);
    const blockedLeg = timeline.legs[blockedIdx];

    // Precompute static per-edge underway hours & anchor nights once before the 366-day seasonal scan
    const precomputedDownstream = downstreamRefs
      .map((ref, relIdx) => {
        const edge = edgeMap.get(ref.edgeId);
        if (!edge) return null;
        const probe = evaluateCorridorFeasibility(
          edge,
          vessel,
          hubArriveDate!,
          hubArriveDate!,
          {
            direction: ref.direction,
            skipSeasonalGates: true,
          }
        );
        const toNodeId =
          ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;
        return {
          edge,
          toNodeId,
          corridorIdx: hubAfterLegIdx + 1 + relIdx,
          underwayHours: probe.estimatedTransitHours,
          intermediateNights: computeIntermediateAnchorNights(ref),
          anchorNights:
            typeof ref.anchorNightsAtDest === 'number' &&
            Number.isFinite(ref.anchorNightsAtDest)
              ? Math.max(0, Math.round(ref.anchorNightsAtDest))
              : 0,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const hubArriveDayStart = new Date(
      Date.UTC(
        hubArriveDate.getUTCFullYear(),
        hubArriveDate.getUTCMonth(),
        hubArriveDate.getUTCDate(),
        0,
        0,
        0
      )
    );

    // Search forward up to 366 days for a resume date where target downstream legs have zero temporal blocks,
    // preferring the date with fewest downstream seasonal cautions (tie-breaking by earliest resume date).
    const scanDownstreamWindow = (
      legsToScan: typeof precomputedDownstream
    ): Date | null => {
      let bestDate: Date | null = null;
      let bestCautionCount = Number.POSITIVE_INFINITY;
      let bestStayDays = Number.POSITIVE_INFINITY;

      for (let waitDays = 1; waitDays <= MAX_SEARCH_DAYS; waitDays += 1) {
        const candidateResume = addUtcDays(hubArriveDayStart, waitDays);
        let cursor = candidateResume;
        let blocked = false;
        let seasonalCautionCount = 0;
        const appliedProposedIndices = new Set<number>();

        for (const leg of legsToScan) {
          const departDate = cursor;
          const arriveDate = addUtcDays(
            addUtcHours(departDate, leg.underwayHours),
            leg.intermediateNights
          );
          const seasonalFindings = evaluateSeasonalGates(
            leg.edge.constraints.seasonalGates,
            departDate,
            arriveDate
          );

          for (const f of seasonalFindings) {
            if (f.severity === 'BLOCKED') {
              blocked = true;
              break;
            }
            if (f.severity === 'CAUTION') {
              seasonalCautionCount += 1;
            }
          }
          if (blocked) {
            break;
          }
          cursor = addUtcDays(arriveDate, leg.anchorNights);

          // Stay consistent with computeVoyageTimeline by advancing through any already-proposed layovers at this node
          for (let pIdx = 0; pIdx < proposed.length; pIdx += 1) {
            if (appliedProposedIndices.has(pIdx)) continue;
            const existingBlock = proposed[pIdx];
            if (existingBlock.nodeId !== leg.toNodeId) continue;
            appliedProposedIndices.add(pIdx);
            cursor = resolveLayoverResumeDate(cursor, existingBlock);
          }
        }

        if (blocked) {
          continue;
        }

        if (
          seasonalCautionCount < bestCautionCount ||
          (seasonalCautionCount === bestCautionCount && waitDays < bestStayDays)
        ) {
          bestCautionCount = seasonalCautionCount;
          bestStayDays = waitDays;
          bestDate = candidateResume;

          // If we found an all-clean 0-seasonal-caution window, this earliest clean date is optimal
          if (seasonalCautionCount === 0) {
            break;
          }
        }
      }

      return bestDate;
    };

    // Primary pass: try to clear the entire remaining downstream sequence with a single layover
    let bestResumeDate = scanDownstreamWindow(precomputedDownstream);

    // Fallback pass for incompatible multi-season gates: if no single resume date satisfies every
    // downstream leg, stage up to the earliest downstream winter layover hub after blockedIdx so
    // the next iteration can synthesize a second sequential layover there.
    if (!bestResumeDate) {
      const nextHubIdx = precomputedDownstream.findIndex((item) => {
        if (item.corridorIdx < blockedLeg.legIndex) return false;
        if (usedHubIds.has(item.toNodeId)) return false;
        return Boolean(nodeMap.get(item.toNodeId)?.isWinterLayoverHub);
      });
      if (nextHubIdx >= 0 && nextHubIdx < precomputedDownstream.length - 1) {
        bestResumeDate = scanDownstreamWindow(
          precomputedDownstream.slice(0, nextHubIdx + 1)
        );
      }
    }

    if (!bestResumeDate) {
      break;
    }

    const hubNode = nodeMap.get(selectedHubNodeId);
    const reason = inferLayoverReason(blockedLeg, hubArriveDate);
    const minStayDays = Math.max(
      0,
      Math.floor((bestResumeDate.getTime() - hubArriveDate.getTime()) / MS_PER_DAY)
    );
    const layoverBlock: LayoverBlock = {
      nodeId: selectedHubNodeId,
      reason,
      minStayDays,
      targetResumeMonthIndex: bestResumeDate.getUTCMonth(),
      targetResumeDay: bestResumeDate.getUTCDate(),
      recommendedHarbors:
        upstreamHubNames.length > 0
          ? upstreamHubNames
          : [hubNode?.name ?? selectedHubNodeId],
      note: `Auto-synthesized ${reason.replace(/-/g, ' ')} at ${hubNode?.name ?? selectedHubNodeId} (~${minStayDays} days, resuming ${formatUtcIsoDate(bestResumeDate)}) to clear ${blockedLeg.corridorName} seasonal gate.`,
    };

    proposed.push(layoverBlock);
  }

  return proposed;
}
