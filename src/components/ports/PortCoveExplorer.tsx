'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { CanonicalPort } from '@/types/ports';
import {
  createSatelliteGlobeStyle,
  hasWebGL2Support,
  MAPLIBRE_WORKER_URL,
  TERRAIN_SOURCE_ID,
} from '@/lib/maplibre-style';
import { buildPlannedRouteGeoJSON } from '@/lib/globe-geojson';
import {
  Anchor,
  Check,
  Mountain,
  Eye,
  RotateCcw,
  Radio,
  MapPin,
  Globe,
} from 'lucide-react';

export interface PortCoveExplorerProps {
  port: CanonicalPort;
  selectedIndex: number;
  onSelectAnchorage: (idx: number) => void;
}

/**
 * Interactive tilted 3D satellite cove viewer for /ports/[slug].
 * Zero-API-key Esri World Imagery + AWS Terrarium 3D terrain so crew and
 * visiting families can inspect breakwaters, reefs, sandbars, and coastal cliffs.
 */
export default function PortCoveExplorer({
  port,
  selectedIndex,
  onSelectAnchorage,
}: PortCoveExplorerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<
    { idx: number; marker: maplibregl.Marker; el: HTMLButtonElement }[]
  >([]);

  const [shouldMountMap, setShouldMountMap] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  const [terrainEnabled, setTerrainEnabled] = useState(true);
  const [isTilted, setIsTilted] = useState(true);

  const onSelectRef = useRef(onSelectAnchorage);
  onSelectRef.current = onSelectAnchorage;
  const prevIdxRef = useRef(selectedIndex);

  const activeAnchorage = port.anchorages[selectedIndex] || port.anchorages[0];

  // Lazy-mount WebGL map when section scrolls near viewport
  useEffect(() => {
    if (!hasWebGL2Support()) {
      setWebglSupported(false);
      return;
    }

    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldMountMap(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMountMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '260px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const flyToAnchorage = useCallback(
    (idx: number, tilted = true) => {
      const map = mapRef.current;
      const target = port.anchorages[idx] || port.anchorages[0];
      if (!map || !target) return;
      map.flyTo({
        center: [target.lon, target.lat],
        zoom: 13.0,
        pitch: tilted ? 56 : 0,
        bearing: tilted ? -22 : 0,
        duration: 1500,
        essential: true,
      });
    },
    [port.anchorages]
  );

  useEffect(() => {
    if (!shouldMountMap || !webglSupported) return;
    const container = mapContainerRef.current;
    if (!container) return;

    const first = port.anchorages[0];
    const startLon = first?.lon ?? port.coordinates.lon;
    const startLat = first?.lat ?? port.coordinates.lat;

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
        center: [startLon, startLat],
        zoom: 12.6,
        minZoom: 6,
        maxZoom: 17,
        pitch: 56,
        maxPitch: 75,
        bearing: -22,
        attributionControl: false,
      });
    } catch {
      setWebglSupported(false);
      return;
    }

    mapRef.current = map;
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right'
    );

    map.on('load', () => {
      map.addSource('cove-route-track', {
        type: 'geojson',
        data: buildPlannedRouteGeoJSON(),
      });

      map.addLayer({
        id: 'cove-route-line',
        type: 'line',
        source: 'cove-route-track',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#F07148',
          'line-width': 2.6,
          'line-dasharray': [3, 2.5],
          'line-opacity': 0.85,
        },
      });

      const created: {
        idx: number;
        marker: maplibregl.Marker;
        el: HTMLButtonElement;
      }[] = [];

      port.anchorages.forEach((anch, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'group relative flex items-center gap-1.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]';
        btn.style.cursor = 'pointer';
        btn.setAttribute('aria-label', `Inspect ${anch.name} on 3D satellite map`);

        const shortTitle = anch.name.split('—')[0].trim();
        btn.innerHTML = `
          <span data-badge class="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#FAFBF4] bg-[#09384E] font-mono text-[10px] font-bold text-[#E5CC8F] shadow-md transition-transform group-hover:scale-110">
            0${idx + 1}
          </span>
          <span data-name class="whitespace-nowrap rounded-md border border-[#C39F58]/60 bg-[#09384E]/88 px-2 py-0.5 text-[11px] font-bold text-[#FAFBF4] shadow-md backdrop-blur-sm">
            ${shortTitle}
          </span>
        `;

        btn.addEventListener('click', (evt) => {
          evt.stopPropagation();
          onSelectRef.current(idx);
        });

        const marker = new maplibregl.Marker({
          element: btn,
          anchor: 'left',
          opacityWhenCovered: '0.35',
        })
          .setLngLat([anch.lon, anch.lat])
          .addTo(map);

        created.push({ idx, marker, el: btn });
      });

      markersRef.current = created;
      setIsLoaded(true);
    });

    return () => {
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setIsLoaded(false);
    };
  }, [shouldMountMap, webglSupported, port]);

  // Highlight selected marker & fly camera when selectedIndex changes
  useEffect(() => {
    markersRef.current.forEach(({ idx, el }) => {
      const isSelected = idx === selectedIndex;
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

    if (isLoaded && prevIdxRef.current !== selectedIndex) {
      prevIdxRef.current = selectedIndex;
      flyToAnchorage(selectedIndex, isTilted);
    }
  }, [selectedIndex, isLoaded, isTilted, flyToAnchorage]);

  // Toggle 3D terrain on/off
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
    const map = mapRef.current;
    if (map) {
      map.easeTo({
        pitch: nextTilted ? 56 : 0,
        bearing: nextTilted ? -22 : 0,
        duration: 700,
      });
    }
  };

  const handleFitAllAnchorages = () => {
    const map = mapRef.current;
    if (!map || port.anchorages.length === 0) return;
    if (port.anchorages.length === 1) {
      flyToAnchorage(0, isTilted);
      return;
    }
    const bounds = new maplibregl.LngLatBounds();
    port.anchorages.forEach((a) => bounds.extend([a.lon, a.lat]));
    map.fitBounds(bounds, {
      padding: { top: 68, bottom: 88, left: 60, right: 60 },
      maxZoom: 12.8,
      pitch: isTilted ? 48 : 0,
      duration: 1300,
    });
  };

  if (!webglSupported) {
    return null;
  }

  return (
    <div
      ref={wrapperRef}
      className="rounded-2xl border border-[#B08B4B] bg-[#FAFBF4] overflow-hidden shadow-sm"
    >
      {/* Top Brushed-Chartroom Explorer Header & Cove Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#D4D7C5] bg-[#09384E] px-4 py-3 text-[#FAFBF4]">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="h-4 w-4 text-[#E5CC8F] shrink-0" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#E5CC8F] truncate">
            3D Satellite Cove &amp; Terrain Reconnaissance
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {port.anchorages.map((anch, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={anch.name}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectAnchorage(idx)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  active
                    ? 'border-[#D84F29] bg-[#D84F29] text-[#FAFBF4]'
                    : 'border-[#1B576E] bg-[#062535] text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4]'
                }`}
              >
                <span className="font-mono text-[10px]">0{idx + 1}</span>
                <span className="max-w-[160px] truncate">
                  {anch.name.split('—')[0].trim()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3D Satellite Map Viewport */}
      <div className="relative h-[320px] sm:h-[380px] w-full bg-[#B9DCE3]">
        <div
          ref={mapContainerRef}
          className="h-full w-full"
          aria-label={`3D satellite reconnaissance map of ${port.shortName} anchorages`}
        />

        {!isLoaded && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#E3F0F0]/75">
            <div className="flex items-center gap-2 rounded-full border border-[#B08B4B] bg-[#09384E] px-4 py-2 font-mono text-xs text-[#FAFBF4] shadow">
              <Globe className="h-4 w-4 animate-spin text-[#E5CC8F]" />
              <span>Loading 3D Satellite Coves&hellip;</span>
            </div>
          </div>
        )}

        {/* Top-Right Camera & Terrain Controls */}
        <div className="absolute top-3 right-3 z-20 flex flex-wrap items-center gap-1.5">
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
            onClick={handleFitAllAnchorages}
            className="inline-flex items-center gap-1 rounded-full border border-[#C39F58]/70 bg-[#09384E]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] backdrop-blur-sm hover:bg-[#09384E]"
            title="Frame all anchorages in this milestone"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">All Coves</span>
          </button>
        </div>

        {/* Bottom-Left Active Anchorage Telemetry Pill */}
        {activeAnchorage && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[82%] sm:max-w-md rounded-xl border border-[#B08B4B]/80 bg-[#09384E]/90 px-3.5 py-2.5 text-[#FAFBF4] shadow-lg backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
              <span className="inline-flex items-center gap-1 font-bold text-[#E5CC8F]">
                <Anchor className="h-3 w-3 text-[#D84F29]" />
                {activeAnchorage.name}
              </span>
              <span className="font-mono text-[10px] text-[#E5CC8F] tabular-nums">
                {activeAnchorage.depthFt} ft
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#CBE3E6]">
                <Radio className="h-2.5 w-2.5" />
                {activeAnchorage.vhfChannel}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-[#CBE3E6]/90 truncate">
              <MapPin className="h-3 w-3 text-[#D84F29] shrink-0" />
              <span>{activeAnchorage.formattedCoords}</span>
              <span className="hidden sm:inline">&bull;</span>
              <span className="hidden sm:inline truncate">
                {activeAnchorage.shelterQuality}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
