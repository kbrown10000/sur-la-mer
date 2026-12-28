import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { GET as cronPassageWatchGET } from '@/app/api/cron/passage-watch/route';
import { GET as dispatchCardGET } from '@/app/api/logbook/dispatch-card/route';
import {
  buildPassageDispatchCardData,
  formatPassageDispatchTextSummary,
  renderPassageDispatchCardSvg,
  resolveSafeDispatchPhotoPath,
} from '@/lib/dispatch-card';
import { getFallbackLogbookDispatches } from '@/lib/logbook-store';
import {
  resetPassageWatchDedupeForTests,
  runPassageWeatherWatch,
} from '@/lib/passage-watch';
import {
  getTrackerFeedConfigs,
  redactTrackerSyncStatus,
  resetFallbackTrackerStoreForTests,
  upsertTrackerFeedConfig,
} from '@/lib/tracker-store';
import type { VoyageDispatch } from '@/types/logbook';
import type { LiveTrackerSnapshot } from '@/types/tracker';

const ORIGINAL_FETCH = global.fetch;
const ORIGINAL_CRON_SECRET = process.env.CRON_SECRET;
const VALID_CRON_SECRET = '0123456789abcdef0123456789abcdef';
const RAW_EMOJI_DINGBAT_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

function makeReq(
  url: string,
  opts: {
    auth?: string;
    cookie?: string;
  } = {}
): NextRequest {
  const headers = new Headers();
  if (opts.auth) headers.set('authorization', opts.auth);
  if (opts.cookie) headers.set('cookie', opts.cookie);
  return new NextRequest(`http://localhost:3000${url}`, {
    method: 'GET',
    headers,
  });
}

function buildMockOpenMeteoSeries(opts: {
  pointCount: number;
  windKts: number;
  gustKts: number;
  pressureHpa: number;
  waveMeters: number;
}) {
  const hours = 240;
  const startMs = Date.UTC(2027, 10, 1, 0, 0, 0);
  const time: string[] = [];
  for (let i = 0; i < hours; i += 1) {
    const dt = new Date(startMs + i * 3600 * 1000);
    time.push(dt.toISOString().slice(0, 16));
  }

  const forecast = Array.from({ length: opts.pointCount }, () => ({
    hourly: {
      time,
      wind_speed_10m: new Array(hours).fill(opts.windKts),
      wind_direction_10m: new Array(hours).fill(310),
      wind_gusts_10m: new Array(hours).fill(opts.gustKts),
      pressure_msl: new Array(hours).fill(opts.pressureHpa),
    },
  }));

  const marineHours = 192;
  const marine = Array.from({ length: opts.pointCount }, () => ({
    hourly: {
      time: time.slice(0, marineHours),
      wave_height: new Array(marineHours).fill(opts.waveMeters),
      wave_direction: new Array(marineHours).fill(310),
      wave_period: new Array(marineHours).fill(11),
      swell_wave_height: new Array(marineHours).fill(opts.waveMeters * 0.8),
      swell_wave_direction: new Array(marineHours).fill(305),
      swell_wave_period: new Array(marineHours).fill(12),
    },
  }));

  return { forecast, marine };
}

describe('Phase 6 — Vercel Cron, Passage Watch, & Dispatch Cards', () => {
  beforeEach(() => {
    resetFallbackTrackerStoreForTests();
    resetPassageWatchDedupeForTests();
    globalThis.__surLaMerLogbookStore = [];
    global.fetch = ORIGINAL_FETCH;
    delete process.env.CRON_SECRET;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    global.fetch = ORIGINAL_FETCH;
    if (ORIGINAL_CRON_SECRET === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = ORIGINAL_CRON_SECRET;
    }
  });

  describe('vercel.json cron schema', () => {
    it('configures daily 12:00 UTC Hobby/Pro-safe cron for /api/cron/passage-watch', () => {
      const vercelPath = path.join(process.cwd(), 'vercel.json');
      expect(fs.existsSync(vercelPath)).toBe(true);
      const parsed = JSON.parse(fs.readFileSync(vercelPath, 'utf8')) as {
        crons?: Array<{ path?: string; schedule?: string }>;
      };
      expect(Array.isArray(parsed.crons)).toBe(true);
      const passageCron = parsed.crons?.find(
        (c) => c.path === '/api/cron/passage-watch'
      );
      expect(passageCron).toBeDefined();
      expect(passageCron?.schedule).toBe('0 12 * * *');
      // Verify standard 5-field daily cron (minute hour * * *) safe on Hobby & Pro tiers
      expect(passageCron?.schedule).toMatch(/^\d{1,2}\s+\d{1,2}\s+\*\s+\*\s+\*$/);
    });
  });

  describe('GET /api/cron/passage-watch', () => {
    it('fails closed with 401 and no-store when CRON_SECRET is unset, too short, missing, mismatched, or cookie-only', async () => {
      // Unset CRON_SECRET
      const resUnset = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch', {
          auth: `Bearer ${VALID_CRON_SECRET}`,
        })
      );
      expect(resUnset.status).toBe(401);
      expect(resUnset.headers.get('cache-control')).toContain('no-store');

      // Short CRON_SECRET (< 16 chars)
      process.env.CRON_SECRET = 'short-secret';
      const resShort = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch', {
          auth: 'Bearer short-secret',
        })
      );
      expect(resShort.status).toBe(401);
      expect(resShort.headers.get('cache-control')).toContain('no-store');

      // Valid CRON_SECRET set, missing header
      process.env.CRON_SECRET = VALID_CRON_SECRET;
      const resMissing = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch')
      );
      expect(resMissing.status).toBe(401);
      expect(resMissing.headers.get('cache-control')).toContain('no-store');

      // Wrong token
      const resWrong = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch', {
          auth: 'Bearer ffffffffffffffffffffffffffffffff',
        })
      );
      expect(resWrong.status).toBe(401);

      // Cookie auth must NEVER be accepted
      const resCookie = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch', {
          cookie: 'slm_crew_session=fake-skipper-cookie',
        })
      );
      expect(resCookie.status).toBe(401);
    });

    it('rejects prototype pollution keys and invalid query parameters with 400 + no-store', async () => {
      process.env.CRON_SECRET = VALID_CRON_SECRET;
      const auth = `Bearer ${VALID_CRON_SECRET}`;

      const badUrls = [
        '/api/cron/passage-watch?__proto__=1',
        '/api/cron/passage-watch?voyageId=constructor',
        '/api/cron/passage-watch?corridorId=prototype',
        '/api/cron/passage-watch?voyageId=unknown-voyage-xyz',
        '/api/cron/passage-watch?corridorId=nonexistent-corridor',
        '/api/cron/passage-watch?dryRun=maybe',
        '/api/cron/passage-watch?unexpected=true',
      ];

      for (const url of badUrls) {
        const res = await cronPassageWatchGET(makeReq(url, { auth }));
        expect(res.status, `Expected 400 for ${url}`).toBe(400);
        expect(res.headers.get('cache-control')).toContain('no-store');
      }
    });

    it('runs tracker sync with secret/URL/MMSI redaction and evaluates calm weather cleanly', async () => {
      process.env.CRON_SECRET = VALID_CRON_SECRET;

      // Configure an enabled external feed whose error message could otherwise leak URL/MMSI
      await upsertTrackerFeedConfig(
        {
          provider: 'ais',
          feedUrl: 'https://api.vesselfinder.com/vessels?userkey=topsecretkey99&mmsi=368999888',
          vesselMmsi: '368999888',
          activeVoyageId: 'sb-to-amalfi-2027',
          enabled: true,
        },
        null
      );

      const { forecast, marine } = buildMockOpenMeteoSeries({
        pointCount: 5,
        windKts: 14,
        gustKts: 18,
        pressureHpa: 1018,
        waveMeters: 1.2,
      });

      global.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('vesselfinder.com')) {
          throw new Error(
            'Upstream failed for https://api.vesselfinder.com/vessels?userkey=topsecretkey99 mmsi=368999888'
          );
        }
        if (url.includes('marine-api.open-meteo.com')) {
          return new Response(JSON.stringify(marine), { status: 200 });
        }
        if (url.includes('api.open-meteo.com')) {
          return new Response(JSON.stringify(forecast), { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      const res = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch?voyageId=sb-to-amalfi-2027&corridorId=sb-to-cabo', {
          auth: `Bearer ${VALID_CRON_SECRET}`,
        })
      );

      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toContain('no-store');

      const rawText = await res.text();
      expect(rawText).not.toContain('topsecretkey99');
      expect(rawText).not.toContain('368999888');
      expect(rawText).not.toContain('api.vesselfinder.com');

      const json = JSON.parse(rawText);
      expect(json.success).toBe(true);
      expect(json.trackerSync.results).toHaveLength(1);
      expect(json.weatherWatch.voyageId).toBe('sb-to-amalfi-2027');
      expect(json.weatherWatch.corridorId).toBe('sb-to-cabo');
      expect(json.weatherWatch.deteriorating).toBe(false);
      expect(json.weatherWatch.advisoryPublished).toBe(false);
      expect(json.weatherWatch.advisoryDeduplicated).toBe(false);
    });

    it('flags deteriorating weather, persists deduplicated advisory once per UTC day, and honors dryRun=1', async () => {
      process.env.CRON_SECRET = VALID_CRON_SECRET;

      const { forecast, marine } = buildMockOpenMeteoSeries({
        pointCount: 5,
        windKts: 32,
        gustKts: 42,
        pressureHpa: 992,
        waveMeters: 4.2, // ~13.8 ft
      });

      global.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('marine-api.open-meteo.com')) {
          return new Response(JSON.stringify(marine), { status: 200 });
        }
        if (url.includes('api.open-meteo.com')) {
          return new Response(JSON.stringify(forecast), { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      // 1. Dry-run should detect deterioration but NOT publish
      const dryRes = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch?corridorId=sb-to-cabo&dryRun=1', {
          auth: `Bearer ${VALID_CRON_SECRET}`,
        })
      );
      expect(dryRes.status).toBe(200);
      const dryJson = await dryRes.json();
      expect(dryJson.weatherWatch.deteriorating).toBe(true);
      expect(dryJson.weatherWatch.bestRating).toBe('NO_GO');
      expect(dryJson.weatherWatch.maxGustKts).toBeGreaterThanOrEqual(30);
      expect(dryJson.weatherWatch.maxWaveFt).toBeGreaterThanOrEqual(10);
      expect(dryJson.weatherWatch.dryRun).toBe(true);
      expect(dryJson.weatherWatch.advisoryPublished).toBe(false);
      expect(globalThis.__surLaMerLogbookStore?.length ?? 0).toBe(0);

      // 2. Real run should publish advisory
      const firstRes = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch?corridorId=sb-to-cabo', {
          auth: `Bearer ${VALID_CRON_SECRET}`,
        })
      );
      expect(firstRes.status).toBe(200);
      const firstJson = await firstRes.json();
      expect(firstJson.weatherWatch.deteriorating).toBe(true);
      expect(firstJson.weatherWatch.advisoryPublished).toBe(true);
      expect(firstJson.weatherWatch.advisoryDeduplicated).toBe(false);
      expect(
        getFallbackLogbookDispatches().some(
          (d) => d.category === 'route-weather' && d.corridorId === 'sb-to-cabo'
        )
      ).toBe(true);

      // 3. Second real run same UTC day should deduplicate
      const secondRes = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch?corridorId=sb-to-cabo', {
          auth: `Bearer ${VALID_CRON_SECRET}`,
        })
      );
      expect(secondRes.status).toBe(200);
      const secondJson = await secondRes.json();
      expect(secondJson.weatherWatch.deteriorating).toBe(true);
      expect(secondJson.weatherWatch.advisoryPublished).toBe(false);
      expect(secondJson.weatherWatch.advisoryDeduplicated).toBe(true);
    });

    it('reports fail-closed persistence error when Supabase is configured and throws/errors', async () => {
      const { forecast, marine } = buildMockOpenMeteoSeries({
        pointCount: 5,
        windKts: 34,
        gustKts: 44,
        pressureHpa: 990,
        waveMeters: 4.5,
      });

      const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('marine-api.open-meteo.com')) {
          return new Response(JSON.stringify(marine), { status: 200 });
        }
        return new Response(JSON.stringify(forecast), { status: 200 });
      }) as unknown as typeof fetch;

      // Mock Supabase client where vessel_positions returns [] and voyage_dispatches insert returns an error
      const mockSupabase = {
        from: (table: string) => {
          if (table === 'vessel_positions') {
            return {
              select: () => ({
                eq: () => ({
                  order: () => ({
                    limit: async () => ({ data: [], error: null }),
                  }),
                }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    eq: () => ({
                      limit: async () => ({ data: [], error: null }),
                    }),
                  }),
                }),
              }),
            }),
            insert: async () => ({
              error: { message: 'permission denied for table voyage_dispatches' },
            }),
          };
        },
      } as unknown as SupabaseClient;

      const outcome = await runPassageWeatherWatch({
        supabase: mockSupabase,
        voyageId: 'sb-to-amalfi-2027',
        corridorId: 'sb-to-cabo',
        dryRun: false,
        fetchImpl: mockFetch,
      });

      expect(outcome.ok).toBe(false);
      expect(outcome.weatherWatch.deteriorating).toBe(true);
      expect(outcome.weatherWatch.advisoryPublished).toBe(false);
      if (!outcome.ok) {
        expect(outcome.persistenceError).toContain('permission denied');
      }
    });

    it('redacts scheme-less feed host/path, bare /Feed/Share/ tokens, and MMSI in cron JSON and persisted lastSyncStatus', async () => {
      process.env.CRON_SECRET = VALID_CRON_SECRET;

      await upsertTrackerFeedConfig(
        {
          provider: 'garmin-inreach',
          feedUrl: 'https://share.garmin.com/Feed/Share/SECRET-TOKEN-999',
          vesselMmsi: '368999999',
          activeVoyageId: 'sb-to-amalfi-2027',
          enabled: true,
        },
        null
      );

      const { forecast, marine } = buildMockOpenMeteoSeries({
        pointCount: 5,
        windKts: 12,
        gustKts: 16,
        pressureHpa: 1019,
        waveMeters: 1.0,
      });

      global.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('garmin.com')) {
          throw new Error(
            'Connection reset on share.garmin.com/Feed/Share/SECRET-TOKEN-999 (mmsi=368999999)'
          );
        }
        if (url.includes('marine-api.open-meteo.com')) {
          return new Response(JSON.stringify(marine), { status: 200 });
        }
        if (url.includes('api.open-meteo.com')) {
          return new Response(JSON.stringify(forecast), { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      const res = await cronPassageWatchGET(
        makeReq('/api/cron/passage-watch?corridorId=sb-to-cabo', {
          auth: `Bearer ${VALID_CRON_SECRET}`,
        })
      );

      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toContain('no-store');

      const rawText = await res.text();
      expect(rawText).not.toContain('SECRET-TOKEN-999');
      expect(rawText).not.toContain('368999999');
      expect(rawText).not.toContain('share.garmin.com');
      expect(rawText).not.toContain('/Feed/Share/');

      const json = JSON.parse(rawText);
      expect(json.trackerSync.results).toHaveLength(1);
      expect(json.trackerSync.results[0].status).toBe('error');
      expect(json.trackerSync.results[0].message).toContain('[redacted-url]');

      // Persisted lastSyncStatus must also be completely scrubbed
      const { configs } = await getTrackerFeedConfigs(null);
      const garminCfg = configs.find((c) => c.provider === 'garmin-inreach');
      expect(garminCfg?.lastSyncStatus).toBeTruthy();
      expect(garminCfg?.lastSyncStatus).not.toContain('SECRET-TOKEN-999');
      expect(garminCfg?.lastSyncStatus).not.toContain('368999999');
      expect(garminCfg?.lastSyncStatus).not.toContain('share.garmin.com');
      expect(garminCfg?.lastSyncStatus).not.toContain('/Feed/Share/');

      // Standalone redaction of bare /Feed/Share/ path, standalone vessel_mmsi token, and scheme-less IPv4/localhost paths
      const barePathRedacted = redactTrackerSyncStatus(
        'Proxy failed at /Feed/Share/BARE-TOKEN-777 for vessel_mmsi 368999999'
      );
      expect(barePathRedacted).not.toContain('BARE-TOKEN-777');
      expect(barePathRedacted).not.toContain('368999999');
      expect(barePathRedacted).toContain('[redacted-url]');
      expect(barePathRedacted).toContain('[redacted-mmsi]');

      const ipv4Redacted = redactTrackerSyncStatus(
        'Upstream timeout contacting 10.20.30.40:8443/secret/path and localhost:8080/internal/path'
      );
      expect(ipv4Redacted).not.toContain('10.20.30.40');
      expect(ipv4Redacted).not.toContain('secret/path');
      expect(ipv4Redacted).not.toContain('localhost:8080');
      expect(ipv4Redacted).not.toContain('internal/path');
      expect(ipv4Redacted).toContain('[redacted-url]');
    });

    it('prevents concurrent Supabase TOCTOU duplicate advisory inserts and does not poison dedupeSet on transient DB errors', async () => {
      const { forecast, marine } = buildMockOpenMeteoSeries({
        pointCount: 5,
        windKts: 34,
        gustKts: 44,
        pressureHpa: 990,
        waveMeters: 4.5,
      });

      const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('marine-api.open-meteo.com')) {
          return new Response(JSON.stringify(marine), { status: 200 });
        }
        return new Response(JSON.stringify(forecast), { status: 200 });
      }) as unknown as typeof fetch;

      const delay = (ms: number) =>
        new Promise<void>((resolve) => setTimeout(resolve, ms));

      const insertedRows: Array<Record<string, unknown>> = [];
      let failMode: 'none' | 'select' | 'insert' = 'none';

      const mockSupabase = {
        from: (table: string) => {
          if (table === 'vessel_positions') {
            return {
              select: () => ({
                eq: () => ({
                  order: () => ({
                    limit: async () => ({ data: [], error: null }),
                  }),
                }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    eq: (_col: string, logNum: string) => ({
                      limit: async () => {
                        await delay(25);
                        if (failMode === 'select') {
                          return {
                            data: null,
                            error: { message: 'transient select timeout' },
                          };
                        }
                        const matches = insertedRows.filter(
                          (row) => row.log_number === logNum
                        );
                        return {
                          data: matches.map((_, idx) => ({ id: `row-${idx}` })),
                          error: null,
                        };
                      },
                    }),
                  }),
                }),
              }),
            }),
            insert: async (payload: Record<string, unknown>) => {
              await delay(25);
              if (failMode === 'insert') {
                return { error: { message: 'transient insert timeout' } };
              }
              insertedRows.push(payload);
              return { error: null };
            },
          };
        },
      } as unknown as SupabaseClient;

      // 1. Concurrent overlapping runs on same UTC day must insert strictly 1 row
      const [c1, c2] = await Promise.all([
        runPassageWeatherWatch({
          supabase: mockSupabase,
          voyageId: 'sb-to-amalfi-2027',
          corridorId: 'sb-to-cabo',
          dryRun: false,
          ranAtIso: '2027-11-04T12:00:00.000Z',
          fetchImpl: mockFetch,
        }),
        runPassageWeatherWatch({
          supabase: mockSupabase,
          voyageId: 'sb-to-amalfi-2027',
          corridorId: 'sb-to-cabo',
          dryRun: false,
          ranAtIso: '2027-11-04T12:00:00.000Z',
          fetchImpl: mockFetch,
        }),
      ]);

      expect(c1.ok).toBe(true);
      expect(c2.ok).toBe(true);
      expect(insertedRows).toHaveLength(1);

      const publishedCount = [c1, c2].filter(
        (r) => r.weatherWatch.advisoryPublished
      ).length;
      const dedupedCount = [c1, c2].filter(
        (r) => r.weatherWatch.advisoryDeduplicated
      ).length;
      expect(publishedCount).toBe(1);
      expect(dedupedCount).toBe(1);

      // 2. Transient select & insert errors on a new UTC day must NOT poison dedupeSet
      const retryDateIso = '2027-11-05T12:00:00.000Z';

      failMode = 'select';
      const selectErrOutcome = await runPassageWeatherWatch({
        supabase: mockSupabase,
        voyageId: 'sb-to-amalfi-2027',
        corridorId: 'sb-to-cabo',
        dryRun: false,
        ranAtIso: retryDateIso,
        fetchImpl: mockFetch,
      });
      expect(selectErrOutcome.ok).toBe(false);
      expect(selectErrOutcome.weatherWatch.advisoryPublished).toBe(false);
      expect(insertedRows).toHaveLength(1);

      failMode = 'insert';
      const insertErrOutcome = await runPassageWeatherWatch({
        supabase: mockSupabase,
        voyageId: 'sb-to-amalfi-2027',
        corridorId: 'sb-to-cabo',
        dryRun: false,
        ranAtIso: retryDateIso,
        fetchImpl: mockFetch,
      });
      expect(insertErrOutcome.ok).toBe(false);
      expect(insertErrOutcome.weatherWatch.advisoryPublished).toBe(false);
      expect(insertedRows).toHaveLength(1);

      // 3. Recovery retry on same UTC day must succeed and insert the 2nd day's row
      failMode = 'none';
      const recoveryOutcome = await runPassageWeatherWatch({
        supabase: mockSupabase,
        voyageId: 'sb-to-amalfi-2027',
        corridorId: 'sb-to-cabo',
        dryRun: false,
        ranAtIso: retryDateIso,
        fetchImpl: mockFetch,
      });
      expect(recoveryOutcome.ok).toBe(true);
      expect(recoveryOutcome.weatherWatch.advisoryPublished).toBe(true);
      expect(recoveryOutcome.weatherWatch.advisoryDeduplicated).toBe(false);
      expect(insertedRows).toHaveLength(2);
    });

    it('degrades cleanly to CLIMATOLOGY on invalid or impossible calendar rollover timestamps while accepting valid leap days', async () => {
      const invalidTimelines = [
        new Array(48).fill('not-a-valid-date'),
        new Array(48).fill('2027-99-99T99:99'),
        new Array(48).fill('2026-02-31T12:00'),
        new Array(48).fill('2026-04-31T12:00'),
        new Array(48).fill('2026-02-29T12:00'),
        new Array(48).fill('2026-02-28T25:00'),
        new Array(48).fill('2026-02-28T12:00+25:00'),
      ];

      for (const badTimeline of invalidTimelines) {
        // Use storm wind/gust values so any silent V8 Date.parse rollover would falsely emit NO_GO/deteriorating=true
        const badForecast = Array.from({ length: 5 }, () => ({
          hourly: {
            time: badTimeline,
            wind_speed_10m: new Array(48).fill(34),
            wind_direction_10m: new Array(48).fill(310),
            wind_gusts_10m: new Array(48).fill(44),
            pressure_msl: new Array(48).fill(990),
          },
        }));

        const mockFetch = vi.fn(async () => {
          return new Response(JSON.stringify(badForecast), { status: 200 });
        }) as unknown as typeof fetch;

        const outcome = await runPassageWeatherWatch({
          supabase: null,
          voyageId: 'sb-to-amalfi-2027',
          corridorId: 'sb-to-cabo',
          dryRun: false,
          fetchImpl: mockFetch,
        });

        expect(outcome.ok).toBe(true);
        expect(
          outcome.weatherWatch.bestRating,
          `Expected CLIMATOLOGY for ${badTimeline[0]}`
        ).toBe('CLIMATOLOGY');
        expect(outcome.weatherWatch.deteriorating).toBe(false);
        expect(outcome.weatherWatch.advisoryPublished).toBe(false);
        expect(outcome.weatherWatch.upstreamError).toBe(
          'Malformed Open-Meteo hourly timeline'
        );
      }

      // Valid leap day (2028-02-29T12:00) must be accepted and evaluated as a live forecast
      const leapStartMs = Date.UTC(2028, 1, 29, 12, 0, 0);
      const leapTimeline = Array.from({ length: 48 }, (_, i) =>
        new Date(leapStartMs + i * 3600 * 1000).toISOString().slice(0, 16)
      );
      expect(leapTimeline[0]).toBe('2028-02-29T12:00');

      const leapForecast = Array.from({ length: 5 }, () => ({
        hourly: {
          time: leapTimeline,
          wind_speed_10m: new Array(48).fill(14),
          wind_direction_10m: new Array(48).fill(310),
          wind_gusts_10m: new Array(48).fill(18),
          pressure_msl: new Array(48).fill(1018),
        },
      }));
      const leapMarine = Array.from({ length: 5 }, () => ({
        hourly: {
          time: leapTimeline,
          wave_height: new Array(48).fill(1.1),
          wave_direction: new Array(48).fill(310),
          wave_period: new Array(48).fill(11),
          swell_wave_height: new Array(48).fill(0.9),
          swell_wave_direction: new Array(48).fill(305),
          swell_wave_period: new Array(48).fill(12),
        },
      }));

      const leapMockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('marine-api.open-meteo.com')) {
          return new Response(JSON.stringify(leapMarine), { status: 200 });
        }
        return new Response(JSON.stringify(leapForecast), { status: 200 });
      }) as unknown as typeof fetch;

      const leapOutcome = await runPassageWeatherWatch({
        supabase: null,
        voyageId: 'sb-to-amalfi-2027',
        corridorId: 'sb-to-cabo',
        dryRun: true,
        fetchImpl: leapMockFetch,
      });

      expect(leapOutcome.ok).toBe(true);
      expect(leapOutcome.weatherWatch.upstreamError).toBeUndefined();
      expect(leapOutcome.weatherWatch.bestRating).not.toBe('CLIMATOLOGY');
      expect(leapOutcome.weatherWatch.deteriorating).toBe(false);
    });
  });

  describe('src/lib/dispatch-card.ts', () => {
    it('enforces strict SSRF and path-traversal allowlist in resolveSafeDispatchPhotoPath', () => {
      // Valid local paths
      expect(
        resolveSafeDispatchPhotoPath('/images/vessel/spinnaker-sleigh-ride.jpg')
      ).toBe('/images/vessel/spinnaker-sleigh-ride.jpg');
      expect(
        resolveSafeDispatchPhotoPath('/images/leg-1/santa-barbara-harbor.jpg')
      ).toBe('/images/leg-1/santa-barbara-harbor.jpg');
      expect(resolveSafeDispatchPhotoPath('/og/logbook.jpg')).toBe('/og/logbook.jpg');

      // Malicious / disallowed paths
      const badPaths = [
        null,
        undefined,
        '',
        'https://evil.example/photo.jpg',
        'http://169.254.169.254/latest/meta-data/iam.jpg',
        '//evil.example/photo.png',
        '/images/../secret.jpg',
        '/images/../../etc/passwd.png',
        '/images/%2e%2e/secret.jpg',
        '/images/leg-1\\photo.jpg',
        'data:image/png;base64,iVBORw0KGgo=',
        'javascript:alert(1)//.jpg',
        'file:///etc/passwd.jpg',
        '/images/leg-1/photo.jpg?token=abc',
        '/images/leg-1/photo.svg',
        '/icons/icon-192.png',
        '/images/leg-1/bad\nname.jpg',
      ];

      for (const bad of badPaths) {
        expect(
          resolveSafeDispatchPhotoPath(bad),
          `Expected null for ${String(bad)}`
        ).toBeNull();
      }
    });

    it('escapes XML/XSS payloads, prevents antimeridian wrap streaks, and emits emoji-free SVG & text', () => {
      const maliciousDispatch: VoyageDispatch = {
        id: 'xss-test-1',
        logNumber: 'LOG #999',
        title: '<script>alert("xss")</script> & Squall Line',
        author: 'Capt. <img src=x onerror=alert(1)>',
        role: 'Skipper',
        category: 'passage-log',
        publishedAt: '2028-06-15T14:30:00Z',
        locationLabel: 'Dateline Approach <svg/onload=alert(1)>',
        formattedCoords: "17°45.0'S, 179°30.0'W",
        cumulativeNM: 6850,
        windTelemetry: 'ESE 18 kts',
        seaState: '6 ft trade swell',
        barometerHpa: 1015,
        source: 'Garmin inReach',
        summary: 'Crossing ±180° towards Fiji & checking "rigging" <ok>.',
        body: 'All well aboard.',
        imageUrl: 'https://evil.example/ssrf.jpg',
        voyageId: 'sb-to-south-pacific',
        lat: -17.75,
        lon: -179.5,
      };

      const snapshot: LiveTrackerSnapshot = {
        success: true,
        voyageId: 'sb-to-south-pacific',
        fallback: true,
        hasUnderwayFixes: true,
        freshness: 'live',
        freshnessLabel: 'Live Fix',
        ageMinutes: 5,
        latestPosition: {
          id: 'fix-2',
          voyageId: 'sb-to-south-pacific',
          corridorId: 'tahiti-to-fiji',
          recordedAt: '2028-06-15T14:30:00Z',
          lat: -17.8,
          lon: 179.4,
          sogKts: 7.6,
          cogDeg: 268,
          twsKts: 18,
          twdDeg: 110,
          barometerHpa: 1015,
          vesselStatus: 'underway',
          source: 'garmin-inreach',
          externalFixId: 'inreach-2',
          locationLabel: 'Crossing 180° Meridian',
          note: 'Entering Fiji waters',
        },
        formattedCoords: "17°48.0'S, 179°24.0'E",
        locationLabel: 'Crossing 180° Meridian',
        track: [
          {
            id: 'fix-1',
            voyageId: 'sb-to-south-pacific',
            corridorId: 'tahiti-to-fiji',
            recordedAt: '2028-06-15T06:00:00Z',
            lat: -17.75,
            lon: -179.5,
            sogKts: 7.4,
            cogDeg: 270,
            twsKts: 17,
            twdDeg: 115,
            barometerHpa: 1016,
            vesselStatus: 'underway',
            source: 'garmin-inreach',
            externalFixId: 'inreach-1',
            locationLabel: 'East of Dateline',
            note: null,
          },
          {
            id: 'fix-2',
            voyageId: 'sb-to-south-pacific',
            corridorId: 'tahiti-to-fiji',
            recordedAt: '2028-06-15T14:30:00Z',
            lat: -17.8,
            lon: 179.4,
            sogKts: 7.6,
            cogDeg: 268,
            twsKts: 18,
            twdDeg: 110,
            barometerHpa: 1015,
            vesselStatus: 'underway',
            source: 'garmin-inreach',
            externalFixId: 'inreach-2',
            locationLabel: 'West of Dateline',
            note: null,
          },
        ],
        projection: null,
        dispatches: [],
        feeds: [],
        baselineTelemetry: {
          statusLabel: 'UNDERWAY',
          harborLabel: 'Santa Barbara',
          formattedCoords: "34°24.4'N, 119°41.3'W",
          lat: 34.4067,
          lon: -119.6883,
          cumulativeNM: 6850,
          totalVoyageNM: 7060,
          commsStack: 'Garmin inReach',
          nextMilestone: 'Port Denarau, Fiji',
        },
      };

      const cardData = buildPassageDispatchCardData({
        voyageId: 'sb-to-south-pacific',
        snapshot,
        selectedDispatch: maliciousDispatch,
        weatherRating: 'GO',
      });

      // Malicious external URL rejected -> photoPath null
      expect(cardData.dispatch.photoPath).toBeNull();
      // Antimeridian detected & zero wrap streaks
      expect(cardData.miniTrack.crossesAntimeridian).toBe(true);
      const allLines = [
        ...cardData.miniTrack.plannedPolylines,
        ...cardData.miniTrack.actualPolylines,
      ];
      expect(allLines.length).toBeGreaterThan(0);
      for (const poly of allLines) {
        for (let i = 1; i < poly.length; i += 1) {
          expect(Math.abs(poly[i][0] - poly[i - 1][0])).toBeLessThanOrEqual(
            cardData.miniTrack.width * 0.52
          );
        }
      }

      const svg = renderPassageDispatchCardSvg(cardData);
      expect(svg).toContain('viewBox="0 0 1200 630"');
      expect(svg).toContain('#F2F4E7');
      expect(svg).toContain('#09384E');
      expect(svg).toContain('#D84F29');
      expect(svg).toContain('#C39F58');
      expect(svg).toContain('tabular-nums');
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain('<img ');
      expect(svg).not.toContain('<svg/onload');
      expect(svg).toContain('&lt;SCRIPT&gt;');
      expect(RAW_EMOJI_DINGBAT_REGEX.test(svg)).toBe(false);

      const summaryText = formatPassageDispatchTextSummary(
        cardData,
        'https://sur-la-mer-teal.vercel.app/logbook'
      );
      expect(summaryText).toContain('S/V SUR LA MER');
      expect(summaryText).toContain('Weather Window: [GO]');
      expect(summaryText).toContain('https://sur-la-mer-teal.vercel.app/logbook');
      expect(RAW_EMOJI_DINGBAT_REGEX.test(summaryText)).toBe(false);
    });
  });

  describe('GET /api/logbook/dispatch-card', () => {
    it('returns valid 200 image/png with PNG magic signature and cache headers', async () => {
      const res = await dispatchCardGET(
        makeReq('/api/logbook/dispatch-card?voyageId=sb-to-amalfi-2027&weatherRating=GO')
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('image/png');
      expect(res.headers.get('cache-control')).toContain('s-maxage=300');

      const bytes = new Uint8Array(await res.arrayBuffer());
      expect(bytes.length).toBeGreaterThan(1000);
      // PNG signature: 89 50 4E 47 (\x89PNG)
      expect(bytes[0]).toBe(0x89);
      expect(bytes[1]).toBe(0x50);
      expect(bytes[2]).toBe(0x4e);
      expect(bytes[3]).toBe(0x47);
    });

    it('returns 200 image/svg+xml with sandbox CSP, nosniff, and cache headers for format=svg', async () => {
      const res = await dispatchCardGET(
        makeReq(
          '/api/logbook/dispatch-card?voyageId=sb-to-south-pacific&format=svg&weatherRating=NO_GO'
        )
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/svg+xml; charset=utf-8');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
      expect(res.headers.get('content-security-policy')).toContain('sandbox');
      expect(res.headers.get('cache-control')).toContain('s-maxage=300');

      const svgText = await res.text();
      expect(svgText).toContain('<svg');
      expect(svgText).toContain('NO-GO ADVISORY');
      expect(RAW_EMOJI_DINGBAT_REGEX.test(svgText)).toBe(false);
    });

    it('returns 400 with no-store on invalid or prototype-polluted query params', async () => {
      const badUrls = [
        '/api/logbook/dispatch-card?__proto__=1',
        '/api/logbook/dispatch-card?voyageId=constructor',
        '/api/logbook/dispatch-card?voyageId=not-a-real-voyage',
        '/api/logbook/dispatch-card?format=html',
        '/api/logbook/dispatch-card?weatherRating=HURRICANE',
        '/api/logbook/dispatch-card?dispatchId=../etc/passwd',
        '/api/logbook/dispatch-card?extraParam=1',
      ];

      for (const url of badUrls) {
        const res = await dispatchCardGET(makeReq(url));
        expect(res.status, `Expected 400 for ${url}`).toBe(400);
        expect(res.headers.get('cache-control')).toContain('no-store');
      }
    });
  });
});
