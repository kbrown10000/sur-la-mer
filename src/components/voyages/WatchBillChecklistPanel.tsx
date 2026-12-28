'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Award,
  CheckSquare,
  ChevronDown,
  Clock,
  Compass,
  Info,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  ShieldCheck,
  Square,
  Sun,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
import { useCrew } from '@/components/crew/CrewProvider';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { sanitizeMaintenanceReadinessAlerts } from '@/lib/maintenance-math';
import type { VoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import {
  enqueueOfflineMutation,
  isBrowserOffline,
  isNetworkFailureError,
} from '@/lib/offline-queue';
import {
  COUNTDOWN_BUCKETS,
  COUNTDOWN_BUCKET_META,
  MAX_CUSTOM_READINESS_ITEMS,
  buildPreDepartureChecklist,
  sanitizeChecklistStatusMap,
  sanitizeCustomReadinessItems,
  summarizeReadinessProgress,
} from '@/lib/readiness-checklist';
import { isTransientDossierScenarioId } from '@/lib/voyage-dossier';
import {
  DEFAULT_WATCHSTANDERS,
  DEFAULT_WATCH_BILL_CONFIG,
  WATCH_SYSTEM_META,
  deriveLegTimezoneOffsetHours,
  formatTimezoneOffsetLabel,
  generateOffshoreWatchBill,
  isDefaultWatchBillConfig,
  isMultiDayOffshoreLeg,
  sanitizeWatchBillConfig,
} from '@/lib/watch-bill';
import {
  scoreCrewMemberForWatch,
  scoreQualificationRecord,
  suggestWatchBillOrder,
} from '@/lib/crew-qualifications';
import {
  SAILING_CERT_CATALOG,
  type CrewLogisticsApiResponse,
  type CrewQualificationRecord,
} from '@/types/crew-logistics';
import type { LegRegistrationRecord } from '@/types/crew';
import type {
  MaintenanceApiResponse,
  MaintenanceReadinessAlert,
  MaintenanceReadinessSummary,
} from '@/types/maintenance';
import type {
  ChecklistItemStatus,
  CountdownBucket,
  CustomReadinessItem,
  VoyageReadinessApiResponse,
  WatchBillConfig,
  WatchSystemId,
} from '@/types/readiness';
import type { VoyageScenario, VoyageTimelineResult } from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

const CERT_SPEC_MAP = new Map(
  SAILING_CERT_CATALOG.map((c) => [c.code, c])
);

export interface ReadinessDraftSnapshot {
  voyageId: string;
  watchBillConfig: WatchBillConfig;
  checklistStatus: Record<string, ChecklistItemStatus>;
  customChecklistItems: CustomReadinessItem[];
  maintenanceAlerts?: MaintenanceReadinessAlert[];
  hasCustomReadiness: boolean;
}

export interface WatchBillChecklistPanelProps {
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  ledger: VoyageRegulatoryLedger;
  vessel: VesselEnvelope;
  isSavedScenario: boolean;
  onReadinessChange?: (snapshot: ReadinessDraftSnapshot) => void;
  onOpenDossier?: () => void;
}

const LOCAL_STORAGE_PREFIX = 'sur-la-mer:readiness:';
const WATCH_SYSTEM_ORDER: readonly WatchSystemId[] = [
  'three-on-six-off',
  'swedish-watch',
  'two-person-watch',
  'four-on-eight-off',
];

const TIMEZONE_OPTIONS: readonly number[] = Array.from(
  { length: 27 },
  (_, idx) => idx - 12
);

interface LocalVoyageReadinessBlob {
  checklistStatus?: Record<string, ChecklistItemStatus>;
  customItems?: CustomReadinessItem[];
  selectedWatchLegNumber?: number;
}

function getBaseVoyageId(scenarioId: string): string {
  return scenarioId.replace(/-custom$/, '');
}

function readLocalJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export default function WatchBillChecklistPanel({
  scenario,
  timeline,
  ledger,
  vessel,
  isSavedScenario,
  onReadinessChange,
  onOpenDossier,
}: WatchBillChecklistPanelProps) {
  const { crew, openAuthModal } = useCrew();
  const crewId = crew?.id ?? null;
  const baseVoyageId = useMemo(() => getBaseVoyageId(scenario.id), [scenario.id]);
  const canSyncRemote = useMemo(
    () =>
      !isTransientDossierScenarioId(scenario.id) &&
      (Boolean(scenario.isCuratedPreset) || isSavedScenario || scenario.id.startsWith('variant-')),
    [scenario.id, scenario.isCuratedPreset, isSavedScenario]
  );

  // Identify qualifying multi-day offshore legs on this scenario
  const legDescriptors = useMemo(() => {
    return timeline.legs.map((leg) => {
      const edge = CORRIDOR_EDGE_MAP.get(leg.edgeId);
      const fromNode = NAV_NODE_MAP.get(leg.fromNodeId);
      const toNode = NAV_NODE_MAP.get(leg.toNodeId);
      const isOffshore = edge ? isMultiDayOffshoreLeg(leg, edge) : false;
      const derivedTz =
        fromNode && toNode
          ? deriveLegTimezoneOffsetHours(fromNode.lon, toNode.lon)
          : 0;
      return {
        legNumber: leg.legIndex + 1,
        leg,
        edge,
        fromName: fromNode?.shortName ?? leg.fromNodeId,
        toName: toNode?.shortName ?? leg.toNodeId,
        isOffshore,
        derivedTz,
      };
    });
  }, [timeline.legs]);

  const legDescriptorsRef = useRef(legDescriptors);
  legDescriptorsRef.current = legDescriptors;

  const legStructureKey = useMemo(
    () =>
      legDescriptors
        .map((d) => `${d.legNumber}:${d.leg.edgeId}:${d.derivedTz}`)
        .join('|'),
    [legDescriptors]
  );

  const qualifyingOffshoreCount = useMemo(
    () => legDescriptors.filter((d) => d.isOffshore).length,
    [legDescriptors]
  );

  const defaultLegNumber = useMemo(() => {
    const firstOffshore = legDescriptors.find((d) => d.isOffshore);
    return firstOffshore?.legNumber ?? legDescriptors[0]?.legNumber ?? 1;
  }, [legDescriptors]);

  const [selectedLegNumber, setSelectedLegNumber] =
    useState<number>(defaultLegNumber);
  const [selectedDayView, setSelectedDayView] = useState<'1' | '2' | '3' | 'all'>('1');
  const [bucketFilter, setBucketFilter] = useState<'all' | CountdownBucket>('all');

  // Persisted readiness state (voyage-scoped checklist & per-leg watch configs)
  const [hydratedVoyageId, setHydratedVoyageId] = useState<string>(baseVoyageId);
  const [checklistStatus, setChecklistStatus] = useState<
    Record<string, ChecklistItemStatus>
  >({});
  const [customItems, setCustomItems] = useState<CustomReadinessItem[]>([]);
  const [legWatchConfigs, setLegWatchConfigs] = useState<
    Record<string, WatchBillConfig>
  >({});

  // Live crew registrations for the selected leg
  const [legRegistrations, setLegRegistrations] = useState<
    LegRegistrationRecord[]
  >([]);
  const [rosterLoading, setRosterLoading] = useState<boolean>(false);

  // Crew-gated qualifications for Watch Captain auto-suggestions (NEVER fetched for guests)
  const [crewQualifications, setCrewQualifications] = useState<
    CrewQualificationRecord[]
  >([]);

  // Live vessel maintenance & critical spares readiness alerts (/api/yacht/maintenance)
  const [maintenanceAlerts, setMaintenanceAlerts] = useState<
    MaintenanceReadinessAlert[]
  >([]);
  const [maintenanceSummary, setMaintenanceSummary] =
    useState<MaintenanceReadinessSummary | null>(null);

  // Form inputs & async feedback
  const [newWatchstanderName, setNewWatchstanderName] = useState<string>('');
  const [customBucket, setCustomBucket] = useState<CountdownBucket>('T-48h');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [customDetail, setCustomDetail] = useState<string>('');
  const [syncLoading, setSyncLoading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Monotonic sequence refs, sequential mutation queue, and active AbortControllers
  const voyageLoadSeqRef = useRef<number>(0);
  const rosterLoadSeqRef = useRef<number>(0);
  const logisticsLoadSeqRef = useRef<number>(0);
  const mutationSeqRef = useRef<number>(0);
  const activeVoyageIdRef = useRef<string>(baseVoyageId);
  activeVoyageIdRef.current = baseVoyageId;
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());
  const activeMutationControllersRef = useRef<Set<AbortController>>(new Set());
  const hydrationControllerRef = useRef<AbortController | null>(null);
  const checklistStatusRef = useRef<Record<string, ChecklistItemStatus>>(
    checklistStatus
  );
  checklistStatusRef.current = checklistStatus;
  const customItemsRef = useRef<CustomReadinessItem[]>(customItems);
  customItemsRef.current = customItems;

  const activeLegDescriptor = useMemo(
    () =>
      legDescriptors.find((d) => d.legNumber === selectedLegNumber) ??
      legDescriptors[0] ??
      null,
    [legDescriptors, selectedLegNumber]
  );

  const activeLegNumber = activeLegDescriptor?.legNumber ?? 0;

  const activeBaselineWatchConfig = useMemo<WatchBillConfig>(
    () => ({
      ...DEFAULT_WATCH_BILL_CONFIG,
      legNumber: activeLegNumber,
      timezoneOffsetHours: activeLegDescriptor?.derivedTz ?? 0,
    }),
    [activeLegNumber, activeLegDescriptor?.derivedTz]
  );

  const activeWatchConfig = useMemo<WatchBillConfig>(() => {
    const legKey = String(activeLegNumber);
    const saved = legWatchConfigs[legKey];
    if (saved) {
      return sanitizeWatchBillConfig(saved, activeBaselineWatchConfig);
    }
    return activeBaselineWatchConfig;
  }, [legWatchConfigs, activeLegNumber, activeBaselineWatchConfig]);

  const watchSchedule = useMemo(
    () => generateOffshoreWatchBill(activeWatchConfig, { daysCount: 3 }),
    [activeWatchConfig]
  );

  const checklist = useMemo(
    () =>
      buildPreDepartureChecklist(
        scenario,
        timeline,
        ledger,
        vessel,
        customItems,
        maintenanceAlerts
      ),
    [scenario, timeline, ledger, vessel, customItems, maintenanceAlerts]
  );

  const readinessSummary = useMemo(
    () => summarizeReadinessProgress(checklist, checklistStatus),
    [checklist, checklistStatus]
  );

  const abortPendingMutations = useCallback(() => {
    mutationSeqRef.current += 1;
    for (const ctrl of activeMutationControllersRef.current) {
      ctrl.abort();
    }
    activeMutationControllersRef.current.clear();
    mutationQueueRef.current = Promise.resolve();
  }, []);

  const enqueueRemoteMutation = useCallback(
    (
      task: (ctx: {
        signal: AbortSignal;
        seq: number;
        activeVoyageSeq: number;
        targetVoyageId: string;
        isStale: (responseVoyageId?: string | null) => boolean;
      }) => Promise<void>
    ) => {
      const seq = ++mutationSeqRef.current;
      const activeVoyageSeq = voyageLoadSeqRef.current;
      const targetVoyageId = baseVoyageId;

      // Supersede any slow in-flight initial GET for this voyage so pre-PUT state cannot clobber the mutation
      if (hydrationControllerRef.current) {
        hydrationControllerRef.current.abort();
        hydrationControllerRef.current = null;
      }
      setSyncLoading(false);

      const isStale = (responseVoyageId?: string | null): boolean => {
        if (activeVoyageSeq !== voyageLoadSeqRef.current) return true;
        if (activeVoyageIdRef.current !== targetVoyageId) return true;
        if (responseVoyageId && responseVoyageId !== targetVoyageId) return true;
        return false;
      };

      const run = async () => {
        if (isStale()) return;
        const controller = new AbortController();
        activeMutationControllersRef.current.add(controller);
        try {
          await task({
            signal: controller.signal,
            seq,
            activeVoyageSeq,
            targetVoyageId,
            isStale,
          });
        } catch (err) {
          if (
            controller.signal.aborted ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            return;
          }
          throw err;
        } finally {
          activeMutationControllersRef.current.delete(controller);
        }
      };

      const nextPromise = mutationQueueRef.current.then(run, run);
      mutationQueueRef.current = nextPromise.catch(() => {});
      return nextPromise;
    },
    [baseVoyageId]
  );

  // Re-fetch authoritative server readiness state when queued offline readiness writes sync
  const [offlineSyncVersion, setOfflineSyncVersion] = useState<number>(0);
  useEffect(() => {
    const handleReadinessSynced = () => {
      setOfflineSyncVersion((v) => v + 1);
    };
    window.addEventListener('slm:readiness-synced', handleReadinessSynced);
    return () => {
      window.removeEventListener('slm:readiness-synced', handleReadinessSynced);
    };
  }, []);

  // Keep selectedLegNumber valid when scenario changes
  useEffect(() => {
    setSelectedLegNumber(defaultLegNumber);
    setSelectedDayView('1');
    setErrorMessage(null);
    setStatusMessage(null);
  }, [baseVoyageId, defaultLegNumber]);

  // Hydrate voyage readiness state from localStorage + API on voyage/structure change
  useEffect(() => {
    const seq = ++voyageLoadSeqRef.current;
    // Invalidate and abort any in-flight PUT mutations or prior hydration GET
    abortPendingMutations();
    if (hydrationControllerRef.current) {
      hydrationControllerRef.current.abort();
      hydrationControllerRef.current = null;
    }
    const startMutationSeq = mutationSeqRef.current;
    const controller = new AbortController();
    hydrationControllerRef.current = controller;
    const currentLegs = legDescriptorsRef.current;

    // 1. Immediate local hydration for instant guest & offline responsiveness
    const localVoyageKey = `${LOCAL_STORAGE_PREFIX}${baseVoyageId}:0`;
    const localBlob = readLocalJson<LocalVoyageReadinessBlob>(localVoyageKey);
    const localChecklist = sanitizeChecklistStatusMap(
      localBlob?.checklistStatus ?? {}
    );
    const localCustom = sanitizeCustomReadinessItems(
      localBlob?.customItems ?? []
    );

    const hydratedLegs: Record<string, WatchBillConfig> = {};
    for (const desc of currentLegs) {
      const localLegKey = `${LOCAL_STORAGE_PREFIX}${baseVoyageId}:${desc.legNumber}`;
      const localWatch = readLocalJson<Partial<WatchBillConfig>>(localLegKey);
      if (localWatch) {
        hydratedLegs[String(desc.legNumber)] = sanitizeWatchBillConfig(
          localWatch,
          {
            legNumber: desc.legNumber,
            timezoneOffsetHours: desc.derivedTz,
          }
        );
      }
    }

    checklistStatusRef.current = localChecklist;
    customItemsRef.current = localCustom;
    setChecklistStatus(localChecklist);
    setCustomItems(localCustom);
    setLegWatchConfigs(hydratedLegs);
    setHydratedVoyageId(baseVoyageId);

    const hasLocalSelectedLeg =
      typeof localBlob?.selectedWatchLegNumber === 'number' &&
      localBlob.selectedWatchLegNumber >= 1 &&
      localBlob.selectedWatchLegNumber <= currentLegs.length;
    if (hasLocalSelectedLeg && localBlob?.selectedWatchLegNumber !== undefined) {
      setSelectedLegNumber(localBlob.selectedWatchLegNumber);
    }

    if (!canSyncRemote) {
      if (hydrationControllerRef.current === controller) {
        hydrationControllerRef.current = null;
      }
      setSyncLoading(false);
      return () => {
        controller.abort();
        if (hydrationControllerRef.current === controller) {
          hydrationControllerRef.current = null;
        }
        abortPendingMutations();
      };
    }

    setSyncLoading(true);
    fetch(
      `/api/voyages/readiness?voyageId=${encodeURIComponent(baseVoyageId)}`,
      {
        signal: controller.signal,
        cache: 'no-store',
      }
    )
      .then((res) =>
        res.ok ? (res.json() as Promise<VoyageReadinessApiResponse>) : null
      )
      .then((data) => {
        if (
          controller.signal.aborted ||
          seq !== voyageLoadSeqRef.current ||
          mutationSeqRef.current !== startMutationSeq
        ) {
          return;
        }
        if (data?.success && data.voyageRow) {
          if (data.voyageRow.voyageId && data.voyageRow.voyageId !== baseVoyageId) {
            return;
          }
          const remoteChecklist = sanitizeChecklistStatusMap(
            data.voyageRow.checklistItems
          );
          const remoteCustom = sanitizeCustomReadinessItems(
            data.voyageRow.customItems
          );

          // Signed-in crew: server is authoritative. Guests: overlay localStorage edits on top of remote baseline.
          if (crewId) {
            checklistStatusRef.current = remoteChecklist;
            customItemsRef.current = remoteCustom;
            setChecklistStatus(remoteChecklist);
            setCustomItems(remoteCustom);
          } else {
            setChecklistStatus((prev) => {
              const merged = { ...remoteChecklist, ...prev };
              checklistStatusRef.current = merged;
              return merged;
            });
            setCustomItems((prev) => {
              const localIds = new Set(prev.map((item) => item.id));
              const merged = [
                ...remoteCustom.filter((item) => !localIds.has(item.id)),
                ...prev,
              ].slice(-MAX_CUSTOM_READINESS_ITEMS);
              customItemsRef.current = merged;
              return merged;
            });
          }

          if (data.legWatchConfigs && typeof data.legWatchConfigs === 'object') {
            const latestLegs = legDescriptorsRef.current;
            setLegWatchConfigs((prev) => {
              const merged = { ...prev };
              for (const [legKey, cfg] of Object.entries(
                data.legWatchConfigs ?? {}
              )) {
                const desc = latestLegs.find(
                  (d) => String(d.legNumber) === legKey
                );
                if (!desc) continue;
                // In guest mode, preserve local watch bill edits for any leg present locally
                if (
                  !crewId &&
                  Object.prototype.hasOwnProperty.call(merged, legKey)
                ) {
                  continue;
                }
                merged[legKey] = sanitizeWatchBillConfig(cfg, {
                  legNumber: desc.legNumber,
                  timezoneOffsetHours: desc.derivedTz,
                });
              }
              return merged;
            });
          }

          const remoteSelectedLeg =
            data.voyageRow.watchConfig?.selectedWatchLegNumber;
          if (
            (crewId || !hasLocalSelectedLeg) &&
            typeof remoteSelectedLeg === 'number' &&
            remoteSelectedLeg >= 1 &&
            remoteSelectedLeg <= legDescriptorsRef.current.length
          ) {
            setSelectedLegNumber(remoteSelectedLeg);
          }
        }
      })
      .catch(() => {
        // Offline or network error: local state remains active
      })
      .finally(() => {
        if (hydrationControllerRef.current === controller) {
          hydrationControllerRef.current = null;
        }
        if (seq === voyageLoadSeqRef.current) {
          setSyncLoading(false);
        }
      });

    return () => {
      controller.abort();
      if (hydrationControllerRef.current === controller) {
        hydrationControllerRef.current = null;
      }
      abortPendingMutations();
    };
  }, [
    baseVoyageId,
    canSyncRemote,
    crewId,
    legStructureKey,
    abortPendingMutations,
    offlineSyncVersion,
  ]);

  // Load registered crew for the selected leg from Phase 2 /api/legs/registrations
  useEffect(() => {
    const seq = ++rosterLoadSeqRef.current;
    const controller = new AbortController();

    if (!canSyncRemote || activeLegNumber < 1) {
      setLegRegistrations([]);
      setRosterLoading(false);
      return () => controller.abort();
    }

    setRosterLoading(true);
    fetch(
      `/api/legs/registrations?voyageId=${encodeURIComponent(
        baseVoyageId
      )}&leg=${activeLegNumber}`,
      {
        signal: controller.signal,
        cache: 'no-store',
      }
    )
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{
              success?: boolean;
              registrations?: LegRegistrationRecord[];
            }>)
          : null
      )
      .then((data) => {
        if (controller.signal.aborted || seq !== rosterLoadSeqRef.current) {
          return;
        }
        if (data?.success && Array.isArray(data.registrations)) {
          setLegRegistrations(data.registrations);
        } else {
          setLegRegistrations([]);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && seq === rosterLoadSeqRef.current) {
          setLegRegistrations([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted && seq === rosterLoadSeqRef.current) {
          setRosterLoading(false);
        }
      });

    return () => controller.abort();
  }, [baseVoyageId, canSyncRemote, activeLegNumber]);

  // Load crew qualifications for Watch Captain suggestions ONLY when signed in (ZERO requests for guests)
  useEffect(() => {
    const seq = ++logisticsLoadSeqRef.current;
    const controller = new AbortController();

    if (!crewId || !canSyncRemote || activeLegNumber < 1 || isBrowserOffline()) {
      setCrewQualifications([]);
      return () => controller.abort();
    }

    fetch(
      `/api/crew/logistics?voyageId=${encodeURIComponent(
        baseVoyageId
      )}&leg=${activeLegNumber}`,
      {
        signal: controller.signal,
        cache: 'no-store',
      }
    )
      .then((res) =>
        res.ok ? (res.json() as Promise<CrewLogisticsApiResponse>) : null
      )
      .then((data) => {
        if (controller.signal.aborted || seq !== logisticsLoadSeqRef.current) {
          return;
        }
        if (data?.success && Array.isArray(data.qualifications)) {
          setCrewQualifications(data.qualifications);
        } else {
          setCrewQualifications([]);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && seq === logisticsLoadSeqRef.current) {
          setCrewQualifications([]);
        }
      });

    return () => controller.abort();
  }, [crewId, baseVoyageId, canSyncRemote, activeLegNumber]);

  const watchCaptainSuggestion = useMemo(() => {
    if (!crewId || crewQualifications.length === 0) return null;
    const scoredRecords = crewQualifications.map((q) =>
      scoreQualificationRecord(q)
    );
    return suggestWatchBillOrder(scoredRecords);
  }, [crewId, crewQualifications]);

  // Eligible watchstanding crew from /api/legs/registrations
  const eligibleRosterNames = useMemo(() => {
    const names: string[] = [];
    const seen = new Set<string>();
    for (const reg of legRegistrations) {
      if (
        reg.participationRole !== 'sail_crew' &&
        reg.participationRole !== 'both'
      ) {
        continue;
      }
      const statusOk =
        reg.status === 'confirmed' ||
        reg.status === 'in' ||
        (activeWatchConfig.includeMaybeCrew && reg.status === 'maybe');
      if (!statusOk) continue;

      const label = (reg.displayName || reg.handle || '').trim();
      if (!label) continue;
      const lower = label.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      names.push(label);
    }
    return names;
  }, [legRegistrations, activeWatchConfig.includeMaybeCrew]);

  // Non-blocking fetch of live Ship Maintenance Log & Spares Ledger readiness alerts
  useEffect(() => {
    if (isBrowserOffline()) return;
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
        const sanitized = sanitizeMaintenanceReadinessAlerts(
          data.readinessAlerts ?? []
        );
        setMaintenanceAlerts(sanitized);
        if (data.summary) {
          setMaintenanceSummary(data.summary);
        }
      })
      .catch(() => {
        // Offline or network error: keep panel non-blocking
      });

    return () => controller.abort();
  }, [offlineSyncVersion]);

  // Notify parent VoyageModelerClient so Printable Dossier always serializes latest state
  useEffect(() => {
    if (!onReadinessChange || hydratedVoyageId !== baseVoyageId) return;
    const hasChecked = Object.values(checklistStatus).some((s) => s?.checked);
    const hasCustomWatch = !isDefaultWatchBillConfig(
      activeWatchConfig,
      activeBaselineWatchConfig
    );
    const hasCustomLeg =
      activeLegNumber > 0 && selectedLegNumber !== defaultLegNumber;
    const hasCustomReadiness =
      hasChecked || customItems.length > 0 || hasCustomWatch || hasCustomLeg;

    onReadinessChange({
      voyageId: baseVoyageId,
      watchBillConfig: {
        ...activeWatchConfig,
        legNumber: activeLegNumber,
        selectedWatchLegNumber: activeLegNumber,
      },
      checklistStatus,
      customChecklistItems: customItems,
      maintenanceAlerts,
      hasCustomReadiness,
    });
  }, [
    onReadinessChange,
    hydratedVoyageId,
    baseVoyageId,
    activeWatchConfig,
    activeBaselineWatchConfig,
    activeLegNumber,
    selectedLegNumber,
    defaultLegNumber,
    checklistStatus,
    customItems,
    maintenanceAlerts,
  ]);

  const persistLocalVoyageBlob = useCallback(
    (
      nextChecklist: Record<string, ChecklistItemStatus>,
      nextCustom: CustomReadinessItem[],
      nextSelectedLeg?: number,
      targetVoyageId?: string
    ) => {
      const vid = targetVoyageId ?? baseVoyageId;
      const key = `${LOCAL_STORAGE_PREFIX}${vid}:0`;
      writeLocalJson(key, {
        checklistStatus: nextChecklist,
        customItems: nextCustom,
        selectedWatchLegNumber:
          nextSelectedLeg ?? (activeLegNumber > 0 ? activeLegNumber : 1),
      });
    },
    [baseVoyageId, activeLegNumber]
  );

  const commitWatchConfigUpdate = useCallback(
    async (nextConfig: WatchBillConfig) => {
      const legNum = activeLegNumber;
      const cleanConfig = sanitizeWatchBillConfig(
        {
          ...nextConfig,
          legNumber: legNum,
        },
        activeBaselineWatchConfig
      );

      setLegWatchConfigs((prev) => ({
        ...prev,
        [String(legNum)]: cleanConfig,
      }));
      writeLocalJson(
        `${LOCAL_STORAGE_PREFIX}${baseVoyageId}:${legNum}`,
        cleanConfig
      );
      persistLocalVoyageBlob(
        checklistStatusRef.current,
        customItemsRef.current,
        legNum,
        baseVoyageId
      );
      setErrorMessage(null);

      if (!crew || !canSyncRemote) {
        setStatusMessage(
          crew
            ? 'Watch bill saved locally for this unsaved route draft.'
            : 'Watch bill saved locally in browser (included in Printable Dossier).'
        );
        return;
      }

      const crewHandle = crew.handle;
      await enqueueRemoteMutation(async ({ signal, seq, targetVoyageId, isStale }) => {
        const bodyPayload = {
          action: 'update_watch_config',
          voyageId: targetVoyageId,
          legNumber: legNum,
          watchConfig: cleanConfig,
        };
        const queueWatchConfigOffline = async () => {
          await enqueueOfflineMutation({
            kind: 'readiness',
            endpoint: '/api/voyages/readiness',
            method: 'PUT',
            payload: bodyPayload,
            voyageId: targetVoyageId,
            label: `Watch Bill Config (Leg ${legNum})`,
          });
          if (seq === mutationSeqRef.current) {
            setStatusMessage(
              `Queued offline — will sync as @${crewHandle} when connectivity returns.`
            );
          }
        };

        try {
          if (isBrowserOffline()) {
            await queueWatchConfigOffline();
            return;
          }
          const res = await fetch('/api/voyages/readiness', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify(bodyPayload),
          });
          const data = (await res.json()) as VoyageReadinessApiResponse;
          if (signal.aborted || isStale(data?.voyageRow?.voyageId)) return;
          if (!res.ok || !data.success) {
            if (seq === mutationSeqRef.current) {
              setErrorMessage(data.message || 'Could not sync watch bill.');
            }
            return;
          }
          if (seq === mutationSeqRef.current) {
            if (data.voyageRow) {
              if (
                data.voyageRow.checklistItems &&
                typeof data.voyageRow.checklistItems === 'object'
              ) {
                const syncedChecklist = sanitizeChecklistStatusMap(
                  data.voyageRow.checklistItems
                );
                checklistStatusRef.current = syncedChecklist;
                setChecklistStatus(syncedChecklist);
              }
              if (Array.isArray(data.voyageRow.customItems)) {
                const syncedCustom = sanitizeCustomReadinessItems(
                  data.voyageRow.customItems
                );
                customItemsRef.current = syncedCustom;
                setCustomItems(syncedCustom);
              }
              persistLocalVoyageBlob(
                checklistStatusRef.current,
                customItemsRef.current,
                legNum,
                targetVoyageId
              );
            }
            setHydratedVoyageId(targetVoyageId);
            setStatusMessage('Watch bill synced for crew.');
          }
        } catch (err) {
          if (
            signal.aborted ||
            isStale() ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            return;
          }
          if (isBrowserOffline() || isNetworkFailureError(err)) {
            await queueWatchConfigOffline();
            return;
          }
          if (seq === mutationSeqRef.current) {
            setErrorMessage(
              'Network error syncing watch bill; local copy retained.'
            );
          }
        }
      });
    },
    [
      activeLegNumber,
      activeBaselineWatchConfig,
      baseVoyageId,
      crew,
      canSyncRemote,
      persistLocalVoyageBlob,
      enqueueRemoteMutation,
    ]
  );

  const handleToggleChecklistItem = useCallback(
    async (itemId: string) => {
      if (itemId.startsWith('custom:queued-')) {
        setStatusMessage(
          'This custom item is pending offline sync — toggle will unlock once connectivity returns.'
        );
        return;
      }
      const prevChecked = Boolean(checklistStatusRef.current[itemId]?.checked);
      const nextChecked = !prevChecked;
      const nowIso = new Date().toISOString();
      const optimisticEntry: ChecklistItemStatus = {
        checked: nextChecked,
        checkedByHandle: nextChecked ? crew?.handle ?? null : null,
        checkedAt: nextChecked ? nowIso : null,
      };

      const optimisticNextMap: Record<string, ChecklistItemStatus> = {
        ...checklistStatusRef.current,
        [itemId]: optimisticEntry,
      };
      checklistStatusRef.current = optimisticNextMap;
      setChecklistStatus((prev) => ({
        ...prev,
        [itemId]: optimisticEntry,
      }));
      persistLocalVoyageBlob(
        optimisticNextMap,
        customItemsRef.current,
        undefined,
        baseVoyageId
      );
      setErrorMessage(null);

      if (!crew || !canSyncRemote) {
        setStatusMessage(
          nextChecked
            ? 'Marked ready locally (included in Printable Dossier).'
            : 'Checklist item unchecked locally.'
        );
        return;
      }

      const crewHandle = crew.handle;
      await enqueueRemoteMutation(async ({ signal, seq, targetVoyageId, isStale }) => {
        const bodyPayload = {
          action: 'toggle_item',
          voyageId: targetVoyageId,
          itemId,
          checked: nextChecked,
        };
        const queueToggleOffline = async () => {
          await enqueueOfflineMutation({
            kind: 'readiness',
            endpoint: '/api/voyages/readiness',
            method: 'PUT',
            payload: bodyPayload,
            voyageId: targetVoyageId,
            label: `${nextChecked ? 'Sign off' : 'Uncheck'} checklist item (${itemId})`,
          });
          if (seq === mutationSeqRef.current) {
            setStatusMessage(
              `Queued offline — will sync as @${crewHandle} when connectivity returns.`
            );
          }
        };

        try {
          if (isBrowserOffline()) {
            await queueToggleOffline();
            return;
          }
          const res = await fetch('/api/voyages/readiness', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify(bodyPayload),
          });
          const data = (await res.json()) as VoyageReadinessApiResponse;
          if (signal.aborted || isStale(data?.voyageRow?.voyageId)) return;
          if (!res.ok || !data.success) {
            if (seq === mutationSeqRef.current) {
              setErrorMessage(
                data.message || 'Could not sync checklist update.'
              );
            }
            return;
          }
          if (data.voyageRow && seq === mutationSeqRef.current) {
            const syncedChecklist = sanitizeChecklistStatusMap(
              data.voyageRow.checklistItems
            );
            checklistStatusRef.current = syncedChecklist;
            setChecklistStatus(syncedChecklist);
            const syncedCustom = Array.isArray(data.voyageRow.customItems)
              ? sanitizeCustomReadinessItems(data.voyageRow.customItems)
              : customItemsRef.current;
            if (Array.isArray(data.voyageRow.customItems)) {
              customItemsRef.current = syncedCustom;
              setCustomItems(syncedCustom);
            }
            setHydratedVoyageId(targetVoyageId);
            persistLocalVoyageBlob(
              syncedChecklist,
              syncedCustom,
              undefined,
              targetVoyageId
            );
          } else if (seq === mutationSeqRef.current) {
            setHydratedVoyageId(targetVoyageId);
          }
          if (seq === mutationSeqRef.current) {
            setStatusMessage(
              nextChecked
                ? `Signed off as @${crewHandle}.`
                : 'Checklist item unchecked and synced.'
            );
          }
        } catch (err) {
          if (
            signal.aborted ||
            isStale() ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            return;
          }
          if (isBrowserOffline() || isNetworkFailureError(err)) {
            await queueToggleOffline();
            return;
          }
          if (seq === mutationSeqRef.current) {
            setErrorMessage(
              'Network error saving sign-off; local copy retained.'
            );
          }
        }
      });
    },
    [
      crew,
      canSyncRemote,
      baseVoyageId,
      persistLocalVoyageBlob,
      enqueueRemoteMutation,
    ]
  );

  const handleAddCustomItem = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const rawTitle = customTitle.trim().slice(0, 120);
      const rawDetail = customDetail.trim().slice(0, 300);
      if (!rawTitle) {
        setErrorMessage('Enter a title for the custom checklist item.');
        return;
      }

      // Mirror server emoji/control-char sanitization before persisting or consuming a local slot
      const sanitizedPreview = sanitizeCustomReadinessItems([
        {
          id: 'custom:preview',
          bucket: customBucket,
          title: rawTitle,
          detail: rawDetail,
        },
      ])[0];
      if (!sanitizedPreview) {
        setErrorMessage(
          'Enter readable text for the custom checklist item title (emojis and control characters are not allowed).'
        );
        return;
      }
      const title = sanitizedPreview.title;
      const detail = sanitizedPreview.detail;

      if (customItemsRef.current.length >= MAX_CUSTOM_READINESS_ITEMS) {
        setErrorMessage(
          `Maximum of ${MAX_CUSTOM_READINESS_ITEMS} custom items reached for this voyage.`
        );
        return;
      }

      setErrorMessage(null);

      if (!crew || !canSyncRemote) {
        const localItemCandidate: CustomReadinessItem = {
          id: `custom:local-${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          bucket: customBucket,
          title,
          detail,
          createdByHandle: crew?.handle ?? null,
          createdAt: new Date().toISOString(),
        };
        const sanitizedLocal = sanitizeCustomReadinessItems([
          localItemCandidate,
        ])[0];
        if (!sanitizedLocal) {
          setErrorMessage(
            'Enter readable text for the custom checklist item title (emojis and control characters are not allowed).'
          );
          return;
        }
        const nextCustom = [...customItemsRef.current, sanitizedLocal].slice(
          0,
          MAX_CUSTOM_READINESS_ITEMS
        );
        customItemsRef.current = nextCustom;
        setCustomItems((prev) =>
          [...prev, sanitizedLocal].slice(0, MAX_CUSTOM_READINESS_ITEMS)
        );
        persistLocalVoyageBlob(
          checklistStatusRef.current,
          nextCustom,
          undefined,
          baseVoyageId
        );
        setCustomTitle('');
        setCustomDetail('');
        setStatusMessage(
          'Custom checklist item added locally (included in Printable Dossier).'
        );
        return;
      }

      const crewHandle = crew.handle;
      await enqueueRemoteMutation(async ({ signal, seq, targetVoyageId, isStale }) => {
        const bodyPayload = {
          action: 'add_custom_item',
          voyageId: targetVoyageId,
          item: {
            bucket: customBucket,
            title,
            detail,
          },
        };
        const queueAddCustomOffline = async () => {
          const optimisticItem: CustomReadinessItem = {
            id: `custom:queued-${Date.now().toString(36)}-${Math.random()
              .toString(36)
              .slice(2, 6)}`,
            bucket: customBucket,
            title,
            detail,
            createdByHandle: crewHandle,
            createdAt: new Date().toISOString(),
          };
          const nextCustom = [...customItemsRef.current, optimisticItem].slice(
            0,
            MAX_CUSTOM_READINESS_ITEMS
          );
          customItemsRef.current = nextCustom;
          setCustomItems(nextCustom);
          persistLocalVoyageBlob(
            checklistStatusRef.current,
            nextCustom,
            undefined,
            targetVoyageId
          );
          await enqueueOfflineMutation({
            kind: 'readiness',
            endpoint: '/api/voyages/readiness',
            method: 'PUT',
            payload: bodyPayload,
            voyageId: targetVoyageId,
            label: `Add custom checklist item: ${title}`,
          });
          setCustomTitle('');
          setCustomDetail('');
          if (seq === mutationSeqRef.current) {
            setStatusMessage(
              `Queued offline — will sync as @${crewHandle} when connectivity returns.`
            );
          }
        };

        try {
          if (isBrowserOffline()) {
            await queueAddCustomOffline();
            return;
          }
          const res = await fetch('/api/voyages/readiness', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify(bodyPayload),
          });
          const data = (await res.json()) as VoyageReadinessApiResponse;
          if (signal.aborted || isStale(data?.voyageRow?.voyageId)) return;
          if (!res.ok || !data.success) {
            if (seq === mutationSeqRef.current) {
              setErrorMessage(
                data.message || 'Could not add custom checklist item.'
              );
            }
            return;
          }
          setCustomTitle('');
          setCustomDetail('');
          if (data.voyageRow && seq === mutationSeqRef.current) {
            const syncedCustom = sanitizeCustomReadinessItems(
              data.voyageRow.customItems
            );
            customItemsRef.current = syncedCustom;
            setCustomItems(syncedCustom);
            const syncedChecklist =
              data.voyageRow.checklistItems &&
              typeof data.voyageRow.checklistItems === 'object'
                ? sanitizeChecklistStatusMap(data.voyageRow.checklistItems)
                : checklistStatusRef.current;
            if (
              data.voyageRow.checklistItems &&
              typeof data.voyageRow.checklistItems === 'object'
            ) {
              checklistStatusRef.current = syncedChecklist;
              setChecklistStatus(syncedChecklist);
            }
            setHydratedVoyageId(targetVoyageId);
            persistLocalVoyageBlob(
              syncedChecklist,
              syncedCustom,
              undefined,
              targetVoyageId
            );
          } else if (seq === mutationSeqRef.current) {
            setHydratedVoyageId(targetVoyageId);
          }
          if (seq === mutationSeqRef.current) {
            setStatusMessage(`Added custom item as @${crewHandle}.`);
          }
        } catch (err) {
          if (
            signal.aborted ||
            isStale() ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            return;
          }
          if (isBrowserOffline() || isNetworkFailureError(err)) {
            await queueAddCustomOffline();
            return;
          }
          if (seq === mutationSeqRef.current) {
            setErrorMessage('Network error adding custom checklist item.');
          }
        }
      });
    },
    [
      customTitle,
      customDetail,
      customBucket,
      crew,
      canSyncRemote,
      baseVoyageId,
      persistLocalVoyageBlob,
      enqueueRemoteMutation,
    ]
  );

  const handleDeleteCustomItem = useCallback(
    async (itemId: string) => {
      if (itemId.startsWith('custom:queued-')) {
        setStatusMessage(
          'This custom item is pending offline sync — dismiss it from the Offline Pack queue or delete once synced.'
        );
        return;
      }
      const nextCustom = customItemsRef.current.filter(
        (item) => item.id !== itemId
      );
      const nextChecklist = { ...checklistStatusRef.current };
      delete nextChecklist[itemId];

      customItemsRef.current = nextCustom;
      checklistStatusRef.current = nextChecklist;
      setCustomItems((prev) => prev.filter((item) => item.id !== itemId));
      setChecklistStatus((prev) => {
        if (!Object.prototype.hasOwnProperty.call(prev, itemId)) return prev;
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      });
      persistLocalVoyageBlob(nextChecklist, nextCustom, undefined, baseVoyageId);
      setErrorMessage(null);

      if (!crew || !canSyncRemote) {
        setStatusMessage('Custom checklist item removed.');
        return;
      }

      const crewHandle = crew.handle;
      await enqueueRemoteMutation(async ({ signal, seq, targetVoyageId, isStale }) => {
        const bodyPayload = {
          action: 'delete_custom_item',
          voyageId: targetVoyageId,
          itemId,
        };
        const queueDeleteCustomOffline = async () => {
          await enqueueOfflineMutation({
            kind: 'readiness',
            endpoint: '/api/voyages/readiness',
            method: 'PUT',
            payload: bodyPayload,
            voyageId: targetVoyageId,
            label: `Remove custom checklist item (${itemId})`,
          });
          if (seq === mutationSeqRef.current) {
            setStatusMessage(
              `Queued offline — will sync as @${crewHandle} when connectivity returns.`
            );
          }
        };

        try {
          if (isBrowserOffline()) {
            await queueDeleteCustomOffline();
            return;
          }
          const res = await fetch('/api/voyages/readiness', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify(bodyPayload),
          });
          const data = (await res.json()) as VoyageReadinessApiResponse;
          if (signal.aborted || isStale(data?.voyageRow?.voyageId)) return;
          if (!res.ok || !data.success) {
            if (seq === mutationSeqRef.current) {
              setErrorMessage(
                data.message || 'Could not delete custom checklist item.'
              );
            }
            return;
          }
          if (data.voyageRow && seq === mutationSeqRef.current) {
            const syncedCustom = Array.isArray(data.voyageRow.customItems)
              ? sanitizeCustomReadinessItems(data.voyageRow.customItems)
              : customItemsRef.current;
            const syncedChecklist =
              data.voyageRow.checklistItems &&
              typeof data.voyageRow.checklistItems === 'object'
                ? sanitizeChecklistStatusMap(data.voyageRow.checklistItems)
                : checklistStatusRef.current;
            customItemsRef.current = syncedCustom;
            checklistStatusRef.current = syncedChecklist;
            setCustomItems(syncedCustom);
            setChecklistStatus(syncedChecklist);
            setHydratedVoyageId(targetVoyageId);
            persistLocalVoyageBlob(
              syncedChecklist,
              syncedCustom,
              undefined,
              targetVoyageId
            );
          } else if (seq === mutationSeqRef.current) {
            setHydratedVoyageId(targetVoyageId);
          }
          if (seq === mutationSeqRef.current) {
            setStatusMessage('Custom checklist item removed and synced.');
          }
        } catch (err) {
          if (
            signal.aborted ||
            isStale() ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            return;
          }
          if (isBrowserOffline() || isNetworkFailureError(err)) {
            await queueDeleteCustomOffline();
            return;
          }
          if (seq === mutationSeqRef.current) {
            setErrorMessage('Network error deleting custom item.');
          }
        }
      });
    },
    [
      crew,
      canSyncRemote,
      baseVoyageId,
      persistLocalVoyageBlob,
      enqueueRemoteMutation,
    ]
  );

  const handleSeedFromRoster = useCallback(() => {
    const merged: string[] = [];
    const seen = new Set<string>();
    const pushName = (name: string) => {
      const trimmed = name.trim().slice(0, 60);
      if (!trimmed) return;
      const lower = trimmed.toLowerCase();
      if (seen.has(lower) || merged.length >= 8) return;
      seen.add(lower);
      merged.push(trimmed);
    };

    // Always seed co-skippers first, then live leg crew roster
    pushName(DEFAULT_WATCHSTANDERS[0]);
    pushName(DEFAULT_WATCHSTANDERS[1]);
    for (const name of eligibleRosterNames) {
      pushName(name);
    }

    void commitWatchConfigUpdate({
      ...activeWatchConfig,
      watchstanders: merged,
    });
  }, [eligibleRosterNames, activeWatchConfig, commitWatchConfigUpdate]);

  const handleAutoOrderWatchCaptains = useCallback(() => {
    if (!crew || crewQualifications.length === 0) return;

    const qualByName = new Map<string, CrewQualificationRecord>();
    for (const q of crewQualifications) {
      qualByName.set(q.displayName.trim().toLowerCase(), q);
      qualByName.set(q.handle.trim().toLowerCase(), q);
    }

    const combinedCandidates = [];
    const seen = new Set<string>();

    // First include every active watchstander (enriched with submitted quals if present)
    for (const name of activeWatchConfig.watchstanders) {
      const lower = name.trim().toLowerCase();
      if (!lower || seen.has(lower)) continue;
      seen.add(lower);
      const matched = qualByName.get(lower);
      if (matched) {
        combinedCandidates.push(scoreQualificationRecord(matched));
      } else {
        const isDefaultCoSkipper = DEFAULT_WATCHSTANDERS.some(
          (d) => d.toLowerCase() === lower
        );
        combinedCandidates.push(
          scoreCrewMemberForWatch({
            displayName: name,
            isSkipper: isDefaultCoSkipper,
          })
        );
      }
    }

    // Add any qualified crew not yet on the watch bill (up to 8 watchstanders total)
    for (const q of crewQualifications) {
      if (combinedCandidates.length >= 8) break;
      const lower = q.displayName.trim().toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      combinedCandidates.push(scoreQualificationRecord(q));
    }

    const suggestion = suggestWatchBillOrder(combinedCandidates);
    const ordered = suggestion.orderedNames.slice(0, 8);
    if (ordered.length < 2) {
      for (const fallbackName of DEFAULT_WATCHSTANDERS) {
        if (
          ordered.length < 2 &&
          !ordered.some((n) => n.toLowerCase() === fallbackName.toLowerCase())
        ) {
          ordered.push(fallbackName);
        }
      }
    }

    void commitWatchConfigUpdate({
      ...activeWatchConfig,
      watchstanders: ordered,
    });
    setStatusMessage(
      'Watch bill re-ordered with strongest Watch Captains paired across alternating watches.'
    );
  }, [crew, crewQualifications, activeWatchConfig, commitWatchConfigUpdate]);

  const handleAddWatchstander = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const clean = newWatchstanderName.trim().slice(0, 60);
      if (!clean) return;
      if (activeWatchConfig.watchstanders.length >= 8) {
        setErrorMessage('Watch bill supports up to 8 watchstanders.');
        return;
      }
      if (
        activeWatchConfig.watchstanders.some(
          (n) => n.toLowerCase() === clean.toLowerCase()
        )
      ) {
        setErrorMessage(`${clean} is already on this watch bill.`);
        return;
      }
      setNewWatchstanderName('');
      void commitWatchConfigUpdate({
        ...activeWatchConfig,
        watchstanders: [...activeWatchConfig.watchstanders, clean],
      });
    },
    [newWatchstanderName, activeWatchConfig, commitWatchConfigUpdate]
  );

  const handleRemoveWatchstander = useCallback(
    (targetName: string) => {
      if (activeWatchConfig.watchstanders.length <= 2) {
        setErrorMessage('At least 2 watchstanders are required for an offshore watch bill.');
        return;
      }
      void commitWatchConfigUpdate({
        ...activeWatchConfig,
        watchstanders: activeWatchConfig.watchstanders.filter(
          (n) => n !== targetName
        ),
      });
    },
    [activeWatchConfig, commitWatchConfigUpdate]
  );

  const visibleDays = useMemo(() => {
    if (selectedDayView === 'all') return watchSchedule.days;
    const idx = Number(selectedDayView) - 1;
    return watchSchedule.days[idx] ? [watchSchedule.days[idx]] : watchSchedule.days.slice(0, 1);
  }, [watchSchedule.days, selectedDayView]);

  const visibleBuckets = useMemo(
    () =>
      bucketFilter === 'all'
        ? COUNTDOWN_BUCKETS
        : COUNTDOWN_BUCKETS.filter((b) => b === bucketFilter),
    [bucketFilter]
  );

  return (
    <div className="space-y-5">
      {/* Pelagic Command Header & Readiness Progress Bar */}
      <div
        aria-label="Offshore watch bill and pre-departure readiness summary"
        className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-4 sm:p-5 text-[#FAFBF4] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[#1B576E]">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              COCKPIT OPERATIONS · WATCH ROTATION &amp; COUNTDOWN CHECKLIST
            </p>
            <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none text-[#FAFBF4] flex items-center gap-2">
              <ShieldCheck
                className="h-5 w-5 text-[#C39F58] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                Offshore Watch Bill &amp; Pre-Departure Readiness
              </span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!crew && (
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border border-[#367684] bg-[#05202E] hover:border-[#C39F58] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#CBE3E6] hover:text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                <span>Sign In to Sync</span>
              </button>
            )}
            {onOpenDossier && (
              <button
                type="button"
                onClick={onOpenDossier}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border border-[#C39F58] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-1 focus-visible:ring-offset-[#09384E]"
              >
                <Printer className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                <span>Print Section 08 Dossier</span>
              </button>
            )}
          </div>
        </div>

        {/* Pelagic Progress Meter + 4 KPIs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-5 rounded-xl border border-[#1B576E] bg-[#05202E]/85 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Pre-Departure Readiness
              </span>
              <span className="font-mono text-xs font-bold text-[#FAFBF4] tabular-nums">
                {readinessSummary.completed} / {readinessSummary.total} Ready ·{' '}
                {readinessSummary.completionPct}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Pre-departure readiness checklist completion"
              aria-valuenow={readinessSummary.completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2.5 w-full rounded-full bg-[#09384E] border border-[#1B576E] overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-[#1B7A5E] transition-[width] duration-300"
                style={{ width: `${readinessSummary.completionPct}%` }}
              />
            </div>
            <p className="font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              Required items: {readinessSummary.requiredCompleted}/
              {readinessSummary.requiredTotal} · Sync:{' '}
              {crew && canSyncRemote
                ? `Crew (@${crew.handle})`
                : 'Local Browser + Dossier Draft'}
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/75 p-3">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Offshore Legs
              </p>
              <p className="mt-1 font-display text-2xl tracking-[0.04em] text-[#FAFBF4] tabular-nums">
                {qualifyingOffshoreCount} / {legDescriptors.length}
              </p>
              <p className="font-mono text-[10px] text-[#CBE3E6]">
                Multi-day watch legs
              </p>
            </div>
            <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/75 p-3">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Active System
              </p>
              <p className="mt-1 font-sans text-xs font-bold text-[#FAFBF4] leading-snug">
                {WATCH_SYSTEM_META[watchSchedule.config.system].shortLabel}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-[#CBE3E6] tabular-nums">
                {watchSchedule.rotatesDaily ? 'Rotates daily' : 'Fixed clock'}
              </p>
            </div>
            <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/75 p-3">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Watchstanders
              </p>
              <p className="mt-1 font-display text-2xl tracking-[0.04em] text-[#FAFBF4] tabular-nums">
                {watchSchedule.activeWatchstanders.length}
              </p>
              <p className="font-mono text-[10px] text-[#CBE3E6] truncate">
                {watchSchedule.floatingSkipper
                  ? `+ Float: ${watchSchedule.floatingSkipper}`
                  : 'All in rotation'}
              </p>
            </div>
            <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/75 p-3">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Ship&apos;s Clock
              </p>
              <p className="mt-1 font-display text-2xl tracking-[0.04em] text-[#FAFBF4] tabular-nums">
                {watchSchedule.timezoneLabel}
              </p>
              <p className="font-mono text-[10px] text-[#CBE3E6] truncate">
                Leg {activeLegDescriptor?.legNumber ?? 1} midpoint
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Async Status / Error Live Strip */}
      {(statusMessage || errorMessage || syncLoading) && (
        <div
          role={errorMessage ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            errorMessage
              ? 'border-[#D84F29] bg-[#FAFBF4] text-[#09384E]'
              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {errorMessage ? (
              <AlertTriangle
                className="h-4 w-4 text-[#D84F29] shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Info
                className="h-4 w-4 text-[#1B576E] shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="font-medium truncate">
              {errorMessage ??
                (syncLoading ? 'Loading voyage readiness state…' : statusMessage)}
            </span>
          </div>
          {(statusMessage || errorMessage) && (
            <button
              type="button"
              onClick={() => {
                setStatusMessage(null);
                setErrorMessage(null);
              }}
              aria-label="Dismiss readiness status notice"
              className="inline-flex shrink-0 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 sm:w-7 items-center justify-center rounded-lg text-[#53717F] hover:bg-[#E8EBD8] hover:text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* PART 1: OFFSHORE WATCH BILL BUILDER */}
      <section
        aria-label="Offshore watch bill builder"
        className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              STEP 01 · PASSAGE LEG &amp; WATCH ROTATION
            </p>
            <h4 className="mt-1 font-display text-2xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
              Offshore Watch Bill Generator
            </h4>
          </div>
          <button
            type="button"
            onClick={() => void commitWatchConfigUpdate(activeBaselineWatchConfig)}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#2D4E5E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] self-start sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
            <span>Reset Leg Defaults</span>
          </button>
        </div>

        {/* Leg Selector Rail */}
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
            Select Passage Leg ({qualifyingOffshoreCount} Multi-Day Offshore Highlighted)
          </p>
          <HorizontalScrollRail
            label="watch bill passage legs"
            activeKey={String(selectedLegNumber)}
            itemCount={legDescriptors.length}
          >
            <div
              role="group"
              aria-label="Select passage leg for watch bill"
              className="flex items-center gap-2 w-max"
            >
              {legDescriptors.map((desc) => {
                const isSelected = desc.legNumber === selectedLegNumber;
                return (
                  <button
                    key={`wb-leg-${desc.legNumber}-${desc.leg.edgeId}`}
                    type="button"
                    aria-pressed={isSelected}
                    data-rail-active={isSelected ? 'true' : undefined}
                    onClick={() => {
                      setSelectedLegNumber(desc.legNumber);
                      persistLocalVoyageBlob(
                        checklistStatusRef.current,
                        customItemsRef.current,
                        desc.legNumber,
                        baseVoyageId
                      );
                    }}
                    className={`inline-flex shrink-0 min-h-[44px] items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      isSelected
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E]'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold tabular-nums uppercase">
                      L{String(desc.legNumber).padStart(2, '0')}
                    </span>
                    <span className="font-sans text-xs font-bold whitespace-nowrap">
                      {desc.fromName} &rarr; {desc.toName}
                    </span>
                    <span
                      className={`font-mono text-[10px] tabular-nums whitespace-nowrap ${
                        isSelected ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                      }`}
                    >
                      {Math.round(desc.leg.distanceNM).toLocaleString()} NM
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] whitespace-nowrap ${
                        desc.isOffshore
                          ? isSelected
                            ? 'bg-[#C39F58] text-[#09384E]'
                            : 'bg-[#E3F0F0] text-[#09384E]'
                          : isSelected
                            ? 'bg-[#1B576E] text-[#CBE3E6]'
                            : 'bg-[#E8EBD8] text-[#53717F]'
                      }`}
                    >
                      {desc.isOffshore ? 'Offshore' : 'Coastal/Inland'}
                    </span>
                  </button>
                );
              })}
            </div>
          </HorizontalScrollRail>
        </div>

        {/* Watch System Selector + Toggles + Timezone */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          {/* Watch System Cards */}
          <div className="lg:col-span-7 space-y-2">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
              Watch Rotation System
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WATCH_SYSTEM_ORDER.map((sysId) => {
                const meta = WATCH_SYSTEM_META[sysId];
                const isSelected = activeWatchConfig.system === sysId;
                return (
                  <button
                    key={sysId}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      void commitWatchConfigUpdate({
                        ...activeWatchConfig,
                        system: sysId,
                      })
                    }
                    className={`min-h-[44px] rounded-xl border p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      isSelected
                        ? 'border-[#09384E] ring-1 ring-[#09384E] bg-[#E3F0F0]/55 text-[#09384E]'
                        : 'border-[#D4D7C5] bg-[#F2F4E7]/60 text-[#2D4E5E] hover:border-[#8C6B2C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-xs font-bold text-[#09384E]">
                        {meta.label}
                      </span>
                      {isSelected && (
                        <span className="rounded-md bg-[#09384E] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#2D4E5E]">
                      {meta.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Options, Timezone & Crew Roster Controls */}
          <div className="lg:col-span-5 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Timezone Select */}
              <div className="space-y-1">
                <label
                  htmlFor="watch-bill-timezone-select"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                >
                  Ship&apos;s Local Timezone
                </label>
                <div className="relative">
                  <select
                    id="watch-bill-timezone-select"
                    value={activeWatchConfig.timezoneOffsetHours}
                    onChange={(e) =>
                      void commitWatchConfigUpdate({
                        ...activeWatchConfig,
                        timezoneOffsetHours: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[44px] appearance-none rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] pl-3 pr-9 py-2 font-mono text-xs font-bold text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30 cursor-pointer"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz} value={tz}>
                        {formatTimezoneOffsetLabel(tz)}
                        {activeLegDescriptor && tz === activeLegDescriptor.derivedTz
                          ? ' (Leg Midpoint)'
                          : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C6B2C]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              {/* Crew Roster Seeding */}
              <div className="space-y-1">
                <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]">
                  Leg Crew Roster
                </span>
                <button
                  type="button"
                  onClick={handleSeedFromRoster}
                  disabled={rosterLoading}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#09384E] bg-[#09384E] hover:bg-[#1B576E] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
                >
                  <Users className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                  <span>
                    {rosterLoading
                      ? 'Loading Roster…'
                      : `Seed Roster (${eligibleRosterNames.length})`}
                  </span>
                </button>
              </div>
            </div>

            {/* Option Toggles */}
            <div className="flex flex-wrap gap-2">
              {activeWatchConfig.system === 'four-on-eight-off' && (
                <button
                  type="button"
                  aria-pressed={activeWatchConfig.doggedWatches}
                  onClick={() =>
                    void commitWatchConfigUpdate({
                      ...activeWatchConfig,
                      doggedWatches: !activeWatchConfig.doggedWatches,
                    })
                  }
                  className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                    activeWatchConfig.doggedWatches
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                      : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                  <span>Dogged Watches (16–18 / 18–20)</span>
                </button>
              )}

              <button
                type="button"
                aria-pressed={activeWatchConfig.skipperFloat}
                onClick={() =>
                  void commitWatchConfigUpdate({
                    ...activeWatchConfig,
                    skipperFloat: !activeWatchConfig.skipperFloat,
                  })
                }
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  activeWatchConfig.skipperFloat
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <Compass className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                <span>Skipper Float (4+ Crew)</span>
              </button>

              <button
                type="button"
                aria-pressed={activeWatchConfig.includeMaybeCrew}
                onClick={() =>
                  void commitWatchConfigUpdate({
                    ...activeWatchConfig,
                    includeMaybeCrew: !activeWatchConfig.includeMaybeCrew,
                  })
                }
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  activeWatchConfig.includeMaybeCrew
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                <span>Include &quot;Maybe&quot; Crew</span>
              </button>
            </div>

            {/* Crew-Gated Suggested Watch Captains Strip (ZERO private data rendered for guests) */}
            {crew && watchCaptainSuggestion && watchCaptainSuggestion.rankedCandidates.length > 0 && (
              <div className="rounded-xl border border-[#C39F58] bg-[#FAFBF4] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Award className="h-4 w-4 text-[#8C6B2C] shrink-0" aria-hidden="true" />
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                      Suggested Watch Captains ({watchCaptainSuggestion.suggestedWatchCaptains.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoOrderWatchCaptains}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                    <span>Auto-Order Watch Captains</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {watchCaptainSuggestion.rankedCandidates.slice(0, 6).map((cand) => {
                    let bestSailingCert: (typeof SAILING_CERT_CATALOG)[number] | null = null;
                    for (const code of cand.certifications) {
                      const spec = CERT_SPEC_MAP.get(code);
                      if (
                        spec &&
                        spec.category === 'sailing' &&
                        (!bestSailingCert || spec.points > bestSailingCert.points)
                      ) {
                        bestSailingCert = spec;
                      }
                    }
                    const topCert = bestSailingCert?.shortLabel ?? null;
                    return (
                      <span
                        key={cand.crewId ?? cand.displayName}
                        className={`inline-flex flex-wrap items-center gap-1 rounded-lg border px-2 py-1 text-[11px] ${
                          cand.tier === 'watch-captain'
                            ? 'border-[#09384E] bg-[#E3F0F0]/70 text-[#09384E] font-bold'
                            : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] font-medium'
                        }`}
                      >
                        <span>{cand.displayName}</span>
                        <span className="rounded bg-[#09384E] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#FAFBF4] tabular-nums">
                          {cand.tierLabel} · {cand.score}
                        </span>
                        {topCert && (
                          <span className="font-mono text-[9px] text-[#53717F]">
                            {topCert}
                          </span>
                        )}
                        {cand.safetyBadges.map((badge) => (
                          <span
                            key={badge}
                            className="rounded border border-[#D4D7C5] bg-[#FAFBF4] px-1 py-0.5 font-mono text-[9px] font-bold text-[#1B7A5E]"
                          >
                            {badge}
                          </span>
                        ))}
                      </span>
                    );
                  })}
                </div>

                {watchCaptainSuggestion.coverageAdvisories.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-[#E5E7D8]">
                    {watchCaptainSuggestion.coverageAdvisories.map((adv) => (
                      <p
                        key={adv}
                        className="flex items-start gap-1.5 text-[11px] text-[#6E521F]"
                      >
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0 text-[#D84F29] mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{adv}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Active Watchstander Chips + Add Custom Watchstander */}
            <div className="space-y-2 pt-1 border-t border-[#D4D7C5]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E] tabular-nums">
                  Watchstanders ({activeWatchConfig.watchstanders.length} / 8)
                </span>
                {watchSchedule.floatingSkipper && (
                  <span className="font-mono text-[10px] font-semibold text-[#8C6B2C]">
                    Floating: {watchSchedule.floatingSkipper}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeWatchConfig.watchstanders.map((name, idx) => {
                  const isFloating = watchSchedule.floatingSkipper === name;
                  return (
                    <span
                      key={`${name}-${idx}`}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        isFloating
                          ? 'border-[#C39F58] bg-[#FAFBF4] text-[#6E521F]'
                          : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E]'
                      }`}
                    >
                      <span>{name}</span>
                      {isFloating && (
                        <span className="font-mono text-[9px] uppercase text-[#8C6B2C]">
                          Float
                        </span>
                      )}
                      {activeWatchConfig.watchstanders.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveWatchstander(name)}
                          aria-label={`Remove ${name} from watch bill`}
                          className="inline-flex shrink-0 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-5 sm:w-5 -my-1.5 -mr-1.5 sm:my-0 sm:mr-0 items-center justify-center rounded-full text-[#53717F] hover:bg-[#E8EBD8] hover:text-[#D84F29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>

              <form onSubmit={handleAddWatchstander} className="flex gap-2">
                <label htmlFor="add-watchstander-input" className="sr-only">
                  Add custom watchstander name
                </label>
                <input
                  id="add-watchstander-input"
                  type="text"
                  maxLength={60}
                  value={newWatchstanderName}
                  onChange={(e) => setNewWatchstanderName(e.target.value)}
                  placeholder="Add watchstander name…"
                  className="min-w-0 flex-1 min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                />
                <button
                  type="submit"
                  disabled={
                    !newWatchstanderName.trim() ||
                    activeWatchConfig.watchstanders.length >= 8
                  }
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] hover:border-[#09384E] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Rotation Advisories */}
        {watchSchedule.advisories.length > 0 && (
          <div className="rounded-xl border border-[#C39F58] bg-[#F2F4E7] p-3 space-y-1.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F] flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
              <span>Watch Rotation Advisories</span>
            </p>
            <ul className="space-y-1 text-xs text-[#2D4E5E]">
              {watchSchedule.advisories.map((adv, idx) => (
                <li key={`wb-adv-${idx}`}>{adv}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Day Selector + Tabular Timetable */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Select watch schedule day"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(['1', '2', '3', 'all'] as const).map((dayKey) => {
                const active = selectedDayView === dayKey;
                return (
                  <button
                    key={dayKey}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedDayView(dayKey)}
                    className={`min-h-[44px] sm:min-h-[34px] rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      active
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                        : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    {dayKey === 'all' ? 'All 3 Days' : `Day ${dayKey}`}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
              24h Continuous Coverage · {watchSchedule.timezoneLabel}
            </span>
          </div>

          {visibleDays.map((day) => (
            <div
              key={`watch-day-${day.dayNumber}`}
              className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F2F4E7] px-3.5 py-2 border-b border-[#D4D7C5]">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E]">
                  {day.dayLabel} — {activeLegDescriptor
                    ? `L${String(activeLegDescriptor.legNumber).padStart(2, '0')} ${activeLegDescriptor.fromName} -> ${activeLegDescriptor.toName}`
                    : scenario.title}
                </span>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#2D4E5E] tabular-nums">
                  {Object.entries(day.hoursByWatchstander).map(([member, hrs]) => (
                    <span
                      key={`${day.dayNumber}-${member}`}
                      className="rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5"
                    >
                      {member}: {hrs}h
                    </span>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#D4D7C5] font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                      <th className="py-2.5 px-3">UTC Window</th>
                      <th className="py-2.5 px-3">Ship&apos;s Local ({watchSchedule.timezoneLabel})</th>
                      <th className="py-2.5 px-3">On Watch</th>
                      <th className="py-2.5 px-3">Standby Buddy</th>
                      <th className="py-2.5 px-3 text-right">Shift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D4D7C5]/60">
                    {day.slots.map((slot) => (
                      <tr
                        key={`day-${day.dayNumber}-slot-${slot.slotIndex}`}
                        className="hover:bg-[#F2F4E7]/70"
                      >
                        <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-[#09384E] tabular-nums whitespace-nowrap">
                          {slot.utcWindowLabel}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#2D4E5E] tabular-nums whitespace-nowrap">
                          {slot.localWindowLabel}
                        </td>
                        <td className="py-2.5 px-3 font-sans font-bold text-[#09384E]">
                          {slot.onWatch.join(' + ')}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-[#2D4E5E]">
                          {slot.standbyBuddy}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {slot.isDogWatch && (
                              <span className="inline-flex items-center rounded-md border border-[#C39F58] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-[#6E521F]">
                                Dog Watch
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${
                                slot.isNightWatch
                                  ? 'bg-[#09384E] text-[#FAFBF4]'
                                  : 'bg-[#F2F4E7] border border-[#D4D7C5] text-[#09384E]'
                              }`}
                            >
                              {slot.isNightWatch ? (
                                <Moon
                                  className="h-3 w-3 text-[#C39F58]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Sun
                                  className="h-3 w-3 text-[#8C6B2C]"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{slot.isNightWatch ? 'Night' : 'Day'}</span>
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PART 2: PRE-DEPARTURE SAFETY & CUSTOMS COUNTDOWN CHECKLIST */}
      <section
        aria-label="Pre-departure safety and customs countdown checklist"
        className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              STEP 02 · REGIONAL CUSTOMS, SAFETY &amp; SYSTEMS COUNTDOWN
            </p>
            <h4 className="mt-1 font-display text-2xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
              Pre-Departure Readiness Checklist ({readinessSummary.completed}/
              {readinessSummary.total})
            </h4>
          </div>

          <div
            role="group"
            aria-label="Filter countdown checklist bucket"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={bucketFilter === 'all'}
              onClick={() => setBucketFilter('all')}
              className={`min-h-[44px] sm:min-h-[34px] rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                bucketFilter === 'all'
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                  : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              All ({readinessSummary.completed}/{readinessSummary.total})
            </button>
            {COUNTDOWN_BUCKETS.map((bucket) => {
              const active = bucketFilter === bucket;
              const stats = readinessSummary.byBucket[bucket];
              return (
                <button
                  key={`filter-${bucket}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBucketFilter(bucket)}
                  className={`min-h-[44px] sm:min-h-[34px] rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                    active
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  {bucket} ({stats.completed}/{stats.total})
                </button>
              );
            })}
          </div>
        </div>

        {/* Auto-Surfaced Ship Maintenance & Critical Spares Alert Strip */}
        {maintenanceSummary &&
          maintenanceSummary.overdueTasksCount +
            maintenanceSummary.lowSparesCount >
            0 && (
            <div
              data-testid="readiness-maintenance-alert-strip"
              className="rounded-xl border border-[#D84F29]/45 bg-[#D84F29]/5 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Wrench
                  className="h-4 w-4 text-[#D84F29] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#BD3F1D]">
                    Ship Maintenance &amp; Spares Action Required
                  </p>
                  <p className="mt-0.5 text-xs text-[#09384E] tabular-nums">
                    <span className="font-bold">
                      {maintenanceSummary.overdueTasksCount} overdue service{' '}
                      {maintenanceSummary.overdueTasksCount === 1
                        ? 'task'
                        : 'tasks'}
                    </span>
                    {' · '}
                    <span className="font-bold">
                      {maintenanceSummary.lowSparesCount} low / out-of-stock{' '}
                      {maintenanceSummary.lowSparesCount === 1
                        ? 'spare'
                        : 'spares'}
                    </span>
                    {maintenanceAlerts.length > 0
                      ? ` (${maintenanceAlerts.length} auto-added to your T-14d / T-48h checklist below).`
                      : '.'}
                  </p>
                </div>
              </div>
              <Link
                href="/yacht#systems-checklist"
                className="inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Maintenance Ledger</span>
              </Link>
            </div>
          )}

        {/* Grouped Countdown Cards */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {visibleBuckets.map((bucket) => {
            const bucketItems = checklist.filter((item) => item.bucket === bucket);
            const meta = COUNTDOWN_BUCKET_META[bucket];
            const stats = readinessSummary.byBucket[bucket];
            return (
              <div
                key={`bucket-card-${bucket}`}
                className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden flex flex-col"
              >
                <div className="bg-[#F2F4E7] px-4 py-3 border-b border-[#D4D7C5] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                      {meta.label}
                    </p>
                    <p className="text-[11px] text-[#2D4E5E] mt-0.5">
                      {meta.description}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-1 font-mono text-[10px] font-bold text-[#09384E] tabular-nums">
                    {stats.completed}/{stats.total} · {stats.pct}%
                  </span>
                </div>

                <ul className="divide-y divide-[#D4D7C5]/70 flex-1">
                  {bucketItems.length === 0 ? (
                    <li className="px-4 py-4 text-xs text-[#53717F]">
                      No checklist items in {bucket}. Add a custom crew item below if needed.
                    </li>
                  ) : (
                    bucketItems.map((item) => {
                      const status = checklistStatus[item.id];
                      const isChecked = Boolean(status?.checked);
                      const isCustom = item.category === 'custom';
                      const isQueuedCustom = item.id.startsWith('custom:queued-');
                      return (
                        <li
                          key={item.id}
                          className={`flex items-start gap-2 px-3 py-2.5 transition-colors ${
                            isChecked ? 'bg-[#E3F0F0]/35' : 'bg-[#FAFBF4]'
                          }`}
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            disabled={isQueuedCustom}
                            onClick={() => void handleToggleChecklistItem(item.id)}
                            className={`flex-1 min-w-0 min-h-[44px] flex items-start gap-2.5 text-left rounded-lg p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                              isQueuedCustom
                                ? 'opacity-70 cursor-not-allowed'
                                : 'hover:bg-[#F2F4E7] cursor-pointer'
                            }`}
                          >
                            {isChecked ? (
                              <CheckSquare
                                className="h-5 w-5 text-[#1B7A5E] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className="h-5 w-5 text-[#53717F] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            )}
                            <span className="min-w-0 flex-1 space-y-1">
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`font-sans text-xs font-bold leading-snug ${
                                    isChecked
                                      ? 'line-through text-[#53717F]'
                                      : 'text-[#09384E]'
                                  }`}
                                >
                                  {item.title}
                                </span>
                                <span className="rounded-md border border-[#D4D7C5] bg-[#F2F4E7] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.06em] text-[#2D4E5E]">
                                  {item.sourceLabel}
                                </span>
                                {isQueuedCustom && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[#C39F58] bg-[#FAFBF4] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.06em] text-[#6E521F]">
                                    <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                                    <span>Pending sync</span>
                                  </span>
                                )}
                                {status?.checkedByHandle && isChecked && (
                                  <span className="rounded-md bg-[#09384E] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FAFBF4]">
                                    @{status.checkedByHandle}
                                  </span>
                                )}
                              </span>
                              <span className="block text-[11px] leading-relaxed text-[#2D4E5E]">
                                {item.detail}
                              </span>
                            </span>
                          </button>

                          {isCustom && (
                            <button
                              type="button"
                              disabled={isQueuedCustom}
                              onClick={() => void handleDeleteCustomItem(item.id)}
                              aria-label={
                                isQueuedCustom
                                  ? `Pending sync — cannot delete ${item.title} until synced`
                                  : `Delete custom checklist item ${item.title}`
                              }
                              className="mt-1.5 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-transparent text-[#53717F] hover:border-[#D84F29]/40 hover:bg-[#FAFBF4] hover:text-[#D84F29] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-transparent disabled:hover:text-[#53717F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Add Custom Crew Checklist Item Form */}
        <form
          onSubmit={handleAddCustomItem}
          className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/80 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
              Add Custom Crew Readiness Item ({customItems.length}/
              {MAX_CUSTOM_READINESS_ITEMS})
            </p>
            <span className="font-mono text-[10px] text-[#53717F]">
              Prints automatically in Passage Dossier Section 08
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-2 space-y-1">
              <label
                htmlFor="custom-readiness-bucket"
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
              >
                Countdown
              </label>
              <div className="relative">
                <select
                  id="custom-readiness-bucket"
                  value={customBucket}
                  onChange={(e) =>
                    setCustomBucket(e.target.value as CountdownBucket)
                  }
                  className="w-full min-h-[44px] appearance-none rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] pl-3 pr-8 py-2 font-mono text-xs font-bold text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30 cursor-pointer"
                >
                  {COUNTDOWN_BUCKETS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C6B2C]"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="md:col-span-4 space-y-1">
              <label
                htmlFor="custom-readiness-title"
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
              >
                Checklist Item Title
              </label>
              <input
                id="custom-readiness-title"
                type="text"
                maxLength={120}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Confirm Starlink roaming plan & storm jib hanks"
                className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
              />
            </div>

            <div className="md:col-span-4 space-y-1">
              <label
                htmlFor="custom-readiness-detail"
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
              >
                Notes / Owner (Optional)
              </label>
              <input
                id="custom-readiness-detail"
                type="text"
                maxLength={300}
                value={customDetail}
                onChange={(e) => setCustomDetail(e.target.value)}
                placeholder="e.g. Pack extra 12V fuse kit in nav station drawer"
                className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={
                  !customTitle.trim() ||
                  customItems.length >= MAX_CUSTOM_READINESS_ITEMS
                }
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-white transition-colors cursor-pointer disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Item</span>
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
