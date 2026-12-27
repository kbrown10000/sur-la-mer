import { VoyageDispatch } from '@/types/logbook';
import { SEEDED_LOGBOOK_DISPATCHES } from '@/data/expedition-calendar';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { parseFormattedCoords } from '@/lib/globe-geojson';

export interface LogbookIdempotencyRecord {
  dispatch: VoyageDispatch;
  fallback: boolean;
  expiresAtMs: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __surLaMerLogbookStore: VoyageDispatch[] | undefined;
  // eslint-disable-next-line no-var
  var __surLaMerLogbookIdempotencyCache:
    | Map<string, LogbookIdempotencyRecord>
    | undefined;
  // eslint-disable-next-line no-var
  var __surLaMerLogbookInFlight:
    | Map<string, Promise<LogbookIdempotencyRecord | null>>
    | undefined;
}

const LOGBOOK_IDEMPOTENCY_TTL_MS = 15 * 60 * 1000;
const LOGBOOK_IDEMPOTENCY_MAX_ENTRIES = 500;
const IDEMPOTENCY_KEY_REGEX = /^[a-zA-Z0-9._:-]{8,120}$/;

if (!globalThis.__surLaMerLogbookStore) {
  globalThis.__surLaMerLogbookStore = [];
}
if (!globalThis.__surLaMerLogbookIdempotencyCache) {
  globalThis.__surLaMerLogbookIdempotencyCache = new Map();
}
if (!globalThis.__surLaMerLogbookInFlight) {
  globalThis.__surLaMerLogbookInFlight = new Map();
}

export function normalizeLogbookIdempotencyKey(
  rawHeader: string | null | undefined
): string | null {
  if (typeof rawHeader !== 'string') return null;
  const trimmed = rawHeader.trim();
  if (!IDEMPOTENCY_KEY_REGEX.test(trimmed)) return null;
  return trimmed;
}

function pruneIdempotencyCache(nowMs: number): void {
  const cache = globalThis.__surLaMerLogbookIdempotencyCache;
  if (!cache) return;
  for (const [key, entry] of cache.entries()) {
    if (entry.expiresAtMs <= nowMs) {
      cache.delete(key);
    }
  }
  while (cache.size > LOGBOOK_IDEMPOTENCY_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (typeof oldestKey === 'string') {
      cache.delete(oldestKey);
    } else {
      break;
    }
  }
}

export function getCachedLogbookIdempotencyRecord(
  key: string
): LogbookIdempotencyRecord | null {
  const cache = globalThis.__surLaMerLogbookIdempotencyCache;
  if (!cache) return null;
  const nowMs = Date.now();
  const found = cache.get(key);
  if (!found) return null;
  if (found.expiresAtMs <= nowMs) {
    cache.delete(key);
    return null;
  }
  return found;
}

export function setCachedLogbookIdempotencyRecord(
  key: string,
  dispatch: VoyageDispatch,
  fallback: boolean
): LogbookIdempotencyRecord {
  if (!globalThis.__surLaMerLogbookIdempotencyCache) {
    globalThis.__surLaMerLogbookIdempotencyCache = new Map();
  }
  const nowMs = Date.now();
  pruneIdempotencyCache(nowMs);
  const record: LogbookIdempotencyRecord = {
    dispatch,
    fallback,
    expiresAtMs: nowMs + LOGBOOK_IDEMPOTENCY_TTL_MS,
  };
  globalThis.__surLaMerLogbookIdempotencyCache.set(key, record);
  pruneIdempotencyCache(nowMs);
  return record;
}

export function getInFlightLogbookIdempotency(
  key: string
): Promise<LogbookIdempotencyRecord | null> | null {
  return globalThis.__surLaMerLogbookInFlight?.get(key) ?? null;
}

export function setInFlightLogbookIdempotency(
  key: string,
  promise: Promise<LogbookIdempotencyRecord | null>
): void {
  if (!globalThis.__surLaMerLogbookInFlight) {
    globalThis.__surLaMerLogbookInFlight = new Map();
  }
  globalThis.__surLaMerLogbookInFlight.set(key, promise);
}

export function clearInFlightLogbookIdempotency(key: string): void {
  globalThis.__surLaMerLogbookInFlight?.delete(key);
}

export function resetLogbookIdempotencyCacheForTests(): void {
  globalThis.__surLaMerLogbookIdempotencyCache?.clear();
  globalThis.__surLaMerLogbookInFlight?.clear();
}

function enrichDispatchGeo(dispatch: VoyageDispatch): VoyageDispatch {
  const hasCoords =
    typeof dispatch.lat === 'number' &&
    Number.isFinite(dispatch.lat) &&
    typeof dispatch.lon === 'number' &&
    Number.isFinite(dispatch.lon);
  const parsed = hasCoords ? null : parseFormattedCoords(dispatch.formattedCoords);
  return {
    ...dispatch,
    lat: hasCoords ? dispatch.lat : parsed?.lat,
    lon: hasCoords ? dispatch.lon : parsed?.lon,
    voyageId: dispatch.voyageId || FLAGSHIP_VOYAGE_ID,
  };
}

export function addFallbackLogbookDispatch(dispatch: VoyageDispatch): void {
  if (!globalThis.__surLaMerLogbookStore) {
    globalThis.__surLaMerLogbookStore = [];
  }
  globalThis.__surLaMerLogbookStore.unshift(enrichDispatchGeo(dispatch));
}

export function getFallbackLogbookDispatches(): VoyageDispatch[] {
  const custom = globalThis.__surLaMerLogbookStore || [];
  const map = new Map<string, VoyageDispatch>();

  for (const d of custom) {
    map.set(d.id, enrichDispatchGeo(d));
  }
  for (const d of SEEDED_LOGBOOK_DISPATCHES) {
    if (!map.has(d.id)) {
      map.set(d.id, enrichDispatchGeo(d));
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
  );
}

export function getNextLogNumber(): string {
  const all = getFallbackLogbookDispatches();
  const nextNum = all.length + 1;
  return `LOG #${String(nextNum).padStart(3, '0')}`;
}
