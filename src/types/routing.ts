import type {
  ExpandedOceanSector,
  ExpandedPassageStyle,
  MonthlyClimatology,
} from '@/types/passages';
import type { GeoBounds } from '@/types/voyage';

export type { GeoBounds };

export type HydrographicBasin =
  | 'east_pacific'
  | 'central_pacific'
  | 'south_pacific'
  | 'panama_canal'
  | 'caribbean'
  | 'gulf_of_mexico'
  | 'us_east_coast'
  | 'north_atlantic'
  | 'subarctic_atlantic'
  | 'north_sea_baltic'
  | 'st_lawrence_estuary'
  | 'st_lawrence_seaway'
  | 'great_lakes'
  | 'inland_canal_us'
  | 'inland_river_us'
  | 'mediterranean'
  | 'eastern_mediterranean'
  | 'adriatic'
  | 'patagonia_high_lat';

export type WaterType =
  | 'ocean'
  | 'coastal'
  | 'tidal-estuary'
  | 'inland-canal'
  | 'inland-river'
  | 'freshwater-lake';

export type NamingDisplayMode = 'dual' | 'international' | 'us-federal';

export type KnownCustomsZone =
  | 'US'
  | 'CA'
  | 'MX'
  | 'CR'
  | 'PA'
  | 'KY'
  | 'BS'
  | 'BM'
  | 'LC'
  | 'AG'
  | 'MF'
  | 'VG'
  | 'VC'
  | 'GD'
  | 'CW'
  | 'UK-GI'
  | 'GB'
  | 'PT'
  | 'ES'
  | 'FR'
  | 'IT'
  | 'GR'
  | 'HR'
  | 'NO'
  | 'SE'
  | 'DK'
  | 'FI'
  | 'DE'
  | 'NL'
  | 'GL'
  | 'PF'
  | 'FJ'
  | 'TO'
  | 'EC'
  | 'CL';

export interface GeographicAlias {
  label: string;
  jurisdiction: 'international' | 'us-federal' | 'canadian-chs' | 'colloquial';
  authorityNote?: string;
}

export interface BasinRecord {
  id: string;
  canonicalName: string;
  aliases: GeographicAlias[];
  waterType: WaterType;
}

export interface NavNode {
  id: string;
  name: string;
  shortName: string;
  kind:
    | 'port'
    | 'anchorage'
    | 'canal-gate'
    | 'lock-system'
    | 'ocean-waypoint'
    | 'mast-step-yard';
  country: string;
  /** Open ISO-3166 territory code union so future destinations never require type edits */
  customsZone: KnownCustomsZone | (string & {});
  basinId: string;
  basin: HydrographicBasin;
  waterType: WaterType;
  lat: number;
  lon: number;
  aliases?: GeographicAlias[];
  minApproachDepthFt?: number;
  maxTransientLoaFt?: number;
  hasFuelDock?: boolean;
  hasMastCrane?: boolean;
  isWinterLayoverHub?: boolean;
  berthingNotes?: string;
  portSlug?: string;
  weatherTarget: {
    lat: number;
    lon: number;
    label: string;
    isInland: boolean;
  };
}

export interface SeasonalGateInterval {
  /** Inclusive MM-DD boundaries; year-wrapping ranges (e.g., '10-19'..'05-07') are evaluated wrap-safely */
  startMmDd: string;
  endMmDd: string;
  severity: 'BLOCKED' | 'CAUTION';
  note: string;
}

export interface SeasonalGateWindow {
  gateType:
    | 'tropical-cyclone'
    | 'sea-ice-icebergs'
    | 'pleasure-craft-locks'
    | 'scheduled-closure';
  label: string;
  windows: SeasonalGateInterval[];
  specificClosureIso?: {
    start: string;
    end: string;
    severity: 'BLOCKED' | 'CAUTION';
    note: string;
  };
  authority: string;
  lastVerifiedYear: number;
}

export type CorridorHazardTag =
  | 'hurricane-belt'
  | 'gap-winds'
  | 'icebergs-fog'
  | 'sea-ice'
  | 'orca-contour'
  | 'gulf-stream-north-wall'
  | 'strong-river-current'
  | 'shoaling'
  | 'commercial-shipping'
  | 'lock-overhang-risk'
  | 'meltemi-bora'
  | 'atoll-passes'
  | 'itcz-squalls'
  | 'storisen-pack-ice';

export interface TransitConstraints {
  minControllingDepthFt?: number;
  shoalingAdvisoryFt?: number;
  maxFixedAirDraftFt?: number;
  /** Optional high-water reduced clearance (e.g., Western Erie 15.0 ft vs 15.5 ft nominal) */
  highWaterAirDraftFt?: number;
  limitingStructureName?: string;
  maxBeamFt?: number;
  maxLoaFt?: number;
  minRequiredMotorSpeedKts?: number;
  standardSpeedKts?: number;
  lockCount?: number;
  lockTransitHoursEst?: number;
  mastUnstepPermitted?: boolean;
  unstepHubNodeIds?: string[];
  restepHubNodeIds?: string[];
  tidalGateRequired?: boolean;
  seasonalGates: SeasonalGateWindow[];
  hazardTags: CorridorHazardTag[];
}

export interface CorridorFeeItem {
  id: string;
  label: string;
  currency: 'USD' | 'CAD' | 'EUR';
  amount: number;
  refundableDepositAmount?: number;
  refundProcessingFee?: number;
  unit: 'flat' | 'per-lock' | 'per-foot';
  quantity?: number;
  tariffVersion: string;
  notes: string;
}

export interface BorderClearanceRule {
  id: string;
  jurisdiction: string;
  triggerOnEnteringCustomsZone?: string;
  appliesOnCorridorIds?: string[];
  authority: string;
  procedure: string;
  phoneOrPortal?: string;
  skipperOnlyShoreRule?: boolean;
  inTransitExemptionNote?: string;
  restrictionsWarning?: string;
  lastVerifiedYear: number;
}

export interface CorridorEdge {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  reversible: boolean;
  sector: ExpandedOceanSector;
  style: ExpandedPassageStyle;
  waterType: WaterType;
  /** Water-following [lon, lat][] polyline so tracks never slice across continents */
  waypoints: [number, number][];
  distanceNM: number;
  /** 2D geographic current vector (u = east kts, v = north kts) — homogeneous per edge */
  currentVector?: {
    uKts: number;
    vKts: number;
    peakOpposingKts?: number;
    label: string;
  };
  /** Optional intermediate fuel/staging harbor labels */
  intermediateFuelStops?: string[];
  constraints: TransitConstraints;
  monthly: MonthlyClimatology[];
  fees: CorridorFeeItem[];
  clearanceRequirements?: BorderClearanceRule[];
  legacyLegNumber?: number;
  anchorageCatalogRef?: string;
}

export interface LayoverBlock {
  nodeId: string;
  reason:
    | 'winter-ice-closure'
    | 'hurricane-season'
    | 'spring-staging'
    | 'refit-or-cruising';
  minStayDays: number;
  /** 0..11 (e.g., 4 = May; targetResumeDay defaults to 15) */
  targetResumeMonthIndex: number;
  targetResumeDay?: number;
  recommendedHarbors: string[];
  note: string;
}

export interface CorridorRef {
  edgeId: string;
  direction: 'forward' | 'reverse';
  anchorNightsAtDest?: number;
  selectedAnchorageIds?: string[];
  intermediateNightsByStop?: Record<string, number>;
}

export interface VoyageScenario {
  id: string;
  slug: string;
  title: string;
  shortTitle?: string;
  regionGroup?:
    | 'flagship'
    | 'americas-lakes'
    | 'atlantic-caribbean'
    | 'pacific'
    | 'mediterranean'
    | 'caribbean'
    | 'north-atlantic'
    | 'northern-europe';
  tagline: string;
  isFlagship?: boolean;
  isCuratedPreset?: boolean;
  vesselProfileId: string;
  originNodeId: string;
  destinationNodeId: string;
  defaultStartDateIso: string;
  corridorRefs: CorridorRef[];
  layovers: LayoverBlock[];
  bounds: GeoBounds;
}

export type FeasibilityVerdict =
  | 'PASS'
  | 'CAUTION'
  | 'CONDITIONAL_MAST_DOWN'
  | 'BLOCKED';

/** Advisory findings ('INFO') inform crew without downgrading a 'PASS' corridor verdict */
export type FindingSeverity =
  | 'INFO'
  | 'CAUTION'
  | 'CONDITIONAL_MAST_DOWN'
  | 'BLOCKED';

export type FeasibilityFindingCode =
  | 'DRAFT_BLOCKED'
  | 'DRAFT_SHOAL_BLOCKED'
  | 'DRAFT_SHOAL_CAUTION'
  | 'AIR_DRAFT_BLOCKED'
  | 'AIR_DRAFT_MAST_UNSTEP_REQUIRED'
  | 'AIR_DRAFT_HIGH_WATER_CAUTION'
  | 'MAST_FURLING_OVERHANG_WARNING'
  | 'BEAM_OR_LOA_BLOCKED'
  | 'MIN_SPEED_BLOCKED'
  | 'STANDARD_SPEED_SURCHARGE'
  | 'LOCK_SEASON_CLOSED'
  | 'SEA_ICE_CLOSED'
  | 'SCHEDULED_CLOSURE'
  | 'HURRICANE_PEAK_CAUTION'
  | 'FUEL_RANGE_EXCEEDED'
  | 'CURRENT_EXCEEDS_HULL_SPEED'
  | 'TIDAL_GATE_REQUIRED'
  | 'WATERMAKER_INLAND_DISABLED';

export interface FeasibilityFinding {
  code: FeasibilityFindingCode;
  severity: FindingSeverity;
  /** True for vessel-geometry/speed physical blocks; false for date-deferrable seasonal gates */
  isPhysicalBlock?: boolean;
  limitingStructure?: string;
  requiredValue?: string;
  vesselValue?: string;
  message: string;
  mitigation?: string;
}

export interface FeasibilityResult {
  edgeId: string;
  verdict: FeasibilityVerdict;
  hasPhysicalBlock: boolean;
  hasTemporalBlock: boolean;
  findings: FeasibilityFinding[];
  mastUnstepRequired: boolean;
  estimatedTransitHours: number;
  effectiveFuelRangeNM?: number;
}

export interface TimelineLegSegment {
  legIndex: number;
  edgeId: string;
  corridorName: string;
  fromNodeId: string;
  toNodeId: string;
  direction: 'forward' | 'reverse';
  distanceNM: number;
  lockCount: number;
  departDateIso: string;
  arriveDateIso: string;
  underwayHours: number;
  underwayDays: number;
  anchorNightsAtDest: number;
  intermediateAnchorNights?: number;
  projectedCurrentKts: number;
  feasibility: FeasibilityResult;
}

export interface TimelineLayoverSegment {
  nodeId: string;
  nodeName: string;
  reason: LayoverBlock['reason'];
  arriveDateIso: string;
  resumeDateIso: string;
  stayDays: number;
  minStayDays: number;
  targetResumeMonthIndex: number;
  targetResumeDay: number;
  recommendedHarbors: string[];
  note: string;
}

export interface VoyageTimelineResult {
  scenarioId: string;
  startDateIso: string;
  endDateIso: string;
  totalUnderwayDays: number;
  totalAnchorDays: number;
  totalLayoverDays: number;
  totalElapsedDays: number;
  totalDistanceNM: number;
  totalLocks: number;
  spansCalendarYears: number[];
  legs: TimelineLegSegment[];
  layovers: TimelineLayoverSegment[];
  legFeasibility: FeasibilityResult[];
  overallVerdict: FeasibilityVerdict;
  hasPhysicalBlock: boolean;
  hasTemporalBlock: boolean;
  mastUnstepRequired: boolean;
}

export type RouteOptimizationMode =
  | 'mast-up-only'
  | 'fastest'
  | 'shortest'
  | 'lowest-risk'
  | 'compare-all';

export interface RouteGraph {
  nodes: ReadonlyMap<string, NavNode>;
  edges: ReadonlyMap<string, CorridorEdge>;
}

export interface RouteQuery {
  originNodeId: string;
  destinationNodeId: string;
  startDateIso: string;
  mode: RouteOptimizationMode;
  viaNodeIds?: string[];
  allowMultiSeasonLayovers?: boolean;
  maxCandidates?: number;
}

export interface RejectedCorridorDiagnostic {
  edgeId: string;
  corridorName: string;
  verdict: 'BLOCKED';
  reasons: FeasibilityFinding[];
  summary: string;
}

export interface RankedRouteCandidate {
  id: string;
  label: string;
  scenario: VoyageScenario;
  overallVerdict: FeasibilityVerdict;
  totalDistanceNM: number;
  totalUnderwayDays: number;
  totalLayoverDays: number;
  totalLocks: number;
  mastUnstepRequired: boolean;
  timeline: VoyageTimelineResult;
  legFeasibility: FeasibilityResult[];
  paretoTags: string[];
}

export interface RouteSearchResult {
  candidates: RankedRouteCandidate[];
  rejectedCorridors: RejectedCorridorDiagnostic[];
  diagnostics: string[];
}

export type RouteVoteTier = 'top_pick' | 'would_join';

export interface RouteEndorsementRecord {
  id: string;
  voyageId: string;
  displayName: string;
  handle?: string;
  avatarColor?: string;
  isSkipper?: boolean;
  preferenceTier: RouteVoteTier;
  pitchNote: string;
  updatedAt: string;
}

export interface VoyageRouteTally {
  voyageId: string;
  topPickCount: number;
  wouldJoinCount: number;
  totalBackers: number;
  legSignupCrewCount: number;
  legSignupBerths: number;
  hostedLegCount?: number;
  anchorageNoteCount?: number;
  recentEndorsements: RouteEndorsementRecord[];
}

export interface VoyageVotesResponse {
  success: boolean;
  tallies?: Record<string, VoyageRouteTally>;
  myVotes?: Record<string, RouteVoteTier>;
  totalUniqueBackers?: number;
  totalTopPicks?: number;
  fallback?: boolean;
  message?: string;
}

export interface AlternateRouteStory {
  voyageId: string;
  shortTitle: string;
  badgeLabel: string;
  pitchHeadline: string;
  whyChoose: string;
  bestForTags: string[];
  signatureStops: string[];
  commitmentLabel: string;
  seasonSummary: string;
  heroImage: string;
  heroImageAlt: string;
}
