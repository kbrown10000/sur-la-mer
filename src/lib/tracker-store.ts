import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import type {
  TrackerFeedConfigPublic,
  TrackerFeedConfigRecord,
  TrackerFeedProvider,
  TrackerSource,
  VesselOperationalStatus,
  VesselPositionFix,
} from '@/types/tracker';

interface FallbackTrackerStoreState {
  positions: VesselPositionFix[];
  feeds: Map<TrackerFeedProvider, TrackerFeedConfigRecord>;
  passiveSyncLastAttemptMs: Map<string, number>;
  passiveSyncInFlight: Map<string, Promise<void>>;
}

type GlobalWithTrackerStore = typeof globalThis & {
  __surLaMerTrackerStore?: FallbackTrackerStoreState;
};

function createInitialStore(): FallbackTrackerStoreState {
  return {
    positions: [],
    feeds: new Map<TrackerFeedProvider, TrackerFeedConfigRecord>(),
    passiveSyncLastAttemptMs: new Map<string, number>(),
    passiveSyncInFlight: new Map<string, Promise<void>>(),
  };
}

function getFallbackTrackerStore(): FallbackTrackerStoreState {
  const g = globalThis as GlobalWithTrackerStore;
  if (!g.__surLaMerTrackerStore) {
    g.__surLaMerTrackerStore = createInitialStore();
  }
  return g.__surLaMerTrackerStore;
}

/**
 * Resets the standalone offline tracker fallback store & passive sync single-flight state.
 * Standalone (zero circular import with planner-store.ts).
 */
export function resetFallbackTrackerStoreForTests(): void {
  const g = globalThis as GlobalWithTrackerStore;
  g.__surLaMerTrackerStore = createInitialStore();
}

/**
 * Normalizes blank/whitespace external_fix_id values to null so malformed empty IDs
 * never collide on the non-partial UNIQUE (source, external_fix_id) constraint.
 */
export function normalizeExternalFixId(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 120) : null;
}

function mapPositionRow(row: Record<string, unknown>): VesselPositionFix {
  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    voyageId:
      typeof row.voyage_id === 'string' && row.voyage_id
        ? row.voyage_id
        : FLAGSHIP_VOYAGE_ID,
    corridorId: typeof row.corridor_id === 'string' ? row.corridor_id : null,
    recordedAt:
      typeof row.recorded_at === 'string'
        ? row.recorded_at
        : new Date().toISOString(),
    lat: Number(row.lat),
    lon: Number(row.lon),
    sogKts:
      row.sog_kts !== null && row.sog_kts !== undefined
        ? Number(row.sog_kts)
        : null,
    cogDeg:
      row.cog_deg !== null && row.cog_deg !== undefined
        ? Number(row.cog_deg)
        : null,
    twsKts:
      row.tws_kts !== null && row.tws_kts !== undefined
        ? Number(row.tws_kts)
        : null,
    twdDeg:
      row.twd_deg !== null && row.twd_deg !== undefined
        ? Number(row.twd_deg)
        : null,
    barometerHpa:
      row.barometer_hpa !== null && row.barometer_hpa !== undefined
        ? Number(row.barometer_hpa)
        : null,
    vesselStatus: (typeof row.vessel_status === 'string'
      ? row.vessel_status
      : 'underway') as VesselOperationalStatus,
    source: (typeof row.source === 'string'
      ? row.source
      : 'skipper-checkin') as TrackerSource,
    externalFixId: normalizeExternalFixId(
      typeof row.external_fix_id === 'string' ? row.external_fix_id : null
    ),
    locationLabel:
      typeof row.location_label === 'string' ? row.location_label : null,
    note: typeof row.note === 'string' ? row.note : null,
    createdByCrewId:
      typeof row.created_by_crew_id === 'string'
        ? row.created_by_crew_id
        : null,
    createdAt:
      typeof row.created_at === 'string' ? row.created_at : undefined,
  };
}

function mapFeedRow(row: Record<string, unknown>): TrackerFeedConfigRecord {
  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    provider: row.provider as TrackerFeedProvider,
    feedUrl: typeof row.feed_url === 'string' ? row.feed_url : null,
    vesselMmsi: typeof row.vessel_mmsi === 'string' ? row.vessel_mmsi : null,
    activeVoyageId:
      typeof row.active_voyage_id === 'string' && row.active_voyage_id
        ? row.active_voyage_id
        : FLAGSHIP_VOYAGE_ID,
    enabled: Boolean(row.enabled),
    lastSyncedAt:
      typeof row.last_synced_at === 'string' ? row.last_synced_at : null,
    lastSyncStatus:
      typeof row.last_sync_status === 'string' ? row.last_sync_status : null,
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

const PUBLIC_SAFE_SYNC_STATUS_PATTERNS: readonly RegExp[] = [
  /^Synced \d+ new fix\(es\), \d+ duplicate\(s\) skipped\.$/,
  /^ok$/i,
];

export function redactTrackerSyncStatus(raw: string): string {
  const sanitized = raw
    .replace(/https?:\/\/[^\s"'<>)]+/gi, '[redacted-url]')
    .replace(
      /\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d{1,5})?\/[^\s"'<>)]+/gi,
      '[redacted-url]'
    )
    .replace(
      /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\/[^\s"'<>)]+/gi,
      '[redacted-url]'
    )
    .replace(/\blocalhost(?::\d{1,5})?\/[^\s"'<>)]+/gi, '[redacted-url]')
    .replace(/\/Feed\/Share\/[^\s"'<>)]+/gi, '[redacted-url]')
    .replace(/\?[^\s"'<>)]+/g, '[redacted-query]')
    .replace(
      /Authorization:\s*(?:Bearer|Basic|Token)\s+[^\s"'<>)]+/gi,
      '[redacted-auth]'
    )
    .replace(
      /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi,
      '[redacted-auth]'
    )
    .replace(
      /[a-z0-9_.-]*(?:userkey|apikey|api_key|token|secret|password|passwd|authorization|auth|key|vessel_mmsi|mmsi)\s*[:=]\s*[^\s&;,"'<>)\]]+/gi,
      '[redacted]'
    )
    .replace(/\b(?:vessel_mmsi|mmsi)\s+[A-Za-z0-9_-]{4,}/gi, '[redacted-mmsi]')
    .replace(/(?<!\d)\d{9}(?!\d)/g, '[redacted-mmsi]')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(sanitized).slice(0, 200).join('');
}

const GENERIC_FEED_PATH_SEGMENTS = new Set([
  'feed',
  'share',
  'kml',
  'api',
  'v1',
  'v2',
  'vessels',
  'vessel',
  'track',
  'tracks',
  'position',
  'positions',
  'live',
  'ais',
  'export',
  'json',
  'xml',
]);

function scrubLiteralCaseInsensitive(
  text: string,
  secret: string,
  replacement: string
): string {
  const trimmed = secret.trim();
  if (trimmed.length < 4) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(escaped, 'gi'), replacement);
}

function scrubConfiguredFeedSecrets(
  raw: string,
  feedUrl: string | null,
  vesselMmsi: string | null
): string {
  let scrubbed = raw;

  if (feedUrl && feedUrl.trim()) {
    const trimmedUrl = feedUrl.trim();
    scrubbed = scrubLiteralCaseInsensitive(scrubbed, trimmedUrl, '[redacted-url]');

    try {
      const parsed = new URL(trimmedUrl);
      const hostPathSearch = `${parsed.host}${parsed.pathname}${parsed.search}`;
      const hostPath = `${parsed.host}${parsed.pathname}`;
      scrubbed = scrubLiteralCaseInsensitive(
        scrubbed,
        hostPathSearch,
        '[redacted-url]'
      );
      scrubbed = scrubLiteralCaseInsensitive(scrubbed, hostPath, '[redacted-url]');

      if (parsed.pathname && parsed.pathname !== '/') {
        if (parsed.search) {
          scrubbed = scrubLiteralCaseInsensitive(
            scrubbed,
            `${parsed.pathname}${parsed.search}`,
            '[redacted-url]'
          );
        }
        scrubbed = scrubLiteralCaseInsensitive(
          scrubbed,
          parsed.pathname,
          '[redacted-url]'
        );

        const segments = parsed.pathname.split('/').filter(Boolean);
        for (const seg of segments) {
          let decoded = seg;
          try {
            decoded = decodeURIComponent(seg);
          } catch {
            decoded = seg;
          }
          if (
            seg.length >= 6 &&
            !GENERIC_FEED_PATH_SEGMENTS.has(seg.toLowerCase())
          ) {
            scrubbed = scrubLiteralCaseInsensitive(scrubbed, seg, '[redacted-url]');
          }
          if (
            decoded !== seg &&
            decoded.length >= 6 &&
            !GENERIC_FEED_PATH_SEGMENTS.has(decoded.toLowerCase())
          ) {
            scrubbed = scrubLiteralCaseInsensitive(
              scrubbed,
              decoded,
              '[redacted-url]'
            );
          }
        }
      }

      parsed.searchParams.forEach((value) => {
        if (value.trim().length >= 4) {
          scrubbed = scrubLiteralCaseInsensitive(scrubbed, value, '[redacted]');
        }
      });
    } catch {
      // Non-URL feed strings are already scrubbed literally above
    }
  }

  if (vesselMmsi && vesselMmsi.trim()) {
    scrubbed = scrubLiteralCaseInsensitive(
      scrubbed,
      vesselMmsi.trim(),
      '[redacted-mmsi]'
    );
  }

  return scrubbed;
}

export function sanitizeFeedConfigForPublic(
  config: TrackerFeedConfigRecord
): TrackerFeedConfigPublic {
  let publicStatus: string | null = null;
  if (config.lastSyncStatus) {
    const trimmed = config.lastSyncStatus.trim();
    if (trimmed.length > 0) {
      publicStatus = PUBLIC_SAFE_SYNC_STATUS_PATTERNS.some((pattern) =>
        pattern.test(trimmed)
      )
        ? trimmed
        : 'Sync error';
    }
  }
  return {
    provider: config.provider,
    enabled: config.enabled,
    activeVoyageId: config.activeVoyageId,
    lastSyncedAt: config.lastSyncedAt,
    lastSyncStatus: publicStatus,
    configured: Boolean(config.feedUrl || config.vesselMmsi),
  };
}

export interface InsertVesselPositionInput {
  voyageId: string;
  corridorId?: string | null;
  recordedAt: string;
  lat: number;
  lon: number;
  sogKts?: number | null;
  cogDeg?: number | null;
  twsKts?: number | null;
  twdDeg?: number | null;
  barometerHpa?: number | null;
  vesselStatus: VesselOperationalStatus;
  source: TrackerSource;
  externalFixId?: string | null;
  locationLabel?: string | null;
  note?: string | null;
  createdByCrewId?: string | null;
}

export async function getLiveTrackerPositions(
  voyageId: string,
  supabase: SupabaseClient | null,
  limit: number = 500
): Promise<{ positions: VesselPositionFix[]; fallback: boolean }> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('vessel_positions')
        .select(
          'id, voyage_id, corridor_id, recorded_at, lat, lon, sog_kts, cog_deg, tws_kts, twd_deg, barometer_hpa, vessel_status, source, external_fix_id, location_label, note, created_by_crew_id, created_at'
        )
        .eq('voyage_id', voyageId)
        .order('recorded_at', { ascending: false })
        .limit(limit);

      if (!error && Array.isArray(data)) {
        const mapped = data
          .map((row) => mapPositionRow(row as unknown as Record<string, unknown>))
          .sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));
        return { positions: mapped, fallback: false };
      }
      if (error) {
        console.warn('Supabase vessel_positions query error, falling back:', error);
      }
    } catch (err) {
      console.warn('Supabase vessel_positions query threw, falling back:', err);
    }
  }

  const store = getFallbackTrackerStore();
  const filtered = store.positions
    .filter((p) => p.voyageId === voyageId)
    .sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));
  const sliced =
    filtered.length > limit ? filtered.slice(filtered.length - limit) : filtered;
  return { positions: sliced, fallback: true };
}

export async function insertVesselPosition(
  input: InsertVesselPositionInput,
  supabase: SupabaseClient | null
): Promise<{ position: VesselPositionFix; fallback: boolean; deduplicated: boolean }> {
  const normalizedExtId = normalizeExternalFixId(input.externalFixId);
  const nowIso = new Date().toISOString();

  if (supabase) {
    try {
      const dbRow = {
        voyage_id: input.voyageId,
        corridor_id: input.corridorId ?? null,
        recorded_at: input.recordedAt,
        lat: input.lat,
        lon: input.lon,
        sog_kts: input.sogKts ?? null,
        cog_deg: input.cogDeg ?? null,
        tws_kts: input.twsKts ?? null,
        twd_deg: input.twdDeg ?? null,
        barometer_hpa: input.barometerHpa ?? null,
        vessel_status: input.vesselStatus,
        source: input.source,
        external_fix_id: normalizedExtId,
        location_label: input.locationLabel ?? null,
        note: input.note ?? null,
        created_by_crew_id: input.createdByCrewId ?? null,
      };

      const query =
        normalizedExtId !== null
          ? supabase
              .from('vessel_positions')
              .upsert(dbRow, { onConflict: 'source,external_fix_id' })
              .select()
              .single()
          : supabase.from('vessel_positions').insert(dbRow).select().single();

      const { data, error } = await query;

      if (!error && data) {
        return {
          position: mapPositionRow(data as unknown as Record<string, unknown>),
          fallback: false,
          deduplicated: false,
        };
      }
      if (error) {
        console.warn('Supabase vessel_positions write error, falling back:', error);
      }
    } catch (err) {
      console.warn('Supabase vessel_positions write threw, falling back:', err);
    }
  }

  const store = getFallbackTrackerStore();
  if (normalizedExtId !== null) {
    const existingIdx = store.positions.findIndex(
      (p) => p.source === input.source && p.externalFixId === normalizedExtId
    );
    if (existingIdx !== -1) {
      const updated: VesselPositionFix = {
        ...store.positions[existingIdx],
        voyageId: input.voyageId,
        corridorId: input.corridorId ?? null,
        recordedAt: input.recordedAt,
        lat: input.lat,
        lon: input.lon,
        sogKts: input.sogKts ?? null,
        cogDeg: input.cogDeg ?? null,
        twsKts: input.twsKts ?? null,
        twdDeg: input.twdDeg ?? null,
        barometerHpa: input.barometerHpa ?? null,
        vesselStatus: input.vesselStatus,
        locationLabel: input.locationLabel ?? null,
        note: input.note ?? null,
      };
      store.positions[existingIdx] = updated;
      return { position: updated, fallback: true, deduplicated: true };
    }
  }

  const created: VesselPositionFix = {
    id: crypto.randomUUID(),
    voyageId: input.voyageId,
    corridorId: input.corridorId ?? null,
    recordedAt: input.recordedAt,
    lat: input.lat,
    lon: input.lon,
    sogKts: input.sogKts ?? null,
    cogDeg: input.cogDeg ?? null,
    twsKts: input.twsKts ?? null,
    twdDeg: input.twdDeg ?? null,
    barometerHpa: input.barometerHpa ?? null,
    vesselStatus: input.vesselStatus,
    source: input.source,
    externalFixId: normalizedExtId,
    locationLabel: input.locationLabel ?? null,
    note: input.note ?? null,
    createdByCrewId: input.createdByCrewId ?? null,
    createdAt: nowIso,
  };
  store.positions.push(created);
  return { position: created, fallback: true, deduplicated: false };
}

export async function upsertExternalVesselPositions(
  fixes: readonly InsertVesselPositionInput[],
  supabase: SupabaseClient | null
): Promise<{
  insertedCount: number;
  deduplicatedCount: number;
  totalProcessed: number;
  fallback: boolean;
}> {
  if (fixes.length === 0) {
    return {
      insertedCount: 0,
      deduplicatedCount: 0,
      totalProcessed: 0,
      fallback: !supabase,
    };
  }

  const normalized = fixes.map((f) => ({
    ...f,
    externalFixId: normalizeExternalFixId(f.externalFixId),
  }));

  if (supabase) {
    try {
      const withExtId = normalized.filter((f) => f.externalFixId !== null);
      const withoutExtId = normalized.filter((f) => f.externalFixId === null);

      const toDbRow = (f: (typeof normalized)[number]) => ({
        voyage_id: f.voyageId,
        corridor_id: f.corridorId ?? null,
        recorded_at: f.recordedAt,
        lat: f.lat,
        lon: f.lon,
        sog_kts: f.sogKts ?? null,
        cog_deg: f.cogDeg ?? null,
        tws_kts: f.twsKts ?? null,
        twd_deg: f.twdDeg ?? null,
        barometer_hpa: f.barometerHpa ?? null,
        vessel_status: f.vesselStatus,
        source: f.source,
        external_fix_id: f.externalFixId,
        location_label: f.locationLabel ?? null,
        note: f.note ?? null,
        created_by_crew_id: f.createdByCrewId ?? null,
      });

      let insertedCount = 0;
      let deduplicatedCount = 0;

      if (withExtId.length > 0) {
        const { data, error } = await supabase
          .from('vessel_positions')
          .upsert(withExtId.map(toDbRow), {
            onConflict: 'source,external_fix_id',
            ignoreDuplicates: true,
          })
          .select('id');

        if (error) {
          throw error;
        }
        const inserted = Array.isArray(data) ? data.length : 0;
        insertedCount += inserted;
        deduplicatedCount += Math.max(0, withExtId.length - inserted);
      }

      if (withoutExtId.length > 0) {
        const { data, error } = await supabase
          .from('vessel_positions')
          .insert(withoutExtId.map(toDbRow))
          .select('id');

        if (error) {
          throw error;
        }
        insertedCount += Array.isArray(data) ? data.length : withoutExtId.length;
      }

      return {
        insertedCount,
        deduplicatedCount,
        totalProcessed: normalized.length,
        fallback: false,
      };
    } catch (err) {
      console.warn('Supabase vessel_positions batch upsert fell back:', err);
    }
  }

  const store = getFallbackTrackerStore();
  let insertedCount = 0;
  let deduplicatedCount = 0;
  const nowIso = new Date().toISOString();

  for (const fix of normalized) {
    if (fix.externalFixId !== null) {
      const exists = store.positions.some(
        (p) =>
          p.source === fix.source && p.externalFixId === fix.externalFixId
      );
      if (exists) {
        deduplicatedCount += 1;
        continue;
      }
    }

    store.positions.push({
      id: crypto.randomUUID(),
      voyageId: fix.voyageId,
      corridorId: fix.corridorId ?? null,
      recordedAt: fix.recordedAt,
      lat: fix.lat,
      lon: fix.lon,
      sogKts: fix.sogKts ?? null,
      cogDeg: fix.cogDeg ?? null,
      twsKts: fix.twsKts ?? null,
      twdDeg: fix.twdDeg ?? null,
      barometerHpa: fix.barometerHpa ?? null,
      vesselStatus: fix.vesselStatus,
      source: fix.source,
      externalFixId: fix.externalFixId,
      locationLabel: fix.locationLabel ?? null,
      note: fix.note ?? null,
      createdByCrewId: fix.createdByCrewId ?? null,
      createdAt: nowIso,
    });
    insertedCount += 1;
  }

  return {
    insertedCount,
    deduplicatedCount,
    totalProcessed: normalized.length,
    fallback: true,
  };
}

export async function getTrackerFeedConfigs(
  supabase: SupabaseClient | null
): Promise<{ configs: TrackerFeedConfigRecord[]; fallback: boolean }> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('vessel_tracker_feeds')
        .select(
          'id, provider, feed_url, vessel_mmsi, active_voyage_id, enabled, last_synced_at, last_sync_status, updated_at'
        )
        .order('provider', { ascending: true });

      if (!error && Array.isArray(data)) {
        return {
          configs: data.map((row) =>
            mapFeedRow(row as unknown as Record<string, unknown>)
          ),
          fallback: false,
        };
      }
      if (error) {
        console.warn('Supabase vessel_tracker_feeds query error, falling back:', error);
      }
    } catch (err) {
      console.warn('Supabase vessel_tracker_feeds query threw, falling back:', err);
    }
  }

  const store = getFallbackTrackerStore();
  return {
    configs: Array.from(store.feeds.values()),
    fallback: true,
  };
}

export async function upsertTrackerFeedConfig(
  input: {
    provider: TrackerFeedProvider;
    feedUrl?: string | null;
    vesselMmsi?: string | null;
    activeVoyageId?: string;
    enabled: boolean;
  },
  supabase: SupabaseClient | null
): Promise<{ config: TrackerFeedConfigRecord; fallback: boolean }> {
  const nowIso = new Date().toISOString();

  if (supabase) {
    try {
      const upsertPayload: Record<string, unknown> = {
        provider: input.provider,
        enabled: input.enabled,
        updated_at: nowIso,
      };
      if (input.activeVoyageId !== undefined) {
        upsertPayload.active_voyage_id = input.activeVoyageId;
      }
      if (input.feedUrl !== undefined) {
        upsertPayload.feed_url = input.feedUrl;
      }
      if (input.vesselMmsi !== undefined) {
        upsertPayload.vessel_mmsi = input.vesselMmsi;
      }

      const { data, error } = await supabase
        .from('vessel_tracker_feeds')
        .upsert(upsertPayload, { onConflict: 'provider' })
        .select()
        .single();

      if (!error && data) {
        return {
          config: mapFeedRow(data as unknown as Record<string, unknown>),
          fallback: false,
        };
      }
      if (error) {
        console.warn('Supabase vessel_tracker_feeds upsert error, falling back:', error);
      }
    } catch (err) {
      console.warn('Supabase vessel_tracker_feeds upsert threw, falling back:', err);
    }
  }

  const store = getFallbackTrackerStore();
  const prev = store.feeds.get(input.provider);
  const record: TrackerFeedConfigRecord = {
    id: prev?.id ?? crypto.randomUUID(),
    provider: input.provider,
    feedUrl:
      input.feedUrl !== undefined ? input.feedUrl : (prev?.feedUrl ?? null),
    vesselMmsi:
      input.vesselMmsi !== undefined
        ? input.vesselMmsi
        : (prev?.vesselMmsi ?? null),
    activeVoyageId:
      input.activeVoyageId ?? prev?.activeVoyageId ?? FLAGSHIP_VOYAGE_ID,
    enabled: input.enabled,
    lastSyncedAt: prev?.lastSyncedAt ?? null,
    lastSyncStatus: prev?.lastSyncStatus ?? null,
    updatedAt: nowIso,
  };
  store.feeds.set(input.provider, record);
  return { config: record, fallback: true };
}

export async function updateTrackerFeedSyncResult(
  provider: TrackerFeedProvider,
  statusText: string,
  syncedAtIso: string | null,
  supabase: SupabaseClient | null
): Promise<void> {
  const nowIso = new Date().toISOString();
  const cleanStatus = redactTrackerSyncStatus(statusText);

  if (supabase) {
    try {
      const updatePayload: Record<string, unknown> = {
        last_sync_status: cleanStatus,
        updated_at: nowIso,
      };
      if (syncedAtIso) {
        updatePayload.last_synced_at = syncedAtIso;
      }
      await supabase
        .from('vessel_tracker_feeds')
        .update(updatePayload)
        .eq('provider', provider);
      return;
    } catch (err) {
      console.warn('Supabase vessel_tracker_feeds sync status update failed:', err);
    }
  }

  const store = getFallbackTrackerStore();
  const existing = store.feeds.get(provider);
  if (existing) {
    store.feeds.set(provider, {
      ...existing,
      lastSyncedAt: syncedAtIso ?? existing.lastSyncedAt,
      lastSyncStatus: cleanStatus,
      updatedAt: nowIso,
    });
  }
}

/**
 * Single-flight + failure-cooldown coordinator for non-blocking passive feed refresh.
 * Updates lastAttemptAt on BOTH success and error with a configurable cooldown (default 5 min)
 * so concurrent public GET /api/tracker/live traffic never stamps or amplifies upstream outages.
 */
export function triggerSingleFlightPassiveSync(
  key: string,
  task: () => Promise<void>,
  options: { cooldownMs?: number; nowMs?: number } = {}
): { started: boolean; promise: Promise<void> | null } {
  const store = getFallbackTrackerStore();
  const cooldownMs = options.cooldownMs ?? 5 * 60 * 1000;
  const nowMs = options.nowMs ?? Date.now();

  const existingInFlight = store.passiveSyncInFlight.get(key);
  if (existingInFlight) {
    return { started: false, promise: existingInFlight };
  }

  const lastAttempt = store.passiveSyncLastAttemptMs.get(key) ?? 0;
  if (nowMs - lastAttempt < cooldownMs) {
    return { started: false, promise: null };
  }

  // Stamp attempt immediately before firing so concurrent callers observe cooldown/in-flight
  store.passiveSyncLastAttemptMs.set(key, nowMs);

  let runPromise: Promise<void> | undefined;
  runPromise = (async () => {
    await Promise.resolve();
    try {
      await task();
    } catch (err) {
      console.warn(`Passive tracker sync (${key}) failed:`, err);
    } finally {
      store.passiveSyncLastAttemptMs.set(key, Date.now());
      if (store.passiveSyncInFlight.get(key) === runPromise) {
        store.passiveSyncInFlight.delete(key);
      }
    }
  })();

  store.passiveSyncInFlight.set(key, runPromise);
  return { started: true, promise: runPromise };
}

export function getPassiveSyncDebugState(): {
  inFlightKeys: string[];
  cooldownTimestamps: Record<string, number>;
} {
  const store = getFallbackTrackerStore();
  return {
    inFlightKeys: Array.from(store.passiveSyncInFlight.keys()),
    cooldownTimestamps: Object.fromEntries(store.passiveSyncLastAttemptMs),
  };
}

export const TRACKER_FORBIDDEN_PROTO_KEYS = new Set<string>([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'tolocalestring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

export function isForbiddenTrackerProtoKey(key: string): boolean {
  return TRACKER_FORBIDDEN_PROTO_KEYS.has(key.toLowerCase());
}

/**
 * Parses a JSON request body with a strict UTF-8 byte cap (default 64 KB) and
 * rejects any of the 13 forbidden prototype-pollution object keys (case-insensitive)
 * both during JSON.parse reviver traversal and recursive object walk.
 */
export async function parseSafeTrackerJsonBody(
  req: Request,
  maxBytes: number = 64 * 1024
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; message: string }
> {
  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON request payload.' };
  }

  const byteLength = new TextEncoder().encode(rawText).length;
  if (byteLength > maxBytes) {
    return {
      ok: false,
      status: 413,
      message: `Request payload exceeds the ${Math.round(maxBytes / 1024)} KB limit.`,
    };
  }

  if (rawText.trim().length === 0) {
    return { ok: true, data: {} };
  }

  let forbiddenKeyFound = false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (key !== '' && isForbiddenTrackerProtoKey(key)) {
        forbiddenKeyFound = true;
      }
      return value;
    });
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON request payload.' };
  }

  if (forbiddenKeyFound) {
    return {
      ok: false,
      status: 400,
      message: 'Forbidden object key in JSON payload.',
    };
  }

  const stack: unknown[] = [parsed];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object') continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
    } else {
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (isForbiddenTrackerProtoKey(key)) {
          return {
            ok: false,
            status: 400,
            message: 'Forbidden object key in JSON payload.',
          };
        }
        stack.push((current as Record<string, unknown>)[key]);
      }
    }
  }

  return { ok: true, data: parsed };
}

/**
 * Fail-closed Bearer secret verification using SHA-256 + crypto.timingSafeEqual.
 * Rejects unset, blank, or < 16-character secrets.
 */
export function verifyTimingSafeBearerSecret(
  authHeader: string | null | undefined,
  expectedSecret: string | undefined
): boolean {
  if (!authHeader || !expectedSecret) return false;
  const trimmedExpected = expectedSecret.trim();
  if (trimmedExpected.length < 16) return false;

  const prefix = 'Bearer ';
  if (!authHeader.startsWith(prefix)) return false;
  const provided = authHeader.slice(prefix.length).trim();
  if (provided.length < 16) return false;

  const expectedHash = crypto.createHash('sha256').update(trimmedExpected).digest();
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  return crypto.timingSafeEqual(expectedHash, providedHash);
}

/**
 * Maps vessel_positions.source to voyage_dispatches.source CHECK enum values.
 */
export function mapTrackerSourceToDispatchSource(
  source: TrackerSource
): 'Captain Desk' | 'Starlink Maritime' | 'Garmin inReach' | 'PredictWind GPS' {
  switch (source) {
    case 'starlink-webhook':
      return 'Starlink Maritime';
    case 'garmin-inreach':
      return 'Garmin inReach';
    case 'predictwind':
      return 'PredictWind GPS';
    case 'ais':
    case 'skipper-checkin':
    default:
      return 'Captain Desk';
  }
}

/**
 * Clamps barometer_hpa to voyage_dispatches CHECK range [940, 1060] and rounds to integer.
 */
export function clampDispatchBarometerHpa(value: number | null | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 1016;
  }
  const clamped = Math.max(940, Math.min(1060, value));
  return Math.round(clamped);
}

export interface ProviderSyncOutcome {
  provider: TrackerFeedProvider;
  status: 'synced' | 'skipped' | 'error';
  insertedCount: number;
  deduplicatedCount: number;
  message: string;
}

export async function syncConfiguredTrackerFeeds(options: {
  supabase: SupabaseClient | null;
  provider?: TrackerFeedProvider;
  fetchImpl?: typeof fetch;
}): Promise<{
  results: ProviderSyncOutcome[];
  totalInserted: number;
  totalDeduplicated: number;
  syncedAt: string;
}> {
  const { fetchExternalTrackerFeed } = await import('@/lib/tracker-feed-parser');
  const { configs } = await getTrackerFeedConfigs(options.supabase);
  const nowIso = new Date().toISOString();

  const targetConfigs = configs.filter((cfg) => {
    if (options.provider && cfg.provider !== options.provider) return false;
    return cfg.enabled && Boolean(cfg.feedUrl);
  });

  const results: ProviderSyncOutcome[] = [];
  let totalInserted = 0;
  let totalDeduplicated = 0;

  for (const cfg of targetConfigs) {
    if (!cfg.feedUrl) {
      results.push({
        provider: cfg.provider,
        status: 'skipped',
        insertedCount: 0,
        deduplicatedCount: 0,
        message: 'No feed URL configured.',
      });
      continue;
    }

    try {
      const parsedFixes = await fetchExternalTrackerFeed(
        cfg.feedUrl,
        cfg.provider,
        cfg.activeVoyageId,
        options.fetchImpl
      );

      const upsertRes = await upsertExternalVesselPositions(
        parsedFixes.map((f) => ({
          voyageId: f.voyageId,
          recordedAt: f.recordedAt,
          lat: f.lat,
          lon: f.lon,
          sogKts: f.sogKts,
          cogDeg: f.cogDeg,
          twsKts: f.twsKts,
          twdDeg: f.twdDeg,
          barometerHpa: f.barometerHpa,
          vesselStatus: f.vesselStatus,
          source: f.source,
          externalFixId: f.externalFixId,
          locationLabel: f.locationLabel,
          note: f.note,
        })),
        options.supabase
      );

      totalInserted += upsertRes.insertedCount;
      totalDeduplicated += upsertRes.deduplicatedCount;

      const summary = `Synced ${upsertRes.insertedCount} new fix(es), ${upsertRes.deduplicatedCount} duplicate(s) skipped.`;
      await updateTrackerFeedSyncResult(
        cfg.provider,
        summary,
        nowIso,
        options.supabase
      );

      results.push({
        provider: cfg.provider,
        status: 'synced',
        insertedCount: upsertRes.insertedCount,
        deduplicatedCount: upsertRes.deduplicatedCount,
        message: summary,
      });
    } catch (err) {
      const rawErrMsg =
        err instanceof Error ? err.message : 'External feed sync failed.';
      const scrubbedErrMsg = scrubConfiguredFeedSecrets(
        rawErrMsg,
        cfg.feedUrl,
        cfg.vesselMmsi
      );
      const safeErrMsg =
        redactTrackerSyncStatus(scrubbedErrMsg) || 'External feed sync failed.';
      await updateTrackerFeedSyncResult(
        cfg.provider,
        `error: ${safeErrMsg}`,
        null,
        options.supabase
      );
      results.push({
        provider: cfg.provider,
        status: 'error',
        insertedCount: 0,
        deduplicatedCount: 0,
        message: safeErrMsg,
      });
    }
  }

  return {
    results,
    totalInserted,
    totalDeduplicated,
    syncedAt: nowIso,
  };
}

