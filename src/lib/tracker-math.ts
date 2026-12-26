import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  Point,
} from 'geojson';
import { ROUTE_TRACK } from '@/data/route-track';
import { normalizeLon180 } from '@/lib/geo-antimeridian';
import {
  densifyGreatCircleCoords,
  toAntimeridianSafeGeometry,
} from '@/lib/globe-geojson';
import { calculateDistanceNM } from '@/lib/voyage-math';
import type { CorridorEdge, NavNode, VoyageScenario } from '@/types/routing';
import type {
  CorridorTrackProjection,
  GeoPinnedDispatch,
  TrackerFreshnessStatus,
  VesselOperationalStatus,
  VesselPositionFix,
} from '@/types/tracker';

export const DEFAULT_POLAR_CRUISING_SPEED_KTS = 6.5;
export const LIVE_SOG_MIN_THRESHOLD_KTS = 1.5;

/**
 * Computes shortest signed longitudinal delta from lon1 to lon2 in (-180, 180].
 * Safe across the ±180° antimeridian (e.g. -179° -> +179° = -2°).
 */
export function shortestDeltaLon(lon1: number, lon2: number): number {
  return ((((lon2 - lon1 + 540) % 360) + 360) % 360) - 180;
}

function cleanLon180(lon: number): number {
  if (Number.isFinite(lon) && lon >= -180 && lon <= 180) {
    return Object.is(lon, -0) ? 0 : lon;
  }
  return normalizeLon180(lon);
}

export interface TrackerFreshnessClassification {
  status: TrackerFreshnessStatus;
  label: string;
  ageMinutes: number | null;
}

/**
 * Classifies position telemetry freshness into pre-departure / live / recent / stale.
 * - pre-departure: no fix or vesselStatus === 'pre-departure'
 * - live: <= 3 hours (180 min) old
 * - recent: <= 24 hours (1440 min) old
 * - stale: > 24 hours old
 */
export function classifyTrackerFreshness(
  recordedAtIso: string | null | undefined,
  vesselStatus: VesselOperationalStatus | null | undefined,
  nowMs: number = Date.now()
): TrackerFreshnessClassification {
  if (!recordedAtIso || vesselStatus === 'pre-departure') {
    return {
      status: 'pre-departure',
      label: 'PRE-DEPARTURE',
      ageMinutes: null,
    };
  }

  const parsedMs = Date.parse(recordedAtIso);
  if (!Number.isFinite(parsedMs)) {
    return {
      status: 'stale',
      label: 'STALE',
      ageMinutes: null,
    };
  }

  const ageMinutes = Math.max(0, Math.round((nowMs - parsedMs) / 60_000));
  if (ageMinutes <= 180) {
    return {
      status: 'live',
      label: 'LIVE',
      ageMinutes,
    };
  }
  if (ageMinutes <= 1440) {
    return {
      status: 'recent',
      label: 'RECENT',
      ageMinutes,
    };
  }
  return {
    status: 'stale',
    label: 'STALE',
    ageMinutes,
  };
}

interface LegPolylineBundle {
  legIndex: number;
  corridorId: string | null;
  toNodeId: string | null;
  toNodeName: string | null;
  coords: [number, number][];
  segmentLengthsNM: number[];
  legLengthNM: number;
  cumulativeStartNM: number;
}

function buildScenarioPolylines(
  scenario: VoyageScenario,
  edgeMap: ReadonlyMap<string, CorridorEdge>,
  nodeMap: ReadonlyMap<string, NavNode>
): { legs: LegPolylineBundle[]; totalRouteNM: number } {
  const legs: LegPolylineBundle[] = [];
  let cumulativeNM = 0;

  if (scenario.corridorRefs.length > 0) {
    scenario.corridorRefs.forEach((ref, idx) => {
      const edge = edgeMap.get(ref.edgeId);
      if (!edge || edge.waypoints.length < 2) return;
      const ordered: [number, number][] =
        ref.direction === 'reverse'
          ? [...edge.waypoints].reverse()
          : [...edge.waypoints];
      const densified = densifyGreatCircleCoords(ordered, 1.5);
      const segmentLengthsNM: number[] = [];
      let legLengthNM = 0;

      for (let i = 0; i < densified.length - 1; i++) {
        const [lon1, lat1] = densified[i];
        const [lon2, lat2] = densified[i + 1];
        const segNM = calculateDistanceNM(lat1, lon1, lat2, lon2);
        segmentLengthsNM.push(segNM);
        legLengthNM += segNM;
      }

      const toNodeId =
        ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;
      const toNode = nodeMap.get(toNodeId);

      legs.push({
        legIndex: idx,
        corridorId: edge.id,
        toNodeId,
        toNodeName: toNode?.shortName ?? toNode?.name ?? toNodeId,
        coords: densified,
        segmentLengthsNM,
        legLengthNM,
        cumulativeStartNM: cumulativeNM,
      });

      cumulativeNM += legLengthNM;
    });
  }

  // Fallback to flagship ROUTE_TRACK if no corridor edges resolved
  if (legs.length === 0 && ROUTE_TRACK.length >= 2) {
    const rawCoords: [number, number][] = ROUTE_TRACK.map((pt) => [
      pt.lon,
      pt.lat,
    ]);
    const densified = densifyGreatCircleCoords(rawCoords, 2.0);
    const segmentLengthsNM: number[] = [];
    let legLengthNM = 0;
    for (let i = 0; i < densified.length - 1; i++) {
      const [lon1, lat1] = densified[i];
      const [lon2, lat2] = densified[i + 1];
      const segNM = calculateDistanceNM(lat1, lon1, lat2, lon2);
      segmentLengthsNM.push(segNM);
      legLengthNM += segNM;
    }
    const destNode = nodeMap.get(scenario.destinationNodeId);
    legs.push({
      legIndex: 0,
      corridorId: null,
      toNodeId: scenario.destinationNodeId,
      toNodeName:
        destNode?.shortName ?? destNode?.name ?? scenario.destinationNodeId,
      coords: densified,
      segmentLengthsNM,
      legLengthNM,
      cumulativeStartNM: 0,
    });
    cumulativeNM = legLengthNM;
  }

  return { legs, totalRouteNM: cumulativeNM };
}

export interface ProjectPositionOptions {
  defaultPolarSpeedKts?: number;
  nowMs?: number;
}

/**
 * Projects a vessel position fix onto a VoyageScenario's densified great-circle corridors
 * using antimeridian-safe shortest-delta longitude AND cos(midLat) equirectangular scaling
 * (eliminating high-latitude XTE distortion on Greenland / North Atlantic legs).
 */
export function projectPositionOntoScenario(
  fix: Pick<
    VesselPositionFix,
    'lat' | 'lon' | 'sogKts' | 'vesselStatus' | 'recordedAt'
  >,
  scenario: VoyageScenario,
  edgeMap: ReadonlyMap<string, CorridorEdge>,
  nodeMap: ReadonlyMap<string, NavNode>,
  options: ProjectPositionOptions = {}
): CorridorTrackProjection | null {
  if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lon)) {
    return null;
  }

  const { legs, totalRouteNM } = buildScenarioPolylines(
    scenario,
    edgeMap,
    nodeMap
  );
  if (legs.length === 0) return null;

  let bestDistNM = Infinity;
  let bestSignedXteNM = 0;
  let bestProjLat = fix.lat;
  let bestProjLon = normalizeLon180(fix.lon);
  let bestLeg = legs[0];
  let bestDistAlongLegNM = 0;

  for (const leg of legs) {
    let distBeforeSegNM = 0;
    for (let i = 0; i < leg.coords.length - 1; i++) {
      const [lon1, lat1] = leg.coords[i];
      const [lon2, lat2] = leg.coords[i + 1];
      const segNM = leg.segmentLengthsNM[i] ?? 0;

      const dLonSeg = shortestDeltaLon(lon1, lon2);
      const dLatSeg = lat2 - lat1;
      const midLat = (lat1 + lat2) / 2;
      const cosMid = Math.max(0.05, Math.cos((midLat * Math.PI) / 180));

      const sx = dLonSeg * cosMid;
      const sy = dLatSeg;
      const px = shortestDeltaLon(lon1, fix.lon) * cosMid;
      const py = fix.lat - lat1;

      const segLenSq = sx * sx + sy * sy;
      const t =
        segLenSq > 1e-12
          ? Math.max(0, Math.min(1, (px * sx + py * sy) / segLenSq))
          : 0;

      const projLon = normalizeLon180(lon1 + t * dLonSeg);
      const projLat = lat1 + t * dLatSeg;

      const distNM = calculateDistanceNM(fix.lat, fix.lon, projLat, projLon);

      if (distNM < bestDistNM) {
        // Cross product in local East-North plane:
        // cross > 0 => vessel lies to PORT (left of track) => negative signed XTE
        // cross < 0 => vessel lies to STARBOARD (right of track) => positive signed XTE
        const cross = sx * py - sy * px;
        const sign = cross > 0 ? -1 : cross < 0 ? 1 : 0;

        bestDistNM = distNM;
        bestSignedXteNM = sign * distNM;
        bestProjLat = projLat;
        bestProjLon = projLon;
        bestLeg = leg;
        bestDistAlongLegNM = distBeforeSegNM + t * segNM;
      }

      distBeforeSegNM += segNM;
    }
  }

  const xteNM = Number(bestDistNM.toFixed(2));
  const xteSide: 'port' | 'starboard' | 'on-track' =
    xteNM < 0.05 ? 'on-track' : bestSignedXteNM < 0 ? 'port' : 'starboard';
  const signedXteNM =
    xteSide === 'on-track' ? 0 : Number(bestSignedXteNM.toFixed(2));

  const distanceCompletedNM = Number(
    Math.max(
      0,
      Math.min(totalRouteNM, bestLeg.cumulativeStartNM + bestDistAlongLegNM)
    ).toFixed(1)
  );
  const distanceToNextPortNM = Number(
    Math.max(0, bestLeg.legLengthNM - bestDistAlongLegNM).toFixed(1)
  );
  const distanceRemainingTotalNM = Number(
    Math.max(0, totalRouteNM - distanceCompletedNM).toFixed(1)
  );
  const progressPct =
    totalRouteNM > 0
      ? Number(
          Math.max(0, Math.min(100, (distanceCompletedNM / totalRouteNM) * 100)).toFixed(1)
        )
      : 0;

  const fallbackPolarSpeed =
    typeof options.defaultPolarSpeedKts === 'number' &&
    Number.isFinite(options.defaultPolarSpeedKts) &&
    options.defaultPolarSpeedKts > 0.5
      ? options.defaultPolarSpeedKts
      : DEFAULT_POLAR_CRUISING_SPEED_KTS;

  const useLiveSog =
    typeof fix.sogKts === 'number' &&
    Number.isFinite(fix.sogKts) &&
    fix.sogKts >= LIVE_SOG_MIN_THRESHOLD_KTS &&
    fix.vesselStatus === 'underway';

  const etaBasis: 'live-sog' | 'polar-estimate' = useLiveSog
    ? 'live-sog'
    : 'polar-estimate';
  const etaSpeedKts = Number(
    (useLiveSog ? (fix.sogKts as number) : fallbackPolarSpeed).toFixed(2)
  );
  const etaHoursToNextPort = Number(
    (distanceToNextPortNM / etaSpeedKts).toFixed(2)
  );

  const recordedMs = Date.parse(fix.recordedAt);
  const baseMs = Number.isFinite(recordedMs)
    ? recordedMs
    : (options.nowMs ?? Date.now());
  const liveEtaIso = new Date(
    baseMs + etaHoursToNextPort * 3_600_000
  ).toISOString();

  return {
    voyageId: scenario.id,
    matchedLegIndex: bestLeg.legIndex,
    matchedCorridorId: bestLeg.corridorId,
    projectedLat: Number(bestProjLat.toFixed(5)),
    projectedLon: Number(bestProjLon.toFixed(5)),
    xteNM,
    signedXteNM,
    xteSide,
    distanceCompletedNM,
    distanceToNextPortNM,
    distanceRemainingTotalNM,
    totalRouteNM: Number(totalRouteNM.toFixed(1)),
    progressPct,
    nextPortNodeId: bestLeg.toNodeId,
    nextPortName: bestLeg.toNodeName,
    etaBasis,
    etaSpeedKts,
    etaHoursToNextPort,
    liveEtaIso,
  };
}

export interface ActualTrackFeatureProperties {
  voyageId: string;
  fixCount: number;
  startRecordedAt: string;
  endRecordedAt: string;
}

/**
 * Builds an antimeridian-safe GeoJSON FeatureCollection for S/V Sur La Mer's actual GPS track.
 * Fixes are sorted chronologically ascending and emitted through `toAntimeridianSafeGeometry`
 * so South Pacific fixes crossing ±180° never draw horizontal world-wrap streaks.
 */
export function buildActualTrackGeoJSON(
  fixes: readonly VesselPositionFix[]
): FeatureCollection<LineString | MultiLineString, ActualTrackFeatureProperties> {
  const valid = fixes
    .filter(
      (f) =>
        Number.isFinite(f.lat) &&
        Number.isFinite(f.lon) &&
        Math.abs(f.lat) <= 90 &&
        Math.abs(f.lon) <= 180
    )
    .sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));

  if (valid.length < 2) {
    return { type: 'FeatureCollection', features: [] };
  }

  const dedupedCoords: [number, number][] = [];
  for (const fix of valid) {
    const lon = cleanLon180(fix.lon);
    const lat = fix.lat;
    const prev = dedupedCoords[dedupedCoords.length - 1];
    if (!prev || Math.abs(prev[0] - lon) > 1e-6 || Math.abs(prev[1] - lat) > 1e-6) {
      dedupedCoords.push([lon, lat]);
    }
  }

  if (dedupedCoords.length < 2) {
    return { type: 'FeatureCollection', features: [] };
  }

  const densified = densifyGreatCircleCoords(dedupedCoords, 2.0);
  const geometry = toAntimeridianSafeGeometry(densified);

  const feature: Feature<LineString | MultiLineString, ActualTrackFeatureProperties> = {
    type: 'Feature',
    properties: {
      voyageId: valid[valid.length - 1].voyageId,
      fixCount: valid.length,
      startRecordedAt: valid[0].recordedAt,
      endRecordedAt: valid[valid.length - 1].recordedAt,
    },
    geometry,
  };

  return {
    type: 'FeatureCollection',
    features: [feature],
  };
}

export interface GeoPinnedDispatchFeatureProperties {
  id: string;
  logNumber: string;
  title: string;
  author: string;
  locationLabel: string;
  formattedCoords: string;
  publishedAt: string;
  summary: string;
  source: string;
  href: string;
}

/**
 * Builds a GeoJSON Point FeatureCollection for geo-pinned Captain's Logbook dispatches.
 */
export function buildGeoPinnedDispatchesGeoJSON(
  dispatches: readonly GeoPinnedDispatch[]
): FeatureCollection<Point, GeoPinnedDispatchFeatureProperties> {
  const features: Feature<Point, GeoPinnedDispatchFeatureProperties>[] = [];

  for (const d of dispatches) {
    if (
      !Number.isFinite(d.lat) ||
      !Number.isFinite(d.lon) ||
      Math.abs(d.lat) > 90 ||
      Math.abs(d.lon) > 180
    ) {
      continue;
    }

    features.push({
      type: 'Feature',
      properties: {
        id: d.id,
        logNumber: d.logNumber,
        title: d.title,
        author: d.author,
        locationLabel: d.locationLabel,
        formattedCoords: d.formattedCoords,
        publishedAt: d.publishedAt,
        summary: d.summary,
        source: d.source,
        href: d.href || `/logbook#dispatch-${d.id}`,
      },
      geometry: {
        type: 'Point',
        coordinates: [cleanLon180(d.lon), d.lat],
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

export interface LiveVesselFeatureProperties {
  id: string;
  recordedAt: string;
  locationLabel: string;
  vesselStatus: VesselOperationalStatus;
  source: string;
  sogKts: number | null;
  cogDeg: number | null;
  xteNM: number | null;
  xteSide: string;
  nextPortName: string;
  liveEtaIso: string;
  etaBasis: string;
}

/**
 * Builds a single-point GeoJSON FeatureCollection for the live vessel beacon.
 */
export function buildLiveVesselGeoJSON(
  fix: VesselPositionFix | null,
  projection: CorridorTrackProjection | null
): FeatureCollection<Point, LiveVesselFeatureProperties> {
  if (
    !fix ||
    !Number.isFinite(fix.lat) ||
    !Number.isFinite(fix.lon) ||
    Math.abs(fix.lat) > 90 ||
    Math.abs(fix.lon) > 180
  ) {
    return { type: 'FeatureCollection', features: [] };
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          id: fix.id,
          recordedAt: fix.recordedAt,
          locationLabel: fix.locationLabel || 'S/V Sur La Mer',
          vesselStatus: fix.vesselStatus,
          source: fix.source,
          sogKts: fix.sogKts,
          cogDeg: fix.cogDeg,
          xteNM: projection?.xteNM ?? null,
          xteSide: projection?.xteSide ?? 'on-track',
          nextPortName: projection?.nextPortName ?? '',
          liveEtaIso: projection?.liveEtaIso ?? '',
          etaBasis: projection?.etaBasis ?? 'polar-estimate',
        },
        geometry: {
          type: 'Point',
          coordinates: [cleanLon180(fix.lon), fix.lat],
        },
      },
    ],
  };
}
