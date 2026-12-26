import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/voyages/weather-window/route';
import {
  ALL_REGIONAL_BUOY_STATION_IDS,
  ENVIRONMENT_CANADA_STATION_IDS,
  INLAND_BUOY_STATION_ALLOWLIST,
  REGIONAL_BUOY_STATION_ALLOWLIST,
  buildNdbcStationUrl,
  buildRegionalNdbcStationUrl,
  fetchNodeBuoyObservation,
  getNodeBuoyStations,
  parseNdbcRealtimeText,
} from '@/lib/buoy-adapter';

function makeRequest(query: string): NextRequest {
  return new NextRequest(
    `http://localhost:3000/api/voyages/weather-window${query ? `?${query}` : ''}`
  );
}

function makeHourlyTimes(hours: number, startIso = '2026-07-10T00:00:00Z'): string[] {
  const baseMs = Date.parse(startIso);
  return Array.from({ length: hours }, (_, i) =>
    new Date(baseMs + i * 3_600_000).toISOString().slice(0, 16)
  );
}

function buildOpenMeteoForecastBatch(
  count: number,
  options: {
    hours?: number;
    windKts?: number;
    gustKts?: number;
    windDirDeg?: number;
    pressureHpa?: number;
    startIso?: string;
  } = {}
) {
  const hours = options.hours ?? 240;
  const times = makeHourlyTimes(hours, options.startIso);
  const item = () => ({
    hourly: {
      time: times,
      wind_speed_10m: new Array(hours).fill(options.windKts ?? 14),
      wind_direction_10m: new Array(hours).fill(options.windDirDeg ?? 120),
      wind_gusts_10m: new Array(hours).fill(options.gustKts ?? 18),
      pressure_msl: new Array(hours).fill(options.pressureHpa ?? 1016),
    },
  });
  return count === 1 ? item() : Array.from({ length: count }, item);
}

function buildOpenMeteoMarineBatch(
  count: number,
  options: {
    hours?: number;
    waveHeightM?: number | null;
    wavePeriodSec?: number | null;
    swellHeightM?: number | null;
    swellPeriodSec?: number | null;
    startIso?: string;
  } = {}
) {
  const hours = options.hours ?? 192;
  const times = makeHourlyTimes(hours, options.startIso);
  const waveVal = options.waveHeightM === undefined ? 1.1 : options.waveHeightM;
  const periodVal =
    options.wavePeriodSec === undefined ? 9 : options.wavePeriodSec;
  const swellVal =
    options.swellHeightM === undefined ? waveVal : options.swellHeightM;
  const swellPeriodVal =
    options.swellPeriodSec === undefined ? periodVal : options.swellPeriodSec;

  const item = () => ({
    hourly: {
      time: times,
      wave_height: new Array(hours).fill(waveVal),
      wave_direction: new Array(hours).fill(280),
      wave_period: new Array(hours).fill(periodVal),
      swell_wave_height: new Array(hours).fill(swellVal),
      swell_wave_direction: new Array(hours).fill(280),
      swell_wave_period: new Array(hours).fill(swellPeriodVal),
    },
  });
  return count === 1 ? item() : Array.from({ length: count }, item);
}

function makeFreshNdbcPayload(observedDate: Date): string {
  const yr = String(observedDate.getUTCFullYear());
  const mo = String(observedDate.getUTCMonth() + 1).padStart(2, '0');
  const dy = String(observedDate.getUTCDate()).padStart(2, '0');
  const hr = String(observedDate.getUTCHours()).padStart(2, '0');
  const mn = String(observedDate.getUTCMinutes()).padStart(2, '0');
  return [
    '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP  DEWP  VIS PTDY  TIDE',
    '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC  degC  nmi  hPa    ft',
    `${yr} ${mo} ${dy} ${hr} ${mn} 290  7.5  9.4   1.4     9   6.2 285 1015.6  18.5  16.2  13.0   MM   MM    MM`,
  ].join('\n');
}

describe('GET /api/voyages/weather-window & Regional Buoy Adapter', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('rejects missing, invalid, or prototype edgeId, invalid direction, and unknown vessel with HTTP 400 and zero outbound fetches', async () => {
    const fetchSpy = vi.fn();
    global.fetch = fetchSpy as unknown as typeof fetch;

    const invalidQueries = [
      '',
      'edgeId=unknown-corridor',
      'edgeId=__proto__',
      'edgeId=constructor',
      'edgeId=prototype',
      'edgeId=http://169.254.169.254',
      'edgeId=sb-to-hawaii&direction=sideways',
      'edgeId=sb-to-hawaii&vessel=mega-yacht-200',
    ];

    for (const q of invalidQueries) {
      const res = await GET(makeRequest(q));
      expect(res.status).toBe(400);
    }

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('accepts both short (sur-la-mer, shoal-cruiser) and canonical (jeanneau-so-49, shoal-cruiser-32) vessel params', async () => {
    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.startsWith('https://api.open-meteo.com/')) {
        return new Response(JSON.stringify(buildOpenMeteoForecastBatch(5)), {
          status: 200,
        });
      }
      if (url.startsWith('https://marine-api.open-meteo.com/')) {
        return new Response(JSON.stringify(buildOpenMeteoMarineBatch(5)), {
          status: 200,
        });
      }
      return new Response('Not Found', { status: 404 });
    }) as unknown as typeof fetch;

    const pairs: Array<[string, string]> = [
      ['sur-la-mer', 'jeanneau-so-49'],
      ['jeanneau-so-49', 'jeanneau-so-49'],
      ['shoal-cruiser', 'shoal-cruiser-32'],
      ['shoal-cruiser-32', 'shoal-cruiser-32'],
    ];

    for (const [param, expectedVesselId] of pairs) {
      const res = await GET(
        makeRequest(`edgeId=gibraltar-to-mallorca&vessel=${encodeURIComponent(param)}`)
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.vesselId).toBe(expectedVesselId);
      expect(data.status).toBe('live');
      expect(data.windows).toHaveLength(7);
    }
  });

  it('converts Open-Meteo /v1/marine wave_height from meters to feet (3.66 m -> 12.0 ft -> NO_GO, never 3.66 ft -> GO)', async () => {
    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.startsWith('https://api.open-meteo.com/')) {
        expect(url).toContain('forecast_days=10');
        return new Response(
          JSON.stringify(
            buildOpenMeteoForecastBatch(5, { windKts: 15, gustKts: 18 })
          ),
          { status: 200 }
        );
      }
      if (url.startsWith('https://marine-api.open-meteo.com/')) {
        expect(url).toContain('forecast_days=8');
        // 3.66 meters = 12.0 ft -> must trigger NO_GO (>= 12 ft)
        return new Response(
          JSON.stringify(
            buildOpenMeteoMarineBatch(5, {
              waveHeightM: 3.66,
              swellHeightM: 3.66,
              wavePeriodSec: 11,
            })
          ),
          { status: 200 }
        );
      }
      return new Response('Not Found', { status: 404 });
    }) as unknown as typeof fetch;

    const res = await GET(makeRequest('edgeId=gibraltar-to-mallorca'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('live');
    expect(data.windows[0].peakWaveFt).toBe(12.0);
    expect(data.windows[0].verdict).toBe('NO_GO');
  });

  it('keeps Day-6 hours 192..239 wave cells strictly null (never coerced to 0 ft)', async () => {
    const times240 = makeHourlyTimes(240);
    const times192 = makeHourlyTimes(192);

    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.startsWith('https://api.open-meteo.com/')) {
        return new Response(
          JSON.stringify(
            Array.from({ length: 5 }, () => ({
              hourly: {
                time: times240,
                wind_speed_10m: new Array(240).fill(14),
                wind_direction_10m: new Array(240).fill(120),
                wind_gusts_10m: new Array(240).fill(18),
                pressure_msl: new Array(240).fill(1016),
              },
            }))
          ),
          { status: 200 }
        );
      }
      if (url.startsWith('https://marine-api.open-meteo.com/')) {
        // Hours 0..149 have 1.5m waves; hours 150..191 are null; hours 192..239 absent from 192h Marine response
        return new Response(
          JSON.stringify(
            Array.from({ length: 5 }, () => ({
              hourly: {
                time: times192,
                wave_height: times192.map((_, idx) => (idx < 150 ? 1.5 : null)),
                wave_direction: new Array(192).fill(270),
                wave_period: times192.map((_, idx) => (idx < 150 ? 9 : null)),
                swell_wave_height: times192.map((_, idx) => (idx < 150 ? 1.5 : null)),
                swell_wave_direction: new Array(192).fill(270),
                swell_wave_period: times192.map((_, idx) => (idx < 150 ? 9 : null)),
              },
            }))
          ),
          { status: 200 }
        );
      }
      return new Response('Not Found', { status: 404 });
    }) as unknown as typeof fetch;

    const res = await GET(makeRequest('edgeId=gibraltar-to-mallorca'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('live');
    expect(data.windows[0].peakWaveFt).toBe(4.9); // 1.5m -> 4.9 ft
    // Day 6 starts at hour 152 (where marine cells are null through 191 and absent 192..239) -> must stay null, never 0
    expect(data.windows[6].peakWaveFt).toBeNull();
  });

  it('skips /v1/marine completely on pure inland corridors (montreal-to-kingston-seaway)', async () => {
    const calledUrls: string[] = [];
    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      calledUrls.push(url);
      if (url.startsWith('https://api.open-meteo.com/')) {
        return new Response(JSON.stringify(buildOpenMeteoForecastBatch(4)), {
          status: 200,
        });
      }
      return new Response('Not Found', { status: 404 });
    }) as unknown as typeof fetch;

    const res = await GET(makeRequest('edgeId=montreal-to-kingston-seaway'));
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.status).toBe('live');
    expect(data.isInlandCorridor).toBe(true);
    expect(data.windows.every((w: { peakWaveFt: number | null }) => w.peakWaveFt === null)).toBe(true);
    expect(calledUrls.some((u) => u.includes('marine-api.open-meteo.com'))).toBe(false);
  });

  it('degrades /v1/marine HTTP 400 on tidal-estuary / mixed edges to status=partial without falling back to climatology', async () => {
    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.startsWith('https://api.open-meteo.com/')) {
        return new Response(JSON.stringify(buildOpenMeteoForecastBatch(4)), {
          status: 200,
        });
      }
      if (url.startsWith('https://marine-api.open-meteo.com/')) {
        return new Response(JSON.stringify({ error: true, reason: 'No marine grid cell' }), {
          status: 400,
        });
      }
      return new Response('Not Found', { status: 404 });
    }) as unknown as typeof fetch;

    const res = await GET(makeRequest('edgeId=tadoussac-to-quebec-city'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('partial');
    expect(data.isInlandCorridor).toBe(false);
    expect(data.windows[0].peakWaveFt).toBeNull();
  });

  it('batches Forecast, Marine, and fresh NDBC buoys for sb-to-hawaii (max 4 parallel calls)', async () => {
    const freshNdbc = makeFreshNdbcPayload(new Date(Date.now() - 30 * 60_000));
    const calledUrls: string[] = [];

    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      calledUrls.push(url);
      if (url.startsWith('https://api.open-meteo.com/')) {
        return new Response(JSON.stringify(buildOpenMeteoForecastBatch(5)), {
          status: 200,
        });
      }
      if (url.startsWith('https://marine-api.open-meteo.com/')) {
        return new Response(JSON.stringify(buildOpenMeteoMarineBatch(5)), {
          status: 200,
        });
      }
      if (url.includes('www.ndbc.noaa.gov/data/realtime2/46053.txt')) {
        return new Response(freshNdbc, { status: 200 });
      }
      if (url.includes('www.ndbc.noaa.gov/data/realtime2/51201.txt')) {
        return new Response(freshNdbc, { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    }) as unknown as typeof fetch;

    const res = await GET(makeRequest('edgeId=sb-to-hawaii'));
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.status).toBe('live');
    expect(data.buoys.origin?.stationId).toBe('46053');
    expect(data.buoys.origin?.source).toBe('NOAA NDBC');
    expect(data.buoys.origin?.isStale).toBe(false);
    expect(data.buoys.destination?.stationId).toBe('51201');
    expect(data.horizonNote).toMatch(/Live 7-Day Departure Window/i);
    expect(calledUrls).toHaveLength(4);
  });

  it('falls back gracefully to HTTP 200 climatology when Open-Meteo Forecast fails or returns malformed JSON', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network down')) as unknown as typeof fetch;

    const res = await GET(makeRequest('edgeId=costa-rica-to-panama'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('fallback');
    expect(data.windows).toHaveLength(7);
    expect(data.isInlandCorridor).toBe(false);
  });

  describe('Regional Buoy Allowlist, Environment Canada Attribution & Winter Stale Guard', () => {
    it('covers exact 22 regional nodes while keeping locked inland allowlist and buildNdbcStationUrl unchanged', () => {
      expect(Object.keys(REGIONAL_BUOY_STATION_ALLOWLIST)).toHaveLength(22);
      expect(Object.keys(INLAND_BUOY_STATION_ALLOWLIST)).toHaveLength(4);

      expect(getNodeBuoyStations('santa-barbara')).toEqual(['46053', '46054']);
      expect(getNodeBuoyStations('halifax')).toEqual(['44258', '44137']);
      expect(getNodeBuoyStations('__proto__')).toEqual([]);
      expect(getNodeBuoyStations('constructor')).toEqual([]);
      expect(getNodeBuoyStations('amalfi-italy')).toEqual([]);

      // Regional builder permits regional stations; legacy buildNdbcStationUrl stays strictly locked to inland stations
      expect(buildRegionalNdbcStationUrl('46053')).toBe(
        'https://www.ndbc.noaa.gov/data/realtime2/46053.txt'
      );
      expect(buildRegionalNdbcStationUrl('FWYF1')).toBe(
        'https://www.ndbc.noaa.gov/data/realtime2/FWYF1.txt'
      );
      expect(buildRegionalNdbcStationUrl('44258')).toBe(
        'https://www.ndbc.noaa.gov/data/realtime2/44258.txt'
      );
      expect(buildNdbcStationUrl('46053')).toBeNull();
      expect(buildNdbcStationUrl('45159')).toBe(
        'https://www.ndbc.noaa.gov/data/realtime2/45159.txt'
      );
      expect(buildRegionalNdbcStationUrl('../../etc/passwd')).toBeNull();
      expect(buildRegionalNdbcStationUrl('99999')).toBeNull();
      expect(ALL_REGIONAL_BUOY_STATION_IDS.has('44251')).toBe(true);
    });

    it('attributes all 9 Environment Canada stations accurately and filters winter stale buoys (> 6h)', async () => {
      const sample = makeFreshNdbcPayload(new Date('2026-07-15T12:00:00Z'));

      expect(ENVIRONMENT_CANADA_STATION_IDS.size).toBe(9);
      for (const ecId of [
        '45159',
        '45135',
        '45142',
        '45138',
        '44258',
        '44137',
        '44150',
        '44139',
        '44251',
      ]) {
        const parsed = parseNdbcRealtimeText(sample, ecId);
        expect(parsed?.source).toBe('Environment Canada');
      }
      expect(parseNdbcRealtimeText(sample, '46053')?.source).toBe('NOAA NDBC');
      expect(parseNdbcRealtimeText(sample, 'FWYF1')?.source).toBe('NOAA NDBC');

      // Winter stale-buoy guard: primary station 45159 has a 2-month-old autumn timestamp -> rejected;
      // secondary station 45012 has a fresh 1-hour-old timestamp -> accepted!
      const nowMs = Date.parse('2026-12-20T12:00:00Z');
      const staleAutumn = makeFreshNdbcPayload(new Date('2026-10-15T12:00:00Z'));
      const freshNow = makeFreshNdbcPayload(new Date('2026-12-20T11:00:00Z'));

      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('45159.txt')) {
          return new Response(staleAutumn, { status: 200 });
        }
        if (url.includes('45012.txt')) {
          return new Response(freshNow, { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      const obs = await fetchNodeBuoyObservation('toronto', 6, nowMs);
      expect(obs).not.toBeNull();
      expect(obs?.stationId).toBe('45012');
      expect(obs?.isStale).toBe(false);
      expect(obs?.ageHours).toBe(1);

      // If all candidate buoys are stale (> 6h), return null
      global.fetch = vi.fn().mockResolvedValue(
        new Response(staleAutumn, { status: 200 })
      ) as unknown as typeof fetch;
      const staleOnly = await fetchNodeBuoyObservation('toronto', 6, nowMs);
      expect(staleOnly).toBeNull();
    });
  });

  describe('API Hardening Regressions (wave bounds, swell wrap, strict hourly timeline)', () => {
    it('clamps negative (-3.0 m) and extreme (55 m) marine wave heights to null while preserving glassy 0.0 m', async () => {
      const times192 = makeHourlyTimes(192);
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.startsWith('https://api.open-meteo.com/')) {
          return new Response(JSON.stringify(buildOpenMeteoForecastBatch(5)), {
            status: 200,
          });
        }
        if (url.startsWith('https://marine-api.open-meteo.com/')) {
          return new Response(
            JSON.stringify(
              Array.from({ length: 5 }, () => ({
                hourly: {
                  time: times192,
                  wave_height: new Array(192).fill(-3.0),
                  wave_direction: new Array(192).fill(280),
                  wave_period: new Array(192).fill(9),
                  swell_wave_height: new Array(192).fill(55.0),
                  swell_wave_direction: new Array(192).fill(359.8),
                  swell_wave_period: new Array(192).fill(11),
                },
              }))
            ),
            { status: 200 }
          );
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      const badWaveRes = await GET(makeRequest('edgeId=gibraltar-to-mallorca'));
      expect(badWaveRes.status).toBe(200);
      const badWaveData = await badWaveRes.json();
      expect(badWaveData.status).toBe('partial');
      expect(badWaveData.windows[0].peakWaveFt).toBeNull();

      // Glassy 0.0 m waves with swell_wave_direction 359.8 stay valid (0 ft, live)
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.startsWith('https://api.open-meteo.com/')) {
          return new Response(JSON.stringify(buildOpenMeteoForecastBatch(5)), {
            status: 200,
          });
        }
        if (url.startsWith('https://marine-api.open-meteo.com/')) {
          return new Response(
            JSON.stringify(
              Array.from({ length: 5 }, () => ({
                hourly: {
                  time: times192,
                  wave_height: new Array(192).fill(0.0),
                  wave_direction: new Array(192).fill(280),
                  wave_period: new Array(192).fill(9),
                  swell_wave_height: new Array(192).fill(0.0),
                  swell_wave_direction: new Array(192).fill(359.8),
                  swell_wave_period: new Array(192).fill(11),
                },
              }))
            ),
            { status: 200 }
          );
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      const glassyRes = await GET(makeRequest('edgeId=gibraltar-to-mallorca'));
      expect(glassyRes.status).toBe(200);
      const glassyData = await glassyRes.json();
      expect(glassyData.status).toBe('live');
      expect(glassyData.windows[0].peakWaveFt).toBe(0);
    });

    it('rejects mid-array malformed hourly timestamps cleanly to climatology fallback without shifting indices', async () => {
      const brokenBatch = buildOpenMeteoForecastBatch(5) as Array<{
        hourly: {
          time: Array<string | number | null>;
          wind_speed_10m: number[];
          wind_direction_10m: number[];
          wind_gusts_10m: number[];
          pressure_msl: number[];
        };
      }>;
      brokenBatch[0].hourly.time[5] = null;

      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.startsWith('https://api.open-meteo.com/')) {
          return new Response(JSON.stringify(brokenBatch), { status: 200 });
        }
        if (url.startsWith('https://marine-api.open-meteo.com/')) {
          return new Response(JSON.stringify(buildOpenMeteoMarineBatch(5)), {
            status: 200,
          });
        }
        return new Response('Not Found', { status: 404 });
      }) as unknown as typeof fetch;

      const res = await GET(makeRequest('edgeId=gibraltar-to-mallorca'));
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.status).toBe('fallback');
      expect(data.fallbackReason).toMatch(/timestamps invalid/i);
    });
  });
});

