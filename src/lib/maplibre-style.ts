import type { StyleSpecification } from 'maplibre-gl';

/**
 * Zero-API-key Esri World Ocean Base bathymetry raster tiles.
 */
export const ESRI_OCEAN_BASE_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
];

/**
 * Zero-API-key Esri World Ocean Reference overlay raster tiles (bathymetric depths & marine place labels).
 */
export const ESRI_OCEAN_REFERENCE_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Reference/MapServer/tile/{z}/{y}/{x}',
];

/**
 * Zero-API-key Esri World Topographic Map XYZ raster tiles (z0–z17, globally populated).
 * Seamlessly blends in above z10.5 where Esri World_Ocean_Base stops outside US waters,
 * keeping breakwaters, marinas, and coastlines razor-sharp under OpenSeaMap seamarks.
 */
export const ESRI_COASTAL_TOPO_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
];

/**
 * Zero-API-key Esri World Imagery XYZ raster tiles (z0–z17, CORS-enabled).
 * Provides seamless transition from global orbital ocean bathymetry & continents
 * down to sub-meter harbor breakwaters, coral reefs, and marinas.
 */
export const ESRI_SATELLITE_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
];

/**
 * Zero-API-key OpenSeaMap Seamark overlay raster tiles (minzoom 6, maxzoom 18).
 * Provides official IALA buoys, lighthouses, TSS lanes, and marine navigational symbols.
 */
export const OPENSEAMAP_SEAMARK_TILES = [
  'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png',
];

/**
 * Zero-API-key Esri World Reference Overlay (subtle coastal/place labels).
 */
export const ESRI_BOUNDARIES_LABELS_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
];

/**
 * Zero-API-key AWS Public Elevation Terrain Tiles in Terrarium PNG encoding (z0–z15).
 */
export const AWS_TERRARIUM_TILES = [
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
];

// Basemap and Raster Source IDs
export const OCEAN_BASE_SOURCE_ID = 'esri-ocean-base';
export const OCEAN_REF_SOURCE_ID = 'esri-ocean-reference';
export const COASTAL_TOPO_SOURCE_ID = 'esri-coastal-topo';
export const SATELLITE_SOURCE_ID = 'esri-satellite';
export const SEAMARK_SOURCE_ID = 'openseamap-seamarks';
export const TERRAIN_SOURCE_ID = 'terrain-dem';
export const LABELS_SOURCE_ID = 'esri-reference-labels';
export const MAPLIBRE_WORKER_URL = '/maplibre-gl-worker.js';

// Basemap Raster Layer IDs
export const OCEAN_BASE_LAYER_ID = 'ocean-base-layer';
export const OCEAN_REF_LAYER_ID = 'ocean-ref-layer';
export const COASTAL_TOPO_LAYER_ID = 'coastal-topo-layer';
export const SATELLITE_LAYER_ID = 'satellite-layer';
export const SEAMARK_LAYER_ID = 'seamark-layer';

// Vector Overlay Layer IDs (Section 4.3)
export const APPROACH_TRACK_LAYER_ID = 'approach-track';
export const WAYPOINT_POINTS_LAYER_ID = 'waypoint-points';
export const HAZARD_ZONES_LAYER_ID = 'hazard-zones';
export const HAZARD_POINTS_LAYER_ID = 'hazard-points';
export const NAVAID_LIGHTS_LAYER_ID = 'navaid-lights';
export const BAILOUT_COVES_LAYER_ID = 'bailout-coves';
export const LOCAL_ANCHORAGES_LAYER_ID = 'local-anchorages';
export const ENROUTE_ANCHORAGES_LAYER_ID = 'enroute-anchorages';

// Vector Overlay Source IDs
export const APPROACH_TRACK_SOURCE_ID = 'approach-track-source';
export const WAYPOINT_POINTS_SOURCE_ID = 'waypoint-points-source';
export const HAZARD_ZONES_SOURCE_ID = 'hazard-zones-source';
export const HAZARD_POINTS_SOURCE_ID = 'hazard-points-source';
export const NAVAID_LIGHTS_SOURCE_ID = 'navaid-lights-source';
export const BAILOUT_COVES_SOURCE_ID = 'bailout-coves-source';
export const LOCAL_ANCHORAGES_SOURCE_ID = 'local-anchorages-source';
export const ENROUTE_ANCHORAGES_SOURCE_ID = 'enroute-anchorages-source';

// Design Theme Tokens: Sunlit Hydrographic Chartroom
export const NAUTICAL_COLORS = {
  pelagicNavy: '#09384E',
  coastalTeal: '#1B576E',
  signalCoral: '#D84F29',
  burnishedBrass: '#B08B4B',
  burnishedBrassDark: '#8C6B2C',
  reefEmerald: '#1B7A5E',
  sailclothGround: '#F2F4E7',
  elevatedVellum: '#FAFBF4',
} as const;

export const HAZARD_SEVERITY_COLORS = {
  critical: NAUTICAL_COLORS.signalCoral,
  caution: NAUTICAL_COLORS.burnishedBrass,
  advisory: NAUTICAL_COLORS.coastalTeal,
} as const;

export interface NauticalChartStyleOptions {
  /** Active basemap raster tile layer: ocean bathymetry (default) or satellite */
  basemap?: 'ocean' | 'satellite';
  /** Whether OpenSeaMap seamark overlay layer is initially visible (default true) */
  showSeamarks?: boolean;
}

/**
 * Builds a complete MapLibre GL StyleSpecification for nautical harbor chartplotting.
 * Loads Esri Ocean Base, Esri Ocean Reference, Esri Satellite, and OpenSeaMap seamarks
 * into a single style with zero external API key requirements.
 */
export function createNauticalChartStyle(
  options: NauticalChartStyleOptions = {}
): StyleSpecification {
  const { basemap = 'ocean', showSeamarks = true } = options;

  const sources: StyleSpecification['sources'] = {
    [OCEAN_BASE_SOURCE_ID]: {
      type: 'raster',
      tiles: ESRI_OCEAN_BASE_TILES,
      tileSize: 256,
      // Globally populated through z10; requesting z11+ outside US waters returns Esri "Map data not yet available" tiles
      maxzoom: 10,
      attribution: 'Bathymetry © Esri, GEBCO, NOAA, National Geographic',
    },
    [OCEAN_REF_SOURCE_ID]: {
      type: 'raster',
      tiles: ESRI_OCEAN_REFERENCE_TILES,
      tileSize: 256,
      maxzoom: 10,
      attribution: 'Ocean Reference © Esri',
    },
    [COASTAL_TOPO_SOURCE_ID]: {
      type: 'raster',
      tiles: ESRI_COASTAL_TOPO_TILES,
      tileSize: 256,
      maxzoom: 17,
      attribution: 'Coastal Chart © Esri, HERE, Garmin, OpenStreetMap',
    },
    [SATELLITE_SOURCE_ID]: {
      type: 'raster',
      tiles: ESRI_SATELLITE_TILES,
      tileSize: 256,
      maxzoom: 17,
      attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    },
    [SEAMARK_SOURCE_ID]: {
      type: 'raster',
      tiles: OPENSEAMAP_SEAMARK_TILES,
      tileSize: 256,
      minzoom: 6,
      maxzoom: 18,
      attribution: 'Map data © OpenSeaMap contributors',
    },
  };

  const isSatellite = basemap === 'satellite';

  const layers: StyleSpecification['layers'] = [
    {
      id: OCEAN_BASE_LAYER_ID,
      type: 'raster',
      source: OCEAN_BASE_SOURCE_ID,
      minzoom: 0,
      maxzoom: 22,
      layout: {
        visibility: isSatellite ? 'none' : 'visible',
      },
      paint: {
        'raster-opacity': 1.0,
      },
    },
    {
      id: OCEAN_REF_LAYER_ID,
      type: 'raster',
      source: OCEAN_REF_SOURCE_ID,
      minzoom: 0,
      maxzoom: 22,
      layout: {
        visibility: isSatellite ? 'none' : 'visible',
      },
      paint: {
        'raster-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10,
          0.85,
          11.4,
          0,
        ],
      },
    },
    {
      id: COASTAL_TOPO_LAYER_ID,
      type: 'raster',
      source: COASTAL_TOPO_SOURCE_ID,
      minzoom: 10,
      maxzoom: 22,
      layout: {
        visibility: isSatellite ? 'none' : 'visible',
      },
      paint: {
        'raster-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10.2,
          0,
          11.8,
          0.92,
        ],
      },
    },
    {
      id: SATELLITE_LAYER_ID,
      type: 'raster',
      source: SATELLITE_SOURCE_ID,
      minzoom: 0,
      maxzoom: 22,
      layout: {
        visibility: isSatellite ? 'visible' : 'none',
      },
      paint: {
        'raster-opacity': 1.0,
      },
    },
    {
      id: SEAMARK_LAYER_ID,
      type: 'raster',
      source: SEAMARK_SOURCE_ID,
      minzoom: 6,
      maxzoom: 18,
      layout: {
        visibility: showSeamarks ? 'visible' : 'none',
      },
      paint: {
        'raster-opacity': 0.95,
      },
    },
  ];

  return {
    version: 8,
    name: 'S/V Sur La Mer — Sunlit Nautical Chart',
    sources,
    layers,
    projection: {
      type: 'mercator',
    },
  };
}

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
