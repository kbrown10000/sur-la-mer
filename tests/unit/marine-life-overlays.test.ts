import { describe, it, expect } from 'vitest';
import {
  ALL_MARINE_ADVISORY_ZONES,
  IBERIAN_ORCA_ZONES,
  NARW_SLOW_ZONES,
  WHALE_CORRIDOR_ACTIVE_MONTHS,
} from '@/data/marine-advisories';
import {
  WHALE_MIGRATION_CORRIDORS,
  WHALE_SPECIES,
  WHALE_THEATERS,
  WHALE_ZONES,
} from '@/data/whales';
import { getZonesForSpecies } from '@/lib/whales-geojson';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { SHOAL_CRUISER_ENVELOPE } from '@/components/voyages/VesselCompatibilityRibbon';
import {
  buildMarineAdvisoryZonesGeoJSON,
  buildSeasonalWhaleCorridorsGeoJSON,
  computeActiveRouteMarineAdvisories,
  normalizeAdvisoryMonth,
  segmentIntersectsPolygon,
  segmentsIntersect,
} from '@/lib/marine-life-overlays';
import type { VesselEnvelope } from '@/types/yacht';

const RAW_EMOJI_OR_DINGBAT_REGEX =
  /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

const VESSEL_70_FT: VesselEnvelope = {
  ...SUR_LA_MER_ENVELOPE,
  id: 'expedition-ketch-70',
  name: '70 ft Bluewater Ketch (Test Profile)',
  loaMeters: 21.34,
  loaFt: 70.0,
};

function getPresetById(id: string) {
  const preset = CURATED_VOYAGE_PRESETS.find((p) => p.id === id);
  if (!preset) {
    throw new Error(`Missing curated preset: ${id}`);
  }
  return preset;
}

describe('Marine Advisories Data & Single-Source-of-Truth Integrity', () => {
  it('defines 5 NARW Slow Zones and 4 Iberian Orca Zones with valid closed finite polygons and valid month arrays', () => {
    expect(NARW_SLOW_ZONES).toHaveLength(5);
    expect(IBERIAN_ORCA_ZONES).toHaveLength(4);
    expect(ALL_MARINE_ADVISORY_ZONES).toHaveLength(9);

    for (const zone of ALL_MARINE_ADVISORY_ZONES) {
      expect(zone.polygon.length).toBeGreaterThanOrEqual(4);
      const first = zone.polygon[0];
      const last = zone.polygon[zone.polygon.length - 1];
      expect(first[0]).toBe(last[0]);
      expect(first[1]).toBe(last[1]);

      for (const [lon, lat] of zone.polygon) {
        expect(Number.isFinite(lon)).toBe(true);
        expect(Number.isFinite(lat)).toBe(true);
        expect(lon).toBeGreaterThanOrEqual(-180);
        expect(lon).toBeLessThanOrEqual(180);
        expect(lat).toBeGreaterThanOrEqual(-90);
        expect(lat).toBeLessThanOrEqual(90);
      }

      if (zone.zoneKind === 'narw-slow-zone') {
        expect(zone.activeMonths.length).toBeGreaterThan(0);
        for (const m of zone.activeMonths) {
          expect(Number.isInteger(m)).toBe(true);
          expect(m).toBeGreaterThanOrEqual(1);
          expect(m).toBeLessThanOrEqual(12);
        }
        expect(zone.speedLimitKts).toBe(10);
      } else {
        expect(zone.peakMonths.length).toBeGreaterThan(0);
        for (const m of [...zone.peakMonths, ...zone.shoulderMonths]) {
          expect(Number.isInteger(m)).toBe(true);
          expect(m).toBeGreaterThanOrEqual(1);
          expect(m).toBeLessThanOrEqual(12);
        }
        expect(zone.playbookHref).toBe('/playbook?tab=iberian-orca');
      }

      const serialized = JSON.stringify(zone);
      expect(RAW_EMOJI_OR_DINGBAT_REGEX.test(serialized)).toBe(false);
    }
  });

  it('links read-only WHALE_MIGRATION_CORRIDORS with active months and preserves locked src/data/whales.ts counts', () => {
    expect(WHALE_SPECIES).toHaveLength(7);
    expect(WHALE_THEATERS).toHaveLength(5);
    expect(WHALE_ZONES).toHaveLength(14);
    expect(WHALE_MIGRATION_CORRIDORS).toHaveLength(4);
    expect(getZonesForSpecies('orca').map((z) => z.id)).toEqual([
      'cape-st-vincent-cadiz',
      'gibraltar-strait-deep',
    ]);

    for (const corridor of WHALE_MIGRATION_CORRIDORS) {
      const months = WHALE_CORRIDOR_ACTIVE_MONTHS[corridor.id];
      expect(months, `Active months missing for ${corridor.id}`).toBeDefined();
      expect(months.length).toBeGreaterThan(0);
      for (const m of months) {
        expect(m).toBeGreaterThanOrEqual(1);
        expect(m).toBeLessThanOrEqual(12);
      }
    }
  });
});

describe('Marine Life Overlays GeoJSON & Vessel-LOA Mandatory Rules', () => {
  it('dynamically flips NARW mandatory status across 49.1 ft S/V Sur La Mer, 32 ft Shoal Cruiser, and 70 ft vessel', () => {
    // April has BOTH US East Coast NOAA SMAs (65 ft) and Transport Canada Gulf of St. Lawrence (42.65 ft / 13.0 m) active
    const surLaMerFc = buildMarineAdvisoryZonesGeoJSON(4, SUR_LA_MER_ENVELOPE);
    const shoalFc = buildMarineAdvisoryZonesGeoJSON(4, SHOAL_CRUISER_ENVELOPE);
    const largeFc = buildMarineAdvisoryZonesGeoJSON(4, VESSEL_70_FT);

    expect(surLaMerFc.features).toHaveLength(9);

    const findProp = (
      fc: ReturnType<typeof buildMarineAdvisoryZonesGeoJSON>,
      id: string
    ) => fc.features.find((f) => f.properties.id === id)?.properties;

    // 49.1 ft S/V Sur La Mer: US NOAA SMAs voluntary, Transport Canada mandatory
    expect(findProp(surLaMerFc, 'narw-mid-atlantic-sma')?.isMandatoryForVessel).toBe(false);
    expect(findProp(surLaMerFc, 'narw-southeast-calving-sma')?.isMandatoryForVessel).toBe(false);
    expect(findProp(surLaMerFc, 'narw-gulf-st-lawrence-tc')?.isMandatoryForVessel).toBe(true);

    // 32 ft Shoal Cruiser (< 42.65 ft): BOTH NOAA and Transport Canada voluntary
    expect(findProp(shoalFc, 'narw-mid-atlantic-sma')?.isMandatoryForVessel).toBe(false);
    expect(findProp(shoalFc, 'narw-gulf-st-lawrence-tc')?.isMandatoryForVessel).toBe(false);

    // 70 ft vessel (>= 65 ft): BOTH NOAA and Transport Canada mandatory
    expect(findProp(largeFc, 'narw-mid-atlantic-sma')?.isMandatoryForVessel).toBe(true);
    expect(findProp(largeFc, 'narw-gulf-st-lawrence-tc')?.isMandatoryForVessel).toBe(true);

    // Zero raw Unicode emojis anywhere in generated GeoJSON properties
    expect(RAW_EMOJI_OR_DINGBAT_REGEX.test(JSON.stringify(surLaMerFc))).toBe(false);
  });

  it('builds seasonal whale migration corridors GeoJSON synced to month scrubber', () => {
    const decFc = buildSeasonalWhaleCorridorsGeoJSON(12);
    const junFc = buildSeasonalWhaleCorridorsGeoJSON(6);

    expect(decFc.features).toHaveLength(4);
    expect(junFc.features).toHaveLength(4);

    const decActiveIds = decFc.features
      .filter((f) => f.properties.isActiveInMonth)
      .map((f) => f.properties.id);
    expect(decActiveIds).toEqual(['eastern-pacific-highway']);

    const junActiveIds = junFc.features
      .filter((f) => f.properties.isActiveInMonth)
      .map((f) => f.properties.id);
    expect(junActiveIds).toEqual([
      'western-atlantic-highway',
      'mid-atlantic-highway',
      'gibraltar-med-corridor',
    ]);

    expect(RAW_EMOJI_OR_DINGBAT_REGEX.test(JSON.stringify(junFc))).toBe(false);
  });
});

describe('Active-Route Marine Advisory Seasonality & Geometry Engine', () => {
  it('gibraltar-to-toronto-trades hits Iberian Orca, Gibraltar whale corridor & mandatory Gulf of St. Lawrence in June, and goes quiet in January', () => {
    const preset = getPresetById('gibraltar-to-toronto-trades');

    const june = computeActiveRouteMarineAdvisories(preset, 6, SUR_LA_MER_ENVELOPE);
    expect(june.orcaHits.map((h) => h.id)).toEqual(
      expect.arrayContaining([
        'orca-strait-gibraltar-tarifa',
        'orca-gulf-of-cadiz-trafalgar',
      ])
    );
    expect(june.hasActiveOrcaZone).toBe(true);
    expect(june.orcaHits.every((h) => h.activeState === 'active')).toBe(true);
    expect(june.orcaHits.every((h) => h.playbookHref === '/playbook?tab=iberian-orca')).toBe(true);

    expect(june.migrationHits.map((h) => h.id)).toContain('gibraltar-med-corridor');

    expect(june.slowZoneHits.map((h) => h.id)).toContain('narw-gulf-st-lawrence-tc');
    expect(june.hasMandatorySlowZone).toBe(true);
    expect(june.badges.length).toBe(3);
    expect(RAW_EMOJI_OR_DINGBAT_REGEX.test(JSON.stringify(june))).toBe(false);

    // October puts Gibraltar & Cadiz in shoulder season (still flagged as shoulder, not peak active)
    const october = computeActiveRouteMarineAdvisories(preset, 10, SUR_LA_MER_ENVELOPE);
    expect(october.orcaHits.length).toBeGreaterThanOrEqual(1);
    expect(october.hasActiveOrcaZone).toBe(false);
    expect(october.orcaHits.every((h) => h.activeState === 'shoulder')).toBe(true);

    // January: Iberian Orca zones and Gulf of St. Lawrence are both inactive
    const january = computeActiveRouteMarineAdvisories(preset, 1, SUR_LA_MER_ENVELOPE);
    expect(january.orcaHits).toHaveLength(0);
    expect(january.slowZoneHits).toHaveLength(0);
    expect(january.totalActiveHits).toBe(0);
    expect(january.badges).toHaveLength(0);
  });

  it('fl-to-toronto-seaway hits voluntary US East Coast SMAs in February and mandatory Gulf of St. Lawrence in August', () => {
    const preset = getPresetById('fl-to-toronto-seaway');

    const february = computeActiveRouteMarineAdvisories(preset, 2, SUR_LA_MER_ENVELOPE);
    expect(february.slowZoneHits.map((h) => h.id)).toEqual(
      expect.arrayContaining([
        'narw-southeast-calving-sma',
        'narw-mid-atlantic-sma',
      ])
    );
    expect(february.hasMandatorySlowZone).toBe(false);
    expect(february.slowZoneHits.every((h) => !h.isMandatoryForVessel)).toBe(true);

    const august = computeActiveRouteMarineAdvisories(preset, 8, SUR_LA_MER_ENVELOPE);
    expect(august.slowZoneHits.map((h) => h.id)).toEqual(['narw-gulf-st-lawrence-tc']);
    expect(august.hasMandatorySlowZone).toBe(true);
    expect(august.slowZoneHits[0].isMandatoryForVessel).toBe(true);

    // Same August route with 32 ft Shoal Cruiser flips Gulf of St. Lawrence to non-mandatory
    const augustShoal = computeActiveRouteMarineAdvisories(preset, 8, SHOAL_CRUISER_ENVELOPE);
    expect(augustShoal.slowZoneHits.map((h) => h.id)).toEqual(['narw-gulf-st-lawrence-tc']);
    expect(augustShoal.hasMandatorySlowZone).toBe(false);
  });

  it('sb-to-south-pacific hits eastern-pacific-highway in December and is clear in July', () => {
    const preset = getPresetById('sb-to-south-pacific');

    const december = computeActiveRouteMarineAdvisories(preset, 12, SUR_LA_MER_ENVELOPE);
    expect(december.migrationHits.map((h) => h.id)).toEqual(['eastern-pacific-highway']);
    expect(december.totalActiveHits).toBe(1);

    const july = computeActiveRouteMarineAdvisories(preset, 7, SUR_LA_MER_ENVELOPE);
    expect(july.migrationHits).toHaveLength(0);
    expect(july.totalActiveHits).toBe(0);
  });

  it('detects segment-through-polygon intersections even when neither endpoint lies inside the polygon', () => {
    const squareRing: [number, number][] = [
      [-70, 40],
      [-68, 40],
      [-68, 42],
      [-70, 42],
      [-70, 40],
    ];

    // Segment crosses directly through the square with both endpoints well outside
    expect(segmentIntersectsPolygon([-75, 41], [-65, 41], squareRing)).toBe(true);
    // Diagonal clipping the top-left corner (at x=-70, y=41.83; at y=42, x=-69.875) while midpoint (-70.25, 41.5) is outside
    expect(segmentIntersectsPolygon([-71, 40.5], [-69.5, 42.5], squareRing)).toBe(true);
    // Clearly outside segment
    expect(segmentIntersectsPolygon([-75, 44], [-65, 44], squareRing)).toBe(false);
  });

  it('safely normalizes edge-case month numbers (0, 13, negative, NaN, Infinity)', () => {
    expect(normalizeAdvisoryMonth(0)).toBe(12);
    expect(normalizeAdvisoryMonth(13)).toBe(1);
    expect(normalizeAdvisoryMonth(-1)).toBe(11);
    expect(normalizeAdvisoryMonth(Number.NaN)).toBe(1);
    expect(normalizeAdvisoryMonth(Number.POSITIVE_INFINITY)).toBe(1);
    expect(normalizeAdvisoryMonth(6.4)).toBe(6);
  });

  it('rejects near-collinear disjoint segments in segmentsIntersect and segmentIntersectsPolygon', () => {
    expect(
      segmentsIntersect([0, 0], [0.6, 0], [1.0, 0], [2.0, 2e-9])
    ).toBe(false);
    expect(
      segmentIntersectsPolygon(
        [-71, 40],
        [-70.4, 40],
        [
          [-70, 40],
          [-68, 40 + 2e-9],
          [-68, 42],
          [-70, 42],
          [-70, 40],
        ]
      )
    ).toBe(false);

    // Genuine T-junctions and proper crossings still return true
    expect(segmentsIntersect([0, 0], [2, 0], [1, 0], [1, 1])).toBe(true);
    expect(segmentsIntersect([0, 0], [2, 2], [0, 2], [2, 0])).toBe(true);
  });

  it('defensively clones whale corridor coordinate tuples so mutating GeoJSON never mutates WHALE_MIGRATION_CORRIDORS', () => {
    const snapshot = WHALE_MIGRATION_CORRIDORS.map((c) =>
      c.coordinates.map(([lon, lat]) => [lon, lat])
    );

    const fc = buildSeasonalWhaleCorridorsGeoJSON(6);
    for (const feature of fc.features) {
      if (feature.geometry.type === 'LineString') {
        for (const pt of feature.geometry.coordinates) {
          pt[0] = 999;
          pt[1] = -999;
        }
      } else {
        for (const seg of feature.geometry.coordinates) {
          for (const pt of seg) {
            pt[0] = 999;
            pt[1] = -999;
          }
        }
      }
    }

    const after = WHALE_MIGRATION_CORRIDORS.map((c) =>
      c.coordinates.map(([lon, lat]) => [lon, lat])
    );
    expect(after).toEqual(snapshot);
  });

  it('derives mandatory NARW badge label dynamically from the active statutory thresholds', () => {
    const preset = getPresetById('fl-to-toronto-seaway');

    // February + 70 ft vessel: NOAA-only (>=65 ft)
    const feb70 = computeActiveRouteMarineAdvisories(preset, 2, VESSEL_70_FT);
    const febBadge = feb70.badges.find((b) => b.kind === 'narw-slow-zone');
    expect(febBadge?.label).toBe('NARW 10-kt Slow Zone (Mandatory >=65ft)');

    // April + 70 ft vessel: BOTH Transport Canada (>=13m) and NOAA (>=65ft)
    const apr70 = computeActiveRouteMarineAdvisories(preset, 4, VESSEL_70_FT);
    const aprBadge = apr70.badges.find((b) => b.kind === 'narw-slow-zone');
    expect(aprBadge?.label).toBe('NARW 10-kt Slow Zone (Mandatory)');

    // August + 49.1 ft S/V Sur La Mer: Transport Canada only (>=13m)
    const aug49 = computeActiveRouteMarineAdvisories(
      preset,
      8,
      SUR_LA_MER_ENVELOPE
    );
    const augBadge = aug49.badges.find((b) => b.kind === 'narw-slow-zone');
    expect(augBadge?.label).toBe('NARW 10-kt Slow Zone (Mandatory >=13m)');
  });

  it('enforces RFC 7946 CCW winding order (positive shoelace area) and zero self-intersections on all 9 zone polygons', () => {
    for (const zone of ALL_MARINE_ADVISORY_ZONES) {
      const ring = zone.polygon;
      let twiceArea = 0;
      for (let i = 0; i < ring.length - 1; i++) {
        twiceArea += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
      }
      expect(
        twiceArea,
        `Polygon ${zone.id} must have positive (CCW) shoelace area`
      ).toBeGreaterThan(0);

      const edgeCount = ring.length - 1;
      let selfIntersections = 0;
      for (let i = 0; i < edgeCount; i++) {
        for (let j = i + 2; j < edgeCount; j++) {
          // Skip adjacent closing edge pair (first edge and last edge share vertex 0)
          if (i === 0 && j === edgeCount - 1) continue;
          if (segmentsIntersect(ring[i], ring[i + 1], ring[j], ring[j + 1])) {
            selfIntersections += 1;
          }
        }
      }
      expect(
        selfIntersections,
        `Polygon ${zone.id} must have 0 self-intersections`
      ).toBe(0);
    }
  });

  it('preserves Cape Cod Bay Massachusetts < 65 ft guidance and exact hundredths LOA formatting in applicabilityNote', () => {
    const fc = buildMarineAdvisoryZonesGeoJSON(4, SUR_LA_MER_ENVELOPE);
    const capeCodProps = fc.features.find(
      (f) => f.properties.id === 'narw-cape-cod-bay-sma'
    )?.properties;
    expect(capeCodProps?.applicabilityNote).toContain('Massachusetts');
    expect(capeCodProps?.applicabilityNote).toContain('< 65 ft');
    expect(capeCodProps?.applicabilityNote).toContain('322 CMR 12.05');

    const vesselExactTcThreshold: VesselEnvelope = {
      ...SUR_LA_MER_ENVELOPE,
      id: 'tc-threshold-13m',
      name: '13.0m Threshold Vessel',
      loaMeters: 13.0,
      loaFt: 42.65,
    };
    const tcFc = buildMarineAdvisoryZonesGeoJSON(8, vesselExactTcThreshold);
    const tcProps = tcFc.features.find(
      (f) => f.properties.id === 'narw-gulf-st-lawrence-tc'
    )?.properties;
    expect(tcProps?.isMandatoryForVessel).toBe(true);
    expect(tcProps?.applicabilityNote).toContain('42.65 ft');
    expect(tcProps?.applicabilityNote).not.toContain('42.6 ft');
  });
});
