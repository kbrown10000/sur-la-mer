'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Compass,
  Globe2,
  Layers,
  Map as MapIcon,
  Maximize2,
} from 'lucide-react';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  densifyGreatCircleCoords,
  toAntimeridianSafeGeometry,
} from '@/lib/globe-geojson';
import {
  createNauticalChartStyle,
  createSatelliteGlobeStyle,
  hasWebGL2Support,
  MAPLIBRE_WORKER_URL,
} from '@/lib/maplibre-style';
import { escapeXml, formatDDM } from '@/lib/nautical-gpx';
import type {
  CorridorEdge,
  GeoBounds,
  NavNode,
  RankedRouteCandidate,
  VoyageScenario,
  WaterType,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';
import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  Point,
} from 'geojson';

export interface VoyageCorridorMapProps {
  activeScenario: VoyageScenario;
  comparedCandidates: RankedRouteCandidate[];
  vessel: VesselEnvelope;
  selectedLegIndex?: number | null;
  onSelectLeg?: (legIndex: number) => void;
  showBlockedComparison?: boolean;
}

type MapMode = '3d-globe' | '2d-nautical';

const COMPARISON_TRACKS_SOURCE_ID = 'voyage-comparison-tracks';
const BLOCKED_CORRIDORS_SOURCE_ID = 'voyage-blocked-corridors';
const ACTIVE_TRACKS_SOURCE_ID = 'voyage-active-tracks';
const MARKERS_SOURCE_ID = 'voyage-choke-port-markers';

const BLOCKED_REFERENCE_IDS = [
  'miami-to-norfolk-icw',
  'okeechobee-waterway',
  'catskill-to-montreal-champlain-chambly',
  'kingston-to-chicago-trent-severn',
];

const WATER_TYPE_COLORS: Record<WaterType, string> = {
  ocean: '#09384E',
  coastal: '#1B576E',
  'tidal-estuary': '#367684',
  'inland-river': '#B08B4B',
  'inland-canal': '#C39F58',
  'freshwater-lake': '#1B7A5E',
};

interface MapMarkerProperties {
  id: string;
  kind: 'port' | 'choke' | 'layover';
  title: string;
  subtitle: string;
  depthNote: string;
  bridgeNote: string;
  vesselCheck: string;
  coordsLabel: string;
}

function getOrderedWaypoints(
  edge: CorridorEdge,
  direction: 'forward' | 'reverse'
): [number, number][] {
  const pts = edge.waypoints ?? [];
  return direction === 'reverse' ? [...pts].reverse() : [...pts];
}

function computeScenarioBounds(
  scenario: VoyageScenario,
  candidates: RankedRouteCandidate[]
): GeoBounds {
  let lonMin = 180;
  let lonMax = -180;
  let latMin = 90;
  let latMax = -90;
  let count = 0;

  const consume = (sc: VoyageScenario) => {
    for (const ref of sc.corridorRefs) {
      const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
      if (!edge) continue;
      for (const [lon, lat] of edge.waypoints) {
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
        lonMin = Math.min(lonMin, lon);
        lonMax = Math.max(lonMax, lon);
        latMin = Math.min(latMin, lat);
        latMax = Math.max(latMax, lat);
        count += 1;
      }
    }
  };

  consume(scenario);
  candidates.slice(0, 3).forEach((c) => consume(c.scenario));

  if (count === 0) {
    return scenario.bounds;
  }

  return {
    lonMin: Math.max(-179, lonMin - 3),
    lonMax: Math.min(179, lonMax + 3),
    latMin: Math.max(-75, latMin - 3),
    latMax: Math.min(75, latMax + 3),
  };
}

function buildActiveTrackGeoJSON(
  scenario: VoyageScenario,
  selectedLegIndex?: number | null
): FeatureCollection<LineString | MultiLineString> {
  const features: Feature<LineString | MultiLineString>[] = [];

  scenario.corridorRefs.forEach((ref, idx) => {
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    if (!edge || edge.waypoints.length < 2) return;
    const ordered = getOrderedWaypoints(edge, ref.direction);
    const densified = densifyGreatCircleCoords(ordered, 2.0);
    features.push({
      type: 'Feature',
      properties: {
        edgeId: edge.id,
        name: edge.name,
        waterType: edge.waterType,
        color: WATER_TYPE_COLORS[edge.waterType] ?? '#09384E',
        isDashed:
          edge.waterType === 'coastal' || edge.waterType === 'inland-canal' ? 1 : 0,
        isSelected: selectedLegIndex === idx ? 1 : 0,
        legIndex: idx,
      },
      geometry: toAntimeridianSafeGeometry(densified),
    });
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

function buildComparisonTracksGeoJSON(
  activeScenarioId: string,
  candidates: RankedRouteCandidate[]
): FeatureCollection<LineString | MultiLineString> {
  const features: Feature<LineString | MultiLineString>[] = [];

  candidates.slice(0, 3).forEach((cand, cIdx) => {
    if (cand.scenario.id === activeScenarioId) return;
    const mergedCoords: [number, number][] = [];
    for (const ref of cand.scenario.corridorRefs) {
      const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
      if (!edge || edge.waypoints.length < 2) continue;
      const ordered = getOrderedWaypoints(edge, ref.direction);
      ordered.forEach((pt, idx) => {
        if (mergedCoords.length > 0 && idx === 0) return;
        mergedCoords.push(pt);
      });
    }
    if (mergedCoords.length < 2) return;
    const densified = densifyGreatCircleCoords(mergedCoords, 2.5);
    features.push({
      type: 'Feature',
      properties: {
        candidateId: cand.id,
        label: cand.label,
        color: cIdx === 1 ? '#B08B4B' : '#367684',
      },
      geometry: toAntimeridianSafeGeometry(densified),
    });
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

function buildBlockedCorridorsGeoJSON(
  showBlocked: boolean
): FeatureCollection<LineString | MultiLineString> {
  if (!showBlocked) {
    return { type: 'FeatureCollection', features: [] };
  }
  const features: Feature<LineString | MultiLineString>[] = [];
  for (const id of BLOCKED_REFERENCE_IDS) {
    const edge = CORRIDOR_EDGE_MAP.get(id);
    if (!edge || edge.waypoints.length < 2) continue;
    const densified = densifyGreatCircleCoords(edge.waypoints, 2.0);
    features.push({
      type: 'Feature',
      properties: {
        edgeId: edge.id,
        name: edge.name,
      },
      geometry: toAntimeridianSafeGeometry(densified),
    });
  }
  return { type: 'FeatureCollection', features };
}

function buildMarkersGeoJSON(
  scenario: VoyageScenario,
  vessel: VesselEnvelope
): FeatureCollection<Point, MapMarkerProperties> {
  const features: Feature<Point, MapMarkerProperties>[] = [];
  const seenNodes = new Set<string>();
  const layoverNodeIds = new Set((scenario.layovers ?? []).map((l) => l.nodeId));

  const pushNode = (nodeId: string) => {
    if (seenNodes.has(nodeId)) return;
    const node: NavNode | undefined = NAV_NODE_MAP.get(nodeId);
    if (!node) return;
    seenNodes.add(nodeId);

    const isLayover = layoverNodeIds.has(node.id);
    const isChoke =
      node.kind === 'lock-system' ||
      node.kind === 'canal-gate' ||
      node.kind === 'mast-step-yard';

    const depthNote =
      node.minApproachDepthFt !== undefined
        ? `Min Depth ${node.minApproachDepthFt} ft (vs ${vessel.draftFt.toFixed(1)} ft draft)`
        : `Deep-water harbor (vs ${vessel.draftFt.toFixed(1)} ft draft)`;

    const bridgeNote = node.hasMastCrane
      ? `Mast stepping crane hub (unstep to ${vessel.unsteppedAirDraftFt ?? 14.5} ft)`
      : node.maxTransientLoaFt !== undefined
        ? `Max Transient LOA ${node.maxTransientLoaFt} ft (vs ${vessel.loaFt.toFixed(1)} ft LOA)`
        : `${node.country} (${node.customsZone})`;

    features.push({
      type: 'Feature',
      properties: {
        id: node.id,
        kind: isLayover ? 'layover' : isChoke ? 'choke' : 'port',
        title: isLayover ? `${node.name} (Layover Hub)` : node.name,
        subtitle: node.shortName,
        depthNote,
        bridgeNote,
        vesselCheck: node.berthingNotes
          ? node.berthingNotes.slice(0, 150) + (node.berthingNotes.length > 150 ? '…' : '')
          : `${node.waterType} • ${node.hasFuelDock ? 'Fuel dock' : 'Limited fuel'}`,
        coordsLabel: formatDDM(node.lat, node.lon),
      },
      geometry: {
        type: 'Point',
        coordinates: [node.lon, node.lat],
      },
    });
  };

  pushNode(scenario.originNodeId);
  for (const ref of scenario.corridorRefs) {
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    if (!edge) continue;
    pushNode(edge.fromNodeId);
    pushNode(edge.toNodeId);

    // Add midpoint clearance/lock choke marker for constrained corridors
    const c = edge.constraints;
    if (
      (c.lockCount && c.lockCount > 0) ||
      c.maxFixedAirDraftFt !== undefined ||
      Boolean(c.limitingStructureName)
    ) {
      const midIdx = Math.floor(edge.waypoints.length / 2);
      const midPt = edge.waypoints[midIdx];
      if (midPt) {
        const bridgeStatus =
          c.maxFixedAirDraftFt !== undefined
            ? c.maxFixedAirDraftFt < vessel.operationalAirDraftFt
              ? c.mastUnstepPermitted
                ? `Bridge ${c.maxFixedAirDraftFt} ft — Mast Unstep Required (${vessel.unsteppedAirDraftFt ?? 14.5} ft folded)`
                : `Bridge ${c.maxFixedAirDraftFt} ft — BLOCKED vs ${vessel.operationalAirDraftFt} ft op. mast`
              : `Bridge ${c.maxFixedAirDraftFt} ft — Cleared vs ${vessel.operationalAirDraftFt} ft op. mast`
            : 'No fixed overhead bridge limit';

        features.push({
          type: 'Feature',
          properties: {
            id: `choke-${edge.id}`,
            kind: 'choke',
            title: c.limitingStructureName || `${edge.name} Locks`,
            subtitle: c.lockCount ? `${c.lockCount} Locks` : 'Clearance Gate',
            depthNote:
              c.minControllingDepthFt !== undefined
                ? `Controlling Depth ${c.minControllingDepthFt} ft vs ${vessel.draftFt.toFixed(1)} ft draft`
                : 'Deep approach',
            bridgeNote: bridgeStatus,
            vesselCheck: `${edge.distanceNM} NM • ${edge.waterType}`,
            coordsLabel: formatDDM(midPt[1], midPt[0]),
          },
          geometry: {
            type: 'Point',
            coordinates: [midPt[0], midPt[1]],
          },
        });
      }
    }
  }
  pushNode(scenario.destinationNodeId);

  return { type: 'FeatureCollection', features };
}

export default function VoyageCorridorMap({
  activeScenario,
  comparedCandidates,
  vessel,
  selectedLegIndex,
  onSelectLeg,
  showBlockedComparison = true,
}: VoyageCorridorMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>('2d-nautical');
  const [showBlocked, setShowBlocked] = useState<boolean>(showBlockedComparison);
  const [webglAvailable, setWebglAvailable] = useState<boolean>(true);
  const [mapLoaded, setMapLoaded] = useState<boolean>(false);
  const [fallbackSelectedMarker, setFallbackSelectedMarker] =
    useState<MapMarkerProperties | null>(null);

  const bounds = useMemo(
    () => computeScenarioBounds(activeScenario, comparedCandidates),
    [activeScenario, comparedCandidates]
  );

  const activeTrackData = useMemo(
    () => buildActiveTrackGeoJSON(activeScenario, selectedLegIndex),
    [activeScenario, selectedLegIndex]
  );

  const comparisonTracksData = useMemo(
    () => buildComparisonTracksGeoJSON(activeScenario.id, comparedCandidates),
    [activeScenario.id, comparedCandidates]
  );

  const blockedCorridorsData = useMemo(
    () => buildBlockedCorridorsGeoJSON(showBlocked),
    [showBlocked]
  );

  const markersData = useMemo(
    () => buildMarkersGeoJSON(activeScenario, vessel),
    [activeScenario, vessel]
  );

  const activeDataRef = useRef(activeTrackData);
  const comparisonDataRef = useRef(comparisonTracksData);
  const blockedDataRef = useRef(blockedCorridorsData);
  const markersDataRef = useRef(markersData);
  const boundsRef = useRef(bounds);
  const onSelectLegRef = useRef(onSelectLeg);

  activeDataRef.current = activeTrackData;
  comparisonDataRef.current = comparisonTracksData;
  blockedDataRef.current = blockedCorridorsData;
  markersDataRef.current = markersData;
  boundsRef.current = bounds;
  onSelectLegRef.current = onSelectLeg;

  // Mount / recreate MapLibre GL instance on mapMode switch
  useEffect(() => {
    if (!hasWebGL2Support()) {
      setWebglAvailable(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let map: maplibregl.Map;
    setMapLoaded(false);

    try {
      try {
        maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      } catch {
        // Ignore worker URL setup errors in restricted runtimes
      }

      const style =
        mapMode === '3d-globe'
          ? createSatelliteGlobeStyle({
              globe: true,
              showReferenceLabels: true,
              transparentSpace: false,
            })
          : createNauticalChartStyle({
              basemap: 'ocean',
              showSeamarks: true,
            });

      const initBounds = boundsRef.current;
      const centerLon = (initBounds.lonMin + initBounds.lonMax) / 2;
      const centerLat = (initBounds.latMin + initBounds.latMax) / 2;

      map = new maplibregl.Map({
        container,
        style,
        center: [centerLon, centerLat],
        zoom: mapMode === '3d-globe' ? 2.4 : 3.2,
        minZoom: 1.2,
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
      // Suppress non-fatal external raster tile fetch errors in offline/sandboxed environments
    });

    map.on('load', () => {
      try {
        map.addSource(BLOCKED_CORRIDORS_SOURCE_ID, {
          type: 'geojson',
          data: blockedDataRef.current,
        });
        map.addLayer({
          id: 'voyage-blocked-layer',
          type: 'line',
          source: BLOCKED_CORRIDORS_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#D84F29',
            'line-width': 2.2,
            'line-dasharray': [2, 2.5],
            'line-opacity': 0.72,
          },
        });

        map.addSource(COMPARISON_TRACKS_SOURCE_ID, {
          type: 'geojson',
          data: comparisonDataRef.current,
        });
        map.addLayer({
          id: 'voyage-comparison-layer',
          type: 'line',
          source: COMPARISON_TRACKS_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': 2.5,
            'line-dasharray': [4, 2.5],
            'line-opacity': 0.75,
          },
        });

        map.addSource(ACTIVE_TRACKS_SOURCE_ID, {
          type: 'geojson',
          data: activeDataRef.current,
        });
        map.addLayer({
          id: 'voyage-active-halo',
          type: 'line',
          source: ACTIVE_TRACKS_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#FAFBF4',
            'line-width': ['case', ['==', ['get', 'isSelected'], 1], 8.5, 6],
            'line-opacity': 0.85,
          },
        });
        map.addLayer({
          id: 'voyage-active-line',
          type: 'line',
          source: ACTIVE_TRACKS_SOURCE_ID,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['case', ['==', ['get', 'isSelected'], 1], 5, 3.4],
            'line-opacity': 0.96,
          },
        });

        map.addSource(MARKERS_SOURCE_ID, {
          type: 'geojson',
          data: markersDataRef.current,
        });
        map.addLayer({
          id: 'voyage-markers-circle',
          type: 'circle',
          source: MARKERS_SOURCE_ID,
          paint: {
            'circle-radius': [
              'match',
              ['get', 'kind'],
              'layover',
              7.5,
              'choke',
              6.5,
              5.5,
            ],
            'circle-color': [
              'match',
              ['get', 'kind'],
              'layover',
              '#C39F58',
              'choke',
              '#D84F29',
              '#09384E',
            ],
            'circle-stroke-color': '#FAFBF4',
            'circle-stroke-width': 2,
          },
        });

        map.on('click', 'voyage-active-line', (e: maplibregl.MapLayerMouseEvent) => {
          const feat = e.features?.[0];
          const legIdx = feat?.properties?.legIndex;
          if (typeof legIdx === 'number') {
            onSelectLegRef.current?.(legIdx);
          }
        });

        map.on('click', 'voyage-markers-circle', (e: maplibregl.MapLayerMouseEvent) => {
          const feat = e.features?.[0];
          if (!feat || feat.geometry.type !== 'Point') return;
          const props = feat.properties as unknown as MapMarkerProperties;
          const coords = feat.geometry.coordinates as [number, number];

          popupRef.current?.remove();
          const html = `
            <div class="p-3 max-w-[260px] text-[#09384E]">
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">${escapeXml(props.kind)} &bull; ${escapeXml(props.coordsLabel)}</div>
              <div class="font-bold text-sm mt-0.5 leading-snug">${escapeXml(props.title)}</div>
              <div class="mt-1.5 text-xs text-[#2D4E5E] font-mono">${escapeXml(props.depthNote)}</div>
              <div class="mt-1 text-xs text-[#1B576E] font-semibold">${escapeXml(props.bridgeNote)}</div>
              <div class="mt-1.5 text-[11px] text-[#53717F] leading-snug">${escapeXml(props.vesselCheck)}</div>
            </div>
          `;
          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '280px',
            offset: 10,
          })
            .setLngLat(coords)
            .setHTML(html)
            .addTo(map);
        });

        map.on('mouseenter', 'voyage-markers-circle', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'voyage-markers-circle', () => {
          map.getCanvas().style.cursor = '';
        });

        // Fit to active scenario bounds
        const b = boundsRef.current;
        map.fitBounds(
          [
            [b.lonMin, b.latMin],
            [b.lonMax, b.latMax],
          ],
          { padding: 48, duration: 0, maxZoom: 7.5 }
        );

        setMapLoaded(true);
      } catch {
        setWebglAvailable(false);
      }
    });

    return () => {
      popupRef.current?.remove();
      popupRef.current = null;
      mapRef.current = null;
      try {
        map.remove();
      } catch {
        // Ignore teardown errors
      }
    };
  }, [mapMode]);

  // Synchronize GeoJSON sources & bounds when active scenario, candidates, or vessel change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    try {
      const activeSrc = map.getSource(ACTIVE_TRACKS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      activeSrc?.setData(activeTrackData);

      const compSrc = map.getSource(COMPARISON_TRACKS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      compSrc?.setData(comparisonTracksData);

      const blockedSrc = map.getSource(BLOCKED_CORRIDORS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      blockedSrc?.setData(blockedCorridorsData);

      const markerSrc = map.getSource(MARKERS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      markerSrc?.setData(markersData);

      map.fitBounds(
        [
          [bounds.lonMin, bounds.latMin],
          [bounds.lonMax, bounds.latMax],
        ],
        { padding: 48, duration: 600, maxZoom: 7.5 }
      );
    } catch {
      // Non-fatal update error
    }
  }, [
    activeTrackData,
    comparisonTracksData,
    blockedCorridorsData,
    markersData,
    bounds,
    mapLoaded,
  ]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    try {
      map.fitBounds(
        [
          [bounds.lonMin, bounds.latMin],
          [bounds.lonMax, bounds.latMax],
        ],
        { padding: 48, duration: 500, maxZoom: 7.5 }
      );
    } catch {
      // Ignore
    }
  };

  // Static SVG projection helper for graceful non-WebGL fallback
  const svgFallbackProjection = useMemo(() => {
    const width = 960;
    const height = 460;
    const lonSpan = Math.max(5, bounds.lonMax - bounds.lonMin);
    const latSpan = Math.max(4, bounds.latMax - bounds.latMin);

    const project = (lon: number, lat: number): [number, number] => {
      const x = 40 + ((lon - bounds.lonMin) / lonSpan) * (width - 80);
      const y = height - 40 - ((lat - bounds.latMin) / latSpan) * (height - 80);
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    };

    return { width, height, project };
  }, [bounds]);

  return (
    <section
      aria-label="Interactive Voyage Corridor Map"
      className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden"
    >
      {/* Map Header Bar with Brushed-Brass 3D Globe / 2D Nautical Chart Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#D4D7C5] bg-[#F2F4E7]">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            UNBOUNDED MULTI-BASIN HYDROGRAPHIC CORRIDOR PLOTTER
          </p>
          <h2 className="font-display text-xl sm:text-2xl tracking-[0.04em] text-[#09384E] uppercase leading-none mt-0.5">
            {mapMode === '3d-globe' ? '3D ORBITAL GLOBE' : '2D NAUTICAL MERCATOR CHART'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Brushed-Brass Mode Switcher */}
          <div
            role="group"
            aria-label="Map projection switcher"
            className="inline-flex items-center rounded-full border border-[#B08B4B] bg-[#FAFBF4] p-0.5"
          >
            <button
              type="button"
              aria-pressed={mapMode === '3d-globe'}
              onClick={() => setMapMode('3d-globe')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                mapMode === '3d-globe'
                  ? 'bg-[#09384E] text-[#FAFBF4]'
                  : 'text-[#09384E] hover:bg-[#E3F0F0]'
              }`}
            >
              <Globe2 className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
              <span>3D Globe</span>
            </button>
            <button
              type="button"
              aria-pressed={mapMode === '2d-nautical'}
              onClick={() => setMapMode('2d-nautical')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                mapMode === '2d-nautical'
                  ? 'bg-[#09384E] text-[#FAFBF4]'
                  : 'text-[#09384E] hover:bg-[#E3F0F0]'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
              <span>2D Nautical Chart</span>
            </button>
          </div>

          <button
            type="button"
            aria-pressed={showBlocked}
            onClick={() => setShowBlocked((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
              showBlocked
                ? 'border-[#D84F29]/50 bg-[#D84F29]/10 text-[#D84F29]'
                : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:bg-[#E3F0F0]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showBlocked ? 'Blocked Corridors On' : 'Show Blocked'}</span>
          </button>

          {webglAvailable && (
            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer"
              title="Re-fit corridor bounds"
            >
              <Maximize2 className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
              <span>Fit Route</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Map Canvas OR Static SVG Hydrographic Fallback */}
      <div className="relative h-[420px] sm:h-[480px] w-full bg-[#E3F0F0]">
        {webglAvailable ? (
          <div
            ref={containerRef}
            className="h-full w-full"
            aria-label="MapLibre nautical corridor map"
          />
        ) : (
          <div className="relative h-full w-full bg-[#E3F0F0] chart-grid-bg flex flex-col justify-between p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                <span>Hydrographic Schematic View (Static SVG Fallback)</span>
              </span>
              <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                Lat {bounds.latMin.toFixed(1)}°..{bounds.latMax.toFixed(1)}° &bull; Lon {bounds.lonMin.toFixed(1)}°..{bounds.lonMax.toFixed(1)}°
              </span>
            </div>

            <svg
              viewBox={`0 0 ${svgFallbackProjection.width} ${svgFallbackProjection.height}`}
              className="w-full h-full max-h-[380px]"
              role="img"
              aria-label="Multi-destination maritime corridor schematic"
            >
              {/* Graticule grid */}
              {[0.2, 0.4, 0.6, 0.8].map((f) => (
                <g key={f}>
                  <line
                    x1={svgFallbackProjection.width * f}
                    y1={20}
                    x2={svgFallbackProjection.width * f}
                    y2={svgFallbackProjection.height - 20}
                    stroke="#C39F58"
                    strokeOpacity="0.25"
                    strokeDasharray="4 4"
                  />
                  <line
                    x1={20}
                    y1={svgFallbackProjection.height * f}
                    x2={svgFallbackProjection.width - 20}
                    y2={svgFallbackProjection.height * f}
                    stroke="#C39F58"
                    strokeOpacity="0.25"
                    strokeDasharray="4 4"
                  />
                </g>
              ))}

              {/* Blocked reference tracks */}
              {blockedCorridorsData.features.map((feat, idx) => {
                const segments =
                  feat.geometry.type === 'LineString'
                    ? [feat.geometry.coordinates]
                    : feat.geometry.coordinates;
                const d = segments
                  .filter((seg) => seg.length > 0)
                  .map((seg) =>
                    seg
                      .map((pt, i) => {
                        const [x, y] = svgFallbackProjection.project(pt[0], pt[1]);
                        return `${i === 0 ? 'M' : 'L'}${x},${y}`;
                      })
                      .join(' ')
                  )
                  .join(' ');
                return (
                  <path
                    key={`blk-${idx}`}
                    d={d}
                    fill="none"
                    stroke="#D84F29"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    opacity="0.6"
                  />
                );
              })}

              {/* Compared tracks */}
              {comparisonTracksData.features.map((feat, idx) => {
                const segments =
                  feat.geometry.type === 'LineString'
                    ? [feat.geometry.coordinates]
                    : feat.geometry.coordinates;
                const d = segments
                  .filter((seg) => seg.length > 0)
                  .map((seg) =>
                    seg
                      .map((pt, i) => {
                        const [x, y] = svgFallbackProjection.project(pt[0], pt[1]);
                        return `${i === 0 ? 'M' : 'L'}${x},${y}`;
                      })
                      .join(' ')
                  )
                  .join(' ');
                return (
                  <path
                    key={`cmp-${idx}`}
                    d={d}
                    fill="none"
                    stroke={String(feat.properties?.color ?? '#B08B4B')}
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                    opacity="0.75"
                  />
                );
              })}

              {/* Active tracks */}
              {activeTrackData.features.map((feat, idx) => {
                const segments =
                  feat.geometry.type === 'LineString'
                    ? [feat.geometry.coordinates]
                    : feat.geometry.coordinates;
                const d = segments
                  .filter((seg) => seg.length > 0)
                  .map((seg) =>
                    seg
                      .map((pt, i) => {
                        const [x, y] = svgFallbackProjection.project(pt[0], pt[1]);
                        return `${i === 0 ? 'M' : 'L'}${x},${y}`;
                      })
                      .join(' ')
                  )
                  .join(' ');
                return (
                  <path
                    key={`act-${idx}`}
                    d={d}
                    fill="none"
                    stroke={String(feat.properties?.color ?? '#09384E')}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Clickable markers */}
              {markersData.features.map((feat) => {
                const [lon, lat] = feat.geometry.coordinates;
                const [cx, cy] = svgFallbackProjection.project(lon, lat);
                const props = feat.properties;
                const fill =
                  props.kind === 'layover'
                    ? '#C39F58'
                    : props.kind === 'choke'
                      ? '#D84F29'
                      : '#09384E';
                return (
                  <g
                    key={props.id}
                    role="button"
                    tabIndex={0}
                    aria-label={props.title}
                    onClick={() => setFallbackSelectedMarker(props)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setFallbackSelectedMarker(props);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={props.kind === 'layover' ? 7 : 5.5}
                      fill={fill}
                      stroke="#FAFBF4"
                      strokeWidth="2"
                    />
                    <text
                      x={cx + 8}
                      y={cy + 3}
                      fontSize="10"
                      fontFamily="monospace"
                      fontWeight="700"
                      fill="#09384E"
                    >
                      {props.subtitle}
                    </text>
                  </g>
                );
              })}
            </svg>

            {fallbackSelectedMarker && (
              <div className="chartroom-map-popup absolute bottom-4 right-4 max-w-xs rounded-xl border border-[#C39F58] bg-[#FAFBF4] p-3 text-xs text-[#09384E] shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold">{fallbackSelectedMarker.title}</div>
                  <button
                    type="button"
                    onClick={() => setFallbackSelectedMarker(null)}
                    className="font-mono text-[10px] text-[#53717F] hover:text-[#09384E] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#2D4E5E] tabular-nums">
                  {fallbackSelectedMarker.depthNote}
                </div>
                <div className="mt-0.5 text-[11px] text-[#1B576E] font-semibold">
                  {fallbackSelectedMarker.bridgeNote}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Corridor Water-Type & Marker Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-[#D4D7C5] bg-[#FAFBF4] font-mono text-[10px] uppercase tracking-[0.1em] text-[#53717F]">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#09384E]" aria-hidden="true" />
            <span>Offshore Ocean</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#1B576E]" aria-hidden="true" />
            <span>Coastal</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#C39F58]" aria-hidden="true" />
            <span>Inland Canal / Locks</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#1B7A5E]" aria-hidden="true" />
            <span>Freshwater Lake</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full border-t-2 border-dashed border-[#D84F29]" aria-hidden="true" />
            <span>Blocked Corridor</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#09384E]" aria-hidden="true" />
            <span>Port</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D84F29]" aria-hidden="true" />
            <span>Lock / Choke</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C39F58]" aria-hidden="true" />
            <span>Layover Hub</span>
          </span>
        </div>
      </div>
    </section>
  );
}
