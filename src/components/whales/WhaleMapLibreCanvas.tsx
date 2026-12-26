'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  WhaleSpeciesId,
  WhaleTheaterId,
  WhaleZone,
} from '@/types/whales';
import {
  WHALE_SPECIES,
  WHALE_THEATERS,
  WHALE_ZONES,
  WHALE_MIGRATION_CORRIDORS,
} from '@/data/whales';
import {
  createSatelliteGlobeStyle,
  MAPLIBRE_WORKER_URL,
  TERRAIN_SOURCE_ID,
} from '@/lib/maplibre-style';
import {
  FULL_VOYAGE_WHALE_BOUNDS,
  computeSpeciesZonesBounds,
  buildWhaleZonesGeoJSON,
  buildWhaleZoneCentroidsGeoJSON,
  buildMigrationCorridorsGeoJSON,
} from '@/lib/whales-geojson';
import { Plus, Minus, RotateCcw } from 'lucide-react';

export interface WhaleMapLibreCanvasProps {
  selectedSpecies: WhaleSpeciesId | 'all';
  selectedTheaterId: WhaleTheaterId | null;
  selectedZoneId: string | null;
  onSelectZone: (zoneId: string) => void;
  onClearZone?: () => void;
  onWebGLError?: () => void;
}

const SOURCES = {
  zones: 'whale-zones-source',
  corridors: 'whale-corridors-source',
  centroids: 'whale-centroids-source',
} as const;

const LAYERS = {
  zonesFill: 'whale-zones-fill',
  zonesStroke: 'whale-zones-stroke',
  corridorsLine: 'whale-corridors-line',
  centroidsGlow: 'whale-centroids-glow',
  centroidsDot: 'whale-centroids-dot',
} as const;

/**
 * Satellite + 3D terrain interactive WebGL map for Whales of the Voyage Atlas.
 * Built on MapLibre GL JS v5/v6 with flat Mercator projection spanning 122°W to 16°E.
 * Automatically adds GeoJSON sources and layers for whale zones, migration corridors, and pins.
 * Handles camera fitBounds / flyTo on theater and zone selection.
 */
export default function WhaleMapLibreCanvas({
  selectedSpecies,
  selectedTheaterId,
  selectedZoneId,
  onSelectZone,
  onClearZone,
  onWebGLError,
}: WhaleMapLibreCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const isLoadedRef = useRef(false);

  const onSelectZoneRef = useRef(onSelectZone);
  onSelectZoneRef.current = onSelectZone;

  const onClearZoneRef = useRef(onClearZone);
  onClearZoneRef.current = onClearZone;

  const onWebGLErrorRef = useRef(onWebGLError);
  onWebGLErrorRef.current = onWebGLError;

  const selectedSpeciesRef = useRef(selectedSpecies);
  selectedSpeciesRef.current = selectedSpecies;

  // Initialize MapLibre GL map
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isCompact = typeof window !== 'undefined' && window.innerWidth < 640;

    let map: maplibregl.Map;
    try {
      maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      map = new maplibregl.Map({
        container,
        style: createSatelliteGlobeStyle({
          globe: false, // Flat Mercator projection
          enableInitialTerrain: true,
          terrainExaggeration: 1.35,
          showReferenceLabels: true,
          transparentSpace: true,
        }),
        center: [-55, 28],
        zoom: isCompact ? 1.8 : 2.2,
        pitch: 0,
        bearing: 0,
        attributionControl: false,
        cooperativeGestures: true,
      });
      mapRef.current = map;
    } catch (err) {
      console.warn('MapLibre WebGL initialization failed, falling back to flat chart:', err);
      onWebGLErrorRef.current?.();
      return;
    }

    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right'
    );

    map.on('error', (e) => {
      if (e?.error && String(e.error).toLowerCase().includes('webgl')) {
        onWebGLErrorRef.current?.();
      }
    });

    map.on('load', () => {
      isLoadedRef.current = true;

      const currentSpecies = selectedSpeciesRef.current;

      // 1. Whale Habitats Polygon Fill & Stroke Source
      map.addSource(SOURCES.zones, {
        type: 'geojson',
        data: buildWhaleZonesGeoJSON(WHALE_ZONES, currentSpecies),
      });

      // 2. Migration Corridors LineStrings Source
      map.addSource(SOURCES.corridors, {
        type: 'geojson',
        data: buildMigrationCorridorsGeoJSON(WHALE_MIGRATION_CORRIDORS, currentSpecies),
      });

      // 3. Zone Centroids Points Source
      map.addSource(SOURCES.centroids, {
        type: 'geojson',
        data: buildWhaleZoneCentroidsGeoJSON(WHALE_ZONES, currentSpecies),
      });

      // Fit full voyage bounds (or active species bounds) immediately without clipping California/Baja
      const initialBounds =
        currentSpecies !== 'all'
          ? computeSpeciesZonesBounds(currentSpecies) ?? FULL_VOYAGE_WHALE_BOUNDS
          : FULL_VOYAGE_WHALE_BOUNDS;
      map.fitBounds(initialBounds, {
        padding: isCompact ? 24 : { top: 48, bottom: 48, left: 36, right: 36 },
        pitch: 0,
        bearing: 0,
        duration: 0,
      });

      // Add Corridors Line Layer
      map.addLayer({
        id: LAYERS.corridorsLine,
        type: 'line',
        source: SOURCES.corridors,
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.4,
          'line-dasharray': [4, 3],
          'line-opacity': 0.85,
        },
      });

      // Add Zones Polygon Fill Layer
      map.addLayer({
        id: LAYERS.zonesFill,
        type: 'fill',
        source: SOURCES.zones,
        paint: {
          'fill-color': ['get', 'activeSpeciesColor'],
          'fill-opacity': 0.35,
        },
      });

      // Add Zones Polygon Stroke Outline Layer
      map.addLayer({
        id: LAYERS.zonesStroke,
        type: 'line',
        source: SOURCES.zones,
        paint: {
          'line-color': ['get', 'activeSpeciesColor'],
          'line-width': 2.0,
          'line-opacity': 0.95,
        },
      });

      // Add Zone Centroids Glow & Dot Layers
      map.addLayer({
        id: LAYERS.centroidsGlow,
        type: 'circle',
        source: SOURCES.centroids,
        paint: {
          'circle-radius': 8,
          'circle-color': ['get', 'activeSpeciesColor'],
          'circle-opacity': 0.3,
        },
      });

      map.addLayer({
        id: LAYERS.centroidsDot,
        type: 'circle',
        source: SOURCES.centroids,
        paint: {
          'circle-radius': 5,
          'circle-color': ['get', 'activeSpeciesColor'],
          'circle-stroke-width': 1.8,
          'circle-stroke-color': '#FAFBF4',
          'circle-opacity': 1.0,
        },
      });

      // Interactive hover pointer
      const setPointer = () => {
        map.getCanvas().style.cursor = 'pointer';
      };
      const resetPointer = () => {
        map.getCanvas().style.cursor = '';
      };

      map.on('mouseenter', LAYERS.zonesFill, setPointer);
      map.on('mouseleave', LAYERS.zonesFill, resetPointer);
      map.on('mouseenter', LAYERS.centroidsDot, setPointer);
      map.on('mouseleave', LAYERS.centroidsDot, resetPointer);

      // Click on zone fill
      map.on('click', LAYERS.zonesFill, (e) => {
        if (!e.features || e.features.length === 0) return;
        const feature = e.features[0];
        const zoneId = feature.properties?.id;
        if (zoneId) {
          onSelectZoneRef.current(zoneId);
        }
      });

      // Click on centroid dot
      map.on('click', LAYERS.centroidsDot, (e) => {
        if (!e.features || e.features.length === 0) return;
        const feature = e.features[0];
        const zoneId = feature.properties?.id;
        if (zoneId) {
          onSelectZoneRef.current(zoneId);
        }
      });

      // Clicking on background outside zones clears selection
      map.on('click', (e) => {
        const features = map.queryRenderedFeatures(e.point, {
          layers: [LAYERS.zonesFill, LAYERS.centroidsDot],
        });
        if (features.length === 0) {
          onClearZoneRef.current?.();
        }
      });
    });

    return () => {
      isLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []); // Run once on mount

  // Update GeoJSON data when selectedSpecies changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;

    const zonesSrc = map.getSource(SOURCES.zones) as maplibregl.GeoJSONSource | undefined;
    if (zonesSrc) {
      zonesSrc.setData(buildWhaleZonesGeoJSON(WHALE_ZONES, selectedSpecies));
    }

    const corridorsSrc = map.getSource(SOURCES.corridors) as maplibregl.GeoJSONSource | undefined;
    if (corridorsSrc) {
      corridorsSrc.setData(
        buildMigrationCorridorsGeoJSON(WHALE_MIGRATION_CORRIDORS, selectedSpecies)
      );
    }

    const centroidsSrc = map.getSource(SOURCES.centroids) as maplibregl.GeoJSONSource | undefined;
    if (centroidsSrc) {
      centroidsSrc.setData(
        buildWhaleZoneCentroidsGeoJSON(WHALE_ZONES, selectedSpecies)
      );
    }
  }, [selectedSpecies]);

  // Update highlighted zone styling
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;

    if (!map.getLayer(LAYERS.zonesFill)) return;

    if (selectedZoneId) {
      map.setPaintProperty(LAYERS.zonesFill, 'fill-opacity', [
        'case',
        ['==', ['get', 'id'], selectedZoneId],
        0.7,
        0.25,
      ]);
      map.setPaintProperty(LAYERS.zonesStroke, 'line-width', [
        'case',
        ['==', ['get', 'id'], selectedZoneId],
        3.5,
        1.8,
      ]);
    } else {
      map.setPaintProperty(LAYERS.zonesFill, 'fill-opacity', 0.35);
      map.setPaintProperty(LAYERS.zonesStroke, 'line-width', 2.0);
    }
  }, [selectedZoneId]);

  // Camera animation when species, theater, or zone changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;

    if (selectedZoneId) {
      const zone = WHALE_ZONES.find((z) => z.id === selectedZoneId);
      if (zone && zone.polygon.length > 0) {
        let minLon = zone.polygon[0][0];
        let maxLon = zone.polygon[0][0];
        let minLat = zone.polygon[0][1];
        let maxLat = zone.polygon[0][1];

        for (const [lon, lat] of zone.polygon) {
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }

        map.fitBounds(
          [
            [minLon, minLat],
            [maxLon, maxLat],
          ],
          {
            padding: { top: 90, bottom: 90, left: 90, right: 90 },
            pitch: 48,
            maxZoom: 9.5,
            duration: 1800,
            essential: true,
          }
        );
        return;
      }
    }

    if (selectedTheaterId) {
      const theater = WHALE_THEATERS.find((t) => t.id === selectedTheaterId);
      if (theater) {
        map.fitBounds(theater.bounds, {
          padding: { top: 70, bottom: 70, left: 70, right: 70 },
          pitch: theater.pitch || 48,
          bearing: theater.bearing || 0,
          duration: 2000,
          essential: true,
        });
        return;
      }
    }

    if (selectedSpecies !== 'all') {
      const bounds = computeSpeciesZonesBounds(selectedSpecies);
      if (bounds) {
        map.fitBounds(bounds, {
          padding: 70,
          pitch: 40,
          maxZoom: 6.5,
          duration: 1500,
          essential: true,
        });
        return;
      }
    }

    // Default full-voyage overview
    map.fitBounds(FULL_VOYAGE_WHALE_BOUNDS, {
      padding: 40,
      pitch: 0,
      bearing: 0,
      duration: 1500,
      essential: true,
    });
  }, [selectedSpecies, selectedTheaterId, selectedZoneId]);

  // Floating map controls
  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleReset = () => {
    const isCompact = typeof window !== 'undefined' && window.innerWidth < 640;
    mapRef.current?.fitBounds(FULL_VOYAGE_WHALE_BOUNDS, {
      padding: isCompact ? 24 : { top: 48, bottom: 48, left: 36, right: 36 },
      pitch: 0,
      bearing: 0,
      duration: 1500,
      essential: true,
    });
    onClearZoneRef.current?.();
  };

  return (
    <div className="relative w-full h-full min-h-[480px] lg:min-h-[580px] bg-[#062535] overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />

      {/* Floating Chart Controls */}
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
        <div className="flex flex-col rounded-xl bg-[#FAFBF4]/95 backdrop-blur-sm border border-[#D4D7C5] shadow-sm overflow-hidden font-mono text-xs">
          <button
            type="button"
            onClick={handleZoomIn}
            className="p-2.5 text-[#09384E] hover:bg-[#E3F0F0] border-b border-[#D4D7C5] transition-colors"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            className="p-2.5 text-[#09384E] hover:bg-[#E3F0F0] border-b border-[#D4D7C5] transition-colors"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="p-2.5 text-[#09384E] hover:bg-[#E3F0F0] transition-colors"
            title="Reset Map View"
            aria-label="Reset Map View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Status Watermark */}
      <div className="absolute bottom-4 left-4 z-10 pointer-events-none">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#09384E]/85 backdrop-blur-sm border border-[#1B576E] font-mono text-[11px] text-[#FAFBF4]">
          <span className="w-2 h-2 rounded-full bg-[#1B7A5E]" aria-hidden="true" />
          <span className="font-bold">SATELLITE &amp; 3D TERRAIN</span>
        </div>
      </div>
    </div>
  );
}