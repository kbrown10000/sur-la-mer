'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AlertCircle,
  Compass,
  Crosshair,
  Heart,
  Layers,
  MapPin,
  Maximize2,
  Mountain,
  Plus,
  X,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import { COASTAL_LEG_GUIDE_MAP } from '@/data/coastal-legs';
import { densifyGreatCircleCoords } from '@/lib/globe-geojson';
import {
  COASTAL_TOPO_LAYER_ID,
  createNauticalChartStyle,
  hasWebGL2Support,
  MAPLIBRE_WORKER_URL,
  OCEAN_BASE_LAYER_ID,
  OCEAN_REF_LAYER_ID,
  SATELLITE_LAYER_ID,
} from '@/lib/maplibre-style';
import { formatDDM } from '@/lib/nautical-gpx';
import { calculateDistanceNM } from '@/lib/voyage-math';
import type { CrewProfile } from '@/types/crew';
import type { AnchorageVoteSummary, PlannerAnchorage } from '@/types/planner';
import type { CoastalLegGuide } from '@/types/ports';

const CoastalStopCoveMap = dynamic(
  () => import('@/components/ports/CoastalStopCoveMap'),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#09384E] text-[#FAFBF4] gap-2">
        <Mountain className="w-6 h-6 text-[#C39F58] animate-pulse" />
        <span className="font-mono text-xs uppercase tracking-widest text-[#CBE3E6]">
          Loading 3D Cove Terrain...
        </span>
      </div>
    ),
  }
);

export type LegMapFilter = 'all' | 'featured' | 'route' | 'favorites';

export interface LegRouteMapProps {
  legNumber: number;
  catalog: PlannerAnchorage[];
  selectedStopIds: string[];
  inspectedStopId: string | null;
  votesByAnchorage: Record<string, AnchorageVoteSummary>;
  mapFilter: LegMapFilter;
  onMapFilterChange: (filter: LegMapFilter) => void;
  show3DCove: boolean;
  onToggle3DCove: (next: boolean) => void;
  onInspectStop: (stopId: string) => void;
  onCustomPinCreated: (pin: PlannerAnchorage) => void;
}

const REF_TRACK_SOURCE_ID = 'leg-ref-track-source';
const REF_TRACK_LAYER_ID = 'leg-ref-track-layer';
const ACTIVE_ROUTE_SOURCE_ID = 'leg-active-route-source';
const ACTIVE_ROUTE_HALO_LAYER_ID = 'leg-active-route-halo';
const ACTIVE_ROUTE_LINE_LAYER_ID = 'leg-active-route-line';

function estimateNearestMilepost(
  lat: number,
  lon: number,
  catalog: PlannerAnchorage[]
): number {
  if (catalog.length === 0) return 0;
  let nearest = catalog[0];
  let bestDist = Infinity;
  for (const stop of catalog) {
    const d = calculateDistanceNM(lat, lon, stop.lat, stop.lon);
    if (d < bestDist) {
      bestDist = d;
      nearest = stop;
    }
  }
  return Math.max(0, Math.round(nearest.milepostNM));
}

function buildLineFeature(coords: [number, number][]) {
  const safeCoords =
    coords.length >= 2 ? densifyGreatCircleCoords(coords, 1.5) : coords;
  return {
    type: 'FeatureCollection' as const,
    features:
      safeCoords.length >= 2
        ? [
            {
              type: 'Feature' as const,
              properties: {},
              geometry: {
                type: 'LineString' as const,
                coordinates: safeCoords,
              },
            },
          ]
        : [],
  };
}

function createMarkerButton(params: {
  stop: PlannerAnchorage;
  routeIndex: number;
  isEndpoint: boolean;
  isInspected: boolean;
  voteCount: number;
  onClick: () => void;
}): HTMLButtonElement {
  const { stop, routeIndex, isEndpoint, isInspected, voteCount, onClick } =
    params;
  const inRoute = routeIndex >= 0;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.title = `${stop.name} (${stop.milepostNM} NM)${
    voteCount > 0 ? ` · ${voteCount} crew votes` : ''
  }`;
  btn.setAttribute('aria-label', `Inspect ${stop.name}`);
  btn.style.cursor = 'pointer';
  btn.style.display = 'flex';
  btn.style.alignItems = 'center';
  btn.style.justifyContent = 'center';
  btn.style.padding = '0';
  btn.style.transition = 'transform 140ms ease, box-shadow 140ms ease';

  if (inRoute) {
    const isFamily = Boolean(stop.isFamilyDestination);
    const size = isInspected ? 32 : isFamily ? 30 : isEndpoint ? 28 : 24;
    btn.style.width = `${size}px`;
    btn.style.height = `${size}px`;
    btn.style.borderRadius = '9999px';
    btn.style.backgroundColor = isFamily
      ? '#BE185D'
      : isEndpoint
        ? '#D84F29'
        : '#09384E';
    btn.style.color = '#FAFBF4';
    btn.style.border =
      isInspected || isFamily ? '2.5px solid #C39F58' : '2px solid #FAFBF4';
    btn.style.fontFamily = 'var(--font-mono), ui-monospace, monospace';
    btn.style.fontSize = '11px';
    btn.style.fontWeight = '700';
    btn.style.boxShadow =
      isInspected || isFamily
        ? '0 0 0 3px rgba(195,159,88,0.45), 0 3px 10px rgba(9,56,78,0.4)'
        : '0 2px 6px rgba(9,56,78,0.35)';
    if (isFamily) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', '10');
      svg.setAttribute('height', '10');
      svg.setAttribute('fill', '#FAFBF4');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute(
        'd',
        'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'
      );
      svg.appendChild(path);
      btn.appendChild(svg);
      const num = document.createElement('span');
      num.textContent = String(routeIndex + 1);
      num.style.marginLeft = '1px';
      btn.appendChild(num);
    } else {
      btn.textContent = String(routeIndex + 1);
    }
  } else if (stop.isFamilyDestination) {
    const size = isInspected ? 28 : 24;
    btn.style.width = `${size}px`;
    btn.style.height = `${size}px`;
    btn.style.borderRadius = '9999px';
    btn.style.backgroundColor = '#BE185D';
    btn.style.border = '2.5px solid #C39F58';
    btn.style.boxShadow =
      '0 0 0 3px rgba(190,24,93,0.22), 0 2px 8px rgba(9,56,78,0.35)';
    btn.style.color = '#FAFBF4';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '12');
    svg.setAttribute('height', '12');
    svg.setAttribute('fill', '#FAFBF4');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute(
      'd',
      'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'
    );
    svg.appendChild(path);
    btn.appendChild(svg);
  } else if (stop.tier === 'custom') {
    const size = isInspected ? 26 : 22;
    btn.style.width = `${size}px`;
    btn.style.height = `${size}px`;
    btn.style.borderRadius = '9999px';
    btn.style.backgroundColor = '#FAFBF4';
    btn.style.border = isInspected
      ? '2.5px solid #D84F29'
      : '2px solid #D84F29';
    btn.style.boxShadow = '0 2px 6px rgba(9,56,78,0.3)';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '13');
    svg.setAttribute('height', '13');
    svg.setAttribute('fill', '#D84F29');
    const poly = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'polygon'
    );
    poly.setAttribute(
      'points',
      '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2'
    );
    svg.appendChild(poly);
    btn.appendChild(svg);
  } else if (stop.kind === 'waypoint') {
    const size = isInspected ? 18 : 14;
    btn.style.width = `${size}px`;
    btn.style.height = `${size}px`;
    btn.style.backgroundColor = '#C39F58';
    btn.style.border = isInspected
      ? '2px solid #09384E'
      : '1.5px solid #FAFBF4';
    btn.style.transform = 'rotate(45deg)';
    btn.style.boxShadow = '0 1px 4px rgba(9,56,78,0.35)';
  } else if (stop.tier === 'featured') {
    const size = isInspected ? 22 : 17;
    btn.style.width = `${size}px`;
    btn.style.height = `${size}px`;
    btn.style.borderRadius = '9999px';
    btn.style.backgroundColor = '#C39F58';
    btn.style.border = isInspected
      ? '2.5px solid #09384E'
      : '2px solid #FAFBF4';
    btn.style.boxShadow = '0 2px 5px rgba(9,56,78,0.35)';
  } else {
    const size = isInspected ? 18 : 13;
    btn.style.width = `${size}px`;
    btn.style.height = `${size}px`;
    btn.style.borderRadius = '9999px';
    btn.style.backgroundColor = '#1B7A5E';
    btn.style.border = isInspected
      ? '2.5px solid #09384E'
      : '1.5px solid #FAFBF4';
    btn.style.boxShadow = '0 1px 4px rgba(9,56,78,0.3)';
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });

  return btn;
}

export default function LegRouteMap({
  legNumber,
  catalog,
  selectedStopIds,
  inspectedStopId,
  votesByAnchorage,
  mapFilter,
  onMapFilterChange,
  show3DCove,
  onToggle3DCove,
  onInspectStop,
  onCustomPinCreated,
}: LegRouteMapProps) {
  const { crew, openAuthModal } = useCrew();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const draftMarkerRef = useRef<maplibregl.Marker | null>(null);

  const [webglAvailable, setWebglAvailable] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [basemapMode, setBasemapMode] = useState<'ocean' | 'satellite'>('ocean');
  const [dropPinMode, setDropPinMode] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{
    lat: number;
    lon: number;
    milepostNM: number;
  } | null>(null);

  // Inline custom pin form state
  const [pinName, setPinName] = useState('');
  const [pinDepthFt, setPinDepthFt] = useState('');
  const [pinShelterNote, setPinShelterNote] = useState('');
  const [pinVibeNote, setPinVibeNote] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const dropPinModeRef = useRef(dropPinMode);
  dropPinModeRef.current = dropPinMode;
  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;
  const onInspectStopRef = useRef(onInspectStop);
  onInspectStopRef.current = onInspectStop;

  const coastalLegGuide = useMemo(() => {
    const id = `leg-${legNumber}` as CoastalLegGuide['id'];
    return COASTAL_LEG_GUIDE_MAP[id];
  }, [legNumber]);

  const inspectedStop = useMemo(
    () => catalog.find((s) => s.id === inspectedStopId) ?? null,
    [catalog, inspectedStopId]
  );

  const canView3DCove = useMemo(() => {
    return Boolean(
      inspectedStop &&
        inspectedStop.kind !== 'waypoint' &&
        inspectedStop.anchorageProfile !== 'offshore-waypoint' &&
        Number.isFinite(inspectedStop.lat) &&
        Number.isFinite(inspectedStop.lon)
    );
  }, [inspectedStop]);

  const inspectedId = inspectedStop?.id;
  const inspectedName = inspectedStop?.name;
  const inspectedLat = inspectedStop?.lat;
  const inspectedLon = inspectedStop?.lon;
  const inspectedFormattedCoords = inspectedStop?.formattedCoords;
  const inspectedDepthFt = inspectedStop?.depthFt;
  const inspectedSubtitle = inspectedStop?.subtitle;
  const inspectedZoneLabel = inspectedStop?.zoneLabel;
  const inspectedCountry = inspectedStop?.country;

  const singleCoveTarget = useMemo(() => {
    if (
      !inspectedId ||
      !inspectedName ||
      inspectedLat === undefined ||
      inspectedLon === undefined ||
      !inspectedFormattedCoords
    ) {
      return null;
    }
    return {
      id: inspectedId,
      name: inspectedName,
      lat: inspectedLat,
      lon: inspectedLon,
      formattedCoords: inspectedFormattedCoords,
      depthFt: inspectedDepthFt,
      subtitle:
        inspectedSubtitle ||
        `${inspectedZoneLabel ?? ''} · ${inspectedCountry ?? ''}`,
    };
  }, [
    inspectedId,
    inspectedName,
    inspectedLat,
    inspectedLon,
    inspectedFormattedCoords,
    inspectedDepthFt,
    inspectedSubtitle,
    inspectedZoneLabel,
    inspectedCountry,
  ]);

  const isInspectedInCoastalGuide = useMemo(() => {
    if (!inspectedStop || !coastalLegGuide) return false;
    return coastalLegGuide.stops.some((s) => s.id === inspectedStop.id);
  }, [inspectedStop, coastalLegGuide]);

  // Reset 3D view & drop pin mode if leg changes or inspected stop no longer supports 3D cove
  useEffect(() => {
    setDropPinMode(false);
    setPendingCoords(null);
    setPinError(null);
  }, [legNumber]);

  useEffect(() => {
    if (show3DCove && !canView3DCove) {
      onToggle3DCove(false);
    }
  }, [show3DCove, canView3DCove, onToggle3DCove]);

  const selectedRouteOrder = useMemo(() => {
    const idxMap = new Map<string, number>();
    const catalogSet = new Set(catalog.map((s) => s.id));
    const ordered = selectedStopIds.filter((id) => catalogSet.has(id));
    // Match catalog progression order
    const catPos = new Map(catalog.map((s, idx) => [s.id, idx]));
    ordered.sort((a, b) => (catPos.get(a) ?? 0) - (catPos.get(b) ?? 0));
    ordered.forEach((id, i) => idxMap.set(id, i));
    return { idxMap, ordered };
  }, [catalog, selectedStopIds]);

  const visibleStops = useMemo(() => {
    return catalog.filter((stop) => {
      if (mapFilter === 'featured') {
        return stop.tier === 'featured' || Boolean(stop.isFamilyDestination);
      }
      if (mapFilter === 'route') return selectedRouteOrder.idxMap.has(stop.id);
      if (mapFilter === 'favorites') {
        return (votesByAnchorage[stop.id]?.count ?? 0) > 0;
      }
      return true;
    });
  }, [catalog, mapFilter, selectedRouteOrder.idxMap, votesByAnchorage]);

  const referenceCoords = useMemo<[number, number][]>(() => {
    return catalog
      .filter((s) => !s.isBonusSideTrip && s.tier !== 'custom')
      .map((s) => [s.lon, s.lat]);
  }, [catalog]);

  const activeRouteCoords = useMemo<[number, number][]>(() => {
    const stopById = new Map(catalog.map((s) => [s.id, s]));
    const coords: [number, number][] = [];
    for (const id of selectedRouteOrder.ordered) {
      const s = stopById.get(id);
      if (s) coords.push([s.lon, s.lat]);
    }
    return coords;
  }, [catalog, selectedRouteOrder.ordered]);

  const fitMapToStops = useCallback(
    (stopsToFit: PlannerAnchorage[], animate = true) => {
      const map = mapRef.current;
      if (!map || stopsToFit.length === 0) return;

      if (stopsToFit.length === 1) {
        map.flyTo({
          center: [stopsToFit[0].lon, stopsToFit[0].lat],
          zoom: 9,
          duration: animate ? 700 : 0,
        });
        return;
      }

      const bounds = new maplibregl.LngLatBounds();
      for (const s of stopsToFit) {
        bounds.extend([s.lon, s.lat]);
      }
      map.fitBounds(bounds, {
        padding: { top: 56, right: 44, bottom: 52, left: 44 },
        maxZoom: 11,
        duration: animate ? 750 : 0,
      });
    },
    []
  );

  // Mount MapLibre GL instance when not in 3D cove mode
  useEffect(() => {
    if (show3DCove) return;
    if (!hasWebGL2Support()) {
      setWebglAvailable(false);
      return;
    }
    const container = containerRef.current;
    if (!container) return;

    let map: maplibregl.Map;
    try {
      try {
        maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      } catch {
        // Ignore worker URL setter errors in non-standard runtimes
      }
      map = new maplibregl.Map({
        container,
        style: createNauticalChartStyle({
          basemap: basemapMode,
          showSeamarks: true,
        }),
        center:
          catalogRef.current[0]
            ? [catalogRef.current[0].lon, catalogRef.current[0].lat]
            : [-114, 27],
        zoom: 5.2,
        minZoom: 2.2,
        maxZoom: 16.5,
        cooperativeGestures: true,
        attributionControl: false,
      });
    } catch {
      setWebglAvailable(false);
      return;
    }

    mapRef.current = map;
    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true, showZoom: true }),
      'bottom-right'
    );
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-left'
    );

    map.on('error', () => {
      // Non-fatal tile errors should not crash UI
    });

    map.on('click', (e) => {
      if (!dropPinModeRef.current) return;
      const lat = Number(e.lngLat.lat.toFixed(5));
      const lon = Number(e.lngLat.lng.toFixed(5));
      const milepostNM = estimateNearestMilepost(lat, lon, catalogRef.current);
      setPendingCoords({ lat, lon, milepostNM });
      setPinError(null);
    });

    map.on('load', () => {
      if (!map.getSource(REF_TRACK_SOURCE_ID)) {
        map.addSource(REF_TRACK_SOURCE_ID, {
          type: 'geojson',
          data: buildLineFeature([]),
        });
      }
      if (!map.getLayer(REF_TRACK_LAYER_ID)) {
        map.addLayer({
          id: REF_TRACK_LAYER_ID,
          type: 'line',
          source: REF_TRACK_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#1B576E',
            'line-width': 2,
            'line-opacity': 0.35,
          },
        });
      }

      if (!map.getSource(ACTIVE_ROUTE_SOURCE_ID)) {
        map.addSource(ACTIVE_ROUTE_SOURCE_ID, {
          type: 'geojson',
          data: buildLineFeature([]),
        });
      }
      if (!map.getLayer(ACTIVE_ROUTE_HALO_LAYER_ID)) {
        map.addLayer({
          id: ACTIVE_ROUTE_HALO_LAYER_ID,
          type: 'line',
          source: ACTIVE_ROUTE_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#FAFBF4',
            'line-width': 5.5,
            'line-opacity': 0.9,
          },
        });
      }
      if (!map.getLayer(ACTIVE_ROUTE_LINE_LAYER_ID)) {
        map.addLayer({
          id: ACTIVE_ROUTE_LINE_LAYER_ID,
          type: 'line',
          source: ACTIVE_ROUTE_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#D84F29',
            'line-width': 3,
            'line-dasharray': [2.4, 1.4],
          },
        });
      }

      setMapReady(true);
    });

    return () => {
      setMapReady(false);
      for (const m of markersRef.current) {
        m.remove();
      }
      markersRef.current = [];
      draftMarkerRef.current?.remove();
      draftMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Mount once per 2D/3D mode toggle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show3DCove]);

  // Toggle Ocean Chart / Satellite basemap smoothly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const isSat = basemapMode === 'satellite';
    const oceanVis = isSat ? 'none' : 'visible';
    const satVis = isSat ? 'visible' : 'none';
    for (const id of [
      OCEAN_BASE_LAYER_ID,
      OCEAN_REF_LAYER_ID,
      COASTAL_TOPO_LAYER_ID,
    ]) {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', oceanVis);
      }
    }
    if (map.getLayer(SATELLITE_LAYER_ID)) {
      map.setLayoutProperty(SATELLITE_LAYER_ID, 'visibility', satVis);
    }
  }, [basemapMode, mapReady]);

  // Update cursor when Drop Pin mode toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.getCanvas().style.cursor = dropPinMode ? 'crosshair' : '';
  }, [dropPinMode, mapReady]);

  // Update GeoJSON tracks whenever catalog or selected route changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const refSrc = map.getSource(REF_TRACK_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (refSrc) {
      refSrc.setData(buildLineFeature(referenceCoords));
    }
    const activeSrc = map.getSource(ACTIVE_ROUTE_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (activeSrc) {
      activeSrc.setData(buildLineFeature(activeRouteCoords));
    }
  }, [mapReady, referenceCoords, activeRouteCoords]);

  // Auto-fit bounds whenever leg changes or map becomes ready
  useEffect(() => {
    if (!mapReady || show3DCove) return;
    fitMapToStops(catalog, true);
    // Only refit on legNumber switch or initial mapReady
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legNumber, mapReady, show3DCove]);

  // Sync clickable stop markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    for (const m of markersRef.current) {
      m.remove();
    }
    markersRef.current = [];

    const totalInRoute = selectedRouteOrder.ordered.length;

    // Sort so in-route, family, and inspected markers render above non-selected dots
    const orderedForZ = [...visibleStops].sort((a, b) => {
      const aScore =
        (a.id === inspectedStopId ? 100 : 0) +
        (selectedRouteOrder.idxMap.has(a.id) ? 50 : 0) +
        (a.isFamilyDestination ? 35 : 0) +
        (a.tier === 'featured' ? 10 : a.tier === 'custom' ? 20 : 0);
      const bScore =
        (b.id === inspectedStopId ? 100 : 0) +
        (selectedRouteOrder.idxMap.has(b.id) ? 50 : 0) +
        (b.isFamilyDestination ? 35 : 0) +
        (b.tier === 'featured' ? 10 : b.tier === 'custom' ? 20 : 0);
      return aScore - bScore;
    });

    for (const stop of orderedForZ) {
      const routeIdx = selectedRouteOrder.idxMap.get(stop.id) ?? -1;
      const isEndpoint =
        routeIdx === 0 || (routeIdx > 0 && routeIdx === totalInRoute - 1);
      const isInspected = stop.id === inspectedStopId;
      const voteCount = votesByAnchorage[stop.id]?.count ?? 0;

      const el = createMarkerButton({
        stop,
        routeIndex: routeIdx,
        isEndpoint,
        isInspected,
        voteCount,
        onClick: () => onInspectStopRef.current(stop.id),
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([stop.lon, stop.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [
    mapReady,
    visibleStops,
    selectedRouteOrder,
    inspectedStopId,
    votesByAnchorage,
  ]);

  // Render temporary pending custom pin marker
  useEffect(() => {
    const map = mapRef.current;
    draftMarkerRef.current?.remove();
    draftMarkerRef.current = null;
    if (!map || !mapReady || !pendingCoords) return;

    const el = document.createElement('div');
    el.style.width = '18px';
    el.style.height = '18px';
    el.style.borderRadius = '9999px';
    el.style.backgroundColor = '#D84F29';
    el.style.border = '3px solid #FAFBF4';
    el.style.boxShadow = '0 0 0 4px rgba(216,79,41,0.35)';

    draftMarkerRef.current = new maplibregl.Marker({
      element: el,
      anchor: 'center',
    })
      .setLngLat([pendingCoords.lon, pendingCoords.lat])
      .addTo(map);
  }, [mapReady, pendingCoords]);

  const submitCustomPin = async (authedCrew?: CrewProfile) => {
    if (!pendingCoords) return;
    const trimmedName = pinName.trim();
    if (trimmedName.length < 2) {
      setPinError('Give your custom anchorage a name (at least 2 characters).');
      return;
    }

    const activeCrew = authedCrew ?? crew;
    if (!activeCrew) {
      openAuthModal({
        mode: 'signup',
        reason: 'Sign in or join with the boat invite code to drop a custom anchorage pin.',
        onAuthenticated: (signedIn) => {
          void submitCustomPin(signedIn);
        },
      });
      return;
    }

    const parsedDepth = pinDepthFt.trim() ? Number(pinDepthFt.trim()) : undefined;
    if (
      parsedDepth !== undefined &&
      (!Number.isFinite(parsedDepth) || parsedDepth < 1 || parsedDepth > 300)
    ) {
      setPinError('Depth must be a whole number between 1 and 300 ft.');
      return;
    }

    setSavingPin(true);
    setPinError(null);
    try {
      const res = await fetch('/api/passages/custom-anchorages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          legNumber,
          name: trimmedName,
          lat: pendingCoords.lat,
          lon: pendingCoords.lon,
          milepostNM: pendingCoords.milepostNM,
          depthFt: parsedDepth !== undefined ? Math.round(parsedDepth) : null,
          shelterNote: pinShelterNote.trim() || undefined,
          vibeNote: pinVibeNote.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        anchorage?: PlannerAnchorage;
        message?: string;
      };
      if (!res.ok || !data.success || !data.anchorage) {
        setPinError(data.message || 'Could not save custom anchorage pin.');
        return;
      }

      onCustomPinCreated(data.anchorage);
      setPendingCoords(null);
      setDropPinMode(false);
      setPinName('');
      setPinDepthFt('');
      setPinShelterNote('');
      setPinVibeNote('');
    } catch {
      setPinError('Network error saving custom anchorage pin.');
    } finally {
      setSavingPin(false);
    }
  };

  // Schematic SVG projection for graceful WebGL2 fallback
  const svgProjection = useMemo(() => {
    const lons = catalog.map((s) => s.lon);
    const lats = catalog.map((s) => s.lat);
    const minLon = lons.length > 0 ? Math.min(...lons) : -120;
    const maxLon = lons.length > 0 ? Math.max(...lons) : -110;
    const minLat = lats.length > 0 ? Math.min(...lats) : 20;
    const maxLat = lats.length > 0 ? Math.max(...lats) : 35;
    const padLon = Math.max(0.6, (maxLon - minLon) * 0.14);
    const padLat = Math.max(0.6, (maxLat - minLat) * 0.14);
    const loMin = minLon - padLon;
    const loMax = maxLon + padLon;
    const laMin = minLat - padLat;
    const laMax = maxLat + padLat;

    const width = 720;
    const height = 420;
    const margin = 34;

    const project = (lon: number, lat: number) => ({
      x:
        margin +
        ((lon - loMin) / Math.max(0.001, loMax - loMin)) * (width - margin * 2),
      y:
        height -
        margin -
        ((lat - laMin) / Math.max(0.001, laMax - laMin)) *
          (height - margin * 2),
    });

    const unproject = (x: number, y: number) => ({
      lon: Number(
        (
          loMin +
          ((x - margin) / (width - margin * 2)) * (loMax - loMin)
        ).toFixed(5)
      ),
      lat: Number(
        (
          laMin +
          ((height - margin - y) / (height - margin * 2)) * (laMax - laMin)
        ).toFixed(5)
      ),
    });

    return { width, height, project, unproject };
  }, [catalog]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!dropPinMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const scale = Math.min(
      rect.width / svgProjection.width,
      rect.height / svgProjection.height
    );
    if (scale <= 0) return;

    const renderedWidth = svgProjection.width * scale;
    const renderedHeight = svgProjection.height * scale;
    const offsetX = (rect.width - renderedWidth) / 2;
    const offsetY = (rect.height - renderedHeight) / 2;

    const x = (e.clientX - rect.left - offsetX) / scale;
    const y = (e.clientY - rect.top - offsetY) / scale;
    const raw = svgProjection.unproject(x, y);
    const lat = Number(Math.max(-90, Math.min(90, raw.lat)).toFixed(5));
    const lon = Number(Math.max(-180, Math.min(180, raw.lon)).toFixed(5));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

    const milepostNM = estimateNearestMilepost(lat, lon, catalog);
    setPendingCoords({ lat, lon, milepostNM });
    setPinError(null);
  };

  const filterButtons: { id: LegMapFilter; label: string; hasHeart?: boolean }[] =
    [
      { id: 'all', label: `All (${catalog.length})` },
      { id: 'featured', label: 'Featured' },
      { id: 'route', label: `My Route (${selectedRouteOrder.ordered.length})` },
      { id: 'favorites', label: 'Crew Favorites', hasHeart: true },
    ];

  return (
    <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl overflow-hidden shadow-sm">
      {/* Top Chart Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-[#D4D7C5] bg-[#F2F4E7] flex flex-wrap items-center justify-between gap-2">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {filterButtons.map((btn) => {
            const active = mapFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => onMapFilterChange(btn.id)}
                className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1 cursor-pointer ${
                  active
                    ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                    : 'bg-[#FAFBF4] text-[#2D4E5E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                }`}
              >
                {btn.hasHeart && (
                  <Heart
                    className={`w-3 h-3 ${
                      active ? 'fill-current text-[#D84F29]' : 'text-[#D84F29]'
                    }`}
                  />
                )}
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Controls: Basemap, Fit, Drop Pin, 3D Cove */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!show3DCove && webglAvailable && (
            <>
              <button
                type="button"
                onClick={() =>
                  setBasemapMode((m) => (m === 'ocean' ? 'satellite' : 'ocean'))
                }
                className="px-2.5 py-1 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
              >
                <Layers className="w-3 h-3 text-[#1B576E]" />
                <span>{basemapMode === 'ocean' ? 'Satellite' : 'Ocean Chart'}</span>
              </button>

              <button
                type="button"
                onClick={() => fitMapToStops(catalog, true)}
                className="px-2.5 py-1 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3 text-[#1B576E]" />
                <span>Fit Route</span>
              </button>
            </>
          )}

          {!show3DCove && (
            <button
              type="button"
              onClick={() => {
                setDropPinMode((prev) => !prev);
                setPendingCoords(null);
                setPinError(null);
              }}
              className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1 cursor-pointer ${
                dropPinMode
                  ? 'bg-[#D84F29] text-white border-[#D84F29]'
                  : 'bg-[#FAFBF4] text-[#09384E] border-[#C8B484] hover:bg-[#E3F0F0]'
              }`}
            >
              <Crosshair className="w-3 h-3" />
              <span>{dropPinMode ? 'Cancel Pin Drop' : 'Drop Custom Pin'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={!canView3DCove}
            title={
              canView3DCove
                ? 'Switch to 3D satellite terrain cove view'
                : 'Select an anchorage or harbor to launch 3D Cove View'
            }
            onClick={() => onToggle3DCove(!show3DCove)}
            className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              show3DCove
                ? 'bg-[#09384E] text-[#C39F58] border-[#09384E]'
                : 'bg-[#FAFBF4] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
            }`}
          >
            <Mountain className="w-3 h-3" aria-hidden="true" />
            <span>{show3DCove ? '2D Leg Chart' : '3D Cove View'}</span>
          </button>
        </div>
      </div>

      {/* Drop Custom Pin Guidance Banner */}
      {dropPinMode && !show3DCove && (
        <div className="px-4 py-2 bg-[#D84F29]/10 border-b border-[#D84F29]/30 flex items-center justify-between gap-2 text-xs text-[#09384E]">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-[#D84F29] shrink-0" />
            <span>
              <strong>Drop Custom Pin Mode:</strong> Click anywhere on the chart
              to place a new anchorage or waypoint pin.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDropPinMode(false);
              setPendingCoords(null);
            }}
            className="font-mono text-[10px] font-bold uppercase text-[#D84F29] hover:underline cursor-pointer shrink-0"
          >
            Done
          </button>
        </div>
      )}

      {/* Main Chart Viewport (Explicit Height Required for MapLibre & CoastalStopCoveMap) */}
      <div className="relative h-[380px] sm:h-[420px] lg:h-[clamp(420px,calc(100dvh-260px),560px)] w-full bg-[#E3F0F0]">
        {show3DCove && canView3DCove && inspectedStop ? (
          isInspectedInCoastalGuide && coastalLegGuide ? (
            <CoastalStopCoveMap
              key={`leg-guide-${coastalLegGuide.id}`}
              leg={coastalLegGuide}
              activeStopId={inspectedStop.id}
              onSelectStop={(id) => onInspectStop(id)}
            />
          ) : singleCoveTarget ? (
            <CoastalStopCoveMap
              key="single-target-cove"
              singleTarget={singleCoveTarget}
            />
          ) : null
        ) : webglAvailable ? (
          <div ref={containerRef} className="h-full w-full" />
        ) : (
          /* Graceful Interactive SVG Schematic Leg Chart Fallback */
          <div className="h-full w-full flex flex-col justify-between bg-[#E3F0F0] chart-grid-bg p-3">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#1B576E]">
              <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider">
                <Compass className="w-3.5 h-3.5 text-[#8C6B2C]" />
                Schematic Chart Mode (WebGL2 unavailable)
              </span>
              <span className="tabular-nums">
                Leg {String(legNumber).padStart(2, '0')} &middot;{' '}
                {visibleStops.length} stops
              </span>
            </div>

            <svg
              viewBox={`0 0 ${svgProjection.width} ${svgProjection.height}`}
              onClick={handleSvgClick}
              className={`w-full flex-1 ${dropPinMode ? 'cursor-crosshair' : ''}`}
              role="img"
              aria-label={`Interactive schematic route chart for Leg ${legNumber}`}
            >
              {/* Subtle Latitude / Longitude Graticule */}
              {[0.2, 0.4, 0.6, 0.8].map((f) => (
                <g key={f} stroke="#1B576E" strokeOpacity="0.12" strokeWidth="1">
                  <line
                    x1={0}
                    y1={svgProjection.height * f}
                    x2={svgProjection.width}
                    y2={svgProjection.height * f}
                  />
                  <line
                    x1={svgProjection.width * f}
                    y1={0}
                    x2={svgProjection.width * f}
                    y2={svgProjection.height}
                  />
                </g>
              ))}

              {/* Reference leg track */}
              {referenceCoords.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#1B576E"
                  strokeOpacity="0.32"
                  strokeWidth="2"
                  points={referenceCoords
                    .map(([lon, lat]) => {
                      const p = svgProjection.project(lon, lat);
                      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              )}

              {/* Active dashed coral route line with vellum halo */}
              {activeRouteCoords.length >= 2 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#FAFBF4"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={activeRouteCoords
                      .map(([lon, lat]) => {
                        const p = svgProjection.project(lon, lat);
                        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                  <polyline
                    fill="none"
                    stroke="#D84F29"
                    strokeWidth="3"
                    strokeDasharray="8 5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={activeRouteCoords
                      .map(([lon, lat]) => {
                        const p = svgProjection.project(lon, lat);
                        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                </>
              )}

              {/* Pending Custom Pin Marker */}
              {pendingCoords && (() => {
                const p = svgProjection.project(
                  pendingCoords.lon,
                  pendingCoords.lat
                );
                return (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={8}
                    fill="#D84F29"
                    stroke="#FAFBF4"
                    strokeWidth="2.5"
                  />
                );
              })()}

              {/* Clickable Stop Pins */}
              {visibleStops.map((stop) => {
                const p = svgProjection.project(stop.lon, stop.lat);
                const routeIdx = selectedRouteOrder.idxMap.get(stop.id) ?? -1;
                const inRoute = routeIdx >= 0;
                const isEndpoint =
                  routeIdx === 0 ||
                  (routeIdx > 0 &&
                    routeIdx === selectedRouteOrder.ordered.length - 1);
                const isInspected = stop.id === inspectedStopId;

                return (
                  <g
                    key={stop.id}
                    transform={`translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onInspectStop(stop.id);
                    }}
                    className="cursor-pointer"
                  >
                    <title>
                      {stop.name} ({stop.milepostNM} NM)
                    </title>
                    {inRoute ? (
                      <>
                        <circle
                          r={isInspected ? 12 : isEndpoint ? 11 : 9}
                          fill={isEndpoint ? '#D84F29' : '#09384E'}
                          stroke={isInspected ? '#C39F58' : '#FAFBF4'}
                          strokeWidth={isInspected ? 2.5 : 1.8}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#FAFBF4"
                          fontSize="9"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {routeIdx + 1}
                        </text>
                      </>
                    ) : stop.kind === 'waypoint' ? (
                      <rect
                        x={-5.5}
                        y={-5.5}
                        width={11}
                        height={11}
                        transform="rotate(45)"
                        fill="#C39F58"
                        stroke={isInspected ? '#09384E' : '#FAFBF4'}
                        strokeWidth={1.6}
                      />
                    ) : (
                      <circle
                        r={
                          stop.isFamilyDestination
                            ? 8
                            : stop.tier === 'custom'
                              ? 7
                              : stop.tier === 'featured'
                                ? 6.5
                                : 5
                        }
                        fill={
                          stop.isFamilyDestination
                            ? '#BE185D'
                            : stop.tier === 'custom'
                              ? '#D84F29'
                              : stop.tier === 'featured'
                                ? '#C39F58'
                                : '#1B7A5E'
                        }
                        stroke={
                          stop.isFamilyDestination
                            ? '#C39F58'
                            : isInspected
                              ? '#09384E'
                              : '#FAFBF4'
                        }
                        strokeWidth={isInspected || stop.isFamilyDestination ? 2.2 : 1.4}
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Inline Drop Custom Pin Form */}
      {pendingCoords && !show3DCove && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCustomPin();
          }}
          className="p-4 border-t border-[#C8B484] bg-[#F2F4E7] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#D84F29]" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                New Custom Pin &middot;{' '}
                <span className="tabular-nums text-[#1B576E]">
                  {formatDDM(pendingCoords.lat, pendingCoords.lon)}
                </span>{' '}
                &middot;{' '}
                <span className="tabular-nums text-[#8C6B2C]">
                  ~{pendingCoords.milepostNM} NM
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPendingCoords(null)}
              aria-label="Cancel new pin"
              className="p-1 text-[#53717F] hover:text-[#09384E] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {pinError && (
            <div
              role="alert"
              className="flex items-center gap-1.5 text-xs text-[#D84F29]"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{pinError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={pinName}
              onChange={(e) => setPinName(e.target.value)}
              placeholder="Cove / Anchorage Name *"
              className="sm:col-span-5 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 focus:border-[#1B576E]"
            />
            <input
              type="number"
              min={1}
              max={300}
              value={pinDepthFt}
              onChange={(e) => setPinDepthFt(e.target.value)}
              placeholder="Depth (ft)"
              className="sm:col-span-2 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs font-mono tabular-nums text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 focus:border-[#1B576E]"
            />
            <input
              type="text"
              maxLength={200}
              value={pinShelterNote}
              onChange={(e) => setPinShelterNote(e.target.value)}
              placeholder="Shelter / holding (optional)"
              className="sm:col-span-5 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 focus:border-[#1B576E]"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              maxLength={240}
              value={pinVibeNote}
              onChange={(e) => setPinVibeNote(e.target.value)}
              placeholder="Why stop here? (surf break, fish tacos, great sunset...)"
              className="flex-1 min-w-0 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 focus:border-[#1B576E]"
            />
            <button
              type="submit"
              disabled={savingPin}
              className="px-4 py-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savingPin ? 'Saving Pin...' : 'Save Pin'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Compact Chart Legend Footer */}
      <div className="px-3.5 py-2 border-t border-[#D4D7C5] bg-[#FAFBF4] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#53717F]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#D84F29] inline-block" />
            Point A/B
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#09384E] inline-block" />
            In Route
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C39F58] inline-block" />
            Featured
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B7A5E] inline-block" />
            Light Cove
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-[#C39F58] rotate-45 inline-block" />
            Offshore WP
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#D84F29] bg-[#FAFBF4] inline-block" />
            Crew Pin
          </span>
        </div>
        <span>Click any pin to inspect, vote, or add to route</span>
      </div>
    </div>
  );
}
