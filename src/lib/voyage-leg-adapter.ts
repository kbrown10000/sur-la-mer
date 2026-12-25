import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import type {
  FeasibilityVerdict,
  VoyageScenario,
  VoyageTimelineResult,
  WaterType,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export interface JoinableVoyageLeg {
  legNumber: number;
  corridorId: string;
  shortTitle: string;
  fromNodeId: string;
  toNodeId: string;
  fromName: string;
  toName: string;
  distanceNM: number;
  underwayDays: number;
  departDateLabel: string;
  arriveDateLabel: string;
  lockCount: number;
  verdict: FeasibilityVerdict;
  waterType: WaterType;
  layoverAfter?: {
    nodeName: string;
    stayDays: number;
    resumeDateLabel: string;
    note: string;
  };
}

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

function formatShortUtcDate(iso: string): string {
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return datePart;
  return `${MONTH_SHORT[m - 1] ?? 'Jan'} ${d}, ${y}`;
}

export function adaptVoyageToJoinableLegs(
  scenario: VoyageScenario,
  vessel: VesselEnvelope = SUR_LA_MER_ENVELOPE
): { legs: JoinableVoyageLeg[]; timeline: VoyageTimelineResult } {
  const timeline = computeVoyageTimeline(
    scenario,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP,
    vessel,
    scenario.defaultStartDateIso
  );

  const layoverByNode = new Map(timeline.layovers.map((l) => [l.nodeId, l]));

  const legs: JoinableVoyageLeg[] = timeline.legs.map((seg, idx) => {
    const edge = CORRIDOR_EDGE_MAP.get(seg.edgeId);
    const fromNode = NAV_NODE_MAP.get(seg.fromNodeId);
    const toNode = NAV_NODE_MAP.get(seg.toNodeId);
    const fromName = fromNode?.shortName ?? seg.fromNodeId;
    const toName = toNode?.shortName ?? seg.toNodeId;
    const layover = layoverByNode.get(seg.toNodeId);

    return {
      legNumber: idx + 1,
      corridorId: seg.edgeId,
      shortTitle: `${fromName} → ${toName}`,
      fromNodeId: seg.fromNodeId,
      toNodeId: seg.toNodeId,
      fromName,
      toName,
      distanceNM: seg.distanceNM,
      underwayDays: seg.underwayDays,
      departDateLabel: formatShortUtcDate(seg.departDateIso),
      arriveDateLabel: formatShortUtcDate(seg.arriveDateIso),
      lockCount: seg.lockCount,
      verdict: seg.feasibility.verdict,
      waterType: edge?.waterType ?? 'ocean',
      ...(layover
        ? {
            layoverAfter: {
              nodeName: layover.nodeName,
              stayDays: layover.stayDays,
              resumeDateLabel: formatShortUtcDate(layover.resumeDateIso),
              note: layover.note,
            },
          }
        : {}),
    };
  });

  return { legs, timeline };
}
