'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  HardDriveDownload,
  Lock,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import {
  clearAllOfflineFieldPacks,
  listOfflineFieldPacks,
  OFFLINE_PACKS_CHANGED_EVENT,
  type VoyageOfflineFieldPack,
} from '@/lib/offline-pack';
import {
  listOfflineQueueItems,
  OFFLINE_QUEUE_CHANGED_EVENT,
  replayOfflineQueue,
  retryAllAuthRequiredQueueItems,
  type OfflineQueueItem,
  type OfflineQueueReplayResult,
} from '@/lib/offline-queue';
import {
  registerOfflineServiceWorker,
  resetOfflineServiceWorkerAndCaches,
} from '@/lib/sw-register';

export type ServiceWorkerStatus =
  | 'idle'
  | 'ready'
  | 'unsupported'
  | 'unavailable';

export interface OfflineCockpitContextValue {
  isOnline: boolean;
  swStatus: ServiceWorkerStatus;
  packs: VoyageOfflineFieldPack[];
  queueItems: OfflineQueueItem[];
  pendingCount: number;
  authRequiredCount: number;
  failedCount: number;
  isSyncing: boolean;
  lastSyncSummary: OfflineQueueReplayResult | null;
  refreshPacks: () => Promise<void>;
  refreshQueue: () => Promise<void>;
  syncNow: (options?: {
    forceReclaimSyncing?: boolean;
  }) => Promise<OfflineQueueReplayResult>;
  resetAllOfflineCaches: (options?: { clearPacks?: boolean }) => Promise<void>;
}

const EMPTY_REPLAY_RESULT: OfflineQueueReplayResult = {
  syncedCount: 0,
  authRequiredCount: 0,
  failedCount: 0,
  remainingCount: 0,
  syncedKinds: [],
};

const DEFAULT_OFFLINE_COCKPIT_CONTEXT: OfflineCockpitContextValue = {
  isOnline: true,
  swStatus: 'idle',
  packs: [],
  queueItems: [],
  pendingCount: 0,
  authRequiredCount: 0,
  failedCount: 0,
  isSyncing: false,
  lastSyncSummary: null,
  refreshPacks: async () => {},
  refreshQueue: async () => {},
  syncNow: async () => EMPTY_REPLAY_RESULT,
  resetAllOfflineCaches: async () => {},
};

const OfflineCockpitContext = createContext<OfflineCockpitContextValue>(
  DEFAULT_OFFLINE_COCKPIT_CONTEXT
);

export function OfflineCockpitProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [swStatus, setSwStatus] = useState<ServiceWorkerStatus>('idle');
  const [packs, setPacks] = useState<VoyageOfflineFieldPack[]>([]);
  const [queueItems, setQueueItems] = useState<OfflineQueueItem[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncSummary, setLastSyncSummary] =
    useState<OfflineQueueReplayResult | null>(null);
  const mountedRef = useRef<boolean>(true);

  const refreshPacks = useCallback(async () => {
    try {
      const nextPacks = await listOfflineFieldPacks();
      if (mountedRef.current) {
        setPacks(nextPacks);
      }
    } catch {
      // Keep existing state safely
    }
  }, []);

  const refreshQueue = useCallback(async () => {
    try {
      const nextItems = await listOfflineQueueItems();
      if (mountedRef.current) {
        setQueueItems(nextItems);
      }
    } catch {
      // Keep existing state safely
    }
  }, []);

  const syncNow = useCallback(
    async (options?: {
      forceReclaimSyncing?: boolean;
    }): Promise<OfflineQueueReplayResult> => {
      if (mountedRef.current) {
        setIsSyncing(true);
      }
      try {
        const result = await replayOfflineQueue({
          ...(options?.forceReclaimSyncing ? { staleSyncTimeoutMs: 0 } : {}),
        });
        if (mountedRef.current) {
          setLastSyncSummary(result);
        }
        await refreshQueue();
        return result;
      } finally {
        if (mountedRef.current) {
          setIsSyncing(false);
        }
      }
    },
    [refreshQueue]
  );

  const resetAllOfflineCaches = useCallback(
    async (options?: { clearPacks?: boolean }) => {
      await resetOfflineServiceWorkerAndCaches();
      if (options?.clearPacks) {
        await clearAllOfflineFieldPacks();
        await refreshPacks();
      }
      const reg = await registerOfflineServiceWorker();
      if (mountedRef.current) {
        if (!reg.supported) {
          setSwStatus('unsupported');
        } else {
          setSwStatus(reg.registered ? 'ready' : 'unavailable');
        }
      }
    },
    [refreshPacks]
  );

  // Initial mount: register SW, read online state, hydrate packs & queue, auto-sync if online & pending/syncing
  useEffect(() => {
    mountedRef.current = true;

    if (typeof navigator !== 'undefined') {
      setIsOnline(navigator.onLine !== false);
    }

    void registerOfflineServiceWorker().then((res) => {
      if (!mountedRef.current) return;
      if (!res.supported) {
        setSwStatus('unsupported');
      } else {
        setSwStatus(res.registered ? 'ready' : 'unavailable');
      }
    });

    void (async () => {
      await refreshPacks();
      const initialQueue = await listOfflineQueueItems();
      if (!mountedRef.current) return;
      setQueueItems(initialQueue);
      const hasPendingOrSyncing = initialQueue.some(
        (item) => item.status === 'pending' || item.status === 'syncing'
      );
      if (
        hasPendingOrSyncing &&
        typeof navigator !== 'undefined' &&
        navigator.onLine !== false
      ) {
        await syncNow();
      }
    })();

    const handleOnline = () => {
      if (!mountedRef.current) return;
      setIsOnline(true);
      void syncNow();
    };

    const handleOffline = () => {
      if (!mountedRef.current) return;
      setIsOnline(false);
    };

    const handlePacksChanged = () => {
      void refreshPacks();
    };

    const handleQueueChanged = () => {
      void refreshQueue();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(OFFLINE_PACKS_CHANGED_EVENT, handlePacksChanged);
    window.addEventListener(OFFLINE_QUEUE_CHANGED_EVENT, handleQueueChanged);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(
        OFFLINE_PACKS_CHANGED_EVENT,
        handlePacksChanged
      );
      window.removeEventListener(
        OFFLINE_QUEUE_CHANGED_EVENT,
        handleQueueChanged
      );
    };
  }, [refreshPacks, refreshQueue, syncNow]);

  const pendingCount = useMemo(
    () =>
      queueItems.filter(
        (item) => item.status === 'pending' || item.status === 'syncing'
      ).length,
    [queueItems]
  );

  const authRequiredCount = useMemo(
    () => queueItems.filter((item) => item.status === 'auth_required').length,
    [queueItems]
  );

  const failedCount = useMemo(
    () =>
      queueItems.filter((item) => item.status === 'failed_permanent').length,
    [queueItems]
  );

  const contextValue = useMemo<OfflineCockpitContextValue>(
    () => ({
      isOnline,
      swStatus,
      packs,
      queueItems,
      pendingCount,
      authRequiredCount,
      failedCount,
      isSyncing,
      lastSyncSummary,
      refreshPacks,
      refreshQueue,
      syncNow,
      resetAllOfflineCaches,
    }),
    [
      isOnline,
      swStatus,
      packs,
      queueItems,
      pendingCount,
      authRequiredCount,
      failedCount,
      isSyncing,
      lastSyncSummary,
      refreshPacks,
      refreshQueue,
      syncNow,
      resetAllOfflineCaches,
    ]
  );

  return (
    <OfflineCockpitContext.Provider value={contextValue}>
      {children}
    </OfflineCockpitContext.Provider>
  );
}

export function useOfflineCockpit(): OfflineCockpitContextValue {
  return useContext(OfflineCockpitContext);
}

/**
 * Compact cockpit status strip rendered OUTSIDE `<header>` and strictly hidden
 * during normal online visits (`pendingCount === 0 && authRequiredCount === 0 && failedCount === 0`),
 * preserving exact 66px navbar geometry and print-media cleanliness.
 */
export function OfflineCockpitStatusBar() {
  const { openAuthModal } = useCrew();
  const {
    isOnline,
    packs,
    pendingCount,
    authRequiredCount,
    failedCount,
    isSyncing,
    syncNow,
  } = useOfflineCockpit();

  const shouldRender =
    !isOnline || pendingCount > 0 || authRequiredCount > 0 || failedCount > 0;

  if (!shouldRender) {
    return null;
  }

  const handleSignInToSync = () => {
    openAuthModal({
      mode: 'login',
      reason:
        'Sign in to resume syncing queued offline logbook, tracker, or readiness updates.',
      onAuthenticated: () => {
        void retryAllAuthRequiredQueueItems().then(() => syncNow());
      },
    });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="print:hidden w-full border-b border-[#1B576E] bg-[#09384E] text-[#FAFBF4]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {!isOnline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white shrink-0">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Starlink-Down Offline</span>
            </span>
          ) : authRequiredCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white shrink-0">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign-In Required to Sync</span>
            </span>
          ) : failedCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white shrink-0">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Offline Queue Attention</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C39F58]/60 bg-[#05202E] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58] shrink-0">
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? 'Syncing Queue…' : 'Offline Queue Pending'}</span>
            </span>
          )}

          <p className="font-sans text-[#E3F0F0] min-w-0">
            {!isOnline && (
              <>
                Working from cached cockpit packs (
                <span className="font-mono font-bold text-[#C39F58] tabular-nums">
                  {packs.length}
                </span>{' '}
                stored).
              </>
            )}
            {pendingCount > 0 && (
              <span className={!isOnline ? 'ml-2' : ''}>
                <span className="font-mono font-bold text-[#C39F58] tabular-nums">
                  {pendingCount}
                </span>{' '}
                queued {pendingCount === 1 ? 'update' : 'updates'} waiting to sync.
              </span>
            )}
            {authRequiredCount > 0 && (
              <span className={!isOnline || pendingCount > 0 ? 'ml-2' : ''}>
                <span className="font-mono font-bold text-[#FAFBF4] tabular-nums">
                  {authRequiredCount}
                </span>{' '}
                paused for crew sign-in.
              </span>
            )}
            {failedCount > 0 && (
              <span
                className={
                  !isOnline || pendingCount > 0 || authRequiredCount > 0
                    ? 'ml-2'
                    : ''
                }
              >
                <span className="font-mono font-bold text-[#FAFBF4] tabular-nums">
                  {failedCount}
                </span>{' '}
                failed (review in Offline Pack drawer).
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {packs.length > 0 && !isOnline && (
            <a
              href={packs[0].dossierUrl}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#C39F58]/70 bg-[#05202E] hover:bg-[#1B576E] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
            >
              <HardDriveDownload className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
              <span>Open Cached Dossier</span>
            </a>
          )}

          {isOnline && authRequiredCount > 0 && (
            <button
              type="button"
              onClick={handleSignInToSync}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 focus-visible:ring-offset-[#09384E]"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign In to Sync</span>
            </button>
          )}

          {isOnline && pendingCount > 0 && (
            <button
              type="button"
              onClick={() => void syncNow({ forceReclaimSyncing: true })}
              disabled={isSyncing}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#C39F58] hover:bg-[#B08B4B] px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? 'Syncing…' : 'Sync Now'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
