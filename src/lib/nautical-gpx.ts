import { calculateDistanceNM, calculateBearing } from '@/lib/voyage-math';
import {
  ApproachLeg,
  ApproachWaypoint,
  PortApproachPlan,
} from '@/types/pilotage';
import { Anchorage, CanonicalPortSlug } from '@/types/ports';
import type { CustomRouteSummary, PlannerAnchorage } from '@/types/planner';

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
    '<gpx version="1.1" creator="Sur La Mer Nautical Workbench" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">'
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
