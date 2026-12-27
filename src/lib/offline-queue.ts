import {
  createIndexedDbOfflineStore,
  sanitizeOfflineValue,
  type OfflineStoreAdapter,
} from '@/lib/offline-storage';

export const OFFLINE_QUEUE_CHANGED_EVENT = 'slm:offline-queue-changed';
export const OFFLINE_QUEUE_SYNCED_EVENT = 'slm:offline-queue-synced';
export const DEFAULT_OFFLINE_QUEUE_MAX_RETRIES = 5;
export const DEFAULT_STALE_SYNC_TIMEOUT_MS = 30_000;

export type OfflineMutationKind = 'logbook' | 'tracker-checkin' | 'readiness';

export type OfflineQueueItemStatus =
  | 'pending'
  | 'syncing'
  | 'auth_required'
  | 'failed_permanent';

export interface OfflineQueueItem {
  id: string;
  sequence?: number;
  idempotencyKey: string;
  kind: OfflineMutationKind;
  endpoint: string;
  method: 'POST' | 'PUT';
  payload: Record<string, unknown>;
  label: string;
  voyageId?: string;
  queuedAtIso: string;
  status: OfflineQueueItemStatus;
  retryCount: number;
  lastAttemptIso?: string;
  lastError?: string;
  httpStatus?: number;
}

export interface EnqueueOfflineMutationInput {
  kind: OfflineMutationKind;
  endpoint: string;
  method: 'POST' | 'PUT';
  payload: Record<string, unknown>;
  label: string;
  voyageId?: string;
  idempotencyKey?: string;
  queuedAtIso?: string;
}

export interface OfflineQueueReplayResult {
  syncedCount: number;
  authRequiredCount: number;
  failedCount: number;
  remainingCount: number;
  syncedKinds: OfflineMutationKind[];
}

export interface ReplayOfflineQueueOptions {
  store?: OfflineStoreAdapter<OfflineQueueItem>;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  staleSyncTimeoutMs?: number;
}

const defaultQueueStore: OfflineStoreAdapter<OfflineQueueItem> =
  createIndexedDbOfflineStore<OfflineQueueItem>('write_queue');

const activeReplayByStore = new WeakMap<
  OfflineStoreAdapter<OfflineQueueItem>,
  Promise<OfflineQueueReplayResult>
>();

let sequenceCounter = 0;

function nextSequenceNumber(): number {
  sequenceCounter += 1;
  return sequenceCounter;
}

function generateOfflineId(prefix: string, seqNum: number): string {
  const tsPart = Date.now().toString(36).padStart(9, '0');
  const seqPart = String(seqNum % 1_000_000).padStart(6, '0');
  const randomSuffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8)
      : Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  return `${prefix}-${tsPart}-${seqPart}-${randomSuffix}`;
}

function notifyQueueChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_CHANGED_EVENT));
  }
}

function dispatchSyncedEvents(syncedKinds: readonly OfflineMutationKind[]): void {
  if (typeof window === 'undefined' || syncedKinds.length === 0) return;
  const uniqueKinds = Array.from(new Set(syncedKinds));
  window.dispatchEvent(
    new CustomEvent(OFFLINE_QUEUE_SYNCED_EVENT, {
      detail: { syncedKinds: uniqueKinds },
    })
  );
  if (uniqueKinds.includes('tracker-checkin')) {
    window.dispatchEvent(new CustomEvent('slm:tracker-updated'));
  }
  if (uniqueKinds.includes('readiness')) {
    window.dispatchEvent(new CustomEvent('slm:readiness-synced'));
  }
  if (uniqueKinds.includes('logbook')) {
    window.dispatchEvent(new CustomEvent('slm:logbook-synced'));
  }
}

export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * Classifies fetch/transport errors that represent offline or transient network
 * interruptions (explicitly excluding `AbortError`).
 */
export function isNetworkFailureError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof Error && err.name === 'AbortError') return false;
  if (err instanceof TypeError) return true;
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : '';
  return /network|failed to fetch|load failed|offline|err_internet_disconnected|networkerror/i.test(
    message
  );
}

export async function enqueueOfflineMutation(
  input: EnqueueOfflineMutationInput,
  store: OfflineStoreAdapter<OfflineQueueItem> = defaultQueueStore
): Promise<OfflineQueueItem> {
  const queuedAtIso = input.queuedAtIso ?? new Date().toISOString();
  const sequence = nextSequenceNumber();
  const id = generateOfflineId('oq', sequence);
  const idempotencyKey =
    input.idempotencyKey ?? generateOfflineId(input.kind, sequence);

  const payloadCopy = sanitizeOfflineValue({ ...input.payload });

  // Server POST /api/tracker/positions deduplicates on (source, external_fix_id)
  // and honors client-supplied recordedAt — stamp automatically for exact-once replay.
  if (input.kind === 'tracker-checkin') {
    const existingFixId =
      typeof payloadCopy.externalFixId === 'string'
        ? payloadCopy.externalFixId.trim()
        : '';
    if (!existingFixId) {
      payloadCopy.externalFixId = `offline-checkin:${idempotencyKey}`.slice(0, 120);
    }
    const existingRecordedAt =
      typeof payloadCopy.recordedAt === 'string'
        ? payloadCopy.recordedAt.trim()
        : '';
    if (!existingRecordedAt) {
      payloadCopy.recordedAt = queuedAtIso;
    }
  }

  const item: OfflineQueueItem = {
    id,
    sequence,
    idempotencyKey,
    kind: input.kind,
    endpoint: input.endpoint,
    method: input.method,
    payload: payloadCopy,
    label: (input.label || input.kind).trim().slice(0, 160),
    ...(input.voyageId ? { voyageId: input.voyageId } : {}),
    queuedAtIso,
    status: 'pending',
    retryCount: 0,
  };

  await store.put(item.id, item);
  notifyQueueChanged();
  return item;
}

export async function listOfflineQueueItems(
  store: OfflineStoreAdapter<OfflineQueueItem> = defaultQueueStore
): Promise<OfflineQueueItem[]> {
  const all = await store.getAll();
  return all
    .filter(
      (item): item is OfflineQueueItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.endpoint === 'string' &&
        typeof item.queuedAtIso === 'string'
    )
    .sort((a, b) => {
      const timeCmp = a.queuedAtIso.localeCompare(b.queuedAtIso);
      if (timeCmp !== 0) return timeCmp;
      const aSeq = typeof a.sequence === 'number' && Number.isFinite(a.sequence) ? a.sequence : null;
      const bSeq = typeof b.sequence === 'number' && Number.isFinite(b.sequence) ? b.sequence : null;
      if (aSeq !== null && bSeq !== null && aSeq !== bSeq) {
        return aSeq - bSeq;
      }
      return a.id.localeCompare(b.id);
    });
}

export async function removeOfflineQueueItem(
  id: string,
  store: OfflineStoreAdapter<OfflineQueueItem> = defaultQueueStore
): Promise<void> {
  if (!id) return;
  await store.delete(id);
  notifyQueueChanged();
}

export async function retryOfflineQueueItem(
  id: string,
  store: OfflineStoreAdapter<OfflineQueueItem> = defaultQueueStore
): Promise<OfflineQueueItem | null> {
  const existing = await store.get(id);
  if (!existing) return null;
  const reset: OfflineQueueItem = {
    ...existing,
    status: 'pending',
    retryCount: 0,
    lastError: undefined,
    httpStatus: undefined,
  };
  await store.put(id, reset);
  notifyQueueChanged();
  return reset;
}

export async function retryAllAuthRequiredQueueItems(
  store: OfflineStoreAdapter<OfflineQueueItem> = defaultQueueStore
): Promise<number> {
  const items = await listOfflineQueueItems(store);
  let count = 0;
  for (const item of items) {
    if (item.status === 'auth_required') {
      await store.put(item.id, {
        ...item,
        status: 'pending',
        retryCount: 0,
        lastError: undefined,
        httpStatus: undefined,
      });
      count += 1;
    }
  }
  if (count > 0) {
    notifyQueueChanged();
  }
  return count;
}

export async function clearOfflineQueue(
  store: OfflineStoreAdapter<OfflineQueueItem> = defaultQueueStore
): Promise<void> {
  await store.clear();
  notifyQueueChanged();
}

async function extractErrorMessageFromResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as {
      message?: string;
      error?: string;
      errors?: Record<string, string[]>;
    };
    if (data?.errors && typeof data.errors === 'object') {
      const first = Object.values(data.errors).flat()[0];
      if (typeof first === 'string' && first.trim()) return first.trim();
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error.trim();
    }
  } catch {
    // Fallback to HTTP status text
  }
  return `Server responded with HTTP ${res.status}`;
}

function isPermanentClientErrorStatus(status: number): boolean {
  return (
    status === 400 ||
    status === 404 ||
    status === 405 ||
    status === 410 ||
    status === 413 ||
    status === 415 ||
    status === 422
  );
}

function isSafeApiEndpoint(endpoint: string): boolean {
  return (
    typeof endpoint === 'string' &&
    endpoint.startsWith('/api/') &&
    !endpoint.startsWith('//')
  );
}

async function withCrossTabReplayLock<T>(fn: () => Promise<T>): Promise<T> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.locks &&
    typeof navigator.locks.request === 'function'
  ) {
    try {
      return await navigator.locks.request('slm-offline-queue-replay', () => fn());
    } catch {
      // Fallback if Web Locks throws in restricted browser context
      return fn();
    }
  }
  return fn();
}

async function reclaimStaleSyncingItems(
  store: OfflineStoreAdapter<OfflineQueueItem>,
  staleSyncTimeoutMs: number
): Promise<void> {
  const items = await listOfflineQueueItems(store);
  const nowMs = Date.now();
  for (const item of items) {
    if (item.status !== 'syncing') continue;
    const lastAttemptMs = item.lastAttemptIso
      ? Date.parse(item.lastAttemptIso)
      : Number.NaN;
    const isStale =
      staleSyncTimeoutMs === 0 ||
      !Number.isFinite(lastAttemptMs) ||
      nowMs - lastAttemptMs >= staleSyncTimeoutMs;
    if (isStale) {
      await store.put(item.id, {
        ...item,
        status: 'pending',
      });
    }
  }
}

/**
 * Single-flight FIFO replay engine for queued offline mutations.
 * - Serializes across tabs via Web Locks (`navigator.locks`) when available.
 * - Reclaims stale `'syncing'` items left behind by crashed/reloaded tabs.
 * - `2xx`: removes item immediately and dispatches live refresh events.
 * - `401`/`403`: flags `auth_required` and halts loop cleanly.
 * - `400`/`404`/`405`/`410`/`413`/`415`/`422`: flags `failed_permanent` and continues to next FIFO item.
 * - `409`/`429`/`5xx` or network error: increments `retryCount` up to `maxRetries`
 *   (marking `failed_permanent` at cap, otherwise keeping `pending` and halting for backoff).
 */
export async function replayOfflineQueue(
  options: ReplayOfflineQueueOptions = {}
): Promise<OfflineQueueReplayResult> {
  const store = options.store ?? defaultQueueStore;
  const existingFlight = activeReplayByStore.get(store);
  if (existingFlight) {
    return existingFlight;
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const maxRetries = Math.max(
    1,
    options.maxRetries ?? DEFAULT_OFFLINE_QUEUE_MAX_RETRIES
  );
  const staleSyncTimeoutMs = Math.max(
    0,
    options.staleSyncTimeoutMs ?? DEFAULT_STALE_SYNC_TIMEOUT_MS
  );

  const run = withCrossTabReplayLock(async (): Promise<OfflineQueueReplayResult> => {
    const syncedKinds: OfflineMutationKind[] = [];
    let syncedCount = 0;

    await reclaimStaleSyncingItems(store, staleSyncTimeoutMs);

    const MAX_DRAIN_PASSES = 3;
    for (let pass = 0; pass < MAX_DRAIN_PASSES; pass += 1) {
      const items = await listOfflineQueueItems(store);
      const pendingItems = items.filter((item) => item.status === 'pending');
      if (pendingItems.length === 0) {
        break;
      }

      let halted = false;

      for (const candidate of pendingItems) {
        if (isBrowserOffline() && !options.fetchImpl) {
          halted = true;
          break;
        }

        // Re-read authoritative store state right before dispatch so a sibling tab's
        // already-completed write is never sent a second time.
        const item = await store.get(candidate.id);
        if (!item || item.status !== 'pending') {
          continue;
        }

        if (!isSafeApiEndpoint(item.endpoint)) {
          await store.put(item.id, {
            ...item,
            status: 'failed_permanent',
            lastAttemptIso: new Date().toISOString(),
            lastError: 'Blocked invalid offline queue endpoint (must target /api/*).',
          });
          continue;
        }

        const attemptIso = new Date().toISOString();
        await store.put(item.id, {
          ...item,
          status: 'syncing',
          lastAttemptIso: attemptIso,
        });

        try {
          const res = await fetchImpl(item.endpoint, {
            method: item.method,
            headers: {
              'Content-Type': 'application/json',
              'X-Offline-Idempotency-Key': item.idempotencyKey,
            },
            body: JSON.stringify(item.payload),
            cache: 'no-store',
          });

          if (res.ok) {
            await store.delete(item.id);
            syncedCount += 1;
            syncedKinds.push(item.kind);
            continue;
          }

          const errorText = await extractErrorMessageFromResponse(res);

          if (res.status === 401 || res.status === 403) {
            await store.put(item.id, {
              ...item,
              status: 'auth_required',
              httpStatus: res.status,
              lastAttemptIso: attemptIso,
              lastError: errorText,
            });
            // Stop FIFO replay so expired sessions do not storm authenticated APIs
            halted = true;
            break;
          }

          if (isPermanentClientErrorStatus(res.status)) {
            await store.put(item.id, {
              ...item,
              status: 'failed_permanent',
              httpStatus: res.status,
              lastAttemptIso: attemptIso,
              lastError: errorText,
            });
            // Continue so a single poison-pill payload does not block valid writes behind it
            continue;
          }

          // Retryable status (409 CAS contention, 429 rate-limit, 5xx transient)
          const nextRetryCount = item.retryCount + 1;
          if (nextRetryCount >= maxRetries) {
            await store.put(item.id, {
              ...item,
              status: 'failed_permanent',
              retryCount: nextRetryCount,
              httpStatus: res.status,
              lastAttemptIso: attemptIso,
              lastError: `${errorText} (exceeded ${maxRetries} retries)`,
            });
            continue;
          }

          await store.put(item.id, {
            ...item,
            status: 'pending',
            retryCount: nextRetryCount,
            httpStatus: res.status,
            lastAttemptIso: attemptIso,
            lastError: errorText,
          });
          halted = true;
          break;
        } catch (err) {
          const errorText =
            err instanceof Error && err.message
              ? err.message
              : 'Network error during offline sync';
          const nextRetryCount = item.retryCount + 1;
          if (nextRetryCount >= maxRetries) {
            await store.put(item.id, {
              ...item,
              status: 'failed_permanent',
              retryCount: nextRetryCount,
              lastAttemptIso: attemptIso,
              lastError: `${errorText} (exceeded ${maxRetries} retries)`,
            });
            continue;
          }

          await store.put(item.id, {
            ...item,
            status: 'pending',
            retryCount: nextRetryCount,
            lastAttemptIso: attemptIso,
            lastError: errorText,
          });
          halted = true;
          break;
        }
      }

      if (halted) {
        break;
      }
    }

    const postItems = await listOfflineQueueItems(store);
    const authRequiredCount = postItems.filter(
      (i) => i.status === 'auth_required'
    ).length;
    const failedCount = postItems.filter(
      (i) => i.status === 'failed_permanent'
    ).length;
    const remainingCount = postItems.filter(
      (i) => i.status === 'pending' || i.status === 'syncing'
    ).length;

    notifyQueueChanged();
    if (syncedCount > 0) {
      dispatchSyncedEvents(syncedKinds);
    }

    return {
      syncedCount,
      authRequiredCount,
      failedCount,
      remainingCount,
      syncedKinds: Array.from(new Set(syncedKinds)),
    };
  });

  activeReplayByStore.set(store, run);
  try {
    return await run;
  } finally {
    activeReplayByStore.delete(store);
  }
}
