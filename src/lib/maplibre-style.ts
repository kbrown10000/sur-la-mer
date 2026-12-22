import type { StyleSpecification } from 'maplibre-gl';

/**
 * Zero-API-key Esri World Imagery XYZ raster tiles (z0–z17, CORS-enabled).
 * Provides seamless transition from global orbital ocean bathymetry & continents
 * down to sub-meter harbor breakwaters, coral reefs, and marinas.
 */
export const ESRI_SATELLITE_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
];

/**
 * Zero-API-key Esri World Reference Overlay (subtle coastal/place labels) — optional,
 * kept lightweight so our custom nautical milestones & anchorages stay the hero.
 */
export const ESRI_BOUNDARIES_LABELS_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
];

/**
 * Zero-API-key AWS Public Elevation Terrain Tiles in Terrarium PNG encoding (z0–z15).
 * Powers 3D coastal cliffs, Santa Ynez mountains, Gibraltar Rock, Azores Pico volcano,
 * and Amalfi / Capri terrain relief in MapLibre GL JS v5/v6.
 */
export const AWS_TERRARIUM_TILES = [
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
];

export const TERRAIN_SOURCE_ID = 'terrain-dem';
export const SATELLITE_SOURCE_ID = 'esri-satellite';
export const LABELS_SOURCE_ID = 'esri-reference-labels';
export const MAPLIBRE_WORKER_URL = '/maplibre-gl-worker.js';

export interface SatelliteStyleOptions {
  /** Whether to render as a 3D globe (default true) or flat mercator */
  globe?: boolean;
  /** Whether to attach 3D terrain immediately (used on close-up port cove explorers) */
  enableInitialTerrain?: boolean;
  /** Terrain vertical exaggeration factor */
  terrainExaggeration?: number;
  /** Whether to include subtle satellite place reference labels when zoomed into harbors */
  showReferenceLabels?: boolean;
  /** Transparent sky around orbital globe (true for sunlit chartroom hero) */
  transparentSpace?: boolean;
}

/**
 * Builds a complete, self-contained MapLibre GL JS v5/v6 StyleSpecification
 * requiring zero API keys, zero accounts, and zero external style JSON fetches.
 */
export function createSatelliteGlobeStyle(
  options: SatelliteStyleOptions = {}
): StyleSpecification {
  const {
    globe = true,
    enableInitialTerrain = false,
    terrainExaggeration = 1.35,
    showReferenceLabels = true,
    transparentSpace = true,
  } = options;

  const sources: StyleSpecification['sources'] = {
    [SATELLITE_SOURCE_ID]: {
      type: 'raster',
      tiles: ESRI_SATELLITE_TILES,
      tileSize: 256,
      maxzoom: 17,
      attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    },
    [TERRAIN_SOURCE_ID]: {
      type: 'raster-dem',
      tiles: AWS_TERRARIUM_TILES,
      tileSize: 256,
      maxzoom: 15,
      encoding: 'terrarium',
      attribution: 'Elevation © Mapzen / AWS Open Data',
    },
  };

  const layers: StyleSpecification['layers'] = [
    {
      id: 'satellite-imagery-layer',
      type: 'raster',
      source: SATELLITE_SOURCE_ID,
      minzoom: 0,
      maxzoom: 22,
      paint: {
        'raster-saturation': 0.08,
        'raster-contrast': 0.06,
        'raster-brightness-min': 0.02,
      },
    },
  ];

  if (showReferenceLabels) {
    sources[LABELS_SOURCE_ID] = {
      type: 'raster',
      tiles: ESRI_BOUNDARIES_LABELS_TILES,
      tileSize: 256,
      maxzoom: 17,
    };

    layers.push({
      id: 'reference-labels-layer',
      type: 'raster',
      source: LABELS_SOURCE_ID,
      minzoom: 5,
      maxzoom: 22,
      paint: {
        'raster-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          5,
          0,
          7,
          0.55,
          12,
          0.72,
        ],
      },
    });
  }

  const style: StyleSpecification = {
    version: 8,
    name: 'S/V Sur La Mer — Sunlit Satellite Globe',
    sources,
    layers,
    projection: {
      type: globe ? 'globe' : 'mercator',
    },
    sky: transparentSpace
      ? {
          'sky-color': [
            'interpolate',
            ['linear'],
            ['zoom'],
            0,
            'rgba(242, 244, 231, 0)',
            5.5,
            'rgba(242, 244, 231, 0)',
            7.5,
            '#B9DCE3',
          ],
          'horizon-color': [
            'interpolate',
            ['linear'],
            ['zoom'],
            0,
            'rgba(130, 212, 224, 0.38)',
            5.5,
            'rgba(130, 212, 224, 0.25)',
            7.5,
            '#E3F0F0',
          ],
          'sky-horizon-blend': 0.55,
          'atmosphere-blend': [
            'interpolate',
            ['linear'],
            ['zoom'],
            0,
            0.7,
            4.5,
            0.45,
            7,
            0,
          ],
        }
      : {
          'sky-color': '#8BC5D6',
          'horizon-color': '#DCEEEF',
          'fog-color': '#E3F0F0',
          'sky-horizon-blend': 0.5,
          'fog-ground-blend': 0.92,
          'horizon-fog-blend': 0.85,
          'atmosphere-blend': [
            'interpolate',
            ['linear'],
            ['zoom'],
            0,
            0.65,
            5,
            0.2,
            7,
            0,
          ],
        },
  };

  if (enableInitialTerrain) {
    style.terrain = {
      source: TERRAIN_SOURCE_ID,
      exaggeration: terrainExaggeration,
    };
  }

  return style;
}

/**
 * Safely checks whether the current browser context supports WebGL2
 * (required by MapLibre GL JS v5/v6 globe + terrain rendering).
 */
export function hasWebGL2Support(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    return gl !== null;
  } catch {
    return false;
  }
}
