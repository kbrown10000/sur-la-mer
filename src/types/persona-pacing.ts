import type { CanonicalPortSlug } from '@/types/ports';
import type {
  FeasibilityResult,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';

export const VOYAGE_PERSONA_IDS = [
  'whale-chaser',
  'techno-festival',
  'yoga-wellness',
  'offshore-salt',
  'island-hopper',
  'remote-nomad',
] as const;

export type VoyagePersonaId = (typeof VOYAGE_PERSONA_IDS)[number];

export type HighlightCategory =
  | 'whales'
  | 'techno-festival'
  | 'yoga-wellness'
  | 'bluewater'
  | 'island-culture';

export type PersonaIconKey =
  | 'waves'
  | 'disc'
  | 'sun'
  | 'compass'
  | 'palmtree'
  | 'wifi';

export interface SeasonalHighlight {
  id: string;
  title: string;
  portSlug: CanonicalPortSlug;
  regionLabel: string;
  category: HighlightCategory;
  personaTags: VoyagePersonaId[];
  windowStartMmDd: string;
  windowEndMmDd: string;
  peakStartMmDd: string;
  peakEndMmDd: string;
  shortDescription: string;
  tradeOffNote: string;
}

export interface PersonaProfile {
  id: VoyagePersonaId;
  name: string;
  badge: string;
  tagline: string;
  iconKey: PersonaIconKey;
  accentHex: string;
  departureShiftDays: number;
  legAnchorAdjustments: Partial<Record<CanonicalPortSlug, number>>;
}

export type HighlightStatus = 'caught-peak' | 'caught-shoulder' | 'missed';

export interface HighlightEvaluation {
  highlight: SeasonalHighlight;
  status: HighlightStatus;
  arrivalDateIso: string;
  departureDateIso: string;
  daysDeltaFromPeak: number;
  reason: string;
}

export type PaceTag = 'go-slow' | 'go-fast' | 'steady';

export interface LegPacingDelta {
  edgeId: string;
  toNodeId: CanonicalPortSlug;
  portName: string;
  baselineNights: number;
  adjustedNights: number;
  deltaNights: number;
  paceTag: PaceTag;
  arrivalIso: string;
  departIso: string;
  feasibility: FeasibilityResult;
}

export interface PersonaStormSummary {
  overallVerdict: FeasibilityResult['verdict'];
  blockedLegs: string[];
  cautionLegs: string[];
  hurricaneClearNote: string;
}

export interface PersonaPacingPlan {
  selectedPersonas: VoyagePersonaId[];
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  baselineTimeline: VoyageTimelineResult;
  legPacingDeltas: LegPacingDelta[];
  highlights: HighlightEvaluation[];
  stormSummary: PersonaStormSummary;
}
