import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  Polygon,
} from 'geojson';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import {
  getBasinHazardHeat,
  getBasinWindVector,
  getHazardStatusLabel,
  MULTI_BASIN_CURRENTS,
  MULTI_BASIN_HAZARD_ZONES,
  type HazardStatusInfo,
} from '@/lib/climatology-field';
import {
  computeBearingDeg,
  densifyGreatCircleCoords,
  toAntimeridianSafeGeometry,
} from '@/lib/globe-geojson';
import { parseUtcIsoDate } from '@/lib/layover-engine';
import { evaluateSeasonalGates } from '@/lib/transit-constraints';
import type { CorridorEdge, VoyageScenario } from '@/types/routing';
import type {
  GeoBounds,
  OceanCurrentRibbon,
  StormZoneDefinition,
} from '@/types/voyage';

const DEG2RAD = Math.PI / 180;

export const MONTH_FULL_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_SHORT_NAMES = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

/** Key northern canal, lock & sea-ice reference corridors always tracked in seasonal gate overlays. */
export const KEY_SEASONAL_GATE_EDGE_IDS = [
  'montreal-to-kingston-seaway',
  'catskill-to-oswego-erie-oswego',
  'welland-to-chicago',
  'cabot-to-tadoussac',
  'halifax-to-cabot-strait',
  'azores-to-halifax-direct',
] as const;

export interface CurrentArrowFeatureProperties {
  kind: 'ribbon' | 'arrow';
  name: string;
  speedKts: number;
  directionLabel: string;
}

export interface WindVectorFeatureProperties {
  kind: 'shaft' | 'head';
  uEast: number;
  vNorth: number;
  speedIndex: number;
  directionLabel: string;
  monthNum: number;
}

export interface SeasonalHazardFeatureProperties {
  name: string;
  cleanLabel: string;
  basin: string;
  category: HazardStatusInfo['category'];
  severity: HazardStatusInfo['severity'];
  heat: number;
  statusLabel: string;
  isDangerous: boolean;
}

export interface SeasonalGateFeatureProperties {
  edgeId: string;
  name: string;
  verdict: 'BLOCKED' | 'CAUTION' | 'PASS';
  gateSummary: string;
  isActiveEdge: boolean;
  year: number;
  monthNum: number;
}

export interface ClimatologySummaryBadge {
  id: string;
  label: string;
  status: 'open' | 'caution' | 'closed' | 'active' | 'clear';
  detail: string;
  iconKind: 'hurricane' | 'ice' | 'locks' | 'wind';
}

export interface MonthClimatologyBrief {
  monthNum: number;
  monthLabel: string;
  monthShort: string;
  ariaValueText: string;
  activeHazardsCount: number;
  seawayOpen: boolean;
  seawayStatus: 'open' | 'caution' | 'closed';
  erieOpen: boolean;
  erieStatus: 'open' | 'caution' | 'closed';
  hurricaneActive: boolean;
  hurricaneSeverity: 'high' | 'moderate' | 'clear';
  summaryBadges: ClimatologySummaryBadge[];
}

const UNICODE_EMOJI_PATTERN =
  /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]+/gu;

/**
 * Strips leading or embedded Unicode emoji symbols so zero raw emojis ever reach
 * chartroom UI labels, tooltips, or MapLibre popups.
 */
export function stripEmojiPrefix(label: string): string {
  if (!label) return '';
  return label.replace(UNICODE_EMOJI_PATTERN, '').replace(/\s+/g, ' ').trim();
}

function normalizeMonthInt(monthNum: number): number {
  if (!Number.isFinite(monthNum)) return 1;
  const wrapped = ((((Math.round(monthNum) - 1) % 12) + 12) % 12) + 1;
  return Math.max(1, Math.min(12, wrapped));
}

function clampLat(lat: number): number {
  return Math.max(-80, Math.min(80, lat));
}

function normalizeLon(lon: number): number {
  if (!Number.isFinite(lon)) return 0;
  let wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  if (Object.is(wrapped, -0)) wrapped = 0;
  return wrapped;
}

/**
 * Converts a compass bearing (0..360 deg, clockwise from North) into a 16-point cardinal label.
 */
export function bearingToCompassLabel(bearingDeg: number): string {
  const dirs = [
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
  const safe = Number.isFinite(bearingDeg) ? ((bearingDeg % 360) + 360) % 360 : 0;
  const idx = Math.round(safe / 22.5) % 16;
  return dirs[idx];
}

/**
 * Resolves the target calendar year for seasonal gate evaluation from either a numeric year
 * or a voyage startDateIso string (e.g. '2027-04-15' -> 2027).
 */
export function resolveOverlayYear(yearOrStartDateIso?: number | string): number {
  if (typeof yearOrStartDateIso === 'number' && Number.isFinite(yearOrStartDateIso)) {
    const truncated = Math.trunc(yearOrStartDateIso);
    if (truncated >= 1900 && truncated <= 2200) {
      return truncated;
    }
    return 2027;
  }
  if (typeof yearOrStartDateIso === 'string') {
    const trimmed = yearOrStartDateIso.trim();
    if (trimmed.length > 0) {
      const isoPrefix = /^([+-]?\d{4,6})-\d{2}-\d{2}(?:$|[T\s])/.exec(trimmed);
      const parsedYear = isoPrefix
        ? Number(isoPrefix[1])
        : parseUtcIsoDate(trimmed).getUTCFullYear();
      if (Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= 2200) {
        return parsedYear;
      }
    }
  }
  return 2027;
}

/**
 * Constructs a 3-point chevron arrowhead [leftWing, tip, rightWing] oriented along `bearingDeg`
 * (clockwise from North) centered at [tipLon, tipLat].
 */
function buildChevronCoords(
  tipLon: number,
  tipLat: number,
  bearingDeg: number,
  wingLengthDeg: number,
  halfSpreadDeg = 32
): [number, number][] {
  const cosLat = Math.max(0.25, Math.cos(tipLat * DEG2RAD));
  const backLeftRad = ((bearingDeg + 180 - halfSpreadDeg) % 360) * DEG2RAD;
  const backRightRad = ((bearingDeg + 180 + halfSpreadDeg) % 360) * DEG2RAD;

  const leftLon = normalizeLon(tipLon + (Math.sin(backLeftRad) * wingLengthDeg) / cosLat);
  const leftLat = clampLat(tipLat + Math.cos(backLeftRad) * wingLengthDeg);

  const rightLon = normalizeLon(tipLon + (Math.sin(backRightRad) * wingLengthDeg) / cosLat);
  const rightLat = clampLat(tipLat + Math.cos(backRightRad) * wingLengthDeg);

  return [
    [Number(leftLon.toFixed(4)), Number(leftLat.toFixed(4))],
    [Number(normalizeLon(tipLon).toFixed(4)), Number(clampLat(tipLat).toFixed(4))],
    [Number(rightLon.toFixed(4)), Number(rightLat.toFixed(4))],
  ];
}

/**
 * Builds densified ocean & river current conveyor ribbons PLUS pure-GeoJSON oriented
 * chevron arrowheads spaced every ~3.5° using `computeBearingDeg`.
 * Requires zero MapLibre sprite/glyph images — renders identically in 2D, 3D, offline, and SVG.
 */
export function buildCurrentArrowsGeoJSON(
  currents: OceanCurrentRibbon[] = MULTI_BASIN_CURRENTS
): FeatureCollection<LineString | MultiLineString, CurrentArrowFeatureProperties> {
  const features: Feature<LineString | MultiLineString, CurrentArrowFeatureProperties>[] = [];
  const spacingDeg = 3.5;

  for (const curr of currents) {
    const cleanName = stripEmojiPrefix(curr.name);
    const finitePoints = curr.points.filter(
      ([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat)
    );
    if (finitePoints.length < 2) continue;

    const densified = densifyGreatCircleCoords(finitePoints, 1.8);
    const first = densified[0];
    const last = densified[densified.length - 1];
    const overallBearing = computeBearingDeg(first[0], first[1], last[0], last[1]);
    const overallDir = bearingToCompassLabel(overallBearing);

    // 1. Continuous ribbon feature
    features.push({
      type: 'Feature',
      properties: {
        kind: 'ribbon',
        name: cleanName,
        speedKts: curr.speedKts,
        directionLabel: overallDir,
      },
      geometry: toAntimeridianSafeGeometry(densified),
    });

    // 2. Oriented chevron arrowheads spaced every ~3.5 degrees
    const wingLen = Math.max(0.42, Math.min(0.68, 0.38 + curr.speedKts * 0.08));
    let accumDeg = spacingDeg * 0.45;
    let arrowsEmitted = 0;

    for (let i = 0; i < densified.length - 1; i++) {
      const [lon1, lat1] = densified[i];
      const [lon2, lat2] = densified[i + 1];
      let dLon = lon2 - lon1;
      if (dLon > 180) dLon -= 360;
      if (dLon < -180) dLon += 360;
      const dLat = lat2 - lat1;
      const segDist = Math.hypot(dLon, dLat);
      if (segDist < 1e-4) continue;

      accumDeg += segDist;
      if (accumDeg >= spacingDeg) {
        accumDeg = 0;
        const midLon = normalizeLon(lon1 + dLon * 0.5);
        const midLat = clampLat(lat1 + dLat * 0.5);
        const segBearing = computeBearingDeg(lon1, lat1, lon2, lat2);
        const chevron = buildChevronCoords(midLon, midLat, segBearing, wingLen);
        features.push({
          type: 'Feature',
          properties: {
            kind: 'arrow',
            name: cleanName,
            speedKts: curr.speedKts,
            directionLabel: bearingToCompassLabel(segBearing),
          },
          geometry: toAntimeridianSafeGeometry(chevron),
        });
        arrowsEmitted += 1;
      }
    }

    // Guarantee at least one arrowhead even on short river/canal current ribbons
    if (arrowsEmitted === 0) {
      const midIdx = Math.floor(densified.length / 2);
      const prevIdx = Math.max(0, midIdx - 1);
      const nextIdx = Math.min(densified.length - 1, midIdx + 1);
      const tip = densified[midIdx];
      const segBearing = computeBearingDeg(
        densified[prevIdx][0],
        densified[prevIdx][1],
        densified[nextIdx][0],
        densified[nextIdx][1]
      );
      const chevron = buildChevronCoords(tip[0], tip[1], segBearing, wingLen);
      features.push({
        type: 'Feature',
        properties: {
          kind: 'arrow',
          name: cleanName,
          speedKts: curr.speedKts,
          directionLabel: bearingToCompassLabel(segBearing),
        },
        geometry: toAntimeridianSafeGeometry(chevron),
      });
    }
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Samples a geographic wind-vector grid (shafts + chevron arrowheads) from `getBasinWindVector`
 * across `bounds` for static rendering, `prefers-reduced-motion`, and SVG fallback parity.
 */
export function buildWindVectorGridGeoJSON(
  bounds: GeoBounds,
  monthNum: number,
  density = 7
): FeatureCollection<LineString, WindVectorFeatureProperties> {
  const m = normalizeMonthInt(monthNum);
  const clampedDensity = Math.max(3, Math.min(14, Math.round(Number.isFinite(density) ? density : 7)));

  const rawLonMin = Number.isFinite(bounds.lonMin) ? bounds.lonMin : -125;
  const rawLonMax = Number.isFinite(bounds.lonMax) ? bounds.lonMax : 20;
  const latMin = Math.max(-72, Math.min(72, Number.isFinite(bounds.latMin) ? bounds.latMin : 5));
  const latMax = Math.max(-72, Math.min(72, Number.isFinite(bounds.latMax) ? bounds.latMax : 55));

  let loLon: number;
  let hiLon: number;
  if (rawLonMax > 180) {
    // Already unwrapped Pacific / antimeridian bounds (e.g., 174..244)
    const unwrappedMin = rawLonMin < 0 ? rawLonMin + 360 : rawLonMin;
    loLon = Math.max(0, Math.min(360, unwrappedMin));
    hiLon = Math.max(loLon, Math.min(360, rawLonMax));
  } else if (rawLonMin > rawLonMax) {
    // Inverted dateline-crossing bounds (e.g., lonMin: 170, lonMax: -115 -> 170..245)
    loLon = Math.max(-180, Math.min(180, rawLonMin));
    hiLon = Math.min(540, rawLonMax + 360);
  } else {
    const clampedMin = Math.max(-178, Math.min(178, rawLonMin));
    const clampedMax = Math.max(-178, Math.min(178, rawLonMax));
    loLon = Math.min(clampedMin, clampedMax);
    hiLon = Math.max(clampedMin, clampedMax);
  }

  const loLat = Math.min(latMin, latMax);
  const hiLat = Math.max(latMin, latMax);

  const lonSpan = Math.max(4, Math.min(356, hiLon - loLon));
  const latSpan = Math.max(4, hiLat - loLat);

  const cols =
    lonSpan >= latSpan
      ? clampedDensity
      : Math.max(3, Math.round((lonSpan / latSpan) * clampedDensity));
  const rows =
    latSpan > lonSpan
      ? clampedDensity
      : Math.max(3, Math.round((latSpan / lonSpan) * clampedDensity));

  const stepLon = lonSpan / (cols + 1);
  const stepLat = latSpan / (rows + 1);
  const baseShaftLen = Math.max(0.7, Math.min(3.4, Math.min(stepLon, stepLat) * 0.42));

  const features: Feature<LineString, WindVectorFeatureProperties>[] = [];

  for (let r = 1; r <= rows; r++) {
    const lat = clampLat(loLat + r * stepLat);
    const cosLat = Math.max(0.3, Math.cos(lat * DEG2RAD));

    for (let c = 1; c <= cols; c++) {
      const lon = normalizeLon(loLon + c * stepLon);
      const { uEast, vNorth } = getBasinWindVector(lon, lat, m);
      const mag = Math.hypot(uEast, vNorth);
      if (!Number.isFinite(mag) || mag < 0.02) continue;

      const scale = baseShaftLen * Math.max(0.55, Math.min(1.45, mag * 1.45));
      const dLon = ((uEast / mag) * scale) / cosLat;
      const dLat = (vNorth / mag) * scale;

      const endLon = Math.max(-179.5, Math.min(179.5, lon + dLon));
      const endLat = clampLat(lat + dLat);

      // Guard against antimeridian clamping inverting a wind shaft (e.g. lon === -180 with dLon < 0 -> endLon = -179.5 > lon)
      if ((dLon < 0 && endLon >= lon) || (dLon > 0 && endLon <= lon)) {
        continue;
      }

      const bearingDeg = computeBearingDeg(lon, lat, endLon, endLat);
      const directionLabel = bearingToCompassLabel(bearingDeg);

      const commonProps = {
        uEast: Number(uEast.toFixed(3)),
        vNorth: Number(vNorth.toFixed(3)),
        speedIndex: Number(mag.toFixed(3)),
        directionLabel,
        monthNum: m,
      };

      // Wind shaft
      features.push({
        type: 'Feature',
        properties: {
          kind: 'shaft',
          ...commonProps,
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [Number(lon.toFixed(4)), Number(lat.toFixed(4))],
            [Number(endLon.toFixed(4)), Number(endLat.toFixed(4))],
          ],
        },
      });

      // Wind arrowhead chevron
      const headLen = Math.max(0.28, Math.min(1.05, scale * 0.36));
      const chevron = buildChevronCoords(endLon, endLat, bearingDeg, headLen, 34);
      // Avoid antimeridian line jumps inside a single LineString head
      if (
        Math.abs(chevron[0][0] - chevron[1][0]) < 15 &&
        Math.abs(chevron[2][0] - chevron[1][0]) < 15
      ) {
        features.push({
          type: 'Feature',
          properties: {
            kind: 'head',
            ...commonProps,
          },
          geometry: {
            type: 'LineString',
            coordinates: chevron,
          },
        });
      }
    }
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

function createHazardEllipseRing(
  centerLon: number,
  centerLat: number,
  radiusLonDeg: number,
  segments = 48
): [number, number][] {
  const radiusLatDeg = radiusLonDeg * 0.56;
  const ring: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const lon = Math.max(-179.5, Math.min(179.5, centerLon + Math.cos(theta) * radiusLonDeg));
    const lat = clampLat(centerLat + Math.sin(theta) * radiusLatDeg);
    ring.push([Number(lon.toFixed(3)), Number(lat.toFixed(3))]);
  }
  return ring;
}

/**
 * Builds multi-basin seasonal hazard polygons (tropical cyclones, sea ice, Seaway lock closures,
 * Cape Hatteras & Great Lakes gales) with emoji-free labels and structured severity/category tags.
 */
export function buildSeasonalHazardsGeoJSON(
  monthNum: number,
  zones: StormZoneDefinition[] = MULTI_BASIN_HAZARD_ZONES
): FeatureCollection<Polygon, SeasonalHazardFeatureProperties> {
  const m = normalizeMonthInt(monthNum);
  const features: Feature<Polygon, SeasonalHazardFeatureProperties>[] = [];

  for (const zone of zones) {
    if (
      !Number.isFinite(zone.lon) ||
      !Number.isFinite(zone.lat) ||
      !Number.isFinite(zone.radiusLon) ||
      zone.radiusLon <= 0
    ) {
      continue;
    }

    const heat = getBasinHazardHeat(m, zone.basin);
    const status = getHazardStatusLabel(zone.basin, heat, m);
    const cleanLabel = stripEmojiPrefix(zone.label || zone.name);
    const cleanName = stripEmojiPrefix(zone.name);

    features.push({
      type: 'Feature',
      properties: {
        name: cleanName,
        cleanLabel,
        basin: zone.basin,
        category: status.category,
        severity: status.severity,
        heat: Number(heat.toFixed(3)),
        statusLabel: status.statusLabel,
        isDangerous: status.severity !== 'clear',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [createHazardEllipseRing(zone.lon, zone.lat, zone.radiusLon)],
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Evaluates exact 4-gate seasonal schedules (`evaluateSeasonalGates`) across active scenario edges
 * plus key northern canal/lock/ice gates for mid-month of `monthNum` in the resolved voyage year.
 */
export function buildSeasonalGateCorridorsGeoJSON(
  edges: CorridorEdge[],
  monthNum: number,
  yearOrStartDateIso?: number | string
): FeatureCollection<LineString | MultiLineString, SeasonalGateFeatureProperties> {
  const m = normalizeMonthInt(monthNum);
  const resolvedYear = resolveOverlayYear(yearOrStartDateIso);
  const midMonthDate = new Date(Date.UTC(resolvedYear, m - 1, 15, 0, 0, 0));

  const activeEdgeIds = new Set(edges.map((e) => e.id));
  const combinedEdges = new Map<string, CorridorEdge>();

  for (const edge of edges) {
    combinedEdges.set(edge.id, edge);
  }
  for (const keyId of KEY_SEASONAL_GATE_EDGE_IDS) {
    if (!combinedEdges.has(keyId)) {
      const refEdge = CORRIDOR_EDGE_MAP.get(keyId);
      if (refEdge) {
        combinedEdges.set(keyId, refEdge);
      }
    }
  }

  const features: Feature<LineString | MultiLineString, SeasonalGateFeatureProperties>[] = [];

  for (const edge of combinedEdges.values()) {
    const gates = edge.constraints.seasonalGates ?? [];
    if (gates.length === 0 || edge.waypoints.length < 2) continue;

    const finiteWaypoints = edge.waypoints.filter(
      ([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat)
    );
    if (finiteWaypoints.length < 2) continue;

    const findings = evaluateSeasonalGates(gates, midMonthDate, midMonthDate);
    let verdict: 'BLOCKED' | 'CAUTION' | 'PASS' = 'PASS';
    if (findings.some((f) => f.severity === 'BLOCKED')) {
      verdict = 'BLOCKED';
    } else if (findings.some((f) => f.severity === 'CAUTION')) {
      verdict = 'CAUTION';
    }

    const gateSummary =
      findings.length > 0
        ? stripEmojiPrefix(
            findings
              .map((f) => f.message)
              .slice(0, 2)
              .join(' ')
          )
        : 'Seasonal gates open for transit';

    const densified = densifyGreatCircleCoords(finiteWaypoints, 2.0);

    features.push({
      type: 'Feature',
      properties: {
        edgeId: edge.id,
        name: stripEmojiPrefix(edge.name),
        verdict,
        gateSummary,
        isActiveEdge: activeEdgeIds.has(edge.id),
        year: resolvedYear,
        monthNum: m,
      },
      geometry: toAntimeridianSafeGeometry(densified),
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

function evaluateSingleCorridorGateStatus(
  edgeId: string,
  midMonthDate: Date
): { open: boolean; status: 'open' | 'caution' | 'closed'; detail: string } {
  const edge = CORRIDOR_EDGE_MAP.get(edgeId);
  if (!edge) {
    return { open: true, status: 'open', detail: 'Open' };
  }
  const findings = evaluateSeasonalGates(
    edge.constraints.seasonalGates ?? [],
    midMonthDate,
    midMonthDate
  );
  if (findings.some((f) => f.severity === 'BLOCKED')) {
    return {
      open: false,
      status: 'closed',
      detail: 'Closed',
    };
  }
  if (findings.some((f) => f.severity === 'CAUTION')) {
    return {
      open: true,
      status: 'caution',
      detail: 'Shoulder',
    };
  }
  return {
    open: true,
    status: 'open',
    detail: 'Open',
  };
}

/**
 * Summarizes month-level climatology & lock/ice/hurricane status for the scrubber telemetry deck
 * using structured `iconKind` identifiers and zero raw Unicode emojis.
 */
export function getMonthClimatologyBrief(
  monthNum: number,
  activeScenario: VoyageScenario,
  yearOrStartDateIso?: number | string
): MonthClimatologyBrief {
  const m = normalizeMonthInt(monthNum);
  const resolvedYear = resolveOverlayYear(
    yearOrStartDateIso ?? activeScenario.defaultStartDateIso
  );
  const midMonthDate = new Date(Date.UTC(resolvedYear, m - 1, 15, 0, 0, 0));

  const monthLabel = MONTH_FULL_NAMES[m - 1];
  const monthShort = MONTH_SHORT_NAMES[m - 1];

  const seaway = evaluateSingleCorridorGateStatus(
    'montreal-to-kingston-seaway',
    midMonthDate
  );
  const erie = evaluateSingleCorridorGateStatus(
    'catskill-to-oswego-erie-oswego',
    midMonthDate
  );

  const hurricaneHeat = Math.max(
    getBasinHazardHeat(m, 'atlantic'),
    getBasinHazardHeat(m, 'caribbean'),
    getBasinHazardHeat(m, 'gulf_of_mexico'),
    getBasinHazardHeat(m, 'east_pacific')
  );
  const hurricaneSeverity: 'high' | 'moderate' | 'clear' =
    hurricaneHeat >= 0.65 ? 'high' : hurricaneHeat >= 0.35 ? 'moderate' : 'clear';
  const hurricaneActive = hurricaneSeverity !== 'clear';

  const seaIceHeat = Math.max(
    getBasinHazardHeat(m, 'st_lawrence_estuary'),
    getBasinHazardHeat(m, 'north_atlantic')
  );
  const seaIceStatus: 'closed' | 'caution' | 'clear' =
    seaIceHeat >= 0.65 ? 'closed' : seaIceHeat >= 0.35 ? 'caution' : 'clear';

  const activeHazardsCount = MULTI_BASIN_HAZARD_ZONES.reduce((acc, zone) => {
    const heat = getBasinHazardHeat(m, zone.basin);
    const status = getHazardStatusLabel(zone.basin, heat, m);
    return acc + (status.severity !== 'clear' ? 1 : 0);
  }, 0);

  const summaryBadges: ClimatologySummaryBadge[] = [
    {
      id: 'seaway',
      label: 'Seaway',
      status: seaway.status,
      detail: seaway.detail,
      iconKind: 'locks',
    },
    {
      id: 'erie-oswego',
      label: 'Erie–Oswego',
      status: erie.status,
      detail: erie.detail,
      iconKind: 'locks',
    },
    {
      id: 'hurricanes',
      label: 'Hurricanes',
      status:
        hurricaneSeverity === 'high'
          ? 'active'
          : hurricaneSeverity === 'moderate'
            ? 'caution'
            : 'clear',
      detail:
        hurricaneSeverity === 'high'
          ? 'Peak'
          : hurricaneSeverity === 'moderate'
            ? 'Shoulder'
            : 'Clear',
      iconKind: 'hurricane',
    },
    {
      id: 'sea-ice',
      label: 'N. Ice',
      status: seaIceStatus,
      detail:
        seaIceStatus === 'closed'
          ? 'Pack Ice'
          : seaIceStatus === 'caution'
            ? 'Fog / Bergs'
            : 'Ice-Free',
      iconKind: 'ice',
    },
  ];

  let headlineCondition = 'Prime Multi-Basin Window';
  if (hurricaneSeverity === 'high') {
    headlineCondition = 'Peak Hurricane Window';
  } else if (!seaway.open && seaIceStatus === 'closed') {
    headlineCondition = 'Winter Sea Ice & Locks Closed';
  } else if (!seaway.open || !erie.open) {
    headlineCondition = 'Northern Canal Locks Closed';
  } else if (seaIceStatus === 'caution') {
    headlineCondition = 'Spring Iceberg & Fog Shoulder';
  } else if (hurricaneSeverity === 'moderate') {
    headlineCondition = 'Tropical Shoulder & Open Locks';
  }

  return {
    monthNum: m,
    monthLabel,
    monthShort,
    ariaValueText: `${monthLabel} — ${headlineCondition}`,
    activeHazardsCount,
    seawayOpen: seaway.open,
    seawayStatus: seaway.status,
    erieOpen: erie.open,
    erieStatus: erie.status,
    hurricaneActive,
    hurricaneSeverity,
    summaryBadges,
  };
}
