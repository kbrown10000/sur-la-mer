import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import {
  FLAGSHIP_VOYAGE_ID,
  FLAGSHIP_VOYAGE_SCENARIO,
} from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { resolveKnownVoyageById } from '@/data/network/voyage-presets';
import {
  addFallbackLogbookDispatch,
  getFallbackLogbookDispatches,
} from '@/lib/logbook-store';
import { metersToFeet } from '@/lib/marine-weather';
import { formatDDM } from '@/lib/nautical-gpx';
import { projectPositionOntoScenario } from '@/lib/tracker-math';
import {
  clampDispatchBarometerHpa,
  getLiveTrackerPositions,
  redactTrackerSyncStatus,
} from '@/lib/tracker-store';
import { resolveVesselProfileByKey } from '@/lib/voyage-dossier';
import {
  evaluateDepartureWindows,
  sampleCorridorWeatherPoints,
} from '@/lib/weather-router';
import type { DispatchCardWeatherRating } from '@/lib/dispatch-card';
import type { VoyageDispatch } from '@/types/logbook';
import type { CorridorEdge, VoyageScenario } from '@/types/routing';
import type { SamplePoint7DayForecast } from '@/types/weather-router';

const PASSAGE_WATCH_TIMEOUT_MS = 8000;
export const DETERIORATING_GUST_THRESHOLD_KTS = 30;
export const DETERIORATING_WAVE_THRESHOLD_FT = 10;

const OPEN_METEO_ISO_TIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|([+-])(\d{2}):(\d{2}))?$/;

function isValidOpenMeteoIsoTime(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = OPEN_METEO_ISO_TIME_REGEX.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] !== undefined ? Number(match[6]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return false;
  }

  if (match[8] !== undefined || match[9] !== undefined) {
    const tzHour = Number(match[8]);
    const tzMinute = Number(match[9]);
    if (tzHour < 0 || tzHour > 23 || tzMinute < 0 || tzMinute > 59) {
      return false;
    }
  }

  const utcCheck = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    utcCheck.getUTCFullYear() === year &&
    utcCheck.getUTCMonth() + 1 === month &&
    utcCheck.getUTCDate() === day &&
    Number.isFinite(Date.parse(value))
  );
}

type GlobalWithPassageWatchDedupe = typeof globalThis & {
  __surLaMerPassageWatchDedupe?: Set<string>;
  __surLaMerPassageWatchInFlight?: Map<string, Promise<void>>;
};

function getDedupeSet(): Set<string> {
  const g = globalThis as GlobalWithPassageWatchDedupe;
  if (!g.__surLaMerPassageWatchDedupe) {
    g.__surLaMerPassageWatchDedupe = new Set<string>();
  }
  return g.__surLaMerPassageWatchDedupe;
}

function getInFlightMap(): Map<string, Promise<void>> {
  const g = globalThis as GlobalWithPassageWatchDedupe;
  if (!g.__surLaMerPassageWatchInFlight) {
    g.__surLaMerPassageWatchInFlight = new Map<string, Promise<void>>();
  }
  return g.__surLaMerPassageWatchInFlight;
}

/**
 * Deterministic test helper to clear in-memory same-day UTC passage-watch advisory dedupe keys
 * and any in-flight single-flight lock entries.
 */
export function resetPassageWatchDedupeForTests(): void {
  const g = globalThis as GlobalWithPassageWatchDedupe;
  g.__surLaMerPassageWatchDedupe = new Set<string>();
  g.__surLaMerPassageWatchInFlight = new Map<string, Promise<void>>();
}

export function buildPassageWatchDedupeKey(
  voyageId: string,
  corridorId: string,
  utcDate: string
): string {
  return `${voyageId}::${corridorId}::${utcDate}`;
}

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

function normalizeOpenMeteoArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object') return [raw as T];
  return [];
}

function toNullableNumberArray(
  raw: unknown,
  expectedLength: number
): Array<number | null> {
  const arr = Array.isArray(raw) ? raw : [];
  const out: Array<number | null> = new Array(expectedLength);
  for (let i = 0; i < expectedLength; i += 1) {
    const v = arr[i];
    out[i] = typeof v === 'number' && Number.isFinite(v) ? v : null;
  }
  return out;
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
} {
  const marineHourly = marineItem?.hourly;
  if (!marineHourly || !Array.isArray(marineHourly.time)) {
    return {
      waveHeightFt: null,
      wavePeriodSec: null,
      swellHeightFt: null,
      swellPeriodSec: null,
      swellDirectionDeg: null,
    };
  }

  const marineTimes = marineHourly.time as unknown[];
  const timeToIdx = new Map<string, number>();
  for (let i = 0; i < marineTimes.length; i += 1) {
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

  for (let i = 0; i < len; i += 1) {
    const mIdx = timeToIdx.get(forecastTimes[i]);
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
  };
}

export interface PassageWatchWeatherResult {
  voyageId: string;
  corridorId: string;
  corridorLabel: string;
  bestRating: DispatchCardWeatherRating;
  deteriorating: boolean;
  maxGustKts: number | null;
  maxWaveFt: number | null;
  summary: string;
  advisoryPublished: boolean;
  advisoryDeduplicated: boolean;
  dryRun: boolean;
  upstreamError?: string;
}

export interface EvaluatePassageWatchOptions {
  supabase: SupabaseClient | null;
  voyageId?: string;
  corridorId?: string;
  dryRun?: boolean;
  ranAtIso?: string;
  fetchImpl?: typeof fetch;
}

function resolveCorridorLabel(
  edge: CorridorEdge,
  direction: 'forward' | 'reverse'
): string {
  const fromId = direction === 'reverse' ? edge.toNodeId : edge.fromNodeId;
  const toId = direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;
  const fromNode = NAV_NODE_MAP.get(fromId);
  const toNode = NAV_NODE_MAP.get(toId);
  if (fromNode && toNode) {
    return `${fromNode.shortName || fromNode.name} to ${toNode.shortName || toNode.name}`;
  }
  return edge.name || edge.id;
}

function clampString(raw: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  const base = trimmed.length >= minLen ? trimmed : fallback;
  return base.length <= maxLen ? base : `${base.slice(0, maxLen - 1).trimEnd()}…`;
}

export async function runPassageWeatherWatch(
  options: EvaluatePassageWatchOptions
): Promise<
  | { ok: true; weatherWatch: PassageWatchWeatherResult }
  | { ok: false; weatherWatch: PassageWatchWeatherResult; persistenceError: string }
> {
  const ranAtIso = options.ranAtIso ?? new Date().toISOString();
  const utcDate = ranAtIso.slice(0, 10);
  const dryRun = Boolean(options.dryRun);
  const fetchFn = options.fetchImpl ?? fetch;

  const resolvedVoyageId = options.voyageId ?? FLAGSHIP_VOYAGE_ID;
  const scenario: VoyageScenario =
    resolveKnownVoyageById(resolvedVoyageId) ?? FLAGSHIP_VOYAGE_SCENARIO;

  const { positions } = await getLiveTrackerPositions(
    scenario.id,
    options.supabase,
    50
  );
  const latestFix =
    positions.length > 0 ? positions[positions.length - 1] : null;
  const projection = latestFix
    ? projectPositionOntoScenario(
        latestFix,
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP
      )
    : null;

  const chosenCorridorId =
    options.corridorId ??
    (projection?.matchedCorridorId &&
    CORRIDOR_EDGE_MAP.has(projection.matchedCorridorId)
      ? projection.matchedCorridorId
      : scenario.corridorRefs[0]?.edgeId ?? 'sb-to-cabo');

  const edge = CORRIDOR_EDGE_MAP.get(chosenCorridorId);
  if (!edge) {
    return {
      ok: true,
      weatherWatch: {
        voyageId: scenario.id,
        corridorId: chosenCorridorId,
        corridorLabel: chosenCorridorId,
        bestRating: 'CLIMATOLOGY',
        deteriorating: false,
        maxGustKts: null,
        maxWaveFt: null,
        summary: 'Corridor geometry unavailable; climatology watch standing by.',
        advisoryPublished: false,
        advisoryDeduplicated: false,
        dryRun,
      },
    };
  }

  const matchedRef = scenario.corridorRefs.find(
    (ref) => ref.edgeId === edge.id
  );
  const direction: 'forward' | 'reverse' = matchedRef?.direction ?? 'forward';
  const corridorLabel = resolveCorridorLabel(edge, direction);
  const samplePoints = sampleCorridorWeatherPoints(edge, direction, 5);
  const marinePoints = samplePoints.filter((pt) => !pt.isInland);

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

  const [forecastSettled, marineSettled] = await Promise.allSettled([
    fetchFn(forecastUrl, {
      signal: AbortSignal.timeout(PASSAGE_WATCH_TIMEOUT_MS),
      cache: 'no-store',
    }).then(async (res) => {
      if (!res.ok) {
        throw new Error(`Open-Meteo Forecast HTTP ${res.status}`);
      }
      return res.json();
    }),
    marineUrl
      ? fetchFn(marineUrl, {
          signal: AbortSignal.timeout(PASSAGE_WATCH_TIMEOUT_MS),
          cache: 'no-store',
        }).then(async (res) => {
          if (!res.ok) {
            throw new Error(`Open-Meteo Marine HTTP ${res.status}`);
          }
          return res.json();
        })
      : Promise.resolve(null),
  ]);

  if (forecastSettled.status !== 'fulfilled') {
    const rawErr =
      forecastSettled.reason instanceof Error
        ? forecastSettled.reason.message
        : 'Open-Meteo Forecast upstream unavailable';
    const upstreamError = redactTrackerSyncStatus(rawErr) || 'Forecast upstream unavailable';
    return {
      ok: true,
      weatherWatch: {
        voyageId: scenario.id,
        corridorId: edge.id,
        corridorLabel,
        bestRating: 'CLIMATOLOGY',
        deteriorating: false,
        maxGustKts: null,
        maxWaveFt: null,
        summary: `Live forecast unavailable for ${corridorLabel}; standing by on seasonal climatology.`,
        advisoryPublished: false,
        advisoryDeduplicated: false,
        dryRun,
        upstreamError,
      },
    };
  }

  const forecastItems = normalizeOpenMeteoArray<OpenMeteoForecastItem>(
    forecastSettled.value
  );
  if (forecastItems.length < samplePoints.length) {
    return {
      ok: true,
      weatherWatch: {
        voyageId: scenario.id,
        corridorId: edge.id,
        corridorLabel,
        bestRating: 'CLIMATOLOGY',
        deteriorating: false,
        maxGustKts: null,
        maxWaveFt: null,
        summary: `Incomplete live forecast grid for ${corridorLabel}; climatology fallback active.`,
        advisoryPublished: false,
        advisoryDeduplicated: false,
        dryRun,
        upstreamError: 'Incomplete Open-Meteo coordinate series',
      },
    };
  }

  const marineItems =
    marineUrl && marineSettled.status === 'fulfilled'
      ? normalizeOpenMeteoArray<OpenMeteoMarineItem>(marineSettled.value)
      : [];

  const marineIndexByPointIndex = new Map<number, number>();
  marinePoints.forEach((pt, idx) => {
    marineIndexByPointIndex.set(pt.index, idx);
  });

  const sampleForecasts: SamplePoint7DayForecast[] = [];
  for (let i = 0; i < samplePoints.length; i += 1) {
    const pt = samplePoints[i];
    const fItem = forecastItems[i];
    const rawTime = fItem?.hourly?.time;
    if (
      !Array.isArray(rawTime) ||
      rawTime.length < 24 ||
      !rawTime.every(isValidOpenMeteoIsoTime)
    ) {
      return {
        ok: true,
        weatherWatch: {
          voyageId: scenario.id,
          corridorId: edge.id,
          corridorLabel,
          bestRating: 'CLIMATOLOGY',
          deteriorating: false,
          maxGustKts: null,
          maxWaveFt: null,
          summary: `Malformed forecast timeline for ${corridorLabel}; climatology fallback active.`,
          advisoryPublished: false,
          advisoryDeduplicated: false,
          dryRun,
          upstreamError: 'Malformed Open-Meteo hourly timeline',
        },
      };
    }

    const windSpeedKts = toNullableNumberArray(
      fItem.hourly?.wind_speed_10m,
      rawTime.length
    );
    if (!windSpeedKts.some((v) => v !== null)) {
      return {
        ok: true,
        weatherWatch: {
          voyageId: scenario.id,
          corridorId: edge.id,
          corridorLabel,
          bestRating: 'CLIMATOLOGY',
          deteriorating: false,
          maxGustKts: null,
          maxWaveFt: null,
          summary: `Missing wind speed telemetry for ${corridorLabel}; climatology fallback active.`,
          advisoryPublished: false,
          advisoryDeduplicated: false,
          dryRun,
          upstreamError: 'Missing wind speed series',
        },
      };
    }

    const mIdx = marineIndexByPointIndex.get(pt.index);
    const aligned =
      pt.isInland || mIdx === undefined
        ? {
            waveHeightFt: null,
            wavePeriodSec: null,
            swellHeightFt: null,
            swellPeriodSec: null,
            swellDirectionDeg: null,
          }
        : alignMarineHourlyToForecast(rawTime, marineItems[mIdx]);

    sampleForecasts.push({
      pointIndex: pt.index,
      hourlyTimeUtc: rawTime,
      windSpeedKts,
      windDirectionDeg: toNullableNumberArray(
        fItem.hourly?.wind_direction_10m,
        rawTime.length
      ),
      windGustKts: toNullableNumberArray(
        fItem.hourly?.wind_gusts_10m,
        rawTime.length
      ),
      pressureHpa: toNullableNumberArray(
        fItem.hourly?.pressure_msl,
        rawTime.length
      ),
      waveHeightFt: aligned.waveHeightFt,
      wavePeriodSec: aligned.wavePeriodSec,
      swellHeightFt: aligned.swellHeightFt,
      swellPeriodSec: aligned.swellPeriodSec,
      swellDirectionDeg: aligned.swellDirectionDeg,
    });
  }

  const vessel = resolveVesselProfileByKey('sur-la-mer');
  const analysis = evaluateDepartureWindows({
    edge,
    direction,
    vessel,
    samplePoints,
    sampleForecasts,
    buoyOrigin: null,
    buoyDest: null,
  });

  // Evaluate near-term departure windows (today & tomorrow: dayIndex 0 and 1)
  const nearTermWindows = analysis.windows.slice(0, 2);
  const evalWindows =
    nearTermWindows.length > 0 ? nearTermWindows : analysis.windows;

  const hasGo = evalWindows.some((w) => w.verdict === 'GO');
  const hasCaution = evalWindows.some((w) => w.verdict === 'CAUTION');
  const bestRating: DispatchCardWeatherRating =
    evalWindows.length === 0
      ? 'CLIMATOLOGY'
      : hasGo
        ? 'GO'
        : hasCaution
          ? 'CAUTION'
          : 'NO_GO';

  const gustValues = evalWindows
    .map((w) => w.peakGustKts)
    .filter((v) => typeof v === 'number' && Number.isFinite(v));
  const maxGustKts =
    gustValues.length > 0 ? Math.round(Math.max(...gustValues) * 10) / 10 : 0;

  const waveValues = evalWindows
    .map((w) => w.peakWaveFt)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const maxWaveFt =
    waveValues.length > 0 ? Math.round(Math.max(...waveValues) * 10) / 10 : null;

  const pressureValues = evalWindows
    .map((w) => w.minPressureHpa)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const minPressureHpa =
    pressureValues.length > 0 ? Math.min(...pressureValues) : 1014;

  const deteriorating =
    bestRating === 'NO_GO' ||
    maxGustKts >= DETERIORATING_GUST_THRESHOLD_KTS ||
    (maxWaveFt !== null && maxWaveFt >= DETERIORATING_WAVE_THRESHOLD_FT);

  const wavePhrase =
    maxWaveFt !== null ? `seas up to ${maxWaveFt.toFixed(1)} ft` : 'inland wave model N/A';
  const summary = deteriorating
    ? `Deteriorating 48h window on ${corridorLabel}: rating ${bestRating}, gusts to ${maxGustKts.toFixed(1)} kts, ${wavePhrase}. Hold departure and re-evaluate.`
    : `48h window on ${corridorLabel} rated ${bestRating}: peak gusts ${maxGustKts.toFixed(1)} kts, ${wavePhrase}.`;

  let advisoryPublished = false;
  let advisoryDeduplicated = false;

  if (deteriorating && !dryRun) {
    const dedupeKey = buildPassageWatchDedupeKey(scenario.id, edge.id, utcDate);
    const dedupeSet = getDedupeSet();

    const midPt = samplePoints[Math.floor(samplePoints.length / 2)] ?? samplePoints[0];
    const midLat = midPt?.lat ?? 34.4067;
    const midLon = midPt?.lon ?? -119.6883;
    const formattedCoords = clampString(
      formatDDM(midLat, midLon),
      5,
      40,
      '34°24.4′N, 119°41.3′W'
    );
    const cumulativeNM = Math.max(
      0,
      Math.min(50000, Math.round(projection?.distanceCompletedNM ?? 0))
    );
    const advisoryTitle = clampString(
      `Weather Watch: ${corridorLabel} (${bestRating})`,
      5,
      120,
      'Weather Watch: Deteriorating Passage Window'
    );
    const advisorySummary = clampString(
      summary,
      12,
      260,
      'Deteriorating 48-hour corridor weather window detected by automated passage watch.'
    );
    const advisoryBody = clampString(
      `Automated Passage Watch (${utcDate} UTC) flagged deteriorating near-term conditions along ${corridorLabel} (${edge.distanceNM} NM). Best 48-hour departure rating: ${bestRating}. Peak wind gusts forecast to ${maxGustKts.toFixed(1)} kts with ${wavePhrase} and minimum pressure ${Math.round(minPressureHpa)} hPa. Recommend holding in harbor or adjusting passage timing until frontal trough clears.`,
      20,
      2000,
      'Automated Passage Watch detected deteriorating offshore conditions along the active corridor.'
    );
    const logNumber = `WX-${utcDate.replace(/-/g, '')}`;
    const windTelemetry = clampString(
      `Gusts to ${Math.round(maxGustKts)} kts`,
      2,
      40,
      'Gusts >= 30 kts'
    );
    const seaState = clampString(
      maxWaveFt !== null ? `Seas to ${maxWaveFt.toFixed(1)} ft` : 'Protected / inland water',
      2,
      50,
      'Heavy offshore swell'
    );
    const locationLabel = clampString(
      corridorLabel,
      3,
      80,
      'Active Passage Corridor'
    );

    if (options.supabase) {
      // Fail-closed persistence with in-process single-flight serialization per dedupeKey.
      // NEVER add dedupeKey to dedupeSet on DB error so transient failures stay fail-closed and retryable.
      const inFlightMap = getInFlightMap();
      while (inFlightMap.has(dedupeKey)) {
        await inFlightMap.get(dedupeKey);
      }

      if (dedupeSet.has(dedupeKey)) {
        advisoryDeduplicated = true;
      } else {
        let releaseLock!: () => void;
        const lockPromise = new Promise<void>((resolve) => {
          releaseLock = resolve;
        });
        inFlightMap.set(dedupeKey, lockPromise);

        try {
          const { data: existingRows, error: checkError } = await options.supabase
            .from('voyage_dispatches')
            .select('id')
            .eq('voyage_id', scenario.id)
            .eq('corridor_id', edge.id)
            .eq('category', 'route-weather')
            .eq('log_number', logNumber)
            .limit(1);

          if (checkError) {
            throw checkError;
          }

          if (Array.isArray(existingRows) && existingRows.length > 0) {
            advisoryDeduplicated = true;
            dedupeSet.add(dedupeKey);
          } else {
            const { error: insertError } = await options.supabase
              .from('voyage_dispatches')
              .insert({
                log_number: logNumber,
                title: advisoryTitle,
                author: 'Passage Watch Cron',
                role: 'Automated Weather Watch • S/V Sur La Mer',
                category: 'route-weather',
                published_at: ranAtIso,
                location_label: locationLabel,
                formatted_coords: formattedCoords,
                cumulative_nm: cumulativeNM,
                wind_telemetry: windTelemetry,
                sea_state: seaState,
                barometer_hpa: clampDispatchBarometerHpa(minPressureHpa),
                source: 'Captain Desk',
                summary: advisorySummary,
                body: advisoryBody,
                lat: midLat,
                lon: midLon,
                voyage_id: scenario.id,
                corridor_id: edge.id,
              });

            if (insertError) {
              throw insertError;
            }

            advisoryPublished = true;
            dedupeSet.add(dedupeKey);
          }
        } catch (err) {
          const rawErr =
            err instanceof Error
              ? err.message
              : typeof err === 'object' && err !== null && 'message' in err
                ? String((err as { message: unknown }).message)
                : 'Supabase advisory persistence failed.';
          const safeErr =
            redactTrackerSyncStatus(rawErr) || 'Supabase advisory persistence failed.';
          return {
            ok: false,
            persistenceError: safeErr,
            weatherWatch: {
              voyageId: scenario.id,
              corridorId: edge.id,
              corridorLabel,
              bestRating,
              deteriorating,
              maxGustKts,
              maxWaveFt,
              summary,
              advisoryPublished: false,
              advisoryDeduplicated: false,
              dryRun,
            },
          };
        } finally {
          if (inFlightMap.get(dedupeKey) === lockPromise) {
            inFlightMap.delete(dedupeKey);
          }
          releaseLock();
        }
      }
    } else {
      // Offline fallback store with deterministic same-day UTC deduplication
      const alreadyInStore = getFallbackLogbookDispatches().some(
        (d) =>
          (d.voyageId || FLAGSHIP_VOYAGE_ID) === scenario.id &&
          d.corridorId === edge.id &&
          d.category === 'route-weather' &&
          d.logNumber === logNumber
      );

      if (dedupeSet.has(dedupeKey) || alreadyInStore) {
        advisoryDeduplicated = true;
        dedupeSet.add(dedupeKey);
      } else {
        const fallbackAdvisory: VoyageDispatch = {
          id: crypto.randomUUID(),
          logNumber,
          title: advisoryTitle,
          author: 'Passage Watch Cron',
          role: 'Automated Weather Watch • S/V Sur La Mer',
          category: 'route-weather',
          publishedAt: ranAtIso,
          locationLabel,
          formattedCoords,
          cumulativeNM,
          windTelemetry,
          seaState,
          barometerHpa: clampDispatchBarometerHpa(minPressureHpa),
          source: 'Captain Desk',
          summary: advisorySummary,
          body: advisoryBody,
          lat: midLat,
          lon: midLon,
          voyageId: scenario.id,
          corridorId: edge.id,
        };
        addFallbackLogbookDispatch(fallbackAdvisory);
        dedupeSet.add(dedupeKey);
        advisoryPublished = true;
      }
    }
  }

  return {
    ok: true,
    weatherWatch: {
      voyageId: scenario.id,
      corridorId: edge.id,
      corridorLabel,
      bestRating,
      deteriorating,
      maxGustKts,
      maxWaveFt,
      summary,
      advisoryPublished,
      advisoryDeduplicated,
      dryRun,
    },
  };
}
