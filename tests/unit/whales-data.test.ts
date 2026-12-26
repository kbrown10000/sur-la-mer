import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  WHALE_SPECIES,
  WHALE_THEATERS,
  WHALE_ZONES,
  WHALE_MIGRATION_CORRIDORS,
} from '@/data/whales';
import {
  WHALE_SPECIES_IDS,
  WHALE_THEATER_IDS,
  OVERLAP_TIERS,
} from '@/types/whales';
import { CANONICAL_PORTS } from '@/data/ports';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import {
  getZoneTierForSpecies,
  getZonesForSpecies,
  getLeadSpeciesColorForZone,
  computeSpeciesZonesBounds,
  FULL_VOYAGE_WHALE_BOUNDS,
  buildWhaleZonesGeoJSON,
  buildWhaleZoneCentroidsGeoJSON,
  buildMigrationCorridorsGeoJSON,
  getSpeciesCalendarMatrix,
} from '@/lib/whales-geojson';

describe('Whales Data & GeoJSON Infrastructure', () => {
  describe('1. Whale Species Dataset Integrity', () => {
    it('exports exactly 7 canonical species', () => {
      expect(WHALE_SPECIES).toHaveLength(7);
      const ids = WHALE_SPECIES.map((s) => s.id);
      expect(ids).toEqual(WHALE_SPECIES_IDS);
    });

    it('contains valid and complete metadata for every species', () => {
      const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

      for (const species of WHALE_SPECIES) {
        expect(species.id).toBeDefined();
        expect(species.commonName.trim().length).toBeGreaterThan(0);
        expect(species.scientificName.trim().length).toBeGreaterThan(0);
        expect(species.family.trim().length).toBeGreaterThan(0);
        expect(species.lengthRange.trim().length).toBeGreaterThan(0);
        expect(species.weightRange.trim().length).toBeGreaterThan(0);
        expect(species.blowDescription.trim().length).toBeGreaterThan(0);
        expect(species.blowHeightFt.trim().length).toBeGreaterThan(0);
        expect(species.diveProfile.trim().length).toBeGreaterThan(0);
        expect(species.voyageHighlight.trim().length).toBeGreaterThan(0);
        expect(species.identificationTips.length).toBeGreaterThanOrEqual(3);
        expect(species.color).toMatch(hexColorRegex);
        expect(species.strokeColor).toMatch(hexColorRegex);
        expect(species.imageUrl).toMatch(/^\/images\/whales\/[a-z-]+\.jpg$/);
        expect(species.imageAlt.trim().length).toBeGreaterThan(15);
        expect(species.imageCredit.trim().length).toBeGreaterThan(5);

        const diskPath = path.join(process.cwd(), 'public', species.imageUrl.replace(/^\//, ''));
        expect(fs.existsSync(diskPath)).toBe(true);
        expect(fs.statSync(diskPath).size).toBeGreaterThan(20_000);
      }
    });
  });

  describe('2. Whale Theaters Integrity', () => {
    it('exports exactly 5 geographic theaters', () => {
      expect(WHALE_THEATERS).toHaveLength(5);
      const ids = WHALE_THEATERS.map((t) => t.id);
      expect(ids).toEqual(WHALE_THEATER_IDS);
    });

    it('contains valid coordinates, camera angles, and bounding boxes for all theaters', () => {
      for (const theater of WHALE_THEATERS) {
        expect(theater.id).toBeDefined();
        expect(theater.name.trim().length).toBeGreaterThan(0);
        expect(theater.shortName.trim().length).toBeGreaterThan(0);
        expect(theater.subtitle.trim().length).toBeGreaterThan(0);
        expect(theater.description.trim().length).toBeGreaterThan(0);

        const [lon, lat] = theater.center;
        expect(lon).toBeGreaterThanOrEqual(-180);
        expect(lon).toBeLessThanOrEqual(180);
        expect(lat).toBeGreaterThanOrEqual(-90);
        expect(lat).toBeLessThanOrEqual(90);

        expect(theater.zoom).toBeGreaterThan(0);
        expect(theater.pitch).toBeGreaterThanOrEqual(0);

        const [[w, s], [e, n]] = theater.bounds;
        expect(w).toBeLessThan(e);
        expect(s).toBeLessThan(n);
        expect(w).toBeGreaterThanOrEqual(-180);
        expect(e).toBeLessThanOrEqual(180);
        expect(s).toBeGreaterThanOrEqual(-90);
        expect(n).toBeLessThanOrEqual(90);
      }
    });
  });

  describe('3. Habitat Zones & Milestone Coverage', () => {
    it('exports exactly 14 key habitat zones', () => {
      expect(WHALE_ZONES).toHaveLength(14);
    });

    it('ensures every zone references a valid canonical port slug', () => {
      for (const zone of WHALE_ZONES) {
        expect(CANONICAL_PORT_SLUGS).toContain(zone.canonicalPortSlug);
        expect(zone.portSlug).toBe(zone.canonicalPortSlug);
        expect(zone.name.trim().length).toBeGreaterThan(0);
        expect(zone.depthDescription.trim().length).toBeGreaterThan(0);
        expect(zone.passageContext.trim().length).toBeGreaterThan(0);
        expect(zone.bonusWildlife.length).toBeGreaterThanOrEqual(2);
      }
    });

    it('covers all 12 canonical milestones with at least one zone', () => {
      const coveredPortSlugs = new Set(WHALE_ZONES.map((z) => z.canonicalPortSlug));
      for (const port of CANONICAL_PORTS) {
        expect(coveredPortSlugs.has(port.slug)).toBe(true);
      }
    });

    it('ensures all 14 zones have closed single-ring GeoJSON polygons with >= 4 vertices', () => {
      for (const zone of WHALE_ZONES) {
        expect(zone.polygon.length).toBeGreaterThanOrEqual(4);
        const first = zone.polygon[0];
        const last = zone.polygon[zone.polygon.length - 1];
        expect(first[0]).toEqual(last[0]);
        expect(first[1]).toEqual(last[1]);

        for (const [lon, lat] of zone.polygon) {
          expect(lon).toBeGreaterThanOrEqual(-180);
          expect(lon).toBeLessThanOrEqual(180);
          expect(lat).toBeGreaterThanOrEqual(-90);
          expect(lat).toBeLessThanOrEqual(90);
        }

        expect(zone.coordinates.lon).toBeGreaterThanOrEqual(-180);
        expect(zone.coordinates.lon).toBeLessThanOrEqual(180);
        expect(zone.coordinates.lat).toBeGreaterThanOrEqual(-90);
        expect(zone.coordinates.lat).toBeLessThanOrEqual(90);
      }
    });
  });

  describe('4. Per-Species Overlap Tiers Integrity', () => {
    it('ensures all speciesPresence entries have valid species, tiers, and non-empty notes without duplicates', () => {
      for (const zone of WHALE_ZONES) {
        expect(zone.speciesPresence.length).toBeGreaterThan(0);

        const seenSpecies = new Set<string>();
        for (const presence of zone.speciesPresence) {
          expect(WHALE_SPECIES_IDS).toContain(presence.speciesId);
          expect(OVERLAP_TIERS).toContain(presence.tier);
          expect(presence.seasonalNote.trim().length).toBeGreaterThan(0);

          expect(seenSpecies.has(presence.speciesId)).toBe(false);
          seenSpecies.add(presence.speciesId);
        }
      }
    });
  });

  describe('5. Migration Corridors Integrity', () => {
    it('exports exactly 4 migration corridors', () => {
      expect(WHALE_MIGRATION_CORRIDORS).toHaveLength(4);
    });

    it('ensures every corridor has valid species and coordinate linestrings', () => {
      for (const corridor of WHALE_MIGRATION_CORRIDORS) {
        expect(corridor.id.trim().length).toBeGreaterThan(0);
        expect(corridor.name.trim().length).toBeGreaterThan(0);
        expect(corridor.species.length).toBeGreaterThan(0);
        expect(corridor.coordinates.length).toBeGreaterThanOrEqual(2);

        for (const speciesId of corridor.species) {
          expect(WHALE_SPECIES_IDS).toContain(speciesId);
        }

        for (const [lon, lat] of corridor.coordinates) {
          expect(lon).toBeGreaterThanOrEqual(-180);
          expect(lon).toBeLessThanOrEqual(180);
          expect(lat).toBeGreaterThanOrEqual(-90);
          expect(lat).toBeLessThanOrEqual(90);
        }
      }
    });
  });

  describe('6. Pure GeoJSON Logic & Matrix Helpers', () => {
    it('returns the correct OverlapTier with getZoneTierForSpecies', () => {
      const azoresZone = WHALE_ZONES.find((z) => z.id === 'azores-whale-triangle')!;
      expect(getZoneTierForSpecies(azoresZone, 'sperm')).toBe('peak');
      expect(getZoneTierForSpecies(azoresZone, 'blue')).toBe('peak');
      expect(getZoneTierForSpecies(azoresZone, 'pilot')).toBe('strong');
      expect(getZoneTierForSpecies(azoresZone, 'gray')).toBeNull();
      // 'all' returns highest tier present ('peak')
      expect(getZoneTierForSpecies(azoresZone, 'all')).toBe('peak');

      const magBayZone = WHALE_ZONES.find((z) => z.id === 'magdalena-bay-outer-baja')!;
      expect(getZoneTierForSpecies(magBayZone, 'all')).toBe('shoulder');
    });

    it('filters zones correctly with getZonesForSpecies', () => {
      const allZones = getZonesForSpecies('all');
      expect(allZones).toHaveLength(14);

      const orcaZones = getZonesForSpecies('orca');
      expect(orcaZones.length).toBe(2);
      expect(orcaZones.map((z) => z.id)).toEqual([
        'cape-st-vincent-cadiz',
        'gibraltar-strait-deep',
      ]);

      const humpbackZones = getZonesForSpecies('humpback');
      expect(humpbackZones.length).toBeGreaterThanOrEqual(5);
    });

    it('builds valid GeoJSON FeatureCollection of Polygons with buildWhaleZonesGeoJSON', () => {
      const fc = buildWhaleZonesGeoJSON(WHALE_ZONES, 'all');
      expect(fc.type).toBe('FeatureCollection');
      expect(fc.features).toHaveLength(14);

      for (const f of fc.features) {
        expect(f.type).toBe('Feature');
        expect(f.geometry.type).toBe('Polygon');
        // GeoJSON Feature<Polygon> coordinates must be Position[][]
        expect(Array.isArray(f.geometry.coordinates)).toBe(true);
        expect(Array.isArray(f.geometry.coordinates[0])).toBe(true);
        expect(f.geometry.coordinates[0].length).toBeGreaterThanOrEqual(4);
        expect(f.properties).toBeDefined();
        expect(f.properties?.id).toBeDefined();
        expect(f.properties?.portSlug).toBeDefined();
        expect(f.properties?.tier).toBeDefined();
        expect(f.properties?.speciesCount).toBeGreaterThan(0);
        expect(f.properties?.activeSpeciesColor).toBeDefined();
      }

      const orcaFc = buildWhaleZonesGeoJSON(WHALE_ZONES, 'orca');
      expect(orcaFc.features).toHaveLength(2);
      for (const f of orcaFc.features) {
        expect(f.properties?.tier).toBe('peak');
        expect(f.properties?.activeSpeciesColor).toBe('#1E293B');
      }
    });

    it('builds valid GeoJSON FeatureCollection of Centroid Points with buildWhaleZoneCentroidsGeoJSON', () => {
      const fc = buildWhaleZoneCentroidsGeoJSON(WHALE_ZONES, 'all');
      expect(fc.type).toBe('FeatureCollection');
      expect(fc.features).toHaveLength(14);

      for (const f of fc.features) {
        expect(f.type).toBe('Feature');
        expect(f.geometry.type).toBe('Point');
        expect(f.geometry.coordinates).toHaveLength(2);
        expect(f.properties?.id).toBeDefined();
      }
    });

    it('builds valid GeoJSON FeatureCollection of LineStrings with buildMigrationCorridorsGeoJSON', () => {
      const fc = buildMigrationCorridorsGeoJSON(WHALE_MIGRATION_CORRIDORS, 'all');
      expect(fc.type).toBe('FeatureCollection');
      expect(fc.features).toHaveLength(4);

      for (const f of fc.features) {
        expect(f.type).toBe('Feature');
        expect(f.geometry.type).toBe('LineString');
        expect(f.geometry.coordinates.length).toBeGreaterThanOrEqual(2);
        expect(f.properties?.name).toBeDefined();
        expect(f.properties?.season).toBeDefined();
      }

      const humpbackFc = buildMigrationCorridorsGeoJSON(
        WHALE_MIGRATION_CORRIDORS,
        'humpback'
      );
      expect(humpbackFc.features.length).toBe(2);
      expect(humpbackFc.features.map((f) => f.id)).toEqual([
        'eastern-pacific-highway',
        'western-atlantic-highway',
      ]);
    });

    it('builds the complete 7 Species × 12 Milestones calendar matrix', () => {
      const matrix = getSpeciesCalendarMatrix();
      expect(matrix).toHaveLength(7);

      for (const row of matrix) {
        expect(row.species).toBeDefined();
        expect(WHALE_SPECIES_IDS).toContain(row.species.id);
        expect(row.cells).toHaveLength(12);

        for (let i = 0; i < 12; i++) {
          const cell = row.cells[i];
          const expectedPort = CANONICAL_PORTS[i];
          expect(cell.speciesId).toBe(row.species.id);
          expect(cell.portSlug).toBe(expectedPort.slug);
          expect(cell.orderNumber).toBe(expectedPort.orderNumber);
          expect(cell.portName).toBe(expectedPort.shortName);
          expect(cell.arrivalWindow).toBe(expectedPort.arrivalWindow);

          if (cell.tier !== null) {
            expect(OVERLAP_TIERS).toContain(cell.tier);
            expect(cell.zoneId).toBeDefined();
            expect(cell.seasonalNote).toBeDefined();
          } else {
            expect(cell.zoneId).toBeNull();
            expect(cell.seasonalNote).toBeNull();
          }
        }
      }

      // Check multi-zone port resolution (Cabo San Lucas milestone 02)
      const humpbackRow = matrix.find((r) => r.species.id === 'humpback')!;
      const caboCell = humpbackRow.cells.find((c) => c.portSlug === 'cabo-san-lucas')!;
      // Gorda banks has humpback: strong while Magdalena Bay has shoulder; strong should win
      expect(caboCell.tier).toBe('strong');
      expect(caboCell.zoneId).toBe('gorda-banks-cabo');

      // Check Iberian Orca in Gibraltar milestone 10
      const orcaRow = matrix.find((r) => r.species.id === 'orca')!;
      const gibCell = orcaRow.cells.find((c) => c.portSlug === 'gibraltar')!;
      expect(gibCell.tier).toBe('peak');
      expect(gibCell.zoneId).toBe('cape-st-vincent-cadiz');
    });
  });

  describe('Gray Whale Lead-Species Coloring & Bounds', () => {
    it('uses lead species color (Burnished Brass #B08B4B) for Santa Barbara and Magdalena Bay in "all" mode', () => {
      const geo = buildWhaleZonesGeoJSON(WHALE_ZONES, 'all');
      const sb = geo.features.find((f) => f.properties?.id === 'santa-barbara-channel');
      const magBay = geo.features.find((f) => f.properties?.id === 'magdalena-bay-outer-baja');
      expect(sb?.properties?.activeSpeciesColor).toBe('#B08B4B');
      expect(magBay?.properties?.activeSpeciesColor).toBe('#B08B4B');
    });

    it('uses lead species color in centroid GeoJSON and supports fallback in getLeadSpeciesColorForZone', () => {
      const centroids = buildWhaleZoneCentroidsGeoJSON(WHALE_ZONES, 'all');
      const sbCentroid = centroids.features.find((f) => f.properties?.id === 'santa-barbara-channel');
      const magBayCentroid = centroids.features.find(
        (f) => f.properties?.id === 'magdalena-bay-outer-baja'
      );
      expect(sbCentroid?.properties?.activeSpeciesColor).toBe('#B08B4B');
      expect(magBayCentroid?.properties?.activeSpeciesColor).toBe('#B08B4B');

      const gorda = WHALE_ZONES.find((z) => z.id === 'gorda-banks-cabo')!;
      expect(getLeadSpeciesColorForZone(gorda)).toBe('#0E7490');
      expect(getLeadSpeciesColorForZone({ ...gorda, speciesPresence: [] })).toBe('#0E7490');
    });

    it('computes Pacific-only bounding box for gray whales and returns null for empty zones', () => {
      const bounds = computeSpeciesZonesBounds('gray', WHALE_ZONES);
      expect(bounds).not.toBeNull();
      expect(bounds![0][0]).toBeLessThanOrEqual(-120.4);
      expect(bounds![1][0]).toBeGreaterThanOrEqual(-109.35);
      expect(bounds![0][1]).toBeLessThanOrEqual(22.75);
      expect(bounds![1][1]).toBeGreaterThanOrEqual(34.42);
      expect(computeSpeciesZonesBounds('gray', [])).toBeNull();
    });

    it('expands degenerate, collinear, and near-zero polygon bounds to at least 0.5 degrees', () => {
      const baseZone = WHALE_ZONES.find((z) => z.id === 'santa-barbara-channel')!;

      const singlePointBounds = computeSpeciesZonesBounds('gray', [
        { ...baseZone, polygon: [[-120.0, 34.0]] },
      ]);
      expect(singlePointBounds).not.toBeNull();
      expect(singlePointBounds![1][0] - singlePointBounds![0][0]).toBeGreaterThanOrEqual(0.5);
      expect(singlePointBounds![1][1] - singlePointBounds![0][1]).toBeGreaterThanOrEqual(0.5);
      expect(singlePointBounds).toEqual([
        [-120.25, 33.75],
        [-119.75, 34.25],
      ]);

      const collinearBounds = computeSpeciesZonesBounds('gray', [
        {
          ...baseZone,
          polygon: [
            [-120.0, 34.0],
            [-120.0, 35.0],
            [-120.0, 34.0],
          ],
        },
      ]);
      expect(collinearBounds).not.toBeNull();
      expect(collinearBounds![1][0] - collinearBounds![0][0]).toBeGreaterThanOrEqual(0.5);
      expect(collinearBounds![1][1] - collinearBounds![0][1]).toBeCloseTo(1.0);

      const boundaryBounds = computeSpeciesZonesBounds('gray', [
        { ...baseZone, polygon: [[180.0, 85.0]] },
      ]);
      expect(boundaryBounds).not.toBeNull();
      expect(boundaryBounds![0][0]).toBeGreaterThanOrEqual(-180);
      expect(boundaryBounds![1][0]).toBeLessThanOrEqual(180);
      expect(boundaryBounds![0][1]).toBeGreaterThanOrEqual(-85);
      expect(boundaryBounds![1][1]).toBeLessThanOrEqual(85);
      expect(boundaryBounds![1][0] - boundaryBounds![0][0]).toBeGreaterThanOrEqual(0.5);
      expect(boundaryBounds![1][1] - boundaryBounds![0][1]).toBeGreaterThanOrEqual(0.5);
    });

    it('exports FULL_VOYAGE_WHALE_BOUNDS covering the global voyage theater', () => {
      expect(FULL_VOYAGE_WHALE_BOUNDS).toEqual([
        [-122.5, 6.0],
        [16.5, 43.0],
      ]);
    });
  });
});
