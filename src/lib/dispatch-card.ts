import { CURRENT_VESSEL_TELEMETRY } from '@/data/expedition-calendar';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import {
  FLAGSHIP_VOYAGE_ID,
  FLAGSHIP_VOYAGE_SCENARIO,
} from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { resolveKnownVoyageById } from '@/data/network/voyage-presets';
import {
  projectSchematicCoordinate,
  SCHEMATIC_VIEWBOX_HEIGHT,
  SCHEMATIC_VIEWBOX_WIDTH,
} from '@/components/voyages/VoyageRouteSchematicSvg';
import { parseFormattedCoords } from '@/lib/globe-geojson';
import { formatDDM } from '@/lib/nautical-gpx';
import type { DossierSchematicData } from '@/lib/voyage-dossier';
import type { VoyageDispatch } from '@/types/logbook';
import type { VoyageScenario } from '@/types/routing';
import type {
  LiveTrackerSnapshot,
  TrackerSource,
  VesselOperationalStatus,
} from '@/types/tracker';

export const DISPATCH_CARD_WEATHER_RATINGS = [
  'GO',
  'CAUTION',
  'NO_GO',
  'CLIMATOLOGY',
] as const;

export type DispatchCardWeatherRating =
  (typeof DISPATCH_CARD_WEATHER_RATINGS)[number];

export const DISPATCH_CARD_WIDTH = 1200;
export const DISPATCH_CARD_HEIGHT = 630;
export const DISPATCH_CARD_VESSEL_NAME = 'S/V Sur La Mer — Sun Odyssey 49';
export const DEFAULT_DISPATCH_CARD_PHOTO = '/images/vessel/spinnaker-sleigh-ride.jpg';

const MINI_TRACK_WIDTH = 440;
const MINI_TRACK_HEIGHT = 226;

const ALLOWED_LOCAL_PHOTO_PREFIXES = ['/images/', '/og/'] as const;
const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const SAFE_PATH_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;

/**
 * Strict SSRF & path-traversal allowlist for dispatch card photography.
 * Accepts ONLY clean local relative paths under `/images/` or `/og/` ending in
 * `.jpg`, `.jpeg`, `.png`, or `.webp`. Rejects remote URLs, protocol-relative URLs,
 * `..`, backslashes, data/javascript/file URIs, query strings, fragments, and control chars.
 */
export function resolveSafeDispatchPhotoPath(
  rawPath?: string | null
): string | null {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (trimmed.length === 0 || trimmed.length > 240) return null;

  // Reject ASCII control characters, whitespace, query strings, hashes, backslashes, or colons
  if (/[\x00-\x1f\x7f\s?#\\:]/.test(trimmed)) return null;

  // Reject double slashes or protocol-relative prefixes
  if (trimmed.includes('//')) return null;

  // Reject percent-encoded traversal or slashes
  if (/%2e|%2f|%5c|%00/i.test(trimmed)) return null;

  const hasAllowedPrefix = ALLOWED_LOCAL_PHOTO_PREFIXES.some((prefix) =>
    trimmed.startsWith(prefix)
  );
  if (!hasAllowedPrefix) return null;

  const segments = trimmed.slice(1).split('/');
  if (segments.length < 2) return null;

  for (const seg of segments) {
    if (
      seg.length === 0 ||
      seg === '.' ||
      seg === '..' ||
      seg.includes('..') ||
      !SAFE_PATH_SEGMENT_REGEX.test(seg)
    ) {
      return null;
    }
  }

  const lastSegment = segments[segments.length - 1];
  const dotIdx = lastSegment.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const ext = lastSegment.slice(dotIdx).toLowerCase();
  if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) return null;

  return trimmed;
}

/**
 * Escapes arbitrary strings for safe SVG/XML text and attribute interpolation.
 */
export function escapeXml(raw: string): string {
  const stripped = raw.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
  return stripped
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateClean(raw: string, maxChars: number): string {
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxChars) return collapsed;
  return `${collapsed.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function wrapLines(raw: string, maxCharsPerLine: number, maxLines: number): string[] {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          lines[maxLines - 1] = truncateClean(
            `${lines[maxLines - 1]} ${word}`,
            maxCharsPerLine
          );
          return lines;
        }
      }
      current = word.length > maxCharsPerLine ? truncateClean(word, maxCharsPerLine) : word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function formatUtcDateShort(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10) || 'TBD';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatUtcTimestampCompact(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Pre-Departure';
  const datePart = dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const mm = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${datePart} ${hh}:${mm} UTC`;
}

function formatSourceLabel(source?: TrackerSource | string | null): string {
  switch (source) {
    case 'garmin-inreach':
      return 'Garmin inReach';
    case 'predictwind':
      return 'PredictWind GPS';
    case 'starlink-webhook':
      return 'Starlink Maritime';
    case 'ais':
      return 'AIS Transponder';
    case 'skipper-checkin':
      return 'Skipper Check-In';
    default:
      return source && source.trim().length > 0 ? source.trim() : 'Captain Desk';
  }
}

function formatVesselStatusLabel(status?: VesselOperationalStatus | null): string {
  switch (status) {
    case 'underway':
      return 'UNDERWAY';
    case 'anchored':
      return 'AT ANCHOR';
    case 'moored':
      return 'MOORED IN HARBOR';
    case 'hove-to':
      return 'HOVE-TO';
    case 'pre-departure':
    default:
      return 'PRE-DEPARTURE';
  }
}

function getWeatherMetadata(
  rating: DispatchCardWeatherRating,
  detailOverride?: string | null
): {
  rating: DispatchCardWeatherRating;
  label: string;
  detail: string;
} {
  const trimmedDetail =
    typeof detailOverride === 'string' && detailOverride.trim().length > 0
      ? truncateClean(detailOverride, 72)
      : null;

  switch (rating) {
    case 'GO':
      return {
        rating,
        label: 'GO WINDOW',
        detail: trimmedDetail ?? 'Favorable passage trades & manageable swell',
      };
    case 'CAUTION':
      return {
        rating,
        label: 'CAUTION WINDOW',
        detail: trimmedDetail ?? 'Fresh gusts or steep seas — monitor 6-hr GRIBs',
      };
    case 'NO_GO':
      return {
        rating,
        label: 'NO-GO ADVISORY',
        detail: trimmedDetail ?? 'Deteriorating offshore window — hold in harbor',
      };
    case 'CLIMATOLOGY':
    default:
      return {
        rating: 'CLIMATOLOGY',
        label: 'SEASONAL CLIMATOLOGY',
        detail: trimmedDetail ?? 'Seasonal corridor routing baseline active',
      };
  }
}

export interface PassageDispatchMiniTrack {
  width: number;
  height: number;
  crossesAntimeridian: boolean;
  plannedPolylines: Array<Array<[number, number]>>;
  actualPolylines: Array<Array<[number, number]>>;
  originPoint: [number, number] | null;
  destinationPoint: [number, number] | null;
  currentPoint: [number, number] | null;
  nextPortPoint: [number, number] | null;
  originLabel: string;
  destinationLabel: string;
  totalRouteNM: number;
}

export interface PassageDispatchCardData {
  voyageId: string;
  voyageTitle: string;
  voyageShortTitle: string;
  vesselName: string;
  generatedAtIso: string;
  position: {
    lat: number;
    lon: number;
    formattedCoords: string;
    locationLabel: string;
    sogKts: number | null;
    cogDeg: number | null;
    recordedAtIso: string;
    sourceLabel: string;
    vesselStatusLabel: string;
    isLiveFix: boolean;
  };
  nextPort: {
    name: string;
    distanceRemainingNM: number | null;
    liveEtaIso: string | null;
    etaLabel: string;
    progressPct: number | null;
  };
  weather: {
    rating: DispatchCardWeatherRating;
    label: string;
    detail: string;
  };
  dispatch: {
    id: string | null;
    logNumber: string;
    headline: string;
    excerpt: string;
    author: string;
    publishedAtIso: string;
    formattedDate: string;
    windTelemetry: string;
    seaState: string;
    barometerHpa: number | null;
    photoPath: string | null;
  };
  miniTrack: PassageDispatchMiniTrack;
}

export interface BuildPassageDispatchCardParams {
  voyageId?: string;
  scenario?: VoyageScenario;
  snapshot?: LiveTrackerSnapshot | null;
  selectedDispatch?: VoyageDispatch | null;
  dispatches?: readonly VoyageDispatch[];
  weatherRating?: DispatchCardWeatherRating;
  weatherDetail?: string | null;
  nowIso?: string;
}

function isFiniteGeo(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function projectToMiniBox(
  lon: number,
  lat: number,
  bounds: DossierSchematicData['bounds'],
  boxWidth: number,
  boxHeight: number
): [number, number] {
  const [sx, sy] = projectSchematicCoordinate(lon, lat, bounds);
  const padX = 18;
  const padY = 18;
  const usableW = boxWidth - padX * 2;
  const usableH = boxHeight - padY * 2;
  const x = padX + (sx / SCHEMATIC_VIEWBOX_WIDTH) * usableW;
  const y = padY + (sy / SCHEMATIC_VIEWBOX_HEIGHT) * usableH;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

/**
 * Splits a projected polyline whenever consecutive coordinates jump excessively
 * across the canvas (antimeridian wrap protection) or raw lon delta crosses ±180°
 * when bounds are not shifted, preventing horizontal wrap streaks.
 */
function buildWrapSafePolylines(
  rawCoords: ReadonlyArray<[number, number]>,
  bounds: DossierSchematicData['bounds'],
  boxWidth: number,
  boxHeight: number
): Array<Array<[number, number]>> {
  const chunks: Array<Array<[number, number]>> = [];
  let current: Array<[number, number]> = [];
  let prevRaw: [number, number] | null = null;
  let prevProjected: [number, number] | null = null;

  for (const [lon, lat] of rawCoords) {
    if (!isFiniteGeo(lat, lon)) continue;
    const projected = projectToMiniBox(lon, lat, bounds, boxWidth, boxHeight);

    const hasUnshiftedWrapJump =
      !bounds.crossesAntimeridian &&
      prevRaw !== null &&
      Math.abs(lon - prevRaw[0]) > 180;

    const hasVisualWrapStreak =
      prevProjected !== null &&
      Math.abs(projected[0] - prevProjected[0]) > boxWidth * 0.52;

    if (hasUnshiftedWrapJump || hasVisualWrapStreak) {
      if (current.length >= 2) {
        chunks.push(current);
      }
      current = [projected];
    } else {
      current.push(projected);
    }

    prevRaw = [lon, lat];
    prevProjected = projected;
  }

  if (current.length >= 2) {
    chunks.push(current);
  }

  return chunks;
}

function buildMiniTrack(
  scenario: VoyageScenario,
  snapshot: LiveTrackerSnapshot | null | undefined,
  currentLat: number,
  currentLon: number
): PassageDispatchMiniTrack {
  const plannedRawSegments: Array<Array<[number, number]>> = [];
  const allPoints: Array<[number, number]> = [];
  let totalRouteNM = 0;

  for (const ref of scenario.corridorRefs) {
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    if (!edge) continue;
    totalRouteNM += edge.distanceNM;
    const rawPts: Array<[number, number]> = edge.waypoints
      .filter((pt) => isFiniteGeo(pt[1], pt[0]))
      .map((pt) => [pt[0], pt[1]]);
    const ordered = ref.direction === 'reverse' ? [...rawPts].reverse() : rawPts;
    if (ordered.length >= 2) {
      plannedRawSegments.push(ordered);
      for (const pt of ordered) {
        allPoints.push(pt);
      }
    }
  }

  const actualRaw: Array<[number, number]> = [];
  if (snapshot?.track && snapshot.track.length > 0) {
    for (const fix of snapshot.track) {
      if (isFiniteGeo(fix.lat, fix.lon)) {
        actualRaw.push([fix.lon, fix.lat]);
        allPoints.push([fix.lon, fix.lat]);
      }
    }
  }

  if (isFiniteGeo(currentLat, currentLon)) {
    allPoints.push([currentLon, currentLat]);
  }

  let crossesAntimeridian = scenario.bounds.lonMax > 180;
  if (!crossesAntimeridian) {
    for (const seg of plannedRawSegments) {
      for (let i = 1; i < seg.length; i += 1) {
        if (Math.abs(seg[i][0] - seg[i - 1][0]) > 180) {
          crossesAntimeridian = true;
          break;
        }
      }
      if (crossesAntimeridian) break;
    }
  }
  if (!crossesAntimeridian) {
    for (let i = 1; i < actualRaw.length; i += 1) {
      if (Math.abs(actualRaw[i][0] - actualRaw[i - 1][0]) > 180) {
        crossesAntimeridian = true;
        break;
      }
    }
  }

  let lonMin = Infinity;
  let lonMax = -Infinity;
  let latMin = Infinity;
  let latMax = -Infinity;

  for (const [rawLon, lat] of allPoints) {
    const lon = crossesAntimeridian && rawLon < 0 ? rawLon + 360 : rawLon;
    if (lon < lonMin) lonMin = lon;
    if (lon > lonMax) lonMax = lon;
    if (lat < latMin) latMin = lat;
    if (lat > latMax) latMax = lat;
  }

  if (!Number.isFinite(lonMin) || !Number.isFinite(latMin)) {
    lonMin = -125;
    lonMax = 20;
    latMin = 5;
    latMax = 55;
    crossesAntimeridian = false;
  }

  const lonSpan = Math.max(4, lonMax - lonMin);
  const latSpan = Math.max(3, latMax - latMin);
  const lonPad = Math.max(2.5, lonSpan * 0.12);
  const latPad = Math.max(2.0, latSpan * 0.16);

  const bounds: DossierSchematicData['bounds'] = {
    lonMin: crossesAntimeridian
      ? Math.max(0, lonMin - lonPad)
      : Math.max(-180, lonMin - lonPad),
    lonMax: crossesAntimeridian
      ? Math.min(360, lonMax + lonPad)
      : Math.min(180, lonMax + lonPad),
    latMin: Math.max(-80, latMin - latPad),
    latMax: Math.min(82, latMax + latPad),
    crossesAntimeridian,
  };

  const plannedPolylines: Array<Array<[number, number]>> = [];
  for (const seg of plannedRawSegments) {
    plannedPolylines.push(
      ...buildWrapSafePolylines(seg, bounds, MINI_TRACK_WIDTH, MINI_TRACK_HEIGHT)
    );
  }

  const actualPolylines = buildWrapSafePolylines(
    actualRaw,
    bounds,
    MINI_TRACK_WIDTH,
    MINI_TRACK_HEIGHT
  );

  const originNode = NAV_NODE_MAP.get(scenario.originNodeId);
  const destNode = NAV_NODE_MAP.get(scenario.destinationNodeId);
  const nextPortNode = snapshot?.projection?.nextPortNodeId
    ? NAV_NODE_MAP.get(snapshot.projection.nextPortNodeId)
    : undefined;

  const originPoint =
    originNode && isFiniteGeo(originNode.lat, originNode.lon)
      ? projectToMiniBox(
          originNode.lon,
          originNode.lat,
          bounds,
          MINI_TRACK_WIDTH,
          MINI_TRACK_HEIGHT
        )
      : null;

  const destinationPoint =
    destNode && isFiniteGeo(destNode.lat, destNode.lon)
      ? projectToMiniBox(
          destNode.lon,
          destNode.lat,
          bounds,
          MINI_TRACK_WIDTH,
          MINI_TRACK_HEIGHT
        )
      : null;

  const currentPoint = isFiniteGeo(currentLat, currentLon)
    ? projectToMiniBox(
        currentLon,
        currentLat,
        bounds,
        MINI_TRACK_WIDTH,
        MINI_TRACK_HEIGHT
      )
    : originPoint;

  const nextPortPoint =
    nextPortNode && isFiniteGeo(nextPortNode.lat, nextPortNode.lon)
      ? projectToMiniBox(
          nextPortNode.lon,
          nextPortNode.lat,
          bounds,
          MINI_TRACK_WIDTH,
          MINI_TRACK_HEIGHT
        )
      : null;

  return {
    width: MINI_TRACK_WIDTH,
    height: MINI_TRACK_HEIGHT,
    crossesAntimeridian,
    plannedPolylines,
    actualPolylines,
    originPoint,
    destinationPoint,
    currentPoint,
    nextPortPoint,
    originLabel: originNode?.shortName || originNode?.name || 'Origin',
    destinationLabel: destNode?.shortName || destNode?.name || 'Destination',
    totalRouteNM: Math.round(totalRouteNM || CURRENT_VESSEL_TELEMETRY.totalVoyageNM),
  };
}

/**
 * Pure assembler combining LiveTrackerSnapshot, selected logbook dispatch,
 * voyage geometry, and weather window rating into a structured dispatch card.
 */
export function buildPassageDispatchCardData(
  params: BuildPassageDispatchCardParams = {}
): PassageDispatchCardData {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const requestedVoyageId =
    params.voyageId ||
    params.snapshot?.voyageId ||
    params.selectedDispatch?.voyageId ||
    FLAGSHIP_VOYAGE_ID;

  const scenario =
    params.scenario ??
    resolveKnownVoyageById(requestedVoyageId) ??
    FLAGSHIP_VOYAGE_SCENARIO;

  const snapshot = params.snapshot ?? null;

  // Pick selected dispatch or latest matching dispatch
  const matchingDispatch =
    params.selectedDispatch ??
    params.dispatches?.find(
      (d) => (d.voyageId || FLAGSHIP_VOYAGE_ID) === scenario.id
    ) ??
    params.dispatches?.[0] ??
    null;

  const originNode = NAV_NODE_MAP.get(scenario.originNodeId);
  const firstEdge = scenario.corridorRefs[0]
    ? CORRIDOR_EDGE_MAP.get(scenario.corridorRefs[0].edgeId)
    : undefined;
  const firstNextNodeId = firstEdge
    ? scenario.corridorRefs[0].direction === 'reverse'
      ? firstEdge.fromNodeId
      : firstEdge.toNodeId
    : scenario.destinationNodeId;
  const firstNextNode = NAV_NODE_MAP.get(firstNextNodeId);

  const baselineParsed = parseFormattedCoords(
    CURRENT_VESSEL_TELEMETRY.formattedCoords
  ) ?? { lat: 34.4067, lon: -119.6883 };

  const latestFix = snapshot?.latestPosition ?? null;
  const dispatchCoords =
    matchingDispatch &&
    typeof matchingDispatch.lat === 'number' &&
    typeof matchingDispatch.lon === 'number' &&
    isFiniteGeo(matchingDispatch.lat, matchingDispatch.lon)
      ? { lat: matchingDispatch.lat, lon: matchingDispatch.lon }
      : matchingDispatch
        ? parseFormattedCoords(matchingDispatch.formattedCoords)
        : null;

  const posLat =
    latestFix?.lat ??
    dispatchCoords?.lat ??
    originNode?.lat ??
    baselineParsed.lat;
  const posLon =
    latestFix?.lon ??
    dispatchCoords?.lon ??
    originNode?.lon ??
    baselineParsed.lon;

  const formattedCoords = latestFix
    ? formatDDM(latestFix.lat, latestFix.lon)
    : matchingDispatch?.formattedCoords ||
      formatDDM(posLat, posLon);

  const locationLabel = truncateClean(
    latestFix?.locationLabel ||
      matchingDispatch?.locationLabel ||
      originNode?.name ||
      CURRENT_VESSEL_TELEMETRY.harborLabel,
    56
  );

  const recordedAtIso =
    latestFix?.recordedAt ||
    matchingDispatch?.publishedAt ||
    nowIso;

  const sourceLabel = latestFix
    ? formatSourceLabel(latestFix.source)
    : formatSourceLabel(matchingDispatch?.source);

  const vesselStatusLabel = formatVesselStatusLabel(
    latestFix?.vesselStatus ?? 'pre-departure'
  );

  const projection = snapshot?.projection ?? null;
  const nextPortName = truncateClean(
    projection?.nextPortName ||
      firstNextNode?.name ||
      CURRENT_VESSEL_TELEMETRY.nextMilestone,
    42
  );
  const distanceRemainingNM =
    projection && Number.isFinite(projection.distanceToNextPortNM)
      ? Math.round(projection.distanceToNextPortNM)
      : firstEdge
        ? Math.round(firstEdge.distanceNM)
        : null;

  const liveEtaIso = projection?.liveEtaIso ?? null;
  const etaLabel = liveEtaIso
    ? formatUtcTimestampCompact(liveEtaIso)
    : scenario.defaultStartDateIso
      ? `Planned ${formatUtcDateShort(scenario.defaultStartDateIso)}`
      : 'Standing By';

  const progressPct =
    projection && Number.isFinite(projection.progressPct)
      ? Number(projection.progressPct.toFixed(1))
      : null;

  const weather = getWeatherMetadata(
    params.weatherRating ?? 'CLIMATOLOGY',
    params.weatherDetail
  );

  // Strict photo path allowlist: never allow external URLs or traversal
  let photoPath: string | null = null;
  if (matchingDispatch?.imageUrl !== undefined && matchingDispatch?.imageUrl !== null && matchingDispatch.imageUrl !== '') {
    photoPath = resolveSafeDispatchPhotoPath(matchingDispatch.imageUrl);
  } else {
    photoPath = resolveSafeDispatchPhotoPath(DEFAULT_DISPATCH_CARD_PHOTO);
  }

  const headline = truncateClean(
    matchingDispatch?.title ||
      (latestFix
        ? `Live Position Check-In — ${locationLabel}`
        : `${scenario.shortTitle || scenario.title} — Standing By`),
    88
  );

  const excerpt = truncateClean(
    matchingDispatch?.summary ||
      latestFix?.note ||
      scenario.tagline,
    175
  );

  const miniTrack = buildMiniTrack(scenario, snapshot, posLat, posLon);

  return {
    voyageId: scenario.id,
    voyageTitle: truncateClean(scenario.title, 76),
    voyageShortTitle: truncateClean(scenario.shortTitle || scenario.title, 48),
    vesselName: DISPATCH_CARD_VESSEL_NAME,
    generatedAtIso: nowIso,
    position: {
      lat: Number(posLat.toFixed(4)),
      lon: Number(posLon.toFixed(4)),
      formattedCoords,
      locationLabel,
      sogKts:
        typeof latestFix?.sogKts === 'number' && Number.isFinite(latestFix.sogKts)
          ? Number(latestFix.sogKts.toFixed(1))
          : null,
      cogDeg:
        typeof latestFix?.cogDeg === 'number' && Number.isFinite(latestFix.cogDeg)
          ? Math.round(((latestFix.cogDeg % 360) + 360) % 360)
          : null,
      recordedAtIso,
      sourceLabel,
      vesselStatusLabel,
      isLiveFix: Boolean(latestFix),
    },
    nextPort: {
      name: nextPortName,
      distanceRemainingNM,
      liveEtaIso,
      etaLabel,
      progressPct,
    },
    weather,
    dispatch: {
      id: matchingDispatch?.id ?? null,
      logNumber: matchingDispatch?.logNumber || 'LIVE TELEMETRY',
      headline,
      excerpt,
      author: truncateClean(matchingDispatch?.author || 'Skipper Kevin Brown', 40),
      publishedAtIso: matchingDispatch?.publishedAt || recordedAtIso,
      formattedDate: formatUtcDateShort(
        matchingDispatch?.publishedAt || recordedAtIso
      ),
      windTelemetry: truncateClean(
        matchingDispatch?.windTelemetry ||
          (typeof latestFix?.twsKts === 'number'
            ? `${Math.round(latestFix.twsKts)} kts TWS`
            : 'See weather window'),
        32
      ),
      seaState: truncateClean(
        matchingDispatch?.seaState || 'Offshore watch active',
        36
      ),
      barometerHpa:
        typeof matchingDispatch?.barometerHpa === 'number'
          ? Math.round(matchingDispatch.barometerHpa)
          : typeof latestFix?.barometerHpa === 'number'
            ? Math.round(latestFix.barometerHpa)
            : null,
      photoPath,
    },
    miniTrack,
  };
}

function getWeatherBadgePalette(rating: DispatchCardWeatherRating): {
  bg: string;
  text: string;
  border: string;
  dot: string;
} {
  switch (rating) {
    case 'GO':
      return {
        bg: '#1B7A5E',
        text: '#FAFBF4',
        border: '#145F49',
        dot: '#FAFBF4',
      };
    case 'CAUTION':
      return {
        bg: '#8C6B2C',
        text: '#FAFBF4',
        border: '#C39F58',
        dot: '#FAFBF4',
      };
    case 'NO_GO':
      return {
        bg: '#D84F29',
        text: '#FAFBF4',
        border: '#BD3F1D',
        dot: '#FAFBF4',
      };
    case 'CLIMATOLOGY':
    default:
      return {
        bg: '#1B576E',
        text: '#FAFBF4',
        border: '#367684',
        dot: '#C39F58',
      };
  }
}

/**
 * Pure 1200x630 vector SVG dispatch card in "The Sunlit Hydrographic Chartroom" palette.
 * All dynamic strings are XML-escaped to guarantee zero SVG/XSS injection.
 */
export function renderPassageDispatchCardSvg(
  cardData: PassageDispatchCardData
): string {
  const weatherStyle = getWeatherBadgePalette(cardData.weather.rating);
  const headlineLines = wrapLines(cardData.dispatch.headline, 34, 2);
  const excerptLines = wrapLines(cardData.dispatch.excerpt, 54, 3);

  const sogText =
    cardData.position.sogKts !== null
      ? `${cardData.position.sogKts.toFixed(1)} kts`
      : 'Standing By';
  const cogText =
    cardData.position.cogDeg !== null
      ? `${String(cardData.position.cogDeg).padStart(3, '0')} deg`
      : '---';
  const distText =
    cardData.nextPort.distanceRemainingNM !== null
      ? `${cardData.nextPort.distanceRemainingNM.toLocaleString('en-US')} NM`
      : `${cardData.miniTrack.totalRouteNM.toLocaleString('en-US')} NM`;

  const trackOffsetX = 716;
  const trackOffsetY = 148;
  const trackW = cardData.miniTrack.width;
  const trackH = cardData.miniTrack.height;

  const plannedPathsSvg = cardData.miniTrack.plannedPolylines
    .map((pts) => {
      const pointsAttr = pts
        .map(([x, y]) => `${(x + trackOffsetX).toFixed(1)},${(y + trackOffsetY).toFixed(1)}`)
        .join(' ');
      return `<polyline points="${pointsAttr}" fill="none" stroke="#1B576E" stroke-width="2.5" stroke-dasharray="6 4" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />`;
    })
    .join('\n    ');

  const actualPathsSvg = cardData.miniTrack.actualPolylines
    .map((pts) => {
      const pointsAttr = pts
        .map(([x, y]) => `${(x + trackOffsetX).toFixed(1)},${(y + trackOffsetY).toFixed(1)}`)
        .join(' ');
      return `<polyline points="${pointsAttr}" fill="none" stroke="#D84F29" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />`;
    })
    .join('\n    ');

  const originCircle = cardData.miniTrack.originPoint
    ? `<circle cx="${(cardData.miniTrack.originPoint[0] + trackOffsetX).toFixed(1)}" cy="${(cardData.miniTrack.originPoint[1] + trackOffsetY).toFixed(1)}" r="4.5" fill="#FAFBF4" stroke="#09384E" stroke-width="2" />`
    : '';
  const destCircle = cardData.miniTrack.destinationPoint
    ? `<circle cx="${(cardData.miniTrack.destinationPoint[0] + trackOffsetX).toFixed(1)}" cy="${(cardData.miniTrack.destinationPoint[1] + trackOffsetY).toFixed(1)}" r="5" fill="#C39F58" stroke="#09384E" stroke-width="2" />`
    : '';
  const nextPortCircle = cardData.miniTrack.nextPortPoint
    ? `<circle cx="${(cardData.miniTrack.nextPortPoint[0] + trackOffsetX).toFixed(1)}" cy="${(cardData.miniTrack.nextPortPoint[1] + trackOffsetY).toFixed(1)}" r="6" fill="none" stroke="#1B7A5E" stroke-width="2.2" />`
    : '';
  const currentBeacon = cardData.miniTrack.currentPoint
    ? `<g>
      <circle cx="${(cardData.miniTrack.currentPoint[0] + trackOffsetX).toFixed(1)}" cy="${(cardData.miniTrack.currentPoint[1] + trackOffsetY).toFixed(1)}" r="12" fill="#D84F29" fill-opacity="0.22" />
      <circle cx="${(cardData.miniTrack.currentPoint[0] + trackOffsetX).toFixed(1)}" cy="${(cardData.miniTrack.currentPoint[1] + trackOffsetY).toFixed(1)}" r="6.5" fill="#D84F29" stroke="#FAFBF4" stroke-width="2.4" />
    </g>`
    : '';

  const headlineTspans = headlineLines
    .map(
      (line, idx) =>
        `<text x="68" y="${236 + idx * 38}" font-family="'Bebas Neue', 'Arial Narrow', sans-serif" font-size="34" letter-spacing="1.2" fill="#09384E">${escapeXml(line.toUpperCase())}</text>`
    )
    .join('\n  ');

  const excerptStartY = headlineLines.length > 1 ? 302 : 272;
  const excerptTspans = excerptLines
    .map(
      (line, idx) =>
        `<text x="68" y="${excerptStartY + idx * 24}" font-family="'Public Sans', system-ui, sans-serif" font-size="15.5" fill="#2D4E5E">${escapeXml(line)}</text>`
    )
    .join('\n  ');

  const baroLabel =
    cardData.dispatch.barometerHpa !== null
      ? `${cardData.dispatch.barometerHpa} hPa`
      : '1016 hPa';

  const titleSummary = escapeXml(
    `${cardData.vesselName} Passage Dispatch — ${cardData.voyageShortTitle}`
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${DISPATCH_CARD_WIDTH}" height="${DISPATCH_CARD_HEIGHT}" viewBox="0 0 ${DISPATCH_CARD_WIDTH} ${DISPATCH_CARD_HEIGHT}" role="img" aria-label="${titleSummary}">
  <title>${titleSummary}</title>
  <defs>
    <style>
      .mono-tabular { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    </style>
  </defs>

  <!-- Daylight Sailcloth Paper Ground -->
  <rect x="0" y="0" width="1200" height="630" fill="#F2F4E7" />

  <!-- Engraved Brass Top Ruler -->
  <rect x="0" y="0" width="1200" height="8" fill="#C39F58" />
  <rect x="0" y="8" width="1200" height="2" fill="#8C6B2C" />

  <!-- Pelagic Navy Header Band -->
  <rect x="0" y="10" width="1200" height="92" fill="#09384E" />
  <line x1="0" y1="102" x2="1200" y2="102" stroke="#C39F58" stroke-width="1.5" />

  <!-- Compass Emblem -->
  <g transform="translate(40, 28)">
    <rect x="0" y="0" width="54" height="54" rx="12" fill="#05202E" stroke="#C39F58" stroke-width="1.8" />
    <circle cx="27" cy="27" r="18" fill="none" stroke="#1B576E" stroke-width="1.2" />
    <polygon points="27,7 30,15 24,15" fill="#D84F29" />
    <polygon points="27,47 30,39 24,39" fill="#C39F58" />
    <polygon points="47,27 39,30 39,24" fill="#C39F58" />
    <polygon points="7,27 15,30 15,24" fill="#C39F58" />
    <circle cx="27" cy="27" r="7.5" fill="#D84F29" stroke="#FAFBF4" stroke-width="2" />
  </g>

  <!-- Header Vessel & Voyage Identity -->
  <text x="110" y="47" class="mono-tabular" font-size="12" font-weight="700" letter-spacing="2.2" fill="#C39F58">${escapeXml(cardData.vesselName.toUpperCase())}</text>
  <text x="110" y="82" font-family="'Bebas Neue', 'Arial Narrow', sans-serif" font-size="34" letter-spacing="1.4" fill="#FAFBF4">${escapeXml(cardData.voyageShortTitle.toUpperCase())}</text>

  <!-- Weather Window Status Badge -->
  <rect x="936" y="28" width="224" height="54" rx="12" fill="${weatherStyle.bg}" stroke="${weatherStyle.border}" stroke-width="1.5" />
  <circle cx="958" cy="55" r="5" fill="${weatherStyle.dot}" />
  <text x="974" y="49" class="mono-tabular" font-size="10" font-weight="700" letter-spacing="1.6" fill="#FAFBF4" opacity="0.88">WEATHER WINDOW</text>
  <text x="974" y="69" class="mono-tabular" font-size="14" font-weight="700" letter-spacing="1.2" fill="${weatherStyle.text}">${escapeXml(cardData.weather.label)}</text>

  <!-- Left Editorial Paper Inset Card -->
  <rect x="40" y="126" width="648" height="364" rx="16" fill="#FAFBF4" stroke="#D4D7C5" stroke-width="1.2" />

  <!-- Plain-Text Brass Kicker + Log Metadata -->
  <text x="68" y="160" class="mono-tabular" font-size="11.5" font-weight="700" letter-spacing="2" fill="#8C6B2C">PASSAGE DISPATCH CARD  //  ${escapeXml(cardData.dispatch.logNumber.toUpperCase())}</text>
  <text x="660" y="160" text-anchor="end" class="mono-tabular" font-size="11.5" font-weight="700" fill="#53717F">${escapeXml(cardData.dispatch.formattedDate.toUpperCase())}</text>
  <line x1="68" y1="176" x2="660" y2="176" stroke="#D4D7C5" stroke-width="1" />

  <!-- Dispatch Status & Location Line -->
  <text x="68" y="198" class="mono-tabular" font-size="11" font-weight="700" letter-spacing="1.4" fill="#1B576E">${escapeXml(cardData.position.vesselStatusLabel)}  •  ${escapeXml(cardData.position.locationLabel.toUpperCase())}</text>

  <!-- Dispatch Headline & Excerpt -->
  ${headlineTspans}
  ${excerptTspans}

  <!-- Dispatch Conditions Ledger Inside Paper Card -->
  <rect x="68" y="384" width="592" height="82" rx="12" fill="#F2F4E7" stroke="#D4D7C5" stroke-width="1" />
  <line x1="265" y1="398" x2="265" y2="452" stroke="#D4D7C5" stroke-width="1" />
  <line x1="463" y1="398" x2="463" y2="452" stroke="#D4D7C5" stroke-width="1" />

  <text x="84" y="408" class="mono-tabular" font-size="10" font-weight="700" letter-spacing="1.4" fill="#53717F">WIND &amp; SEA</text>
  <text x="84" y="431" class="mono-tabular" font-size="13" font-weight="700" fill="#09384E">${escapeXml(truncateClean(cardData.dispatch.windTelemetry, 22))}</text>
  <text x="84" y="451" font-family="'Public Sans', system-ui, sans-serif" font-size="12" fill="#2D4E5E">${escapeXml(truncateClean(cardData.dispatch.seaState, 24))}</text>

  <text x="281" y="408" class="mono-tabular" font-size="10" font-weight="700" letter-spacing="1.4" fill="#53717F">WEATHER BRIEF</text>
  <text x="281" y="431" class="mono-tabular" font-size="13" font-weight="700" fill="#09384E">${escapeXml(cardData.weather.rating)}  •  ${escapeXml(baroLabel)}</text>
  <text x="281" y="451" font-family="'Public Sans', system-ui, sans-serif" font-size="12" fill="#2D4E5E">${escapeXml(truncateClean(cardData.weather.detail, 26))}</text>

  <text x="479" y="408" class="mono-tabular" font-size="10" font-weight="700" letter-spacing="1.4" fill="#53717F">REPORTED BY</text>
  <text x="479" y="431" font-family="'Public Sans', system-ui, sans-serif" font-size="13.5" font-weight="700" fill="#09384E">${escapeXml(truncateClean(cardData.dispatch.author, 20))}</text>
  <text x="479" y="451" class="mono-tabular" font-size="11.5" font-weight="700" fill="#8C6B2C">${escapeXml(truncateClean(cardData.position.sourceLabel, 22))}</text>

  <!-- Right Column: Hydrographic Mini Track Card -->
  <rect x="704" y="126" width="456" height="364" rx="16" fill="#FAFBF4" stroke="#D4D7C5" stroke-width="1.2" />
  <rect x="${trackOffsetX}" y="${trackOffsetY}" width="${trackW}" height="${trackH}" rx="12" fill="#E3F0F0" stroke="#CBE3E6" stroke-width="1.2" />

  <!-- Subtle Hydrographic Chart Gridlines -->
  <g stroke="#A5CED4" stroke-width="0.9" stroke-dasharray="3 4" opacity="0.75">
    <line x1="${trackOffsetX}" y1="${trackOffsetY + 56}" x2="${trackOffsetX + trackW}" y2="${trackOffsetY + 56}" />
    <line x1="${trackOffsetX}" y1="${trackOffsetY + 113}" x2="${trackOffsetX + trackW}" y2="${trackOffsetY + 113}" />
    <line x1="${trackOffsetX}" y1="${trackOffsetY + 170}" x2="${trackOffsetX + trackW}" y2="${trackOffsetY + 170}" />
    <line x1="${trackOffsetX + 110}" y1="${trackOffsetY}" x2="${trackOffsetX + 110}" y2="${trackOffsetY + trackH}" />
    <line x1="${trackOffsetX + 220}" y1="${trackOffsetY}" x2="${trackOffsetX + 220}" y2="${trackOffsetY + trackH}" />
    <line x1="${trackOffsetX + 330}" y1="${trackOffsetY}" x2="${trackOffsetX + 330}" y2="${trackOffsetY + trackH}" />
  </g>

  <!-- Track Plotter Header Chip inside Chart -->
  <text x="${trackOffsetX + 14}" y="${trackOffsetY + 20}" class="mono-tabular" font-size="10" font-weight="700" letter-spacing="1.4" fill="#1B576E">HYDROGRAPHIC ROUTE TRACK</text>
  <text x="${trackOffsetX + trackW - 14}" y="${trackOffsetY + 20}" text-anchor="end" class="mono-tabular" font-size="10" font-weight="700" fill="#53717F">${escapeXml(cardData.miniTrack.totalRouteNM.toLocaleString('en-US'))} NM</text>

  <!-- Planned & Actual Vector Tracks -->
  <g>
    ${plannedPathsSvg}
    ${actualPathsSvg}
    ${originCircle}
    ${destCircle}
    ${nextPortCircle}
    ${currentBeacon}
  </g>

  <!-- Route Endpoint Captions -->
  <text x="${trackOffsetX + 12}" y="${trackOffsetY + trackH - 10}" class="mono-tabular" font-size="10" font-weight="700" fill="#09384E">${escapeXml(truncateClean(cardData.miniTrack.originLabel, 18).toUpperCase())}</text>
  <text x="${trackOffsetX + trackW - 12}" y="${trackOffsetY + trackH - 10}" text-anchor="end" class="mono-tabular" font-size="10" font-weight="700" fill="#8C6B2C">${escapeXml(truncateClean(cardData.miniTrack.destinationLabel, 18).toUpperCase())}</text>

  <!-- Next Port & Live ETA Inset -->
  <rect x="716" y="388" width="432" height="86" rx="12" fill="#F2F4E7" stroke="#D4D7C5" stroke-width="1" />
  <text x="732" y="410" class="mono-tabular" font-size="10" font-weight="700" letter-spacing="1.4" fill="#8C6B2C">NEXT PORT &amp; PASSAGE ETA</text>
  <text x="732" y="435" font-family="'Public Sans', system-ui, sans-serif" font-size="17" font-weight="700" fill="#09384E">${escapeXml(truncateClean(cardData.nextPort.name, 30))}</text>
  <text x="732" y="458" class="mono-tabular" font-size="12" font-weight="700" fill="#1B576E">${escapeXml(distText)} REMAINING  •  ETA ${escapeXml(cardData.nextPort.etaLabel.toUpperCase())}</text>

  <!-- Pelagic Navy Bottom Telemetry Strip -->
  <rect x="0" y="514" width="1200" height="116" fill="#09384E" />
  <line x1="0" y1="514" x2="1200" y2="514" stroke="#C39F58" stroke-width="1.5" />

  <text x="44" y="544" class="mono-tabular" font-size="10.5" font-weight="700" letter-spacing="1.6" fill="#C39F58">LIVE POSITION</text>
  <text x="44" y="576" class="mono-tabular" font-size="18" font-weight="700" fill="#FAFBF4">${escapeXml(cardData.position.formattedCoords)}</text>
  <text x="44" y="601" class="mono-tabular" font-size="11" fill="#A5CED4">${escapeXml(formatUtcTimestampCompact(cardData.position.recordedAtIso))}</text>

  <line x1="378" y1="532" x2="378" y2="608" stroke="#1B576E" stroke-width="1" />
  <text x="404" y="544" class="mono-tabular" font-size="10.5" font-weight="700" letter-spacing="1.6" fill="#C39F58">SOG / COG</text>
  <text x="404" y="576" class="mono-tabular" font-size="18" font-weight="700" fill="#FAFBF4">${escapeXml(sogText)}  •  ${escapeXml(cogText)}</text>
  <text x="404" y="601" class="mono-tabular" font-size="11" fill="#A5CED4">${escapeXml(cardData.position.isLiveFix ? 'LIVE SATELLITE / GPS FIX' : 'PRE-DEPARTURE BASELINE')}</text>

  <line x1="724" y1="532" x2="724" y2="608" stroke="#1B576E" stroke-width="1" />
  <text x="750" y="544" class="mono-tabular" font-size="10.5" font-weight="700" letter-spacing="1.6" fill="#C39F58">FAMILY &amp; CREW TRACKER</text>
  <text x="750" y="576" class="mono-tabular" font-size="17" font-weight="700" fill="#FAFBF4">MOVE THE BLUE DOT</text>
  <text x="750" y="601" class="mono-tabular" font-size="11" fill="#A5CED4">sur-la-mer-teal.vercel.app/logbook</text>
</svg>`;
}

/**
 * Clean, emoji-free plain-text dispatch summary for WhatsApp, SMS, and Starlink sharing.
 */
export function formatPassageDispatchTextSummary(
  cardData: PassageDispatchCardData,
  shareUrl: string
): string {
  const sogPart =
    cardData.position.sogKts !== null
      ? `${cardData.position.sogKts.toFixed(1)} kts`
      : 'Standing By';
  const cogPart =
    cardData.position.cogDeg !== null
      ? `${String(cardData.position.cogDeg).padStart(3, '0')} deg`
      : 'N/A';
  const distPart =
    cardData.nextPort.distanceRemainingNM !== null
      ? `${cardData.nextPort.distanceRemainingNM.toLocaleString('en-US')} NM`
      : `${cardData.miniTrack.totalRouteNM.toLocaleString('en-US')} NM`;

  const lines = [
    `${cardData.vesselName.toUpperCase()} — PASSAGE DISPATCH`,
    `Voyage: ${cardData.voyageTitle}`,
    `Status: ${cardData.position.vesselStatusLabel} | Source: ${cardData.position.sourceLabel}`,
    `Position: ${cardData.position.formattedCoords} (${cardData.position.locationLabel})`,
    `Speed / Course: ${sogPart} | COG ${cogPart}`,
    `Next Port: ${cardData.nextPort.name} (${distPart} | ETA: ${cardData.nextPort.etaLabel})`,
    `Weather Window: [${cardData.weather.rating}] ${cardData.weather.detail}`,
    `Latest Log (${cardData.dispatch.logNumber} — ${cardData.dispatch.formattedDate}): ${cardData.dispatch.headline}`,
    cardData.dispatch.excerpt,
    `Live Tracker & Logbook: ${shareUrl}`,
  ];

  return lines.join('\n');
}
