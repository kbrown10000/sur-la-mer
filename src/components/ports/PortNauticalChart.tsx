'use client';

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type {
  PortNauticalChartProps,
  ChartSelectedFeature,
  ApproachWaypoint,
  ChartHazard,
  NavaidLight,
  BailoutHarbor,
} from '@/types/pilotage';
import type { Anchorage } from '@/types/ports';
import {
  createNauticalChartStyle,
  hasWebGL2Support,
  MAPLIBRE_WORKER_URL,
  OCEAN_BASE_LAYER_ID,
  OCEAN_REF_LAYER_ID,
  COASTAL_TOPO_LAYER_ID,
  SATELLITE_LAYER_ID,
  SEAMARK_LAYER_ID,
  APPROACH_TRACK_LAYER_ID,
  WAYPOINT_POINTS_LAYER_ID,
  HAZARD_ZONES_LAYER_ID,
  HAZARD_POINTS_LAYER_ID,
  NAVAID_LIGHTS_LAYER_ID,
  BAILOUT_COVES_LAYER_ID,
  LOCAL_ANCHORAGES_LAYER_ID,
  APPROACH_TRACK_SOURCE_ID,
  WAYPOINT_POINTS_SOURCE_ID,
  HAZARD_ZONES_SOURCE_ID,
  HAZARD_POINTS_SOURCE_ID,
  NAVAID_LIGHTS_SOURCE_ID,
  BAILOUT_COVES_SOURCE_ID,
  LOCAL_ANCHORAGES_SOURCE_ID,
} from '@/lib/maplibre-style';
import {
  formatDDM,
  computeApproachLegs,
  partitionAnchoragesByRadius,
  buildHazardCirclePolygon,
  generateApproachGpx,
  getApproachGpxFilename,
} from '@/lib/nautical-gpx';
import {
  Layers,
  Download,
  AlertTriangle,
  RotateCcw,
  X,
  Compass,
  Anchor,
  Radio,
  Eye,
  EyeOff,
  Navigation,
  ShieldAlert,
  Info,
  CheckCircle2,
  Table,
  Map as MapIcon,
  ChevronRight,
} from 'lucide-react';

const HAZARD_ZONES_OUTLINE_ID = 'hazard-zones-outline';
const WAYPOINT_LABELS_LAYER_ID = 'waypoint-labels';

type BasemapType = 'ocean' | 'satellite';

export default function PortNauticalChart({
  port,
  pilotage,
  activeApproach,
  onSelectApproach,
  selectedFeature,
  onSelectFeature,
  onExportGpx,
}: PortNauticalChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  const [webglSupported, setWebglSupported] = useState<boolean>(true);
  const [isMapLoaded, setIsMapLoaded] = useState<boolean>(false);
  const [shouldMountMap, setShouldMountMap] = useState<boolean>(false);

  // Layer & Display States
  const [basemap, setBasemap] = useState<BasemapType>('ocean');
  const [showSeamarks, setShowSeamarks] = useState<boolean>(true);
  const [showHazards, setShowHazards] = useState<boolean>(true);
  const [showNavaids, setShowNavaids] = useState<boolean>(true);
  const [showBailouts, setShowBailouts] = useState<boolean>(true);
  const [showAnchorages, setShowAnchorages] = useState<boolean>(true);
  const [forceTabularView, setForceTabularView] = useState<boolean>(false);

  // Compute local anchorages (<= 30 NM from active approach chart center)
  const localAnchorages = useMemo(() => {
    return partitionAnchoragesByRadius(
      port.anchorages,
      activeApproach.chartCenter.lat,
      activeApproach.chartCenter.lon,
      30
    ).local;
  }, [port.anchorages, activeApproach.chartCenter.lat, activeApproach.chartCenter.lon]);

  // Compute approach navigation legs
  const approachLegs = useMemo(() => {
    return computeApproachLegs(activeApproach.approachWaypoints);
  }, [activeApproach.approachWaypoints]);

  // Check WebGL2 support once on client mount
  useEffect(() => {
    const supported = hasWebGL2Support();
    setWebglSupported(supported);
    if (!supported) {
      setForceTabularView(true);
      return;
    }

    // Lazy mount with IntersectionObserver to prevent competing WebGL contexts
    const el = containerRef.current;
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

  // 1-Click GPX Download
  const handleDownloadGpx = useCallback(() => {
    const gpxString = generateApproachGpx({
      portName: port.name,
      portSlug: port.slug,
      approach: activeApproach,
      localAnchorages,
    });

    const blob = new Blob([gpxString], {
      type: 'application/gpx+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = getApproachGpxFilename(port.slug, activeApproach.id);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onExportGpx();
  }, [port.name, port.slug, activeApproach, localAnchorages, onExportGpx]);

  // Build GeoJSON payloads
  const trackGeoJSON = useMemo<GeoJSON.Feature<GeoJSON.LineString>>(() => {
    return {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: activeApproach.approachWaypoints.map((w) => [w.lon, w.lat]),
      },
      properties: {
        approachId: activeApproach.id,
      },
    };
  }, [activeApproach]);

  const waypointsGeoJSON = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    return {
      type: 'FeatureCollection',
      features: activeApproach.approachWaypoints.map((w, idx) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [w.lon, w.lat],
        },
        properties: {
          id: w.id,
          code: w.code,
          name: w.name,
          role: w.role,
          order: idx + 1,
          minDepthFt: w.minDepthFt ?? null,
          notes: w.notes,
        },
      })),
    };
  }, [activeApproach]);

  const hazardZonesGeoJSON = useMemo<GeoJSON.FeatureCollection<GeoJSON.Polygon>>(() => {
    return {
      type: 'FeatureCollection',
      features: activeApproach.hazards.map((h) => ({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [buildHazardCirclePolygon(h.lat, h.lon, h.radiusNm || 0.4)],
        },
        properties: {
          id: h.id,
          title: h.title,
          severity: h.severity,
          category: h.category,
          color:
            h.severity === 'critical'
              ? '#D84F29'
              : h.severity === 'caution'
              ? '#B08B4B'
              : '#1B576E',
        },
      })),
    };
  }, [activeApproach]);

  const hazardPointsGeoJSON = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    return {
      type: 'FeatureCollection',
      features: activeApproach.hazards.map((h) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [h.lon, h.lat],
        },
        properties: {
          id: h.id,
          title: h.title,
          severity: h.severity,
          category: h.category,
          radiusNm: h.radiusNm ?? 0,
          triggerCondition: h.triggerCondition,
          detail: h.detail,
          mitigation: h.mitigation,
          color:
            h.severity === 'critical'
              ? '#D84F29'
              : h.severity === 'caution'
              ? '#B08B4B'
              : '#1B576E',
        },
      })),
    };
  }, [activeApproach]);

  const navaidsGeoJSON = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    return {
      type: 'FeatureCollection',
      features: activeApproach.navaids.map((n) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [n.lon, n.lat],
        },
        properties: {
          id: n.id,
          name: n.name,
          type: n.type,
          characteristic: n.characteristic,
          rangeNm: n.rangeNm,
          notes: n.notes,
        },
      })),
    };
  }, [activeApproach]);

  const bailoutsGeoJSON = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    return {
      type: 'FeatureCollection',
      features: activeApproach.bailoutHarbors.map((b) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [b.lon, b.lat],
        },
        properties: {
          id: b.id,
          name: b.name,
          distanceNm: b.distanceNm,
          bearingDeg: b.bearingDeg,
          shelterFrom: b.shelterFrom,
          notes: b.notes,
        },
      })),
    };
  }, [activeApproach]);

  const anchoragesGeoJSON = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    return {
      type: 'FeatureCollection',
      features: localAnchorages.map((a) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [a.lon, a.lat],
        },
        properties: {
          name: a.name,
          depthFt: a.depthFt,
          holding: a.holding,
          shelterQuality: a.shelterQuality,
          cruiserLore: a.cruiserLore,
        },
      })),
    };
  }, [localAnchorages]);

  // Mount MapLibre GL Chart
  useEffect(() => {
    if (!shouldMountMap || !webglSupported || forceTabularView) return;
    const container = mapContainerRef.current;
    if (!container) return;

    let map: maplibregl.Map;
    try {
      maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      map = new maplibregl.Map({
        container,
        style: createNauticalChartStyle({
          basemap: 'ocean',
          showSeamarks: true,
        }),
        center: [activeApproach.chartCenter.lon, activeApproach.chartCenter.lat],
        zoom: activeApproach.chartCenter.zoom,
        minZoom: 4,
        maxZoom: 18,
        pitch: 0,
        bearing: 0,
        attributionControl: false,
      });
    } catch {
      setWebglSupported(false);
      setForceTabularView(true);
      return;
    }

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'nautical' }), 'bottom-left');

    map.on('load', () => {
      // 1. Approach Track Source & Layer
      map.addSource(APPROACH_TRACK_SOURCE_ID, {
        type: 'geojson',
        data: trackGeoJSON,
      });
      map.addLayer({
        id: APPROACH_TRACK_LAYER_ID,
        type: 'line',
        source: APPROACH_TRACK_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          visibility: 'visible',
        },
        paint: {
          'line-color': '#1B576E',
          'line-width': 3.5,
          'line-opacity': 0.9,
        },
      });

      // 2. Hazard Zones (Polygon Buffer) Source & Layer
      map.addSource(HAZARD_ZONES_SOURCE_ID, {
        type: 'geojson',
        data: hazardZonesGeoJSON,
      });
      map.addLayer({
        id: HAZARD_ZONES_LAYER_ID,
        type: 'fill',
        source: HAZARD_ZONES_SOURCE_ID,
        layout: { visibility: showHazards ? 'visible' : 'none' },
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.22,
        },
      });
      map.addLayer({
        id: HAZARD_ZONES_OUTLINE_ID,
        type: 'line',
        source: HAZARD_ZONES_SOURCE_ID,
        layout: { visibility: showHazards ? 'visible' : 'none' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 1.5,
          'line-dasharray': [2, 2],
          'line-opacity': 0.7,
        },
      });

      // 3. Local Anchorages Source & Layer
      map.addSource(LOCAL_ANCHORAGES_SOURCE_ID, {
        type: 'geojson',
        data: anchoragesGeoJSON,
      });
      map.addLayer({
        id: LOCAL_ANCHORAGES_LAYER_ID,
        type: 'circle',
        source: LOCAL_ANCHORAGES_SOURCE_ID,
        layout: { visibility: showAnchorages ? 'visible' : 'none' },
        paint: {
          'circle-radius': 6,
          'circle-color': '#8C6B2C',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FAFBF4',
        },
      });

      // 4. Bailout Coves Source & Layer
      map.addSource(BAILOUT_COVES_SOURCE_ID, {
        type: 'geojson',
        data: bailoutsGeoJSON,
      });
      map.addLayer({
        id: BAILOUT_COVES_LAYER_ID,
        type: 'circle',
        source: BAILOUT_COVES_SOURCE_ID,
        layout: { visibility: showBailouts ? 'visible' : 'none' },
        paint: {
          'circle-radius': 7,
          'circle-color': '#1B7A5E',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FAFBF4',
        },
      });

      // 5. Navaid Lights Source & Layer
      map.addSource(NAVAID_LIGHTS_SOURCE_ID, {
        type: 'geojson',
        data: navaidsGeoJSON,
      });
      map.addLayer({
        id: NAVAID_LIGHTS_LAYER_ID,
        type: 'circle',
        source: NAVAID_LIGHTS_SOURCE_ID,
        layout: { visibility: showNavaids ? 'visible' : 'none' },
        paint: {
          'circle-radius': 6.5,
          'circle-color': '#B08B4B',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#09384E',
        },
      });

      // 6. Hazard Points Source & Layer
      map.addSource(HAZARD_POINTS_SOURCE_ID, {
        type: 'geojson',
        data: hazardPointsGeoJSON,
      });
      map.addLayer({
        id: HAZARD_POINTS_LAYER_ID,
        type: 'circle',
        source: HAZARD_POINTS_SOURCE_ID,
        layout: { visibility: showHazards ? 'visible' : 'none' },
        paint: {
          'circle-radius': 7,
          'circle-color': ['get', 'color'],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FAFBF4',
        },
      });

      // 7. Waypoints Source & Circle Layer
      map.addSource(WAYPOINT_POINTS_SOURCE_ID, {
        type: 'geojson',
        data: waypointsGeoJSON,
      });
      map.addLayer({
        id: WAYPOINT_POINTS_LAYER_ID,
        type: 'circle',
        source: WAYPOINT_POINTS_SOURCE_ID,
        paint: {
          'circle-radius': 6.5,
          'circle-color': '#09384E',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#E5CC8F',
        },
      });

      // 8. Waypoint Labels
      map.addLayer({
        id: WAYPOINT_LABELS_LAYER_ID,
        type: 'symbol',
        source: WAYPOINT_POINTS_SOURCE_ID,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 11,
          'text-offset': [0, 1.2],
          'text-anchor': 'top',
        },
        paint: {
          'text-color': '#09384E',
          'text-halo-color': '#FAFBF4',
          'text-halo-width': 2,
        },
      });

      // Interactive Click Handlers
      const interactiveLayers = [
        WAYPOINT_POINTS_LAYER_ID,
        HAZARD_POINTS_LAYER_ID,
        HAZARD_ZONES_LAYER_ID,
        NAVAID_LIGHTS_LAYER_ID,
        BAILOUT_COVES_LAYER_ID,
        LOCAL_ANCHORAGES_LAYER_ID,
      ];

      interactiveLayers.forEach((layerId) => {
        map.on('mouseenter', layerId, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = '';
        });
      });

      map.on('click', WAYPOINT_POINTS_LAYER_ID, (e) => {
        const feature = e.features?.[0];
        if (feature?.properties?.id) {
          onSelectFeature({ kind: 'waypoint', id: feature.properties.id });
        }
      });

      map.on('click', HAZARD_POINTS_LAYER_ID, (e) => {
        const feature = e.features?.[0];
        if (feature?.properties?.id) {
          onSelectFeature({ kind: 'hazard', id: feature.properties.id });
        }
      });

      map.on('click', HAZARD_ZONES_LAYER_ID, (e) => {
        const feature = e.features?.[0];
        if (feature?.properties?.id) {
          onSelectFeature({ kind: 'hazard', id: feature.properties.id });
        }
      });

      map.on('click', NAVAID_LIGHTS_LAYER_ID, (e) => {
        const feature = e.features?.[0];
        if (feature?.properties?.id) {
          onSelectFeature({ kind: 'navaid', id: feature.properties.id });
        }
      });

      map.on('click', BAILOUT_COVES_LAYER_ID, (e) => {
        const feature = e.features?.[0];
        if (feature?.properties?.id) {
          onSelectFeature({ kind: 'bailout', id: feature.properties.id });
        }
      });

      map.on('click', LOCAL_ANCHORAGES_LAYER_ID, (e) => {
        const feature = e.features?.[0];
        if (feature?.properties?.name) {
          onSelectFeature({ kind: 'anchorage', name: feature.properties.name });
        }
      });

      setIsMapLoaded(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      setIsMapLoaded(false);
    };
  }, [
    shouldMountMap,
    webglSupported,
    forceTabularView,
    activeApproach.chartCenter.lat,
    activeApproach.chartCenter.lon,
    activeApproach.chartCenter.zoom,
    onSelectFeature,
    trackGeoJSON,
    hazardZonesGeoJSON,
    hazardPointsGeoJSON,
    navaidsGeoJSON,
    bailoutsGeoJSON,
    anchoragesGeoJSON,
    waypointsGeoJSON,
    showHazards,
    showNavaids,
    showBailouts,
    showAnchorages,
  ]);

  // Update GeoJSON sources & camera when activeApproach or data changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    try {
      (map.getSource(APPROACH_TRACK_SOURCE_ID) as maplibregl.GeoJSONSource)?.setData(trackGeoJSON);
      (map.getSource(WAYPOINT_POINTS_SOURCE_ID) as maplibregl.GeoJSONSource)?.setData(waypointsGeoJSON);
      (map.getSource(HAZARD_ZONES_SOURCE_ID) as maplibregl.GeoJSONSource)?.setData(hazardZonesGeoJSON);
      (map.getSource(HAZARD_POINTS_SOURCE_ID) as maplibregl.GeoJSONSource)?.setData(hazardPointsGeoJSON);
      (map.getSource(NAVAID_LIGHTS_SOURCE_ID) as maplibregl.GeoJSONSource)?.setData(navaidsGeoJSON);
      (map.getSource(BAILOUT_COVES_SOURCE_ID) as maplibregl.GeoJSONSource)?.setData(bailoutsGeoJSON);
      (map.getSource(LOCAL_ANCHORAGES_SOURCE_ID) as maplibregl.GeoJSONSource)?.setData(anchoragesGeoJSON);

      map.flyTo({
        center: [activeApproach.chartCenter.lon, activeApproach.chartCenter.lat],
        zoom: activeApproach.chartCenter.zoom,
        duration: 1000,
        essential: true,
      });
    } catch {
      // Source update error suppressed during map reload
    }
  }, [
    activeApproach,
    isMapLoaded,
    trackGeoJSON,
    waypointsGeoJSON,
    hazardZonesGeoJSON,
    hazardPointsGeoJSON,
    navaidsGeoJSON,
    bailoutsGeoJSON,
    anchoragesGeoJSON,
  ]);

  // Update Basemap Visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const isSatellite = basemap === 'satellite';
    if (map.getLayer(OCEAN_BASE_LAYER_ID)) {
      map.setLayoutProperty(OCEAN_BASE_LAYER_ID, 'visibility', isSatellite ? 'none' : 'visible');
    }
    if (map.getLayer(OCEAN_REF_LAYER_ID)) {
      map.setLayoutProperty(OCEAN_REF_LAYER_ID, 'visibility', isSatellite ? 'none' : 'visible');
    }
    if (map.getLayer(COASTAL_TOPO_LAYER_ID)) {
      map.setLayoutProperty(COASTAL_TOPO_LAYER_ID, 'visibility', isSatellite ? 'none' : 'visible');
    }
    if (map.getLayer(SATELLITE_LAYER_ID)) {
      map.setLayoutProperty(SATELLITE_LAYER_ID, 'visibility', isSatellite ? 'visible' : 'none');
    }
  }, [basemap, isMapLoaded]);

  // Update Seamarks Layer Visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !map.getLayer(SEAMARK_LAYER_ID)) return;
    map.setLayoutProperty(SEAMARK_LAYER_ID, 'visibility', showSeamarks ? 'visible' : 'none');
  }, [showSeamarks, isMapLoaded]);

  // Update Hazard Layer Visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    const vis = showHazards ? 'visible' : 'none';
    if (map.getLayer(HAZARD_ZONES_LAYER_ID)) map.setLayoutProperty(HAZARD_ZONES_LAYER_ID, 'visibility', vis);
    if (map.getLayer(HAZARD_ZONES_OUTLINE_ID)) map.setLayoutProperty(HAZARD_ZONES_OUTLINE_ID, 'visibility', vis);
    if (map.getLayer(HAZARD_POINTS_LAYER_ID)) map.setLayoutProperty(HAZARD_POINTS_LAYER_ID, 'visibility', vis);
  }, [showHazards, isMapLoaded]);

  // Update Navaids Layer Visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !map.getLayer(NAVAID_LIGHTS_LAYER_ID)) return;
    map.setLayoutProperty(NAVAID_LIGHTS_LAYER_ID, 'visibility', showNavaids ? 'visible' : 'none');
  }, [showNavaids, isMapLoaded]);

  // Update Bailouts Layer Visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !map.getLayer(BAILOUT_COVES_LAYER_ID)) return;
    map.setLayoutProperty(BAILOUT_COVES_LAYER_ID, 'visibility', showBailouts ? 'visible' : 'none');
  }, [showBailouts, isMapLoaded]);

  // Update Anchorages Layer Visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !map.getLayer(LOCAL_ANCHORAGES_LAYER_ID)) return;
    map.setLayoutProperty(LOCAL_ANCHORAGES_LAYER_ID, 'visibility', showAnchorages ? 'visible' : 'none');
  }, [showAnchorages, isMapLoaded]);

  // Recenter Camera handler
  const handleRecenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [activeApproach.chartCenter.lon, activeApproach.chartCenter.lat],
      zoom: activeApproach.chartCenter.zoom,
      pitch: 0,
      bearing: 0,
      duration: 800,
    });
  }, [activeApproach]);

  // Resolve Currently Selected Feature
  const selectedFeatureDetails = useMemo(() => {
    if (!selectedFeature) return null;

    if (selectedFeature.kind === 'waypoint') {
      const wpt = activeApproach.approachWaypoints.find((w) => w.id === selectedFeature.id);
      if (!wpt) return null;
      return {
        type: 'Approach Waypoint',
        title: `${wpt.code} — ${wpt.name}`,
        lat: wpt.lat,
        lon: wpt.lon,
        role: wpt.role,
        depthFt: wpt.minDepthFt,
        notes: wpt.notes,
        badgeClass: 'bg-[#09384E] text-[#FAFBF4]',
      };
    }

    if (selectedFeature.kind === 'hazard') {
      const hazard = activeApproach.hazards.find((h) => h.id === selectedFeature.id);
      if (!hazard) return null;
      return {
        type: 'Navigational Hazard',
        title: hazard.title,
        lat: hazard.lat,
        lon: hazard.lon,
        severity: hazard.severity,
        category: hazard.category,
        radiusNm: hazard.radiusNm,
        trigger: hazard.triggerCondition,
        detail: hazard.detail,
        mitigation: hazard.mitigation,
        badgeClass:
          hazard.severity === 'critical'
            ? 'bg-[#D84F29] text-[#FAFBF4]'
            : hazard.severity === 'caution'
            ? 'bg-[#B08B4B] text-[#FAFBF4]'
            : 'bg-[#1B576E] text-[#FAFBF4]',
      };
    }

    if (selectedFeature.kind === 'navaid') {
      const navaid = activeApproach.navaids.find((n) => n.id === selectedFeature.id);
      if (!navaid) return null;
      return {
        type: 'Aids to Navigation (Navaid)',
        title: navaid.name,
        lat: navaid.lat,
        lon: navaid.lon,
        navaidType: navaid.type,
        characteristic: navaid.characteristic,
        rangeNm: navaid.rangeNm,
        notes: navaid.notes,
        badgeClass: 'bg-[#B08B4B] text-[#FAFBF4]',
      };
    }

    if (selectedFeature.kind === 'bailout') {
      const bailout = activeApproach.bailoutHarbors.find((b) => b.id === selectedFeature.id);
      if (!bailout) return null;
      return {
        type: 'Bailout Harbor / Safe Refuge',
        title: bailout.name,
        lat: bailout.lat,
        lon: bailout.lon,
        distanceNm: bailout.distanceNm,
        bearingDeg: bailout.bearingDeg,
        shelterFrom: bailout.shelterFrom,
        notes: bailout.notes,
        badgeClass: 'bg-[#1B7A5E] text-[#FAFBF4]',
      };
    }

    if (selectedFeature.kind === 'anchorage') {
      const anch = port.anchorages.find((a) => a.name === selectedFeature.name);
      if (!anch) return null;
      return {
        type: 'Anchorage',
        title: anch.name,
        lat: anch.lat,
        lon: anch.lon,
        depthFt: anch.depthFt,
        holding: anch.holding,
        shelterQuality: anch.shelterQuality,
        cruiserLore: anch.cruiserLore,
        badgeClass: 'bg-[#8C6B2C] text-[#FAFBF4]',
      };
    }

    return null;
  }, [selectedFeature, activeApproach, port.anchorages]);

  // Center on feature when button is clicked in detail drawer
  const handleFlyToFeature = useCallback(
    (lat: number, lon: number) => {
      const map = mapRef.current;
      if (!map) return;
      map.flyTo({
        center: [lon, lat],
        zoom: Math.max(map.getZoom(), 13.5),
        duration: 900,
        essential: true,
      });
    },
    []
  );

  return (
    <div ref={containerRef} className="w-full space-y-4">
      {/* Top Header & Interactive Control Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 shadow-sm">
        {/* Left: Approach Selector Tabs (Multi-Harbor Support) */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#09384E] mr-1">
            <Compass className="h-4 w-4 text-[#1B576E]" />
            <span>Approach:</span>
          </div>
          {pilotage.approaches.map((app) => {
            const isActive = app.id === activeApproach.id;
            return (
              <button
                key={app.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectApproach(app.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  isActive
                    ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm font-bold'
                    : 'bg-[#F2F4E7] text-[#53717F] hover:bg-[#E6E8D8] border border-[#D4D7C5]'
                }`}
              >
                {app.label}
              </button>
            );
          })}
        </div>

        {/* Right: Map / Table View Toggle & GPX Exporter */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View toggle (Map vs Tabular) */}
          {webglSupported && (
            <div
              role="group"
              aria-label="Chart display mode"
              className="inline-flex rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] p-0.5"
            >
              <button
                type="button"
                aria-pressed={!forceTabularView}
                onClick={() => setForceTabularView(false)}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                  !forceTabularView
                    ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                    : 'text-[#2D4E5E] hover:text-[#09384E]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Chart</span>
              </button>
              <button
                type="button"
                aria-pressed={forceTabularView}
                onClick={() => setForceTabularView(true)}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                  forceTabularView
                    ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                    : 'text-[#2D4E5E] hover:text-[#09384E]'
                }`}
              >
                <Table className="h-3.5 w-3.5" />
                <span>Waypoints Table</span>
              </button>
            </div>
          )}

          {/* 1-Click GPX Download */}
          <button
            type="button"
            onClick={handleDownloadGpx}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#09384E] text-[#FAFBF4] hover:bg-[#1B576E] text-xs font-bold transition-all shadow-sm active:scale-95"
            title="Download GPX 1.1 file with waypoints, route track, hazards, and anchorages"
          >
            <Download className="h-3.5 w-3.5 text-[#E5CC8F]" />
            <span>Download GPX</span>
          </button>
        </div>
      </div>

      {/* Main Workbench View: Map or WebGL2 Tabular Fallback */}
      {!forceTabularView && webglSupported ? (
        <div className="relative rounded-2xl border border-[#D4D7C5] overflow-hidden bg-[#E2E6D8] shadow-md">
          {/* Layer Controls Bar overlayed on top of chart */}
          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-60px)]">
            {/* Basemap Switcher */}
            <div className="inline-flex rounded-lg border border-[#D4D7C5]/90 bg-[#FAFBF4]/95 p-0.5 shadow-sm backdrop-blur-sm">
              <button
                type="button"
                aria-pressed={basemap === 'ocean'}
                onClick={() => setBasemap('ocean')}
                className={`px-2 py-1 text-[11px] font-bold rounded transition-colors ${
                  basemap === 'ocean'
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'text-[#1B576E] hover:bg-[#F2F4E7]'
                }`}
              >
                Bathymetry
              </button>
              <button
                type="button"
                aria-pressed={basemap === 'satellite'}
                onClick={() => setBasemap('satellite')}
                className={`px-2 py-1 text-[11px] font-bold rounded transition-colors ${
                  basemap === 'satellite'
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'text-[#1B576E] hover:bg-[#F2F4E7]'
                }`}
              >
                Satellite
              </button>
            </div>

            {/* Seamarks Toggle */}
            <button
              type="button"
              aria-pressed={showSeamarks}
              onClick={() => setShowSeamarks(!showSeamarks)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border shadow-sm backdrop-blur-sm transition-colors ${
                showSeamarks
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold'
                  : 'border-[#D4D7C5]/90 bg-[#FAFBF4]/95 text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              <span className="h-2 w-2 rounded-full shrink-0 bg-[#367684]" aria-hidden="true" />
              {showSeamarks ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
              <span>Seamarks</span>
            </button>

            {/* Hazards Toggle */}
            <button
              type="button"
              aria-pressed={showHazards}
              onClick={() => setShowHazards(!showHazards)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border shadow-sm backdrop-blur-sm transition-colors ${
                showHazards
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold'
                  : 'border-[#D4D7C5]/90 bg-[#FAFBF4]/95 text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              <span className="h-2 w-2 rounded-full shrink-0 bg-[#D84F29]" aria-hidden="true" />
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              <span>Hazards ({activeApproach.hazards.length})</span>
            </button>

            {/* Navaids Toggle */}
            <button
              type="button"
              aria-pressed={showNavaids}
              onClick={() => setShowNavaids(!showNavaids)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border shadow-sm backdrop-blur-sm transition-colors ${
                showNavaids
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold'
                  : 'border-[#D4D7C5]/90 bg-[#FAFBF4]/95 text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              <span className="h-2 w-2 rounded-full shrink-0 bg-[#C39F58]" aria-hidden="true" />
              <span>Lights ({activeApproach.navaids.length})</span>
            </button>

            {/* Bailouts Toggle */}
            <button
              type="button"
              aria-pressed={showBailouts}
              onClick={() => setShowBailouts(!showBailouts)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border shadow-sm backdrop-blur-sm transition-colors ${
                showBailouts
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold'
                  : 'border-[#D4D7C5]/90 bg-[#FAFBF4]/95 text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              <span className="h-2 w-2 rounded-full shrink-0 bg-[#1B7A5E]" aria-hidden="true" />
              <span>Bailouts ({activeApproach.bailoutHarbors.length})</span>
            </button>

            {/* Anchorages Toggle */}
            <button
              type="button"
              aria-pressed={showAnchorages}
              onClick={() => setShowAnchorages(!showAnchorages)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border shadow-sm backdrop-blur-sm transition-colors ${
                showAnchorages
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold'
                  : 'border-[#D4D7C5]/90 bg-[#FAFBF4]/95 text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              <span className="h-2 w-2 rounded-full shrink-0 bg-[#E5CC8F]" aria-hidden="true" />
              <Anchor className="h-3 w-3" aria-hidden="true" />
              <span>Anchorages ({localAnchorages.length})</span>
            </button>

            {/* Recenter button */}
            <button
              type="button"
              onClick={handleRecenter}
              aria-label="Recenter map to harbor approach center"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D4D7C5]/90 bg-[#FAFBF4]/95 text-[#1B576E] hover:bg-[#F2F4E7] shadow-sm backdrop-blur-sm"
              title="Recenter chart on harbor"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Map Container */}
          <div
            ref={mapContainerRef}
            className="w-full h-[520px] sm:h-[600px] bg-[#E2E6D8]"
            style={{ minHeight: '480px' }}
          />

          {/* Feature Inspector Detail Drawer / Card */}
          {selectedFeatureDetails && (
            <div className="absolute bottom-4 right-4 z-20 w-80 max-w-[calc(100%-2rem)] rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4]/98 p-4 shadow-xl backdrop-blur-md space-y-3">
              <div className="flex items-start justify-between gap-2 border-b border-[#E6E8D8] pb-2">
                <div>
                  <span
                    className={`inline-block text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded ${selectedFeatureDetails.badgeClass}`}
                  >
                    {selectedFeatureDetails.type}
                  </span>
                  <h4 className="text-sm font-bold text-[#09384E] mt-1 line-clamp-1">
                    {selectedFeatureDetails.title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectFeature(null)}
                  className="rounded-lg p-1 text-[#53717F] hover:bg-[#F2F4E7] hover:text-[#09384E]"
                  aria-label="Close feature inspector"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Coordinates */}
              <div className="flex items-center justify-between text-xs font-mono text-[#53717F]">
                <span>Coordinates (DDM):</span>
                <span className="font-bold text-[#09384E]">
                  {formatDDM(selectedFeatureDetails.lat, selectedFeatureDetails.lon)}
                </span>
              </div>

              {/* Waypoint specific details */}
              {selectedFeature?.kind === 'waypoint' && (
                <div className="space-y-1.5 text-xs text-[#2D4E5E]">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#53717F]">Min Depth:</span>
                    <span className="font-bold text-[#09384E]">
                      {selectedFeatureDetails.depthFt !== undefined && selectedFeatureDetails.depthFt !== null
                        ? `${selectedFeatureDetails.depthFt} ft (${
                            selectedFeatureDetails.depthFt >= 9
                              ? 'Safe for 7.0 ft draft'
                              : 'Caution: Shallow'
                          })`
                        : 'Deep water'}
                    </span>
                  </div>
                  {selectedFeatureDetails.notes && (
                    <p className="text-[11px] leading-relaxed italic text-[#53717F]">
                      &ldquo;{selectedFeatureDetails.notes}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {/* Hazard specific details */}
              {selectedFeature?.kind === 'hazard' && (
                <div className="space-y-2 text-xs text-[#2D4E5E]">
                  {selectedFeatureDetails.trigger && (
                    <div className="rounded-lg bg-[#FBEFEA] p-2 border border-[#D84F29]/30 text-[11px] text-[#D84F29]">
                      <span className="font-bold">Condition: </span>
                      {selectedFeatureDetails.trigger}
                    </div>
                  )}
                  {selectedFeatureDetails.detail && (
                    <p className="text-[11px] leading-relaxed">
                      {selectedFeatureDetails.detail}
                    </p>
                  )}
                  {selectedFeatureDetails.mitigation && (
                    <div className="rounded-lg bg-[#FAF3E0] p-2 border border-[#C8B484] text-[11px] text-[#8C6B2C]">
                      <span className="font-bold">Skipper Mitigation: </span>
                      {selectedFeatureDetails.mitigation}
                    </div>
                  )}
                </div>
              )}

              {/* Navaid specific details */}
              {selectedFeature?.kind === 'navaid' && (
                <div className="space-y-1.5 text-xs text-[#2D4E5E]">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#53717F]">Characteristic:</span>
                    <span className="font-bold text-[#09384E]">
                      {selectedFeatureDetails.characteristic}
                    </span>
                  </div>
                  <div className="flex justify-between font-mono">
                    <span className="text-[#53717F]">Nominal Range:</span>
                    <span className="font-bold text-[#09384E]">
                      {selectedFeatureDetails.rangeNm} NM
                    </span>
                  </div>
                  {selectedFeatureDetails.notes && (
                    <p className="text-[11px] leading-relaxed italic text-[#53717F]">
                      {selectedFeatureDetails.notes}
                    </p>
                  )}
                </div>
              )}

              {/* Bailout specific details */}
              {selectedFeature?.kind === 'bailout' && (
                <div className="space-y-1.5 text-xs text-[#2D4E5E]">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#53717F]">Range &amp; Bearing:</span>
                    <span className="font-bold text-[#09384E]">
                      {selectedFeatureDetails.distanceNm} NM @ {selectedFeatureDetails.bearingDeg}°T
                    </span>
                  </div>
                  <div className="flex justify-between font-mono">
                    <span className="text-[#53717F]">Shelter From:</span>
                    <span className="font-bold text-[#1B7A5E]">
                      {selectedFeatureDetails.shelterFrom}
                    </span>
                  </div>
                  {selectedFeatureDetails.notes && (
                    <p className="text-[11px] leading-relaxed italic text-[#53717F]">
                      {selectedFeatureDetails.notes}
                    </p>
                  )}
                </div>
              )}

              {/* Anchorage specific details */}
              {selectedFeature?.kind === 'anchorage' && (
                <div className="space-y-1.5 text-xs text-[#2D4E5E]">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#53717F]">Depth:</span>
                    <span className="font-bold text-[#09384E]">
                      {selectedFeatureDetails.depthFt} ft
                    </span>
                  </div>
                  <div className="flex justify-between font-mono">
                    <span className="text-[#53717F]">Holding:</span>
                    <span className="font-bold text-[#09384E]">
                      {selectedFeatureDetails.holding}
                    </span>
                  </div>
                  <div className="flex justify-between font-mono">
                    <span className="text-[#53717F]">Shelter Quality:</span>
                    <span className="font-bold text-[#1B7A5E]">
                      {selectedFeatureDetails.shelterQuality}
                    </span>
                  </div>
                  {selectedFeatureDetails.cruiserLore && (
                    <p className="text-[11px] leading-relaxed italic text-[#53717F]">
                      &ldquo;{selectedFeatureDetails.cruiserLore}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {/* Center Camera on Feature */}
              <button
                type="button"
                onClick={() => handleFlyToFeature(selectedFeatureDetails.lat, selectedFeatureDetails.lon)}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E6E8D8] text-xs font-bold transition-colors"
              >
                <Navigation className="h-3.5 w-3.5 text-[#1B576E]" />
                <span>Center Camera on Feature</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* WebGL2 Tabular Fallback (Section 4.4) */
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 shadow-sm space-y-6">
          {/* Informative Hardware / View Banner */}
          <div className="rounded-xl border border-[#C8B484] bg-[#FAF3E0] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#8C6B2C]">
            <div className="flex items-start gap-2.5">
              <Info className="h-5 w-5 shrink-0 text-[#B08B4B] mt-0.5" />
              <div>
                <span className="font-bold text-sm block text-[#09384E]">
                  {!webglSupported
                    ? 'WebGL2 Hardware Acceleration Unavailable'
                    : 'Hydrographic Waypoint & Hazard Coordinate Sheet'}
                </span>
                <span>
                  {!webglSupported
                    ? 'Displaying full tabular nautical data sheet formatted in Sunlit vellum. All GPX exports, waypoints, hazards, and clearance data remain 100% operational.'
                    : 'Tabular navigation workbench for passage logs, waypoints, navaids, and clearance planning.'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadGpx}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#09384E] text-[#FAFBF4] hover:bg-[#1B576E] text-xs font-bold transition-all shadow-sm shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[#E5CC8F]" />
              <span>Download GPX</span>
            </button>
          </div>

          {/* 1. Sequential Waypoints Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Navigation className="h-4 w-4 text-[#1B576E]" />
                <h4 className="text-sm font-bold text-[#09384E] uppercase tracking-wide font-mono">
                  Approach Waypoints &amp; Navigation Legs ({activeApproach.approachWaypoints.length})
                </h4>
              </div>
              <span className="text-xs font-mono text-[#53717F]">
                Vessel Draft: 7.0 ft (Jeanneau 49)
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#D4D7C5]">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#F2F4E7] border-b border-[#D4D7C5] text-[#53717F] uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Waypoint Name &amp; Code</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">DDM Coordinates</th>
                    <th className="py-2.5 px-3">Min Depth / UKC</th>
                    <th className="py-2.5 px-3">Leg Course &amp; Dist</th>
                    <th className="py-2.5 px-3">Pilotage Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8D8] bg-[#FAFBF4]">
                  {activeApproach.approachWaypoints.map((wpt, idx) => {
                    const leg = approachLegs[idx];
                    const depth = wpt.minDepthFt;
                    const ukc = depth !== undefined ? depth - 7.0 : null;

                    return (
                      <tr
                        key={wpt.id}
                        className="hover:bg-[#F2F4E7]/60 transition-colors cursor-pointer"
                        onClick={() => onSelectFeature({ kind: 'waypoint', id: wpt.id })}
                      >
                        <td className="py-2.5 px-3 font-bold text-[#09384E]">0{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-[#09384E]">{wpt.name}</span>
                          <span className="block text-[10px] text-[#53717F] font-bold">[{wpt.code}]</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              wpt.role === 'entrance'
                                ? 'bg-[#D84F29]/15 text-[#D84F29]'
                                : wpt.role === 'turning'
                                ? 'bg-[#1B576E]/15 text-[#1B576E]'
                                : wpt.role === 'landfall'
                                ? 'bg-[#09384E]/15 text-[#09384E]'
                                : 'bg-[#1B7A5E]/15 text-[#1B7A5E]'
                            }`}
                          >
                            {wpt.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#09384E] font-bold">
                          {formatDDM(wpt.lat, wpt.lon)}
                        </td>
                        <td className="py-2.5 px-3">
                          {depth !== undefined ? (
                            <span
                              className={`font-bold ${
                                ukc !== null && ukc < 2.0
                                  ? 'text-[#D84F29]'
                                  : ukc !== null && ukc < 4.0
                                  ? 'text-[#B08B4B]'
                                  : 'text-[#1B7A5E]'
                              }`}
                            >
                              {depth} ft ({ukc !== null && ukc >= 0 ? `+${ukc.toFixed(1)}` : ukc} ft UKC)
                            </span>
                          ) : (
                            <span className="text-[#53717F]">Deep (&gt;30 ft)</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {leg ? (
                            <span>
                              {leg.bearingDeg}°T • {leg.distanceNm} NM
                              <span className="block text-[10px] text-[#53717F]">
                                Cum: {leg.cumulativeNm} NM
                              </span>
                            </span>
                          ) : (
                            <span className="text-[#53717F]">Destination Terminus</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[#2D4E5E] max-w-xs truncate" title={wpt.notes}>
                          {wpt.notes}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Hazards Grid */}
          <div className="space-y-3 pt-3 border-t border-[#E6E8D8]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#D84F29]" />
              <h4 className="text-sm font-bold text-[#09384E] uppercase tracking-wide font-mono">
                Charted Navigational Hazards ({activeApproach.hazards.length})
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeApproach.hazards.map((h) => (
                <div
                  key={h.id}
                  onClick={() => onSelectFeature({ kind: 'hazard', id: h.id })}
                  className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-2 hover:border-[#1B576E] transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-sm text-[#09384E]">{h.title}</span>
                    <span
                      className={`text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
                        h.severity === 'critical'
                          ? 'bg-[#D84F29] text-[#FAFBF4]'
                          : h.severity === 'caution'
                          ? 'bg-[#B08B4B] text-[#FAFBF4]'
                          : 'bg-[#1B576E] text-[#FAFBF4]'
                      }`}
                    >
                      {h.severity}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-[#53717F]">
                    {formatDDM(h.lat, h.lon)} {h.radiusNm ? `• Radius: ${h.radiusNm} NM` : ''}
                  </div>

                  <p className="text-xs text-[#2D4E5E] leading-relaxed">{h.detail}</p>

                  <div className="rounded-lg bg-[#FAFBF4] p-2 text-xs text-[#8C6B2C] border border-[#C8B484]/40">
                    <span className="font-bold">Mitigation: </span>
                    {h.mitigation}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Navaid Lights List */}
          <div className="space-y-3 pt-3 border-t border-[#E6E8D8]">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-[#B08B4B]" />
              <h4 className="text-sm font-bold text-[#09384E] uppercase tracking-wide font-mono">
                Aids to Navigation &amp; Lighthouses ({activeApproach.navaids.length})
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeApproach.navaids.map((n) => (
                <div
                  key={n.id}
                  onClick={() => onSelectFeature({ kind: 'navaid', id: n.id })}
                  className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-1.5 hover:border-[#B08B4B] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-[#09384E]">{n.name}</span>
                    <span className="text-[10px] font-mono uppercase text-[#B08B4B] font-bold">
                      {n.type}
                    </span>
                  </div>
                  <div className="text-xs font-mono font-bold text-[#1B576E]">
                    {n.characteristic} • {n.rangeNm} NM Range
                  </div>
                  <div className="text-[11px] font-mono text-[#53717F]">
                    {formatDDM(n.lat, n.lon)}
                  </div>
                  {n.notes && <p className="text-[11px] text-[#53717F] italic">{n.notes}</p>}
                </div>
              ))}
            </div>
          </div>

          {/* 4. Bailout Coves & Safe Refuges */}
          <div className="space-y-3 pt-3 border-t border-[#E6E8D8]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#1B7A5E]" />
              <h4 className="text-sm font-bold text-[#09384E] uppercase tracking-wide font-mono">
                Bailout Harbors &amp; Alternative Refuges ({activeApproach.bailoutHarbors.length})
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeApproach.bailoutHarbors.map((b) => (
                <div
                  key={b.id}
                  onClick={() => onSelectFeature({ kind: 'bailout', id: b.id })}
                  className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-1.5 hover:border-[#1B7A5E] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-[#09384E]">{b.name}</span>
                    <span className="text-xs font-mono font-bold text-[#1B7A5E]">
                      {b.distanceNm} NM @ {b.bearingDeg}°T
                    </span>
                  </div>
                  <div className="text-xs font-mono text-[#2D4E5E]">
                    <span className="text-[#53717F]">Shelter From: </span>
                    <span className="font-bold text-[#1B7A5E]">{b.shelterFrom}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[#53717F]">
                    {formatDDM(b.lat, b.lon)}
                  </div>
                  {b.notes && <p className="text-[11px] text-[#53717F]">{b.notes}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
