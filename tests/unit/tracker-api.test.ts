import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import { GET as logbookGET, POST as logbookPOST } from '@/app/api/logbook/route';
import { GET as trackerLiveGET } from '@/app/api/tracker/live/route';
import { POST as trackerPositionsPOST } from '@/app/api/tracker/positions/route';
import {
  GET as trackerSyncGET,
  PATCH as trackerSyncPATCH,
  POST as trackerSyncPOST,
} from '@/app/api/tracker/sync/route';
import { resetFallbackPlannerStore } from '@/lib/planner-store';
import {
  getPassiveSyncDebugState,
  redactTrackerSyncStatus,
  resetFallbackTrackerStoreForTests,
  sanitizeFeedConfigForPublic,
  TRACKER_FORBIDDEN_PROTO_KEYS,
  triggerSingleFlightPassiveSync,
  updateTrackerFeedSyncResult,
  upsertTrackerFeedConfig,
} from '@/lib/tracker-store';
import type { SupabaseClient } from '@supabase/supabase-js';

const ORIGINAL_FETCH = global.fetch;
const ORIGINAL_WEBHOOK_SECRET = process.env.TRACKER_WEBHOOK_SECRET;
const ORIGINAL_CRON_SECRET = process.env.CRON_SECRET;

function makeReq(
  url: string,
  opts: {
    method?: string;
    body?: unknown;
    rawBody?: string;
    cookie?: string;
    auth?: string;
    ip?: string;
  } = {}
): NextRequest {
  const headers = new Headers();
  headers.set('x-forwarded-for', opts.ip ?? '10.66.0.1');
  if (opts.cookie) headers.set('cookie', opts.cookie);
  if (opts.auth) headers.set('authorization', opts.auth);

  const init: {
    method: string;
    headers: Headers;
    body?: string;
  } = {
    method: opts.method ?? 'GET',
    headers,
  };

  if (opts.rawBody !== undefined) {
    headers.set('content-type', 'application/json');
    init.body = opts.rawBody;
  } else if (opts.body !== undefined) {
    headers.set('content-type', 'application/json');
    init.body = JSON.stringify(opts.body);
  }

  return new NextRequest(`http://localhost:3000${url}`, init);
}

async function signup(handle: string, displayName: string, ip: string): Promise<string> {
  const res = await signupPOST(
    makeReq('/api/crew/signup', {
      method: 'POST',
      ip,
      body: {
        handle,
        displayName,
        password: 'BlueDot2027!Password',
        inviteCode: 'bluedot27',
      },
    })
  );
  expect(res.status).toBe(201);
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(/slm_crew_session=([^;]+)/);
  expect(match).not.toBeNull();
  return `slm_crew_session=${match![1]}`;
}

describe('Live Boat Tracker API Routes (/api/tracker/live, /positions, /sync)', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    resetFallbackTrackerStoreForTests();
    globalThis.__surLaMerLogbookStore = [];
    if (globalThis.__surLaMerRateLimits instanceof Map) {
      globalThis.__surLaMerRateLimits.clear();
    }
    global.fetch = ORIGINAL_FETCH;
    delete process.env.TRACKER_WEBHOOK_SECRET;
    delete process.env.CRON_SECRET;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    global.fetch = ORIGINAL_FETCH;
    if (ORIGINAL_WEBHOOK_SECRET === undefined) {
      delete process.env.TRACKER_WEBHOOK_SECRET;
    } else {
      process.env.TRACKER_WEBHOOK_SECRET = ORIGINAL_WEBHOOK_SECRET;
    }
    if (ORIGINAL_CRON_SECRET === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = ORIGINAL_CRON_SECRET;
    }
  });

  it('returns 400 on invalid ?voyageId= and 200 pre-departure baseline on GET /api/tracker/live', async () => {
    const badRes = await trackerLiveGET(
      makeReq('/api/tracker/live?voyageId=__proto__')
    );
    expect(badRes.status).toBe(400);

    const badRes2 = await trackerLiveGET(
      makeReq('/api/tracker/live?voyageId=../etc/passwd')
    );
    expect(badRes2.status).toBe(400);

    const okRes = await trackerLiveGET(makeReq('/api/tracker/live'));
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toContain('s-maxage=60');
    const json = await okRes.json();
    expect(json.success).toBe(true);
    expect(json.freshness).toBe('pre-departure');
    expect(json.hasUnderwayFixes).toBe(false);
    expect(json.latestPosition).toBeNull();
    expect(json.baselineTelemetry.harborLabel).toContain('Santa Barbara');
  });

  it('enforces auth matrix on POST /api/tracker/positions (401 guest, 403 non-skipper, 201 skipper, 201 valid bearer, 401 short/unset/wrong bearer)', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.1.1');
    const sarahCookie = await signup('sarah', 'Sarah Crew', '10.66.1.2');

    const fixPayload = {
      voyageId: 'sb-to-amalfi-2027',
      lat: 33.95,
      lon: -119.55,
      sogKts: 7.2,
      cogDeg: 150,
      vesselStatus: 'underway',
      locationLabel: 'Santa Cruz Island Channel',
    };

    // 401 guest
    const guestRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        body: fixPayload,
        ip: '10.66.2.1',
      })
    );
    expect(guestRes.status).toBe(401);

    // 403 non-skipper crew
    const crewRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: sarahCookie,
        body: fixPayload,
        ip: '10.66.2.2',
      })
    );
    expect(crewRes.status).toBe(403);

    // 401 fail-closed when TRACKER_WEBHOOK_SECRET is unset
    const unsetBearerRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        auth: 'Bearer super-secret-token-123456',
        body: fixPayload,
        ip: '10.66.2.3',
      })
    );
    expect(unsetBearerRes.status).toBe(401);

    // 401 fail-closed when TRACKER_WEBHOOK_SECRET is < 16 chars
    process.env.TRACKER_WEBHOOK_SECRET = 'too-short-123';
    const shortBearerRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        auth: 'Bearer too-short-123',
        body: fixPayload,
        ip: '10.66.2.4',
      })
    );
    expect(shortBearerRes.status).toBe(401);

    // 201 when TRACKER_WEBHOOK_SECRET >= 16 chars and matches
    process.env.TRACKER_WEBHOOK_SECRET = 'valid-starlink-webhook-secret-2027';
    const wrongBearerRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        auth: 'Bearer wrong-starlink-webhook-secret-2027',
        body: fixPayload,
        ip: '10.66.2.5',
      })
    );
    expect(wrongBearerRes.status).toBe(401);

    const validBearerRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        auth: 'Bearer valid-starlink-webhook-secret-2027',
        body: {
          ...fixPayload,
          externalFixId: '   ', // blank/whitespace must normalize to null
        },
        ip: '10.66.2.6',
      })
    );
    expect(validBearerRes.status).toBe(201);
    const validBearerJson = await validBearerRes.json();
    expect(validBearerJson.position.source).toBe('starlink-webhook');
    expect(validBearerJson.position.externalFixId).toBeNull();

    // Second check-in with blank externalFixId must NOT collide with first!
    const skipperRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: {
          ...fixPayload,
          lat: 33.4,
          lon: -119.1,
          externalFixId: '   ',
          barometerHpa: 912.6, // out of voyage_dispatches [940,1060] -> clamps to 940 integer
          publishToLogbook: true,
          source: 'starlink-webhook',
        },
        ip: '10.66.2.7',
      })
    );
    expect(skipperRes.status).toBe(201);
    const skipperJson = await skipperRes.json();
    expect(skipperJson.position.externalFixId).toBeNull();
    expect(skipperJson.dispatch).toBeDefined();
    expect(skipperJson.dispatch.source).toBe('Starlink Maritime');
    expect(skipperJson.dispatch.barometerHpa).toBe(940);
    expect(Number.isInteger(skipperJson.dispatch.barometerHpa)).toBe(true);

    // Linked dispatch also appears in GET /api/logbook (0-arg) and GET /api/tracker/live
    const logRes = await logbookGET();
    const logJson = await logRes.json();
    expect(
      logJson.dispatches.some(
        (d: { id: string }) => d.id === skipperJson.dispatch.id
      )
    ).toBe(true);

    const liveRes = await trackerLiveGET(makeReq('/api/tracker/live'));
    const liveJson = await liveRes.json();
    expect(liveJson.track).toHaveLength(2);
    expect(liveJson.hasUnderwayFixes).toBe(true);
    expect(liveJson.projection).not.toBeNull();
    expect(
      liveJson.dispatches.some(
        (d: { id: string; href: string }) =>
          d.id === skipperJson.dispatch.id &&
          d.href === `/logbook#dispatch-${skipperJson.dispatch.id}`
      )
    ).toBe(true);
  });

  it('locks PATCH /api/tracker/sync strictly to Skipper cookie (rejecting CRON_SECRET, TRACKER_WEBHOOK_SECRET, and non-skippers) and never leaks feed_url/MMSI publicly', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.3.1');
    const sarahCookie = await signup('sarah', 'Sarah Crew', '10.66.3.2');
    process.env.CRON_SECRET = 'super-long-cron-secret-value-2027';
    process.env.TRACKER_WEBHOOK_SECRET = 'super-long-webhook-secret-2027';

    const cfgPayload = {
      provider: 'garmin-inreach',
      feedUrl: 'https://share.garmin.com/Feed/Share/SVSurLaMerPrivateToken',
      activeVoyageId: 'sb-to-amalfi-2027',
      enabled: true,
    };

    // PATCH with CRON_SECRET MUST return 401
    const cronPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        auth: `Bearer ${process.env.CRON_SECRET}`,
        body: cfgPayload,
        ip: '10.66.3.10',
      })
    );
    expect(cronPatch.status).toBe(401);

    // PATCH with TRACKER_WEBHOOK_SECRET MUST return 401
    const webhookPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        auth: `Bearer ${process.env.TRACKER_WEBHOOK_SECRET}`,
        body: cfgPayload,
        ip: '10.66.3.11',
      })
    );
    expect(webhookPatch.status).toBe(401);

    // PATCH with non-skipper cookie MUST return 403
    const nonSkipperPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: sarahCookie,
        body: cfgPayload,
        ip: '10.66.3.12',
      })
    );
    expect(nonSkipperPatch.status).toBe(403);

    // PATCH with SSRF/cross-provider URL returns 400
    const badHostPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          ...cfgPayload,
          feedUrl: 'https://169.254.169.254/latest/meta-data',
        },
        ip: '10.66.3.13',
      })
    );
    expect(badHostPatch.status).toBe(400);

    // PATCH with Skipper cookie succeeds (200)
    const okPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: cfgPayload,
        ip: '10.66.3.14',
      })
    );
    expect(okPatch.status).toBe(200);

    // Also configure AIS MMSI to verify zero leakage on public endpoint
    const aisPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'ais',
          feedUrl: 'https://api.vesselfinder.com/vessels?userkey=secret',
          vesselMmsi: '368123456',
          activeVoyageId: 'sb-to-amalfi-2027',
          enabled: false,
        },
        ip: '10.66.3.15',
      })
    );
    expect(aisPatch.status).toBe(200);

    // Public GET /api/tracker/live MUST NOT leak feedUrl or vesselMmsi anywhere!
    const liveRes = await trackerLiveGET(makeReq('/api/tracker/live'));
    const liveText = await liveRes.text();
    expect(liveText).not.toContain('SVSurLaMerPrivateToken');
    expect(liveText).not.toContain('368123456');
    expect(liveText).not.toContain('feedUrl');
    expect(liveText).not.toContain('vesselMmsi');

    // Skipper GET /api/tracker/sync returns full config; non-skipper gets 403
    const nonSkipperGet = await trackerSyncGET(
      makeReq('/api/tracker/sync', { cookie: sarahCookie })
    );
    expect(nonSkipperGet.status).toBe(403);
    const skipperGet = await trackerSyncGET(
      makeReq('/api/tracker/sync', { cookie: kevinCookie })
    );
    expect(skipperGet.status).toBe(200);
    const skipperGetJson = await skipperGet.json();
    expect(skipperGetJson.feeds.length).toBe(2);
  });

  it('deduplicates repeated POST /api/tracker/sync runs on (source, external_fix_id) and enforces single-flight + 5-min failure cooldown on passive sync', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.4.1');
    process.env.CRON_SECRET = 'valid-cron-secret-token-2027';

    await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'garmin-inreach',
          feedUrl: 'https://share.garmin.com/Feed/Share/SVSurLaMerSync',
          activeVoyageId: 'sb-to-amalfi-2027',
          enabled: true,
        },
        ip: '10.66.4.2',
      })
    );

    const sampleKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <TimeStamp><when>2027-11-01T12:00:00Z</when></TimeStamp>
      <ExtendedData>
        <Data name="Id"><value>ext-fix-001</value></Data>
        <Data name="Velocity"><value>12.964 km/h</value></Data>
      </ExtendedData>
      <Point><coordinates>-118.2,32.5,0</coordinates></Point>
    </Placemark>
    <Placemark>
      <TimeStamp><when>2027-11-01T18:00:00Z</when></TimeStamp>
      <ExtendedData>
        <Data name="Id"><value>ext-fix-002</value></Data>
        <Data name="Velocity"><value>14.816 km/h</value></Data>
      </ExtendedData>
      <Point><coordinates>-117.9,31.9,0</coordinates></Point>
    </Placemark>
  </Document>
</kml>`;

    let fetchCount = 0;
    global.fetch = (async () => {
      fetchCount += 1;
      return new Response(sampleKml, {
        status: 200,
        headers: { 'content-type': 'application/xml' },
      });
    }) as typeof fetch;

    // Run 1 via CRON_SECRET: inserts 2 fixes
    const sync1 = await trackerSyncPOST(
      makeReq('/api/tracker/sync', {
        method: 'POST',
        auth: `Bearer ${process.env.CRON_SECRET}`,
        body: {},
        ip: '10.66.4.3',
      })
    );
    expect(sync1.status).toBe(200);
    const sync1Json = await sync1.json();
    expect(sync1Json.totalInserted).toBe(2);
    expect(sync1Json.totalDeduplicated).toBe(0);

    // Run 2 via Skipper cookie: deduplicates both cleanly (0 inserted, 2 skipped)
    const sync2 = await trackerSyncPOST(
      makeReq('/api/tracker/sync', {
        method: 'POST',
        cookie: kevinCookie,
        body: {},
        ip: '10.66.4.4',
      })
    );
    expect(sync2.status).toBe(200);
    const sync2Json = await sync2.json();
    expect(sync2Json.totalInserted).toBe(0);
    expect(sync2Json.totalDeduplicated).toBe(2);
    expect(fetchCount).toBe(2);

    // Now test single-flight + 5-min error cooldown on passive sync in GET /api/tracker/live
    resetFallbackTrackerStoreForTests();
    await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'garmin-inreach',
          feedUrl: 'https://share.garmin.com/Feed/Share/FailingFeed',
          activeVoyageId: 'sb-to-amalfi-2027',
          enabled: true,
        },
        ip: '10.66.4.5',
      })
    );

    let failingFetchCalls = 0;
    global.fetch = (async () => {
      failingFetchCalls += 1;
      return new Response('Upstream error', { status: 503 });
    }) as typeof fetch;

    // Fire 3 concurrent GET /api/tracker/live requests -> single-flight ensures only 1 upstream fetch
    await Promise.all([
      trackerLiveGET(makeReq('/api/tracker/live')),
      trackerLiveGET(makeReq('/api/tracker/live')),
      trackerLiveGET(makeReq('/api/tracker/live')),
    ]);
    // Give microtask queue a tick to finish the non-blocking failure
    await new Promise((r) => setTimeout(r, 20));
    expect(failingFetchCalls).toBe(1);

    // Subsequent GET within 5-min failure cooldown must NOT fire another upstream fetch!
    await trackerLiveGET(makeReq('/api/tracker/live'));
    await new Promise((r) => setTimeout(r, 20));
    expect(failingFetchCalls).toBe(1);
  });

  it('rejects all 13 prototype-pollution keys (400) and > 64 KB bodies (413) on POST /api/tracker/positions and PATCH /api/tracker/sync', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.5.1');
    expect(TRACKER_FORBIDDEN_PROTO_KEYS.size).toBe(13);

    let ipSuffix = 10;
    for (const key of TRACKER_FORBIDDEN_PROTO_KEYS) {
      const rawBody = `{"lat":34.4,"lon":-119.7,"${key}":{"polluted":true}}`;
      const posRes = await trackerPositionsPOST(
        makeReq('/api/tracker/positions', {
          method: 'POST',
          cookie: kevinCookie,
          rawBody,
          ip: `10.66.5.${ipSuffix++}`,
        })
      );
      expect(posRes.status, `POST /positions should reject proto key ${key}`).toBe(400);

      const syncRes = await trackerSyncPATCH(
        makeReq('/api/tracker/sync', {
          method: 'PATCH',
          cookie: kevinCookie,
          rawBody: `{"provider":"garmin-inreach","enabled":false,"${key}":1}`,
          ip: `10.66.5.${ipSuffix++}`,
        })
      );
      expect(syncRes.status, `PATCH /sync should reject proto key ${key}`).toBe(400);
    }

    // > 64 KB body cap -> 413
    const hugeNote = 'A'.repeat(70 * 1024);
    const oversizedRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: { lat: 34.4, lon: -119.7, note: hugeNote },
        ip: '10.66.5.200',
      })
    );
    expect(oversizedRes.status).toBe(413);
  });

  it('never leaks private feedUrl, query tokens, or vesselMmsi via GET /api/tracker/live after upstream fetch errors', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.6.1');
    process.env.CRON_SECRET = 'valid-cron-secret-token-2027';

    await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'ais',
          feedUrl:
            'https://api.vesselfinder.com/vessels?userkey=SECRET_VF_KEY_777&mmsi=368012345',
          vesselMmsi: '368012345',
          activeVoyageId: 'sb-to-amalfi-2027',
          enabled: true,
        },
        ip: '10.66.6.2',
      })
    );

    global.fetch = (async (input: RequestInfo | URL) => {
      throw new Error(`fetch failed for ${String(input)} (mmsi 368012345)`);
    }) as typeof fetch;

    const syncRes = await trackerSyncPOST(
      makeReq('/api/tracker/sync', {
        method: 'POST',
        auth: `Bearer ${process.env.CRON_SECRET}`,
        body: { provider: 'ais' },
        ip: '10.66.6.3',
      })
    );
    expect(syncRes.status).toBe(200);
    const syncText = await syncRes.text();
    expect(syncText).not.toContain('SECRET_VF_KEY_777');
    expect(syncText).not.toContain('368012345');
    expect(syncText).not.toContain('api.vesselfinder.com');

    // Public GET /api/tracker/live must return coarse error status and zero secrets
    const liveRes = await trackerLiveGET(makeReq('/api/tracker/live'));
    expect(liveRes.status).toBe(200);
    const liveText = await liveRes.text();
    expect(liveText).not.toContain('SECRET_VF_KEY_777');
    expect(liveText).not.toContain('368012345');
    expect(liveText).not.toContain('api.vesselfinder.com');
    const liveJson = JSON.parse(liveText);
    const aisPublic = liveJson.feeds.find(
      (f: { provider: string }) => f.provider === 'ais'
    );
    expect(aisPublic?.lastSyncStatus).toBe('Sync error');

    // Skipper-only GET /api/tracker/sync keeps redacted diagnostic detail
    const skipperGet = await trackerSyncGET(
      makeReq('/api/tracker/sync', { cookie: kevinCookie })
    );
    const skipperJson = await skipperGet.json();
    const aisPrivate = skipperJson.feeds.find(
      (f: { provider: string }) => f.provider === 'ais'
    );
    expect(aisPrivate?.lastSyncStatus).toContain('error:');
    expect(aisPrivate?.lastSyncStatus).not.toContain('SECRET_VF_KEY_777');
    expect(aisPrivate?.lastSyncStatus).not.toContain('368012345');
  });

  it('preserves existing feedUrl and vesselMmsi on partial PATCH /api/tracker/sync in both fallback and Supabase modes', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.7.1');

    // Initial full config in fallback store
    const initialPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'ais',
          feedUrl: 'https://api.vesselfinder.com/vessels?userkey=keepme',
          vesselMmsi: '368111222',
          activeVoyageId: 'sb-to-amalfi-2027',
          enabled: true,
        },
        ip: '10.66.7.2',
      })
    );
    expect(initialPatch.status).toBe(200);

    // Partial PATCH toggling enabled=false without feedUrl/vesselMmsi
    const partialPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'ais',
          enabled: false,
        },
        ip: '10.66.7.3',
      })
    );
    expect(partialPatch.status).toBe(200);

    const skipperGet = await trackerSyncGET(
      makeReq('/api/tracker/sync', { cookie: kevinCookie })
    );
    const skipperJson = await skipperGet.json();
    const aisFeed = skipperJson.feeds.find(
      (f: { provider: string }) => f.provider === 'ais'
    );
    expect(aisFeed.enabled).toBe(false);
    expect(aisFeed.feedUrl).toBe('https://api.vesselfinder.com/vessels?userkey=keepme');
    expect(aisFeed.vesselMmsi).toBe('368111222');

    // Mocked Supabase upsert payload check: omitted feedUrl/vesselMmsi must NOT be sent as null
    const capturedPayloads: Record<string, unknown>[] = [];
    const mockSupabase = {
      from: () => ({
        upsert: (payload: Record<string, unknown>) => {
          capturedPayloads.push(payload);
          return {
            select: () => ({
              single: async () => ({
                data: {
                  id: 'sb-row-1',
                  provider: payload.provider,
                  feed_url:
                    'feed_url' in payload
                      ? payload.feed_url
                      : 'https://api.vesselfinder.com/vessels?userkey=keepme',
                  vessel_mmsi:
                    'vessel_mmsi' in payload ? payload.vessel_mmsi : '368111222',
                  active_voyage_id: payload.active_voyage_id,
                  enabled: payload.enabled,
                  last_synced_at: null,
                  last_sync_status: null,
                  updated_at: payload.updated_at,
                },
                error: null,
              }),
            }),
          };
        },
      }),
    } as unknown as SupabaseClient;

    const supaPartial = await upsertTrackerFeedConfig(
      {
        provider: 'ais',
        activeVoyageId: 'sb-to-amalfi-2027',
        enabled: false,
      },
      mockSupabase
    );
    expect(supaPartial.fallback).toBe(false);
    expect(capturedPayloads).toHaveLength(1);
    expect('feed_url' in capturedPayloads[0]).toBe(false);
    expect('vessel_mmsi' in capturedPayloads[0]).toBe(false);
    expect(supaPartial.config.feedUrl).toBe(
      'https://api.vesselfinder.com/vessels?userkey=keepme'
    );
    expect(supaPartial.config.vesselMmsi).toBe('368111222');
  });

  it('rejects > 64 KB payloads (413) and all 13 mixed-case prototype keys (400) on POST /api/logbook', async () => {
    const hugeBody = JSON.stringify({
      title: 'Oversized Logbook Payload Test',
      author: 'Kevin Brown',
      category: 'passage-log',
      locationLabel: 'Santa Barbara Harbor',
      formattedCoords: '34°24.4′N, 119°41.3′W',
      cumulativeNM: 100,
      windTelemetry: 'NW 12 kts',
      seaState: '2 ft swell',
      summary: 'Summary exceeding twelve characters cleanly.',
      body: 'Body content exceeding twenty characters cleanly.',
      extra: 'A'.repeat(70 * 1024),
    });

    const tooLargeRes = await logbookPOST(
      makeReq('/api/logbook', {
        method: 'POST',
        rawBody: hugeBody,
        ip: '10.66.8.1',
      })
    );
    expect(tooLargeRes.status).toBe(413);

    const mixedCaseKeys = [
      '__PrOtO__',
      'CoNsTrUcToR',
      'PrOtOtYpE',
      'ToStRiNg',
      'ToLoCaLeStRiNg',
      'VaLuEoF',
      'HaSoWnPrOpErTy',
      'IsPrOtOtYpEoF',
      'PrOpErTyIsEnUmErAbLe',
      '__DeFiNeGeTtEr__',
      '__DeFiNeSeTtEr__',
      '__LoOkUpGeTtEr__',
      '__LoOkUpSeTtEr__',
    ];

    let ipIdx = 10;
    for (const key of mixedCaseKeys) {
      const rawBody = `{"title":"Valid Dispatch Title","author":"Kevin","category":"passage-log","locationLabel":"Santa Barbara","formattedCoords":"34°24.4′N, 119°41.3′W","cumulativeNM":10,"windTelemetry":"NW 12 kts","seaState":"2 ft swell","summary":"Valid summary text here.","body":"Valid body content that is longer than twenty chars.","${key}":{"polluted":true}}`;
      const res = await logbookPOST(
        makeReq('/api/logbook', {
          method: 'POST',
          rawBody,
          ip: `10.66.8.${ipIdx++}`,
        })
      );
      expect(res.status, `POST /api/logbook must reject proto key ${key}`).toBe(400);
    }
  });

  it('enforces voyage_dispatches CHECK bounds and deduplicates linked dispatches on retried externalFixId', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.9.1');

    // 1. 2-char locationLabel -> fallback At Sea (...) (3..80 chars) & cumulativeNM 40000 -> clamped 12000
    const shortLocRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: {
          lat: 34.0,
          lon: -119.5,
          locationLabel: 'SB',
          cumulativeNM: 40000,
          publishToLogbook: true,
        },
        ip: '10.66.9.2',
      })
    );
    expect(shortLocRes.status).toBe(201);
    const shortLocJson = await shortLocRes.json();
    expect(shortLocJson.dispatch).toBeDefined();
    expect(shortLocJson.dispatch.locationLabel.length).toBeGreaterThanOrEqual(3);
    expect(shortLocJson.dispatch.locationLabel.length).toBeLessThanOrEqual(80);
    expect(shortLocJson.dispatch.locationLabel).toContain('At Sea');
    expect(shortLocJson.dispatch.cumulativeNM).toBe(12000);

    // 2. 95-char locationLabel -> clamped <= 80 chars
    const longLocRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: {
          lat: 33.8,
          lon: -119.2,
          locationLabel: 'X'.repeat(95),
          publishToLogbook: true,
        },
        ip: '10.66.9.3',
      })
    );
    expect(longLocRes.status).toBe(201);
    const longLocJson = await longLocRes.json();
    expect(longLocJson.dispatch.locationLabel.length).toBe(80);

    // 3. Idempotent retry with same (source, externalFixId) creates ONLY ONE voyage_dispatches row
    const beforeCount = (await (await logbookGET()).json()).dispatches.length;
    const retryPayload = {
      lat: 33.1,
      lon: -118.1,
      source: 'starlink-webhook',
      externalFixId: 'dup-dispatch-fix-001',
      locationLabel: 'San Clemente Basin',
      publishToLogbook: true,
    };

    const firstPost = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: retryPayload,
        ip: '10.66.9.4',
      })
    );
    expect(firstPost.status).toBe(201);
    const firstJson = await firstPost.json();
    expect(firstJson.deduplicated).toBe(false);
    expect(firstJson.dispatch).toBeDefined();

    const secondPost = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: retryPayload,
        ip: '10.66.9.5',
      })
    );
    expect(secondPost.status).toBe(201);
    const secondJson = await secondPost.json();
    expect(secondJson.deduplicated).toBe(true);
    expect(secondJson.dispatch?.id).toBe(firstJson.dispatch.id);

    const afterCount = (await (await logbookGET()).json()).dispatches.length;
    expect(afterCount).toBe(beforeCount + 1);
  });

  it('rejects empty-string and boolean lat/lon coercion to Null Island (0, 0) on POST /api/tracker/positions', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.10.1');

    const emptyStrRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: { lat: '', lon: '', sogKts: '' },
        ip: '10.66.10.2',
      })
    );
    expect(emptyStrRes.status).toBe(400);

    const boolCoordRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: { lat: false, lon: true },
        ip: '10.66.10.3',
      })
    );
    expect(boolCoordRes.status).toBe(400);

    const boolTelemetryRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: { lat: 34.4, lon: -119.7, sogKts: false },
        ip: '10.66.10.4',
      })
    );
    expect(boolTelemetryRes.status).toBe(400);

    // Optional telemetry empty strings normalize cleanly to null (not 0)
    const emptyTelemetryRes = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: kevinCookie,
        body: { lat: 34.4, lon: -119.7, sogKts: '', cogDeg: '   ' },
        ip: '10.66.10.5',
      })
    );
    expect(emptyTelemetryRes.status).toBe(201);
    const emptyTelemetryJson = await emptyTelemetryRes.json();
    expect(emptyTelemetryJson.position.sogKts).toBeNull();
    expect(emptyTelemetryJson.position.cogDeg).toBeNull();
  });

  it('cleans up passiveSyncInFlight even when triggerSingleFlightPassiveSync task throws synchronously', async () => {
    const syncThrowTask = (() => {
      throw new Error('synchronous explosion');
    }) as unknown as () => Promise<void>;

    const { started, promise } = triggerSingleFlightPassiveSync(
      'passive:sync-throw-test',
      syncThrowTask,
      { cooldownMs: 1000, nowMs: Date.now() }
    );
    expect(started).toBe(true);
    expect(promise).not.toBeNull();
    await promise;

    const debugState = getPassiveSyncDebugState();
    expect(debugState.inFlightKeys).not.toContain('passive:sync-throw-test');
  });

  it('redacts Bearer/Basic auth, compound secret keys, and mmsi_<9digits> AND enforces strict public status allowlist on GET /api/tracker/live', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.11.1');
    process.env.CRON_SECRET = 'valid-cron-secret-token-2027';

    const bearerRedacted = redactTrackerSyncStatus(
      'Upstream 401 Authorization: Bearer sk_live_SUPER_SECRET_BEARER_TOKEN_42'
    );
    expect(bearerRedacted).not.toContain('sk_live_SUPER_SECRET_BEARER_TOKEN_42');
    expect(bearerRedacted).toContain('[redacted-auth]');

    const compoundRedacted = redactTrackerSyncStatus(
      'Rejected api_key=MYKEY111 access_token=MYACCESSTOK222 client_secret=MYCLISEC333 auth_token:MYAUTH444'
    );
    expect(compoundRedacted).not.toContain('MYKEY111');
    expect(compoundRedacted).not.toContain('MYACCESSTOK222');
    expect(compoundRedacted).not.toContain('MYCLISEC333');
    expect(compoundRedacted).not.toContain('MYAUTH444');

    const mmsiRedacted = redactTrackerSyncStatus(
      'AIS error MMSI=368000123 vessel 368000456 mmsi_368000789'
    );
    expect(mmsiRedacted).not.toContain('368000123');
    expect(mmsiRedacted).not.toContain('368000456');
    expect(mmsiRedacted).not.toContain('368000789');

    // Configure Garmin feed and simulate non-error-prefixed status with secrets
    await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'garmin-inreach',
          feedUrl: 'https://share.garmin.com/Feed/Share/SVSurLaMerAllowlist',
          activeVoyageId: 'sb-to-amalfi-2027',
          enabled: true,
        },
        ip: '10.66.11.2',
      })
    );

    await updateTrackerFeedSyncResult(
      'garmin-inreach',
      'Failed upstream: Authorization: Bearer PUBLIC_LEAK_BEARER_123 access_token=PUBLIC_LEAK_AT_456 mmsi_368000789',
      null,
      null
    );

    // Public GET /api/tracker/live MUST collapse arbitrary non-allowlisted strings to 'Sync error'
    const liveRes = await trackerLiveGET(makeReq('/api/tracker/live'));
    expect(liveRes.status).toBe(200);
    const liveText = await liveRes.text();
    expect(liveText).not.toContain('PUBLIC_LEAK_BEARER_123');
    expect(liveText).not.toContain('PUBLIC_LEAK_AT_456');
    expect(liveText).not.toContain('368000789');
    expect(liveText).not.toContain('Failed upstream');
    const liveJson = JSON.parse(liveText);
    const garminPublic = liveJson.feeds.find(
      (f: { provider: string }) => f.provider === 'garmin-inreach'
    );
    expect(garminPublic?.lastSyncStatus).toBe('Sync error');

    // Skipper-only GET /api/tracker/sync returns redacted diagnostic detail without secrets
    const skipperGet = await trackerSyncGET(
      makeReq('/api/tracker/sync', { cookie: kevinCookie })
    );
    const skipperJson = await skipperGet.json();
    const garminPrivate = skipperJson.feeds.find(
      (f: { provider: string }) => f.provider === 'garmin-inreach'
    );
    expect(garminPrivate?.lastSyncStatus).toContain('[redacted-auth]');
    expect(garminPrivate?.lastSyncStatus).toContain('[redacted]');
    expect(garminPrivate?.lastSyncStatus).toContain('[redacted-mmsi]');
    expect(garminPrivate?.lastSyncStatus).not.toContain('PUBLIC_LEAK_BEARER_123');
    expect(garminPrivate?.lastSyncStatus).not.toContain('PUBLIC_LEAK_AT_456');
    expect(garminPrivate?.lastSyncStatus).not.toContain('368000789');

    // Safe allowlisted sync summaries pass through publicly
    const safePublic = sanitizeFeedConfigForPublic({
      id: 'cfg-1',
      provider: 'garmin-inreach',
      feedUrl: 'https://share.garmin.com/Feed/Share/Test',
      vesselMmsi: null,
      activeVoyageId: 'sb-to-amalfi-2027',
      enabled: true,
      lastSyncedAt: '2027-11-01T12:00:00.000Z',
      lastSyncStatus: 'Synced 3 new fix(es), 1 duplicate(s) skipped.',
      updatedAt: '2027-11-01T12:00:00.000Z',
    });
    expect(safePublic.lastSyncStatus).toBe(
      'Synced 3 new fix(es), 1 duplicate(s) skipped.'
    );
  });

  it('enforces Unicode code-point bounds and zero lone UTF-16 surrogates on linked voyage_dispatches', async () => {
    const emojiSkipperCookie = await signup('kevin', '🌊', '10.66.12.1');

    const hasLoneSurrogate = (str: string): boolean => {
      for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        if (code >= 0xd800 && code <= 0xdbff) {
          const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
          if (next < 0xdc00 || next > 0xdfff) return true;
          i++;
        } else if (code >= 0xdc00 && code <= 0xdfff) {
          return true;
        }
      }
      return false;
    };

    const cpLen = (str: string): number => Array.from(str).length;

    const assertPgDispatchBounds = (dispatch: Record<string, unknown>) => {
      const textFields: Array<[string, number, number]> = [
        ['author', 2, 60],
        ['role', 2, 60],
        ['locationLabel', 3, 80],
        ['formattedCoords', 5, 40],
        ['title', 5, 120],
        ['summary', 12, 260],
        ['body', 20, 2000],
        ['windTelemetry', 2, 40],
        ['seaState', 2, 50],
      ];
      for (const [field, min, max] of textFields) {
        const val = String(dispatch[field] ?? '');
        expect(hasLoneSurrogate(val), `${field} must have zero lone surrogates`).toBe(false);
        expect(cpLen(val), `${field} PG char_length >= ${min}`).toBeGreaterThanOrEqual(min);
        expect(cpLen(val), `${field} PG char_length <= ${max}`).toBeLessThanOrEqual(max);
      }
    };

    // 1. Boundary surrogate pair ("A".repeat(79) + "🌊") + 1-code-point emoji author
    const res1 = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: emojiSkipperCookie,
        body: {
          lat: 34.1,
          lon: -119.5,
          locationLabel: `${'A'.repeat(79)}🌊`,
          publishToLogbook: true,
        },
        ip: '10.66.12.2',
      })
    );
    expect(res1.status).toBe(201);
    const json1 = await res1.json();
    expect(json1.dispatch).toBeDefined();
    assertPgDispatchBounds(json1.dispatch);
    expect(json1.dispatch.author).toBe('S/V Sur La Mer');
    expect(json1.dispatch.locationLabel).toBe(`${'A'.repeat(79)}🌊`);

    // 2. Emoji strings with UTF-16 length >= min but PG char_length < min
    const res2 = await trackerPositionsPOST(
      makeReq('/api/tracker/positions', {
        method: 'POST',
        cookie: emojiSkipperCookie,
        body: {
          lat: 33.9,
          lon: -119.2,
          locationLabel: '🌊🌊',
          note: '🌊'.repeat(6),
          logbookTitle: '🌊🌊🌊',
          logbookSummary: '🌊'.repeat(6),
          logbookBody: '🌊'.repeat(10),
          seaState: '🌊',
          publishToLogbook: true,
        },
        ip: '10.66.12.3',
      })
    );
    expect(res2.status).toBe(201);
    const json2 = await res2.json();
    expect(json2.dispatch).toBeDefined();
    assertPgDispatchBounds(json2.dispatch);
    expect(json2.dispatch.locationLabel).toContain('At Sea');
    expect(json2.dispatch.title).toContain('Position Check-In:');
    expect(json2.dispatch.summary).toContain('Live position report');
    expect(json2.dispatch.body).toContain('Logged at');
    expect(json2.dispatch.seaState).toBe('Logged underway');
  });

  it('preserves activeVoyageId on partial PATCH /api/tracker/sync in both fallback and mocked Supabase modes', async () => {
    const kevinCookie = await signup('kevin', 'Kevin Brown', '10.66.13.1');

    const initPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'garmin-inreach',
          feedUrl: 'https://share.garmin.com/Feed/Share/sur-la-mer',
          vesselMmsi: '368000123',
          activeVoyageId: 'sb-to-south-pacific',
          enabled: true,
        },
        ip: '10.66.13.2',
      })
    );
    expect(initPatch.status).toBe(200);

    // Partial PATCH omitting activeVoyageId
    const partialPatch = await trackerSyncPATCH(
      makeReq('/api/tracker/sync', {
        method: 'PATCH',
        cookie: kevinCookie,
        body: {
          provider: 'garmin-inreach',
          enabled: false,
        },
        ip: '10.66.13.3',
      })
    );
    expect(partialPatch.status).toBe(200);

    const skipperGet = await trackerSyncGET(
      makeReq('/api/tracker/sync', { cookie: kevinCookie })
    );
    const skipperJson = await skipperGet.json();
    const garmin = skipperJson.feeds.find(
      (f: { provider: string }) => f.provider === 'garmin-inreach'
    );
    expect(garmin.enabled).toBe(false);
    expect(garmin.activeVoyageId).toBe('sb-to-south-pacific');
    expect(garmin.feedUrl).toBe('https://share.garmin.com/Feed/Share/sur-la-mer');
    expect(garmin.vesselMmsi).toBe('368000123');

    // Mocked Supabase upsert payload check: omitted activeVoyageId MUST NOT be in payload
    const capturedPayloads: Record<string, unknown>[] = [];
    const mockSupabase = {
      from: () => ({
        upsert: (payload: Record<string, unknown>) => {
          capturedPayloads.push(payload);
          return {
            select: () => ({
              single: async () => ({
                data: {
                  id: 'sb-row-partial',
                  provider: payload.provider,
                  feed_url: 'https://share.garmin.com/Feed/Share/sur-la-mer',
                  vessel_mmsi: '368000123',
                  active_voyage_id:
                    'active_voyage_id' in payload
                      ? payload.active_voyage_id
                      : 'sb-to-south-pacific',
                  enabled: payload.enabled,
                  last_synced_at: null,
                  last_sync_status: null,
                  updated_at: payload.updated_at,
                },
                error: null,
              }),
            }),
          };
        },
      }),
    } as unknown as SupabaseClient;

    const supaRes = await upsertTrackerFeedConfig(
      { provider: 'garmin-inreach', enabled: false },
      mockSupabase
    );
    expect(supaRes.fallback).toBe(false);
    expect(capturedPayloads).toHaveLength(1);
    expect('active_voyage_id' in capturedPayloads[0]).toBe(false);
    expect(supaRes.config.activeVoyageId).toBe('sb-to-south-pacific');
  });

  it('rejects boolean and empty-string numeric coercion on cumulativeNM and barometerHpa in POST /api/logbook', async () => {
    const basePayload = {
      title: 'Numeric Coercion Guard Test',
      author: 'Kevin Brown',
      category: 'passage-log',
      locationLabel: 'Santa Barbara Harbor',
      formattedCoords: '34°24.4′N, 119°41.3′W',
      cumulativeNM: 120,
      windTelemetry: 'NW 12 kts',
      seaState: '2 ft swell',
      barometerHpa: 1018,
      summary: 'Valid summary exceeding twelve characters cleanly.',
      body: 'Valid body content exceeding twenty characters cleanly.',
    };

    const invalidCases = [
      { cumulativeNM: false },
      { cumulativeNM: true },
      { cumulativeNM: '' },
      { cumulativeNM: '   ' },
      { barometerHpa: false },
      { barometerHpa: true },
    ];

    let ipNum = 10;
    for (const badFields of invalidCases) {
      const res = await logbookPOST(
        makeReq('/api/logbook', {
          method: 'POST',
          body: { ...basePayload, ...badFields },
          ip: `10.66.14.${ipNum++}`,
        })
      );
      expect(res.status, `Expected 400 for ${JSON.stringify(badFields)}`).toBe(400);
    }

    // Numeric string cumulativeNM and blank barometerHpa default still work cleanly
    const validStringNumRes = await logbookPOST(
      makeReq('/api/logbook', {
        method: 'POST',
        body: { ...basePayload, cumulativeNM: '120', barometerHpa: '' },
        ip: '10.66.14.99',
      })
    );
    expect(validStringNumRes.status).toBe(201);
    const validJson = await validStringNumRes.json();
    expect(validJson.dispatch.cumulativeNM).toBe(120);
    expect(validJson.dispatch.barometerHpa).toBe(1016);
  });
});
