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
    let activeSpeciesColor = defaultColor;

    if (activeSpecies === 'all' && zone.speciesPresence.length > 0) {
      // When viewing all, use coastal teal or first peak species color
      const peakPresence = zone.speciesPresence.find((p) => p.tier === 'peak');
      if (peakPresence) {
        const peakSp = WHALE_SPECIES.find((s) => s.id === peakPresence.speciesId);
        if (peakSp) {
          activeSpeciesColor = peakSp.color;
        }
      }
    }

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
    let activeSpeciesColor = defaultColor;

    if (activeSpecies === 'all' && zone.speciesPresence.length > 0) {
      const peakPresence = zone.speciesPresence.find((p) => p.tier === 'peak');
      if (peakPresence) {
        const peakSp = WHALE_SPECIES.find((s) => s.id === peakPresence.speciesId);
        if (peakSp) {
          activeSpeciesColor = peakSp.color;
        }
      }
    }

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
