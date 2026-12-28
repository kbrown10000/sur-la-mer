'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  Compass,
  DollarSign,
  Download,
  FileText,
  Fuel,
  Globe,
  Info,
  MapPin,
  Moon,
  BookOpen,
  Package,
  Plane,
  Printer,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Square,
  Sun,
  Utensils,
  Wallet,
  Waves,
  WifiOff,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  getVerdictBadgeClasses,
  getVesselProfileByKey,
  VerdictIcon,
  type VesselProfileKey,
} from '@/components/voyages/VesselCompatibilityRibbon';
import VoyageRouteSchematicSvg from '@/components/voyages/VoyageRouteSchematicSvg';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  extractBottomLabel,
  type AnchorageFitVerdict,
} from '@/lib/anchorage-suitability';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import { sanitizeMaintenanceReadinessAlerts } from '@/lib/maintenance-math';
import {
  generateMultiLegFloatPlanText,
  generateMultiLegVoyageGpx,
  getVoyageGpxFilename,
} from '@/lib/nautical-gpx';
import {
  findOfflineFieldPackByVoyageId,
  formatPackSizeKb,
  getOfflineFieldPack,
  listOfflineFieldPacks,
  type VoyageOfflineFieldPack,
} from '@/lib/offline-pack';
import { isBrowserOffline } from '@/lib/offline-queue';
import {
  COUNTDOWN_BUCKETS,
  COUNTDOWN_BUCKET_META,
  sanitizeChecklistStatusMap,
  sanitizeCustomReadinessItems,
} from '@/lib/readiness-checklist';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import {
  buildVoyageDossierData,
  isTransientDossierScenarioId,
  loadVoyageDossierDraft,
  mapVesselIdToQueryParam,
} from '@/lib/voyage-dossier';
import type { AnchorageProfile } from '@/types/anchorage-profile';
import { sanitizeWatchBillConfig } from '@/lib/watch-bill';
import {
  hasOwnForbiddenGalleyProtoKey,
  sanitizeGalleyCheckedIds,
  sanitizeGalleyPlanConfig,
} from '@/lib/galley-planner';
import type { VoyageBudgetOptions } from '@/types/budget';
import {
  DIETARY_TAG_META,
  SHOPPING_AISLE_CATEGORIES,
  SHOPPING_AISLE_META,
  type GalleyPlanConfig,
  type So49LockerId,
} from '@/types/galley';
import type {
  MaintenanceApiResponse,
  MaintenanceReadinessAlert,
} from '@/types/maintenance';
import type { PlannerAnchorage } from '@/types/planner';
import type {
  ChecklistItemStatus,
  CustomReadinessItem,
  VoyageReadinessApiResponse,
  WatchBillConfig,
} from '@/types/readiness';
import type {
  CorridorRef,
  LayoverBlock,
  VoyageScenario,
} from '@/types/routing';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface VoyageDossierPrintClientProps {
  initialScenario: VoyageScenario;
  initialStartDateIso: string;
  initialVesselKey: VesselProfileKey;
  scenarioParam?: string | null;
  draftKey?: string | null;
  offlinePackId?: string | null;
  needsRemoteScenarioFetch?: boolean;
  hasExplicitStartParam?: boolean;
  hasExplicitVesselParam?: boolean;
  initialCustomAnchorages?: PlannerAnchorage[];
}

function triggerBlobDownload(
  content: string,
  filename: string,
  mimeType: string
) {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function formatMoney(amount: number, currency: string): string {
  const prefix = currency === 'EUR' ? '€' : currency === 'CAD' ? 'CA$' : '$';
  return `${prefix}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatIsoDay(iso: string): string {
  return iso.slice(0, 10);
}

function getPrintableAnchorageFitClasses(verdict?: AnchorageFitVerdict): string {
  switch (verdict) {
    case 'GOOD_FIT':
      return 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#145F49]';
    case 'CAUTION_TIDE_OR_SCOPE':
      return 'border-[#8C6B2C]/45 bg-[#C39F58]/20 text-[#6E521F]';
    case 'MOORING_OR_STERN_TIE':
      return 'border-[#1B576E]/40 bg-[#E3F0F0] text-[#09384E]';
    case 'OUTER_ONLY_OR_DINGHY':
      return 'border-[#D84F29]/45 bg-[#D84F29]/10 text-[#BD3F1D]';
    case 'NO_GO_DRAFT_OR_BRIDGE':
      return 'border-[#9A3115] bg-[#BD3F1D] text-[#FAFBF4]';
    default:
      return 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E]';
  }
}

function formatPrintableProfileLabel(profile?: AnchorageProfile): string | null {
  switch (profile) {
    case 'wild-cove':
      return 'Wild Cove';
    case 'village-anchorage':
      return 'Village Anchorage';
    case 'mooring-field':
      return 'Mooring Field';
    case 'small-harbor':
      return 'Small Harbor';
    case 'marina-hub':
      return 'Marina Hub';
    case 'offshore-waypoint':
      return 'Offshore Waypoint';
    default:
      return null;
  }
}

export interface RemoteSavedScenarioPayload {
  id: string;
  slug: string;
  title: string;
  description?: string;
  authorHandle?: string;
  vesselProfileId?: string;
  originNodeId: string;
  destinationNodeId: string;
  corridorRefs: CorridorRef[];
  layovers: LayoverBlock[];
  startDate: string;
}

function convertRemoteScenario(raw: RemoteSavedScenarioPayload): VoyageScenario {
  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    tagline: raw.description || (raw.authorHandle ? `Saved by @${raw.authorHandle}` : 'Saved Crew Route'),
    vesselProfileId: raw.vesselProfileId || 'jeanneau-so-49',
    originNodeId: raw.originNodeId,
    destinationNodeId: raw.destinationNodeId,
    defaultStartDateIso:
      typeof raw.startDate === 'string' ? raw.startDate.slice(0, 10) : '',
    corridorRefs: raw.corridorRefs,
    layovers: raw.layovers ?? [],
    bounds: { lonMin: -125, lonMax: 20, latMin: 5, latMax: 55 },
  };
}

/**
 * Pure precedence resolver for remote saved-scenario hydration:
 * - Adopts the fetched scenario's saved startDate when ?start= was NOT explicitly provided.
 * - Adopts the fetched scenario's vesselProfileId when ?vessel= was NOT explicitly provided.
 * - Preserves explicit ?start= and ?vessel= URL overrides.
 */
export function resolveRemoteDossierHydration(params: {
  fetched: RemoteSavedScenarioPayload;
  currentStartDateIso: string;
  currentVesselKey: VesselProfileKey;
  hasExplicitStartParam: boolean;
  hasExplicitVesselParam: boolean;
}): {
  scenario: VoyageScenario;
  nextStartDateIso: string;
  nextVesselKey: VesselProfileKey;
} {
  const scenario = convertRemoteScenario(params.fetched);
  const nextStartDateIso =
    !params.hasExplicitStartParam && scenario.defaultStartDateIso
      ? scenario.defaultStartDateIso
      : params.currentStartDateIso;
  const nextVesselKey =
    !params.hasExplicitVesselParam && params.fetched.vesselProfileId
      ? mapVesselIdToQueryParam(params.fetched.vesselProfileId)
      : params.currentVesselKey;
  return { scenario, nextStartDateIso, nextVesselKey };
}

export default function VoyageDossierPrintClient({
  initialScenario,
  initialStartDateIso,
  initialVesselKey,
  scenarioParam = null,
  draftKey = null,
  offlinePackId = null,
  needsRemoteScenarioFetch = false,
  hasExplicitStartParam = false,
  hasExplicitVesselParam = false,
  initialCustomAnchorages = [],
}: VoyageDossierPrintClientProps) {
  const [scenario, setScenario] = useState<VoyageScenario>(initialScenario);
  const [startDateIso, setStartDateIso] = useState<string>(initialStartDateIso);
  const [vesselKey, setVesselKey] = useState<VesselProfileKey>(initialVesselKey);
  const [customAnchorages, setCustomAnchorages] = useState<PlannerAnchorage[]>(
    initialCustomAnchorages
  );
  const [budgetOptions, setBudgetOptions] = useState<
    Partial<VoyageBudgetOptions> | undefined
  >(undefined);
  const [watchBillConfig, setWatchBillConfig] = useState<
    Partial<WatchBillConfig> | undefined
  >(undefined);
  const [checklistStatus, setChecklistStatus] = useState<
    Record<string, ChecklistItemStatus> | undefined
  >(undefined);
  const [customChecklistItems, setCustomChecklistItems] = useState<
    CustomReadinessItem[] | undefined
  >(undefined);
  const [maintenanceAlerts, setMaintenanceAlerts] = useState<
    MaintenanceReadinessAlert[] | undefined
  >(undefined);
  const [galleyConfig, setGalleyConfig] = useState<
    Partial<GalleyPlanConfig> | undefined
  >(undefined);
  const [galleyCheckedIds, setGalleyCheckedIds] = useState<
    string[] | undefined
  >(undefined);
  const [loadedOfflinePack, setLoadedOfflinePack] =
    useState<VoyageOfflineFieldPack | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<
    'pending' | 'loaded' | 'missing' | 'none'
  >(offlinePackId || draftKey ? 'pending' : 'none');
  const draftProvidedPinsRef = useRef<boolean>(false);
  const draftProvidedReadinessRef = useRef<boolean>(false);
  const draftProvidedMaintenanceRef = useRef<boolean>(false);
  const draftProvidedGalleyRef = useRef<boolean>(false);
  const [remoteLoading, setRemoteLoading] = useState<boolean>(
    Boolean(!offlinePackId && needsRemoteScenarioFetch && scenarioParam)
  );

  // Section print visibility toggles (screen toolbar)
  const [showLockTables, setShowLockTables] = useState<boolean>(true);
  const [showCustomsChecklist, setShowCustomsChecklist] = useState<boolean>(true);
  const [showPortDossiers, setShowPortDossiers] = useState<boolean>(true);
  const [showBudget, setShowBudget] = useState<boolean>(true);
  const [showWatchAndChecklist, setShowWatchAndChecklist] = useState<boolean>(true);
  const [showGalleySheet, setShowGalleySheet] = useState<boolean>(true);
  const [showOfflineBriefings, setShowOfflineBriefings] = useState<boolean>(true);

  // Unified hydration: resolve explicit ?offlinePack= FIRST (from SSR props OR client URL when served
  // from SW cached /voyages/dossier shell offline), then sessionStorage draft, then remote saved scenario fetch.
  useEffect(() => {
    const controller = new AbortController();
    draftProvidedPinsRef.current = false;
    draftProvidedReadinessRef.current = false;
    draftProvidedMaintenanceRef.current = false;
    draftProvidedGalleyRef.current = false;
    setLoadedOfflinePack(null);

    const urlSearchParams =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : null;
    const effectiveOfflinePackId =
      offlinePackId || urlSearchParams?.get('offlinePack')?.trim() || null;
    const effectiveScenarioParam =
      scenarioParam || urlSearchParams?.get('scenario')?.trim() || null;

    const applyOfflinePack = (pack: VoyageOfflineFieldPack) => {
      setScenario(pack.scenario);
      if (typeof pack.startDateIso === 'string' && pack.startDateIso.trim()) {
        setStartDateIso(pack.startDateIso.slice(0, 10));
      }
      if (pack.vesselKey) {
        setVesselKey(pack.vesselKey);
      }
      if (Array.isArray(pack.customAnchorages)) {
        setCustomAnchorages(pack.customAnchorages);
        draftProvidedPinsRef.current = true;
      }
      setBudgetOptions(pack.budgetOptions);
      setWatchBillConfig(pack.watchBillConfig);
      setChecklistStatus(pack.checklistStatus);
      setCustomChecklistItems(pack.customChecklistItems);
      setMaintenanceAlerts(
        pack.maintenanceAlerts
          ? sanitizeMaintenanceReadinessAlerts(pack.maintenanceAlerts)
          : pack.dossier?.watchBillAndReadiness?.maintenanceAlerts
            ? sanitizeMaintenanceReadinessAlerts(
                pack.dossier.watchBillAndReadiness.maintenanceAlerts
              )
            : []
      );
      const packGalleyConfig =
        pack.galleyConfig ?? pack.dossier?.galleySheet?.config;
      const packGalleyChecked =
        pack.galleyCheckedIds ?? pack.dossier?.galleySheet?.checkedIds;
      setGalleyConfig(
        packGalleyConfig
          ? sanitizeGalleyPlanConfig(packGalleyConfig)
          : undefined
      );
      setGalleyCheckedIds(
        packGalleyChecked
          ? sanitizeGalleyCheckedIds(packGalleyChecked)
          : undefined
      );
      draftProvidedReadinessRef.current = true;
      draftProvidedMaintenanceRef.current = true;
      draftProvidedGalleyRef.current = Boolean(
        packGalleyConfig || packGalleyChecked
      );
      setLoadedOfflinePack(pack);
      setDraftNotice(null);
      setDraftStatus('loaded');
      setRemoteLoading(false);
    };

    if (effectiveOfflinePackId) {
      setDraftStatus('pending');
      setRemoteLoading(false);
      void (async () => {
        try {
          const pack = await getOfflineFieldPack(effectiveOfflinePackId);
          if (controller.signal.aborted) return;
          if (pack) {
            applyOfflinePack(pack);
            return;
          }
          setDraftStatus('missing');
          setDraftNotice(
            'Requested Offline Field Pack was not found in this browser’s IndexedDB cache. Displaying the default route instead — download the pack in Route Studio to cache it on this device.'
          );
        } catch {
          if (!controller.signal.aborted) {
            setDraftStatus('missing');
            setDraftNotice(
              'Requested Offline Field Pack could not be loaded from this browser’s IndexedDB cache.'
            );
          }
        }
      })();
      return () => controller.abort();
    }

    if (draftKey) {
      const loaded = loadVoyageDossierDraft(draftKey);
      if (loaded) {
        setScenario(loaded.scenario);
        if (typeof loaded.startDateIso === 'string' && loaded.startDateIso.trim()) {
          setStartDateIso(loaded.startDateIso.slice(0, 10));
        }
        if (loaded.vesselKey) {
          setVesselKey(loaded.vesselKey);
        }
        if (Array.isArray(loaded.customAnchorages)) {
          setCustomAnchorages(loaded.customAnchorages);
          draftProvidedPinsRef.current = loaded.customAnchorages.length > 0;
        }
        setBudgetOptions(loaded.budgetOptions);
        setWatchBillConfig(loaded.watchBillConfig);
        setChecklistStatus(loaded.checklistStatus);
        setCustomChecklistItems(loaded.customChecklistItems);
        if (Array.isArray(loaded.maintenanceAlerts) && loaded.maintenanceAlerts.length > 0) {
          setMaintenanceAlerts(
            sanitizeMaintenanceReadinessAlerts(loaded.maintenanceAlerts)
          );
          draftProvidedMaintenanceRef.current = true;
        } else {
          setMaintenanceAlerts(undefined);
        }
        setGalleyConfig(loaded.galleyConfig);
        setGalleyCheckedIds(loaded.galleyCheckedIds);
        draftProvidedGalleyRef.current = Boolean(
          loaded.galleyConfig ||
            (Array.isArray(loaded.galleyCheckedIds) &&
              loaded.galleyCheckedIds.length > 0)
        );
        draftProvidedReadinessRef.current = Boolean(
          loaded.watchBillConfig ||
            loaded.checklistStatus ||
            loaded.customChecklistItems
        );
        setDraftNotice(
          'Loaded your customized working draft (custom nights, anchorages, cruising kitty budget, watch bill, readiness checklist & galley sheet). Save the scenario in the Route Modeler for a permanent shareable dossier link.'
        );
        setDraftStatus('loaded');
        setRemoteLoading(false);
        return () => controller.abort();
      }
      setDraftStatus('missing');
      setBudgetOptions(undefined);
      setWatchBillConfig(undefined);
      setChecklistStatus(undefined);
      setCustomChecklistItems(undefined);
      setMaintenanceAlerts(undefined);
      setGalleyConfig(undefined);
      setGalleyCheckedIds(undefined);
    } else {
      setDraftStatus('none');
      setBudgetOptions(undefined);
      setWatchBillConfig(undefined);
      setChecklistStatus(undefined);
      setCustomChecklistItems(undefined);
      setMaintenanceAlerts(undefined);
      setGalleyConfig(undefined);
      setGalleyCheckedIds(undefined);
    }

    const missingDraftFallbackMessage =
      'This unsaved draft link is only stored in the original browser tab. Displaying the base route from URL parameters — save a crew scenario in the Route Modeler for permanent shareable links.';

    // Automatic Starlink-Down offline fallback if browser is offline and a cached pack exists
    if (isBrowserOffline()) {
      void (async () => {
        try {
          let cached = await findOfflineFieldPackByVoyageId(
            effectiveScenarioParam ?? initialScenario.id,
            initialVesselKey
          );
          if (!cached && !effectiveScenarioParam) {
            const allPacks = await listOfflineFieldPacks();
            cached = allPacks[0] ?? null;
          }
          if (!controller.signal.aborted && cached) {
            applyOfflinePack(cached);
          } else if (!controller.signal.aborted) {
            setRemoteLoading(false);
          }
        } catch {
          if (!controller.signal.aborted) {
            setRemoteLoading(false);
          }
        }
      })();
      return () => controller.abort();
    }

    if (!needsRemoteScenarioFetch || !scenarioParam) {
      if (draftKey) {
        setDraftNotice(missingDraftFallbackMessage);
      }
      setRemoteLoading(false);
      return () => controller.abort();
    }

    setRemoteLoading(true);

    const applyRemoteScenario = (fetched: RemoteSavedScenarioPayload) => {
      const hydrated = resolveRemoteDossierHydration({
        fetched,
        currentStartDateIso: initialStartDateIso,
        currentVesselKey: initialVesselKey,
        hasExplicitStartParam,
        hasExplicitVesselParam,
      });
      setScenario(hydrated.scenario);
      setStartDateIso(hydrated.nextStartDateIso);
      setVesselKey(hydrated.nextVesselKey);
      // Suppress the unsaved-draft warning if the remote saved scenario resolves cleanly
      setDraftNotice(null);
    };

    async function fetchSaved() {
      let resolvedRemote = false;
      try {
        if (UUID_REGEX.test(scenarioParam!)) {
          const res = await fetch(
            `/api/voyages/scenarios/${encodeURIComponent(scenarioParam!)}`,
            { signal: controller.signal, cache: 'no-store' }
          );
          if (res.ok) {
            const data = await res.json();
            if (!controller.signal.aborted && data?.scenario) {
              applyRemoteScenario(data.scenario as RemoteSavedScenarioPayload);
              resolvedRemote = true;
              return;
            }
          }
        }

        const listRes = await fetch('/api/voyages/scenarios', {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (listRes.ok) {
          const listData = await listRes.json();
          const list = Array.isArray(listData?.scenarios)
            ? (listData.scenarios as RemoteSavedScenarioPayload[])
            : [];
          const found = list.find(
            (s) => s.id === scenarioParam || s.slug === scenarioParam
          );
          if (!controller.signal.aborted && found) {
            applyRemoteScenario(found);
            resolvedRemote = true;
          }
        }
      } catch {
        // Offline / network failure: attempt IndexedDB Field Pack hydration before falling back to initialScenario
        try {
          const cached = await findOfflineFieldPackByVoyageId(
            scenarioParam ?? initialScenario.id,
            initialVesselKey
          );
          if (!controller.signal.aborted && cached) {
            applyOfflinePack(cached);
            resolvedRemote = true;
          }
        } catch {
          // Keep initialScenario fallback
        }
      } finally {
        if (!controller.signal.aborted) {
          if (draftKey && !resolvedRemote) {
            setDraftNotice(missingDraftFallbackMessage);
          }
          setRemoteLoading(false);
        }
      }
    }

    void fetchSaved();
    return () => controller.abort();
  }, [
    offlinePackId,
    draftKey,
    needsRemoteScenarioFetch,
    scenarioParam,
    initialScenario.id,
    initialStartDateIso,
    initialVesselKey,
    hasExplicitStartParam,
    hasExplicitVesselParam,
  ]);

  // Fetch custom pinned stops for the active scenario & its corridors
  const baseVoyageId = (typeof scenario.id === 'string' ? scenario.id : '').replace(
    /-custom$/,
    ''
  );
  const corridorIdsParam = useMemo(
    () =>
      Array.from(new Set(scenario.corridorRefs.map((r) => r.edgeId)))
        .slice(0, 30)
        .join(','),
    [scenario.corridorRefs]
  );

  useEffect(() => {
    if (isBrowserOffline()) return;
    if (draftStatus === 'pending') return;
    if (draftStatus === 'loaded' && draftProvidedPinsRef.current) return;
    const controller = new AbortController();
    const qs = new URLSearchParams();
    if (baseVoyageId) qs.set('voyageId', baseVoyageId);
    if (corridorIdsParam) qs.set('corridorIds', corridorIdsParam);

    fetch(`/api/passages/custom-anchorages?${qs.toString()}`, {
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
        // Silent offline fallback
      });

    return () => controller.abort();
  }, [baseVoyageId, corridorIdsParam, draftStatus]);

  // Hydrate persisted watch bill & readiness checklist from GET /api/voyages/readiness?voyageId=... (omitting leg!)
  useEffect(() => {
    if (isBrowserOffline()) return;
    if (draftStatus === 'pending') return;
    if (draftStatus === 'loaded' && draftProvidedReadinessRef.current) return;
    if (!baseVoyageId || isTransientDossierScenarioId(scenario.id)) return;

    const controller = new AbortController();
    fetch(`/api/voyages/readiness?voyageId=${encodeURIComponent(baseVoyageId)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((res) =>
        res.ok ? (res.json() as Promise<VoyageReadinessApiResponse>) : null
      )
      .then((data) => {
        if (controller.signal.aborted || !data?.success || !data.voyageRow) {
          return;
        }
        setChecklistStatus(
          sanitizeChecklistStatusMap(data.voyageRow.checklistItems)
        );
        setCustomChecklistItems(
          sanitizeCustomReadinessItems(data.voyageRow.customItems)
        );

        const selectedLegNum =
          data.voyageRow.watchConfig?.selectedWatchLegNumber;
        const legConfigs = data.legWatchConfigs ?? {};
        const pickedConfig =
          (typeof selectedLegNum === 'number' &&
            legConfigs[String(selectedLegNum)]) ||
          Object.values(legConfigs)[0] ||
          (data.voyageRow.watchConfig &&
          (data.voyageRow.watchConfig.system ||
            data.voyageRow.watchConfig.watchstanders)
            ? data.voyageRow.watchConfig
            : undefined);

        if (pickedConfig) {
          const sanitizedFull = sanitizeWatchBillConfig(pickedConfig);
          const preservedPartial: Partial<WatchBillConfig> = {
            ...sanitizedFull,
          };
          if (
            typeof pickedConfig.timezoneOffsetHours !== 'number' ||
            !Number.isFinite(pickedConfig.timezoneOffsetHours)
          ) {
            delete preservedPartial.timezoneOffsetHours;
          }
          if (
            typeof pickedConfig.legNumber !== 'number' ||
            !Number.isFinite(pickedConfig.legNumber)
          ) {
            delete preservedPartial.legNumber;
          }
          setWatchBillConfig(preservedPartial);
        }
      })
      .catch(() => {
        // Silent offline fallback
      });

    return () => controller.abort();
  }, [baseVoyageId, scenario.id, draftStatus]);

  // Hydrate live Ship Maintenance Log & Spares Ledger alerts when online & not provided by draft/offline pack
  useEffect(() => {
    if (isBrowserOffline()) return;
    if (draftStatus === 'pending') return;
    if (draftStatus === 'loaded' && draftProvidedMaintenanceRef.current) return;

    const controller = new AbortController();
    fetch('/api/yacht/maintenance', {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((res) =>
        res.ok ? (res.json() as Promise<MaintenanceApiResponse>) : null
      )
      .then((data) => {
        if (controller.signal.aborted || !data?.success) return;
        setMaintenanceAlerts(
          sanitizeMaintenanceReadinessAlerts(data.readinessAlerts ?? [])
        );
      })
      .catch(() => {
        // Silent offline fallback
      });

    return () => controller.abort();
  }, [draftStatus]);

  const vessel = useMemo(() => getVesselProfileByKey(vesselKey), [vesselKey]);

  const timeline = useMemo(
    () =>
      computeVoyageTimeline(
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        vessel,
        startDateIso
      ),
    [scenario, vessel, startDateIso]
  );

  const ledger = useMemo(
    () =>
      computeVoyageRegulatoryLedger(
        scenario,
        NAV_NODE_MAP,
        CORRIDOR_EDGE_MAP,
        vessel
      ),
    [scenario, vessel]
  );

  // Hydrate persisted localStorage galley preferences when not explicitly provided by draft/offline pack
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (remoteLoading) return;
    if (draftStatus === 'pending') return;
    if (draftStatus === 'loaded' && draftProvidedGalleyRef.current) return;
    try {
      const raw = window.localStorage.getItem(`sur-la-mer:galley:${baseVoyageId}`);
      if (!raw) {
        setGalleyConfig(undefined);
        setGalleyCheckedIds(undefined);
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed) ||
        hasOwnForbiddenGalleyProtoKey(parsed)
      ) {
        setGalleyConfig(undefined);
        setGalleyCheckedIds(undefined);
        return;
      }
      const record = parsed as Record<string, unknown>;
      const sanitized = sanitizeGalleyPlanConfig(record, {
        maxLegIndex: Math.max(0, scenario.corridorRefs.length - 1),
      });
      setGalleyConfig({
        dietaryTags: sanitized.dietaryTags,
        targetLegIndex: sanitized.targetLegIndex,
      });
      setGalleyCheckedIds(sanitizeGalleyCheckedIds(record.checkedIds));
    } catch {
      setGalleyConfig(undefined);
      setGalleyCheckedIds(undefined);
    }
  }, [baseVoyageId, scenario.corridorRefs.length, draftStatus, remoteLoading]);

  const dossier = useMemo(
    () =>
      buildVoyageDossierData(
        scenario,
        timeline,
        vessel,
        customAnchorages,
        ledger,
        {
          budgetOptions,
          watchBillConfig,
          checklistStatus,
          customChecklistItems,
          maintenanceAlerts,
          galleyConfig,
          galleyCheckedIds,
        }
      ),
    [
      scenario,
      timeline,
      vessel,
      customAnchorages,
      ledger,
      budgetOptions,
      watchBillConfig,
      checklistStatus,
      customChecklistItems,
      maintenanceAlerts,
      galleyConfig,
      galleyCheckedIds,
    ]
  );

  const backHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set('origin', scenario.originNodeId);
    params.set('dest', scenario.destinationNodeId);
    if (
      typeof scenario.id === 'string' &&
      !isTransientDossierScenarioId(scenario.id)
    ) {
      params.set('scenario', scenario.id);
    }
    params.set('start', startDateIso.slice(0, 10));
    return `/voyages?${params.toString()}`;
  }, [scenario, startDateIso]);

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleDownloadGpx = () => {
    const syncedScenario: VoyageScenario = {
      ...scenario,
      defaultStartDateIso: startDateIso.slice(0, 10),
    };
    const xml = generateMultiLegVoyageGpx(
      syncedScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      vessel,
      undefined,
      customAnchorages
    );
    triggerBlobDownload(
      xml,
      getVoyageGpxFilename(syncedScenario),
      'application/gpx+xml;charset=utf-8'
    );
  };

  const handleDownloadFloatPlan = () => {
    const syncedScenario: VoyageScenario = {
      ...scenario,
      defaultStartDateIso: startDateIso.slice(0, 10),
    };
    const txt = generateMultiLegFloatPlanText(
      syncedScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      vessel,
      timeline,
      ledger,
      customAnchorages,
      dossier.budgetAndKitty
    );
    const filename = getVoyageGpxFilename(syncedScenario).replace(
      /\.gpx$/i,
      '-float-plan.txt'
    );
    triggerBlobDownload(txt, filename, 'text/plain;charset=utf-8');
  };

  const verdictBadge = getVerdictBadgeClasses(dossier.coverAndVessel.overallVerdict);
  const currencySummaries = Object.values(
    dossier.regulatoryAndClearance.ledger.totalsByCurrency
  ).filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <article
      aria-label={`Printable Passage Dossier: ${dossier.coverAndVessel.title}`}
      className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-16 print:bg-white print:pb-0"
    >
      {/* Screen-Only Cockpit Toolbar (strictly hidden when printing) */}
      <div className="print:hidden border-b border-[#D4D7C5] bg-[#FAFBF4]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                OFFLINE COCKPIT BRIEFING &bull; PRINT / PDF EDITION
              </p>
              <p className="mt-0.5 text-sm font-semibold text-[#1B576E] truncate">
                {dossier.coverAndVessel.title} &mdash; {dossier.coverAndVessel.vessel.name}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 cursor-pointer"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadGpx}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                <span>Download GPX 1.1</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadFloatPlan}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
              >
                <FileText className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                <span>Download Float Plan (.txt)</span>
              </button>
              <Link
                href={backHref}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#B08B4B] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
              >
                <ArrowLeft className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                <span>Back to Route Modeler</span>
              </Link>
            </div>
          </div>

          {/* Section Visibility Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#D4D7C5]">
            <div
              role="group"
              aria-label="Toggle optional dossier sections for print"
              className="flex flex-wrap items-center gap-2"
            >
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                Include in Print:
              </span>
              <button
                type="button"
                aria-pressed={showLockTables}
                onClick={() => setShowLockTables((v) => !v)}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  showLockTables
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <span>Lock Tables</span>
              </button>
              <button
                type="button"
                aria-pressed={showCustomsChecklist}
                onClick={() => setShowCustomsChecklist((v) => !v)}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  showCustomsChecklist
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <span>Customs Checklist</span>
              </button>
              <button
                type="button"
                aria-pressed={showPortDossiers}
                onClick={() => setShowPortDossiers((v) => !v)}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  showPortDossiers
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <span>Port Dossiers ({dossier.weatherAndProvisioning.portDossiers.length})</span>
              </button>
              <button
                type="button"
                aria-pressed={showBudget}
                onClick={() => setShowBudget((v) => !v)}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  showBudget
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <span>Budget &amp; Kitty</span>
              </button>
              <button
                type="button"
                aria-pressed={showWatchAndChecklist}
                onClick={() => setShowWatchAndChecklist((v) => !v)}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  showWatchAndChecklist
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <span>Watch Bill &amp; Checklist</span>
              </button>
              <button
                type="button"
                aria-pressed={showGalleySheet}
                onClick={() => setShowGalleySheet((v) => !v)}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  showGalleySheet
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <span>Galley Sheet</span>
              </button>
              {loadedOfflinePack && (
                <button
                  type="button"
                  aria-pressed={showOfflineBriefings}
                  onClick={() => setShowOfflineBriefings((v) => !v)}
                  className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                    showOfflineBriefings
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <span>
                    Briefings &amp; Playbooks ({loadedOfflinePack.corridorBriefings.length})
                  </span>
                </button>
              )}
            </div>

            {remoteLoading && (
              <span
                role="status"
                aria-live="polite"
                className="font-mono text-[11px] font-semibold text-[#8C6B2C]"
              >
                Loading saved scenario…
              </span>
            )}
          </div>

          {loadedOfflinePack && (
            <div
              role="status"
              aria-live="polite"
              className="print:hidden flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#1B576E] bg-[#09384E] px-4 py-3 text-xs text-[#FAFBF4]"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <WifiOff
                  className="h-4 w-4 text-[#C39F58] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                    STARLINK-DOWN CACHED PACK &bull; ZERO-CONNECTIVITY DOSSIER
                  </p>
                  <p className="mt-0.5 text-xs text-[#E3F0F0]">
                    Hydrated directly from on-device IndexedDB Field Pack ({' '}
                    <span className="font-mono font-bold text-[#FAFBF4] tabular-nums">
                      {formatPackSizeKb(loadedOfflinePack.sizeBytes)}
                    </span>
                    , saved{' '}
                    <span className="font-mono font-bold text-[#FAFBF4] tabular-nums">
                      {loadedOfflinePack.savedAtIso.slice(0, 16).replace('T', ' ')} UTC
                    </span>{' '}
                    ) with{' '}
                    <span className="font-mono font-bold text-[#C39F58] tabular-nums">
                      {loadedOfflinePack.corridorBriefings.length}
                    </span>{' '}
                    corridor briefings and{' '}
                    <span className="font-mono font-bold text-[#C39F58] tabular-nums">
                      {loadedOfflinePack.playbooks.length}
                    </span>{' '}
                    regional operational{' '}
                    {loadedOfflinePack.playbooks.length === 1 ? 'playbook' : 'playbooks'}.
                  </p>
                </div>
              </div>
            </div>
          )}

          {draftNotice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-xl border border-[#C39F58] bg-[#F2F4E7] px-3.5 py-2.5 text-xs text-[#09384E]"
            >
              <Info className="h-4 w-4 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{draftNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Main 6-Section Printable Chartroom Document */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6 print:max-w-none print:px-0 print:pt-0 print:space-y-5">
        {/* ================================================================= */}
        {/* SECTION 1: COVER & VESSEL SPECIFICATIONS                          */}
        {/* ================================================================= */}
        <section
          aria-label="Section 1: Cover and Vessel Specifications"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden print-avoid-break"
        >
          {/* Pelagic Cover Banner */}
          <div className="bg-[#09384E] text-[#FAFBF4] p-5 sm:p-7 border-b border-[#C39F58]">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#C39F58]">
                  SECTION 01 &bull; S/V SUR LA MER &bull; PASSAGE BRIEFING DOSSIER
                </p>
                <h1 className="mt-1.5 font-display text-4xl sm:text-5xl tracking-[0.04em] uppercase leading-[0.95] text-[#FAFBF4]">
                  {dossier.coverAndVessel.title}
                </h1>
                <p className="mt-2 text-sm text-[#CBE3E6] leading-relaxed max-w-3xl">
                  {dossier.coverAndVessel.tagline}
                </p>
              </div>
              <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] ${verdictBadge.bg} ${verdictBadge.text} ${verdictBadge.border}`}
                >
                  <VerdictIcon verdict={dossier.coverAndVessel.overallVerdict} />
                  <span>{verdictBadge.label}</span>
                </span>
                <span className="font-mono text-[11px] text-[#CBE3E6] tabular-nums">
                  {dossier.coverAndVessel.startDateIso} &rarr; {dossier.coverAndVessel.endDateIso}
                </span>
              </div>
            </div>

            {/* Executive Telemetry KPI Strip */}
            <div className="mt-5 pt-4 border-t border-[#1B576E] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
                  Total Distance
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {dossier.coverAndVessel.totalDistanceNM.toLocaleString('en-US')} NM
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
                  Days Underway
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {dossier.coverAndVessel.totalUnderwayDays} d
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
                  At Anchor / Port
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {dossier.coverAndVessel.totalAnchorDays} d
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
                  Seasonal Layover
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {dossier.coverAndVessel.totalLayoverDays} d
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
                  Total Locks
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {dossier.coverAndVessel.totalLocks}
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
                  Rig Requirement
                </div>
                <div className="mt-1 font-mono text-sm font-bold uppercase">
                  {dossier.coverAndVessel.mastUnstepRequired
                    ? 'Mast Unstep'
                    : 'Mast-Up Ready'}
                </div>
              </div>
            </div>
          </div>

          {/* Vessel Envelope & Physical Clearance Audit */}
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D4D7C5]">
              <div className="flex items-center gap-2">
                <Ship className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                <h2 className="font-display text-2xl tracking-[0.04em] uppercase text-[#09384E] leading-none">
                  VESSEL SPECIFICATIONS &amp; CLEARANCE AUDIT: {dossier.coverAndVessel.vessel.name}
                </h2>
              </div>
              <span className="font-mono text-[11px] font-bold text-[#8C6B2C] tabular-nums">
                {dossier.coverAndVessel.originName} &rarr; {dossier.coverAndVessel.destinationName}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                  Dimensions (LOA × Beam)
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                  {dossier.coverAndVessel.vessel.loaFt.toFixed(1)} ft &times;{' '}
                  {dossier.coverAndVessel.vessel.beamFt.toFixed(1)} ft
                </div>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                  Keel Draft vs. Limiting Depth
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                  {dossier.coverAndVessel.vessel.draftFt.toFixed(2)} ft /{' '}
                  {dossier.coverAndVessel.clearanceAudit.limitingDepthFt !== null
                    ? `${dossier.coverAndVessel.clearanceAudit.limitingDepthFt.toFixed(1)} ft`
                    : 'Deep Water'}
                </div>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                  Op. Air Draft vs. Lowest Bridge
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                  {dossier.coverAndVessel.vessel.operationalAirDraftFt.toFixed(1)} ft /{' '}
                  {dossier.coverAndVessel.clearanceAudit.limitingBridgeFt !== null
                    ? `${dossier.coverAndVessel.clearanceAudit.limitingBridgeFt.toFixed(1)} ft`
                    : 'Unrestricted'}
                </div>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                  Fuel / Water Tanks
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                  {dossier.coverAndVessel.vessel.fuelCapacityTotalLiters} L ({dossier.coverAndVessel.vessel.fuelUsableLiters} L usable) &bull;{' '}
                  {dossier.coverAndVessel.vessel.freshWaterCapacityLiters} L H2O
                </div>
              </div>
            </div>

            {dossier.coverAndVessel.clearanceAudit.limitingBridgeName && (
              <p className="font-mono text-[11px] text-[#2D4E5E] tabular-nums">
                <strong>Limiting Overhead Structure:</strong>{' '}
                {dossier.coverAndVessel.clearanceAudit.limitingBridgeName} (
                {dossier.coverAndVessel.clearanceAudit.limitingBridgeFt?.toFixed(1)} ft) &bull;{' '}
                Unstepped Air Draft:{' '}
                {dossier.coverAndVessel.vessel.unsteppedAirDraftFt !== undefined
                  ? `${dossier.coverAndVessel.vessel.unsteppedAirDraftFt.toFixed(1)} ft`
                  : 'N/A'}
                {dossier.coverAndVessel.vessel.unsteppedDeckOverhangFt !== undefined
                  ? ` (approx. ${dossier.coverAndVessel.vessel.unsteppedDeckOverhangFt.toFixed(1)} ft spar overhang)`
                  : ''}
              </p>
            )}

            {dossier.coverAndVessel.clearanceAudit.advisories.length > 0 && (
              <div className="rounded-xl border border-[#C39F58] bg-[#F2F4E7] p-3.5 space-y-1.5">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#D84F29]" aria-hidden="true" />
                  <span>Active Route Advisories &amp; Constraints</span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-xs text-[#2D4E5E]">
                  {dossier.coverAndVessel.clearanceAudit.advisories.slice(0, 6).map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="rounded-xl border border-[#D4D7C5] bg-[#E3F0F0]/60 px-3.5 py-2.5 font-mono text-[10px] text-[#2D4E5E] leading-relaxed">
              {dossier.coverAndVessel.disclaimer}
            </p>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2: VECTOR ROUTE SCHEMATIC                                 */}
        {/* ================================================================= */}
        <section
          aria-label="Section 2: Vector Hydrographic Route Schematic"
          className="space-y-2.5 print-avoid-break"
        >
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              SECTION 02 &bull; PRINT-SAFE VECTOR TRACK SCHEMATIC
            </p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase text-[#09384E] leading-none flex items-center gap-2">
              <Compass className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
              <span>Route Overview Chart &amp; Waypoint Sequence</span>
            </h2>
          </div>

          <VoyageRouteSchematicSvg
            title={dossier.coverAndVessel.title}
            originName={dossier.coverAndVessel.originName}
            destinationName={dossier.coverAndVessel.destinationName}
            totalDistanceNM={dossier.coverAndVessel.totalDistanceNM}
            schematic={dossier.routeSchematic}
          />
        </section>

        {/* ================================================================= */}
        {/* SECTION 3: STOP-BY-STOP ITINERARY, FUEL & LOCK TABLES             */}
        {/* ================================================================= */}
        <section
          aria-label="Section 3: Stop-by-Stop Itinerary, Fuel Ledger and Lock Tables"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-5 print-break-before"
        >
          <div className="flex flex-wrap items-end justify-between gap-2 pb-3 border-b border-[#D4D7C5]">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                SECTION 03 &bull; LEG-BY-LEG PASSAGE SCHEDULE, FUEL &amp; LOCK DEADLINES
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase text-[#09384E] leading-none flex items-center gap-2">
                <Anchor className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
                <span>Stop-by-Stop Itinerary ({dossier.itinerary.legs.length} Legs)</span>
              </h2>
            </div>
            <div className="font-mono text-[11px] text-[#53717F] tabular-nums">
              Fuel Reserve Warnings:{' '}
              <strong
                className={
                  dossier.itinerary.fuelBreachCount > 0
                    ? 'text-[#D84F29]'
                    : 'text-[#1B7A5E]'
                }
              >
                {dossier.itinerary.fuelBreachCount} Breach / {dossier.itinerary.fuelCautionCount} Caution
              </strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#D4D7C5] font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                  <th className="py-2 pr-2">Leg</th>
                  <th className="py-2 pr-2">Corridor &amp; Intermediate Stops</th>
                  <th className="py-2 pr-2 whitespace-nowrap">UTC Depart / Arrive</th>
                  <th className="py-2 pr-2 text-right">Dist</th>
                  <th className="py-2 pr-2 text-right">Sea / Anch</th>
                  <th className="py-2 pr-2 text-right">Fuel End</th>
                  <th className="py-2 text-right">Status / Deadline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D7C5]/70">
                {dossier.itinerary.legs.map((leg) => {
                  const fuelStatus = leg.fuelStatus;
                  const deadline = leg.lockDeadline;
                  return (
                    <tr key={`leg-${leg.legIndex}-${leg.edgeId}`} className="align-top">
                      <td className="py-2.5 pr-2 font-mono font-bold text-[#09384E] tabular-nums whitespace-nowrap">
                        {String(leg.legIndex + 1).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 pr-2 min-w-[200px]">
                        <div className="font-bold text-[#09384E]">
                          {leg.fromName} &rarr; {leg.toName}
                        </div>
                        <div className="font-mono text-[10px] text-[#53717F]">
                          {leg.corridorName}
                          {leg.lockCount > 0 ? ` • ${leg.lockCount} locks` : ''}
                          {leg.projectedCurrentKts !== 0
                            ? ` • Current ${leg.projectedCurrentKts > 0 ? '+' : ''}${leg.projectedCurrentKts.toFixed(1)} kt`
                            : ''}
                        </div>
                        {leg.selectedIntermediateStops.length > 0 && (
                          <ul className="mt-1.5 space-y-0.5">
                            {leg.selectedIntermediateStops.map((stop) => (
                              <li
                                key={`stop-${stop.id}`}
                                className="inline-flex flex-wrap items-center gap-1 mr-2 font-mono text-[10px] text-[#1B576E]"
                              >
                                <MapPin className="h-3 w-3 text-[#1B7A5E] shrink-0" aria-hidden="true" />
                                <span>
                                  {stop.shortName}
                                  {stop.isCustomPin ? ' (Custom Pin)' : ''}
                                  {stop.nights > 0 ? ` · ${stop.nights}n` : ''}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="py-2.5 pr-2 font-mono text-[11px] text-[#2D4E5E] tabular-nums whitespace-nowrap">
                        <div>{formatIsoDay(leg.departDateIso)}</div>
                        <div className="text-[#53717F]">&rarr; {formatIsoDay(leg.arriveDateIso)}</div>
                      </td>
                      <td className="py-2.5 pr-2 text-right font-mono font-bold text-[#09384E] tabular-nums whitespace-nowrap">
                        {leg.distanceNM.toLocaleString('en-US')} NM
                      </td>
                      <td className="py-2.5 pr-2 text-right font-mono text-[#2D4E5E] tabular-nums whitespace-nowrap">
                        {leg.underwayDays}d / {leg.anchorNightsAtDest + leg.intermediateAnchorNights}n
                      </td>
                      <td className="py-2.5 pr-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {fuelStatus ? (
                          <span
                            className={
                              fuelStatus.status === 'breach'
                                ? 'font-bold text-[#D84F29]'
                                : fuelStatus.status === 'caution'
                                  ? 'font-bold text-[#8C6B2C]'
                                  : 'text-[#1B7A5E]'
                            }
                          >
                            {Math.round(fuelStatus.endFuelPct)}% ({Math.round(fuelStatus.endFuelLiters)} L)
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 text-right font-mono text-[10px] tabular-nums">
                        <div
                          className={`font-bold uppercase ${
                            leg.verdict === 'BLOCKED'
                              ? 'text-[#D84F29]'
                              : leg.verdict === 'PASS'
                                ? 'text-[#1B7A5E]'
                                : 'text-[#8C6B2C]'
                          }`}
                        >
                          {leg.verdict.replace(/_/g, ' ')}
                        </div>
                        {deadline && (
                          <div
                            className={
                              deadline.status === 'overdue'
                                ? 'text-[#D84F29] font-bold'
                                : deadline.status === 'tight'
                                  ? 'text-[#8C6B2C]'
                                  : 'text-[#53717F]'
                            }
                          >
                            {deadline.daysSlack >= 0
                              ? `+${deadline.daysSlack}d before ${deadline.deadlineDateIso}`
                              : `${Math.abs(deadline.daysSlack)}d past ${deadline.deadlineDateIso}`}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Multi-Season Layovers */}
          {dossier.itinerary.layovers.length > 0 && (
            <div className="rounded-xl border border-[#C39F58] bg-[#F2F4E7] p-4 space-y-2 print-avoid-break">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                SCHEDULED SEASONAL LAYOVERS ({dossier.itinerary.layovers.length})
              </div>
              {dossier.itinerary.layovers.map((lv) => (
                <div
                  key={`lv-${lv.nodeId}-${lv.arriveDateIso}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <strong className="text-[#09384E]">{lv.nodeName}</strong> &mdash; {lv.note}
                  </div>
                  <div className="font-mono text-[11px] font-bold text-[#1B576E] tabular-nums shrink-0">
                    {formatIsoDay(lv.arriveDateIso)} &rarr; {formatIsoDay(lv.resumeDateIso)} ({lv.stayDays}d)
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Applicable Lock Chamber Elevation Tables */}
          {showLockTables && dossier.itinerary.lockTables.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-[#D4D7C5]">
              {dossier.itinerary.lockTables.map((table) => (
                <div
                  key={table.id}
                  className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-4 space-y-3 print-avoid-break"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-[#09384E]">{table.title}</h3>
                      <p className="font-mono text-[10px] text-[#53717F]">
                        {table.authoritySummary} &bull; {table.totalLiftLabel}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#8C6B2C] tabular-nums">
                      {table.totalLocks} Locks
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="border-b border-[#D4D7C5] font-mono text-[10px] uppercase text-[#53717F]">
                          <th className="py-1.5 pr-2">#</th>
                          <th className="py-1.5 pr-2">Lock / Flight</th>
                          <th className="py-1.5 pr-2">Authority</th>
                          <th className="py-1.5 pr-2 text-right">Lift</th>
                          <th className="py-1.5 pr-2">Chamber</th>
                          <th className="py-1.5 pr-2">VHF</th>
                          <th className="py-1.5">Tactical Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D4D7C5]/60">
                        {table.locks.map((lk) => (
                          <tr key={`${table.id}-${lk.order}`}>
                            <td className="py-1.5 pr-2 font-mono font-bold tabular-nums">{lk.order}</td>
                            <td className="py-1.5 pr-2 font-semibold text-[#09384E]">{lk.name}</td>
                            <td className="py-1.5 pr-2 font-mono text-[10px]">{lk.authority}</td>
                            <td className="py-1.5 pr-2 text-right font-mono tabular-nums whitespace-nowrap">
                              {lk.liftFt > 0 ? `+${lk.liftFt}` : lk.liftFt} ft
                            </td>
                            <td className="py-1.5 pr-2 font-mono tabular-nums whitespace-nowrap">
                              {lk.chamberSize}
                            </td>
                            <td className="py-1.5 pr-2 font-mono font-bold text-[#1B576E] whitespace-nowrap">
                              {lk.vhfChannel}
                            </td>
                            <td className="py-1.5 text-[#2D4E5E]">{lk.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* SECTION 4: CUSTOMS, IMMIGRATION & REGULATORY CLEARANCE LEDGER     */}
        {/* ================================================================= */}
        {showCustomsChecklist && (
          <section
            aria-label="Section 4: Customs, Immigration and Regulatory Clearance Ledger"
            className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-5 print-break-before"
          >
            <div className="pb-3 border-b border-[#D4D7C5]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                SECTION 04 &bull; CUSTOMS, IMMIGRATION &amp; 2026 TRANSIT FEE LEDGER
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase text-[#09384E] leading-none flex items-center gap-2">
                <Globe className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
                <span>
                  Regulatory Clearances ({dossier.regulatoryAndClearance.ledger.clearances.length}) &amp; Tolls
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Chronological Border Clearances */}
              <div className="space-y-2.5">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#1B7A5E]" aria-hidden="true" />
                  <span>Chronological Border Clearances</span>
                </h3>

                {dossier.regulatoryAndClearance.ledger.clearances.length === 0 ? (
                  <p className="text-xs text-[#2D4E5E]">
                    Domestic route sequence — no international customs crossings triggered.
                  </p>
                ) : (
                  <ol className="space-y-2.5">
                    {dossier.regulatoryAndClearance.ledger.clearances.map((entry) => (
                      <li
                        key={`${entry.stepNumber}-${entry.rule.id}`}
                        className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5 print-avoid-break"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-xs text-[#09384E]">
                            Step {entry.stepNumber}: {entry.rule.jurisdiction}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-[#8C6B2C] tabular-nums">
                            {entry.fromCustomsZone} &rarr; {entry.toCustomsZone} &bull; v{entry.rule.lastVerifiedYear}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#2D4E5E] leading-relaxed">
                          {entry.rule.procedure}
                        </p>
                        {entry.rule.phoneOrPortal && (
                          <p className="mt-1 font-mono text-[11px] font-bold text-[#1B576E] tabular-nums">
                            Contact / Portal: {entry.rule.phoneOrPortal}
                          </p>
                        )}
                        {entry.rule.inTransitExemptionNote && (
                          <p className="mt-1 text-[11px] text-[#09384E] bg-[#E3F0F0]/70 rounded-lg px-2.5 py-1.5">
                            <strong>In-Transit Rule:</strong> {entry.rule.inTransitExemptionNote}
                          </p>
                        )}
                        {entry.rule.restrictionsWarning && (
                          <p className="mt-1 text-[11px] text-[#D84F29]">
                            <strong>Warning:</strong> {entry.rule.restrictionsWarning}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* 2026 Tolls & Deposits Ledger */}
              <div className="space-y-2.5">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5">
                  <DollarSign className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                  <span>2026 Tolls, Deposits &amp; Net Budget</span>
                </h3>

                {dossier.regulatoryAndClearance.ledger.feeItems.length === 0 ? (
                  <p className="text-xs text-[#2D4E5E]">
                    No published canal or lock transit fees apply to this corridor selection. Budget local marina dockage separately.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {dossier.regulatoryAndClearance.ledger.feeItems.map((item) => (
                      <div
                        key={`${item.edgeId}-${item.feeId}`}
                        className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3 print-avoid-break"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#09384E]">{item.label}</div>
                            <div className="font-mono text-[10px] text-[#8C6B2C]">
                              {item.tariffVersion} &bull; {item.corridorName}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <div className="text-xs font-bold text-[#09384E]">
                              Net {formatMoney(item.netCost, item.currency)}
                            </div>
                            <div className="text-[10px] text-[#53717F]">
                              Upfront {formatMoney(item.upfrontCash, item.currency)}
                            </div>
                          </div>
                        </div>
                        <p className="mt-1 text-[11px] text-[#2D4E5E]">{item.notes}</p>
                      </div>
                    ))}

                    <div className="rounded-xl border border-[#1B576E]/35 bg-[#E3F0F0]/75 p-3.5 space-y-1.5 print-avoid-break">
                      {currencySummaries.map((cs) => (
                        <div
                          key={cs.currency}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-mono text-[11px] text-[#09384E] tabular-nums"
                        >
                          <span className="font-bold">{cs.currency} Subtotal</span>
                          <span>
                            Upfront {formatMoney(cs.upfrontCash, cs.currency)} &bull; Net{' '}
                            <strong>{formatMoney(cs.netCost, cs.currency)}</strong>
                          </span>
                        </div>
                      ))}
                      <div className="pt-1.5 border-t border-[#1B576E]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-mono text-xs font-bold text-[#09384E] tabular-nums">
                        <span>Estimated Total (USD)</span>
                        <span>
                          Upfront{' '}
                          {formatMoney(
                            dossier.regulatoryAndClearance.ledger.estimatedUsdSummary
                              .upfrontCashUsd,
                            'USD'
                          )}{' '}
                          &bull; Net{' '}
                          {formatMoney(
                            dossier.regulatoryAndClearance.ledger.estimatedUsdSummary
                              .netCostUsd,
                            'USD'
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {dossier.regulatoryAndClearance.ledger.speedSurchargeAdvisories.length > 0 && (
                  <div className="rounded-xl border border-[#8C6B2C]/40 bg-[#F2F4E7] p-3 text-xs text-[#2D4E5E] space-y-1">
                    {dossier.regulatoryAndClearance.ledger.speedSurchargeAdvisories.map((adv) => (
                      <div key={adv.edgeId} className="flex items-start gap-2">
                        <ShieldAlert className="h-4 w-4 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{adv.advisory}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* SECTION 5: MARINE WEATHER, PROVISIONING & PORT DOSSIER SHEETS     */}
        {/* ================================================================= */}
        <section
          aria-label="Section 5: Marine Weather, Provisioning and Port Dossier Sheets"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-5 print-break-before"
        >
          <div className="pb-3 border-b border-[#D4D7C5]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              SECTION 05 &bull; CLIMATOLOGY, DYNAMIC PROVISIONING &amp; PORT REFERENCE SHEETS
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase text-[#09384E] leading-none flex items-center gap-2">
              <Fuel className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
              <span>Weather Gates, Provisioning &amp; Inland RO Readiness</span>
            </h2>
          </div>

          {/* Dynamic Provisioning & Inland RO Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs print-avoid-break">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
              <div className="font-mono text-[10px] uppercase text-[#53717F]">
                Active Cruising Days
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                {dossier.weatherAndProvisioning.provisioning.totalActiveCruisingDays} d ({dossier.weatherAndProvisioning.provisioning.crewCount} crew)
              </div>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
              <div className="font-mono text-[10px] uppercase text-[#53717F]">
                Estimated Diesel Burn
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                {Math.round(
                  dossier.weatherAndProvisioning.provisioning.estimatedTotalFuelLiters
                ).toLocaleString('en-US')}{' '}
                L ({dossier.weatherAndProvisioning.provisioning.refuelStopsNeeded} refuels)
              </div>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
              <div className="font-mono text-[10px] uppercase text-[#53717F]">
                Water Budget (Longest Leg)
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                {Math.round(
                  dossier.weatherAndProvisioning.provisioning.longestLegPlan.water
                    .totalPassageWaterNeededLiters
                ).toLocaleString('en-US')}{' '}
                L ({dossier.weatherAndProvisioning.provisioning.longestLegDays} d)
              </div>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
              <div className="font-mono text-[10px] uppercase text-[#53717F]">
                Inland RO Watermaker
              </div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                {dossier.weatherAndProvisioning.provisioning.inlandRoDisabled ? (
                  <span className="text-[#8C6B2C]">
                    Disabled ({dossier.weatherAndProvisioning.provisioning.inlandLegCount} inland legs)
                  </span>
                ) : (
                  <span className="text-[#1B7A5E]">
                    Active ({dossier.weatherAndProvisioning.provisioning.offshoreWatermakerYieldLitersPerDay} L/d)
                  </span>
                )}
              </div>
            </div>
          </div>

          {dossier.weatherAndProvisioning.provisioning.inlandRoWarning && (
            <div className="rounded-xl border border-[#C39F58] bg-[#F2F4E7] px-3.5 py-2.5 text-xs text-[#2D4E5E] flex items-start gap-2 print-avoid-break">
              <Waves className="h-4 w-4 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{dossier.weatherAndProvisioning.provisioning.inlandRoWarning}</span>
            </div>
          )}

          {/* Corridor Seasonal Wind & Gate Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#D4D7C5] font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                  <th className="py-2 pr-2">Leg</th>
                  <th className="py-2 pr-2">Corridor</th>
                  <th className="py-2 pr-2">Month</th>
                  <th className="py-2 pr-2">Prevailing Wind</th>
                  <th className="py-2 pr-2">Seas</th>
                  <th className="py-2 pr-2 text-right">Storm Risk</th>
                  <th className="py-2">Seasonal Gate Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D7C5]/60">
                {dossier.weatherAndProvisioning.seasonalGates.map((sg) => (
                  <tr key={`sg-${sg.legIndex}-${sg.edgeId}`}>
                    <td className="py-2 pr-2 font-mono font-bold tabular-nums">
                      {String(sg.legIndex + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2 pr-2 font-semibold text-[#09384E]">{sg.corridorName}</td>
                    <td className="py-2 pr-2 font-mono">{sg.departMonthLabel}</td>
                    <td className="py-2 pr-2 font-mono tabular-nums whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Wind className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                        <span>{sg.prevailingWind}</span>
                      </span>
                    </td>
                    <td className="py-2 pr-2 font-mono tabular-nums whitespace-nowrap">{sg.seaState}</td>
                    <td className="py-2 pr-2 text-right font-mono tabular-nums whitespace-nowrap">
                      {sg.stormRiskPct !== null ? `${sg.stormRiskPct}%` : '—'}
                    </td>
                    <td className="py-2 text-[11px] text-[#2D4E5E]">
                      {sg.gateNotes.length > 0 ? sg.gateNotes.join(' · ') : 'Open seasonal window'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Normalized Port, Marina & Anchorage Reference Sheets */}
          {showPortDossiers && dossier.weatherAndProvisioning.portDossiers.length > 0 && (
            <div className="space-y-3 pt-3 border-t border-[#D4D7C5]">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                NORMALIZED PORT, MARINA &amp; ANCHORAGE REFERENCE SHEETS ({dossier.weatherAndProvisioning.portDossiers.length} PORTS)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {dossier.weatherAndProvisioning.portDossiers.map((pd) => {
                  const isAnchorageFirst = pd.primaryBerthingMode === 'anchorage-first';

                  const marinasBlock =
                    pd.marinas.length > 0 ? (
                      <div className="text-[11px] text-[#09384E]">
                        <span className="font-mono text-[10px] font-bold uppercase text-[#53717F]">
                          {isAnchorageFirst
                            ? 'Nearby Quays, Moorings & Service Harbors: '
                            : 'Top Marinas: '}
                        </span>
                        {pd.marinas
                          .slice(0, 2)
                          .map(
                            (m) =>
                              `${m.name} (Draft ${m.maxDraftFt} ft / LOA ${m.maxLoaFt} ft${m.fuelDock ? ' · Fuel' : ''})`
                          )
                          .join(' | ')}
                      </div>
                    ) : null;

                  const anchoragesBlock =
                    pd.anchorages.length > 0 ? (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6E521F]">
                          <Anchor className="h-3 w-3 text-[#1B576E] shrink-0" aria-hidden="true" />
                          <span>
                            Curated Anchorages ({pd.anchorages.length})
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {pd.anchorages.map((anch, idx) => {
                            const bottomLabel = extractBottomLabel(
                              anch.holding,
                              anch.bottomType
                            );
                            const profileLabel = formatPrintableProfileLabel(
                              anch.anchorageProfile
                            );
                            const tipText = anch.skipperTip || anch.note;
                            const hasDepth =
                              typeof anch.depthFt === 'number' &&
                              Number.isFinite(anch.depthFt);
                            const hasControlling =
                              typeof anch.controllingDepthMlwFt === 'number' &&
                              Number.isFinite(anch.controllingDepthMlwFt);
                            const hasMhw =
                              typeof anch.highWaterDepthFt === 'number' &&
                              Number.isFinite(anch.highWaterDepthFt) &&
                              typeof anch.tidalRangeFt === 'number' &&
                              Number.isFinite(anch.tidalRangeFt) &&
                              anch.tidalRangeFt > 0;

                            return (
                              <div
                                key={`${pd.nodeId}-anch-${idx}-${anch.name}`}
                                className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] p-2.5 space-y-1 print-avoid-break"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-1.5">
                                  <div className="min-w-0">
                                    <span className="font-semibold text-[11px] text-[#09384E] break-words">
                                      {anch.name}
                                    </span>
                                    {profileLabel && (
                                      <span className="ml-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-[#53717F]">
                                        &middot; {profileLabel}
                                      </span>
                                    )}
                                  </div>
                                  {anch.fitVerdictLabel && (
                                    <span
                                      className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] ${getPrintableAnchorageFitClasses(
                                        anch.fitVerdict
                                      )}`}
                                    >
                                      {anch.fitVerdictLabel}
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px] text-[#2D4E5E] tabular-nums">
                                  {hasDepth && <span>Depth {anch.depthFt} ft</span>}
                                  {hasControlling && (
                                    <span>MLW {anch.controllingDepthMlwFt} ft</span>
                                  )}
                                  {hasMhw && (
                                    <span>MHW {anch.highWaterDepthFt!.toFixed(1)} ft</span>
                                  )}
                                  <span>Bottom: {bottomLabel}</span>
                                  {anch.vhfChannel && (
                                    <span>
                                      {/^vhf\b/i.test(anch.vhfChannel.trim())
                                        ? anch.vhfChannel.trim()
                                        : `VHF ${anch.vhfChannel.trim()}`}
                                    </span>
                                  )}
                                </div>

                                {anch.dinghyAndLanding && (
                                  <p className="text-[10px] text-[#2D4E5E] leading-snug">
                                    <strong className="text-[#09384E]">Dinghy:</strong>{' '}
                                    {anch.dinghyAndLanding}
                                  </p>
                                )}

                                {tipText && (
                                  <p className="text-[10px] text-[#2D4E5E] leading-snug">
                                    <strong className="text-[#09384E]">Skipper Tip:</strong>{' '}
                                    {tipText}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null;

                  return (
                    <div
                      key={pd.nodeId}
                      data-port-card={pd.nodeId}
                      className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/65 p-4 space-y-2 print-avoid-break"
                    >
                      <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#D4D7C5]">
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] font-bold uppercase text-[#8C6B2C] tabular-nums">
                            {pd.formattedCoords} &bull; {pd.customsZone}
                            {isAnchorageFirst ? ' · ANCHORAGE-FIRST HUB' : ''}
                          </div>
                          <h4 className="font-bold text-sm text-[#09384E] leading-snug break-words">
                            {pd.name}
                          </h4>
                        </div>
                        {pd.airport && (
                          <span className="shrink-0 rounded-md border border-[#1B576E]/30 bg-[#E3F0F0] px-2 py-0.5 font-mono text-[10px] font-bold text-[#09384E] tabular-nums">
                            {pd.airport.iataCode}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#2D4E5E] leading-relaxed">
                        <strong>VHF:</strong> {pd.vhfWorking} &bull; <strong>Chart:</strong> {pd.chartRef}
                      </p>
                      <p className="text-[11px] text-[#2D4E5E] leading-relaxed">
                        {pd.tidalOrWaterNote}
                      </p>
                      {isAnchorageFirst ? (
                        <>
                          {anchoragesBlock}
                          {marinasBlock}
                        </>
                      ) : (
                        <>
                          {marinasBlock}
                          {anchoragesBlock}
                        </>
                      )}
                      {pd.airport && (
                        <div className="text-[11px] text-[#1B576E]">
                          <strong>Crew Swap:</strong> {pd.airport.airportName} ({pd.airport.transferDuration})
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* SECTION 6: VHF / EMERGENCY / AIS / EPIRB & CREW-CHANGE WINDOWS    */}
        {/* ================================================================= */}
        <section
          aria-label="Section 6: VHF, Emergency Comms and Crew-Change Airport Windows"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-5 print-break-before"
        >
          <div className="pb-3 border-b border-[#D4D7C5]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              SECTION 06 &bull; COMMUNICATIONS, EMERGENCY PROTOCOL &amp; CREW-CHANGE LOGISTICS
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase text-[#09384E] leading-none flex items-center gap-2">
              <Radio className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
              <span>VHF Directory, AIS / EPIRB &amp; Crew-Swap Windows</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* VHF Working Directory */}
            <div className="space-y-2.5">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                VHF Working Channel Directory
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#D4D7C5] font-mono text-[10px] uppercase text-[#53717F]">
                      <th className="py-1.5 pr-2">Station / Port</th>
                      <th className="py-1.5 pr-2">Channel</th>
                      <th className="py-1.5">Service</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4D7C5]/60 text-[11px]">
                    {dossier.commsAndCrewSwap.vhfDirectory.map((row, idx) => (
                      <tr key={`${row.location}-${idx}`}>
                        <td className="py-1.5 pr-2 font-semibold text-[#09384E]">{row.location}</td>
                        <td className="py-1.5 pr-2 font-mono font-bold text-[#1B576E] tabular-nums">
                          {row.channel}
                        </td>
                        <td className="py-1.5 text-[#2D4E5E]">{row.service}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Emergency / EPIRB / AIS Checklist */}
            <div className="space-y-2.5">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                Emergency, AIS &amp; EPIRB Cockpit Checklist
              </h3>
              <ul className="space-y-2">
                {dossier.commsAndCrewSwap.emergencyProtocol.map((item) => (
                  <li
                    key={item.label}
                    className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/75 p-3 print-avoid-break"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs text-[#09384E]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#1B7A5E] shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#2D4E5E] leading-relaxed">
                      {item.detail}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Crew-Change Airport Windows Table */}
          <div className="pt-3 border-t border-[#D4D7C5] space-y-2.5">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5">
              <Plane className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
              <span>Crew-Change Airport Windows ({dossier.commsAndCrewSwap.crewChangeWindows.length})</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#D4D7C5] font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                    <th className="py-2 pr-2">Port</th>
                    <th className="py-2 pr-2">Window (UTC)</th>
                    <th className="py-2 pr-2 text-right">Stay</th>
                    <th className="py-2 pr-2">IATA &amp; Airport</th>
                    <th className="py-2 pr-2">Transfer</th>
                    <th className="py-2 text-right">Swap Suitability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D7C5]/60 text-[11px]">
                  {dossier.commsAndCrewSwap.crewChangeWindows.map((win) => (
                    <tr key={`cw-${win.legIndex}-${win.nodeId}`}>
                      <td className="py-2 pr-2 font-bold text-[#09384E]">{win.shortName}</td>
                      <td className="py-2 pr-2 font-mono tabular-nums whitespace-nowrap">
                        {formatIsoDay(win.arriveDateIso)} &rarr; {formatIsoDay(win.departDateIso)}
                      </td>
                      <td className="py-2 pr-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {win.totalStayDays}d
                      </td>
                      <td className="py-2 pr-2">
                        {win.iataCode ? (
                          <span>
                            <strong className="font-mono text-[#1B576E]">{win.iataCode}</strong> &mdash;{' '}
                            {win.airportName}
                          </span>
                        ) : (
                          <span className="text-[#53717F]">Regional transfer</span>
                        )}
                      </td>
                      <td className="py-2 pr-2 text-[#2D4E5E]">{win.transferDuration ?? '—'}</td>
                      <td className="py-2 text-right font-mono text-[10px] font-bold uppercase whitespace-nowrap">
                        <span
                          className={
                            win.suitability === 'ideal'
                              ? 'text-[#1B7A5E]'
                              : win.suitability === 'tight'
                                ? 'text-[#8C6B2C]'
                                : 'text-[#53717F]'
                          }
                        >
                          {win.suitabilityLabel}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 7: CRUISING KITTY, VOYAGE BUDGET & PER-BERTH ESTIMATE     */}
        {/* ================================================================= */}
        {showBudget && (
          <section
            aria-label="Section 7: Cruising Kitty, Voyage Budget and Per-Berth Estimate"
            className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-5 print-break-before"
          >
            <div className="pb-3 border-b border-[#D4D7C5] flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                  SECTION 07 &bull; CRUISING KITTY, VOYAGE BUDGET &amp; PER-BERTH ESTIMATE
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase text-[#09384E] leading-none flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
                  <span>
                    {dossier.budgetAndKitty.tariffYear} Cruising Kitty &amp; Operating Ledger
                  </span>
                </h2>
              </div>
              <p className="font-mono text-[10px] text-[#53717F] tabular-nums">
                {dossier.budgetAndKitty.options.crewCount} crew &bull;{' '}
                {dossier.budgetAndKitty.options.marinaSharePct}% marina /{' '}
                {100 - dossier.budgetAndKitty.options.marinaSharePct}% anchor &bull; $
                {dossier.budgetAndKitty.options.dailyFoodUsdPerPerson}/day galley &bull;{' '}
                {dossier.budgetAndKitty.options.contingencyPct}% contingency
              </p>
            </div>

            {/* KPI Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 print-avoid-break">
              <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-3 text-[#FAFBF4]">
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                  Est. Net Cost
                </div>
                <div className="mt-1 font-display text-2xl tracking-[0.04em] tabular-nums leading-none">
                  ${Math.round(dossier.budgetAndKitty.totalNetCostUsd).toLocaleString()}
                </div>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/85 p-3">
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Upfront Cash
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                  ${Math.round(dossier.budgetAndKitty.totalUpfrontCashUsd).toLocaleString()}
                </div>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/85 p-3">
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#1B7A5E]">
                  Refundable Bonds
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#1B7A5E] tabular-nums">
                  {dossier.budgetAndKitty.totalRefundableDepositsUsd > 0
                    ? `-$${Math.round(dossier.budgetAndKitty.totalRefundableDepositsUsd).toLocaleString()}`
                    : '$0'}
                </div>
                {dossier.budgetAndKitty.totalRefundProcessingFeesUsd > 0 && (
                  <div className="font-mono text-[9px] text-[#6E521F] tabular-nums">
                    +${dossier.budgetAndKitty.totalRefundProcessingFeesUsd.toFixed(0)} proc. fee
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/85 p-3">
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Per-Crew Share
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                  ${Math.round(dossier.budgetAndKitty.costPerCrewTotalUsd).toLocaleString()}
                </div>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/85 p-3">
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  Per-Crew / Day
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                  ${dossier.budgetAndKitty.costPerCrewPerDayUsd.toFixed(2)}
                </div>
                <div className="font-mono text-[9px] text-[#53717F] tabular-nums">
                  {dossier.budgetAndKitty.activeCruisingDays} active days
                </div>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/85 p-3">
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Cost / NM
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                  ${dossier.budgetAndKitty.costPerNmUsd.toFixed(2)}
                </div>
              </div>
            </div>

            {/* Itemized Budget Ledger Table */}
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                Categorized Tariffs, Bonds &amp; Operating Ledger ({dossier.budgetAndKitty.lineItems.length} items)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs print:text-[10px]">
                  <thead>
                    <tr className="border-b border-[#D4D7C5] font-mono text-[10px] print:text-[9px] uppercase tracking-[0.12em] text-[#53717F]">
                      <th className="py-2 pr-2">Line Item</th>
                      <th className="py-2 pr-2">Source</th>
                      <th className="py-2 pr-2 text-right">Upfront</th>
                      <th className="py-2 pr-2 text-right">Refundable</th>
                      <th className="py-2 text-right">Est. Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4D7C5]/60 text-[11px] print:text-[10px]">
                    {dossier.budgetAndKitty.lineItems.map((item) => (
                      <tr key={item.id} className="print-avoid-break">
                        <td className="py-2 pr-2">
                          <div className="font-bold text-[#09384E]">{item.label}</div>
                          <div className="font-mono text-[10px] print:text-[9px] text-[#53717F] tabular-nums">
                            {item.quantityLabel}
                          </div>
                        </td>
                        <td className="py-2 pr-2 font-mono text-[9px] font-bold uppercase whitespace-nowrap print:whitespace-normal">
                          <span
                            className={
                              item.source === 'published-tariff'
                                ? 'text-[#1B576E]'
                                : 'text-[#6E521F]'
                            }
                          >
                            {item.source === 'published-tariff'
                              ? `PUBLISHED ${dossier.budgetAndKitty.tariffYear} TARIFF`
                              : 'ESTIMATED RATE'}
                          </span>
                        </td>
                        <td className="py-2 pr-2 text-right font-mono tabular-nums whitespace-nowrap">
                          ${item.upfrontUsd.toFixed(2)}
                        </td>
                        <td className="py-2 pr-2 text-right font-mono tabular-nums whitespace-nowrap print:whitespace-normal text-[#1B7A5E]">
                          {item.refundableDepositUsd > 0
                            ? `-$${item.refundableDepositUsd.toFixed(2)}${
                                item.refundProcessingFeeUsd && item.refundProcessingFeeUsd > 0
                                  ? ` (+$${item.refundProcessingFeeUsd.toFixed(0)} fee)`
                                  : ''
                              }`
                            : '—'}
                        </td>
                        <td className="py-2 text-right font-mono font-bold tabular-nums whitespace-nowrap text-[#09384E]">
                          ${item.netUsd.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#09384E] bg-[#F2F4E7]/85 font-mono text-[11px] print:text-[10px] font-bold text-[#09384E] tabular-nums">
                      <td className="py-2 pr-2" colSpan={2}>
                        EXACT IDENTITY: UPFRONT - REFUNDABLE
                        {dossier.budgetAndKitty.totalRefundProcessingFeesUsd > 0
                          ? ` + $${dossier.budgetAndKitty.totalRefundProcessingFeesUsd.toFixed(2)} FEES`
                          : ''}{' '}
                        = NET
                      </td>
                      <td className="py-2 pr-2 text-right whitespace-nowrap">
                        ${dossier.budgetAndKitty.totalUpfrontCashUsd.toFixed(2)}
                      </td>
                      <td className="py-2 pr-2 text-right whitespace-nowrap text-[#1B7A5E]">
                        {dossier.budgetAndKitty.totalRefundableDepositsUsd > 0
                          ? `-$${dossier.budgetAndKitty.totalRefundableDepositsUsd.toFixed(2)}`
                          : '$0.00'}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        ${dossier.budgetAndKitty.totalNetCostUsd.toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Per-Leg Cost Breakdown Table */}
            <div className="pt-3 border-t border-[#D4D7C5] space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                Per-Leg Direct Operating Costs ({dossier.budgetAndKitty.legBreakdown.length} Legs)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs print:text-[10px]">
                  <thead>
                    <tr className="border-b border-[#D4D7C5] font-mono text-[10px] print:text-[9px] uppercase tracking-[0.12em] text-[#53717F]">
                      <th className="py-2 pr-2">Leg</th>
                      <th className="py-2 pr-2 text-right">NM</th>
                      <th className="py-2 pr-2 text-right">Diesel</th>
                      <th className="py-2 pr-2 text-right">Fuel USD</th>
                      <th className="py-2 pr-2 text-right">Slips (m/a)</th>
                      <th className="py-2 pr-2 text-right">Tolls &amp; Permits</th>
                      <th className="py-2 text-right">Direct Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4D7C5]/60 font-mono text-[11px] print:text-[10px] tabular-nums">
                    {dossier.budgetAndKitty.legBreakdown.map((leg) => (
                      <tr key={`dossier-leg-budget-${leg.legNumber}-${leg.edgeId}`} className="print-avoid-break">
                        <td className="py-2 pr-2 font-sans font-semibold text-[#09384E]">
                          L{String(leg.legNumber).padStart(2, '0')}: {leg.fromName} &rarr; {leg.toName}
                        </td>
                        <td className="py-2 pr-2 text-right whitespace-nowrap">
                          {Math.round(leg.distanceNM).toLocaleString()}
                        </td>
                        <td className="py-2 pr-2 text-right whitespace-nowrap print:whitespace-normal">
                          {Math.round(leg.fuelLiters).toLocaleString()} L
                        </td>
                        <td className="py-2 pr-2 text-right whitespace-nowrap">
                          ${leg.fuelUsd.toFixed(2)}
                        </td>
                        <td className="py-2 pr-2 text-right whitespace-nowrap print:whitespace-normal">
                          ${leg.marinaSlipUsd.toFixed(2)} ({leg.marinaNights}m/{leg.anchorNights}a)
                        </td>
                        <td className="py-2 pr-2 text-right whitespace-nowrap">
                          {leg.tollsAndPermitsUsd > 0 ? `$${leg.tollsAndPermitsUsd.toFixed(2)}` : '—'}
                        </td>
                        <td className="py-2 text-right font-bold whitespace-nowrap text-[#09384E]">
                          ${leg.legNetTotalUsd.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-[#53717F] leading-relaxed">
                {dossier.budgetAndKitty.disclaimer}
              </p>
            </div>
          </section>
        )}

        {/* SECTION 08 — OFFSHORE WATCH BILL & PRE-DEPARTURE READINESS CHECKLIST */}
        {showWatchAndChecklist && (
          <section
            aria-label="Section 8: Offshore Watch Bill and Pre-Departure Readiness Checklist"
            className="print-break-before rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-5 print:rounded-none print:border-x-0 print:border-t print:border-b-0 print:px-0 print:py-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#D4D7C5] pb-3">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                  SECTION 08 &bull; OFFSHORE WATCH BILL &amp; PRE-DEPARTURE READINESS CHECKLIST
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none text-[#09384E] flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
                  <span>Cockpit Watch Rotation &amp; Countdown Sign-Off</span>
                </h2>
              </div>
              <span className="font-mono text-[11px] font-bold text-[#09384E] tabular-nums">
                Readiness: {dossier.watchBillAndReadiness.completionPct}% Ready ·{' '}
                {dossier.watchBillAndReadiness.qualifyingLegsCount} Offshore Legs
              </span>
            </div>

            {/* Watch Bill Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 print-avoid-break">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  Active Passage Leg
                </p>
                <p className="mt-1 font-sans text-xs font-bold text-[#09384E] leading-snug">
                  {dossier.watchBillAndReadiness.activeLegLabel}
                </p>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 print-avoid-break">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  Watch System
                </p>
                <p className="mt-1 font-sans text-xs font-bold text-[#09384E] leading-snug">
                  {dossier.watchBillAndReadiness.watchBill.systemLabel}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-[#53717F]">
                  {dossier.watchBillAndReadiness.watchBill.rotatesDaily
                    ? 'Rotates daily'
                    : 'Fixed daily clock'}
                </p>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 print-avoid-break">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  Watchstanders
                </p>
                <p className="mt-1 font-sans text-xs font-bold text-[#09384E] leading-snug">
                  {dossier.watchBillAndReadiness.watchBill.activeWatchstanders.join(', ')}
                </p>
                {dossier.watchBillAndReadiness.watchBill.floatingSkipper && (
                  <p className="mt-0.5 font-mono text-[10px] text-[#8C6B2C]">
                    Floating Skipper: {dossier.watchBillAndReadiness.watchBill.floatingSkipper}
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 print-avoid-break">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  Ship&apos;s Clock
                </p>
                <p className="mt-1 font-display text-xl tracking-[0.04em] text-[#09384E] tabular-nums">
                  {dossier.watchBillAndReadiness.watchBill.timezoneLabel}
                </p>
                <p className="font-mono text-[10px] text-[#53717F] tabular-nums">
                  24h continuous coverage
                </p>
              </div>
            </div>

            {dossier.watchBillAndReadiness.watchBill.advisories.length > 0 && (
              <div className="rounded-xl border border-[#C39F58] bg-[#F2F4E7] p-3 space-y-1 print-avoid-break">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  Watch Rotation Advisories
                </p>
                <ul className="space-y-1 text-xs text-[#2D4E5E]">
                  {dossier.watchBillAndReadiness.watchBill.advisories.map(
                    (adv, idx) => (
                      <li key={`dossier-wb-adv-${idx}`}>{adv}</li>
                    )
                  )}
                </ul>
              </div>
            )}

            {/* 3-Day Offshore Watch Timetable */}
            <div className="space-y-3">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                3-Day Offshore Watch Rotation Schedule (UTC &amp;{' '}
                {dossier.watchBillAndReadiness.watchBill.timezoneLabel})
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {dossier.watchBillAndReadiness.watchBill.days.map((day) => (
                  <div
                    key={`dossier-wb-day-${day.dayNumber}`}
                    className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden print-avoid-break"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F2F4E7] px-3 py-2 border-b border-[#D4D7C5]">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E]">
                        {day.dayLabel}
                      </span>
                      <span className="font-mono text-[10px] text-[#2D4E5E] tabular-nums">
                        {Object.entries(day.hoursByWatchstander)
                          .map(([name, hrs]) => `${name}: ${hrs}h`)
                          .join(' · ')}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs print:text-[10px]">
                        <thead>
                          <tr className="border-b border-[#D4D7C5] font-mono text-[10px] print:text-[9px] uppercase tracking-[0.12em] text-[#53717F]">
                            <th className="py-1.5 px-2.5 print:px-1.5">UTC</th>
                            <th className="py-1.5 px-2.5 print:px-1.5">Local Time</th>
                            <th className="py-1.5 px-2.5 print:px-1.5">On Watch</th>
                            <th className="py-1.5 px-2.5 print:px-1.5">Standby</th>
                            <th className="py-1.5 px-2.5 print:px-1.5 text-right">Shift</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D4D7C5]/60">
                          {day.slots.map((slot) => (
                            <tr key={`dossier-day-${day.dayNumber}-slot-${slot.slotIndex}`}>
                              <td className="py-1.5 px-2.5 print:px-1.5 font-mono font-bold text-[#09384E] tabular-nums whitespace-nowrap print:whitespace-normal">
                                {slot.utcWindowLabel}
                              </td>
                              <td className="py-1.5 px-2.5 print:px-1.5 font-mono text-[#2D4E5E] tabular-nums whitespace-nowrap print:whitespace-normal">
                                {slot.localWindowLabel}
                              </td>
                              <td className="py-1.5 px-2.5 print:px-1.5 font-sans font-bold text-[#09384E]">
                                {slot.onWatch.join(' + ')}
                              </td>
                              <td className="py-1.5 px-2.5 print:px-1.5 font-sans text-[#2D4E5E]">
                                {slot.standbyBuddy}
                              </td>
                              <td className="py-1.5 px-2.5 print:px-1.5 text-right whitespace-nowrap print:whitespace-normal">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                    slot.isNightWatch
                                      ? 'bg-[#09384E] text-[#FAFBF4]'
                                      : 'bg-[#F2F4E7] border border-[#D4D7C5] text-[#09384E]'
                                  }`}
                                >
                                  {slot.isNightWatch ? (
                                    <Moon className="h-2.5 w-2.5 text-[#C39F58]" aria-hidden="true" />
                                  ) : (
                                    <Sun className="h-2.5 w-2.5 text-[#8C6B2C]" aria-hidden="true" />
                                  )}
                                  <span>
                                    {slot.isDogWatch
                                      ? 'Dog'
                                      : slot.isNightWatch
                                        ? 'Night'
                                        : 'Day'}
                                  </span>
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pre-Departure Readiness Countdown Checklist */}
            <div className="pt-3 border-t border-[#D4D7C5] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                  Pre-Departure Safety, Customs &amp; Systems Countdown Checklist (
                  {dossier.watchBillAndReadiness.checklist.length} Items)
                </h3>
                <span className="font-mono text-[10px] font-bold text-[#1B7A5E] tabular-nums">
                  {dossier.watchBillAndReadiness.completionPct}% Signed Off
                </span>
              </div>

              {dossier.watchBillAndReadiness.maintenanceAlerts.length > 0 && (
                <div
                  data-testid="dossier-maintenance-alerts-banner"
                  className="rounded-xl border border-[#D84F29]/45 bg-[#D84F29]/5 px-3.5 py-2.5 flex items-start gap-2.5 print-avoid-break"
                >
                  <Wrench
                    className="h-4 w-4 text-[#D84F29] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 text-xs print:text-[10px] text-[#09384E]">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#BD3F1D]">
                      Ship Maintenance Log &amp; Spares Ledger Flags (
                      {dossier.watchBillAndReadiness.maintenanceAlerts.length}{' '}
                      Required)
                    </p>
                    <p className="mt-0.5 text-[#2D4E5E]">
                      Overdue interval services and low/out offshore-critical spares
                      are automatically merged into the T-14d and T-48h buckets
                      below. Log completed work on{' '}
                      <Link
                        href="/yacht#systems-checklist"
                        className="font-bold text-[#1B576E] underline underline-offset-2 print:no-underline"
                      >
                        /yacht#systems-checklist
                      </Link>{' '}
                      prior to cast-off.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {COUNTDOWN_BUCKETS.map((bucket) => {
                  const bucketItems =
                    dossier.watchBillAndReadiness.checklist.filter(
                      (item) => item.bucket === bucket
                    );
                  if (bucketItems.length === 0) return null;
                  const meta = COUNTDOWN_BUCKET_META[bucket];
                  return (
                    <div
                      key={`dossier-bucket-${bucket}`}
                      className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden print-avoid-break"
                    >
                      <div className="bg-[#F2F4E7] px-3 py-2 border-b border-[#D4D7C5]">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                          {meta.label}
                        </p>
                      </div>
                      <ul className="divide-y divide-[#D4D7C5]/60">
                        {bucketItems.map((item) => {
                          const st =
                            dossier.watchBillAndReadiness.checklistStatus[item.id];
                          const isDone = Boolean(st?.checked);
                          return (
                            <li
                              key={`dossier-chk-${item.id}`}
                              className="flex items-start gap-2 px-3 py-2 text-xs print:text-[10px]"
                            >
                              {isDone ? (
                                <CheckSquare
                                  className="h-4 w-4 text-[#1B7A5E] shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Square
                                  className="h-4 w-4 text-[#53717F] shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`font-sans font-bold ${
                                      isDone ? 'text-[#53717F]' : 'text-[#09384E]'
                                    }`}
                                  >
                                    {item.title}
                                  </span>
                                  <span className="font-mono text-[9px] uppercase text-[#8C6B2C]">
                                    [{item.sourceLabel}]
                                  </span>
                                  {isDone && st?.checkedByHandle && (
                                    <span className="font-mono text-[9px] font-bold text-[#1B7A5E]">
                                      Signed @{st.checkedByHandle}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] print:text-[9px] text-[#2D4E5E] leading-snug mt-0.5">
                                  {item.detail}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* SECTION 09: PASSAGE GALLEY SHEET, SHOPPING LIST & SO 49 STOWAGE   */}
        {/* ================================================================= */}
        {showGalleySheet && (() => {
          const galley = dossier.galleySheet;
          const galleyCheckedSet = new Set(galley.checkedIds);
          const stowedItemsCount = galley.allShoppingItems.filter((item) =>
            galleyCheckedSet.has(item.id)
          ).length;
          const lockerBadgeMap: Record<So49LockerId, string> = {
            'fridge-freezer': 'Fridge/Freezer',
            'galley-dry-locker': 'Galley Locker',
            'port-settee': 'Port Settee',
            'starboard-settee': 'Stbd Settee',
            bilge: 'Center Bilge',
            lazarette: 'Lazarette',
          };
          return (
            <section
              aria-label="Section 09: Passage Galley Sheet, Shopping List and SO 49 Stowage Map"
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-5 print-break-before"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D4D7C5] pb-4 print-avoid-break">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                    SECTION 09 &bull; ENO 2-BURNER GALLEY, 240L COLD CHAIN &amp; LOCKER TRIM
                  </p>
                  <h2 className="mt-1 font-display text-3xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
                    PASSAGE GALLEY SHEET, SHOPPING LIST &amp; SO 49 STOWAGE MAP
                  </h2>
                  <p className="mt-1 text-xs text-[#2D4E5E]">
                    {galley.scopeLabel} &bull; Provisioning Hub:{' '}
                    <strong className="text-[#09384E]">{galley.departureHubName}</strong>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1B576E]/30 bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] tabular-nums shrink-0">
                  <Utensils className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                  <span>
                    {galley.config.crewCount} Crew &bull; {galley.totalProvisionedDays}d Provisioned
                  </span>
                </span>
              </div>

              {/* Galley Summary KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums print-avoid-break">
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                  <p className="text-[10px] uppercase text-[#53717F]">Horizon</p>
                  <p className="mt-0.5 text-base font-bold text-[#09384E]">
                    {galley.totalProvisionedDays} Days
                  </p>
                  <p className="text-[10px] text-[#2D4E5E]">
                    {galley.config.passageDays}d sea + {galley.config.safetyReserveDays}d reserve
                  </p>
                </div>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                  <p className="text-[10px] uppercase text-[#53717F]">Total Payload</p>
                  <p className="mt-0.5 text-base font-bold text-[#09384E]">
                    {galley.totalEstimatedWeightKg.toFixed(1)} kg
                  </p>
                  <p className="text-[10px] text-[#2D4E5E]">
                    Across 6 SO 49 lockers
                  </p>
                </div>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                  <p className="text-[10px] uppercase text-[#53717F]">LPG Propane</p>
                  <p className="mt-0.5 text-base font-bold text-[#09384E]">
                    {galley.propaneCylindersNeeded} &times; 10 lb
                  </p>
                  <p className="text-[10px] text-[#2D4E5E]">
                    Eno 2-burner &amp; oven
                  </p>
                </div>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                  <p className="text-[10px] uppercase text-[#53717F]">Checklist</p>
                  <p className="mt-0.5 text-base font-bold text-[#1B7A5E]">
                    {stowedItemsCount} / {galley.allShoppingItems.length}
                  </p>
                  <p className="text-[10px] text-[#2D4E5E]">
                    Items stowed aboard
                  </p>
                </div>
              </div>

              {/* Hub Grocery Guidance & Dietary Tags */}
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-2 text-xs print:text-[10px] print-avoid-break">
                <p className="flex items-start gap-2 text-[#09384E]">
                  <MapPin className="h-3.5 w-3.5 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E521F]">
                      {galley.departureHubName} Provisioning:
                    </strong>{' '}
                    {galley.departureGroceryNote}
                  </span>
                </p>
                {galley.config.dietaryTags.length > 0 && (
                  <p className="text-[#2D4E5E] pt-1.5 border-t border-[#D4D7C5]">
                    <strong className="text-[#09384E]">Active Dietary Filters:</strong>{' '}
                    {galley.config.dietaryTags
                      .map((tag) => DIETARY_TAG_META[tag].label)
                      .join(', ')}
                    {galley.dietarySubstitutionsApplied.length > 0
                      ? ` — ${galley.dietarySubstitutionsApplied.join(' ')}`
                      : ''}
                  </p>
                )}
                {galley.overloadedLockerIds.length > 0 && (
                  <p className="flex items-start gap-1.5 pt-1.5 border-t border-[#D4D7C5] text-[#BD3F1D] font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#D84F29] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Locker limit exceeded in{' '}
                      {galley.overloadedLockerIds
                        .map((id) => lockerBadgeMap[id])
                        .join(', ')}
                      ; redistribute dry reserve to centerline bilge or split at downrange hub.
                    </span>
                  </p>
                )}
              </div>

              {/* 2-Column Hub Shopping Checklist */}
              <div className="space-y-2.5">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                  Hub Shopping &amp; Stowage Checklist ({galley.allShoppingItems.length} Line Items)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3">
                  {SHOPPING_AISLE_CATEGORIES.map((category) => {
                    const catItems = galley.shoppingByCategory[category];
                    if (catItems.length === 0) return null;
                    const catMeta = SHOPPING_AISLE_META[category];
                    return (
                      <div
                        key={`dossier-galley-cat-${category}`}
                        className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden print-avoid-break"
                      >
                        <div className="bg-[#F2F4E7] px-3 py-2 border-b border-[#D4D7C5]">
                          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                            {catMeta.label}
                          </p>
                        </div>
                        <ul className="divide-y divide-[#D4D7C5]/60">
                          {catItems.map((item) => {
                            const isChecked = galleyCheckedSet.has(item.id);
                            return (
                              <li
                                key={`dossier-shop-${item.id}`}
                                className="flex items-start gap-2 px-3 py-2 text-xs print:text-[10px]"
                              >
                                {isChecked ? (
                                  <CheckSquare
                                    className="h-3.5 w-3.5 text-[#1B7A5E] shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Square
                                    className="h-3.5 w-3.5 text-[#53717F] shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span
                                      className={`font-sans font-bold ${
                                        isChecked
                                          ? 'text-[#53717F] line-through'
                                          : 'text-[#09384E]'
                                      }`}
                                    >
                                      {item.name}
                                    </span>
                                    <span className="font-mono text-[10px] font-bold text-[#09384E] tabular-nums shrink-0">
                                      {item.quantity} {item.unit} ({item.estimatedWeightKg.toFixed(1)} kg)
                                    </span>
                                  </div>
                                  <p className="font-mono text-[9px] text-[#53717F] mt-0.5">
                                    Locker: {lockerBadgeMap[item.lockerId]}
                                    {item.dietaryNotes ? ` · ${item.dietaryNotes}` : ''}
                                  </p>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Condensed Day-by-Day Offshore Meal Table */}
              <div className="pt-3 border-t border-[#D4D7C5] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                    Condensed Passage Meal Rotation ({galley.displayedMenuDays} Days
                    {galley.reserveRotationCycleDays > 0
                      ? ` + ${galley.reserveRotationCycleDays}d Reserve Cycle`
                      : ''}
                    )
                  </h3>
                  <span className="font-mono text-[10px] text-[#53717F]">
                    Days 1–4 Fresh &bull; 5–7 Transition &bull; 8+ One-Pot Underway
                  </span>
                </div>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs print:text-[9px]">
                    <thead>
                      <tr className="border-b border-[#D4D7C5] bg-[#F2F4E7] font-mono text-[10px] print:text-[8px] uppercase tracking-[0.12em] text-[#53717F]">
                        <th className="py-2 px-2.5">Day</th>
                        <th className="py-2 px-2.5">Phase</th>
                        <th className="py-2 px-2.5">Breakfast</th>
                        <th className="py-2 px-2.5">Lunch</th>
                        <th className="py-2 px-2.5">Dinner</th>
                        <th className="py-2 px-2.5">Night Watch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4D7C5]/60">
                      {galley.dayPlans.map((day) => (
                        <tr
                          key={`dossier-meal-day-${day.dayNumber}`}
                          className="print-avoid-break"
                        >
                          <td className="py-1.5 px-2.5 font-mono font-bold text-[#09384E] tabular-nums whitespace-nowrap">
                            D{String(day.dayNumber).padStart(2, '0')}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-[10px] print:text-[8px] uppercase text-[#6E521F] whitespace-nowrap">
                            {day.phase === 'fresh-days'
                              ? 'Fresh'
                              : day.phase === 'transition'
                                ? 'Transition'
                                : 'One-Pot'}
                          </td>
                          <td className="py-1.5 px-2.5 text-[#09384E]">
                            {day.breakfast.title}
                          </td>
                          <td className="py-1.5 px-2.5 text-[#09384E]">
                            {day.lunch.title}
                          </td>
                          <td className="py-1.5 px-2.5 font-semibold text-[#09384E]">
                            {day.dinner.title}
                          </td>
                          <td className="py-1.5 px-2.5 text-[#2D4E5E]">
                            {day.nightWatchSnack.title}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {galley.reserveRotationCycleDays > 0 && (
                  <p className="text-[11px] print:text-[9px] text-[#2D4E5E] tabular-nums">
                    Days {galley.displayedMenuDays + 1}–{galley.totalProvisionedDays}: repeat the 6-day Offshore One-Pot menu cycle from centerline bilge &amp; freezer reserve stock (already included in shopping totals above).
                  </p>
                )}
              </div>

              {/* 6-Zone SO 49 Locker Stowage Table */}
              <div className="pt-3 border-t border-[#D4D7C5] space-y-2.5 print-avoid-break">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                  <span>Sun Odyssey 49 Locker Stowage &amp; Weight Trim Map (6 Zones)</span>
                </h3>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs print:text-[9px]">
                    <thead>
                      <tr className="border-b border-[#D4D7C5] bg-[#F2F4E7] font-mono text-[10px] print:text-[8px] uppercase tracking-[0.12em] text-[#53717F]">
                        <th className="py-2 px-2.5">Locker Zone</th>
                        <th className="py-2 px-2.5">Access</th>
                        <th className="py-2 px-2.5 text-right">Load / Max</th>
                        <th className="py-2 px-2.5">Weight-Trim Rule &amp; Assigned Provisions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D4D7C5]/60">
                      {galley.stowageZones.map((zone) => (
                        <tr key={`dossier-locker-${zone.id}`}>
                          <td className="py-2 px-2.5 align-top">
                            <p className="font-sans font-bold text-[#09384E]">
                              {zone.label}
                            </p>
                            <p className="text-[10px] print:text-[8px] text-[#53717F]">
                              {zone.vesselLocation}
                            </p>
                          </td>
                          <td className="py-2 px-2.5 align-top font-mono text-[10px] print:text-[8px] uppercase text-[#1B576E] whitespace-nowrap">
                            {zone.accessibilityLabel}
                          </td>
                          <td className="py-2 px-2.5 align-top text-right font-mono font-bold tabular-nums whitespace-nowrap">
                            <span
                              className={
                                zone.isOverloaded
                                  ? 'text-[#BD3F1D]'
                                  : 'text-[#09384E]'
                              }
                            >
                              {zone.estimatedLoadKg.toFixed(1)} / {zone.maxRecommendedKg} kg
                            </span>
                            {zone.isOverloaded && (
                              <span className="block text-[9px] uppercase text-[#BD3F1D]">
                                OVER LIMIT
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 align-top text-[#2D4E5E]">
                            <p className="leading-snug">{zone.weightRule}</p>
                            <p className="mt-1 font-mono text-[10px] print:text-[8px] text-[#09384E]">
                              Items:{' '}
                              {zone.items
                                .map(
                                  (i) =>
                                    `${i.name.split('(')[0].trim()} (${i.quantity} ${i.unit})`
                                )
                                .join(' · ')}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          );
        })()}

        {/* ================================================================= */}
        {/* OFFLINE FIELD PACK APPENDIX: CORRIDOR BRIEFINGS & PLAYBOOKS       */}
        {/* ================================================================= */}
        {loadedOfflinePack && showOfflineBriefings && (
          <section
            aria-label="Offline Field Pack Appendix: Corridor Tactical Briefings and Operational Playbooks"
            className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D4D7C5] pb-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                  STARLINK-DOWN FIELD PACK APPENDIX &bull; EMBEDDED TACTICAL REFERENCE
                </p>
                <h2 className="mt-1 font-display text-3xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
                  CORRIDOR BRIEFINGS &amp; OPERATIONAL PLAYBOOKS
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1B576E]/30 bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] tabular-nums">
                <BookOpen className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                <span>
                  {loadedOfflinePack.corridorBriefings.length} Briefings &bull;{' '}
                  {loadedOfflinePack.playbooks.length}{' '}
                  {loadedOfflinePack.playbooks.length === 1 ? 'Playbook' : 'Playbooks'}
                </span>
              </span>
            </div>

            {loadedOfflinePack.corridorBriefings.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                  Corridor Tactical Briefings ({loadedOfflinePack.corridorBriefings.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {loadedOfflinePack.corridorBriefings.map((entry, idx) => {
                    const edge = CORRIDOR_EDGE_MAP.get(entry.edgeId);
                    const heading = edge
                      ? edge.name
                      : entry.edgeId.replace(/-/g, ' ');
                    return (
                      <div
                        key={`offline-briefing-${entry.edgeId}-${entry.direction}-${idx}`}
                        className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2.5 print-avoid-break"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-sans text-sm font-bold text-[#09384E]">
                            {heading}
                          </h4>
                          <span className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#6E521F] shrink-0">
                            {entry.direction === 'reverse' ? 'Reverse' : 'Forward'}
                          </span>
                        </div>
                        <p className="text-xs text-[#2D4E5E] leading-relaxed">
                          {entry.briefing.tacticalSummary}
                        </p>
                        {entry.briefing.watchoutHazards.length > 0 && (
                          <div className="space-y-1 pt-1 border-t border-[#D4D7C5]">
                            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#BD3F1D] flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>Watchout Hazards</span>
                            </p>
                            <ul className="space-y-1 text-[11px] text-[#09384E] list-disc pl-4">
                              {entry.briefing.watchoutHazards.map((hazard, hIdx) => (
                                <li key={`haz-${idx}-${hIdx}`}>{hazard}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="grid grid-cols-1 gap-1.5 pt-2 border-t border-[#D4D7C5] text-[11px] text-[#2D4E5E]">
                          <p className="flex items-start gap-1.5">
                            <Radio className="h-3.5 w-3.5 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              <strong className="text-[#09384E]">VHF:</strong>{' '}
                              {entry.briefing.vhfChannels}
                            </span>
                          </p>
                          <p className="flex items-start gap-1.5">
                            <Fuel className="h-3.5 w-3.5 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              <strong className="text-[#09384E]">Fuel Strategy:</strong>{' '}
                              {entry.briefing.fuelStrategy}
                            </span>
                          </p>
                          {entry.briefing.bailoutHarbors.length > 0 && (
                            <p>
                              <strong className="text-[#09384E]">Bailout Harbors:</strong>{' '}
                              {entry.briefing.bailoutHarbors.join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {loadedOfflinePack.playbooks.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-[#D4D7C5]">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                  Regional Operational Playbooks ({loadedOfflinePack.playbooks.length})
                </h3>
                {loadedOfflinePack.playbooks.map((playbook) => (
                  <div
                    key={`offline-playbook-${playbook.id}`}
                    className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-3 print-avoid-break"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                          {playbook.kicker}
                        </p>
                        <h4 className="font-sans text-base font-bold text-[#09384E] mt-0.5">
                          {playbook.title}
                        </h4>
                        <p className="text-xs text-[#2D4E5E] mt-1 leading-relaxed">
                          {playbook.summary}
                        </p>
                      </div>
                      <span className="inline-flex items-center rounded-full border border-[#09384E] bg-[#09384E] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FAFBF4] shrink-0">
                        {playbook.vesselVerdictLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {playbook.phases.map((phase) => (
                        <div
                          key={`pb-${playbook.id}-ph-${phase.step}`}
                          className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] p-3"
                        >
                          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C] tabular-nums">
                            PHASE {phase.step} &bull; {phase.window}
                          </p>
                          <p className="font-sans text-xs font-bold text-[#09384E] mt-0.5">
                            {phase.title}
                          </p>
                          <p className="text-[11px] text-[#2D4E5E] mt-1 leading-snug">
                            {phase.detail}
                          </p>
                        </div>
                      ))}
                    </div>

                    {playbook.gearAndClearanceChecklist.length > 0 && (
                      <div className="pt-2 border-t border-[#D4D7C5]">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#09384E] mb-1.5">
                          Gear &amp; Clearance Checklist
                        </p>
                        <ul className="space-y-1 text-[11px] text-[#2D4E5E] list-disc pl-4">
                          {playbook.gearAndClearanceChecklist.map((item, cIdx) => (
                            <li key={`pb-chk-${playbook.id}-${cIdx}`}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </article>
  );
}
