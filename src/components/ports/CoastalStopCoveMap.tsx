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
import { Check, Mountain, Eye, RotateCcw, Globe, Crosshair } from 'lucide-react';

export interface SingleCoveTarget {
  id: string;
  name: string;
  lat: number;
  lon: number;
  formattedCoords: string;
  depthFt?: number;
  subtitle?: string;
}

export type CoastalStopCoveMapProps =
  | {
      leg: CoastalLegGuide;
      activeStopId: string;
      onSelectStop: (stopId: string) => void;
      singleTarget?: undefined;
    }
  | {
      singleTarget: SingleCoveTarget;
      leg?: undefined;
      activeStopId?: undefined;
      onSelectStop?: undefined;
    };

const EMPTY_TRACK_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [],
};

/**
 * Interactive 3D Satellite & Terrain cove viewer supporting BOTH:
 * 1) Multi-stop CoastalLegGuide mode (used in LegAnchoragesShowcase & Featured stops), and
 * 2) Universal `singleTarget` mode for any Light, Corridor, Network, or Crew Custom stop.
 */
export default function CoastalStopCoveMap(props: CoastalStopCoveMapProps) {
  const leg = props.leg;
  const activeStopId = props.activeStopId ?? '';
  const onSelectStop = props.onSelectStop;
  const singleTarget = props.singleTarget;
  const isSingleTargetMode = Boolean(singleTarget);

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
  const isTiltedRef = useRef(isTilted);
  isTiltedRef.current = isTilted;

  const legGeo = useMemo(
    () => (leg ? buildCoastalLegGeoJSON(leg) : null),
    [leg]
  );

  const activeStop: ResolvedCoastalStop | undefined = useMemo(() => {
    if (!legGeo) return undefined;
    return (
      legGeo.stops.find((s) => s.id === activeStopId) || legGeo.stops[0]
    );
  }, [legGeo, activeStopId]);

  const activeStopRef = useRef<ResolvedCoastalStop | undefined>(activeStop);
  activeStopRef.current = activeStop;

  const singleTargetId = singleTarget?.id;
  const singleTargetName = singleTarget?.name;
  const singleTargetLat = singleTarget?.lat;
  const singleTargetLon = singleTarget?.lon;
  const singleTargetDepthFt = singleTarget?.depthFt;

  const initialCenter = useMemo<[number, number] | null>(() => {
    if (singleTargetLon !== undefined && singleTargetLat !== undefined) {
      return [singleTargetLon, singleTargetLat];
    }
    if (activeStop) return [activeStop.lon, activeStop.lat];
    return null;
  }, [singleTargetLon, singleTargetLat, activeStop]);

  const targetName = singleTarget?.name ?? activeStop?.name ?? leg?.heading ?? 'Anchorage';
  const targetCoords =
    singleTarget?.formattedCoords ?? activeStop?.formattedCoords ?? '';
  const targetDepthFt = singleTarget?.depthFt ?? activeStop?.depthFt;

  const prevStopIdRef = useRef<string>(singleTarget?.id ?? activeStopId);
  const prevLegIdRef = useRef<string>(leg?.id ?? 'single-target');

  const flyToCoords = useCallback(
    (lon: number, lat: number, tilted = true, zoom = 12.8) => {
      const map = mapRef.current;
      if (!map) return;
      map.flyTo({
        center: [lon, lat],
        zoom,
        pitch: tilted ? 56 : 0,
        bearing: tilted ? -20 : 0,
        duration: 1500,
        essential: true,
      });
    },
    []
  );

  // Mount MapLibre GL JS once
  useEffect(() => {
    if (!hasWebGL2Support()) {
      setWebglSupported(false);
      return;
    }
    const container = containerRef.current;
    if (!container || !initialCenter) return;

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
        center: initialCenter,
        zoom: isSingleTargetMode ? 13.2 : 12.6,
        minZoom: 4.5,
        maxZoom: 17,
        pitch: 56,
        maxPitch: 75,
        bearing: -20,
        cooperativeGestures: true,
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
        data: legGeo ? legGeo.track : EMPTY_TRACK_GEOJSON,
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
          'line-opacity': 0.3,
        },
      });

      map.addLayer({
        id: 'coastal-leg-track-line',
        type: 'line',
        source: 'coastal-leg-track',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#D84F29',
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

  // Rebuild track + markers for either leg mode or singleTarget mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    const trackSrc = map.getSource('coastal-leg-track') as
      | maplibregl.GeoJSONSource
      | undefined;

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current = [];

    if (
      singleTargetId !== undefined &&
      singleTargetName !== undefined &&
      singleTargetLat !== undefined &&
      singleTargetLon !== undefined
    ) {
      trackSrc?.setData(EMPTY_TRACK_GEOJSON);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'group relative flex items-center gap-1.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E]';
      btn.style.cursor = 'pointer';
      btn.setAttribute(
        'aria-label',
        `Re-center 3D satellite cove on ${singleTargetName}`
      );

      const dot = document.createElement('span');
      dot.setAttribute('data-badge', '');
      dot.className =
        'flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#FAFBF4] bg-[#D84F29] font-mono text-[10px] font-bold text-[#FAFBF4] shadow-md';
      dot.textContent = '●';

      const label = document.createElement('span');
      label.setAttribute('data-name', '');
      label.className =
        'whitespace-nowrap rounded-md border border-[#C39F58]/80 bg-[#09384E]/90 px-2.5 py-0.5 text-[11px] font-bold text-[#FAFBF4] shadow-md backdrop-blur-sm';
      label.textContent =
        singleTargetDepthFt != null
          ? `${singleTargetName} · ${singleTargetDepthFt} ft`
          : singleTargetName;

      btn.appendChild(dot);
      btn.appendChild(label);

      btn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        flyToCoords(singleTargetLon, singleTargetLat, isTiltedRef.current, 13.4);
      });

      const marker = new maplibregl.Marker({
        element: btn,
        anchor: 'left',
        opacityWhenCovered: '0.45',
      })
        .setLngLat([singleTargetLon, singleTargetLat])
        .addTo(map);

      markersRef.current = [{ id: singleTargetId, marker, el: btn }];

      if (prevStopIdRef.current !== singleTargetId) {
        prevStopIdRef.current = singleTargetId;
        flyToCoords(singleTargetLon, singleTargetLat, isTiltedRef.current, 13.2);
      }
      return;
    }

    if (!leg || !legGeo) return;

    trackSrc?.setData(legGeo.track);

    const created: {
      id: string;
      marker: maplibregl.Marker;
      el: HTMLButtonElement;
    }[] = [];

    legGeo.stops.forEach((stop) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'group relative flex items-center gap-1.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E]';
      btn.style.cursor = 'pointer';
      btn.setAttribute('aria-label', `Fly 3D satellite map to ${stop.name}`);

      const badge = document.createElement('span');
      badge.setAttribute('data-badge', '');
      badge.className =
        'flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#FAFBF4] bg-[#09384E] font-mono text-[10px] font-bold text-[#E5CC8F] shadow-md transition-transform group-hover:scale-110';
      badge.textContent = stop.order;

      const nameEl = document.createElement('span');
      nameEl.setAttribute('data-name', '');
      nameEl.className =
        'whitespace-nowrap rounded-md border border-[#C39F58]/60 bg-[#09384E]/90 px-2 py-0.5 text-[11px] font-bold text-[#FAFBF4] shadow-md backdrop-blur-sm';
      nameEl.textContent = stop.shortName;

      btn.appendChild(badge);
      btn.appendChild(nameEl);

      btn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        onSelectRef.current?.(stop.id);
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

    const initialLegStop = activeStopRef.current ?? legGeo.stops[0];
    if (prevLegIdRef.current !== leg.id && initialLegStop) {
      prevLegIdRef.current = leg.id;
      prevStopIdRef.current = initialLegStop.id;
      flyToCoords(initialLegStop.lon, initialLegStop.lat, isTiltedRef.current);
    }
  }, [
    leg,
    legGeo,
    singleTargetId,
    singleTargetName,
    singleTargetLat,
    singleTargetLon,
    singleTargetDepthFt,
    isLoaded,
    flyToCoords,
  ]);

  // Highlight active stop marker & fly camera on stop selection change (leg mode)
  useEffect(() => {
    if (isSingleTargetMode || !legGeo) return;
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
      flyToCoords(activeStop.lon, activeStop.lat, isTiltedRef.current);
    }
  }, [isSingleTargetMode, legGeo, activeStopId, activeStop, isLoaded, flyToCoords]);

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
    isTiltedRef.current = nextTilted;
    setIsTilted(nextTilted);
    mapRef.current?.easeTo({
      pitch: nextTilted ? 56 : 0,
      bearing: nextTilted ? -20 : 0,
      duration: 650,
    });
  };

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    if (singleTarget) {
      flyToCoords(singleTarget.lon, singleTarget.lat, isTilted, 13.2);
      return;
    }
    if (!legGeo || legGeo.stops.length === 0) return;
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
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#E3F0F0] chart-grid-bg p-6 text-center">
        <svg
          viewBox="0 0 80 80"
          className="h-14 w-14 text-[#1B576E]"
          role="img"
          aria-label="Schematic cove compass fallback"
        >
          <circle
            cx="40"
            cy="40"
            r="32"
            fill="#FAFBF4"
            stroke="#C39F58"
            strokeWidth="1.5"
          />
          <circle
            cx="40"
            cy="40"
            r="22"
            fill="none"
            stroke="#1B576E"
            strokeOpacity="0.3"
            strokeDasharray="3 3"
          />
          <line x1="40" y1="8" x2="40" y2="72" stroke="#1B576E" strokeOpacity="0.3" />
          <line x1="8" y1="40" x2="72" y2="40" stroke="#1B576E" strokeOpacity="0.3" />
          <circle cx="40" cy="40" r="5" fill="#D84F29" stroke="#FAFBF4" strokeWidth="2" />
        </svg>
        <div className="space-y-1 max-w-sm">
          <p className="font-serif text-base font-bold text-[#09384E]">{targetName}</p>
          {targetCoords && (
            <p className="font-mono text-[11px] font-semibold text-[#1B576E] tabular-nums">
              {targetCoords}
              {targetDepthFt != null ? ` · ${targetDepthFt} ft` : ''}
            </p>
          )}
          <p className="font-mono text-[10px] text-[#53717F]">
            WebGL2 is unavailable in this browser — schematic position shown.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[#8BC5D6]">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label={`3D satellite cove map for ${targetName}`}
      />

      {/* Top-Left Cove Telemetry Pill in singleTarget mode */}
      {singleTarget && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 max-w-[75%] rounded-xl border border-[#C39F58]/70 bg-[#09384E]/90 px-3 py-1.5 backdrop-blur-sm shadow-sm">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
            3D Satellite Cove View &middot; Esri + Terrarium
          </p>
          <p className="font-serif text-xs sm:text-sm font-bold text-[#FAFBF4] truncate">
            {singleTarget.name}
          </p>
          <p className="font-mono text-[10px] text-[#CBE3E6] tabular-nums truncate">
            {singleTarget.formattedCoords}
            {singleTarget.depthFt != null ? ` · ${singleTarget.depthFt} ft` : ''}
          </p>
        </div>
      )}

      {!isLoaded && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#E3F0F0]/75">
          <div className="flex items-center gap-2 rounded-full border border-[#B08B4B] bg-[#09384E] px-3.5 py-1.5 font-mono text-[11px] text-[#FAFBF4] shadow">
            <Globe className="h-3.5 w-3.5 animate-spin text-[#E5CC8F]" aria-hidden="true" />
            <span>Loading 3D Cove&hellip;</span>
          </div>
        </div>
      )}

      {/* Bottom-Right Compact 3D Terrain / Tilt / Reset Controls */}
      <div className="absolute bottom-2.5 right-2.5 z-20 flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setTerrainEnabled((v) => !v)}
          className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] cursor-pointer ${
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
          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border border-[#C39F58]/70 bg-[#09384E]/90 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] backdrop-blur-sm hover:bg-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] transition-colors cursor-pointer"
        >
          <Eye className="h-3 w-3 text-[#E5CC8F]" aria-hidden="true" />
          <span>{isTilted ? 'Top-Down' : '3D Tilt'}</span>
        </button>
        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border border-[#C39F58]/70 bg-[#09384E]/90 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] backdrop-blur-sm hover:bg-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] transition-colors cursor-pointer"
          title={
            singleTarget
              ? `Re-center 3D satellite view on ${singleTarget.name}`
              : leg
                ? `Frame all ${leg.stops.length} anchorages on Leg ${leg.legNumber}`
                : 'Reset 3D view'
          }
        >
          {singleTarget ? (
            <>
              <Crosshair className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
              <span>Re-center</span>
            </>
          ) : (
            <>
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Full Leg</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
