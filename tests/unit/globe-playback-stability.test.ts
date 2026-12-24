import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildBoatFeatureGeoJSON,
  buildSailedTrackGeoJSON,
} from '@/lib/globe-geojson';

const ROOT = process.cwd();

describe('Blue Dot Voyage Playback Stability (Regression Suite)', () => {
  it('keeps SatelliteGlobeMap WebGL initialization independent of unstable callback props', () => {
    const globeSource = readFileSync(
      join(ROOT, 'src/components/home/SatelliteGlobeMap.tsx'),
      'utf-8'
    );
    const canvasSource = readFileSync(
      join(ROOT, 'src/components/home/OceanMapCanvas.tsx'),
      'utf-8'
    );

    // Regression guard: onWebGLError must be accessed via a ref inside map init,
    // never listed in the MapLibre initialization useEffect dependency array.
    expect(globeSource).toContain('onWebGLErrorRef');
    expect(globeSource).not.toMatch(/\[\s*flyIntoHarbor\s*,\s*onWebGLError/);

    // Regression guard: OceanMapCanvas must not pass an inline arrow function for onWebGLError.
    expect(canvasSource).not.toContain('onWebGLError={() =>');
    expect(canvasSource).toContain('useCallback');
  });

  it('does not rebuild all 70+ anchorages GeoJSON on every progress animation frame', () => {
    const globeSource = readFileSync(
      join(ROOT, 'src/components/home/SatelliteGlobeMap.tsx'),
      'utf-8'
    );

    // Anchorages source update must only depend on activePortIndex and isMapLoaded
    expect(globeSource).toMatch(
      /anchSrc\?\.setData\(buildAnchoragesGeoJSON\(activePortIndex\)\);\s*\}, \[activePortIndex, isMapLoaded\]\);/
    );
  });

  it('keeps FlatChartCanvas animation loop mounted without restarting on every progress tick', () => {
    const flatSource = readFileSync(
      join(ROOT, 'src/components/home/FlatChartCanvas.tsx'),
      'utf-8'
    );

    expect(flatSource).toContain('renderStateRef');
    expect(flatSource).not.toMatch(
      /cancelAnimationFrame\(animId\);\s*\}, \[progress,/
    );
  });

  it('produces continuous finite vessel coordinates and sailed tracks across the full 0..1100 two-ocean crossing', () => {
    let prevLon = -Infinity;
    let prevTrackLen = 0;

    for (let progress = 0; progress <= 1100; progress += 25) {
      const boat = buildBoatFeatureGeoJSON(progress);
      const sailed = buildSailedTrackGeoJSON(progress);
      const [lon, lat] = boat.geometry.coordinates;

      expect(Number.isFinite(lon)).toBe(true);
      expect(Number.isFinite(lat)).toBe(true);
      expect(lon).toBeGreaterThanOrEqual(-121);
      expect(lon).toBeLessThanOrEqual(16);
      expect(lat).toBeGreaterThanOrEqual(6);
      expect(lat).toBeLessThanOrEqual(43);

      expect(sailed.geometry.type).toBe('LineString');
      if (sailed.geometry.type !== 'LineString') {
        throw new Error('Expected LineString');
      }
      expect(sailed.geometry.coordinates.length).toBeGreaterThanOrEqual(2);
      if (progress > 0) {
        expect(sailed.geometry.coordinates.length).toBeGreaterThanOrEqual(prevTrackLen);
      }
      prevTrackLen = sailed.geometry.coordinates.length;
      prevLon = lon;
    }

    // Finishes at Amalfi Coast, Italy
    expect(prevLon).toBeCloseTo(14.6, 1);
  });
});
