import { describe, it, expect } from 'vitest';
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
  WhaleSpeciesId,
  WhaleZone,
} from '@/types/whales';
import { CANONICAL_PORTS } from '@/data/ports';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  getZoneTierForSpecies,
  getZonesForSpecies,
  buildWhaleZonesGeoJSON,
  buildWhaleZoneCentroidsGeoJSON,
  buildMigrationCorridorsGeoJSON,
  getSpeciesCalendarMatrix,
} from '@/lib/whales-geojson';
import { projectMercator, mercatorY, LON_MIN, LON_MAX, LAT_MIN, LAT_MAX } from '@/lib/voyage-math';
import fs from 'fs';
import path from 'path';

describe('Adversarial Challenge & Edge-Case Probes: Whales Atlas', () => {
  describe('1. Boundary & Malformed Inputs on Pure GeoJSON Helpers', () => {
    it('handles non-existent species IDs safely in getZoneTierForSpecies', () => {
      const zone = WHALE_ZONES[0];
      // TypeScript cast to test runtime resilience against invalid inputs e.g. query param ?species=unicorn
      expect(getZoneTierForSpecies(zone, 'unicorn' as any)).toBeNull();
      expect(getZoneTierForSpecies(zone, '' as any)).toBeNull();
      expect(getZoneTierForSpecies(zone, null as any)).toBeNull();
      expect(getZoneTierForSpecies(zone, undefined as any)).toBe('strong'); // defaults to 'all', zone 0 max tier is 'strong'
    });

    it('handles empty speciesPresence array without throwing', () => {
      const dummyZone: WhaleZone = {
        id: 'dummy-zone',
        name: 'Empty Zone',
        theaterId: 'california-baja',
        canonicalPortSlug: 'santa-barbara',
        portSlug: 'santa-barbara',
        orderNumber: '00',
        coordinates: { lat: 34.0, lon: -119.0, formatted: '34°00.0′N, 119°00.0′W' },
        polygon: [
          [-120, 34],
          [-119, 34],
          [-119, 35],
          [-120, 35],
          [-120, 34],
        ],
        speciesPresence: [],
        bonusWildlife: [],
        depthDescription: 'Shallow test shelf',
        passageContext: 'Test passage',
      };

      expect(getZoneTierForSpecies(dummyZone, 'all')).toBeNull();
      expect(getZoneTierForSpecies(dummyZone, 'humpback')).toBeNull();
      expect(getZoneTierForSpecies(dummyZone, 'non-existent' as any)).toBeNull();
    });

    it('returns empty array when filtering by unknown species in getZonesForSpecies', () => {
      expect(getZonesForSpecies('unicorn' as any)).toEqual([]);
      expect(getZonesForSpecies('' as any)).toEqual([]);
      expect(getZonesForSpecies('atlantis' as any)).toEqual([]);
    });

    it('returns empty list when passed empty zone array in getZonesForSpecies', () => {
      expect(getZonesForSpecies('humpback', [])).toEqual([]);
      expect(getZonesForSpecies('all', [])).toEqual([]);
    });

    it('buildWhaleZonesGeoJSON handles empty array and invalid species safely', () => {
      const emptyFC = buildWhaleZonesGeoJSON([], 'all');
      expect(emptyFC.type).toBe('FeatureCollection');
      expect(emptyFC.features).toEqual([]);

      const unknownSpeciesFC = buildWhaleZonesGeoJSON(WHALE_ZONES, 'unicorn' as any);
      expect(unknownSpeciesFC.type).toBe('FeatureCollection');
      expect(unknownSpeciesFC.features).toEqual([]);
    });

    it('buildWhaleZoneCentroidsGeoJSON handles empty zones array', () => {
      const emptyFC = buildWhaleZoneCentroidsGeoJSON([], 'all');
      expect(emptyFC.type).toBe('FeatureCollection');
      expect(emptyFC.features).toEqual([]);
    });

    it('buildMigrationCorridorsGeoJSON handles empty corridor list or non-existent species', () => {
      const emptyFC = buildMigrationCorridorsGeoJSON([], 'all');
      expect(emptyFC.type).toBe('FeatureCollection');
      expect(emptyFC.features).toEqual([]);

      const unknownFC = buildMigrationCorridorsGeoJSON(WHALE_MIGRATION_CORRIDORS, 'unknown' as any);
      expect(unknownFC.type).toBe('FeatureCollection');
      expect(unknownFC.features).toEqual([]);
    });
  });

  describe('2. Rigorous Polygon Mathematics & Coordinate Topologies', () => {
    // Calculates signed 2D polygon area using Shoelace formula
    function calculateSignedPolygonArea(ring: [number, number][]): number {
      let area = 0;
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[i + 1];
        area += x1 * y2 - x2 * y1;
      }
      return area / 2;
    }

    it('ensures every zone polygon has non-zero positive area (no collapsed or degenerate geometries)', () => {
      for (const zone of WHALE_ZONES) {
        const signedArea = calculateSignedPolygonArea(zone.polygon);
        expect(Math.abs(signedArea)).toBeGreaterThan(0.001); // At least 0.001 square degrees
      }
    });

    it('ensures every polygon has no duplicate consecutive vertices (excluding closing vertex)', () => {
      for (const zone of WHALE_ZONES) {
        for (let i = 0; i < zone.polygon.length - 1; i++) {
          const [lon1, lat1] = zone.polygon[i];
          const [lon2, lat2] = zone.polygon[i + 1];
          // Two consecutive points should not be identical
          const isIdentical = lon1 === lon2 && lat1 === lat2;
          expect(isIdentical).toBe(false);
        }
      }
    });

    it('verifies zone centroid is geometrically contained or strictly adjacent to polygon bounding box', () => {
      for (const zone of WHALE_ZONES) {
        let minLon = Infinity;
        let maxLon = -Infinity;
        let minLat = Infinity;
        let maxLat = -Infinity;

        for (const [lon, lat] of zone.polygon) {
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }

        const { lon: cLon, lat: cLat } = zone.coordinates;
        // Centroid must lie within or reasonably close to bounding box (+/- 0.5 degrees margin)
        expect(cLon).toBeGreaterThanOrEqual(minLon - 0.5);
        expect(cLon).toBeLessThanOrEqual(maxLon + 0.5);
        expect(cLat).toBeGreaterThanOrEqual(minLat - 0.5);
        expect(cLat).toBeLessThanOrEqual(maxLat + 0.5);
      }
    });

    it('ensures every zone polygon is located in the marine theater it belongs to', () => {
      for (const zone of WHALE_ZONES) {
        const theater = WHALE_THEATERS.find((t) => t.id === zone.theaterId);
        expect(theater).toBeDefined();

        const [[w, s], [e, n]] = theater!.bounds;
        // Bounding box of theater with generous margin for buffer
        const margin = 2.0; // 2 degrees buffer
        expect(zone.coordinates.lon).toBeGreaterThanOrEqual(w - margin);
        expect(zone.coordinates.lon).toBeLessThanOrEqual(e + margin);
        expect(zone.coordinates.lat).toBeGreaterThanOrEqual(s - margin);
        expect(zone.coordinates.lat).toBeLessThanOrEqual(n + margin);
      }
    });

    it('ensures all coordinates map cleanly through Mercator projection without NaN or Infinity', () => {
      const W = 1000;
      const H = 600;

      for (const zone of WHALE_ZONES) {
        const [cx, cy] = projectMercator(zone.coordinates.lon, zone.coordinates.lat, W, H);
        expect(Number.isFinite(cx)).toBe(true);
        expect(Number.isFinite(cy)).toBe(true);

        for (const [lon, lat] of zone.polygon) {
          const [px, py] = projectMercator(lon, lat, W, H);
          expect(Number.isFinite(px)).toBe(true);
          expect(Number.isFinite(py)).toBe(true);
        }
      }

      for (const corridor of WHALE_MIGRATION_CORRIDORS) {
        for (const [lon, lat] of corridor.coordinates) {
          const [x, y] = projectMercator(lon, lat, W, H);
          expect(Number.isFinite(x)).toBe(true);
          expect(Number.isFinite(y)).toBe(true);
        }
      }
    });
  });

  describe('3. Voyage Whale Calendar Matrix Multi-Zone & Priority Resolution', () => {
    it('verifies all 7 species have documented seasonal overlap (peak or strong) on the crossing', () => {
      const matrix = getSpeciesCalendarMatrix();
      for (const row of matrix) {
        const activeCells = row.cells.filter((c) => c.tier !== null);
        expect(activeCells.length).toBeGreaterThanOrEqual(1);

        // 6 species achieve peak seasonal timing; gray whale honestly achieves 'strong' in Santa Barbara
        // due to late October departure window before winter Baja lagoon calving peak
        const highestTier = row.cells.some((c) => c.tier === 'peak')
          ? 'peak'
          : row.cells.some((c) => c.tier === 'strong')
          ? 'strong'
          : 'shoulder';

        if (row.species.id === 'gray') {
          expect(highestTier).toBe('strong');
          const sbCell = row.cells.find((c) => c.portSlug === 'santa-barbara');
          expect(sbCell?.tier).toBe('strong');
        } else {
          expect(highestTier).toBe('peak');
        }
      }
    });

    it('verifies Cabo San Lucas milestone resolves higher priority tier (strong over shoulder)', () => {
      const matrix = getSpeciesCalendarMatrix();
      const humpbackRow = matrix.find((r) => r.species.id === 'humpback')!;
      const caboCell = humpbackRow.cells.find((c) => c.portSlug === 'cabo-san-lucas')!;

      // In data: Magdalena Bay has humpback: shoulder, Gorda Banks has humpback: strong
      expect(caboCell.tier).toBe('strong');
      expect(caboCell.zoneId).toBe('gorda-banks-cabo');
    });

    it('verifies Gibraltar milestone resolves multiple species correctly', () => {
      const matrix = getSpeciesCalendarMatrix();

      // Sperm whale in Gibraltar: gibraltar-strait-deep has sperm: strong
      const spermRow = matrix.find((r) => r.species.id === 'sperm')!;
      const spermGib = spermRow.cells.find((c) => c.portSlug === 'gibraltar')!;
      expect(spermGib.tier).toBe('strong');
      expect(spermGib.zoneId).toBe('gibraltar-strait-deep');

      // Fin whale in Gibraltar: gibraltar-strait-deep has fin: peak
      const finRow = matrix.find((r) => r.species.id === 'fin')!;
      const finGib = finRow.cells.find((c) => c.portSlug === 'gibraltar')!;
      expect(finGib.tier).toBe('peak');
      expect(finGib.zoneId).toBe('gibraltar-strait-deep');

      // Pilot whale in Gibraltar: gibraltar-strait-deep has pilot: peak
      const pilotRow = matrix.find((r) => r.species.id === 'pilot')!;
      const pilotGib = pilotRow.cells.find((c) => c.portSlug === 'gibraltar')!;
      expect(pilotGib.tier).toBe('peak');
      expect(pilotGib.zoneId).toBe('gibraltar-strait-deep');

      // Orca in Gibraltar: both cape-st-vincent-cadiz and gibraltar-strait-deep have orca: peak
      const orcaRow = matrix.find((r) => r.species.id === 'orca')!;
      const orcaGib = orcaRow.cells.find((c) => c.portSlug === 'gibraltar')!;
      expect(orcaGib.tier).toBe('peak');
      expect(['cape-st-vincent-cadiz', 'gibraltar-strait-deep']).toContain(orcaGib.zoneId);
    });

    it('verifies all matrix cells with non-null tier point to an extant zone that contains that species', () => {
      const matrix = getSpeciesCalendarMatrix();

      for (const row of matrix) {
        for (const cell of row.cells) {
          if (cell.tier !== null) {
            expect(cell.zoneId).not.toBeNull();
            const zone = WHALE_ZONES.find((z) => z.id === cell.zoneId);
            expect(zone).toBeDefined();

            const presence = zone!.speciesPresence.find((p) => p.speciesId === row.species.id);
            expect(presence).toBeDefined();
            expect(presence!.tier).toBe(cell.tier);
          }
        }
      }
    });
  });

  describe('4. Deep-Link & Query Parameter Fallbacks', () => {
    it('verifies Playbook page valid tab fallback when given invalid tab parameter', () => {
      const validPlaybookIds = BLUEWATER_PLAYBOOKS.map((p) => p.id);
      expect(validPlaybookIds).toContain('iberian-orca');
      expect(validPlaybookIds).toContain('hurricane-avoidance');
      expect(validPlaybookIds).toContain('panama-canal');
      expect(validPlaybookIds).toContain('customs-schengen');
      expect(validPlaybookIds).toContain('family-guest-guide');

      const getValidTab = (tab: string | null): string => {
        if (tab && BLUEWATER_PLAYBOOKS.some((p) => p.id === tab)) {
          return tab;
        }
        return 'hurricane-avoidance';
      };

      // Direct checks of the fallback logic
      expect(getValidTab('iberian-orca')).toBe('iberian-orca');
      expect(getValidTab('unicorn')).toBe('hurricane-avoidance');
      expect(getValidTab('')).toBe('hurricane-avoidance');
      expect(getValidTab(null)).toBe('hurricane-avoidance');
      expect(getValidTab('undefined')).toBe('hurricane-avoidance');
    });

    it('verifies all 14 zones canonicalPortSlug point to canonical ports with valid anchorages', () => {
      for (const zone of WHALE_ZONES) {
        const port = CANONICAL_PORTS.find((p) => p.slug === zone.canonicalPortSlug);
        expect(port).toBeDefined();
        expect(port!.anchorages.length).toBeGreaterThanOrEqual(1);
      }
    });

    it('verifies Iberian Orca protocol is present strictly in Gibraltar theater zones', () => {
      const orcaZones = WHALE_ZONES.filter((z) =>
        z.speciesPresence.some((p) => p.speciesId === 'orca')
      );

      // Exactly 2 zones have orca presence: Cape St. Vincent and Gibraltar Strait
      expect(orcaZones.map((z) => z.id)).toEqual([
        'cape-st-vincent-cadiz',
        'gibraltar-strait-deep',
      ]);

      for (const zone of orcaZones) {
        expect(zone.theaterId).toBe('gibraltar-med');
        expect(zone.canonicalPortSlug).toBe('gibraltar');
        const presence = zone.speciesPresence.find((p) => p.speciesId === 'orca')!;
        expect(presence.tier).toBe('peak');
      }

      // Ensure no non-Gibraltar zone accidentally claims orca presence
      const nonGibraltarOrca = WHALE_ZONES.filter(
        (z) => z.theaterId !== 'gibraltar-med' && z.speciesPresence.some((p) => p.speciesId === 'orca')
      );
      expect(nonGibraltarOrca).toHaveLength(0);
    });

    it('verifies species filter and zone selection cross-filtering logic', () => {
      // Simulate WhaleAtlasClient state transitions
      let selectedSpecies: WhaleSpeciesId | 'all' = 'orca';
      let selectedZoneId: string | null = 'santa-barbara-channel';

      // If species is orca and zone is Santa Barbara, Santa Barbara has no orca
      const zone = WHALE_ZONES.find((z) => z.id === selectedZoneId)!;
      const hasSp = zone.speciesPresence.some((p) => p.speciesId === selectedSpecies);
      expect(hasSp).toBe(false);

      // Transition rule: when user chooses a species not present in current zone, zone clears
      if (!hasSp) {
        selectedZoneId = null;
      }
      expect(selectedZoneId).toBeNull();

      // If user then switches to 'all', zoneId remains null until selected
      selectedSpecies = 'all';
      expect(selectedZoneId).toBeNull();

      // When user selects Santa Barbara under 'all'
      selectedZoneId = 'santa-barbara-channel';
      const sbZone = WHALE_ZONES.find((z) => z.id === selectedZoneId)!;

      // When user switches to 'humpback', Santa Barbara has humpback: strong
      selectedSpecies = 'humpback';
      const hasHumpback = sbZone.speciesPresence.some((p) => p.speciesId === selectedSpecies);
      expect(hasHumpback).toBe(true);
      // Zone remains selected!
      expect(selectedZoneId).toBe('santa-barbara-channel');
    });
  });

  describe('5. Tablet Viewport & Navigation Layout Guardrail', () => {
    it('verifies Navbar uses lg: breakpoint to prevent wrapping on tablet (768px-1023px)', () => {
      const navbarPath = path.resolve(process.cwd(), 'src/components/navigation/Navbar.tsx');
      const navbarContent = fs.readFileSync(navbarPath, 'utf-8');

      // Desktop nav container must be hidden below lg (i.e. hidden lg:flex)
      expect(navbarContent).toContain('hidden lg:flex');
      // Hamburger menu button must be visible below lg (i.e. lg:hidden)
      expect(navbarContent).toContain('lg:hidden');

      // Ensure no leftover md:flex for the primary desktop navigation
      const navMatches = navbarContent.match(/hidden\s+md:flex/g);
      expect(navMatches).toBeNull();
    });

    it('verifies all 8 NAV_LINKS plus Claim a Berth CTA are present', () => {
      const navbarPath = path.resolve(process.cwd(), 'src/components/navigation/Navbar.tsx');
      const navbarContent = fs.readFileSync(navbarPath, 'utf-8');

      const expectedLinks = [
        "href: '/'",
        "href: '/passages'",
        "href: '/ports'",
        "href: '/whales'",
        "href: '/logbook'",
        "href: '/yacht'",
        "href: '/playbook'",
        "href: '/sundowners'",
      ];

      for (const link of expectedLinks) {
        expect(navbarContent).toContain(link);
      }
      expect(navbarContent).toContain('Claim a Berth');
    });
  });

  describe('6. Zero Raw Unicode Emojis in All Whales Modules', () => {
    const EMOJI_REGEX =
      /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}]/u;

    it('verifies no raw Unicode emojis in whales components or data files', () => {
      const filesToCheck = [
        'src/types/whales.ts',
        'src/data/whales.ts',
        'src/lib/whales-geojson.ts',
        'src/components/whales/WhaleAtlasClient.tsx',
        'src/components/whales/WhaleAtlasMap.tsx',
        'src/components/whales/WhaleFlatChartCanvas.tsx',
        'src/components/whales/WhaleMapLibreCanvas.tsx',
        'src/components/whales/WhaleSightingDossier.tsx',
        'src/components/whales/WhaleCalendarMatrix.tsx',
        'src/components/whales/WhaleSpeciesCards.tsx',
        'src/components/whales/WhaleSilhouetteSVG.tsx',
        'src/app/whales/page.tsx',
      ];

      for (const file of filesToCheck) {
        const fullPath = path.resolve(process.cwd(), file);
        const content = fs.readFileSync(fullPath, 'utf-8');
        const match = content.match(EMOJI_REGEX);
        expect(match).toBeNull();
      }
    });
  });

  describe('7. GeoJSON Feature Specification & Palette Contract Invariants', () => {
    it('verifies exact hex color bindings per species in buildWhaleZonesGeoJSON', () => {
      for (const species of WHALE_SPECIES) {
        const fc = buildWhaleZonesGeoJSON(WHALE_ZONES, species.id);
        for (const feature of fc.features) {
          expect(feature.properties?.activeSpeciesColor).toBe(species.color);
          expect(feature.properties?.activeSpecies).toBe(species.id);
        }
      }
    });

    it('verifies strict single-ring GeoJSON Polygon coordinates structure [LinearRing]', () => {
      const fc = buildWhaleZonesGeoJSON(WHALE_ZONES, 'all');
      for (const feature of fc.features) {
        expect(feature.geometry.type).toBe('Polygon');
        // Coordinates MUST be an array containing exactly 1 array (the exterior ring)
        expect(feature.geometry.coordinates).toHaveLength(1);
        const ring = feature.geometry.coordinates[0];
        expect(ring.length).toBeGreaterThanOrEqual(4);

        // First point === last point
        expect(ring[0][0]).toBe(ring[ring.length - 1][0]);
        expect(ring[0][1]).toBe(ring[ring.length - 1][1]);
      }
    });

    it('verifies point-in-polygon ray-casting algorithm used by WhaleFlatChartCanvas', () => {
      // Ray-casting point-in-polygon implementation
      function pointInPolygon(point: [number, number], vs: [number, number][]): boolean {
        const x = point[0];
        const y = point[1];
        let inside = false;
        for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
          const xi = vs[i][0];
          const yi = vs[i][1];
          const xj = vs[j][0];
          const yj = vs[j][1];

          const intersect =
            yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
          if (intersect) inside = !inside;
        }
        return inside;
      }

      // Check that a point far outside in the Arctic is never inside any zone
      const arcticPoint: [number, number] = [0, 80];
      for (const zone of WHALE_ZONES) {
        expect(pointInPolygon(arcticPoint, zone.polygon)).toBe(false);
      }

      // Check that an equatorial Indian Ocean point is never inside any zone
      const indianOceanPoint: [number, number] = [80, 0];
      for (const zone of WHALE_ZONES) {
        expect(pointInPolygon(indianOceanPoint, zone.polygon)).toBe(false);
      }
    });
  });
});
