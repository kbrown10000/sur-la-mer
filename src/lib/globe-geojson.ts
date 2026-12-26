import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  Point,
  Polygon,
} from 'geojson';
import {
  ROUTE_TRACK,
  PORT_TRACK_INDICES,
  OCEAN_CURRENTS,
  STORM_ZONES,
} from '@/data/route-track';
import { CANONICAL_PORTS } from '@/data/ports';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { PASSAGE_LEGS, CANONICAL_SLUGS_MAP } from '@/components/home/passage-data';
import { getBasinHazardHeat, getBasinWindVector } from '@/lib/climatology-field';
export {
  computeAntimeridianSafeBounds,
  normalizeLon180,
  unwrapLonForBounds,
  type AntimeridianSafeBounds,
} from '@/lib/geo-antimeridian';
import { getBoatPosition } from '@/lib/voyage-math';
import type { CanonicalPort, CoastalLegGuide } from '@/types/ports';
import type {
  OceanCurrentRibbon,
  RouteTrackPoint,
  StormZoneDefinition,
} from '@/types/voyage';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export interface MilestoneProperties {
  id: number;
  slug: string;
  orderNumber: string;
  shortName: string;
  name: string;
  monthLabel: string;
  cumNM: number;
  isActive: boolean;
  isVisited: boolean;
  isKeyLabel: boolean;
}

export interface AnchorageFeatureProperties {
  id: string;
  name: string;
  portSlug: string;
  portShortName: string;
  portIndex: number;
  anchorageIndex: number;
  depthFt: number;
  vhfChannel: string;
  vibeBadge: string;
  formattedCoords: string;
  shelterQuality: string;
  holding: string;
  cruiserLore: string;
  isActivePort: boolean;
  isSelected?: boolean;
  source?: 'milestone' | 'coastal-leg';
  legId?: string;
  legNumber?: number;
  stopId?: string;
  milepostLabel?: string;
  imageUrl?: string;
}

/**
 * Parses both Decimal Degrees (e.g. "34.40°N, 119.69°W") and
 * Degrees & Decimal Minutes (e.g. "16°47.8′N, 099°50.2′W") into numeric { lat, lon }.
 */
export function parseFormattedCoords(
  formatted: string
): { lat: number; lon: number } | null {
  if (!formatted) return null;

  const parsePart = (raw: string, posDir: string, negDir: string): number | null => {
    const cleaned = raw.trim().toUpperCase();
    const dirMatch = cleaned.match(/[NSEW]$/);
    if (!dirMatch) return null;
    const dir = dirMatch[0];
    if (dir !== posDir && dir !== negDir) return null;

    // Degrees + decimal minutes (+ optional seconds): e.g. 16°47.8′N or 16°47'30"N
    const ddmMatch = cleaned.match(
      /^(\d+(?:\.\d+)?)\s*°\s*(\d+(?:\.\d+)?)\s*[′'](?:\s*(\d+(?:\.\d+)?)\s*[″"])?\s*[NSEW]$/
    );
    if (ddmMatch) {
      const deg = Number(ddmMatch[1]);
      const min = Number(ddmMatch[2]);
      const sec = ddmMatch[3] ? Number(ddmMatch[3]) : 0;
      const value = deg + min / 60 + sec / 3600;
      return Number((dir === negDir ? -value : value).toFixed(4));
    }

    // Decimal degrees: e.g. 34.40°N
    const ddMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*°?\s*[NSEW]$/);
    if (ddMatch) {
      const value = Number(ddMatch[1]);
      return Number((dir === negDir ? -value : value).toFixed(4));
    }

    return null;
  };

  const parts = formatted.split(',');
  if (parts.length !== 2) return null;
  const lat = parsePart(parts[0], 'N', 'S');
  const lon = parsePart(parts[1], 'E', 'W');
  if (lat === null || lon === null) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

export interface CurrentFeatureProperties {
  name: string;
  speedKts: number;
}

export interface StormZoneFeatureProperties {
  name: string;
  basin: string;
  label: string;
  heat: number;
  isDangerous: boolean;
  statusLabel: string;
}

export interface BoatFeatureProperties {
  lon: number;
  lat: number;
  leg: number;
  headingDeg: number;
}

/**
 * Seasonal hazard heat index (0..1) delegated to unified multi-basin climatology.
 * Preserves exact Eastern Pacific and Atlantic tropical cyclone curves while supporting
 * St. Lawrence sea ice, Grand Banks icebergs/fog, Gulf of Mexico/America, and Great Lakes.
 */
export function getStormHeat(monthNum: number, basin: string): number {
  return getBasinHazardHeat(monthNum, basin);
}

/**
 * Shared ocean & inland wind vector field in geographic convention (+dx = East, +dy = North)
 * covering East Pacific, Gulf of Mexico/America, Caribbean, U.S. East Coast, North Atlantic,
 * St. Lawrence, Great Lakes, and Western Mediterranean basins.
 */
export function getWindVectorAt(
  lon: number,
  lat: number,
  monthNum: number
): { dx: number; dy: number } {
  const { uEast, vNorth } = getBasinWindVector(lon, lat, monthNum);
  return { dx: uEast, dy: vNorth };
}

/**
 * Spherical dot-product visibility check so 2D wind streamlines projected onto a
 * 3D globe only render on the visible front hemisphere.
 */
export function isPointOnFrontHemisphere(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number,
  minDot = 0.08
): boolean {
  const phi = lat * DEG2RAD;
  const phi0 = centerLat * DEG2RAD;
  const dLam = (lon - centerLon) * DEG2RAD;
  const dot = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(dLam);
  return dot >= minDot;
}

/**
 * Interpolates a great-circle arc between two [lon, lat] points using spherical
 * linear interpolation (slerp) so ocean tracks hug the 3D Earth curvature smoothly.
 */
export function interpolateGreatCircleSegment(
  start: [number, number],
  end: [number, number],
  maxSegmentDeg = 2.5
): [number, number][] {
  const [lon1, lat1] = start;
  const [lon2, lat2] = end;

  const phi1 = lat1 * DEG2RAD;
  const lam1 = lon1 * DEG2RAD;
  const phi2 = lat2 * DEG2RAD;
  const lam2 = lon2 * DEG2RAD;

  const x1 = Math.cos(phi1) * Math.cos(lam1);
  const y1 = Math.cos(phi1) * Math.sin(lam1);
  const z1 = Math.sin(phi1);

  const x2 = Math.cos(phi2) * Math.cos(lam2);
  const y2 = Math.cos(phi2) * Math.sin(lam2);
  const z2 = Math.sin(phi2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);
  const angularDeg = omega * RAD2DEG;

  if (angularDeg <= maxSegmentDeg || omega < 1e-6) {
    return [start, end];
  }

  const steps = Math.max(2, Math.ceil(angularDeg / maxSegmentDeg));
  const sinOmega = Math.sin(omega);
  const result: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const a = Math.sin((1 - f) * omega) / sinOmega;
    const b = Math.sin(f * omega) / sinOmega;
    const x = a * x1 + b * x2;
    const y = a * y1 + b * y2;
    const z = a * z1 + b * z2;

    const lat = Math.atan2(z, Math.hypot(x, y)) * RAD2DEG;
    const lon = Math.atan2(y, x) * RAD2DEG;
    result.push([Number(lon.toFixed(4)), Number(lat.toFixed(4))]);
  }

  result[0] = start;
  result[result.length - 1] = end;
  return result;
}

/**
 * Densifies a polyline of [lon, lat] coordinates along spherical great-circle arcs.
 */
export function densifyGreatCircleCoords(
  coords: [number, number][],
  maxSegmentDeg = 2.5
): [number, number][] {
  if (coords.length <= 1) return coords;
  const densified: [number, number][] = [coords[0]];
  for (let i = 0; i < coords.length - 1; i++) {
    const seg = interpolateGreatCircleSegment(coords[i], coords[i + 1], maxSegmentDeg);
    for (let j = 1; j < seg.length; j++) {
      densified.push(seg[j]);
    }
  }
  return densified;
}

/**
 * Splits a [lon, lat] polyline whenever consecutive vertices cross the antimeridian
 * (|Δlon| > 180°), inserting exact linearly-interpolated [±180, crossLat] boundary
 * vertices on both halves so MapLibre / GeoJSON renders seamlessly with zero dateline gap.
 */
export function splitAntimeridianCoords(
  coords: [number, number][]
): [number, number][][] {
  if (coords.length === 0) return [];
  if (coords.length === 1) return [[coords[0]]];

  const segments: [number, number][][] = [];
  let current: [number, number][] = [coords[0]];

  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i];
    const [lon2, lat2] = coords[i + 1];
    const rawDelta = lon2 - lon1;

    if (Math.abs(rawDelta) > 180) {
      const movingEast = rawDelta < -180;
      const dLon = movingEast ? rawDelta + 360 : rawDelta - 360;
      const exitLon = movingEast ? 180 : -180;
      const entryLon = movingEast ? -180 : 180;
      const distToEdge = exitLon - lon1;
      const t = dLon !== 0 ? Math.max(0, Math.min(1, distToEdge / dLon)) : 0.5;
      const crossLat = Number((lat1 + (lat2 - lat1) * t).toFixed(4));

      const exitVertex: [number, number] = [exitLon, crossLat];
      const entryVertex: [number, number] = [entryLon, crossLat];

      const lastInCurrent = current[current.length - 1];
      if (!lastInCurrent || lastInCurrent[0] !== exitVertex[0] || lastInCurrent[1] !== exitVertex[1]) {
        current.push(exitVertex);
      }

      if (current.length >= 2) {
        segments.push(current);
      }

      current = [entryVertex];
      if (lon2 !== entryVertex[0] || lat2 !== entryVertex[1]) {
        current.push([lon2, lat2]);
      }
    } else {
      current.push([lon2, lat2]);
    }
  }

  if (current.length >= 2 || segments.length === 0) {
    segments.push(current);
  }

  return segments;
}

/**
 * Converts a [lon, lat] polyline into an antimeridian-safe GeoJSON LineString
 * (when single segment) or MultiLineString (when split across ±180°).
 */
export function toAntimeridianSafeGeometry(
  coords: [number, number][]
): LineString | MultiLineString {
  const segments = splitAntimeridianCoords(coords).map((seg) =>
    seg.length === 1 ? [seg[0], seg[0]] : seg
  );
  if (segments.length <= 1) {
    return {
      type: 'LineString',
      coordinates: segments[0] ?? [],
    };
  }
  return {
    type: 'MultiLineString',
    coordinates: segments,
  };
}

/**
 * Builds an antimeridian-safe densified great-circle GeoJSON Feature for any voyage polyline.
 */
export function buildVoyageTrackGeoJSON(
  coords: Array<[number, number] | RouteTrackPoint>,
  properties: Record<string, unknown> = {},
  maxSegmentDeg = 2.2
): Feature<LineString | MultiLineString> {
  const tuples: [number, number][] = coords.map((pt) =>
    Array.isArray(pt) ? pt : [pt.lon, pt.lat]
  );
  const safeTuples: [number, number][] =
    tuples.length >= 2
      ? densifyGreatCircleCoords(tuples, maxSegmentDeg)
      : tuples.length === 1
        ? [tuples[0], tuples[0]]
        : [];
  return {
    type: 'Feature',
    properties,
    geometry: toAntimeridianSafeGeometry(safeTuples),
  };
}

/**
 * Computes initial forward azimuth bearing (0..360 deg, clockwise from north).
 */
export function computeBearingDeg(
  fromLon: number,
  fromLat: number,
  toLon: number,
  toLat: number
): number {
  const phi1 = fromLat * DEG2RAD;
  const phi2 = toLat * DEG2RAD;
  const dLonNorm = ((((toLon - fromLon + 540) % 360) + 360) % 360) - 180;
  const dLam = dLonNorm * DEG2RAD;
  const y = Math.sin(dLam) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
  return ((Math.atan2(y, x) * RAD2DEG) + 360) % 360;
}

const DENSIFIED_FULL_ROUTE_COORDS: [number, number][] = densifyGreatCircleCoords(
  ROUTE_TRACK.map((pt) => [pt.lon, pt.lat]),
  2.2
);

/**
 * Full planned great-circle route track (defaults to the flagship 9,350 NM Santa Barbara -> Amalfi route).
 */
export function buildPlannedRouteGeoJSON(
  track: RouteTrackPoint[] = ROUTE_TRACK,
  name = 'S/V Sur La Mer 9,350 NM Planned Route'
): Feature<LineString> {
  const coordinates =
    track === ROUTE_TRACK
      ? DENSIFIED_FULL_ROUTE_COORDS
      : track.length >= 2
        ? densifyGreatCircleCoords(
            track.map((pt) => [pt.lon, pt.lat]),
            2.2
          )
        : track.length === 1
          ? [
              [track[0].lon, track[0].lat],
              [track[0].lon, track[0].lat],
            ]
          : [];

  return {
    type: 'Feature',
    properties: { name },
    geometry: {
      type: 'LineString',
      coordinates,
    },
  };
}

/**
 * Active sailed track arc from voyage origin up to the exact live vessel position
 * corresponding to `progress` (0..(N-1)*100; defaults to flagship 0..1100).
 */
export function buildSailedTrackGeoJSON(
  progress: number,
  track: RouteTrackPoint[] = ROUTE_TRACK,
  portIndices: number[] = PORT_TRACK_INDICES
): Feature<LineString | MultiLineString> {
  if (track.length === 0) {
    return {
      type: 'Feature',
      properties: { progress: 0 },
      geometry: {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [0, 0],
        ],
      },
    };
  }

  const maxProgress = Math.max(0, (portIndices.length - 1) * 100);
  const clamped = Math.max(0, Math.min(maxProgress, Number.isFinite(progress) ? progress : 0));
  const boat = getBoatPosition(clamped, track, portIndices);

  const rawPoints: [number, number][] = [];
  if (track.length >= 2 && portIndices.length >= 2) {
    const legIdx = Math.min(portIndices.length - 2, Math.floor(clamped / 100));
    const legFrac = (clamped - legIdx * 100) / 100;
    const rawStartIdx = portIndices[legIdx];
    const rawEndIdx = portIndices[Math.min(portIndices.length - 1, legIdx + 1)];
    const startTrackIdx = Math.max(
      0,
      Math.min(track.length - 1, Number.isFinite(rawStartIdx) ? rawStartIdx : 0)
    );
    const endTrackIdx = Math.max(
      0,
      Math.min(
        track.length - 1,
        Number.isFinite(rawEndIdx) ? rawEndIdx : track.length - 1
      )
    );
    const trackFloat = startTrackIdx + legFrac * (endTrackIdx - startTrackIdx);
    const lastFullIdx = Math.max(
      0,
      Math.min(track.length - 1, Math.floor(trackFloat))
    );

    for (let i = 0; i <= lastFullIdx; i++) {
      rawPoints.push([track[i].lon, track[i].lat]);
    }
  } else {
    rawPoints.push([track[0].lon, track[0].lat]);
  }

  const boatCoord: [number, number] = [
    Number(boat.lon.toFixed(4)),
    Number(boat.lat.toFixed(4)),
  ];
  const lastRaw = rawPoints[rawPoints.length - 1];
  if (!lastRaw || lastRaw[0] !== boatCoord[0] || lastRaw[1] !== boatCoord[1]) {
    rawPoints.push(boatCoord);
  }

  // LineStrings require at least 2 positions in strict GeoJSON
  const safePoints: [number, number][] =
    rawPoints.length >= 2 ? rawPoints : [boatCoord, boatCoord];

  return {
    type: 'Feature',
    properties: { progress: clamped },
    geometry: toAntimeridianSafeGeometry(densifyGreatCircleCoords(safePoints, 2.2)),
  };
}

/**
 * Live interpolated position & heading of S/V Sur La Mer ("The Blue Dot").
 * Supports arbitrary N-port tracks with dynamic maxProgress = (portIndices.length - 1) * 100.
 */
export function buildBoatFeatureGeoJSON(
  progress: number,
  track: RouteTrackPoint[] = ROUTE_TRACK,
  portIndices: number[] = PORT_TRACK_INDICES
): Feature<Point, BoatFeatureProperties> {
  const maxProgress = Math.max(0, (portIndices.length - 1) * 100);
  const clamped = Math.max(0, Math.min(maxProgress, Number.isFinite(progress) ? progress : 0));
  const boat = getBoatPosition(clamped, track, portIndices);

  let headingDeg = boat.headingDegrees;
  if (maxProgress > 0 && track.length >= 2 && portIndices.length >= 2) {
    const lookStep = Math.min(4, maxProgress);
    const ahead = getBoatPosition(Math.min(maxProgress, clamped + lookStep), track, portIndices);
    const behind = getBoatPosition(Math.max(0, clamped - lookStep), track, portIndices);
    const aheadThreshold = Math.max(0, maxProgress - 4);

    headingDeg =
      clamped < aheadThreshold
        ? computeBearingDeg(boat.lon, boat.lat, ahead.lon, ahead.lat)
        : computeBearingDeg(behind.lon, behind.lat, boat.lon, boat.lat);
  }

  return {
    type: 'Feature',
    properties: {
      lon: boat.lon,
      lat: boat.lat,
      leg: boat.leg,
      headingDeg: Math.round(headingDeg) % 360,
    },
    geometry: {
      type: 'Point',
      coordinates: [boat.lon, boat.lat],
    },
  };
}

const KEY_ORBITAL_LABEL_INDICES = new Set([0, 1, 4, 7, 8, 11]);

export interface CustomMilestoneInput {
  id?: number;
  slug: string;
  shortName: string;
  name: string;
  lon: number;
  lat: number;
  monthLabel?: string;
  cumNM?: number;
}

/**
 * Major Voyage Milestones as clickable MapLibre GeoJSON features.
 * Defaults to the 12 canonical flagship milestones when `customMilestones` is omitted.
 */
export function buildMilestonesGeoJSON(
  activePortIndex: number,
  progress: number,
  customMilestones?: CustomMilestoneInput[]
): FeatureCollection<Point, MilestoneProperties> {
  if (customMilestones && customMilestones.length > 0) {
    const lastIdx = customMilestones.length - 1;
    return {
      type: 'FeatureCollection',
      features: customMilestones.map((m, i) => ({
        type: 'Feature',
        id: m.id ?? i,
        properties: {
          id: m.id ?? i,
          slug: m.slug,
          orderNumber: String(i + 1).padStart(2, '0'),
          shortName: m.shortName,
          name: m.name,
          monthLabel: m.monthLabel ?? '',
          cumNM: m.cumNM ?? 0,
          isActive: i === activePortIndex,
          isVisited: i * 100 <= progress,
          isKeyLabel: i === activePortIndex || i === 0 || i === lastIdx,
        },
        geometry: {
          type: 'Point',
          coordinates: [m.lon, m.lat],
        },
      })),
    };
  }

  return {
    type: 'FeatureCollection',
    features: PASSAGE_LEGS.map((leg, i) => ({
      type: 'Feature',
      id: i,
      properties: {
        id: i,
        slug: CANONICAL_SLUGS_MAP[i] || 'santa-barbara',
        orderNumber: String(i + 1).padStart(2, '0'),
        shortName: leg.short,
        name: leg.name,
        monthLabel: leg.monthLabel,
        cumNM: leg.cumNM,
        isActive: i === activePortIndex,
        isVisited: i * 100 <= progress,
        isKeyLabel: i === activePortIndex || KEY_ORBITAL_LABEL_INDICES.has(i),
      },
      geometry: {
        type: 'Point',
        coordinates: [leg.lon, leg.lat],
      },
    })),
  };
}

/**
 * All verified anchorages across the entire voyage: combines all 36+ anchorages
 * from the 12 Canonical Ports AND all coastal passage stops from COASTAL_LEG_GUIDES
 * (Legs 1–4 and any future legs), deduplicating colocated harbor pins.
 */
export function buildAnchoragesGeoJSON(
  activePortIndex: number
): FeatureCollection<Point, AnchorageFeatureProperties> {
  const features: Feature<Point, AnchorageFeatureProperties>[] = [];
  const placedCoords: [number, number][] = [];

  // 1. Canonical Port Milestone Anchorages (36+)
  CANONICAL_PORTS.forEach((port, portIndex) => {
    port.anchorages.forEach((anchorage, anchorageIndex) => {
      placedCoords.push([anchorage.lon, anchorage.lat]);
      features.push({
        type: 'Feature',
        properties: {
          id: `${port.slug}-${anchorageIndex}`,
          name: anchorage.name,
          portSlug: port.slug,
          portShortName: port.shortName,
          portIndex,
          anchorageIndex,
          depthFt: anchorage.depthFt,
          vhfChannel: anchorage.vhfChannel,
          vibeBadge: anchorage.vibeBadge,
          formattedCoords: anchorage.formattedCoords,
          shelterQuality: anchorage.shelterQuality,
          holding: anchorage.holding,
          cruiserLore: anchorage.cruiserLore,
          isActivePort: portIndex === activePortIndex,
          source: 'milestone',
          imageUrl: anchorage.imageUrl,
        },
        geometry: {
          type: 'Point',
          coordinates: [anchorage.lon, anchorage.lat],
        },
      });
    });
  });

  // 2. Intermediate Coastal Leg Stops (Legs 1–4+, ~40 stops)
  COASTAL_LEG_GUIDES.forEach((leg) => {
    const fallbackPortIdx = Math.max(
      0,
      CANONICAL_PORTS.findIndex((p) => p.slug === leg.defaultJoinPort)
    );

    leg.stops.forEach((stop, stopIdx) => {
      const parsed = parseFormattedCoords(stop.formattedCoords);
      if (!parsed) return;

      // Skip if colocated within ~2 NM (0.035 deg) of a canonical milestone anchorage
      const isDuplicate = placedCoords.some(
        ([lon, lat]) =>
          Math.abs(lon - parsed.lon) < 0.035 && Math.abs(lat - parsed.lat) < 0.035
      );
      if (isDuplicate) return;

      placedCoords.push([parsed.lon, parsed.lat]);

      const resolvedSlug = stop.portSlug || leg.defaultJoinPort;
      const resolvedPortIdx = stop.portSlug
        ? Math.max(0, CANONICAL_PORTS.findIndex((p) => p.slug === stop.portSlug))
        : fallbackPortIdx;

      features.push({
        type: 'Feature',
        properties: {
          id: `coastal-${leg.id}-${stop.id}`,
          name: stop.name,
          portSlug: resolvedSlug,
          portShortName: `Leg ${leg.legNumber} · ${stop.shortName}`,
          portIndex: resolvedPortIdx,
          anchorageIndex: stopIdx,
          depthFt: stop.depthFt,
          vhfChannel: stop.vhfChannel,
          vibeBadge: stop.vibeBadge,
          formattedCoords: stop.formattedCoords,
          shelterQuality: stop.shelterQuality,
          holding: stop.holding,
          cruiserLore: stop.subtitle,
          isActivePort:
            resolvedPortIdx === activePortIndex ||
            leg.legNumber - 1 === activePortIndex,
          source: 'coastal-leg',
          legId: leg.id,
          legNumber: leg.legNumber,
          stopId: stop.id,
          milepostLabel: stop.milepostLabel,
          imageUrl: stop.imageUrl,
        },
        geometry: {
          type: 'Point',
          coordinates: [parsed.lon, parsed.lat],
        },
      });
    });
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

export interface ResolvedCoastalStop {
  id: string;
  order: string;
  name: string;
  shortName: string;
  formattedCoords: string;
  lat: number;
  lon: number;
  depthFt: number;
  vhfChannel: string;
  vibeBadge: string;
  shelterQuality: string;
  milepostLabel: string;
  isBonusSideTrip?: boolean;
}

/**
 * Resolves all stops of a CoastalLegGuide into numeric coordinates plus a
 * densified great-circle GeoJSON LineString along the main coastal passage.
 */
export function buildCoastalLegGeoJSON(leg: CoastalLegGuide): {
  stops: ResolvedCoastalStop[];
  track: Feature<LineString>;
} {
  const stops: ResolvedCoastalStop[] = [];
  const mainCoords: [number, number][] = [];

  leg.stops.forEach((stop) => {
    const parsed = parseFormattedCoords(stop.formattedCoords);
    if (!parsed) return;
    stops.push({
      id: stop.id,
      order: stop.order,
      name: stop.name,
      shortName: stop.shortName,
      formattedCoords: stop.formattedCoords,
      lat: parsed.lat,
      lon: parsed.lon,
      depthFt: stop.depthFt,
      vhfChannel: stop.vhfChannel,
      vibeBadge: stop.vibeBadge,
      shelterQuality: stop.shelterQuality,
      milepostLabel: stop.milepostLabel,
      isBonusSideTrip: stop.isBonusSideTrip,
    });
    if (!stop.isBonusSideTrip) {
      mainCoords.push([parsed.lon, parsed.lat]);
    }
  });

  const safeCoords: [number, number][] =
    mainCoords.length >= 2
      ? densifyGreatCircleCoords(mainCoords, 1.0)
      : mainCoords.length === 1
        ? [mainCoords[0], mainCoords[0]]
        : [
            [-119.69, 34.4],
            [-109.91, 22.88],
          ];

  return {
    stops,
    track: {
      type: 'Feature',
      properties: {
        legId: leg.id,
        legNumber: leg.legNumber,
        title: leg.heading,
      },
      geometry: {
        type: 'LineString',
        coordinates: safeCoords,
      },
    },
  };
}

/**
 * Anchorages GeoJSON scoped to a single milestone for the Port Detail 3D Cove Explorer.
 */
export function buildPortAnchoragesGeoJSON(
  port: CanonicalPort,
  selectedAnchorageIndex: number
): FeatureCollection<Point, AnchorageFeatureProperties> {
  return {
    type: 'FeatureCollection',
    features: port.anchorages.map((anchorage, idx) => ({
      type: 'Feature',
      id: idx,
      properties: {
        id: `${port.slug}-${idx}`,
        name: anchorage.name,
        portSlug: port.slug,
        portShortName: port.shortName,
        portIndex: port.id,
        anchorageIndex: idx,
        depthFt: anchorage.depthFt,
        vhfChannel: anchorage.vhfChannel,
        vibeBadge: anchorage.vibeBadge,
        formattedCoords: anchorage.formattedCoords,
        shelterQuality: anchorage.shelterQuality,
        holding: anchorage.holding,
        cruiserLore: anchorage.cruiserLore,
        isActivePort: true,
        isSelected: idx === selectedAnchorageIndex,
      },
      geometry: {
        type: 'Point',
        coordinates: [anchorage.lon, anchorage.lat],
      },
    })),
  };
}

/**
 * Major ocean & river current conveyor ribbons (defaults to flagship OCEAN_CURRENTS;
 * callers can supply MULTI_BASIN_CURRENTS for multi-destination overlays).
 */
export function buildCurrentsGeoJSON(
  currents: OceanCurrentRibbon[] = OCEAN_CURRENTS
): FeatureCollection<LineString | MultiLineString, CurrentFeatureProperties> {
  return {
    type: 'FeatureCollection',
    features: currents.map((curr) => ({
      type: 'Feature',
      properties: {
        name: curr.name,
        speedKts: curr.speedKts,
      },
      geometry: toAntimeridianSafeGeometry(
        densifyGreatCircleCoords(curr.points, 2.0)
      ),
    })),
  };
}

/**
 * Generates a closed geodesic ellipse/circle polygon ring on the sphere for
 * hurricane avoidance & seasonal hazard zones.
 */
function createStormZoneRing(
  centerLon: number,
  centerLat: number,
  radiusLonDeg: number,
  segments = 48
): [number, number][] {
  const radiusLatDeg = radiusLonDeg * 0.56;
  const ring: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const lon = centerLon + Math.cos(theta) * radiusLonDeg;
    const lat = Math.max(-80, Math.min(80, centerLat + Math.sin(theta) * radiusLatDeg));
    ring.push([Number(lon.toFixed(3)), Number(lat.toFixed(3))]);
  }
  return ring;
}

/**
 * Dynamic seasonal hazard zones (defaults to the 2 flagship hurricane belts;
 * callers can supply MULTI_BASIN_HAZARD_ZONES for multi-basin sea-ice/gale views).
 */
export function buildStormZonesGeoJSON(
  monthNum: number,
  zones: StormZoneDefinition[] = STORM_ZONES
): FeatureCollection<Polygon, StormZoneFeatureProperties> {
  return {
    type: 'FeatureCollection',
    features: zones.map((zone) => {
      const heat = getStormHeat(monthNum, zone.basin);
      const isDangerous = heat > 0.35;
      return {
        type: 'Feature',
        properties: {
          name: zone.name,
          basin: zone.basin,
          label: zone.label,
          heat: Number(heat.toFixed(3)),
          isDangerous,
          statusLabel: isDangerous ? 'Active Storm Season' : 'Off-Season Safe Window',
        },
        geometry: {
          type: 'Polygon',
          coordinates: [createStormZoneRing(zone.lon, zone.lat, zone.radiusLon)],
        },
      };
    }),
  };
}
