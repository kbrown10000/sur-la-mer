import { CanonicalPortSlug, CANONICAL_PORT_SLUGS } from '@/types/ports';
import {
  LiveMarineForecastBlock,
  LiveMarineWeatherResponse,
  MarineWeatherMode,
} from '@/types/pilotage';
import { PORT_PILOTAGE_BY_SLUG } from '@/data/port-pilotage';
import { NAV_NODES } from '@/data/network/nodes';
import {
  fetchInlandBuoyObservation,
  type InlandBuoyObservation,
} from '@/lib/buoy-adapter';

// ---------------------------------------------------------------------------
// Unit Conversion & Rounding Helpers
// ---------------------------------------------------------------------------

function safeRound1(val: number): number | null {
  if (!Number.isFinite(val)) return null;
  const scaled = val * 10;
  if (!Number.isFinite(scaled)) return null;
  const rounded = Math.round(scaled) / 10;
  return Number.isFinite(rounded) ? (rounded === 0 ? 0 : rounded) : null;
}

export function metersToFeet(m: number | null | undefined): number | null {
  if (m === null || m === undefined || !Number.isFinite(m)) return null;
  return safeRound1(m * 3.28084);
}

export function celsiusToFahrenheit(c: number | null | undefined): number | null {
  if (c === null || c === undefined || !Number.isFinite(c)) return null;
  return safeRound1((c * 9) / 5 + 32);
}

export function kmhToKnots(kmh: number | null | undefined): number | null {
  if (kmh === null || kmh === undefined || !Number.isFinite(kmh)) return null;
  return safeRound1(kmh * 0.539957);
}

export function msToKnots(ms: number | null | undefined): number | null {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return null;
  return safeRound1(ms * 1.94384);
}

const COMPASS_POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

export function degreesToCompass(deg: number | null | undefined): string | null {
  if (deg === null || deg === undefined || !Number.isFinite(deg)) return null;
  const normalized = ((deg % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return COMPASS_POINTS[index] ?? null;
}

/**
 * Computes 3-hour barometric pressure trend according to WMO maritime thresholds:
 * Delta >= +1.2 hPa -> 'Rising'
 * Delta <= -1.2 hPa -> 'Falling'
 * -1.2 < Delta < 1.2 -> 'Steady'
 */
export function computeBarometerTrend(
  pressures: Array<number | null | undefined>
): 'Rising' | 'Steady' | 'Falling' {
  const valid = pressures.filter(
    (p): p is number => typeof p === 'number' && Number.isFinite(p)
  );
  if (valid.length < 2) return 'Steady';

  const delta =
    valid.length <= 4
      ? valid[valid.length - 1] - valid[0]
      : valid[3] - valid[0];

  if (!Number.isFinite(delta)) return 'Steady';
  if (delta >= 1.2) return 'Rising';
  if (delta <= -1.2) return 'Falling';
  return 'Steady';
}

function round1(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return safeRound1(val);
}

function round0(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  const rounded = Math.round(val);
  return Number.isFinite(rounded) ? (rounded === 0 ? 0 : rounded) : null;
}

// ---------------------------------------------------------------------------
// Canonical Weather Targets & Approach Resolution (SSRF Safe)
// ---------------------------------------------------------------------------

export interface PortWeatherTarget {
  slug: CanonicalPortSlug | string;
  nodeId?: string;
  approachId: string;
  pointLabel: string;
  lat: number;
  lon: number;
  isInland?: boolean;
}

/**
 * Common shorthand aliases mapped to canonical approach IDs for ergonomic URL queries.
 */
const SHORTHAND_ALIASES: Partial<
  Record<CanonicalPortSlug, Array<{ shorthand: string; canonicalId: string }>>
> = {
  'santa-barbara': [{ shorthand: 'sb-harbor', canonicalId: 'sb-harbor-main' }],
  'cabo-san-lucas': [{ shorthand: 'cabo-harbor', canonicalId: 'cabo-bay-main' }],
  'costa-rica': [{ shorthand: 'golfito-golfo-dulce', canonicalId: 'golfo-dulce-golfito' }],
  'panama-san-blas': [
    { shorthand: 'shelter-bay-canal', canonicalId: 'shelter-bay-colon' },
    { shorthand: 'san-blas-holandeses', canonicalId: 'san-blas-porvenir' },
  ],
  'grand-cayman': [{ shorthand: 'george-town', canonicalId: 'george-town-main' }],
  'exuma-cays': [
    { shorthand: 'highbourne-cut', canonicalId: 'highbourne-cut-inbound' },
    { shorthand: 'warderick-staniel', canonicalId: 'warderick-staniel-corridor' },
  ],
  'horta-azores': [{ shorthand: 'horta-faial', canonicalId: 'horta-faial-breakwater' }],
  'gibraltar': [{ shorthand: 'gibraltar-bay', canonicalId: 'gibraltar-bay-queensway' }],
  'mallorca': [
    { shorthand: 'palma-bay', canonicalId: 'palma-bay-darsena' },
    { shorthand: 'port-de-soller', canonicalId: 'port-de-soller-calm' },
  ],
  'amalfi-italy': [
    { shorthand: 'salerno-amalfi', canonicalId: 'salerno-marina-d-arechi' },
    { shorthand: 'capri-positano', canonicalId: 'capri-marina-grande' },
  ],
};

function buildPortApproachTargets(): Record<CanonicalPortSlug, PortWeatherTarget[]> {
  const result = {} as Record<CanonicalPortSlug, PortWeatherTarget[]>;

  for (const slug of CANONICAL_PORT_SLUGS) {
    const targets: PortWeatherTarget[] = [];
    const dossier = PORT_PILOTAGE_BY_SLUG[slug];

    if (dossier && dossier.approaches) {
      for (const app of dossier.approaches) {
        targets.push({
          slug,
          approachId: app.id,
          pointLabel: app.offshoreWeatherPoint.label,
          lat: app.offshoreWeatherPoint.lat,
          lon: app.offshoreWeatherPoint.lon,
        });
      }
    }

    // Add shorthand aliases pointing to the respective weather points
    const aliases = SHORTHAND_ALIASES[slug] || [];
    for (const alias of aliases) {
      const canonicalTarget = targets.find((t) => t.approachId === alias.canonicalId);
      if (canonicalTarget && !targets.some((t) => t.approachId === alias.shorthand)) {
        targets.push({
          slug,
          approachId: alias.shorthand,
          pointLabel: canonicalTarget.pointLabel,
          lat: canonicalTarget.lat,
          lon: canonicalTarget.lon,
        });
      }
    }

    result[slug] = targets;
  }

  return result;
}

export const PORT_APPROACH_TARGETS: Record<CanonicalPortSlug, PortWeatherTarget[]> =
  buildPortApproachTargets();

/**
 * Validates port slug and optional approach ID against canonical registry.
 * Rejects unknown slugs or arbitrary coordinates to prevent SSRF vulnerabilities.
 * Supports exact ID match as well as prefix / substring alias matching.
 */
export function getPortWeatherTarget(
  slug: string,
  approachId?: string | null
): PortWeatherTarget | null {
  if (!CANONICAL_PORT_SLUGS.includes(slug as CanonicalPortSlug)) {
    return null;
  }

  const targets = PORT_APPROACH_TARGETS[slug as CanonicalPortSlug];
  if (!targets || targets.length === 0) return null;

  if (!approachId) {
    return targets[0];
  }

  // Exact ID match
  const exact = targets.find((t) => t.approachId === approachId);
  if (exact) return exact;

  // Prefix / substring match for ergonomic lookup (e.g. 'sb-harbor' matches 'sb-harbor-main', or vice versa)
  const fuzzy = targets.find(
    (t) =>
      approachId.startsWith(t.approachId) ||
      t.approachId.startsWith(approachId)
  );
  if (fuzzy) return fuzzy;

  return null;
}

const SAFE_NODE_ID_REGEX = /^[a-z0-9][a-z0-9-]{0,63}$/;

/**
 * Resolves a registered multi-destination navigation node (`NavNode.id`) to a
 * weather target strictly from the server-side `NAV_NODES` allowlist (zero SSRF
 * and immune to prototype-pollution keys such as `__proto__` or `constructor`).
 */
export function getNodeWeatherTarget(nodeId: string): PortWeatherTarget | null {
  if (typeof nodeId !== 'string') return null;
  const trimmed = nodeId.trim();
  if (!trimmed || !SAFE_NODE_ID_REGEX.test(trimmed)) {
    return null;
  }

  const node = NAV_NODES.find((candidate) => candidate.id === trimmed);
  if (!node) return null;

  return {
    slug: node.portSlug ?? node.id,
    nodeId: node.id,
    approachId: node.id,
    pointLabel: node.weatherTarget.label,
    lat: node.weatherTarget.lat,
    lon: node.weatherTarget.lon,
    isInland: node.weatherTarget.isInland,
  };
}

// ---------------------------------------------------------------------------
// Open-Meteo Query URLs & Payload Normalization
// ---------------------------------------------------------------------------

export function buildOpenMeteoMarineUrl(lat: number, lon: number): string {
  return `https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}&current=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period,sea_surface_temperature&hourly=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period&timezone=auto&forecast_days=3`;
}

export function buildOpenMeteoForecastUrl(lat: number, lon: number): string {
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl&wind_speed_unit=kn&timezone=auto&forecast_days=3`;
}

export function createFallbackMarineWeather(params: {
  slug: CanonicalPortSlug | string;
  nodeId?: string;
  marineMode?: MarineWeatherMode;
  approachId: string;
  pointLabel: string;
  lat: number;
  lon: number;
  reason: string;
}): LiveMarineWeatherResponse {
  return {
    status: 'fallback',
    fallbackReason: params.reason,
    fetchedAt: new Date().toISOString(),
    portSlug: params.slug,
    ...(params.nodeId !== undefined ? { nodeId: params.nodeId } : {}),
    ...(params.marineMode !== undefined ? { marineMode: params.marineMode } : {}),
    approachId: params.approachId,
    pointLabel: params.pointLabel,
    lat: params.lat,
    lon: params.lon,
    current: {
      windSpeedKts: null,
      windGustsKts: null,
      windDirectionDeg: null,
      windDirectionCompass: null,
      waveHeightFt: null,
      swellHeightFt: null,
      swellPeriodSec: null,
      swellDirectionDeg: null,
      seaSurfaceTempF: null,
      seaSurfaceTempC: null,
      pressureHpa: null,
      pressureTrend: null,
    },
    forecast72h: [],
  };
}

export function normalizeOpenMeteoResponses(params: {
  slug: CanonicalPortSlug | string;
  nodeId?: string;
  marineMode?: MarineWeatherMode;
  buoyObservation?: InlandBuoyObservation | null;
  approachId: string;
  pointLabel: string;
  lat: number;
  lon: number;
  marineJson: Record<string, unknown> | null;
  forecastJson: Record<string, unknown> | null;
  fetchedAt?: string;
}): LiveMarineWeatherResponse {
  const {
    slug,
    nodeId,
    marineMode,
    buoyObservation = null,
    approachId,
    pointLabel,
    lat,
    lon,
    marineJson,
    forecastJson,
  } = params;

  // Check for error or empty/malformed responses from Open-Meteo
  const isPlainObject = (v: unknown): v is Record<string, unknown> =>
    v !== null && typeof v === 'object' && !Array.isArray(v);
  const isValidOpenMeteoPayload = (
    json: unknown
  ): json is Record<string, unknown> => {
    if (!isPlainObject(json)) return false;
    if (json.error) return false;
    return isPlainObject(json.current) || isPlainObject(json.hourly);
  };

  const validMarine = isValidOpenMeteoPayload(marineJson) ? marineJson : null;
  const validForecast = isValidOpenMeteoPayload(forecastJson) ? forecastJson : null;

  if (!validMarine && !validForecast && !buoyObservation) {
    return createFallbackMarineWeather({
      slug,
      nodeId,
      marineMode,
      approachId,
      pointLabel,
      lat,
      lon,
      reason: 'No marine or forecast data available from upstream service',
    });
  }

  // Parse Marine current & hourly
  const currentMarine = validMarine?.current as Record<string, unknown> | undefined;
  const hourlyMarine = validMarine?.hourly as Record<string, unknown> | undefined;

  const waveHeightM = currentMarine?.wave_height as number | undefined;
  const waveHeightFt = metersToFeet(waveHeightM) ?? buoyObservation?.waveHeightFt ?? null;
  const waveDirectionDeg = round0(currentMarine?.wave_direction);
  const wavePeriodSec = round1(currentMarine?.wave_period);

  const swellHeightM = currentMarine?.swell_wave_height as number | undefined;
  const swellHeightFt = metersToFeet(swellHeightM);
  const swellPeriodSec =
    round1(currentMarine?.swell_wave_period) ?? buoyObservation?.wavePeriodSec ?? null;
  const swellDirectionDeg = round0(currentMarine?.swell_wave_direction);

  const seaSurfaceTempC =
    round1(currentMarine?.sea_surface_temperature) ?? buoyObservation?.waterTempC ?? null;
  const seaSurfaceTempF =
    celsiusToFahrenheit(seaSurfaceTempC) ?? buoyObservation?.waterTempF ?? null;

  // Parse Forecast current & hourly
  const currentForecast = validForecast?.current as Record<string, unknown> | undefined;
  const hourlyForecast = validForecast?.hourly as Record<string, unknown> | undefined;

  const windSpeedKts =
    round1(currentForecast?.wind_speed_10m) ?? buoyObservation?.windSpeedKts ?? null;
  const windGustsKts =
    round1(currentForecast?.wind_gusts_10m) ?? buoyObservation?.windGustKts ?? null;
  const windDirectionDeg =
    round0(currentForecast?.wind_direction_10m) ?? buoyObservation?.windDirectionDeg ?? null;
  const windDirectionCompass = degreesToCompass(windDirectionDeg);

  const pressureHpa =
    round1(currentForecast?.pressure_msl) ?? buoyObservation?.pressureHpa ?? null;

  // Pressure Trend: evaluate first 4 hours of MSL pressure array
  let pressureTrend: 'Rising' | 'Steady' | 'Falling' | null = null;
  if (Array.isArray(hourlyForecast?.pressure_msl) && hourlyForecast.pressure_msl.length > 0) {
    pressureTrend = computeBarometerTrend(hourlyForecast.pressure_msl as number[]);
  } else if (pressureHpa !== null) {
    pressureTrend = 'Steady';
  }

  // Synoptic 72h downsampling (12 points at 6-hour intervals: 0, 6, 12, ... 66)
  const timeArray = (hourlyForecast?.time || hourlyMarine?.time) as string[] | undefined;
  const forecast72h: LiveMarineForecastBlock[] = [];

  if (Array.isArray(timeArray) && timeArray.length > 0) {
    const indices = [0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 66];
    const marineHeights = hourlyMarine?.wave_height as number[] | undefined;
    const marineSwellHeights = hourlyMarine?.swell_wave_height as number[] | undefined;
    const marineSwellPeriods = hourlyMarine?.swell_wave_period as number[] | undefined;
    const marineSwellDirs = hourlyMarine?.swell_wave_direction as number[] | undefined;

    const forecastWindSpeeds = hourlyForecast?.wind_speed_10m as number[] | undefined;
    const forecastWindGusts = hourlyForecast?.wind_gusts_10m as number[] | undefined;
    const forecastWindDirs = hourlyForecast?.wind_direction_10m as number[] | undefined;

    for (const idx of indices) {
      if (idx < timeArray.length) {
        forecast72h.push({
          timeIso: timeArray[idx],
          windSpeedKts: round1(forecastWindSpeeds?.[idx]),
          windGustsKts: round1(forecastWindGusts?.[idx]),
          windDirectionDeg: round0(forecastWindDirs?.[idx]),
          waveHeightFt: metersToFeet(marineHeights?.[idx]),
          swellHeightFt: metersToFeet(marineSwellHeights?.[idx]),
          swellPeriodSec: round1(marineSwellPeriods?.[idx]),
          swellDirectionDeg: round0(marineSwellDirs?.[idx]),
        });
      }
    }
  }

  // Suppress unused variable warnings for preserved wave parses
  void waveDirectionDeg;
  void wavePeriodSec;

  const resolvedMode: MarineWeatherMode | undefined = buoyObservation
    ? 'inland-buoy'
    : marineMode;

  return {
    status: 'live',
    fetchedAt: params.fetchedAt || new Date().toISOString(),
    portSlug: slug,
    ...(nodeId !== undefined ? { nodeId } : {}),
    ...(resolvedMode !== undefined ? { marineMode: resolvedMode } : {}),
    ...(buoyObservation
      ? {
          buoyStationId: buoyObservation.stationId,
          buoySource: buoyObservation.source,
        }
      : {}),
    approachId,
    pointLabel,
    lat,
    lon,
    current: {
      windSpeedKts,
      windGustsKts,
      windDirectionDeg,
      windDirectionCompass,
      waveHeightFt,
      swellHeightFt,
      swellPeriodSec,
      swellDirectionDeg,
      seaSurfaceTempF,
      seaSurfaceTempC,
      pressureHpa,
      pressureTrend,
    },
    forecast72h,
  };
}

/**
 * Fetches Open-Meteo marine & forecast in parallel with 5-second timeout and fallback handling.
 */
export async function fetchLiveMarineWeather(
  slug: CanonicalPortSlug | string,
  approachId?: string
): Promise<LiveMarineWeatherResponse> {
  const isCanonicalPort = CANONICAL_PORT_SLUGS.includes(slug as CanonicalPortSlug);
  const target = isCanonicalPort
    ? getPortWeatherTarget(slug, approachId)
    : !approachId
      ? getNodeWeatherTarget(slug)
      : null;

  if (!target) {
    return createFallbackMarineWeather({
      slug,
      approachId: approachId || 'unknown',
      pointLabel: 'Unknown Port Coordinates',
      lat: 0,
      lon: 0,
      reason: `Invalid or unknown port slug '${slug}' or approach '${approachId}'`,
    });
  }

  const forecastUrl = buildOpenMeteoForecastUrl(target.lat, target.lon);

  try {
    if (target.isInland === true) {
      const [forecastRes, buoyRes] = await Promise.allSettled([
        fetch(forecastUrl, {
          signal: AbortSignal.timeout(5000),
          next: { revalidate: 900 },
        }),
        target.nodeId
          ? fetchInlandBuoyObservation(target.nodeId)
          : Promise.resolve(null),
      ]);

      let forecastJson: Record<string, unknown> | null = null;
      let buoyObservation: InlandBuoyObservation | null = null;

      if (forecastRes.status === 'fulfilled' && forecastRes.value.ok) {
        try {
          forecastJson = (await forecastRes.value.json()) as Record<string, unknown>;
        } catch {
          forecastJson = null;
        }
      }

      if (buoyRes.status === 'fulfilled' && buoyRes.value) {
        buoyObservation = buoyRes.value;
      }

      const marineMode: MarineWeatherMode = buoyObservation
        ? 'inland-buoy'
        : 'inland-wind-only';

      if (!forecastJson && !buoyObservation) {
        return createFallbackMarineWeather({
          slug: target.slug,
          nodeId: target.nodeId,
          marineMode: 'inland-wind-only',
          approachId: target.approachId,
          pointLabel: target.pointLabel,
          lat: target.lat,
          lon: target.lon,
          reason: 'Upstream inland forecast and buoy services temporarily unavailable',
        });
      }

      return normalizeOpenMeteoResponses({
        slug: target.slug,
        nodeId: target.nodeId,
        marineMode,
        buoyObservation,
        approachId: target.approachId,
        pointLabel: target.pointLabel,
        lat: target.lat,
        lon: target.lon,
        marineJson: null,
        forecastJson,
      });
    }

    const marineUrl = buildOpenMeteoMarineUrl(target.lat, target.lon);
    const [marineRes, forecastRes] = await Promise.allSettled([
      fetch(marineUrl, {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 900 },
      }),
      fetch(forecastUrl, {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 900 },
      }),
    ]);

    let marineJson: Record<string, unknown> | null = null;
    let forecastJson: Record<string, unknown> | null = null;

    if (marineRes.status === 'fulfilled' && marineRes.value.ok) {
      try {
        marineJson = (await marineRes.value.json()) as Record<string, unknown>;
      } catch {
        marineJson = null;
      }
    }

    if (forecastRes.status === 'fulfilled' && forecastRes.value.ok) {
      try {
        forecastJson = (await forecastRes.value.json()) as Record<string, unknown>;
      } catch {
        forecastJson = null;
      }
    }

    return normalizeOpenMeteoResponses({
      slug: target.slug,
      ...(target.nodeId !== undefined ? { nodeId: target.nodeId } : {}),
      marineMode: 'ocean-marine',
      approachId: target.approachId,
      pointLabel: target.pointLabel,
      lat: target.lat,
      lon: target.lon,
      marineJson,
      forecastJson,
    });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Upstream query error';
    return createFallbackMarineWeather({
      slug: target.slug,
      ...(target.nodeId !== undefined ? { nodeId: target.nodeId } : {}),
      marineMode: target.isInland ? 'inland-wind-only' : 'ocean-marine',
      approachId: target.approachId,
      pointLabel: target.pointLabel,
      lat: target.lat,
      lon: target.lon,
      reason: `Live marine weather request failed: ${errorMsg}`,
    });
  }
}
