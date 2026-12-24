import { describe, it, expect } from 'vitest';
import {
  getBasinWindVector,
  getBasinHazardHeat,
  MULTI_BASIN_CURRENTS,
  MULTI_BASIN_HAZARD_ZONES,
} from '@/lib/climatology-field';
import { getWindVector } from '@/lib/voyage-math';
import {
  getWindVectorAt,
  getStormHeat,
  buildStormZonesGeoJSON,
  buildCurrentsGeoJSON,
} from '@/lib/globe-geojson';

describe('Unified Multi-Basin Climatology Field (Phase 3 / Task 3.1)', () => {
  describe('getBasinWindVector & Y-Axis Sign Contract', () => {
    it('enforces geographic (+vNorth = North) vs screen-space (+v = South) Y-sign negation contract', () => {
      // Baja California NW trades blowing SE: +uEast, -vNorth
      const geo = getBasinWindVector(-115, 25, 11.2);
      const globe = getWindVectorAt(-115, 25, 11.2);
      const screen = getWindVector(-115, 25, 11.2);

      expect(geo.uEast).toBeGreaterThan(0);
      expect(geo.vNorth).toBeLessThan(0);

      // globe-geojson keeps geographic Y-up
      expect(globe.dx).toBe(geo.uEast);
      expect(globe.dy).toBe(geo.vNorth);
      expect(globe.dy).toBeLessThan(0);

      // voyage-math explicitly negates v = -vNorth for screen-space Y-down
      expect(screen.u).toBe(geo.uEast);
      expect(screen.v).toBe(-geo.vNorth);
      expect(screen.v).toBeGreaterThan(0);
    });

    it('models realistic seasonal winds across all North America, Atlantic, and Med basins', () => {
      // Caribbean & Tropical Atlantic Trades (NE/ENE blowing WSW)
      const trades = getBasinWindVector(-50, 18, 14.0);
      expect(trades.uEast).toBeLessThan(0);
      expect(trades.vNorth).toBeLessThan(0);

      // Canary Trade-Wind Belt (14°-28°N, -30°..-10°) in winter Nov-Apr
      const canaryTrades = getBasinWindVector(-18, 24, 12.0);
      expect(canaryTrades.uEast).toBeLessThan(0);
      expect(canaryTrades.vNorth).toBeLessThan(0);

      // Gulf of Mexico / America: winter northers vs summer ESE trades
      const gulfWinter = getBasinWindVector(-89, 25, 1.5);
      expect(gulfWinter.vNorth).toBeLessThan(0);
      const gulfSummer = getBasinWindVector(-89, 25, 7.0);
      expect(gulfSummer.uEast).toBeLessThan(0);
      expect(gulfSummer.vNorth).toBeGreaterThan(0);

      // U.S. East Coast / Cape Hatteras: winter NW gales vs May SW Gulf Stream flow
      const hatterasWinter = getBasinWindVector(-74, 35, 1.5);
      expect(hatterasWinter.uEast).toBeGreaterThan(0);
      expect(hatterasWinter.vNorth).toBeLessThan(0);
      const hatterasMay = getBasinWindVector(-74, 35, 5.5);
      expect(hatterasMay.uEast).toBeGreaterThan(0);
      expect(hatterasMay.vNorth).toBeGreaterThan(0);

      // North Atlantic westerlies & Azores High (must satisfy legacy globe-geojson magnitude > 0.2)
      const azoresNorth = getBasinWindVector(-35, 42, 17.5);
      expect(azoresNorth.uEast).toBeGreaterThan(0);
      const midAtlantic = getBasinWindVector(-45, 38, 17.5);
      expect(Math.hypot(midAtlantic.uEast, midAtlantic.vNorth)).toBeGreaterThan(0.2);

      // Grand Banks / Gulf of St. Lawrence (summer SW vs winter W/NW gales)
      const grandBanksSummer = getBasinWindVector(-58, 47, 7.0);
      expect(grandBanksSummer.uEast).toBeGreaterThan(0);
      expect(grandBanksSummer.vNorth).toBeGreaterThan(0);
      const grandBanksWinter = getBasinWindVector(-58, 47, 1.5);
      expect(grandBanksWinter.uEast).toBeGreaterThan(0.5);
      expect(grandBanksWinter.vNorth).toBeLessThan(0);

      // St. Lawrence Estuary / River (48°N Tadoussac summer SW)
      const stLawrenceSummer = getBasinWindVector(-69.7, 48.1, 7.0);
      expect(stLawrenceSummer.uEast).toBeGreaterThan(0);
      expect(stLawrenceSummer.vNorth).toBeGreaterThan(0);

      // Great Lakes / Toronto (43.6°N, -79.4°W: summer SW breeze vs November gale)
      const lakeOntarioSummer = getBasinWindVector(-79.4, 43.6, 7.0);
      expect(lakeOntarioSummer.uEast).toBeGreaterThan(0);
      expect(lakeOntarioSummer.vNorth).toBeGreaterThan(0);
      const lakeOntarioNov = getBasinWindVector(-79.4, 43.6, 11.0);
      expect(lakeOntarioNov.uEast).toBeGreaterThan(0.5);
      expect(lakeOntarioNov.vNorth).toBeLessThan(0);

      // Western Mediterranean (Mistral NW blowing SE)
      const medMistral = getBasinWindVector(5.0, 41.0, 7.0);
      expect(medMistral.uEast).toBeGreaterThan(0);
      expect(medMistral.vNorth).toBeLessThan(0);
    });

    it('returns finite vectors even for extreme or non-finite inputs', () => {
      for (const [lon, lat, m] of [
        [180, 90, 0],
        [-180, -90, -5],
        [NaN, Infinity, NaN],
      ]) {
        const v = getBasinWindVector(lon, lat, m);
        expect(Number.isFinite(v.uEast)).toBe(true);
        expect(Number.isFinite(v.vNorth)).toBe(true);
      }

      // Must normalize signed -0 to +0 on the Azores High meridian (dx === 0)
      const azoresMeridian = getBasinWindVector(-35, 40, 3);
      expect(Object.is(azoresMeridian.vNorth, -0)).toBe(false);
      expect(Object.is(azoresMeridian.uEast, -0)).toBe(false);
    });
  });

  describe('getBasinHazardHeat', () => {
    it('preserves flagship tropical cyclone heat curves for east_pacific and atlantic', () => {
      expect(getBasinHazardHeat(9, 'atlantic')).toBeGreaterThan(0.6);
      expect(getBasinHazardHeat(9, 'east_pacific')).toBeGreaterThan(0.6);
      expect(getBasinHazardHeat(14, 'east_pacific')).toBeLessThan(0.15);
      expect(getBasinHazardHeat(14, 'atlantic')).toBeLessThan(0.15);

      // globe-geojson getStormHeat delegates identically
      expect(getStormHeat(9, 'atlantic')).toBe(getBasinHazardHeat(9, 'atlantic'));
      expect(getStormHeat(14, 'east_pacific')).toBe(getBasinHazardHeat(14, 'east_pacific'));
    });

    it('models northern sea ice, icebergs, Seaway closures, and Great Lakes autumn gales in [0, 1]', () => {
      // Gulf of St. Lawrence sea ice in Feb vs ice-free Jul
      expect(getBasinHazardHeat(2, 'st_lawrence_estuary')).toBeGreaterThan(0.8);
      expect(getBasinHazardHeat(5.5, 'st_lawrence_estuary')).toBeGreaterThan(0.4); // May icebergs/fog
      expect(getBasinHazardHeat(7.5, 'st_lawrence_estuary')).toBeLessThan(0.2);

      // St. Lawrence Seaway locks closed in Jan vs open in Jul
      expect(getBasinHazardHeat(1, 'st_lawrence_seaway')).toBeGreaterThan(0.8);
      expect(getBasinHazardHeat(7, 'st_lawrence_seaway')).toBeLessThan(0.15);

      // Great Lakes: winter freeze & Nov gales high; Jul calm
      expect(getBasinHazardHeat(2, 'great_lakes')).toBeGreaterThan(0.8);
      expect(getBasinHazardHeat(11, 'great_lakes')).toBeGreaterThan(0.5);
      expect(getBasinHazardHeat(7, 'great_lakes')).toBeLessThan(0.2);

      // Cape Hatteras / US East Coast: winter gales & Sep hurricanes high; May low
      expect(getBasinHazardHeat(1, 'us_east_coast')).toBeGreaterThan(0.6);
      expect(getBasinHazardHeat(9, 'us_east_coast')).toBeGreaterThan(0.6);
      expect(getBasinHazardHeat(5.2, 'us_east_coast')).toBeLessThan(0.2);

      // Gulf of Mexico & Caribbean: Sep peak high, Apr calm
      expect(getBasinHazardHeat(9, 'gulf_of_mexico')).toBeGreaterThan(0.7);
      expect(getBasinHazardHeat(4, 'gulf_of_mexico')).toBeLessThan(0.15);
      expect(getBasinHazardHeat(9, 'caribbean')).toBeGreaterThan(0.7);

      // All basins bounded in [0, 1] across all 12 months
      const basins = [
        'east_pacific',
        'atlantic',
        'gulf_of_mexico',
        'caribbean',
        'us_east_coast',
        'north_atlantic',
        'st_lawrence_estuary',
        'st_lawrence_seaway',
        'great_lakes',
        'mediterranean',
      ];
      for (const basin of basins) {
        for (let m = 1; m <= 12; m++) {
          const heat = getBasinHazardHeat(m, basin);
          expect(heat).toBeGreaterThanOrEqual(0);
          expect(heat).toBeLessThanOrEqual(1);
        }
      }
    });
  });

  describe('MULTI_BASIN_CURRENTS & MULTI_BASIN_HAZARD_ZONES', () => {
    it('exports finite multi-basin ocean/river currents including Loop, Labrador, St. Lawrence, and Canary', () => {
      expect(MULTI_BASIN_CURRENTS.length).toBeGreaterThanOrEqual(8);
      const names = MULTI_BASIN_CURRENTS.map((c) => c.name).join(' | ');
      expect(names).toMatch(/Gulf Stream/i);
      expect(names).toMatch(/Loop Current/i);
      expect(names).toMatch(/Labrador/i);
      expect(names).toMatch(/St\. Lawrence/i);
      expect(names).toMatch(/Canary/i);

      for (const curr of MULTI_BASIN_CURRENTS) {
        expect(curr.speedKts).toBeGreaterThan(0);
        expect(curr.points.length).toBeGreaterThanOrEqual(3);
        for (const [lon, lat] of curr.points) {
          expect(Number.isFinite(lon)).toBe(true);
          expect(Number.isFinite(lat)).toBe(true);
          expect(lon).toBeGreaterThanOrEqual(-180);
          expect(lon).toBeLessThanOrEqual(180);
          expect(lat).toBeGreaterThanOrEqual(-90);
          expect(lat).toBeLessThanOrEqual(90);
        }
      }

      const geo = buildCurrentsGeoJSON(MULTI_BASIN_CURRENTS);
      expect(geo.features).toHaveLength(MULTI_BASIN_CURRENTS.length);
    });

    it('exports multi-basin hazard zones while preserving 2-zone flagship default in buildStormZonesGeoJSON', () => {
      expect(MULTI_BASIN_HAZARD_ZONES.length).toBeGreaterThanOrEqual(7);
      // Flagship default remains strictly 2 features
      expect(buildStormZonesGeoJSON(9).features).toHaveLength(2);

      // Multi-basin zones expand cleanly
      const multiFeb = buildStormZonesGeoJSON(2, MULTI_BASIN_HAZARD_ZONES);
      expect(multiFeb.features).toHaveLength(MULTI_BASIN_HAZARD_ZONES.length);
      const stLawrenceZone = multiFeb.features.find(
        (f) => f.properties.basin === 'st_lawrence_estuary'
      );
      expect(stLawrenceZone?.properties.isDangerous).toBe(true);
    });
  });
});
