import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { NextRequest } from 'next/server';
import manifest from '@/app/manifest';
import { POST as postLogbook, GET as getLogbook } from '@/app/api/logbook/route';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import {
  VOYAGE_A2_SCENARIO,
  VOYAGE_C1_SCENARIO,
} from '@/data/network/voyage-presets';
import { resetLogbookIdempotencyCacheForTests } from '@/lib/logbook-store';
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
  selectRelevantPlaybooksForScenario,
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
  isForbiddenOfflineKey,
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
    expect(swSource).toContain("pathname === '/api' || pathname.startsWith('/api/')");
    expect(swSource).toContain('isBlockedApiPath(url.pathname)');
    expect(swSource).toContain('Promise.allSettled');
    expect(swSource).toContain('CACHE_OFFLINE_URLS');
    expect(swSource).toContain('CLEAR_OFFLINE_CACHES');
    expect(swSource).not.toContain('console.error');
    expect(EMOJI_OR_DINGBAT_REGEX.test(swSource)).toBe(false);

    const registerSource = fs.readFileSync(
      path.join(rootDir, 'src/lib/sw-register.ts'),
      'utf8'
    );
    expect(registerSource).toContain('SW_MESSAGE_TIMEOUT_MS = 15000');
    expect(registerSource).toContain('channel.port1.close()');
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

describe('Phase 1 Iter 2 Regression Suite: SW Chunk Warming, CacheStorage Guards, Queue Durability, Sanitizer & Idempotency', () => {
  function createSwSandbox(options: {
    fetchImpl: (input: unknown, init?: unknown) => Promise<Response>;
    throwOnCachesOpen?: boolean;
  }) {
    const origin = 'https://sur-la-mer-teal.vercel.app';
    const listeners = new Map<string, (event: Record<string, unknown>) => void>();
    const cacheMap = new Map<string, Map<string, Response>>();

    const normalizeKey = (reqOrUrl: unknown): string => {
      const raw =
        typeof reqOrUrl === 'string'
          ? reqOrUrl
          : typeof reqOrUrl === 'object' && reqOrUrl && 'url' in reqOrUrl
            ? String((reqOrUrl as { url: string }).url)
            : String(reqOrUrl);
      const parsed = new URL(raw, origin);
      return `${parsed.pathname}${parsed.search}`;
    };

    const cachesMock = {
      async open(name: string) {
        if (options.throwOnCachesOpen) {
          throw new DOMException('CacheStorage unavailable', 'SecurityError');
        }
        if (!cacheMap.has(name)) {
          cacheMap.set(name, new Map());
        }
        const entries = cacheMap.get(name)!;
        return {
          async put(reqOrUrl: unknown, res: Response) {
            entries.set(normalizeKey(reqOrUrl), res);
          },
          async match(reqOrUrl: unknown) {
            return entries.get(normalizeKey(reqOrUrl));
          },
        };
      },
      async keys() {
        return Array.from(cacheMap.keys());
      },
      async delete(name: string) {
        return cacheMap.delete(name);
      },
    };

    const swGlobal: Record<string, unknown> = {
      location: { origin },
      URL,
      Response,
      Headers,
      Set,
      Map,
      Array,
      Promise,
      caches: cachesMock,
      fetch: options.fetchImpl,
      skipWaiting: vi.fn(async () => {}),
      clients: { claim: vi.fn(async () => {}) },
      addEventListener: (
        type: string,
        handler: (event: Record<string, unknown>) => void
      ) => {
        listeners.set(type, handler);
      },
    };
    swGlobal.self = swGlobal;

    const swSource = fs.readFileSync(
      path.join(rootDir, 'public/sw.js'),
      'utf8'
    );
    vm.runInNewContext(swSource, swGlobal, { filename: 'public/sw.js' });

    return { origin, listeners, cacheMap };
  }

  it('1. warms HTML-referenced /_next/static/* chunks into PACK_CACHE, caps CACHE_OFFLINE_URLS at 24, blocks bare /api, and survives SecurityError on caches.open()', async () => {
    const fetchedPaths: string[] = [];
    const makeBasicResponse = (
      body: string,
      contentType: string,
      status = 200
    ): Response => {
      const res = new Response(body, {
        status,
        headers: { 'Content-Type': contentType },
      });
      Object.defineProperty(res, 'type', { value: 'basic', configurable: true });
      const origClone = res.clone.bind(res);
      res.clone = () => {
        const cloned = origClone();
        Object.defineProperty(cloned, 'type', {
          value: 'basic',
          configurable: true,
        });
        return cloned;
      };
      return res;
    };

    const { origin, listeners, cacheMap } = createSwSandbox({
      fetchImpl: async (input: unknown) => {
        const key = String(input);
        fetchedPaths.push(key);
        if (key === '/voyages/dossier') {
          return makeBasicResponse(
            '<!doctype html><html><head><link rel="stylesheet" href="/_next/static/css/app-123.css"/><link rel="preload" href="/_next/static/media/font-abc.woff2"/></head><body><script src="/_next/static/chunks/6572-test.js"></script><script>self.__next_f.push([1,"/_next/static/chunks/app/voyages/dossier/page-test.js"])</script></body></html>',
            'text/html; charset=utf-8'
          );
        }
        return makeBasicResponse(`/* asset ${key} */`, 'application/javascript');
      },
    });

    const messageHandler = listeners.get('message');
    expect(messageHandler).toBeDefined();

    // Send 30 routes + malicious/bare /api URLs — should block bare /api and cap valid routes at 24
    const thirtyRoutes = Array.from({ length: 30 }, (_, i) => `/route-${i}`);
    const payloadUrls = [
      '/api',
      '/api?secret=1',
      '/api/crew/members',
      'https://evil.example/steal',
      '/voyages/dossier',
      ...thirtyRoutes,
    ];

    const replyMessages: unknown[] = [];
    const waitPromises: Promise<unknown>[] = [];
    messageHandler!({
      data: { type: 'CACHE_OFFLINE_URLS', urls: payloadUrls },
      ports: [{ postMessage: (msg: unknown) => replyMessages.push(msg) }],
      waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
    });
    await Promise.all(waitPromises);

    expect(fetchedPaths).not.toContain('/api');
    expect(fetchedPaths).not.toContain('/api?secret=1');
    expect(fetchedPaths).not.toContain('/api/crew/members');

    const reply = replyMessages[0] as {
      ok: boolean;
      cachedCount: number;
      cachedAssetsCount: number;
      failedUrls: string[];
    };
    expect(reply.ok).toBe(true);
    expect(reply.cachedCount).toBe(24);
    expect(reply.cachedAssetsCount).toBe(4);
    expect(reply.failedUrls).toEqual([]);

    const packCache = cacheMap.get('slm-offline-packs-v1');
    expect(packCache?.has('/voyages/dossier')).toBe(true);
    expect(packCache?.has('/_next/static/css/app-123.css')).toBe(true);
    expect(packCache?.has('/_next/static/media/font-abc.woff2')).toBe(true);
    expect(packCache?.has('/_next/static/chunks/6572-test.js')).toBe(true);
    expect(
      packCache?.has('/_next/static/chunks/app/voyages/dossier/page-test.js')
    ).toBe(true);

    // Verify bare /api fetch is NOT intercepted
    const fetchHandler = listeners.get('fetch');
    expect(fetchHandler).toBeDefined();
    let apiIntercepted = false;
    fetchHandler!({
      request: { method: 'GET', mode: 'navigate', url: `${origin}/api?x=1` },
      respondWith: () => {
        apiIntercepted = true;
      },
    });
    expect(apiIntercepted).toBe(false);

    // Verify caches.open() throwing SecurityError NEVER breaks online navigation OR offline 503 fallback
    let shouldFailNetwork = false;
    const restrictedSandbox = createSwSandbox({
      throwOnCachesOpen: true,
      fetchImpl: async () => {
        if (shouldFailNetwork) {
          throw new TypeError('Failed to fetch');
        }
        return makeBasicResponse('<html>Online Page OK</html>', 'text/html');
      },
    });
    const restrictedFetch = restrictedSandbox.listeners.get('fetch')!;

    let onlinePromise: Promise<Response> | null = null;
    restrictedFetch({
      request: { method: 'GET', mode: 'navigate', url: `${origin}/voyages` },
      respondWith: (p: Promise<Response>) => {
        onlinePromise = p;
      },
    });
    const onlineRes = await onlinePromise!;
    expect(onlineRes.status).toBe(200);
    expect(await onlineRes.text()).toContain('Online Page OK');

    shouldFailNetwork = true;
    let offlinePromise: Promise<Response> | null = null;
    restrictedFetch({
      request: { method: 'GET', mode: 'navigate', url: `${origin}/voyages` },
      respondWith: (p: Promise<Response>) => {
        offlinePromise = p;
      },
    });
    const offlineRes = await offlinePromise!;
    expect(offlineRes.status).toBe(503);
    expect(await offlineRes.text()).toContain('Starlink-Down Mode');
  });

  it('2. preserves strict monotonic FIFO ordering [0..11] across 12 rapid identical-timestamp enqueues', async () => {
    const store = createMemoryOfflineStore<OfflineQueueItem>();
    const sameTs = '2026-12-27T12:00:00.000Z';

    for (let i = 0; i < 12; i += 1) {
      await enqueueOfflineMutation(
        {
          kind: 'readiness',
          endpoint: '/api/voyages/readiness',
          method: 'PUT',
          payload: { index: i },
          label: `Rapid mutation ${i}`,
          queuedAtIso: sameTs,
        },
        store
      );
    }

    const listed = await listOfflineQueueItems(store);
    expect(listed.map((item) => item.payload.index)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);

    const replayedOrder: number[] = [];
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body ?? '{}')) as { index: number };
      replayedOrder.push(parsed.index);
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    });

    const result = await replayOfflineQueue({
      store,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(result.syncedCount).toBe(12);
    expect(replayedOrder).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('3. reclaims stranded syncing items, isolates invalid non-/api/ endpoints and 405/410/415 errors, and drains mid-flight enqueues', async () => {
    const store = createMemoryOfflineStore<OfflineQueueItem>();

    // Seed a stranded 'syncing' item (e.g., tab crashed 2 minutes ago)
    const staleSyncItem: OfflineQueueItem = {
      id: 'oq-stale-syncing-000001',
      sequence: 1,
      idempotencyKey: 'logbook-stale-key-0001',
      kind: 'logbook',
      endpoint: '/api/logbook',
      method: 'POST',
      payload: { title: 'Interrupted dispatch' },
      label: 'Interrupted dispatch',
      queuedAtIso: '2026-12-27T11:00:00.000Z',
      status: 'syncing',
      retryCount: 0,
      lastAttemptIso: new Date(Date.now() - 120_000).toISOString(),
    };
    await store.put(staleSyncItem.id, staleSyncItem);

    // Seed a fresh 'syncing' item to verify manual staleSyncTimeoutMs: 0 reclaims it too
    const freshSyncItem: OfflineQueueItem = {
      id: 'oq-fresh-syncing-000002',
      sequence: 2,
      idempotencyKey: 'logbook-fresh-key-0002',
      kind: 'logbook',
      endpoint: '/api/logbook',
      method: 'POST',
      payload: { title: 'Recent reload dispatch' },
      label: 'Recent reload dispatch',
      queuedAtIso: '2026-12-27T11:01:00.000Z',
      status: 'syncing',
      retryCount: 0,
      lastAttemptIso: new Date().toISOString(),
    };
    await store.put(freshSyncItem.id, freshSyncItem);

    // Seed a tampered non-/api/ endpoint item (must be blocked permanently without calling fetch)
    const badEndpointItem: OfflineQueueItem = {
      id: 'oq-bad-endpoint-000003',
      sequence: 3,
      idempotencyKey: 'bad-endpoint-key-0003',
      kind: 'logbook',
      endpoint: 'https://evil.example/exfil',
      method: 'POST',
      payload: { title: 'Exfil attempt' },
      label: 'Bad endpoint',
      queuedAtIso: '2026-12-27T11:02:00.000Z',
      status: 'pending',
      retryCount: 0,
    };
    await store.put(badEndpointItem.id, badEndpointItem);

    let midFlightQueued = false;
    const dispatchedIds: string[] = [];
    const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const key =
        init?.headers &&
        typeof init.headers === 'object' &&
        'X-Offline-Idempotency-Key' in init.headers
          ? String(
              (init.headers as Record<string, string>)['X-Offline-Idempotency-Key']
            )
          : String(url);
      dispatchedIds.push(key);
      if (!midFlightQueued) {
        midFlightQueued = true;
        await enqueueOfflineMutation(
          {
            kind: 'readiness',
            endpoint: '/api/voyages/readiness',
            method: 'PUT',
            payload: { action: 'toggle_item', itemId: 'mid-flight', checked: true },
            label: 'Mid-flight enqueue',
            idempotencyKey: 'readiness-mid-flight-0004',
            queuedAtIso: '2026-12-27T11:03:00.000Z',
          },
          store
        );
      }
      return new Response(JSON.stringify({ success: true }), { status: 201 });
    });

    // Default staleSyncTimeoutMs (30s) reclaims staleSyncItem & skips freshSyncItem
    const firstPass = await replayOfflineQueue({
      store,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(dispatchedIds).toContain('logbook-stale-key-0001');
    expect(dispatchedIds).toContain('readiness-mid-flight-0004');
    expect(dispatchedIds).not.toContain('logbook-fresh-key-0002');
    expect(dispatchedIds).not.toContain('bad-endpoint-key-0003');
    expect(firstPass.syncedCount).toBe(2);
    expect(firstPass.failedCount).toBe(1);
    expect(firstPass.remainingCount).toBe(1);

    // Manual "Sync Now" (staleSyncTimeoutMs: 0) reclaims freshSyncItem immediately
    const manualPass = await replayOfflineQueue({
      store,
      fetchImpl: fetchMock as unknown as typeof fetch,
      staleSyncTimeoutMs: 0,
    });
    expect(manualPass.syncedCount).toBe(1);
    expect(manualPass.remainingCount).toBe(0);
    expect(dispatchedIds).toContain('logbook-fresh-key-0002');

    // Verify 405 / 410 / 415 are isolated as permanent client errors
    await clearOfflineQueue(store);
    for (const status of [405, 410, 415]) {
      await enqueueOfflineMutation(
        {
          kind: 'logbook',
          endpoint: `/api/logbook?status=${status}`,
          method: 'POST',
          payload: { status },
          label: `Status ${status}`,
        },
        store
      );
    }
    const permRes = await replayOfflineQueue({
      store,
      fetchImpl: vi.fn(async (url: RequestInfo | URL) => {
        const match = String(url).match(/status=(\d+)/);
        const code = match ? Number(match[1]) : 400;
        return new Response(JSON.stringify({ message: `HTTP ${code}` }), {
          status: code,
        });
      }) as unknown as typeof fetch,
    });
    expect(permRes.failedCount).toBe(3);
    expect(permRes.remainingCount).toBe(0);
  });

  it('4. sanitizeOfflineValue preserves Date instances, survives circular references, and blocks all 13 prototype/magic keys case-insensitively', () => {
    const when = new Date('2026-12-27T18:30:00.000Z');
    const shared = { tag: 'shared-leaf' };
    const cyclic: Record<string, unknown> = {
      createdAt: when,
      a: shared,
      b: shared,
      safe: 'keep-me',
      toString: 'evil',
      ToString: 'evil-upper',
      valueOf: 'evil',
      hasOwnProperty: 'evil',
      isPrototypeOf: 'evil',
      propertyIsEnumerable: 'evil',
      toLocaleString: 'evil',
      __defineGetter__: 'evil',
      __defineSetter__: 'evil',
      __lookupGetter__: 'evil',
      __lookupSetter__: 'evil',
      CONSTRUCTOR: 'evil',
      Prototype: 'evil',
    };
    cyclic.self = cyclic;
    cyclic.arr = [1, cyclic, when];

    const sanitized = sanitizeOfflineValue(cyclic);
    expect(sanitized.createdAt).toBeInstanceOf(Date);
    expect((sanitized.createdAt as Date).toISOString()).toBe(
      '2026-12-27T18:30:00.000Z'
    );
    expect(sanitized.createdAt).not.toBe(when);
    expect(sanitized.safe).toBe('keep-me');
    // Shared non-cyclic DAG references are preserved cleanly
    expect(sanitized.a).toEqual({ tag: 'shared-leaf' });
    expect(sanitized.b).toEqual({ tag: 'shared-leaf' });
    // Cyclic back-edge skipped without RangeError
    expect(Object.prototype.hasOwnProperty.call(sanitized, 'self')).toBe(false);
    expect(Array.isArray(sanitized.arr)).toBe(true);
    expect((sanitized.arr as unknown[])[0]).toBe(1);
    expect((sanitized.arr as unknown[])[1]).toBeUndefined();
    expect((sanitized.arr as unknown[])[2]).toBeInstanceOf(Date);

    // String coercion must not throw TypeError (toString/valueOf were stripped)
    expect(String(sanitized)).toBe('[object Object]');

    const all13Keys = [
      '__proto__',
      'constructor',
      'prototype',
      'toString',
      'valueOf',
      'hasOwnProperty',
      'isPrototypeOf',
      'propertyIsEnumerable',
      'toLocaleString',
      '__defineGetter__',
      '__defineSetter__',
      '__lookupGetter__',
      '__lookupSetter__',
    ];
    for (const forbidden of all13Keys) {
      expect(isForbiddenOfflineKey(forbidden)).toBe(true);
      expect(isForbiddenOfflineKey(forbidden.toUpperCase())).toBe(true);
      expect(Object.prototype.hasOwnProperty.call(sanitized, forbidden)).toBe(
        false
      );
    }
  });

  it('5. parseOfflinePackJson rejects empty/forbidden packId, primitive scenario/dossier, missing arrays, and unsafe dossierUrl', () => {
    const validPack = buildVoyageOfflineFieldPack({
      scenario: VOYAGE_A2_SCENARIO,
      savedAtIso: '2026-12-27T20:00:00.000Z',
    });

    expect(parseOfflinePackJson(serializeOfflinePackJson(validPack))).not.toBeNull();

    // Empty / whitespace packId
    expect(
      parseOfflinePackJson(JSON.stringify({ ...validPack, packId: '   ' }))
    ).toBeNull();
    // Forbidden packId value (__proto__)
    expect(
      parseOfflinePackJson(JSON.stringify({ ...validPack, packId: '__proto__' }))
    ).toBeNull();
    // Empty voyageId
    expect(
      parseOfflinePackJson(JSON.stringify({ ...validPack, voyageId: '' }))
    ).toBeNull();
    // Primitive scenario / dossier
    expect(
      parseOfflinePackJson(
        JSON.stringify({ ...validPack, scenario: 'not-an-object', dossier: true })
      )
    ).toBeNull();
    // Missing required arrays
    expect(
      parseOfflinePackJson(
        JSON.stringify({ ...validPack, corridorBriefings: null })
      )
    ).toBeNull();
    expect(
      parseOfflinePackJson(
        JSON.stringify({ ...validPack, playbooks: 'invalid' })
      )
    ).toBeNull();
    expect(
      parseOfflinePackJson(
        JSON.stringify({ ...validPack, customAnchorages: {} })
      )
    ).toBeNull();
    // Unsafe javascript: and cross-origin dossierUrl
    expect(
      parseOfflinePackJson(
        JSON.stringify({ ...validPack, dossierUrl: 'javascript:alert(1)' })
      )
    ).toBeNull();
    expect(
      parseOfflinePackJson(
        JSON.stringify({
          ...validPack,
          dossierUrl: 'https://evil.example/voyages/dossier',
        })
      )
    ).toBeNull();
    expect(
      parseOfflinePackJson(
        JSON.stringify({ ...validPack, dossierUrl: '//evil.example/voyages/dossier' })
      )
    ).toBeNull();
  });

  it('6. selectRelevantPlaybooksForScenario matches Flagship sb-to-amalfi-2027 without unrelated st-lawrence-seaway', () => {
    const flagshipPlaybooks = selectRelevantPlaybooksForScenario(
      FLAGSHIP_VOYAGE_SCENARIO
    );
    const flagshipIds = flagshipPlaybooks.map((pb) => pb.id);
    expect(flagshipIds.length).toBeGreaterThanOrEqual(1);
    expect(flagshipIds).not.toContain('st-lawrence-seaway');
    expect(flagshipIds).toContain('caribbean-hurricane-hole-arc');
    expect(flagshipIds).toContain('eastern-med-meltemi-adriatic');

    const seawayPlaybooks = selectRelevantPlaybooksForScenario(VOYAGE_A2_SCENARIO);
    expect(seawayPlaybooks.map((pb) => pb.id)).toContain('st-lawrence-seaway');
  });

  it('7. POST /api/logbook deduplicates retries and concurrent requests sharing X-Offline-Idempotency-Key', async () => {
    resetLogbookIdempotencyCacheForTests();
    const idempotencyKey = `logbook-dedupe-test-${Date.now()}`;
    const bodyPayload = {
      title: 'Offshore Watch Idempotency Test Entry',
      author: 'Kevin Brown',
      role: 'Co-Skipper • S/V Sur La Mer',
      category: 'passage-log',
      source: 'Starlink Maritime',
      portSlug: 'santa-barbara',
      locationLabel: 'Santa Barbara Channel',
      formattedCoords: '34°24.4′N, 119°41.3′W',
      cumulativeNM: 120,
      windTelemetry: 'WNW 18 kts',
      seaState: '4 ft swell',
      barometerHpa: 1016,
      summary: 'Testing offline logbook replay idempotency deduplication.',
      body: 'Full body text confirming duplicate offline retries never publish duplicate Captain Logbook entries.',
    };

    const makeReq = () =>
      new NextRequest('http://127.0.0.1:3000/api/logbook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Offline-Idempotency-Key': idempotencyKey,
          'x-forwarded-for': '198.51.100.42',
        },
        body: JSON.stringify(bodyPayload),
      });

    const firstRes = await postLogbook(makeReq());
    expect(firstRes.status).toBe(201);
    const firstData = (await firstRes.json()) as {
      success: boolean;
      deduplicated?: boolean;
      dispatch?: { id: string; title: string };
    };
    expect(firstData.success).toBe(true);
    expect(firstData.deduplicated).toBeUndefined();
    expect(firstData.dispatch?.id).toBeTruthy();

    // Sequential retry with same X-Offline-Idempotency-Key must deduplicate cleanly
    const secondRes = await postLogbook(makeReq());
    expect(secondRes.status).toBe(200);
    const secondData = (await secondRes.json()) as {
      success: boolean;
      deduplicated?: boolean;
      dispatch?: { id: string; title: string };
    };
    expect(secondData.success).toBe(true);
    expect(secondData.deduplicated).toBe(true);
    expect(secondData.dispatch?.id).toBe(firstData.dispatch?.id);

    // Feed must contain only ONE entry with this dispatch ID
    const listRes = await getLogbook();
    const listData = (await listRes.json()) as {
      dispatches: Array<{ id: string }>;
    };
    const matchingEntries = listData.dispatches.filter(
      (d) => d.id === firstData.dispatch?.id
    );
    expect(matchingEntries).toHaveLength(1);
  });
});
