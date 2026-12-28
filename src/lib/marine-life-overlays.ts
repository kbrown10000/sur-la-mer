import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  Polygon,
} from 'geojson';
import {
  ALL_MARINE_ADVISORY_ZONES,
  IBERIAN_ORCA_ZONES,
  NARW_SLOW_ZONES,
  WHALE_CORRIDOR_ACTIVE_MONTHS,
  WHALE_MIGRATION_CORRIDORS,
  WHALE_SPECIES,
  type MarineAdvisoryActiveState,
  type MarineAdvisoryZoneDefinition,
  type MarineAdvisoryZoneKind,
} from '@/data/marine-advisories';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  densifyGreatCircleCoords,
  toAntimeridianSafeGeometry,
} from '@/lib/globe-geojson';
import { stripEmojiPrefix } from '@/lib/voyage-chart-overlays';
import type { VoyageScenario } from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const WHALE_PROXIMITY_THRESHOLD_DEG = 1.0; // ~60 NM great-circle buffer

export interface MarineAdvisoryZoneFeatureProperties {
  id: string;
  name: string;
  shortName: string;
  region: string;
  zoneKind: MarineAdvisoryZoneKind;
  activeState: MarineAdvisoryActiveState;
  isMandatoryForVessel: boolean;
  speedLimitKts: number | null;
  authority: string;
  activeWindowLabel: string;
  guidance: string;
  applicabilityNote: string;
  playbookHref: string | null;
  whalesHref: string;
  monthNum: number;
}

export interface SeasonalWhaleCorridorFeatureProperties {
  id: string;
  name: string;
  isActiveInMonth: boolean;
  speciesNames: string;
  color: string;
  season: string;
  description: string;
  whalesHref: string;
  monthNum: number;
}

export interface SlowZoneRouteHit {
  id: string;
  name: string;
  shortName: string;
  authority: string;
  speedLimitKts: number;
  minMandatoryLoaFt: number;
  isMandatoryForVessel: boolean;
  activeWindowLabel: string;
  applicabilityNote: string;
  matchedLegIndexes: number[];
  whalesHref: string;
}

export interface OrcaZoneRouteHit {
  id: string;
  name: string;
  shortName: string;
  authority: string;
  activeState: 'active' | 'shoulder';
  activeWindowLabel: string;
  guidance: string;
  vhfChannel: string;
  matchedLegIndexes: number[];
  playbookHref: string;
  whalesHref: string;
}

export interface WhaleMigrationRouteHit {
  id: string;
  name: string;
  speciesNames: string;
  season: string;
  color: string;
  matchedLegIndexes: number[];
  whalesHref: string;
}

export interface RouteMarineAdvisoryBadge {
  id: string;
  kind: 'narw-slow-zone' | 'iberian-orca' | 'whale-migration';
  tone: 'urgent' | 'caution' | 'info';
  label: string;
  detail: string;
  count: number;
  href: string;
}

export interface RouteMarineAdvisorySummary {
  monthNum: number;
  slowZoneHits: SlowZoneRouteHit[];
  orcaHits: OrcaZoneRouteHit[];
  migrationHits: WhaleMigrationRouteHit[];
  totalActiveHits: number;
  hasMandatorySlowZone: boolean;
  hasActiveOrcaZone: boolean;
  badges: RouteMarineAdvisoryBadge[];
}

const SPECIES_BY_ID = new Map(WHALE_SPECIES.map((s) => [s.id, s]));

/**
 * Safely normalizes any numeric month input into 1..12 (wrapping 0 -> 12, 13 -> 1, NaN -> 1).
 */
export function normalizeAdvisoryMonth(monthNum: number): number {
  if (!Number.isFinite(monthNum)) return 1;
  const wrapped = ((((Math.round(monthNum) - 1) % 12) + 12) % 12) + 1;
  return Math.max(1, Math.min(12, wrapped));
}

/**
 * Determines whether a marine advisory zone is legally mandatory for the given vessel's LOA.
 */
export function isAdvisoryMandatoryForVessel(
  zone: MarineAdvisoryZoneDefinition,
  vessel: VesselEnvelope = SUR_LA_MER_ENVELOPE
): boolean {
  if (zone.zoneKind !== 'narw-slow-zone') return false;
  if (!Number.isFinite(vessel.loaFt)) return false;
  return vessel.loaFt >= zone.minMandatoryLoaFt;
}

/**
 * Evaluates a zone's seasonal status ('active' | 'shoulder' | 'inactive') for a given calendar month.
 */
export function getMarineAdvisoryActiveState(
  zone: MarineAdvisoryZoneDefinition,
  monthNum: number
): MarineAdvisoryActiveState {
  const m = normalizeAdvisoryMonth(monthNum);
  if (zone.zoneKind === 'narw-slow-zone') {
    return zone.activeMonths.includes(m) ? 'active' : 'inactive';
  }
  if (zone.peakMonths.includes(m)) return 'active';
  if (zone.shoulderMonths.includes(m)) return 'shoulder';
  return 'inactive';
}

function buildValidatedClosedRing(
  polygon: readonly [number, number][]
): [number, number][] | null {
  const finite: [number, number][] = [];
  for (const pt of polygon) {
    if (!pt || pt.length < 2) continue;
    const [lon, lat] = pt;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    finite.push([lon, lat]);
  }
  if (finite.length < 3) return null;
  const first = finite[0];
  const last = finite[finite.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    finite.push([first[0], first[1]]);
  }
  return finite.length >= 4 ? finite : null;
}

function formatLoaFt(loaFt: number): string {
  return Math.abs(loaFt * 10 - Math.round(loaFt * 10)) < 1e-6
    ? loaFt.toFixed(1)
    : loaFt.toFixed(2);
}

function formatVesselApplicabilityNote(
  zone: MarineAdvisoryZoneDefinition,
  activeState: MarineAdvisoryActiveState,
  isMandatoryForVessel: boolean,
  vessel: VesselEnvelope
): string {
  const loaLabel = Number.isFinite(vessel.loaFt)
    ? `${formatLoaFt(vessel.loaFt)} ft`
    : '49.1 ft';
  if (zone.zoneKind === 'narw-slow-zone') {
    const thresholdNote = isMandatoryForVessel
      ? `LEGALLY MANDATORY <= ${zone.speedLimitKts} kt for ${loaLabel} vessel (threshold >= ${zone.minMandatoryLoaFt} ft / ${zone.minMandatoryLoaMeters.toFixed(1)} m).`
      : `Voluntary / recommended <= ${zone.speedLimitKts} kt for ${loaLabel} vessel (legally mandatory >= ${zone.minMandatoryLoaFt} ft / ${zone.minMandatoryLoaMeters.toFixed(1)} m).`;
    const extraDetail = zone.applicabilityNote.trim();
    return stripEmojiPrefix(
      extraDetail ? `${thresholdNote} ${extraDetail}` : thresholdNote
    );
  }
  const stateLabel =
    activeState === 'active'
      ? 'Peak season'
      : activeState === 'shoulder'
        ? 'Shoulder season'
        : 'Off-peak';
  return stripEmojiPrefix(`${stateLabel}: ${zone.applicabilityNote}`);
}

/**
 * Builds the FeatureCollection of all 5 NARW Slow Zones + 4 Iberian Orca Advisory Zones
 * tagged with live seasonal activeState and dynamic vessel-LOA mandatory flags.
 */
export function buildMarineAdvisoryZonesGeoJSON(
  monthNum: number,
  vessel: VesselEnvelope = SUR_LA_MER_ENVELOPE
): FeatureCollection<Polygon, MarineAdvisoryZoneFeatureProperties> {
  const m = normalizeAdvisoryMonth(monthNum);
  const features: Feature<Polygon, MarineAdvisoryZoneFeatureProperties>[] = [];

  for (const zone of ALL_MARINE_ADVISORY_ZONES) {
    const ring = buildValidatedClosedRing(zone.polygon);
    if (!ring) continue;

    const activeState = getMarineAdvisoryActiveState(zone, m);
    const isMandatoryForVessel = isAdvisoryMandatoryForVessel(zone, vessel);
    const applicabilityNote = formatVesselApplicabilityNote(
      zone,
      activeState,
      isMandatoryForVessel,
      vessel
    );

    features.push({
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [ring],
      },
      properties: {
        id: zone.id,
        name: stripEmojiPrefix(zone.name),
        shortName: stripEmojiPrefix(zone.shortName),
        region: stripEmojiPrefix(zone.region),
        zoneKind: zone.zoneKind,
        activeState,
        isMandatoryForVessel,
        speedLimitKts: zone.speedLimitKts,
        authority: stripEmojiPrefix(zone.authority),
        activeWindowLabel: stripEmojiPrefix(zone.activeWindowLabel),
        guidance: stripEmojiPrefix(zone.guidance),
        applicabilityNote,
        playbookHref: zone.playbookHref,
        whalesHref: zone.whalesHref,
        monthNum: m,
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

/**
 * Builds the FeatureCollection of seasonal whale migration corridors directly from
 * read-only WHALE_MIGRATION_CORRIDORS & WHALE_SPECIES in src/data/whales.ts.
 */
export function buildSeasonalWhaleCorridorsGeoJSON(
  monthNum: number
): FeatureCollection<
  LineString | MultiLineString,
  SeasonalWhaleCorridorFeatureProperties
> {
  const m = normalizeAdvisoryMonth(monthNum);
  const features: Feature<
    LineString | MultiLineString,
    SeasonalWhaleCorridorFeatureProperties
  >[] = [];

  for (const corridor of WHALE_MIGRATION_CORRIDORS) {
    const finiteCoords: [number, number][] = corridor.coordinates
      .filter(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat))
      .map(([lon, lat]) => [lon, lat] as [number, number]);
    if (finiteCoords.length < 2) continue;

    const activeMonths = WHALE_CORRIDOR_ACTIVE_MONTHS[corridor.id] ?? [];
    const isActiveInMonth = activeMonths.includes(m);

    const speciesNames = corridor.species
      .map((speciesId) => SPECIES_BY_ID.get(speciesId)?.commonName ?? speciesId)
      .join(', ');
    const primaryColor =
      SPECIES_BY_ID.get(corridor.species[0])?.color ?? '#0E7490';

    const densified = densifyGreatCircleCoords(finiteCoords, 1.5).map(
      ([lon, lat]) => [lon, lat] as [number, number]
    );
    const geometry = toAntimeridianSafeGeometry(densified);

    features.push({
      type: 'Feature',
      geometry,
      properties: {
        id: corridor.id,
        name: stripEmojiPrefix(corridor.name),
        isActiveInMonth,
        speciesNames: stripEmojiPrefix(speciesNames),
        color: primaryColor,
        season: stripEmojiPrefix(corridor.season),
        description: stripEmojiPrefix(corridor.description),
        whalesHref: '/whales',
        monthNum: m,
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

// ── Pure 2D / Spherical Geometry Intersection Primitives ──

const EPS = 1e-9;

function isPointOnSegment(
  p: readonly [number, number],
  a: readonly [number, number],
  b: readonly [number, number]
): boolean {
  const cross =
    (p[1] - a[1]) * (b[0] - a[0]) - (p[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(cross) > 1e-7) return false;
  const minX = Math.min(a[0], b[0]) - EPS;
  const maxX = Math.max(a[0], b[0]) + EPS;
  const minY = Math.min(a[1], b[1]) - EPS;
  const maxY = Math.max(a[1], b[1]) + EPS;
  return p[0] >= minX && p[0] <= maxX && p[1] >= minY && p[1] <= maxY;
}

/**
 * Ray-casting point-in-polygon test with inclusive boundary detection.
 */
export function isPointInPolygon(
  point: readonly [number, number],
  ring: readonly [number, number][]
): boolean {
  if (ring.length < 4) return false;
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (isPointOnSegment(point, a, b)) return true;

    const intersect =
      a[1] > py !== b[1] > py &&
      px < ((b[0] - a[0]) * (py - a[1])) / (b[1] - a[1]) + a[0];
    if (intersect) inside = !inside;
  }
  return inside;
}

function orientation(
  p: readonly [number, number],
  q: readonly [number, number],
  r: readonly [number, number]
): number {
  const val = (q[1] - p[1]) * (r[0] - q[0]) - (q[0] - p[0]) * (r[1] - q[1]);
  if (Math.abs(val) <= EPS) return 0;
  return val > 0 ? 1 : 2;
}

/**
 * Exact 2D line-segment intersection test (handles proper crossings and collinear overlap).
 */
export function segmentsIntersect(
  a1: readonly [number, number],
  a2: readonly [number, number],
  b1: readonly [number, number],
  b2: readonly [number, number]
): boolean {
  const o1 = orientation(a1, a2, b1);
  const o2 = orientation(a1, a2, b2);
  const o3 = orientation(b1, b2, a1);
  const o4 = orientation(b1, b2, a2);

  if (o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0 && o1 !== o2 && o3 !== o4) {
    return true;
  }
  if (o1 === 0 && isPointOnSegment(b1, a1, a2)) return true;
  if (o2 === 0 && isPointOnSegment(b2, a1, a2)) return true;
  if (o3 === 0 && isPointOnSegment(a1, b1, b2)) return true;
  if (o4 === 0 && isPointOnSegment(a2, b1, b2)) return true;
  return false;
}

/**
 * Tests whether a segment [a, b] intersects a closed polygon ring — true if either endpoint
 * or midpoint lies inside the polygon OR if the segment crosses any polygon boundary edge.
 */
export function segmentIntersectsPolygon(
  a: readonly [number, number],
  b: readonly [number, number],
  ring: readonly [number, number][]
): boolean {
  if (ring.length < 4) return false;
  if (isPointInPolygon(a, ring) || isPointInPolygon(b, ring)) return true;
  const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (isPointInPolygon(mid, ring)) return true;

  for (let i = 0; i < ring.length - 1; i++) {
    if (segmentsIntersect(a, b, ring[i], ring[i + 1])) {
      return true;
    }
  }
  return false;
}

function polylineIntersectsPolygon(
  coords: readonly [number, number][],
  ring: readonly [number, number][]
): boolean {
  if (coords.length === 0 || ring.length < 4) return false;
  if (coords.length === 1) return isPointInPolygon(coords[0], ring);

  // Fast bounding-box precheck on the polygon to skip distant legs cleanly
  let polyMinLon = Infinity;
  let polyMaxLon = -Infinity;
  let polyMinLat = Infinity;
  let polyMaxLat = -Infinity;
  for (const [lon, lat] of ring) {
    if (lon < polyMinLon) polyMinLon = lon;
    if (lon > polyMaxLon) polyMaxLon = lon;
    if (lat < polyMinLat) polyMinLat = lat;
    if (lat > polyMaxLat) polyMaxLat = lat;
  }

  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    // Skip segments jumping across the antimeridian (> 180 deg lon delta)
    if (Math.abs(a[0] - b[0]) > 180) continue;

    const segMinLon = Math.min(a[0], b[0]);
    const segMaxLon = Math.max(a[0], b[0]);
    const segMinLat = Math.min(a[1], b[1]);
    const segMaxLat = Math.max(a[1], b[1]);

    if (
      segMaxLon < polyMinLon - EPS ||
      segMinLon > polyMaxLon + EPS ||
      segMaxLat < polyMinLat - EPS ||
      segMinLat > polyMaxLat + EPS
    ) {
      continue;
    }

    if (segmentIntersectsPolygon(a, b, ring)) {
      return true;
    }
  }
  return false;
}

/**
 * Great-circle angular distance in degrees between two [lon, lat] points (1 deg ~= 60 NM).
 */
function greatCircleAngularDistanceDeg(
  a: readonly [number, number],
  b: readonly [number, number]
): number {
  const lat1 = a[1] * DEG2RAD;
  const lat2 = b[1] * DEG2RAD;
  const dLat = lat2 - lat1;
  const dLon = (b[0] - a[0]) * DEG2RAD;
  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLon = Math.sin(dLon / 2);
  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLon * sinHalfLon;
  const clamped = Math.max(0, Math.min(1, h));
  return 2 * Math.asin(Math.sqrt(clamped)) * RAD2DEG;
}

const DENSIFIED_WHALE_CORRIDOR_CACHE: ReadonlyMap<
  string,
  readonly [number, number][]
> = new Map(
  WHALE_MIGRATION_CORRIDORS.map((corridor) => [
    corridor.id,
    densifyGreatCircleCoords(
      corridor.coordinates.map(([lon, lat]) => [lon, lat] as [number, number]),
      0.5
    ),
  ])
);

function polylinesWithinAngularDistance(
  routePoints: readonly [number, number][],
  corridorPoints: readonly [number, number][],
  thresholdDeg: number
): boolean {
  for (const rp of routePoints) {
    for (const cp of corridorPoints) {
      if (Math.abs(rp[1] - cp[1]) > thresholdDeg + 0.1) continue;
      if (greatCircleAngularDistanceDeg(rp, cp) <= thresholdDeg) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Computes all active NARW Slow Zones, Iberian Orca Advisory Zones, and seasonal Whale Migration
 * Corridors intersected by (or within 1.0 deg / ~60 NM of) the active voyage scenario for a given month.
 */
export function computeActiveRouteMarineAdvisories(
  scenario: VoyageScenario,
  monthNum: number,
  vessel: VesselEnvelope = SUR_LA_MER_ENVELOPE
): RouteMarineAdvisorySummary {
  const m = normalizeAdvisoryMonth(monthNum);

  const slowZoneHitMap = new Map<string, SlowZoneRouteHit>();
  const orcaHitMap = new Map<string, OrcaZoneRouteHit>();
  const migrationHitMap = new Map<string, WhaleMigrationRouteHit>();

  const activeSlowZones = NARW_SLOW_ZONES.filter(
    (z) => getMarineAdvisoryActiveState(z, m) === 'active'
  );
  const activeOrShoulderOrcaZones = IBERIAN_ORCA_ZONES.map((z) => ({
    zone: z,
    state: getMarineAdvisoryActiveState(z, m),
  })).filter(
    (entry): entry is {
      zone: (typeof IBERIAN_ORCA_ZONES)[number];
      state: 'active' | 'shoulder';
    } => entry.state === 'active' || entry.state === 'shoulder'
  );
  const activeWhaleCorridors = WHALE_MIGRATION_CORRIDORS.filter((c) =>
    (WHALE_CORRIDOR_ACTIVE_MONTHS[c.id] ?? []).includes(m)
  );

  for (let legIdx = 0; legIdx < scenario.corridorRefs.length; legIdx++) {
    const ref = scenario.corridorRefs[legIdx];
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    if (!edge || edge.waypoints.length < 2) continue;

    const rawWaypoints =
      ref.direction === 'reverse'
        ? [...edge.waypoints].reverse()
        : edge.waypoints;
    const densifiedLeg = densifyGreatCircleCoords(rawWaypoints, 0.5);

    // 1. NARW Slow Zones (active in month)
    for (const zone of activeSlowZones) {
      if (polylineIntersectsPolygon(densifiedLeg, zone.polygon)) {
        const existing = slowZoneHitMap.get(zone.id);
        if (existing) {
          if (!existing.matchedLegIndexes.includes(legIdx)) {
            existing.matchedLegIndexes.push(legIdx);
          }
        } else {
          const isMandatory = isAdvisoryMandatoryForVessel(zone, vessel);
          slowZoneHitMap.set(zone.id, {
            id: zone.id,
            name: stripEmojiPrefix(zone.name),
            shortName: stripEmojiPrefix(zone.shortName),
            authority: stripEmojiPrefix(zone.authority),
            speedLimitKts: zone.speedLimitKts,
            minMandatoryLoaFt: zone.minMandatoryLoaFt,
            isMandatoryForVessel: isMandatory,
            activeWindowLabel: stripEmojiPrefix(zone.activeWindowLabel),
            applicabilityNote: formatVesselApplicabilityNote(
              zone,
              'active',
              isMandatory,
              vessel
            ),
            matchedLegIndexes: [legIdx],
            whalesHref: zone.whalesHref,
          });
        }
      }
    }

    // 2. Iberian Orca Zones (peak active or shoulder in month)
    for (const { zone, state } of activeOrShoulderOrcaZones) {
      if (polylineIntersectsPolygon(densifiedLeg, zone.polygon)) {
        const existing = orcaHitMap.get(zone.id);
        if (existing) {
          if (!existing.matchedLegIndexes.includes(legIdx)) {
            existing.matchedLegIndexes.push(legIdx);
          }
        } else {
          orcaHitMap.set(zone.id, {
            id: zone.id,
            name: stripEmojiPrefix(zone.name),
            shortName: stripEmojiPrefix(zone.shortName),
            authority: stripEmojiPrefix(zone.authority),
            activeState: state,
            activeWindowLabel: stripEmojiPrefix(zone.activeWindowLabel),
            guidance: stripEmojiPrefix(zone.guidance),
            vhfChannel: stripEmojiPrefix(zone.vhfChannel),
            matchedLegIndexes: [legIdx],
            playbookHref: zone.playbookHref,
            whalesHref: zone.whalesHref,
          });
        }
      }
    }

    // 3. Seasonal Whale Migration Corridors (<= 1.0 deg / ~60 NM proximity)
    for (const corridor of activeWhaleCorridors) {
      const corridorPts = DENSIFIED_WHALE_CORRIDOR_CACHE.get(corridor.id) ?? [];
      if (
        corridorPts.length > 0 &&
        polylinesWithinAngularDistance(
          densifiedLeg,
          corridorPts,
          WHALE_PROXIMITY_THRESHOLD_DEG
        )
      ) {
        const existing = migrationHitMap.get(corridor.id);
        if (existing) {
          if (!existing.matchedLegIndexes.includes(legIdx)) {
            existing.matchedLegIndexes.push(legIdx);
          }
        } else {
          const speciesNames = corridor.species
            .map(
              (speciesId) => SPECIES_BY_ID.get(speciesId)?.commonName ?? speciesId
            )
            .join(', ');
          migrationHitMap.set(corridor.id, {
            id: corridor.id,
            name: stripEmojiPrefix(corridor.name),
            speciesNames: stripEmojiPrefix(speciesNames),
            season: stripEmojiPrefix(corridor.season),
            color: SPECIES_BY_ID.get(corridor.species[0])?.color ?? '#0E7490',
            matchedLegIndexes: [legIdx],
            whalesHref: '/whales',
          });
        }
      }
    }
  }

  const slowZoneHits = Array.from(slowZoneHitMap.values());
  const orcaHits = Array.from(orcaHitMap.values());
  const migrationHits = Array.from(migrationHitMap.values());

  const hasMandatorySlowZone = slowZoneHits.some((h) => h.isMandatoryForVessel);
  const hasActiveOrcaZone = orcaHits.some((h) => h.activeState === 'active');

  const badges: RouteMarineAdvisoryBadge[] = [];

  if (slowZoneHits.length > 0) {
    const mandatoryHits = slowZoneHits.filter((h) => h.isMandatoryForVessel);
    let slowZoneBadgeLabel = 'NARW 10-kt Slow Zone (Voluntary)';
    if (mandatoryHits.length > 0) {
      const hasTcMandatory = mandatoryHits.some((h) => h.minMandatoryLoaFt < 50);
      const hasNoaaMandatory = mandatoryHits.some((h) => h.minMandatoryLoaFt >= 50);
      if (hasTcMandatory && hasNoaaMandatory) {
        slowZoneBadgeLabel = 'NARW 10-kt Slow Zone (Mandatory)';
      } else if (hasTcMandatory) {
        slowZoneBadgeLabel = 'NARW 10-kt Slow Zone (Mandatory >=13m)';
      } else {
        slowZoneBadgeLabel = 'NARW 10-kt Slow Zone (Mandatory >=65ft)';
      }
    }
    badges.push({
      id: 'route-narw-slow-zones',
      kind: 'narw-slow-zone',
      tone: hasMandatorySlowZone ? 'urgent' : 'caution',
      label: slowZoneBadgeLabel,
      detail: slowZoneHits.map((h) => h.shortName).join(' + '),
      count: slowZoneHits.length,
      href: '/whales',
    });
  }

  if (orcaHits.length > 0) {
    badges.push({
      id: 'route-iberian-orca',
      kind: 'iberian-orca',
      tone: hasActiveOrcaZone ? 'urgent' : 'caution',
      label: hasActiveOrcaZone
        ? 'Iberian Orca Advisory (<20m GTOA)'
        : 'Iberian Orca Shoulder (<20m GTOA)',
      detail: orcaHits.map((h) => h.shortName).join(' + '),
      count: orcaHits.length,
      href: '/playbook?tab=iberian-orca',
    });
  }

  if (migrationHits.length > 0) {
    badges.push({
      id: 'route-whale-migration',
      kind: 'whale-migration',
      tone: 'info',
      label: 'Whale Migration',
      detail:
        migrationHits.length === 1
          ? migrationHits[0].name
          : `${migrationHits.length} Active Corridors`,
      count: migrationHits.length,
      href: '/whales',
    });
  }

  return {
    monthNum: m,
    slowZoneHits,
    orcaHits,
    migrationHits,
    totalActiveHits:
      slowZoneHits.length + orcaHits.length + migrationHits.length,
    hasMandatorySlowZone,
    hasActiveOrcaZone,
    badges,
  };
}
