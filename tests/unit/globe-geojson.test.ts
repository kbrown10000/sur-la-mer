import { describe, it, expect } from 'vitest';
import {
  interpolateGreatCircleSegment,
  densifyGreatCircleCoords,
  computeBearingDeg,
  buildPlannedRouteGeoJSON,
  buildSailedTrackGeoJSON,
  buildBoatFeatureGeoJSON,
  buildMilestonesGeoJSON,
  buildAnchoragesGeoJSON,
  buildPortAnchoragesGeoJSON,
  buildCoastalLegGeoJSON,
  parseFormattedCoords,
  buildCurrentsGeoJSON,
  buildStormZonesGeoJSON,
  getStormHeat,
  getWindVectorAt,
  isPointOnFrontHemisphere,
} from '@/lib/globe-geojson';
import {
  createSatelliteGlobeStyle,
  TERRAIN_SOURCE_ID,
  SATELLITE_SOURCE_ID,
} from '@/lib/maplibre-style';
import { CANONICAL_PORTS } from '@/data/ports';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { ROUTE_TRACK, PORT_TRACK_INDICES } from '@/data/route-track';
import { getBoatPosition } from '@/lib/voyage-math';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';

describe('3D Satellite Globe GeoJSON & Geometry Utilities', () => {
  it('densifies long ocean arcs along spherical great circles while preserving exact endpoints', () => {
    const bermuda: [number, number] = [-64.68, 32.38];
    const horta: [number, number] = [-28.62, 38.53];
    const seg = interpolateGreatCircleSegment(bermuda, horta, 2.5);

    expect(seg.length).toBeGreaterThan(10);
    expect(seg[0]).toEqual(bermuda);
    expect(seg[seg.length - 1]).toEqual(horta);

    // Great-circle arc between 32.38N and 38.53N curves slightly north of a naive linear midpoint
    const mid = seg[Math.floor(seg.length / 2)];
    expect(mid[1]).toBeGreaterThan(35.4);
  });

  it('builds a valid densified planned route from Santa Barbara to Amalfi Coast', () => {
    const planned = buildPlannedRouteGeoJSON();
    expect(planned.type).toBe('Feature');
    expect(planned.geometry.type).toBe('LineString');
    expect(planned.geometry.coordinates.length).toBeGreaterThan(ROUTE_TRACK.length);

    const coords = planned.geometry.coordinates;
    expect(coords[0][0]).toBeCloseTo(-119.69, 2);
    expect(coords[0][1]).toBeCloseTo(34.4, 2);
    expect(coords[coords.length - 1][0]).toBeCloseTo(14.6, 2);
    expect(coords[coords.length - 1][1]).toBeCloseTo(40.63, 2);
  });

  it('builds valid sailed track LineStrings across 0, mid-voyage, and 1100 progress', () => {
    for (const progress of [0, 350, 725, 1100]) {
      const sailed = buildSailedTrackGeoJSON(progress);
      expect(sailed.geometry.type).toBe('LineString');
      if (sailed.geometry.type !== 'LineString') {
        throw new Error('Expected LineString');
      }
      expect(sailed.geometry.coordinates.length).toBeGreaterThanOrEqual(2);

      const boat = getBoatPosition(progress, ROUTE_TRACK, PORT_TRACK_INDICES);
      const last = sailed.geometry.coordinates[sailed.geometry.coordinates.length - 1];
      expect(last[0]).toBeCloseTo(boat.lon, 2);
      expect(last[1]).toBeCloseTo(boat.lat, 2);
    }
  });

  it('builds live boat feature with valid compass heading bearing', () => {
    const startBoat = buildBoatFeatureGeoJSON(0);
    expect(startBoat.geometry.type).toBe('Point');
    expect(startBoat.properties.headingDeg).toBeGreaterThanOrEqual(0);
    expect(startBoat.properties.headingDeg).toBeLessThan(360);

    // Heading from Santa Barbara toward Cabo should be roughly SE (120–175 deg)
    expect(startBoat.properties.headingDeg).toBeGreaterThan(120);
    expect(startBoat.properties.headingDeg).toBeLessThan(175);

    // Pure cardinal bearing sanity check
    expect(computeBearingDeg(0, 0, 0, 10)).toBeCloseTo(0, 1);
    expect(computeBearingDeg(0, 0, 10, 0)).toBeCloseTo(90, 1);
  });

  it('builds all 12 canonical milestones with accurate active and visited states', () => {
    const fc = buildMilestonesGeoJSON(4, 420);
    expect(fc.features).toHaveLength(12);
    expect(fc.features.map((f) => f.properties.slug)).toEqual(CANONICAL_PORT_SLUGS);

    const active = fc.features.filter((f) => f.properties.isActive);
    expect(active).toHaveLength(1);
    expect(active[0].properties.slug).toBe('panama-san-blas');

    const visitedCount = fc.features.filter((f) => f.properties.isVisited).length;
    expect(visitedCount).toBe(5); // indices 0, 1, 2, 3, 4
  });

  it('parses both Decimal Degrees and Degrees & Decimal Minutes coordinate strings', () => {
    // Decimal Degrees (Legs 1–2 format)
    expect(parseFormattedCoords('34.40°N, 119.69°W')).toEqual({
      lat: 34.4,
      lon: -119.69,
    });

    // Degrees & Decimal Minutes with Unicode prime (Legs 3–4 format)
    const acapulco = parseFormattedCoords('16°47.8′N, 099°50.2′W');
    expect(acapulco).not.toBeNull();
    expect(acapulco!.lat).toBeCloseTo(16.7967, 3);
    expect(acapulco!.lon).toBeCloseTo(-99.8367, 3);

    // Southern & Eastern hemispheres with ASCII apostrophe + seconds
    const amalfiSouthEast = parseFormattedCoords("33°51'25\"S, 151°12'54\"E");
    expect(amalfiSouthEast).not.toBeNull();
    expect(amalfiSouthEast!.lat).toBeLessThan(-33.8);
    expect(amalfiSouthEast!.lon).toBeGreaterThan(151.2);

    // Invalid inputs return null cleanly
    expect(parseFormattedCoords('')).toBeNull();
    expect(parseFormattedCoords('invalid coords')).toBeNull();
    expect(parseFormattedCoords('95.0°N, 10.0°W')).toBeNull();
  });

  it('builds unified anchorages combining all 36+ canonical havens and deduplicated coastal stops', () => {
    const fc = buildAnchoragesGeoJSON(6);
    const totalCanonical = CANONICAL_PORTS.reduce(
      (sum, port) => sum + port.anchorages.length,
      0
    );
    expect(totalCanonical).toBeGreaterThanOrEqual(36);

    const milestoneFeatures = fc.features.filter(
      (f) => f.properties.source === 'milestone'
    );
    const coastalFeatures = fc.features.filter(
      (f) => f.properties.source === 'coastal-leg'
    );

    expect(milestoneFeatures).toHaveLength(totalCanonical);
    expect(coastalFeatures.length).toBeGreaterThanOrEqual(20);
    expect(fc.features.length).toBe(totalCanonical + coastalFeatures.length);
    expect(fc.features.length).toBeGreaterThanOrEqual(55);

    const activeMilestoneAnch = milestoneFeatures.filter(
      (f) => f.properties.isActivePort
    );
    expect(activeMilestoneAnch.length).toBe(CANONICAL_PORTS[6].anchorages.length);

    fc.features.forEach((feat) => {
      const [lon, lat] = feat.geometry.coordinates;
      expect(lon).toBeGreaterThanOrEqual(-180);
      expect(lon).toBeLessThanOrEqual(180);
      expect(lat).toBeGreaterThanOrEqual(-90);
      expect(lat).toBeLessThanOrEqual(90);
      expect(feat.properties.depthFt).toBeGreaterThan(0);
    });

    // Coastal leg stops include leg metadata and verified photography URLs
    coastalFeatures.forEach((feat) => {
      expect(feat.properties.legId).toBeTruthy();
      expect(feat.properties.legNumber).toBeGreaterThanOrEqual(1);
      expect(feat.properties.stopId).toBeTruthy();
      expect(feat.properties.imageUrl).toBeTruthy();
    });
  });

  it('resolves every single coastal stop across all COASTAL_LEG_GUIDES into valid coordinates and tracks', () => {
    expect(COASTAL_LEG_GUIDES.length).toBeGreaterThanOrEqual(4);

    COASTAL_LEG_GUIDES.forEach((leg) => {
      const { stops, track } = buildCoastalLegGeoJSON(leg);
      // Every stop in every leg must parse cleanly with zero silent drops
      expect(stops).toHaveLength(leg.stops.length);

      stops.forEach((stop) => {
        expect(stop.lat).toBeGreaterThan(-90);
        expect(stop.lat).toBeLessThan(90);
        expect(stop.lon).toBeGreaterThan(-180);
        expect(stop.lon).toBeLessThan(180);
        expect(stop.depthFt).toBeGreaterThan(0);
      });

      expect(track.geometry.type).toBe('LineString');
      expect(track.geometry.coordinates.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('builds port-scoped anchorages with accurate selection for PortCoveExplorer', () => {
    const amalfi = CANONICAL_PORTS[11];
    const fc = buildPortAnchoragesGeoJSON(amalfi, 1);
    expect(fc.features).toHaveLength(amalfi.anchorages.length);
    expect(fc.features[0].properties.isSelected).toBe(false);
    expect(fc.features[1].properties.isSelected).toBe(true);
  });

  it('builds densified ocean currents and seasonally responsive hurricane zone polygons', () => {
    const currents = buildCurrentsGeoJSON();
    expect(currents.features.length).toBeGreaterThanOrEqual(4);
    currents.features.forEach((f) => {
      expect(f.properties.speedKts).toBeGreaterThan(0);
      expect(f.geometry.coordinates.length).toBeGreaterThanOrEqual(4);
    });

    // Peak hurricane season (September -> monthNum = 9)
    const peakStorms = buildStormZonesGeoJSON(9);
    expect(peakStorms.features).toHaveLength(2);
    peakStorms.features.forEach((f) => {
      const ring = f.geometry.coordinates[0];
      expect(ring.length).toBeGreaterThan(20);
      expect(ring[0]).toEqual(ring[ring.length - 1]); // closed ring
      expect(f.properties.isDangerous).toBe(true);
    });

    // Safe winter/spring transit window (February -> monthNum = 14)
    const safeStorms = buildStormZonesGeoJSON(14);
    safeStorms.features.forEach((f) => {
      expect(f.properties.isDangerous).toBe(false);
      expect(f.properties.heat).toBeLessThan(0.15);
    });

    expect(getStormHeat(9, 'atlantic')).toBeGreaterThan(0.6);
    expect(getStormHeat(14, 'east_pacific')).toBeLessThan(0.15);
  });

  it('culls back-hemisphere points and generates non-zero wind vectors', () => {
    expect(isPointOnFrontHemisphere(-64, 26, -64, 26)).toBe(true);
    expect(isPointOnFrontHemisphere(116, -26, -64, 26)).toBe(false);

    const w = getWindVectorAt(-45, 38, 17.5);
    expect(Math.hypot(w.dx, w.dy)).toBeGreaterThan(0.2);

    expect(densifyGreatCircleCoords([[-10, 20]])).toEqual([[-10, 20]]);
  });

  it('creates a zero-API-key MapLibre style with Esri imagery, AWS Terrarium DEM, and globe projection', () => {
    const globeStyle = createSatelliteGlobeStyle({
      globe: true,
      enableInitialTerrain: false,
    });
    expect(globeStyle.version).toBe(8);
    expect(globeStyle.projection?.type).toBe('globe');
    expect(globeStyle.terrain).toBeUndefined();
    expect(globeStyle.sources[SATELLITE_SOURCE_ID]).toBeDefined();

    const demSource = globeStyle.sources[TERRAIN_SOURCE_ID] as {
      type: string;
      encoding: string;
      tiles: string[];
    };
    expect(demSource.type).toBe('raster-dem');
    expect(demSource.encoding).toBe('terrarium');
    expect(demSource.tiles[0]).toContain('elevation-tiles-prod/terrarium');

    const coveStyle = createSatelliteGlobeStyle({
      globe: false,
      enableInitialTerrain: true,
      terrainExaggeration: 1.4,
    });
    expect(coveStyle.projection?.type).toBe('mercator');
    expect(coveStyle.terrain).toEqual({
      source: TERRAIN_SOURCE_ID,
      exaggeration: 1.4,
    });
  });
});
