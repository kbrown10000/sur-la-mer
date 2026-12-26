export type AnchorageProfile =
  | 'wild-cove'
  | 'village-anchorage'
  | 'mooring-field'
  | 'small-harbor'
  | 'marina-hub'
  | 'offshore-waypoint';

export type BottomType =
  | 'sand'
  | 'mud'
  | 'sand-mud'
  | 'coral-sand'
  | 'rock-kelp'
  | 'clay'
  | 'mooring'
  | 'slips-or-wall';

export type MooringPolicy =
  | 'anchor-free'
  | 'mooring-preferred'
  | 'mooring-only'
  | 'stern-tie-required'
  | 'med-moor-or-slips'
  | 'wait-wall-only'
  | 'outer-anchor-only';

export type ApproachDifficulty =
  | 'Straightforward'
  | 'Daylight Only'
  | 'High-Sun Eyeball'
  | 'Tidal Gate'
  | 'Slack-Water Pass'
  | 'Pilotage Required';

export type DinghyLandingType =
  | 'calm-dock'
  | 'calm-beach'
  | 'surf-beach'
  | 'surging-quay'
  | 'rocky-shore'
  | 'crane-hoist'
  | 'no-landing';

export type AnchoragePhotoFallback = '3D_COVE_FALLBACK' | 'CHART_ONLY_WAYPOINT';

export interface AnchorageShoreServices {
  water?: boolean | string;
  fuel?: boolean | string;
  groceries?: boolean | string;
  trash?: boolean;
  cellSignal?: 'strong' | 'weak' | 'none' | string;
  summary?: string;
}

export interface AnchorageVesselFitMetadata {
  anchorageProfile?: AnchorageProfile;
  maritimeCharacter?: string;
  bottomType?: BottomType;
  /** Entrance bar / shoalest controlling depth at MLW (never lower seed.depthFt < 8!) */
  controllingDepthMlwFt?: number;
  /** Typical drop depth [min, max] at MLW */
  anchoringDepthRangeFt?: [number, number];
  /** Spring tidal range (e.g., 15 ft Las Perlas / Nuuk / Tadoussac) */
  tidalRangeFt?: number;
  /** Fixed bridge / overhead cable clearance (e.g., 50, 55, 56, 66.5) */
  airDraftLimitFt?: number;
  /** Basin / buoy LOA cap (e.g., 39.4 ft Porto Romano, 45 ft Bonaire yellow) */
  maxLoaFt?: number;
  /** Narrow sea-gap / lock / channel width (e.g., 14.8 ft Stiniva) */
  entranceWidthFt?: number;
  /** True when secondary approach has low bridge/gap but primary inlet is clear */
  hasAlternateUnobstructedApproach?: boolean;
  /** Actionable routing instruction when bypassing a constrained secondary entrance */
  alternateApproachNote?: string;
  /** True for dangerous breaking/shifting bars even if charted nominal depth >= 8 ft */
  shiftingBarHazard?: boolean;
  /** Triggers 7.83 ft FW draft floor & watermakerSafe: false */
  isFreshwaterOrTurbid?: boolean;
  /** Explicit override (false in freshwater/brackish/urban/turbid) */
  watermakerSafe?: boolean;
  mooringPolicy?: MooringPolicy;
  /** True for inner basins where S/V Sur La Mer must stage outside & dinghy in */
  innerBasinNoGo?: boolean;
  innerBasinNoGoReason?: string;
  protectedFrom?: string;
  exposedTo?: string;
  swingRoom?: 'tight' | 'moderate' | 'generous';
  swingRoomNote?: string;
  approachDifficulty?: ApproachDifficulty;
  dinghyLandingType?: DinghyLandingType;
  shoreServices?: AnchorageShoreServices;
  permitOrRestriction?: string;
  photoFallback?: AnchoragePhotoFallback;
  /** Harmonizes cross-leg / port-dossier duplicates */
  canonicalPlaceId?: string;
}
