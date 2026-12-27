import { CanonicalPortSlug } from '@/types/ports';

export type OceanBasinFilter =
  | 'all'
  | 'pacific'
  | 'caribbean'
  | 'atlantic'
  | 'mediterranean';

export type GuestSweetSpotFilter =
  | 'all'
  | 'family-prime'
  | 'festivals'
  | 'zero-hurricane'
  | 'bluewater-passage';

export interface WeeklyTrackItem {
  weekLabel: string;
  location: string;
  activity: string;
}

export interface ExpeditionMonthWindow {
  id: string;
  monthIndex: number; // 1..11 (Oct 2027 -> Aug 2028)
  monthShort: string; // e.g. "NOV '27"
  monthFull: string; // e.g. "November 2027"
  basin: Exclude<OceanBasinFilter, 'all'>;
  basinLabel: string;
  headlineLocation: string;
  legNumbers: number[];
  primaryPortSlug: CanonicalPortSlug;
  secondaryPortSlug?: CanonicalPortSlug;
  waterTempF: number;
  airTempF: number;
  prevailingWind: string;
  seaState: string;
  hurricaneRiskPct: number;
  plannedNM: number;
  cumulativeNM: number;
  guestFitTier: 'Prime Fly-In' | 'Great for Sailors' | 'Bluewater Passage' | 'Peak Summer Finale';
  isFamilyPrime: boolean;
  isBluewaterPassage: boolean;
  nearestAirport: string;
  flightFromCa: string;
  festivalHighlight: {
    name: string;
    dates: string;
    summary: string;
  };
  weatherSummary: string;
  imageUrl: string;
  imageAlt: string;
  weeklyTrack: WeeklyTrackItem[];
}

export type DispatchCategory =
  | 'refit-prep'
  | 'route-weather'
  | 'harbor-dispatch'
  | 'passage-log'
  | 'crew-sundowners';

export interface VoyageDispatch {
  id: string;
  logNumber: string;
  title: string;
  author: string;
  role: string;
  category: DispatchCategory;
  publishedAt: string;
  locationLabel: string;
  formattedCoords: string;
  cumulativeNM: number;
  windTelemetry: string;
  seaState: string;
  barometerHpa: number;
  source: 'Captain Desk' | 'Starlink Maritime' | 'Garmin inReach' | 'PredictWind GPS';
  summary: string;
  body: string;
  imageUrl?: string;
  imageAlt?: string;
  portSlug?: CanonicalPortSlug | string;
  lat?: number;
  lon?: number;
  voyageId?: string;
  corridorId?: string;
  positionFixId?: string;
}

export interface ReadinessMilestone {
  id: string;
  title: string;
  window: string;
  status: 'completed' | 'in-progress' | 'upcoming';
  detail: string;
}

export interface LogbookListResponse {
  success: boolean;
  count: number;
  dispatches: VoyageDispatch[];
  fallback: boolean;
}

export interface LogbookSubmissionResponse {
  success: boolean;
  deduplicated?: boolean;
  dispatch?: VoyageDispatch;
  fallback?: boolean;
  message: string;
  errors?: Record<string, string[]>;
}
