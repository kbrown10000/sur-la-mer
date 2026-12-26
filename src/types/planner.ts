import type { AnchorageVesselFitMetadata } from '@/types/anchorage-profile';

export type PlannerAnchorageTier = 'featured' | 'light' | 'custom';

export type PlannerAnchorageKind = 'anchorage' | 'harbor' | 'waypoint';

export interface PlannerAnchorage extends AnchorageVesselFitMetadata {
  id: string;
  voyageId?: string;
  corridorId?: string | null;
  legNumber: number;
  tier: PlannerAnchorageTier;
  kind: PlannerAnchorageKind;
  isDeparturePort?: boolean;
  isBonusSideTrip?: boolean;
  isFamilyDestination?: boolean;
  isMandatoryCorner?: boolean;
  name: string;
  shortName: string;
  subtitle?: string;
  lat: number;
  lon: number;
  formattedCoords: string;
  milepostNM: number;
  zoneLabel: string;
  country: string;
  depthFt?: number;
  holding?: string;
  shelterQuality?: string;
  vhfChannel?: string;
  recommendedStay?: string;
  vibeBadge?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  experienceStory?: string;
  thingsToDo?: string[];
  localFoodDrink?: string;
  dinghyAndLanding?: string;
  skipperTip?: string;
  portSlug?: string;
  createdByHandle?: string;
  createdByDisplayName?: string;
  createdByCrewId?: string;
}

export type WatchCategory = 'Day-Hop' | 'Overnight' | 'Multi-Day Watch';

export type RoutePresetId = 'classic' | 'gunkhole' | 'express';

export interface RouteHopResult {
  fromStopId: string;
  toStopId: string;
  fromName: string;
  toName: string;
  distanceNM: number;
  bearingDeg: number;
  compassDir: string;
  twa: number;
  tack: 'Port' | 'Starboard' | 'Dead Downwind' | 'Head-to-Wind';
  pointOfSail: string;
  sailPlan: string;
  polarSpeedKts: number;
  sogKts: number;
  sailHours: number;
  watchCategory: WatchCategory;
  isMotorSailFloor: boolean;
  projectedCurrentKts?: number;
  fuelRangeWarning?: string;
  impassableAgainstCurrent?: boolean;
  departIso: string;
  arriveIso: string;
}

export interface RouteStopSchedule {
  stop: PlannerAnchorage;
  nightsAtAnchor: number;
  arriveIso: string;
  departIso: string;
  cumulativeNM: number;
}

export interface CustomRouteSummary {
  legNumber: number;
  stops: PlannerAnchorage[];
  schedule: RouteStopSchedule[];
  hops: RouteHopResult[];
  totalNM: number;
  totalSailHours: number;
  totalSailDays: number;
  totalAnchorNights: number;
  totalTripDays: number;
  seaPct: number;
  anchorPct: number;
  overnightCount: number;
  multiDayCount: number;
  avgSogKts: number;
  startDateIso: string;
  estimatedArrivalIso: string;
}

export interface SavedPassagePlan {
  id: string;
  legNumber: number;
  crewId: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarColor: string;
  authorIsSkipper: boolean;
  title: string;
  description: string;
  startStopId: string;
  endStopId: string;
  selectedStopIds: string[];
  nightsByStop: Record<string, number>;
  monthIndex: number;
  isOfficial: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AnchorageNoteRecord {
  id: string;
  voyageId?: string;
  corridorId?: string | null;
  anchorageId: string;
  legNumber: number;
  crewId: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarColor: string;
  authorIsSkipper: boolean;
  body: string;
  createdAt: string;
}

export interface AnchorageVoteSummary {
  count: number;
  voterCrewIds: string[];
  voterHandles: string[];
  votedByMe: boolean;
}

export interface PassageCollabState {
  legNumber: number;
  plans: SavedPassagePlan[];
  customAnchorages: PlannerAnchorage[];
  votesByAnchorage: Record<string, AnchorageVoteSummary>;
  notesByAnchorage: Record<string, AnchorageNoteRecord[]>;
}
