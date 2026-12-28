import {
  getMarinasForMilestone,
  getMilestoneTravelHub,
} from '@/data/airports-and-marinas';
import { CORRIDOR_PLAYBOOKS, type CorridorPlaybook, type LockChamberStep } from '@/data/network/corridor-playbooks';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { getNetworkPortDossier } from '@/data/network/port-dossiers';
import { getPilotageDossier } from '@/data/port-pilotage';
import { CANONICAL_PORTS } from '@/data/ports';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  evaluateAnchorageSuitability,
  type AnchorageFitVerdict,
} from '@/lib/anchorage-suitability';
import { toAntimeridianSafeGeometry } from '@/lib/globe-geojson';
import {
  formatDDM,
  MANDATORY_GPX_DISCLAIMER,
} from '@/lib/nautical-gpx';
import {
  computeVoyageRegulatoryLedger,
  type VoyageRegulatoryLedger,
} from '@/lib/regulatory-ledger';
import {
  computeCrewChangeWindows,
  computeDynamicProvisioning,
  computeFuelStopLedger,
  computeLockDeadlineHeadroom,
  getCorridorAnchorageCatalog,
  type CrewChangeWindow,
  type DynamicProvisioningSummary,
  type FuelLegStatus,
  type LockDeadlineStatus,
} from '@/lib/voyage-customizer';
import type {
  AnchorageProfile,
  BottomType,
} from '@/types/anchorage-profile';
import {
  computeVoyageBudget,
  sanitizeVoyageBudgetOptions,
} from '@/lib/voyage-budget';
import {
  buildGalleyPackagerResult,
  hasOwnForbiddenGalleyProtoKey,
  sanitizeGalleyCheckedIds,
  sanitizeGalleyPlanConfig,
} from '@/lib/galley-planner';
import { sanitizeMaintenanceReadinessAlerts } from '@/lib/maintenance-math';
import {
  buildPreDepartureChecklist,
  sanitizeChecklistStatusMap,
  sanitizeCustomReadinessItems,
  summarizeReadinessProgress,
} from '@/lib/readiness-checklist';
import {
  deriveLegTimezoneOffsetHours,
  generateOffshoreWatchBill,
  isMultiDayOffshoreLeg,
  sanitizeWatchBillConfig,
} from '@/lib/watch-bill';
import type {
  VoyageBudgetOptions,
  VoyageBudgetSummary,
} from '@/types/budget';
import type {
  GalleyPackagerResult,
  GalleyPlanConfig,
} from '@/types/galley';
import type { MaintenanceReadinessAlert } from '@/types/maintenance';
import type {
  ChecklistItemStatus,
  CustomReadinessItem,
  ReadinessChecklistItem,
  WatchBillConfig,
  WatchBillSchedule,
} from '@/types/readiness';
import type { PlannerAnchorage } from '@/types/planner';
import type { CanonicalPortSlug } from '@/types/ports';
import type {
  GeoBounds,
  NamingDisplayMode,
  VoyageScenario,
  VoyageTimelineResult,
  WaterType,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export const DOSSIER_DRAFT_STORAGE_PREFIX = 'sur-la-mer:dossier-draft:';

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

export interface PrintablePortMarina {
  name: string;
  maxDraftFt: number;
  maxLoaFt: number;
  vhfChannel: string;
  fuelDock: boolean;
  haulOutNote: string;
  skipperTip: string;
}

export interface PrintablePortAnchorage {
  name: string;
  lat: number;
  lon: number;
  depthFt?: number;
  holding?: string;
  shelter?: string;
  note?: string;
  anchorageProfile?: AnchorageProfile;
  bottomType?: BottomType;
  fitVerdict?: AnchorageFitVerdict;
  fitVerdictLabel?: string;
  skipperTip?: string;
  vhfChannel?: string;
  dinghyAndLanding?: string;
  controllingDepthMlwFt?: number;
  tidalRangeFt?: number;
  highWaterDepthFt?: number | null;
}

export interface PrintablePortDossierEntry {
  nodeId: string;
  primaryBerthingMode?: 'marina-hub' | 'anchorage-first' | 'canal-lock';
  name: string;
  shortName: string;
  country: string;
  customsZone: string;
  lat: number;
  lon: number;
  formattedCoords: string;
  regionLabel: string;
  tagline: string;
  overview: string;
  chartRef: string;
  vhfWorking: string;
  tidalOrWaterNote: string;
  approachHazards: string[];
  minApproachDepthFt?: number;
  maxTransientLoaFt?: number;
  hasFuelDock: boolean;
  hasMastCrane: boolean;
  isWinterLayoverHub: boolean;
  isLayoverOnRoute: boolean;
  isFlagshipPort: boolean;
  berthingNotes?: string;
  marinas: PrintablePortMarina[];
  anchorages: PrintablePortAnchorage[];
  airport: {
    iataCode: string;
    airportName: string;
    transferDuration: string;
    crewSwapNote: string;
  } | null;
  provisioning: {
    groceries: string;
    chandlery: string;
    medicalOrEmergency: string;
  };
}

export interface DossierSchematicStop {
  order: number;
  nodeId: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  kind: string;
  isOrigin: boolean;
  isDestination: boolean;
  isLayover: boolean;
  isLockOrChoke: boolean;
}

export interface DossierSchematicSegment {
  legIndex: number;
  edgeId: string;
  corridorName: string;
  waterType: WaterType;
  verdict: VoyageTimelineResult['overallVerdict'];
  distanceNM: number;
  waypoints: [number, number][];
  antimeridianSegments: [number, number][][];
}

export interface DossierIntermediateMarker {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  isFuelStop: boolean;
  isCustomPin: boolean;
  legIndex: number;
  nights: number;
}

export interface DossierSchematicData {
  stops: DossierSchematicStop[];
  segments: DossierSchematicSegment[];
  intermediateMarkers: DossierIntermediateMarker[];
  bounds: GeoBounds & { crossesAntimeridian: boolean };
}

export interface DossierItineraryLeg {
  legIndex: number;
  edgeId: string;
  corridorName: string;
  fromNodeId: string;
  fromName: string;
  toNodeId: string;
  toName: string;
  direction: 'forward' | 'reverse';
  waterType: WaterType;
  distanceNM: number;
  lockCount: number;
  departDateIso: string;
  arriveDateIso: string;
  underwayDays: number;
  anchorNightsAtDest: number;
  intermediateAnchorNights: number;
  projectedCurrentKts: number;
  verdict: VoyageTimelineResult['overallVerdict'];
  selectedIntermediateStops: DossierIntermediateMarker[];
  fuelStatus: FuelLegStatus | null;
  lockDeadline: LockDeadlineStatus | null;
}

export interface DossierLockTable {
  id: string;
  title: string;
  subtitle: string;
  authoritySummary: string;
  totalLocks: number;
  totalLiftLabel: string;
  locks: LockChamberStep[];
  checklist: string[];
}

export interface DossierSeasonalGateSummary {
  legIndex: number;
  edgeId: string;
  corridorName: string;
  departMonthLabel: string;
  prevailingWind: string;
  seaState: string;
  stormRiskPct: number | null;
  verdict: VoyageTimelineResult['overallVerdict'];
  gateNotes: string[];
}

export interface DossierVhfDirectoryEntry {
  location: string;
  channel: string;
  service: string;
  notes: string;
}

export interface VoyageDossierDraftPayload {
  scenario: VoyageScenario;
  startDateIso: string;
  vesselKey?: 'sur-la-mer' | 'shoal-cruiser';
  namingMode?: NamingDisplayMode;
  customAnchorages?: PlannerAnchorage[];
  budgetOptions?: Partial<VoyageBudgetOptions>;
  watchBillConfig?: Partial<WatchBillConfig>;
  checklistStatus?: Record<string, ChecklistItemStatus>;
  customChecklistItems?: CustomReadinessItem[];
  maintenanceAlerts?: MaintenanceReadinessAlert[];
  galleyConfig?: Partial<GalleyPlanConfig>;
  galleyCheckedIds?: string[];
  createdAtIso: string;
}

export interface VoyageDossierBuildOptions {
  budgetOptions?: Partial<VoyageBudgetOptions>;
  watchBillConfig?: Partial<WatchBillConfig>;
  checklistStatus?: Record<string, ChecklistItemStatus>;
  customChecklistItems?: CustomReadinessItem[];
  maintenanceAlerts?: MaintenanceReadinessAlert[];
  galleyConfig?: Partial<GalleyPlanConfig>;
  galleyCheckedIds?: string[];
}

export interface VoyageDossierData {
  // Section 1: Cover & Vessel Specifications
  coverAndVessel: {
    scenarioId: string;
    slug: string;
    title: string;
    tagline: string;
    originName: string;
    destinationName: string;
    startDateIso: string;
    endDateIso: string;
    spansCalendarYears: number[];
    totalDistanceNM: number;
    totalUnderwayDays: number;
    totalAnchorDays: number;
    totalLayoverDays: number;
    totalElapsedDays: number;
    totalLocks: number;
    overallVerdict: VoyageTimelineResult['overallVerdict'];
    mastUnstepRequired: boolean;
    disclaimer: string;
    vessel: {
      id: string;
      name: string;
      loaFt: number;
      beamFt: number;
      draftFt: number;
      airDraftFt: number;
      operationalAirDraftFt: number;
      unsteppedAirDraftFt?: number;
      unsteppedDeckOverhangFt?: number;
      fuelCapacityTotalLiters: number;
      fuelUsableLiters: number;
      freshWaterCapacityLiters: number;
      watermakerRateLph: number;
      freshwaterWatermakerAllowed: boolean;
      cruisingMotorSpeedKts: number;
      maxSustainedMotorSpeedKts: number;
    };
    clearanceAudit: {
      limitingDepthFt: number | null;
      limitingDepthCorridor: string | null;
      limitingBridgeFt: number | null;
      limitingBridgeName: string | null;
      limitingBridgeCorridor: string | null;
      requiresMastUnstep: boolean;
      hasPhysicalBlock: boolean;
      hasTemporalBlock: boolean;
      advisories: string[];
    };
  };
  // Section 2: Vector Route Schematic Data
  routeSchematic: DossierSchematicData;
  // Section 3: Stop-by-Stop Itinerary, Fuel & Lock Tables
  itinerary: {
    legs: DossierItineraryLeg[];
    layovers: VoyageTimelineResult['layovers'];
    fuelLedger: FuelLegStatus[];
    fuelBreachCount: number;
    fuelCautionCount: number;
    lockDeadlines: LockDeadlineStatus[];
    lockTables: DossierLockTable[];
  };
  // Section 4: Customs, Immigration & Regulatory Clearance Ledger
  regulatoryAndClearance: {
    ledger: VoyageRegulatoryLedger;
    portClearanceFlags: Array<{
      nodeId: string;
      name: string;
      country: string;
      customsZone: string;
      isCrossingTrigger: boolean;
      authoritySummary: string;
    }>;
  };
  // Section 5: Marine Weather, Seasonal Gates, Provisioning & Port Sheets
  weatherAndProvisioning: {
    provisioning: DynamicProvisioningSummary;
    seasonalGates: DossierSeasonalGateSummary[];
    portDossiers: PrintablePortDossierEntry[];
  };
  // Section 6: VHF / Emergency / AIS / EPIRB & Crew-Change Airport Windows
  commsAndCrewSwap: {
    vhfDirectory: DossierVhfDirectoryEntry[];
    emergencyProtocol: Array<{ label: string; detail: string }>;
    crewChangeWindows: CrewChangeWindow[];
  };
  // Section 7: Cruising Kitty, Voyage Budget & Per-Berth Estimate
  budgetAndKitty: VoyageBudgetSummary;
  // Section 8: Offshore Watch Bill & Pre-Departure Readiness Checklist
  watchBillAndReadiness: {
    qualifyingLegsCount: number;
    activeLegLabel: string;
    watchBill: WatchBillSchedule;
    checklist: ReadinessChecklistItem[];
    checklistStatus: Record<string, ChecklistItemStatus>;
    completionPct: number;
    maintenanceAlerts: MaintenanceReadinessAlert[];
  };
  // Section 9: Passage Galley Sheet, Shopping List & SO 49 Stowage Map
  galleySheet: GalleyPackagerResult & { checkedIds: string[] };
}

export interface BuildVoyageDossierUrlOptions {
  scenarioIdOrSlug?: string | null;
  startDateIso?: string | null;
  vesselId?: string | null;
  draftKey?: string | null;
  origin?: string | null;
  dest?: string | null;
  variant?: string | null;
  naming?: NamingDisplayMode | null;
  mode?: string | null;
}

export type DossierVesselProfileKey = 'sur-la-mer' | 'shoal-cruiser';

const DOSSIER_SHOAL_CRUISER_ENVELOPE: VesselEnvelope = {
  id: 'shoal-cruiser-32',
  name: 'Shoal-Draft Cruiser (32 ft Comparison Profile)',
  loaMeters: 9.75,
  loaFt: 32.0,
  beamMeters: 3.35,
  beamFt: 11.0,
  draftMeters: 1.37,
  draftFt: 4.5,
  airDraftMeters: 12.8,
  airDraftFt: 42.0,
  mastheadMarginFt: 2.0,
  operationalAirDraftFt: 44.0,
  mastType: 'slab-reef',
  mastUnsteppable: true,
  unsteppedAirDraftFt: 11.5,
  unsteppedDeckOverhangFt: 3.0,
  cruisingMotorSpeedKts: 6.0,
  maxSustainedMotorSpeedKts: 6.8,
  fuelCapacityTotalLiters: 140,
  fuelUsableLiters: 112,
  fuelBurnLph: 2.2,
  freshWaterCapacityLiters: 240,
  watermakerRateLph: 0,
  freshwaterWatermakerAllowed: false,
};

export function resolveVesselProfileByKey(
  key: DossierVesselProfileKey
): VesselEnvelope {
  return key === 'shoal-cruiser'
    ? DOSSIER_SHOAL_CRUISER_ENVELOPE
    : SUR_LA_MER_ENVELOPE;
}

export function mapVesselIdToQueryParam(
  vesselId?: string | null
): DossierVesselProfileKey {
  if (vesselId === 'shoal-cruiser' || vesselId === 'shoal-cruiser-32') {
    return 'shoal-cruiser';
  }
  return 'sur-la-mer';
}

const MAX_DOSSIER_DRAFT_BYTES = 256_000;

const FORBIDDEN_PROTO_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'tolocalestring',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

function isForbiddenProtoKey(key: string): boolean {
  return FORBIDDEN_PROTO_KEYS.has(key.toLowerCase());
}

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

const UNICODE_EMOJI_STRIP_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D]/gu;

export function stripUnicodeEmojis(value: string): string {
  return value
    .replace(UNICODE_EMOJI_STRIP_REGEX, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isValidGeoCoordinate(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}

function parseValidCalendarDateIso(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(trimmed);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function buildVoyageDossierUrl(options: BuildVoyageDossierUrlOptions): string {
  const params = new URLSearchParams();
  if (options.scenarioIdOrSlug && options.scenarioIdOrSlug.trim()) {
    params.set('scenario', options.scenarioIdOrSlug.trim());
  }
  const validStartDate = parseValidCalendarDateIso(options.startDateIso);
  if (validStartDate) {
    params.set('start', validStartDate);
  }
  if (options.vesselId && options.vesselId.trim()) {
    params.set('vessel', mapVesselIdToQueryParam(options.vesselId.trim()));
  }
  if (options.draftKey && options.draftKey.trim()) {
    params.set('draft', options.draftKey.trim());
  }
  if (options.origin && options.origin.trim()) {
    params.set('origin', options.origin.trim());
  }
  if (options.dest && options.dest.trim()) {
    params.set('dest', options.dest.trim());
  }
  if (options.variant && options.variant.trim()) {
    params.set('variant', options.variant.trim());
  }
  if (options.naming) {
    params.set('naming', options.naming);
  }
  if (options.mode && options.mode.trim()) {
    params.set('mode', options.mode.trim());
  }
  const qs = params.toString();
  return qs ? `/voyages/dossier?${qs}` : '/voyages/dossier';
}

export interface DossierDraftReferenceScenario {
  corridorRefs: VoyageScenario['corridorRefs'];
  layovers: VoyageScenario['layovers'];
}

export function isTransientDossierScenarioId(scenarioId: string): boolean {
  return (
    scenarioId.endsWith('-custom') ||
    scenarioId.startsWith('dyn-') ||
    scenarioId.includes('-layover-')
  );
}

/**
 * Determines whether launching `/voyages/dossier` requires persisting an unsaved
 * working draft in `sessionStorage` so custom anchor nights, toggled intermediate
 * anchorages, adjusted layover dates, or transient Pathfinder routes are preserved
 * without needlessly polluting clean preset, variant, or saved-scenario links.
 */
export function shouldPersistDossierDraft(params: {
  scenario: Pick<VoyageScenario, 'id' | 'corridorRefs' | 'layovers'>;
  referenceMatch?: DossierDraftReferenceScenario | null;
  viaNodeIds?: readonly string[];
  hasCustomDossierOptions?: boolean;
}): boolean {
  const {
    scenario,
    referenceMatch = null,
    viaNodeIds,
    hasCustomDossierOptions = false,
  } = params;
  const isTransientId = isTransientDossierScenarioId(scenario.id);
  const isReferenceModified = referenceMatch
    ? JSON.stringify(scenario.corridorRefs) !==
        JSON.stringify(referenceMatch.corridorRefs) ||
      JSON.stringify(scenario.layovers) !==
        JSON.stringify(referenceMatch.layovers)
    : false;

  return (
    isTransientId ||
    (viaNodeIds?.length ?? 0) > 0 ||
    isReferenceModified ||
    !referenceMatch ||
    Boolean(hasCustomDossierOptions)
  );
}

export function saveVoyageDossierDraft(payload: VoyageDossierDraftPayload): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const storage = window.sessionStorage;
    if (!storage) return null;
    const serialized = JSON.stringify(payload);
    if (getUtf8ByteLength(serialized) > MAX_DOSSIER_DRAFT_BYTES) {
      return null;
    }
    const token = `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    storage.setItem(`${DOSSIER_DRAFT_STORAGE_PREFIX}${token}`, serialized);
    return token;
  } catch {
    return null;
  }
}

export function loadVoyageDossierDraft(draftKey: string): VoyageDossierDraftPayload | null {
  if (typeof window === 'undefined' || typeof draftKey !== 'string' || !draftKey.trim()) {
    return null;
  }
  try {
    const storage = window.sessionStorage;
    if (!storage) return null;
    const raw = storage.getItem(`${DOSSIER_DRAFT_STORAGE_PREFIX}${draftKey}`);
    if (!raw || getUtf8ByteLength(raw) > MAX_DOSSIER_DRAFT_BYTES) {
      return null;
    }
    let hasForbiddenKey = false;
    const parsed: unknown = JSON.parse(raw, (key, value) => {
      if (key !== '' && isForbiddenProtoKey(key)) {
        hasForbiddenKey = true;
        return undefined;
      }
      return value;
    });
    if (hasForbiddenKey || !isPlainRecord(parsed)) {
      return null;
    }
    if (typeof parsed.startDateIso !== 'string' || !parsed.startDateIso.trim()) {
      return null;
    }
    if (
      parsed.vesselKey !== undefined &&
      parsed.vesselKey !== 'sur-la-mer' &&
      parsed.vesselKey !== 'shoal-cruiser'
    ) {
      return null;
    }
    if (parsed.customAnchorages !== undefined) {
      if (!Array.isArray(parsed.customAnchorages)) {
        return null;
      }
      for (const pin of parsed.customAnchorages) {
        if (
          !isPlainRecord(pin) ||
          typeof pin.id !== 'string' ||
          !pin.id.trim() ||
          typeof pin.name !== 'string' ||
          typeof pin.lat !== 'number' ||
          !Number.isFinite(pin.lat) ||
          typeof pin.lon !== 'number' ||
          !Number.isFinite(pin.lon)
        ) {
          return null;
        }
      }
    }

    if (parsed.budgetOptions !== undefined) {
      if (!isPlainRecord(parsed.budgetOptions)) {
        return null;
      }
      parsed.budgetOptions = sanitizeVoyageBudgetOptions(parsed.budgetOptions);
    }

    if (parsed.watchBillConfig !== undefined) {
      if (!isPlainRecord(parsed.watchBillConfig)) {
        return null;
      }
      const rawWatchConfig = parsed.watchBillConfig;
      const sanitizedFull = sanitizeWatchBillConfig(rawWatchConfig);
      const preservedPartial: Partial<WatchBillConfig> = {
        ...sanitizedFull,
      };
      if (
        typeof rawWatchConfig.timezoneOffsetHours !== 'number' ||
        !Number.isFinite(rawWatchConfig.timezoneOffsetHours)
      ) {
        delete preservedPartial.timezoneOffsetHours;
      }
      if (
        typeof rawWatchConfig.legNumber !== 'number' ||
        !Number.isFinite(rawWatchConfig.legNumber)
      ) {
        delete preservedPartial.legNumber;
      }
      parsed.watchBillConfig = preservedPartial;
    }

    if (parsed.checklistStatus !== undefined) {
      if (!isPlainRecord(parsed.checklistStatus)) {
        return null;
      }
      parsed.checklistStatus = sanitizeChecklistStatusMap(parsed.checklistStatus);
    }

    if (parsed.customChecklistItems !== undefined) {
      if (!Array.isArray(parsed.customChecklistItems)) {
        return null;
      }
      parsed.customChecklistItems = sanitizeCustomReadinessItems(
        parsed.customChecklistItems
      );
    }

    if (parsed.maintenanceAlerts !== undefined) {
      if (!Array.isArray(parsed.maintenanceAlerts)) {
        return null;
      }
      parsed.maintenanceAlerts = sanitizeMaintenanceReadinessAlerts(
        parsed.maintenanceAlerts
      );
    }

    if (parsed.galleyConfig !== undefined) {
      if (!isPlainRecord(parsed.galleyConfig)) {
        return null;
      }
      const rawGalley = parsed.galleyConfig;
      const sanitizedGalley = sanitizeGalleyPlanConfig(rawGalley);
      const preservedGalley: Partial<GalleyPlanConfig> = {
        ...sanitizedGalley,
      };
      if (
        typeof rawGalley.crewCount !== 'number' ||
        !Number.isFinite(rawGalley.crewCount)
      ) {
        delete preservedGalley.crewCount;
      }
      if (
        typeof rawGalley.safetyReserveDays !== 'number' ||
        !Number.isFinite(rawGalley.safetyReserveDays)
      ) {
        delete preservedGalley.safetyReserveDays;
      }
      if (
        typeof rawGalley.passageDays !== 'number' ||
        !Number.isFinite(rawGalley.passageDays)
      ) {
        delete preservedGalley.passageDays;
      }
      if (rawGalley.targetLegIndex === undefined) {
        delete preservedGalley.targetLegIndex;
      }
      parsed.galleyConfig = preservedGalley;
    }

    if (parsed.galleyCheckedIds !== undefined) {
      if (!Array.isArray(parsed.galleyCheckedIds)) {
        return null;
      }
      parsed.galleyCheckedIds = sanitizeGalleyCheckedIds(
        parsed.galleyCheckedIds
      );
    }

    const scenario = parsed.scenario;
    if (
      !isPlainRecord(scenario) ||
      typeof scenario.id !== 'string' ||
      !scenario.id.trim() ||
      typeof scenario.title !== 'string' ||
      typeof scenario.originNodeId !== 'string' ||
      !scenario.originNodeId.trim() ||
      typeof scenario.destinationNodeId !== 'string' ||
      !scenario.destinationNodeId.trim() ||
      !Array.isArray(scenario.layovers) ||
      !Array.isArray(scenario.corridorRefs)
    ) {
      return null;
    }

    for (const lv of scenario.layovers) {
      if (
        !isPlainRecord(lv) ||
        typeof lv.nodeId !== 'string' ||
        !lv.nodeId.trim() ||
        typeof lv.targetResumeMonthIndex !== 'number' ||
        !Number.isFinite(lv.targetResumeMonthIndex) ||
        !Array.isArray(lv.recommendedHarbors)
      ) {
        return null;
      }
    }

    for (const ref of scenario.corridorRefs) {
      if (
        !isPlainRecord(ref) ||
        typeof ref.edgeId !== 'string' ||
        !ref.edgeId.trim() ||
        (ref.direction !== 'forward' && ref.direction !== 'reverse')
      ) {
        return null;
      }
      if (
        ref.anchorNightsAtDest !== undefined &&
        (typeof ref.anchorNightsAtDest !== 'number' || !Number.isFinite(ref.anchorNightsAtDest))
      ) {
        return null;
      }
      if (
        ref.selectedAnchorageIds !== undefined &&
        (!Array.isArray(ref.selectedAnchorageIds) ||
          !ref.selectedAnchorageIds.every((id) => typeof id === 'string'))
      ) {
        return null;
      }
      if (
        ref.intermediateNightsByStop !== undefined &&
        !isPlainRecord(ref.intermediateNightsByStop)
      ) {
        return null;
      }
    }

    return parsed as unknown as VoyageDossierDraftPayload;
  } catch {
    return null;
  }
}

/**
 * Normalizes any NavNode (both 22 network port dossiers and 12 flagship canonical
 * milestone dossiers) into a single printable dossier structure.
 */
export function normalizePrintablePortDossier(
  nodeId: string,
  layoverNodeIds: ReadonlySet<string> = new Set(),
  vessel: VesselEnvelope = SUR_LA_MER_ENVELOPE
): PrintablePortDossierEntry | null {
  const node = NAV_NODE_MAP.get(nodeId);
  if (!node) return null;

  const networkDossier = getNetworkPortDossier(nodeId);
  const flagshipPort = node.portSlug
    ? CANONICAL_PORTS.find((p) => p.slug === node.portSlug)
    : undefined;
  const flagshipSlug = flagshipPort?.slug as CanonicalPortSlug | undefined;
  const pilotage = flagshipSlug ? getPilotageDossier(flagshipSlug) : undefined;
  const travelHub = flagshipSlug ? getMilestoneTravelHub(flagshipSlug) : undefined;
  const milestoneMarinas = flagshipSlug ? getMarinasForMilestone(flagshipSlug) : undefined;

  if (networkDossier) {
    return {
      nodeId: node.id,
      primaryBerthingMode: networkDossier.primaryBerthingMode,
      name: node.name,
      shortName: node.shortName,
      country: node.country,
      customsZone: node.customsZone,
      lat: node.lat,
      lon: node.lon,
      formattedCoords: formatDDM(node.lat, node.lon),
      regionLabel: stripUnicodeEmojis(networkDossier.regionLabel),
      tagline: stripUnicodeEmojis(networkDossier.tagline),
      overview: stripUnicodeEmojis(networkDossier.overview),
      chartRef: networkDossier.approachBrief.chartRef,
      vhfWorking: networkDossier.approachBrief.vhfWorking,
      tidalOrWaterNote: networkDossier.approachBrief.tidalOrWaterNote,
      approachHazards: [...networkDossier.approachBrief.approachHazards],
      minApproachDepthFt: node.minApproachDepthFt,
      maxTransientLoaFt: node.maxTransientLoaFt,
      hasFuelDock: Boolean(node.hasFuelDock || networkDossier.marinas.some((m) => m.fuelDock)),
      hasMastCrane: Boolean(node.hasMastCrane),
      isWinterLayoverHub: Boolean(node.isWinterLayoverHub),
      isLayoverOnRoute: layoverNodeIds.has(node.id),
      isFlagshipPort: false,
      berthingNotes: node.berthingNotes,
      marinas: networkDossier.marinas.map((m) => ({
        name: m.name,
        maxDraftFt: m.maxDraftFt,
        maxLoaFt: m.maxLoaFt,
        vhfChannel: m.vhfChannel,
        fuelDock: m.fuelDock,
        haulOutNote: m.haulOutOrCrane,
        skipperTip: m.skipperTip,
      })),
      anchorages: networkDossier.anchorages.map((a) => {
        const evalResult = evaluateAnchorageSuitability(a, vessel);
        return {
          name: stripUnicodeEmojis(a.name),
          lat: a.lat,
          lon: a.lon,
          depthFt: a.depthFt,
          holding: a.holding ? stripUnicodeEmojis(a.holding) : undefined,
          shelter: a.shelter ? stripUnicodeEmojis(a.shelter) : undefined,
          note: a.note ? stripUnicodeEmojis(a.note) : undefined,
          anchorageProfile: a.anchorageProfile,
          bottomType: a.bottomType,
          fitVerdict: evalResult.verdict,
          fitVerdictLabel: evalResult.label,
          skipperTip: a.skipperTip ? stripUnicodeEmojis(a.skipperTip) : undefined,
          vhfChannel: a.vhfChannel ? stripUnicodeEmojis(a.vhfChannel) : undefined,
          dinghyAndLanding: a.dinghyAndLanding
            ? stripUnicodeEmojis(a.dinghyAndLanding)
            : undefined,
          controllingDepthMlwFt: a.controllingDepthMlwFt,
          tidalRangeFt: a.tidalRangeFt,
          highWaterDepthFt: evalResult.highWaterDepthFt,
        };
      }),
      airport: {
        iataCode: networkDossier.airport.iataCode,
        airportName: networkDossier.airport.airportName,
        transferDuration: networkDossier.airport.transferMinutes,
        crewSwapNote: networkDossier.airport.crewSwapNote,
      },
      provisioning: {
        groceries: networkDossier.provisioningAndShoreside.groceries,
        chandlery: networkDossier.provisioningAndShoreside.chandlery,
        medicalOrEmergency: `Local Coast Guard / Port Control on ${networkDossier.approachBrief.vhfWorking}; layover suitability: ${networkDossier.provisioningAndShoreside.layoverSuitability}`,
      },
    };
  }

  // Flagship 12-milestone normalization
  if (flagshipPort) {
    const primaryApproach = pilotage?.approaches?.[0];
    const vhfSummary =
      pilotage?.hydrography?.vhfChannels && pilotage.hydrography.vhfChannels.length > 0
        ? pilotage.hydrography.vhfChannels
            .slice(0, 3)
            .map((v) => `${v.channel} (${v.service})`)
            .join(' · ')
        : 'VHF 16 / Local Port Control';

    const marinasList: PrintablePortMarina[] = [];
    if (milestoneMarinas) {
      const combined = [
        ...(milestoneMarinas.primary ? [milestoneMarinas.primary] : []),
        ...milestoneMarinas.alternates,
      ];
      for (const m of combined.slice(0, 3)) {
        marinasList.push({
          name: m.name,
          maxDraftFt: m.maxDraftFt,
          maxLoaFt: m.maxLoaFt,
          vhfChannel: vhfSummary.split('·')[0]?.trim() || 'VHF 16 / Marina',
          fuelDock: Boolean(pilotage?.portServices?.fuelDock || node.hasFuelDock),
          haulOutNote: m.haulOutAvailable
            ? pilotage?.portServices?.haulOutMaxTons || 'Haul-out & boatyard available'
            : 'Transient berthing / no haul-out on-site',
          skipperTip: m.skipperNote,
        });
      }
    }

    const anchoragesList: PrintablePortAnchorage[] = (flagshipPort.anchorages ?? [])
      .slice(0, 3)
      .map((a) => {
        const evalResult = evaluateAnchorageSuitability(a, vessel);
        return {
          name: stripUnicodeEmojis(a.name),
          lat: Number.isFinite(a.lat) ? a.lat : node.lat,
          lon: Number.isFinite(a.lon) ? a.lon : node.lon,
          depthFt: a.depthFt,
          holding: a.holding ? stripUnicodeEmojis(a.holding) : undefined,
          shelter: a.shelterQuality ? stripUnicodeEmojis(a.shelterQuality) : undefined,
          note: a.cruiserLore ? stripUnicodeEmojis(a.cruiserLore) : undefined,
          anchorageProfile: a.anchorageProfile,
          bottomType: a.bottomType,
          fitVerdict: evalResult.verdict,
          fitVerdictLabel: evalResult.label,
          vhfChannel: a.vhfChannel ? stripUnicodeEmojis(a.vhfChannel) : undefined,
          dinghyAndLanding: a.dinghyTip ? stripUnicodeEmojis(a.dinghyTip) : undefined,
          controllingDepthMlwFt: a.controllingDepthMlwFt,
          tidalRangeFt: a.tidalRangeFt,
          highWaterDepthFt: evalResult.highWaterDepthFt,
        };
      });

    const approachHazards =
      primaryApproach?.hazards?.slice(0, 4).map((h) => `${h.title}: ${h.detail}`) ?? [];

    return {
      nodeId: node.id,
      name: node.name,
      shortName: node.shortName,
      country: node.country,
      customsZone: node.customsZone,
      lat: node.lat,
      lon: node.lon,
      formattedCoords: formatDDM(node.lat, node.lon),
      regionLabel: `${stripUnicodeEmojis(flagshipPort.region)} · ${node.country}`,
      tagline: stripUnicodeEmojis(flagshipPort.tagline),
      overview: stripUnicodeEmojis(flagshipPort.whyRegretMissing),
      chartRef: pilotage?.navarea
        ? `${pilotage.navarea.code} (${pilotage.navarea.region})`
        : 'Official Electronic Navigational Charts (ENC)',
      vhfWorking: vhfSummary,
      tidalOrWaterNote: pilotage?.hydrography
        ? `Tide: ${pilotage.hydrography.tidalRangeFt}. ${pilotage.hydrography.currentNotes}`
        : `Water type: ${node.waterType}`,
      approachHazards,
      minApproachDepthFt: primaryApproach?.minApproachDepthFt ?? node.minApproachDepthFt,
      maxTransientLoaFt: node.maxTransientLoaFt,
      hasFuelDock: Boolean(node.hasFuelDock || pilotage?.portServices?.fuelDock),
      hasMastCrane: Boolean(node.hasMastCrane),
      isWinterLayoverHub: Boolean(node.isWinterLayoverHub),
      isLayoverOnRoute: layoverNodeIds.has(node.id),
      isFlagshipPort: true,
      berthingNotes: node.berthingNotes || travelHub?.leaveBoatVerdict,
      marinas: marinasList,
      anchorages: anchoragesList,
      airport: travelHub
        ? {
            iataCode: travelHub.primaryAirport.code,
            airportName: travelHub.primaryAirport.name,
            transferDuration: travelHub.primaryAirport.transferDuration,
            crewSwapNote: travelHub.primaryAirport.transferNote,
          }
        : null,
      provisioning: {
        groceries:
          pilotage?.portServices?.chandleryAndProvisioning ||
          'Local harbor supermarkets and waterfront markets.',
        chandlery: pilotage?.portServices?.fuelDock || 'Confirm fuel dock hours prior to arrival.',
        medicalOrEmergency:
          pilotage?.portServices?.medicalAndEmergency ||
          'VHF 16 Coast Guard / MRCC distress frequency.',
      },
    };
  }

  // Fallback for any future network node without a dedicated dossier
  return {
    nodeId: node.id,
    name: node.name,
    shortName: node.shortName,
    country: node.country,
    customsZone: node.customsZone,
    lat: node.lat,
    lon: node.lon,
    formattedCoords: formatDDM(node.lat, node.lon),
    regionLabel: `${node.country} · ${node.waterType}`,
    tagline: `Waystation along ${node.basin.replace(/_/g, ' ')}`,
    overview:
      node.berthingNotes ||
      'Verify latest local Notices to Mariners, marina slips, and approach depths on official ENCs.',
    chartRef: 'Official Electronic Navigational Charts (ENC)',
    vhfWorking: 'VHF 16 (Distress & Calling)',
    tidalOrWaterNote: `Water type: ${node.waterType}`,
    approachHazards: [],
    minApproachDepthFt: node.minApproachDepthFt,
    maxTransientLoaFt: node.maxTransientLoaFt,
    hasFuelDock: Boolean(node.hasFuelDock),
    hasMastCrane: Boolean(node.hasMastCrane),
    isWinterLayoverHub: Boolean(node.isWinterLayoverHub),
    isLayoverOnRoute: layoverNodeIds.has(node.id),
    isFlagshipPort: false,
    berthingNotes: node.berthingNotes,
    marinas: [],
    anchorages: [],
    airport: null,
    provisioning: {
      groceries: 'Verify shore provisioning availability prior to landfall.',
      chandlery: 'Check local marine services and diesel dock hours.',
      medicalOrEmergency: 'VHF 16 Coast Guard / MRCC distress watch.',
    },
  };
}

function buildApplicableLockTables(scenario: VoyageScenario): DossierLockTable[] {
  const edgeIds = new Set(scenario.corridorRefs.map((r) => r.edgeId));
  const tables: DossierLockTable[] = [];

  const hasSeaway =
    edgeIds.has('montreal-to-kingston-seaway') ||
    edgeIds.has('quebec-to-montreal') ||
    edgeIds.has('tadoussac-to-quebec');
  if (hasSeaway) {
    const pb = CORRIDOR_PLAYBOOKS.find((p) => p.id === 'st-lawrence-seaway');
    if (pb && pb.locks) {
      tables.push({
        id: pb.id,
        title: pb.title,
        subtitle: pb.subtitle,
        authoritySummary: 'SLSMC (Canada) & GLS (United States)',
        totalLocks: pb.locks.length,
        totalLiftLabel: '224 ft total lift (Sea Level to Lake Ontario)',
        locks: [...pb.locks],
        checklist: [...pb.gearAndClearanceChecklist],
      });
    }
  }

  const hasErieOswego =
    edgeIds.has('catskill-to-oswego-erie-oswego') ||
    edgeIds.has('nyc-to-catskill-hudson');
  if (hasErieOswego) {
    const pb: CorridorPlaybook | undefined = CORRIDOR_PLAYBOOKS.find(
      (p) => p.id === 'erie-oswego-mast-down'
    );
    if (pb) {
      tables.push({
        id: pb.id,
        title: pb.title,
        subtitle: pb.subtitle,
        authoritySummary: 'New York State Canal Corporation (Fee-Free Recreational)',
        totalLocks: 30,
        totalLiftLabel: 'Waterford Flight (E-2 to E-6) + Mohawk/Oswego 30 Locks (Max 20 ft Fixed Bridge)',
        locks: pb.locks ? [...pb.locks] : [
          {
            order: 1,
            name: 'Troy Federal Lock + Waterford Flight (E-2 to E-6)',
            authority: 'USACE / NYS Canal Corp',
            liftFt: 169,
            cumulativeLiftFt: 169,
            chamberSize: '300 × 43.5 ft',
            vhfChannel: 'VHF 13',
            note: 'Greatest series of high-lift locks in the world (5 locks in 1.5 NM); mast MUST be unstepped before Waterford.',
          },
          {
            order: 2,
            name: 'Mohawk River & Oneida Lake Reach (E-7 to E-23)',
            authority: 'NYS Canal Corp',
            liftFt: 185,
            cumulativeLiftFt: 354,
            chamberSize: '300 × 43.5 ft',
            vhfChannel: 'VHF 13',
            note: 'Controlling bridge height 20 ft; maintain strict no-wake speed and carry 50-ft bow/stern tending lines.',
          },
          {
            order: 3,
            name: 'Oswego Canal Descent (O-1 to O-8)',
            authority: 'NYS Canal Corp',
            liftFt: -118,
            cumulativeLiftFt: 243,
            chamberSize: '300 × 43.5 ft',
            vhfChannel: 'VHF 13',
            note: '7 locks descending from Three Rivers to Oswego Harbor (Lake Ontario) for mast re-stepping.',
          },
        ],
        checklist: [...pb.gearAndClearanceChecklist],
      });
    }
  }

  if (
    edgeIds.has('costa-rica-to-panama') ||
    edgeIds.has('panama-canal-transit')
  ) {
    tables.push({
      id: 'panama-canal',
      title: 'Panama Canal 3-Flight Interoceanic Lock Schedule',
      subtitle: 'Miraflores (2 steps) + Pedro Miguel (1 step) + Gatun (3 steps) — Pacific to Caribbean',
      authoritySummary: 'Autoridad del Canal de Panamá (ACP)',
      totalLocks: 6,
      totalLiftLabel: '85 ft lift to Gatun Lake and 85 ft descent to Cristobal',
      locks: [
        {
          order: 1,
          name: 'Miraflores Locks (2 chambers)',
          authority: 'ACP',
          liftFt: 54,
          cumulativeLiftFt: 54,
          chamberSize: '1,000 × 110 ft',
          vhfChannel: 'VHF 12 / 13',
          note: 'Mandatory ACP Transit Advisor + 4 line-handlers + four 125-ft lines; rafted center-chamber or sidewall.',
        },
        {
          order: 2,
          name: 'Pedro Miguel Lock (1 chamber)',
          authority: 'ACP',
          liftFt: 31,
          cumulativeLiftFt: 85,
          chamberSize: '1,000 × 110 ft',
          vhfChannel: 'VHF 12 / 13',
          note: 'Enters Gaillard Cut and Gatun Lake freshwater staging anchorage.',
        },
        {
          order: 3,
          name: 'Gatun Locks (3 chambers descending)',
          authority: 'ACP',
          liftFt: -85,
          cumulativeLiftFt: 0,
          chamberSize: '1,000 × 110 ft',
          vhfChannel: 'VHF 12 / 13',
          note: 'Triple down-lockage into Limon Bay / Shelter Bay Marina (Caribbean).',
        },
      ],
      checklist: [
        'Book ACP admeasurement inspection in Flamenco / Balboa before transit date.',
        'Carry 4 line-handlers plus skipper (5 total aboard), four 125-ft lines (min 7/8"), and heavy tire/cylindrical fenders.',
        'Confirm May 2026 tariff + refundable $1,060 security deposit wire receipt.',
      ],
    });
  }

  if (edgeIds.has('toronto-to-welland')) {
    tables.push({
      id: 'welland-canal',
      title: 'Welland Canal 8-Lock Niagara Escarpment Flight',
      subtitle: 'Port Weller (Lake Ontario) to Port Colborne (Lake Erie) — 326 ft vertical lift',
      authoritySummary: 'St. Lawrence Seaway Management Corporation (SLSMC)',
      totalLocks: 8,
      totalLiftLabel: '326 ft vertical lift across 8 deep-draft locks (116.5 ft bridge clearance)',
      locks: [
        {
          order: 1,
          name: 'Locks 1 – 3 (St. Catharines Approach)',
          authority: 'SLSMC (CA)',
          liftFt: 140,
          cumulativeLiftFt: 140,
          chamberSize: '766 × 80 ft',
          vhfChannel: 'VHF 14',
          note: 'Mandatory pleasure-craft staging at Port Weller dock; coordinate with Seaway Welland Control.',
        },
        {
          order: 2,
          name: 'Twin Flight Locks 4 – 6 & Lock 7 (Thorold)',
          authority: 'SLSMC (CA)',
          liftFt: 185,
          cumulativeLiftFt: 325,
          chamberSize: '766 × 80 ft',
          vhfChannel: 'VHF 14',
          note: 'Continuous escarpment climb; heavy commercial laker traffic and steep chamber turbulence.',
        },
        {
          order: 3,
          name: 'Lock 8 (Port Colborne Guard Lock)',
          authority: 'SLSMC (CA)',
          liftFt: 1,
          cumulativeLiftFt: 326,
          chamberSize: '1,380 × 80 ft',
          vhfChannel: 'VHF 14',
          note: 'Final regulating lock opening onto Lake Erie; full transient marina and diesel at Sugarloaf.',
        },
      ],
      checklist: [
        'Schedule SLSMC pleasure-craft transit window online prior to arriving at Port Weller.',
        'Minimum 3 crew aboard with two 75-ft lines, heavy gloves, and fender boards.',
      ],
    });
  }

  return tables;
}

function computeSchematicBounds(
  segments: DossierSchematicSegment[],
  stops: DossierSchematicStop[],
  intermediateMarkers: DossierIntermediateMarker[]
): GeoBounds & { crossesAntimeridian: boolean } {
  const allPoints: [number, number][] = [];
  let crossesAntimeridian = false;

  for (const seg of segments) {
    if (seg.antimeridianSegments.length > 1) {
      crossesAntimeridian = true;
    }
    for (const pt of seg.waypoints) {
      if (isValidGeoCoordinate(pt[1], pt[0])) {
        allPoints.push(pt);
      }
    }
  }
  for (const stop of stops) {
    if (isValidGeoCoordinate(stop.lat, stop.lon)) {
      allPoints.push([stop.lon, stop.lat]);
    }
  }
  for (const m of intermediateMarkers) {
    if (isValidGeoCoordinate(m.lat, m.lon)) {
      allPoints.push([m.lon, m.lat]);
    }
  }

  if (allPoints.length === 0) {
    return {
      lonMin: -125,
      lonMax: 20,
      latMin: 5,
      latMax: 55,
      crossesAntimeridian: false,
    };
  }

  // Detect dateline crossing by checking consecutive segment jumps > 180°
  if (!crossesAntimeridian) {
    for (const seg of segments) {
      for (let i = 1; i < seg.waypoints.length; i += 1) {
        if (Math.abs(seg.waypoints[i][0] - seg.waypoints[i - 1][0]) > 180) {
          crossesAntimeridian = true;
          break;
        }
      }
      if (crossesAntimeridian) break;
    }
  }

  let lonMin = Infinity;
  let lonMax = -Infinity;
  let latMin = Infinity;
  let latMax = -Infinity;

  for (const [rawLon, lat] of allPoints) {
    const lon = crossesAntimeridian && rawLon < 0 ? rawLon + 360 : rawLon;
    if (lon < lonMin) lonMin = lon;
    if (lon > lonMax) lonMax = lon;
    if (lat < latMin) latMin = lat;
    if (lat > latMax) latMax = lat;
  }

  const lonSpan = Math.max(4, lonMax - lonMin);
  const latSpan = Math.max(3, latMax - latMin);
  const lonPad = Math.max(2.5, lonSpan * 0.12);
  const latPad = Math.max(2.0, latSpan * 0.16);

  const clampedLonMin = crossesAntimeridian
    ? Math.max(0, lonMin - lonPad)
    : Math.max(-180, lonMin - lonPad);
  const clampedLonMax = crossesAntimeridian
    ? Math.min(360, lonMax + lonPad)
    : Math.min(180, lonMax + lonPad);

  return {
    lonMin: clampedLonMin,
    lonMax: clampedLonMax,
    latMin: Math.max(-80, latMin - latPad),
    latMax: Math.min(82, latMax + latPad),
    crossesAntimeridian,
  };
}

/**
 * Assembles the complete 7-section printable Passage Dossier for a voyage scenario.
 */
export function buildVoyageDossierData(
  scenario: VoyageScenario,
  timeline: VoyageTimelineResult,
  vessel: VesselEnvelope,
  customAnchorages: readonly PlannerAnchorage[] = [],
  precomputedLedger?: VoyageRegulatoryLedger,
  options?: VoyageDossierBuildOptions
): VoyageDossierData {
  const sanitizedBudgetOptions = sanitizeVoyageBudgetOptions(
    options?.budgetOptions
  );
  const ledger =
    precomputedLedger ??
    computeVoyageRegulatoryLedger(
      scenario,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      vessel
    );
  const lockDeadlines = computeLockDeadlineHeadroom(
    scenario,
    timeline,
    CORRIDOR_EDGE_MAP
  );
  const fuelLedger = computeFuelStopLedger(
    scenario,
    timeline,
    vessel,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP
  );
  const provisioning = computeDynamicProvisioning(
    timeline,
    vessel,
    sanitizedBudgetOptions.crewCount,
    2,
    30,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP
  );
  const budgetAndKitty = computeVoyageBudget(
    scenario,
    timeline,
    vessel,
    ledger,
    fuelLedger,
    sanitizedBudgetOptions,
    NAV_NODE_MAP,
    CORRIDOR_EDGE_MAP
  );
  const crewChangeWindows = computeCrewChangeWindows(
    scenario,
    timeline,
    NAV_NODE_MAP
  );

  // Section 8: Offshore Watch Bill & Pre-Departure Readiness Checklist
  const qualifyingOffshoreLegs = timeline.legs.filter((leg) => {
    const edge = CORRIDOR_EDGE_MAP.get(leg.edgeId);
    return edge ? isMultiDayOffshoreLeg(leg, edge) : false;
  });

  const requestedLegNum =
    typeof options?.watchBillConfig?.legNumber === 'number' &&
    options.watchBillConfig.legNumber >= 1 &&
    options.watchBillConfig.legNumber <= timeline.legs.length
      ? options.watchBillConfig.legNumber
      : typeof options?.watchBillConfig?.selectedWatchLegNumber === 'number' &&
          options.watchBillConfig.selectedWatchLegNumber >= 1 &&
          options.watchBillConfig.selectedWatchLegNumber <= timeline.legs.length
        ? options.watchBillConfig.selectedWatchLegNumber
        : null;

  const activeWatchLeg =
    (requestedLegNum !== null ? timeline.legs[requestedLegNum - 1] : null) ??
    qualifyingOffshoreLegs[0] ??
    timeline.legs[0] ??
    null;

  const watchFromNode = activeWatchLeg
    ? NAV_NODE_MAP.get(activeWatchLeg.fromNodeId)
    : undefined;
  const watchToNode = activeWatchLeg
    ? NAV_NODE_MAP.get(activeWatchLeg.toNodeId)
    : undefined;
  const derivedWatchTz =
    watchFromNode && watchToNode
      ? deriveLegTimezoneOffsetHours(watchFromNode.lon, watchToNode.lon)
      : 0;

  const resolvedWatchConfig = sanitizeWatchBillConfig(
    options?.watchBillConfig,
    {
      legNumber: activeWatchLeg ? activeWatchLeg.legIndex + 1 : 0,
      timezoneOffsetHours: derivedWatchTz,
    }
  );
  const watchBill = generateOffshoreWatchBill(resolvedWatchConfig, {
    daysCount: 3,
  });

  const activeLegLabel = activeWatchLeg
    ? `L${String(activeWatchLeg.legIndex + 1).padStart(2, '0')}: ${
        watchFromNode?.shortName ?? activeWatchLeg.fromNodeId
      } -> ${watchToNode?.shortName ?? activeWatchLeg.toNodeId} (${Math.round(
        activeWatchLeg.distanceNM
      ).toLocaleString()} NM · ${activeWatchLeg.underwayDays.toFixed(1)}d)`
    : `${scenario.title} (Whole-Voyage Watch Bill)`;

  const safeCustomChecklistItems = sanitizeCustomReadinessItems(
    options?.customChecklistItems ?? []
  );
  const safeChecklistStatus = sanitizeChecklistStatusMap(
    options?.checklistStatus ?? {}
  );
  const safeMaintenanceAlerts = sanitizeMaintenanceReadinessAlerts(
    options?.maintenanceAlerts ?? []
  );
  const checklist = buildPreDepartureChecklist(
    scenario,
    timeline,
    ledger,
    vessel,
    safeCustomChecklistItems,
    safeMaintenanceAlerts
  );
  const checklistSummary = summarizeReadinessProgress(
    checklist,
    safeChecklistStatus
  );

  const layoverNodeIds = new Set(scenario.layovers.map((l) => l.nodeId));
  const originNode = NAV_NODE_MAP.get(scenario.originNodeId);
  const destNode = NAV_NODE_MAP.get(scenario.destinationNodeId);

  // Ordered unique nodes along route
  const orderedNodeIds: string[] = [];
  const seenNodes = new Set<string>();
  const pushNode = (id: string) => {
    if (!seenNodes.has(id) && NAV_NODE_MAP.has(id)) {
      seenNodes.add(id);
      orderedNodeIds.push(id);
    }
  };
  pushNode(scenario.originNodeId);
  for (const leg of timeline.legs) {
    pushNode(leg.fromNodeId);
    pushNode(leg.toNodeId);
  }
  pushNode(scenario.destinationNodeId);

  // Physical clearance audit
  let limitingDepthFt: number | null = null;
  let limitingDepthCorridor: string | null = null;
  let limitingBridgeFt: number | null = null;
  let limitingBridgeName: string | null = null;
  let limitingBridgeCorridor: string | null = null;
  const clearanceAdvisories: string[] = [];
  const seenAdvisories = new Set<string>();

  for (const leg of timeline.legs) {
    const edge = CORRIDOR_EDGE_MAP.get(leg.edgeId);
    if (edge) {
      const depth = edge.constraints.minControllingDepthFt;
      if (
        typeof depth === 'number' &&
        Number.isFinite(depth) &&
        (limitingDepthFt === null || depth < limitingDepthFt)
      ) {
        limitingDepthFt = depth;
        limitingDepthCorridor = edge.name;
      }
      const bridge = edge.constraints.maxFixedAirDraftFt;
      if (
        typeof bridge === 'number' &&
        Number.isFinite(bridge) &&
        (limitingBridgeFt === null || bridge < limitingBridgeFt)
      ) {
        limitingBridgeFt = bridge;
        limitingBridgeName = edge.constraints.limitingStructureName ?? edge.name;
        limitingBridgeCorridor = edge.name;
      }
    }
    for (const f of leg.feasibility.findings) {
      if (f.severity !== 'INFO' && !seenAdvisories.has(f.message)) {
        seenAdvisories.add(f.message);
        clearanceAdvisories.push(f.message);
      }
    }
  }

  // Schematic stops, segments & intermediate/custom markers
  const schematicStops: DossierSchematicStop[] = orderedNodeIds.map((id, idx) => {
    const node = NAV_NODE_MAP.get(id)!;
    return {
      order: idx + 1,
      nodeId: node.id,
      name: node.name,
      shortName: node.shortName,
      lat: node.lat,
      lon: node.lon,
      kind: node.kind,
      isOrigin: idx === 0,
      isDestination: idx === orderedNodeIds.length - 1,
      isLayover: layoverNodeIds.has(node.id),
      isLockOrChoke: node.kind === 'canal-gate' || node.kind === 'lock-system',
    };
  });

  const schematicSegments: DossierSchematicSegment[] = [];
  const allIntermediateMarkers: DossierIntermediateMarker[] = [];
  const itineraryLegs: DossierItineraryLeg[] = [];
  const seasonalGates: DossierSeasonalGateSummary[] = [];

  for (let i = 0; i < timeline.legs.length; i += 1) {
    const leg = timeline.legs[i];
    const ref = scenario.corridorRefs[leg.legIndex];
    const edge = CORRIDOR_EDGE_MAP.get(leg.edgeId);
    const fromNode = NAV_NODE_MAP.get(leg.fromNodeId);
    const toNode = NAV_NODE_MAP.get(leg.toNodeId);

    const orderedWaypoints: [number, number][] = edge
      ? leg.direction === 'reverse'
        ? [...edge.waypoints].reverse()
        : [...edge.waypoints]
      : [
          [fromNode?.lon ?? 0, fromNode?.lat ?? 0],
          [toNode?.lon ?? 0, toNode?.lat ?? 0],
        ];
    const safeGeom = toAntimeridianSafeGeometry(orderedWaypoints);
    const rawLines =
      safeGeom.type === 'LineString'
        ? [safeGeom.coordinates]
        : safeGeom.coordinates;
    const antimeridianSegments: [number, number][][] = rawLines.map((line) =>
      line
        .filter((pt) => pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
        .map((pt): [number, number] => [pt[0], pt[1]])
    );

    schematicSegments.push({
      legIndex: leg.legIndex,
      edgeId: leg.edgeId,
      corridorName: leg.corridorName,
      waterType: edge?.waterType ?? 'ocean',
      verdict: leg.feasibility.verdict,
      distanceNM: leg.distanceNM,
      waypoints: orderedWaypoints,
      antimeridianSegments,
    });

    // Toggled intermediate anchorages + custom pins for this leg
    const legIntermediateStops: DossierIntermediateMarker[] = [];
    if (edge) {
      const catalog = getCorridorAnchorageCatalog(
        edge,
        customAnchorages,
        leg.toNodeId
      );
      const selectedSet = new Set(ref?.selectedAnchorageIds ?? []);
      const nightsByStop = ref?.intermediateNightsByStop ?? {};

      for (const item of catalog) {
        const isSelected = selectedSet.has(item.id);
        const isCustom = item.source === 'custom-pin';
        if (!isSelected && !isCustom) continue;
        if (!isValidGeoCoordinate(item.lat, item.lon)) continue;
        const rawNights = Object.hasOwn(nightsByStop, item.id)
          ? nightsByStop[item.id]
          : undefined;
        const safeNights =
          typeof rawNights === 'number' && Number.isFinite(rawNights) && rawNights > 0
            ? Math.round(rawNights)
            : 0;
        const marker: DossierIntermediateMarker = {
          id: item.id,
          name: item.name,
          shortName: item.shortName,
          lat: item.lat,
          lon: item.lon,
          isFuelStop: item.isFuelStop,
          isCustomPin: isCustom,
          legIndex: leg.legIndex,
          nights: safeNights,
        };
        legIntermediateStops.push(marker);
        allIntermediateMarkers.push(marker);
      }
    }

    const fuelStatus = fuelLedger.find((f) => f.legIndex === leg.legIndex) ?? null;
    const lockDeadline =
      lockDeadlines.find((d) => d.legIndex === leg.legIndex) ?? null;

    itineraryLegs.push({
      legIndex: leg.legIndex,
      edgeId: leg.edgeId,
      corridorName: leg.corridorName,
      fromNodeId: leg.fromNodeId,
      fromName: fromNode?.shortName ?? leg.fromNodeId,
      toNodeId: leg.toNodeId,
      toName: toNode?.shortName ?? leg.toNodeId,
      direction: leg.direction,
      waterType: edge?.waterType ?? 'ocean',
      distanceNM: leg.distanceNM,
      lockCount: leg.lockCount,
      departDateIso: leg.departDateIso,
      arriveDateIso: leg.arriveDateIso,
      underwayDays: leg.underwayDays,
      anchorNightsAtDest: leg.anchorNightsAtDest,
      intermediateAnchorNights: leg.intermediateAnchorNights ?? 0,
      projectedCurrentKts: leg.projectedCurrentKts,
      verdict: leg.feasibility.verdict,
      selectedIntermediateStops: legIntermediateStops,
      fuelStatus,
      lockDeadline,
    });

    // Seasonal climatology & gates for this leg
    const departMonth = new Date(leg.departDateIso).getUTCMonth();
    const safeMonth = Number.isInteger(departMonth) && departMonth >= 0 && departMonth <= 11 ? departMonth : 0;
    const monthRow = edge?.monthly?.[safeMonth] ?? edge?.monthly?.[0];
    const gateNotes: string[] = [];
    for (const g of edge?.constraints.seasonalGates ?? []) {
      gateNotes.push(`${g.label} (${g.authority})`);
    }
    for (const f of leg.feasibility.findings) {
      if (
        f.code === 'LOCK_SEASON_CLOSED' ||
        f.code === 'SEA_ICE_CLOSED' ||
        f.code === 'SCHEDULED_CLOSURE' ||
        f.code === 'HURRICANE_PEAK_CAUTION'
      ) {
        gateNotes.push(f.message);
      }
    }

    seasonalGates.push({
      legIndex: leg.legIndex,
      edgeId: leg.edgeId,
      corridorName: leg.corridorName,
      departMonthLabel: MONTH_SHORT[safeMonth] ?? 'Jan',
      prevailingWind: monthRow
        ? `${monthRow.windDirLabel} ${monthRow.windMinKts}–${monthRow.windMaxKts} kt`
        : 'Variable',
      seaState: monthRow?.swellFt ? `${monthRow.swellFt} ft` : 'Protected',
      stormRiskPct: monthRow ? Math.round(monthRow.stormRiskPct) : null,
      verdict: leg.feasibility.verdict,
      gateNotes: Array.from(new Set(gateNotes)),
    });
  }

  const schematicBounds = computeSchematicBounds(
    schematicSegments,
    schematicStops,
    allIntermediateMarkers
  );

  // Normalized port dossiers along route
  const portDossiers: PrintablePortDossierEntry[] = orderedNodeIds
    .map((id) => normalizePrintablePortDossier(id, layoverNodeIds, vessel))
    .filter((entry): entry is PrintablePortDossierEntry => entry !== null);

  // Port clearance flags
  const crossingZoneTargets = new Set(
    ledger.clearances.map((c) => c.toCustomsZone)
  );
  const portClearanceFlags = orderedNodeIds.map((id) => {
    const node = NAV_NODE_MAP.get(id)!;
    const matchedRule = ledger.clearances.find(
      (c) => c.toCustomsZone === node.customsZone
    );
    return {
      nodeId: node.id,
      name: node.shortName,
      country: node.country,
      customsZone: node.customsZone,
      isCrossingTrigger: crossingZoneTargets.has(node.customsZone),
      authoritySummary: matchedRule
        ? `${matchedRule.rule.authority}${matchedRule.rule.phoneOrPortal ? ` · ${matchedRule.rule.phoneOrPortal}` : ''}`
        : `Domestic (${node.country})`,
    };
  });

  // VHF Working Channel Directory
  const vhfDirectory: DossierVhfDirectoryEntry[] = [
    {
      location: 'All Waters (International)',
      channel: 'VHF 16 / DSC Ch 70',
      service: 'Distress, Safety & Initial Calling',
      notes: 'Maintain continuous dual-watch underway; switch to working channel after contact.',
    },
    {
      location: 'Ship-to-Ship / Bridge-to-Bridge',
      channel: 'VHF 13 / VHF 68 / VHF 72',
      service: 'Bridge-to-Bridge Navigation & Crew Working',
      notes: 'VHF 13 mandatory in U.S. canals, Hudson River, and commercial shipping approaches.',
    },
  ];
  const lockTables = buildApplicableLockTables(scenario);
  if (lockTables.some((t) => t.id === 'st-lawrence-seaway' || t.id === 'welland-canal')) {
    vhfDirectory.push({
      location: 'St. Lawrence Seaway & Welland Canal',
      channel: 'VHF 14',
      service: 'SLSMC / GLS Lock Traffic Control',
      notes: 'Monitor continuously inside MLO and Welland approaches; call 30 min prior to arrival.',
    });
  }
  for (const pd of portDossiers) {
    vhfDirectory.push({
      location: pd.shortName,
      channel: pd.vhfWorking,
      service: 'Harbor Control / Marinas',
      notes: pd.chartRef,
    });
  }

  const emergencyProtocol: Array<{ label: string; detail: string }> = [
    {
      label: 'EPIRB (406 MHz) & PLBs',
      detail:
        'Verify NOAA SARSAT registration matches current crew roster, emergency shore contacts, and vessel hull color before casting off.',
    },
    {
      label: 'AIS Class B & MMSI',
      detail:
        'Confirm AIS transponder active in commercial shipping lanes (Panama approaches, Florida Straits, Cabot Strait, St. Lawrence Ship Channel).',
    },
    {
      label: 'DSC Distress & MAYDAY',
      detail:
        'Press and hold red DSC Distress button (Ch 70) 3 seconds if grave & imminent danger; follow on VHF 16 with Vessel Name, MMSI, Position (DDM), Nature of Distress, and POB.',
    },
    {
      label: 'Shore Float Plan Check-In',
      detail:
        'Leave a copy of this Passage Dossier with shore contact; confirm arrival within 24 hours of each leg ETA before initiating overdue SAR notification.',
    },
  ];

  const fuelBreachCount = fuelLedger.filter((f) => f.status === 'breach').length;
  const fuelCautionCount = fuelLedger.filter((f) => f.status === 'caution').length;

  return {
    coverAndVessel: {
      scenarioId: scenario.id,
      slug: scenario.slug,
      title: scenario.title,
      tagline: scenario.tagline,
      originName: originNode?.name ?? scenario.originNodeId,
      destinationName: destNode?.name ?? scenario.destinationNodeId,
      startDateIso: timeline.startDateIso.slice(0, 10),
      endDateIso: timeline.endDateIso.slice(0, 10),
      spansCalendarYears: [...timeline.spansCalendarYears],
      totalDistanceNM: timeline.totalDistanceNM,
      totalUnderwayDays: timeline.totalUnderwayDays,
      totalAnchorDays: timeline.totalAnchorDays,
      totalLayoverDays: timeline.totalLayoverDays,
      totalElapsedDays: timeline.totalElapsedDays,
      totalLocks: timeline.totalLocks,
      overallVerdict: timeline.overallVerdict,
      mastUnstepRequired: timeline.mastUnstepRequired,
      disclaimer: MANDATORY_GPX_DISCLAIMER,
      vessel: {
        id: vessel.id,
        name: vessel.name,
        loaFt: vessel.loaFt,
        beamFt: vessel.beamFt,
        draftFt: vessel.draftFt,
        airDraftFt: vessel.airDraftFt,
        operationalAirDraftFt: vessel.operationalAirDraftFt,
        unsteppedAirDraftFt: vessel.unsteppedAirDraftFt,
        unsteppedDeckOverhangFt: vessel.unsteppedDeckOverhangFt,
        fuelCapacityTotalLiters: vessel.fuelCapacityTotalLiters,
        fuelUsableLiters: vessel.fuelUsableLiters,
        freshWaterCapacityLiters: vessel.freshWaterCapacityLiters,
        watermakerRateLph: vessel.watermakerRateLph,
        freshwaterWatermakerAllowed: vessel.freshwaterWatermakerAllowed,
        cruisingMotorSpeedKts: vessel.cruisingMotorSpeedKts,
        maxSustainedMotorSpeedKts: vessel.maxSustainedMotorSpeedKts,
      },
      clearanceAudit: {
        limitingDepthFt,
        limitingDepthCorridor,
        limitingBridgeFt,
        limitingBridgeName,
        limitingBridgeCorridor,
        requiresMastUnstep: timeline.mastUnstepRequired,
        hasPhysicalBlock: timeline.hasPhysicalBlock,
        hasTemporalBlock: timeline.hasTemporalBlock,
        advisories: clearanceAdvisories,
      },
    },
    routeSchematic: {
      stops: schematicStops,
      segments: schematicSegments,
      intermediateMarkers: allIntermediateMarkers,
      bounds: schematicBounds,
    },
    itinerary: {
      legs: itineraryLegs,
      layovers: timeline.layovers,
      fuelLedger,
      fuelBreachCount,
      fuelCautionCount,
      lockDeadlines,
      lockTables,
    },
    regulatoryAndClearance: {
      ledger,
      portClearanceFlags,
    },
    weatherAndProvisioning: {
      provisioning,
      seasonalGates,
      portDossiers,
    },
    commsAndCrewSwap: {
      vhfDirectory,
      emergencyProtocol,
      crewChangeWindows,
    },
    budgetAndKitty,
    watchBillAndReadiness: {
      qualifyingLegsCount: qualifyingOffshoreLegs.length,
      activeLegLabel,
      watchBill,
      checklist,
      checklistStatus: safeChecklistStatus,
      completionPct: checklistSummary.completionPct,
      maintenanceAlerts: safeMaintenanceAlerts,
    },
    galleySheet: (() => {
      const safeGalleyConfig =
        isPlainRecord(options?.galleyConfig) &&
        !hasOwnForbiddenGalleyProtoKey(options.galleyConfig)
          ? (options.galleyConfig as Partial<GalleyPlanConfig>)
          : undefined;
      const galleyResult = buildGalleyPackagerResult({
        scenario,
        timeline,
        config: {
          ...safeGalleyConfig,
          crewCount:
            typeof safeGalleyConfig?.crewCount === 'number' &&
            Number.isFinite(safeGalleyConfig.crewCount)
              ? safeGalleyConfig.crewCount
              : sanitizedBudgetOptions.crewCount,
        },
        nodeMap: NAV_NODE_MAP,
      });
      const safeCheckedIds = sanitizeGalleyCheckedIds(
        options?.galleyCheckedIds
      );
      return {
        ...galleyResult,
        checkedIds: safeCheckedIds,
      };
    })(),
  };
}

/** Alias matching Phase 3 plan naming for ergonomics */
export function compileVoyageDossier(
  scenario: VoyageScenario,
  timeline: VoyageTimelineResult,
  ledger: VoyageRegulatoryLedger | undefined,
  vessel: VesselEnvelope,
  customAnchorages?: readonly PlannerAnchorage[],
  options?: VoyageDossierBuildOptions
): VoyageDossierData {
  return buildVoyageDossierData(
    scenario,
    timeline,
    vessel,
    customAnchorages,
    ledger,
    options
  );
}
