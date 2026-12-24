import { ROUTE_TRACK, PORT_TRACK_INDICES } from '@/data/route-track';
import { getBasinWindVector } from '@/lib/climatology-field';
import { GeoBounds, RouteTrackPoint, WindVector } from '@/types/voyage';

export const LON_MIN = -126.0;
export const LON_MAX = 20.5;
export const LAT_MIN = 4.0;
export const LAT_MAX = 47.2;

export const FLAGSHIP_BOUNDS: GeoBounds = {
  lonMin: LON_MIN,
  lonMax: LON_MAX,
  latMin: LAT_MIN,
  latMax: LAT_MAX,
};

export const MERCATOR_MAX_LAT = 85.0511;

export const TOTAL_VOYAGE_NM = 9350;

/**
 * Mercator latitude projection to natural logarithm coordinate.
 * Clamps latitude to [-85.0511, 85.0511] so polar inputs never return ±Infinity or NaN.
 */
export function mercatorY(lat: number): number {
  const safeLat = Number.isFinite(lat)
    ? Math.max(-MERCATOR_MAX_LAT, Math.min(MERCATOR_MAX_LAT, lat))
    : 0;
  const rad = (safeLat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

export const Y_MIN = mercatorY(LAT_MIN);
export const Y_MAX = mercatorY(LAT_MAX);

/**
 * Projects a longitude and latitude to [x, y] canvas/screen coordinates
 */
export function projectMercator(
  lon: number,
  lat: number,
  width: number,
  height: number,
  bounds: GeoBounds = FLAGSHIP_BOUNDS
): [number, number] {
  const yMin = bounds === FLAGSHIP_BOUNDS ? Y_MIN : mercatorY(bounds.latMin);
  const yMax = bounds === FLAGSHIP_BOUNDS ? Y_MAX : mercatorY(bounds.latMax);
  const lonSpan = bounds.lonMax - bounds.lonMin || 1;
  const ySpan = yMax - yMin || 1;
  const safeLon = Number.isFinite(lon) ? lon : bounds.lonMin;
  const x = ((safeLon - bounds.lonMin) / lonSpan) * width;
  const y = (1 - (mercatorY(lat) - yMin) / ySpan) * height;
  return [x, y];
}

/**
 * Converts screen/canvas [x, y] coordinates back to [lon, lat]
 */
export function unprojectMercator(
  x: number,
  y: number,
  width: number,
  height: number,
  bounds: GeoBounds = FLAGSHIP_BOUNDS
): [number, number] {
  const yMin = bounds === FLAGSHIP_BOUNDS ? Y_MIN : mercatorY(bounds.latMin);
  const yMax = bounds === FLAGSHIP_BOUNDS ? Y_MAX : mercatorY(bounds.latMax);
  const safeWidth = width || 1;
  const safeHeight = height || 1;
  const lon = bounds.lonMin + (x / safeWidth) * (bounds.lonMax - bounds.lonMin);
  const my = yMin + (1 - y / safeHeight) * (yMax - yMin);
  const lat = (2 * Math.atan(Math.exp(my)) - Math.PI / 2) * (180 / Math.PI);
  return [lon, lat];
}

/**
 * Calculates Great-Circle distance between two coordinates in Nautical Miles (NM)
 * using the Haversine formula (Earth radius R = 3440.065 NM).
 */
export function calculateDistanceNM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 3440.065; // Earth radius in nautical miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const rLat1 = (lat1 * Math.PI) / 180;
  const rLat2 = (lat2 * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculates Great-Circle initial bearing (azimuth in degrees 0–360) from coord1 to coord2.
 */
export function calculateBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const rLat1 = (lat1 * Math.PI) / 180;
  const rLat2 = (lat2 * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const y = Math.sin(dLon) * Math.cos(rLat2);
  const x =
    Math.cos(rLat1) * Math.sin(rLat2) -
    Math.sin(rLat1) * Math.cos(rLat2) * Math.cos(dLon);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

export interface BoatPosition {
  lon: number;
  lat: number;
  heading: number; // in radians on projected Mercator map
  headingDegrees: number; // compass heading 0–360
  leg: number; // 0..10
  frac: number; // 0..1 within current leg
}

/**
 * Interpolates vessel position along any voyage track from voyage progress (0..(N-1)*100).
 * Defaults to the flagship 11-leg (0..1100) Santa Barbara -> Amalfi track.
 */
export function getBoatPosition(
  progress: number,
  track: RouteTrackPoint[] = ROUTE_TRACK,
  portIndices: number[] = PORT_TRACK_INDICES
): BoatPosition {
  if (track.length === 0) {
    return {
      lon: 0,
      lat: 0,
      heading: 0,
      headingDegrees: 0,
      leg: 0,
      frac: 0,
    };
  }

  if (track.length < 2 || portIndices.length < 2) {
    return {
      lon: track[0].lon,
      lat: track[0].lat,
      heading: 0,
      headingDegrees: 0,
      leg: 0,
      frac: 0,
    };
  }

  const maxProgress = Math.max(0, (portIndices.length - 1) * 100);
  const maxLeg = portIndices.length - 2;
  const safeProgress = Number.isFinite(progress) ? progress : 0;
  const clamped = Math.max(0, Math.min(maxProgress, safeProgress));
  const leg = Math.min(maxLeg, Math.floor(clamped / 100));
  const frac = (clamped - leg * 100) / 100;

  const rawI0 = portIndices[leg];
  const rawI1 = portIndices[Math.min(portIndices.length - 1, leg + 1)];
  const i0 = Math.max(
    0,
    Math.min(track.length - 1, Number.isFinite(rawI0) ? rawI0 : 0)
  );
  const i1 = Math.max(
    0,
    Math.min(track.length - 1, Number.isFinite(rawI1) ? rawI1 : track.length - 1)
  );
  const span = i1 - i0;
  const fIdx = i0 + frac * span;

  const a = Math.max(0, Math.min(track.length - 2, Math.floor(fIdx)));
  const b = a + 1;
  const localT = Math.max(0, Math.min(1, fIdx - a));

  const pA = track[a];
  const pB = track[b];

  // Antimeridian-safe shortest-path longitude delta in [-180, 180]
  const dLon = ((((pB.lon - pA.lon + 540) % 360) + 360) % 360) - 180;
  const rawLon = pA.lon + dLon * localT;
  let lon = ((((rawLon + 540) % 360) + 360) % 360) - 180;
  if (lon === -180 && rawLon > 0) lon = 180;
  const lat = pA.lat + (pB.lat - pA.lat) * localT;

  const headingRad = Math.atan2(
    -(mercatorY(pB.lat) - mercatorY(pA.lat)),
    dLon
  );

  const compassHeading = calculateBearing(pA.lat, pA.lon, pB.lat, pB.lon);

  return {
    lon,
    lat,
    heading: headingRad,
    headingDegrees: compassHeading,
    leg,
    frac,
  };
}

/**
 * Seasonal Wind Vector Field (u, v) in screen-space Y-down convention (+u = East, +v = South)
 * based on longitude, latitude, and month index (e.g., 10.8 .. 19.6).
 * Delegates to the unified geographic climatology field and explicitly negates v = -vNorth.
 */
export function getWindVector(
  lon: number,
  lat: number,
  monthNum: number
): WindVector {
  const { uEast, vNorth } = getBasinWindVector(lon, lat, monthNum);
  return {
    u: uEast,
    v: vNorth === 0 ? 0 : -vNorth,
  };
}
