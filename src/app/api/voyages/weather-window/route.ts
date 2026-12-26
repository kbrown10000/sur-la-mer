import { NextRequest, NextResponse } from 'next/server';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { fetchNodeBuoyObservation } from '@/lib/buoy-adapter';
import { metersToFeet } from '@/lib/marine-weather';
import { resolveVesselProfileByKey } from '@/lib/voyage-dossier';
import {
  createClimatologyFallbackWindow,
  evaluateDepartureWindows,
  sampleCorridorWeatherPoints,
} from '@/lib/weather-router';
import type {
  CorridorWeatherWindowResponse,
  SamplePoint7DayForecast,
} from '@/types/weather-router';
import type { VesselEnvelope } from '@/types/yacht';

export const revalidate = 900;

const CACHE_CONTROL_HEADER =
  'public, s-maxage=900, stale-while-revalidate=1800';
const OPEN_METEO_TIMEOUT_MS = 6000;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

interface OpenMeteoForecastItem {
  hourly?: {
    time?: unknown;
    wind_speed_10m?: unknown;
    wind_direction_10m?: unknown;
    wind_gusts_10m?: unknown;
    pressure_msl?: unknown;
  };
}

interface OpenMeteoMarineItem {
  hourly?: {
    time?: unknown;
    wave_height?: unknown;
    wave_direction?: unknown;
    wave_period?: unknown;
    swell_wave_height?: unknown;
    swell_wave_direction?: unknown;
    swell_wave_period?: unknown;
  };
}

function resolveVesselParam(raw: string | null): VesselEnvelope | null {
  if (raw === null || raw === '') {
    return resolveVesselProfileByKey('sur-la-mer');
  }
  const trimmed = raw.trim();
  if (trimmed === 'sur-la-mer' || trimmed === 'jeanneau-so-49') {
    return resolveVesselProfileByKey('sur-la-mer');
  }
  if (trimmed === 'shoal-cruiser' || trimmed === 'shoal-cruiser-32') {
    return resolveVesselProfileByKey('shoal-cruiser');
  }
  return null;
}

function toNullableNumberArray(
  raw: unknown,
  expectedLength: number
): Array<number | null> {
  const arr = Array.isArray(raw) ? raw : [];
  const out: Array<number | null> = new Array(expectedLength);
  for (let i = 0; i < expectedLength; i++) {
    const v = arr[i];
    out[i] = typeof v === 'number' && Number.isFinite(v) ? v : null;
  }
  return out;
}

function normalizeOpenMeteoArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) {
    return raw as T[];
  }
  if (raw && typeof raw === 'object') {
    return [raw as T];
  }
  return [];
}

function alignMarineHourlyToForecast(
  forecastTimes: string[],
  marineItem: OpenMeteoMarineItem | undefined
): {
  waveHeightFt: Array<number | null> | null;
  wavePeriodSec: Array<number | null> | null;
  swellHeightFt: Array<number | null> | null;
  swellPeriodSec: Array<number | null> | null;
  swellDirectionDeg: Array<number | null> | null;
  hasAnyWaveData: boolean;
} {
  const marineHourly = marineItem?.hourly;
  if (!marineHourly || !Array.isArray(marineHourly.time)) {
    return {
      waveHeightFt: null,
      wavePeriodSec: null,
      swellHeightFt: null,
      swellPeriodSec: null,
      swellDirectionDeg: null,
      hasAnyWaveData: false,
    };
  }

  const marineTimes = marineHourly.time as unknown[];
  const timeToIdx = new Map<string, number>();
  for (let i = 0; i < marineTimes.length; i++) {
    const stamp = marineTimes[i];
    if (typeof stamp === 'string') {
      timeToIdx.set(stamp, i);
    }
  }

  const rawWaveM = Array.isArray(marineHourly.wave_height)
    ? marineHourly.wave_height
    : [];
  const rawWavePeriod = Array.isArray(marineHourly.wave_period)
    ? marineHourly.wave_period
    : [];
  const rawSwellM = Array.isArray(marineHourly.swell_wave_height)
    ? marineHourly.swell_wave_height
    : [];
  const rawSwellPeriod = Array.isArray(marineHourly.swell_wave_period)
    ? marineHourly.swell_wave_period
    : [];
  const rawSwellDir = Array.isArray(marineHourly.swell_wave_direction)
    ? marineHourly.swell_wave_direction
    : [];

  const len = forecastTimes.length;
  const waveHeightFt: Array<number | null> = new Array(len).fill(null);
  const wavePeriodSec: Array<number | null> = new Array(len).fill(null);
  const swellHeightFt: Array<number | null> = new Array(len).fill(null);
  const swellPeriodSec: Array<number | null> = new Array(len).fill(null);
  const swellDirectionDeg: Array<number | null> = new Array(len).fill(null);

  let hasAnyWaveData = false;

  for (let i = 0; i < len; i++) {
    const mIdx = timeToIdx.get(forecastTimes[i]);
    // Hours beyond Marine's 192h forecast_days=8 tail remain strictly null (never coerced to 0)
    if (mIdx === undefined) continue;

    const wM = rawWaveM[mIdx];
    if (typeof wM === 'number' && Number.isFinite(wM) && wM >= 0 && wM <= 40) {
      const ft = metersToFeet(wM);
      waveHeightFt[i] = ft;
      if (ft !== null) hasAnyWaveData = true;
    }

    const wP = rawWavePeriod[mIdx];
    if (typeof wP === 'number' && Number.isFinite(wP) && wP > 0) {
      wavePeriodSec[i] = Math.round(wP * 10) / 10;
    }

    const sM = rawSwellM[mIdx];
    if (typeof sM === 'number' && Number.isFinite(sM) && sM >= 0 && sM <= 40) {
      const ft = metersToFeet(sM);
      swellHeightFt[i] = ft;
      if (ft !== null) hasAnyWaveData = true;
    }

    const sP = rawSwellPeriod[mIdx];
    if (typeof sP === 'number' && Number.isFinite(sP) && sP > 0) {
      swellPeriodSec[i] = Math.round(sP * 10) / 10;
    }

    const sD = rawSwellDir[mIdx];
    if (typeof sD === 'number' && Number.isFinite(sD)) {
      swellDirectionDeg[i] = Math.round(((sD % 360) + 360) % 360) % 360;
    }
  }

  return {
    waveHeightFt: hasAnyWaveData ? waveHeightFt : null,
    wavePeriodSec: hasAnyWaveData ? wavePeriodSec : null,
    swellHeightFt: hasAnyWaveData ? swellHeightFt : null,
    swellPeriodSec: hasAnyWaveData ? swellPeriodSec : null,
    swellDirectionDeg: hasAnyWaveData ? swellDirectionDeg : null,
    hasAnyWaveData,
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;

  const rawEdgeId = searchParams.get('edgeId')?.trim() ?? '';
  if (
    !rawEdgeId ||
    FORBIDDEN_KEYS.has(rawEdgeId) ||
    !CORRIDOR_EDGE_MAP.has(rawEdgeId)
  ) {
    return NextResponse.json(
      { error: 'Invalid or unknown corridor edgeId' },
      { status: 400 }
    );
  }

  const rawDirection = searchParams.get('direction');
  if (
    rawDirection !== null &&
    rawDirection !== '' &&
    rawDirection !== 'forward' &&
    rawDirection !== 'reverse'
  ) {
    return NextResponse.json(
      { error: 'Invalid direction; expected forward or reverse' },
      { status: 400 }
    );
  }
  const direction: 'forward' | 'reverse' =
    rawDirection === 'reverse' ? 'reverse' : 'forward';

  const vessel = resolveVesselParam(searchParams.get('vessel'));
  if (!vessel) {
    return NextResponse.json(
      {
        error:
          'Invalid vessel profile; expected sur-la-mer, shoal-cruiser, jeanneau-so-49, or shoal-cruiser-32',
      },
      { status: 400 }
    );
  }

  const edge = CORRIDOR_EDGE_MAP.get(rawEdgeId)!;
  const samplePoints = sampleCorridorWeatherPoints(edge, direction, 5);
  const isInlandCorridor = samplePoints.every((pt) => pt.isInland);
  const marinePoints = samplePoints.filter((pt) => !pt.isInland);

  const fromNodeId =
    direction === 'reverse' ? edge.toNodeId : edge.fromNodeId;
  const toNodeId =
    direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;

  // Hardcoded SSRF-safe Open-Meteo HTTPS endpoints
  const forecastLats = samplePoints.map((p) => p.lat.toFixed(4)).join(',');
  const forecastLons = samplePoints.map((p) => p.lon.toFixed(4)).join(',');
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${forecastLats}&longitude=${forecastLons}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl&wind_speed_unit=kn&timezone=GMT&forecast_days=10`;

  const marineUrl =
    marinePoints.length > 0
      ? `https://marine-api.open-meteo.com/v1/marine?latitude=${marinePoints
          .map((p) => p.lat.toFixed(4))
          .join(',')}&longitude=${marinePoints
          .map((p) => p.lon.toFixed(4))
          .join(
            ','
          )}&hourly=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period&timezone=GMT&forecast_days=8`
      : null;

  // Max 4 parallel outbound requests total (Forecast, optional Marine, Origin Buoy, Dest Buoy)
  const [forecastSettled, marineSettled, originBuoySettled, destBuoySettled] =
    await Promise.allSettled([
      fetch(forecastUrl, {
        signal: AbortSignal.timeout(OPEN_METEO_TIMEOUT_MS),
        next: { revalidate: 900 },
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(`Open-Meteo Forecast HTTP ${res.status}`);
        }
        return res.json();
      }),
      marineUrl
        ? fetch(marineUrl, {
            signal: AbortSignal.timeout(OPEN_METEO_TIMEOUT_MS),
            next: { revalidate: 900 },
          }).then(async (res) => {
            if (!res.ok) {
              throw new Error(`Open-Meteo Marine HTTP ${res.status}`);
            }
            return res.json();
          })
        : Promise.resolve(null),
      fetchNodeBuoyObservation(fromNodeId, 6),
      fetchNodeBuoyObservation(toNodeId, 6),
    ]);

  const fallbackResponse = (reason: string) =>
    NextResponse.json(
      createClimatologyFallbackWindow(edge, direction, vessel, reason),
      {
        status: 200,
        headers: { 'Cache-Control': CACHE_CONTROL_HEADER },
      }
    );

  if (forecastSettled.status !== 'fulfilled') {
    return fallbackResponse(
      forecastSettled.reason instanceof Error
        ? forecastSettled.reason.message
        : 'Open-Meteo Forecast upstream unavailable'
    );
  }

  const forecastItems = normalizeOpenMeteoArray<OpenMeteoForecastItem>(
    forecastSettled.value
  );
  if (
    forecastItems.length === 0 ||
    forecastItems.length < samplePoints.length
  ) {
    return fallbackResponse('Open-Meteo Forecast returned incomplete coordinates');
  }

  const marineItems =
    marineUrl && marineSettled.status === 'fulfilled'
      ? normalizeOpenMeteoArray<OpenMeteoMarineItem>(marineSettled.value)
      : [];
  let marineDegraded =
    Boolean(marineUrl) &&
    (marineSettled.status !== 'fulfilled' ||
      marineItems.length < marinePoints.length);

  const marineIndexByPointIndex = new Map<number, number>();
  marinePoints.forEach((pt, mIdx) => {
    marineIndexByPointIndex.set(pt.index, mIdx);
  });

  const sampleForecasts: SamplePoint7DayForecast[] = [];
  for (let i = 0; i < samplePoints.length; i++) {
    const pt = samplePoints[i];
    const fItem = forecastItems[i];
    const rawTime = fItem?.hourly?.time;

    if (!Array.isArray(rawTime) || rawTime.length < 24) {
      return fallbackResponse('Open-Meteo Forecast hourly timeline malformed');
    }

    if (
      !rawTime.every(
        (t): t is string => typeof t === 'string' && t.length > 0
      )
    ) {
      return fallbackResponse('Open-Meteo Forecast hourly timestamps invalid');
    }
    const hourlyTimeUtc: string[] = rawTime;

    const windSpeedKts = toNullableNumberArray(
      fItem.hourly?.wind_speed_10m,
      hourlyTimeUtc.length
    );
    const hasAnyWind = windSpeedKts.some((v) => v !== null);
    if (!hasAnyWind) {
      return fallbackResponse('Open-Meteo Forecast missing wind speed series');
    }

    const windDirectionDeg = toNullableNumberArray(
      fItem.hourly?.wind_direction_10m,
      hourlyTimeUtc.length
    );
    const windGustKts = toNullableNumberArray(
      fItem.hourly?.wind_gusts_10m,
      hourlyTimeUtc.length
    );
    const pressureHpa = toNullableNumberArray(
      fItem.hourly?.pressure_msl,
      hourlyTimeUtc.length
    );

    const mIdx = marineIndexByPointIndex.get(pt.index);
    if (pt.isInland || mIdx === undefined) {
      sampleForecasts.push({
        pointIndex: pt.index,
        hourlyTimeUtc,
        windSpeedKts,
        windDirectionDeg,
        windGustKts,
        pressureHpa,
        waveHeightFt: null,
        wavePeriodSec: null,
        swellHeightFt: null,
        swellPeriodSec: null,
        swellDirectionDeg: null,
      });
    } else {
      const aligned = alignMarineHourlyToForecast(
        hourlyTimeUtc,
        marineItems[mIdx]
      );
      if (!aligned.hasAnyWaveData) {
        marineDegraded = true;
      }
      sampleForecasts.push({
        pointIndex: pt.index,
        hourlyTimeUtc,
        windSpeedKts,
        windDirectionDeg,
        windGustKts,
        pressureHpa,
        waveHeightFt: aligned.waveHeightFt,
        wavePeriodSec: aligned.wavePeriodSec,
        swellHeightFt: aligned.swellHeightFt,
        swellPeriodSec: aligned.swellPeriodSec,
        swellDirectionDeg: aligned.swellDirectionDeg,
      });
    }
  }

  const buoyOrigin =
    originBuoySettled.status === 'fulfilled' ? originBuoySettled.value : null;
  const buoyDest =
    destBuoySettled.status === 'fulfilled' ? destBuoySettled.value : null;

  const analysis = evaluateDepartureWindows({
    edge,
    direction,
    vessel,
    samplePoints,
    sampleForecasts,
    buoyOrigin,
    buoyDest,
  });

  const payload: CorridorWeatherWindowResponse = {
    ...analysis,
    status: !isInlandCorridor && marineDegraded ? 'partial' : 'live',
    fetchedAt: new Date().toISOString(),
  };

  return NextResponse.json(payload, {
    status: 200,
    headers: { 'Cache-Control': CACHE_CONTROL_HEADER },
  });
}
