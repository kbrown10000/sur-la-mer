import { NETWORK_PORT_DOSSIER_MAP } from '@/data/network/port-dossiers';
import { getLegAnchorageCatalog } from '@/lib/route-builder';
import { calculateDistanceNM, calculateBearing } from '@/lib/voyage-math';
import {
  ApproachLeg,
  ApproachWaypoint,
  PortApproachPlan,
} from '@/types/pilotage';
import { Anchorage, CanonicalPortSlug } from '@/types/ports';
import type { CustomRouteSummary, PlannerAnchorage } from '@/types/planner';
import type {
  CorridorEdge,
  LayoverBlock,
  NavNode,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';
import type { VoyageBudgetSummary } from '@/types/budget';
import type { VoyageRegulatoryLedger } from '@/lib/regulatory-ledger';

export { type ApproachLeg };

export const MANDATORY_GPX_DISCLAIMER =
  'Planning reference waypoints only — verify every waypoint, depth, and active Notice to Mariners against official ENC/Navionics before navigating.';

/**
 * Formats coordinates in Degrees and Decimal Minutes (DDM).
 * Lat: DD°MM.mm'N/S (or DD°MM.mmm'N/S depending on precision)
 * Lon: DDD°MM.mm'E/W (or DDD°MM.mmm'E/W depending on precision)
 * Default precision is 2 decimals (e.g. 22°52.80'N, 109°54.60'W).
 */
export function formatDDM(
  lat: number,
  lon: number,
  precision: number = 2
): string {
  const formatComponent = (
    val: number,
    posHemi: string,
    negHemi: string,
    degDigits: number
  ) => {
    const hemi = val >= 0 ? posHemi : negHemi;
    const abs = Math.abs(val);
    let deg = Math.floor(abs);
    let min = (abs - deg) * 60;

    // Handle floating-point rounding boundary at 60.00
    const factor = Math.pow(10, precision);
    if (Math.round(min * factor) / factor >= 60) {
      deg += 1;
      min = 0;
    }

    const degStr = String(deg).padStart(degDigits, '0');
    const minFixed = min.toFixed(precision);
    const minParts = minFixed.split('.');
    const minIntPadded = minParts[0].padStart(2, '0');
    const minPadded = minParts.length > 1 ? `${minIntPadded}.${minParts[1]}` : minIntPadded;

    return `${degStr}°${minPadded}'${hemi}`;
  };

  const latStr = formatComponent(lat, 'N', 'S', 2);
  const lonStr = formatComponent(lon, 'E', 'W', 3);

  return `${latStr}, ${lonStr}`;
}

/**
 * Escapes special XML characters to ensure valid GPX document generation.
 */
export function escapeXml(value: string): string {
  if (!value) return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Computes great-circle distance (NM) and true initial bearing (000°T–359°T)
 * between sequential approach waypoints, and calculates monotonic cumulative NM.
 */
export function computeApproachLegs(
  waypoints: ApproachWaypoint[]
): ApproachLeg[] {
  if (!waypoints || waypoints.length < 2) {
    return [];
  }

  let cumulative = 0;
  const legs: ApproachLeg[] = [];

  for (let i = 0; i < waypoints.length - 1; i++) {
    const from = waypoints[i];
    const to = waypoints[i + 1];
    const dist = calculateDistanceNM(from.lat, from.lon, to.lat, to.lon);
    const bearing = calculateBearing(from.lat, from.lon, to.lat, to.lon);
    cumulative += dist;

    legs.push({
      from,
      to,
      distanceNm: Math.round(dist * 100) / 100,
      bearingDeg: ((Math.round(bearing) % 360) + 360) % 360,
      cumulativeNm: Math.round(cumulative * 100) / 100,
    });
  }

  return legs;
}

/**
 * Dynamically partitions a port's anchorage list based on Haversine distance
 * from the active approach's chartCenter.
 * Anchorages <= maxRadiusNm (default 30 NM) are marked local, while distant
 * anchorages are relegated to enRoute.
 */
export function partitionAnchoragesByRadius(
  anchorages: Anchorage[],
  centerLat: number,
  centerLon: number,
  maxRadiusNm = 30
): { local: Anchorage[]; enRoute: Anchorage[] } {
  const local: Anchorage[] = [];
  const enRoute: Anchorage[] = [];

  for (const anc of anchorages) {
    const dist = calculateDistanceNM(centerLat, centerLon, anc.lat, anc.lon);
    if (dist <= maxRadiusNm) {
      local.push(anc);
    } else {
      enRoute.push(anc);
    }
  }

  return { local, enRoute };
}

/**
 * Generates a closed GeoJSON ring ([lon, lat] order) representing a circular buffer
 * around a hazard coordinate at radiusNm.
 * First coordinate equals the last coordinate (length === steps + 1).
 */
export function buildHazardCirclePolygon(
  lat: number,
  lon: number,
  radiusNm: number,
  steps = 24
): [number, number][] {
  if (radiusNm <= 0 || steps < 3) {
    return [[lon, lat], [lon, lat]];
  }

  const R = 3440.065; // Earth radius in NM
  const dByR = radiusNm / R;
  const latRad = (lat * Math.PI) / 180;
  const lonRad = (lon * Math.PI) / 180;
  const coords: [number, number][] = [];

  for (let i = 0; i < steps; i++) {
    const brng = (i * 2 * Math.PI) / steps;
    const destLatRad = Math.asin(
      Math.sin(latRad) * Math.cos(dByR) +
        Math.cos(latRad) * Math.sin(dByR) * Math.cos(brng)
    );
    const destLonRad =
      lonRad +
      Math.atan2(
        Math.sin(brng) * Math.sin(dByR) * Math.cos(latRad),
        Math.cos(dByR) - Math.sin(latRad) * Math.sin(destLatRad)
      );

    const destLat = (destLatRad * 180) / Math.PI;
    const destLon = (((destLonRad * 180) / Math.PI + 540) % 360) - 180;

    coords.push([destLon, destLat]);
  }

  // Close ring
  coords.push([coords[0][0], coords[0][1]]);

  return coords;
}

export interface GenerateApproachGpxParams {
  portName: string;
  portSlug: CanonicalPortSlug;
  approach: PortApproachPlan;
  localAnchorages: Anchorage[];
  generatedAt?: Date;
}

/**
 * Generates a valid GPX 1.1 XML document complying with the Topografix GPX 1.1 schema.
 * Elements order: <metadata> -> <wpt> (all waypoints, local anchorages, hazards, bailouts)
 * -> <rte> (approach track) -> <extensions>.
 */
export function generateApproachGpx(params: {
  portName: string;
  portSlug: CanonicalPortSlug;
  approach: PortApproachPlan;
  localAnchorages: Anchorage[];
  generatedAt?: Date;
}): string {
  const { portName, portSlug, approach, localAnchorages, generatedAt } = params;
  const isoUtc = (generatedAt || new Date()).toISOString();

  const lines: string[] = [];

  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    '<gpx version="1.1" creator="Sur La Mer Nautical Workbench" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:surLaMer="https://surlamer.voyage/ns/gpx/1" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">'
  );

  // 1. Metadata
  lines.push('  <metadata>');
  lines.push(`    <name>${escapeXml(portName)} - ${escapeXml(approach.label)} Approach</name>`);
  lines.push(`    <desc>${escapeXml(MANDATORY_GPX_DISCLAIMER)}</desc>`);
  lines.push(`    <time>${isoUtc}</time>`);
  lines.push('  </metadata>');

  // 2. Waypoints: Approach Waypoints
  for (const wpt of approach.approachWaypoints) {
    lines.push(`  <wpt lat="${wpt.lat}" lon="${wpt.lon}">`);
    lines.push(`    <name>${escapeXml(wpt.name)}</name>`);
    lines.push(`    <desc>${escapeXml(wpt.notes || `${wpt.role} waypoint`)}</desc>`);
    lines.push('    <sym>Waypoint</sym>');
    lines.push('  </wpt>');
  }

  // Waypoints: Local Anchorages (filtered <= 30 NM)
  for (const anc of localAnchorages) {
    lines.push(`  <wpt lat="${anc.lat}" lon="${anc.lon}">`);
    lines.push(`    <name>${escapeXml(anc.name)}</name>`);
    lines.push(`    <desc>${escapeXml(anc.cruiserLore || anc.holding || anc.shelterQuality || 'Anchorage')}</desc>`);
    lines.push('    <sym>Anchorage</sym>');
    lines.push('  </wpt>');
  }

  // Waypoints: Hazards
  for (const h of approach.hazards) {
    lines.push(`  <wpt lat="${h.lat}" lon="${h.lon}">`);
    lines.push(`    <name>${escapeXml(h.title)}</name>`);
    lines.push(`    <desc>${escapeXml(`${h.severity.toUpperCase()}: ${h.detail} (${h.mitigation})`)}</desc>`);
    lines.push('    <sym>Danger</sym>');
    lines.push('  </wpt>');
  }

  // Waypoints: Bailout Harbors
  for (const b of approach.bailoutHarbors) {
    lines.push(`  <wpt lat="${b.lat}" lon="${b.lon}">`);
    lines.push(`    <name>${escapeXml(b.name)}</name>`);
    lines.push(`    <desc>${escapeXml(`Shelter: ${b.shelterFrom}. ${b.notes}`)}</desc>`);
    lines.push('    <sym>Harbor</sym>');
    lines.push('  </wpt>');
  }

  // 3. Route (<rte>)
  lines.push('  <rte>');
  lines.push(`    <name>${escapeXml(portName)} - ${escapeXml(approach.label)} Route</name>`);
  const approachDesc = approach.subtitle || `${approach.label} approach route`;
  lines.push(`    <desc>${escapeXml(approachDesc)}</desc>`);
  lines.push('    <number>1</number>');
  for (const wpt of approach.approachWaypoints) {
    lines.push(`    <rtept lat="${wpt.lat}" lon="${wpt.lon}">`);
    lines.push(`      <name>${escapeXml(wpt.name)}</name>`);
    lines.push(`      <desc>${escapeXml(wpt.notes || '')}</desc>`);
    lines.push('      <sym>Waypoint</sym>');
    lines.push('    </rtept>');
  }
  lines.push('  </rte>');

  // 4. Extensions (<extensions>)
  lines.push('  <extensions>');
  lines.push(`    <surLaMer:portSlug>${escapeXml(portSlug)}</surLaMer:portSlug>`);
  lines.push(`    <surLaMer:approachId>${escapeXml(approach.id)}</surLaMer:approachId>`);
  lines.push('  </extensions>');

  lines.push('</gpx>');

  return lines.join('\n');
}

/**
 * Returns sanitized GPX download filename:
 * sur-la-mer-${portSlug}-${approachId}-approach.gpx
 */
export function getApproachGpxFilename(
  portSlug: CanonicalPortSlug,
  approachId: string
): string {
  const sanitize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-');
  return `sur-la-mer-${sanitize(portSlug)}-${sanitize(approachId)}-approach.gpx`;
}

function getPlannerStopSymbol(stop: PlannerAnchorage): string {
  if (stop.kind === 'harbor') return 'Harbor';
  if (stop.kind === 'waypoint') return 'Waypoint';
  return 'Anchorage';
}

function buildPlannerStopDesc(
  stop: PlannerAnchorage,
  nightsAtAnchor: number
): string {
  const parts: string[] = [formatDDM(stop.lat, stop.lon)];
  if (stop.depthFt !== undefined) {
    parts.push(`Depth ~${stop.depthFt} ft`);
  }
  if (stop.shelterQuality) {
    parts.push(stop.shelterQuality);
  }
  if (stop.kind !== 'waypoint' && nightsAtAnchor > 0) {
    parts.push(`${nightsAtAnchor} night${nightsAtAnchor === 1 ? '' : 's'} at anchor`);
  }
  if (stop.subtitle) {
    parts.push(stop.subtitle);
  }
  return parts.join(' | ');
}

/**
 * Generates a valid Topografix GPX 1.1 XML document for a custom anchorage-to-anchorage
 * passage route. Preserves strict GPX 1.1 schema order:
 * <metadata> -> <wpt> -> <rte> -> <extensions>.
 */
export function generateCustomPassageGpx(params: {
  passageTitle: string;
  legNumber: number;
  planTitle: string;
  summary: CustomRouteSummary;
  generatedAt?: Date;
}): string {
  const { passageTitle, legNumber, planTitle, summary, generatedAt } = params;
  const effectiveDate =
    generatedAt && Number.isFinite(generatedAt.getTime())
      ? generatedAt
      : new Date();
  const isoUtc = effectiveDate.toISOString();
  const safePlanTitle = planTitle.trim() || `Leg ${legNumber} Custom Route`;

  const nightsLookup = new Map<string, number>();
  for (const entry of summary.schedule) {
    nightsLookup.set(entry.stop.id, entry.nightsAtAnchor);
  }

  const lines: string[] = [];

  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    '<gpx version="1.1" creator="Sur La Mer Nautical Workbench" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:surLaMer="https://surlamer.voyage/ns/gpx/1" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">'
  );

  // 1. Metadata
  lines.push('  <metadata>');
  lines.push(
    `    <name>${escapeXml(safePlanTitle)} — ${escapeXml(passageTitle)}</name>`
  );
  lines.push(`    <desc>${escapeXml(MANDATORY_GPX_DISCLAIMER)}</desc>`);
  lines.push(`    <time>${isoUtc}</time>`);
  lines.push('  </metadata>');

  // 2. Waypoints (<wpt>) for every selected stop
  for (const stop of summary.stops) {
    const nights = nightsLookup.get(stop.id) ?? 0;
    const desc = buildPlannerStopDesc(stop, nights);
    lines.push(`  <wpt lat="${stop.lat}" lon="${stop.lon}">`);
    lines.push(`    <name>${escapeXml(stop.name)}</name>`);
    lines.push(`    <desc>${escapeXml(desc)}</desc>`);
    lines.push(`    <sym>${getPlannerStopSymbol(stop)}</sym>`);
    lines.push('  </wpt>');
  }

  // 3. Route (<rte>) in exact route order
  lines.push('  <rte>');
  lines.push(
    `    <name>${escapeXml(safePlanTitle)} (Leg ${legNumber})</name>`
  );
  const rteDesc = `${summary.totalNM} NM | ${summary.totalSailHours}h underway | ${summary.totalAnchorNights} anchor nights | ${summary.overnightCount} overnight, ${summary.multiDayCount} multi-day watch`;
  lines.push(`    <desc>${escapeXml(rteDesc)}</desc>`);
  lines.push(`    <number>${legNumber}</number>`);
  for (const stop of summary.stops) {
    const nights = nightsLookup.get(stop.id) ?? 0;
    const desc = buildPlannerStopDesc(stop, nights);
    lines.push(`    <rtept lat="${stop.lat}" lon="${stop.lon}">`);
    lines.push(`      <name>${escapeXml(stop.name)}</name>`);
    lines.push(`      <desc>${escapeXml(desc)}</desc>`);
    lines.push(`      <sym>${getPlannerStopSymbol(stop)}</sym>`);
    lines.push('    </rtept>');
  }
  lines.push('  </rte>');

  // 4. Extensions (<extensions>)
  lines.push('  <extensions>');
  lines.push(`    <surLaMer:legNumber>${legNumber}</surLaMer:legNumber>`);
  lines.push(
    `    <surLaMer:planTitle>${escapeXml(safePlanTitle)}</surLaMer:planTitle>`
  );
  lines.push('  </extensions>');

  lines.push('</gpx>');

  return lines.join('\n');
}

/**
 * Returns sanitized GPX download filename for a custom passage plan:
 * sur-la-mer-leg-01-custom-route.gpx
 */
export function getCustomPassageGpxFilename(
  legNumber: number,
  planTitle?: string
): string {
  const legStr = String(legNumber).padStart(2, '0');
  const slug = (planTitle || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
  return `sur-la-mer-leg-${legStr}-${slug || 'custom-route'}.gpx`;
}

// ── Multi-Destination Multi-Leg GPX 1.1 & Float Plan Exporter (Phase 5) ─────

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function clampCoordinate(val: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    return 0;
  }
  return Number(Math.max(min, Math.min(max, val)).toFixed(6));
}

function sanitizeFiniteNumber(val: number, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Number(val.toFixed(2))
    : fallback;
}

function stripIllegalXml10Chars(value: string): string {
  if (typeof value !== 'string' || !value) return '';
  let cleaned = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code === 0xfffe || code === 0xffff) {
      continue;
    }
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        cleaned += value[i] + value[i + 1];
        i++;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      continue;
    }
    cleaned += value[i];
  }
  return cleaned;
}

function escapeMultiLegXml(value: string): string {
  return escapeXml(stripIllegalXml10Chars(value));
}

function normalizeNodeMap(
  nodes: readonly NavNode[] | ReadonlyMap<string, NavNode>
): Map<string, NavNode> {
  if (nodes instanceof Map) {
    return new Map(nodes.entries());
  }
  const map = new Map<string, NavNode>();
  for (const node of nodes as readonly NavNode[]) {
    if (node && typeof node.id === 'string') {
      map.set(node.id, node);
    }
  }
  return map;
}

function normalizeEdgeMap(
  resolvedEdges: readonly CorridorEdge[] | ReadonlyMap<string, CorridorEdge>
): Map<string, CorridorEdge> {
  if (resolvedEdges instanceof Map) {
    return new Map(resolvedEdges.entries());
  }
  const map = new Map<string, CorridorEdge>();
  for (const edge of resolvedEdges as readonly CorridorEdge[]) {
    if (edge && typeof edge.id === 'string') {
      map.set(edge.id, edge);
    }
  }
  return map;
}

interface ResolvedGpxLeg {
  legIndex: number;
  edge: CorridorEdge;
  direction: 'forward' | 'reverse';
  fromNodeId: string;
  toNodeId: string;
  anchorNightsAtDest: number;
  selectedAnchorageIds?: string[];
  intermediateNightsByStop?: Record<string, number>;
  orderedWaypoints: [number, number][];
}

interface ResolvedIntermediateGpxStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  sym: string;
  desc: string;
  nights: number;
}

const GPX_FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function slugifyGpxStop(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function getSafeStopNights(
  nightsMap: Record<string, number> | undefined,
  stopId: string
): number {
  if (!nightsMap || typeof nightsMap !== 'object' || GPX_FORBIDDEN_KEYS.has(stopId)) {
    return 0;
  }
  if (!Object.hasOwn(nightsMap, stopId)) {
    return 0;
  }
  const val = nightsMap[stopId];
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(0, Math.round(val))
    : 0;
}

function resolveLegIntermediateStops(
  leg: ResolvedGpxLeg,
  scenarioId: string,
  customAnchorages?: readonly PlannerAnchorage[]
): ResolvedIntermediateGpxStop[] {
  const selectedIds = new Set(
    Array.isArray(leg.selectedAnchorageIds) ? leg.selectedAnchorageIds : []
  );
  const stops: ResolvedIntermediateGpxStop[] = [];
  const seenIds = new Set<string>();

  const pushStop = (stop: ResolvedIntermediateGpxStop) => {
    if (seenIds.has(stop.id)) return;
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) return;
    seenIds.add(stop.id);
    stops.push({
      ...stop,
      lat: clampCoordinate(stop.lat, -90, 90),
      lon: clampCoordinate(stop.lon, -180, 180),
    });
  };

  if (selectedIds.size > 0) {
    // 1. Selected flagship coastal catalog anchorages
    if (
      typeof leg.edge.legacyLegNumber === 'number' &&
      leg.edge.legacyLegNumber >= 1
    ) {
      const flagshipCatalog = getLegAnchorageCatalog(leg.edge.legacyLegNumber);
      for (const stop of flagshipCatalog) {
        if (stop.isDeparturePort) continue;
        if (!selectedIds.has(stop.id)) continue;
        if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) continue;
        const clampedLat = clampCoordinate(stop.lat, -90, 90);
        const clampedLon = clampCoordinate(stop.lon, -180, 180);
        const nights = getSafeStopNights(leg.intermediateNightsByStop, stop.id);
        const descParts = [
          formatDDM(clampedLat, clampedLon),
          `Flagship Anchorage (${leg.edge.name})`,
        ];
        if (typeof stop.depthFt === 'number' && Number.isFinite(stop.depthFt)) {
          descParts.push(`Depth ${stop.depthFt} ft`);
        }
        if (stop.shelterQuality) {
          descParts.push(`Shelter: ${stop.shelterQuality}`);
        }
        if (stop.subtitle) {
          descParts.push(stop.subtitle);
        }
        if (nights > 0) {
          descParts.push(`${nights} planned night${nights === 1 ? '' : 's'}`);
        }
        pushStop({
          id: stop.id,
          name: stop.name,
          lat: clampedLat,
          lon: clampedLon,
          sym: 'Anchorage',
          desc: descParts.join(' | '),
          nights,
        });
      }
    }

    // 2. Selected curated port-dossier anchorages (match leg.toNodeId and fallback edge.toNodeId for reversed corridors)
    const dossierNodeIds =
      leg.edge.toNodeId !== leg.toNodeId
        ? [leg.toNodeId, leg.edge.toNodeId]
        : [leg.toNodeId];
    for (const dossierNodeId of dossierNodeIds) {
      const destDossier = NETWORK_PORT_DOSSIER_MAP.get(dossierNodeId);
      if (!destDossier?.anchorages) continue;
      for (const spot of destDossier.anchorages) {
        if (!Number.isFinite(spot.lat) || !Number.isFinite(spot.lon)) continue;
        const stopId = `dossier-${dossierNodeId}-${slugifyGpxStop(spot.name)}`;
        if (!selectedIds.has(stopId)) continue;
        const clampedLat = clampCoordinate(spot.lat, -90, 90);
        const clampedLon = clampCoordinate(spot.lon, -180, 180);
        const nights = getSafeStopNights(leg.intermediateNightsByStop, stopId);
        const descParts = [
          formatDDM(clampedLat, clampedLon),
          `Intermediate Anchorage (${leg.edge.name})`,
        ];
        if (Number.isFinite(spot.depthFt)) descParts.push(`Depth ${spot.depthFt} ft`);
        if (spot.shelter) descParts.push(`Shelter: ${spot.shelter}`);
        if (nights > 0) descParts.push(`${nights} planned night${nights === 1 ? '' : 's'}`);
        pushStop({
          id: stopId,
          name: spot.name,
          lat: clampedLat,
          lon: clampedLon,
          sym: 'Anchorage',
          desc: descParts.join(' | '),
          nights,
        });
      }
    }

    // 3. Selected intermediate fuel stops
    const fuelStops = leg.edge.intermediateFuelStops ?? [];
    fuelStops.forEach((label, idx) => {
      const clean = label.trim();
      if (!clean) return;
      const stopId = `fuel-${leg.edge.id}-${slugifyGpxStop(clean)}`;
      if (!selectedIds.has(stopId)) return;
      const frac = (idx + 1) / (fuelStops.length + 1);
      const pt = interpolatePolylinePoint(leg.orderedWaypoints, frac);
      if (!pt) return;
      const clampedLat = clampCoordinate(pt[1], -90, 90);
      const clampedLon = clampCoordinate(pt[0], -180, 180);
      const nights = getSafeStopNights(leg.intermediateNightsByStop, stopId);
      const descParts = [
        formatDDM(clampedLat, clampedLon),
        `Selected Intermediate Fuel Stop (${leg.edge.name})`,
      ];
      if (nights > 0) descParts.push(`${nights} planned night${nights === 1 ? '' : 's'}`);
      pushStop({
        id: stopId,
        name: `${clean} (Fuel Stop)`,
        lat: clampedLat,
        lon: clampedLon,
        sym: 'Fuel',
        desc: descParts.join(' | '),
        nights,
      });
    });
  }

  // 4. Matching crew custom pins
  if (Array.isArray(customAnchorages) && customAnchorages.length > 0) {
    const legNum = leg.legIndex + 1;
    const baseScenarioId = scenarioId.replace(/-custom$/, '');
    for (const pin of customAnchorages) {
      if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lon)) continue;
      const matchesCorridor = pin.corridorId === leg.edge.id;
      const matchesScenarioVoyage =
        !pin.voyageId ||
        pin.voyageId === scenarioId ||
        pin.voyageId === baseScenarioId;
      const matchesLegacy =
        !pin.corridorId &&
        matchesScenarioVoyage &&
        (pin.legNumber === leg.edge.legacyLegNumber || pin.legNumber === legNum);
      const explicitlySelected = selectedIds.has(pin.id);
      if (!matchesCorridor && !matchesLegacy && !explicitlySelected) continue;

      const clampedLat = clampCoordinate(pin.lat, -90, 90);
      const clampedLon = clampCoordinate(pin.lon, -180, 180);
      const nights = getSafeStopNights(leg.intermediateNightsByStop, pin.id);
      const descParts = [
        formatDDM(clampedLat, clampedLon),
        `Crew Custom Stop (${leg.edge.name})`,
      ];
      if (typeof pin.depthFt === 'number' && Number.isFinite(pin.depthFt)) {
        descParts.push(`Depth ${pin.depthFt} ft`);
      }
      if (pin.shelterQuality) {
        descParts.push(`Shelter: ${pin.shelterQuality}`);
      }
      if (pin.subtitle) {
        descParts.push(pin.subtitle);
      }
      if (pin.createdByHandle) {
        descParts.push(`Pinned by @${pin.createdByHandle}`);
      }
      if (nights > 0) {
        descParts.push(`${nights} planned night${nights === 1 ? '' : 's'}`);
      }
      pushStop({
        id: pin.id,
        name: pin.name,
        lat: clampedLat,
        lon: clampedLon,
        sym: 'Anchorage',
        desc: descParts.join(' | '),
        nights,
      });
    }
  }

  // Sort along leg progression from departure waypoint so <rtept> stays geographically ordered
  if (stops.length > 1 && leg.orderedWaypoints.length > 0) {
    const [startLon, startLat] = leg.orderedWaypoints[0];
    stops.sort(
      (a, b) =>
        calculateDistanceNM(startLat, startLon, a.lat, a.lon) -
        calculateDistanceNM(startLat, startLon, b.lat, b.lon)
    );
  }

  return stops;
}

function resolveScenarioLegs(
  scenario: VoyageScenario,
  resolvedEdges: readonly CorridorEdge[] | ReadonlyMap<string, CorridorEdge>,
  nodeMap: Map<string, NavNode>
): ResolvedGpxLeg[] {
  const edgeMap = normalizeEdgeMap(resolvedEdges);
  const refs = Array.isArray(scenario.corridorRefs) ? scenario.corridorRefs : [];

  const legs: ResolvedGpxLeg[] = [];
  refs.forEach((ref, idx) => {
    const edge = edgeMap.get(ref.edgeId);
    if (!edge) return;

    const isReverse = ref.direction === 'reverse';
    const fromNodeId = isReverse ? edge.toNodeId : edge.fromNodeId;
    const toNodeId = isReverse ? edge.fromNodeId : edge.toNodeId;

    const rawWaypoints: [number, number][] = Array.isArray(edge.waypoints)
      ? edge.waypoints
          .filter(
            (pt): pt is [number, number] =>
              Array.isArray(pt) &&
              pt.length >= 2 &&
              Number.isFinite(pt[0]) &&
              Number.isFinite(pt[1])
          )
          .map(([lon, lat]) => [
            clampCoordinate(lon, -180, 180),
            clampCoordinate(lat, -90, 90),
          ])
      : [];

    let orderedWaypoints = isReverse
      ? [...rawWaypoints].reverse()
      : [...rawWaypoints];

    if (orderedWaypoints.length === 0) {
      const fromNode = nodeMap.get(fromNodeId);
      const toNode = nodeMap.get(toNodeId);
      if (fromNode && Number.isFinite(fromNode.lon) && Number.isFinite(fromNode.lat)) {
        orderedWaypoints.push([
          clampCoordinate(fromNode.lon, -180, 180),
          clampCoordinate(fromNode.lat, -90, 90),
        ]);
      }
      if (toNode && Number.isFinite(toNode.lon) && Number.isFinite(toNode.lat)) {
        orderedWaypoints.push([
          clampCoordinate(toNode.lon, -180, 180),
          clampCoordinate(toNode.lat, -90, 90),
        ]);
      }
    }

    const safeAnchorNights =
      typeof ref.anchorNightsAtDest === 'number' && Number.isFinite(ref.anchorNightsAtDest)
        ? Math.max(0, Math.round(ref.anchorNightsAtDest))
        : 0;

    legs.push({
      legIndex: idx,
      edge,
      direction: ref.direction,
      fromNodeId,
      toNodeId,
      anchorNightsAtDest: safeAnchorNights,
      selectedAnchorageIds: ref.selectedAnchorageIds,
      intermediateNightsByStop: ref.intermediateNightsByStop,
      orderedWaypoints,
    });
  });

  return legs;
}

function getNavNodeGpxSymbol(node: NavNode, hasLayover: boolean): string {
  if (hasLayover) return 'Anchor';
  if (node.kind === 'lock-system' || node.kind === 'canal-gate') return 'Dam';
  if (node.kind === 'mast-step-yard') return 'Marina';
  if (node.kind === 'anchorage') return 'Anchorage';
  if (node.kind === 'ocean-waypoint') return 'Waypoint';
  return 'Harbor';
}

function formatLayoverSummary(layover: LayoverBlock): string {
  const monthIdx =
    typeof layover.targetResumeMonthIndex === 'number' &&
    Number.isFinite(layover.targetResumeMonthIndex)
      ? Math.max(0, Math.min(11, Math.round(layover.targetResumeMonthIndex)))
      : 4;
  const monthLabel = MONTH_ABBR[monthIdx] ?? 'May';
  const day =
    typeof layover.targetResumeDay === 'number' && Number.isFinite(layover.targetResumeDay)
      ? Math.max(1, Math.min(31, Math.round(layover.targetResumeDay)))
      : 15;
  const minStay =
    typeof layover.minStayDays === 'number' && Number.isFinite(layover.minStayDays)
      ? Math.max(0, Math.round(layover.minStayDays))
      : 0;
  const harbors =
    layover.recommendedHarbors && layover.recommendedHarbors.length > 0
      ? ` Recommended harbors: ${layover.recommendedHarbors.join(', ')}.`
      : '';
  return `LAYOVER (${layover.reason}): min ${minStay}d stay, target resume ${monthLabel} ${day}.${harbors}${layover.note ? ` ${layover.note}` : ''}`;
}

function buildCorridorConstraintSummary(edge: CorridorEdge, direction: 'forward' | 'reverse'): string {
  const parts: string[] = [
    `${sanitizeFiniteNumber(edge.distanceNM)} NM`,
    edge.waterType,
    direction === 'reverse' ? 'reverse direction' : 'forward direction',
  ];
  const c = edge.constraints;
  if (typeof c.lockCount === 'number' && Number.isFinite(c.lockCount) && c.lockCount > 0) {
    const safeLocks = Math.round(c.lockCount);
    parts.push(`${safeLocks} lock${safeLocks === 1 ? '' : 's'}`);
  }
  if (typeof c.minControllingDepthFt === 'number' && Number.isFinite(c.minControllingDepthFt)) {
    parts.push(`min depth ${c.minControllingDepthFt} ft`);
  }
  if (typeof c.maxFixedAirDraftFt === 'number' && Number.isFinite(c.maxFixedAirDraftFt)) {
    parts.push(`max bridge ${c.maxFixedAirDraftFt} ft`);
  }
  if (c.limitingStructureName) {
    parts.push(`limiting structure: ${c.limitingStructureName}`);
  }
  if (c.tidalGateRequired) {
    parts.push('tidal gate required');
  }
  if (edge.currentVector?.label) {
    parts.push(`current: ${edge.currentVector.label}`);
  }
  if (edge.intermediateFuelStops && edge.intermediateFuelStops.length > 0) {
    parts.push(`fuel stops: ${edge.intermediateFuelStops.join(', ')}`);
  }
  return parts.join(' | ');
}

function interpolatePolylinePoint(
  waypoints: [number, number][],
  fraction: number
): [number, number] | null {
  if (waypoints.length === 0) return null;
  if (waypoints.length === 1) return waypoints[0];
  const clamped = Math.max(0, Math.min(1, fraction));
  const exactIdx = clamped * (waypoints.length - 1);
  const lo = Math.floor(exactIdx);
  const hi = Math.min(waypoints.length - 1, Math.ceil(exactIdx));
  if (lo === hi) return waypoints[lo];
  const t = exactIdx - lo;
  let dLon = waypoints[hi][0] - waypoints[lo][0];
  if (dLon > 180) dLon -= 360;
  else if (dLon < -180) dLon += 360;
  let rawLon = waypoints[lo][0] + dLon * t;
  if (rawLon > 180) rawLon -= 360;
  else if (rawLon < -180) rawLon += 360;
  const lon = clampCoordinate(rawLon, -180, 180);
  const lat = clampCoordinate(
    waypoints[lo][1] + (waypoints[hi][1] - waypoints[lo][1]) * t,
    -90,
    90
  );
  return [lon, lat];
}

/**
 * Generates a strict Topografix GPX 1.1 XML document for a multi-leg VoyageScenario.
 * Accepts both arrays and ReadonlyMaps for resolvedEdges and nodes.
 * Strict element order: <metadata> -> <wpt> -> <rte> -> <extensions>.
 */
export function generateMultiLegVoyageGpx(
  scenario: VoyageScenario,
  resolvedEdges: readonly CorridorEdge[] | ReadonlyMap<string, CorridorEdge>,
  nodes: readonly NavNode[] | ReadonlyMap<string, NavNode>,
  vessel: VesselEnvelope,
  generatedAt?: Date,
  customAnchorages?: readonly PlannerAnchorage[]
): string {
  const effectiveDate =
    generatedAt && Number.isFinite(generatedAt.getTime())
      ? generatedAt
      : new Date();
  const isoUtc = effectiveDate.toISOString();

  const nodeMap = normalizeNodeMap(nodes);
  const resolvedLegs = resolveScenarioLegs(scenario, resolvedEdges, nodeMap);

  const layoversByNode = new Map<string, LayoverBlock[]>();
  for (const layover of scenario.layovers ?? []) {
    const list = layoversByNode.get(layover.nodeId) ?? [];
    list.push(layover);
    layoversByNode.set(layover.nodeId, list);
  }

  // Collect ordered deduplicated waypoints and bounding box
  interface GpxWaypointRecord {
    key: string;
    lat: number;
    lon: number;
    name: string;
    desc: string;
    sym: string;
  }

  const wptMap = new Map<string, GpxWaypointRecord>();
  const fuelStopNamesSeen = new Set<string>();
  const allPoints: Array<[number, number]> = [];
  const legCustomStops = new Map<number, ResolvedIntermediateGpxStop[]>();

  const registerPointForBounds = (lon: number, lat: number) => {
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      allPoints.push([
        clampCoordinate(lon, -180, 180),
        clampCoordinate(lat, -90, 90),
      ]);
    }
  };

  const addNodeWaypoint = (nodeId: string, extraNote?: string) => {
    const node = nodeMap.get(nodeId);
    if (!node) return;
    if (!Number.isFinite(node.lat) || !Number.isFinite(node.lon)) return;
    const lat = clampCoordinate(node.lat, -90, 90);
    const lon = clampCoordinate(node.lon, -180, 180);
    registerPointForBounds(lon, lat);

    const key = `node:${node.id}`;
    const existing = wptMap.get(key);
    if (existing) {
      if (extraNote && !existing.desc.includes(extraNote)) {
        existing.desc = `${existing.desc} | ${extraNote}`;
      }
      return;
    }

    const layovers = layoversByNode.get(node.id) ?? [];
    const descParts: string[] = [
      formatDDM(lat, lon),
      `${node.country} (${node.customsZone})`,
      node.waterType,
    ];
    if (typeof node.minApproachDepthFt === 'number' && Number.isFinite(node.minApproachDepthFt)) {
      descParts.push(`Min depth ${node.minApproachDepthFt} ft`);
    }
    if (typeof node.maxTransientLoaFt === 'number' && Number.isFinite(node.maxTransientLoaFt)) {
      descParts.push(`Max transient LOA ${node.maxTransientLoaFt} ft`);
    }
    if (node.hasFuelDock) {
      descParts.push('Fuel dock available');
    }
    if (node.hasMastCrane) {
      descParts.push('Mast crane available');
    }
    if (layovers.length > 0) {
      for (const lv of layovers) {
        descParts.push(formatLayoverSummary(lv));
      }
    }
    if (node.berthingNotes) {
      descParts.push(node.berthingNotes);
    }
    if (extraNote) {
      descParts.push(extraNote);
    }

    wptMap.set(key, {
      key,
      lat,
      lon,
      name: layovers.length > 0 ? `${node.name} [Layover Hub]` : node.name,
      desc: descParts.join(' | '),
      sym: getNavNodeGpxSymbol(node, layovers.length > 0),
    });

    fuelStopNamesSeen.add(node.shortName.toLowerCase());
    fuelStopNamesSeen.add(node.name.toLowerCase());
  };

  // Seed origin node first
  if (scenario.originNodeId) {
    addNodeWaypoint(scenario.originNodeId, 'Voyage Origin');
  }

  for (const leg of resolvedLegs) {
    addNodeWaypoint(leg.fromNodeId);
    addNodeWaypoint(
      leg.toNodeId,
      leg.anchorNightsAtDest > 0
        ? `${leg.anchorNightsAtDest} planned staging/anchor night${leg.anchorNightsAtDest === 1 ? '' : 's'}`
        : undefined
    );

    for (const [lon, lat] of leg.orderedWaypoints) {
      registerPointForBounds(lon, lat);
    }

    // Lock / Choke-point pin when corridor carries locks or a limiting structure
    const c = leg.edge.constraints;
    const hasLocks = typeof c.lockCount === 'number' && Number.isFinite(c.lockCount) && c.lockCount > 0;
    if (
      hasLocks ||
      Boolean(c.limitingStructureName) ||
      Boolean(c.tidalGateRequired)
    ) {
      const midPt = interpolatePolylinePoint(leg.orderedWaypoints, 0.5);
      if (midPt) {
        const [midLon, midLat] = midPt;
        const lockKey = `choke:${leg.edge.id}`;
        if (!wptMap.has(lockKey)) {
          registerPointForBounds(midLon, midLat);
          const title = c.limitingStructureName
            ? `Lock/Choke: ${c.limitingStructureName}`
            : `Lock/Choke: ${leg.edge.name}`;
          wptMap.set(lockKey, {
            key: lockKey,
            lat: midLat,
            lon: midLon,
            name: title,
            desc: `${formatDDM(midLat, midLon)} | ${buildCorridorConstraintSummary(leg.edge, leg.direction)}`,
            sym: hasLocks ? 'Dam' : 'Waypoint',
          });
        }
      }
    }

    // Intermediate fuel stops (e.g., Tadoussac, Quebec City, Trois-Rivières, Montreal)
    const stops = leg.edge.intermediateFuelStops ?? [];
    stops.forEach((stopLabel, stopIdx) => {
      const cleanLabel = stopLabel.trim();
      if (!cleanLabel) return;
      const norm = cleanLabel.toLowerCase();
      const normSlug = norm.replace(/\s+/g, '-');

      // If this fuel stop matches a known NavNode in the scenario, annotate it (exact match only)
      const matchedNode = Array.from(nodeMap.values()).find((n) => {
        const shortLower = n.shortName.toLowerCase();
        const shortPrimary = shortLower.split(',')[0].trim();
        return (
          n.id.toLowerCase() === normSlug ||
          shortLower === norm ||
          shortPrimary === norm ||
          n.name.toLowerCase() === norm
        );
      });
      if (matchedNode) {
        addNodeWaypoint(matchedNode.id, `Mandatory/Recommended Fuel Stop (${leg.edge.name})`);
        return;
      }

      if (fuelStopNamesSeen.has(norm)) return;
      fuelStopNamesSeen.add(norm);

      const frac = (stopIdx + 1) / (stops.length + 1);
      const pt = interpolatePolylinePoint(leg.orderedWaypoints, frac);
      if (!pt) return;
      const [fLon, fLat] = pt;
      registerPointForBounds(fLon, fLat);
      const fuelKey = `fuel:${norm}`;
      wptMap.set(fuelKey, {
        key: fuelKey,
        lat: fLat,
        lon: fLon,
        name: `Fuel Stop: ${cleanLabel}`,
        desc: `${formatDDM(fLat, fLon)} | Recommended refueling stop along ${leg.edge.name} (${leg.edge.currentVector?.label || 'opposing current / extended motoring stretch'})`,
        sym: 'Fuel',
      });
    });

    // Toggled curated intermediate anchorages & crew-pinned custom stops
    const activeIntermediate = resolveLegIntermediateStops(leg, scenario.id, customAnchorages);
    if (activeIntermediate.length > 0) {
      legCustomStops.set(leg.legIndex, activeIntermediate);
      for (const stop of activeIntermediate) {
        registerPointForBounds(stop.lon, stop.lat);
        const wptKey = `custom:${leg.edge.id}:${stop.id}`;
        if (!wptMap.has(wptKey)) {
          wptMap.set(wptKey, {
            key: wptKey,
            lat: stop.lat,
            lon: stop.lon,
            name: stop.name,
            desc: stop.desc,
            sym: stop.sym,
          });
        }
      }
    }
  }

  // Ensure destination & any remaining layover hubs are included
  if (scenario.destinationNodeId) {
    addNodeWaypoint(scenario.destinationNodeId, 'Voyage Destination');
  }
  for (const layover of scenario.layovers ?? []) {
    addNodeWaypoint(layover.nodeId);
  }

  const totalDistanceNM = Number(
    resolvedLegs.reduce((sum, leg) => sum + (Number.isFinite(leg.edge.distanceNM) ? leg.edge.distanceNM : 0), 0).toFixed(1)
  );

  // Compute bounding box
  let minLat = 90;
  let maxLat = -90;
  let minLon = 180;
  let maxLon = -180;
  for (const [lon, lat] of allPoints) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
  }

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    '<gpx version="1.1" creator="S/V Sur La Mer — Multi-Destination Route Modeler" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:surLaMer="https://surlamer.voyage/ns/gpx/1" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">'
  );

  // 1. <metadata>
  const metaDescParts = [
    MANDATORY_GPX_DISCLAIMER,
    `Vessel: ${vessel.name} (LOA ${sanitizeFiniteNumber(vessel.loaFt)} ft, Draft ${sanitizeFiniteNumber(vessel.draftFt)} ft, Op. Air Draft ${sanitizeFiniteNumber(vessel.operationalAirDraftFt)} ft, Unstepped ${sanitizeFiniteNumber(vessel.unsteppedAirDraftFt ?? 0)} ft, Fuel ${sanitizeFiniteNumber(vessel.fuelCapacityTotalLiters)} L / ${sanitizeFiniteNumber(vessel.fuelUsableLiters)} L usable)`,
  ];
  if (scenario.tagline) {
    metaDescParts.push(scenario.tagline);
  }

  lines.push('  <metadata>');
  lines.push(`    <name>${escapeMultiLegXml(scenario.title || scenario.id)}</name>`);
  lines.push(`    <desc>${escapeMultiLegXml(metaDescParts.join(' | '))}</desc>`);
  lines.push(`    <time>${isoUtc}</time>`);
  if (allPoints.length > 0) {
    lines.push(
      `    <bounds minlat="${minLat.toFixed(6)}" minlon="${minLon.toFixed(6)}" maxlat="${maxLat.toFixed(6)}" maxlon="${maxLon.toFixed(6)}"/>`
    );
  }
  lines.push('  </metadata>');

  // 2. <wpt> pins (ports, locks/chokes, fuel stops, layover hubs, custom/selected stops)
  for (const wpt of wptMap.values()) {
    lines.push(`  <wpt lat="${wpt.lat}" lon="${wpt.lon}">`);
    lines.push(`    <name>${escapeMultiLegXml(wpt.name)}</name>`);
    lines.push(`    <desc>${escapeMultiLegXml(wpt.desc)}</desc>`);
    lines.push(`    <sym>${escapeMultiLegXml(wpt.sym)}</sym>`);
    lines.push('  </wpt>');
  }

  // 3. Ordered <rte> tracks (one per corridor leg)
  resolvedLegs.forEach((leg, idx) => {
    const legNum = idx + 1;
    const fromNode = nodeMap.get(leg.fromNodeId);
    const toNode = nodeMap.get(leg.toNodeId);
    const routeName = `Leg ${legNum}: ${leg.edge.name}${leg.direction === 'reverse' ? ' (Reverse)' : ''}`;
    const routeDesc = `${fromNode?.shortName || leg.fromNodeId} to ${toNode?.shortName || leg.toNodeId} | ${buildCorridorConstraintSummary(leg.edge, leg.direction)}`;

    lines.push('  <rte>');
    lines.push(`    <name>${escapeMultiLegXml(routeName)}</name>`);
    lines.push(`    <desc>${escapeMultiLegXml(routeDesc)}</desc>`);
    lines.push(`    <number>${legNum}</number>`);

    const customStops = legCustomStops.get(leg.legIndex) ?? [];
    const lastIdx = leg.orderedWaypoints.length - 1;

    leg.orderedWaypoints.forEach(([lon, lat], wpIdx) => {
      const isFirst = wpIdx === 0;
      const isLast = wpIdx === lastIdx;

      // Before the final destination <rtept>, insert any active intermediate/custom stops in geographic order
      if (isLast && customStops.length > 0) {
        for (const stop of customStops) {
          lines.push(`    <rtept lat="${stop.lat}" lon="${stop.lon}">`);
          lines.push(`      <name>${escapeMultiLegXml(stop.name)}</name>`);
          lines.push(`      <desc>${escapeMultiLegXml(stop.desc)}</desc>`);
          lines.push(`      <sym>${escapeMultiLegXml(stop.sym)}</sym>`);
          lines.push('    </rtept>');
        }
      }

      const ptName = isFirst
        ? fromNode?.shortName || leg.fromNodeId
        : isLast
          ? toNode?.shortName || leg.toNodeId
          : `L${legNum}-WP${String(wpIdx + 1).padStart(2, '0')}`;
      const ptSym = isFirst || isLast ? 'Harbor' : 'Waypoint';
      const ptDesc = `${formatDDM(lat, lon)} | ${leg.edge.name}`;

      lines.push(`    <rtept lat="${lat}" lon="${lon}">`);
      lines.push(`      <name>${escapeMultiLegXml(ptName)}</name>`);
      lines.push(`      <desc>${escapeMultiLegXml(ptDesc)}</desc>`);
      lines.push(`      <sym>${escapeMultiLegXml(ptSym)}</sym>`);
      lines.push('    </rtept>');
    });

    lines.push('  </rte>');
  });

  // 4. <extensions>
  lines.push('  <extensions>');
  lines.push(`    <surLaMer:scenarioId>${escapeMultiLegXml(scenario.id)}</surLaMer:scenarioId>`);
  lines.push(`    <surLaMer:scenarioSlug>${escapeMultiLegXml(scenario.slug)}</surLaMer:scenarioSlug>`);
  lines.push(`    <surLaMer:vesselId>${escapeMultiLegXml(vessel.id)}</surLaMer:vesselId>`);
  lines.push(`    <surLaMer:vesselName>${escapeMultiLegXml(vessel.name)}</surLaMer:vesselName>`);
  lines.push(`    <surLaMer:loaFt>${sanitizeFiniteNumber(vessel.loaFt)}</surLaMer:loaFt>`);
  lines.push(`    <surLaMer:draftFt>${sanitizeFiniteNumber(vessel.draftFt)}</surLaMer:draftFt>`);
  lines.push(
    `    <surLaMer:operationalAirDraftFt>${sanitizeFiniteNumber(vessel.operationalAirDraftFt)}</surLaMer:operationalAirDraftFt>`
  );
  lines.push(`    <surLaMer:totalCorridors>${resolvedLegs.length}</surLaMer:totalCorridors>`);
  lines.push(
    `    <surLaMer:layoverCount>${(scenario.layovers ?? []).length}</surLaMer:layoverCount>`
  );
  lines.push(`    <surLaMer:totalDistanceNM>${totalDistanceNM}</surLaMer:totalDistanceNM>`);
  lines.push(
    `    <surLaMer:startDate>${escapeMultiLegXml(scenario.defaultStartDateIso)}</surLaMer:startDate>`
  );
  lines.push('  </extensions>');

  lines.push('</gpx>');
  return lines.join('\n');
}

/**
 * Returns a sanitized, lowercase kebab-case GPX 1.1 filename for a VoyageScenario.
 * Example: 'sur-la-mer-fl-to-toronto-seaway.gpx'
 */
export function getVoyageGpxFilename(
  scenario: Pick<VoyageScenario, 'slug' | 'id' | 'title'>
): string {
  const raw = (scenario.slug || scenario.id || scenario.title || 'voyage').trim();
  const sanitized = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
  const base = sanitized || 'voyage';
  return base.startsWith('sur-la-mer-') ? `${base}.gpx` : `sur-la-mer-${base}.gpx`;
}

/**
 * Generates a printable plain-text Multi-Leg Float Plan dossier suitable for
 * crew distribution, shore contacts, and customs/lock preparation.
 */
export function generateMultiLegFloatPlanText(
  scenario: VoyageScenario,
  resolvedEdges: readonly CorridorEdge[] | ReadonlyMap<string, CorridorEdge>,
  nodes: readonly NavNode[] | ReadonlyMap<string, NavNode>,
  vessel: VesselEnvelope,
  timeline?: VoyageTimelineResult,
  ledger?: VoyageRegulatoryLedger,
  customAnchorages?: readonly PlannerAnchorage[],
  budgetSummary?: VoyageBudgetSummary
): string {
  const nodeMap = normalizeNodeMap(nodes);
  const resolvedLegs = resolveScenarioLegs(scenario, resolvedEdges, nodeMap);
  const originNode = nodeMap.get(scenario.originNodeId);
  const destNode = nodeMap.get(scenario.destinationNodeId);

  const totalNM =
    timeline?.totalDistanceNM ??
    Number(
      resolvedLegs
        .reduce((acc, leg) => acc + (Number.isFinite(leg.edge.distanceNM) ? leg.edge.distanceNM : 0), 0)
        .toFixed(1)
    );
  const totalLocks =
    timeline?.totalLocks ??
    resolvedLegs.reduce(
      (acc, leg) =>
        acc +
        (typeof leg.edge.constraints.lockCount === 'number' &&
        Number.isFinite(leg.edge.constraints.lockCount)
          ? Math.max(0, Math.round(leg.edge.constraints.lockCount))
          : 0),
      0
    );
  const layovers = Array.isArray(scenario.layovers) ? scenario.layovers : [];

  const out: string[] = [];
  out.push('========================================================================');
  out.push('S/V SUR LA MER — MULTI-DESTINATION VOYAGE FLOAT PLAN');
  out.push('========================================================================');
  out.push(`DISCLAIMER: ${MANDATORY_GPX_DISCLAIMER}`);
  out.push('');
  out.push(`Scenario:        ${scenario.title}`);
  out.push(`Slug / ID:       ${scenario.slug} (${scenario.id})`);
  out.push(
    `Route:           ${originNode?.name || scenario.originNodeId} -> ${destNode?.name || scenario.destinationNodeId}`
  );
  out.push(`Departure Date:  ${timeline?.startDateIso.slice(0, 10) || scenario.defaultStartDateIso}`);
  if (timeline) {
    out.push(`Arrival Date:    ${timeline.endDateIso.slice(0, 10)} (Years: ${timeline.spansCalendarYears.join(' -> ')})`);
    out.push(`Overall Verdict: ${timeline.overallVerdict}${timeline.mastUnstepRequired ? ' (MAST UNSTEP REQUIRED)' : ''}`);
    out.push(
      `Duration:        ${timeline.totalUnderwayDays} sea days | ${timeline.totalAnchorDays} anchor days | ${timeline.totalLayoverDays} layover days (${timeline.totalElapsedDays} elapsed days)`
    );
  }
  out.push(`Total Distance:  ${totalNM} NM across ${resolvedLegs.length} corridor legs`);
  out.push(`Total Locks:     ${totalLocks}`);
  out.push('');

  out.push('1. VESSEL PARTICULARS');
  out.push('------------------------------------------------------------------------');
  out.push(`Vessel:          ${vessel.name}`);
  out.push(`LOA / Beam:      ${vessel.loaFt} ft (${vessel.loaMeters} m) LOA x ${vessel.beamFt} ft (${vessel.beamMeters} m) Beam`);
  out.push(`Draft:           ${vessel.draftFt} ft (${vessel.draftMeters} m)`);
  out.push(
    `Air Draft:       ${vessel.airDraftFt} ft bare + ${vessel.mastheadMarginFt} ft masthead gear = ${vessel.operationalAirDraftFt} ft operational`
  );
  out.push(
    `Mast Profile:    ${vessel.mastType} | Unsteppable: ${vessel.mastUnsteppable ? `Yes (${vessel.unsteppedAirDraftFt ?? 'N/A'} ft folded, ${vessel.unsteppedDeckOverhangFt ?? 0} ft overhang)` : 'No'}`
  );
  out.push(
    `Propulsion:      ${vessel.cruisingMotorSpeedKts} kt cruise / ${vessel.maxSustainedMotorSpeedKts} kt max | ${vessel.fuelCapacityTotalLiters} L total (${vessel.fuelUsableLiters} L usable @ ${vessel.fuelBurnLph} L/hr)`
  );
  out.push(
    `Freshwater RO:   ${vessel.freshwaterWatermakerAllowed ? 'Permitted inland' : 'Disabled in freshwater/inland corridors (use shore fill)'}`
  );
  out.push('');

  out.push('2. CORRIDOR LEG-BY-LEG SCHEDULE & FEASIBILITY');
  out.push('------------------------------------------------------------------------');
  resolvedLegs.forEach((leg, idx) => {
    const tLeg = timeline?.legs[idx];
    const fromN = nodeMap.get(leg.fromNodeId);
    const toN = nodeMap.get(leg.toNodeId);
    const safeDistNM = sanitizeFiniteNumber(leg.edge.distanceNM);
    const safeLockCount =
      typeof leg.edge.constraints.lockCount === 'number' &&
      Number.isFinite(leg.edge.constraints.lockCount)
        ? Math.max(0, Math.round(leg.edge.constraints.lockCount))
        : 0;
    const dateBand = tLeg
      ? `${tLeg.departDateIso.slice(0, 10)} -> ${tLeg.arriveDateIso.slice(0, 10)} (${tLeg.underwayDays}d)`
      : `${safeDistNM} NM`;
    const verdictTag = tLeg ? ` [${tLeg.feasibility.verdict}]` : '';
    out.push(
      `Leg ${String(idx + 1).padStart(2, '0')}: ${fromN?.shortName || leg.fromNodeId} -> ${toN?.shortName || leg.toNodeId} (${leg.edge.name}${leg.direction === 'reverse' ? ', reverse' : ''})${verdictTag}`
    );
    out.push(
      `  Distance: ${safeDistNM} NM | Locks: ${safeLockCount} | Schedule: ${dateBand}${tLeg ? ` | Projected Current: ${tLeg.projectedCurrentKts >= 0 ? '+' : ''}${tLeg.projectedCurrentKts} kts` : ''}`
    );
    if (leg.edge.intermediateFuelStops && leg.edge.intermediateFuelStops.length > 0) {
      out.push(`  Fuel Stops: ${leg.edge.intermediateFuelStops.join(', ')}`);
    }
    const intermediateStops = resolveLegIntermediateStops(leg, scenario.id, customAnchorages);
    if (intermediateStops.length > 0) {
      const stopLabels = intermediateStops.map(
        (s) =>
          `${s.name} (${formatDDM(s.lat, s.lon)}${s.nights > 0 ? `, ${s.nights}n` : ''})`
      );
      out.push(`  Intermediate & Custom Stops: ${stopLabels.join('; ')}`);
    }
    if (tLeg && tLeg.feasibility.findings.length > 0) {
      for (const finding of tLeg.feasibility.findings) {
        out.push(`  - [${finding.severity}] ${finding.code}: ${finding.message}`);
        if (finding.mitigation) {
          out.push(`    Mitigation: ${finding.mitigation}`);
        }
      }
    }
  });
  out.push('');

  if ((timeline?.layovers.length ?? 0) > 0 || layovers.length > 0) {
    out.push('3. MULTI-SEASON LAYOVER / STAGING BLOCKS');
    out.push('------------------------------------------------------------------------');
    if (timeline && timeline.layovers.length > 0) {
      for (const lv of timeline.layovers) {
        out.push(
          `* ${lv.nodeName} (${lv.reason}): ${lv.arriveDateIso.slice(0, 10)} -> ${lv.resumeDateIso.slice(0, 10)} (${lv.stayDays} days)`
        );
        if (lv.recommendedHarbors.length > 0) {
          out.push(`  Harbors: ${lv.recommendedHarbors.join(', ')}`);
        }
        if (lv.note) {
          out.push(`  Note: ${lv.note}`);
        }
      }
    } else {
      for (const lv of layovers) {
        out.push(`* ${nodeMap.get(lv.nodeId)?.name || lv.nodeId}: ${formatLayoverSummary(lv)}`);
      }
    }
    out.push('');
  }

  out.push('4. BORDER CLEARANCES & CUSTOMS PROTOCOL');
  out.push('------------------------------------------------------------------------');
  if (ledger && ledger.clearances.length > 0) {
    for (const c of ledger.clearances) {
      out.push(
        `Step ${c.stepNumber}: ${c.rule.jurisdiction} (${c.fromCustomsZone} -> ${c.toCustomsZone}) — ${c.rule.authority}`
      );
      out.push(`  Procedure: ${c.rule.procedure}`);
      if (c.rule.phoneOrPortal) {
        out.push(`  Contact/Portal: ${c.rule.phoneOrPortal}`);
      }
      if (c.rule.inTransitExemptionNote) {
        out.push(`  In-Transit Rule: ${c.rule.inTransitExemptionNote}`);
      }
      if (c.rule.restrictionsWarning) {
        out.push(`  Restrictions: ${c.rule.restrictionsWarning}`);
      }
    }
  } else {
    out.push('No international customs border crossings computed for this summary (verify local reporting rules).');
  }
  out.push('');

  out.push('5. ITEMIZED TRANSIT TOLLS, DEPOSITS & TARIFFS');
  out.push('------------------------------------------------------------------------');
  if (ledger && ledger.feeItems.length > 0) {
    for (const item of ledger.feeItems) {
      const depositPart =
        item.refundableDepositAmount > 0
          ? ` | Refundable deposit: ${item.currency} ${item.refundableDepositAmount.toFixed(2)} (processing fee: ${item.refundProcessingFee.toFixed(2)})`
          : '';
      out.push(
        `- ${item.label} [${item.tariffVersion}]: Upfront ${item.currency} ${item.upfrontCash.toFixed(2)}${depositPart} => Net ${item.currency} ${item.netCost.toFixed(2)}`
      );
    }
    out.push(
      `Estimated USD Total: Upfront $${ledger.estimatedUsdSummary.upfrontCashUsd.toFixed(2)} | Refundable Deposits $${ledger.estimatedUsdSummary.refundableDepositsUsd.toFixed(2)} | Processing Fees $${ledger.estimatedUsdSummary.refundProcessingFeesUsd.toFixed(2)} | Net $${ledger.estimatedUsdSummary.netCostUsd.toFixed(2)}`
    );
    if (ledger.speedSurchargeAdvisories.length > 0) {
      for (const adv of ledger.speedSurchargeAdvisories) {
        out.push(`Speed Surcharge Advisory (${adv.corridorName}): ${adv.advisory}`);
      }
    }
    out.push(`Freshness Notice: ${ledger.freshnessDisclaimer}`);
  } else {
    out.push('No published canal/lock transit tolls for selected corridors (verify local marina & customs fees).');
  }

  if (destNode?.berthingNotes) {
    out.push('');
    out.push('6. DESTINATION BERTHING & HARBOR NOTES');
    out.push('------------------------------------------------------------------------');
    out.push(`${destNode.name}: ${destNode.berthingNotes}`);
  }

  if (budgetSummary) {
    out.push('');
    out.push('7. CRUISING KITTY, VOYAGE BUDGET & PER-BERTH ESTIMATE');
    out.push('------------------------------------------------------------------------');
    out.push(
      `Assumptions:     ${budgetSummary.options.crewCount} crew | ${budgetSummary.options.marinaSharePct}% marina / ${100 - budgetSummary.options.marinaSharePct}% anchor | $${budgetSummary.options.dailyFoodUsdPerPerson}/person/day galley | ${budgetSummary.options.contingencyPct}% contingency`
    );
    out.push(
      `Active Days:     ${budgetSummary.activeCruisingDays} active cruising days${budgetSummary.layoverDays > 0 ? ` (${budgetSummary.layoverDays} layover storage days priced separately)` : ''}`
    );
    out.push(
      `Upfront Cash:    $${budgetSummary.totalUpfrontCashUsd.toFixed(2)} | Refundable Deposits: $${budgetSummary.totalRefundableDepositsUsd.toFixed(2)} | Refund Processing Fees: $${budgetSummary.totalRefundProcessingFeesUsd.toFixed(2)}`
    );
    out.push(
      `Est. Net Cost:   $${budgetSummary.totalNetCostUsd.toFixed(2)} | Per Crew: $${budgetSummary.costPerCrewTotalUsd.toFixed(2)} | Per Crew/Day Kitty: $${budgetSummary.costPerCrewPerDayUsd.toFixed(2)} | Per NM: $${budgetSummary.costPerNmUsd.toFixed(2)}`
    );
    for (const item of budgetSummary.lineItems) {
      const tag = item.source === 'published-tariff' ? 'PUBLISHED 2026 TARIFF' : 'ESTIMATED RATE';
      out.push(
        `- [${tag}] ${item.label} (${item.quantityLabel}): Upfront $${item.upfrontUsd.toFixed(2)} | Net $${item.netUsd.toFixed(2)}`
      );
    }
    out.push(`Budget Notice:   ${budgetSummary.disclaimer}`);
  }

  out.push('========================================================================');
  return out.join('\n');
}

