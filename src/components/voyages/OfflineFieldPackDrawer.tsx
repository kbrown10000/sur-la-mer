'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  FileJson,
  HardDriveDownload,
  Lock,
  Navigation,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import { useOfflineCockpit } from '@/components/shared/OfflineCockpitProvider';
import type { VesselProfileKey } from '@/components/voyages/VesselCompatibilityRibbon';
import type { ReadinessDraftSnapshot } from '@/components/voyages/WatchBillChecklistPanel';
import {
  buildOfflinePackId,
  buildVoyageOfflineFieldPack,
  deleteOfflineFieldPack,
  formatPackSizeKb,
  normalizeBaseVoyageId,
  saveOfflineFieldPack,
  serializeOfflinePackJson,
  type VoyageOfflineFieldPack,
} from '@/lib/offline-pack';
import {
  isBrowserOffline,
  removeOfflineQueueItem,
  retryAllAuthRequiredQueueItems,
  retryOfflineQueueItem,
  type OfflineMutationKind,
} from '@/lib/offline-queue';
import {
  hasOwnForbiddenGalleyProtoKey,
  sanitizeGalleyCheckedIds,
  sanitizeGalleyPlanConfig,
} from '@/lib/galley-planner';
import { sanitizeMaintenanceReadinessAlerts } from '@/lib/maintenance-math';
import {
  sanitizeChecklistStatusMap,
  sanitizeCustomReadinessItems,
} from '@/lib/readiness-checklist';
import type { VoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import { cacheUrlsInServiceWorker } from '@/lib/sw-register';
import { sanitizeWatchBillConfig } from '@/lib/watch-bill';
import type { VoyageBudgetOptions } from '@/types/budget';
import type { GalleyDraftSnapshot, GalleyPlanConfig } from '@/types/galley';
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
  NamingDisplayMode,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export interface OfflineFieldPackDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeScenario: VoyageScenario;
  activeTimeline: VoyageTimelineResult;
  activeLedger: VoyageRegulatoryLedger;
  vessel: VesselEnvelope;
  vesselKey: VesselProfileKey;
  startDateIso: string;
  namingMode: NamingDisplayMode;
  customAnchorages: PlannerAnchorage[];
  budgetOptions: VoyageBudgetOptions;
  readinessSnapshot?: ReadinessDraftSnapshot | null;
  galleySnapshot?: GalleyDraftSnapshot | null;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function triggerTextDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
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

function formatSavedTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  }) + ' UTC';
}

function getKindLabel(kind: OfflineMutationKind): string {
  switch (kind) {
    case 'logbook':
      return 'Logbook Dispatch';
    case 'tracker-checkin':
      return 'Position Check-In';
    case 'readiness':
      return 'Readiness & Watch';
  }
}

export default function OfflineFieldPackDrawer({
  isOpen,
  onClose,
  activeScenario,
  activeTimeline,
  activeLedger,
  vessel,
  vesselKey,
  startDateIso,
  namingMode,
  customAnchorages,
  budgetOptions,
  readinessSnapshot = null,
  galleySnapshot = null,
}: OfflineFieldPackDrawerProps) {
  const headingId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const { openAuthModal } = useCrew();
  const {
    isOnline,
    swStatus,
    packs,
    queueItems,
    pendingCount,
    authRequiredCount,
    failedCount,
    isSyncing,
    refreshPacks,
    refreshQueue,
    syncNow,
    resetAllOfflineCaches,
  } = useOfflineCockpit();

  const [packing, setPacking] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [confirmResetCache, setConfirmResetCache] = useState<boolean>(false);
  const [confirmDeletePackId, setConfirmDeletePackId] = useState<string | null>(
    null
  );
  const [actionNotice, setActionNotice] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const activePackId = useMemo(
    () => buildOfflinePackId(normalizeBaseVoyageId(activeScenario.id), vesselKey),
    [activeScenario.id, vesselKey]
  );

  const existingActivePack = useMemo(
    () => packs.find((p) => p.packId === activePackId) ?? null,
    [packs, activePackId]
  );

  // Focus management, Tab trap, Escape close, restore focus
  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const dialogEl = dialogRef.current;
    if (dialogEl) {
      const firstFocusable = dialogEl.querySelector<HTMLElement>(
        FOCUSABLE_SELECTOR
      );
      if (firstFocusable) {
        firstFocusable.focus();
      } else {
        dialogEl.focus();
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          !dialogRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !dialogRef.current.contains(document.activeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const resolveReadinessForPack = async (
    baseVoyageId: string
  ): Promise<{
    watchBillConfig?: Partial<WatchBillConfig>;
    checklistStatus?: Record<string, ChecklistItemStatus>;
    customChecklistItems?: CustomReadinessItem[];
    maintenanceAlerts?: MaintenanceReadinessAlert[];
  }> => {
    const matchingReadiness =
      readinessSnapshot && readinessSnapshot.voyageId === baseVoyageId
        ? readinessSnapshot
        : null;
    if (matchingReadiness) {
      return {
        watchBillConfig: matchingReadiness.watchBillConfig,
        checklistStatus: matchingReadiness.checklistStatus,
        customChecklistItems: matchingReadiness.customChecklistItems,
        ...(matchingReadiness.maintenanceAlerts &&
        matchingReadiness.maintenanceAlerts.length > 0
          ? { maintenanceAlerts: matchingReadiness.maintenanceAlerts }
          : {}),
      };
    }

    let watchBillConfig: Partial<WatchBillConfig> | undefined;
    let checklistStatus: Record<string, ChecklistItemStatus> | undefined;
    let customChecklistItems: CustomReadinessItem[] | undefined;
    let maintenanceAlerts: MaintenanceReadinessAlert[] | undefined;

    if (typeof window !== 'undefined') {
      const readJson = <T,>(key: string): T | null => {
        try {
          const raw = window.localStorage.getItem(key);
          return raw ? (JSON.parse(raw) as T) : null;
        } catch {
          return null;
        }
      };

      const voyageBlob = readJson<{
        checklistStatus?: Record<string, ChecklistItemStatus>;
        customItems?: CustomReadinessItem[];
        selectedWatchLegNumber?: number;
      }>(`sur-la-mer:readiness:${baseVoyageId}:0`);

      if (voyageBlob) {
        if (voyageBlob.checklistStatus) {
          const sanitized = sanitizeChecklistStatusMap(voyageBlob.checklistStatus);
          if (Object.keys(sanitized).length > 0) checklistStatus = sanitized;
        }
        if (Array.isArray(voyageBlob.customItems)) {
          const sanitized = sanitizeCustomReadinessItems(voyageBlob.customItems);
          if (sanitized.length > 0) customChecklistItems = sanitized;
        }
        const preferredLeg =
          typeof voyageBlob.selectedWatchLegNumber === 'number'
            ? voyageBlob.selectedWatchLegNumber
            : 1;
        const legBlob = readJson<Partial<WatchBillConfig>>(
          `sur-la-mer:readiness:${baseVoyageId}:${preferredLeg}`
        );
        if (legBlob) {
          watchBillConfig = sanitizeWatchBillConfig(legBlob, {
            legNumber: preferredLeg,
          });
        }
      }

      if (!watchBillConfig) {
        const legCount = Math.max(1, activeTimeline.legs.length);
        for (let legNum = 1; legNum <= legCount; legNum += 1) {
          const legBlob = readJson<Partial<WatchBillConfig>>(
            `sur-la-mer:readiness:${baseVoyageId}:${legNum}`
          );
          if (legBlob) {
            watchBillConfig = sanitizeWatchBillConfig(legBlob, {
              legNumber: legNum,
            });
            break;
          }
        }
      }

      // Compatibility fallback if stored under legacy/v1 readiness key
      if (!checklistStatus && !customChecklistItems && !watchBillConfig) {
        const legacyBlob = readJson<{
          watchBillConfig?: Partial<WatchBillConfig>;
          checklistStatus?: Record<string, ChecklistItemStatus>;
          customChecklistItems?: CustomReadinessItem[];
          customItems?: CustomReadinessItem[];
        }>(`slm_voyage_readiness_v1:${baseVoyageId}`);
        if (legacyBlob) {
          if (legacyBlob.checklistStatus) {
            const sanitized = sanitizeChecklistStatusMap(legacyBlob.checklistStatus);
            if (Object.keys(sanitized).length > 0) checklistStatus = sanitized;
          }
          const rawCustom = legacyBlob.customChecklistItems ?? legacyBlob.customItems;
          if (Array.isArray(rawCustom)) {
            const sanitized = sanitizeCustomReadinessItems(rawCustom);
            if (sanitized.length > 0) customChecklistItems = sanitized;
          }
          if (legacyBlob.watchBillConfig) {
            watchBillConfig = sanitizeWatchBillConfig(legacyBlob.watchBillConfig);
          }
        }
      }
    }

    if (!isBrowserOffline() && baseVoyageId) {
      const controller = new AbortController();
      const timeoutId =
        typeof window !== 'undefined'
          ? window.setTimeout(() => controller.abort(), 2500)
          : null;
      try {
        const res = await fetch(
          `/api/voyages/readiness?voyageId=${encodeURIComponent(baseVoyageId)}`,
          { signal: controller.signal, cache: 'no-store' }
        );
        if (res.ok) {
          const data = (await res.json()) as VoyageReadinessApiResponse;
          if (data?.success && data.voyageRow) {
            const remoteChecklist = sanitizeChecklistStatusMap(
              data.voyageRow.checklistItems
            );
            if (Object.keys(remoteChecklist).length > 0) {
              checklistStatus = remoteChecklist;
            }
            const remoteCustom = sanitizeCustomReadinessItems(
              data.voyageRow.customItems
            );
            if (remoteCustom.length > 0) {
              customChecklistItems = remoteCustom;
            }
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
              watchBillConfig = sanitizeWatchBillConfig(pickedConfig);
            }
          }
        }
        const maintRes = await fetch('/api/yacht/maintenance', {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (maintRes.ok) {
          const maintData = (await maintRes.json()) as MaintenanceApiResponse;
          if (maintData?.success && Array.isArray(maintData.readinessAlerts)) {
            const sanitized = sanitizeMaintenanceReadinessAlerts(
              maintData.readinessAlerts
            );
            if (sanitized.length > 0) {
              maintenanceAlerts = sanitized;
            }
          }
        }
      } catch {
        // Best-effort hydration; fall back to localStorage snapshot silently
      } finally {
        if (timeoutId !== null) {
          window.clearTimeout(timeoutId);
        }
      }
    }

    return {
      ...(watchBillConfig ? { watchBillConfig } : {}),
      ...(checklistStatus ? { checklistStatus } : {}),
      ...(customChecklistItems ? { customChecklistItems } : {}),
      ...(maintenanceAlerts ? { maintenanceAlerts } : {}),
    };
  };

  const handleDownloadOfflinePack = async () => {
    setPacking(true);
    setActionNotice(null);
    try {
      const baseVoyageId = normalizeBaseVoyageId(activeScenario.id);
      const hydratedReadiness = await resolveReadinessForPack(baseVoyageId);

      // Resolve Galley Plan config & checked items from lifted snapshot or localStorage fallback
      const maxLegIndex = Math.max(0, activeTimeline.legs.length - 1);
      let resolvedGalleyConfig: Partial<GalleyPlanConfig> | undefined;
      let resolvedGalleyCheckedIds: string[] | undefined;
      if (galleySnapshot && galleySnapshot.voyageId === baseVoyageId) {
        const clampedTargetLegIndex =
          galleySnapshot.galleyConfig.targetLegIndex !== null &&
          galleySnapshot.galleyConfig.targetLegIndex !== undefined &&
          galleySnapshot.galleyConfig.targetLegIndex >= 0 &&
          galleySnapshot.galleyConfig.targetLegIndex <= maxLegIndex
            ? galleySnapshot.galleyConfig.targetLegIndex
            : null;
        resolvedGalleyConfig = {
          crewCount: budgetOptions.crewCount,
          safetyReserveDays: galleySnapshot.galleyConfig.safetyReserveDays,
          dietaryTags: galleySnapshot.galleyConfig.dietaryTags,
          targetLegIndex: clampedTargetLegIndex,
        };
        resolvedGalleyCheckedIds = galleySnapshot.galleyCheckedIds;
      } else if (typeof window !== 'undefined') {
        try {
          const rawGalley = window.localStorage.getItem(
            `sur-la-mer:galley:${baseVoyageId}`
          );
          if (rawGalley) {
            const parsed: unknown = JSON.parse(rawGalley);
            if (
              parsed &&
              typeof parsed === 'object' &&
              !Array.isArray(parsed) &&
              !hasOwnForbiddenGalleyProtoKey(parsed)
            ) {
              const record = parsed as Record<string, unknown>;
              const sanitized = sanitizeGalleyPlanConfig(record, {
                crewCount: budgetOptions.crewCount,
                maxLegIndex,
              });
              const partialGalley: Partial<GalleyPlanConfig> = {
                crewCount: budgetOptions.crewCount,
                dietaryTags: sanitized.dietaryTags,
                targetLegIndex: sanitized.targetLegIndex,
              };
              resolvedGalleyConfig = partialGalley;
              const checked = sanitizeGalleyCheckedIds(record.checkedIds);
              if (checked.length > 0) {
                resolvedGalleyCheckedIds = checked;
              }
            }
          }
        } catch {
          // Ignore corrupted localStorage cleanly
        }
      }

      const built = buildVoyageOfflineFieldPack({
        scenario: activeScenario,
        startDateIso,
        vesselKey,
        vessel,
        namingMode,
        timeline: activeTimeline,
        ledger: activeLedger,
        customAnchorages,
        budgetOptions,
        ...hydratedReadiness,
        ...(resolvedGalleyConfig ? { galleyConfig: resolvedGalleyConfig } : {}),
        ...(resolvedGalleyCheckedIds
          ? { galleyCheckedIds: resolvedGalleyCheckedIds }
          : {}),
      });

      const saved = await saveOfflineFieldPack(built);
      await refreshPacks();

      const swWarmResult = await cacheUrlsInServiceWorker([
        '/voyages',
        '/logbook',
        '/voyages/dossier',
        saved.dossierUrl,
      ]);

      setActionNotice({
        tone: 'success',
        text: swWarmResult.cachedCount > 0
          ? `Cached "${saved.title}" (${formatPackSizeKb(saved.sizeBytes)}) in IndexedDB and pinned ${swWarmResult.cachedCount} cockpit routes for Starlink-Down mode.`
          : `Saved "${saved.title}" (${formatPackSizeKb(saved.sizeBytes)}) to IndexedDB. Open Offline Dossier anytime from this browser.`,
      });
    } catch {
      setActionNotice({
        tone: 'error',
        text: 'Could not save the Voyage Offline Field Pack. Check browser storage availability and try again.',
      });
    } finally {
      setPacking(false);
    }
  };

  const handleExportPackJson = (pack: VoyageOfflineFieldPack) => {
    const filename = `${pack.scenarioSlug || pack.voyageId}-offline-field-pack.json`;
    triggerTextDownload(
      serializeOfflinePackJson(pack),
      filename,
      'application/json;charset=utf-8'
    );
  };

  const handleExportPackGpx = (pack: VoyageOfflineFieldPack) => {
    triggerTextDownload(
      pack.gpxXml,
      pack.gpxFilename,
      'application/gpx+xml;charset=utf-8'
    );
  };

  const handleDeletePack = async (packId: string) => {
    await deleteOfflineFieldPack(packId);
    setConfirmDeletePackId(null);
    await refreshPacks();
    setActionNotice({
      tone: 'warning',
      text: 'Removed cached Voyage Offline Field Pack from this device.',
    });
  };

  const handleResetCaches = async () => {
    setResetting(true);
    setActionNotice(null);
    try {
      await resetAllOfflineCaches({ clearPacks: false });
      setConfirmResetCache(false);
      setActionNotice({
        tone: 'success',
        text: 'Service Worker route cache was cleared and refreshed. Your IndexedDB Field Packs were preserved — click "Refresh Offline Pack" to re-pin cockpit routes for Starlink-Down mode.',
      });
    } finally {
      setResetting(false);
    }
  };

  const handleRetryQueueItem = async (id: string) => {
    await retryOfflineQueueItem(id);
    await refreshQueue();
    if (isOnline) {
      await syncNow();
    }
  };

  const handleDismissQueueItem = async (id: string) => {
    await removeOfflineQueueItem(id);
    await refreshQueue();
  };

  const handleSignInToResume = () => {
    openAuthModal({
      mode: 'login',
      reason: 'Sign in with your crew or skipper account to sync paused offline writes.',
      onAuthenticated: () => {
        void retryAllAuthRequiredQueueItems().then(() => syncNow());
      },
    });
  };

  const activeLegCount = activeScenario.corridorRefs.length;
  const activeUniqueStops = new Set<string>([
    activeScenario.originNodeId,
    activeScenario.destinationNodeId,
  ]);
  for (const leg of activeTimeline.legs) {
    activeUniqueStops.add(leg.fromNodeId);
    activeUniqueStops.add(leg.toNodeId);
  }

  return (
    <div
      className="print:hidden fixed inset-0 z-[90] flex justify-end bg-[#05202E]/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        className="relative flex h-full w-full max-w-xl flex-col bg-[#FAFBF4] text-[#09384E] border-l border-[#D4D7C5] shadow-2xl overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
      >
        {/* Pelagic Header Band */}
        <div className="bg-[#09384E] text-[#FAFBF4] px-5 py-4 border-b border-[#C39F58] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#C39F58]">
                STARLINK-DOWN MODE &bull; COCKPIT FIELD PACK
              </p>
              <h2
                id={headingId}
                className="mt-1 font-display text-3xl tracking-[0.04em] uppercase leading-none text-[#FAFBF4]"
              >
                OFFLINE PACK &amp; SYNC QUEUE
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Offline Field Pack drawer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#367684] bg-[#05202E] text-[#FAFBF4] hover:border-[#C39F58] hover:text-[#C39F58] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Connectivity & SW Telemetry Strip */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#1B576E]">
            <div className="flex flex-wrap items-center gap-2">
              {isOnline ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7A5E] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                  <Wifi className="h-3 w-3" aria-hidden="true" />
                  <span>Online</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  <span>Starlink-Down Offline</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#367684] bg-[#05202E] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#CBE3E6]">
                <ShieldCheck className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
                <span>
                  SW:{' '}
                  {swStatus === 'ready'
                    ? 'Active'
                    : swStatus === 'unsupported'
                      ? 'Unsupported'
                      : swStatus === 'unavailable'
                        ? 'Standby'
                        : 'Checking…'}
                </span>
              </span>
            </div>

            {!confirmResetCache ? (
              <button
                type="button"
                onClick={() => setConfirmResetCache(true)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#367684] bg-[#05202E] hover:border-[#C39F58] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#CBE3E6] hover:text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset Offline Cache</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleResetCaches()}
                  disabled={resetting}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4]"
                >
                  <span>{resetting ? 'Clearing…' : 'Confirm Reset'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetCache(false)}
                  className="inline-flex min-h-[32px] items-center rounded-full border border-[#367684] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#CBE3E6] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5 bg-[#F2F4E7]">
          {actionNotice && (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                actionNotice.tone === 'success'
                  ? 'border-[#1B7A5E]/40 bg-[#FAFBF4] text-[#145F49]'
                  : actionNotice.tone === 'warning'
                    ? 'border-[#C39F58] bg-[#FAFBF4] text-[#6E521F]'
                    : 'border-[#D84F29]/50 bg-[#FAFBF4] text-[#BD3F1D]'
              }`}
            >
              {actionNotice.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#1B7A5E]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#D84F29]" aria-hidden="true" />
              )}
              <span>{actionNotice.text}</span>
            </div>
          )}

          {/* Section 1: Active Route Pack Builder */}
          <section className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  ACTIVE ROUTE SNAPSHOT
                </p>
                <h3 className="mt-0.5 font-sans text-base font-bold text-[#09384E] truncate">
                  {activeScenario.title}
                </h3>
                <p className="text-xs text-[#2D4E5E] mt-0.5">
                  Caches port dossiers, corridor briefings, regional playbooks, lock tables, watch bill, readiness checklist, galley sheet, 300-DPI vector schematic, and GPX 1.1 locally in IndexedDB.
                </p>
              </div>
              {existingActivePack && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#1B7A5E]/40 bg-[#1B7A5E]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#145F49] shrink-0">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Cached</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  DISTANCE
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                  {Math.round(activeTimeline.totalDistanceNM).toLocaleString('en-US')} NM
                </p>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  LEGS / PORTS
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                  {activeLegCount} / {activeUniqueStops.size}
                </p>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  DEPARTURE
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                  {startDateIso.slice(0, 10)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleDownloadOfflinePack()}
                disabled={packing}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <HardDriveDownload className="h-4 w-4" aria-hidden="true" />
                <span>
                  {packing
                    ? 'Building Pack…'
                    : existingActivePack
                      ? 'Refresh Offline Pack'
                      : 'Download Voyage Offline Pack'}
                </span>
              </button>

              {existingActivePack && (
                <a
                  href={existingActivePack.dossierUrl}
                  onClick={() => onCloseRef.current()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#09384E] bg-[#09384E] hover:bg-[#1B576E] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                  <span>Open Offline Dossier</span>
                </a>
              )}
            </div>
          </section>

          {/* Section 2: Cached Voyage Field Packs */}
          <section className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  ON-DEVICE STORAGE (INDEXEDDB)
                </p>
                <h3 className="font-sans text-sm font-bold text-[#09384E]">
                  Cached Voyage Field Packs ({packs.length})
                </h3>
              </div>
              <span className="font-mono text-[11px] font-bold text-[#53717F] tabular-nums">
                {formatPackSizeKb(
                  packs.reduce((sum, p) => sum + (p.sizeBytes || 0), 0)
                )}{' '}
                total
              </span>
            </div>

            {packs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D7C5] bg-[#F2F4E7] p-4 text-xs text-[#2D4E5E]">
                No Voyage Offline Field Packs cached on this device yet. Click{' '}
                <strong className="text-[#09384E]">
                  Download Voyage Offline Pack
                </strong>{' '}
                above before dropping lines for Starlink-Down passage access.
              </div>
            ) : (
              <ul className="space-y-3">
                {packs.map((pack) => {
                  const isConfirmingDelete = confirmDeletePackId === pack.packId;
                  return (
                    <li
                      key={pack.packId}
                      className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-sans text-sm font-bold text-[#09384E] truncate">
                            {pack.title}
                          </p>
                          <p className="font-mono text-[11px] text-[#2D4E5E] tabular-nums mt-0.5">
                            {pack.routeSummary}
                          </p>
                          <p className="font-mono text-[10px] text-[#53717F] tabular-nums mt-1">
                            Saved {formatSavedTimestamp(pack.savedAtIso)} &bull;{' '}
                            {formatPackSizeKb(pack.sizeBytes)} &bull;{' '}
                            {pack.corridorBriefings.length} briefings &bull;{' '}
                            {pack.playbooks.length}{' '}
                            {pack.playbooks.length === 1 ? 'playbook' : 'playbooks'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={pack.dossierUrl}
                          onClick={() => onCloseRef.current()}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                          <span>Open Offline Dossier</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleExportPackJson(pack)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          <FileJson className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                          <span>Export JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportPackGpx(pack)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          <Download className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                          <span>Export GPX</span>
                        </button>

                        {!isConfirmingDelete ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePackId(pack.packId)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#D84F29] hover:text-[#BD3F1D] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#53717F] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDeletePack(pack.packId)}
                              className="inline-flex min-h-[36px] items-center rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePackId(null)}
                              className="inline-flex min-h-[36px] items-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#2D4E5E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Section 3: Offline Write Queue Inspector */}
          <section className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  FIFO OUTBOX &bull; AUTO-SYNC ON RECONNECT
                </p>
                <h3 className="font-sans text-sm font-bold text-[#09384E]">
                  Offline Write Queue ({queueItems.length})
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {authRequiredCount > 0 && isOnline && (
                  <button
                    type="button"
                    onClick={handleSignInToResume}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign In</span>
                  </button>
                )}
                {pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void syncNow({ forceReclaimSyncing: true })}
                    disabled={!isOnline || isSyncing}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-[#C39F58] ${isSyncing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isSyncing ? 'Syncing…' : 'Sync Now'}</span>
                  </button>
                )}
              </div>
            </div>

            {queueItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D7C5] bg-[#F2F4E7] p-4 text-xs text-[#2D4E5E] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1B7A5E] shrink-0" aria-hidden="true" />
                <span>
                  All cockpit writes are synced. Logbook entries, skipper position check-ins, and readiness sign-offs recorded offline will queue here automatically.
                </span>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {queueItems.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#1B576E]">
                            <Navigation className="h-3 w-3" aria-hidden="true" />
                            <span>{getKindLabel(item.kind)}</span>
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] ${
                              item.status === 'auth_required'
                                ? 'bg-[#D84F29] text-white'
                                : item.status === 'failed_permanent'
                                  ? 'bg-[#BD3F1D] text-white'
                                  : item.status === 'syncing'
                                    ? 'bg-[#09384E] text-[#C39F58]'
                                    : 'bg-[#E3F0F0] text-[#09384E]'
                            }`}
                          >
                            {item.status === 'auth_required'
                              ? 'Auth Required'
                              : item.status === 'failed_permanent'
                                ? 'Failed'
                                : item.status === 'syncing'
                                  ? 'Syncing'
                                  : 'Pending'}
                          </span>
                        </div>
                        <p className="font-sans text-xs font-bold text-[#09384E] mt-1">
                          {item.label}
                        </p>
                        <p className="font-mono text-[10px] text-[#53717F] tabular-nums mt-0.5">
                          Queued {formatSavedTimestamp(item.queuedAtIso)} &bull;
                          Retries: {item.retryCount}
                          {item.httpStatus ? ` • HTTP ${item.httpStatus}` : ''}
                        </p>
                        {item.lastError && (
                          <p className="text-[11px] text-[#BD3F1D] mt-1">
                            {item.lastError}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(item.status === 'failed_permanent' ||
                        item.status === 'auth_required' ||
                        (item.status === 'syncing' && !isSyncing)) && (
                        <button
                          type="button"
                          onClick={() => void handleRetryQueueItem(item.id)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#09384E] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          <span>Retry</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDismissQueueItem(item.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#D84F29] hover:text-[#BD3F1D] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#53717F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>Dismiss</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {failedCount > 0 && (
              <p className="font-mono text-[10px] text-[#BD3F1D]">
                {failedCount}{' '}
                {failedCount === 1 ? 'item requires' : 'items require'} review.
                Retry after checking fields or dismiss to clear.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
