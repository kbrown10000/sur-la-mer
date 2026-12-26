'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  createSatelliteGlobeStyle,
  MAPLIBRE_WORKER_URL,
  TERRAIN_SOURCE_ID,
} from '@/lib/maplibre-style';
import {
  buildPlannedRouteGeoJSON,
  buildSailedTrackGeoJSON,
  buildBoatFeatureGeoJSON,
  buildMilestonesGeoJSON,
  buildAnchoragesGeoJSON,
  buildCurrentsGeoJSON,
  buildStormZonesGeoJSON,
  buildVoyageTrackGeoJSON,
  type AnchorageFeatureProperties,
} from '@/lib/globe-geojson';
import { FLAGSHIP_BOUNDS } from '@/lib/voyage-math';
import { ROUTE_TRACK, PORT_TRACK_INDICES } from '@/data/route-track';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { PASSAGE_LEGS } from './passage-data';
import { CANONICAL_PORTS } from '@/data/ports';
import type { GeoBounds, RouteTrackPoint } from '@/types/voyage';
import type { VoyageScenario } from '@/types/routing';
import type { LiveTrackerSnapshot } from '@/types/tracker';
import {
  buildActualTrackGeoJSON,
  buildGeoPinnedDispatchesGeoJSON,
  type GeoPinnedDispatchFeatureProperties,
} from '@/lib/tracker-math';
import WindOverlayCanvas from './WindOverlayCanvas';
import {
  Plus,
  Minus,
  RotateCcw,
  Anchor,
  ArrowUpRight,
  X,
  Radio,
  Globe,
  BookOpen,
} from 'lucide-react';

export interface GlobeCustomFocusTarget {
  lon: number;
  lat: number;
  anchorage: AnchorageFeatureProperties;
  nonce: number;
}

export interface SatelliteGlobeMapProps {
  progress: number;
  isPlaying: boolean;
  showWind: boolean;
  showCurrents: boolean;
  showStorms: boolean;
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
  flyToCoveNonce?: number;
  orbitResetNonce?: number;
  terrainEnabled?: boolean;
  onHarborViewChange?: (inHarbor: boolean) => void;
  customFocusTarget?: GlobeCustomFocusTarget | null;
  onWebGLError?: () => void;
  voyageScenario?: VoyageScenario;
  comparisonScenarios?: VoyageScenario[];
  liveTrackerMode?: boolean;
  liveTrackerSnapshot?: LiveTrackerSnapshot | null;
}

const SOURCE_IDS = {
  plannedRoute: 'voyage-planned-route',
  sailedTrack: 'voyage-sailed-track',
  comparisonRoutes: 'voyage-comparison-routes',
  currents: 'voyage-currents',
  storms: 'voyage-storms',
  milestones: 'voyage-milestones',
  anchorages: 'voyage-anchorages',
  actualTrack: 'voyage-actual-gps-track',
  logbookDispatches: 'voyage-logbook-dispatches',
} as const;

const LAYER_IDS = {
  stormFill: 'voyage-storm-fill',
  stormOutline: 'voyage-storm-outline',
  currentsGlow: 'voyage-currents-glow',
  currentsDash: 'voyage-currents-dash',
  comparisonRoutes: 'voyage-comparison-routes-line',
  plannedRoute: 'voyage-planned-route-line',
  sailedGlow: 'voyage-sailed-glow',
  sailedCore: 'voyage-sailed-core',
  actualTrackGlow: 'voyage-actual-track-glow',
  actualTrackCore: 'voyage-actual-track-core',
  logbookPinDot: 'voyage-logbook-pins-dot',
  anchorageHalo: 'voyage-anchorage-halo',
  anchorageDot: 'voyage-anchorage-dot',
} as const;

interface ResolvedScenarioTrack {
  isNonFlagship: boolean;
  track: RouteTrackPoint[];
  portIndices: number[];
  maxProgress: number;
  bounds: GeoBounds;
  overviewCenter: [number, number];
  milestoneCoords: Array<{ lon: number; lat: number }>;
}

function buildScenarioTrackData(scenario?: VoyageScenario): ResolvedScenarioTrack {
  if (!scenario || scenario.isFlagship || scenario.corridorRefs.length === 0) {
    return {
      isNonFlagship: false,
      track: ROUTE_TRACK,
      portIndices: PORT_TRACK_INDICES,
      maxProgress: Math.max(0, (PORT_TRACK_INDICES.length - 1) * 100),
      bounds: FLAGSHIP_BOUNDS,
      overviewCenter: [-64, 26],
      milestoneCoords: PASSAGE_LEGS.map((leg) => ({ lon: leg.lon, lat: leg.lat })),
    };
  }

  const track: RouteTrackPoint[] = [];
  const portIndices: number[] = [];
  const milestoneCoords: Array<{ lon: number; lat: number }> = [];

  for (const ref of scenario.corridorRefs) {
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    if (!edge || edge.waypoints.length === 0) continue;
    const pts =
      ref.direction === 'reverse'
        ? [...edge.waypoints].reverse()
        : edge.waypoints;

    if (track.length === 0) {
      portIndices.push(0);
      milestoneCoords.push({ lon: pts[0][0], lat: pts[0][1] });
    }

    for (let i = 0; i < pts.length; i++) {
      const [lon, lat] = pts[i];
      const prev = track[track.length - 1];
      if (!prev || prev.lon !== lon || prev.lat !== lat) {
        track.push({ lon, lat });
      }
    }

    const destIdx = Math.max(0, track.length - 1);
    if (portIndices[portIndices.length - 1] !== destIdx) {
      portIndices.push(destIdx);
      const destNodeId = ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;
      const destNode = NAV_NODE_MAP.get(destNodeId);
      milestoneCoords.push(
        destNode
          ? { lon: destNode.lon, lat: destNode.lat }
          : { lon: track[destIdx].lon, lat: track[destIdx].lat }
      );
    }
  }

  if (track.length < 2 || portIndices.length < 2) {
    return {
      isNonFlagship: false,
      track: ROUTE_TRACK,
      portIndices: PORT_TRACK_INDICES,
      maxProgress: Math.max(0, (PORT_TRACK_INDICES.length - 1) * 100),
      bounds: FLAGSHIP_BOUNDS,
      overviewCenter: [-64, 26],
      milestoneCoords: PASSAGE_LEGS.map((leg) => ({ lon: leg.lon, lat: leg.lat })),
    };
  }

  const bounds: GeoBounds = scenario.bounds ?? {
    lonMin: Math.min(...track.map((p) => p.lon)) - 4,
    lonMax: Math.max(...track.map((p) => p.lon)) + 4,
    latMin: Math.max(-75, Math.min(...track.map((p) => p.lat)) - 4),
    latMax: Math.min(75, Math.max(...track.map((p) => p.lat)) + 4),
  };

  const overviewCenter: [number, number] = [
    (bounds.lonMin + bounds.lonMax) / 2,
    Math.max(-75, Math.min(75, (bounds.latMin + bounds.latMax) / 2)),
  ];

  return {
    isNonFlagship: true,
    track,
    portIndices,
    maxProgress: Math.max(0, (portIndices.length - 1) * 100),
    bounds,
    overviewCenter,
    milestoneCoords,
  };
}

function getOrbitalCenterForPort(
  portIndex: number,
  scenarioData?: ResolvedScenarioTrack
): [number, number] {
  if (scenarioData?.isNonFlagship) {
    const pt =
      scenarioData.milestoneCoords[portIndex] ??
      scenarioData.milestoneCoords[0];
    if (pt) {
      return [
        Math.max(-180, Math.min(180, pt.lon)),
        Math.max(-75, Math.min(75, pt.lat)),
      ];
    }
    return scenarioData.overviewCenter;
  }

  const leg = PASSAGE_LEGS[portIndex] || PASSAGE_LEGS[0];
  if (portIndex === 0) return [-64, 26];
  const lon = Math.max(-180, Math.min(180, leg.lon * 0.78 - 10));
  const lat = Math.max(-75, Math.min(75, leg.lat * 0.76 + 6));
  return [lon, lat];
}

function computePlaybackCameraCenter(
  lon: number,
  lat: number,
  isNonFlagship: boolean
): [number, number] {
  if (isNonFlagship) {
    return [
      Math.max(-180, Math.min(180, lon)),
      Math.max(-75, Math.min(75, lat)),
    ];
  }
  return [
    Math.max(-180, Math.min(180, lon * 0.85 - 6)),
    Math.max(-75, Math.min(75, lat * 0.8 + 4)),
  ];
}

export default function SatelliteGlobeMap({
  progress,
  isPlaying,
  showWind,
  showCurrents,
  showStorms,
  activePortIndex,
  onSelectPort,
  flyToCoveNonce = 0,
  orbitResetNonce = 0,
  terrainEnabled: controlledTerrainEnabled = true,
  onHarborViewChange,
  customFocusTarget = null,
  onWebGLError,
  voyageScenario,
  comparisonScenarios,
  liveTrackerMode = false,
  liveTrackerSnapshot = null,
}: SatelliteGlobeMapProps) {
  const scenarioTrackData = useMemo(
    () => buildScenarioTrackData(voyageScenario),
    [voyageScenario]
  );
  const scenarioTrackDataRef = useRef(scenarioTrackData);
  scenarioTrackDataRef.current = scenarioTrackData;
  const hadNonFlagshipRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  const [zoomLevel, setZoomLevel] = useState<number>(1.85);
  const [isHarborView, setIsHarborView] = useState<boolean>(false);
  const terrainEnabled = controlledTerrainEnabled;
  const [selectedAnchorage, setSelectedAnchorage] =
    useState<AnchorageFeatureProperties | null>(null);
  const [selectedDispatchPin, setSelectedDispatchPin] =
    useState<GeoPinnedDispatchFeatureProperties | null>(null);
  const [activeCoveIdx, setActiveCoveIdx] = useState<number>(0);

  const milestoneMarkersRef = useRef<
    { idx: number; marker: maplibregl.Marker; el: HTMLButtonElement }[]
  >([]);
  const boatMarkerRef = useRef<maplibregl.Marker | null>(null);
  const terrainEnabledRef = useRef(terrainEnabled);
  terrainEnabledRef.current = terrainEnabled;

  const isHarborViewRef = useRef(isHarborView);
  isHarborViewRef.current = isHarborView;

  const onHarborViewChangeRef = useRef(onHarborViewChange);
  onHarborViewChangeRef.current = onHarborViewChange;

  const onSelectPortRef = useRef(onSelectPort);
  onSelectPortRef.current = onSelectPort;

  const onWebGLErrorRef = useRef(onWebGLError);
  onWebGLErrorRef.current = onWebGLError;

  const progressRef = useRef(progress);
  progressRef.current = progress;

  const liveTrackerModeRef = useRef(liveTrackerMode);
  liveTrackerModeRef.current = liveTrackerMode;

  const selectedAnchorageRef = useRef(selectedAnchorage);
  selectedAnchorageRef.current = selectedAnchorage;

  const prevCoveNonceRef = useRef(flyToCoveNonce);
  const prevOrbitNonceRef = useRef(orbitResetNonce);
  const prevCustomNonceRef = useRef(customFocusTarget?.nonce ?? 0);
  const prevPortIdxRef = useRef(activePortIndex);
  const prevIsPlayingRef = useRef(isPlaying);
  const lastSailedTrackTsRef = useRef(0);
  const playbackCameraCooldownUntilRef = useRef(0);
  const isUserDraggingRef = useRef(false);

  const activePort = CANONICAL_PORTS[activePortIndex] || CANONICAL_PORTS[0];
  const activeLeg = PASSAGE_LEGS[activePortIndex] || PASSAGE_LEGS[0];
  const monthNum = useMemo(() => {
    const idx = Math.min(
      PASSAGE_LEGS.length - 1,
      Math.max(0, Math.round(progress / 100))
    );
    return (PASSAGE_LEGS[idx] || PASSAGE_LEGS[0]).monthNum;
  }, [progress]);

  // Synchronize 3D terrain activation based on zoom & user preference
  const syncTerrain = useCallback((map: maplibregl.Map, wantTerrain: boolean) => {
    if (!map.isStyleLoaded()) return;
    const z = map.getZoom();
    const shouldMount = wantTerrain && z >= 4.2;
    const currentTerrain = map.getTerrain();
    if (shouldMount && !currentTerrain) {
      map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration: 1.35 });
    } else if (!shouldMount && currentTerrain) {
      map.setTerrain(null);
    }
  }, []);

  // Fly smoothly from space right into a milestone's harbor / cove
  const flyIntoHarbor = useCallback(
    (portIdx: number, anchorageIdx = 0) => {
      const map = mapRef.current;
      if (!map) return;
      const port = CANONICAL_PORTS[portIdx] || CANONICAL_PORTS[0];
      const anchorage = port.anchorages[anchorageIdx] || port.anchorages[0];
      const targetLon = anchorage?.lon ?? port.coordinates.lon;
      const targetLat = anchorage?.lat ?? port.coordinates.lat;

      setIsHarborView(true);
      setActiveCoveIdx(anchorageIdx);

      if (terrainEnabledRef.current && map.isStyleLoaded()) {
        map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration: 1.35 });
      }

      map.flyTo({
        center: [targetLon, targetLat],
        zoom: 12.6,
        pitch: 58,
        bearing: -18,
        duration: 2200,
        essential: true,
      });

      if (anchorage) {
        setSelectedAnchorage({
          id: `${port.slug}-${anchorageIdx}`,
          name: anchorage.name,
          portSlug: port.slug,
          portShortName: port.shortName,
          portIndex: portIdx,
          anchorageIndex: anchorageIdx,
          depthFt: anchorage.depthFt,
          vhfChannel: anchorage.vhfChannel,
          vibeBadge: anchorage.vibeBadge,
          formattedCoords: anchorage.formattedCoords,
          shelterQuality: anchorage.shelterQuality,
          holding: anchorage.holding,
          cruiserLore: anchorage.cruiserLore,
          isActivePort: true,
          source: 'milestone',
          imageUrl: anchorage.imageUrl,
        });
      }
    },
    []
  );

  // Return smoothly to orbital 3D Earth overview
  const flyBackToOrbit = useCallback(
    (portIdx?: number) => {
      const map = mapRef.current;
      if (!map) return;
      setIsHarborView(false);
      setSelectedAnchorage(null);

      const isCompactViewport =
        typeof window !== 'undefined' && window.innerWidth < 640;
      const activeScenario = scenarioTrackDataRef.current;
      const center: [number, number] =
        portIdx !== undefined
          ? getOrbitalCenterForPort(portIdx, activeScenario)
          : activeScenario.overviewCenter;

      map.flyTo({
        center,
        zoom: isCompactViewport ? 1.35 : 1.85,
        pitch: 0,
        bearing: 0,
        duration: 1800,
        essential: true,
      });
    },
    []
  );

  // Initialize MapLibre GL JS v6 globe instance once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isCompactViewport =
      typeof window !== 'undefined' && window.innerWidth < 640;

    let map: maplibregl.Map;
    try {
      maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      map = new maplibregl.Map({
        container,
        style: createSatelliteGlobeStyle({
          globe: true,
          enableInitialTerrain: false,
          showReferenceLabels: true,
          transparentSpace: true,
        }),
        center: [-64, 26],
        zoom: isCompactViewport ? 1.35 : 1.85,
        minZoom: 1.15,
        maxZoom: 17,
        pitch: 0,
        maxPitch: 75,
        bearing: 0,
        attributionControl: false,
        dragRotate: true,
        pitchWithRotate: true,
        cooperativeGestures: true,
      });
    } catch {
      onWebGLErrorRef.current?.();
      return;
    }

    mapRef.current = map;
    setMapInstance(map);

    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right'
    );

    let dashAnimId = 0;

    map.on('error', (evt: { error?: { message?: string } }) => {
      const msg = String(evt?.error?.message || '').toLowerCase();
      if (msg.includes('webgl') || msg.includes('context')) {
        onWebGLErrorRef.current?.();
      }
    });

    map.on('load', () => {
      // 1. GeoJSON Sources
      map.addSource(SOURCE_IDS.storms, {
        type: 'geojson',
        data: buildStormZonesGeoJSON(PASSAGE_LEGS[0].monthNum),
      });

      map.addSource(SOURCE_IDS.currents, {
        type: 'geojson',
        data: buildCurrentsGeoJSON(),
      });

      map.addSource(SOURCE_IDS.plannedRoute, {
        type: 'geojson',
        data: buildPlannedRouteGeoJSON(),
      });

      map.addSource(SOURCE_IDS.sailedTrack, {
        type: 'geojson',
        data: buildSailedTrackGeoJSON(0),
      });

      map.addSource(SOURCE_IDS.milestones, {
        type: 'geojson',
        data: buildMilestonesGeoJSON(0, 0),
      });

      map.addSource(SOURCE_IDS.anchorages, {
        type: 'geojson',
        data: buildAnchoragesGeoJSON(0),
      });

      // 2. Hurricane Avoidance Zones (Off-season Reef Emerald vs Peak Coral)
      map.addLayer({
        id: LAYER_IDS.stormFill,
        type: 'fill',
        source: SOURCE_IDS.storms,
        paint: {
          'fill-color': [
            'case',
            ['get', 'isDangerous'],
            '#D84F29',
            '#2EC498',
          ],
          'fill-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1,
            ['case', ['get', 'isDangerous'], 0.24, 0.14],
            6,
            0.05,
            8,
            0,
          ],
        },
      });

      map.addLayer({
        id: LAYER_IDS.stormOutline,
        type: 'line',
        source: SOURCE_IDS.storms,
        paint: {
          'line-color': [
            'case',
            ['get', 'isDangerous'],
            '#F2744E',
            '#5CE0B8',
          ],
          'line-width': 1.4,
          'line-dasharray': [4, 4],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1,
            0.7,
            6,
            0.25,
            8,
            0,
          ],
        },
      });

      // 3. Ocean Current Conveyor Ribbons
      map.addLayer({
        id: LAYER_IDS.currentsGlow,
        type: 'line',
        source: SOURCE_IDS.currents,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#A5CED4',
          'line-width': 6,
          'line-blur': 4,
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1,
            0.22,
            7,
            0.08,
            9,
            0,
          ],
        },
      });

      map.addLayer({
        id: LAYER_IDS.currentsDash,
        type: 'line',
        source: SOURCE_IDS.currents,
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
        paint: {
          'line-color': '#CBE3E6',
          'line-width': 2.5,
          'line-dasharray': [2.5, 2.5],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1,
            0.72,
            7,
            0.3,
            9,
            0,
          ],
        },
      });

      // 4. Planned Great-Circle Route Track (Warm Signal-Buoy Coral dashed)
      map.addLayer({
        id: LAYER_IDS.plannedRoute,
        type: 'line',
        source: SOURCE_IDS.plannedRoute,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#F07148',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.5,
            2.4,
            8,
            3.2,
          ],
          'line-dasharray': [2.5, 2.2],
          'line-opacity': 0.92,
        },
      });

      // 5. Luminous Cyan Sailed Track Arc
      map.addLayer({
        id: LAYER_IDS.sailedGlow,
        type: 'line',
        source: SOURCE_IDS.sailedTrack,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#CBE3E6',
          'line-width': 9,
          'line-blur': 6,
          'line-opacity': 0.45,
        },
      });

      map.addLayer({
        id: LAYER_IDS.sailedCore,
        type: 'line',
        source: SOURCE_IDS.sailedTrack,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#A5CED4',
          'line-width': 3.4,
          'line-opacity': 0.98,
        },
      });

      // 6. All 70+ Verified Anchorages (36+ Milestone Havens + 40+ Coastal Leg Stops)
      map.addLayer({
        id: LAYER_IDS.anchorageHalo,
        type: 'circle',
        source: SOURCE_IDS.anchorages,
        minzoom: 4.5,
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4.5,
            5,
            11,
            12,
          ],
          'circle-color': [
            'case',
            ['==', ['get', 'source'], 'coastal-leg'],
            'rgba(165, 206, 212, 0.28)',
            ['get', 'isActivePort'],
            'rgba(229, 204, 143, 0.36)',
            'rgba(242, 244, 231, 0.22)',
          ],
          'circle-stroke-width': 1.2,
          'circle-stroke-color': [
            'case',
            ['==', ['get', 'source'], 'coastal-leg'],
            '#A5CED4',
            '#E5CC8F',
          ],
        },
      });

      map.addLayer({
        id: LAYER_IDS.anchorageDot,
        type: 'circle',
        source: SOURCE_IDS.anchorages,
        minzoom: 4.5,
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4.5,
            3.4,
            11,
            6.8,
          ],
          'circle-color': [
            'case',
            ['==', ['get', 'source'], 'coastal-leg'],
            '#A5CED4',
            ['get', 'isActivePort'],
            '#E5CC8F',
            '#FAFBF4',
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#09384E',
        },
      });

      // Anchorage pin click & hover interactivity
      map.on('mouseenter', LAYER_IDS.anchorageDot, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', LAYER_IDS.anchorageDot, () => {
        map.getCanvas().style.cursor = '';
      });
      map.on('click', LAYER_IDS.anchorageDot, (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat || !feat.properties) return;
        const props = feat.properties as unknown as AnchorageFeatureProperties;
        setSelectedAnchorage({
          ...props,
          portIndex: Number(props.portIndex),
          anchorageIndex: Number(props.anchorageIndex),
          depthFt: Number(props.depthFt),
          isActivePort: Boolean(props.isActivePort),
        });
        setActiveCoveIdx(Number(props.anchorageIndex));
        if (feat.geometry.type === 'Point') {
          const [lng, lat] = feat.geometry.coordinates;
          map.flyTo({
            center: [lng, lat],
            zoom: Math.max(map.getZoom(), 12.8),
            pitch: Math.max(map.getPitch(), 54),
            duration: 1300,
          });
        }
      });

      // 7. 12 Major Voyage Milestone Beacons (HTML Markers with native globe occlusion)
      const createdMarkers: {
        idx: number;
        marker: maplibregl.Marker;
        el: HTMLButtonElement;
      }[] = [];

      PASSAGE_LEGS.forEach((leg, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'group relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]';
        btn.setAttribute('aria-label', `Select milestone ${idx + 1}: ${leg.short}`);
        btn.style.cursor = 'pointer';

        btn.innerHTML = `
          <span data-ring class="pointer-events-none absolute h-6 w-6 rounded-full border border-[#C39F58] bg-[#C39F58]/25 opacity-0 transition-opacity"></span>
          <span data-dot class="relative block h-3 w-3 rounded-full border-2 border-[#05202E] bg-[#F2F4E7] shadow-[0_1px_5px_rgba(5,32,46,0.7)] transition-transform group-hover:scale-125"></span>
          <span data-lbl class="pointer-events-none absolute whitespace-nowrap rounded px-1.5 py-0.5 font-sans text-[10.5px] font-semibold leading-none text-[#FAFBF4] drop-shadow-[0_1px_3px_rgba(5,32,46,0.95)]" style="top:-20px;left:50%;transform:translateX(-50%);background:rgba(6,37,53,0.68);border:1px solid rgba(195,159,88,0.35);">
            ${leg.short}
          </span>
        `;

        btn.addEventListener('click', (evt) => {
          evt.stopPropagation();
          onSelectPortRef.current(idx);
        });

        btn.addEventListener('dblclick', (evt) => {
          evt.stopPropagation();
          onSelectPortRef.current(idx);
          flyIntoHarbor(idx, 0);
        });

        const marker = new maplibregl.Marker({
          element: btn,
          anchor: 'center',
          opacityWhenCovered: '0',
        })
          .setLngLat([leg.lon, leg.lat])
          .addTo(map);

        createdMarkers.push({ idx, marker, el: btn });
      });

      milestoneMarkersRef.current = createdMarkers;

      // 8. Live "Blue Dot" Vessel Marker (S/V Sur La Mer)
      const boatEl = document.createElement('div');
      boatEl.className = 'pointer-events-none relative h-4 w-4';
      boatEl.setAttribute('aria-hidden', 'true');
      boatEl.innerHTML = `
        <span class="blue-dot-pulse-ring absolute left-1/2 top-1/2 h-7 w-7 rounded-full border border-[#A5CED4] bg-[#A5CED4]/30"></span>
        <span class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full border-[2.5px] border-[#A5CED4] bg-[#09384E] shadow-[0_0_12px_rgba(165,206,212,0.8)]"></span>
      `;

      const startBoat = buildBoatFeatureGeoJSON(0);
      const boatMarker = new maplibregl.Marker({
        element: boatEl,
        anchor: 'center',
        subpixelPositioning: true,
        opacityWhenCovered: '0',
      })
        .setLngLat(startBoat.geometry.coordinates as [number, number])
        .addTo(map);
      boatMarkerRef.current = boatMarker;

      // 9. Animated ocean current dash flow
      const dashSeq: number[][] = [
        [0, 3, 3],
        [0.6, 3, 2.4],
        [1.2, 3, 1.8],
        [1.8, 3, 1.2],
        [2.4, 3, 0.6],
        [3, 3, 0],
        [0, 0.6, 3, 2.4],
        [0, 1.2, 3, 1.8],
        [0, 1.8, 3, 1.2],
        [0, 2.4, 3, 0.6],
      ];
      let step = 0;
      let lastTick = 0;
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      const animateCurrents = (ts: number) => {
        if (!prefersReducedMotion && ts - lastTick > 110) {
          lastTick = ts;
          step = (step + 1) % dashSeq.length;
          if (map.getLayer(LAYER_IDS.currentsDash)) {
            map.setPaintProperty(
              LAYER_IDS.currentsDash,
              'line-dasharray',
              dashSeq[step]
            );
          }
        }
        dashAnimId = requestAnimationFrame(animateCurrents);
      };
      dashAnimId = requestAnimationFrame(animateCurrents);

      setIsMapLoaded(true);
    });

    map.on('dragstart', () => {
      isUserDraggingRef.current = true;
    });

    map.on('dragend', () => {
      isUserDraggingRef.current = false;
    });

    map.on('zoomend', () => {
      const z = map.getZoom();
      setZoomLevel(z);
      setIsHarborView(z >= 7.5);
      syncTerrain(map, terrainEnabledRef.current);
    });

    map.on('moveend', () => {
      const z = map.getZoom();
      setZoomLevel((prev) => (Math.abs(prev - z) >= 0.1 ? z : prev));
    });

    return () => {
      cancelAnimationFrame(dashAnimId);
      milestoneMarkersRef.current.forEach(({ marker }) => marker.remove());
      milestoneMarkersRef.current = [];
      boatMarkerRef.current?.remove();
      boatMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapInstance(null);
      setIsMapLoaded(false);
    };
  }, [flyIntoHarbor, syncTerrain]);

  // When playback starts (e.g. "Watch the Blue Dot Cross Oceans" or "Sail the Route"),
  // cleanly return from any zoomed-in harbor cove to orbital Earth overview and frame the vessel.
  useEffect(() => {
    const wasPlaying = prevIsPlayingRef.current;
    prevIsPlayingRef.current = isPlaying;

    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    if (isPlaying && !wasPlaying && !liveTrackerModeRef.current) {
      const activeScenario = scenarioTrackDataRef.current;
      const boatFeat = buildBoatFeatureGeoJSON(
        progressRef.current,
        activeScenario.track,
        activeScenario.portIndices
      );
      const [lon, lat] = boatFeat.geometry.coordinates;
      const targetCenter = computePlaybackCameraCenter(
        lon,
        lat,
        activeScenario.isNonFlagship
      );
      const isCompactViewport =
        typeof window !== 'undefined' && window.innerWidth < 640;
      const orbitalZoom = isCompactViewport ? 1.4 : 1.95;

      const curCenter = map.getCenter();
      const needsOrbitReset =
        isHarborViewRef.current ||
        map.getZoom() > 3.2 ||
        map.getPitch() > 5 ||
        Math.hypot(curCenter.lng - targetCenter[0], curCenter.lat - targetCenter[1]) > 18;

      if (isHarborViewRef.current || selectedAnchorageRef.current) {
        setIsHarborView(false);
        setSelectedAnchorage(null);
      }
      if (map.isStyleLoaded() && map.getTerrain()) {
        map.setTerrain(null);
      }

      if (needsOrbitReset) {
        playbackCameraCooldownUntilRef.current = performance.now() + 900;
        map.easeTo({
          center: targetCenter,
          zoom: orbitalZoom,
          pitch: 0,
          bearing: 0,
          duration: 850,
          essential: true,
        });
      }
    }
  }, [isPlaying, isMapLoaded]);

  // Update live sailed track + moving Blue Dot vessel marker on progress change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const activeScenario = scenarioTrackDataRef.current;
    const boatFeat = buildBoatFeatureGeoJSON(
      progress,
      activeScenario.track,
      activeScenario.portIndices
    );
    if (!liveTrackerModeRef.current) {
      boatMarkerRef.current?.setLngLat(
        boatFeat.geometry.coordinates as [number, number]
      );
    }

    // Throttle GeoJSON sailed-track worker updates to ~15Hz during continuous playback
    // while flushing immediately on start, end, or manual scrubbing
    const now = performance.now();
    const shouldUpdateTrack =
      !isPlaying ||
      progress <= 0 ||
      progress >= activeScenario.maxProgress ||
      now - lastSailedTrackTsRef.current >= 65;

    if (shouldUpdateTrack) {
      lastSailedTrackTsRef.current = now;
      const sailedSrc = map.getSource(SOURCE_IDS.sailedTrack) as
        | maplibregl.GeoJSONSource
        | undefined;
      sailedSrc?.setData(
        buildSailedTrackGeoJSON(
          progress,
          activeScenario.track,
          activeScenario.portIndices
        )
      );
    }

    // During orbital playback, smoothly keep the Blue Dot framed on the 3D globe
    if (
      isPlaying &&
      !liveTrackerModeRef.current &&
      !isHarborViewRef.current &&
      !isUserDraggingRef.current &&
      now >= playbackCameraCooldownUntilRef.current
    ) {
      const [lon, lat] = boatFeat.geometry.coordinates;
      const [targetLon, targetLat] = computePlaybackCameraCenter(
        lon,
        lat,
        activeScenario.isNonFlagship
      );
      const cur = map.getCenter();
      const nextLon = cur.lng + (targetLon - cur.lng) * 0.08;
      const nextLat = cur.lat + (targetLat - cur.lat) * 0.08;
      map.jumpTo({
        center: [nextLon, nextLat],
      });
    }
  }, [progress, isPlaying, isMapLoaded, scenarioTrackData]);

  // Update storm zones seasonally & toggle layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const stormSrc = map.getSource(SOURCE_IDS.storms) as
      | maplibregl.GeoJSONSource
      | undefined;
    stormSrc?.setData(buildStormZonesGeoJSON(monthNum));

    const stormVis = showStorms ? 'visible' : 'none';
    if (map.getLayer(LAYER_IDS.stormFill)) {
      map.setLayoutProperty(LAYER_IDS.stormFill, 'visibility', stormVis);
      map.setLayoutProperty(LAYER_IDS.stormOutline, 'visibility', stormVis);
    }

    const currVis = showCurrents ? 'visible' : 'none';
    if (map.getLayer(LAYER_IDS.currentsGlow)) {
      map.setLayoutProperty(LAYER_IDS.currentsGlow, 'visibility', currVis);
      map.setLayoutProperty(LAYER_IDS.currentsDash, 'visibility', currVis);
    }
  }, [monthNum, showStorms, showCurrents, isMapLoaded]);

  // Update active port anchorages highlight ONLY when activePortIndex changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const anchSrc = map.getSource(SOURCE_IDS.anchorages) as
      | maplibregl.GeoJSONSource
      | undefined;
    anchSrc?.setData(buildAnchoragesGeoJSON(activePortIndex));
  }, [activePortIndex, isMapLoaded]);

  // Update 12 milestone marker states only when active port, visited count, or label zoom threshold changes
  const visitedPortIndex = Math.floor(progress / 100);
  const showAllMilestoneLabels = zoomLevel >= 4.2;

  useEffect(() => {
    if (!isMapLoaded) return;

    const keyIndices = new Set([0, 1, 4, 7, 8, 11]);
    milestoneMarkersRef.current.forEach(({ idx, el }) => {
      const isActive = idx === activePortIndex;
      const isVisited = idx <= visitedPortIndex;
      const showLbl = isActive || keyIndices.has(idx) || showAllMilestoneLabels;

      const ring = el.querySelector<HTMLElement>('[data-ring]');
      const dot = el.querySelector<HTMLElement>('[data-dot]');
      const lbl = el.querySelector<HTMLElement>('[data-lbl]');

      if (ring) {
        ring.style.opacity = isActive ? '1' : '0';
      }
      if (dot) {
        dot.style.backgroundColor = isActive
          ? '#D84F29'
          : isVisited
            ? '#A5CED4'
            : '#F2F4E7';
        dot.style.width = isActive ? '14px' : '10px';
        dot.style.height = isActive ? '14px' : '10px';
        dot.style.borderColor = isActive ? '#FAFBF4' : '#05202E';
      }
      if (lbl) {
        lbl.style.display = showLbl ? 'block' : 'none';
        lbl.style.fontWeight = isActive ? '700' : '600';
        lbl.style.color = isActive ? '#FAFBF4' : '#E3F0F0';
        lbl.style.borderColor = isActive
          ? '#D84F29'
          : 'rgba(195, 159, 88, 0.35)';
        lbl.style.background = isActive
          ? 'rgba(216, 79, 41, 0.92)'
          : 'rgba(6, 37, 53, 0.72)';
      }
    });
  }, [activePortIndex, visitedPortIndex, showAllMilestoneLabels, isMapLoaded]);

  // Smoothly fly camera when activePortIndex changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    if (prevPortIdxRef.current === activePortIndex) return;
    prevPortIdxRef.current = activePortIndex;
    setActiveCoveIdx(0);

    if (isPlaying) return;

    if (isHarborViewRef.current) {
      flyIntoHarbor(activePortIndex, 0);
    } else {
      setSelectedAnchorage(null);
      const targetCenter = getOrbitalCenterForPort(
        activePortIndex,
        scenarioTrackDataRef.current
      );
      map.flyTo({
        center: targetCenter,
        zoom: Math.max(map.getZoom(), 2.05),
        pitch: 0,
        duration: 1400,
        essential: true,
      });
    }
  }, [activePortIndex, isPlaying, isMapLoaded, flyIntoHarbor]);

  // Separate effect for non-flagship multi-destination scenario & comparison overlays
  // (strictly isolated from the flagship anchorages useEffect above)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const plannedSrc = map.getSource(SOURCE_IDS.plannedRoute) as
      | maplibregl.GeoJSONSource
      | undefined;
    const sailedSrc = map.getSource(SOURCE_IDS.sailedTrack) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (scenarioTrackData.isNonFlagship) {
      hadNonFlagshipRef.current = true;
      plannedSrc?.setData(
        buildVoyageTrackGeoJSON(scenarioTrackData.track, {
          name: voyageScenario?.title ?? 'Multi-Destination Voyage',
        })
      );
      sailedSrc?.setData(
        buildSailedTrackGeoJSON(
          progressRef.current,
          scenarioTrackData.track,
          scenarioTrackData.portIndices
        )
      );
      const boatFeat = buildBoatFeatureGeoJSON(
        progressRef.current,
        scenarioTrackData.track,
        scenarioTrackData.portIndices
      );
      boatMarkerRef.current?.setLngLat(
        boatFeat.geometry.coordinates as [number, number]
      );
      map.flyTo({
        center: scenarioTrackData.overviewCenter,
        zoom: 2.35,
        pitch: 0,
        bearing: 0,
        duration: 1200,
        essential: true,
      });
    } else if (hadNonFlagshipRef.current || voyageScenario) {
      const wasNonFlagship = hadNonFlagshipRef.current;
      hadNonFlagshipRef.current = false;
      plannedSrc?.setData(buildPlannedRouteGeoJSON());
      sailedSrc?.setData(buildSailedTrackGeoJSON(progressRef.current));
      const boatFeat = buildBoatFeatureGeoJSON(progressRef.current);
      boatMarkerRef.current?.setLngLat(
        boatFeat.geometry.coordinates as [number, number]
      );
      if (wasNonFlagship) {
        map.flyTo({
          center: scenarioTrackData.overviewCenter,
          zoom: 1.85,
          pitch: 0,
          bearing: 0,
          duration: 1200,
          essential: true,
        });
      }
    }

    const comparisonFeatures = (comparisonScenarios ?? []).flatMap((scenario) => {
      const resolved = buildScenarioTrackData(scenario);
      if (!scenario.isFlagship && !resolved.isNonFlagship) {
        return [];
      }
      const feat = buildVoyageTrackGeoJSON(resolved.track, {
        id: scenario.id,
        title: scenario.title,
      });
      return feat.geometry.coordinates.length > 0 ? [feat] : [];
    });

    const comparisonCollection = {
      type: 'FeatureCollection' as const,
      features: comparisonFeatures,
    };

    const existingCompSrc = map.getSource(SOURCE_IDS.comparisonRoutes) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (existingCompSrc) {
      existingCompSrc.setData(comparisonCollection);
    } else if (comparisonFeatures.length > 0) {
      map.addSource(SOURCE_IDS.comparisonRoutes, {
        type: 'geojson',
        data: comparisonCollection,
      });
      map.addLayer(
        {
          id: LAYER_IDS.comparisonRoutes,
          type: 'line',
          source: SOURCE_IDS.comparisonRoutes,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#C39F58',
            'line-width': 2.2,
            'line-dasharray': [3, 2.5],
            'line-opacity': 0.85,
          },
        },
        LAYER_IDS.plannedRoute
      );
    }
  }, [voyageScenario, comparisonScenarios, scenarioTrackData, isMapLoaded]);

  // Notify parent whenever harbor dive view state changes
  useEffect(() => {
    onHarborViewChangeRef.current?.(isHarborView);
  }, [isHarborView]);

  // Trigger Space-to-Harbor dive whenever OceanMapCanvas increments flyToCoveNonce
  useEffect(() => {
    if (flyToCoveNonce === prevCoveNonceRef.current) return;
    prevCoveNonceRef.current = flyToCoveNonce;
    if (isMapLoaded) {
      flyIntoHarbor(activePortIndex, 0);
    }
  }, [flyToCoveNonce, activePortIndex, isMapLoaded, flyIntoHarbor]);

  // Trigger Return-to-Orbit whenever OceanMapCanvas increments orbitResetNonce
  useEffect(() => {
    if (orbitResetNonce === prevOrbitNonceRef.current) return;
    prevOrbitNonceRef.current = orbitResetNonce;
    if (isMapLoaded) {
      flyBackToOrbit(activePortIndex);
    }
  }, [orbitResetNonce, activePortIndex, isMapLoaded, flyBackToOrbit]);

  // Fly straight into any coastal leg stop triggered via "Fly Globe" in LegAnchoragesShowcase
  useEffect(() => {
    if (!customFocusTarget || !isMapLoaded) return;
    if (customFocusTarget.nonce === prevCustomNonceRef.current) return;
    prevCustomNonceRef.current = customFocusTarget.nonce;

    const map = mapRef.current;
    if (!map) return;

    setIsHarborView(true);
    setSelectedAnchorage(customFocusTarget.anchorage);
    if (terrainEnabledRef.current && map.isStyleLoaded()) {
      map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration: 1.35 });
    }

    map.flyTo({
      center: [customFocusTarget.lon, customFocusTarget.lat],
      zoom: 12.8,
      pitch: 58,
      bearing: -18,
      duration: 2200,
      essential: true,
    });
  }, [customFocusTarget, isMapLoaded]);

  // Sync terrain toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    syncTerrain(map, terrainEnabled);
  }, [terrainEnabled, isMapLoaded, syncTerrain]);

  // Isolated effect for Live Boat Tracker actual GPS track (Reef Emerald #1B7A5E)
  // and geo-pinned Captain's Logbook dispatch pins (Brass #C39F58)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const actualGeo = buildActualTrackGeoJSON(liveTrackerSnapshot?.track ?? []);
    const dispatchesGeo = buildGeoPinnedDispatchesGeoJSON(
      liveTrackerSnapshot?.dispatches ?? []
    );

    const actualSrc = map.getSource(SOURCE_IDS.actualTrack) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (actualSrc) {
      actualSrc.setData(actualGeo);
    } else {
      map.addSource(SOURCE_IDS.actualTrack, {
        type: 'geojson',
        data: actualGeo,
      });
      map.addLayer(
        {
          id: LAYER_IDS.actualTrackGlow,
          type: 'line',
          source: SOURCE_IDS.actualTrack,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#1B7A5E',
            'line-width': 8,
            'line-blur': 4,
            'line-opacity': 0.35,
          },
        },
        LAYER_IDS.anchorageHalo
      );
      map.addLayer(
        {
          id: LAYER_IDS.actualTrackCore,
          type: 'line',
          source: SOURCE_IDS.actualTrack,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#1B7A5E',
            'line-width': 3.4,
            'line-opacity': 0.96,
          },
        },
        LAYER_IDS.anchorageHalo
      );
    }

    const dispatchSrc = map.getSource(SOURCE_IDS.logbookDispatches) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (dispatchSrc) {
      dispatchSrc.setData(dispatchesGeo);
    } else {
      map.addSource(SOURCE_IDS.logbookDispatches, {
        type: 'geojson',
        data: dispatchesGeo,
      });
      map.addLayer({
        id: LAYER_IDS.logbookPinDot,
        type: 'circle',
        source: SOURCE_IDS.logbookDispatches,
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.5,
            4.5,
            8,
            7,
          ],
          'circle-color': '#C39F58',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#09384E',
        },
      });

      map.on('mouseenter', LAYER_IDS.logbookPinDot, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', LAYER_IDS.logbookPinDot, () => {
        map.getCanvas().style.cursor = '';
      });
      map.on(
        'click',
        LAYER_IDS.logbookPinDot,
        (e: maplibregl.MapLayerMouseEvent) => {
          const feat = e.features?.[0];
          if (!feat || !feat.properties) return;
          const props =
            feat.properties as unknown as GeoPinnedDispatchFeatureProperties;
          setSelectedAnchorage(null);
          setSelectedDispatchPin(props);
        }
      );
    }

    const showLiveLayers =
      liveTrackerMode || Boolean(liveTrackerSnapshot?.hasUnderwayFixes);
    const vis = showLiveLayers ? 'visible' : 'none';
    if (map.getLayer(LAYER_IDS.actualTrackGlow)) {
      map.setLayoutProperty(LAYER_IDS.actualTrackGlow, 'visibility', vis);
    }
    if (map.getLayer(LAYER_IDS.actualTrackCore)) {
      map.setLayoutProperty(LAYER_IDS.actualTrackCore, 'visibility', vis);
    }
    if (map.getLayer(LAYER_IDS.logbookPinDot)) {
      map.setLayoutProperty(
        LAYER_IDS.logbookPinDot,
        'visibility',
        liveTrackerMode ? 'visible' : 'none'
      );
    }

    if (liveTrackerMode) {
      const liveLon =
        liveTrackerSnapshot?.latestPosition?.lon ??
        liveTrackerSnapshot?.baselineTelemetry.lon ??
        -119.6883;
      const liveLat =
        liveTrackerSnapshot?.latestPosition?.lat ??
        liveTrackerSnapshot?.baselineTelemetry.lat ??
        34.4067;
      boatMarkerRef.current?.setLngLat([liveLon, liveLat]);
    } else {
      setSelectedDispatchPin(null);
      const activeScenario = scenarioTrackDataRef.current;
      const boatFeat = buildBoatFeatureGeoJSON(
        progressRef.current,
        activeScenario.track,
        activeScenario.portIndices
      );
      boatMarkerRef.current?.setLngLat(
        boatFeat.geometry.coordinates as [number, number]
      );
    }
  }, [liveTrackerMode, liveTrackerSnapshot, isMapLoaded]);

  const handleZoomStep = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    const nextZoom = Math.max(1.2, Math.min(16.5, map.getZoom() + delta));
    map.easeTo({ zoom: nextZoom, duration: 450 });
  };

  const isFramed = zoomLevel >= 4.2;

  return (
    <div
      className={`relative h-full w-full overflow-hidden transition-all duration-500 ${
        isFramed
          ? 'rounded-2xl border border-[#B08B4B] shadow-[0_14px_34px_rgba(9,56,78,0.2)]'
          : ''
      }`}
    >
      {/* MapLibre GL JS WebGL2 Container (transparent canvas floats over sailcloth grid) */}
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Interactive 3D Satellite Earth Globe showing S/V Sur La Mer's 9,350 NM voyage across 12 major milestones and 36+ anchorages"
      />

      {/* Synced 60fps Wind Streamlines Overlay */}
      <WindOverlayCanvas
        map={mapInstance}
        visible={showWind && isMapLoaded}
        monthNum={monthNum}
        bounds={scenarioTrackData.bounds}
      />

      {/* Subtle Loading State While First Satellite Tiles Mount */}
      {!isMapLoaded && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="flex items-center gap-2.5 rounded-full border border-[#B08B4B]/60 bg-[#09384E]/90 px-4 py-2 font-mono text-xs text-[#FAFBF4] shadow-lg backdrop-blur-sm">
            <Globe className="h-4 w-4 animate-spin text-[#C39F58]" />
            <span>Loading 3D Satellite Earth&hellip;</span>
          </div>
        </div>
      )}

      {/* Harbor Cove Quick-Hop Pill Rail (visible when zoomed into a milestone harbor) */}
      {isHarborView && selectedAnchorage?.source !== 'coastal-leg' && (
        <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 max-w-[calc(100%-220px)] space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C39F58]/70 bg-[#09384E]/90 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#E5CC8F] backdrop-blur-sm">
            <Anchor className="h-3 w-3 text-[#C39F58]" />
            <span className="truncate">
              {activePort.shortName} &bull; {activePort.anchorages.length} Coves
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {activePort.anchorages.map((anch, idx) => {
              const selected = activeCoveIdx === idx;
              return (
                <button
                  key={anch.name}
                  type="button"
                  onClick={() => flyIntoHarbor(activePortIndex, idx)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm transition-colors ${
                    selected
                      ? 'border-[#D84F29] bg-[#D84F29] text-[#FAFBF4] shadow-sm'
                      : 'border-[#C39F58]/60 bg-[#09384E]/85 text-[#EDF1ED] hover:border-[#E5CC8F] hover:bg-[#09384E]'
                  }`}
                >
                  0{idx + 1}. {anch.name.split('—')[0].trim()}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Anchorage Sunlit Chartroom Info Card */}
      {selectedAnchorage && (
        <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-30 w-[calc(100%-64px)] max-w-[300px] rounded-xl border border-[#B08B4B] bg-[#FAFBF4] text-[#09384E] shadow-[0_14px_34px_rgba(9,56,78,0.34)] overflow-hidden">
          <div className="flex items-center justify-between gap-2 bg-[#09384E] px-3.5 py-2 text-[#FAFBF4]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Anchor className="h-3.5 w-3.5 text-[#E5CC8F] shrink-0" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E5CC8F] truncate">
                {selectedAnchorage.portShortName} &bull; {selectedAnchorage.vibeBadge}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedAnchorage(null)}
              aria-label="Close anchorage preview"
              className="rounded-full p-0.5 text-[#CBE3E6] hover:bg-white/15 hover:text-white transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {selectedAnchorage.imageUrl && (
            <div className="relative h-24 w-full overflow-hidden border-b border-[#D4D7C5] bg-[#E3F0F0]">
              <img
                src={selectedAnchorage.imageUrl}
                alt={selectedAnchorage.name}
                className="h-full w-full object-cover"
              />
              {selectedAnchorage.milepostLabel && (
                <span className="absolute bottom-1.5 left-2 rounded bg-[#09384E]/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FAFBF4]">
                  {selectedAnchorage.milepostLabel}
                </span>
              )}
            </div>
          )}
          <div className="p-3.5 space-y-2.5">
            <div>
              <h4 className="font-display text-xl leading-tight tracking-[0.02em] text-[#09384E]">
                {selectedAnchorage.name}
              </h4>
              <p className="font-mono text-[10px] text-[#53717F] mt-0.5">
                {selectedAnchorage.formattedCoords}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1.5">
                <span className="block font-mono text-[9px] uppercase text-[#53717F]">
                  Depth
                </span>
                <span className="font-mono font-bold text-[#09384E] tabular-nums">
                  {selectedAnchorage.depthFt} ft
                </span>
              </div>
              <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1.5">
                <span className="flex items-center gap-1 font-mono text-[9px] uppercase text-[#53717F]">
                  <Radio className="h-2.5 w-2.5 text-[#1B576E]" />
                  VHF
                </span>
                <span className="font-mono font-bold text-[#09384E] truncate block">
                  {selectedAnchorage.vhfChannel}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#2D4E5E] leading-snug line-clamp-2">
              {selectedAnchorage.shelterQuality}
            </p>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5E7D8]">
              <Link
                href={`/ports/${selectedAnchorage.portSlug}#anchorages`}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#1B576E] hover:text-[#D84F29]"
              >
                <span>Full Dossier</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href={`/join?port=${selectedAnchorage.portSlug}`}
                className="rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-3 py-1 text-[11px] font-bold text-[#FAFBF4] transition-colors"
              >
                Join Leg
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Selected Geo-Pinned Logbook Dispatch Card */}
      {selectedDispatchPin && !selectedAnchorage && (
        <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-30 w-[calc(100%-64px)] max-w-[300px] rounded-xl border border-[#C39F58] bg-[#FAFBF4] text-[#09384E] shadow-[0_14px_34px_rgba(9,56,78,0.34)] overflow-hidden">
          <div className="flex items-center justify-between gap-2 bg-[#09384E] px-3.5 py-2 text-[#FAFBF4]">
            <div className="flex items-center gap-1.5 min-w-0">
              <BookOpen className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E5CC8F] truncate">
                {selectedDispatchPin.logNumber} &bull; {selectedDispatchPin.source}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDispatchPin(null)}
              aria-label="Close dispatch preview"
              className="rounded-full p-0.5 text-[#CBE3E6] hover:bg-white/15 hover:text-white transition-colors"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="p-3.5 space-y-2">
            <div>
              <h4 className="font-display text-lg leading-tight tracking-[0.02em] text-[#09384E]">
                {selectedDispatchPin.title}
              </h4>
              <p className="font-mono text-[10px] text-[#53717F] mt-0.5 tabular-nums">
                {selectedDispatchPin.locationLabel} &bull; {selectedDispatchPin.formattedCoords}
              </p>
            </div>
            <p className="text-[11px] text-[#2D4E5E] leading-snug line-clamp-3">
              {selectedDispatchPin.summary}
            </p>
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E5E7D8]">
              <span className="font-mono text-[10px] text-[#53717F] truncate">
                {selectedDispatchPin.author}
              </span>
              <Link
                href={selectedDispatchPin.href || `/logbook#dispatch-${selectedDispatchPin.id}`}
                className="inline-flex items-center gap-1 rounded-full bg-[#09384E] hover:bg-[#0E465F] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] transition-colors"
              >
                <span>Open Dispatch</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Floating Vertical Zoom & Orbit Rail along the right margin */}
      <div className="absolute top-16 sm:top-20 right-3 sm:right-5 z-20 flex flex-col items-center gap-1 rounded-full border border-[#C39F58]/60 bg-[#09384E]/90 p-1 shadow-lg backdrop-blur-sm">
        <button
          type="button"
          onClick={() => handleZoomStep(1.4)}
          className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-[#FAFBF4] hover:bg-white/15 transition-colors"
          title="Zoom in"
          aria-label="Zoom in satellite globe"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => handleZoomStep(-1.4)}
          className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-[#FAFBF4] hover:bg-white/15 transition-colors"
          title="Zoom out"
          aria-label="Zoom out satellite globe"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <div className="h-px w-4 bg-[#C39F58]/40 my-0.5" />
        <button
          type="button"
          onClick={() => flyBackToOrbit()}
          className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-[#FAFBF4] hover:bg-white/15 transition-colors"
          title="Reset orbital Earth view"
          aria-label="Reset satellite globe view"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
