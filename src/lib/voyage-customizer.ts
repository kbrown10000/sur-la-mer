import { MILESTONE_TRAVEL_HUBS } from '@/data/airports-and-marinas';
import { getCuratedCorridorAnchorages } from '@/data/network/corridor-anchorages';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NETWORK_PORT_DOSSIER_MAP } from '@/data/network/port-dossiers';
import { evaluateOpposingCurrentFuelRange } from '@/lib/corridor-physics';
import {
  addUtcDays,
  computeIntermediateAnchorNights,
  parseUtcIsoDate,
} from '@/lib/layover-engine';
import { calculateProvisioningPlan } from '@/lib/provisioning-math';
import { getLegAnchorageCatalog } from '@/lib/route-builder';
import {
  evaluateSeasonalGates,
  formatUtcIsoDate,
  formatUtcMmDd,
  isFreshwaterOrInland,
  isMmDdInWindow,
} from '@/lib/transit-constraints';
import type { AnchorageVesselFitMetadata } from '@/types/anchorage-profile';
import type { PlannerAnchorage } from '@/types/planner';
import type { CanonicalPortSlug } from '@/types/ports';
import type {
  CorridorEdge,
  NavNode,
  SeasonalGateWindow,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { ProvisioningCalculation, VesselEnvelope } from '@/types/yacht';

const MS_PER_DAY = 24 * 3600_000;
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const DEADLINE_GATE_TYPES = new Set<SeasonalGateWindow['gateType']>([
  'pleasure-craft-locks',
  'scheduled-closure',
  'sea-ice-icebergs',
]);

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface LockDeadlineStatus {
  legIndex: number;
  edgeId: string;
  corridorName: string;
  fromNodeId: string;
  toNodeId: string;
  gateType: SeasonalGateWindow['gateType'];
  gateLabel: string;
  authority: string;
  departDateIso: string;
  arriveDateIso: string;
  deadlineDateIso: string;
  deadlineLabel: string;
  hardClosureDateIso?: string;
  hardClosureSlackDays?: number;
  /** Positive = days remaining before restriction/closure; negative = days overdue */
  daysSlack: number;
  status: 'clear' | 'tight' | 'overdue';
  severity: 'PASS' | 'CAUTION' | 'BLOCKED';
  isEarlyClosure: boolean;
  upstreamAnchorNights: number;
  suggestion?: string;
}

export interface FuelLegStatus {
  legIndex: number;
  edgeId: string;
  corridorName: string;
  fromNodeId: string;
  toNodeId: string;
  distanceNM: number;
  projectedCurrentKts: number;
  effectiveRangeNM: number;
  startFuelLiters: number;
  estimatedBurnLiters: number;
  minFuelInLegLiters: number;
  endFuelLiters: number;
  endFuelPct: number;
  reserveFloorLiters: number;
  reserveBreach: boolean;
  status: 'ok' | 'caution' | 'breach';
  refueledMidLeg: boolean;
  toggledFuelStops: string[];
  recommendedFuelStops: string[];
  refueledAtDest: boolean;
  destHasFuelDock: boolean;
  warning?: string;
}

export interface FuelLedgerOptions {
  skipDestRefuels?: boolean;
  motoringShareOverride?: number;
}

export interface ProvisioningResupplyInterval {
  fromNodeId: string;
  toNodeId: string;
  legIndices: number[];
  distanceNM: number;
  underwayDays: number;
  anchorNights: number;
  totalDays: number;
  hasInlandFreshwater: boolean;
  waterNeededLiters: number;
}

export interface DynamicProvisioningSummary {
  crewCount: number;
  totalUnderwayDays: number;
  totalAnchorDays: number;
  totalActiveCruisingDays: number;
  longestLegDays: number;
  longestLegPlan: ProvisioningCalculation;
  fullVoyagePlan: ProvisioningCalculation;
  hasInlandLegs: boolean;
  inlandLegCount: number;
  inlandRoDisabled: boolean;
  inlandRoWarning?: string;
  offshoreWatermakerYieldLitersPerDay: number;
  effectiveInlandWatermakerYieldLitersPerDay: number;
  estimatedTotalFuelLiters: number;
  refuelStopsNeeded: number;
  resupplyIntervals: ProvisioningResupplyInterval[];
}

export interface CrewChangeWindow {
  legIndex: number;
  isOrigin: boolean;
  nodeId: string;
  nodeName: string;
  shortName: string;
  arriveDateIso: string;
  departDateIso: string;
  anchorNights: number;
  layoverDays: number;
  totalStayDays: number;
  iataCode: string | null;
  airportName: string | null;
  transferDuration: string | null;
  crewSwapNote: string | null;
  suitability: 'ideal' | 'tight' | 'transit-only' | 'limited';
  suitabilityLabel: string;
}

export interface CorridorAnchorageCatalogItem extends AnchorageVesselFitMetadata {
  id: string;
  corridorId: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  depthFt?: number;
  holding?: string;
  shelter?: string;
  note?: string;
  vhfChannel?: string;
  dinghyAndLanding?: string;
  experienceStory?: string;
  skipperTip?: string;
  recommendedStay?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  isFuelStop: boolean;
  source:
    | 'flagship-catalog'
    | 'corridor-curated'
    | 'port-dossier'
    | 'fuel-stop'
    | 'custom-pin';
  createdByHandle?: string;
  createdByCrewId?: string;
  legNumber?: number;
}

// ---------------------------------------------------------------------------
// Internal date & polyline helpers
// ---------------------------------------------------------------------------

function toUtcMidnightMs(date: Date): number {
  return Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    0,
    0,
    0
  );
}

function diffUtcDays(laterMs: number, earlierMs: number): number {
  return Math.round((laterMs - earlierMs) / MS_PER_DAY);
}

function mmDdToUtcMidnightMs(year: number, mmDd: string): number {
  const [mStr, dStr] = mmDd.split('-');
  const m = Math.max(1, Math.min(12, Number(mStr) || 1));
  const rawDay = Math.max(1, Math.min(31, Number(dStr) || 1));
  const maxDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return Date.UTC(year, m - 1, Math.min(rawDay, maxDay), 0, 0, 0);
}

function formatShortMonthDay(isoDate: string): string {
  const [, mStr, dStr] = isoDate.slice(0, 10).split('-');
  const m = Number(mStr) || 1;
  const d = Number(dStr) || 1;
  return `${MONTH_SHORT[m - 1] ?? 'Jan'} ${d}`;
}

function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function interpolateCorridorPoint(
  waypoints: [number, number][],
  fraction: number
): [number, number] | null {
  if (!waypoints || waypoints.length === 0) return null;
  if (waypoints.length === 1) return waypoints[0];
  const clamped = Math.max(0, Math.min(1, fraction));
  const scaled = clamped * (waypoints.length - 1);
  const idx = Math.min(waypoints.length - 2, Math.floor(scaled));
  const t = scaled - idx;
  const [lon1, lat1] = waypoints[idx];
  const [lon2, lat2] = waypoints[idx + 1];
  if (
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon2) ||
    !Number.isFinite(lat2)
  ) {
    return null;
  }
  return [
    Number((lon1 + (lon2 - lon1) * t).toFixed(5)),
    Number((lat1 + (lat2 - lat1) * t).toFixed(5)),
  ];
}

function summarizeWindowLabel(
  gate: SeasonalGateWindow,
  isoDate: string,
  severity: 'BLOCKED' | 'CAUTION'
): string {
  const shortDate = formatShortMonthDay(isoDate);
  if (gate.label.includes('SLSMC') && severity === 'CAUTION') {
    return `SLSMC ${shortDate} directional restriction`;
  }
  if (gate.label.includes('SLSMC') && severity === 'BLOCKED') {
    return `SLSMC ${shortDate} lock closure`;
  }
  if (gate.gateType === 'sea-ice-icebergs') {
    return `${gate.label} (${shortDate})`;
  }
  if (gate.gateType === 'scheduled-closure') {
    return `${gate.label} (${shortDate})`;
  }
  return `${gate.label} (${shortDate} ${severity === 'BLOCKED' ? 'closure' : 'restriction'})`;
}

// ---------------------------------------------------------------------------
// 1. Lock & Seasonal Closure Deadline Headroom
// ---------------------------------------------------------------------------

/**
 * Computes exact days of slack (or days overdue with actionable upstream night-trim
 * suggestions) for every corridor carrying pleasure-craft-locks, scheduled-closure,
 * or sea-ice-icebergs seasonal gates.
 */
export function computeLockDeadlineHeadroom(
  scenario: VoyageScenario,
  timeline: VoyageTimelineResult,
  edgeMap: ReadonlyMap<string, CorridorEdge>
): LockDeadlineStatus[] {
  const results: LockDeadlineStatus[] = [];

  for (let idx = 0; idx < timeline.legs.length; idx += 1) {
    const leg = timeline.legs[idx];
    const edge = edgeMap.get(leg.edgeId);
    if (!edge) continue;

    const gates = (edge.constraints.seasonalGates ?? []).filter((g) =>
      DEADLINE_GATE_TYPES.has(g.gateType)
    );
    if (gates.length === 0) continue;

    let priorUpstreamAnchorNights = 0;
    for (let k = 0; k < idx; k += 1) {
      const prevLeg = timeline.legs[k];
      priorUpstreamAnchorNights +=
        prevLeg.anchorNightsAtDest + (prevLeg.intermediateAnchorNights ?? 0);
    }
    const selfIntermediateNights = leg.intermediateAnchorNights ?? 0;
    const upstreamAnchorNights =
      priorUpstreamAnchorNights + selfIntermediateNights;

    const departDate = parseUtcIsoDate(leg.departDateIso);
    const arriveDate = parseUtcIsoDate(leg.arriveDateIso);
    const departMidnight = toUtcMidnightMs(departDate);
    const arriveMidnight = toUtcMidnightMs(arriveDate);
    const arriveYear = arriveDate.getUTCFullYear();
    const departYear = departDate.getUTCFullYear();
    const arriveMmDd = formatUtcMmDd(arriveDate);
    const departMmDd = formatUtcMmDd(departDate);

    // Friendly node label for actionable trim advice
    const fromLabel =
      edge.fromNodeId === leg.fromNodeId
        ? edge.name.split('→')[0]?.trim() || leg.fromNodeId
        : leg.fromNodeId;

    const buildTrimSuggestion = (
      absDays: number,
      deadlineLabel: string,
      shiftVerb: 'shift departure' | 'depart'
    ): string => {
      if (upstreamAnchorNights >= absDays) {
        if (selfIntermediateNights > 0 && priorUpstreamAnchorNights < absDays) {
          return `Trim ${absDays} anchor night${absDays === 1 ? '' : 's'} (including intermediate stops along ${edge.name}) to clear ${deadlineLabel}.`;
        }
        return `Trim ${absDays} anchor night${absDays === 1 ? '' : 's'} before ${fromLabel} to clear ${deadlineLabel}.`;
      }
      if (upstreamAnchorNights === 0) {
        return `${shiftVerb === 'depart' ? 'Depart' : 'Shift departure'} ${absDays}d earlier to clear ${deadlineLabel}.`;
      }
      return `Trim ${upstreamAnchorNights} upstream night${upstreamAnchorNights === 1 ? '' : 's'} and ${shiftVerb} ${absDays - upstreamAnchorNights}d earlier to clear ${deadlineLabel}.`;
    };

    for (const gate of gates) {
      const findings = evaluateSeasonalGates([gate], departDate, arriveDate);
      const blockedFinding = findings.find((f) => f.severity === 'BLOCKED');
      const cautionFinding = findings.find((f) => f.severity === 'CAUTION');

      // Find nearest BLOCKED hard closure date for secondary context (e.g. Oct 19 alongside Sep 8)
      let hardClosureDateIso: string | undefined;
      let hardClosureSlackDays: number | undefined;
      for (const win of gate.windows) {
        if (win.severity !== 'BLOCKED') continue;
        // Skip short spring mid-opening gap (e.g., May 11-14) when measuring end-of-season closure
        const isSpringGap =
          win.startMmDd <= win.endMmDd && win.startMmDd < '06-01';
        if (isSpringGap) continue;
        const candidateMs = mmDdToUtcMidnightMs(arriveYear, win.startMmDd);
        const targetMs =
          candidateMs >= arriveMidnight - 120 * MS_PER_DAY
            ? candidateMs
            : mmDdToUtcMidnightMs(arriveYear + 1, win.startMmDd);
        const slack = diffUtcDays(targetMs, arriveMidnight);
        if (
          hardClosureSlackDays === undefined ||
          Math.abs(slack) < Math.abs(hardClosureSlackDays)
        ) {
          hardClosureDateIso = formatUtcIsoDate(new Date(targetMs));
          hardClosureSlackDays = slack;
        }
      }

      if (blockedFinding) {
        // Determine whether this is a specificClosureIso hit or a recurring MM-DD window hit
        let deadlineMs = arriveMidnight;
        let isEarlyClosure = false;
        let daysSlack = -1;

        if (
          gate.specificClosureIso &&
          gate.specificClosureIso.severity === 'BLOCKED'
        ) {
          const scStartMs = toUtcMidnightMs(
            parseUtcIsoDate(gate.specificClosureIso.start)
          );
          const scEndMs = toUtcMidnightMs(
            parseUtcIsoDate(gate.specificClosureIso.end)
          );
          if (arriveMidnight >= scStartMs && departMidnight <= scEndMs) {
            deadlineMs = scStartMs;
            const daysOverdue = Math.max(
              1,
              diffUtcDays(arriveMidnight, scStartMs) + 1
            );
            daysSlack = -daysOverdue;
          }
        }

        for (const win of gate.windows) {
          if (win.severity !== 'BLOCKED') continue;
          const arriveInWin = isMmDdInWindow(
            arriveMmDd,
            win.startMmDd,
            win.endMmDd
          );
          const departInWin = isMmDdInWindow(
            departMmDd,
            win.startMmDd,
            win.endMmDd
          );

          if (win.startMmDd > win.endMmDd) {
            // Year-wrapping winter closure (e.g. Oct 19 .. May 7)
            const spansWrap =
              arriveYear > departYear && departMmDd < win.startMmDd;
            if (!arriveInWin && !departInWin && !spansWrap) continue;

            const departInFallHalf =
              departInWin && departMmDd >= win.startMmDd;
            const arriveInFallHalf =
              arriveInWin && arriveMmDd >= win.startMmDd;

            if (departInFallHalf || arriveInFallHalf || spansWrap) {
              // Missed fall closing deadline (including Dec 28 -> Jan 3 spanning year boundary)
              const closureYear =
                departInFallHalf || spansWrap ? departYear : arriveYear;
              deadlineMs = mmDdToUtcMidnightMs(closureYear, win.startMmDd);
              const daysOverdue = Math.max(
                1,
                diffUtcDays(arriveMidnight, deadlineMs) + 1
              );
              daysSlack = -daysOverdue;
              isEarlyClosure = false;
            } else {
              // Arrived too early before spring reopening
              const reopenYear = arriveInWin ? arriveYear : departYear;
              const reopenMs =
                mmDdToUtcMidnightMs(reopenYear, win.endMmDd) + MS_PER_DAY;
              deadlineMs = reopenMs;
              const daysEarly = Math.max(
                1,
                diffUtcDays(reopenMs, departMidnight)
              );
              daysSlack = -daysEarly;
              isEarlyClosure = true;
            }
          } else {
            // Non-wrapping closed window (e.g. May 11 .. May 14 SLSMC gap)
            const spansNonWrappingWin =
              departMmDd < win.startMmDd && arriveMmDd > win.endMmDd;
            if (!arriveInWin && !departInWin && !spansNonWrappingWin) continue;

            const winYear =
              departInWin || spansNonWrappingWin ? departYear : arriveYear;
            deadlineMs = mmDdToUtcMidnightMs(winYear, win.startMmDd);
            const daysOverdue = Math.max(
              1,
              diffUtcDays(arriveMidnight, deadlineMs) + 1
            );
            daysSlack = -daysOverdue;
            isEarlyClosure = false;
          }
          break;
        }

        const deadlineDateIso = formatUtcIsoDate(new Date(deadlineMs));
        const deadlineLabel = isEarlyClosure
          ? `${gate.label} opens ${formatShortMonthDay(deadlineDateIso)}`
          : summarizeWindowLabel(gate, deadlineDateIso, 'BLOCKED');
        const absDays = Math.abs(daysSlack);

        const suggestion = isEarlyClosure
          ? `Add ${absDays} anchor night${absDays === 1 ? '' : 's'} before ${fromLabel} (or delay departure by ${absDays}d) until ${gate.label} opens ${formatShortMonthDay(deadlineDateIso)}.`
          : buildTrimSuggestion(absDays, deadlineLabel, 'shift departure');

        results.push({
          legIndex: leg.legIndex,
          edgeId: edge.id,
          corridorName: edge.name,
          fromNodeId: leg.fromNodeId,
          toNodeId: leg.toNodeId,
          gateType: gate.gateType,
          gateLabel: gate.label,
          authority: gate.authority,
          departDateIso: leg.departDateIso,
          arriveDateIso: leg.arriveDateIso,
          deadlineDateIso,
          deadlineLabel,
          hardClosureDateIso,
          hardClosureSlackDays,
          daysSlack,
          status: 'overdue',
          severity: 'BLOCKED',
          isEarlyClosure,
          upstreamAnchorNights,
          suggestion,
        });
        continue;
      }

      if (cautionFinding) {
        // Triggered a shoulder/directional CAUTION window (e.g., SLSMC Sep 8 directional restriction)
        let deadlineMs = arriveMidnight;
        let matchedCaution = false;

        if (
          gate.specificClosureIso &&
          gate.specificClosureIso.severity === 'CAUTION'
        ) {
          const scStartMs = toUtcMidnightMs(
            parseUtcIsoDate(gate.specificClosureIso.start)
          );
          const scEndMs = toUtcMidnightMs(
            parseUtcIsoDate(gate.specificClosureIso.end)
          );
          if (arriveMidnight >= scStartMs && departMidnight <= scEndMs) {
            deadlineMs = scStartMs;
            matchedCaution = true;
          }
        }

        if (!matchedCaution) {
          for (const win of gate.windows) {
            if (win.severity !== 'CAUTION') continue;
            const arriveInWin = isMmDdInWindow(
              arriveMmDd,
              win.startMmDd,
              win.endMmDd
            );
            const departInWin = isMmDdInWindow(
              departMmDd,
              win.startMmDd,
              win.endMmDd
            );
            const spansNonWrappingWin =
              win.startMmDd <= win.endMmDd &&
              departMmDd < win.startMmDd &&
              arriveMmDd > win.endMmDd;
            if (!arriveInWin && !departInWin && !spansNonWrappingWin) continue;

            if (win.startMmDd > win.endMmDd) {
              // Year-wrapping CAUTION window (e.g. Nov 15 .. Mar 15)
              if (arriveInWin && arriveMmDd <= win.endMmDd) {
                deadlineMs = mmDdToUtcMidnightMs(arriveYear - 1, win.startMmDd);
              } else if (departInWin && departMmDd >= win.startMmDd) {
                deadlineMs = mmDdToUtcMidnightMs(departYear, win.startMmDd);
              } else if (departInWin && departMmDd <= win.endMmDd) {
                deadlineMs = mmDdToUtcMidnightMs(departYear - 1, win.startMmDd);
              } else {
                deadlineMs = mmDdToUtcMidnightMs(arriveYear, win.startMmDd);
              }
            } else {
              const winYear =
                departInWin || spansNonWrappingWin ? departYear : arriveYear;
              deadlineMs = mmDdToUtcMidnightMs(winYear, win.startMmDd);
            }
            break;
          }
        }
        const daysOverdue = Math.max(
          1,
          diffUtcDays(arriveMidnight, deadlineMs) + 1
        );
        const deadlineDateIso = formatUtcIsoDate(new Date(deadlineMs));
        const deadlineLabel = summarizeWindowLabel(
          gate,
          deadlineDateIso,
          'CAUTION'
        );
        const suggestion = buildTrimSuggestion(
          daysOverdue,
          deadlineLabel,
          'depart'
        );

        results.push({
          legIndex: leg.legIndex,
          edgeId: edge.id,
          corridorName: edge.name,
          fromNodeId: leg.fromNodeId,
          toNodeId: leg.toNodeId,
          gateType: gate.gateType,
          gateLabel: gate.label,
          authority: gate.authority,
          departDateIso: leg.departDateIso,
          arriveDateIso: leg.arriveDateIso,
          deadlineDateIso,
          deadlineLabel,
          hardClosureDateIso,
          hardClosureSlackDays,
          daysSlack: -daysOverdue,
          status: 'overdue',
          severity: 'CAUTION',
          isEarlyClosure: false,
          upstreamAnchorNights,
          suggestion,
        });
        continue;
      }

      // PASS — compute days of slack remaining until the earliest upcoming seasonal restriction/closure
      let nearestStartMs = Number.POSITIVE_INFINITY;
      let nearestSeverity: 'BLOCKED' | 'CAUTION' = 'BLOCKED';

      const considerCandidate = (
        candidateMs: number,
        sev: 'BLOCKED' | 'CAUTION'
      ) => {
        if (candidateMs > arriveMidnight && candidateMs < nearestStartMs) {
          nearestStartMs = candidateMs;
          nearestSeverity = sev;
        }
      };

      if (gate.specificClosureIso) {
        const scStartMs = toUtcMidnightMs(
          parseUtcIsoDate(gate.specificClosureIso.start)
        );
        considerCandidate(scStartMs, gate.specificClosureIso.severity);
      }

      for (const win of gate.windows) {
        const sameYearMs = mmDdToUtcMidnightMs(arriveYear, win.startMmDd);
        const nextYearMs = mmDdToUtcMidnightMs(arriveYear + 1, win.startMmDd);
        considerCandidate(
          sameYearMs > arriveMidnight ? sameYearMs : nextYearMs,
          win.severity
        );
      }

      if (!Number.isFinite(nearestStartMs)) continue;

      const daysSlack = Math.max(0, diffUtcDays(nearestStartMs, arriveMidnight));
      const deadlineDateIso = formatUtcIsoDate(new Date(nearestStartMs));
      const deadlineLabel = summarizeWindowLabel(
        gate,
        deadlineDateIso,
        nearestSeverity
      );
      const status: LockDeadlineStatus['status'] =
        daysSlack <= 14 ? 'tight' : 'clear';

      results.push({
        legIndex: leg.legIndex,
        edgeId: edge.id,
        corridorName: edge.name,
        fromNodeId: leg.fromNodeId,
        toNodeId: leg.toNodeId,
        gateType: gate.gateType,
        gateLabel: gate.label,
        authority: gate.authority,
        departDateIso: leg.departDateIso,
        arriveDateIso: leg.arriveDateIso,
        deadlineDateIso,
        deadlineLabel,
        hardClosureDateIso,
        hardClosureSlackDays,
        daysSlack,
        status,
        severity: 'PASS',
        isEarlyClosure: false,
        upstreamAnchorNights,
        suggestion:
          status === 'tight'
            ? `Only ${daysSlack}d buffer before ${deadlineLabel}; protect weather days upstream.`
            : undefined,
      });
    }
  }

  return results;
}

// ---------------------------------------------------------------------------
// 2. Cumulative Stop-by-Stop Fuel Reserve Ledger
// ---------------------------------------------------------------------------

/**
 * Tracks continuous diesel tank balance across every corridor leg, accounting for
 * opposing currents via evaluateOpposingCurrentFuelRange(), resetting at fuel-dock
 * destination ports or toggled intermediateFuelStops, and flagging <20% (<72 L on
 * S/V Sur La Mer) reserve breaches.
 */
export function computeFuelStopLedger(
  scenario: VoyageScenario,
  timeline: VoyageTimelineResult,
  vessel: VesselEnvelope,
  edgeMap: ReadonlyMap<string, CorridorEdge>,
  nodeMap: ReadonlyMap<string, NavNode>,
  options?: FuelLedgerOptions
): FuelLegStatus[] {
  const totalCapacity = Math.max(0, vessel.fuelCapacityTotalLiters);
  const reserveFloorLiters = Number((totalCapacity * 0.2).toFixed(1));
  let tankLiters = totalCapacity;

  const ledger: FuelLegStatus[] = [];

  for (let idx = 0; idx < timeline.legs.length; idx += 1) {
    const leg = timeline.legs[idx];
    const ref = scenario.corridorRefs[leg.legIndex];
    const edge = edgeMap.get(leg.edgeId);
    if (!edge) continue;

    const toNode = nodeMap.get(leg.toNodeId);
    const startFuelLiters = Number(tankLiters.toFixed(1));

    const fuelRange = evaluateOpposingCurrentFuelRange(
      edge.distanceNM,
      vessel,
      leg.projectedCurrentKts,
      {
        intermediateFuelStops: edge.intermediateFuelStops,
        tidalGateRequired: edge.constraints.tidalGateRequired,
      }
    );

    const isOpposingMotorStretch =
      edge.waterType === 'inland-canal' ||
      edge.waterType === 'inland-river' ||
      (edge.waterType === 'tidal-estuary' && leg.projectedCurrentKts < -0.5);

    let motorHours = 0;
    if (isOpposingMotorStretch) {
      const effectiveSog =
        fuelRange.effectiveSogKts > 0
          ? fuelRange.effectiveSogKts
          : Math.max(0.5, vessel.cruisingMotorSpeedKts + leg.projectedCurrentKts);
      const lockIdleHours = (edge.constraints.lockTransitHoursEst ?? 0) * 0.35;
      motorHours = edge.distanceNM / effectiveSog + lockIdleHours;
    } else {
      const defaultShare =
        edge.waterType === 'coastal' || edge.waterType === 'freshwater-lake'
          ? 0.35
          : 0.22;
      const motorShare =
        typeof options?.motoringShareOverride === 'number' &&
        Number.isFinite(options.motoringShareOverride)
          ? Math.max(0, Math.min(1, options.motoringShareOverride))
          : defaultShare;
      motorHours = leg.underwayHours * motorShare;
    }

    const estimatedBurnLiters = Number(
      Math.max(0, motorHours * vessel.fuelBurnLph).toFixed(1)
    );

    // Check whether crew toggled any intermediate fuel stop (synthetic or curated) on this corridor
    const selectedIds = new Set(ref?.selectedAnchorageIds ?? []);
    const recommendedFuelStops = edge.intermediateFuelStops ?? [];
    const curatedFuelStops = getCuratedCorridorAnchorages(edge.id).filter(
      (stop) => stop.isFuelStop && selectedIds.has(stop.id)
    );
    const toggledFuelStops: string[] = [];
    const matchedCuratedIds = new Set<string>();
    for (const stopName of recommendedFuelStops) {
      const expectedId = `fuel-${edge.id}-${slugifyId(stopName)}`;
      const normLabel = stopName.trim().toLowerCase();
      const matchingCurated = curatedFuelStops.find(
        (stop) =>
          !matchedCuratedIds.has(stop.id) &&
          stop.replacesFuelStopLabels?.some(
            (l) => l.trim().toLowerCase() === normLabel
          )
      );
      if (selectedIds.has(expectedId) || matchingCurated) {
        toggledFuelStops.push(stopName);
        if (matchingCurated) {
          matchedCuratedIds.add(matchingCurated.id);
        }
      }
    }
    for (const curatedStop of curatedFuelStops) {
      if (!matchedCuratedIds.has(curatedStop.id)) {
        toggledFuelStops.push(curatedStop.shortName);
      }
    }

    const refueledMidLeg = toggledFuelStops.length > 0;
    const segments = toggledFuelStops.length + 1;
    const burnPerSegment = Number((estimatedBurnLiters / segments).toFixed(1));

    const minFuelInLegLiters = refueledMidLeg
      ? Number(
          Math.min(
            startFuelLiters - burnPerSegment,
            totalCapacity - burnPerSegment
          ).toFixed(1)
        )
      : Number((startFuelLiters - estimatedBurnLiters).toFixed(1));

    const endFuelLiters = refueledMidLeg
      ? Number((totalCapacity - burnPerSegment).toFixed(1))
      : Number((startFuelLiters - estimatedBurnLiters).toFixed(1));

    const endFuelPct =
      totalCapacity > 0
        ? Number(((Math.max(0, endFuelLiters) / totalCapacity) * 100).toFixed(1))
        : 0;

    const reserveBreach =
      fuelRange.impassableAgainstCurrent ||
      (!refueledMidLeg && fuelRange.exceedsRange) ||
      minFuelInLegLiters < reserveFloorLiters ||
      endFuelLiters < reserveFloorLiters;

    const isCaution =
      !reserveBreach &&
      (endFuelPct < 35 ||
        fuelRange.marginalHeadwayWarning ||
        (isOpposingMotorStretch &&
          !refueledMidLeg &&
          recommendedFuelStops.length > 0 &&
          endFuelLiters < totalCapacity * 0.45));

    const status: FuelLegStatus['status'] = reserveBreach
      ? 'breach'
      : isCaution
        ? 'caution'
        : 'ok';

    let warning: string | undefined;
    if (fuelRange.impassableAgainstCurrent) {
      warning = fuelRange.warningMessage;
    } else if (reserveBreach) {
      const stopsHint =
        recommendedFuelStops.length > 0
          ? ` Toggle an intermediate fuel stop (${recommendedFuelStops.join(', ')}) to protect the 20% (${reserveFloorLiters} L) reserve.`
          : ` Plan a diesel top-up to stay above the 20% (${reserveFloorLiters} L) safety floor.`;
      warning = `Fuel reserve drops to ${Math.max(0, minFuelInLegLiters).toFixed(0)} L (<${reserveFloorLiters} L / 20% floor) on ${edge.name}.${stopsHint}`;
    } else if (isCaution) {
      warning =
        recommendedFuelStops.length > 0
          ? `Opposing current / heavy motoring stretch (${leg.projectedCurrentKts.toFixed(1)} kt); consider topping off at ${recommendedFuelStops[0]}.`
          : `Tank finishes at ${endFuelPct}% (${Math.max(0, endFuelLiters).toFixed(0)} L); verify fuel dock hours ahead.`;
    }

    const destHasFuelDock = Boolean(toNode?.hasFuelDock);
    const refueledAtDest = destHasFuelDock && !options?.skipDestRefuels;

    ledger.push({
      legIndex: leg.legIndex,
      edgeId: edge.id,
      corridorName: edge.name,
      fromNodeId: leg.fromNodeId,
      toNodeId: leg.toNodeId,
      distanceNM: edge.distanceNM,
      projectedCurrentKts: leg.projectedCurrentKts,
      effectiveRangeNM: fuelRange.effectiveRangeNM,
      startFuelLiters,
      estimatedBurnLiters,
      minFuelInLegLiters,
      endFuelLiters,
      endFuelPct,
      reserveFloorLiters,
      reserveBreach,
      status,
      refueledMidLeg,
      toggledFuelStops,
      recommendedFuelStops,
      refueledAtDest,
      destHasFuelDock,
      warning,
    });

    tankLiters = refueledAtDest
      ? totalCapacity
      : Math.max(0, endFuelLiters);
  }

  return ledger;
}

// ---------------------------------------------------------------------------
// 3. Dynamic Provisioning (Anchor Days + Inland Freshwater RO Disablement)
// ---------------------------------------------------------------------------

/**
 * Extends calculateProvisioningPlan() to incorporate timeline.totalAnchorDays,
 * explicitly disable saltwater RO watermaker yield on freshwater/inland legs when
 * !vessel.freshwaterWatermakerAllowed, and compute resupply intervals between major ports.
 */
export function computeDynamicProvisioning(
  timeline: VoyageTimelineResult,
  vessel: VesselEnvelope,
  crewCount: number,
  watermakerHrsPerDay: number,
  motoringPct: number,
  edgeMap: ReadonlyMap<string, CorridorEdge> = CORRIDOR_EDGE_MAP,
  nodeMap?: ReadonlyMap<string, NavNode>
): DynamicProvisioningSummary {
  let inlandLegCount = 0;
  let longestLeg = timeline.legs[0] ?? null;

  for (const leg of timeline.legs) {
    const edge = edgeMap.get(leg.edgeId);
    if (edge && isFreshwaterOrInland(edge.waterType)) {
      inlandLegCount += 1;
    }
    if (!longestLeg || leg.distanceNM > longestLeg.distanceNM) {
      longestLeg = leg;
    }
  }

  const hasInlandLegs = inlandLegCount > 0;
  const inlandRoDisabled = hasInlandLegs && !vessel.freshwaterWatermakerAllowed;

  const safeWatermakerHrs = Number.isFinite(watermakerHrsPerDay)
    ? Math.max(0, watermakerHrsPerDay)
    : 2;
  const safeMotoringPct = Number.isFinite(motoringPct)
    ? Math.max(0, Math.min(100, motoringPct))
    : 15;
  const safeTimelineUnderway = Number.isFinite(timeline.totalUnderwayDays)
    ? timeline.totalUnderwayDays
    : 1;
  const safeTimelineAnchor = Number.isFinite(timeline.totalAnchorDays)
    ? timeline.totalAnchorDays
    : 0;

  const longestLegEdge = longestLeg ? edgeMap.get(longestLeg.edgeId) : undefined;
  const longestLegIsInland =
    Boolean(longestLegEdge) && isFreshwaterOrInland(longestLegEdge!.waterType);
  const longestLegRoHrs =
    longestLegIsInland && !vessel.freshwaterWatermakerAllowed
      ? 0
      : safeWatermakerHrs;

  const longestLegRawDays =
    typeof longestLeg?.underwayDays === 'number' &&
    Number.isFinite(longestLeg.underwayDays)
      ? longestLeg.underwayDays
      : safeTimelineUnderway;
  const longestLegDays = Math.max(1, Math.ceil(longestLegRawDays));
  const totalUnderwayDays = Math.max(1, Math.ceil(safeTimelineUnderway));
  const totalAnchorDays = Math.max(0, Math.round(safeTimelineAnchor));
  const totalActiveCruisingDays = totalUnderwayDays + totalAnchorDays;

  const longestLegPlan = calculateProvisioningPlan(
    {
      crewCount,
      passageDays: longestLegDays,
      watermakerHoursPerDay: longestLegRoHrs,
      motoringPercentage: safeMotoringPct,
      safetyMarginDays: 7,
    },
    vessel
  );

  // Full active cruising plan (underway + anchor stays) with inland RO awareness
  const fullVoyagePlan = calculateProvisioningPlan(
    {
      crewCount,
      passageDays: totalActiveCruisingDays,
      watermakerHoursPerDay: inlandRoDisabled ? 0 : safeWatermakerHrs,
      motoringPercentage: safeMotoringPct,
      safetyMarginDays: 0,
    },
    vessel
  );

  const offshoreWatermakerYieldLitersPerDay = Number(
    Math.max(0, vessel.watermakerRateLph * safeWatermakerHrs).toFixed(0)
  );
  const effectiveInlandWatermakerYieldLitersPerDay = inlandRoDisabled
    ? 0
    : offshoreWatermakerYieldLitersPerDay;

  const estimatedTotalFuelLiters = Math.round(
    totalUnderwayDays * 24 * (safeMotoringPct / 100) * vessel.fuelBurnLph
  );
  const refuelStopsNeeded =
    vessel.fuelUsableLiters > 0
      ? Math.max(1, Math.ceil(estimatedTotalFuelLiters / vessel.fuelUsableLiters))
      : 1;

  // Build resupply intervals between major port stops
  const resupplyIntervals: ProvisioningResupplyInterval[] = [];
  if (timeline.legs.length > 0) {
    let bucketStartNode = timeline.legs[0].fromNodeId;
    let bucketLegIndices: number[] = [];
    let bucketDist = 0;
    let bucketUnderway = 0;
    let bucketAnchor = 0;
    let bucketHasInland = false;

    const dailyCrewWater = fullVoyagePlan.crewCount * 20;

    for (let i = 0; i < timeline.legs.length; i += 1) {
      const leg = timeline.legs[i];
      const edge = edgeMap.get(leg.edgeId);
      const toNode = nodeMap?.get(leg.toNodeId);
      const isLast = i === timeline.legs.length - 1;
      const isResupplyPort =
        isLast || !toNode || toNode.kind === 'port' || toNode.kind === 'lock-system';

      bucketLegIndices.push(leg.legIndex);
      bucketDist += Number.isFinite(leg.distanceNM) ? leg.distanceNM : 0;
      bucketUnderway += Number.isFinite(leg.underwayDays) ? leg.underwayDays : 0;
      const legDestNights = Number.isFinite(leg.anchorNightsAtDest)
        ? Math.max(0, leg.anchorNightsAtDest)
        : 0;
      const legInterNights =
        typeof leg.intermediateAnchorNights === 'number' &&
        Number.isFinite(leg.intermediateAnchorNights)
          ? Math.max(0, leg.intermediateAnchorNights)
          : 0;
      bucketAnchor += legDestNights + legInterNights;
      if (edge && isFreshwaterOrInland(edge.waterType)) {
        bucketHasInland = true;
      }

      if (isResupplyPort) {
        const totalDays = Number((bucketUnderway + bucketAnchor).toFixed(1));
        resupplyIntervals.push({
          fromNodeId: bucketStartNode,
          toNodeId: leg.toNodeId,
          legIndices: bucketLegIndices,
          distanceNM: Number(bucketDist.toFixed(1)),
          underwayDays: Number(bucketUnderway.toFixed(1)),
          anchorNights: bucketAnchor,
          totalDays,
          hasInlandFreshwater: bucketHasInland,
          waterNeededLiters: Math.round(Math.max(1, Math.ceil(totalDays)) * dailyCrewWater),
        });
        bucketStartNode = leg.toNodeId;
        bucketLegIndices = [];
        bucketDist = 0;
        bucketUnderway = 0;
        bucketAnchor = 0;
        bucketHasInland = false;
      }
    }
  }

  const inlandRoWarning = inlandRoDisabled
    ? `Saltwater RO watermaker disabled across ${inlandLegCount} freshwater/inland leg${inlandLegCount === 1 ? '' : 's'} (0 L/day RO yield — rely on ${vessel.freshWaterCapacityLiters} L shore tank fills at marina/canal walls).`
    : undefined;

  return {
    crewCount: fullVoyagePlan.crewCount,
    totalUnderwayDays,
    totalAnchorDays,
    totalActiveCruisingDays,
    longestLegDays,
    longestLegPlan,
    fullVoyagePlan,
    hasInlandLegs,
    inlandLegCount,
    inlandRoDisabled,
    inlandRoWarning,
    offshoreWatermakerYieldLitersPerDay,
    effectiveInlandWatermakerYieldLitersPerDay,
    estimatedTotalFuelLiters,
    refuelStopsNeeded,
    resupplyIntervals,
  };
}

// ---------------------------------------------------------------------------
// 4. Crew-Change Airport Windows
// ---------------------------------------------------------------------------

function resolveNodeAirportInfo(
  nodeId: string,
  node: NavNode | undefined
): {
  iataCode: string | null;
  airportName: string | null;
  transferDuration: string | null;
  crewSwapNote: string | null;
} {
  const dossier = NETWORK_PORT_DOSSIER_MAP.get(nodeId);
  if (dossier?.airport) {
    return {
      iataCode: dossier.airport.iataCode,
      airportName: dossier.airport.airportName,
      transferDuration: dossier.airport.transferMinutes,
      crewSwapNote: dossier.airport.crewSwapNote,
    };
  }
  const slug = node?.portSlug as CanonicalPortSlug | undefined;
  if (slug && Object.hasOwn(MILESTONE_TRAVEL_HUBS, slug)) {
    const hub = MILESTONE_TRAVEL_HUBS[slug];
    return {
      iataCode: hub.primaryAirport.code,
      airportName: hub.primaryAirport.name,
      transferDuration: hub.primaryAirport.transferDuration,
      crewSwapNote: hub.primaryAirport.transferNote,
    };
  }
  return {
    iataCode: null,
    airportName: null,
    transferDuration: null,
    crewSwapNote: null,
  };
}

/**
 * Joins every itinerary stop's dynamically shifted [arriveDateIso, departDateIso]
 * (accounting for anchorNightsAtDest, intermediateNightsByStop, and layovers) with
 * IATA airport codes & transfer durations from NETWORK_PORT_DOSSIERS and MILESTONE_TRAVEL_HUBS.
 */
export function computeCrewChangeWindows(
  scenario: VoyageScenario,
  timeline: VoyageTimelineResult,
  nodeMap: ReadonlyMap<string, NavNode>
): CrewChangeWindow[] {
  const windows: CrewChangeWindow[] = [];

  // Origin departure staging hub (e.g., MIA on B1, SBA on A2, GIB on C1)
  const originNode = nodeMap.get(scenario.originNodeId);
  const originAirport = resolveNodeAirportInfo(scenario.originNodeId, originNode);
  const originLayoverDays = timeline.layovers
    .filter((lv) => lv.nodeId === scenario.originNodeId)
    .reduce((sum, lv) => sum + lv.stayDays, 0);

  windows.push({
    legIndex: -1,
    isOrigin: true,
    nodeId: scenario.originNodeId,
    nodeName: originNode?.name ?? scenario.originNodeId,
    shortName: originNode?.shortName ?? scenario.originNodeId,
    arriveDateIso: timeline.startDateIso,
    departDateIso: timeline.legs[0]?.departDateIso ?? timeline.startDateIso,
    anchorNights: 0,
    layoverDays: originLayoverDays,
    totalStayDays: Math.max(2, originLayoverDays),
    ...originAirport,
    suitability: originAirport.iataCode ? 'ideal' : 'limited',
    suitabilityLabel: originAirport.iataCode
      ? 'Ideal Crew Swap (Departure Hub)'
      : 'Remote Departure Staging',
  });

  // Track layovers consumed per node
  const layoversByNode = new Map<string, number>();
  for (const lv of timeline.layovers) {
    layoversByNode.set(
      lv.nodeId,
      (layoversByNode.get(lv.nodeId) ?? 0) + lv.stayDays
    );
  }
  const usedLayoverNodes = new Set<string>();

  for (let idx = 0; idx < timeline.legs.length; idx += 1) {
    const leg = timeline.legs[idx];
    const node = nodeMap.get(leg.toNodeId);
    const airport = resolveNodeAirportInfo(leg.toNodeId, node);
    const arriveDate = parseUtcIsoDate(leg.arriveDateIso);
    const layoverDays = !usedLayoverNodes.has(leg.toNodeId)
      ? (layoversByNode.get(leg.toNodeId) ?? 0)
      : 0;
    if (layoverDays > 0) {
      usedLayoverNodes.add(leg.toNodeId);
    }

    const totalStayDays = Number((leg.anchorNightsAtDest + layoverDays).toFixed(1));
    const departDate = addUtcDays(arriveDate, totalStayDays);
    const isFinalDest = idx === timeline.legs.length - 1;

    let suitability: CrewChangeWindow['suitability'];
    let suitabilityLabel: string;
    if (!airport.iataCode) {
      suitability = 'limited';
      suitabilityLabel = 'Remote / Limited Air Access';
    } else if (totalStayDays >= 2 || isFinalDest) {
      suitability = 'ideal';
      suitabilityLabel = isFinalDest
        ? 'Ideal Crew Swap (Destination Hub)'
        : 'Ideal Crew Swap';
    } else if (totalStayDays >= 1) {
      suitability = 'tight';
      suitabilityLabel = 'Tight Turnaround (1 Night)';
    } else {
      suitability = 'transit-only';
      suitabilityLabel = 'Same-Day Transit — Add Nights';
    }

    windows.push({
      legIndex: leg.legIndex,
      isOrigin: false,
      nodeId: leg.toNodeId,
      nodeName: node?.name ?? leg.toNodeId,
      shortName: node?.shortName ?? leg.toNodeId,
      arriveDateIso: leg.arriveDateIso,
      departDateIso: departDate.toISOString(),
      anchorNights: leg.anchorNightsAtDest,
      layoverDays,
      totalStayDays,
      ...airport,
      suitability,
      suitabilityLabel,
    });
  }

  return windows;
}

// ---------------------------------------------------------------------------
// 5. Corridor Intermediate Anchorage & Custom Pin Catalog Aggregation
// ---------------------------------------------------------------------------

const VESSEL_FIT_METADATA_KEYS: readonly (keyof AnchorageVesselFitMetadata)[] = [
  'anchorageProfile',
  'maritimeCharacter',
  'bottomType',
  'controllingDepthMlwFt',
  'anchoringDepthRangeFt',
  'tidalRangeFt',
  'airDraftLimitFt',
  'maxLoaFt',
  'entranceWidthFt',
  'hasAlternateUnobstructedApproach',
  'alternateApproachNote',
  'shiftingBarHazard',
  'isFreshwaterOrTurbid',
  'watermakerSafe',
  'mooringPolicy',
  'innerBasinNoGo',
  'innerBasinNoGoReason',
  'protectedFrom',
  'exposedTo',
  'swingRoom',
  'swingRoomNote',
  'approachDifficulty',
  'dinghyLandingType',
  'shoreServices',
  'permitOrRestriction',
  'photoFallback',
  'canonicalPlaceId',
];

function pickVesselFitMetadata(
  source: AnchorageVesselFitMetadata
): AnchorageVesselFitMetadata {
  const result: Record<string, unknown> = {};
  for (const key of VESSEL_FIT_METADATA_KEYS) {
    const val = source[key];
    if (val !== undefined) {
      result[key] = val;
    }
  }
  return result as AnchorageVesselFitMetadata;
}

/**
 * Aggregates curated intermediate anchorages and crew-pinned custom stops for a
 * single CorridorEdge from:
 * 1. Flagship coastal anchorage catalog (when edge.legacyLegNumber is present)
 * 1.5. Curated non-flagship corridor anchorages (CURATED_CORRIDOR_ANCHORAGES)
 * 2. NETWORK_PORT_DOSSIERS[destNodeId ?? edge.toNodeId].anchorages
 * 3. edge.intermediateFuelStops (interpolated along edge.waypoints unless replaced by Step 1.5)
 * 4. Matching crew custom_anchorages rows (corridorId === edge.id or matching legacyLegNumber)
 */
export function getCorridorAnchorageCatalog(
  edge: CorridorEdge,
  customPins: readonly PlannerAnchorage[] = [],
  destNodeId?: string
): CorridorAnchorageCatalogItem[] {
  const items: CorridorAnchorageCatalogItem[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const suppressedFuelLabels = new Set<string>();

  const pushItem = (item: CorridorAnchorageCatalogItem) => {
    const normName = item.name.trim().toLowerCase();
    if (seenIds.has(item.id)) return;
    // Allow custom pins even if a similarly named curated stop exists; deduplicate curated names
    if (item.source !== 'custom-pin' && seenNames.has(normName)) return;
    seenIds.add(item.id);
    seenNames.add(normName);
    items.push(item);
  };

  // 1. Flagship coastal catalog stops (when edge maps to a legacy leg)
  if (typeof edge.legacyLegNumber === 'number' && edge.legacyLegNumber >= 1) {
    const catalog = getLegAnchorageCatalog(edge.legacyLegNumber);
    for (const stop of catalog) {
      if (stop.isDeparturePort) continue;
      if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) continue;
      pushItem({
        ...pickVesselFitMetadata(stop),
        id: stop.id,
        corridorId: edge.id,
        name: stop.name,
        shortName: stop.shortName || stop.name,
        lat: stop.lat,
        lon: stop.lon,
        depthFt: stop.depthFt,
        holding: stop.holding,
        shelter: stop.shelterQuality,
        note: stop.subtitle || stop.skipperTip,
        vhfChannel: stop.vhfChannel,
        dinghyAndLanding: stop.dinghyAndLanding,
        experienceStory: stop.experienceStory,
        skipperTip: stop.skipperTip,
        recommendedStay: stop.recommendedStay,
        imageUrl: stop.imageUrl,
        imageAlt: stop.imageAlt,
        imageCredit: stop.imageCredit,
        isFuelStop: false,
        source: 'flagship-catalog',
        legNumber: edge.legacyLegNumber,
      });
    }
  }

  // 1.5. Curated non-flagship corridor anchorages (ahead of port-dossier & synthetic fuel-stops)
  const curatedCorridorStops = getCuratedCorridorAnchorages(edge.id);
  for (const curated of curatedCorridorStops) {
    if (!Number.isFinite(curated.lat) || !Number.isFinite(curated.lon)) continue;
    for (const replaced of curated.replacesFuelStopLabels ?? []) {
      const normalized = replaced.trim().toLowerCase();
      if (normalized) {
        suppressedFuelLabels.add(normalized);
      }
    }
    pushItem({
      ...pickVesselFitMetadata(curated),
      id: curated.id,
      corridorId: edge.id,
      name: curated.name,
      shortName: curated.shortName || curated.name,
      lat: curated.lat,
      lon: curated.lon,
      depthFt: curated.depthFt,
      holding: curated.holding,
      shelter: curated.shelter,
      note: curated.note,
      vhfChannel: curated.vhfChannel,
      dinghyAndLanding: curated.dinghyAndLanding,
      experienceStory: curated.experienceStory,
      skipperTip: curated.skipperTip,
      recommendedStay: curated.recommendedStay,
      imageUrl: curated.imageUrl,
      imageAlt: curated.imageAlt,
      imageCredit: curated.imageCredit,
      isFuelStop: Boolean(curated.isFuelStop),
      source: 'corridor-curated',
    });
  }

  // 2. Destination port dossier anchorages (supports reversed corridors via optional destNodeId)
  const targetDestNodeId = destNodeId ?? edge.toNodeId;
  const destDossier = NETWORK_PORT_DOSSIER_MAP.get(targetDestNodeId);
  if (destDossier?.anchorages) {
    for (const spot of destDossier.anchorages) {
      if (!Number.isFinite(spot.lat) || !Number.isFinite(spot.lon)) continue;
      const slug = slugifyId(spot.name);
      pushItem({
        ...pickVesselFitMetadata(spot),
        id: `dossier-${targetDestNodeId}-${slug}`,
        corridorId: edge.id,
        name: spot.name,
        shortName: spot.name.split('(')[0]?.trim() || spot.name,
        lat: spot.lat,
        lon: spot.lon,
        depthFt: spot.depthFt,
        holding: spot.holding,
        shelter: spot.shelter,
        note: spot.note,
        vhfChannel: spot.vhfChannel,
        dinghyAndLanding: spot.dinghyAndLanding,
        skipperTip: spot.skipperTip,
        recommendedStay: spot.recommendedStay,
        imageUrl: spot.imageUrl,
        imageAlt: spot.imageAlt,
        imageCredit: spot.imageCredit,
        isFuelStop: false,
        source: 'port-dossier',
      });
    }
  }

  // 3. Corridor intermediate fuel / staging stops (skip labels replaced by Step 1.5 curated stops)
  const fuelStops = edge.intermediateFuelStops ?? [];
  fuelStops.forEach((stopLabel, idx) => {
    const clean = stopLabel.trim();
    if (!clean) return;
    if (suppressedFuelLabels.has(clean.toLowerCase())) return;
    const frac = (idx + 1) / (fuelStops.length + 1);
    const pt = interpolateCorridorPoint(edge.waypoints, frac);
    if (!pt) return;
    pushItem({
      id: `fuel-${edge.id}-${slugifyId(clean)}`,
      corridorId: edge.id,
      name: `${clean} (Fuel & Staging)`,
      shortName: clean,
      lat: pt[1],
      lon: pt[0],
      note: `Recommended intermediate diesel / staging stop along ${edge.name}.`,
      isFuelStop: true,
      source: 'fuel-stop',
    });
  });

  // 4. Matching crew custom pins
  for (const pin of customPins) {
    if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lon)) continue;
    const matchesCorridor = pin.corridorId === edge.id;
    const matchesLegacy =
      !pin.corridorId &&
      typeof edge.legacyLegNumber === 'number' &&
      pin.legNumber === edge.legacyLegNumber;
    if (!matchesCorridor && !matchesLegacy) continue;

    pushItem({
      ...pickVesselFitMetadata(pin),
      id: pin.id,
      corridorId: edge.id,
      name: pin.name,
      shortName: pin.shortName || pin.name,
      lat: pin.lat,
      lon: pin.lon,
      depthFt: pin.depthFt,
      holding: pin.holding,
      shelter: pin.shelterQuality,
      note: pin.subtitle || pin.vibeBadge,
      vhfChannel: pin.vhfChannel,
      dinghyAndLanding: pin.dinghyAndLanding,
      experienceStory: pin.experienceStory,
      skipperTip: pin.skipperTip,
      recommendedStay: pin.recommendedStay,
      imageUrl: pin.imageUrl,
      imageAlt: pin.imageAlt,
      imageCredit: pin.imageCredit,
      isFuelStop: false,
      source: 'custom-pin',
      createdByHandle: pin.createdByHandle,
      createdByCrewId: pin.createdByCrewId,
      legNumber: pin.legNumber,
    });
  }

  return items;
}

/**
 * Helper re-export for UI display of total intermediate nights on a CorridorRef.
 */
export { computeIntermediateAnchorNights };
