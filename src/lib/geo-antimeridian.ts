import type { GeoBounds } from '@/types/voyage';

export interface AntimeridianSafeBounds extends GeoBounds {
  /** Southwest corner [lon, lat] — unwrapped into [0, 360] when crossesAntimeridian is true */
  sw: [number, number];
  /** Northeast corner [lon, lat] — unwrapped into [0, 360] when crossesAntimeridian is true */
  ne: [number, number];
  crossesAntimeridian: boolean;
}

const DEFAULT_FALLBACK_BOUNDS: AntimeridianSafeBounds = {
  lonMin: -126,
  lonMax: 20.5,
  latMin: 4,
  latMax: 56,
  sw: [-126, 4],
  ne: [20.5, 56],
  crossesAntimeridian: false,
};

/**
 * Normalizes any finite longitude into the canonical [-180, 180] range,
 * eliminating signed -0 and returning 0 for non-finite inputs.
 */
export function normalizeLon180(lon: number): number {
  if (!Number.isFinite(lon)) return 0;
  if (lon === 180) return 180;
  if (lon === -180) return -180;
  let wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  if (Object.is(wrapped, -0)) wrapped = 0;
  return wrapped;
}

/**
 * Projects a longitude into the continuous coordinate space of an antimeridian-safe bounds box.
 * When bounds are unwrapped across the dateline (crossesAntimeridian or lonMax > 180),
 * western-hemisphere longitudes (< 0) are shifted by +360 so tracks draw without wrap streaks.
 */
export function unwrapLonForBounds(
  lon: number,
  bounds: Pick<GeoBounds, 'lonMin' | 'lonMax'> & { crossesAntimeridian?: boolean }
): number {
  if (!Number.isFinite(lon)) return bounds.lonMin;
  const isUnwrapped = Boolean(bounds.crossesAntimeridian) || bounds.lonMax > 180;
  if (!isUnwrapped) {
    return normalizeLon180(lon);
  }
  const normalized = normalizeLon180(lon);
  return normalized < 0 ? normalized + 360 : normalized;
}

/**
 * Computes antimeridian-safe geographic bounds from an array of [lon, lat] coordinates.
 *
 * Compares standard [-180, 180] longitude span against unwrapped [0, 360] span using an
 * IEEE-754 epsilon tolerance (`unwrappedSpan + 1e-6 < standardSpan`) plus hemisphere check
 * (`minLon180 < 0 && maxLon180 > 0`) so equal-span routes (e.g., [-90, +90]) and pure
 * Western-Hemisphere routes never falsely flip to antimeridian mode.
 *
 * When `crossesAntimeridian` is true (e.g., Santa Barbara -119.7° -> Fiji +177.38°),
 * returns unwrapped Pacific coordinates (`sw[0] < ne[0]`, e.g. 177.38 -> 240.3) so MapLibre GL
 * `fitBounds` and SVG projections frame the Pacific cleanly without zooming out to Greenwich.
 */
export function computeAntimeridianSafeBounds(
  coords: readonly [number, number][],
  padDeg = 0
): AntimeridianSafeBounds {
  let minLon180 = Infinity;
  let maxLon180 = -Infinity;
  let minLon360 = Infinity;
  let maxLon360 = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let validCount = 0;

  for (const pt of coords) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lon = pt[0];
    const lat = pt[1];
    if (
      !Number.isFinite(lon) ||
      !Number.isFinite(lat) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    ) {
      continue;
    }

    if (lon < minLon180) minLon180 = lon;
    if (lon > maxLon180) maxLon180 = lon;

    const lon360 = lon < 0 ? lon + 360 : lon;
    if (lon360 < minLon360) minLon360 = lon360;
    if (lon360 > maxLon360) maxLon360 = lon360;

    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    validCount += 1;
  }

  if (validCount === 0) {
    return {
      ...DEFAULT_FALLBACK_BOUNDS,
      sw: [...DEFAULT_FALLBACK_BOUNDS.sw],
      ne: [...DEFAULT_FALLBACK_BOUNDS.ne],
    };
  }

  const standardSpan = maxLon180 - minLon180;
  const unwrappedSpan = maxLon360 - minLon360;
  const crossesAntimeridian =
    minLon180 < 0 &&
    maxLon180 > 0 &&
    unwrappedSpan + 1e-6 < standardSpan;

  const safePad = Number.isFinite(padDeg) && padDeg > 0 ? padDeg : 0;

  const lonMin = crossesAntimeridian
    ? Math.max(0, minLon360 - safePad)
    : Math.max(-180, minLon180 - safePad);
  const lonMax = crossesAntimeridian
    ? Math.min(360, maxLon360 + safePad)
    : Math.min(180, maxLon180 + safePad);
  const latClamp = safePad > 0 ? 85 : 90;
  const latMin = Math.max(-latClamp, Math.min(latClamp, minLat - safePad));
  const latMax = Math.max(-latClamp, Math.min(latClamp, maxLat + safePad));

  return {
    lonMin,
    lonMax,
    latMin,
    latMax,
    sw: [lonMin, latMin],
    ne: [lonMax, latMax],
    crossesAntimeridian,
  };
}
