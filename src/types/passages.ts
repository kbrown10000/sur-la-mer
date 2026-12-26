export type OceanSector =
  | 'pacific-coastal'
  | 'caribbean'
  | 'atlantic-bluewater'
  | 'mediterranean';

export type ExpandedOceanSector =
  | OceanSector
  | 'gulf-of-mexico'
  | 'us-east-coast'
  | 'north-atlantic-westbound'
  | 'st-lawrence-great-lakes'
  | 'inland-waterways'
  | 'central-south-pacific'
  | 'eastern-mediterranean'
  | 'subarctic-north-atlantic';

export type PassageStyle =
  | 'coastal-with-3day-hops'
  | 'reef-and-trade-reach'
  | 'ocean-crossing'
  | 'med-island-hop';

export type ExpandedPassageStyle =
  | PassageStyle
  | 'canal-lock-transit'
  | 'tidal-estuary'
  | 'inland-river'
  | 'freshwater-lake'
  | 'icw-coastal';

export type WindowVerdict =
  | 'optimal'
  | 'shoulder'
  | 'caution'
  | 'avoid';

export interface MonthlyClimatology {
  /** 0 = Jan, 11 = Dec */
  monthIndex: number;
  windDirDeg: number;
  windDirLabel: string;
  windMinKts: number;
  windMaxKts: number;
  swellFt: string;
  stormRiskPct: number;
  verdict: WindowVerdict;
  seasonalNote: string;
}

export interface PassageRisk {
  title: string;
  severity: 'respect' | 'high' | 'tactical';
  detail: string;
  mitigation: string;
}

export interface PassageJoy {
  title: string;
  moment: string;
  detail: string;
}

export interface LandfallOption {
  id: string;
  name: string;
  region: string;
  isCanonical?: boolean;
  distanceDeltaNM: number;
  vibeTag: string;
  approachDifficulty: 'Straightforward' | 'Daylight Only' | 'Pilotage Required';
  whyPickThis: string;
  first24Hours: string;
  signatureDrinkOrMeal: string;
  anchorageOrMarina: string;
  crewSwapEase: string;
  joinPortSlug: string;
}

export interface CoastalStretch {
  label: string;
  nm: number;
  days: string;
  character: 'Day-Hop' | 'Overnight' | '2–3 Day Stretch' | 'Offshore Push';
  note: string;
}

export interface SailorPassage {
  id: string;
  legNumber: number;
  fromName: string;
  toName: string;
  shortTitle: string;
  sector: OceanSector;
  sectorLabel: string;
  style: PassageStyle;
  styleBadge: string;
  totalNM: number;
  courseHeadingDeg: number;
  courseLabel: string;
  currentAssistKts: number;
  currentLabel: string;
  /** Default days underway on planned route */
  typicalSeaDays: number;
  /** Default days lingering at anchor / ashore after arrival */
  defaultAnchorDays: number;
  minAnchorDays: number;
  maxAnchorDays: number;
  /** Canonical planned arrival port slug for /join links */
  joinPortSlug: string;
  /** Best departure months (0 = Jan .. 11 = Dec) */
  bestMonths: number[];
  bestDatesLabel: string;
  /** Target month in the 2027-2028 voyage (0..11) */
  plannedMonthIndex: number;
  plannedWindowLabel: string;
  /** Short evocative summary for sailors */
  sailorBrief: string;
  /** Breakdown of hops (especially highlighting Pacific coastal cruising + 3-day stretches) */
  stretches: CoastalStretch[];
  /** 12 monthly climatology records (Jan..Dec) */
  monthly: MonthlyClimatology[];
  risks: PassageRisk[];
  joys: PassageJoy[];
  watchRhythm: {
    phase: string;
    detail: string;
  }[];
  landfallIntro: string;
  landfallOptions: LandfallOption[];
}

export interface EvaluatedPassageConditions {
  monthIndex: number;
  monthShort: string;
  monthFull: string;
  windDirDeg: number;
  windDirLabel: string;
  windMinKts: number;
  windMaxKts: number;
  avgWindKts: number;
  twa: number;
  tack: 'Port' | 'Starboard' | 'Dead Downwind' | 'Head-to-Wind';
  pointOfSail: string;
  polarSpeedKts: number;
  sogKts: number;
  dailyRunNM: number;
  estimatedDays: number;
  sailPlan: string;
  heelAngleDeg: number;
  swellFt: string;
  stormRiskPct: number;
  verdict: WindowVerdict;
  seasonalNote: string;
  isOptimalMonth: boolean;
}

export interface RhythmLegResult {
  passageId: string;
  legNumber: number;
  shortTitle: string;
  sector: OceanSector;
  seaDays: number;
  anchorDays: number;
  departDate: Date;
  arriveDate: Date;
  departMonthIndex: number;
  arriveMonthIndex: number;
  verdictAtDeparture: WindowVerdict;
  stormRiskAtDeparture: number;
}

export interface VoyageRhythmSummary {
  legs: RhythmLegResult[];
  totalNM: number;
  totalSeaDays: number;
  totalAnchorDays: number;
  totalDays: number;
  totalMonths: number;
  pctAtAnchor: number;
  pctAtSea: number;
  startDate: Date;
  finishDate: Date;
  guardrails: {
    severity: 'good' | 'watch' | 'warn';
    title: string;
    detail: string;
  }[];
}
