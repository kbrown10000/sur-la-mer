import { JEANNEAU_49_POLARS } from '@/data/yacht-specs';
import { projectCurrentAlongBearing } from '@/lib/corridor-physics';
import {
  densifyGreatCircleCoords,
  normalizeLon180,
} from '@/lib/globe-geojson';
import {
  calculateVesselHeelAngle,
  getOptimalSailConfiguration,
  interpolatePolarSpeed,
  normalizeTwa,
} from '@/lib/polar-math';
import { isFreshwaterOrInland } from '@/lib/transit-constraints';
import { calculateBearing, calculateDistanceNM } from '@/lib/voyage-math';
import type { CorridorEdge } from '@/types/routing';
import type {
  BuoyObservationWithFreshness,
  CorridorSamplePoint,
  CorridorWeatherWindowAnalysis,
  CorridorWeatherWindowResponse,
  DepartureWindowDay,
  DepartureWindowVerdict,
  SamplePoint7DayForecast,
} from '@/types/weather-router';
import type { VesselEnvelope } from '@/types/yacht';

/**
 * Panama Canal corridor (`costa-rica-to-panama`) carries `waterType: 'inland-canal'`
 * for ACP lock constraint modeling, yet >85% of its 510 NM route crosses open Pacific /
 * Gulf of Panama waters. Keep its sampled weather waypoints classified as marine.
 */
const MARINE_EXCEPTION_CORRIDOR_IDS = new Set<string>(['costa-rica-to-panama']);

function round1(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function round4(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function normalizeBearing(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const norm = ((deg % 360) + 360) % 360;
  const rounded = round1(norm);
  return rounded >= 360 ? 0 : rounded;
}

/**
 * Classifies whether a corridor should bypass Open-Meteo `/v1/marine` completely.
 * Pure inland corridors (`inland-canal`, `inland-river`, `freshwater-lake`) skip
 * `/v1/marine`, except `costa-rica-to-panama` whose 510 NM approach is open Pacific.
 */
export function isPureInlandWeatherCorridor(edge: CorridorEdge): boolean {
  if (MARINE_EXCEPTION_CORRIDOR_IDS.has(edge.id)) {
    return false;
  }
  return isFreshwaterOrInland(edge.waterType);
}

/**
 * Interpolates a coordinate strictly along a short densified great-circle segment,
 * handling antimeridian wraps (|Δlon| > 180°) and normalizing longitude to [-180, 180].
 */
function interpolateShortSegment(
  start: [number, number],
  end: [number, number],
  fraction: number
): [number, number] {
  const t = Math.max(0, Math.min(1, fraction));
  const [lon1, lat1] = start;
  const [lon2, lat2] = end;
  let dLon = lon2 - lon1;
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;

  const lat = Math.max(-90, Math.min(90, lat1 + (lat2 - lat1) * t));
  const lon = normalizeLon180(lon1 + dLon * t);
  return [round4(lon), round4(lat)];
}

/**
 * Samples 2–5 antimeridian-safe great-circle waypoints along a corridor in the requested
 * transit direction. Never uses linear raw-longitude interpolation across the ±180° dateline.
 */
export function sampleCorridorWeatherPoints(
  edge: CorridorEdge,
  direction: 'forward' | 'reverse' = 'forward',
  maxPoints = 5
): CorridorSamplePoint[] {
  const rawWaypoints: [number, number][] =
    edge.waypoints && edge.waypoints.length > 0 ? edge.waypoints : [[0, 0]];
  const orderedWaypoints: [number, number][] =
    direction === 'reverse' ? [...rawWaypoints].reverse() : [...rawWaypoints];

  const isInland = isPureInlandWeatherCorridor(edge);
  const clampedMax = Math.max(2, Math.min(8, Math.floor(maxPoints)));
  const targetCount =
    edge.distanceNM <= 120
      ? Math.min(3, clampedMax)
      : edge.distanceNM <= 400
        ? Math.min(4, clampedMax)
        : clampedMax;

  if (orderedWaypoints.length === 1) {
    const [lon, lat] = orderedWaypoints[0];
    return [
      {
        index: 0,
        label: 'Origin (0 NM)',
        lat: round4(Math.max(-90, Math.min(90, lat))),
        lon: round4(normalizeLon180(lon)),
        cumulativeNM: 0,
        segmentNM: 0,
        bearingDeg: 0,
        isInland,
      },
    ];
  }

  // Densify via spherical great-circle interpolation so antimeridian routes stay in the Pacific
  const densified = densifyGreatCircleCoords(orderedWaypoints, 2.0);
  const cumulativeDist: number[] = [0];
  let totalGeoNM = 0;

  for (let i = 1; i < densified.length; i++) {
    const [lon1, lat1] = densified[i - 1];
    const [lon2, lat2] = densified[i];
    const d = calculateDistanceNM(lat1, lon1, lat2, lon2);
    totalGeoNM += Number.isFinite(d) && d > 0 ? d : 0;
    cumulativeDist.push(totalGeoNM);
  }

  const nominalTotalNM =
    Number.isFinite(edge.distanceNM) && edge.distanceNM > 0
      ? edge.distanceNM
      : round1(totalGeoNM);

  const sampledCoords: Array<{
    lon: number;
    lat: number;
    fraction: number;
    cumulativeNM: number;
  }> = [];

  for (let idx = 0; idx < targetCount; idx++) {
    const fraction = targetCount === 1 ? 0 : idx / (targetCount - 1);
    const targetGeoNM = totalGeoNM * fraction;

    let coord: [number, number];
    if (idx === 0 || totalGeoNM <= 0) {
      const [lon, lat] = densified[0];
      coord = [round4(normalizeLon180(lon)), round4(Math.max(-90, Math.min(90, lat)))];
    } else if (idx === targetCount - 1) {
      const [lon, lat] = densified[densified.length - 1];
      coord = [round4(normalizeLon180(lon)), round4(Math.max(-90, Math.min(90, lat)))];
    } else {
      let segIdx = 0;
      for (let j = 0; j < cumulativeDist.length - 1; j++) {
        if (targetGeoNM >= cumulativeDist[j] && targetGeoNM <= cumulativeDist[j + 1]) {
          segIdx = j;
          break;
        }
      }
      const d0 = cumulativeDist[segIdx];
      const d1 = cumulativeDist[segIdx + 1];
      const localT = d1 > d0 ? (targetGeoNM - d0) / (d1 - d0) : 0;
      coord = interpolateShortSegment(densified[segIdx], densified[segIdx + 1], localT);
    }

    sampledCoords.push({
      lon: coord[0],
      lat: coord[1],
      fraction,
      cumulativeNM: round1(nominalTotalNM * fraction),
    });
  }

  const points: CorridorSamplePoint[] = sampledCoords.map((pt, idx) => {
    const nextPt = sampledCoords[idx + 1];
    const prevPt = sampledCoords[idx - 1];
    const segmentNM = nextPt
      ? round1(Math.max(0, nextPt.cumulativeNM - pt.cumulativeNM))
      : 0;

    const rawBearing = nextPt
      ? calculateBearing(pt.lat, pt.lon, nextPt.lat, nextPt.lon)
      : prevPt
        ? calculateBearing(prevPt.lat, prevPt.lon, pt.lat, pt.lon)
        : 0;

    const nmFormatted = Math.round(pt.cumulativeNM).toLocaleString('en-US');
    const label =
      idx === 0
        ? 'Origin (0 NM)'
        : idx === sampledCoords.length - 1
          ? `Destination (${nmFormatted} NM)`
          : `${Math.round(pt.fraction * 100)}% (${nmFormatted} NM)`;

    return {
      index: idx,
      label,
      lat: pt.lat,
      lon: pt.lon,
      cumulativeNM: pt.cumulativeNM,
      segmentNM,
      bearingDeg: normalizeBearing(rawBearing),
      isInland,
    };
  });

  return points;
}

function parseOpenMeteoUtcDate(stamp: string | undefined): Date | null {
  if (!stamp || typeof stamp !== 'string') return null;
  const trimmed = stamp.trim();
  const iso = /[Zz]|[+-]\d{2}:?\d{2}$/.test(trimmed) ? trimmed : `${trimmed}Z`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatUtcDayDepartIso(baseDate: Date, dayIndex: number): string {
  const d = new Date(
    Date.UTC(
      baseDate.getUTCFullYear(),
      baseDate.getUTCMonth(),
      baseDate.getUTCDate() + dayIndex,
      8,
      0,
      0
    )
  );
  return d.toISOString().replace('.000Z', 'Z');
}

function findStartHourIndex(
  hourlyTimeUtc: string[],
  departIso: string,
  dayIndex: number
): number {
  const targetPrefix = departIso.slice(0, 13); // YYYY-MM-DDT08
  const exactIdx = hourlyTimeUtc.findIndex((stamp) =>
    stamp.startsWith(targetPrefix)
  );
  if (exactIdx >= 0) return exactIdx;

  const firstDate = parseOpenMeteoUtcDate(hourlyTimeUtc[0]);
  const targetDate = parseOpenMeteoUtcDate(departIso);
  if (firstDate && targetDate) {
    const diffHours = Math.round(
      (targetDate.getTime() - firstDate.getTime()) / 3_600_000
    );
    if (diffHours <= 0) {
      return 0;
    }
    return diffHours;
  }

  return dayIndex * 24 + 8;
}

function getVesselPolarScale(vessel: VesselEnvelope): number {
  // Jeanneau Sun Odyssey 49 uses 1.0x reference polars; shorter comparison vessels scale by hull-speed ratio
  if (!Number.isFinite(vessel.loaFt) || vessel.loaFt >= 46) return 1;
  return Math.max(0.7, Math.min(1, Math.sqrt(vessel.loaFt / 49)));
}

function readCell(
  arr: Array<number | null> | null | undefined,
  idx: number
): number | null {
  if (!arr || idx < 0 || idx >= arr.length) return null;
  const value = arr[idx];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function pickDominantSailPlan(
  counts: Map<string, number>,
  edge: CorridorEdge,
  vessel: VesselEnvelope
): string {
  if (isPureInlandWeatherCorridor(edge)) {
    if (edge.waterType === 'inland-canal') {
      return 'Diesel Canal Propulsion (No-Wake Speed Zones)';
    }
    if (edge.waterType === 'inland-river') {
      return `Motor-Sail / Diesel (${vessel.cruisingMotorSpeedKts.toFixed(1)} kt cruise)`;
    }
  }
  let bestLabel = 'Full Main + 130% Genoa';
  let bestCount = -1;
  for (const [label, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestLabel = label;
    }
  }
  return bestLabel;
}

function buildBuoyCoverageNote(
  origin: BuoyObservationWithFreshness | null,
  destination: BuoyObservationWithFreshness | null,
  isInlandCorridor: boolean
): string {
  if (origin && destination) {
    return 'NDBC/EC Live Buoys (Origin & Destination)';
  }
  if (origin || destination) {
    return isInlandCorridor
      ? 'NDBC/EC Live Buoy + Open-Meteo Inland Grid'
      : 'NDBC/EC Live Buoy + Open-Meteo Marine Grid';
  }
  return isInlandCorridor
    ? 'Open-Meteo Inland Wind & Pressure Grid — No Local Buoy'
    : 'Open-Meteo Marine Grid — No Local Buoy';
}

function parseMonthlySwellRangeMaxFt(swellFt: string | undefined): number | null {
  if (!swellFt) return null;
  const nums = [...swellFt.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const finite = nums.filter((n) => Number.isFinite(n));
  if (finite.length === 0) return null;
  return Math.max(...finite);
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function smoothReachingFactor(twa: number, windKts: number): number {
  if (!Number.isFinite(twa) || !Number.isFinite(windKts)) return 0;
  const twaFactor =
    twa >= 65 && twa <= 145
      ? 1
      : twa > 50 && twa < 65
        ? (twa - 50) / 15
        : twa > 145 && twa < 165
          ? (165 - twa) / 20
          : 0;
  const windFactor =
    windKts >= 10 && windKts <= 20
      ? 1
      : windKts > 6 && windKts < 10
        ? (windKts - 6) / 4
        : windKts > 20 && windKts < 24
          ? (24 - windKts) / 4
          : 0;
  return twaFactor * windFactor;
}

function smoothCalmSeaFactor(waveFt: number): number {
  return clamp01((7.0 - waveFt) / 2.0);
}

function smoothPolarSogFactor(sogKts: number): number {
  return clamp01((sogKts - 4.5) / 2.5);
}

function clampRoundScore(raw: number, min: number, max: number): number {
  const snapped = Math.round(raw * 1e6) / 1e6;
  return Math.round(Math.max(min, Math.min(max, snapped)));
}

function computeSegmentRawSog(params: {
  edge: CorridorEdge;
  vessel: VesselEnvelope;
  polarScale: number;
  bearingDeg: number;
  windSpeedKts: number;
  windDirDeg: number;
}): number {
  const { edge, vessel, polarScale, bearingDeg, windSpeedKts, windDirDeg } =
    params;
  const twa = normalizeTwa(windDirDeg - bearingDeg);
  const isCanalOrRiver =
    isPureInlandWeatherCorridor(edge) &&
    (edge.waterType === 'inland-canal' || edge.waterType === 'inland-river');
  const isHeadwind = twa < 38;
  const isCalm = windSpeedKts < 6;

  const rawPolar =
    interpolatePolarSpeed(
      isHeadwind ? 45 : twa,
      windSpeedKts,
      JEANNEAU_49_POLARS
    ) * polarScale;
  const adjustedPolar = isHeadwind ? rawPolar * 0.68 : rawPolar;
  const sailStwKts = adjustedPolar * 0.86;
  const stwKts =
    isCanalOrRiver || isHeadwind || isCalm
      ? Math.max(sailStwKts, vessel.cruisingMotorSpeedKts)
      : Math.max(sailStwKts, 4.6);

  const projectedCurrentKts = projectCurrentAlongBearing(
    edge.currentVector,
    bearingDeg
  );
  return stwKts + projectedCurrentKts;
}

interface WindVectorSample {
  speedKts: number;
  dirDeg: number;
}

function computeTrailingVectorMeanWind(
  samples: readonly WindVectorSample[]
): WindVectorSample | null {
  if (samples.length === 0) return null;
  const first = samples[0];
  let allIdentical = true;
  for (let i = 1; i < samples.length; i++) {
    if (
      samples[i].speedKts !== first.speedKts ||
      samples[i].dirDeg !== first.dirDeg
    ) {
      allIdentical = false;
      break;
    }
  }
  if (allIdentical) {
    return { speedKts: first.speedKts, dirDeg: first.dirDeg };
  }

  let sumU = 0;
  let sumV = 0;
  for (const sample of samples) {
    const rad = (sample.dirDeg * Math.PI) / 180;
    sumU += sample.speedKts * Math.sin(rad);
    sumV += sample.speedKts * Math.cos(rad);
  }
  const meanU = sumU / samples.length;
  const meanV = sumV / samples.length;
  const speedKts = Math.round(Math.hypot(meanU, meanV) * 1e6) / 1e6;
  if (speedKts < 1e-6) {
    return { speedKts: 0, dirDeg: samples[samples.length - 1].dirDeg };
  }
  const rawDir = ((Math.atan2(meanU, meanV) * 180) / Math.PI + 360) % 360;
  const dirDeg = (Math.round(rawDir * 1e6) / 1e6) % 360;
  return { speedKts, dirDeg };
}

interface DayBearingMeta {
  hasLiveObservations: boolean;
  segInspectedWind: boolean[];
  segUpwindBeat: boolean[];
  segHighHeel: boolean[];
  segImpassable: boolean[];
  lastEnteredSegIdx: number;
  liveCoverageNM: number;
  hasUpwindBeat: boolean;
  hasHighHeel: boolean;
  opposingCurrentImpassable: boolean;
  trailingWind: WindVectorSample | null;
  rawScoreBeforeClamp: number;
}

/**
 * Evaluates 7 daily departure windows (Day 0..6 at 08:00 UTC) against multi-waypoint
 * hourly Open-Meteo Forecast + Marine data, running Sur La Mer's polar table and
 * 2D current projection strictly inside the available live forecast horizon.
 */
export function evaluateDepartureWindows(params: {
  edge: CorridorEdge;
  direction: 'forward' | 'reverse';
  vessel: VesselEnvelope;
  samplePoints: CorridorSamplePoint[];
  sampleForecasts: SamplePoint7DayForecast[];
  buoyOrigin?: BuoyObservationWithFreshness | null;
  buoyDest?: BuoyObservationWithFreshness | null;
}): CorridorWeatherWindowAnalysis {
  const { edge, direction, vessel, samplePoints, sampleForecasts } = params;
  const buoyOrigin = params.buoyOrigin ?? null;
  const buoyDest = params.buoyDest ?? null;
  const isInlandCorridor = samplePoints.every((pt) => pt.isInland);
  const isPureInland = isPureInlandWeatherCorridor(edge);
  const polarScale = getVesselPolarScale(vessel);

  const forecastByPoint = new Map<number, SamplePoint7DayForecast>();
  for (const f of sampleForecasts) {
    forecastByPoint.set(f.pointIndex, f);
  }

  const originForecast =
    forecastByPoint.get(0) ?? sampleForecasts[0] ?? null;
  const baseDate =
    parseOpenMeteoUtcDate(originForecast?.hourlyTimeUtc?.[0]) ?? new Date();
  const baseUtcDay = new Date(
    Date.UTC(
      baseDate.getUTCFullYear(),
      baseDate.getUTCMonth(),
      baseDate.getUTCDate(),
      0,
      0,
      0
    )
  );

  const nominalTotalNM =
    Number.isFinite(edge.distanceNM) && edge.distanceNM > 0
      ? edge.distanceNM
      : samplePoints.reduce((acc, p) => acc + p.segmentNM, 0);
  const creditDenomNM = Math.max(1, nominalTotalNM);
  const segmentCount = Math.max(0, samplePoints.length - 1);

  const windows: DepartureWindowDay[] = [];
  const windowHasObservations: boolean[] = [];
  const dayMeta: DayBearingMeta[] = [];

  for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
    const departIso = formatUtcDayDepartIso(baseUtcDay, dayIndex);
    const hourlyStamps = originForecast?.hourlyTimeUtc ?? [];
    const maxForecastHour = hourlyStamps.length - 1;
    const startHourIdx = findStartHourIndex(hourlyStamps, departIso, dayIndex);

    let elapsedHours = 0;
    let liveCoverageNM = 0;
    let horizonTruncated = false;

    let peakWindKts = 0;
    let peakGustKts = 0;
    let peakWaveFt: number | null = null;
    let minSwellPeriodSec: number | null = null;
    let minPressureHpa: number | null = null;
    let maxPressureDrop3hHpa = 0;
    let maxHeelDeg = 0;

    let hasSteepChop = false;
    let steepChopDetail: string | null = null;
    let hasUpwindBeat = false;
    let upwindBeatDetail: string | null = null;
    let opposingCurrentImpassable = false;

    let weightedSogSum = 0;
    let weightedSogNM = 0;
    let totalSampledHours = 0;
    let motorSampledHours = 0;
    let twaSum = 0;
    let twaCount = 0;
    let windSum = 0;
    let windCount = 0;
    const sailPlanCounts = new Map<string, number>();

    // Pillar 1: Strictly non-negative per-NM coverage credit integrators
    let baseCovCreditNM = 0;
    let sailCreditNM = 0;
    let reachCreditNM = 0;
    let calmSeaCreditNM = 0;
    let sogCreditNM = 0;

    // Pillar 2: Strictly in-horizon segment bearing-hazard & trailing wind trackers
    const segInspectedWind = Array<boolean>(segmentCount).fill(false);
    const segUpwindBeat = Array<boolean>(segmentCount).fill(false);
    const segHighHeel = Array<boolean>(segmentCount).fill(false);
    const segImpassable = Array<boolean>(segmentCount).fill(false);
    let lastEnteredSegIdx = -1;
    const trailingWindSamples: Array<{
      hourIdx: number;
      speedKts: number;
      dirDeg: number;
    }> = [];

    const inspectHour = (
      forecast: SamplePoint7DayForecast | undefined,
      hourIdx: number,
      bearingDeg: number,
      pointIsInland: boolean,
      deltaNM: number,
      segRawSogKts: number,
      segIdx: number
    ) => {
      if (!forecast || hourIdx < 0 || hourIdx >= forecast.hourlyTimeUtc.length) {
        return;
      }

      const wind = readCell(forecast.windSpeedKts, hourIdx);
      const gust = readCell(forecast.windGustKts, hourIdx);
      const windDir = readCell(forecast.windDirectionDeg, hourIdx);
      const pressure = readCell(forecast.pressureHpa, hourIdx);
      const pressurePrev3h =
        hourIdx >= 3 ? readCell(forecast.pressureHpa, hourIdx - 3) : null;

      // Wave / swell cells stay strictly null beyond Marine's 192h horizon or on inland points (NEVER coerced to 0)
      const waveFt = pointIsInland
        ? null
        : readCell(forecast.waveHeightFt, hourIdx);
      const swellFt = pointIsInland
        ? null
        : readCell(forecast.swellHeightFt, hourIdx);
      const wavePeriod = pointIsInland
        ? null
        : readCell(forecast.wavePeriodSec, hourIdx);
      const swellPeriod = pointIsInland
        ? null
        : readCell(forecast.swellPeriodSec, hourIdx);

      const effectiveWaveFt =
        waveFt !== null && swellFt !== null
          ? Math.max(waveFt, swellFt)
          : waveFt ?? swellFt;
      const effectivePeriodSec =
        wavePeriod !== null && swellPeriod !== null
          ? Math.min(wavePeriod, swellPeriod)
          : swellPeriod ?? wavePeriod;

      if (wind !== null) {
        if (wind > peakWindKts) peakWindKts = wind;
        windSum += wind;
        windCount += 1;
      }
      const effectiveGust = gust ?? wind;
      if (effectiveGust !== null && effectiveGust > peakGustKts) {
        peakGustKts = effectiveGust;
      }

      if (effectiveWaveFt !== null) {
        if (peakWaveFt === null || effectiveWaveFt > peakWaveFt) {
          peakWaveFt = effectiveWaveFt;
        }
      }
      if (effectivePeriodSec !== null && effectivePeriodSec > 0) {
        if (
          minSwellPeriodSec === null ||
          effectivePeriodSec < minSwellPeriodSec
        ) {
          minSwellPeriodSec = effectivePeriodSec;
        }
      }

      // Check steep chop independently per wave train (never cross-pair wind-wave period with groundswell height)
      const windWaveSteep =
        waveFt !== null &&
        round1(waveFt) >= 8 &&
        wavePeriod !== null &&
        wavePeriod > 0 &&
        round1(wavePeriod) <= 6;
      const swellSteep =
        swellFt !== null &&
        round1(swellFt) >= 8 &&
        swellPeriod !== null &&
        swellPeriod > 0 &&
        round1(swellPeriod) <= 6;

      if (windWaveSteep || swellSteep) {
        hasSteepChop = true;
        if (!steepChopDetail) {
          const steepFt = windWaveSteep ? waveFt! : swellFt!;
          const steepPeriod = windWaveSteep ? wavePeriod! : swellPeriod!;
          steepChopDetail = `Steep short-period chop (${round1(steepFt)} ft at ${round1(steepPeriod)}s)`;
        }
      }

      if (pressure !== null) {
        if (minPressureHpa === null || pressure < minPressureHpa) {
          minPressureHpa = pressure;
        }
        if (pressurePrev3h !== null) {
          const delta3h = round1(pressure - pressurePrev3h);
          if (delta3h < maxPressureDrop3hHpa) {
            maxPressureDrop3hHpa = delta3h;
          }
        }
      }

      let isMotorHour = isPureInland;
      let twaValue: number | null = null;

      if (wind !== null && windDir !== null) {
        const twa = normalizeTwa(windDir - bearingDeg);
        twaValue = twa;
        twaSum += twa;
        twaCount += 1;

        isMotorHour = isPureInland || twa < 38 || wind < 6;
        totalSampledHours += 1;
        if (isMotorHour) {
          motorSampledHours += 1;
        }

        const heel = isPureInland ? 0 : calculateVesselHeelAngle(twa, wind);
        if (heel > maxHeelDeg) {
          maxHeelDeg = heel;
        }

        const hourUpwindBeat = !isPureInland && twa < 50 && round1(wind) >= 18;
        if (hourUpwindBeat) {
          hasUpwindBeat = true;
          if (!upwindBeatDetail) {
            upwindBeatDetail = `Upwind beat (TWA ${Math.round(twa)} deg in ${Math.round(wind)} kt)`;
          }
        }

        if (segIdx >= 0 && segIdx < segmentCount) {
          segInspectedWind[segIdx] = true;
          if (hourUpwindBeat) segUpwindBeat[segIdx] = true;
          if (!isPureInland && round1(heel) >= 22) segHighHeel[segIdx] = true;
        }

        if (
          trailingWindSamples.length > 0 &&
          trailingWindSamples[trailingWindSamples.length - 1].hourIdx === hourIdx
        ) {
          trailingWindSamples[trailingWindSamples.length - 1] = {
            hourIdx,
            speedKts: wind,
            dirDeg: windDir,
          };
        } else {
          trailingWindSamples.push({
            hourIdx,
            speedKts: wind,
            dirDeg: windDir,
          });
          if (trailingWindSamples.length > 6) {
            trailingWindSamples.shift();
          }
        }

        const plan = getOptimalSailConfiguration(twa, wind);
        sailPlanCounts.set(plan, (sailPlanCounts.get(plan) ?? 0) + 1);
      }

      // Accumulate strictly non-negative per-NM coverage credits
      if (deltaNM > 0) {
        if (wind !== null) {
          baseCovCreditNM += deltaNM;
          if (isPureInland) {
            sailCreditNM += deltaNM;
            sogCreditNM += deltaNM * smoothPolarSogFactor(segRawSogKts);
          } else if (twaValue !== null) {
            if (!isMotorHour) {
              sailCreditNM += deltaNM;
              sogCreditNM += deltaNM * smoothPolarSogFactor(segRawSogKts);
            }
            reachCreditNM += deltaNM * smoothReachingFactor(twaValue, wind);
          }
        }
        if (!isPureInland && !pointIsInland && effectiveWaveFt !== null) {
          calmSeaCreditNM += deltaNM * smoothCalmSeaFactor(effectiveWaveFt);
        }
      }
    };

    // Flag horizon truncation whenever departure starts beyond available forecast data (even for 1 sample point)
    if (maxForecastHour < 0 || startHourIdx > maxForecastHour) {
      horizonTruncated = true;
    }

    const maxRelHour = maxForecastHour - startHourIdx;
    for (let segIdx = 0; segIdx < segmentCount; segIdx++) {
      const pt = samplePoints[segIdx];
      const nextPt = samplePoints[segIdx + 1];
      const segNM = pt.segmentNM;
      const relSegStart = elapsedHours;

      // Never clamp out-of-horizon segments onto the last forecast hour
      if (maxForecastHour < 0 || relSegStart > maxRelHour) {
        horizonTruncated = true;
        break;
      }

      lastEnteredSegIdx = segIdx;
      const startIdx = startHourIdx + Math.floor(relSegStart);
      const segForecast = forecastByPoint.get(pt.index) ?? sampleForecasts[segIdx];
      const nextForecast =
        forecastByPoint.get(nextPt.index) ?? sampleForecasts[segIdx + 1];

      const windAtStart = readCell(segForecast?.windSpeedKts, startIdx) ?? 12;
      const dirAtStart =
        readCell(segForecast?.windDirectionDeg, startIdx) ??
        (pt.bearingDeg + 90) % 360;

      const rawSogKts = computeSegmentRawSog({
        edge,
        vessel,
        polarScale,
        bearingDeg: pt.bearingDeg,
        windSpeedKts: windAtStart,
        windDirDeg: dirAtStart,
      });

      if (rawSogKts <= 0.5) {
        opposingCurrentImpassable = true;
        segImpassable[segIdx] = true;
        inspectHour(
          segForecast,
          startIdx,
          pt.bearingDeg,
          pt.isInland,
          0,
          rawSogKts,
          segIdx
        );
        break;
      }

      const segHours = segNM > 0 ? segNM / rawSogKts : 0;
      const relSegEndFull = relSegStart + segHours;
      const relSegEnd = Math.min(relSegEndFull, maxRelHour);
      const scanEndIdx = Math.min(
        startHourIdx + Math.floor(relSegEndFull),
        maxForecastHour
      );
      const relMid = relSegStart + segHours * 0.5;

      // Inspect EVERY hourly cell (stride = 1) strictly inside the available live horizon
      // using shift-invariant relative overlap dt so shifted days never drift across .5 boundaries
      for (let h = startIdx; h <= scanEndIdx; h += 1) {
        const relH = h - startHourIdx;
        const dt = Math.max(
          0,
          Math.min(relSegEnd, relH + 1) - Math.max(relSegStart, relH)
        );
        const deltaNM = dt * rawSogKts;
        const useNext = relH >= relMid && nextForecast !== undefined;
        inspectHour(
          useNext ? nextForecast : segForecast,
          h,
          pt.bearingDeg,
          useNext ? nextPt.isInland : pt.isInland,
          deltaNM,
          rawSogKts,
          segIdx
        );
      }

      if (relSegEndFull > maxRelHour) {
        const coveredFraction =
          segHours > 0
            ? Math.max(0, Math.min(1, (maxRelHour - relSegStart) / segHours))
            : 1;
        const coveredNM = segNM * coveredFraction;
        liveCoverageNM += coveredNM;
        weightedSogSum += rawSogKts * coveredNM;
        weightedSogNM += coveredNM;
        elapsedHours += segHours * coveredFraction;
        horizonTruncated = true;
        break;
      } else {
        liveCoverageNM += segNM;
        weightedSogSum += rawSogKts * segNM;
        weightedSogNM += segNM;
        elapsedHours += segHours;
      }
    }

    // Inspect destination arrival hour when transit finishes inside the live forecast horizon
    if (
      !horizonTruncated &&
      !opposingCurrentImpassable &&
      samplePoints.length > 0 &&
      maxForecastHour >= 0
    ) {
      const destPt = samplePoints[samplePoints.length - 1];
      const arrivalHourIdx = startHourIdx + Math.floor(elapsedHours);
      if (arrivalHourIdx <= maxForecastHour) {
        const destForecast =
          forecastByPoint.get(destPt.index) ??
          sampleForecasts[samplePoints.length - 1];
        const arrivalDeltaNM = segmentCount === 0 ? creditDenomNM : 0;
        let arrivalSogKts = 0;
        if (segmentCount === 0) {
          const arrivalWind = readCell(destForecast?.windSpeedKts, arrivalHourIdx) ?? 12;
          const arrivalDir =
            readCell(destForecast?.windDirectionDeg, arrivalHourIdx) ??
            (destPt.bearingDeg + 90) % 360;
          arrivalSogKts = computeSegmentRawSog({
            edge,
            vessel,
            polarScale,
            bearingDeg: destPt.bearingDeg,
            windSpeedKts: arrivalWind,
            windDirDeg: arrivalDir,
          });
        }
        inspectHour(
          destForecast,
          arrivalHourIdx,
          destPt.bearingDeg,
          destPt.isInland,
          arrivalDeltaNM,
          arrivalSogKts,
          segmentCount > 0 ? segmentCount - 1 : -1
        );
      }
    }

    const hasLiveObservations = windCount > 0;
    const effectiveLiveCoverageNM = hasLiveObservations ? liveCoverageNM : 0;

    const avgPolarSogKts = opposingCurrentImpassable
      ? 0
      : hasLiveObservations && weightedSogNM > 0
        ? round1(weightedSogSum / weightedSogNM)
        : round1(Math.max(4.5, vessel.cruisingMotorSpeedKts));

    const estimatedTransitHours = opposingCurrentImpassable
      ? 0
      : avgPolarSogKts > 0
        ? round1(nominalTotalNM / avgPolarSogKts)
        : 0;

    const motorHoursPct =
      totalSampledHours > 0
        ? Math.round((motorSampledHours / totalSampledHours) * 100)
        : isPureInland
          ? 100
          : 0;

    // Round display values before threshold evaluation so displayed numbers and verdicts never contradict
    const roundedPeakWindKts = round1(peakWindKts);
    const roundedPeakGustKts = round1(peakGustKts);
    const roundedPeakWaveFt = peakWaveFt !== null ? round1(peakWaveFt) : null;
    const roundedMinSwellPeriodSec =
      minSwellPeriodSec !== null ? round1(minSwellPeriodSec) : null;
    const roundedMinPressureHpa =
      minPressureHpa !== null ? round1(minPressureHpa) : null;
    const roundedMaxPressureDrop3hHpa = round1(maxPressureDrop3hHpa);
    const roundedMaxHeelDeg = round1(maxHeelDeg);

    // Determine Go / Caution / No-Go verdict & emoji-free rationales
    const noGoReasons: string[] = [];
    const cautionReasons: string[] = [];
    const positiveReasons: string[] = [];

    if (opposingCurrentImpassable) {
      noGoReasons.push(
        'Opposing current reduces net headway to <= 0.5 kt; wait for favorable tidal/current window.'
      );
    }
    if (roundedPeakGustKts >= 34) {
      noGoReasons.push(`Gale-force gusts to ${roundedPeakGustKts} kt forecast.`);
    }
    if (roundedPeakWindKts >= 28) {
      noGoReasons.push(`Sustained heavy air to ${roundedPeakWindKts} kt.`);
    }
    if (roundedPeakWaveFt !== null && roundedPeakWaveFt >= 12) {
      noGoReasons.push(`Hazardous significant seas to ${roundedPeakWaveFt} ft.`);
    }
    if (hasSteepChop) {
      noGoReasons.push(
        steepChopDetail ?? 'Steep short-period chop (>= 8 ft at <= 6s period).'
      );
    }
    if (roundedMaxPressureDrop3hHpa <= -4.0) {
      noGoReasons.push(
        `Rapid barometric drop (${roundedMaxPressureDrop3hHpa} hPa in 3h) signaling frontal passage.`
      );
    }

    if (roundedPeakGustKts >= 25 && roundedPeakGustKts < 34) {
      cautionReasons.push(`Fresh gusts to ${roundedPeakGustKts} kt along corridor.`);
    }
    if (roundedPeakWindKts >= 22 && roundedPeakWindKts < 28) {
      cautionReasons.push(`Strong sustained breeze to ${roundedPeakWindKts} kt.`);
    }
    if (
      roundedPeakWaveFt !== null &&
      roundedPeakWaveFt >= 8 &&
      roundedPeakWaveFt < 12
    ) {
      cautionReasons.push(`Elevated seas to ${roundedPeakWaveFt} ft.`);
    }
    if (hasUpwindBeat) {
      cautionReasons.push(
        upwindBeatDetail ?? 'Extended close-hauled beat in >= 18 kt wind.'
      );
    }
    if (roundedMaxHeelDeg >= 22) {
      cautionReasons.push(`Estimated vessel heel up to ${roundedMaxHeelDeg} deg.`);
    }
    if (
      roundedMaxPressureDrop3hHpa <= -2.0 &&
      roundedMaxPressureDrop3hHpa > -4.0
    ) {
      cautionReasons.push(
        `Falling barometer (${roundedMaxPressureDrop3hHpa} hPa in 3h).`
      );
    }

    let verdict: DepartureWindowVerdict;
    let score: number;
    let rawScoreBeforeClamp = 35;
    const reasons: string[] = [];

    if (!hasLiveObservations && noGoReasons.length === 0) {
      // Zero live weather observations: never fabricate GO bonuses or beat observed days
      verdict = 'CAUTION';
      score = 35;
      reasons.push(
        'No live forecast data available within this departure window.'
      );
      if (cautionReasons.length > 0) {
        reasons.push(...cautionReasons);
      }
      if (horizonTruncated) {
        reasons.push(
          `Evaluated strictly within live forecast horizon (${Math.round(effectiveLiveCoverageNM).toLocaleString('en-US')} NM covered).`
        );
      }
    } else {
      if (noGoReasons.length > 0) {
        verdict = 'NO_GO';
      } else if (cautionReasons.length > 0) {
        verdict = 'CAUTION';
      } else {
        verdict = 'GO';
      }

      // Pillar 1: Per-NM strictly non-negative coverage-integral scoring normalized by total corridor NM.
      // Unobserved miles earn neutral 0, eliminating step-cliff & truncation-inversion bias without flat penalties.
      const avgTwa = twaCount > 0 ? twaSum / twaCount : null;
      const avgWind = windCount > 0 ? windSum / windCount : null;

      const baseCovBonus = 4 * clamp01(baseCovCreditNM / creditDenomNM);
      const sailBonus =
        (isPureInland ? 12 : 4) * clamp01(sailCreditNM / creditDenomNM);
      const reachBonus = isPureInland
        ? 0
        : 9 * clamp01(reachCreditNM / creditDenomNM);
      const calmSeaBonus = isPureInland
        ? 0
        : 8 * clamp01(calmSeaCreditNM / creditDenomNM);
      const sogBonus = 5 * clamp01(sogCreditNM / creditDenomNM);

      if (
        !isPureInland &&
        avgTwa !== null &&
        avgWind !== null &&
        reachBonus >= 4.5
      ) {
        positiveReasons.push(
          `Favorable reaching angle (avg TWA ${Math.round(avgTwa)} deg) in ${round1(avgWind)} kt breeze.`
        );
      }
      if (
        hasLiveObservations &&
        roundedPeakWaveFt !== null &&
        roundedPeakWaveFt < 6
      ) {
        positiveReasons.push(
          `Manageable seas peaking at ${roundedPeakWaveFt} ft.`
        );
      } else if (hasLiveObservations && isInlandCorridor && verdict === 'GO') {
        positiveReasons.push(
          `Protected inland transit with peak wind ${roundedPeakWindKts} kt.`
        );
      }
      if (
        hasLiveObservations &&
        weightedSogNM > 0 &&
        motorHoursPct <= 25 &&
        avgPolarSogKts >= 6.5 &&
        sogBonus >= 2.5
      ) {
        positiveReasons.push(
          `Strong polar speed averaging ${avgPolarSogKts.toFixed(1)} kt SOG.`
        );
      }

      let rawScore =
        70 + baseCovBonus + sailBonus + reachBonus + calmSeaBonus + sogBonus;

      if (roundedPeakGustKts >= 25) rawScore -= (roundedPeakGustKts - 24) * 2.2;
      if (roundedPeakWindKts >= 22) rawScore -= (roundedPeakWindKts - 21) * 2.5;
      if (roundedPeakWaveFt !== null && roundedPeakWaveFt >= 8) {
        rawScore -= (roundedPeakWaveFt - 7) * 4.5;
      }
      if (hasSteepChop) rawScore -= 25;
      if (roundedMaxPressureDrop3hHpa <= -2.0) {
        rawScore -= Math.abs(roundedMaxPressureDrop3hHpa) * 4;
      }
      if (hasUpwindBeat) rawScore -= 12;
      if (roundedMaxHeelDeg >= 22) rawScore -= 8;
      if (opposingCurrentImpassable) rawScore -= 50;

      rawScoreBeforeClamp = rawScore;

      score =
        verdict === 'GO'
          ? clampRoundScore(rawScore, 70, 100)
          : verdict === 'CAUTION'
            ? clampRoundScore(rawScore, 40, 69)
            : clampRoundScore(rawScore, 0, 39);

      if (verdict === 'NO_GO') {
        reasons.push(...noGoReasons, ...cautionReasons.slice(0, 1));
      } else if (verdict === 'CAUTION') {
        reasons.push(...cautionReasons, ...positiveReasons.slice(0, 1));
      } else {
        reasons.push(...positiveReasons);
        if (reasons.length === 0) {
          reasons.push(
            `Clean sailing window: peak wind ${roundedPeakWindKts} kt, gusts ${roundedPeakGustKts} kt.`
          );
        }
      }

      if (horizonTruncated) {
        reasons.push(
          `Evaluated strictly within live forecast horizon (${Math.round(effectiveLiveCoverageNM).toLocaleString('en-US')} NM covered).`
        );
      }
    }

    windowHasObservations.push(hasLiveObservations);
    dayMeta.push({
      hasLiveObservations,
      segInspectedWind,
      segUpwindBeat,
      segHighHeel,
      segImpassable,
      lastEnteredSegIdx,
      liveCoverageNM: effectiveLiveCoverageNM,
      hasUpwindBeat,
      hasHighHeel: roundedMaxHeelDeg >= 22,
      opposingCurrentImpassable,
      trailingWind: computeTrailingVectorMeanWind(trailingWindSamples),
      rawScoreBeforeClamp,
    });
    windows.push({
      dayIndex,
      departIso,
      verdict,
      score,
      peakWindKts: roundedPeakWindKts,
      peakGustKts: roundedPeakGustKts,
      peakWaveFt: roundedPeakWaveFt,
      minSwellPeriodSec: roundedMinSwellPeriodSec,
      minPressureHpa: roundedMinPressureHpa,
      maxPressureDrop3hHpa: roundedMaxPressureDrop3hHpa,
      avgPolarSogKts,
      estimatedTransitHours,
      motorHoursPct,
      maxHeelDeg: roundedMaxHeelDeg,
      dominantSailPlan: pickDominantSailPlan(sailPlanCounts, edge, vessel),
      horizonTruncated,
      liveCoverageNM: round1(effectiveLiveCoverageNM),
      reasons,
    });
  }

  // Pillar 2: Strictly in-horizon unreached-segment bearing-hazard persistence guard.
  // Never accesses out-of-horizon forecast cells: projects ONLY truncated day i's own
  // trailing (<= 6h) in-horizon vector-mean wind onto static unreached segment bearings
  // where a longer-coverage observed day j already encountered a bearing-dependent hazard.
  if (segmentCount > 0) {
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      const m = dayMeta[i];
      if (!w.horizonTruncated || !m.hasLiveObservations || !m.trailingWind) {
        continue;
      }

      const { speedKts: prevWind, dirDeg: prevDir } = m.trailingWind;
      let projectedUpwind = false;
      let projectedUpwindTwa = 0;
      let projectedHeel = false;
      let projectedHeelDeg = 0;
      let projectedImpassable = false;

      for (let segIdx = 0; segIdx < segmentCount; segIdx++) {
        if (m.segInspectedWind[segIdx]) continue;

        let otherUpwind = false;
        let otherHeel = false;
        let otherImpassable = false;

        for (let j = 0; j < windows.length; j++) {
          if (j === i) continue;
          const mj = dayMeta[j];
          if (!mj.hasLiveObservations) continue;
          const hasFurtherProgress =
            mj.lastEnteredSegIdx > m.lastEnteredSegIdx ||
            (mj.liveCoverageNM > m.liveCoverageNM &&
              mj.segInspectedWind[segIdx]);
          if (!hasFurtherProgress || segIdx > mj.lastEnteredSegIdx) {
            continue;
          }
          if (mj.segUpwindBeat[segIdx]) otherUpwind = true;
          if (mj.segHighHeel[segIdx]) otherHeel = true;
          if (mj.segImpassable[segIdx]) otherImpassable = true;
        }

        if (!otherUpwind && !otherHeel && !otherImpassable) continue;

        const segBearing = samplePoints[segIdx].bearingDeg;
        const twa = normalizeTwa(prevDir - segBearing);

        if (
          !isPureInland &&
          otherUpwind &&
          !m.hasUpwindBeat &&
          twa < 50 &&
          round1(prevWind) >= 18
        ) {
          projectedUpwind = true;
          projectedUpwindTwa = twa;
        }

        if (!isPureInland && otherHeel && !m.hasHighHeel) {
          const heel = round1(calculateVesselHeelAngle(twa, prevWind));
          if (heel >= 22) {
            projectedHeel = true;
            if (heel > projectedHeelDeg) {
              projectedHeelDeg = heel;
            }
          }
        }

        if (otherImpassable && !m.opposingCurrentImpassable) {
          const projectedSog = computeSegmentRawSog({
            edge,
            vessel,
            polarScale,
            bearingDeg: segBearing,
            windSpeedKts: prevWind,
            windDirDeg: prevDir,
          });
          if (projectedSog <= 0.5) {
            projectedImpassable = true;
          }
        }
      }

      if (projectedUpwind || projectedHeel || projectedImpassable) {
        let adjustedRaw = m.rawScoreBeforeClamp;
        if (projectedUpwind) adjustedRaw -= 12;
        if (projectedHeel) adjustedRaw -= 8;
        if (projectedImpassable) adjustedRaw -= 50;

        if (projectedImpassable) {
          w.verdict = 'NO_GO';
        } else if (w.verdict === 'GO') {
          w.verdict = 'CAUTION';
        }

        w.score =
          w.verdict === 'CAUTION'
            ? clampRoundScore(adjustedRaw, 40, 69)
            : clampRoundScore(adjustedRaw, 0, 39);

        if (projectedImpassable) {
          w.reasons.unshift(
            'Unreached corridor segments face impassable opposing current under prevailing wind.'
          );
        }
        if (projectedHeel) {
          w.reasons.unshift(
            `Unreached corridor segments face elevated heel (${projectedHeelDeg} deg) under prevailing ${round1(prevWind)} kt wind.`
          );
        }
        if (projectedUpwind) {
          w.reasons.unshift(
            `Unreached corridor segments face an upwind beat (TWA ${Math.round(projectedUpwindTwa)} deg in ${round1(prevWind)} kt) under prevailing wind.`
          );
        }
      }
    }
  }

  // Prevent unverified-marine-tail days (e.g. Day 6 beyond 150h/192h Marine feed) from jumping to GO above observed marine seas
  const anyObservedMarineWaves =
    !isInlandCorridor && windows.some((w) => w.peakWaveFt !== null);
  if (anyObservedMarineWaves) {
    const observedMarineNonNoGoScores = windows
      .filter((w) => w.peakWaveFt !== null && w.verdict !== 'NO_GO')
      .map((w) => w.score);
    const bestObservedMarineScore =
      observedMarineNonNoGoScores.length > 0
        ? Math.max(...observedMarineNonNoGoScores)
        : null;

    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      if (!windowHasObservations[i] || w.peakWaveFt !== null) continue;

      const unverifiedReason =
        'Marine wave forecast unavailable for this departure window; sea state unverified.';
      if (!w.reasons.includes(unverifiedReason)) {
        w.reasons.unshift(unverifiedReason);
      }
      if (w.verdict === 'GO') {
        w.verdict = 'CAUTION';
      }
      if (w.verdict === 'CAUTION') {
        const cap =
          bestObservedMarineScore !== null
            ? Math.min(58, Math.max(40, bestObservedMarineScore - 5))
            : 55;
        w.score = Math.min(w.score, cap);
      }
    }
  }

  let bestWindowIndex = 0;
  for (let i = 1; i < windows.length; i++) {
    const cur = windows[i];
    const best = windows[bestWindowIndex];
    const curHasObs = windowHasObservations[i];
    const bestHasObs = windowHasObservations[bestWindowIndex];

    if (curHasObs && !bestHasObs) {
      bestWindowIndex = i;
      continue;
    }
    if (!curHasObs && bestHasObs) {
      continue;
    }

    const curHasMarine = !isInlandCorridor && cur.peakWaveFt !== null;
    const bestHasMarine = !isInlandCorridor && best.peakWaveFt !== null;

    if (
      cur.score > best.score ||
      (cur.score === best.score && curHasMarine && !bestHasMarine) ||
      (cur.score === best.score &&
        curHasMarine === bestHasMarine &&
        cur.liveCoverageNM > best.liveCoverageNM)
    ) {
      bestWindowIndex = i;
    }
  }

  const anyTruncated = windows.some((w) => w.horizonTruncated);
  let horizonNote: string | undefined;
  if (anyTruncated) {
    const bestCoverage = Math.min(
      nominalTotalNM,
      Math.max(0, windows[bestWindowIndex]?.liveCoverageNM ?? 0)
    );
    if (bestCoverage <= 0) {
      horizonNote =
        'Live 7-Day Departure Window (limited forecast coverage); remaining passage uses monthly climatology.';
    } else {
      const step = bestCoverage < 100 ? 10 : 50;
      const roundedRaw = Math.round(bestCoverage / step) * step;
      const minFloor =
        step === 10 ? Math.max(1, Math.min(10, Math.round(bestCoverage))) : 100;
      const boundedCoverage = Math.min(
        Math.max(1, Math.round(nominalTotalNM)),
        Math.max(minFloor, roundedRaw)
      );
      horizonNote = `Live 7-Day Departure Window (first ~${boundedCoverage.toLocaleString('en-US')} NM); remaining passage uses monthly climatology.`;
    }
  }

  return {
    edgeId: edge.id,
    direction,
    vesselId: vessel.id,
    isInlandCorridor,
    samplePoints,
    buoys: {
      origin: buoyOrigin,
      destination: buoyDest,
      coverageNote: buildBuoyCoverageNote(buoyOrigin, buoyDest, isInlandCorridor),
    },
    windows,
    bestWindowIndex,
    horizonNote,
  };
}

/**
 * Deterministic climatology fallback when live Open-Meteo Forecast is unreachable
 * or returns malformed JSON. Returns HTTP 200-compatible 7-day response with `status: 'fallback'`.
 */
export function createClimatologyFallbackWindow(
  edge: CorridorEdge,
  direction: 'forward' | 'reverse',
  vessel: VesselEnvelope,
  reason: string,
  now: Date = new Date()
): CorridorWeatherWindowResponse {
  const samplePoints = sampleCorridorWeatherPoints(edge, direction, 5);
  const isInlandCorridor = samplePoints.every((pt) => pt.isInland);
  const monthIdx = now.getUTCMonth();
  const monthRow = edge.monthly[monthIdx] ?? edge.monthly[0];

  const baseWind = monthRow
    ? (monthRow.windMinKts + monthRow.windMaxKts) / 2
    : 14;
  const peakWind = monthRow ? monthRow.windMaxKts : 18;
  const peakGust = round1(peakWind * 1.22);
  const windDir = monthRow?.windDirDeg ?? 270;
  const bearingDeg = samplePoints[0]?.bearingDeg ?? 0;
  const twa = normalizeTwa(windDir - bearingDeg);
  const polarScale = getVesselPolarScale(vessel);
  const rawPolar =
    interpolatePolarSpeed(twa < 38 ? 45 : twa, baseWind, JEANNEAU_49_POLARS) *
    polarScale;
  const stw =
    isInlandCorridor || twa < 38 || baseWind < 6
      ? Math.max(rawPolar * 0.86, vessel.cruisingMotorSpeedKts)
      : Math.max(rawPolar * 0.86, 4.6);
  const projectedCurrent = projectCurrentAlongBearing(
    edge.currentVector,
    bearingDeg
  );
  const sog = round1(Math.max(1.5, stw + projectedCurrent));
  const transitHours = sog > 0 ? round1(edge.distanceNM / sog) : 0;
  const peakWaveFt = isInlandCorridor
    ? null
    : parseMonthlySwellRangeMaxFt(monthRow?.swellFt);
  const heel = isInlandCorridor ? 0 : calculateVesselHeelAngle(twa, baseWind);
  const sailPlan = isInlandCorridor
    ? edge.waterType === 'inland-canal'
      ? 'Diesel Canal Propulsion (No-Wake Speed Zones)'
      : `Motor-Sail / Diesel (${vessel.cruisingMotorSpeedKts.toFixed(1)} kt cruise)`
    : getOptimalSailConfiguration(twa, baseWind);

  let verdict: DepartureWindowVerdict = 'GO';
  let score = 78;
  if (monthRow?.verdict === 'avoid' || peakGust >= 34 || (peakWaveFt !== null && peakWaveFt >= 12)) {
    verdict = 'NO_GO';
    score = 28;
  } else if (
    monthRow?.verdict === 'caution' ||
    peakGust >= 25 ||
    peakWind >= 22 ||
    (peakWaveFt !== null && peakWaveFt >= 8)
  ) {
    verdict = 'CAUTION';
    score = 56;
  }

  const baseUtcDay = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
  );

  const windows: DepartureWindowDay[] = Array.from({ length: 7 }, (_, dayIndex) => ({
    dayIndex,
    departIso: formatUtcDayDepartIso(baseUtcDay, dayIndex),
    verdict,
    score,
    peakWindKts: round1(peakWind),
    peakGustKts: peakGust,
    peakWaveFt,
    minSwellPeriodSec: null,
    minPressureHpa: null,
    maxPressureDrop3hHpa: 0,
    avgPolarSogKts: sog,
    estimatedTransitHours: transitHours,
    motorHoursPct: isInlandCorridor || twa < 38 || baseWind < 6 ? 100 : 15,
    maxHeelDeg: round1(heel),
    dominantSailPlan: sailPlan,
    horizonTruncated: transitHours > 168,
    liveCoverageNM: 0,
    reasons: [
      `Monthly climatology baseline (${monthRow?.windDirLabel ?? 'Variable'} ${monthRow?.windMinKts ?? 10}-${monthRow?.windMaxKts ?? 18} kt).`,
      'Live Open-Meteo 7-day forecast unavailable; displaying seasonal pilot-chart estimate.',
    ],
  }));

  return {
    status: 'fallback',
    edgeId: edge.id,
    direction,
    vesselId: vessel.id,
    fetchedAt: now.toISOString(),
    isInlandCorridor,
    samplePoints,
    buoys: {
      origin: null,
      destination: null,
      coverageNote: isInlandCorridor
        ? 'Monthly Inland Climatology Fallback — No Live Buoy'
        : 'Monthly Marine Climatology Fallback — No Live Buoy',
    },
    windows,
    bestWindowIndex: 0,
    horizonNote:
      transitHours > 168
        ? 'Monthly climatology fallback active while live 7-day forecast feed is unreachable.'
        : undefined,
    fallbackReason: reason,
  };
}
