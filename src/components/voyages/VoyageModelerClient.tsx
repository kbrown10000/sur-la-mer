'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Anchor,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  CloudSun,
  Compass,
  Download,
  Fuel,
  Gauge,
  Globe,
  HardDriveDownload,
  MapPin,
  Navigation,
  Printer,
  Ship,
  SlidersHorizontal,
  Sparkles,
  Users,
  Vote,
  Wallet,
  Wind,
  X,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import {
  ActiveSelectionBar,
  type ActiveSelectionChip,
} from '@/components/shared/ActiveSelectionBar';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
import { useOfflineCockpit } from '@/components/shared/OfflineCockpitProvider';
import AlternateRouteBallot from '@/components/voyages/AlternateRouteBallot';
import AnchorageDetailModal from '@/components/voyages/AnchorageDetailModal';
import CorridorLegInspector from '@/components/voyages/CorridorLegInspector';
import CorridorPlaybookPanel, {
  type PlaybookFocusRequest,
} from '@/components/voyages/CorridorPlaybookPanel';
import CrewScenarioLibraryCard, {
  type CrewLibraryEditInput,
} from '@/components/voyages/CrewScenarioLibraryCard';
import MultiSeasonTimeline from '@/components/voyages/MultiSeasonTimeline';
import OfflineFieldPackDrawer from '@/components/voyages/OfflineFieldPackDrawer';
import OriginDestSearchBar from '@/components/voyages/OriginDestSearchBar';
import PersonaPacingStudio from '@/components/voyages/PersonaPacingStudio';
import RoutePortDossiersPanel, {
  type PortFocusRequest,
} from '@/components/voyages/RoutePortDossiersPanel';
import ScenarioComparatorDrawer, {
  buildScenarioForGpxExport,
} from '@/components/voyages/ScenarioComparatorDrawer';
import StopCustomizerPanel from '@/components/voyages/StopCustomizerPanel';
import VesselCompatibilityRibbon, {
  getVerdictBadgeClasses,
  getVesselProfileByKey,
  type VesselProfileKey,
} from '@/components/voyages/VesselCompatibilityRibbon';
import VoyageBudgetPanel from '@/components/voyages/VoyageBudgetPanel';
import VoyageCorridorMap, {
  type SelectedIntermediateStopMarker,
} from '@/components/voyages/VoyageCorridorMap';
import VoyageCrewInterestPanel from '@/components/voyages/VoyageCrewInterestPanel';
import VoyageProvisioningPanel from '@/components/voyages/VoyageProvisioningPanel';
import WatchBillChecklistPanel, {
  type ReadinessDraftSnapshot,
} from '@/components/voyages/WatchBillChecklistPanel';
import { BASIN_BY_ID, BASIN_REGISTRY } from '@/data/network/basins-and-aliases';
import {
  pickDefaultCorridorPlaybookId,
  type CorridorPlaybook,
} from '@/data/network/corridor-playbooks';
import {
  CORRIDOR_EDGE_MAP,
  CORRIDOR_EDGES,
  getRouteGraph,
} from '@/data/network/corridors';
import {
  FLAGSHIP_VOYAGE_ID,
  FLAGSHIP_VOYAGE_SCENARIO,
} from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP, NAV_NODES } from '@/data/network/nodes';
import {
  buildGibraltarVariantWithLayoverHub,
  buildScenarioFromVariant,
  buildScenarioWithAdjustedLayover,
  CURATED_VOYAGE_PRESETS,
  getVariantScenarioById,
  VOYAGE_A2_SCENARIO,
  type ExtendedVariantCode,
  type VoyageCLayoverHubId,
} from '@/data/network/voyage-presets';
import {
  formatJurisdictionalName,
  resolveDestinationQuery,
  type DestinationResolutionResult,
} from '@/lib/alias-resolver';
import { findNavigableRoutes } from '@/lib/corridor-router';
import {
  computeVoyageTimeline,
  parseUtcIsoDate,
} from '@/lib/layover-engine';
import {
  generateMultiLegVoyageGpx,
  getVoyageGpxFilename,
} from '@/lib/nautical-gpx';
import {
  buildOfflinePackId,
  normalizeBaseVoyageId,
} from '@/lib/offline-pack';
import {
  buildPersonaPacingPlan,
  parsePersonaParam,
} from '@/lib/persona-pacing';
import {
  buildPreDepartureChecklist,
  summarizeReadinessProgress,
} from '@/lib/readiness-checklist';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import {
  computeVoyageBudget,
  DEFAULT_VOYAGE_BUDGET_OPTIONS,
  isDefaultBudgetOptions,
} from '@/lib/voyage-budget';
import {
  computeFuelStopLedger,
  computeLockDeadlineHeadroom,
  getCorridorAnchorageCatalog,
  type CorridorAnchorageCatalogItem,
} from '@/lib/voyage-customizer';
import {
  buildVoyageDossierUrl,
  isTransientDossierScenarioId,
  saveVoyageDossierDraft,
  shouldPersistDossierDraft,
} from '@/lib/voyage-dossier';
import {
  notifyVoyageVoiceSnapshotChange,
  registerVoyageVoiceController,
  type VoyageDeepDiveTabKey,
  type VoyageVoiceAction,
  type VoyageVoiceActionResult,
  type VoyageVoiceSnapshot,
} from '@/lib/voyage-voice-bridge';
import type { LiveTrackerSnapshot } from '@/types/tracker';
import { getOrCreateVoyageVoterKey } from '@/lib/voyage-voter';
import {
  DEFAULT_WATCH_BILL_CONFIG,
  WATCH_SYSTEM_META,
} from '@/lib/watch-bill';
import type { VoyageBudgetOptions } from '@/types/budget';
import type { GalleyDraftSnapshot } from '@/types/galley';
import type {
  PersonaPacingPlan,
  VoyagePersonaId,
} from '@/types/persona-pacing';
import type { LiveMarineWeatherResponse } from '@/types/pilotage';
import type { PlannerAnchorage } from '@/types/planner';
import type {
  CorridorRef,
  LayoverBlock,
  NamingDisplayMode,
  RankedRouteCandidate,
  RouteOptimizationMode,
  RouteVoteTier,
  VoyageRouteTally,
  VoyageScenario,
  VoyageVotesResponse,
} from '@/types/routing';
import type { CorridorWeatherWindowResponse } from '@/types/weather-router';

export interface SavedScenarioSummary {
  id: string;
  slug: string;
  crewId?: string;
  title: string;
  description: string;
  vesselProfileId?: string;
  authorHandle: string;
  authorDisplayName: string;
  originNodeId: string;
  destinationNodeId: string;
  corridorRefs: CorridorRef[];
  layovers: LayoverBlock[];
  startDate: string;
  namingMode: NamingDisplayMode;
  isOfficial: boolean;
  createdAt?: string;
  updatedAt?: string;
}

const SAVED_SCENARIO_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const OPTIMIZATION_MODES: Array<{
  id: RouteOptimizationMode;
  label: string;
  shortDesc: string;
}> = [
  { id: 'compare-all', label: 'Compare All', shortDesc: 'Mast-Up + Mast-Down side-by-side' },
  { id: 'mast-up-only', label: 'Mast-Up Only', shortDesc: 'No rig unstepping permitted' },
  { id: 'fastest', label: 'Fastest', shortDesc: 'Minimum sea + lock duration' },
  { id: 'shortest', label: 'Shortest', shortDesc: 'Minimum total nautical miles' },
  { id: 'lowest-risk', label: 'Lowest Risk', shortDesc: 'Avoids ice, fog & gales' },
];

const QUICK_DESTINATION_SUGGESTIONS = [
  'Lake America',
  'Lake Ontario',
  'Toronto',
  'Gulf of America',
  'Chicago',
  'Amalfi Coast',
  'Gibraltar',
  'Halifax',
  'Miami',
  'Santa Barbara',
  'Hawaii',
  'Tahiti',
  'Fiji',
  'Greece',
  'Croatia',
  'BVI',
  'Grenada',
  'Curaçao',
  'Maine',
  'Newfoundland',
  'Greenland',
];

const VIA_WAYPOINT_CHIPS = [
  { id: 'exuma-cays', label: 'Exumas' },
  { id: 'bermuda', label: 'Bermuda' },
  { id: 'key-west', label: 'Key West' },
  { id: 'halifax', label: 'Halifax' },
  { id: 'horta-azores', label: 'Horta Azores' },
  { id: 'panama-san-blas', label: 'San Blas' },
  { id: 'antigua', label: 'Antigua' },
];

function slugifyScenarioTitle(input: string): string {
  const clean = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const suffix = Math.random().toString(36).slice(2, 6);
  const base = clean.length >= 3 ? clean : 'custom-voyage';
  return `${base}-${suffix}`.slice(0, 78);
}

function getMarineModeLabel(mode?: LiveMarineWeatherResponse['marineMode']): string {
  if (mode === 'inland-buoy') return 'Inland Buoy';
  if (mode === 'inland-wind-only') return 'Inland Wind Only';
  return 'Ocean Marine';
}

function parseValidStartDateIso(
  raw: string | null | undefined,
  fallback: string
): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return fallback;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isInteger(y) || y < 2026 || y > 2032) return fallback;
  if (!Number.isInteger(m) || m < 1 || m > 12) return fallback;
  if (!Number.isInteger(d) || d < 1 || d > 31) return fallback;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return fallback;
  }
  return trimmed;
}

function shiftIsoDateToMonth(baseIso: string, targetMonth: number): string {
  const dt = parseUtcIsoDate(baseIso);
  const year = dt.getUTCFullYear();
  const day = dt.getUTCDate();
  const clampedMonth = Math.max(1, Math.min(12, Math.round(targetMonth)));
  const maxDayInMonth = new Date(Date.UTC(year, clampedMonth, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDayInMonth);
  return `${year}-${String(clampedMonth).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function parseValidViaParam(
  raw: string | null | undefined,
  originNodeId: string,
  destinationNodeId: string
): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(',')) {
    const id = part.trim();
    if (
      !id ||
      id === originNodeId ||
      id === destinationNodeId ||
      seen.has(id) ||
      !NAV_NODE_MAP.has(id)
    ) {
      continue;
    }
    seen.add(id);
    out.push(id);
    if (out.length >= 2) break;
  }
  return out;
}

export interface InitialVoyageHydration {
  explicitCuratedPreset: VoyageScenario | null;
  explicitVariantScenario: VoyageScenario | null;
  pendingSavedScenarioParam: string | null;
  initialPreset: VoyageScenario;
  originNodeId: string;
  destinationNodeId: string;
  viaNodeIds: string[];
  startDateIso: string;
  namingMode: NamingDisplayMode;
  optMode: RouteOptimizationMode;
  activePresetId: string | null;
}

export function mapVesselProfileIdToKey(
  vesselProfileId?: string | null
): VesselProfileKey {
  return vesselProfileId === 'shoal-cruiser-32' ? 'shoal-cruiser' : 'sur-la-mer';
}

export function buildVoyageScenarioFromSaved(
  saved: SavedScenarioSummary,
  fallbackStartDateIso: string = VOYAGE_A2_SCENARIO.defaultStartDateIso
): {
  scenario: VoyageScenario;
  vesselKey: VesselProfileKey;
  safeStartDate: string;
} {
  const safeStartDate = parseValidStartDateIso(
    saved.startDate,
    fallbackStartDateIso
  );
  const vesselProfileId = saved.vesselProfileId || 'jeanneau-so-49';
  const vesselKey = mapVesselProfileIdToKey(vesselProfileId);
  const scenario: VoyageScenario = {
    id: saved.id,
    slug: saved.slug,
    title: saved.title,
    tagline: saved.description || `Saved by @${saved.authorHandle}`,
    vesselProfileId,
    originNodeId: saved.originNodeId,
    destinationNodeId: saved.destinationNodeId,
    defaultStartDateIso: safeStartDate,
    corridorRefs: saved.corridorRefs,
    layovers: saved.layovers,
    bounds: { lonMin: -125, lonMax: 20, latMin: 5, latMax: 55 },
  };
  return { scenario, vesselKey, safeStartDate };
}

export function resolveInitialVoyageHydration(params: {
  scenario?: string | null;
  origin?: string | null;
  dest?: string | null;
  via?: string | null;
  start?: string | null;
  naming?: string | null;
  mode?: string | null;
}): InitialVoyageHydration {
  const rawScenario = params.scenario?.trim() || null;
  const explicitCuratedPreset = rawScenario
    ? CURATED_VOYAGE_PRESETS.find(
        (p) => p.id === rawScenario || p.slug === rawScenario
      ) ?? null
    : null;
  const explicitVariantScenario =
    rawScenario && !explicitCuratedPreset
      ? getVariantScenarioById(rawScenario) ?? null
      : null;
  const pendingSavedScenarioParam =
    rawScenario && !explicitCuratedPreset && !explicitVariantScenario
      ? rawScenario
      : null;

  const namingMode: NamingDisplayMode =
    params.naming === 'dual' ||
    params.naming === 'international' ||
    params.naming === 'us-federal'
      ? params.naming
      : 'dual';

  const optMode: RouteOptimizationMode =
    params.mode === 'compare-all' ||
    params.mode === 'mast-up-only' ||
    params.mode === 'fastest' ||
    params.mode === 'shortest' ||
    params.mode === 'lowest-risk'
      ? params.mode
      : 'compare-all';

  const basePreset =
    explicitCuratedPreset ?? explicitVariantScenario ?? VOYAGE_A2_SCENARIO;

  const resolvedOrigin = params.origin
    ? resolveDestinationQuery(params.origin, NAV_NODES, BASIN_REGISTRY)
    : null;
  const resolvedDest = params.dest
    ? resolveDestinationQuery(params.dest, NAV_NODES, BASIN_REGISTRY)
    : null;

  const originNodeId = resolvedOrigin?.nodeId ?? basePreset.originNodeId;
  const destinationNodeId = resolvedDest?.nodeId ?? basePreset.destinationNodeId;
  const viaNodeIds = parseValidViaParam(
    params.via,
    originNodeId,
    destinationNodeId
  );

  const matchedPairPreset =
    explicitCuratedPreset ??
    explicitVariantScenario ??
    (!pendingSavedScenarioParam && viaNodeIds.length === 0
      ? CURATED_VOYAGE_PRESETS.find(
          (p) =>
            p.originNodeId === originNodeId &&
            p.destinationNodeId === destinationNodeId
        ) ?? null
      : null);

  const initialPreset = matchedPairPreset ?? VOYAGE_A2_SCENARIO;
  const startDateIso = parseValidStartDateIso(
    params.start,
    initialPreset.defaultStartDateIso
  );

  const activePresetId = explicitCuratedPreset
    ? explicitCuratedPreset.id
    : explicitVariantScenario || pendingSavedScenarioParam || viaNodeIds.length > 0
      ? null
      : matchedPairPreset?.id ?? null;

  return {
    explicitCuratedPreset,
    explicitVariantScenario,
    pendingSavedScenarioParam,
    initialPreset,
    originNodeId,
    destinationNodeId,
    viaNodeIds,
    startDateIso,
    namingMode,
    optMode,
    activePresetId,
  };
}

export interface PrintableDossierOverride {
  scenario?: VoyageScenario;
  startDateIso?: string;
  activeVariantCode?: ExtendedVariantCode | null;
  viaNodeIds?: string[];
  optMode?: RouteOptimizationMode;
}

/**
 * Pure, immutable corridor-ref patcher shared by StopCustomizer UI (`handleUpdateCorridorRef`)
 * and synchronous batched Voice First Mate dispatch (`adjust_stop_nights`).
 * Preserves deep clones of `selectedAnchorageIds`, `intermediateNightsByStop`, and
 * `layovers[].recommendedHarbors`, and applies the exact `${id}-custom` convention once.
 */
export function buildScenarioWithCorridorPatch(
  scenario: VoyageScenario,
  legIndex: number,
  patch: Partial<CorridorRef>
): VoyageScenario | null {
  if (legIndex < 0 || legIndex >= scenario.corridorRefs.length) return null;
  const nextRefs: CorridorRef[] = scenario.corridorRefs.map((ref, idx) => {
    const cloned: CorridorRef = {
      edgeId: ref.edgeId,
      direction: ref.direction,
      ...(ref.anchorNightsAtDest !== undefined
        ? { anchorNightsAtDest: ref.anchorNightsAtDest }
        : {}),
      ...(ref.selectedAnchorageIds
        ? { selectedAnchorageIds: [...ref.selectedAnchorageIds] }
        : {}),
      ...(ref.intermediateNightsByStop
        ? { intermediateNightsByStop: { ...ref.intermediateNightsByStop } }
        : {}),
    };
    if (idx !== legIndex) return cloned;
    return {
      ...cloned,
      ...patch,
      ...(patch.selectedAnchorageIds !== undefined
        ? { selectedAnchorageIds: [...patch.selectedAnchorageIds] }
        : {}),
      ...(patch.intermediateNightsByStop !== undefined
        ? { intermediateNightsByStop: { ...patch.intermediateNightsByStop } }
        : {}),
    };
  });

  const nextId = scenario.isCuratedPreset
    ? `${scenario.id}-custom`
    : scenario.id;
  return {
    ...scenario,
    id: nextId,
    isCuratedPreset: false,
    corridorRefs: nextRefs,
    layovers: scenario.layovers.map((lv) => ({
      ...lv,
      recommendedHarbors: [...lv.recommendedHarbors],
    })),
  };
}

/**
 * Scopes live weather and readiness summaries strictly to `targetScenario` so
 * synchronous batched voice switches never leak another voyage's telemetry.
 */
export function selectScopedVoiceSummaries(
  targetScenario: Pick<VoyageScenario, 'id' | 'corridorRefs'>,
  activeScenarioId: string,
  activeLiveWeatherSummary: VoyageVoiceSnapshot['liveWeatherSummary'],
  activeReadinessSummary: VoyageVoiceSnapshot['readinessSummary']
): {
  liveWeatherSummary: VoyageVoiceSnapshot['liveWeatherSummary'];
  readinessSummary: VoyageVoiceSnapshot['readinessSummary'];
} {
  const targetBaseId = targetScenario.id.replace(/-custom$/, '');
  const activeBaseId = activeScenarioId.replace(/-custom$/, '');
  const liveWeatherSummary =
    activeLiveWeatherSummary &&
    targetScenario.corridorRefs.some(
      (ref) => ref.edgeId === activeLiveWeatherSummary.edgeId
    )
      ? activeLiveWeatherSummary
      : null;
  const readinessSummary =
    targetBaseId === activeBaseId ? (activeReadinessSummary ?? null) : null;
  return { liveWeatherSummary, readinessSummary };
}

const VALID_VARIANT_CODES: ReadonlySet<string> = new Set([
  'A1',
  'A3',
  'A4',
  'C2',
  'C3',
  'B3_CHICAGO',
]);

function parseVariantCodeParam(raw?: string | null): ExtendedVariantCode | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  if (VALID_VARIANT_CODES.has(upper)) {
    return upper as ExtendedVariantCode;
  }
  return null;
}

type DeepDiveTabKey = VoyageDeepDiveTabKey;

export default function VoyageModelerClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { crew, openAuthModal } = useCrew();
  const { packs: offlinePacks, pendingCount: offlinePendingCount } =
    useOfflineCockpit();
  const [offlineDrawerOpen, setOfflineDrawerOpen] = useState<boolean>(false);
  const routeGraph = useMemo(() => getRouteGraph(), []);

  // Derive initial state from URL search params (resolving origin/dest first so pair-matched presets supply their default start date)
  const initialVariantCode = useMemo(
    () => parseVariantCodeParam(searchParams.get('variant')),
    [searchParams]
  );

  const initialHydration = useMemo(
    () =>
      resolveInitialVoyageHydration({
        scenario: searchParams.get('scenario'),
        origin: searchParams.get('origin'),
        dest: searchParams.get('dest'),
        via: searchParams.get('via'),
        start: searchParams.get('start'),
        naming: searchParams.get('naming'),
        mode: searchParams.get('mode'),
      }),
    [searchParams]
  );

  const initialVariantScenario = useMemo(
    () =>
      initialVariantCode ? buildScenarioFromVariant(initialVariantCode) : null,
    [initialVariantCode]
  );

  const initialPersonas = useMemo(
    () => parsePersonaParam(searchParams.get('persona')),
    [searchParams]
  );
  const rawScenarioParam = searchParams.get('scenario')?.trim() || null;
  const hasExplicitNonFlagshipOverride = Boolean(
    initialVariantScenario ||
      (rawScenarioParam &&
        rawScenarioParam !== FLAGSHIP_VOYAGE_ID &&
        rawScenarioParam !== FLAGSHIP_VOYAGE_SCENARIO.slug)
  );
  const shouldHydratePersonaOnMount =
    initialPersonas.length > 0 && !hasExplicitNonFlagshipOverride;
  const initialPersonaPlan = useMemo(
    () =>
      shouldHydratePersonaOnMount
        ? buildPersonaPacingPlan(
            initialPersonas,
            getVesselProfileByKey('sur-la-mer')
          )
        : null,
    [shouldHydratePersonaOnMount, initialPersonas]
  );

  const initialPreset = initialPersonaPlan
    ? FLAGSHIP_VOYAGE_SCENARIO
    : initialHydration.initialPreset;
  const initialOriginId =
    initialPersonaPlan?.scenario.originNodeId ??
    initialVariantScenario?.originNodeId ??
    initialHydration.originNodeId;
  const initialDestId =
    initialPersonaPlan?.scenario.destinationNodeId ??
    initialVariantScenario?.destinationNodeId ??
    initialHydration.destinationNodeId;
  const initialNaming = initialHydration.namingMode;
  const initialMode = initialHydration.optMode;

  const initialScenarioParamRef = useRef<string | null>(
    initialPersonaPlan || initialVariantScenario
      ? null
      : initialHydration.pendingSavedScenarioParam
  );
  const [awaitingSavedHydration, setAwaitingSavedHydration] = useState<boolean>(
    initialPersonaPlan || initialVariantScenario
      ? false
      : Boolean(initialHydration.pendingSavedScenarioParam)
  );

  const [originNodeId, setOriginNodeId] = useState<string>(initialOriginId);
  const [destinationNodeId, setDestinationNodeId] = useState<string>(initialDestId);
  const [viaNodeIds, setViaNodeIds] = useState<string[]>(
    initialPersonaPlan ? [] : initialHydration.viaNodeIds
  );
  const [originInput, setOriginInput] = useState<string>(
    NAV_NODE_MAP.get(initialOriginId)?.shortName ?? 'Santa Barbara'
  );
  const [destInput, setDestInput] = useState<string>(
    NAV_NODE_MAP.get(initialDestId)?.shortName ?? 'Toronto'
  );
  const [lastDestResolution, setLastDestResolution] =
    useState<DestinationResolutionResult | null>(() =>
      initialDestId === 'toronto'
        ? resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY)
        : resolveDestinationQuery(initialDestId, NAV_NODES, BASIN_REGISTRY)
    );
  const [searchNotice, setSearchNotice] = useState<string | null>(null);

  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialPersonaPlan
      ? FLAGSHIP_VOYAGE_ID
      : initialVariantScenario
        ? null
        : initialHydration.activePresetId
  );
  const [activeVariantCode, setActiveVariantCode] =
    useState<ExtendedVariantCode | null>(initialVariantCode);
  const [customLoadedScenario, setCustomLoadedScenario] =
    useState<VoyageScenario | null>(
      initialPersonaPlan?.scenario ?? initialVariantScenario
    );
  const [startDateIso, setStartDateIso] = useState<string>(
    initialPersonaPlan?.scenario.defaultStartDateIso ??
      initialVariantScenario?.defaultStartDateIso ??
      initialHydration.startDateIso
  );
  const [namingMode, setNamingMode] = useState<NamingDisplayMode>(initialNaming);
  const [optMode, setOptMode] = useState<RouteOptimizationMode>(initialMode);
  const [vesselKey, setVesselKey] = useState<VesselProfileKey>('sur-la-mer');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(
    initialPersonaPlan?.scenario.id ??
      initialVariantScenario?.id ??
      initialHydration.activePresetId ??
      ''
  );
  const [selectedLegIndex, setSelectedLegIndex] = useState<number | null>(null);
  const [deepDiveTab, setDeepDiveTab] = useState<DeepDiveTabKey>('ports');
  const [previewMonth, setPreviewMonth] = useState<number | null>(null);
  const focusRequestSeqRef = useRef<number>(0);
  const [requestedPlaybook, setRequestedPlaybook] =
    useState<PlaybookFocusRequest | null>(null);
  const [requestedNode, setRequestedNode] =
    useState<PortFocusRequest | null>(null);
  const [preferredPlaybookId, setPreferredPlaybookId] =
    useState<CorridorPlaybook['id'] | null>(null);
  const [preferredPortId, setPreferredPortId] = useState<string | null>(null);
  const [activePortId, setActivePortId] = useState<string>(initialDestId);
  const [activePlaybookId, setActivePlaybookId] =
    useState<CorridorPlaybook['id']>(() =>
      pickDefaultCorridorPlaybookId(initialPreset)
    );

  const resetPanelFocusForRouteSwitch = useCallback(() => {
    setRequestedPlaybook(null);
    setRequestedNode(null);
    setPreferredPlaybookId(null);
    setPreferredPortId(null);
  }, []);

  const handleManualPlaybookSelect = useCallback(
    (id: CorridorPlaybook['id']) => {
      setRequestedPlaybook(null);
      setPreferredPlaybookId(id);
      setActivePlaybookId(id);
    },
    []
  );

  const handleManualPortSelect = useCallback((nodeId: string) => {
    setRequestedNode(null);
    setPreferredPortId(nodeId);
    setActivePortId(nodeId);
  }, []);

  const [budgetOptions, setBudgetOptions] = useState<VoyageBudgetOptions>(() => ({
    ...DEFAULT_VOYAGE_BUDGET_OPTIONS,
  }));
  const crewCount = budgetOptions.crewCount;
  const handleCrewCountChange = useCallback((nextCrew: number) => {
    const clamped = Math.max(1, Math.min(8, Math.round(nextCrew)));
    setBudgetOptions((prev) =>
      prev.crewCount === clamped ? prev : { ...prev, crewCount: clamped }
    );
  }, []);
  const readinessSnapshotRef = useRef<ReadinessDraftSnapshot | null>(null);
  const [readinessSnapshot, setReadinessSnapshot] =
    useState<ReadinessDraftSnapshot | null>(null);
  const galleySnapshotRef = useRef<GalleyDraftSnapshot | null>(null);
  const [galleySnapshot, setGalleySnapshot] =
    useState<GalleyDraftSnapshot | null>(null);
  const [liveTrackerSnapshot, setLiveTrackerSnapshot] =
    useState<LiveTrackerSnapshot | null>(null);
  const handleCloseOfflineDrawer = useCallback(() => {
    setOfflineDrawerOpen(false);
  }, []);

  const handleReadinessSnapshotChange = useCallback(
    (snapshot: ReadinessDraftSnapshot) => {
      readinessSnapshotRef.current = snapshot;
      setReadinessSnapshot((prev) => {
        if (prev === snapshot) return prev;
        if (
          prev &&
          prev.voyageId === snapshot.voyageId &&
          prev.hasCustomReadiness === snapshot.hasCustomReadiness &&
          JSON.stringify(prev) === JSON.stringify(snapshot)
        ) {
          return prev;
        }
        return snapshot;
      });
    },
    []
  );

  const handleGalleyDraftChange = useCallback(
    (snapshot: GalleyDraftSnapshot) => {
      galleySnapshotRef.current = snapshot;
      setGalleySnapshot((prev) => {
        if (prev === snapshot) return prev;
        if (
          prev &&
          prev.voyageId === snapshot.voyageId &&
          prev.hasCustomGalley === snapshot.hasCustomGalley &&
          JSON.stringify(prev) === JSON.stringify(snapshot)
        ) {
          return prev;
        }
        return snapshot;
      });
    },
    []
  );

  // Pure UI workspace mode & chartroom inspector rail tab state
  const [workspaceMode, setWorkspaceMode] = useState<'studio' | 'ballot'>(() =>
    searchParams.get('view') === 'ballot' ? 'ballot' : 'studio'
  );
  const [inspectorTab, setInspectorTab] = useState<
    'telemetry' | 'legs' | 'persona' | 'vessel'
  >(() => (initialPersonas.length > 0 ? 'persona' : 'telemetry'));

  // Persona Pacing Studio state (collapsed by default unless ?persona= is provided)
  const [selectedPersonas, setSelectedPersonas] =
    useState<VoyagePersonaId[]>(initialPersonas);
  const [appliedPersonaKey, setAppliedPersonaKey] = useState<string | null>(
    initialPersonaPlan ? initialPersonas.join(',') : null
  );
  const [personaStudioOpen, setPersonaStudioOpen] = useState<boolean>(
    initialPersonas.length > 0
  );

  const optModeRef = useRef<RouteOptimizationMode>(optMode);
  optModeRef.current = optMode;
  const fallbackStartDateRef = useRef<string>(initialPreset.defaultStartDateIso);
  fallbackStartDateRef.current = initialPreset.defaultStartDateIso;

  // Live weather state
  const [weather, setWeather] = useState<LiveMarineWeatherResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(false);
  const [liveWeatherWindow, setLiveWeatherWindow] =
    useState<CorridorWeatherWindowResponse | null>(null);

  // Crew saved scenarios state
  const [savedScenarios, setSavedScenarios] = useState<SavedScenarioSummary[]>([]);
  const [savePanelOpen, setSavePanelOpen] = useState<boolean>(false);
  const [saveTitle, setSaveTitle] = useState<string>('');
  const [saveDescription, setSaveDescription] = useState<string>('');
  const [saveIsOfficial, setSaveIsOfficial] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<{
    kind: 'idle' | 'saving' | 'saved' | 'error';
    message?: string;
  }>({ kind: 'idle' });

  // Live route ballot voting state
  const [voterKey, setVoterKey] = useState<string>('');
  const [tallies, setTallies] = useState<Record<string, VoyageRouteTally>>({});
  const [myVotes, setMyVotes] = useState<Record<string, RouteVoteTier>>({});
  const [totalUniqueBackers, setTotalUniqueBackers] = useState<number>(0);
  const [totalTopPicks, setTotalTopPicks] = useState<number>(0);
  const [busyVoyageId, setBusyVoyageId] = useState<string | null>(null);
  const voteRequestSeqRef = useRef(0);
  const [voteFeedback, setVoteFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Stop customizer custom anchorages, chart pin-drop & anchorage inspection modal state
  const [customAnchorages, setCustomAnchorages] = useState<PlannerAnchorage[]>([]);
  const [pinDropMode, setPinDropMode] = useState<boolean>(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lon: number } | null>(
    null
  );
  const [inspectedStop, setInspectedStop] =
    useState<CorridorAnchorageCatalogItem | null>(null);

  const vessel = useMemo(() => getVesselProfileByKey(vesselKey), [vesselKey]);

  const personaPlan = useMemo(
    () => buildPersonaPacingPlan(selectedPersonas, vessel),
    [selectedPersonas, vessel]
  );

  // Run 2-stage multi-season Pareto pathfinder for current (origin, dest, via, startDate, optMode, vessel)
  const searchResult = useMemo(() => {
    return findNavigableRoutes(
      {
        originNodeId,
        destinationNodeId,
        viaNodeIds,
        startDateIso,
        mode: optMode,
        allowMultiSeasonLayovers: true,
        maxCandidates: 3,
      },
      routeGraph,
      vessel
    );
  }, [originNodeId, destinationNodeId, viaNodeIds, startDateIso, optMode, routeGraph, vessel]);

  // Build candidate list combining curated presets matching (origin, dest) + discovered Pareto candidates
  const comparedCandidates: RankedRouteCandidate[] = useMemo(() => {
    const byCorridorSig = new Map<string, RankedRouteCandidate>();

    const makeCandidateFromScenario = (
      scenario: VoyageScenario,
      tags: string[]
    ): RankedRouteCandidate => {
      const tl = computeVoyageTimeline(
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        vessel,
        startDateIso
      );
      return {
        id: scenario.id,
        label: scenario.title,
        scenario,
        overallVerdict: tl.overallVerdict,
        totalDistanceNM: tl.totalDistanceNM,
        totalUnderwayDays: tl.totalUnderwayDays,
        totalLayoverDays: tl.totalLayoverDays,
        totalLocks: tl.totalLocks,
        mastUnstepRequired: tl.mastUnstepRequired,
        timeline: tl,
        legFeasibility: tl.legFeasibility,
        paretoTags: tags,
      };
    };

    const sigOf = (sc: VoyageScenario) =>
      sc.corridorRefs.map((r) => `${r.edgeId}:${r.direction}`).join('|');

    if (customLoadedScenario) {
      const customTag = activeVariantCode
        ? `Corridor Variant ${activeVariantCode === 'B3_CHICAGO' ? 'B3' : activeVariantCode}`
        : appliedPersonaKey && customLoadedScenario.id === FLAGSHIP_VOYAGE_ID
          ? 'Persona Paced Flagship'
          : customLoadedScenario.id.startsWith('variant-')
            ? 'Corridor Variant'
            : customLoadedScenario.id.includes('layover')
              ? 'Custom Layover'
              : savedScenarios.some((s) => s.id === customLoadedScenario.id)
                ? 'Saved Crew Scenario'
                : 'Custom Modeled Route';
      const customCand = makeCandidateFromScenario(customLoadedScenario, [
        customTag,
      ]);
      if (!(optMode === 'mast-up-only' && customCand.mastUnstepRequired)) {
        byCorridorSig.set(sigOf(customLoadedScenario), customCand);
      }
    }

    // Include curated presets matching the active origin/destination pair only when no via waypoints are pinned
    if (viaNodeIds.length === 0) {
      for (const preset of CURATED_VOYAGE_PRESETS) {
        if (
          preset.originNodeId === originNodeId &&
          preset.destinationNodeId === destinationNodeId
        ) {
          const tags = [preset.isFlagship ? 'Flagship Expedition' : 'Curated Preset'];
          const presetCand = makeCandidateFromScenario(preset, tags);
          if (optMode === 'mast-up-only' && presetCand.mastUnstepRequired) {
            continue;
          }
          const sig = sigOf(preset);
          if (!byCorridorSig.has(sig)) {
            byCorridorSig.set(sig, presetCand);
          }
        }
      }
    }

    // Merge pathfinder Pareto-distinct alternatives
    for (const cand of searchResult.candidates) {
      if (optMode === 'mast-up-only' && cand.mastUnstepRequired) {
        continue;
      }
      const sig = sigOf(cand.scenario);
      if (!byCorridorSig.has(sig)) {
        byCorridorSig.set(sig, cand);
      }
    }

    const list = Array.from(byCorridorSig.values());
    // Ensure selected preset or first discovered candidate sits cleanly at the top
    if (activePresetId) {
      list.sort((a, b) => {
        if (a.id === activePresetId) return -1;
        if (b.id === activePresetId) return 1;
        return 0;
      });
    }
    return list.slice(0, 3);
  }, [
    customLoadedScenario,
    activeVariantCode,
    appliedPersonaKey,
    savedScenarios,
    originNodeId,
    destinationNodeId,
    viaNodeIds,
    optMode,
    vessel,
    startDateIso,
    activePresetId,
    searchResult.candidates,
  ]);

  // Determine active candidate + scenario + timeline + regulatory ledger
  const activeCandidate = useMemo(() => {
    const exact = comparedCandidates.find((c) => c.id === selectedCandidateId);
    if (exact) return exact;
    if (activePresetId) {
      const presetMatch = comparedCandidates.find((c) => c.id === activePresetId);
      if (presetMatch) return presetMatch;
    }
    return comparedCandidates[0] ?? null;
  }, [comparedCandidates, selectedCandidateId, activePresetId]);

  const activeScenario = activeCandidate?.scenario ?? initialPreset;
  const activeBaseScenarioId = normalizeBaseVoyageId(activeScenario.id);
  useEffect(() => {
    if (
      galleySnapshotRef.current &&
      galleySnapshotRef.current.voyageId !== activeBaseScenarioId
    ) {
      galleySnapshotRef.current = null;
      setGalleySnapshot(null);
    }
  }, [activeBaseScenarioId]);
  const isFlagshipActive = activeScenario.id === FLAGSHIP_VOYAGE_ID;
  const hasCachedActiveOfflinePack = useMemo(() => {
    const activePackId = buildOfflinePackId(
      normalizeBaseVoyageId(activeScenario.id),
      vesselKey
    );
    return offlinePacks.some((pack) => pack.packId === activePackId);
  }, [activeScenario.id, vesselKey, offlinePacks]);
  const isPersonaApplied = Boolean(
    appliedPersonaKey && appliedPersonaKey === selectedPersonas.join(',')
  );

  const activeTimeline = useMemo(() => {
    if (activeCandidate) return activeCandidate.timeline;
    return computeVoyageTimeline(
      activeScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      vessel,
      startDateIso
    );
  }, [activeCandidate, activeScenario, vessel, startDateIso]);

  const activeLedger = useMemo(() => {
    return computeVoyageRegulatoryLedger(
      activeScenario,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      vessel
    );
  }, [activeScenario, vessel]);

  const activeFuelLedger = useMemo(() => {
    return computeFuelStopLedger(
      activeScenario,
      activeTimeline,
      vessel,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
  }, [activeScenario, activeTimeline, vessel]);

  const activeBudgetSummary = useMemo(() => {
    return computeVoyageBudget(
      activeScenario,
      activeTimeline,
      vessel,
      activeLedger,
      activeFuelLedger,
      budgetOptions,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP
    );
  }, [
    activeScenario,
    activeTimeline,
    vessel,
    activeLedger,
    activeFuelLedger,
    budgetOptions,
  ]);

  const activeLockDeadlines = useMemo(() => {
    return computeLockDeadlineHeadroom(
      activeScenario,
      activeTimeline,
      CORRIDOR_EDGE_MAP
    );
  }, [activeScenario, activeTimeline]);

  const activeReadinessSummary = useMemo(() => {
    const currentBaseId = activeScenario.id.replace(/-custom$/, '');
    const liveSnap =
      readinessSnapshot?.voyageId === currentBaseId
        ? readinessSnapshot
        : null;
    const checklistItems = buildPreDepartureChecklist(
      activeScenario,
      activeTimeline,
      activeLedger,
      vessel,
      liveSnap?.customChecklistItems,
      liveSnap?.maintenanceAlerts
    );
    const progress = summarizeReadinessProgress(
      checklistItems,
      liveSnap?.checklistStatus ?? {}
    );
    const watchSystemId =
      liveSnap?.watchBillConfig.system ?? DEFAULT_WATCH_BILL_CONFIG.system;
    const watchSystem =
      WATCH_SYSTEM_META[watchSystemId]?.label ?? watchSystemId;
    return {
      completionPct: progress.completionPct,
      completedCount: progress.completed,
      totalCount: progress.total,
      watchSystem,
    };
  }, [activeScenario, activeTimeline, activeLedger, vessel, readinessSnapshot]);

  const activeLiveWeatherSummary = useMemo(() => {
    if (!liveWeatherWindow || liveWeatherWindow.windows.length === 0) {
      return null;
    }
    const best =
      liveWeatherWindow.windows[liveWeatherWindow.bestWindowIndex] ??
      liveWeatherWindow.windows[0];
    if (!best) return null;
    return {
      edgeId: liveWeatherWindow.edgeId,
      bestDayIso: best.departIso.slice(0, 10),
      verdict: best.verdict,
      peakWindKts: best.peakWindKts,
      peakWaveFt: best.peakWaveFt,
    };
  }, [liveWeatherWindow]);

  const curatedPresetSummaries = useMemo(() => {
    return CURATED_VOYAGE_PRESETS.map((preset) => ({
      preset,
      timeline: computeVoyageTimeline(
        preset,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        vessel,
        preset.defaultStartDateIso
      ),
    }));
  }, [vessel]);

  const handleChangeStartDate = useCallback((nextDate: string) => {
    setStartDateIso((prev) => parseValidStartDateIso(nextDate, prev));
    setPreviewMonth(null);
    setAppliedPersonaKey(null);
  }, []);

  const handleTogglePersona = useCallback((id: VoyagePersonaId) => {
    setSelectedPersonas((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  }, []);

  const handleApplyPersonaPlan = useCallback((plan: PersonaPacingPlan) => {
    if (plan.selectedPersonas.length === 0) return;
    initialScenarioParamRef.current = null;
    setAwaitingSavedHydration(false);
    setOriginNodeId(FLAGSHIP_VOYAGE_SCENARIO.originNodeId);
    setDestinationNodeId(FLAGSHIP_VOYAGE_SCENARIO.destinationNodeId);
    setOriginInput(
      NAV_NODE_MAP.get(FLAGSHIP_VOYAGE_SCENARIO.originNodeId)?.shortName ??
        'Santa Barbara'
    );
    setDestInput(
      NAV_NODE_MAP.get(FLAGSHIP_VOYAGE_SCENARIO.destinationNodeId)?.shortName ??
        'Amalfi'
    );
    setViaNodeIds([]);
    setActivePresetId(FLAGSHIP_VOYAGE_ID);
    setActiveVariantCode(null);
    setStartDateIso(plan.scenario.defaultStartDateIso);
    setCustomLoadedScenario(plan.scenario);
    setSelectedCandidateId(plan.scenario.id);
    setSelectedLegIndex(null);
    setPreviewMonth(null);
    resetPanelFocusForRouteSwitch();
    setActivePortId(plan.scenario.destinationNodeId);
    setActivePlaybookId(pickDefaultCorridorPlaybookId(plan.scenario));
    setSearchNotice(null);
    setLastDestResolution(
      resolveDestinationQuery(
        FLAGSHIP_VOYAGE_SCENARIO.destinationNodeId,
        NAV_NODES,
        BASIN_REGISTRY
      )
    );
    setAppliedPersonaKey(plan.selectedPersonas.join(','));
  }, [resetPanelFocusForRouteSwitch]);

  const handleResetPersonas = useCallback(() => {
    initialScenarioParamRef.current = null;
    setAwaitingSavedHydration(false);
    setSelectedPersonas([]);
    setAppliedPersonaKey(null);
    setOriginNodeId(FLAGSHIP_VOYAGE_SCENARIO.originNodeId);
    setDestinationNodeId(FLAGSHIP_VOYAGE_SCENARIO.destinationNodeId);
    setOriginInput(
      NAV_NODE_MAP.get(FLAGSHIP_VOYAGE_SCENARIO.originNodeId)?.shortName ??
        'Santa Barbara'
    );
    setDestInput(
      NAV_NODE_MAP.get(FLAGSHIP_VOYAGE_SCENARIO.destinationNodeId)?.shortName ??
        'Amalfi'
    );
    setViaNodeIds([]);
    setActivePresetId(FLAGSHIP_VOYAGE_ID);
    setActiveVariantCode(null);
    setCustomLoadedScenario(null);
    setSelectedCandidateId(FLAGSHIP_VOYAGE_ID);
    setStartDateIso(FLAGSHIP_VOYAGE_SCENARIO.defaultStartDateIso);
    setSelectedLegIndex(null);
    setPreviewMonth(null);
    resetPanelFocusForRouteSwitch();
    setActivePortId(FLAGSHIP_VOYAGE_SCENARIO.destinationNodeId);
    setActivePlaybookId(pickDefaultCorridorPlaybookId(FLAGSHIP_VOYAGE_SCENARIO));
    setSearchNotice(null);
    setLastDestResolution(
      resolveDestinationQuery(
        FLAGSHIP_VOYAGE_SCENARIO.destinationNodeId,
        NAV_NODES,
        BASIN_REGISTRY
      )
    );
  }, [resetPanelFocusForRouteSwitch]);

  const handleChangeOptMode = useCallback(
    (nextMode: RouteOptimizationMode) => {
      setOptMode(nextMode);
      if (nextMode === 'mast-up-only' && activeCandidate?.mastUnstepRequired) {
        setActivePresetId(null);
        setSelectedCandidateId('');
        setSelectedLegIndex(null);
        resetPanelFocusForRouteSwitch();
      }
    },
    [activeCandidate, resetPanelFocusForRouteSwitch]
  );

  // Jurisdictional display labels for active destination & its hydrographic basin
  const destNode = NAV_NODE_MAP.get(destinationNodeId);
  const originNode = NAV_NODE_MAP.get(originNodeId);
  const destBasin = destNode ? BASIN_BY_ID.get(destNode.basinId) : undefined;
  const formattedDestBasinName = destBasin
    ? formatJurisdictionalName(destBasin, namingMode)
    : destNode?.name ?? destinationNodeId;
  const lakeOntarioBasin = BASIN_BY_ID.get('lake-ontario');
  const gulfBasin = BASIN_BY_ID.get('gulf-of-mexico');
  const formattedLakeName = lakeOntarioBasin
    ? formatJurisdictionalName(lakeOntarioBasin, namingMode)
    : 'Lake Ontario (NOAA: Lake America)';
  const formattedGulfName = gulfBasin
    ? formatJurisdictionalName(gulfBasin, namingMode)
    : 'Gulf of Mexico (NOAA: Gulf of America)';

  const activeAuthorityNote = useMemo(() => {
    if (lastDestResolution?.authorityNote && lastDestResolution.nodeId === destinationNodeId) {
      return lastDestResolution.authorityNote;
    }
    const usAlias = destBasin?.aliases.find((a) => a.jurisdiction === 'us-federal');
    const intlAlias = destBasin?.aliases.find(
      (a) => a.jurisdiction === 'canadian-chs' || a.jurisdiction === 'international'
    );
    if (usAlias?.authorityNote || intlAlias?.authorityNote) {
      return [usAlias?.authorityNote, intlAlias?.authorityNote]
        .filter(Boolean)
        .join(' | ');
    }
    return null;
  }, [lastDestResolution, destinationNodeId, destBasin]);

  // Sync #route-ballot hash deep links into Crew Ballot mode before URL replaceState runs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncWorkspaceFromHash = () => {
      if (window.location.hash === '#route-ballot') {
        setWorkspaceMode('ballot');
      }
    };
    syncWorkspaceFromHash();
    window.addEventListener('hashchange', syncWorkspaceFromHash);
    return () => window.removeEventListener('hashchange', syncWorkspaceFromHash);
  }, []);

  // Bidirectional URL query-param sync (held while hydrating an initial saved ?scenario= share link)
  const [shareUrl, setShareUrl] = useState<string>('');
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (awaitingSavedHydration) {
      setShareUrl(window.location.href);
      return;
    }
    const params = new URLSearchParams();
    params.set('origin', originNodeId);
    params.set('dest', destinationNodeId);
    if (viaNodeIds.length > 0) params.set('via', viaNodeIds.join(','));
    if (activeScenario.id) params.set('scenario', activeScenario.id);
    if (comparedCandidates.length > 1) {
      params.set(
        'compare',
        comparedCandidates.map((c) => c.id).join(',')
      );
    }
    if (activeVariantCode) params.set('variant', activeVariantCode);
    if (selectedPersonas.length > 0) {
      params.set('persona', selectedPersonas.join(','));
    }
    params.set('start', startDateIso.slice(0, 10));
    params.set('naming', namingMode);
    params.set('mode', optMode);

    const nextRelative = `/voyages?${params.toString()}`;
    try {
      window.history.replaceState(null, '', nextRelative);
      setShareUrl(`${window.location.origin}${nextRelative}`);
    } catch {
      setShareUrl(nextRelative);
    }
  }, [
    awaitingSavedHydration,
    originNodeId,
    destinationNodeId,
    viaNodeIds,
    activeScenario.id,
    activeVariantCode,
    selectedPersonas,
    comparedCandidates,
    startDateIso,
    namingMode,
    optMode,
  ]);

  // Initialize anonymous voter key on mount
  useEffect(() => {
    setVoterKey(getOrCreateVoyageVoterKey());
  }, []);

  const loadRouteVotes = useCallback(async (activeVoterKey?: string) => {
    const effectiveKey = activeVoterKey ?? voterKey;
    const reqSeq = ++voteRequestSeqRef.current;
    try {
      const qs = effectiveKey
        ? `?voterKey=${encodeURIComponent(effectiveKey)}`
        : '';
      const res = await fetch(`/api/voyages/votes${qs}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as VoyageVotesResponse;
      if (voteRequestSeqRef.current !== reqSeq) return;
      if (data.success) {
        setTallies(data.tallies ?? {});
        setMyVotes(data.myVotes ?? {});
        setTotalUniqueBackers(data.totalUniqueBackers ?? 0);
        setTotalTopPicks(data.totalTopPicks ?? 0);
      }
    } catch {
      // Graceful offline fallback keeps ballot usable without console errors
    } finally {
      if (voteRequestSeqRef.current === reqSeq) {
        setBusyVoyageId(null);
      }
    }
  }, [voterKey]);

  const crewId = crew?.id ?? null;
  useEffect(() => {
    if (!voterKey && !crewId) return;
    void loadRouteVotes(voterKey);
  }, [voterKey, crewId, loadRouteVotes]);

  // Fetch live destination marine/inland weather gracefully (zero console errors)
  useEffect(() => {
    const controller = new AbortController();
    setWeatherLoading(true);

    fetch(`/api/marine-weather?nodeId=${encodeURIComponent(destinationNodeId)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LiveMarineWeatherResponse | null) => {
        if (!controller.signal.aborted && data) {
          setWeather(data);
        }
      })
      .catch(() => {
        // Offline or aborted fetch handled silently without console errors
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setWeatherLoading(false);
        }
      });

    return () => controller.abort();
  }, [destinationNodeId]);

  // Fetch crew custom anchorages matching active scenario voyageId OR any active corridorId
  const baseVoyageId = activeScenario.id.replace(/-custom$/, '');

  const activeCorridorIdsKey = useMemo(
    () =>
      Array.from(new Set(activeScenario.corridorRefs.map((r) => r.edgeId)))
        .slice(0, 30)
        .join(','),
    [activeScenario.corridorRefs]
  );

  // Never leave the chart stuck in crosshair pin-drop mode when switching tabs or base voyages
  useEffect(() => {
    if (deepDiveTab !== 'customizer') {
      setPinDropMode(false);
    }
  }, [deepDiveTab]);

  useEffect(() => {
    setPinDropMode(false);
  }, [baseVoyageId]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (baseVoyageId) {
      params.set('voyageId', baseVoyageId);
    }
    if (activeCorridorIdsKey) {
      params.set('corridorIds', activeCorridorIdsKey);
    }

    fetch(`/api/passages/custom-anchorages?${params.toString()}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { success?: boolean; anchorages?: PlannerAnchorage[] } | null) => {
        if (!controller.signal.aborted && data?.success && Array.isArray(data.anchorages)) {
          setCustomAnchorages(data.anchorages);
        }
      })
      .catch(() => {
        // Offline or aborted fetch handled silently without console errors
      });

    return () => controller.abort();
  }, [baseVoyageId, activeCorridorIdsKey]);

  // Build enriched selected intermediate stop markers for VoyageCorridorMap & AnchorageDetailModal
  const selectedIntermediateStops: SelectedIntermediateStopMarker[] = useMemo(() => {
    const markers: SelectedIntermediateStopMarker[] = [];
    const seen = new Set<string>();
    for (const ref of activeScenario.corridorRefs) {
      const selectedIds = ref.selectedAnchorageIds;
      if (!selectedIds || selectedIds.length === 0) continue;
      const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
      if (!edge) continue;
      const selectedSet = new Set(selectedIds);
      const destNodeId =
        ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;
      const catalog = getCorridorAnchorageCatalog(
        edge,
        customAnchorages,
        destNodeId
      );
      for (const item of catalog) {
        if (!selectedSet.has(item.id) || seen.has(item.id)) continue;
        seen.add(item.id);
        markers.push({
          ...item,
          name: item.name || item.shortName,
          shortName: item.shortName || item.name,
        });
      }
    }
    return markers;
  }, [activeScenario.corridorRefs, customAnchorages]);

  // Clone activeScenario into customLoadedScenario, clear activePresetId, and sync selectedCandidateId
  // so byCorridorSig promotes the customized scenario ahead of the unmodified preset without reverting
  const handleUpdateCorridorRef = useCallback(
    (legIndex: number, patch: Partial<CorridorRef>) => {
      const nextScenario = buildScenarioWithCorridorPatch(
        activeScenario,
        legIndex,
        patch
      );
      if (!nextScenario) return;
      setActivePresetId(null);
      setCustomLoadedScenario(nextScenario);
      setSelectedCandidateId(nextScenario.id);
    },
    [activeScenario]
  );

  const handleResetAllNights = useCallback(() => {
    const basePresetId = activeScenario.id.replace(/-custom$/, '');
    const matchingPreset = CURATED_VOYAGE_PRESETS.find(
      (p) => p.id === basePresetId
    );
    if (matchingPreset) {
      setCustomLoadedScenario(null);
      setActivePresetId(matchingPreset.id);
      setSelectedCandidateId(matchingPreset.id);
      return;
    }
    const resetRefs: CorridorRef[] = activeScenario.corridorRefs.map((ref) => ({
      edgeId: ref.edgeId,
      direction: ref.direction,
      anchorNightsAtDest: 0,
    }));
    const nextScenario: VoyageScenario = {
      ...activeScenario,
      isCuratedPreset: false,
      corridorRefs: resetRefs,
    };
    setActivePresetId(null);
    setCustomLoadedScenario(nextScenario);
    setSelectedCandidateId(nextScenario.id);
  }, [activeScenario]);

  const handleOpenStopCustomizer = useCallback(() => {
    setDeepDiveTab('customizer');
    if (typeof window !== 'undefined') {
      document
        .getElementById('route-deep-dive-deck')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleLoadSavedScenario = useCallback((saved: SavedScenarioSummary) => {
    initialScenarioParamRef.current = null;
    setAwaitingSavedHydration(false);
    const { scenario, vesselKey: nextVesselKey, safeStartDate } =
      buildVoyageScenarioFromSaved(saved, fallbackStartDateRef.current);
    const nextVessel = getVesselProfileByKey(nextVesselKey);

    if (optModeRef.current === 'mast-up-only') {
      const tlProbe = computeVoyageTimeline(
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        nextVessel,
        safeStartDate
      );
      if (tlProbe.mastUnstepRequired) {
        setOptMode('compare-all');
      }
    }
    setVesselKey(nextVesselKey);
    setOriginNodeId(saved.originNodeId);
    setDestinationNodeId(saved.destinationNodeId);
    setOriginInput(NAV_NODE_MAP.get(saved.originNodeId)?.shortName ?? saved.originNodeId);
    setDestInput(NAV_NODE_MAP.get(saved.destinationNodeId)?.shortName ?? saved.destinationNodeId);
    setStartDateIso(safeStartDate);
    setNamingMode(saved.namingMode);
    setCustomLoadedScenario(scenario);
    setActivePresetId(null);
    setActiveVariantCode(null);
    setAppliedPersonaKey(null);
    setViaNodeIds([]);
    setSelectedCandidateId(scenario.id);
    setSelectedLegIndex(null);
    setPreviewMonth(null);
    resetPanelFocusForRouteSwitch();
    setActivePortId(scenario.destinationNodeId);
    setActivePlaybookId(pickDefaultCorridorPlaybookId(scenario));
    setSearchNotice(null);
    if (saved.destinationNodeId === 'toronto') {
      setLastDestResolution(
        resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY)
      );
    } else {
      setLastDestResolution(
        resolveDestinationQuery(saved.destinationNodeId, NAV_NODES, BASIN_REGISTRY)
      );
    }
  }, [resetPanelFocusForRouteSwitch]);

  // Fetch saved crew scenarios list and hydrate any initial ?scenario=<saved-id|slug> share link
  const loadSavedScenarios = useCallback(async () => {
    const requestedId = initialScenarioParamRef.current;
    if (requestedId) {
      initialScenarioParamRef.current = null;
    }

    try {
      let fetchedList: SavedScenarioSummary[] = [];
      const res = await fetch('/api/voyages/scenarios', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.scenarios)) {
          fetchedList = data.scenarios;
          setSavedScenarios(fetchedList);
        }
      }

      if (requestedId) {
        let match =
          fetchedList.find(
            (s) => s.id === requestedId || s.slug === requestedId
          ) ?? null;

        if (!match && SAVED_SCENARIO_UUID_REGEX.test(requestedId)) {
          const detailRes = await fetch(
            `/api/voyages/scenarios/${encodeURIComponent(requestedId)}`,
            { cache: 'no-store' }
          );
          if (detailRes.ok) {
            const detailData = await detailRes.json();
            if (detailData?.scenario && typeof detailData.scenario.id === 'string') {
              match = detailData.scenario as SavedScenarioSummary;
              setSavedScenarios((prev) =>
                prev.some((s) => s.id === match!.id) ? prev : [match!, ...prev]
              );
            }
          }
        }

        if (match) {
          handleLoadSavedScenario(match);
        }
      }
    } catch {
      // Ignore network/offline errors cleanly
    } finally {
      if (requestedId) {
        setAwaitingSavedHydration(false);
      }
    }
  }, [handleLoadSavedScenario]);

  useEffect(() => {
    loadSavedScenarios();
  }, [loadSavedScenarios]);

  // Handle Origin -> Destination form submit
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    initialScenarioParamRef.current = null;
    setAwaitingSavedHydration(false);
    setSearchNotice(null);

    const resOrigin = resolveDestinationQuery(originInput, NAV_NODES, BASIN_REGISTRY);
    const resDest = resolveDestinationQuery(destInput, NAV_NODES, BASIN_REGISTRY);

    if (!resOrigin) {
      setSearchNotice(
        `Could not resolve origin "${originInput}". Try Santa Barbara, Miami, Florida, Gibraltar, or Halifax.`
      );
      return;
    }
    if (!resDest) {
      setSearchNotice(
        `Could not resolve destination "${destInput}". Try Toronto, Lake America, Lake Ontario, Gulf of America, Chicago, or Amalfi Coast.`
      );
      return;
    }
    if (resOrigin.nodeId === resDest.nodeId) {
      setSearchNotice('Origin and destination resolved to the same harbor. Choose two distinct ports.');
      return;
    }

    setOriginNodeId(resOrigin.nodeId);
    setDestinationNodeId(resDest.nodeId);
    setLastDestResolution(resDest);
    setCustomLoadedScenario(null);
    setActiveVariantCode(null);
    setAppliedPersonaKey(null);
    setSelectedLegIndex(null);
    setPreviewMonth(null);
    resetPanelFocusForRouteSwitch();
    setActivePortId(resDest.nodeId);

    // Auto-select matching curated preset if one exists for this pair
    const matchingPreset =
      viaNodeIds.length === 0
        ? CURATED_VOYAGE_PRESETS.find(
            (p) =>
              p.originNodeId === resOrigin.nodeId &&
              p.destinationNodeId === resDest.nodeId
          )
        : undefined;
    setActiveVariantCode(null);
    if (matchingPreset) {
      setActivePresetId(matchingPreset.id);
      setSelectedCandidateId(matchingPreset.id);
      setStartDateIso(matchingPreset.defaultStartDateIso);
      setActivePlaybookId(pickDefaultCorridorPlaybookId(matchingPreset));
    } else {
      setActivePresetId(null);
      setSelectedCandidateId('');
    }
  };

  const handleSelectPreset = (preset: VoyageScenario) => {
    initialScenarioParamRef.current = null;
    setAwaitingSavedHydration(false);
    if (optMode === 'mast-up-only') {
      const tlProbe = computeVoyageTimeline(
        preset,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        vessel,
        preset.defaultStartDateIso
      );
      if (tlProbe.mastUnstepRequired) {
        setOptMode('compare-all');
      }
    }
    setOriginNodeId(preset.originNodeId);
    setDestinationNodeId(preset.destinationNodeId);
    setOriginInput(NAV_NODE_MAP.get(preset.originNodeId)?.shortName ?? preset.originNodeId);
    setDestInput(NAV_NODE_MAP.get(preset.destinationNodeId)?.shortName ?? preset.destinationNodeId);
    setActivePresetId(preset.id);
    setActiveVariantCode(null);
    setAppliedPersonaKey(null);
    setViaNodeIds([]);
    setSelectedCandidateId(preset.id);
    setCustomLoadedScenario(null);
    setStartDateIso(preset.defaultStartDateIso);
    setSelectedLegIndex(null);
    setPreviewMonth(null);
    resetPanelFocusForRouteSwitch();
    setActivePortId(preset.destinationNodeId);
    setActivePlaybookId(pickDefaultCorridorPlaybookId(preset));
    setSearchNotice(null);
    if (preset.destinationNodeId === 'toronto') {
      setLastDestResolution(
        resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY)
      );
    } else {
      setLastDestResolution(
        resolveDestinationQuery(preset.destinationNodeId, NAV_NODES, BASIN_REGISTRY)
      );
    }
  };

  const handleLoadVariant = useCallback(
    (code: ExtendedVariantCode) => {
      initialScenarioParamRef.current = null;
      setAwaitingSavedHydration(false);
      const variantScenario = buildScenarioFromVariant(code);
      if (optModeRef.current === 'mast-up-only') {
        const tlProbe = computeVoyageTimeline(
          variantScenario,
          CORRIDOR_EDGE_MAP,
          NAV_NODE_MAP,
          vessel,
          variantScenario.defaultStartDateIso
        );
        if (tlProbe.mastUnstepRequired) {
          setOptMode('compare-all');
        }
      }
      setOriginNodeId(variantScenario.originNodeId);
      setDestinationNodeId(variantScenario.destinationNodeId);
      setOriginInput(
        NAV_NODE_MAP.get(variantScenario.originNodeId)?.shortName ??
          variantScenario.originNodeId
      );
      setDestInput(
        NAV_NODE_MAP.get(variantScenario.destinationNodeId)?.shortName ??
          variantScenario.destinationNodeId
      );
      setActivePresetId(null);
      setActiveVariantCode(code);
      setAppliedPersonaKey(null);
      setViaNodeIds([]);
      setCustomLoadedScenario(variantScenario);
      setSelectedCandidateId(variantScenario.id);
      setStartDateIso(variantScenario.defaultStartDateIso);
      setSelectedLegIndex(null);
      setPreviewMonth(null);
      resetPanelFocusForRouteSwitch();
      setActivePortId(variantScenario.destinationNodeId);
      setActivePlaybookId(pickDefaultCorridorPlaybookId(variantScenario));
      setSearchNotice(null);
      if (variantScenario.destinationNodeId === 'toronto') {
        setLastDestResolution(
          resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY)
        );
      } else {
        setLastDestResolution(
          resolveDestinationQuery(
            variantScenario.destinationNodeId,
            NAV_NODES,
            BASIN_REGISTRY
          )
        );
      }
    },
    [vessel, resetPanelFocusForRouteSwitch]
  );

  const handleToggleViaNode = (nodeId: string) => {
    initialScenarioParamRef.current = null;
    setAwaitingSavedHydration(false);
    if (nodeId === originNodeId || nodeId === destinationNodeId) {
      return;
    }
    setActivePresetId(null);
    setActiveVariantCode(null);
    setAppliedPersonaKey(null);
    setCustomLoadedScenario(null);
    setSelectedCandidateId('');
    setSelectedLegIndex(null);
    setPreviewMonth(null);
    resetPanelFocusForRouteSwitch();
    setViaNodeIds((prev) => {
      if (prev.includes(nodeId)) {
        return prev.filter((id) => id !== nodeId);
      }
      if (prev.length >= 2) {
        return [prev[1], nodeId];
      }
      return [...prev, nodeId];
    });
  };

  const handleSwitchLayoverHub = useCallback(
    (hubId: VoyageCLayoverHubId) => {
      initialScenarioParamRef.current = null;
      setAwaitingSavedHydration(false);
      const currentLv = activeScenario.layovers[0];
      const nextScenario = buildGibraltarVariantWithLayoverHub(
        hubId,
        currentLv?.targetResumeMonthIndex ?? 4,
        currentLv?.targetResumeDay ?? 25
      );
      setOriginNodeId(nextScenario.originNodeId);
      setDestinationNodeId(nextScenario.destinationNodeId);
      setActivePresetId(nextScenario.isCuratedPreset ? nextScenario.id : null);
      setActiveVariantCode(null);
      setAppliedPersonaKey(null);
      setViaNodeIds([]);
      setCustomLoadedScenario(
        nextScenario.isCuratedPreset ? null : nextScenario
      );
      setSelectedCandidateId(nextScenario.id);
      setSelectedLegIndex(null);
      setPreviewMonth(null);
      resetPanelFocusForRouteSwitch();
      setActivePortId(nextScenario.destinationNodeId);
      setActivePlaybookId(pickDefaultCorridorPlaybookId(nextScenario));
    },
    [activeScenario, resetPanelFocusForRouteSwitch]
  );

  const handleAdjustLayoverResume = useCallback(
    (monthIndex: number, day: number) => {
      const adjusted = buildScenarioWithAdjustedLayover(
        activeScenario,
        monthIndex,
        day
      );
      setActivePresetId(null);
      setAppliedPersonaKey(null);
      setCustomLoadedScenario(adjusted);
      setSelectedCandidateId(adjusted.id);
    },
    [activeScenario]
  );

  const handleSwapEndpoints = () => {
    initialScenarioParamRef.current = null;
    setAwaitingSavedHydration(false);
    const nextOrigin = destinationNodeId;
    const nextDest = originNodeId;
    setOriginNodeId(nextOrigin);
    setDestinationNodeId(nextDest);
    setOriginInput(NAV_NODE_MAP.get(nextOrigin)?.shortName ?? nextOrigin);
    setDestInput(NAV_NODE_MAP.get(nextDest)?.shortName ?? nextDest);
    setActivePresetId(null);
    setActiveVariantCode(null);
    setAppliedPersonaKey(null);
    setViaNodeIds([]);
    setCustomLoadedScenario(null);
    setSelectedCandidateId('');
    setSelectedLegIndex(null);
    setPreviewMonth(null);
    resetPanelFocusForRouteSwitch();
    setActivePortId(nextDest);
  };

  const handleVoteRoute = useCallback(
    async (
      voyageId: string,
      tier: RouteVoteTier,
      opts?: { voterName?: string; pitchNote?: string }
    ) => {
      const effectiveKey = voterKey || getOrCreateVoyageVoterKey();
      if (!voterKey) setVoterKey(effectiveKey);
      const reqSeq = ++voteRequestSeqRef.current;
      setBusyVoyageId(voyageId);
      setVoteFeedback(null);
      try {
        const body: Record<string, unknown> = {
          voyageId,
          action: 'set',
          preferenceTier: tier,
          voterKey: effectiveKey,
        };
        if (opts?.voterName !== undefined) body.voterName = opts.voterName;
        if (opts?.pitchNote !== undefined) body.pitchNote = opts.pitchNote;

        const res = await fetch('/api/voyages/votes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as VoyageVotesResponse;
        if (voteRequestSeqRef.current !== reqSeq) return;
        if (!res.ok || !data.success) {
          setVoteFeedback({
            type: 'error',
            text: data.message || 'Could not save your vote right now.',
          });
          return;
        }
        setTallies(data.tallies ?? {});
        setMyVotes(data.myVotes ?? {});
        setTotalUniqueBackers(data.totalUniqueBackers ?? 0);
        setTotalTopPicks(data.totalTopPicks ?? 0);
        setVoteFeedback({
          type: 'success',
          text:
            tier === 'top_pick'
              ? 'Recorded as your #1 Pick! Any previous #1 pick moved to "I\'d Join".'
              : 'Added your "I\'d Join" vote to the expedition ballot.',
        });
      } catch {
        if (voteRequestSeqRef.current !== reqSeq) return;
        setVoteFeedback({
          type: 'error',
          text: 'Network error recording your vote. Please try again.',
        });
      } finally {
        if (voteRequestSeqRef.current === reqSeq) {
          setBusyVoyageId(null);
        }
      }
    },
    [voterKey]
  );

  const handleRemoveVote = useCallback(
    async (voyageId: string) => {
      const effectiveKey = voterKey || getOrCreateVoyageVoterKey();
      if (!voterKey) setVoterKey(effectiveKey);
      const reqSeq = ++voteRequestSeqRef.current;
      setBusyVoyageId(voyageId);
      setVoteFeedback(null);
      try {
        const res = await fetch('/api/voyages/votes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            voyageId,
            action: 'remove',
            voterKey: effectiveKey,
          }),
        });
        const data = (await res.json()) as VoyageVotesResponse;
        if (voteRequestSeqRef.current !== reqSeq) return;
        if (!res.ok || !data.success) {
          setVoteFeedback({
            type: 'error',
            text: data.message || 'Could not remove your vote right now.',
          });
          return;
        }
        setTallies(data.tallies ?? {});
        setMyVotes(data.myVotes ?? {});
        setTotalUniqueBackers(data.totalUniqueBackers ?? 0);
        setTotalTopPicks(data.totalTopPicks ?? 0);
        setVoteFeedback({
          type: 'success',
          text: 'Removed your vote from this route.',
        });
      } catch {
        if (voteRequestSeqRef.current !== reqSeq) return;
        setVoteFeedback({
          type: 'error',
          text: 'Network error removing your vote. Please try again.',
        });
      } finally {
        if (voteRequestSeqRef.current === reqSeq) {
          setBusyVoyageId(null);
        }
      }
    },
    [voterKey]
  );

  const handleCopyRouteBallotLink = useCallback(async (voyageId: string) => {
    const targetUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/voyages?scenario=${encodeURIComponent(voyageId)}#route-ballot`
        : `/voyages?scenario=${encodeURIComponent(voyageId)}#route-ballot`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(targetUrl);
        setVoteFeedback({
          type: 'success',
          text: 'Copied share & vote link to clipboard.',
        });
      }
    } catch {
      setVoteFeedback({
        type: 'error',
        text: 'Copy unavailable in this browser context.',
      });
    }
  }, []);

  const handleOpenSavePanel = () => {
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: 'Sign in with your crew account to pitch and save custom alternate routes onto the live ballot.',
        onAuthenticated: () => {
          setSaveTitle(activeScenario.title.slice(0, 90));
          setSaveDescription(activeScenario.tagline.slice(0, 350));
          setSavePanelOpen(true);
        },
      });
      return;
    }
    setSaveTitle(activeScenario.title.slice(0, 90));
    setSaveDescription(activeScenario.tagline.slice(0, 350));
    setSaveStatus({ kind: 'idle' });
    setSavePanelOpen((prev) => !prev);
  };

  const handleSaveScenarioSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crew) {
      openAuthModal({ mode: 'login' });
      return;
    }
    const cleanTitle = saveTitle.trim();
    if (cleanTitle.length < 2) {
      setSaveStatus({ kind: 'error', message: 'Enter a route title (2–100 characters).' });
      return;
    }

    setSaveStatus({ kind: 'saving' });
    const payload: Record<string, unknown> = {
      title: cleanTitle.slice(0, 100),
      slug: slugifyScenarioTitle(cleanTitle),
      description: saveDescription.trim().slice(0, 400),
      vesselProfileId: vessel.id,
      originNodeId: activeScenario.originNodeId,
      destinationNodeId: activeScenario.destinationNodeId,
      corridorRefs: activeScenario.corridorRefs.slice(0, 30),
      layovers: activeScenario.layovers.slice(0, 10),
      startDate: startDateIso.slice(0, 10),
      namingMode,
    };
    // Only send isOfficial when caller is a verified Skipper
    if (crew.isSkipper) {
      payload.isOfficial = saveIsOfficial;
    }

    try {
      const res = await fetch('/api/voyages/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveStatus({
          kind: 'error',
          message: data?.message || 'Unable to save alternate route.',
        });
        return;
      }
      setSaveStatus({
        kind: 'saved',
        message: `Pitched "${cleanTitle}" onto the live crew ballot!`,
      });
      await Promise.all([loadSavedScenarios(), loadRouteVotes(voterKey)]);
    } catch {
      setSaveStatus({
        kind: 'error',
        message: 'Network error while saving alternate route.',
      });
    }
  };

  const handleOpenPrintableDossier = useCallback(
    (override?: PrintableDossierOverride) => {
      const safeOverride =
        override &&
        typeof override === 'object' &&
        !('nativeEvent' in override)
          ? override
          : undefined;

      const targetScenario = safeOverride?.scenario ?? activeScenario;
      const targetStartDateIso = safeOverride?.startDateIso ?? startDateIso;
      const targetVariantCode =
        safeOverride && 'activeVariantCode' in safeOverride
          ? (safeOverride.activeVariantCode ?? null)
          : activeVariantCode;
      const targetViaNodeIds = safeOverride?.viaNodeIds ?? viaNodeIds;
      const targetOptMode = safeOverride?.optMode ?? optMode;

      const presetMatch =
        CURATED_VOYAGE_PRESETS.find((p) => p.id === targetScenario.id) ?? null;
      const variantMatch = getVariantScenarioById(targetScenario.id) ?? null;
      const savedMatch =
        savedScenarios.find((s) => s.id === targetScenario.id) ?? null;

      const referenceMatch = savedMatch ?? presetMatch ?? variantMatch;
      const isTransientId = isTransientDossierScenarioId(targetScenario.id);
      const targetBaseVoyageId = targetScenario.id.replace(/-custom$/, '');
      const activeBaseVoyageId = activeScenario.id.replace(/-custom$/, '');
      const activeReadiness =
        readinessSnapshotRef.current?.voyageId === targetBaseVoyageId
          ? readinessSnapshotRef.current
          : null;
      const activeGalley =
        galleySnapshotRef.current?.voyageId === targetBaseVoyageId
          ? galleySnapshotRef.current
          : null;
      const targetEdgeIds = new Set(
        targetScenario.corridorRefs.map((r) => r.edgeId)
      );
      const targetCustomAnchorages =
        targetBaseVoyageId === activeBaseVoyageId
          ? customAnchorages
          : customAnchorages.filter(
              (pin) =>
                (!pin.voyageId && !pin.corridorId) ||
                pin.voyageId === targetBaseVoyageId ||
                (pin.corridorId ? targetEdgeIds.has(pin.corridorId) : false)
            );
      const hasCustomBudget = !isDefaultBudgetOptions(budgetOptions);
      const hasCustomReadiness = Boolean(activeReadiness?.hasCustomReadiness);
      const hasCustomGalley = Boolean(activeGalley?.hasCustomGalley);
      const isUnsavedDraft = shouldPersistDossierDraft({
        scenario: targetScenario,
        referenceMatch,
        viaNodeIds: targetViaNodeIds,
        hasCustomDossierOptions:
          hasCustomBudget || hasCustomReadiness || hasCustomGalley,
      });

      const maxGalleyLegIndex = Math.max(
        0,
        (targetScenario === activeScenario
          ? activeTimeline.legs.length
          : targetScenario.corridorRefs.length) - 1
      );
      const clampedGalleyTargetLegIndex =
        activeGalley &&
        activeGalley.galleyConfig.targetLegIndex !== null &&
        activeGalley.galleyConfig.targetLegIndex !== undefined &&
        activeGalley.galleyConfig.targetLegIndex >= 0 &&
        activeGalley.galleyConfig.targetLegIndex <= maxGalleyLegIndex
          ? activeGalley.galleyConfig.targetLegIndex
          : null;

      const draftKey = isUnsavedDraft
        ? saveVoyageDossierDraft({
            scenario: targetScenario,
            startDateIso: targetStartDateIso.slice(0, 10),
            vesselKey,
            namingMode,
            customAnchorages: targetCustomAnchorages,
            budgetOptions,
            ...(activeReadiness
              ? {
                  watchBillConfig: activeReadiness.watchBillConfig,
                  checklistStatus: activeReadiness.checklistStatus,
                  customChecklistItems: activeReadiness.customChecklistItems,
                  ...(activeReadiness.maintenanceAlerts &&
                  activeReadiness.maintenanceAlerts.length > 0
                    ? { maintenanceAlerts: activeReadiness.maintenanceAlerts }
                    : {}),
                }
              : {}),
            ...(activeGalley
              ? {
                  galleyConfig: {
                    crewCount: budgetOptions.crewCount,
                    safetyReserveDays: activeGalley.galleyConfig.safetyReserveDays,
                    dietaryTags: activeGalley.galleyConfig.dietaryTags,
                    targetLegIndex: clampedGalleyTargetLegIndex,
                  },
                  galleyCheckedIds: activeGalley.galleyCheckedIds,
                }
              : {}),
            createdAtIso: new Date().toISOString(),
          })
        : null;

      const dossierUrl = buildVoyageDossierUrl({
        scenarioIdOrSlug: isTransientId ? undefined : targetScenario.id,
        origin: targetScenario.originNodeId,
        dest: targetScenario.destinationNodeId,
        startDateIso: targetStartDateIso.slice(0, 10),
        vesselId: vessel.id,
        variant: targetVariantCode ?? undefined,
        naming: namingMode,
        mode: targetOptMode,
        draftKey,
      });

      router.push(dossierUrl);
    },
    [
      savedScenarios,
      activeScenario,
      activeTimeline.legs.length,
      viaNodeIds,
      budgetOptions,
      startDateIso,
      vesselKey,
      namingMode,
      customAnchorages,
      vessel.id,
      activeVariantCode,
      optMode,
      router,
    ]
  );

  // Zero-arg wrapper for React button onClick / child onOpenDossier props so SyntheticEvent is never forwarded
  const handleOpenCurrentPrintableDossier = useCallback(() => {
    handleOpenPrintableDossier();
  }, [handleOpenPrintableDossier]);

  const handleEditSavedScenario = useCallback(
    async (
      item: SavedScenarioSummary,
      input: CrewLibraryEditInput
    ): Promise<{ ok: boolean; message?: string }> => {
      if (!crew) {
        openAuthModal({
          mode: 'login',
          reason: 'Sign in to edit your saved voyage scenario.',
        });
        return { ok: false, message: 'Sign in required.' };
      }

      // CRITICAL: Always omit `slug` from PATCH body to preserve shared slug links.
      // Only include corridorRefs & route geometry when editing the currently active scenario.
      const isActive = item.id === activeScenario.id;
      const patchPayload: Record<string, unknown> = {
        title: input.title,
        description: input.description,
        startDate: input.startDate,
      };
      if (crew.isSkipper && input.isOfficial !== undefined) {
        patchPayload.isOfficial = input.isOfficial;
      }
      if (isActive && input.includeActiveRoute) {
        patchPayload.vesselProfileId = vessel.id;
        patchPayload.originNodeId = activeScenario.originNodeId;
        patchPayload.destinationNodeId = activeScenario.destinationNodeId;
        patchPayload.corridorRefs = activeScenario.corridorRefs.slice(0, 30);
        patchPayload.layovers = activeScenario.layovers.slice(0, 10);
        patchPayload.namingMode = namingMode;
      }

      try {
        const res = await fetch(
          `/api/voyages/scenarios/${encodeURIComponent(item.id)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patchPayload),
          }
        );
        const data = await res.json();
        if (!res.ok || !data?.success) {
          return {
            ok: false,
            message: data?.message || 'Unable to update saved scenario.',
          };
        }

        if (isActive && data.scenario) {
          const updated = data.scenario as SavedScenarioSummary;
          const { scenario: rebuilt, safeStartDate } =
            buildVoyageScenarioFromSaved(updated, fallbackStartDateRef.current);
          setCustomLoadedScenario(rebuilt);
          setStartDateIso(safeStartDate);
        }

        await loadSavedScenarios();
        return { ok: true, message: `Saved updates to "${input.title}".` };
      } catch {
        return {
          ok: false,
          message: 'Network error while updating saved scenario.',
        };
      }
    },
    [crew, openAuthModal, activeScenario, vessel.id, namingMode, loadSavedScenarios]
  );

  const handleDuplicateSavedScenario = useCallback(
    async (
      item: SavedScenarioSummary
    ): Promise<{ ok: boolean; message?: string }> => {
      if (!crew) {
        openAuthModal({
          mode: 'login',
          reason: 'Sign in with your crew account to duplicate saved routes.',
        });
        return { ok: false };
      }

      const duplicateTitle = `Copy of ${item.title}`.slice(0, 100);
      const clonedCorridorRefs: CorridorRef[] = item.corridorRefs
        .slice(0, 30)
        .map((ref) => ({
          edgeId: ref.edgeId,
          direction: ref.direction,
          ...(ref.anchorNightsAtDest !== undefined
            ? { anchorNightsAtDest: ref.anchorNightsAtDest }
            : {}),
          ...(ref.selectedAnchorageIds
            ? { selectedAnchorageIds: [...ref.selectedAnchorageIds] }
            : {}),
          ...(ref.intermediateNightsByStop
            ? { intermediateNightsByStop: { ...ref.intermediateNightsByStop } }
            : {}),
        }));
      const clonedLayovers: LayoverBlock[] = (item.layovers ?? [])
        .slice(0, 10)
        .map((lv) => ({
          ...lv,
          recommendedHarbors: [...(lv.recommendedHarbors ?? [])],
        }));

      try {
        const res = await fetch('/api/voyages/scenarios', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: duplicateTitle,
            slug: slugifyScenarioTitle(duplicateTitle),
            description: (item.description || '').slice(0, 400),
            vesselProfileId: item.vesselProfileId || 'jeanneau-so-49',
            originNodeId: item.originNodeId,
            destinationNodeId: item.destinationNodeId,
            corridorRefs: clonedCorridorRefs,
            layovers: clonedLayovers,
            startDate: item.startDate.slice(0, 10),
            namingMode: item.namingMode || 'dual',
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success || !data?.scenario) {
          return {
            ok: false,
            message: data?.message || 'Unable to duplicate saved scenario.',
          };
        }

        const created = data.scenario as SavedScenarioSummary;
        await Promise.all([loadSavedScenarios(), loadRouteVotes(voterKey)]);
        handleLoadSavedScenario(created);
        return { ok: true, message: `Loaded "${created.title}".` };
      } catch {
        return {
          ok: false,
          message: 'Network error while duplicating saved scenario.',
        };
      }
    },
    [crew, openAuthModal, loadSavedScenarios, loadRouteVotes, voterKey, handleLoadSavedScenario]
  );

  const handleDeleteSavedScenario = useCallback(
    async (
      item: SavedScenarioSummary
    ): Promise<{ ok: boolean; message?: string }> => {
      if (!crew) {
        openAuthModal({
          mode: 'login',
          reason: 'Sign in to delete your saved scenario.',
        });
        return { ok: false, message: 'Sign in required.' };
      }

      try {
        const res = await fetch(
          `/api/voyages/scenarios/${encodeURIComponent(item.id)}`,
          { method: 'DELETE' }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.success === false) {
          return {
            ok: false,
            message: data?.message || 'Unable to delete saved scenario.',
          };
        }

        if (activeScenario.id === item.id) {
          handleSelectPreset(VOYAGE_A2_SCENARIO);
        }
        await Promise.all([loadSavedScenarios(), loadRouteVotes(voterKey)]);
        return { ok: true, message: `Deleted "${item.title}".` };
      } catch {
        return {
          ok: false,
          message: 'Network error while deleting saved scenario.',
        };
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [crew, openAuthModal, activeScenario.id, loadSavedScenarios, loadRouteVotes, voterKey]
  );

  const handleQuickGpxExport = useCallback(() => {
    const syncedScenario = buildScenarioForGpxExport(
      activeScenario,
      activeTimeline
    );
    const xml = generateMultiLegVoyageGpx(
      syncedScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      vessel,
      undefined,
      customAnchorages
    );
    const filename = getVoyageGpxFilename(syncedScenario);
    const blob = new Blob([xml], {
      type: 'application/gpx+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, [activeScenario, activeTimeline, vessel, customAnchorages]);

  const handleInspectOnMap = useCallback(() => {
    setWorkspaceMode('studio');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleSelectLegFromWorkspace = useCallback(
    (legIndex: number | null) => {
      setSelectedLegIndex(legIndex);
      setPreviewMonth(null);
      if (legIndex !== null) {
        setInspectorTab('legs');
      }
    },
    []
  );

  // Fetch live boat tracker snapshot for the active scenario with clean cancellation on switch/unmount
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    const baseVoyageId = activeScenario.id.replace(/-custom$/, '');

    // Clear stale snapshot from any prior voyage immediately on switch
    setLiveTrackerSnapshot((prev) =>
      prev && prev.voyageId.replace(/-custom$/, '') === baseVoyageId
        ? prev
        : null
    );

    const loadTracker = async () => {
      try {
        const res = await fetch(
          `/api/tracker/live?voyageId=${encodeURIComponent(baseVoyageId)}`,
          { cache: 'no-store', signal: controller.signal }
        );
        if (!res.ok) {
          if (!cancelled) setLiveTrackerSnapshot(null);
          return;
        }
        const data = (await res.json()) as LiveTrackerSnapshot;
        if (!cancelled) {
          if (data.success) {
            setLiveTrackerSnapshot(data);
          } else {
            setLiveTrackerSnapshot(null);
          }
        }
      } catch {
        // Ignore aborts and offline fetch errors gracefully
      }
    };

    void loadTracker();
    const onUpdated = () => {
      void loadTracker();
    };
    window.addEventListener('slm:tracker-updated', onUpdated);
    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener('slm:tracker-updated', onUpdated);
    };
  }, [activeScenario.id]);

  // Voyage-scoped snapshot guard so prior voyage tracks/HUD never bleed during switch or errors
  const scopedLiveTrackerSnapshot = useMemo(() => {
    if (!liveTrackerSnapshot) return null;
    const activeBase = activeScenario.id.replace(/-custom$/, '');
    const snapBase = liveTrackerSnapshot.voyageId.replace(/-custom$/, '');
    return activeBase === snapBase ? liveTrackerSnapshot : null;
  }, [liveTrackerSnapshot, activeScenario.id]);

  // Build referentially clean VoyageVoiceSnapshot for the First Mate bridge
  const buildVoiceSnapshotForScenario = useCallback(
    (opts: {
      scenario: VoyageScenario;
      startIso: string;
      overlayMonth: number | null;
      legIdx: number | null;
      tab: DeepDiveTabKey;
      portId: string;
      playbookId: string;
      optMode?: RouteOptimizationMode;
    }): VoyageVoiceSnapshot => {
      const tl =
        opts.scenario.id === activeScenario.id &&
        opts.startIso === startDateIso &&
        opts.scenario.corridorRefs === activeScenario.corridorRefs
          ? activeTimeline
          : computeVoyageTimeline(
              opts.scenario,
              CORRIDOR_EDGE_MAP,
              NAV_NODE_MAP,
              vessel,
              opts.startIso
            );
      const ledger =
        opts.scenario.id === activeScenario.id &&
        opts.scenario.corridorRefs === activeScenario.corridorRefs
          ? activeLedger
          : computeVoyageRegulatoryLedger(
              opts.scenario,
              NAV_NODE_MAP,
              CORRIDOR_EDGE_MAP,
              vessel
            );
      const fuelLedger =
        opts.scenario.id === activeScenario.id &&
        opts.startIso === startDateIso &&
        opts.scenario.corridorRefs === activeScenario.corridorRefs
          ? activeFuelLedger
          : computeFuelStopLedger(
              opts.scenario,
              tl,
              vessel,
              CORRIDOR_EDGE_MAP,
              NAV_NODE_MAP
            );
      const lockDeadlines =
        opts.scenario.id === activeScenario.id &&
        opts.startIso === startDateIso &&
        opts.scenario.corridorRefs === activeScenario.corridorRefs
          ? activeLockDeadlines
          : computeLockDeadlineHeadroom(opts.scenario, tl, CORRIDOR_EDGE_MAP);
      const budget =
        opts.scenario.id === activeScenario.id &&
        opts.startIso === startDateIso &&
        opts.scenario.corridorRefs === activeScenario.corridorRefs
          ? activeBudgetSummary
          : computeVoyageBudget(
              opts.scenario,
              tl,
              vessel,
              ledger,
              fuelLedger,
              budgetOptions,
              NAV_NODE_MAP,
              CORRIDOR_EDGE_MAP
            );

      const routeDateForOverlay =
        opts.legIdx !== null && tl.legs[opts.legIdx]?.departDateIso
          ? tl.legs[opts.legIdx].departDateIso
          : opts.startIso || opts.scenario.defaultStartDateIso;
      const derivedMonth = parseUtcIsoDate(routeDateForOverlay).getUTCMonth() + 1;
      const activeOverlayMonth = opts.overlayMonth ?? derivedMonth;

      const totalDieselLiters = fuelLedger.reduce(
        (sum, leg) => sum + leg.estimatedBurnLiters,
        0
      );
      const lowestReservePct =
        fuelLedger.length > 0
          ? Number(
              Math.min(...fuelLedger.map((leg) => leg.endFuelPct)).toFixed(1)
            )
          : 100;

      const {
        liveWeatherSummary: scopedLiveWeatherSummary,
        readinessSummary: scopedReadinessSummary,
      } = selectScopedVoiceSummaries(
        opts.scenario,
        activeScenario.id,
        activeLiveWeatherSummary,
        activeReadinessSummary
      );
      const effectiveOptMode = opts.optMode ?? optMode;

      return {
        voyageId: opts.scenario.id,
        title: opts.scenario.title,
        shortTitle: opts.scenario.shortTitle ?? opts.scenario.title,
        originName:
          NAV_NODE_MAP.get(opts.scenario.originNodeId)?.shortName ??
          opts.scenario.originNodeId,
        destinationName:
          NAV_NODE_MAP.get(opts.scenario.destinationNodeId)?.shortName ??
          opts.scenario.destinationNodeId,
        startDateIso: opts.startIso.slice(0, 10),
        activeOverlayMonth,
        vesselName: vessel.name,
        optMode: effectiveOptMode,
        overallVerdict: tl.overallVerdict,
        totalDistanceNM: tl.totalDistanceNM,
        totalUnderwayDays: tl.totalUnderwayDays,
        totalLayoverDays: tl.totalLayoverDays,
        totalLocks: tl.totalLocks,
        mastUnstepRequired: tl.mastUnstepRequired,
        tollsTotalUsd: Math.round(ledger.estimatedUsdSummary.netCostUsd),
        selectedLegIndex: opts.legIdx,
        deepDiveTab: opts.tab,
        activePortId: opts.portId,
        activePlaybookId: opts.playbookId,
        legs: tl.legs.map((leg, idx) => {
          const edge = CORRIDOR_EDGE_MAP.get(leg.edgeId);
          const ref = opts.scenario.corridorRefs[leg.legIndex];
          return {
            legNumber: idx + 1,
            edgeId: leg.edgeId,
            fromNodeId: leg.fromNodeId,
            toNodeId: leg.toNodeId,
            fromName:
              NAV_NODE_MAP.get(leg.fromNodeId)?.shortName ?? leg.fromNodeId,
            toName: NAV_NODE_MAP.get(leg.toNodeId)?.shortName ?? leg.toNodeId,
            distanceNM: leg.distanceNM,
            underwayDays: leg.underwayDays,
            departDateIso: leg.departDateIso,
            arriveDateIso: leg.arriveDateIso,
            anchorNightsAtDest: ref?.anchorNightsAtDest ?? 0,
            verdict: tl.legFeasibility[idx]?.verdict ?? tl.overallVerdict,
            minBridgeClearanceFt: edge?.constraints.maxFixedAirDraftFt ?? null,
            minDepthFt: edge?.constraints.minControllingDepthFt ?? null,
            lockCount: edge?.constraints.lockCount ?? 0,
          };
        }),
        lockDeadlineSummary: lockDeadlines.map((d) => ({
          corridorName: d.corridorName,
          daysSlack: d.daysSlack,
          status: d.status,
          closingDateIso: d.deadlineDateIso,
        })),
        fuelLedgerSummary: {
          totalDieselGal: Math.round(totalDieselLiters / 3.78541),
          criticalStopsCount: fuelLedger.filter(
            (leg) => leg.status === 'breach' || leg.status === 'caution'
          ).length,
          lowestReservePct,
        },
        liveWeatherSummary: scopedLiveWeatherSummary,
        budgetSummary: {
          netTotalUsd: Math.round(budget.totalNetCostUsd),
          upfrontUsd: Math.round(budget.totalUpfrontCashUsd),
          perCrewUsd: Math.round(budget.costPerCrewTotalUsd),
          perCrewPerDayUsd: Math.round(budget.costPerCrewPerDayUsd),
          crewCount: budget.options.crewCount,
        },
        readinessSummary: scopedReadinessSummary,
        liveVesselPosition:
          liveTrackerSnapshot &&
          opts.scenario.id.replace(/-custom$/, '') ===
            liveTrackerSnapshot.voyageId.replace(/-custom$/, '')
            ? {
                locationLabel: liveTrackerSnapshot.locationLabel,
                formattedCoords: liveTrackerSnapshot.formattedCoords,
                sogKts: liveTrackerSnapshot.latestPosition?.sogKts ?? null,
                nextPortName:
                  liveTrackerSnapshot.projection?.nextPortName ?? null,
                etaIso: liveTrackerSnapshot.projection?.liveEtaIso ?? null,
                freshnessLabel: liveTrackerSnapshot.freshnessLabel,
              }
            : null,
      };
    },
    [
      activeScenario,
      startDateIso,
      activeTimeline,
      activeLedger,
      activeFuelLedger,
      activeLockDeadlines,
      activeBudgetSummary,
      activeLiveWeatherSummary,
      activeReadinessSummary,
      liveTrackerSnapshot,
      budgetOptions,
      optMode,
      vessel,
    ]
  );

  const currentVoiceSnapshot = useMemo(
    () =>
      buildVoiceSnapshotForScenario({
        scenario: activeScenario,
        startIso: startDateIso,
        overlayMonth: previewMonth,
        legIdx: selectedLegIndex,
        tab: deepDiveTab,
        portId: activePortId,
        playbookId: activePlaybookId,
      }),
    [
      buildVoiceSnapshotForScenario,
      activeScenario,
      startDateIso,
      previewMonth,
      selectedLegIndex,
      deepDiveTab,
      activePortId,
      activePlaybookId,
    ]
  );

  // Synchronous ref-backed runtime for zero stale closures across batched voice tool calls
  const voiceRuntimeRef = useRef({
    snapshot: currentVoiceSnapshot,
    scenario: activeScenario,
    startDateIso,
    activeVariantCode,
    viaNodeIds,
    optMode,
    previewMonth,
    selectedLegIndex,
    deepDiveTab,
    activePortId,
    activePlaybookId,
    buildSnapshot: buildVoiceSnapshotForScenario,
    selectPreset: handleSelectPreset,
    loadVariant: handleLoadVariant,
    changeStartDate: handleChangeStartDate,
    openPrintableDossier: handleOpenPrintableDossier,
  });
  voiceRuntimeRef.current = {
    snapshot: currentVoiceSnapshot,
    scenario: activeScenario,
    startDateIso,
    activeVariantCode,
    viaNodeIds,
    optMode,
    previewMonth,
    selectedLegIndex,
    deepDiveTab,
    activePortId,
    activePlaybookId,
    buildSnapshot: buildVoiceSnapshotForScenario,
    selectPreset: handleSelectPreset,
    loadVariant: handleLoadVariant,
    changeStartDate: handleChangeStartDate,
    openPrintableDossier: handleOpenPrintableDossier,
  };

  useEffect(() => {
    const unregister = registerVoyageVoiceController({
      getSnapshot: () => voiceRuntimeRef.current.snapshot,
      dispatch: (action: VoyageVoiceAction): VoyageVoiceActionResult => {
        const rt = voiceRuntimeRef.current;

        switch (action.type) {
          case 'load_preset': {
            const preset = CURATED_VOYAGE_PRESETS.find(
              (p) => p.id === action.presetId
            );
            if (!preset) {
              return { ok: false, error: `Unknown preset "${action.presetId}".` };
            }
            setWorkspaceMode('studio');
            rt.selectPreset(preset);
            const nextPlaybook = pickDefaultCorridorPlaybookId(preset);
            setActivePortId(preset.destinationNodeId);
            setActivePlaybookId(nextPlaybook);
            const nextSnapProbe = rt.buildSnapshot({
              scenario: preset,
              startIso: preset.defaultStartDateIso,
              overlayMonth: null,
              legIdx: null,
              tab: rt.deepDiveTab,
              portId: preset.destinationNodeId,
              playbookId: nextPlaybook,
              optMode: rt.optMode,
            });
            const nextOptMode: RouteOptimizationMode =
              rt.optMode === 'mast-up-only' && nextSnapProbe.mastUnstepRequired
                ? 'compare-all'
                : rt.optMode;
            const nextSnap: VoyageVoiceSnapshot =
              nextOptMode === nextSnapProbe.optMode
                ? nextSnapProbe
                : { ...nextSnapProbe, optMode: nextOptMode };
            rt.scenario = preset;
            rt.startDateIso = preset.defaultStartDateIso;
            rt.activeVariantCode = null;
            rt.viaNodeIds = [];
            rt.optMode = nextOptMode;
            rt.previewMonth = null;
            rt.selectedLegIndex = null;
            rt.activePortId = preset.destinationNodeId;
            rt.activePlaybookId = nextPlaybook;
            rt.snapshot = nextSnap;
            return { ok: true, snapshot: nextSnap };
          }

          case 'load_variant': {
            const variantScenario = buildScenarioFromVariant(action.variantCode);
            setWorkspaceMode('studio');
            rt.loadVariant(action.variantCode);
            const nextPlaybook = pickDefaultCorridorPlaybookId(variantScenario);
            setActivePortId(variantScenario.destinationNodeId);
            setActivePlaybookId(nextPlaybook);
            const nextSnapProbe = rt.buildSnapshot({
              scenario: variantScenario,
              startIso: variantScenario.defaultStartDateIso,
              overlayMonth: null,
              legIdx: null,
              tab: rt.deepDiveTab,
              portId: variantScenario.destinationNodeId,
              playbookId: nextPlaybook,
              optMode: rt.optMode,
            });
            const nextOptMode: RouteOptimizationMode =
              rt.optMode === 'mast-up-only' && nextSnapProbe.mastUnstepRequired
                ? 'compare-all'
                : rt.optMode;
            const nextSnap: VoyageVoiceSnapshot =
              nextOptMode === nextSnapProbe.optMode
                ? nextSnapProbe
                : { ...nextSnapProbe, optMode: nextOptMode };
            rt.scenario = variantScenario;
            rt.startDateIso = variantScenario.defaultStartDateIso;
            rt.activeVariantCode = action.variantCode;
            rt.viaNodeIds = [];
            rt.optMode = nextOptMode;
            rt.previewMonth = null;
            rt.selectedLegIndex = null;
            rt.activePortId = variantScenario.destinationNodeId;
            rt.activePlaybookId = nextPlaybook;
            rt.snapshot = nextSnap;
            return { ok: true, snapshot: nextSnap };
          }

          case 'scrub_climatology_month': {
            const clampedMonth = Math.max(
              1,
              Math.min(12, Math.round(action.month))
            );
            setWorkspaceMode('studio');
            if (action.applyAsDeparture) {
              const nextDateIso = shiftIsoDateToMonth(
                rt.startDateIso || rt.scenario.defaultStartDateIso,
                clampedMonth
              );
              rt.changeStartDate(nextDateIso);
              const nextSnap = rt.buildSnapshot({
                scenario: rt.scenario,
                startIso: nextDateIso,
                overlayMonth: null,
                legIdx: rt.selectedLegIndex,
                tab: rt.deepDiveTab,
                portId: rt.activePortId,
                playbookId: rt.activePlaybookId,
                optMode: rt.optMode,
              });
              rt.startDateIso = nextDateIso;
              rt.previewMonth = null;
              rt.snapshot = nextSnap;
              return { ok: true, snapshot: nextSnap };
            }
            setPreviewMonth(clampedMonth);
            const nextSnap = rt.buildSnapshot({
              scenario: rt.scenario,
              startIso: rt.startDateIso,
              overlayMonth: clampedMonth,
              legIdx: rt.selectedLegIndex,
              tab: rt.deepDiveTab,
              portId: rt.activePortId,
              playbookId: rt.activePlaybookId,
              optMode: rt.optMode,
            });
            rt.previewMonth = clampedMonth;
            rt.snapshot = nextSnap;
            return { ok: true, snapshot: nextSnap };
          }

          case 'adjust_stop_nights': {
            const idx = action.legIndex;
            if (idx < 0 || idx >= rt.scenario.corridorRefs.length) {
              return { ok: false, error: 'Leg index out of range.' };
            }
            const currentNights =
              rt.scenario.corridorRefs[idx]?.anchorNightsAtDest ?? 0;
            const nextNights =
              action.mode === 'add'
                ? Math.max(0, Math.min(30, currentNights + action.nights))
                : Math.max(0, Math.min(30, action.nights));

            const nextScenario = buildScenarioWithCorridorPatch(
              rt.scenario,
              idx,
              { anchorNightsAtDest: nextNights }
            );
            if (!nextScenario) {
              return { ok: false, error: 'Leg index out of range.' };
            }

            setWorkspaceMode('studio');
            setDeepDiveTab('customizer');
            setActivePresetId(null);
            setCustomLoadedScenario(nextScenario);
            setSelectedCandidateId(nextScenario.id);

            const nextSnap = rt.buildSnapshot({
              scenario: nextScenario,
              startIso: rt.startDateIso,
              overlayMonth: rt.previewMonth,
              legIdx: rt.selectedLegIndex,
              tab: 'customizer',
              portId: rt.activePortId,
              playbookId: rt.activePlaybookId,
              optMode: rt.optMode,
            });
            rt.scenario = nextScenario;
            rt.deepDiveTab = 'customizer';
            rt.snapshot = nextSnap;
            return { ok: true, snapshot: nextSnap };
          }

          case 'select_leg': {
            const totalLegs = rt.snapshot.legs.length;
            if (totalLegs === 0) {
              return { ok: false, error: 'Active route has no legs.' };
            }
            const safeIdx = Math.max(0, Math.min(totalLegs - 1, action.legIndex));
            setWorkspaceMode('studio');
            setSelectedLegIndex(safeIdx);
            setInspectorTab('legs');
            const nextSnap: VoyageVoiceSnapshot = {
              ...rt.snapshot,
              selectedLegIndex: safeIdx,
            };
            rt.selectedLegIndex = safeIdx;
            rt.snapshot = nextSnap;
            return { ok: true, snapshot: nextSnap };
          }

          case 'open_panel': {
            if (action.panel === 'dossier') {
              rt.openPrintableDossier({
                scenario: rt.scenario,
                startDateIso: rt.startDateIso,
                activeVariantCode: rt.activeVariantCode,
                viaNodeIds: rt.viaNodeIds,
                optMode: rt.optMode,
              });
              return {
                ok: true,
                snapshot: rt.snapshot,
                data: { openedDossierWithDraft: true },
              };
            }
            setWorkspaceMode('studio');
            setDeepDiveTab(action.panel);
            let nextPortId = rt.activePortId;
            let nextPlaybookId = rt.activePlaybookId;
            if (action.panel === 'ports' && action.portNodeId) {
              const nextSeq = ++focusRequestSeqRef.current;
              setRequestedNode({ id: action.portNodeId, seq: nextSeq });
              setPreferredPortId(action.portNodeId);
              setActivePortId(action.portNodeId);
              nextPortId = action.portNodeId;
            }
            if (action.panel === 'playbooks' && action.playbookId) {
              const nextSeq = ++focusRequestSeqRef.current;
              setRequestedPlaybook({ id: action.playbookId, seq: nextSeq });
              setPreferredPlaybookId(action.playbookId);
              setActivePlaybookId(action.playbookId);
              nextPlaybookId = action.playbookId;
            }
            if (typeof window !== 'undefined') {
              document
                .getElementById('route-deep-dive-deck')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            const nextSnap: VoyageVoiceSnapshot = {
              ...rt.snapshot,
              deepDiveTab: action.panel,
              activePortId: nextPortId,
              activePlaybookId: nextPlaybookId,
            };
            rt.deepDiveTab = action.panel;
            rt.activePortId = nextPortId;
            rt.activePlaybookId = nextPlaybookId;
            rt.snapshot = nextSnap;
            return { ok: true, snapshot: nextSnap };
          }
        }
      },
    });
    return unregister;
  }, []);

  useEffect(() => {
    notifyVoyageVoiceSnapshotChange();
  }, [currentVoiceSnapshot]);

  const activeSelectionChips: ActiveSelectionChip[] = useMemo(() => {
    const verdictBadge = getVerdictBadgeClasses(activeTimeline.overallVerdict);
    const verdictTone: ActiveSelectionChip['tone'] =
      activeTimeline.overallVerdict === 'PASS'
        ? 'reef'
        : activeTimeline.overallVerdict === 'BLOCKED'
          ? 'coral'
          : 'brass';
    return [
      {
        label: 'Distance',
        value: `${activeTimeline.totalDistanceNM.toLocaleString()} NM`,
        tone: 'default',
      },
      {
        label: 'Sea',
        value: `${activeTimeline.totalUnderwayDays}d`,
        tone: 'default',
      },
      {
        label: 'Verdict',
        value:
          activeTimeline.overallVerdict === 'CONDITIONAL_MAST_DOWN'
            ? 'MAST UNSTEP'
            : verdictBadge.label,
        tone: verdictTone,
      },
      {
        label: 'Basin',
        value: formattedDestBasinName,
        tone: 'pelagic',
      },
    ];
  }, [
    activeTimeline.overallVerdict,
    activeTimeline.totalDistanceNM,
    activeTimeline.totalUnderwayDays,
    formattedDestBasinName,
  ]);

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-16">
      {/* Band 1 — Slim Sunlit Hydrographic Chartroom Header */}
      <section className="relative overflow-hidden border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-3.5">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6E521F]">
                MULTI-DESTINATION ROUTE STUDIO
              </p>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] leading-[0.95] uppercase">
                  VOYAGE ROUTE STUDIO
                </h1>
                <span className="font-mono text-[11px] font-semibold text-[#53717F] tabular-nums">
                  {NAV_NODES.length} ports &bull; {CORRIDOR_EDGES.length} corridors
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#2D4E5E] leading-snug truncate sm:whitespace-normal">
                Model <em>S/V Sur La Mer</em> from Santa Barbara to {formattedLakeName}, Florida to Toronto, Gibraltar westbound, or the 9,350 NM Amalfi flagship.
              </p>
            </div>

            {/* Right Controls: 2-Mode Workspace Switcher + Always-Mounted Naming Jurisdiction Toggle */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div
                role="tablist"
                aria-label="Voyage workspace mode"
                className="inline-flex items-center rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-1"
              >
                <button
                  id="voyage-workspace-tab-studio"
                  type="button"
                  role="tab"
                  aria-selected={workspaceMode === 'studio'}
                  aria-controls="voyage-workspace-panel-studio"
                  onClick={() => setWorkspaceMode('studio')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                    workspaceMode === 'studio'
                      ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                  }`}
                >
                  <Compass
                    className={`h-3.5 w-3.5 shrink-0 ${
                      workspaceMode === 'studio' ? 'text-[#C39F58]' : 'text-[#1B576E]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Route Studio &amp; Map</span>
                </button>
                <button
                  id="voyage-workspace-tab-ballot"
                  type="button"
                  role="tab"
                  aria-selected={workspaceMode === 'ballot'}
                  aria-controls="voyage-workspace-panel-ballot"
                  onClick={() => setWorkspaceMode('ballot')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                    workspaceMode === 'ballot'
                      ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                  }`}
                >
                  <Vote
                    className={`h-3.5 w-3.5 shrink-0 ${
                      workspaceMode === 'ballot' ? 'text-[#C39F58]' : 'text-[#1B576E]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Crew Ballot &amp; Compare</span>
                  {totalUniqueBackers > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        workspaceMode === 'ballot'
                          ? 'bg-[#FAFBF4]/20 text-[#FAFBF4]'
                          : 'bg-[#09384E]/10 text-[#09384E]'
                      }`}
                    >
                      {totalUniqueBackers}
                    </span>
                  )}
                </button>
              </div>

              <div
                role="group"
                aria-label="Basin naming jurisdiction toggle"
                title={`Active basin labels: ${formattedLakeName} • ${formattedGulfName}`}
                className="inline-flex items-center rounded-full border border-[#B08B4B] bg-[#F2F4E7] p-0.5"
              >
                {(
                  [
                    { id: 'dual', label: 'Dual' },
                    { id: 'international', label: 'International' },
                    { id: 'us-federal', label: 'U.S. Federal' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNamingMode(item.id)}
                    aria-pressed={namingMode === item.id}
                    className={`inline-flex min-h-[34px] items-center rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${
                      namingMode === item.id
                        ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2 — Sticky Active Selection Context Strip with 1-Click GPX / Dossier / Save Actions */}
      <ActiveSelectionBar
        sticky
        kicker="ACTIVE ROUTE"
        title={activeScenario.shortTitle ?? activeScenario.title}
        chips={activeSelectionChips}
        maxWidthClass="max-w-[1440px]"
        actions={
          <>
            <button
              type="button"
              onClick={handleQuickGpxExport}
              title="Download Multi-Leg GPX 1.1"
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-white transition-colors shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>GPX</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCurrentPrintableDossier}
              title="Open Printable Float Plan Dossier"
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#09384E] bg-[#09384E] hover:bg-[#1B576E] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
            >
              <Printer className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
              <span>Dossier</span>
            </button>
            <button
              type="button"
              onClick={handleOpenSavePanel}
              title={crew ? 'Pitch & Save Alternate Route' : 'Sign In to Pitch Route'}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#B08B4B] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-[#8C6B2C] shrink-0" aria-hidden="true" />
              <span>Save / Pitch</span>
            </button>
            <button
              type="button"
              onClick={() => setOfflineDrawerOpen(true)}
              title="Open Starlink-Down Offline Field Pack & Sync Queue"
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] hover:border-[#1B576E] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
            >
              <HardDriveDownload
                className="h-3.5 w-3.5 text-[#1B576E] shrink-0"
                aria-hidden="true"
              />
              <span>Offline Pack</span>
              {hasCachedActiveOfflinePack && (
                <span
                  aria-label="Active route cached offline"
                  className="h-2 w-2 rounded-full bg-[#1B7A5E] shrink-0"
                />
              )}
              {offlinePendingCount > 0 && (
                <span className="inline-flex items-center justify-center rounded-full bg-[#D84F29] px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none text-white tabular-nums">
                  {offlinePendingCount}
                </span>
              )}
            </button>
          </>
        }
      />

      {/* Main Chartroom Workspace Container */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8 mt-4 space-y-4">
        {/* Optional Crew Pitch & Save Alternate Route Drawer (accessible from both workspace modes) */}
        {savePanelOpen && crew && (
          <form
            onSubmit={handleSaveScenarioSubmit}
            className="rounded-2xl border border-[#B08B4B] bg-[#FAFBF4] p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5">
                <BookmarkCheck className="h-4 w-4 text-[#1B7A5E]" aria-hidden="true" />
                <span>Pitch &amp; Save Alternate Route as @{crew.handle}</span>
              </h2>
              <button
                type="button"
                onClick={() => setSavePanelOpen(false)}
                className="rounded-lg px-2 py-1 font-mono text-[11px] text-[#53717F] hover:bg-[#E3F0F0] hover:text-[#09384E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="save-scenario-title"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1"
                >
                  Route Title
                </label>
                <input
                  id="save-scenario-title"
                  type="text"
                  required
                  maxLength={100}
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                  placeholder="e.g., Fall 2027 Gibraltar to Antigua to Toronto"
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-sm text-[#09384E] focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </div>
              <div>
                <label
                  htmlFor="save-scenario-desc"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1"
                >
                  Route Pitch (Why should crew pick this?)
                </label>
                <input
                  id="save-scenario-desc"
                  type="text"
                  maxLength={400}
                  value={saveDescription}
                  onChange={(e) => setSaveDescription(e.target.value)}
                  placeholder="e.g., Warm Caribbean winter + June Halifax arrival"
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-sm text-[#09384E] focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              {crew.isSkipper ? (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#09384E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveIsOfficial}
                    onChange={(e) => setSaveIsOfficial(e.target.checked)}
                    className="rounded border-[#D4D7C5]"
                  />
                  <span>Pin as Official Skipper Scenario</span>
                </label>
              ) : (
                <span className="font-mono text-[11px] text-[#53717F]">
                  Published directly to the live crew ballot ({activeScenario.corridorRefs.length} corridors, {activeScenario.layovers.length} layovers)
                </span>
              )}
              <button
                type="submit"
                disabled={saveStatus.kind === 'saving'}
                className="rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] disabled:opacity-60 px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                {saveStatus.kind === 'saving' ? 'Publishing…' : 'Publish to Ballot'}
              </button>
            </div>
            {saveStatus.message && (
              <p
                role={saveStatus.kind === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={`mt-2 text-xs font-semibold ${
                  saveStatus.kind === 'error' ? 'text-[#D84F29]' : 'text-[#1B7A5E]'
                }`}
              >
                {saveStatus.message}
              </p>
            )}
          </form>
        )}

        {/* TAB 1 — Route Studio & Map (Default Split-Pane Chartroom) */}
        {workspaceMode === 'studio' && (
          <div
            id="voyage-workspace-panel-studio"
            role="tabpanel"
            aria-labelledby="voyage-workspace-tab-studio"
            className="space-y-4"
          >
            {/* Compact Route Studio Toolbar */}
            <form
              id="route-builder"
              onSubmit={handleSearchSubmit}
              className="scroll-mt-[calc(var(--nav-height)+56px)] rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-2.5"
            >
              {/* Row 1: Origin -> Destination Search Bar */}
              <OriginDestSearchBar
                nodes={NAV_NODES}
                quickSuggestions={QUICK_DESTINATION_SUGGESTIONS}
                originInput={originInput}
                destInput={destInput}
                onOriginChange={setOriginInput}
                onDestChange={setDestInput}
                onSwapEndpoints={handleSwapEndpoints}
              />

              {/* Row 2: Curated Preset Quick-Switch Pills in a Single-Row HorizontalScrollRail */}
              <div className="pt-2 border-t border-[#D4D7C5]/80">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                    Curated Expedition Presets
                  </span>
                  <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                    {curatedPresetSummaries.length} routes ready to plot
                  </span>
                </div>
                <HorizontalScrollRail
                  label="curated voyage presets"
                  activeKey={activePresetId ?? undefined}
                  itemCount={curatedPresetSummaries.length}
                >
                  {curatedPresetSummaries.map(({ preset, timeline }) => {
                    const isActive =
                      activeScenario.id === preset.id || activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isActive}
                        data-rail-active={isActive ? 'true' : undefined}
                        onClick={() => handleSelectPreset(preset)}
                        className={`inline-flex shrink-0 min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${
                          isActive
                            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                            : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] font-semibold hover:border-[#1B576E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                        }`}
                      >
                        {isActive && (
                          <Check
                            className="h-3.5 w-3.5 text-[#C39F58] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>{preset.shortTitle ?? preset.title}</span>
                        <span
                          className={`text-[10px] tabular-nums ${
                            isActive ? 'text-[#E5CC8F]' : 'text-[#53717F]'
                          }`}
                        >
                          {timeline.totalDistanceNM.toLocaleString()} NM
                        </span>
                      </button>
                    );
                  })}
                </HorizontalScrollRail>
              </div>

              {/* Row 3: Compact Via Waypoints + Optimization Mode + Claim Legs */}
              <div className="pt-2 border-t border-[#D4D7C5]/80 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mr-0.5">
                    <MapPin className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                    <span>Via (0&ndash;2):</span>
                  </span>
                  {VIA_WAYPOINT_CHIPS.map((chip) => {
                    const disabledEndpoint =
                      chip.id === originNodeId || chip.id === destinationNodeId;
                    const active = viaNodeIds.includes(chip.id);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        disabled={disabledEndpoint}
                        aria-pressed={active}
                        onClick={() => handleToggleViaNode(chip.id)}
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          active
                            ? 'border-[#1B7A5E] bg-[#1B7A5E] text-white'
                            : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                  {viaNodeIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setViaNodeIds([]);
                        setSelectedLegIndex(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] font-bold text-[#D84F29] hover:bg-[#D84F29]/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mr-0.5">
                    Mode:
                  </span>
                  {OPTIMIZATION_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleChangeOptMode(m.id)}
                      title={m.shortDesc}
                      aria-pressed={optMode === m.id}
                      className={`inline-flex min-h-[30px] items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                        optMode === m.id
                          ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                          : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                  <Link
                    href={`/join?voyage=${encodeURIComponent(activeScenario.id)}`}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                  >
                    <Anchor className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                    <span>Claim Legs</span>
                  </Link>
                </div>
              </div>

              {searchNotice && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#D84F29]/40 bg-[#D84F29]/10 px-3.5 py-2 text-xs font-semibold text-[#D84F29]"
                >
                  {searchNotice}
                </div>
              )}

              {/* Dual-Jurisdiction Basin Authority Resolution Callout */}
              {(destBasin?.id === 'lake-ontario' ||
                destBasin?.id === 'gulf-of-mexico' ||
                activeAuthorityNote ||
                lastDestResolution?.authorityNote) && (
                <div className="rounded-xl border border-[#C39F58]/70 bg-[#F2F4E7] px-3.5 py-2.5 text-xs text-[#2D4E5E]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#09384E] flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-[#8C6B2C] shrink-0" aria-hidden="true" />
                      <span>
                        Resolved Basin: {formattedDestBasinName} ({originNode?.shortName} &rarr; {destNode?.name})
                      </span>
                    </span>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6E521F]">
                      Canonical ID: {destBasin?.id ?? destinationNodeId}
                    </span>
                  </div>
                  {(activeAuthorityNote ?? lastDestResolution?.authorityNote) && (
                    <p className="mt-1 text-[11px] text-[#53717F] leading-relaxed">
                      {activeAuthorityNote ?? lastDestResolution?.authorityNote}
                    </p>
                  )}
                </div>
              )}
            </form>

            {/* Viewport-Fitted Split-Pane: Interactive Map (lg:col-span-8) + 4-Tab Inspector Rail (lg:col-span-4) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 min-w-0">
                <VoyageCorridorMap
                  activeScenario={activeScenario}
                  comparedCandidates={comparedCandidates}
                  vessel={vessel}
                  selectedLegIndex={selectedLegIndex}
                  onSelectLeg={handleSelectLegFromWorkspace}
                  startDateIso={startDateIso}
                  timeline={activeTimeline}
                  onApplyStartMonth={handleChangeStartDate}
                  customAnchorages={customAnchorages}
                  selectedIntermediateStops={selectedIntermediateStops}
                  pinDropMode={pinDropMode}
                  onMapClickPin={(lat, lon) => setPickedCoords({ lat, lon })}
                  onInspectStop={setInspectedStop}
                  liveWeatherSamplePoints={liveWeatherWindow?.samplePoints}
                  previewMonth={previewMonth}
                  onPreviewMonthChange={setPreviewMonth}
                  liveTrackerSnapshot={scopedLiveTrackerSnapshot}
                />
              </div>

              {/* Tabbed Chartroom Inspector Rail */}
              <aside
                aria-label="Chartroom inspector rail"
                className="lg:col-span-4 min-w-0 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden flex flex-col lg:max-h-[clamp(520px,calc(100dvh-195px),660px)]"
              >
                <div
                  role="tablist"
                  aria-label="Chartroom inspector panels"
                  className="grid grid-cols-4 border-b border-[#D4D7C5] bg-[#F2F4E7] shrink-0"
                >
                  {(
                    [
                      { id: 'telemetry', label: 'Telemetry', Icon: CloudSun },
                      { id: 'legs', label: 'Leg Details', Icon: Navigation },
                      { id: 'persona', label: 'Persona', Icon: Sparkles },
                      { id: 'vessel', label: 'Vessel Fit', Icon: Ship },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const isActive = inspectorTab === id;
                    return (
                      <button
                        key={id}
                        id={`inspector-tab-${id}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-controls={`inspector-panel-${id}`}
                        onClick={() => {
                          setInspectorTab(id);
                          if (id === 'persona') {
                            setPersonaStudioOpen(true);
                          }
                        }}
                        className={`flex flex-col items-center justify-center gap-0.5 px-1.5 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer border-r last:border-r-0 border-[#D4D7C5]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D84F29] ${
                          isActive
                            ? 'bg-[#09384E] text-[#FAFBF4]'
                            : 'text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <Icon
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive ? 'text-[#C39F58]' : 'text-[#1B576E]'
                            }`}
                            aria-hidden="true"
                          />
                          {id === 'legs' && selectedLegIndex !== null && (
                            <span
                              className={`rounded px-1 py-px text-[9px] font-bold tabular-nums ${
                                isActive
                                  ? 'bg-[#C39F58] text-[#09384E]'
                                  : 'bg-[#09384E] text-[#FAFBF4]'
                              }`}
                            >
                              L{selectedLegIndex + 1}
                            </span>
                          )}
                          {id === 'persona' && selectedPersonas.length > 0 && (
                            <span
                              className={`rounded px-1 py-px text-[9px] font-bold tabular-nums ${
                                isActive
                                  ? 'bg-[#C39F58] text-[#09384E]'
                                  : 'bg-[#09384E] text-[#FAFBF4]'
                              }`}
                            >
                              {selectedPersonas.length}
                            </span>
                          )}
                        </div>
                        <span className="truncate max-w-full">{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Scrollable Tabpanel Body */}
                <div
                  id={`inspector-panel-${inspectorTab}`}
                  role="tabpanel"
                  aria-labelledby={`inspector-tab-${inspectorTab}`}
                  className="flex-1 min-h-0 overflow-y-auto overflow-x-auto overscroll-contain p-3.5"
                >
                  {inspectorTab === 'telemetry' && (
                    <div className="space-y-4">
                      {/* Live Destination Weather Card */}
                      <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5">
                        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#D4D7C5]">
                          <div className="min-w-0">
                            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                              DESTINATION TELEMETRY
                            </p>
                            <h3 className="mt-1 font-display text-xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-1.5">
                              <CloudSun className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                              <span className="truncate">{destNode?.shortName ?? destinationNodeId}</span>
                            </h3>
                          </div>
                          <span className="shrink-0 rounded-md border border-[#1B576E]/30 bg-[#E3F0F0] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#1B576E]">
                            {getMarineModeLabel(weather?.marineMode)}
                          </span>
                        </div>

                        {weatherLoading && !weather ? (
                          <p className="mt-3 font-mono text-xs text-[#53717F]">
                            Sampling weather station…
                          </p>
                        ) : weather ? (
                          <div className="mt-3 space-y-2.5 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-2.5">
                                <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1">
                                  <Wind className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                                  <span>Wind</span>
                                </div>
                                <div className="mt-1 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                                  {weather.current.windSpeedKts !== null
                                    ? `${weather.current.windSpeedKts} kt ${weather.current.windDirectionCompass ?? ''}`
                                    : '—'}
                                </div>
                                <div className="font-mono text-[10px] text-[#53717F] tabular-nums">
                                  Gusts {weather.current.windGustsKts !== null ? `${weather.current.windGustsKts} kt` : '—'}
                                </div>
                              </div>

                              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-2.5">
                                <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1">
                                  <Gauge className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                                  <span>Barometer</span>
                                </div>
                                <div className="mt-1 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                                  {weather.current.pressureHpa !== null
                                    ? `${Math.round(weather.current.pressureHpa)} hPa`
                                    : '—'}
                                </div>
                                <div className="font-mono text-[10px] text-[#53717F]">
                                  {weather.current.pressureTrend ?? 'Steady'}
                                </div>
                              </div>
                            </div>

                            {weather.marineMode === 'inland-wind-only' ? (
                              <p className="text-[11px] text-[#2D4E5E] leading-relaxed">
                                Inland freshwater basin — ocean swell telemetry bypassed cleanly; wind &amp; pressure live via Open-Meteo.
                              </p>
                            ) : weather.current.waveHeightFt !== null ? (
                              <p className="font-mono text-[11px] text-[#2D4E5E] tabular-nums">
                                Seas: <strong>{weather.current.waveHeightFt} ft</strong>
                                {weather.buoyStationId ? ` (Station ${weather.buoyStationId})` : ''}
                              </p>
                            ) : null}

                            <p className="font-mono text-[10px] text-[#53717F] tabular-nums">
                              Target: {weather.pointLabel} ({weather.status})
                            </p>
                          </div>
                        ) : (
                          <p className="mt-3 text-xs text-[#53717F]">
                            Live telemetry unavailable offline; climatology wind &amp; seasonal gates remain fully active.
                          </p>
                        )}
                      </div>

                      {/* Saved Crew Scenarios Library Card */}
                      <CrewScenarioLibraryCard
                        savedScenarios={savedScenarios}
                        activeScenarioId={activeScenario.id}
                        currentCrew={
                          crew
                            ? {
                                id: crew.id,
                                handle: crew.handle,
                                isSkipper: crew.isSkipper,
                              }
                            : null
                        }
                        onLoadScenario={handleLoadSavedScenario}
                        onEditScenario={handleEditSavedScenario}
                        onDuplicateScenario={handleDuplicateSavedScenario}
                        onDeleteScenario={handleDeleteSavedScenario}
                      />
                    </div>
                  )}

                  {inspectorTab === 'legs' && (
                    <CorridorLegInspector
                      scenario={activeScenario}
                      timeline={activeTimeline}
                      vessel={vessel}
                      selectedLegIndex={selectedLegIndex}
                      onSelectLeg={setSelectedLegIndex}
                      onWeatherWindowLoaded={setLiveWeatherWindow}
                    />
                  )}

                  {inspectorTab === 'persona' && (
                    <div id="persona-pacing-studio" className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 px-3 py-2">
                        <div className="min-w-0">
                          <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                            PERSONA PACING STUDIO
                          </span>
                          <span className="block font-mono text-[10px] text-[#53717F] tabular-nums">
                            {selectedPersonas.length > 0
                              ? `${selectedPersonas.length} active · ${
                                  personaPlan.stormSummary.blockedLegs.length > 0
                                    ? `${personaPlan.stormSummary.blockedLegs.length} blocked`
                                    : personaPlan.stormSummary.cautionLegs.length > 0
                                      ? `${personaPlan.stormSummary.cautionLegs.length} caution`
                                      : `All ${personaPlan.timeline.legs.length} legs clear`
                                }`
                              : 'Go Slow / Go Fast Flagship trade-offs'}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-expanded={personaStudioOpen}
                          aria-controls="persona-pacing-studio-body"
                          onClick={() => setPersonaStudioOpen((prev) => !prev)}
                          className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          <span>{personaStudioOpen ? 'Hide' : 'Open'}</span>
                          {personaStudioOpen ? (
                            <ChevronUp className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      {personaStudioOpen && (
                        <div id="persona-pacing-studio-body">
                          <PersonaPacingStudio
                            selectedPersonas={selectedPersonas}
                            plan={personaPlan}
                            isFlagshipActive={isFlagshipActive}
                            isApplied={isPersonaApplied}
                            onTogglePersona={handleTogglePersona}
                            onResetPersonas={handleResetPersonas}
                            onApplyPlan={handleApplyPersonaPlan}
                            onSwitchToFlagship={() => handleSelectPreset(FLAGSHIP_VOYAGE_SCENARIO)}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {inspectorTab === 'vessel' && (
                    <VesselCompatibilityRibbon
                      vesselKey={vesselKey}
                      onSelectVesselKey={setVesselKey}
                      vessel={vessel}
                      activeScenario={activeScenario}
                      timeline={activeTimeline}
                      rejectedCorridors={searchResult.rejectedCorridors}
                    />
                  )}
                </div>
              </aside>
            </div>

            {/* Below Split-Pane (Full Width): Multi-Season Timeline */}
            <MultiSeasonTimeline
              scenario={activeScenario}
              timeline={activeTimeline}
              vessel={vessel}
              startDateIso={startDateIso}
              onChangeStartDate={handleChangeStartDate}
              selectedLegIndex={selectedLegIndex}
              onSelectLeg={handleSelectLegFromWorkspace}
              onSelectLayoverHub={handleSwitchLayoverHub}
              activeLayoverHubId={activeScenario.layovers[0]?.nodeId}
              onAdjustLayoverResume={handleAdjustLayoverResume}
              onOpenStopCustomizer={handleOpenStopCustomizer}
            />

            {/* Route Deep-Dive Command Deck (All 7 Dossier Panels Intact) */}
            <section
              id="route-deep-dive-deck"
              aria-label="Route Deep-Dive Command Deck"
              className="scroll-mt-[calc(var(--nav-height)+56px)] rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5 sm:p-6 space-y-5"
            >
              <div className="space-y-3.5 pb-4 border-b border-[#D4D7C5]">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                      FLAGSHIP-CALIBER EXPEDITION DOSSIER
                    </p>
                    <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
                      ROUTE DEEP-DIVE COMMAND DECK
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] text-[#53717F] tabular-nums">
                    Kitty Est. ${Math.round(activeBudgetSummary.costPerCrewPerDayUsd).toLocaleString()}/crew/day ({crewCount} crew)
                  </span>
                </div>

                <HorizontalScrollRail
                  label="route deep-dive sections"
                  activeKey={deepDiveTab}
                  itemCount={7}
                >
                  <div
                    role="tablist"
                    aria-label="Route deep-dive sections"
                    className="flex items-center gap-1.5 w-max"
                  >
                    {(
                      [
                        { id: 'ports', label: 'Port & Marina Dossiers', Icon: Anchor },
                        { id: 'customizer', label: 'Stop Customizer', Icon: SlidersHorizontal },
                        { id: 'budget', label: 'Cruising Kitty & Budget', Icon: Wallet },
                        { id: 'watchbill', label: 'Watch Bill & Checklist', Icon: ClipboardCheck },
                        { id: 'playbooks', label: 'Corridor Playbooks', Icon: BookOpen },
                        { id: 'provisioning', label: 'Provisioning & Galley', Icon: Fuel },
                        { id: 'crew', label: 'Crew Leg Sign-Up', Icon: Users },
                      ] as const
                    ).map(({ id, label, Icon }) => {
                      const isActive = deepDiveTab === id;
                      return (
                        <button
                          key={id}
                          id={`deep-dive-tab-${id}`}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-controls={`deep-dive-panel-${id}`}
                          data-rail-active={isActive ? 'true' : undefined}
                          onClick={() => setDeepDiveTab(id)}
                          className={`inline-flex shrink-0 whitespace-nowrap min-h-[44px] sm:min-h-[40px] items-center gap-1 sm:gap-1.5 rounded-full border px-2.5 sm:px-4 py-1.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.04em] sm:tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                            isActive
                              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                              : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                          }`}
                        >
                          <Icon
                            className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#C39F58]' : 'text-[#1B576E]'}`}
                            aria-hidden="true"
                          />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </HorizontalScrollRail>
              </div>

              <div
                id={`deep-dive-panel-${deepDiveTab}`}
                role="tabpanel"
                aria-labelledby={`deep-dive-tab-${deepDiveTab}`}
              >
                {deepDiveTab === 'ports' && (
                  <RoutePortDossiersPanel
                    scenario={activeScenario}
                    vessel={vessel}
                    initialNodeId={preferredPortId}
                    requestedNode={requestedNode}
                    onActiveNodeChange={setActivePortId}
                    onManualNodeSelect={handleManualPortSelect}
                  />
                )}
                {deepDiveTab === 'customizer' && (
                  <StopCustomizerPanel
                    scenario={activeScenario}
                    timeline={activeTimeline}
                    vessel={vessel}
                    customAnchorages={customAnchorages}
                    onUpdateCorridorRef={handleUpdateCorridorRef}
                    onResetAllNights={handleResetAllNights}
                    onCustomAnchorageCreated={(pin) =>
                      setCustomAnchorages((prev) =>
                        prev.some((p) => p.id === pin.id) ? prev : [...prev, pin]
                      )
                    }
                    onCustomAnchorageDeleted={(pinId) =>
                      setCustomAnchorages((prev) =>
                        prev.filter((p) => p.id !== pinId)
                      )
                    }
                    pinDropMode={pinDropMode}
                    onTogglePinDropMode={setPinDropMode}
                    pickedCoords={pickedCoords}
                    onClearPickedCoords={() => setPickedCoords(null)}
                    selectedLegIndex={selectedLegIndex}
                    onSelectLeg={setSelectedLegIndex}
                    onInspectStop={setInspectedStop}
                  />
                )}
                {deepDiveTab === 'budget' && (
                  <VoyageBudgetPanel
                    summary={activeBudgetSummary}
                    options={budgetOptions}
                    onChangeOptions={setBudgetOptions}
                    onOpenDossier={handleOpenCurrentPrintableDossier}
                  />
                )}
                {deepDiveTab === 'watchbill' && (
                  <WatchBillChecklistPanel
                    scenario={activeScenario}
                    timeline={activeTimeline}
                    ledger={activeLedger}
                    vessel={vessel}
                    isSavedScenario={savedScenarios.some(
                      (s) => s.id === activeScenario.id
                    )}
                    onReadinessChange={handleReadinessSnapshotChange}
                    onOpenDossier={handleOpenCurrentPrintableDossier}
                  />
                )}
                {deepDiveTab === 'playbooks' && (
                  <CorridorPlaybookPanel
                    scenario={activeScenario}
                    initialPlaybookId={preferredPlaybookId}
                    requestedPlaybook={requestedPlaybook}
                    onActivePlaybookChange={setActivePlaybookId}
                    onManualPlaybookSelect={handleManualPlaybookSelect}
                  />
                )}
                {deepDiveTab === 'provisioning' && (
                  <VoyageProvisioningPanel
                    scenario={activeScenario}
                    timeline={activeTimeline}
                    vessel={vessel}
                    crewCount={crewCount}
                    onCrewCountChange={handleCrewCountChange}
                    onGalleyDraftChange={handleGalleyDraftChange}
                    onOpenDossier={handleOpenCurrentPrintableDossier}
                  />
                )}
                {deepDiveTab === 'crew' && (
                  <VoyageCrewInterestPanel
                    scenario={activeScenario}
                    timeline={activeTimeline}
                    isSavedScenario={savedScenarios.some(
                      (s) => s.id === activeScenario.id
                    )}
                    onRequestSaveScenario={() => {
                      handleOpenSavePanel();
                      if (typeof window !== 'undefined') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                  />
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2 — Crew Ballot & Side-by-Side Scenario Comparator */}
        {workspaceMode === 'ballot' && (
          <div
            id="voyage-workspace-panel-ballot"
            role="tabpanel"
            aria-labelledby="voyage-workspace-tab-ballot"
            className="space-y-6"
          >
            <section
              id="route-ballot"
              aria-label="Live Crew Expedition Ballot"
              className="scroll-mt-[calc(var(--nav-height)+56px)]"
            >
              <AlternateRouteBallot
                curatedPresets={curatedPresetSummaries}
                savedScenarios={savedScenarios}
                activeScenarioId={activeScenario.id}
                namingMode={namingMode}
                tallies={tallies}
                myVotes={myVotes}
                totalUniqueBackers={totalUniqueBackers}
                totalTopPicks={totalTopPicks}
                busyVoyageId={busyVoyageId}
                voteFeedback={voteFeedback}
                signedInDisplayName={crew?.displayName ?? null}
                onSelectPreset={handleSelectPreset}
                onSelectSavedScenario={handleLoadSavedScenario}
                onVote={handleVoteRoute}
                onRemoveVote={handleRemoveVote}
                onCopyRouteLink={handleCopyRouteBallotLink}
                onInspectOnMap={handleInspectOnMap}
              />
            </section>

            <ScenarioComparatorDrawer
              activeScenario={activeScenario}
              activeTimeline={activeTimeline}
              activeLedger={activeLedger}
              activeBudgetSummary={activeBudgetSummary}
              comparedCandidates={comparedCandidates}
              selectedCandidateId={activeScenario.id}
              onSelectCandidate={(cand) => {
                setSelectedCandidateId(cand.id);
                setActivePresetId(
                  CURATED_VOYAGE_PRESETS.some((p) => p.id === cand.id) ? cand.id : null
                );
                setActiveVariantCode(
                  cand.id.startsWith('variant-a1')
                    ? 'A1'
                    : cand.id.startsWith('variant-a3')
                      ? 'A3'
                      : cand.id.startsWith('variant-a4')
                        ? 'A4'
                        : cand.id.startsWith('variant-b3')
                          ? 'B3_CHICAGO'
                          : cand.id.startsWith('variant-c2')
                            ? 'C2'
                            : cand.id.startsWith('variant-c3')
                              ? 'C3'
                              : null
                );
                setSelectedLegIndex(null);
                setPreviewMonth(null);
                resetPanelFocusForRouteSwitch();
                setActivePortId(cand.scenario.destinationNodeId);
                setActivePlaybookId(pickDefaultCorridorPlaybookId(cand.scenario));
              }}
              vessel={vessel}
              shareUrl={shareUrl}
              onLoadVariant={handleLoadVariant}
              activeVariantCode={activeVariantCode}
              tallies={tallies}
              myVotes={myVotes}
              onVote={(voyageId, tier) => handleVoteRoute(voyageId, tier)}
              onRemoveVote={handleRemoveVote}
              customAnchorages={customAnchorages}
              onOpenDossier={handleOpenCurrentPrintableDossier}
              onInspectOnMap={handleInspectOnMap}
            />
          </div>
        )}
      </div>

      <AnchorageDetailModal
        stop={inspectedStop}
        onClose={() => setInspectedStop(null)}
      />

      <OfflineFieldPackDrawer
        isOpen={offlineDrawerOpen}
        onClose={handleCloseOfflineDrawer}
        activeScenario={activeScenario}
        activeTimeline={activeTimeline}
        activeLedger={activeLedger}
        vessel={vessel}
        vesselKey={vesselKey}
        startDateIso={startDateIso}
        namingMode={namingMode}
        customAnchorages={customAnchorages}
        budgetOptions={budgetOptions}
        readinessSnapshot={readinessSnapshot}
        galleySnapshot={galleySnapshot}
      />
    </div>
  );
}
