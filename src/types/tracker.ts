export const TRACKER_SOURCES = [
  'skipper-checkin',
  'garmin-inreach',
  'predictwind',
  'starlink-webhook',
  'ais',
] as const;

export type TrackerSource = (typeof TRACKER_SOURCES)[number];

export const TRACKER_FEED_PROVIDERS = [
  'garmin-inreach',
  'predictwind',
  'ais',
] as const;

export type TrackerFeedProvider = (typeof TRACKER_FEED_PROVIDERS)[number];

export const VESSEL_OPERATIONAL_STATUSES = [
  'underway',
  'anchored',
  'moored',
  'hove-to',
  'pre-departure',
] as const;

export type VesselOperationalStatus = (typeof VESSEL_OPERATIONAL_STATUSES)[number];

export type TrackerFreshnessStatus = 'pre-departure' | 'live' | 'recent' | 'stale';

export interface VesselPositionFix {
  id: string;
  voyageId: string;
  corridorId: string | null;
  recordedAt: string;
  lat: number;
  lon: number;
  sogKts: number | null;
  cogDeg: number | null;
  twsKts: number | null;
  twdDeg: number | null;
  barometerHpa: number | null;
  vesselStatus: VesselOperationalStatus;
  source: TrackerSource;
  externalFixId: string | null;
  locationLabel: string | null;
  note: string | null;
  createdByCrewId?: string | null;
  createdAt?: string;
}

export interface CorridorTrackProjection {
  voyageId: string;
  matchedLegIndex: number;
  matchedCorridorId: string | null;
  projectedLat: number;
  projectedLon: number;
  xteNM: number;
  signedXteNM: number;
  xteSide: 'port' | 'starboard' | 'on-track';
  distanceCompletedNM: number;
  distanceToNextPortNM: number;
  distanceRemainingTotalNM: number;
  totalRouteNM: number;
  progressPct: number;
  nextPortNodeId: string | null;
  nextPortName: string | null;
  etaBasis: 'live-sog' | 'polar-estimate';
  etaSpeedKts: number;
  etaHoursToNextPort: number;
  liveEtaIso: string;
}

export interface GeoPinnedDispatch {
  id: string;
  logNumber: string;
  title: string;
  author: string;
  publishedAt: string;
  locationLabel: string;
  formattedCoords: string;
  lat: number;
  lon: number;
  summary: string;
  source: string;
  voyageId: string;
  corridorId: string | null;
  portSlug?: string;
  href: string;
}

export interface TrackerFeedConfigRecord {
  id: string;
  provider: TrackerFeedProvider;
  feedUrl: string | null;
  vesselMmsi: string | null;
  activeVoyageId: string;
  enabled: boolean;
  lastSyncedAt: string | null;
  lastSyncStatus: string | null;
  updatedAt: string;
}

export interface TrackerFeedConfigPublic {
  provider: TrackerFeedProvider;
  enabled: boolean;
  activeVoyageId: string;
  lastSyncedAt: string | null;
  lastSyncStatus: string | null;
  configured: boolean;
}

export interface LiveTrackerSnapshot {
  success: boolean;
  voyageId: string;
  fallback: boolean;
  hasUnderwayFixes: boolean;
  freshness: TrackerFreshnessStatus;
  freshnessLabel: string;
  ageMinutes: number | null;
  latestPosition: VesselPositionFix | null;
  formattedCoords: string;
  locationLabel: string;
  track: VesselPositionFix[];
  projection: CorridorTrackProjection | null;
  dispatches: GeoPinnedDispatch[];
  feeds: TrackerFeedConfigPublic[];
  baselineTelemetry: {
    statusLabel: string;
    harborLabel: string;
    formattedCoords: string;
    lat: number;
    lon: number;
    cumulativeNM: number;
    totalVoyageNM: number;
    commsStack: string;
    nextMilestone: string;
  };
}
