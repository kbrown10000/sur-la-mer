import { describe, expect, it } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { VOYAGE_B1_SCENARIO } from '@/data/network/voyage-presets';
import {
  getBasinHazardHeat,
  getHazardStatusLabel,
  MULTI_BASIN_HAZARD_ZONES,
} from '@/lib/climatology-field';
import { buildStormZonesGeoJSON } from '@/lib/globe-geojson';
import {
  buildCurrentArrowsGeoJSON,
  buildSeasonalGateCorridorsGeoJSON,
  buildSeasonalHazardsGeoJSON,
  buildWindVectorGridGeoJSON,
  getMonthClimatologyBrief,
  resolveOverlayYear,
  stripEmojiPrefix,
} from '@/lib/voyage-chart-overlays';

const RAW_EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe('Voyage Chart Overlays (Phase 1)', () => {
  describe('stripEmojiPrefix & getHazardStatusLabel', () => {
    it('strips leading and embedded Unicode emojis while preserving clean nautical text', () => {
      expect(stripEmojiPrefix('\u{1F300} Caribbean Hurricane Belt')).toBe(
        'Caribbean Hurricane Belt'
      );
      expect(stripEmojiPrefix('\u{1F9CA} Grand Banks Icebergs & Fog')).toBe(
        'Grand Banks Icebergs & Fog'
      );
      expect(stripEmojiPrefix('\u{1F4A8} Great Lakes Gales & Ice')).toBe(
        'Great Lakes Gales & Ice'
      );
      expect(stripEmojiPrefix('St. Lawrence Seaway Lock Closure')).toBe(
        'St. Lawrence Seaway Lock Closure'
      );
      expect(stripEmojiPrefix('')).toBe('');
    });

    it('adds St. Lawrence Seaway lock-closure & Cape Hatteras gale zones while keeping 2-zone flagship default', () => {
      expect(buildStormZonesGeoJSON(9).features).toHaveLength(2);

      const seawayZone = MULTI_BASIN_HAZARD_ZONES.find(
        (z) => z.basin === 'st_lawrence_seaway'
      );
      const eastCoastZone = MULTI_BASIN_HAZARD_ZONES.find(
        (z) => z.basin === 'us_east_coast'
      );

      expect(seawayZone).toBeDefined();
      expect(seawayZone?.hazardKind).toBe('lock-closure');
      expect(eastCoastZone).toBeDefined();
      expect(eastCoastZone?.hazardKind).toBe('gale');

      const febLocks = getHazardStatusLabel(
        'st_lawrence_seaway',
        getBasinHazardHeat(2, 'st_lawrence_seaway')
      );
      expect(febLocks.severity).toBe('high');
      expect(febLocks.category).toBe('locks');
      expect(febLocks.statusLabel).toBe('Locks Closed / Winter Freeze');

      const julLocks = getHazardStatusLabel(
        'st_lawrence_seaway',
        getBasinHazardHeat(7, 'st_lawrence_seaway')
      );
      expect(julLocks.severity).toBe('clear');
      expect(julLocks.statusLabel).toBe('Seasonal Clear Window');

      const janHatteras = getHazardStatusLabel(
        'us_east_coast',
        getBasinHazardHeat(1, 'us_east_coast')
      );
      expect(janHatteras.severity).toBe('high');
      expect(janHatteras.category).toBe('gale');
      expect(janHatteras.statusLabel).toBe('Winter Gale Belt');

      const sepHurricane = getHazardStatusLabel(
        'atlantic',
        getBasinHazardHeat(9, 'atlantic')
      );
      expect(sepHurricane.severity).toBe('high');
      expect(sepHurricane.category).toBe('hurricane');
      expect(sepHurricane.statusLabel).toBe('Peak Hurricane Corridor');

      const febIce = getHazardStatusLabel(
        'st_lawrence_estuary',
        getBasinHazardHeat(2, 'st_lawrence_estuary')
      );
      expect(febIce.severity).toBe('high');
      expect(febIce.category).toBe('ice');
      expect(febIce.statusLabel).toBe('Sea Ice & Icebergs');
    });
  });

  describe('buildCurrentArrowsGeoJSON', () => {
    it('emits finite ribbons and oriented chevron arrowheads for Gulf Stream and St. Lawrence outflow', () => {
      const fc = buildCurrentArrowsGeoJSON();
      const ribbons = fc.features.filter((f) => f.properties.kind === 'ribbon');
      const arrows = fc.features.filter((f) => f.properties.kind === 'arrow');

      expect(ribbons.length).toBeGreaterThanOrEqual(8);
      expect(arrows.length).toBeGreaterThan(ribbons.length);

      const gulfStreamArrows = arrows.filter((f) =>
        /Gulf Stream/i.test(f.properties.name)
      );
      const stLawrenceArrows = arrows.filter((f) =>
        /St\. Lawrence/i.test(f.properties.name)
      );
      expect(gulfStreamArrows.length).toBeGreaterThanOrEqual(2);
      expect(stLawrenceArrows.length).toBeGreaterThanOrEqual(2);

      // Verify Gulf Stream sets generally N/NE/ENE and St. Lawrence outflow sets generally NE/E/ESE
      expect(
        gulfStreamArrows.some((f) => /^(N|NNE|NE|ENE|E)$/.test(f.properties.directionLabel))
      ).toBe(true);
      expect(
        stLawrenceArrows.some((f) => /^(NE|ENE|E|ESE)$/.test(f.properties.directionLabel))
      ).toBe(true);

      for (const feat of fc.features) {
        expect(RAW_EMOJI_REGEX.test(feat.properties.name)).toBe(false);
        expect(feat.properties.speedKts).toBeGreaterThan(0);

        const lines =
          feat.geometry.type === 'LineString'
            ? [feat.geometry.coordinates]
            : feat.geometry.coordinates;
        for (const seg of lines) {
          for (const [lon, lat] of seg) {
            expect(Number.isFinite(lon)).toBe(true);
            expect(Number.isFinite(lat)).toBe(true);
            expect(lon).toBeGreaterThanOrEqual(-180);
            expect(lon).toBeLessThanOrEqual(180);
            expect(lat).toBeGreaterThanOrEqual(-90);
            expect(lat).toBeLessThanOrEqual(90);
          }
        }
      }
    });
  });

  describe('buildWindVectorGridGeoJSON', () => {
    it('captures realistic Jan vs Jul seasonal wind shift across US East Coast and Gulf of Mexico', () => {
      const eastCoastBounds = {
        lonMin: -82,
        lonMax: -68,
        latMin: 26,
        latMax: 42,
      };
      const janGrid = buildWindVectorGridGeoJSON(eastCoastBounds, 1, 6);
      const julGrid = buildWindVectorGridGeoJSON(eastCoastBounds, 7, 6);

      const janShafts = janGrid.features.filter((f) => f.properties.kind === 'shaft');
      const julShafts = julGrid.features.filter((f) => f.properties.kind === 'shaft');
      const janHeads = janGrid.features.filter((f) => f.properties.kind === 'head');

      expect(janShafts.length).toBeGreaterThan(10);
      expect(janHeads.length).toBe(janShafts.length);

      const meanJanV =
        janShafts.reduce((sum, f) => sum + f.properties.vNorth, 0) / janShafts.length;
      const meanJulV =
        julShafts.reduce((sum, f) => sum + f.properties.vNorth, 0) / julShafts.length;

      // Winter Cape Hatteras / Gulf northers blow southward (-vNorth); summer Bermuda High blows northward (+vNorth)
      expect(meanJanV).toBeLessThan(0);
      expect(meanJulV).toBeGreaterThan(0);

      for (const feat of [...janGrid.features, ...julGrid.features]) {
        for (const [lon, lat] of feat.geometry.coordinates) {
          expect(Number.isFinite(lon)).toBe(true);
          expect(Number.isFinite(lat)).toBe(true);
        }
      }
    });
  });

  describe('buildSeasonalHazardsGeoJSON', () => {
    it('flips Sep hurricanes vs Feb sea-ice/Seaway closures and emits zero Unicode emojis across all 12 months', () => {
      const febHazards = buildSeasonalHazardsGeoJSON(2);
      const sepHazards = buildSeasonalHazardsGeoJSON(9);

      const febSeaway = febHazards.features.find(
        (f) => f.properties.basin === 'st_lawrence_seaway'
      );
      const febEstuary = febHazards.features.find(
        (f) => f.properties.basin === 'st_lawrence_estuary'
      );
      const febAtlantic = febHazards.features.find(
        (f) => f.properties.basin === 'atlantic'
      );

      expect(febSeaway?.properties.severity).toBe('high');
      expect(febSeaway?.properties.isDangerous).toBe(true);
      expect(febSeaway?.properties.statusLabel).toBe('Locks Closed / Winter Freeze');
      expect(febEstuary?.properties.severity).toBe('high');
      expect(febEstuary?.properties.statusLabel).toBe('Sea Ice & Icebergs');
      expect(febAtlantic?.properties.isDangerous).toBe(false);

      const sepAtlantic = sepHazards.features.find(
        (f) => f.properties.basin === 'atlantic'
      );
      const sepCaribbean = sepHazards.features.find(
        (f) => f.properties.basin === 'caribbean'
      );
      const sepSeaway = sepHazards.features.find(
        (f) => f.properties.basin === 'st_lawrence_seaway'
      );

      expect(sepAtlantic?.properties.severity).toBe('high');
      expect(sepAtlantic?.properties.statusLabel).toBe('Peak Hurricane Corridor');
      expect(sepCaribbean?.properties.severity).toBe('high');
      expect(sepSeaway?.properties.isDangerous).toBe(false);

      for (let m = 1; m <= 12; m++) {
        const fc = buildSeasonalHazardsGeoJSON(m);
        for (const feat of fc.features) {
          expect(RAW_EMOJI_REGEX.test(feat.properties.cleanLabel)).toBe(false);
          expect(RAW_EMOJI_REGEX.test(feat.properties.name)).toBe(false);
          expect(RAW_EMOJI_REGEX.test(feat.properties.statusLabel)).toBe(false);
          expect(feat.geometry.coordinates[0].length).toBeGreaterThanOrEqual(4);
        }
      }
    });
  });

  describe('buildSeasonalGateCorridorsGeoJSON & startDateIso year alignment', () => {
    it('flips SLSMC Seaway and Erie–Oswego seasonal gates from BLOCKED in Feb to PASS in Jul', () => {
      const seawayEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
      const erieEdge = CORRIDOR_EDGE_MAP.get('catskill-to-oswego-erie-oswego')!;

      const febGates = buildSeasonalGateCorridorsGeoJSON(
        [seawayEdge, erieEdge],
        2,
        '2027-02-15'
      );
      const julGates = buildSeasonalGateCorridorsGeoJSON(
        [seawayEdge, erieEdge],
        7,
        '2027-07-15'
      );

      const febSeaway = febGates.features.find(
        (f) => f.properties.edgeId === 'montreal-to-kingston-seaway'
      );
      const febErie = febGates.features.find(
        (f) => f.properties.edgeId === 'catskill-to-oswego-erie-oswego'
      );
      expect(febSeaway?.properties.verdict).toBe('BLOCKED');
      expect(febErie?.properties.verdict).toBe('BLOCKED');

      const julSeaway = julGates.features.find(
        (f) => f.properties.edgeId === 'montreal-to-kingston-seaway'
      );
      const julErie = julGates.features.find(
        (f) => f.properties.edgeId === 'catskill-to-oswego-erie-oswego'
      );
      expect(julSeaway?.properties.verdict).toBe('PASS');
      expect(julErie?.properties.verdict).toBe('PASS');
    });

    it('aligns year-specific notices (USACE Notice 2026-020 in 2027) with modeled startDateIso year', () => {
      expect(resolveOverlayYear('2027-04-15')).toBe(2027);
      expect(resolveOverlayYear('2028-04-15')).toBe(2028);

      const okeechobeeEdge = CORRIDOR_EDGE_MAP.get('okeechobee-waterway')!;
      const apr2027 = buildSeasonalGateCorridorsGeoJSON(
        [okeechobeeEdge],
        4,
        '2027-04-15'
      );
      const apr2028 = buildSeasonalGateCorridorsGeoJSON(
        [okeechobeeEdge],
        4,
        '2028-04-15'
      );

      const ok2027 = apr2027.features.find(
        (f) => f.properties.edgeId === 'okeechobee-waterway'
      );
      const ok2028 = apr2028.features.find(
        (f) => f.properties.edgeId === 'okeechobee-waterway'
      );

      expect(ok2027?.properties.year).toBe(2027);
      expect(ok2027?.properties.verdict).toBe('BLOCKED');
      expect(ok2027?.properties.gateSummary).toMatch(/2026-020|Ortona|Franklin/i);

      expect(ok2028?.properties.year).toBe(2028);
      expect(ok2028?.properties.verdict).toBe('PASS');
    });
  });

  describe('getMonthClimatologyBrief', () => {
    it('emits emoji-free structured badges reflecting Seaway, Erie–Oswego, and Hurricane states across Feb, Jul, and Sep', () => {
      const feb = getMonthClimatologyBrief(2, VOYAGE_B1_SCENARIO, '2028-05-18');
      expect(feb.monthLabel).toBe('February');
      expect(feb.seawayOpen).toBe(false);
      expect(feb.erieOpen).toBe(false);
      expect(feb.hurricaneActive).toBe(false);

      const jul = getMonthClimatologyBrief(7, VOYAGE_B1_SCENARIO, '2028-05-18');
      expect(jul.monthLabel).toBe('July');
      expect(jul.seawayOpen).toBe(true);
      expect(jul.erieOpen).toBe(true);

      const sep = getMonthClimatologyBrief(9, VOYAGE_B1_SCENARIO, '2028-05-18');
      expect(sep.monthLabel).toBe('September');
      expect(sep.hurricaneActive).toBe(true);
      expect(sep.hurricaneSeverity).toBe('high');
      expect(sep.ariaValueText).toMatch(/September.*Hurricane/i);

      for (let m = 1; m <= 12; m++) {
        const brief = getMonthClimatologyBrief(m, VOYAGE_B1_SCENARIO, 2028);
        const hazards = buildSeasonalHazardsGeoJSON(m);
        expect(brief.activeHazardsCount).toBe(
          hazards.features.filter((f) => f.properties.isDangerous).length
        );
        expect(RAW_EMOJI_REGEX.test(brief.ariaValueText)).toBe(false);
        expect(brief.summaryBadges.length).toBeGreaterThanOrEqual(3);
        for (const badge of brief.summaryBadges) {
          expect(['hurricane', 'ice', 'locks', 'wind']).toContain(badge.iconKind);
          expect(RAW_EMOJI_REGEX.test(badge.label)).toBe(false);
          expect(RAW_EMOJI_REGEX.test(badge.detail)).toBe(false);
        }
      }
    });
  });

  describe('Phase 1 hardening regressions', () => {
    it('clamps out-of-range numeric years in resolveOverlayYear to 2027 fallback and keeps Feb Seaway BLOCKED', () => {
      expect(resolveOverlayYear(1e9)).toBe(2027);
      expect(resolveOverlayYear(-1e9)).toBe(2027);
      expect(resolveOverlayYear(1899)).toBe(2027);
      expect(resolveOverlayYear(2201)).toBe(2027);
      expect(resolveOverlayYear(2028)).toBe(2028);

      const seawayEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
      for (const extremeYear of [1e9, -1e9]) {
        const febGates = buildSeasonalGateCorridorsGeoJSON(
          [seawayEdge],
          2,
          extremeYear
        );
        const febSeaway = febGates.features.find(
          (f) => f.properties.edgeId === 'montreal-to-kingston-seaway'
        );
        expect(febSeaway?.properties.year).toBe(2027);
        expect(febSeaway?.properties.verdict).toBe('BLOCKED');
      }

      // Low 0000..0099 and extreme 9999 ISO year strings must NOT expand via Date.UTC(+1900)
      const invalidIsoInputs = [
        '0000-01-01',
        '0002-04-15',
        '0020-04-15',
        '0050-04-15',
        '0099-12-31',
        ' 0050-04-15 ',
        '9999-01-01',
      ] as const;
      for (const isoInput of invalidIsoInputs) {
        expect(resolveOverlayYear(isoInput)).toBe(2027);
        const febGates = buildSeasonalGateCorridorsGeoJSON(
          [seawayEdge],
          2,
          isoInput
        );
        const febSeaway = febGates.features.find(
          (f) => f.properties.edgeId === 'montreal-to-kingston-seaway'
        );
        expect(febSeaway?.properties.year).toBe(2027);
        expect(febSeaway?.properties.verdict).toBe('BLOCKED');
      }
    });

    it('skips non-finite custom hazard zones cleanly with zero NaN coords and enforces exact 0.35 boundary consistency', () => {
      const customZones = [
        {
          name: 'Invalid NaN Lon Zone',
          lon: Number.NaN,
          lat: 35,
          radiusLon: 4,
          label: 'Invalid NaN Lon Zone',
          basin: 'atlantic' as const,
        },
        {
          name: 'Invalid Inf Lat Zone',
          lon: -70,
          lat: Number.POSITIVE_INFINITY,
          radiusLon: 4,
          label: 'Invalid Inf Lat Zone',
          basin: 'atlantic' as const,
        },
        {
          name: 'Invalid Zero Radius Zone',
          lon: -70,
          lat: 35,
          radiusLon: 0,
          label: 'Invalid Zero Radius Zone',
          basin: 'atlantic' as const,
        },
        {
          name: 'Valid Custom Zone',
          lon: -70,
          lat: 35,
          radiusLon: 4,
          label: 'Valid Custom Zone',
          basin: 'atlantic' as const,
        },
      ];

      const fc = buildSeasonalHazardsGeoJSON(9, customZones);
      expect(fc.features).toHaveLength(1);
      expect(fc.features[0].properties.cleanLabel).toBe('Valid Custom Zone');
      for (const [lon, lat] of fc.features[0].geometry.coordinates[0]) {
        expect(Number.isFinite(lon)).toBe(true);
        expect(Number.isFinite(lat)).toBe(true);
      }

      // Exact 0.35 boundary must classify as moderate (non-clear) consistently
      const atBoundary = getHazardStatusLabel('atlantic', 0.35, 9);
      expect(atBoundary.severity).toBe('moderate');
      expect(atBoundary.severity !== 'clear').toBe(true);

      const belowBoundary = getHazardStatusLabel('atlantic', 0.3499, 9);
      expect(belowBoundary.severity).toBe('clear');

      for (let m = 1; m <= 12; m++) {
        const allZones = buildSeasonalHazardsGeoJSON(m);
        for (const feat of allZones.features) {
          expect(feat.properties.isDangerous).toBe(
            feat.properties.severity !== 'clear'
          );
        }
      }
    });

    it('labels us_east_coast Aug-Oct hurricane peak accurately while keeping Winter Gale Belt for winter and 2-arg callers', () => {
      const sepEastCoast = getHazardStatusLabel('us_east_coast', 0.86, 9);
      expect(sepEastCoast).toEqual({
        severity: 'high',
        category: 'hurricane',
        statusLabel: 'Hurricane & Coastal Storm Belt',
      });

      // Wrapped multi-year month (21 -> 9) and mid-October fractional month (10.2) match getBasinHazardHeat
      const wrappedSepEastCoast = getHazardStatusLabel('us_east_coast', 0.86, 21);
      expect(wrappedSepEastCoast).toEqual({
        severity: 'high',
        category: 'hurricane',
        statusLabel: 'Hurricane & Coastal Storm Belt',
      });

      const midOctEastCoast = getHazardStatusLabel('us_east_coast', 0.72, 10.2);
      expect(midOctEastCoast).toEqual({
        severity: 'high',
        category: 'hurricane',
        statusLabel: 'Hurricane & Coastal Storm Belt',
      });

      const janEastCoast = getHazardStatusLabel('us_east_coast', 0.86, 1);
      expect(janEastCoast).toEqual({
        severity: 'high',
        category: 'gale',
        statusLabel: 'Winter Gale Belt',
      });

      // Backward-compatible 2-arg signature
      const legacyTwoArg = getHazardStatusLabel('us_east_coast', 0.86);
      expect(legacyTwoArg).toEqual({
        severity: 'high',
        category: 'gale',
        statusLabel: 'Winter Gale Belt',
      });

      // Verify buildSeasonalHazardsGeoJSON propagates monthNum to us_east_coast polygon
      const sepPolygon = buildSeasonalHazardsGeoJSON(9).features.find(
        (f) => f.properties.basin === 'us_east_coast'
      );
      expect(sepPolygon?.properties.category).toBe('hurricane');
      expect(sepPolygon?.properties.statusLabel).toBe(
        'Hurricane & Coastal Storm Belt'
      );

      const janPolygon = buildSeasonalHazardsGeoJSON(1).features.find(
        (f) => f.properties.basin === 'us_east_coast'
      );
      expect(janPolygon?.properties.category).toBe('gale');
      expect(janPolygon?.properties.statusLabel).toBe('Winter Gale Belt');
    });
  });
});
