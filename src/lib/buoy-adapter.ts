/**
 * Hardened Great Lakes & Inland Buoy Observation Adapter (NOAA NDBC / Environment Canada).
 *
 * Security invariants (zero SSRF):
 * - Strictly validates every request against an immutable server-side allowlist keyed
 *   by canonical `NavNode.id` using `Object.prototype.hasOwnProperty`.
 * - Enforces a fixed HTTPS upstream host allowlist (`ndbc.noaa.gov`, `www.ndbc.noaa.gov`,
 *   `api.weather.gc.ca`) and strict station ID syntax (`/^[A-Za-z0-9]{4,8}$/`).
 * - Never accepts caller-supplied URLs or arbitrary station identifiers.
 * - Uses `AbortSignal.timeout(4000)` and `next: { revalidate: 900 }` caching with silent
 *   graceful fallback (`null`) on any network, timeout, HTTP, or parse error.
 */

import type { BuoyObservationWithFreshness } from '@/types/weather-router';

export interface InlandBuoyObservation {
  stationId: string;
  source: 'NOAA NDBC' | 'Environment Canada';
  observedAt: string;
  waveHeightFt: number | null;
  wavePeriodSec: number | null;
  windSpeedKts: number | null;
  windGustKts: number | null;
  windDirectionDeg: number | null;
  pressureHpa: number | null;
  waterTempC: number | null;
  waterTempF: number | null;
}

/**
 * Immutable server-side Great Lakes buoy allowlist keyed strictly by canonical NavNode ID.
 * - toronto: 45159 (Environment Canada / NDBC Western Lake Ontario), 45012 (NOAA East Lake Ontario)
 * - kingston: 45135 (Prince Edward Point), 45012 (East Lake Ontario)
 * - oswego-ny: 45012 (NOAA East Lake Ontario off Oswego)
 * - chicago-monroe: 45007 (South Lake Michigan), 45174 (Wilmette / Chicago nearshore)
 */
export const INLAND_BUOY_STATION_ALLOWLIST: Readonly<Record<string, readonly string[]>> =
  Object.freeze({
    toronto: Object.freeze(['45159', '45012']),
    kingston: Object.freeze(['45135', '45012']),
    'oswego-ny': Object.freeze(['45012']),
    'chicago-monroe': Object.freeze(['45007', '45174']),
  });

/**
 * Fixed upstream HTTPS host allowlist for NOAA NDBC & Environment Canada feeds.
 */
export const ALLOWED_BUOY_HOSTS: ReadonlySet<string> = new Set([
  'www.ndbc.noaa.gov',
  'ndbc.noaa.gov',
  'api.weather.gc.ca',
]);

const ALL_ALLOWLISTED_STATION_IDS: ReadonlySet<string> = new Set(
  Object.values(INLAND_BUOY_STATION_ALLOWLIST).flat()
);

/**
 * Environment Canada (MSC) buoy stations distributed via NOAA NDBC realtime2 feeds.
 * Used for accurate agency attribution across Great Lakes and Atlantic Canada stations.
 */
export const ENVIRONMENT_CANADA_STATION_IDS: ReadonlySet<string> = new Set([
  '45159',
  '45135',
  '45142',
  '45138',
  '44258',
  '44137',
  '44150',
  '44139',
  '44251',
]);

/**
 * Additive 22-node regional NOAA NDBC & Environment Canada buoy allowlist keyed strictly
 * by canonical NavNode ID for corridor departure-window telemetry.
 * Existing inland allowlist & buildNdbcStationUrl remain strictly locked for /api/marine-weather.
 */
export const REGIONAL_BUOY_STATION_ALLOWLIST: Readonly<
  Record<string, readonly string[]>
> = Object.freeze({
  // Great Lakes (5)
  toronto: Object.freeze(['45159', '45012']),
  kingston: Object.freeze(['45135', '45012']),
  'oswego-ny': Object.freeze(['45012']),
  'welland-canal': Object.freeze(['45159', '45142']),
  'chicago-monroe': Object.freeze(['45007', '45174']),
  // US Pacific & Hawaii (2)
  'santa-barbara': Object.freeze(['46053', '46054']),
  'honolulu-hawaii': Object.freeze(['51201', '51001']),
  // US Gulf / East Coast / Bermuda / Caribbean (11)
  miami: Object.freeze(['FWYF1', '41114']),
  'key-west': Object.freeze(['SANF1', 'KYWF1']),
  'tampa-bay': Object.freeze(['42036', '42099']),
  'mobile-al': Object.freeze(['42012', '42040']),
  'norfolk-va': Object.freeze(['44014', '44099']),
  'new-york-harbor': Object.freeze(['44025', '44065']),
  'bar-harbor-maine': Object.freeze(['44027', '44034']),
  bermuda: Object.freeze(['41049']),
  'tortola-bvi': Object.freeze(['41052', '41043']),
  'st-martin': Object.freeze(['41040']),
  antigua: Object.freeze(['41040']),
  // Atlantic Canada (4)
  halifax: Object.freeze(['44258', '44137']),
  'cabot-strait': Object.freeze(['44150', '44139']),
  'st-johns-newfoundland': Object.freeze(['44139', '44251']),
  tadoussac: Object.freeze(['45138']),
});

export const ALL_REGIONAL_BUOY_STATION_IDS: ReadonlySet<string> = new Set(
  Object.values(REGIONAL_BUOY_STATION_ALLOWLIST).flat()
);

const BUOY_STATION_NAMES: Readonly<Record<string, string>> = Object.freeze({
  '45159': 'Western Lake Ontario',
  '45012': 'East Lake Ontario (Oswego)',
  '45135': 'Prince Edward Point',
  '45142': 'Port Colborne (East Lake Erie)',
  '45007': 'South Lake Michigan',
  '45174': 'Wilmette / Chicago Nearshore',
  '46053': 'East Santa Barbara Channel',
  '46054': 'West Santa Barbara Channel',
  '51201': 'Waimea Bay, Oahu',
  '51001': 'NW Hawaii Offshore',
  FWYF1: 'Fowey Rocks, Miami',
  '41114': 'Fort Pierce Offshore',
  SANF1: 'Sand Key Reef, Key West',
  KYWF1: 'Key West Harbor',
  '42036': 'West Tampa Offshore',
  '42099': 'Offshore St. Petersburg',
  '42012': 'Orange Beach / Mobile Offshore',
  '42040': 'Luke Offshore Platform',
  '44014': 'Virginia Beach Offshore',
  '44099': 'Cape Henry, VA',
  '44025': 'Long Island / NY Bight',
  '44065': 'New York Harbor Entrance',
  '44027': 'Jonesport / Gulf of Maine',
  '44034': 'Eastern Maine Shelf',
  '41049': 'South Bermuda Offshore',
  '41052': 'South of St. John, VI',
  '41043': 'NE Puerto Rico / Virgin Pass',
  '41040': 'North Equatorial / Leeward Basin',
  '44258': 'Halifax Harbour',
  '44137': 'East Scotian Slope',
  '44150': 'La Have Bank / Cabot Approach',
  '44139': 'Banquereau Bank',
  '44251': 'Nickerson Bank (Grand Banks)',
  '45138': 'Mont-Louis / St. Lawrence Estuary',
});

const STATION_ID_REGEX = /^[A-Za-z0-9]{4,8}$/;
const BUOY_FETCH_TIMEOUT_MS = 4000;
const MAX_NDBC_ROWS_TO_INSPECT = 20;

/**
 * Returns the allowlisted buoy station IDs for a canonical inland NavNode ID,
 * safely rejecting prototype keys (`__proto__`, `constructor`, etc.).
 */
export function getAllowlistedBuoyStations(nodeId: string): readonly string[] {
  if (typeof nodeId !== 'string') return [];
  const key = nodeId.trim();
  if (!key || !Object.prototype.hasOwnProperty.call(INLAND_BUOY_STATION_ALLOWLIST, key)) {
    return [];
  }
  return INLAND_BUOY_STATION_ALLOWLIST[key] ?? [];
}

/**
 * Checks whether a `(nodeId, stationId)` pair is explicitly allowlisted.
 */
export function isAllowlistedBuoyStation(nodeId: string, stationId: string): boolean {
  if (typeof stationId !== 'string' || !STATION_ID_REGEX.test(stationId)) {
    return false;
  }
  return getAllowlistedBuoyStations(nodeId).includes(stationId);
}

/**
 * Constructs and host-validates an NDBC real-time text feed URL for an allowlisted station.
 */
export function buildNdbcStationUrl(stationId: string): string | null {
  if (
    typeof stationId !== 'string' ||
    !STATION_ID_REGEX.test(stationId) ||
    !ALL_ALLOWLISTED_STATION_IDS.has(stationId)
  ) {
    return null;
  }
  const url = new URL(`https://www.ndbc.noaa.gov/data/realtime2/${stationId}.txt`);
  if (url.protocol !== 'https:' || !ALLOWED_BUOY_HOSTS.has(url.hostname)) {
    return null;
  }
  return url.toString();
}

function parseNdbcNumber(token: string | undefined): number | null {
  if (!token || token.toUpperCase() === 'MM') {
    return null;
  }
  const value = Number(token);
  return Number.isFinite(value) ? value : null;
}

function parseBoundedNdbcNumber(
  token: string | undefined,
  min: number,
  max: number,
  minExclusive = false,
  maxExclusive = false
): number | null {
  const value = parseNdbcNumber(token);
  if (value === null) return null;
  if (minExclusive ? value <= min : value < min) return null;
  if (maxExclusive ? value >= max : value > max) return null;
  return value;
}

function round1(val: number | null): number | null {
  if (val === null || !Number.isFinite(val)) return null;
  const scaled = val * 10;
  if (!Number.isFinite(scaled)) return null;
  const rounded = Math.round(scaled) / 10;
  return Number.isFinite(rounded) ? (rounded === 0 ? 0 : rounded) : null;
}

/**
 * Parses an NDBC real-time `.txt` observation feed into structured marine telemetry.
 * Scans up to 20 non-comment rows after the header and returns the first row with a valid
 * calendar timestamp and at least one physically bounded telemetry reading.
 * Returns `null` if the payload is malformed or contains no usable sensor measurements.
 */
export function parseNdbcRealtimeText(
  rawText: string,
  stationId: string
): InlandBuoyObservation | null {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) return null;

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) return null;

  const headerIdx = lines.findIndex(
    (line) => line.startsWith('#YY') || line.startsWith('#YYYY')
  );
  if (headerIdx < 0) return null;

  const headers = lines[headerIdx].replace(/^#/, '').split(/\s+/);

  let inspectedRows = 0;
  for (let i = headerIdx + 1; i < lines.length && inspectedRows < MAX_NDBC_ROWS_TO_INSPECT; i++) {
    const dataLine = lines[i];
    if (dataLine.startsWith('#')) continue;
    inspectedRows += 1;

    const cols = dataLine.split(/\s+/);
    if (cols.length < 5) continue;

    const getCol = (name: string): string | undefined => {
      const idx = headers.indexOf(name);
      return idx >= 0 ? cols[idx] : undefined;
    };

    const yearStr = getCol('YY') ?? getCol('YYYY');
    const monthStr = getCol('MM');
    const dayStr = getCol('DD');
    const hourStr = getCol('hh');
    const minStr = getCol('mm');

    if (
      !yearStr ||
      !monthStr ||
      !dayStr ||
      !hourStr ||
      !minStr ||
      !/^\d+$/.test(yearStr) ||
      !/^\d+$/.test(monthStr) ||
      !/^\d+$/.test(dayStr) ||
      !/^\d+$/.test(hourStr) ||
      !/^\d+$/.test(minStr)
    ) {
      continue;
    }

    const yearRaw = Number(yearStr);
    const monthRaw = Number(monthStr);
    const dayRaw = Number(dayStr);
    const hourRaw = Number(hourStr);
    const minRaw = Number(minStr);

    const fullYear = yearRaw < 100 ? 2000 + yearRaw : yearRaw;
    if (
      fullYear < 1970 ||
      fullYear > 2100 ||
      monthRaw < 1 ||
      monthRaw > 12 ||
      dayRaw < 1 ||
      dayRaw > 31 ||
      hourRaw < 0 ||
      hourRaw > 23 ||
      minRaw < 0 ||
      minRaw > 59
    ) {
      continue;
    }

    const observedDate = new Date(
      Date.UTC(fullYear, monthRaw - 1, dayRaw, hourRaw, minRaw, 0)
    );
    if (
      Number.isNaN(observedDate.getTime()) ||
      observedDate.getUTCFullYear() !== fullYear ||
      observedDate.getUTCMonth() !== monthRaw - 1 ||
      observedDate.getUTCDate() !== dayRaw ||
      observedDate.getUTCHours() !== hourRaw ||
      observedDate.getUTCMinutes() !== minRaw
    ) {
      continue;
    }

    // Apply per-column physical bounds (preserves valid WDIR=99° and PRES=999 hPa
    // while rejecting negative, overflow, and legacy 99.0/999.0/9999.0 sentinels)
    const waveHeightM = parseBoundedNdbcNumber(getCol('WVHT'), 0, 40);
    const dpdSec = parseBoundedNdbcNumber(getCol('DPD'), 0, 40, true);
    const apdSec = parseBoundedNdbcNumber(getCol('APD'), 0, 40, true);
    const windMs = parseBoundedNdbcNumber(getCol('WSPD'), 0, 90, false, true);
    const gustMs = parseBoundedNdbcNumber(getCol('GST'), 0, 90, false, true);
    const windDir = parseBoundedNdbcNumber(getCol('WDIR'), 0, 360);
    const pressure = parseBoundedNdbcNumber(getCol('PRES'), 850, 1100);
    const waterTempC = parseBoundedNdbcNumber(getCol('WTMP'), -5, 45);

    const waveHeightFt = waveHeightM !== null ? round1(waveHeightM * 3.28084) : null;
    const wavePeriodSec = round1(dpdSec ?? apdSec);
    const windSpeedKts = windMs !== null ? round1(windMs * 1.94384) : null;
    const windGustKts = gustMs !== null ? round1(gustMs * 1.94384) : null;
    const windDirectionDeg =
      windDir !== null
        ? Math.round(windDir) === 0
          ? 0
          : Math.round(windDir)
        : null;
    const pressureHpa = round1(pressure);
    const waterTempCRounded = round1(waterTempC);
    const waterTempF =
      waterTempC !== null ? round1((waterTempC * 9) / 5 + 32) : null;

    if (
      waveHeightFt === null &&
      windSpeedKts === null &&
      pressureHpa === null &&
      waterTempCRounded === null
    ) {
      continue;
    }

    return {
      stationId,
      source: ENVIRONMENT_CANADA_STATION_IDS.has(stationId)
        ? 'Environment Canada'
        : 'NOAA NDBC',
      observedAt: observedDate.toISOString(),
      waveHeightFt,
      wavePeriodSec,
      windSpeedKts,
      windGustKts,
      windDirectionDeg,
      pressureHpa,
      waterTempC: waterTempCRounded,
      waterTempF,
    };
  }

  return null;
}

/**
 * Fetches the latest inland Great Lakes buoy observation for an allowlisted `NavNode.id`.
 * Silently returns `null` for non-allowlisted nodes, invalid stations, timeouts, or upstream errors.
 */
export async function fetchInlandBuoyObservation(
  nodeId: string,
  stationIdOverride?: string
): Promise<InlandBuoyObservation | null> {
  const allowlisted = getAllowlistedBuoyStations(nodeId);
  if (allowlisted.length === 0) return null;

  const candidates =
    stationIdOverride !== undefined
      ? isAllowlistedBuoyStation(nodeId, stationIdOverride)
        ? [stationIdOverride]
        : []
      : allowlisted;

  for (const stationId of candidates) {
    const url = buildNdbcStationUrl(stationId);
    if (!url) continue;

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(BUOY_FETCH_TIMEOUT_MS),
        next: { revalidate: 900 },
      });

      if (!response.ok) continue;

      const text = await response.text();
      const parsed = parseNdbcRealtimeText(text, stationId);
      if (parsed) {
        return parsed;
      }
    } catch {
      // Silent graceful fallback to next allowlisted buoy or wind-only mode
      continue;
    }
  }

  return null;
}

export const fetchGreatLakesBuoyObservation = fetchInlandBuoyObservation;

/**
 * Returns the regional NOAA NDBC / Environment Canada buoy station IDs for any of the 22
 * allowlisted NavNode IDs, safely rejecting prototype keys (`__proto__`, `constructor`, etc.).
 */
export function getNodeBuoyStations(nodeId: string): readonly string[] {
  if (typeof nodeId !== 'string') return [];
  const key = nodeId.trim();
  if (!key || !Object.prototype.hasOwnProperty.call(REGIONAL_BUOY_STATION_ALLOWLIST, key)) {
    return [];
  }
  return REGIONAL_BUOY_STATION_ALLOWLIST[key] ?? [];
}

/**
 * Constructs and host-validates an NDBC real-time text feed URL for any station in
 * `ALL_REGIONAL_BUOY_STATION_IDS` (keeps legacy `buildNdbcStationUrl` strictly locked to inland stations).
 */
export function buildRegionalNdbcStationUrl(stationId: string): string | null {
  if (
    typeof stationId !== 'string' ||
    !STATION_ID_REGEX.test(stationId) ||
    !ALL_REGIONAL_BUOY_STATION_IDS.has(stationId)
  ) {
    return null;
  }
  const url = new URL(`https://www.ndbc.noaa.gov/data/realtime2/${stationId}.txt`);
  if (url.protocol !== 'https:' || !ALLOWED_BUOY_HOSTS.has(url.hostname)) {
    return null;
  }
  return url.toString();
}

/**
 * Fetches the latest fresh regional NOAA NDBC / Environment Canada buoy observation for a
 * canonical `NavNode.id`. Automatically rejects stale winter hauled-out buoy readings whose
 * observation age exceeds `maxAgeHours` (default 6h) so stale autumn timestamps never appear live.
 */
export async function fetchNodeBuoyObservation(
  nodeId: string,
  maxAgeHours = 6,
  nowMs: number = Date.now()
): Promise<BuoyObservationWithFreshness | null> {
  const candidates = getNodeBuoyStations(nodeId);
  if (candidates.length === 0) return null;

  const safeMaxAge = Number.isFinite(maxAgeHours) && maxAgeHours > 0 ? maxAgeHours : 6;
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();

  for (const stationId of candidates) {
    const url = buildRegionalNdbcStationUrl(stationId);
    if (!url) continue;

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(BUOY_FETCH_TIMEOUT_MS),
        next: { revalidate: 900 },
      });

      if (!response.ok) continue;

      const text = await response.text();
      const parsed = parseNdbcRealtimeText(text, stationId);
      if (!parsed) continue;

      const observedMs = Date.parse(parsed.observedAt);
      if (!Number.isFinite(observedMs)) continue;

      // Reject bogus far-future timestamps (> 1 hour ahead of reference clock)
      if (observedMs - safeNowMs > 3_600_000) continue;

      const rawAgeHours = Math.max(0, (safeNowMs - observedMs) / 3_600_000);
      const ageHours = round1(rawAgeHours) ?? 0;
      const isStale = rawAgeHours > safeMaxAge;

      // Skip stale winter/hauled-out buoy observations and try next allowlisted station
      if (isStale) continue;

      return {
        ...parsed,
        ageHours,
        isStale: false,
        stationName: BUOY_STATION_NAMES[stationId],
      };
    } catch {
      // Silent graceful fallback to next allowlisted station or Open-Meteo marine grid
      continue;
    }
  }

  return null;
}
