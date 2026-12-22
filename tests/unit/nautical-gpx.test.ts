import { describe, it, expect } from 'vitest';
import {
  formatDDM,
  escapeXml,
  computeApproachLegs,
  partitionAnchoragesByRadius,
  buildHazardCirclePolygon,
  generateApproachGpx,
  getApproachGpxFilename,
  MANDATORY_GPX_DISCLAIMER,
} from '@/lib/nautical-gpx';
import {
  createNauticalChartStyle,
  hasWebGL2Support,
  OCEAN_BASE_SOURCE_ID,
  OCEAN_REF_SOURCE_ID,
  COASTAL_TOPO_SOURCE_ID,
  SATELLITE_SOURCE_ID,
  SEAMARK_SOURCE_ID,
  OCEAN_BASE_LAYER_ID,
  COASTAL_TOPO_LAYER_ID,
  SATELLITE_LAYER_ID,
  SEAMARK_LAYER_ID,
  NAUTICAL_COLORS,
  HAZARD_SEVERITY_COLORS,
} from '@/lib/maplibre-style';
import { calculateDistanceNM } from '@/lib/voyage-math';
import { ApproachWaypoint, PortApproachPlan } from '@/types/pilotage';
import { Anchorage } from '@/types/ports';

describe('formatDDM', () => {
  it('formats North/West coordinates matching SPEC reference example', () => {
    // 22.88°N, 109.91°W -> 22°52.80'N, 109°54.60'W
    const ddm = formatDDM(22.88, -109.91);
    expect(ddm).toBe("22°52.80'N, 109°54.60'W");
  });

  it('formats North/East coordinates with zero-padded degree and minute values', () => {
    // Palma de Mallorca: ~39.56°N, 2.64°E -> 39°33.60'N, 002°38.40'E
    const ddm = formatDDM(39.56, 2.64);
    expect(ddm).toBe("39°33.60'N, 002°38.40'E");
  });

  it('formats South/West coordinates correctly', () => {
    // Galápagos: -0.90°S, -90.50°W
    const ddm = formatDDM(-0.9, -90.5);
    expect(ddm).toBe("00°54.00'S, 090°30.00'W");
  });

  it('formats South/East coordinates correctly', () => {
    // Sydney: -33.86°S, 151.21°E
    const ddm = formatDDM(-33.86, 151.21);
    expect(ddm).toBe("33°51.60'S, 151°12.60'E");
  });

  it('handles equator and prime meridian (0, 0)', () => {
    const ddm = formatDDM(0, 0);
    expect(ddm).toBe("00°00.00'N, 000°00.00'E");
  });

  it('supports custom minute decimal precision (e.g. 3 decimals)', () => {
    const ddm = formatDDM(22.88, -109.91, 3);
    expect(ddm).toBe("22°52.800'N, 109°54.600'W");
  });

  it('safely handles minute rollover near 60.00', () => {
    // 22.9999999 should roll over to 23°00.00'N rather than 22°60.00'N
    const ddm = formatDDM(22.999999, -109.0);
    expect(ddm).toBe("23°00.00'N, 109°00.00'W");
  });
});

describe('escapeXml', () => {
  it('escapes all standard XML reserved characters', () => {
    const input = `Rock & Shoal < 7' "Draft" > Danger`;
    const escaped = escapeXml(input);
    expect(escaped).toBe('Rock &amp; Shoal &lt; 7&apos; &quot;Draft&quot; &gt; Danger');
  });

  it('handles empty strings and strings without special characters', () => {
    expect(escapeXml('')).toBe('');
    expect(escapeXml('Clear water')).toBe('Clear water');
  });
});

describe('computeApproachLegs', () => {
  const mockWaypoints: ApproachWaypoint[] = [
    {
      id: 'wp1',
      code: 'SB-01',
      name: 'Offshore Santa Barbara Landfall',
      lat: 34.35,
      lon: -119.75,
      role: 'landfall',
      notes: 'Initial waypoint',
    },
    {
      id: 'wp2',
      code: 'SB-02',
      name: 'Channel Turning Mark',
      lat: 34.39,
      lon: -119.7,
      role: 'turning',
      notes: 'Turn north-east toward breakwater',
    },
    {
      id: 'wp3',
      code: 'SB-03',
      name: 'Breakwater Harbor Entrance Light',
      lat: 34.405,
      lon: -119.685,
      role: 'entrance',
      notes: 'Final entrance pass',
    },
  ];

  it('returns empty array when waypoints list has fewer than 2 points', () => {
    expect(computeApproachLegs([])).toEqual([]);
    expect(computeApproachLegs([mockWaypoints[0]])).toEqual([]);
  });

  it('calculates sequential distances, bearings in 000°T–359°T, and monotonic cumulative NM', () => {
    const legs = computeApproachLegs(mockWaypoints);
    expect(legs).toHaveLength(2);

    // Leg 1
    expect(legs[0].from.code).toBe('SB-01');
    expect(legs[0].to.code).toBe('SB-02');
    expect(legs[0].distanceNm).toBeGreaterThan(0);
    expect(legs[0].bearingDeg).toBeGreaterThanOrEqual(0);
    expect(legs[0].bearingDeg).toBeLessThan(360);
    expect(legs[0].cumulativeNm).toBe(legs[0].distanceNm);

    // Leg 2
    expect(legs[1].from.code).toBe('SB-02');
    expect(legs[1].to.code).toBe('SB-03');
    expect(legs[1].distanceNm).toBeGreaterThan(0);
    expect(legs[1].bearingDeg).toBeGreaterThanOrEqual(0);
    expect(legs[1].bearingDeg).toBeLessThan(360);
    expect(legs[1].cumulativeNm).toBeGreaterThan(legs[0].cumulativeNm);
    expect(legs[1].cumulativeNm).toBeCloseTo(
      legs[0].distanceNm + legs[1].distanceNm,
      1
    );
  });
});

describe('partitionAnchoragesByRadius', () => {
  const centerLat = 22.88;
  const centerLon = -109.91; // Cabo San Lucas

  const sampleAnchorages: Anchorage[] = [
    {
      name: 'Bahía San Lucas Inner Cove',
      lat: 22.885,
      lon: -109.905, // ~0.4 NM away (Local)
      formattedCoords: '22°53.1′N, 109°54.3′W',
      depthFt: 25,
      holding: 'Sand',
      vhfChannel: '16',
      shelterQuality: 'Protected NW-NE',
      cruiserLore: 'Close to marina',
      vibeBadge: 'Prime Harbor',
    },
    {
      name: 'Playa Chileno',
      lat: 22.95,
      lon: -109.81, // ~7 NM away (Local)
      formattedCoords: '22°57.0′N, 109°48.6′W',
      depthFt: 30,
      holding: 'Sand with coral heads',
      vhfChannel: '16',
      shelterQuality: 'Fair in NW',
      cruiserLore: 'Good snorkeling',
      vibeBadge: 'Reef Anchorage',
    },
    {
      name: 'Bahía Tortugas',
      lat: 27.69,
      lon: -114.89, // ~396 NM away (EnRoute)
      formattedCoords: '27°41.4′N, 114°53.4′W',
      depthFt: 32,
      holding: 'Mud',
      vhfChannel: '16',
      shelterQuality: 'All-weather',
      cruiserLore: 'Mid-Baja refuge',
      vibeBadge: 'Fuel Depot',
    },
  ];

  it('correctly partitions anchorages into local (<= 30 NM) and enRoute (> 30 NM)', () => {
    const { local, enRoute } = partitionAnchoragesByRadius(
      sampleAnchorages,
      centerLat,
      centerLon,
      30
    );

    expect(local.map((a) => a.name)).toEqual([
      'Bahía San Lucas Inner Cove',
      'Playa Chileno',
    ]);
    expect(enRoute.map((a) => a.name)).toEqual(['Bahía Tortugas']);
  });

  it('respects custom cutoff radius', () => {
    // 5 NM cutoff excludes Chileno (7 NM)
    const { local, enRoute } = partitionAnchoragesByRadius(
      sampleAnchorages,
      centerLat,
      centerLon,
      5
    );

    expect(local.map((a) => a.name)).toEqual(['Bahía San Lucas Inner Cove']);
    expect(enRoute).toHaveLength(2);
  });
});

describe('buildHazardCirclePolygon', () => {
  it('generates a closed ring with uniform radial distance', () => {
    const lat = 22.88;
    const lon = -109.91;
    const radiusNm = 2.5;
    const steps = 16;

    const ring = buildHazardCirclePolygon(lat, lon, radiusNm, steps);

    // Closed ring invariant: length is steps + 1, first point equals last
    expect(ring).toHaveLength(steps + 1);
    expect(ring[0][0]).toBeCloseTo(ring[steps][0], 5);
    expect(ring[0][1]).toBeCloseTo(ring[steps][1], 5);

    // Every point on the ring should have distance ~radiusNm from center
    for (let i = 0; i < steps; i++) {
      const [pLon, pLat] = ring[i];
      const dist = calculateDistanceNM(lat, lon, pLat, pLon);
      expect(dist).toBeCloseTo(radiusNm, 1);
    }
  });

  it('handles zero or negative radius safely', () => {
    const ring = buildHazardCirclePolygon(22.88, -109.91, 0);
    expect(ring).toHaveLength(2);
    expect(ring[0]).toEqual([-109.91, 22.88]);
    expect(ring[1]).toEqual([-109.91, 22.88]);
  });
});

describe('generateApproachGpx', () => {
  const mockApproach: PortApproachPlan = {
    id: 'cabo-inner-channel',
    label: 'Land\'s End & Inner Harbor',
    subtitle: 'Approach around Cabo Falso into Bahía San Lucas',
    chartCenter: { lat: 22.88, lon: -109.91, zoom: 13 },
    offshoreWeatherPoint: {
      lat: 22.82,
      lon: -109.92,
      label: '4 NM South of Cabo Falso',
    },
    nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
    nightEntryNotes: 'Heavy panga traffic and sportfishing yachts returning at sunset.',
    minApproachDepthFt: 22,
    approachWaypoints: [
      {
        id: 'wp1',
        code: 'CSL-01',
        name: 'Cabo Falso Landfall Waypoint',
        lat: 22.84,
        lon: -109.96,
        role: 'landfall',
        notes: 'Pass 1.5 NM south of old lighthouse',
      },
      {
        id: 'wp2',
        code: 'CSL-02',
        name: 'Land\'s End Turning Mark',
        lat: 22.87,
        lon: -109.89,
        role: 'turning',
        notes: 'Clear Los Frailes pinnacles',
      },
    ],
    hazards: [
      {
        id: 'hz1',
        title: 'Los Frailes Pinnacle Shoals & Heavy Panga Wake',
        category: 'reef-shoal',
        severity: 'critical',
        lat: 22.875,
        lon: -109.895,
        radiusNm: 0.6,
        triggerCondition: 'All times, especially afternoon chop',
        detail: 'Submerged pinnacles off arch with high-speed sportfishing wake',
        mitigation: 'Give Land\'s End at least 0.5 NM clearance',
      },
    ],
    navaids: [
      {
        id: 'nav1',
        name: 'Cabo Falso Lighthouse',
        type: 'lighthouse',
        characteristic: 'Fl(2) W 10s',
        rangeNm: 22,
        lat: 22.846,
        lon: -109.957,
        notes: 'Major navigational light',
      },
    ],
    bailoutHarbors: [
      {
        id: 'bl1',
        name: 'Bahía Chileno Refuge',
        lat: 22.95,
        lon: -109.81,
        distanceNm: 8.2,
        bearingDeg: 55,
        shelterFrom: 'NW swell & winds',
        notes: 'Deep sand anchorage protected from prevailing northerlies',
      },
    ],
  };

  const mockLocalAnchorages: Anchorage[] = [
    {
      name: 'Bahía San Lucas Inner Roadstead',
      lat: 22.885,
      lon: -109.905,
      formattedCoords: '22°53.1′N, 109°54.3′W',
      depthFt: 24,
      holding: 'Sand & clay',
      vhfChannel: '16',
      shelterQuality: 'Protected NW-E',
      cruiserLore: 'Popular staging anchorage',
      vibeBadge: 'Prime Anchorage',
    },
  ];

  it('generates a valid GPX 1.1 document with correct namespace, metadata, and disclaimer', () => {
    const fixedDate = new Date('2026-03-15T12:00:00Z');
    const gpx = generateApproachGpx({
      portName: 'Cabo San Lucas',
      portSlug: 'cabo-san-lucas',
      approach: mockApproach,
      localAnchorages: mockLocalAnchorages,
      generatedAt: fixedDate,
    });

    // Root element and namespaces
    expect(gpx).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(gpx).toContain('<gpx version="1.1" creator="Sur La Mer Nautical Workbench"');
    expect(gpx).toContain('xmlns="http://www.topografix.com/GPX/1/1"');
    expect(gpx).toContain('xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"');
    expect(gpx).toContain(
      'xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd"'
    );

    // Metadata & mandatory safety disclaimer
    expect(gpx).toContain('<desc>' + escapeXml(MANDATORY_GPX_DISCLAIMER) + '</desc>');
    expect(gpx).toContain('<time>2026-03-15T12:00:00.000Z</time>');

    // Child sequence order: <metadata> must precede <wpt>, <wpt> must precede <rte>, <rte> must precede <extensions>
    const metaIndex = gpx.indexOf('<metadata>');
    const firstWptIndex = gpx.indexOf('<wpt');
    const rteIndex = gpx.indexOf('<rte>');
    const extensionsIndex = gpx.indexOf('<extensions>');

    expect(metaIndex).toBeGreaterThan(-1);
    expect(firstWptIndex).toBeGreaterThan(metaIndex);
    expect(rteIndex).toBeGreaterThan(firstWptIndex);
    expect(extensionsIndex).toBeGreaterThan(rteIndex);

    // Symbols present for different point types
    expect(gpx).toContain('<sym>Waypoint</sym>');
    expect(gpx).toContain('<sym>Anchorage</sym>');
    expect(gpx).toContain('<sym>Danger</sym>');
    expect(gpx).toContain('<sym>Harbor</sym>');

    // XML Escaping verified (e.g. Land's End apostrophe, & in titles)
    expect(gpx).toContain('Land&apos;s End');
    expect(gpx).not.toContain("Land's End");

    // Route points verified
    expect(gpx).toContain('<rtept lat="22.84" lon="-109.96">');
    expect(gpx).toContain('<rtept lat="22.87" lon="-109.89">');
  });

  it('sanitizes GPX filename correctly', () => {
    const filename = getApproachGpxFilename('cabo-san-lucas', 'cabo-inner-channel');
    expect(filename).toBe('sur-la-mer-cabo-san-lucas-cabo-inner-channel-approach.gpx');
  });
});

describe('createNauticalChartStyle & MapLibre Nautical Overlays', () => {
  it('creates a Mercator style with all 4 zero-API-key raster sources', () => {
    const style = createNauticalChartStyle();

    expect(style.version).toBe(8);
    expect(style.projection?.type).toBe('mercator');

    // Sources verification
    expect(style.sources[OCEAN_BASE_SOURCE_ID]).toBeDefined();
    expect(style.sources[OCEAN_REF_SOURCE_ID]).toBeDefined();
    expect(style.sources[SATELLITE_SOURCE_ID]).toBeDefined();
    expect(style.sources[SEAMARK_SOURCE_ID]).toBeDefined();

    // Verify zero API keys (no query parameter tokens or keys)
    const allTileUrls = [
      ...(style.sources[OCEAN_BASE_SOURCE_ID] as any).tiles,
      ...(style.sources[OCEAN_REF_SOURCE_ID] as any).tiles,
      ...(style.sources[SATELLITE_SOURCE_ID] as any).tiles,
      ...(style.sources[SEAMARK_SOURCE_ID] as any).tiles,
    ];

    for (const url of allTileUrls) {
      expect(url).not.toContain('token=');
      expect(url).not.toContain('key=');
      expect(url).not.toContain('api_key=');
    }
  });

  it('correctly toggles basemap visibility between ocean bathymetry and satellite imagery', () => {
    const oceanStyle = createNauticalChartStyle({ basemap: 'ocean' });
    const oceanBaseLayer = oceanStyle.layers.find((l) => l.id === OCEAN_BASE_LAYER_ID);
    const satelliteLayerInOcean = oceanStyle.layers.find((l) => l.id === SATELLITE_LAYER_ID);

    expect(oceanBaseLayer?.layout?.visibility).toBe('visible');
    expect(satelliteLayerInOcean?.layout?.visibility).toBe('none');

    const satStyle = createNauticalChartStyle({ basemap: 'satellite' });
    const oceanBaseLayerInSat = satStyle.layers.find((l) => l.id === OCEAN_BASE_LAYER_ID);
    const satLayerInSat = satStyle.layers.find((l) => l.id === SATELLITE_LAYER_ID);

    expect(oceanBaseLayerInSat?.layout?.visibility).toBe('none');
    expect(satLayerInSat?.layout?.visibility).toBe('visible');
  });

  it('caps Esri Ocean bathymetry sources at maxzoom 10 and provides high-zoom coastal topo fallback', () => {
    const oceanStyle = createNauticalChartStyle({ basemap: 'ocean' });
    const oceanBase = oceanStyle.sources[OCEAN_BASE_SOURCE_ID] as { maxzoom?: number };
    const oceanRef = oceanStyle.sources[OCEAN_REF_SOURCE_ID] as { maxzoom?: number };
    const coastalTopo = oceanStyle.sources[COASTAL_TOPO_SOURCE_ID] as {
      tiles?: string[];
      maxzoom?: number;
    };

    // Esri World_Ocean_Base returns "Map data not yet available" tiles at z11+ outside US waters
    expect(oceanBase.maxzoom).toBeLessThanOrEqual(10);
    expect(oceanRef.maxzoom).toBeLessThanOrEqual(10);

    // High-zoom harbor detail source must exist, support harbor zoom, and require zero API keys
    expect(coastalTopo).toBeDefined();
    expect(coastalTopo.maxzoom).toBeGreaterThanOrEqual(16);
    expect(coastalTopo.tiles?.[0]).not.toMatch(/key=|token=|apikey=/i);

    const coastalLayerInOcean = oceanStyle.layers.find((l) => l.id === COASTAL_TOPO_LAYER_ID);
    expect(coastalLayerInOcean?.layout?.visibility).toBe('visible');

    const satStyle = createNauticalChartStyle({ basemap: 'satellite' });
    const coastalLayerInSat = satStyle.layers.find((l) => l.id === COASTAL_TOPO_LAYER_ID);
    expect(coastalLayerInSat?.layout?.visibility).toBe('none');
  });

  it('controls seamarks layer visibility via options', () => {
    const withSeamarks = createNauticalChartStyle({ showSeamarks: true });
    const seamarkLayer = withSeamarks.layers.find((l) => l.id === SEAMARK_LAYER_ID);
    expect(seamarkLayer?.layout?.visibility).toBe('visible');

    const withoutSeamarks = createNauticalChartStyle({ showSeamarks: false });
    const seamarkLayerOff = withoutSeamarks.layers.find((l) => l.id === SEAMARK_LAYER_ID);
    expect(seamarkLayerOff?.layout?.visibility).toBe('none');
  });

  it('exports nautical design tokens and severity colors', () => {
    expect(NAUTICAL_COLORS.pelagicNavy).toBe('#09384E');
    expect(NAUTICAL_COLORS.signalCoral).toBe('#D84F29');
    expect(HAZARD_SEVERITY_COLORS.critical).toBe(NAUTICAL_COLORS.signalCoral);
    expect(HAZARD_SEVERITY_COLORS.caution).toBe(NAUTICAL_COLORS.burnishedBrass);
    expect(HAZARD_SEVERITY_COLORS.advisory).toBe(NAUTICAL_COLORS.coastalTeal);
  });

  it('hasWebGL2Support executes safely in Node/headless environment', () => {
    const supported = hasWebGL2Support();
    expect(typeof supported).toBe('boolean');
    // In node/vitest, window is undefined or canvas has no webgl2 context
    expect(supported).toBe(false);
  });
});
