export type BerthZoneId =
  | 'owner-suite'
  | 'port-aft-cabin'
  | 'starboard-aft-cabin'
  | 'saloon-sea-berths';

export type BerthId =
  | 'owner-suite-port'
  | 'owner-suite-stbd'
  | 'port-aft-port'
  | 'port-aft-stbd'
  | 'stbd-aft-port'
  | 'stbd-aft-stbd'
  | 'saloon-port-sea'
  | 'saloon-stbd-sea';

export type BerthStatus = 'requested' | 'assigned' | 'confirmed';

export interface So49BerthZoneMeta {
  id: BerthZoneId;
  label: string;
  deckCompartmentId: string;
  vesselLocation: string;
  underwaySuitability: 'premier-offshore' | 'sea-berth-ready' | 'anchor-preferred';
  underwaySuitabilityLabel: string;
  leeClothEquipped: boolean;
  description: string;
}

export interface So49BerthSpec {
  id: BerthId;
  zoneId: BerthZoneId;
  sideLabel: string;
  label: string;
  shortLabel: string;
  underwayNote: string;
  leeCloth: boolean;
}

export const SO49_BERTH_ZONES: readonly So49BerthZoneMeta[] = [
  {
    id: 'owner-suite',
    label: "Owner's Forward Suite",
    deckCompartmentId: 'owner-suite',
    vesselLocation: 'Forward Bow · Private En-Suite Head & Shower',
    underwaySuitability: 'anchor-preferred',
    underwaySuitabilityLabel: 'Best at Anchor / Light Seas',
    leeClothEquipped: false,
    description:
      'Centerline island queen berth with cedar hanging locker and overhead deck hatch. Luxurious in harbor; pitches in heavy head seas.',
  },
  {
    id: 'port-aft-cabin',
    label: 'Port Aft Guest Cabin',
    deckCompartmentId: 'port-aft-cabin',
    vesselLocation: 'Port Quarter · Aft of Navigation & Galley Bulkhead',
    underwaySuitability: 'sea-berth-ready',
    underwaySuitabilityLabel: 'Sea-Berth Ready',
    leeClothEquipped: true,
    description:
      'Wide double aft berth near the vessel center of motion with centerline divider board and dual opening portlights.',
  },
  {
    id: 'starboard-aft-cabin',
    label: 'Starboard Aft Guest Cabin',
    deckCompartmentId: 'starboard-aft-cabin',
    vesselLocation: 'Starboard Quarter · Steps from Companionway & Aft Head',
    underwaySuitability: 'sea-berth-ready',
    underwaySuitabilityLabel: 'Watch-Friendly Aft Cabin',
    leeClothEquipped: true,
    description:
      'Immediate access to cockpit companionway and wet locker — ideal for off-watch crew rotating onto night helm shifts.',
  },
  {
    id: 'saloon-sea-berths',
    label: 'Saloon Sea Berths (Lee Cloths)',
    deckCompartmentId: 'saloon-dinette',
    vesselLocation: 'Amidships Main Saloon · Lowest Pitch & Roll Axis',
    underwaySuitability: 'premier-offshore',
    underwaySuitabilityLabel: 'Premier Offshore Sea Berths',
    leeClothEquipped: true,
    description:
      'Port U-settee and starboard/centerline sea berths rigged with heavy canvas lee cloths — safest sleeping bunks in 25+ kt offshore swell.',
  },
] as const;

export const SO49_BERTH_CATALOG: readonly So49BerthSpec[] = [
  {
    id: 'owner-suite-port',
    zoneId: 'owner-suite',
    sideLabel: 'Port Side',
    label: "Owner's Suite (Port)",
    shortLabel: 'Owner Port',
    underwayNote: 'Ideal at anchor; wedges recommended underway',
    leeCloth: false,
  },
  {
    id: 'owner-suite-stbd',
    zoneId: 'owner-suite',
    sideLabel: 'Starboard Side',
    label: "Owner's Suite (Stbd)",
    shortLabel: 'Owner Stbd',
    underwayNote: 'Ideal at anchor; wedges recommended underway',
    leeCloth: false,
  },
  {
    id: 'port-aft-port',
    zoneId: 'port-aft-cabin',
    sideLabel: 'Outboard Port',
    label: 'Port Aft Cabin (Outboard)',
    shortLabel: 'Port Aft Out',
    underwayNote: 'Low pitch motion; lee cloth on center split',
    leeCloth: true,
  },
  {
    id: 'port-aft-stbd',
    zoneId: 'port-aft-cabin',
    sideLabel: 'Inboard Center',
    label: 'Port Aft Cabin (Inboard)',
    shortLabel: 'Port Aft In',
    underwayNote: 'Near center of gravity; quiet underway',
    leeCloth: true,
  },
  {
    id: 'stbd-aft-port',
    zoneId: 'starboard-aft-cabin',
    sideLabel: 'Inboard Center',
    label: 'Starboard Aft Cabin (Inboard)',
    shortLabel: 'Stbd Aft In',
    underwayNote: 'Fast companionway access for watch reliefs',
    leeCloth: true,
  },
  {
    id: 'stbd-aft-stbd',
    zoneId: 'starboard-aft-cabin',
    sideLabel: 'Outboard Stbd',
    label: 'Starboard Aft Cabin (Outboard)',
    shortLabel: 'Stbd Aft Out',
    underwayNote: 'Steps from foul-weather wet locker',
    leeCloth: true,
  },
  {
    id: 'saloon-port-sea',
    zoneId: 'saloon-sea-berths',
    sideLabel: 'Port U-Settee',
    label: 'Saloon Port Sea Berth',
    shortLabel: 'Saloon Port',
    underwayNote: 'Full canvas lee cloth · primary rough-weather bunk',
    leeCloth: true,
  },
  {
    id: 'saloon-stbd-sea',
    zoneId: 'saloon-sea-berths',
    sideLabel: 'Stbd / Centerline',
    label: 'Saloon Starboard Sea Berth',
    shortLabel: 'Saloon Stbd',
    underwayNote: 'Full canvas lee cloth · steps to nav station',
    leeCloth: true,
  },
] as const;

export const VALID_BERTH_IDS: ReadonlySet<BerthId> = new Set(
  SO49_BERTH_CATALOG.map((b) => b.id)
);

export type SailingCertCode =
  | 'asa-101'
  | 'asa-103'
  | 'asa-104'
  | 'asa-105'
  | 'asa-106'
  | 'asa-108'
  | 'rya-day-skipper'
  | 'rya-coastal-skipper'
  | 'rya-yachtmaster'
  | 'vhf-src-dsc'
  | 'wilderness-marine-first-aid'
  | 'sea-survival-sas';

export interface SailingCertSpec {
  code: SailingCertCode;
  label: string;
  shortLabel: string;
  category: 'sailing' | 'safety';
  points: number;
  safetyBadge?: 'VHF' | 'First Aid' | 'Sea Survival';
  description: string;
}

export const SAILING_CERT_CATALOG: readonly SailingCertSpec[] = [
  {
    code: 'asa-101',
    label: 'ASA 101 Basic Keelboat',
    shortLabel: 'ASA 101',
    category: 'sailing',
    points: 10,
    description: 'Daytime sloop handling, points of sail, and basic rules of the road.',
  },
  {
    code: 'asa-103',
    label: 'ASA 103 Basic Coastal Cruising',
    shortLabel: 'ASA 103',
    category: 'sailing',
    points: 15,
    description: 'Auxiliary sailboat cruising, anchoring, and coastal navigation basics.',
  },
  {
    code: 'asa-104',
    label: 'ASA 104 Bareboat Cruising',
    shortLabel: 'ASA 104',
    category: 'sailing',
    points: 25,
    description: 'Multi-day cruising yacht skipper skills, provisioning, and boat systems.',
  },
  {
    code: 'asa-105',
    label: 'ASA 105 Coastal Navigation',
    shortLabel: 'ASA 105',
    category: 'sailing',
    points: 15,
    description: 'Chart plotting, tides/currents, dead reckoning, and piloting.',
  },
  {
    code: 'asa-106',
    label: 'ASA 106 Advanced Coastal Cruising',
    shortLabel: 'ASA 106',
    category: 'sailing',
    points: 35,
    description: 'Night passages, heavy weather sail trim, and coastal passage planning.',
  },
  {
    code: 'asa-108',
    label: 'ASA 108 Offshore Passagemaking',
    shortLabel: 'ASA 108',
    category: 'sailing',
    points: 45,
    description: 'Bluewater multi-day offshore watch captaincy and ocean routing.',
  },
  {
    code: 'rya-day-skipper',
    label: 'RYA Day Skipper',
    shortLabel: 'RYA Day Skipper',
    category: 'sailing',
    points: 30,
    description: 'Tidal pilotage, night entry, and independent coastal skippering.',
  },
  {
    code: 'rya-coastal-skipper',
    label: 'RYA Coastal Skipper',
    shortLabel: 'RYA Coastal',
    category: 'sailing',
    points: 40,
    description: 'Extended offshore/coastal night passages in challenging conditions.',
  },
  {
    code: 'rya-yachtmaster',
    label: 'RYA Yachtmaster Offshore / Ocean',
    shortLabel: 'RYA Yachtmaster',
    category: 'sailing',
    points: 55,
    description: 'Examiner-assessed offshore/ocean command qualification.',
  },
  {
    code: 'vhf-src-dsc',
    label: 'VHF SRC / DSC Radio Operator',
    shortLabel: 'VHF SRC/DSC',
    category: 'safety',
    points: 12,
    safetyBadge: 'VHF',
    description: 'Marine VHF DSC distress alerting, Mayday relays, and lock/VTS comms.',
  },
  {
    code: 'wilderness-marine-first-aid',
    label: 'Wilderness / Marine First Aid',
    shortLabel: 'Marine First Aid',
    category: 'safety',
    points: 15,
    safetyBadge: 'First Aid',
    description: 'Remote offshore trauma, hypothermia, and shipboard medical triage.',
  },
  {
    code: 'sea-survival-sas',
    label: 'Safety at Sea / Sea Survival (WS/US Sailing)',
    shortLabel: 'Sea Survival',
    category: 'safety',
    points: 20,
    safetyBadge: 'Sea Survival',
    description: 'MOB recovery, life raft deployment, storm tactics, and EPIRB/AIS protocols.',
  },
] as const;

export const VALID_SAILING_CERT_CODES: ReadonlySet<SailingCertCode> = new Set(
  SAILING_CERT_CATALOG.map((c) => c.code)
);

export type WatchCaptainTier =
  | 'watch-captain'
  | 'qualified-helm'
  | 'competent-crew'
  | 'trainee';

export type SafetyBadgeLabel = 'VHF' | 'First Aid' | 'Sea Survival';

export interface CrewQualificationRecord {
  crewId: string;
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
  certifications: SailingCertCode[];
  offshoreNm: number;
  nightWatchExperience: boolean;
  canStandSoloWatch: boolean;
  firstAidExpiry: string | null;
  dietaryNotes: string | null;
  hasEmergencyContactOnFile: boolean;
  // Strictly populated ONLY when caller.isSkipper || caller.id === crewId:
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
  medicalNotes?: string | null;
  updatedAt: string;
}

export interface VoyageBerthAssignmentRecord {
  id: string;
  voyageId: string;
  legNumber: number;
  berthId: BerthId;
  crewId: string | null;
  handle: string | null;
  displayName: string | null;
  avatarColor: string | null;
  isSkipper: boolean;
  occupantLabel: string | null;
  status: BerthStatus;
  note: string | null;
  assignedByCrewId: string | null;
  updatedAt: string;
}

export interface CrewTravelItineraryRecord {
  id: string;
  voyageId: string;
  legNumber: number;
  crewId: string;
  handle: string;
  displayName: string;
  avatarColor: string;
  arrivalIata: string | null;
  arrivalFlight: string | null;
  arrivalAt: string | null;
  departureIata: string | null;
  departureFlight: string | null;
  departureAt: string | null;
  transferPlan: string | null;
  // Strictly populated ONLY when caller.isSkipper || caller.id === crewId:
  bookingRef?: string | null;
  updatedAt: string;
}

export interface CrewDirectoryOption {
  crewId: string;
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
}

export interface WatchCaptainCandidate {
  crewId?: string;
  handle?: string;
  displayName: string;
  isSkipper: boolean;
  score: number;
  tier: WatchCaptainTier;
  tierLabel: string;
  certifications: SailingCertCode[];
  offshoreNm: number;
  nightWatchExperience: boolean;
  canStandSoloWatch: boolean;
  safetyBadges: SafetyBadgeLabel[];
  reasons: string[];
}

export interface WatchBillOrderSuggestion {
  suggestedWatchCaptains: WatchCaptainCandidate[];
  rankedCandidates: WatchCaptainCandidate[];
  orderedNames: string[];
  coverageAdvisories: string[];
}

export type TravelAlignmentStatus =
  | 'aligned'
  | 'tight-buffer'
  | 'outside-window'
  | 'missing';

export interface TravelWindowAlignment {
  status: TravelAlignmentStatus;
  statusLabel: string;
  arrivalStatus: TravelAlignmentStatus;
  departureStatus: TravelAlignmentStatus;
  arrivalBufferHours: number | null;
  departureBufferHours: number | null;
  arrivalIataMatch: boolean | null;
  departureIataMatch: boolean | null;
  expectedArrivalIata: string | null;
  expectedDepartureIata: string | null;
  summary: string;
}

export interface CrewLogisticsSnapshot {
  voyageId: string;
  legNumber: number;
  berths: VoyageBerthAssignmentRecord[];
  itineraries: CrewTravelItineraryRecord[];
  qualifications: CrewQualificationRecord[];
  myQualification: CrewQualificationRecord | null;
  crewDirectory: CrewDirectoryOption[];
}

export interface CrewLogisticsApiResponse extends CrewLogisticsSnapshot {
  success: boolean;
  fallback: boolean;
  message?: string;
}
