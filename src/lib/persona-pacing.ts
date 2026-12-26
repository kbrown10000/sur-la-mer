import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  PERSONA_PROFILE_MAP,
  SEASONAL_HIGHLIGHTS,
} from '@/data/persona-highlights';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  addUtcDays,
  computeVoyageTimeline,
  parseUtcIsoDate,
} from '@/lib/layover-engine';
import { formatUtcIsoDate } from '@/lib/transit-constraints';
import {
  VOYAGE_PERSONA_IDS,
  type HighlightEvaluation,
  type HighlightStatus,
  type LegPacingDelta,
  type PaceTag,
  type PersonaPacingPlan,
  type PersonaStormSummary,
  type SeasonalHighlight,
  type VoyagePersonaId,
} from '@/types/persona-pacing';
import type { CanonicalPortSlug } from '@/types/ports';
import type { VoyageScenario } from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

const MS_PER_DAY = 24 * 3600_000;
const MIN_INTERMEDIATE_STAY_NIGHTS = 2;
const MAX_STORM_GUARDRAIL_PASSES = 8;
const DEPARTURE_PORT_WINDOW_DAYS = 4;
const TERMINAL_RESIDENCY_DAYS = 45;
const DEPARTURE_PORT_SLUG: CanonicalPortSlug = 'santa-barbara';
const TERMINAL_PORT_SLUG: CanonicalPortSlug = 'amalfi-italy';

const VALID_PERSONA_SET: ReadonlySet<string> = new Set(VOYAGE_PERSONA_IDS);

function toUtcDayStartMs(iso: string): number {
  const parsed = parseUtcIsoDate(iso);
  return Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
    0,
    0,
    0
  );
}

function parseMmDd(mmDd: string): { month: number; day: number } {
  const [mStr, dStr] = mmDd.split('-');
  return {
    month: Number(mStr),
    day: Number(dStr),
  };
}

function buildCalendarIntervals(
  startMmDd: string,
  endMmDd: string,
  startYear: number,
  endYear: number
): Array<{ startMs: number; endMs: number }> {
  const start = parseMmDd(startMmDd);
  const end = parseMmDd(endMmDd);
  const wrapsYear = startMmDd > endMmDd;
  const intervals: Array<{ startMs: number; endMs: number }> = [];

  for (let year = startYear - 1; year <= endYear + 1; year += 1) {
    const startMs = Date.UTC(year, start.month - 1, start.day, 0, 0, 0);
    const endYearForInterval = wrapsYear ? year + 1 : year;
    const endMs = Date.UTC(endYearForInterval, end.month - 1, end.day, 0, 0, 0);
    intervals.push({ startMs, endMs });
  }

  return intervals;
}

function overlapsRange(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart <= bEnd && aEnd >= bStart;
}

/**
 * Parses a comma-separated persona query parameter into deduplicated canonical VoyagePersonaId values.
 * Handles null, undefined, empty strings, whitespace, mixed case, duplicates, and invalid tokens safely.
 */
export function parsePersonaParam(
  raw: string | null | undefined
): VoyagePersonaId[] {
  if (!raw) {
    return [];
  }

  const seen = new Set<VoyagePersonaId>();
  const result: VoyagePersonaId[] = [];

  for (const token of raw.split(',')) {
    const normalized = token.trim().toLowerCase();
    if (!normalized || !VALID_PERSONA_SET.has(normalized)) {
      continue;
    }
    const id = normalized as VoyagePersonaId;
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }

  return result;
}

/**
 * Evaluates whether a yacht's [arrivalIso, departureIso] stay at a port overlaps a seasonal highlight's
 * peak or shoulder window, supporting year-wrapping MM-DD windows (e.g. Dec 15 -> Mar 31).
 */
export function evaluateHighlightOverlap(
  highlight: SeasonalHighlight,
  arrivalIso: string,
  departureIso: string
): HighlightEvaluation {
  const stayStartMs = toUtcDayStartMs(arrivalIso);
  const rawStayEndMs = toUtcDayStartMs(departureIso);
  const stayEndMs = Math.max(stayStartMs, rawStayEndMs);

  const arrivalDateIso = formatUtcIsoDate(new Date(stayStartMs));
  const departureDateIso = formatUtcIsoDate(new Date(stayEndMs));

  const startYear = new Date(stayStartMs).getUTCFullYear();
  const endYear = new Date(stayEndMs).getUTCFullYear();

  const peakIntervals = buildCalendarIntervals(
    highlight.peakStartMmDd,
    highlight.peakEndMmDd,
    startYear,
    endYear
  );
  const windowIntervals = buildCalendarIntervals(
    highlight.windowStartMmDd,
    highlight.windowEndMmDd,
    startYear,
    endYear
  );

  const inPeak = peakIntervals.some((interval) =>
    overlapsRange(stayStartMs, stayEndMs, interval.startMs, interval.endMs)
  );
  const inWindow =
    inPeak ||
    windowIntervals.some((interval) =>
      overlapsRange(stayStartMs, stayEndMs, interval.startMs, interval.endMs)
    );

  let daysDeltaFromPeak = 0;
  if (!inPeak) {
    let bestDelta = Number.POSITIVE_INFINITY;
    for (const interval of peakIntervals) {
      let delta: number;
      if (stayEndMs < interval.startMs) {
        // Stay ended before peak began -> negative (early)
        delta = -Math.round((interval.startMs - stayEndMs) / MS_PER_DAY);
      } else if (stayStartMs > interval.endMs) {
        // Stay began after peak ended -> positive (late)
        delta = Math.round((stayStartMs - interval.endMs) / MS_PER_DAY);
      } else {
        delta = 0;
      }

      if (Math.abs(delta) < Math.abs(bestDelta)) {
        bestDelta = delta;
      }
    }
    daysDeltaFromPeak = Number.isFinite(bestDelta) ? bestDelta : 0;
  }

  let status: HighlightStatus;
  let reason: string;

  if (inPeak) {
    status = 'caught-peak';
    reason = `In port ${arrivalDateIso}–${departureDateIso} during peak window (${highlight.peakStartMmDd} to ${highlight.peakEndMmDd}).`;
  } else if (inWindow) {
    status = 'caught-shoulder';
    const absDays = Math.abs(daysDeltaFromPeak);
    const relation = daysDeltaFromPeak < 0 ? 'before' : 'after';
    reason = `In port ${arrivalDateIso}–${departureDateIso} during shoulder season (${absDays}d ${relation} peak ${highlight.peakStartMmDd}–${highlight.peakEndMmDd}).`;
  } else {
    status = 'missed';
    const absDays = Math.abs(daysDeltaFromPeak);
    const relation = daysDeltaFromPeak < 0 ? 'early for' : 'past';
    reason = `In port ${arrivalDateIso}–${departureDateIso}, ${absDays}d ${relation} peak (${highlight.peakStartMmDd}–${highlight.peakEndMmDd}).`;
  }

  return {
    highlight,
    status,
    arrivalDateIso,
    departureDateIso,
    daysDeltaFromPeak,
    reason,
  };
}

function cloneFlagshipScenario(): VoyageScenario {
  return {
    ...FLAGSHIP_VOYAGE_SCENARIO,
    corridorRefs: FLAGSHIP_VOYAGE_SCENARIO.corridorRefs.map((ref) => ({
      ...ref,
    })),
    layovers: FLAGSHIP_VOYAGE_SCENARIO.layovers.map((layover) => ({
      ...layover,
      recommendedHarbors: [...layover.recommendedHarbors],
    })),
    bounds: { ...FLAGSHIP_VOYAGE_SCENARIO.bounds },
  };
}

function classifyPaceTag(deltaNights: number): PaceTag {
  if (deltaNights >= 3) {
    return 'go-slow';
  }
  if (deltaNights <= -3) {
    return 'go-fast';
  }
  return 'steady';
}

function buildStormSummary(
  timeline: ReturnType<typeof computeVoyageTimeline>
): PersonaStormSummary {
  const blockedLegs = timeline.legs
    .filter((leg) => leg.feasibility.verdict === 'BLOCKED')
    .map((leg) => leg.edgeId);
  const cautionLegs = timeline.legs
    .filter((leg) => leg.feasibility.verdict === 'CAUTION')
    .map((leg) => leg.edgeId);

  let hurricaneClearNote: string;
  if (blockedLegs.length === 0 && cautionLegs.length === 0) {
    hurricaneClearNote = `All ${timeline.legs.length} passages clear Eastern Pacific and North Atlantic hurricane gates with zero blocked or caution legs.`;
  } else if (blockedLegs.length === 0) {
    hurricaneClearNote = `Zero blocked storm gates; ${cautionLegs.length} shoulder-season caution leg${cautionLegs.length === 1 ? '' : 's'} flagged for weather-window routing.`;
  } else {
    hurricaneClearNote = `${blockedLegs.length} leg${blockedLegs.length === 1 ? '' : 's'} blocked by seasonal storm gates.`;
  }

  return {
    overallVerdict: timeline.overallVerdict,
    blockedLegs,
    cautionLegs,
    hurricaneClearNote,
  };
}

/**
 * Deterministically blends selected crew/guest personas onto a deep-cloned Flagship voyage scenario,
 * enforces the auto-storm guardrail (up to 8 passes trimming non-priority intermediate stays down to 2 nights),
 * and evaluates all seasonal highlights (including 4-day Santa Barbara send-off and 45-day Amalfi residency).
 */
export function buildPersonaPacingPlan(
  selectedPersonas: VoyagePersonaId[],
  vessel: VesselEnvelope = SUR_LA_MER_ENVELOPE
): PersonaPacingPlan {
  // Sanitize & deduplicate selected personas while preserving order
  const uniquePersonas: VoyagePersonaId[] = [];
  const seen = new Set<VoyagePersonaId>();
  for (const personaId of selectedPersonas) {
    if (VALID_PERSONA_SET.has(personaId) && !seen.has(personaId)) {
      seen.add(personaId);
      uniquePersonas.push(personaId);
    }
  }

  const baselineScenario = cloneFlagshipScenario();
  const baselineTimeline = computeVoyageTimeline(
    baselineScenario,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP,
    vessel,
    baselineScenario.defaultStartDateIso
  );

  const scenario = cloneFlagshipScenario();
  const priorityPorts = new Set<CanonicalPortSlug>();

  if (uniquePersonas.length > 0) {
    const profiles = uniquePersonas
      .map((id) => PERSONA_PROFILE_MAP.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    if (profiles.length > 0) {
      const avgShift = Math.round(
        profiles.reduce((sum, p) => sum + p.departureShiftDays, 0) /
          profiles.length
      );
      const baseStart = parseUtcIsoDate(FLAGSHIP_VOYAGE_SCENARIO.defaultStartDateIso);
      scenario.defaultStartDateIso = formatUtcIsoDate(
        addUtcDays(baseStart, avgShift)
      );

      for (const ref of scenario.corridorRefs) {
        const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
        if (!edge) continue;
        const toNodeId = (
          ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId
        ) as CanonicalPortSlug;

        if (toNodeId === TERMINAL_PORT_SLUG) {
          ref.anchorNightsAtDest = 0;
          continue;
        }

        const avgDelta = Math.round(
          profiles.reduce(
            (sum, p) => sum + (p.legAnchorAdjustments[toNodeId] ?? 0),
            0
          ) / profiles.length
        );

        if (avgDelta > 0) {
          priorityPorts.add(toNodeId);
        }

        const baselineNights = Math.max(0, Math.round(ref.anchorNightsAtDest ?? 0));
        ref.anchorNightsAtDest = Math.max(
          MIN_INTERMEDIATE_STAY_NIGHTS,
          baselineNights + avgDelta
        );
      }
    }
  }

  let timeline = computeVoyageTimeline(
    scenario,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP,
    vessel,
    scenario.defaultStartDateIso
  );

  // Auto-storm guardrail: iteratively trim non-priority intermediate stays (min 2 nights) up to 8 passes
  // whenever any leg hits a BLOCKED seasonal gate (e.g., tropical cyclone window).
  if (uniquePersonas.length > 0) {
    for (let pass = 0; pass < MAX_STORM_GUARDRAIL_PASSES; pass += 1) {
      const blockedIdx = timeline.legs.findIndex(
        (leg) => leg.feasibility.verdict === 'BLOCKED'
      );
      if (blockedIdx < 0) {
        break;
      }

      const trimUpstream = (includePriority: boolean): boolean => {
        let trimmedAny = false;
        for (let i = 0; i < blockedIdx; i += 1) {
          const ref = scenario.corridorRefs[i];
          const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
          if (!edge) continue;
          const toNodeId = (
            ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId
          ) as CanonicalPortSlug;
          if (toNodeId === TERMINAL_PORT_SLUG) continue;
          if (!includePriority && priorityPorts.has(toNodeId)) continue;

          const currentNights = Math.max(0, Math.round(ref.anchorNightsAtDest ?? 0));
          if (currentNights <= MIN_INTERMEDIATE_STAY_NIGHTS) continue;

          const trimAmount = Math.min(
            currentNights - MIN_INTERMEDIATE_STAY_NIGHTS,
            Math.max(2, Math.ceil((currentNights - MIN_INTERMEDIATE_STAY_NIGHTS) * 0.35))
          );
          ref.anchorNightsAtDest = currentNights - trimAmount;
          trimmedAny = true;
        }
        return trimmedAny;
      };

      let modified = trimUpstream(false);
      if (!modified) {
        modified = trimUpstream(true);
      }
      if (!modified) {
        break;
      }

      timeline = computeVoyageTimeline(
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        vessel,
        scenario.defaultStartDateIso
      );
    }
  }

  // Build port stay windows for highlight evaluation
  const portWindows = new Map<
    CanonicalPortSlug,
    { arrivalIso: string; departureIso: string }
  >();

  const voyageStartDate = parseUtcIsoDate(timeline.startDateIso);
  portWindows.set(DEPARTURE_PORT_SLUG, {
    arrivalIso: formatUtcIsoDate(voyageStartDate),
    departureIso: formatUtcIsoDate(
      addUtcDays(voyageStartDate, DEPARTURE_PORT_WINDOW_DAYS)
    ),
  });

  for (const leg of timeline.legs) {
    const toNodeId = leg.toNodeId as CanonicalPortSlug;
    const arriveDate = parseUtcIsoDate(leg.arriveDateIso);
    const stayDays =
      toNodeId === TERMINAL_PORT_SLUG
        ? TERMINAL_RESIDENCY_DAYS
        : leg.anchorNightsAtDest;
    portWindows.set(toNodeId, {
      arrivalIso: formatUtcIsoDate(arriveDate),
      departureIso: formatUtcIsoDate(addUtcDays(arriveDate, stayDays)),
    });
  }

  const highlights: HighlightEvaluation[] = SEASONAL_HIGHLIGHTS.map(
    (highlight) => {
      const window = portWindows.get(highlight.portSlug);
      if (!window) {
        const fallbackIso = formatUtcIsoDate(voyageStartDate);
        return evaluateHighlightOverlap(highlight, fallbackIso, fallbackIso);
      }
      return evaluateHighlightOverlap(
        highlight,
        window.arrivalIso,
        window.departureIso
      );
    }
  );

  const legPacingDeltas: LegPacingDelta[] = timeline.legs.map((leg, idx) => {
    const baselineLeg = baselineTimeline.legs[idx];
    const baselineNights = baselineLeg?.anchorNightsAtDest ?? 0;
    const adjustedNights = leg.anchorNightsAtDest;
    const deltaNights = adjustedNights - baselineNights;
    const toNodeId = leg.toNodeId as CanonicalPortSlug;
    const node = NAV_NODE_MAP.get(toNodeId);
    const arriveDate = parseUtcIsoDate(leg.arriveDateIso);

    return {
      edgeId: leg.edgeId,
      toNodeId,
      portName: node?.shortName ?? node?.name ?? toNodeId,
      baselineNights,
      adjustedNights,
      deltaNights,
      paceTag: classifyPaceTag(deltaNights),
      arrivalIso: formatUtcIsoDate(arriveDate),
      departIso: formatUtcIsoDate(addUtcDays(arriveDate, adjustedNights)),
      feasibility: leg.feasibility,
    };
  });

  return {
    selectedPersonas: uniquePersonas,
    scenario,
    timeline,
    baselineTimeline,
    legPacingDeltas,
    highlights,
    stormSummary: buildStormSummary(timeline),
  };
}
