import type { FeatureCollection, Feature, Polygon, Point, LineString } from 'geojson';
import {
  WhaleSpeciesId,
  WhaleZone,
  WhaleMigrationCorridor,
  OverlapTier,
  WhaleCalendarRow,
  WhaleCalendarCell,
} from '@/types/whales';
import { WHALE_SPECIES, WHALE_ZONES, WHALE_MIGRATION_CORRIDORS } from '@/data/whales';
import { CANONICAL_PORTS } from '@/data/ports';

const TIER_RANK: Record<OverlapTier, number> = {
  peak: 3,
  strong: 2,
  shoulder: 1,
};

export const FULL_VOYAGE_WHALE_BOUNDS: [[number, number], [number, number]] = [
  [-122.5, 6.0],
  [16.5, 43.0],
];

/**
 * Selects the highest-tier species presence ('peak' > 'strong' > 'shoulder',
 * tie-broken by first entry in zone.speciesPresence) and returns its WHALE_SPECIES color.
 * Falls back to Coastal Teal (#0E7490) if no presence or species entry is found.
 */
export function getLeadSpeciesColorForZone(zone: WhaleZone): string {
  if (!zone.speciesPresence || zone.speciesPresence.length === 0) {
    return '#0E7490';
  }

  let leadPresence = zone.speciesPresence[0];
  let highestRank = TIER_RANK[leadPresence.tier] || 0;

  for (let i = 1; i < zone.speciesPresence.length; i++) {
    const presence = zone.speciesPresence[i];
    const rank = TIER_RANK[presence.tier] || 0;
    if (rank > highestRank) {
      highestRank = rank;
      leadPresence = presence;
    }
  }

  const sp = WHALE_SPECIES.find((s) => s.id === leadPresence.speciesId);
  return sp ? sp.color : '#0E7490';
}

/**
 * Returns the species-specific OverlapTier when filtered to an individual species,
 * or the maximum present tier in the zone when viewing 'all'.
 */
export function getZoneTierForSpecies(
  zone: WhaleZone,
  activeSpecies: WhaleSpeciesId | 'all' = 'all'
): OverlapTier | null {
  if (activeSpecies === 'all') {
    if (!zone.speciesPresence || zone.speciesPresence.length === 0) {
      return null;
    }
    let highestTier: OverlapTier | null = null;
    let highestRank = 0;
    for (const presence of zone.speciesPresence) {
      const rank = TIER_RANK[presence.tier] || 0;
      if (rank > highestRank) {
        highestRank = rank;
        highestTier = presence.tier;
      }
    }
    return highestTier;
  }

  const found = zone.speciesPresence.find((p) => p.speciesId === activeSpecies);
  return found ? found.tier : null;
}

/**
 * Filters zones that contain presence for the given species (or all zones if 'all').
 */
export function getZonesForSpecies(
  speciesId: WhaleSpeciesId | 'all' = 'all',
  zones: WhaleZone[] = WHALE_ZONES
): WhaleZone[] {
  if (speciesId === 'all') {
    return [...zones];
  }
  return zones.filter((zone) =>
    zone.speciesPresence.some((presence) => presence.speciesId === speciesId)
  );
}

const MIN_SPECIES_BOUNDS_SPAN = 0.5;

function padBoundsAxis(
  min: number,
  max: number,
  limitMin: number,
  limitMax: number
): [number, number] {
  const clampedMin = Math.max(limitMin, Math.min(limitMax, min));
  const clampedMax = Math.max(limitMin, Math.min(limitMax, max));

  if (clampedMax - clampedMin >= MIN_SPECIES_BOUNDS_SPAN) {
    return [clampedMin, clampedMax];
  }

  const mid = (clampedMin + clampedMax) / 2;
  const halfSpan = MIN_SPECIES_BOUNDS_SPAN / 2;
  let nextMin = Math.max(limitMin, mid - halfSpan);
  let nextMax = Math.min(limitMax, mid + halfSpan);

  if (nextMax - nextMin < MIN_SPECIES_BOUNDS_SPAN) {
    if (nextMin === limitMin) {
      nextMax = Math.min(limitMax, limitMin + MIN_SPECIES_BOUNDS_SPAN);
    } else if (nextMax === limitMax) {
      nextMin = Math.max(limitMin, limitMax - MIN_SPECIES_BOUNDS_SPAN);
    }
  }

  return [nextMin, nextMax];
}

/**
 * Computes [[minLon, minLat], [maxLon, maxLat]] across all polygon vertices
 * of zones matching activeSpecies, returning null when no zones match or no
 * valid polygon vertices exist. Expands axes narrower than 0.5 degrees around
 * their midpoint (clamped to [-180, 180] x [-85, 85]) for safe MapLibre fitBounds.
 */
export function computeSpeciesZonesBounds(
  activeSpecies: WhaleSpeciesId | 'all',
  zones: WhaleZone[] = WHALE_ZONES
): [[number, number], [number, number]] | null {
  const matchingZones = getZonesForSpecies(activeSpecies, zones);
  if (matchingZones.length === 0) {
    return null;
  }

  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  let hasPoint = false;

  for (const zone of matchingZones) {
    if (!zone.polygon || zone.polygon.length === 0) {
      continue;
    }
    for (const [lon, lat] of zone.polygon) {
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
        continue;
      }
      hasPoint = true;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }

  if (!hasPoint) {
    return null;
  }

  const [paddedMinLon, paddedMaxLon] = padBoundsAxis(minLon, maxLon, -180, 180);
  const [paddedMinLat, paddedMaxLat] = padBoundsAxis(minLat, maxLat, -85, 85);

  return [
    [paddedMinLon, paddedMinLat],
    [paddedMaxLon, paddedMaxLat],
  ];
}

/**
 * Builds GeoJSON FeatureCollection of Polygons for active zones.
 * Each feature includes properties: { id, name, theaterId, portSlug, tier, speciesCount, activeSpeciesColor }.
 * Note guardrail: GeoJSON Feature<Polygon> coordinates must be [zone.polygon].
 */
export function buildWhaleZonesGeoJSON(
  zones: WhaleZone[] = WHALE_ZONES,
  activeSpecies: WhaleSpeciesId | 'all' = 'all'
): FeatureCollection<Polygon> {
  const activeZones = getZonesForSpecies(activeSpecies, zones);

  let defaultColor = '#0E7490';
  if (activeSpecies !== 'all') {
    const sp = WHALE_SPECIES.find((s) => s.id === activeSpecies);
    if (sp) {
      defaultColor = sp.color;
    }
  }

  const features: Feature<Polygon>[] = activeZones.map((zone) => {
    const tier = getZoneTierForSpecies(zone, activeSpecies);
    const activeSpeciesColor =
      activeSpecies === 'all' ? getLeadSpeciesColorForZone(zone) : defaultColor;

    return {
      type: 'Feature',
      id: zone.id,
      geometry: {
        type: 'Polygon',
        coordinates: [zone.polygon],
      },
      properties: {
        id: zone.id,
        name: zone.name,
        theaterId: zone.theaterId,
        portSlug: zone.canonicalPortSlug,
        canonicalPortSlug: zone.canonicalPortSlug,
        orderNumber: zone.orderNumber,
        tier,
        speciesCount: zone.speciesPresence.length,
        activeSpeciesColor,
        activeSpecies,
        passageContext: zone.passageContext,
        depthDescription: zone.depthDescription,
      },
    };
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Builds GeoJSON FeatureCollection of Centroid Points for zone labels and pins.
 */
export function buildWhaleZoneCentroidsGeoJSON(
  zones: WhaleZone[] = WHALE_ZONES,
  activeSpecies: WhaleSpeciesId | 'all' = 'all'
): FeatureCollection<Point> {
  const activeZones = getZonesForSpecies(activeSpecies, zones);

  let defaultColor = '#0E7490';
  if (activeSpecies !== 'all') {
    const sp = WHALE_SPECIES.find((s) => s.id === activeSpecies);
    if (sp) {
      defaultColor = sp.color;
    }
  }

  const features: Feature<Point>[] = activeZones.map((zone) => {
    const tier = getZoneTierForSpecies(zone, activeSpecies);
    const activeSpeciesColor =
      activeSpecies === 'all' ? getLeadSpeciesColorForZone(zone) : defaultColor;

    return {
      type: 'Feature',
      id: `${zone.id}-centroid`,
      geometry: {
        type: 'Point',
        coordinates: [zone.coordinates.lon, zone.coordinates.lat],
      },
      properties: {
        id: zone.id,
        name: zone.name,
        theaterId: zone.theaterId,
        portSlug: zone.canonicalPortSlug,
        canonicalPortSlug: zone.canonicalPortSlug,
        orderNumber: zone.orderNumber,
        tier,
        speciesCount: zone.speciesPresence.length,
        activeSpeciesColor,
      },
    };
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Builds GeoJSON FeatureCollection of LineStrings for migration corridors.
 */
export function buildMigrationCorridorsGeoJSON(
  corridors: WhaleMigrationCorridor[] = WHALE_MIGRATION_CORRIDORS,
  activeSpecies: WhaleSpeciesId | 'all' = 'all'
): FeatureCollection<LineString> {
  const activeCorridors =
    activeSpecies === 'all'
      ? corridors
      : corridors.filter((corridor) => corridor.species.includes(activeSpecies));

  const features: Feature<LineString>[] = activeCorridors.map((corridor) => {
    let color = '#0E7490';
    if (activeSpecies !== 'all') {
      const sp = WHALE_SPECIES.find((s) => s.id === activeSpecies);
      if (sp) color = sp.color;
    } else if (corridor.species.length > 0) {
      const sp = WHALE_SPECIES.find((s) => s.id === corridor.species[0]);
      if (sp) color = sp.color;
    }

    return {
      type: 'Feature',
      id: corridor.id,
      geometry: {
        type: 'LineString',
        coordinates: corridor.coordinates,
      },
      properties: {
        id: corridor.id,
        name: corridor.name,
        season: corridor.season,
        description: corridor.description,
        species: corridor.species,
        color,
      },
    };
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Assembles the full 7 Species × 12 Milestones calendar matrix.
 * For ports with multiple zones (e.g. Cabo, Gibraltar), selects the highest present tier
 * ('peak' > 'strong' > 'shoulder') and the winning zoneId.
 */
export function getSpeciesCalendarMatrix(): WhaleCalendarRow[] {
  return WHALE_SPECIES.map((species) => {
    const cells: WhaleCalendarCell[] = CANONICAL_PORTS.map((port) => {
      const portZones = WHALE_ZONES.filter(
        (z) => z.canonicalPortSlug === port.slug || z.portSlug === port.slug
      );

      let bestTier: OverlapTier | null = null;
      let bestRank = 0;
      let winningZoneId: string | null = null;
      let winningNote: string | null = null;

      for (const zone of portZones) {
        const presence = zone.speciesPresence.find((p) => p.speciesId === species.id);
        if (presence) {
          const rank = TIER_RANK[presence.tier] || 0;
          if (rank > bestRank) {
            bestRank = rank;
            bestTier = presence.tier;
            winningZoneId = zone.id;
            winningNote = presence.seasonalNote;
          }
        }
      }

      return {
        speciesId: species.id,
        portSlug: port.slug,
        orderNumber: port.orderNumber,
        portName: port.shortName,
        arrivalWindow: port.arrivalWindow,
        tier: bestTier,
        zoneId: winningZoneId,
        seasonalNote: winningNote,
      };
    });

    return {
      species,
      cells,
    };
  });
}
