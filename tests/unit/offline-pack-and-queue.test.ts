import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import manifest from '@/app/manifest';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import {
  VOYAGE_A2_SCENARIO,
  VOYAGE_C1_SCENARIO,
} from '@/data/network/voyage-presets';
import { MANDATORY_GPX_DISCLAIMER } from '@/lib/nautical-gpx';
import {
  buildVoyageOfflineFieldPack,
  clearAllOfflineFieldPacks,
  deleteOfflineFieldPack,
  findOfflineFieldPackByVoyageId,
  formatPackSizeKb,
  getOfflineFieldPack,
  listOfflineFieldPacks,
  parseOfflinePackJson,
  saveOfflineFieldPack,
  serializeOfflinePackJson,
  type VoyageOfflineFieldPack,
} from '@/lib/offline-pack';
import {
  clearOfflineQueue,
  enqueueOfflineMutation,
  isNetworkFailureError,
  listOfflineQueueItems,
  removeOfflineQueueItem,
  replayOfflineQueue,
  retryAllAuthRequiredQueueItems,
  retryOfflineQueueItem,
  type OfflineQueueItem,
} from '@/lib/offline-queue';
import {
  createMemoryOfflineStore,
  getUtf8ByteSize,
  sanitizeOfflineValue,
} from '@/lib/offline-storage';

const rootDir = process.cwd();
const EMOJI_OR_DINGBAT_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe('Phase 1: PWA Manifest & Guardrailed Service Worker Static Invariants', () => {
  it('enhances src/app/manifest.ts while preserving Blue Dot locked fields and adds cockpit shortcuts', () => {
    const webManifest = manifest();
    expect(webManifest.id).toBe('/');
    expect(webManifest.scope).toBe('/');
    expect(webManifest.short_name).toBe('Blue Dot');
    expect(webManifest.theme_color).toBe('#09384E');
    expect(webManifest.background_color).toBe('#F2F4E7');
    expect(webManifest.orientation).toBe('any');
    expect(webManifest.categories).toEqual(
      expect.arrayContaining(['navigation', 'travel', 'weather'])
    );
    expect(webManifest.icons?.length).toBeGreaterThanOrEqual(3);
    expect(
      webManifest.icons?.some(
        (icon) => icon.sizes === '512x512' && icon.purpose === 'any'
      )
    ).toBe(true);
    expect(webManifest.shortcuts?.map((s) => s.url)).toEqual([
      '/voyages',
      '/voyages/dossier',
      '/logbook',
    ]);

    // Must never create conflicting public/manifest.webmanifest
    expect(
      fs.existsSync(path.join(rootDir, 'public/manifest.webmanifest'))
    ).toBe(false);
  });

  it('enforces strict GET-only, same-origin-only, zero-/api/ interception, and zero console.error in public/sw.js and sw-register.ts', () => {
    const swPath = path.join(rootDir, 'public/sw.js');
    expect(fs.existsSync(swPath)).toBe(true);
    const swSource = fs.readFileSync(swPath, 'utf8');

    expect(swSource).toContain("event.request.method !== 'GET'");
    expect(swSource).toContain('url.origin !== self.location.origin');
    expect(swSource).toContain("url.pathname.startsWith('/api/')");
    expect(swSource).toContain('Promise.allSettled');
    expect(swSource).toContain('CACHE_OFFLINE_URLS');
    expect(swSource).toContain('CLEAR_OFFLINE_CACHES');
    expect(swSource).not.toContain('console.error');
    expect(EMOJI_OR_DINGBAT_REGEX.test(swSource)).toBe(false);

    const registerSource = fs.readFileSync(
      path.join(rootDir, 'src/lib/sw-register.ts'),
      'utf8'
    );
    expect(registerSource).not.toContain('console.error');
    expect(EMOJI_OR_DINGBAT_REGEX.test(registerSource)).toBe(false);
  });
});

describe('Phase 1: Offline Storage Adapter & Prototype-Pollution Guard', () => {
  it('supports put/get/getAll/delete/clear and blocks forbidden prototype keys', async () => {
    const store = createMemoryOfflineStore<{ name: string; nested?: Record<string, unknown> }>();

    await store.put('__proto__', { name: 'bad' });
    expect(await store.get('__proto__')).toBeNull();

    const polluted = JSON.parse('{"name":"clean","__proto__":{"polluted":true},"nested":{"constructor":"bad","ok":1}}');
    const sanitized = sanitizeOfflineValue(polluted) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sanitized, '__proto__')).toBe(false);
    expect(
      Object.prototype.hasOwnProperty.call(
        sanitized.nested as Record<string, unknown>,
        'constructor'
      )
    ).toBe(false);

    await store.put('item-1', { name: 'Seaway Pack' });
    expect(await store.get('item-1')).toEqual({ name: 'Seaway Pack' });
    expect(await store.getAll()).toHaveLength(1);

    await store.delete('item-1');
    expect(await store.get('item-1')).toBeNull();

    await store.put('item-2', { name: 'Flagship Pack' });
    await store.clear();
    expect(await store.getAll()).toHaveLength(0);
    expect(getUtf8ByteSize('S/V Sur La Mer — 9,350 NM')).toBeGreaterThan(20);
  });
});

describe('Phase 1: Voyage Offline Field Pack Builder & CRUD', () => {
  it('builds complete self-contained Field Packs across curated presets with dossiers, briefings, playbooks, lock tables, watch bill, readiness, schematic, and GPX', () => {
    const scenarios = [
      FLAGSHIP_VOYAGE_SCENARIO,
      VOYAGE_A2_SCENARIO,
      VOYAGE_C1_SCENARIO,
    ];

    for (const scenario of scenarios) {
      const pack = buildVoyageOfflineFieldPack({
        scenario,
        vesselKey: 'sur-la-mer',
        savedAtIso: '2026-12-27T20:00:00.000Z',
      });

      expect(pack.schemaVersion).toBe(1);
      expect(pack.packId).toContain(scenario.id);
      expect(pack.dossierUrl).toBe(
        `/voyages/dossier?offlinePack=${encodeURIComponent(pack.packId)}`
      );
      expect(pack.sizeBytes).toBeGreaterThan(10_000);
      expect(pack.dossier.weatherAndProvisioning.portDossiers.length).toBeGreaterThan(0);
      expect(pack.dossier.routeSchematic.stops.length).toBeGreaterThan(1);
      expect(pack.dossier.routeSchematic.segments.length).toBeGreaterThan(0);
      expect(pack.dossier.watchBillAndReadiness.checklist.length).toBeGreaterThan(0);
      expect(pack.dossier.watchBillAndReadiness.watchBill.days.length).toBeGreaterThan(0);
      expect(pack.corridorBriefings.length).toBe(scenario.corridorRefs.length);
      expect(pack.playbooks.length).toBeGreaterThanOrEqual(1);
      expect(pack.gpxXml).toContain('<gpx');
      expect(pack.gpxXml).toContain('</gpx>');
      expect(pack.gpxXml).toContain(MANDATORY_GPX_DISCLAIMER);
      expect(pack.gpxFilename).toMatch(/^sur-la-mer-.*\.gpx$/);
      expect(pack.floatPlanText.length).toBeGreaterThan(200);
    }

    // Seaway route specifically includes St. Lawrence lock tables & playbook
    const seawayPack = buildVoyageOfflineFieldPack({
      scenario: VOYAGE_A2_SCENARIO,
      vesselKey: 'sur-la-mer',
    });
    expect(seawayPack.dossier.itinerary.lockTables.length).toBeGreaterThan(0);
    expect(
      seawayPack.playbooks.some((pb) => pb.id === 'st-lawrence-seaway')
    ).toBe(true);
  });

  it('persists, lists newest-first, round-trips JSON safely, and deletes Field Packs via injectable store', async () => {
    const store = createMemoryOfflineStore<VoyageOfflineFieldPack>();

    const olderPack = buildVoyageOfflineFieldPack({
      scenario: FLAGSHIP_VOYAGE_SCENARIO,
      savedAtIso: '2026-12-27T10:00:00.000Z',
    });
    const newerPack = buildVoyageOfflineFieldPack({
      scenario: VOYAGE_A2_SCENARIO,
      savedAtIso: '2026-12-27T18:00:00.000Z',
    });

    await saveOfflineFieldPack(olderPack, store);
    await saveOfflineFieldPack(newerPack, store);

    const listed = await listOfflineFieldPacks(store);
    expect(listed.map((p) => p.packId)).toEqual([
      newerPack.packId,
      olderPack.packId,
    ]);

    const fetched = await getOfflineFieldPack(olderPack.packId, store);
    expect(fetched?.title).toBe(FLAGSHIP_VOYAGE_SCENARIO.title);

    const byVoyage = await findOfflineFieldPackByVoyageId(
      VOYAGE_A2_SCENARIO.id,
      'sur-la-mer',
      store
    );
    expect(byVoyage?.packId).toBe(newerPack.packId);

    const json = serializeOfflinePackJson(newerPack);
    const parsed = parseOfflinePackJson(json);
    expect(parsed?.packId).toBe(newerPack.packId);
    expect(parsed?.corridorBriefings.length).toBe(
      newerPack.corridorBriefings.length
    );
    expect(parseOfflinePackJson('{"__proto__":{"polluted":true}}')).toBeNull();
    expect(formatPackSizeKb(284 * 1024)).toBe('284 KB');

    await deleteOfflineFieldPack(olderPack.packId, store);
    expect(await listOfflineFieldPacks(store)).toHaveLength(1);

    await clearAllOfflineFieldPacks(store);
    expect(await listOfflineFieldPacks(store)).toHaveLength(0);
  });
});

describe('Phase 1: Offline Write Queue (FIFO, Idempotency, Auth Pause, Error Isolation & Single-Flight)', () => {
  it('auto-stamps externalFixId and recordedAt for tracker-checkin and replays strictly FIFO on 2xx', async () => {
    const store = createMemoryOfflineStore<OfflineQueueItem>();

    const first = await enqueueOfflineMutation(
      {
        kind: 'tracker-checkin',
        endpoint: '/api/tracker/positions',
        method: 'POST',
        payload: { voyageId: 'sb-to-amalfi-2027', lat: 34.4, lon: -119.68 },
        label: 'Santa Barbara Departure Fix',
        queuedAtIso: '2026-12-27T12:00:00.000Z',
      },
      store
    );
    const second = await enqueueOfflineMutation(
      {
        kind: 'logbook',
        endpoint: '/api/logbook',
        method: 'POST',
        payload: { title: 'Underway into Santa Barbara Channel' },
        label: 'Channel Log',
        queuedAtIso: '2026-12-27T12:05:00.000Z',
      },
      store
    );
    const third = await enqueueOfflineMutation(
      {
        kind: 'readiness',
        endpoint: '/api/voyages/readiness',
        method: 'PUT',
        payload: {
          action: 'toggle_item',
          voyageId: 'sb-to-amalfi-2027',
          itemId: 'safety:ditch-bag',
          checked: true,
        },
        label: 'Sign off Ditch Bag',
        queuedAtIso: '2026-12-27T12:10:00.000Z',
      },
      store
    );

    expect(first.payload.externalFixId).toBe(
      `offline-checkin:${first.idempotencyKey}`
    );
    expect(first.payload.recordedAt).toBe('2026-12-27T12:00:00.000Z');
    expect((await listOfflineQueueItems(store)).map((i) => i.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);

    const seenEndpoints: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      seenEndpoints.push(String(input));
      return new Response(JSON.stringify({ success: true }), { status: 201 });
    });

    const result = await replayOfflineQueue({
      store,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(seenEndpoints).toEqual([
      '/api/tracker/positions',
      '/api/logbook',
      '/api/voyages/readiness',
    ]);
    expect(result.syncedCount).toBe(3);
    expect(result.remainingCount).toBe(0);
    expect(result.authRequiredCount).toBe(0);
    expect(result.failedCount).toBe(0);
    expect(result.syncedKinds).toEqual([
      'tracker-checkin',
      'logbook',
      'readiness',
    ]);
    expect(await listOfflineQueueItems(store)).toHaveLength(0);
  });

  it('pauses FIFO loop on 401/403 (auth_required) and resumes cleanly after retryAllAuthRequiredQueueItems', async () => {
    const store = createMemoryOfflineStore<OfflineQueueItem>();

    await enqueueOfflineMutation(
      {
        kind: 'logbook',
        endpoint: '/api/logbook',
        method: 'POST',
        payload: { title: 'Auth-gated entry' },
        label: 'Entry 1',
        queuedAtIso: '2026-12-27T13:00:00.000Z',
      },
      store
    );
    await enqueueOfflineMutation(
      {
        kind: 'readiness',
        endpoint: '/api/voyages/readiness',
        method: 'PUT',
        payload: { action: 'toggle_item', voyageId: 'sb-to-amalfi-2027', itemId: 'x', checked: true },
        label: 'Entry 2',
        queuedAtIso: '2026-12-27T13:01:00.000Z',
      },
      store
    );

    const fetch401 = vi.fn(async () =>
      new Response(JSON.stringify({ message: 'Skipper session expired' }), {
        status: 401,
      })
    );

    const paused = await replayOfflineQueue({
      store,
      fetchImpl: fetch401 as unknown as typeof fetch,
    });

    // Stopped immediately on first 401 without hammering the second item
    expect(fetch401).toHaveBeenCalledTimes(1);
    expect(paused.syncedCount).toBe(0);
    expect(paused.authRequiredCount).toBe(1);
    expect(paused.remainingCount).toBe(1);

    const resetCount = await retryAllAuthRequiredQueueItems(store);
    expect(resetCount).toBe(1);

    const fetch200 = vi.fn(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 })
    );
    const resumed = await replayOfflineQueue({
      store,
      fetchImpl: fetch200 as unknown as typeof fetch,
    });
    expect(resumed.syncedCount).toBe(2);
    expect(resumed.remainingCount).toBe(0);
  });

  it('isolates permanent 4xx validation errors without blocking subsequent FIFO items', async () => {
    const store = createMemoryOfflineStore<OfflineQueueItem>();

    const badItem = await enqueueOfflineMutation(
      {
        kind: 'logbook',
        endpoint: '/api/logbook',
        method: 'POST',
        payload: { title: 'Bad' },
        label: 'Invalid Log',
        queuedAtIso: '2026-12-27T14:00:00.000Z',
      },
      store
    );
    await enqueueOfflineMutation(
      {
        kind: 'tracker-checkin',
        endpoint: '/api/tracker/positions',
        method: 'POST',
        payload: { voyageId: 'sb-to-amalfi-2027', lat: 33.9, lon: -119.5 },
        label: 'Valid Position Fix',
        queuedAtIso: '2026-12-27T14:01:00.000Z',
      },
      store
    );

    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/logbook') {
        return new Response(
          JSON.stringify({ message: 'Title must be at least 5 characters' }),
          { status: 422 }
        );
      }
      return new Response(JSON.stringify({ success: true }), { status: 201 });
    });

    const result = await replayOfflineQueue({
      store,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(result.syncedCount).toBe(1);
    expect(result.failedCount).toBe(1);
    expect(result.remainingCount).toBe(0);

    const remaining = await listOfflineQueueItems(store);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(badItem.id);
    expect(remaining[0].status).toBe('failed_permanent');
    expect(remaining[0].httpStatus).toBe(422);

    await retryOfflineQueueItem(badItem.id, store);
    expect((await listOfflineQueueItems(store))[0].status).toBe('pending');

    await removeOfflineQueueItem(badItem.id, store);
    expect(await listOfflineQueueItems(store)).toHaveLength(0);
  });

  it('increments retryCount on 5xx and network TypeError, caps at maxRetries, and enforces single-flight mutex', async () => {
    const store = createMemoryOfflineStore<OfflineQueueItem>();

    await enqueueOfflineMutation(
      {
        kind: 'logbook',
        endpoint: '/api/logbook',
        method: 'POST',
        payload: { title: 'Flaky Starlink Dispatch' },
        label: 'Flaky Dispatch',
        queuedAtIso: '2026-12-27T15:00:00.000Z',
      },
      store
    );

    const failingFetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });

    const r1 = await replayOfflineQueue({
      store,
      fetchImpl: failingFetch as unknown as typeof fetch,
      maxRetries: 2,
    });
    expect(r1.remainingCount).toBe(1);
    expect((await listOfflineQueueItems(store))[0].retryCount).toBe(1);
    expect((await listOfflineQueueItems(store))[0].status).toBe('pending');

    const r2 = await replayOfflineQueue({
      store,
      fetchImpl: failingFetch as unknown as typeof fetch,
      maxRetries: 2,
    });
    expect(r2.failedCount).toBe(1);
    expect((await listOfflineQueueItems(store))[0].status).toBe(
      'failed_permanent'
    );
    await clearOfflineQueue(store);

    // Single-flight mutex verification: two concurrent replays send only ONE POST
    await enqueueOfflineMutation(
      {
        kind: 'logbook',
        endpoint: '/api/logbook',
        method: 'POST',
        payload: { title: 'Exact-once Dispatch' },
        label: 'Exact-once',
        queuedAtIso: '2026-12-27T16:00:00.000Z',
      },
      store
    );

    const slowFetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(
            () =>
              resolve(
                new Response(JSON.stringify({ success: true }), { status: 201 })
              ),
            25
          );
        })
    );

    const [a, b] = await Promise.all([
      replayOfflineQueue({
        store,
        fetchImpl: slowFetch as unknown as typeof fetch,
      }),
      replayOfflineQueue({
        store,
        fetchImpl: slowFetch as unknown as typeof fetch,
      }),
    ]);

    expect(slowFetch).toHaveBeenCalledTimes(1);
    expect(a.syncedCount).toBe(1);
    expect(b.syncedCount).toBe(1);
    expect(await listOfflineQueueItems(store)).toHaveLength(0);

    // Error classifier checks
    expect(isNetworkFailureError(new TypeError('Failed to fetch'))).toBe(true);
    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    expect(isNetworkFailureError(abortErr)).toBe(false);
  });
});
