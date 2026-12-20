import { describe, it, expect } from 'vitest';
import {
  calculateDistanceNM,
  calculateBearing,
  projectMercator,
  unprojectMercator,
  getBoatPosition,
  getWindVector,
  LON_MIN,
  LON_MAX,
  LAT_MIN,
  LAT_MAX,
} from '@/lib/voyage-math';
import { ROUTE_TRACK, PORT_TRACK_INDICES } from '@/data/route-track';

describe('voyage-math', () => {
  describe('calculateDistanceNM', () => {
    it('returns 0 for identical coordinates', () => {
      const dist = calculateDistanceNM(34.40, -119.69, 34.40, -119.69);
      expect(dist).toBeCloseTo(0, 1);
    });

    it('calculates realistic distance between Santa Barbara and Cabo San Lucas', () => {
      // Direct great-circle line is ~830 NM (coastal sailing route is ~860 NM)
      const dist = calculateDistanceNM(34.40, -119.69, 22.88, -109.91);
      expect(dist).toBeGreaterThan(800);
      expect(dist).toBeLessThan(870);
    });

    it('is symmetric regardless of start/end direction', () => {
      const d1 = calculateDistanceNM(34.40, -119.69, 40.63, 14.60);
      const d2 = calculateDistanceNM(40.63, 14.60, 34.40, -119.69);
      expect(d1).toBeCloseTo(d2, 2);
    });
  });

  describe('calculateBearing', () => {
    it('returns ~0° (or 360°) for due North travel', () => {
      const brng = calculateBearing(10, -50, 20, -50);
      expect(brng).toBeCloseTo(0, 0);
    });

    it('returns ~90° for due East travel along the equator', () => {
      const brng = calculateBearing(0, -50, 0, -40);
      expect(brng).toBeCloseTo(90, 0);
    });

    it('returns ~180° for due South travel', () => {
      const brng = calculateBearing(20, -50, 10, -50);
      expect(brng).toBeCloseTo(180, 0);
    });
  });

  describe('projectMercator and unprojectMercator', () => {
    const W = 1000;
    const H = 500;

    it('projects within screen bounds for valid voyage coordinates', () => {
      const [x, y] = projectMercator(-119.69, 34.40, W, H);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(W);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(H);
    });

    it('round-trips project and unproject accurately', () => {
      const testCoords = [
        { lon: -119.69, lat: 34.40 }, // Santa Barbara
        { lon: -78.82, lat: 9.55 },   // Panama
        { lon: -28.62, lat: 38.53 },  // Azores
        { lon: 14.60, lat: 40.63 },   // Amalfi
      ];

      testCoords.forEach(({ lon, lat }) => {
        const [x, y] = projectMercator(lon, lat, W, H);
        const [uLon, uLat] = unprojectMercator(x, y, W, H);
        expect(uLon).toBeCloseTo(lon, 2);
        expect(uLat).toBeCloseTo(lat, 2);
      });
    });
  });

  describe('getBoatPosition', () => {
    it('returns Santa Barbara at progress 0', () => {
      const pos = getBoatPosition(0, ROUTE_TRACK, PORT_TRACK_INDICES);
      expect(pos.leg).toBe(0);
      expect(pos.frac).toBeCloseTo(0, 2);
      expect(pos.lon).toBeCloseTo(-119.69, 1);
      expect(pos.lat).toBeCloseTo(34.40, 1);
    });

    it('returns Amalfi Coast at progress 1100', () => {
      const pos = getBoatPosition(1100, ROUTE_TRACK, PORT_TRACK_INDICES);
      expect(pos.leg).toBe(10);
      expect(pos.frac).toBeCloseTo(1, 2);
      expect(pos.lon).toBeCloseTo(14.60, 1);
      expect(pos.lat).toBeCloseTo(40.63, 1);
    });

    it('clamps progress cleanly outside 0..1100 range', () => {
      const neg = getBoatPosition(-50, ROUTE_TRACK, PORT_TRACK_INDICES);
      expect(neg.lon).toBeCloseTo(-119.69, 1);

      const over = getBoatPosition(1200, ROUTE_TRACK, PORT_TRACK_INDICES);
      expect(over.lon).toBeCloseTo(14.60, 1);
    });

    it('produces valid compass heading degrees between 0 and 360', () => {
      for (let p = 0; p <= 1100; p += 100) {
        const pos = getBoatPosition(p, ROUTE_TRACK, PORT_TRACK_INDICES);
        expect(pos.headingDegrees).toBeGreaterThanOrEqual(0);
        expect(pos.headingDegrees).toBeLessThan(360);
      }
    });
  });

  describe('getWindVector', () => {
    it('returns southward following wind for Baja coast', () => {
      const vec = getWindVector(-115, 25, 11.2);
      expect(vec.u).toBeGreaterThan(0);
      expect(vec.v).toBeGreaterThan(0);
    });

    it('returns westward trade wind for tropical Atlantic', () => {
      const vec = getWindVector(-50, 18, 14.0);
      expect(vec.u).toBeLessThan(0); // blowing westward
    });

    it('returns clock-wise Azores High swirl components', () => {
      // North of Azores High -> should blow east (u > 0)
      const northVec = getWindVector(-35, 42, 17.5);
      expect(northVec.u).toBeGreaterThan(0);
    });
  });
});
