'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Anchor,
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  CloudSun,
  Compass,
  Fuel,
  Gauge,
  Globe,
  Navigation,
  Search,
  Sparkles,
  Users,
  Wind,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import CorridorLegInspector from '@/components/voyages/CorridorLegInspector';
import CorridorPlaybookPanel from '@/components/voyages/CorridorPlaybookPanel';
import MultiSeasonTimeline from '@/components/voyages/MultiSeasonTimeline';
import RoutePortDossiersPanel from '@/components/voyages/RoutePortDossiersPanel';
import ScenarioComparatorDrawer from '@/components/voyages/ScenarioComparatorDrawer';
import VesselCompatibilityRibbon, {
  getVerdictBadgeClasses,
  getVesselProfileByKey,
  VerdictIcon,
  type VesselProfileKey,
} from '@/components/voyages/VesselCompatibilityRibbon';
import VoyageCorridorMap from '@/components/voyages/VoyageCorridorMap';
import VoyageCrewInterestPanel from '@/components/voyages/VoyageCrewInterestPanel';
import VoyageProvisioningPanel from '@/components/voyages/VoyageProvisioningPanel';
import { BASIN_BY_ID, BASIN_REGISTRY } from '@/data/network/basins-and-aliases';
import {
  CORRIDOR_EDGE_MAP,
  getRouteGraph,
} from '@/data/network/corridors';
import { NAV_NODE_MAP, NAV_NODES } from '@/data/network/nodes';
import {
  buildGibraltarVariantWithLayoverHub,
  buildScenarioFromVariant,
  buildScenarioWithAdjustedLayover,
  CURATED_VOYAGE_PRESETS,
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
import { computeVoyageTimeline } from '@/lib/layover-engine';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import type { LiveMarineWeatherResponse } from '@/types/pilotage';
import type {
  CorridorRef,
  LayoverBlock,
  NamingDisplayMode,
  RankedRouteCandidate,
  RouteOptimizationMode,
  VoyageScenario,
} from '@/types/routing';

export interface SavedScenarioSummary {
  id: string;
  slug: string;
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

export interface InitialVoyageHydration {
  explicitCuratedPreset: VoyageScenario | null;
  pendingSavedScenarioParam: string | null;
  initialPreset: VoyageScenario;
  originNodeId: string;
  destinationNodeId: string;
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
  const pendingSavedScenarioParam =
    rawScenario && !explicitCuratedPreset ? rawScenario : null;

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

  const basePreset = explicitCuratedPreset ?? VOYAGE_A2_SCENARIO;

  const resolvedOrigin = params.origin
    ? resolveDestinationQuery(params.origin, NAV_NODES, BASIN_REGISTRY)
    : null;
  const resolvedDest = params.dest
    ? resolveDestinationQuery(params.dest, NAV_NODES, BASIN_REGISTRY)
    : null;

  const originNodeId = resolvedOrigin?.nodeId ?? basePreset.originNodeId;
  const destinationNodeId = resolvedDest?.nodeId ?? basePreset.destinationNodeId;

  const matchedPairPreset =
    explicitCuratedPreset ??
    (!pendingSavedScenarioParam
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
    : pendingSavedScenarioParam
      ? null
      : matchedPairPreset?.id ?? null;

  return {
    explicitCuratedPreset,
    pendingSavedScenarioParam,
    initialPreset,
    originNodeId,
    destinationNodeId,
    startDateIso,
    namingMode,
    optMode,
    activePresetId,
  };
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

type DeepDiveTabKey = 'ports' | 'playbooks' | 'provisioning' | 'crew';

export default function VoyageModelerClient() {
  const searchParams = useSearchParams();
  const { crew, openAuthModal } = useCrew();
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

  const initialPreset = initialHydration.initialPreset;
  const initialOriginId =
    initialVariantScenario?.originNodeId ?? initialHydration.originNodeId;
  const initialDestId =
    initialVariantScenario?.destinationNodeId ??
    initialHydration.destinationNodeId;
  const initialNaming = initialHydration.namingMode;
  const initialMode = initialHydration.optMode;

  const initialScenarioParamRef = useRef<string | null>(
    initialVariantScenario ? null : initialHydration.pendingSavedScenarioParam
  );
  const [awaitingSavedHydration, setAwaitingSavedHydration] = useState<boolean>(
    initialVariantScenario
      ? false
      : Boolean(initialHydration.pendingSavedScenarioParam)
  );

  const [originNodeId, setOriginNodeId] = useState<string>(initialOriginId);
  const [destinationNodeId, setDestinationNodeId] = useState<string>(initialDestId);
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
    initialVariantScenario ? null : initialHydration.activePresetId
  );
  const [activeVariantCode, setActiveVariantCode] =
    useState<ExtendedVariantCode | null>(initialVariantCode);
  const [customLoadedScenario, setCustomLoadedScenario] =
    useState<VoyageScenario | null>(initialVariantScenario);
  const [startDateIso, setStartDateIso] = useState<string>(
    initialVariantScenario?.defaultStartDateIso ?? initialHydration.startDateIso
  );
  const [namingMode, setNamingMode] = useState<NamingDisplayMode>(initialNaming);
  const [optMode, setOptMode] = useState<RouteOptimizationMode>(initialMode);
  const [vesselKey, setVesselKey] = useState<VesselProfileKey>('sur-la-mer');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(
    initialVariantScenario?.id ?? initialHydration.activePresetId ?? ''
  );
  const [selectedLegIndex, setSelectedLegIndex] = useState<number | null>(null);
  const [deepDiveTab, setDeepDiveTab] = useState<DeepDiveTabKey>('ports');

  const optModeRef = useRef<RouteOptimizationMode>(optMode);
  optModeRef.current = optMode;
  const fallbackStartDateRef = useRef<string>(initialPreset.defaultStartDateIso);
  fallbackStartDateRef.current = initialPreset.defaultStartDateIso;

  // Live weather state
  const [weather, setWeather] = useState<LiveMarineWeatherResponse | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(false);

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

  const vessel = useMemo(() => getVesselProfileByKey(vesselKey), [vesselKey]);

  // Run 2-stage multi-season Pareto pathfinder for current (origin, dest, startDate, optMode, vessel)
  const searchResult = useMemo(() => {
    return findNavigableRoutes(
      {
        originNodeId,
        destinationNodeId,
        startDateIso,
        mode: optMode,
        allowMultiSeasonLayovers: true,
        maxCandidates: 3,
      },
      routeGraph,
      vessel
    );
  }, [originNodeId, destinationNodeId, startDateIso, optMode, routeGraph, vessel]);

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

    // Include curated presets matching the active origin/destination pair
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
    savedScenarios,
    originNodeId,
    destinationNodeId,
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
  }, []);

  const handleChangeOptMode = useCallback(
    (nextMode: RouteOptimizationMode) => {
      setOptMode(nextMode);
      if (nextMode === 'mast-up-only' && activeCandidate?.mastUnstepRequired) {
        setActivePresetId(null);
        setSelectedCandidateId('');
        setSelectedLegIndex(null);
      }
    },
    [activeCandidate]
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
    if (activeScenario.id) params.set('scenario', activeScenario.id);
    if (comparedCandidates.length > 1) {
      params.set(
        'compare',
        comparedCandidates.map((c) => c.id).join(',')
      );
    }
    if (activeVariantCode) params.set('variant', activeVariantCode);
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
    activeScenario.id,
    activeVariantCode,
    comparedCandidates,
    startDateIso,
    namingMode,
    optMode,
  ]);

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
    setSelectedCandidateId(scenario.id);
    setSelectedLegIndex(null);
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
  }, []);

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
    setSelectedLegIndex(null);

    // Auto-select matching curated preset if one exists for this pair
    const matchingPreset = CURATED_VOYAGE_PRESETS.find(
      (p) =>
        p.originNodeId === resOrigin.nodeId &&
        p.destinationNodeId === resDest.nodeId
    );
    if (matchingPreset) {
      setActivePresetId(matchingPreset.id);
      setSelectedCandidateId(matchingPreset.id);
      setStartDateIso(matchingPreset.defaultStartDateIso);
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
    setSelectedCandidateId(preset.id);
    setCustomLoadedScenario(null);
    setStartDateIso(preset.defaultStartDateIso);
    setSelectedLegIndex(null);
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
      setCustomLoadedScenario(variantScenario);
      setSelectedCandidateId(variantScenario.id);
      setStartDateIso(variantScenario.defaultStartDateIso);
      setSelectedLegIndex(null);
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
    [vessel]
  );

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
      setCustomLoadedScenario(
        nextScenario.isCuratedPreset ? null : nextScenario
      );
      setSelectedCandidateId(nextScenario.id);
      setSelectedLegIndex(null);
    },
    [activeScenario]
  );

  const handleAdjustLayoverResume = useCallback(
    (monthIndex: number, day: number) => {
      const adjusted = buildScenarioWithAdjustedLayover(
        activeScenario,
        monthIndex,
        day
      );
      setActivePresetId(null);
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
    setCustomLoadedScenario(null);
    setSelectedCandidateId('');
    setSelectedLegIndex(null);
  };

  const handleOpenSavePanel = () => {
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: 'Sign in with your crew account to save and share custom multi-destination voyage scenarios.',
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
      setSaveStatus({ kind: 'error', message: 'Enter a scenario title (2–100 characters).' });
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
          message: data?.message || 'Unable to save scenario.',
        });
        return;
      }
      setSaveStatus({
        kind: 'saved',
        message: `Saved "${cleanTitle}" to crew scenarios.`,
      });
      await loadSavedScenarios();
    } catch {
      setSaveStatus({
        kind: 'error',
        message: 'Network error while saving scenario.',
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-20">
      {/* Sunlit Hydrographic Chartroom Header */}
      <section className="relative overflow-hidden border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C] mb-2">
                MULTI-DESTINATION MARITIME ROUTE MODELER &amp; SCENARIO COMPARATOR
              </p>
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl tracking-[0.04em] text-[#09384E] leading-[0.95] uppercase">
                VOYAGE ROUTE STUDIO
              </h1>
              <p className="text-base sm:text-lg text-[#1B576E] font-semibold mt-2">
                Model Any Port Pair Across 34 Maritime Nodes &amp; 46 Water-Following Corridors &mdash; Locks, Bridge Clearances, Multi-Season Layovers &amp; 2026 Tolls
              </p>
              <p className="text-sm text-[#2D4E5E] mt-2 leading-relaxed">
                Evaluate <em>S/V Sur La Mer</em> (49&apos;1&quot; &times; 7&apos;1&quot; Draft &times; 67&apos;0&quot; Op. Air Draft) from Santa Barbara to {formattedLakeName}, Florida to Toronto, Gibraltar westbound across the Atlantic trades, or the flagship 9,350 NM crossing to Amalfi.
              </p>
            </div>

            {/* Naming Jurisdiction Mode Toggle (Dual / International / U.S. Federal) */}
            <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                Basin Nomenclature Mode
              </span>
              <div
                role="group"
                aria-label="Basin naming jurisdiction toggle"
                className="inline-flex items-center rounded-full border border-[#B08B4B] bg-[#F2F4E7] p-1"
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
                    className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                      namingMode === item.id
                        ? 'bg-[#09384E] text-[#FAFBF4]'
                        : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="font-mono text-[11px] text-[#53717F]">
                Active basin labels: <strong className="text-[#09384E]">{formattedLakeName}</strong> &bull;{' '}
                <strong className="text-[#09384E]">{formattedGulfName}</strong>
              </p>
            </div>
          </div>

          <div className="brass-latitude-ruler my-7" />

          {/* Origin -> Destination Search Form + Optimization Mode Controls */}
          <form
            onSubmit={handleSearchSubmit}
            className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label
                  htmlFor="voyage-origin-input"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1"
                >
                  Origin Port or Basin
                </label>
                <div className="relative">
                  <Navigation
                    className="h-4 w-4 text-[#1B576E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="voyage-origin-input"
                    type="text"
                    list="voyage-node-suggestions"
                    aria-label="Origin port or basin"
                    placeholder="Santa Barbara, Miami, Gibraltar..."
                    value={originInput}
                    onChange={(e) => setOriginInput(e.target.value)}
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-9 pr-3 py-2.5 text-sm font-semibold text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                  />
                </div>
              </div>

              <div className="md:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={handleSwapEndpoints}
                  aria-label="Swap origin and destination"
                  title="Swap origin and destination"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] text-[#09384E] transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="md:col-span-5">
                <label
                  htmlFor="voyage-dest-input"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1"
                >
                  Destination (Port, Basin, or Alias)
                </label>
                <div className="relative">
                  <Search
                    className="h-4 w-4 text-[#8C6B2C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="voyage-dest-input"
                    type="search"
                    list="voyage-node-suggestions"
                    aria-label="Destination port or basin search"
                    placeholder='Try "Lake America", "Toronto", "Gulf of America", "Chicago"'
                    value={destInput}
                    onChange={(e) => setDestInput(e.target.value)}
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-9 pr-3 py-2.5 text-sm font-semibold text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors shadow-sm cursor-pointer"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Model Route</span>
                </button>
              </div>
            </div>

            <datalist id="voyage-node-suggestions">
              {QUICK_DESTINATION_SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
              {NAV_NODES.map((n) => (
                <option key={n.id} value={n.name} />
              ))}
            </datalist>

            {/* Route Optimization Mode Row + Crew Save Trigger */}
            <div className="mt-4 pt-3.5 border-t border-[#D4D7C5] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mr-1">
                  Optimization:
                </span>
                {OPTIMIZATION_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleChangeOptMode(m.id)}
                    title={m.shortDesc}
                    aria-pressed={optMode === m.id}
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                      optMode === m.id
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                        : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenSavePanel}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#B08B4B] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                  <span>{crew ? 'Save Crew Scenario' : 'Sign In to Save'}</span>
                </button>
                <Link
                  href="/join"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#1B576E] transition-colors"
                >
                  <span>Claim a Berth</span>
                </Link>
              </div>
            </div>

            {searchNotice && (
              <div className="mt-3 rounded-xl border border-[#D84F29]/40 bg-[#D84F29]/10 px-3.5 py-2 text-xs font-semibold text-[#D84F29]">
                {searchNotice}
              </div>
            )}

            {/* Dual-Jurisdiction Basin Authority Resolution Callout */}
            {(destBasin?.id === 'lake-ontario' ||
              destBasin?.id === 'gulf-of-mexico' ||
              activeAuthorityNote) && (
              <div className="mt-3 rounded-xl border border-[#C39F58]/70 bg-[#F2F4E7] px-4 py-3 text-xs text-[#2D4E5E]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#09384E] flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                    <span>
                      Resolved Basin: {formattedDestBasinName} ({originNode?.shortName} &rarr; {destNode?.name})
                    </span>
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C]">
                    Canonical ID: {destBasin?.id ?? destinationNodeId}
                  </span>
                </div>
                {activeAuthorityNote && (
                  <p className="mt-1 text-[11px] text-[#53717F] leading-relaxed">
                    {activeAuthorityNote}
                  </p>
                )}
              </div>
            )}
          </form>

          {/* Optional Crew Save Scenario Drawer */}
          {savePanelOpen && crew && (
            <form
              onSubmit={handleSaveScenarioSubmit}
              className="mt-4 rounded-2xl border border-[#B08B4B] bg-[#FAFBF4] p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5">
                  <BookmarkCheck className="h-4 w-4 text-[#1B7A5E]" aria-hidden="true" />
                  <span>Save Modeled Scenario as @{crew.handle}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setSavePanelOpen(false)}
                  className="font-mono text-[11px] text-[#53717F] hover:text-[#09384E] cursor-pointer"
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
                    Scenario Title
                  </label>
                  <input
                    id="save-scenario-title"
                    type="text"
                    required
                    maxLength={100}
                    value={saveTitle}
                    onChange={(e) => setSaveTitle(e.target.value)}
                    placeholder="Scenario Title (e.g., Fall 2027 Gibraltar -> Antigua -> Toronto)"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-sm text-[#09384E] focus:border-[#1B576E] focus:bg-[#FAFBF4] focus:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="save-scenario-desc"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1"
                  >
                    Crew Notes (Optional)
                  </label>
                  <input
                    id="save-scenario-desc"
                    type="text"
                    maxLength={400}
                    value={saveDescription}
                    onChange={(e) => setSaveDescription(e.target.value)}
                    placeholder="Optional crew notes (e.g., winter haul-out preference)"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-sm text-[#09384E] focus:border-[#1B576E] focus:bg-[#FAFBF4] focus:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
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
                    Saved to shared crew library ({activeScenario.corridorRefs.length} corridors, {activeScenario.layovers.length} layovers)
                  </span>
                )}
                <button
                  type="submit"
                  disabled={saveStatus.kind === 'saving'}
                  className="rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] disabled:opacity-60 px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white cursor-pointer"
                >
                  {saveStatus.kind === 'saving' ? 'Saving…' : 'Save Scenario'}
                </button>
              </div>
              {saveStatus.message && (
                <p
                  className={`mt-2 text-xs font-semibold ${
                    saveStatus.kind === 'error' ? 'text-[#D84F29]' : 'text-[#1B7A5E]'
                  }`}
                >
                  {saveStatus.message}
                </p>
              )}
            </form>
          )}

          {/* 5 Curated Preset Cards */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2.5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                5 CURATED EXPEDITION &amp; CORRIDOR PRESETS
              </p>
              <span className="font-mono text-[10px] text-[#53717F]">
                1-click multi-basin load
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {curatedPresetSummaries.map(({ preset, timeline: presetTimeline }) => {
                const isSelected = activeScenario.id === preset.id;
                const badge = getVerdictBadgeClasses(presetTimeline.overallVerdict);
                const displayTitle =
                  preset.id === 'sb-to-lake-america-seaway'
                    ? `Santa Barbara → ${formattedLakeName}`
                    : preset.id === 'sb-to-amalfi-2027'
                      ? 'Santa Barbara → Amalfi (Flagship)'
                      : preset.id === 'fl-to-toronto-seaway'
                        ? 'Florida → Toronto (Seaway Mast-Up)'
                        : preset.id === 'fl-to-toronto-erie'
                          ? 'Florida → Toronto (Erie Mast-Down)'
                          : 'Gibraltar → Toronto (Trades + Layover)';

                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPreset(preset)}
                    className={`text-left rounded-2xl border p-3.5 transition-colors cursor-pointer flex flex-col justify-between gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      isSelected
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`font-mono text-[10px] font-bold uppercase tracking-[0.1em] tabular-nums ${
                            isSelected ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
                          }`}
                        >
                          {presetTimeline.totalDistanceNM.toLocaleString()} NM
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                            isSelected
                              ? 'border-[#C39F58]/60 bg-[#FAFBF4]/10 text-[#FAFBF4]'
                              : `${badge.bg} ${badge.text} ${badge.border}`
                          }`}
                        >
                          <VerdictIcon
                            verdict={presetTimeline.overallVerdict}
                            className="h-2.5 w-2.5"
                          />
                          <span>
                            {presetTimeline.overallVerdict === 'CONDITIONAL_MAST_DOWN'
                              ? 'MAST DOWN'
                              : presetTimeline.overallVerdict}
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 font-bold text-xs leading-snug">
                        {displayTitle}
                      </div>
                    </div>

                    <div
                      className={`font-mono text-[10px] tabular-nums ${
                        isSelected ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                      }`}
                    >
                      {preset.corridorRefs.length} legs &bull; {presetTimeline.totalLocks} locks
                      {preset.layovers.length > 0 ? ' • Layover' : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Main Chartroom Content Stack */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
        {/* 1. Vessel Compatibility Ribbon */}
        <VesselCompatibilityRibbon
          vesselKey={vesselKey}
          onSelectVesselKey={setVesselKey}
          vessel={vessel}
          activeScenario={activeScenario}
          timeline={activeTimeline}
          rejectedCorridors={searchResult.rejectedCorridors}
        />

        {/* 2. Interactive Map + Live Destination Weather Sidebar */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-9">
            <VoyageCorridorMap
              activeScenario={activeScenario}
              comparedCandidates={comparedCandidates}
              vessel={vessel}
              selectedLegIndex={selectedLegIndex}
              onSelectLeg={setSelectedLegIndex}
            />
          </div>

          {/* Live Destination Weather & Saved Scenarios Rail */}
          <aside className="xl:col-span-3 space-y-5">
            {/* Live Weather Card */}
            <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#D4D7C5]">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                    DESTINATION TELEMETRY
                  </p>
                  <h3 className="mt-1 font-display text-xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-1.5">
                    <CloudSun className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                    <span>{destNode?.shortName ?? destinationNodeId}</span>
                  </h3>
                </div>
                <span className="rounded-md border border-[#1B576E]/30 bg-[#E3F0F0] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#1B576E]">
                  {getMarineModeLabel(weather?.marineMode)}
                </span>
              </div>

              {weatherLoading && !weather ? (
                <p className="mt-3 font-mono text-xs text-[#53717F]">
                  Sampling weather station…
                </p>
              ) : weather ? (
                <div className="mt-3.5 space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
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

            {/* Saved Crew Scenarios Card */}
            <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5">
              <div className="pb-3 border-b border-[#D4D7C5]">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  CREW LIBRARY
                </p>
                <h3 className="mt-1 font-display text-xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                  <span>Saved Scenarios ({savedScenarios.length})</span>
                </h3>
              </div>

              {savedScenarios.length === 0 ? (
                <p className="mt-3 text-xs text-[#53717F] leading-relaxed">
                  No custom crew scenarios saved yet. Sign in to pin custom layover dates or multi-destination variations.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {savedScenarios.slice(0, 5).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleLoadSavedScenario(s)}
                      className="w-full text-left rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 hover:bg-[#E3F0F0] p-2.5 transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-xs text-[#09384E] leading-snug">
                        {s.title}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#53717F] tabular-nums">
                        @{s.authorHandle} &bull; {s.startDate}
                        {s.isOfficial ? ' • Official' : ''}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* 3. Multi-Season Timeline & 4-Gate Seasonal Controls */}
        <MultiSeasonTimeline
          scenario={activeScenario}
          timeline={activeTimeline}
          vessel={vessel}
          startDateIso={startDateIso}
          onChangeStartDate={handleChangeStartDate}
          selectedLegIndex={selectedLegIndex}
          onSelectLeg={setSelectedLegIndex}
          onSelectLayoverHub={handleSwitchLayoverHub}
          activeLayoverHubId={activeScenario.layovers[0]?.nodeId}
          onAdjustLayoverResume={handleAdjustLayoverResume}
        />

        {/* 4. Corridor Leg Inspector (Polars, 12-Month Climatology & Pilotage Brief) */}
        <CorridorLegInspector
          scenario={activeScenario}
          timeline={activeTimeline}
          vessel={vessel}
          selectedLegIndex={selectedLegIndex}
          onSelectLeg={setSelectedLegIndex}
        />

        {/* 5. Route Deep-Dive Command Deck (Dossiers, Playbooks, Provisioning & Crew Sign-Ups) */}
        <section
          aria-label="Route Deep-Dive Command Deck"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#D4D7C5]">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                FLAGSHIP-CALIBER EXPEDITION DOSSIER
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
                ROUTE DEEP-DIVE COMMAND DECK
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Route deep-dive sections"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { id: 'ports', label: 'Port & Marina Dossiers', Icon: Anchor },
                  { id: 'playbooks', label: 'Corridor Playbooks', Icon: BookOpen },
                  { id: 'provisioning', label: 'Provisioning & Watch Bill', Icon: Fuel },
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
                    onClick={() => setDeepDiveTab(id)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                      isActive
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                        : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${isActive ? 'text-[#C39F58]' : 'text-[#1B576E]'}`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            id={`deep-dive-panel-${deepDiveTab}`}
            role="tabpanel"
            aria-labelledby={`deep-dive-tab-${deepDiveTab}`}
          >
            {deepDiveTab === 'ports' && (
              <RoutePortDossiersPanel scenario={activeScenario} vessel={vessel} />
            )}
            {deepDiveTab === 'playbooks' && (
              <CorridorPlaybookPanel scenario={activeScenario} />
            )}
            {deepDiveTab === 'provisioning' && (
              <VoyageProvisioningPanel
                scenario={activeScenario}
                timeline={activeTimeline}
                vessel={vessel}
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

        {/* 6. Side-by-Side Scenario Comparator, Tolls Ledger, Clearances & GPX Export */}
        <ScenarioComparatorDrawer
          activeScenario={activeScenario}
          activeTimeline={activeTimeline}
          activeLedger={activeLedger}
          comparedCandidates={comparedCandidates}
          selectedCandidateId={activeScenario.id}
          onSelectCandidate={(cand) => {
            setSelectedCandidateId(cand.id);
            setActivePresetId(
              CURATED_VOYAGE_PRESETS.some((p) => p.id === cand.id) ? cand.id : null
            );
            setActiveVariantCode(null);
            setSelectedLegIndex(null);
          }}
          vessel={vessel}
          shareUrl={shareUrl}
          onLoadVariant={handleLoadVariant}
          activeVariantCode={activeVariantCode}
        />
      </div>
    </div>
  );
}
