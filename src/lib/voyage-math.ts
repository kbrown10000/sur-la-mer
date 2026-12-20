import { ROUTE_TRACK, PORT_TRACK_INDICES } from '@/data/route-track';
import { RouteTrackPoint, WindVector } from '@/types/voyage';

export const LON_MIN = -126.0;
export const LON_MAX = 20.5;
export const LAT_MIN = 4.0;
export const LAT_MAX = 47.2;

export const TOTAL_VOYAGE_NM = 9350;

/**
 * Mercator latitude projection to natural logarithm coordinate
 */
export function mercatorY(lat: number): number {
  const rad = (lat * Math.PI) / 180;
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
  height: number
): [number, number] {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * width;
  const y = (1 - (mercatorY(lat) - Y_MIN) / (Y_MAX - Y_MIN)) * height;
  return [x, y];
}

/**
 * Converts screen/canvas [x, y] coordinates back to [lon, lat]
 */
export function unprojectMercator(
  x: number,
  y: number,
  width: number,
  height: number
): [number, number] {
  const lon = LON_MIN + (x / width) * (LON_MAX - LON_MIN);
  const my = Y_MIN + (1 - y / height) * (Y_MAX - Y_MIN);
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
 * Interpolates vessel position along ROUTE_TRACK from voyage progress (0..1100).
 * 11 legs across 12 canonical ports, 100 points per leg.
 */
export function getBoatPosition(
  progress: number,
  track: RouteTrackPoint[] = ROUTE_TRACK,
  portIndices: number[] = PORT_TRACK_INDICES
): BoatPosition {
  const clamped = Math.max(0, Math.min(1100, progress));
  const leg = Math.min(10, Math.floor(clamped / 100));
  const frac = (clamped - leg * 100) / 100;

  const i0 = portIndices[leg] ?? 0;
  const i1 = portIndices[Math.min(portIndices.length - 1, leg + 1)] ?? (track.length - 1);
  const span = i1 - i0;
  const fIdx = i0 + frac * span;

  const a = Math.min(track.length - 2, Math.floor(fIdx));
  const b = a + 1;
  const localT = fIdx - a;

  const pA = track[a];
  const pB = track[b];

  const lon = pA.lon + (pB.lon - pA.lon) * localT;
  const lat = pA.lat + (pB.lat - pA.lat) * localT;

  const headingRad = Math.atan2(
    -(mercatorY(pB.lat) - mercatorY(pA.lat)),
    pB.lon - pA.lon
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
 * Seasonal Wind Vector Field (u, v) based on longitude, latitude, and month index (10.8 .. 19.6)
 */
export function getWindVector(
  lon: number,
  lat: number,
  monthNum: number
): WindVector {
  const m = (((monthNum - 1) % 12) + 1); // 1..12
  const summerFactor = Math.max(0, Math.sin(((m - 3) / 12) * Math.PI * 2)); // peaks in June/July

  // 1. Eastern Pacific (California, Baja, Mexico)
  if (lon < -80 && lat > 6) {
    if (lat > 20) {
      // California & Baja NW trades blowing SE
      return { u: 0.55, v: 0.85 };
    } else if (lat > 11 && lon > -98 && lon < -83 && (m >= 11 || m <= 3)) {
      // Winter Tehuantepec & Papagayo offshore NE gap jets
      return { u: -0.75, v: 0.72 };
    } else {
      return { u: 0.45, v: 0.45 };
    }
  }

  // 2. Caribbean & Tropical Atlantic Trades (below 27°N)
  if (lon >= -88 && lon < -15 && lat < 27 + summerFactor * 3) {
    // ENE / E trade winds blowing WSW
    return { u: -0.95, v: 0.28 - summerFactor * 0.15 };
  }

  // 3. Azores High Anticyclonic Swirl (North Atlantic 26°N..46°N, -76°..-8°)
  if (lon >= -76 && lon <= -8 && lat >= 25) {
    const highLon = -35 + summerFactor * 6;
    const highLat = 31 + summerFactor * 4.5;
    const dx = lon - highLon;
    const dy = lat - highLat;
    const dist = Math.hypot(dx, dy) + 3;
    // Clockwise swirl around high pressure:
    // north of high (dy > 0) -> eastward blow (u > 0)
    // east of high (dx > 0) -> southward blow (v > 0)
    const u = (dy / dist) * 1.15;
    const v = (dx / dist) * 0.75;
    return { u, v };
  }

  // 4. Mediterranean (Maestrale NW / Summer W-NW)
  if (lon > -8) {
    if (lat > 38) {
      return { u: 0.75, v: 0.55 }; // NW Maestrale blowing SE
    }
    return { u: 0.65, v: 0.15 };
  }

  return { u: 0.5, v: 0.2 };
}
