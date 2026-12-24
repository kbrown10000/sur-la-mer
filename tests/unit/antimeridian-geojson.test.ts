import { describe, it, expect } from 'vitest';
import {
  FLAGSHIP_BOUNDS,
  mercatorY,
  projectMercator,
  unprojectMercator,
  getBoatPosition,
} from '@/lib/voyage-math';
import {
  densifyGreatCircleCoords,
  splitAntimeridianCoords,
  toAntimeridianSafeGeometry,
  buildVoyageTrackGeoJSON,
  buildBoatFeatureGeoJSON,
  buildSailedTrackGeoJSON,
  buildPlannedRouteGeoJSON,
  buildMilestonesGeoJSON,
} from '@/lib/globe-geojson';
import type { GeoBounds, RouteTrackPoint } from '@/types/voyage';

describe('Dynamic Bounds, Pole Clamping, Progress Scale & Antimeridian GeoJSON (Phase 3 / Task 3.1)', () => {
  describe('Dynamic GeoBounds & Pole-Clamped Mercator Projection', () => {
    it('projects Gulf of St. Lawrence / Sept-Îles inside [0..500] with expanded high-latitude bounds', () => {
      const northernBounds: GeoBounds = {
        lonMin: -126,
        lonMax: 20.5,
        latMin: 4,
        latMax: 56,
      };
      const [x, y] = projectMercator(-64.5, 49.5, 1000, 500, northernBounds);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1000);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(500);

      // Round-trip accurately with custom bounds
      const [uLon, uLat] = unprojectMercator(x, y, 1000, 500, northernBounds);
      expect(uLon).toBeCloseTo(-64.5, 2);
      expect(uLat).toBeCloseTo(49.5, 2);
    });

    it('clamps polar latitudes (±90°) to finite Web Mercator limits without ±Infinity or NaN', () => {
      expect(Number.isFinite(mercatorY(90))).toBe(true);
      expect(Number.isFinite(mercatorY(-90))).toBe(true);
      expect(Number.isFinite(mercatorY(95))).toBe(true);

      const [sx, sy] = projectMercator(0, -90, 1000, 500, FLAGSHIP_BOUNDS);
      const [nx, ny] = projectMercator(0, 90, 1000, 500, FLAGSHIP_BOUNDS);
      expect(Number.isFinite(sx)).toBe(true);
      expect(Number.isFinite(sy)).toBe(true);
      expect(Number.isFinite(nx)).toBe(true);
      expect(Number.isFinite(ny)).toBe(true);
    });
  });

  describe('Dynamic (N-1)*100 Progress & Antimeridian-Safe getBoatPosition', () => {
    it('guards N=0 and N=1 tracks cleanly without throwing or returning NaN', () => {
      const empty = getBoatPosition(50, [], []);
      expect(empty.lon).toBe(0);
      expect(empty.lat).toBe(0);
      expect(Number.isFinite(empty.heading)).toBe(true);

      const single: RouteTrackPoint[] = [{ lon: -79.3915, lat: 43.6363, name: 'Toronto' }];
      const pos = getBoatPosition(50, single, [0]);
      expect(pos.lon).toBeCloseTo(-79.3915, 4);
      expect(pos.lat).toBeCloseTo(43.6363, 4);
      expect(pos.leg).toBe(0);
      expect(pos.frac).toBe(0);
      expect(pos.heading).toBe(0);
      expect(pos.headingDegrees).toBe(0);
    });

    it('supports arbitrary N-port tracks with dynamic maxProgress = (N-1)*100', () => {
      const fourPortTrack: RouteTrackPoint[] = [
        { lon: -80.19, lat: 25.76, name: 'Miami' },
        { lon: -63.58, lat: 44.65, name: 'Halifax' },
        { lon: -73.55, lat: 45.50, name: 'Montreal' },
        { lon: -79.39, lat: 43.64, name: 'Toronto' },
      ];
      const portIndices = [0, 1, 2, 3]; // 3 legs -> maxProgress = 300

      const atMontreal = getBoatPosition(200, fourPortTrack, portIndices);
      expect(atMontreal.lon).toBeCloseTo(-73.55, 2);
      expect(atMontreal.lat).toBeCloseTo(45.50, 2);

      // Clamping beyond 300 lands cleanly on Toronto
      const atEnd = getBoatPosition(999, fourPortTrack, portIndices);
      expect(atEnd.lon).toBeCloseTo(-79.39, 2);
      expect(atEnd.lat).toBeCloseTo(43.64, 2);
      expect(atEnd.leg).toBe(2);
      expect(atEnd.frac).toBeCloseTo(1, 2);
    });

    it('interpolates eastbound and westbound antimeridian crossings near ±180° with accurate heading (never lon=0°)', () => {
      const eastTrack: RouteTrackPoint[] = [
        { lon: 175, lat: 20 },
        { lon: -175, lat: 20 },
      ];
      const eastMid = getBoatPosition(50, eastTrack, [0, 1]);
      expect(Math.abs(eastMid.lon)).toBeGreaterThan(179); // near ±180°, NOT 0°
      expect(eastMid.lat).toBeCloseTo(20, 2);
      // headingRad ≈ 0 rad (East), NOT -π / +π (West)
      expect(Math.abs(eastMid.heading)).toBeLessThan(0.1);
      // geographic compass bearing ≈ 90° East
      expect(eastMid.headingDegrees).toBeGreaterThan(80);
      expect(eastMid.headingDegrees).toBeLessThan(100);

      const westTrack: RouteTrackPoint[] = [
        { lon: -175, lat: 20 },
        { lon: 175, lat: 20 },
      ];
      const westMid = getBoatPosition(50, westTrack, [0, 1]);
      expect(Math.abs(westMid.lon)).toBeGreaterThan(179);
      expect(Math.abs(Math.abs(westMid.heading) - Math.PI)).toBeLessThan(0.1);
      expect(westMid.headingDegrees).toBeGreaterThan(260);
      expect(westMid.headingDegrees).toBeLessThan(280);
    });
  });

  describe('buildBoatFeatureGeoJSON & Dynamic Track Builders', () => {
    it('computes accurate arrival heading (~90° East, NOT 0°) on a 1-leg eastbound track at progress = 100', () => {
      const oneLegEast: RouteTrackPoint[] = [
        { lon: -80, lat: 25 },
        { lon: -70, lat: 25 },
      ];
      const boatAtArrival = buildBoatFeatureGeoJSON(100, oneLegEast, [0, 1]);
      expect(boatAtArrival.geometry.coordinates[0]).toBeCloseTo(-70, 2);
      expect(boatAtArrival.geometry.coordinates[1]).toBeCloseTo(25, 2);
      expect(boatAtArrival.properties.headingDeg).toBeGreaterThan(85);
      expect(boatAtArrival.properties.headingDeg).toBeLessThan(95);
    });

    it('builds sailed track, planned route, and custom milestones for non-flagship multi-port tracks', () => {
      const track: RouteTrackPoint[] = [
        { lon: -80.19, lat: 25.76 },
        { lon: -63.58, lat: 44.65 },
        { lon: -79.39, lat: 43.64 },
      ];
      const planned = buildPlannedRouteGeoJSON(track, 'Miami to Toronto');
      expect(planned.geometry.type).toBe('LineString');
      expect(planned.geometry.coordinates.length).toBeGreaterThan(track.length);

      const sailed = buildSailedTrackGeoJSON(150, track, [0, 1, 2]);
      expect(sailed.geometry.type).toBe('LineString');
      expect(sailed.properties?.progress).toBe(150);

      const milestones = buildMilestonesGeoJSON(1, 150, [
        { slug: 'miami', shortName: 'Miami', name: 'Miami, FL', lon: -80.19, lat: 25.76 },
        { slug: 'halifax', shortName: 'Halifax', name: 'Halifax, NS', lon: -63.58, lat: 44.65 },
        { slug: 'toronto', shortName: 'Toronto', name: 'Toronto, ON', lon: -79.39, lat: 43.64 },
      ]);
      expect(milestones.features).toHaveLength(3);
      expect(milestones.features[1].properties.isActive).toBe(true);
      expect(milestones.features[1].properties.isVisited).toBe(true);
      expect(milestones.features[2].properties.isVisited).toBe(false);
    });
  });

  describe('Antimeridian GeoJSON Splitting (splitAntimeridianCoords & toAntimeridianSafeGeometry)', () => {
    it('keeps densifyGreatCircleCoords return type untouched for single-point and normal inputs', () => {
      expect(densifyGreatCircleCoords([[-10, 20]])).toEqual([[-10, 20]]);
      const normal = densifyGreatCircleCoords([[-80, 25], [-70, 25]], 2.5);
      expect(Array.isArray(normal[0])).toBe(true);
      expect(typeof normal[0][0]).toBe('number');
    });

    it('splits eastbound (175 -> -175) dateline crossing seamlessly at [+180, crossLat] and [-180, crossLat]', () => {
      const densified = densifyGreatCircleCoords([[175, 20], [-175, 20]], 2.5);
      const segments = splitAntimeridianCoords(densified);

      expect(segments).toHaveLength(2);
      const seg0End = segments[0][segments[0].length - 1];
      const seg1Start = segments[1][0];

      expect(seg0End[0]).toBe(180);
      expect(seg1Start[0]).toBe(-180);
      // Zero latitude gap at the antimeridian seam
      expect(seg0End[1]).toBeCloseTo(seg1Start[1], 4);
      expect(seg0End[1]).toBeGreaterThanOrEqual(20);

      // No consecutive vertices inside any segment span > 180° longitude
      for (const seg of segments) {
        for (let i = 0; i < seg.length - 1; i++) {
          expect(Math.abs(seg[i + 1][0] - seg[i][0])).toBeLessThanOrEqual(180);
        }
      }
    });

    it('splits westbound (-175 -> 175) dateline crossing seamlessly at [-180, crossLat] and [+180, crossLat]', () => {
      const segments = splitAntimeridianCoords([
        [-175, 15],
        [175, 25],
      ]);

      expect(segments).toHaveLength(2);
      const seg0End = segments[0][segments[0].length - 1];
      const seg1Start = segments[1][0];

      expect(seg0End[0]).toBe(-180);
      expect(seg1Start[0]).toBe(180);
      expect(seg0End[1]).toBeCloseTo(20, 4);
      expect(seg1Start[1]).toBeCloseTo(20, 4);
    });

    it('emits LineString for non-crossing tracks and MultiLineString for antimeridian-crossing tracks', () => {
      const normalGeom = toAntimeridianSafeGeometry([
        [-80, 25],
        [-70, 30],
      ]);
      expect(normalGeom.type).toBe('LineString');

      const crossingGeom = toAntimeridianSafeGeometry([
        [175, 20],
        [-175, 20],
      ]);
      expect(crossingGeom.type).toBe('MultiLineString');
      expect(crossingGeom.coordinates).toHaveLength(2);

      const feature = buildVoyageTrackGeoJSON(
        [
          [175, 20],
          [-175, 20],
        ],
        { name: 'Pacific Dateline Crossing' }
      );
      expect(feature.type).toBe('Feature');
      expect(feature.geometry.type).toBe('MultiLineString');
      expect(feature.properties?.name).toBe('Pacific Dateline Crossing');
    });

    it('guards NaN portIndices/lon, clamps out-of-range portIndices in buildSailedTrackGeoJSON, and emits >=2-coord RFC 7946 LineString on [180,20]->[-180,20]', () => {
      const twoPtTrack: RouteTrackPoint[] = [
        { lon: -80, lat: 25 },
        { lon: -70, lat: 35 },
      ];

      // getBoatPosition with NaN in portIndices never throws and returns finite coordinates
      const nanPos = getBoatPosition(50, twoPtTrack, [NaN, 1]);
      expect(Number.isFinite(nanPos.lon)).toBe(true);
      expect(Number.isFinite(nanPos.lat)).toBe(true);
      expect(Number.isFinite(nanPos.heading)).toBe(true);
      expect(Number.isFinite(nanPos.headingDegrees)).toBe(true);

      // projectMercator with non-finite lon returns finite screen coordinates
      const [px, py] = projectMercator(NaN, 20, 1000, 500);
      expect(Number.isFinite(px)).toBe(true);
      expect(Number.isFinite(py)).toBe(true);

      // buildSailedTrackGeoJSON clamps out-of-range portIndices [0, 999] before interpolating trackFloat
      const sailed = buildSailedTrackGeoJSON(50, twoPtTrack, [0, 999]);
      expect(sailed.geometry.type).toBe('LineString');
      if (sailed.geometry.type !== 'LineString') {
        throw new Error('Expected LineString');
      }
      const coords = sailed.geometry.coordinates;
      expect(coords.length).toBeGreaterThanOrEqual(2);
      const endCoord = coords[coords.length - 1];
      expect(endCoord[0]).toBeCloseTo(-75, 2);
      expect(endCoord[1]).toBeCloseTo(30, 2);
      // Must NOT overshoot to [-70, 35] and double back
      for (const [lon, lat] of coords) {
        expect(lon).toBeLessThanOrEqual(-74.99);
        expect(lat).toBeLessThanOrEqual(30.01);
      }

      // RFC 7946 §3.1.4: LineString must have >= 2 positions even for seam-only [[180, 20], [-180, 20]]
      const seamGeom = toAntimeridianSafeGeometry([
        [180, 20],
        [-180, 20],
      ]);
      expect(seamGeom.type).toBe('LineString');
      expect(seamGeom.coordinates.length).toBeGreaterThanOrEqual(2);
    });
  });
});
