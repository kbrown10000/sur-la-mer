'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { CoastalLegGuide } from '@/types/ports';
import {
  createSatelliteGlobeStyle,
  hasWebGL2Support,
  MAPLIBRE_WORKER_URL,
  TERRAIN_SOURCE_ID,
} from '@/lib/maplibre-style';
import {
  buildCoastalLegGeoJSON,
  type ResolvedCoastalStop,
} from '@/lib/globe-geojson';
import { Check, Mountain, Eye, RotateCcw, Globe } from 'lucide-react';

export interface CoastalStopCoveMapProps {
  leg: CoastalLegGuide;
  activeStopId: string;
  onSelectStop: (stopId: string) => void;
}

/**
 * Interactive 3D Satellite & Terrain cove viewer embedded inside the
 * Multi-Leg Coastal Pilot (LegAnchoragesShowcase). Supports all stops
 * across Legs 1–4+ with live coastal passage track and clickable stop pins.
 */
export default function CoastalStopCoveMap({
  leg,
  activeStopId,
  onSelectStop,
}: CoastalStopCoveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<
    { id: string; marker: maplibregl.Marker; el: HTMLButtonElement }[]
  >([]);

  const [webglSupported, setWebglSupported] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  const [terrainEnabled, setTerrainEnabled] = useState(true);
  const [isTilted, setIsTilted] = useState(true);

  const onSelectRef = useRef(onSelectStop);
  onSelectRef.current = onSelectStop;

  const legGeo = useMemo(() => buildCoastalLegGeoJSON(leg), [leg]);

  const activeStop: ResolvedCoastalStop | undefined = useMemo(() => {
    return (
      legGeo.stops.find((s) => s.id === activeStopId) || legGeo.stops[0]
    );
  }, [legGeo.stops, activeStopId]);

  const prevStopIdRef = useRef<string>(activeStopId);
  const prevLegIdRef = useRef<string>(leg.id);

  const flyToStop = useCallback((stop: ResolvedCoastalStop, tilted = true) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [stop.lon, stop.lat],
      zoom: 12.8,
      pitch: tilted ? 56 : 0,
      bearing: tilted ? -20 : 0,
      duration: 1500,
      essential: true,
    });
  }, []);

  // Mount MapLibre GL JS once
  useEffect(() => {
    if (!hasWebGL2Support()) {
      setWebglSupported(false);
      return;
    }
    const container = containerRef.current;
    if (!container || !activeStop) return;

    let map: maplibregl.Map;
    try {
      maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      map = new maplibregl.Map({
        container,
        style: createSatelliteGlobeStyle({
          globe: false,
          enableInitialTerrain: true,
          terrainExaggeration: 1.4,
          showReferenceLabels: true,
          transparentSpace: false,
        }),
        center: [activeStop.lon, activeStop.lat],
        zoom: 12.6,
        minZoom: 4.5,
        maxZoom: 17,
        pitch: 56,
        maxPitch: 75,
        bearing: -20,
        attributionControl: false,
      });
    } catch {
      setWebglSupported(false);
      return;
    }

    mapRef.current = map;
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-left'
    );

    map.on('load', () => {
      map.addSource('coastal-leg-track', {
        type: 'geojson',
        data: legGeo.track,
      });

      map.addLayer({
        id: 'coastal-leg-track-glow',
        type: 'line',
        source: 'coastal-leg-track',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#E5CC8F',
          'line-width': 6,
          'line-blur': 4,
          'line-opacity': 0.25,
        },
      });

      map.addLayer({
        id: 'coastal-leg-track-line',
        type: 'line',
        source: 'coastal-leg-track',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#F07148',
          'line-width': 2.6,
          'line-dasharray': [3, 2.2],
          'line-opacity': 0.92,
        },
      });

      setIsLoaded(true);
    });

    return () => {
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setIsLoaded(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild coastal leg track + clickable numbered markers whenever leg changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    const trackSrc = map.getSource('coastal-leg-track') as
      | maplibregl.GeoJSONSource
      | undefined;
    trackSrc?.setData(legGeo.track);

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current = [];

    const created: {
      id: string;
      marker: maplibregl.Marker;
      el: HTMLButtonElement;
    }[] = [];

    legGeo.stops.forEach((stop) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'group relative flex items-center gap-1.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]';
      btn.style.cursor = 'pointer';
      btn.setAttribute('aria-label', `Fly 3D satellite map to ${stop.name}`);

      btn.innerHTML = `
        <span data-badge class="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#FAFBF4] bg-[#09384E] font-mono text-[10px] font-bold text-[#E5CC8F] shadow-md transition-transform group-hover:scale-110">
          ${stop.order}
        </span>
        <span data-name class="whitespace-nowrap rounded-md border border-[#C39F58]/60 bg-[#09384E]/90 px-2 py-0.5 text-[11px] font-bold text-[#FAFBF4] shadow-md backdrop-blur-sm">
          ${stop.shortName}
        </span>
      `;

      btn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        onSelectRef.current(stop.id);
      });

      const marker = new maplibregl.Marker({
        element: btn,
        anchor: 'left',
        opacityWhenCovered: '0.35',
      })
        .setLngLat([stop.lon, stop.lat])
        .addTo(map);

      created.push({ id: stop.id, marker, el: btn });
    });

    markersRef.current = created;

    if (prevLegIdRef.current !== leg.id && activeStop) {
      prevLegIdRef.current = leg.id;
      prevStopIdRef.current = activeStop.id;
      flyToStop(activeStop, isTilted);
    }
  }, [leg.id, legGeo, isLoaded, activeStop, isTilted, flyToStop]);

  // Highlight active stop marker & fly camera on stop selection change
  useEffect(() => {
    markersRef.current.forEach(({ id, el }) => {
      const isSelected = id === activeStopId;
      const badge = el.querySelector<HTMLElement>('[data-badge]');
      const name = el.querySelector<HTMLElement>('[data-name]');
      if (badge) {
        badge.style.backgroundColor = isSelected ? '#D84F29' : '#09384E';
        badge.style.color = isSelected ? '#FAFBF4' : '#E5CC8F';
        badge.style.transform = isSelected ? 'scale(1.15)' : 'scale(1)';
      }
      if (name) {
        name.style.borderColor = isSelected ? '#D84F29' : 'rgba(195,159,88,0.6)';
        name.style.backgroundColor = isSelected
          ? 'rgba(216, 79, 41, 0.94)'
          : 'rgba(9, 56, 78, 0.88)';
      }
    });

    if (isLoaded && activeStop && prevStopIdRef.current !== activeStopId) {
      prevStopIdRef.current = activeStopId;
      flyToStop(activeStop, isTilted);
    }
  }, [activeStopId, activeStop, isLoaded, isTilted, flyToStop]);

  // Sync 3D terrain toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;
    if (terrainEnabled) {
      map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration: 1.4 });
    } else {
      map.setTerrain(null);
    }
  }, [terrainEnabled, isLoaded]);

  const handleTogglePitch = () => {
    const nextTilted = !isTilted;
    setIsTilted(nextTilted);
    mapRef.current?.easeTo({
      pitch: nextTilted ? 56 : 0,
      bearing: nextTilted ? -20 : 0,
      duration: 650,
    });
  };

  const handleFitWholeLeg = () => {
    const map = mapRef.current;
    if (!map || legGeo.stops.length === 0) return;
    const bounds = new maplibregl.LngLatBounds();
    legGeo.stops.forEach((s) => bounds.extend([s.lon, s.lat]));
    map.fitBounds(bounds, {
      padding: { top: 56, bottom: 56, left: 48, right: 48 },
      maxZoom: 11,
      pitch: isTilted ? 36 : 0,
      duration: 1400,
    });
  };

  if (!webglSupported) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#E3F0F0] p-6 text-center text-xs font-mono text-[#09384E]">
        WebGL2 is unavailable in this browser — switch to Photo view to explore this cove.
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[#8BC5D6]">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label={`3D satellite cove map for ${activeStop?.name || leg.heading}`}
      />

      {!isLoaded && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#E3F0F0]/75">
          <div className="flex items-center gap-2 rounded-full border border-[#B08B4B] bg-[#09384E] px-3.5 py-1.5 font-mono text-[11px] text-[#FAFBF4] shadow">
            <Globe className="h-3.5 w-3.5 animate-spin text-[#E5CC8F]" />
            <span>Loading 3D Cove&hellip;</span>
          </div>
        </div>
      )}

      {/* Bottom-Right Compact 3D Terrain / Tilt / Full Leg Controls */}
      <div className="absolute bottom-2.5 right-2.5 z-20 flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setTerrainEnabled((v) => !v)}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm transition-colors ${
            terrainEnabled
              ? 'border-[#E5CC8F] bg-[#C39F58] text-[#09384E] font-bold shadow-sm'
              : 'border-[#367684] bg-[#09384E]/80 text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4]'
          }`}
          aria-pressed={terrainEnabled}
        >
          {terrainEnabled && <Check className="h-3 w-3" aria-hidden="true" />}
          <Mountain className="h-3 w-3" aria-hidden="true" />
          <span>3D Terrain</span>
        </button>
        <button
          type="button"
          onClick={handleTogglePitch}
          className="inline-flex items-center gap-1 rounded-full border border-[#C39F58]/70 bg-[#09384E]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] backdrop-blur-sm hover:bg-[#09384E]"
        >
          <Eye className="h-3 w-3 text-[#E5CC8F]" />
          <span>{isTilted ? 'Top-Down' : '3D Tilt'}</span>
        </button>
        <button
          type="button"
          onClick={handleFitWholeLeg}
          className="inline-flex items-center gap-1 rounded-full border border-[#C39F58]/70 bg-[#09384E]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] backdrop-blur-sm hover:bg-[#09384E]"
          title={`Frame all ${leg.stops.length} anchorages on Leg ${leg.legNumber}`}
        >
          <RotateCcw className="h-3 w-3" />
          <span>Full Leg</span>
        </button>
      </div>
    </div>
  );
}
