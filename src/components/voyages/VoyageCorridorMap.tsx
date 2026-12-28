'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck,
  Compass,
  Fish,
  Gauge,
  Globe2,
  Layers,
  Lock,
  Map as MapIcon,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Satellite,
  ShieldAlert,
  SlidersHorizontal,
  Snowflake,
  Waves,
  Wind,
} from 'lucide-react';
import WindOverlayCanvas from '@/components/home/WindOverlayCanvas';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  computeAntimeridianSafeBounds,
  normalizeLon180,
  unwrapLonForBounds,
  type AntimeridianSafeBounds,
} from '@/lib/geo-antimeridian';
import {
  densifyGreatCircleCoords,
  toAntimeridianSafeGeometry,
} from '@/lib/globe-geojson';
import { parseUtcIsoDate } from '@/lib/layover-engine';
import {
  createNauticalChartStyle,
  createSatelliteGlobeStyle,
  hasWebGL2Support,
  MAPLIBRE_WORKER_URL,
} from '@/lib/maplibre-style';
import {
  evaluateAnchorageSuitability,
  extractBottomLabel,
  inferAnchorageProfile,
} from '@/lib/anchorage-suitability';
import { escapeXml, formatDDM } from '@/lib/nautical-gpx';
import {
  buildCurrentArrowsGeoJSON,
  buildSeasonalGateCorridorsGeoJSON,
  buildSeasonalHazardsGeoJSON,
  buildWindVectorGridGeoJSON,
  getMonthClimatologyBrief,
  MONTH_SHORT_NAMES,
  type ClimatologySummaryBadge,
  type CurrentArrowFeatureProperties,
  type SeasonalGateFeatureProperties,
  type SeasonalHazardFeatureProperties,
} from '@/lib/voyage-chart-overlays';
import {
  buildMarineAdvisoryZonesGeoJSON,
  buildSeasonalWhaleCorridorsGeoJSON,
  computeActiveRouteMarineAdvisories,
  type MarineAdvisoryZoneFeatureProperties,
  type RouteMarineAdvisoryBadge,
  type SeasonalWhaleCorridorFeatureProperties,
} from '@/lib/marine-life-overlays';
import type { CorridorAnchorageCatalogItem } from '@/lib/voyage-customizer';
import type { AnchorageVesselFitMetadata } from '@/types/anchorage-profile';
import type { PlannerAnchorage } from '@/types/planner';
import type {
  CorridorEdge,
  NavNode,
  RankedRouteCandidate,
  VoyageScenario,
  VoyageTimelineResult,
  WaterType,
} from '@/types/routing';
import type { CorridorSamplePoint } from '@/types/weather-router';
import type { LiveTrackerSnapshot } from '@/types/tracker';
import type { VesselEnvelope } from '@/types/yacht';
import {
  buildActualTrackGeoJSON,
  buildGeoPinnedDispatchesGeoJSON,
  buildLiveVesselGeoJSON,
  type GeoPinnedDispatchFeatureProperties,
  type LiveVesselFeatureProperties,
} from '@/lib/tracker-math';
import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  Point,
} from 'geojson';

export interface SelectedIntermediateStopMarker extends AnchorageVesselFitMetadata {
  id: string;
  corridorId?: string;
  name: string;
  shortName?: string;
  lat: number;
  lon: number;
  depthFt?: number;
  holding?: string;
  shelter?: string;
  note?: string;
  vhfChannel?: string;
  dinghyAndLanding?: string;
  experienceStory?: string;
  skipperTip?: string;
  recommendedStay?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  isFuelStop?: boolean;
  source?: CorridorAnchorageCatalogItem['source'];
  createdByHandle?: string;
  createdByCrewId?: string;
  legNumber?: number;
}

export interface VoyageCorridorMapProps {
  activeScenario: VoyageScenario;
  comparedCandidates: RankedRouteCandidate[];
  vessel: VesselEnvelope;
  selectedLegIndex?: number | null;
  onSelectLeg?: (legIndex: number) => void;
  showBlockedComparison?: boolean;
  startDateIso?: string;
  timeline?: VoyageTimelineResult;
  onApplyStartMonth?: (nextIsoDate: string) => void;
  customAnchorages?: PlannerAnchorage[];
  selectedIntermediateStops?: SelectedIntermediateStopMarker[];
  pinDropMode?: boolean;
  onMapClickPin?: (lat: number, lon: number) => void;
  onInspectStop?: (stop: CorridorAnchorageCatalogItem) => void;
  liveWeatherSamplePoints?: CorridorSamplePoint[];
  previewMonth?: number | null;
  onPreviewMonthChange?: (month: number | null) => void;
  liveTrackerSnapshot?: LiveTrackerSnapshot | null;
}

type MapMode = '3d-globe' | '2d-nautical';

const HAZARDS_SOURCE_ID = 'voyage-hazard-zones';
const SEASONAL_GATES_SOURCE_ID = 'voyage-seasonal-gates';
const CURRENTS_SOURCE_ID = 'voyage-ocean-currents';
const WIND_GRID_SOURCE_ID = 'voyage-wind-grid';
const MARINE_ADVISORY_ZONES_SOURCE_ID = 'voyage-marine-advisory-zones';
const WHALE_CORRIDORS_SOURCE_ID = 'voyage-whale-migration-corridors';

const COMPARISON_TRACKS_SOURCE_ID = 'voyage-comparison-tracks';
const BLOCKED_CORRIDORS_SOURCE_ID = 'voyage-blocked-corridors';
const ACTIVE_TRACKS_SOURCE_ID = 'voyage-active-tracks';
const MARKERS_SOURCE_ID = 'voyage-choke-port-markers';
const CUSTOM_PINS_SOURCE_ID = 'voyage-custom-pins-source';
const WEATHER_SAMPLES_SOURCE_ID = 'voyage-weather-samples-source';
const ACTUAL_TRACK_SOURCE_ID = 'voyage-actual-gps-track';
const LOGBOOK_PINS_SOURCE_ID = 'voyage-logbook-pins';
const LIVE_VESSEL_SOURCE_ID = 'voyage-live-vessel';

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
): AntimeridianSafeBounds {
  const coords: [number, number][] = [];

  const consume = (sc: VoyageScenario) => {
    for (const ref of sc.corridorRefs) {
      const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
      if (!edge) continue;
      for (const [lon, lat] of edge.waypoints) {
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
        coords.push([lon, lat]);
      }
    }
  };

  consume(scenario);
  candidates.slice(0, 3).forEach((c) => consume(c.scenario));

  if (coords.length === 0) {
    const b = scenario.bounds;
    const crosses = b.lonMax > 180 || b.lonMin > b.lonMax;
    const unwrappedMax = b.lonMin > b.lonMax ? b.lonMax + 360 : b.lonMax;
    return {
      ...b,
      lonMax: unwrappedMax,
      sw: [b.lonMin, b.latMin],
      ne: [unwrappedMax, b.latMax],
      crossesAntimeridian: crosses,
    };
  }

  const safe = computeAntimeridianSafeBounds(coords, 3);
  const clampedLatMin = Math.max(-75, safe.latMin);
  const clampedLatMax = Math.min(75, safe.latMax);
  const clampedLonMin = safe.crossesAntimeridian
    ? Math.max(0, safe.lonMin)
    : Math.max(-179, safe.lonMin);
  const clampedLonMax = safe.crossesAntimeridian
    ? Math.min(360, safe.lonMax)
    : Math.min(179, safe.lonMax);

  return {
    lonMin: clampedLonMin,
    lonMax: clampedLonMax,
    latMin: clampedLatMin,
    latMax: clampedLatMax,
    sw: [clampedLonMin, clampedLatMin],
    ne: [clampedLonMax, clampedLatMax],
    crossesAntimeridian: safe.crossesAntimeridian,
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

function buildShiftedIsoDate(baseIso: string, targetMonth: number): string {
  const baseDate = parseUtcIsoDate(baseIso);
  const year = baseDate.getUTCFullYear();
  const baseDay = baseDate.getUTCDate();
  const safeMonth = Math.max(1, Math.min(12, Math.round(targetMonth)));
  const maxDayInMonth = new Date(Date.UTC(year, safeMonth, 0)).getUTCDate();
  const clampedDay = Math.min(baseDay, maxDayInMonth);
  return `${year}-${String(safeMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function formatBasinDisplayName(basin: string): string {
  return basin
    .split('_')
    .map((part) => (part.length > 0 ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

function renderSummaryBadgeIcon(iconKind: ClimatologySummaryBadge['iconKind']) {
  switch (iconKind) {
    case 'locks':
      return <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'ice':
      return <Snowflake className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'wind':
      return <Wind className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'hurricane':
    default:
      return <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
}

function renderMarineAdvisoryBadgeIcon(kind: RouteMarineAdvisoryBadge['kind']) {
  switch (kind) {
    case 'narw-slow-zone':
      return <Gauge className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'iberian-orca':
      return <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'whale-migration':
    default:
      return <Fish className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
}

interface CustomPinProperties {
  id: string;
  pinKind: 'custom' | 'intermediate';
  name: string;
  subtitle: string;
  coordsLabel: string;
}

function buildCustomPinsGeoJSON(
  customAnchorages?: readonly PlannerAnchorage[],
  selectedIntermediateStops?: readonly SelectedIntermediateStopMarker[]
): FeatureCollection<Point, CustomPinProperties> {
  const features: Feature<Point, CustomPinProperties>[] = [];
  const seenIds = new Set<string>();

  for (const stop of selectedIntermediateStops ?? []) {
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) continue;
    if (seenIds.has(stop.id)) continue;
    seenIds.add(stop.id);
    features.push({
      type: 'Feature',
      properties: {
        id: stop.id,
        pinKind: 'intermediate',
        name: stop.name,
        subtitle: 'Selected Intermediate Stop',
        coordsLabel: formatDDM(stop.lat, stop.lon),
      },
      geometry: {
        type: 'Point',
        coordinates: [stop.lon, stop.lat],
      },
    });
  }

  for (const pin of customAnchorages ?? []) {
    if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lon)) continue;
    if (seenIds.has(pin.id)) continue;
    seenIds.add(pin.id);
    const subtitleParts = ['Crew Custom Pin'];
    if (pin.createdByHandle) subtitleParts.push(`@${pin.createdByHandle}`);
    if (pin.depthFt) subtitleParts.push(`${pin.depthFt} ft`);
    features.push({
      type: 'Feature',
      properties: {
        id: pin.id,
        pinKind: 'custom',
        name: pin.name,
        subtitle: subtitleParts.join(' • '),
        coordsLabel: formatDDM(pin.lat, pin.lon),
      },
      geometry: {
        type: 'Point',
        coordinates: [pin.lon, pin.lat],
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

interface WeatherSampleFeatureProperties {
  label: string;
  cumulativeNM: number;
  bearingDeg: number;
  coordsLabel: string;
  modeLabel: string;
}

function buildWeatherSamplesGeoJSON(
  points?: CorridorSamplePoint[]
): FeatureCollection<Point, WeatherSampleFeatureProperties> {
  if (!points || points.length === 0) {
    return { type: 'FeatureCollection', features: [] };
  }
  const features: Feature<Point, WeatherSampleFeatureProperties>[] = points
    .filter((pt) => Number.isFinite(pt.lat) && Number.isFinite(pt.lon))
    .map((pt) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [pt.lon, pt.lat],
      },
      properties: {
        label: pt.label,
        cumulativeNM: pt.cumulativeNM,
        bearingDeg: pt.bearingDeg,
        coordsLabel: formatDDM(pt.lat, pt.lon),
        modeLabel: pt.isInland ? 'Inland Wind Sample' : 'Marine Weather Sample',
      },
    }));
  return { type: 'FeatureCollection', features };
}

export default function VoyageCorridorMap({
  activeScenario,
  comparedCandidates,
  vessel,
  selectedLegIndex,
  onSelectLeg,
  showBlockedComparison = true,
  startDateIso,
  timeline,
  onApplyStartMonth,
  customAnchorages,
  selectedIntermediateStops,
  pinDropMode = false,
  onMapClickPin,
  onInspectStop,
  liveWeatherSamplePoints,
  previewMonth: controlledPreviewMonth,
  onPreviewMonthChange,
  liveTrackerSnapshot = null,
}: VoyageCorridorMapProps) {
  const scrubberId = useId();
  const mobileLayersTrayId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const lastFitBoundsKeyRef = useRef<string>('');

  const [mapMode, setMapMode] = useState<MapMode>('2d-nautical');
  const [showBlocked, setShowBlocked] = useState<boolean>(showBlockedComparison);
  const [showWind, setShowWind] = useState<boolean>(true);
  const [showCurrents, setShowCurrents] = useState<boolean>(true);
  const [showHazards, setShowHazards] = useState<boolean>(true);
  const [showMarineLife, setShowMarineLife] = useState<boolean>(true);
  const [showLiveTrackOverride, setShowLiveTrackOverride] = useState<boolean | null>(
    null
  );
  const showLiveTrack =
    showLiveTrackOverride !== null
      ? showLiveTrackOverride
      : Boolean(liveTrackerSnapshot?.hasUnderwayFixes);
  const [mobileLayersOpen, setMobileLayersOpen] = useState<boolean>(false);

  const [webglAvailable, setWebglAvailable] = useState<boolean>(true);
  const [mapLoaded, setMapLoaded] = useState<boolean>(false);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [fallbackSelectedMarker, setFallbackSelectedMarker] =
    useState<MapMarkerProperties | null>(null);

  const isControlledPreview = onPreviewMonthChange !== undefined;
  const [internalPreviewMonth, setInternalPreviewMonth] = useState<number | null>(null);
  const previewMonth = isControlledPreview
    ? (controlledPreviewMonth ?? null)
    : internalPreviewMonth;
  const updatePreviewMonth = useCallback(
    (next: number | null) => {
      if (onPreviewMonthChange) {
        onPreviewMonthChange(next);
      } else {
        setInternalPreviewMonth(next);
      }
    },
    [onPreviewMonthChange]
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  // Listen to prefers-reduced-motion so Play/Pause and animated streamlines stay compliant
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setPrefersReducedMotion(mq.matches);
      if (mq.matches) {
        setIsPlaying(false);
      }
    };
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Derive default month & year from selected leg (when active) or voyage startDateIso
  const routeDateIso = useMemo(() => {
    if (
      selectedLegIndex !== null &&
      selectedLegIndex !== undefined &&
      timeline?.legs?.[selectedLegIndex]?.departDateIso
    ) {
      return timeline.legs[selectedLegIndex].departDateIso;
    }
    return startDateIso || activeScenario.defaultStartDateIso;
  }, [selectedLegIndex, timeline, startDateIso, activeScenario.defaultStartDateIso]);

  const routeDerivedDate = useMemo(
    () => parseUtcIsoDate(routeDateIso),
    [routeDateIso]
  );
  const routeDerivedMonth = routeDerivedDate.getUTCMonth() + 1;
  const routeDerivedYear = routeDerivedDate.getUTCFullYear();

  const effectiveMonth = previewMonth ?? routeDerivedMonth;
  const effectiveMonthRef = useRef<number>(effectiveMonth);
  effectiveMonthRef.current = effectiveMonth;

  const isPreviewingOverride =
    previewMonth !== null && previewMonth !== routeDerivedMonth;

  // In uncontrolled mode, clear preview override when route context changes.
  // When controlled, VoyageModelerClient resets previewMonth imperatively on user actions
  // so batched voice actions [load_voyage_preset, scrub_climatology_month(9)] never get clobbered.
  useEffect(() => {
    if (!isControlledPreview) {
      setInternalPreviewMonth(null);
    }
    setIsPlaying(false);
  }, [isControlledPreview, activeScenario.id, startDateIso, selectedLegIndex]);

  // Month animation timer (strictly halted when prefersReducedMotion is enabled)
  useEffect(() => {
    if (!isPlaying || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      const current = effectiveMonthRef.current;
      const next = current >= 12 ? 1 : current + 1;
      effectiveMonthRef.current = next;
      updatePreviewMonth(next);
    }, 1400);
    return () => window.clearInterval(timer);
  }, [isPlaying, prefersReducedMotion, updatePreviewMonth]);

  const bounds = useMemo(
    () => computeScenarioBounds(activeScenario, comparedCandidates),
    [activeScenario, comparedCandidates]
  );

  const boundsKey = `${bounds.lonMin.toFixed(2)}:${bounds.lonMax.toFixed(2)}:${bounds.latMin.toFixed(2)}:${bounds.latMax.toFixed(2)}`;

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

  const customPinsData = useMemo(
    () => buildCustomPinsGeoJSON(customAnchorages, selectedIntermediateStops),
    [customAnchorages, selectedIntermediateStops]
  );

  // Enriched lookup map for safe DOM popups and Inspect Anchorage modal launch
  const pinStopById = useMemo(() => {
    const map = new Map<string, CorridorAnchorageCatalogItem>();
    for (const stop of selectedIntermediateStops ?? []) {
      map.set(stop.id, {
        ...stop,
        corridorId: stop.corridorId ?? '',
        shortName: stop.shortName ?? stop.name,
        isFuelStop: Boolean(stop.isFuelStop),
        source: stop.source ?? 'corridor-curated',
      });
    }
    for (const pin of customAnchorages ?? []) {
      if (map.has(pin.id)) continue;
      map.set(pin.id, {
        id: pin.id,
        corridorId: pin.corridorId ?? '',
        name: pin.name,
        shortName: pin.shortName || pin.name,
        lat: pin.lat,
        lon: pin.lon,
        depthFt: pin.depthFt,
        holding: pin.holding,
        shelter: pin.shelterQuality,
        note: pin.subtitle,
        vhfChannel: pin.vhfChannel,
        dinghyAndLanding: pin.dinghyAndLanding,
        experienceStory: pin.experienceStory,
        skipperTip: pin.skipperTip,
        recommendedStay: pin.recommendedStay,
        imageUrl: pin.imageUrl,
        imageAlt: pin.imageAlt,
        imageCredit: pin.imageCredit,
        anchorageProfile: pin.anchorageProfile,
        maritimeCharacter: pin.maritimeCharacter,
        bottomType: pin.bottomType,
        controllingDepthMlwFt: pin.controllingDepthMlwFt,
        anchoringDepthRangeFt: pin.anchoringDepthRangeFt,
        tidalRangeFt: pin.tidalRangeFt,
        airDraftLimitFt: pin.airDraftLimitFt,
        maxLoaFt: pin.maxLoaFt,
        entranceWidthFt: pin.entranceWidthFt,
        hasAlternateUnobstructedApproach: pin.hasAlternateUnobstructedApproach,
        alternateApproachNote: pin.alternateApproachNote,
        shiftingBarHazard: pin.shiftingBarHazard,
        isFreshwaterOrTurbid: pin.isFreshwaterOrTurbid,
        watermakerSafe: pin.watermakerSafe,
        mooringPolicy: pin.mooringPolicy,
        innerBasinNoGo: pin.innerBasinNoGo,
        innerBasinNoGoReason: pin.innerBasinNoGoReason,
        protectedFrom: pin.protectedFrom,
        exposedTo: pin.exposedTo,
        swingRoom: pin.swingRoom,
        swingRoomNote: pin.swingRoomNote,
        approachDifficulty: pin.approachDifficulty,
        dinghyLandingType: pin.dinghyLandingType,
        shoreServices: pin.shoreServices,
        permitOrRestriction: pin.permitOrRestriction,
        photoFallback: pin.photoFallback,
        canonicalPlaceId: pin.canonicalPlaceId,
        isFuelStop: false,
        source: 'custom-pin',
        createdByHandle: pin.createdByHandle,
        createdByCrewId: pin.createdByCrewId,
        legNumber: pin.legNumber,
      });
    }
    return map;
  }, [selectedIntermediateStops, customAnchorages]);

  const weatherSamplesData = useMemo(
    () => buildWeatherSamplesGeoJSON(liveWeatherSamplePoints),
    [liveWeatherSamplePoints]
  );

  // Climatology & Seasonal Gate Overlay GeoJSONs (pure, memoized)
  const scenarioEdges = useMemo(() => {
    const edges: CorridorEdge[] = [];
    for (const ref of activeScenario.corridorRefs) {
      const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
      if (edge) edges.push(edge);
    }
    return edges;
  }, [activeScenario]);

  const currentsData = useMemo(() => buildCurrentArrowsGeoJSON(), []);

  const hazardsData = useMemo(
    () => buildSeasonalHazardsGeoJSON(effectiveMonth),
    [effectiveMonth]
  );

  const seasonalGatesData = useMemo(
    () => buildSeasonalGateCorridorsGeoJSON(scenarioEdges, effectiveMonth, routeDerivedYear),
    [scenarioEdges, effectiveMonth, routeDerivedYear]
  );

  const windGridData = useMemo(
    () => buildWindVectorGridGeoJSON(bounds, effectiveMonth, 7),
    [bounds, effectiveMonth]
  );

  const climatologyBrief = useMemo(
    () => getMonthClimatologyBrief(effectiveMonth, activeScenario, routeDerivedYear),
    [effectiveMonth, activeScenario, routeDerivedYear]
  );

  const marineAdvisoryZonesData = useMemo(
    () => buildMarineAdvisoryZonesGeoJSON(effectiveMonth, vessel),
    [effectiveMonth, vessel]
  );

  const whaleCorridorsData = useMemo(
    () => buildSeasonalWhaleCorridorsGeoJSON(effectiveMonth),
    [effectiveMonth]
  );

  const routeMarineAdvisories = useMemo(
    () =>
      computeActiveRouteMarineAdvisories(activeScenario, effectiveMonth, vessel),
    [activeScenario, effectiveMonth, vessel]
  );

  const actualTrackData = useMemo(
    () => buildActualTrackGeoJSON(liveTrackerSnapshot?.track ?? []),
    [liveTrackerSnapshot]
  );
  const logbookPinsData = useMemo(
    () => buildGeoPinnedDispatchesGeoJSON(liveTrackerSnapshot?.dispatches ?? []),
    [liveTrackerSnapshot]
  );
  const liveVesselData = useMemo(
    () =>
      buildLiveVesselGeoJSON(
        liveTrackerSnapshot?.latestPosition ?? null,
        liveTrackerSnapshot?.projection ?? null
      ),
    [liveTrackerSnapshot]
  );

  // Refs for MapLibre mount effect so switching mapMode initializes with latest data
  const activeDataRef = useRef(activeTrackData);
  const comparisonDataRef = useRef(comparisonTracksData);
  const blockedDataRef = useRef(blockedCorridorsData);
  const markersDataRef = useRef(markersData);
  const customPinsDataRef = useRef(customPinsData);
  const pinStopByIdRef = useRef(pinStopById);
  const weatherSamplesDataRef = useRef(weatherSamplesData);
  const actualTrackDataRef = useRef(actualTrackData);
  const logbookPinsDataRef = useRef(logbookPinsData);
  const liveVesselDataRef = useRef(liveVesselData);
  const showLiveTrackRef = useRef(showLiveTrack);
  const hazardsDataRef = useRef(hazardsData);
  const seasonalGatesDataRef = useRef(seasonalGatesData);
  const currentsDataRef = useRef(currentsData);
  const windGridDataRef = useRef(windGridData);
  const marineAdvisoryZonesDataRef = useRef(marineAdvisoryZonesData);
  const whaleCorridorsDataRef = useRef(whaleCorridorsData);
  const boundsRef = useRef(bounds);
  const boundsKeyRef = useRef(boundsKey);
  const onSelectLegRef = useRef(onSelectLeg);
  const pinDropModeRef = useRef(pinDropMode);
  const onMapClickPinRef = useRef(onMapClickPin);
  const onInspectStopRef = useRef(onInspectStop);
  const showWindRef = useRef(showWind);
  const showCurrentsRef = useRef(showCurrents);
  const showHazardsRef = useRef(showHazards);
  const showMarineLifeRef = useRef(showMarineLife);
  const prefersReducedMotionRef = useRef(prefersReducedMotion);

  activeDataRef.current = activeTrackData;
  comparisonDataRef.current = comparisonTracksData;
  blockedDataRef.current = blockedCorridorsData;
  markersDataRef.current = markersData;
  customPinsDataRef.current = customPinsData;
  pinStopByIdRef.current = pinStopById;
  weatherSamplesDataRef.current = weatherSamplesData;
  actualTrackDataRef.current = actualTrackData;
  logbookPinsDataRef.current = logbookPinsData;
  liveVesselDataRef.current = liveVesselData;
  showLiveTrackRef.current = showLiveTrack;
  hazardsDataRef.current = hazardsData;
  seasonalGatesDataRef.current = seasonalGatesData;
  currentsDataRef.current = currentsData;
  windGridDataRef.current = windGridData;
  marineAdvisoryZonesDataRef.current = marineAdvisoryZonesData;
  whaleCorridorsDataRef.current = whaleCorridorsData;
  boundsRef.current = bounds;
  boundsKeyRef.current = boundsKey;
  onSelectLegRef.current = onSelectLeg;
  pinDropModeRef.current = pinDropMode;
  onMapClickPinRef.current = onMapClickPin;
  onInspectStopRef.current = onInspectStop;
  showWindRef.current = showWind;
  showCurrentsRef.current = showCurrents;
  showHazardsRef.current = showHazards;
  showMarineLifeRef.current = showMarineLife;
  prefersReducedMotionRef.current = prefersReducedMotion;

  // Effect 1: Mount / recreate MapLibre GL instance on mapMode switch
  useEffect(() => {
    if (!hasWebGL2Support()) {
      setWebglAvailable(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let map: maplibregl.Map;
    setMapLoaded(false);
    setMapInstance(null);

    const is3D = mapMode === '3d-globe';
    const currentLineColor = is3D ? '#CBE3E6' : '#1B576E';
    const currentGlowColor = is3D ? '#09384E' : '#FAFBF4';
    const windBarbColor = is3D ? '#FAFBF4' : '#09384E';

    try {
      try {
        maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      } catch {
        // Ignore worker URL setup errors in restricted runtimes
      }

      const style = is3D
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
      const centerLon = normalizeLon180((initBounds.lonMin + initBounds.lonMax) / 2);
      const centerLat = (initBounds.latMin + initBounds.latMax) / 2;

      map = new maplibregl.Map({
        container,
        style,
        center: [centerLon, centerLat],
        zoom: is3D ? 2.4 : 3.2,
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
      if (cancelled) return;
      try {
        // ── Overlay Sources & Layers (strictly BELOW route tracks & port markers) ──
        map.addSource(HAZARDS_SOURCE_ID, {
          type: 'geojson',
          data: hazardsDataRef.current,
        });
        map.addLayer({
          id: 'voyage-hazard-fill',
          type: 'fill',
          source: HAZARDS_SOURCE_ID,
          layout: {
            visibility: showHazardsRef.current ? 'visible' : 'none',
          },
          paint: {
            'fill-color': [
              'case',
              ['==', ['get', 'severity'], 'clear'],
              '#1B7A5E',
              [
                'match',
                ['get', 'category'],
                'ice',
                '#1B576E',
                'locks',
                '#D84F29',
                'gale',
                '#B08B4B',
                '#D84F29',
              ],
            ],
            'fill-opacity': [
              'case',
              ['==', ['get', 'severity'], 'high'],
              is3D ? 0.24 : 0.2,
              ['==', ['get', 'severity'], 'moderate'],
              is3D ? 0.14 : 0.12,
              0.02,
            ],
          },
        });
        map.addLayer({
          id: 'voyage-hazard-outline',
          type: 'line',
          source: HAZARDS_SOURCE_ID,
          layout: {
            visibility: showHazardsRef.current ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': [
              'case',
              ['==', ['get', 'severity'], 'clear'],
              '#1B7A5E',
              [
                'match',
                ['get', 'category'],
                'ice',
                is3D ? '#CBE3E6' : '#1B576E',
                'locks',
                '#D84F29',
                'gale',
                '#8C6B2C',
                '#D84F29',
              ],
            ],
            'line-width': [
              'case',
              ['==', ['get', 'severity'], 'high'],
              1.6,
              ['==', ['get', 'severity'], 'moderate'],
              1.2,
              0.6,
            ],
            'line-dasharray': [3, 2.5],
            'line-opacity': [
              'case',
              ['==', ['get', 'severity'], 'clear'],
              0.12,
              0.72,
            ],
          },
        });

        // ── Marine Advisory Zone Polygons (directly above hazard polygons, BELOW seasonal gates & currents) ──
        map.addSource(MARINE_ADVISORY_ZONES_SOURCE_ID, {
          type: 'geojson',
          data: marineAdvisoryZonesDataRef.current,
        });
        map.addLayer({
          id: 'voyage-marine-advisory-fill',
          type: 'fill',
          source: MARINE_ADVISORY_ZONES_SOURCE_ID,
          filter: ['!=', ['get', 'activeState'], 'inactive'],
          layout: {
            visibility: showMarineLifeRef.current ? 'visible' : 'none',
          },
          paint: {
            'fill-color': [
              'case',
              ['==', ['get', 'zoneKind'], 'iberian-orca'],
              [
                'case',
                ['==', ['get', 'activeState'], 'active'],
                '#D84F29',
                '#B08B4B',
              ],
              [
                'case',
                ['==', ['get', 'isMandatoryForVessel'], true],
                '#D84F29',
                '#0E7490',
              ],
            ],
            'fill-opacity': [
              'case',
              ['==', ['get', 'activeState'], 'active'],
              is3D ? 0.24 : 0.2,
              is3D ? 0.14 : 0.1,
            ],
          },
        });
        map.addLayer({
          id: 'voyage-marine-advisory-outline',
          type: 'line',
          source: MARINE_ADVISORY_ZONES_SOURCE_ID,
          filter: ['!=', ['get', 'activeState'], 'inactive'],
          layout: {
            visibility: showMarineLifeRef.current ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': [
              'case',
              ['==', ['get', 'zoneKind'], 'iberian-orca'],
              [
                'case',
                ['==', ['get', 'activeState'], 'active'],
                '#D84F29',
                '#B08B4B',
              ],
              [
                'case',
                ['==', ['get', 'isMandatoryForVessel'], true],
                '#D84F29',
                '#0E7490',
              ],
            ],
            'line-width': 1.8,
            'line-dasharray': [4, 2],
            'line-opacity': [
              'case',
              ['==', ['get', 'activeState'], 'active'],
              0.85,
              0.68,
            ],
          },
        });

        map.addSource(SEASONAL_GATES_SOURCE_ID, {
          type: 'geojson',
          data: seasonalGatesDataRef.current,
        });
        map.addLayer({
          id: 'voyage-seasonal-gate-line',
          type: 'line',
          source: SEASONAL_GATES_SOURCE_ID,
          filter: ['!=', ['get', 'verdict'], 'PASS'],
          layout: {
            visibility: showHazardsRef.current ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': [
              'match',
              ['get', 'verdict'],
              'BLOCKED',
              '#D84F29',
              '#C39F58',
            ],
            'line-width': [
              'match',
              ['get', 'verdict'],
              'BLOCKED',
              4.2,
              3.2,
            ],
            'line-dasharray': [2, 2],
            'line-opacity': 0.85,
          },
        });

        map.addSource(CURRENTS_SOURCE_ID, {
          type: 'geojson',
          data: currentsDataRef.current,
        });
        map.addLayer({
          id: 'voyage-currents-glow',
          type: 'line',
          source: CURRENTS_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'ribbon'],
          layout: {
            visibility: showCurrentsRef.current ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': currentGlowColor,
            'line-width': 4.5,
            'line-opacity': is3D ? 0.35 : 0.48,
          },
        });
        map.addLayer({
          id: 'voyage-currents-line',
          type: 'line',
          source: CURRENTS_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'ribbon'],
          layout: {
            visibility: showCurrentsRef.current ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': currentLineColor,
            'line-width': 2.1,
            'line-dasharray': [5, 2.5],
            'line-opacity': is3D ? 0.86 : 0.78,
          },
        });
        map.addLayer({
          id: 'voyage-currents-arrows',
          type: 'line',
          source: CURRENTS_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'arrow'],
          layout: {
            visibility: showCurrentsRef.current ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': currentLineColor,
            'line-width': 2.3,
            'line-opacity': is3D ? 0.94 : 0.88,
          },
        });

        map.addSource(WIND_GRID_SOURCE_ID, {
          type: 'geojson',
          data: windGridDataRef.current,
        });
        map.addLayer({
          id: 'voyage-wind-grid-arrows',
          type: 'line',
          source: WIND_GRID_SOURCE_ID,
          layout: {
            visibility: showWindRef.current ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': windBarbColor,
            'line-width': 1.45,
            'line-opacity': prefersReducedMotionRef.current
              ? is3D
                ? 0.78
                : 0.68
              : is3D
                ? 0.44
                : 0.36,
          },
        });

        // ── Seasonal Whale Migration Corridors (thin line layer above currents/wind, strictly BELOW route tracks & markers) ──
        map.addSource(WHALE_CORRIDORS_SOURCE_ID, {
          type: 'geojson',
          data: whaleCorridorsDataRef.current,
        });
        map.addLayer({
          id: 'voyage-whale-corridors-line',
          type: 'line',
          source: WHALE_CORRIDORS_SOURCE_ID,
          filter: ['==', ['get', 'isActiveInMonth'], true],
          layout: {
            visibility: showMarineLifeRef.current ? 'visible' : 'none',
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': 2.4,
            'line-dasharray': [6, 3],
            'line-opacity': is3D ? 0.86 : 0.78,
          },
        });

        // ── Primary Route Tracks & Port/Choke Markers (on top of overlays) ──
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

        map.addSource(WEATHER_SAMPLES_SOURCE_ID, {
          type: 'geojson',
          data: weatherSamplesDataRef.current,
        });
        map.addLayer({
          id: 'voyage-weather-samples-circle',
          type: 'circle',
          source: WEATHER_SAMPLES_SOURCE_ID,
          paint: {
            'circle-radius': 4.5,
            'circle-color': '#367684',
            'circle-stroke-color': '#FAFBF4',
            'circle-stroke-width': 1.8,
            'circle-opacity': 0.92,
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

        map.addSource(CUSTOM_PINS_SOURCE_ID, {
          type: 'geojson',
          data: customPinsDataRef.current,
        });
        map.addLayer({
          id: 'voyage-custom-pins',
          type: 'circle',
          source: CUSTOM_PINS_SOURCE_ID,
          paint: {
            'circle-radius': [
              'match',
              ['get', 'pinKind'],
              'custom',
              6.5,
              5.5,
            ],
            'circle-color': [
              'match',
              ['get', 'pinKind'],
              'custom',
              '#1B576E',
              '#1B7A5E',
            ],
            'circle-stroke-color': '#FAFBF4',
            'circle-stroke-width': 2,
          },
        });

        // ── Live Boat Tracker Layers (strictly ABOVE voyage-active-line) ──
        const liveVisInit = showLiveTrackRef.current ? 'visible' : 'none';

        map.addSource(ACTUAL_TRACK_SOURCE_ID, {
          type: 'geojson',
          data: actualTrackDataRef.current,
        });
        map.addLayer({
          id: 'voyage-actual-track-halo',
          type: 'line',
          source: ACTUAL_TRACK_SOURCE_ID,
          layout: {
            visibility: liveVisInit,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#FAFBF4',
            'line-width': 7,
            'line-opacity': 0.85,
          },
        });
        map.addLayer({
          id: 'voyage-actual-track-line',
          type: 'line',
          source: ACTUAL_TRACK_SOURCE_ID,
          layout: {
            visibility: liveVisInit,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#1B7A5E',
            'line-width': 3.6,
            'line-opacity': 0.96,
          },
        });

        map.addSource(LOGBOOK_PINS_SOURCE_ID, {
          type: 'geojson',
          data: logbookPinsDataRef.current,
        });
        map.addLayer({
          id: 'voyage-logbook-pins-circle',
          type: 'circle',
          source: LOGBOOK_PINS_SOURCE_ID,
          layout: {
            visibility: liveVisInit,
          },
          paint: {
            'circle-radius': 6,
            'circle-color': '#C39F58',
            'circle-stroke-color': '#09384E',
            'circle-stroke-width': 2,
          },
        });

        map.addSource(LIVE_VESSEL_SOURCE_ID, {
          type: 'geojson',
          data: liveVesselDataRef.current,
        });
        map.addLayer({
          id: 'voyage-live-vessel-pulse',
          type: 'circle',
          source: LIVE_VESSEL_SOURCE_ID,
          layout: {
            visibility: liveVisInit,
          },
          paint: {
            'circle-radius': 13,
            'circle-color': '#D84F29',
            'circle-opacity': 0.24,
            'circle-stroke-color': '#D84F29',
            'circle-stroke-width': 1.2,
          },
        });
        map.addLayer({
          id: 'voyage-live-vessel-dot',
          type: 'circle',
          source: LIVE_VESSEL_SOURCE_ID,
          layout: {
            visibility: liveVisInit,
          },
          paint: {
            'circle-radius': 7,
            'circle-color': '#D84F29',
            'circle-stroke-color': '#FAFBF4',
            'circle-stroke-width': 2.5,
          },
        });

        const queryHigherLayers = (
          point: maplibregl.PointLike,
          candidateIds: readonly string[]
        ) => {
          const existing = candidateIds.filter((id) => Boolean(map.getLayer(id)));
          if (existing.length === 0) return [];
          return map.queryRenderedFeatures(point, { layers: existing });
        };

        // Click handlers (bypass popups while pinDropMode is active so clicks capture coordinates cleanly)
        map.on('click', 'voyage-live-vessel-dot', (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const feat = e.features?.[0];
          if (!feat || feat.geometry.type !== 'Point') return;
          const props = feat.properties as unknown as LiveVesselFeatureProperties;
          const coords = feat.geometry.coordinates as [number, number];
          const sogText =
            props.sogKts !== null && props.sogKts !== undefined
              ? `${Number(props.sogKts).toFixed(1)} kts`
              : '—';
          const xteText =
            props.xteNM !== null && props.xteNM !== undefined
              ? props.xteSide === 'on-track'
                ? 'On Track'
                : `${Number(props.xteNM).toFixed(1)} NM ${props.xteSide}`
              : '—';
          const etaLabel = props.nextPortName
            ? `Next: ${escapeXml(props.nextPortName)}`
            : 'Active Corridor';

          popupRef.current?.remove();
          const html = `
            <div class="p-3 max-w-[270px] text-[#09384E]">
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#D84F29]">S/V SUR LA MER &bull; ${escapeXml(String(props.vesselStatus || 'underway').toUpperCase())}</div>
              <div class="font-bold text-sm mt-0.5 leading-snug">${escapeXml(props.locationLabel || 'Live Vessel Position')}</div>
              <div class="mt-1.5 font-mono text-xs text-[#2D4E5E] tabular-nums">SOG ${escapeXml(sogText)} &bull; XTE ${escapeXml(xteText)}</div>
              <div class="mt-1 font-mono text-[11px] text-[#1B7A5E] font-semibold">${etaLabel}</div>
              <a href="/logbook" class="mt-2 inline-block font-mono text-[11px] font-bold text-[#1B576E] underline">Open Ship&apos;s Log &rarr;</a>
            </div>
          `;
          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '290px',
            offset: 12,
          })
            .setLngLat(coords)
            .setHTML(html)
            .addTo(map);
        });

        map.on('click', 'voyage-logbook-pins-circle', (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, ['voyage-live-vessel-dot']);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat || feat.geometry.type !== 'Point') return;
          const props =
            feat.properties as unknown as GeoPinnedDispatchFeatureProperties;
          const coords = feat.geometry.coordinates as [number, number];
          const safeHref =
            typeof props.href === 'string' && props.href.startsWith('/logbook#dispatch-')
              ? props.href
              : `/logbook#dispatch-${encodeURIComponent(String(props.id || ''))}`;

          popupRef.current?.remove();
          const html = `
            <div class="p-3 max-w-[270px] text-[#09384E]">
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">${escapeXml(props.logNumber || 'LOG')} &bull; ${escapeXml(props.source || 'Logbook')}</div>
              <div class="font-bold text-sm mt-0.5 leading-snug">${escapeXml(props.title || 'Captain Dispatch')}</div>
              <div class="mt-1 font-mono text-[10px] text-[#53717F] tabular-nums">${escapeXml(props.locationLabel || '')}</div>
              <div class="mt-1.5 text-xs text-[#2D4E5E] leading-snug">${escapeXml((props.summary || '').slice(0, 140))}</div>
              <a href="${escapeXml(safeHref)}" class="mt-2 inline-block font-mono text-[11px] font-bold text-[#D84F29] underline">Read Dispatch &rarr;</a>
            </div>
          `;
          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '290px',
            offset: 10,
          })
            .setLngLat(coords)
            .setHTML(html)
            .addTo(map);
        });

        map.on('click', 'voyage-custom-pins', (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
          ]);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat || feat.geometry.type !== 'Point') return;
          const props = feat.properties as unknown as CustomPinProperties;
          const coords = feat.geometry.coordinates as [number, number];
          const fullStop = pinStopByIdRef.current.get(props.id) ?? null;

          popupRef.current?.remove();

          // Build popup strictly via DOM nodes + textContent (safe DOM construction)
          const popupContainer = document.createElement('div');
          popupContainer.className = 'p-3 max-w-[260px] text-[#09384E] space-y-2';

          // Strict local-path validation before rendering any thumbnail
          if (
            fullStop &&
            typeof fullStop.imageUrl === 'string' &&
            fullStop.imageUrl.startsWith('/images/') &&
            !fullStop.imageUrl.includes('..') &&
            !fullStop.imageUrl.includes('\\') &&
            fullStop.photoFallback !== '3D_COVE_FALLBACK'
          ) {
            const imgWrap = document.createElement('div');
            imgWrap.className =
              'overflow-hidden rounded-lg border border-[#D4D7C5] bg-[#09384E] aspect-[16/10]';
            const imgEl = document.createElement('img');
            imgEl.src = fullStop.imageUrl;
            imgEl.alt = fullStop.imageAlt || fullStop.name;
            imgEl.loading = 'lazy';
            imgEl.decoding = 'async';
            imgEl.className = 'h-full w-full object-cover';
            imgWrap.appendChild(imgEl);
            popupContainer.appendChild(imgWrap);
          }

          const kicker = document.createElement('div');
          kicker.className =
            'font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#145F49] tabular-nums';
          kicker.textContent = `${props.subtitle} · ${props.coordsLabel}`;
          popupContainer.appendChild(kicker);

          const titleEl = document.createElement('div');
          titleEl.className = 'font-bold text-sm leading-snug text-[#09384E]';
          titleEl.textContent = fullStop?.name || props.name;
          popupContainer.appendChild(titleEl);

          if (fullStop) {
            const profile = inferAnchorageProfile(fullStop);
            const depthVal = fullStop.controllingDepthMlwFt ?? fullStop.depthFt;
            const bottomText = extractBottomLabel(
              fullStop.holding,
              fullStop.bottomType
            );
            const metaParts: string[] = [];
            if (depthVal !== undefined) metaParts.push(`${depthVal} ft MLW`);
            if (profile !== 'offshore-waypoint') metaParts.push(bottomText);
            if (metaParts.length > 0) {
              const metaLine = document.createElement('div');
              metaLine.className =
                'font-mono text-[10px] text-[#53717F] tabular-nums';
              metaLine.textContent = metaParts.join(' · ');
              popupContainer.appendChild(metaLine);
            }

            if (profile !== 'offshore-waypoint') {
              const fit = evaluateAnchorageSuitability(fullStop);
              const fitBadge = document.createElement('div');
              const toneClass =
                fit.tone === 'coral'
                  ? 'border-[#D84F29]/45 bg-[#D84F29]/10 text-[#BD3F1D]'
                  : fit.tone === 'brass'
                    ? 'border-[#8C6B2C]/45 bg-[#C39F58]/20 text-[#6E521F]'
                    : fit.tone === 'pelagic'
                      ? 'border-[#1B576E]/40 bg-[#E3F0F0] text-[#09384E]'
                      : 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#145F49]';
              fitBadge.className = `inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${toneClass}`;
              fitBadge.textContent = fit.label;
              popupContainer.appendChild(fitBadge);
            }

            if (onInspectStopRef.current) {
              const inspectBtn = document.createElement('button');
              inspectBtn.type = 'button';
              inspectBtn.className =
                'mt-1 inline-flex min-h-[44px] sm:min-h-[36px] w-full items-center justify-center rounded-full bg-[#09384E] hover:bg-[#1B576E] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2';
              inspectBtn.textContent = 'Inspect Anchorage';
              inspectBtn.addEventListener('click', () => {
                popupRef.current?.remove();
                onInspectStopRef.current?.(fullStop);
              });
              popupContainer.appendChild(inspectBtn);
            }
          }

          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '280px',
            offset: 10,
          })
            .setLngLat(coords)
            .setDOMContent(popupContainer)
            .addTo(map);
        });

        map.on('click', 'voyage-weather-samples-circle', (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
            'voyage-markers-circle',
            'voyage-custom-pins',
          ]);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat || feat.geometry.type !== 'Point') return;
          const props = feat.properties as unknown as WeatherSampleFeatureProperties;
          const coords = feat.geometry.coordinates as [number, number];
          const bearingVal = Math.round(Number(props.bearingDeg || 0));

          popupRef.current?.remove();
          const html = `
            <div class="p-3 max-w-[260px] text-[#09384E]">
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#367684]">${escapeXml(props.modeLabel)} &bull; ${escapeXml(props.coordsLabel)}</div>
              <div class="font-bold text-sm mt-0.5 leading-snug">${escapeXml(props.label)}</div>
              <div class="mt-1 font-mono text-xs text-[#2D4E5E] tabular-nums">Course ${String(bearingVal).padStart(3, '0')}&deg;T</div>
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

        map.on('click', 'voyage-active-line', (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const markerHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
            'voyage-markers-circle',
            'voyage-custom-pins',
            'voyage-weather-samples-circle',
          ]);
          if (markerHits.length > 0) return;

          const feat = e.features?.[0];
          const legIdx = feat?.properties?.legIndex;
          if (typeof legIdx === 'number') {
            onSelectLegRef.current?.(legIdx);
          }
        });

        map.on('click', 'voyage-markers-circle', (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
          ]);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat || feat.geometry.type !== 'Point') return;
          const props = feat.properties as unknown as MapMarkerProperties;
          const coords = feat.geometry.coordinates as [number, number];

          popupRef.current?.remove();
          const html = `
            <div class="p-3 max-w-[260px] text-[#09384E]">
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">${escapeXml(props.kind)} &bull; ${escapeXml(props.coordsLabel)}</div>
              <div class="font-bold text-sm mt-0.5 leading-snug">${escapeXml(props.title)}</div>
              <div class="mt-1.5 text-xs text-[#2D4E5E] font-mono tabular-nums">${escapeXml(props.depthNote)}</div>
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

        const handleCurrentClick = (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
            'voyage-custom-pins',
            'voyage-markers-circle',
            'voyage-weather-samples-circle',
            'voyage-active-line',
            'voyage-whale-corridors-line',
          ]);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat) return;
          const props = feat.properties as unknown as CurrentArrowFeatureProperties;
          const speedVal = Number(props.speedKts);
          const speedLabel = Number.isFinite(speedVal)
            ? `${speedVal.toFixed(1)} kts`
            : 'Variable';

          popupRef.current?.remove();
          const html = `
            <div class="p-3 max-w-[250px] text-[#09384E]">
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">OCEAN CURRENT &bull; ${escapeXml(props.directionLabel || 'FLOW')}</div>
              <div class="font-bold text-sm mt-0.5 leading-snug">${escapeXml(props.name || 'Ocean Current')}</div>
              <div class="mt-1.5 font-mono text-xs text-[#1B576E] font-semibold tabular-nums">Mean Drift: ${escapeXml(speedLabel)} (${escapeXml(props.directionLabel || 'Set')})</div>
            </div>
          `;
          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '270px',
            offset: 8,
          })
            .setLngLat(e.lngLat)
            .setHTML(html)
            .addTo(map);
        };

        map.on('click', 'voyage-currents-line', handleCurrentClick);
        map.on('click', 'voyage-currents-arrows', handleCurrentClick);

        map.on('click', 'voyage-seasonal-gate-line', (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
            'voyage-custom-pins',
            'voyage-markers-circle',
            'voyage-weather-samples-circle',
            'voyage-active-line',
            'voyage-whale-corridors-line',
            'voyage-currents-line',
            'voyage-currents-arrows',
          ]);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat) return;
          const props = feat.properties as unknown as SeasonalGateFeatureProperties;
          const badgeTone =
            props.verdict === 'BLOCKED' ? 'text-[#D84F29]' : 'text-[#8C6B2C]';

          popupRef.current?.remove();
          const html = `
            <div class="p-3 max-w-[270px] text-[#09384E]">
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${badgeTone}">SEASONAL GATE &bull; ${escapeXml(props.verdict || 'CAUTION')}</div>
              <div class="font-bold text-sm mt-0.5 leading-snug">${escapeXml(props.name || 'Corridor Gate')}</div>
              <div class="mt-1.5 text-xs text-[#2D4E5E] leading-snug">${escapeXml(props.gateSummary || '')}</div>
            </div>
          `;
          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '290px',
            offset: 8,
          })
            .setLngLat(e.lngLat)
            .setHTML(html)
            .addTo(map);
        });

        const handleWhaleCorridorClick = (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
            'voyage-custom-pins',
            'voyage-markers-circle',
            'voyage-weather-samples-circle',
            'voyage-active-line',
          ]);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat) return;
          const props =
            feat.properties as unknown as SeasonalWhaleCorridorFeatureProperties;

          popupRef.current?.remove();
          const container = document.createElement('div');
          container.className = 'p-3 max-w-[270px] text-[#09384E] space-y-1.5';

          const kicker = document.createElement('div');
          kicker.className =
            'font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#0E7490]';
          kicker.textContent = `WHALE MIGRATION CORRIDOR · ${props.season || 'SEASONAL'}`;
          container.appendChild(kicker);

          const titleEl = document.createElement('div');
          titleEl.className = 'font-bold text-sm leading-snug text-[#09384E]';
          titleEl.textContent = props.name || 'Whale Migration Corridor';
          container.appendChild(titleEl);

          if (props.speciesNames) {
            const speciesEl = document.createElement('div');
            speciesEl.className =
              'font-mono text-[11px] font-semibold text-[#1B576E]';
            speciesEl.textContent = `Species: ${props.speciesNames}`;
            container.appendChild(speciesEl);
          }

          if (props.description) {
            const descEl = document.createElement('div');
            descEl.className = 'text-xs text-[#2D4E5E] leading-snug';
            descEl.textContent = props.description;
            container.appendChild(descEl);
          }

          const safeWhalesHref =
            typeof props.whalesHref === 'string' &&
            props.whalesHref.startsWith('/') &&
            !props.whalesHref.startsWith('//')
              ? props.whalesHref
              : '/whales';
          const linkEl = document.createElement('a');
          linkEl.href = safeWhalesHref;
          linkEl.className =
            'mt-1 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#1B576E] underline hover:text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]';
          linkEl.textContent = 'Open Whale Atlas';
          container.appendChild(linkEl);

          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '290px',
            offset: 8,
          })
            .setLngLat(e.lngLat)
            .setDOMContent(container)
            .addTo(map);
        };

        map.on('click', 'voyage-whale-corridors-line', handleWhaleCorridorClick);

        const handleMarineAdvisoryClick = (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
            'voyage-custom-pins',
            'voyage-markers-circle',
            'voyage-weather-samples-circle',
            'voyage-active-line',
            'voyage-whale-corridors-line',
            'voyage-currents-line',
            'voyage-currents-arrows',
            'voyage-seasonal-gate-line',
          ]);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat) return;
          const props =
            feat.properties as unknown as MarineAdvisoryZoneFeatureProperties;
          const isOrca = props.zoneKind === 'iberian-orca';
          const isMandatory =
            props.isMandatoryForVessel === true ||
            String(props.isMandatoryForVessel) === 'true';

          popupRef.current?.remove();
          const container = document.createElement('div');
          container.className = 'p-3 max-w-[285px] text-[#09384E] space-y-1.5';

          const kicker = document.createElement('div');
          kicker.className = `font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
            isOrca || isMandatory ? 'text-[#D84F29]' : 'text-[#0E7490]'
          }`;
          kicker.textContent = isOrca
            ? `IBERIAN ORCA ADVISORY · ${props.activeState === 'active' ? 'PEAK' : 'SHOULDER'}`
            : `NARW 10-KT SLOW ZONE · ${isMandatory ? 'MANDATORY' : 'VOLUNTARY'}`;
          container.appendChild(kicker);

          const titleEl = document.createElement('div');
          titleEl.className = 'font-bold text-sm leading-snug text-[#09384E]';
          titleEl.textContent = props.name || 'Marine Advisory Zone';
          container.appendChild(titleEl);

          const windowEl = document.createElement('div');
          windowEl.className =
            'font-mono text-[10px] font-semibold text-[#53717F] tabular-nums';
          windowEl.textContent = `${props.authority || 'Maritime Authority'} · ${props.activeWindowLabel || 'Seasonal'}`;
          container.appendChild(windowEl);

          if (props.applicabilityNote) {
            const appEl = document.createElement('div');
            appEl.className = `text-xs font-semibold leading-snug ${
              isMandatory || (isOrca && props.activeState === 'active')
                ? 'text-[#BD3F1D]'
                : 'text-[#1B576E]'
            }`;
            appEl.textContent = props.applicabilityNote;
            container.appendChild(appEl);
          }

          if (props.guidance) {
            const guideEl = document.createElement('div');
            guideEl.className = 'text-xs text-[#2D4E5E] leading-snug';
            guideEl.textContent = props.guidance;
            container.appendChild(guideEl);
          }

          const linksRow = document.createElement('div');
          linksRow.className = 'pt-1 flex flex-wrap items-center gap-3';

          const safeWhalesHref =
            typeof props.whalesHref === 'string' &&
            props.whalesHref.startsWith('/') &&
            !props.whalesHref.startsWith('//')
              ? props.whalesHref
              : '/whales';
          const whalesLink = document.createElement('a');
          whalesLink.href = safeWhalesHref;
          whalesLink.className =
            'font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#1B576E] underline hover:text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]';
          whalesLink.textContent = 'Whale Atlas';
          linksRow.appendChild(whalesLink);

          if (
            typeof props.playbookHref === 'string' &&
            props.playbookHref.startsWith('/') &&
            !props.playbookHref.startsWith('//')
          ) {
            const playbookLink = document.createElement('a');
            playbookLink.href = props.playbookHref;
            playbookLink.className =
              'font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#D84F29] underline hover:text-[#BD3F1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]';
            playbookLink.textContent = 'Iberian Orca Playbook';
            linksRow.appendChild(playbookLink);
          }

          container.appendChild(linksRow);

          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '300px',
            offset: 8,
          })
            .setLngLat(e.lngLat)
            .setDOMContent(container)
            .addTo(map);
        };

        map.on('click', 'voyage-marine-advisory-fill', handleMarineAdvisoryClick);
        map.on('click', 'voyage-marine-advisory-outline', handleMarineAdvisoryClick);

        const handleHazardClick = (e: maplibregl.MapLayerMouseEvent) => {
          if (pinDropModeRef.current) return;
          const higherHits = queryHigherLayers(e.point, [
            'voyage-live-vessel-dot',
            'voyage-logbook-pins-circle',
            'voyage-custom-pins',
            'voyage-markers-circle',
            'voyage-weather-samples-circle',
            'voyage-active-line',
            'voyage-whale-corridors-line',
            'voyage-marine-advisory-outline',
            'voyage-marine-advisory-fill',
            'voyage-currents-line',
            'voyage-currents-arrows',
            'voyage-seasonal-gate-line',
          ]);
          if (higherHits.length > 0) return;

          const feat = e.features?.[0];
          if (!feat) return;
          const props = feat.properties as unknown as SeasonalHazardFeatureProperties;
          const heatPct = Math.round(Number(props.heat || 0) * 100);
          const tone =
            props.severity === 'high'
              ? 'text-[#D84F29]'
              : props.severity === 'moderate'
                ? 'text-[#8C6B2C]'
                : 'text-[#1B7A5E]';

          popupRef.current?.remove();
          const html = `
            <div class="p-3 max-w-[265px] text-[#09384E]">
              <div class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">SEASONAL HAZARD &bull; ${escapeXml(formatBasinDisplayName(props.basin || ''))}</div>
              <div class="font-bold text-sm mt-0.5 leading-snug">${escapeXml(props.cleanLabel || props.name || 'Hazard Zone')}</div>
              <div class="mt-1.5 font-mono text-xs font-bold tabular-nums ${tone}">${escapeXml(props.statusLabel || 'Seasonal Window')} (${heatPct}% index)</div>
            </div>
          `;
          popupRef.current = new maplibregl.Popup({
            className: 'chartroom-map-popup',
            maxWidth: '285px',
            offset: 8,
          })
            .setLngLat(e.lngLat)
            .setHTML(html)
            .addTo(map);
        };

        map.on('click', 'voyage-hazard-fill', handleHazardClick);
        map.on('click', 'voyage-hazard-outline', handleHazardClick);

        const interactiveLayers = [
          'voyage-live-vessel-dot',
          'voyage-logbook-pins-circle',
          'voyage-custom-pins',
          'voyage-markers-circle',
          'voyage-weather-samples-circle',
          'voyage-active-line',
          'voyage-whale-corridors-line',
          'voyage-currents-line',
          'voyage-currents-arrows',
          'voyage-seasonal-gate-line',
          'voyage-marine-advisory-outline',
          'voyage-marine-advisory-fill',
        ];
        for (const layerId of interactiveLayers) {
          map.on('mouseenter', layerId, () => {
            if (!pinDropModeRef.current) {
              map.getCanvas().style.cursor = 'pointer';
            }
          });
          map.on('mouseleave', layerId, () => {
            map.getCanvas().style.cursor = pinDropModeRef.current
              ? 'crosshair'
              : '';
          });
        }

        // Fit to active scenario bounds once on mount
        const b = boundsRef.current;
        lastFitBoundsKeyRef.current = boundsKeyRef.current;
        map.fitBounds(
          [
            [b.lonMin, b.latMin],
            [b.lonMax, b.latMax],
          ],
          { padding: 48, duration: 0, maxZoom: 7.5 }
        );

        if (cancelled) return;
        setMapInstance(map);
        setMapLoaded(true);
      } catch {
        if (cancelled) return;
        setWebglAvailable(false);
      }
    });

    return () => {
      cancelled = true;
      setMapLoaded(false);
      setMapInstance(null);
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

  // Effect 2: Synchronize route tracks, markers & bounds when scenario, candidates, or vessel change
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

      if (lastFitBoundsKeyRef.current !== boundsKey) {
        lastFitBoundsKeyRef.current = boundsKey;
        map.fitBounds(
          [
            [bounds.lonMin, bounds.latMin],
            [bounds.lonMax, bounds.latMax],
          ],
          { padding: 48, duration: 600, maxZoom: 7.5 }
        );
      }
    } catch {
      // Non-fatal update error
    }
  }, [
    activeTrackData,
    comparisonTracksData,
    blockedCorridorsData,
    markersData,
    bounds,
    boundsKey,
    mapLoaded,
  ]);

  // Effect 3 (ISOLATED): Sync climatology overlay GeoJSON & layer visibility WITHOUT calling map.fitBounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    try {
      const hazardsSrc = map.getSource(HAZARDS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      hazardsSrc?.setData(hazardsData);

      const gatesSrc = map.getSource(SEASONAL_GATES_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      gatesSrc?.setData(seasonalGatesData);

      const currentsSrc = map.getSource(CURRENTS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      currentsSrc?.setData(currentsData);

      const windSrc = map.getSource(WIND_GRID_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      windSrc?.setData(windGridData);

      const marineZonesSrc = map.getSource(MARINE_ADVISORY_ZONES_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      marineZonesSrc?.setData(marineAdvisoryZonesData);

      const whaleCorridorsSrc = map.getSource(WHALE_CORRIDORS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      whaleCorridorsSrc?.setData(whaleCorridorsData);

      const hazardVis = showHazards ? 'visible' : 'none';
      const currentVis = showCurrents ? 'visible' : 'none';
      const windVis = showWind ? 'visible' : 'none';
      const marineVis = showMarineLife ? 'visible' : 'none';

      if (map.getLayer('voyage-hazard-fill')) {
        map.setLayoutProperty('voyage-hazard-fill', 'visibility', hazardVis);
      }
      if (map.getLayer('voyage-hazard-outline')) {
        map.setLayoutProperty('voyage-hazard-outline', 'visibility', hazardVis);
      }
      if (map.getLayer('voyage-seasonal-gate-line')) {
        map.setLayoutProperty('voyage-seasonal-gate-line', 'visibility', hazardVis);
      }
      if (map.getLayer('voyage-currents-glow')) {
        map.setLayoutProperty('voyage-currents-glow', 'visibility', currentVis);
      }
      if (map.getLayer('voyage-currents-line')) {
        map.setLayoutProperty('voyage-currents-line', 'visibility', currentVis);
      }
      if (map.getLayer('voyage-currents-arrows')) {
        map.setLayoutProperty('voyage-currents-arrows', 'visibility', currentVis);
      }
      if (map.getLayer('voyage-wind-grid-arrows')) {
        map.setLayoutProperty('voyage-wind-grid-arrows', 'visibility', windVis);
        const is3D = mapMode === '3d-globe';
        map.setPaintProperty(
          'voyage-wind-grid-arrows',
          'line-opacity',
          prefersReducedMotion ? (is3D ? 0.78 : 0.68) : is3D ? 0.44 : 0.36
        );
      }
      if (map.getLayer('voyage-marine-advisory-fill')) {
        map.setLayoutProperty('voyage-marine-advisory-fill', 'visibility', marineVis);
      }
      if (map.getLayer('voyage-marine-advisory-outline')) {
        map.setLayoutProperty('voyage-marine-advisory-outline', 'visibility', marineVis);
      }
      if (map.getLayer('voyage-whale-corridors-line')) {
        map.setLayoutProperty('voyage-whale-corridors-line', 'visibility', marineVis);
      }
    } catch {
      // Non-fatal overlay update error
    }
  }, [
    effectiveMonth,
    vessel,
    showWind,
    showCurrents,
    showHazards,
    showMarineLife,
    mapMode,
    mapLoaded,
    activeScenario,
    hazardsData,
    seasonalGatesData,
    currentsData,
    windGridData,
    marineAdvisoryZonesData,
    whaleCorridorsData,
    prefersReducedMotion,
  ]);

  // Effect 4 (ISOLATED): Sync custom crew pins & selected intermediate stops WITHOUT touching fitBounds or overlays
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    try {
      const pinsSrc = map.getSource(CUSTOM_PINS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      pinsSrc?.setData(customPinsData);
    } catch {
      // Non-fatal custom pin sync error
    }
  }, [customPinsData, mapLoaded]);

  // Effect 4B (ISOLATED): Sync live 7-day weather sample waypoints WITHOUT touching fitBounds or existing overlays
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    try {
      const weatherSrc = map.getSource(WEATHER_SAMPLES_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      weatherSrc?.setData(weatherSamplesData);
    } catch {
      // Non-fatal weather sample marker sync error
    }
  }, [weatherSamplesData, mapLoaded]);

  // Effect 4C (ISOLATED): Sync Live Boat Tracker actual GPS track, logbook pins, and vessel beacon
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    try {
      const actualSrc = map.getSource(ACTUAL_TRACK_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      actualSrc?.setData(actualTrackData);

      const pinsSrc = map.getSource(LOGBOOK_PINS_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      pinsSrc?.setData(logbookPinsData);

      const vesselSrc = map.getSource(LIVE_VESSEL_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      vesselSrc?.setData(liveVesselData);

      const liveVis = showLiveTrack ? 'visible' : 'none';
      const trackerLayerIds = [
        'voyage-actual-track-halo',
        'voyage-actual-track-line',
        'voyage-logbook-pins-circle',
        'voyage-live-vessel-pulse',
        'voyage-live-vessel-dot',
      ];
      for (const layerId of trackerLayerIds) {
        if (map.getLayer(layerId)) {
          map.setLayoutProperty(layerId, 'visibility', liveVis);
        }
      }
    } catch {
      // Non-fatal tracker overlay sync error
    }
  }, [actualTrackData, logbookPinsData, liveVesselData, showLiveTrack, mapLoaded]);

  // Effect 5 (ISOLATED): Pin-drop crosshair cursor & coordinate capture while pinDropMode is active
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const canvas = map.getCanvas();
    if (!pinDropMode) {
      canvas.style.cursor = '';
      return;
    }

    canvas.style.cursor = 'crosshair';
    const handlePinDropClick = (e: maplibregl.MapMouseEvent) => {
      if (!pinDropModeRef.current) return;
      const lat = Number(e.lngLat.lat.toFixed(5));
      const lon = Number(e.lngLat.lng.toFixed(5));
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        onMapClickPinRef.current?.(lat, lon);
      }
    };

    map.on('click', handlePinDropClick);
    return () => {
      try {
        map.off('click', handlePinDropClick);
        canvas.style.cursor = '';
      } catch {
        // Ignore teardown errors
      }
    };
  }, [pinDropMode, mapLoaded]);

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

  const handleShiftDeparture = () => {
    if (!onApplyStartMonth) return;
    const baseIso = startDateIso || activeScenario.defaultStartDateIso;
    const nextIso = buildShiftedIsoDate(baseIso, effectiveMonth);
    onApplyStartMonth(nextIso);
    updatePreviewMonth(null);
    setIsPlaying(false);
  };

  // Static SVG projection helper for graceful non-WebGL fallback
  const svgFallbackProjection = useMemo(() => {
    const width = 960;
    const height = 460;
    const lonSpan = Math.max(5, bounds.lonMax - bounds.lonMin);
    const latSpan = Math.max(4, bounds.latMax - bounds.latMin);

    const project = (lon: number, lat: number): [number, number] => {
      const projectedLon = unwrapLonForBounds(lon, bounds);
      const x = 40 + ((projectedLon - bounds.lonMin) / lonSpan) * (width - 80);
      const y = height - 40 - ((lat - bounds.latMin) / latSpan) * (height - 80);
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    };

    const buildLinePathD = (
      segments: readonly (readonly number[][])[]
    ): string => {
      const maxJumpX = width * 0.5;
      const subpaths: [number, number][][] = [];

      for (const seg of segments) {
        if (seg.length < 2) continue;
        let current: [number, number][] = [];
        let prevX: number | null = null;

        for (const pt of seg) {
          const [x, y] = project(pt[0], pt[1]);
          if (prevX !== null && Math.abs(x - prevX) > maxJumpX) {
            if (current.length >= 2) {
              subpaths.push(current);
            }
            current = [[x, y]];
          } else {
            current.push([x, y]);
          }
          prevX = x;
        }

        if (current.length >= 2) {
          subpaths.push(current);
        }
      }

      const visibleCommands: string[] = [];
      for (const sub of subpaths) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const [x, y] of sub) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        if (maxX < 0 || minX > width || maxY < 0 || minY > height) {
          continue;
        }
        visibleCommands.push(
          sub.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x},${y}`).join(' ')
        );
      }

      return visibleCommands.join(' ');
    };

    const projectPolygonPoints = (ring: readonly number[][]): string | null => {
      if (ring.length < 3) return null;
      const maxJumpX = width * 0.5;
      const projected: [number, number][] = ring.map((pt) =>
        project(pt[0], pt[1])
      );

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (let i = 0; i < projected.length; i++) {
        const [x, y] = projected[i];
        const [nx] = projected[(i + 1) % projected.length];
        if (Math.abs(nx - x) > maxJumpX) {
          return null;
        }
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }

      if (maxX < 0 || minX > width || maxY < 0 || minY > height) {
        return null;
      }

      return projected.map(([x, y]) => `${x},${y}`).join(' ');
    };

    return { width, height, project, buildLinePathD, projectPolygonPoints };
  }, [bounds]);

  const windStreamlineColor =
    mapMode === '3d-globe'
      ? 'rgba(242, 250, 252, 0.72)'
      : 'rgba(9, 56, 78, 0.55)';

  const activeOverlayCount =
    (showWind ? 1 : 0) +
    (showCurrents ? 1 : 0) +
    (showHazards ? 1 : 0) +
    (showMarineLife ? 1 : 0) +
    (showBlocked ? 1 : 0) +
    (showLiveTrack ? 1 : 0);

  const renderOverlayToggleButtons = (compactDesktop: boolean) => {
    const sizeClass = compactDesktop
      ? 'min-h-[36px] px-2.5 py-1 text-[11px]'
      : 'min-h-[44px] px-3 py-2 text-[11px]';

    return (
      <>
        <button
          type="button"
          aria-pressed={showWind}
          onClick={() => setShowWind((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${sizeClass} ${
            showWind
              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:bg-[#E3F0F0]'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-[#CBE3E6] shrink-0" aria-hidden="true" />
          <Wind className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Wind</span>
        </button>

        <button
          type="button"
          aria-pressed={showCurrents}
          onClick={() => setShowCurrents((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${sizeClass} ${
            showCurrents
              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:bg-[#E3F0F0]'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-[#367684] shrink-0" aria-hidden="true" />
          <Waves className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Currents</span>
        </button>

        <button
          type="button"
          aria-pressed={showHazards}
          onClick={() => setShowHazards((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${sizeClass} ${
            showHazards
              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:bg-[#E3F0F0]'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-[#C39F58] shrink-0" aria-hidden="true" />
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Hazards</span>
        </button>

        <button
          type="button"
          data-testid="voyages-marine-life-toggle"
          aria-pressed={showMarineLife}
          onClick={() => setShowMarineLife((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${sizeClass} ${
            showMarineLife
              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:bg-[#E3F0F0]'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-[#0E7490] shrink-0" aria-hidden="true" />
          <Fish className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Marine Life</span>
        </button>

        <button
          type="button"
          aria-pressed={showBlocked}
          onClick={() => setShowBlocked((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${sizeClass} ${
            showBlocked
              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:bg-[#E3F0F0]'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-[#D84F29] shrink-0" aria-hidden="true" />
          <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{showBlocked ? 'Blocked On' : 'Blocked Off'}</span>
        </button>

        <button
          type="button"
          data-testid="voyages-live-track-toggle"
          aria-pressed={showLiveTrack}
          onClick={() => setShowLiveTrackOverride(!showLiveTrack)}
          className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${sizeClass} ${
            showLiveTrack
              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:bg-[#E3F0F0]'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-[#1B7A5E] shrink-0" aria-hidden="true" />
          <Satellite className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Live Track</span>
        </button>

        {webglAvailable && (
          <button
            type="button"
            onClick={handleResetView}
            className={`inline-flex items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] font-mono font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${sizeClass}`}
            title="Re-fit corridor bounds"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#1B576E] shrink-0" aria-hidden="true" />
            <span>Fit Route</span>
          </button>
        )}
      </>
    );
  };

  return (
    <section
      aria-label="Interactive Voyage Corridor Map"
      className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden"
    >
      {/* Map Header Bar with Brushed-Brass 3D Globe / 2D Nautical Chart Switcher & Overlay Toggles */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#D4D7C5] bg-[#F2F4E7] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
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
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  mapMode === '3d-globe'
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'text-[#09384E] hover:bg-[#E3F0F0]'
                }`}
              >
                <Globe2 className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
                <span>3D Globe</span>
              </button>
              <button
                type="button"
                aria-pressed={mapMode === '2d-nautical'}
                onClick={() => setMapMode('2d-nautical')}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  mapMode === '2d-nautical'
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'text-[#09384E] hover:bg-[#E3F0F0]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
                <span>2D Chart</span>
              </button>
            </div>

            {/* Mobile Collapsible Layers Button (<640px) */}
            <button
              type="button"
              aria-expanded={mobileLayersOpen}
              aria-controls={mobileLayersTrayId}
              onClick={() => setMobileLayersOpen((prev) => !prev)}
              className="sm:hidden inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] tabular-nums"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#1B576E] shrink-0" aria-hidden="true" />
              <span>Layers ({activeOverlayCount})</span>
            </button>
          </div>
        </div>

        {/* Desktop Inline Layer Control Row */}
        <div
          role="group"
          aria-label="Chart meteorological and oceanographic layers"
          className="hidden sm:flex flex-wrap items-center gap-2 pt-0.5"
        >
          {renderOverlayToggleButtons(true)}
        </div>

        {/* Mobile Collapsible Layer Drawer */}
        {mobileLayersOpen && (
          <div
            id={mobileLayersTrayId}
            role="group"
            aria-label="Chart meteorological and oceanographic layers"
            className="sm:hidden flex flex-wrap items-center gap-2 pt-2 border-t border-[#D4D7C5]"
          >
            {renderOverlayToggleButtons(false)}
          </div>
        )}
      </div>

      {/* Interactive Map Canvas OR Static SVG Hydrographic Fallback */}
      <div className="relative h-[380px] sm:h-[420px] lg:h-[clamp(420px,calc(100dvh-250px),540px)] w-full bg-[#E3F0F0]">
        {pinDropMode && (
          <div
            role="status"
            aria-live="polite"
            className="absolute top-3 left-1/2 -translate-x-1/2 z-20 rounded-full border border-[#D84F29] bg-[#09384E]/95 px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4] shadow-md pointer-events-none"
          >
            Pin-Drop Mode Active &bull; Click Chart to Capture Coordinates
          </div>
        )}
        {webglAvailable ? (
          <>
            <div
              ref={containerRef}
              className="h-full w-full"
              aria-label="MapLibre nautical corridor map"
            />
            <WindOverlayCanvas
              map={mapLoaded ? mapInstance : null}
              visible={showWind && mapLoaded && !prefersReducedMotion}
              monthNum={effectiveMonth}
              bounds={bounds}
              strokeColor={windStreamlineColor}
              isGlobeProjection={mapMode === '3d-globe'}
            />
          </>
        ) : (
          <div className="relative h-full w-full bg-[#E3F0F0] chart-grid-bg flex flex-col justify-between p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-[#8C6B2C] shrink-0" aria-hidden="true" />
                <span>Hydrographic Schematic View (Static SVG Fallback)</span>
              </span>
              <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                {climatologyBrief.monthShort} {routeDerivedYear} &bull; Lat {bounds.latMin.toFixed(1)}°..{bounds.latMax.toFixed(1)}° &bull; Lon {normalizeLon180(bounds.lonMin).toFixed(1)}°..{normalizeLon180(bounds.lonMax).toFixed(1)}°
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

              {/* SVG Fallback: Seasonal Hazard Polygons */}
              {showHazards &&
                hazardsData.features
                  .filter((f) => f.properties.isDangerous)
                  .map((feat, idx) => {
                    const ring = feat.geometry.coordinates[0] ?? [];
                    const pointsAttr = svgFallbackProjection.projectPolygonPoints(ring);
                    if (!pointsAttr) return null;
                    const strokeColor =
                      feat.properties.category === 'ice'
                        ? '#1B576E'
                        : feat.properties.category === 'gale'
                          ? '#8C6B2C'
                          : '#D84F29';
                    return (
                      <polygon
                        key={`haz-${idx}`}
                        points={pointsAttr}
                        fill={strokeColor}
                        fillOpacity={feat.properties.severity === 'high' ? 0.18 : 0.11}
                        stroke={strokeColor}
                        strokeWidth="1.2"
                        strokeDasharray="4 3"
                        strokeOpacity="0.65"
                      />
                    );
                  })}

              {/* SVG Fallback: Marine Life & Advisories Polygons (NARW Slow Zones & Iberian Orca Zones) */}
              {showMarineLife &&
                marineAdvisoryZonesData.features
                  .filter((f) => f.properties.activeState !== 'inactive')
                  .map((feat) => {
                    const ring = feat.geometry.coordinates[0] ?? [];
                    const pointsAttr = svgFallbackProjection.projectPolygonPoints(ring);
                    if (!pointsAttr) return null;
                    const strokeColor =
                      feat.properties.zoneKind === 'iberian-orca'
                        ? feat.properties.activeState === 'active'
                          ? '#D84F29'
                          : '#B08B4B'
                        : feat.properties.isMandatoryForVessel
                          ? '#D84F29'
                          : '#0E7490';
                    return (
                      <polygon
                        key={`mar-zone-${feat.properties.id}`}
                        points={pointsAttr}
                        fill={strokeColor}
                        fillOpacity={feat.properties.activeState === 'active' ? 0.2 : 0.1}
                        stroke={strokeColor}
                        strokeWidth="1.4"
                        strokeDasharray="4 2"
                        strokeOpacity="0.8"
                      />
                    );
                  })}

              {/* SVG Fallback: Seasonal Gate Corridors (BLOCKED / CAUTION) */}
              {showHazards &&
                seasonalGatesData.features
                  .filter((f) => f.properties.verdict !== 'PASS')
                  .map((feat, idx) => {
                    const segments =
                      feat.geometry.type === 'LineString'
                        ? [feat.geometry.coordinates]
                        : feat.geometry.coordinates;
                    const d = svgFallbackProjection.buildLinePathD(segments);
                    if (!d) return null;
                    return (
                      <path
                        key={`gate-${idx}`}
                        d={d}
                        fill="none"
                        stroke={feat.properties.verdict === 'BLOCKED' ? '#D84F29' : '#C39F58'}
                        strokeWidth="3.5"
                        strokeDasharray="3 3"
                        opacity="0.75"
                      />
                    );
                  })}

              {/* SVG Fallback: Ocean & River Currents + Chevrons */}
              {showCurrents &&
                currentsData.features.map((feat, idx) => {
                  const segments =
                    feat.geometry.type === 'LineString'
                      ? [feat.geometry.coordinates]
                      : feat.geometry.coordinates;
                  const d = svgFallbackProjection.buildLinePathD(segments);
                  if (!d) return null;
                  const isArrow = feat.properties.kind === 'arrow';
                  return (
                    <path
                      key={`cur-${idx}`}
                      d={d}
                      fill="none"
                      stroke="#1B576E"
                      strokeWidth={isArrow ? '1.8' : '1.5'}
                      strokeDasharray={isArrow ? undefined : '5 3'}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={isArrow ? '0.8' : '0.55'}
                    />
                  );
                })}

              {/* SVG Fallback: Geographic Wind Vector Grid */}
              {showWind &&
                windGridData.features.map((feat, idx) => {
                  const coords = feat.geometry.coordinates;
                  if (coords.length < 2) return null;
                  const d = coords
                    .map((pt, i) => {
                      const [x, y] = svgFallbackProjection.project(pt[0], pt[1]);
                      return `${i === 0 ? 'M' : 'L'}${x},${y}`;
                    })
                    .join(' ');
                  return (
                    <path
                      key={`wnd-${idx}`}
                      d={d}
                      fill="none"
                      stroke="#09384E"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.45"
                    />
                  );
                })}

              {/* SVG Fallback: Seasonal Whale Migration Corridors */}
              {showMarineLife &&
                whaleCorridorsData.features
                  .filter((f) => f.properties.isActiveInMonth)
                  .map((feat) => {
                    const segments =
                      feat.geometry.type === 'LineString'
                        ? [feat.geometry.coordinates]
                        : feat.geometry.coordinates;
                    const d = svgFallbackProjection.buildLinePathD(segments);
                    if (!d) return null;
                    return (
                      <path
                        key={`whale-cor-${feat.properties.id}`}
                        d={d}
                        fill="none"
                        stroke={feat.properties.color || '#0E7490'}
                        strokeWidth="2.2"
                        strokeDasharray="6 3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity="0.78"
                      />
                    );
                  })}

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
                    className="cursor-pointer focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1B576E]"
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

              {/* SVG Fallback: Selected Intermediate & Crew Custom Pins */}
              {customPinsData.features.map((feat) => {
                const [lon, lat] = feat.geometry.coordinates;
                const [cx, cy] = svgFallbackProjection.project(lon, lat);
                const props = feat.properties;
                const fill = props.pinKind === 'custom' ? '#1B576E' : '#1B7A5E';
                return (
                  <g
                    key={`pin-${props.id}`}
                    data-testid={`svg-custom-pin-${props.id}`}
                    aria-label={props.name}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={props.pinKind === 'custom' ? 6 : 5}
                      fill={fill}
                      stroke="#FAFBF4"
                      strokeWidth="2"
                    />
                    <text
                      x={cx + 8}
                      y={cy - 4}
                      fontSize="9.5"
                      fontFamily="monospace"
                      fontWeight="700"
                      fill={fill}
                    >
                      {props.name}
                    </text>
                  </g>
                );
              })}

              {/* SVG Fallback: Live Boat Tracker Actual GPS Track (#1B7A5E) */}
              {showLiveTrack &&
                actualTrackData.features.map((feat, idx) => {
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
                      key={`live-track-${idx}`}
                      data-testid="svg-actual-gps-track"
                      d={d}
                      fill="none"
                      stroke="#1B7A5E"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                })}

              {/* SVG Fallback: Geo-Pinned Logbook Dispatch Markers (#C39F58) */}
              {showLiveTrack &&
                logbookPinsData.features.map((feat) => {
                  const [lon, lat] = feat.geometry.coordinates;
                  const [cx, cy] = svgFallbackProjection.project(lon, lat);
                  const props = feat.properties;
                  return (
                    <g
                      key={`logpin-${props.id}`}
                      data-testid={`svg-logbook-pin-${props.id}`}
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={5}
                        fill="#C39F58"
                        stroke="#09384E"
                        strokeWidth="1.6"
                      />
                    </g>
                  );
                })}

              {/* SVG Fallback: Live Vessel Beacon (#D84F29) */}
              {showLiveTrack &&
                liveVesselData.features.map((feat) => {
                  const [lon, lat] = feat.geometry.coordinates;
                  const [cx, cy] = svgFallbackProjection.project(lon, lat);
                  return (
                    <g
                      key="svg-live-vessel-beacon"
                      data-testid="svg-live-vessel-beacon"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={11}
                        fill="#D84F29"
                        fillOpacity="0.22"
                        stroke="#D84F29"
                        strokeWidth="1.2"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={6}
                        fill="#D84F29"
                        stroke="#FAFBF4"
                        strokeWidth="2"
                      />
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
                    className="font-mono text-[10px] text-[#53717F] hover:text-[#09384E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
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

      {/* Live Vessel XTE / Next Port ETA HUD Strip (visible when Live Track overlay is active) */}
      {showLiveTrack && (
        <div
          data-testid="voyages-live-tracker-hud"
          className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#1B7A5E]/50 bg-[#05202E] px-4 sm:px-5 py-2.5 font-mono text-[11px] text-[#FAFBF4] tabular-nums"
        >
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#1B7A5E] bg-[#1B7A5E]/30 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4]">
              <Satellite className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
              <span>{liveTrackerSnapshot?.freshnessLabel ?? 'PRE-DEPARTURE'}</span>
            </span>
            <span className="font-semibold text-[#FAFBF4] truncate">
              {liveTrackerSnapshot?.locationLabel ?? 'Santa Barbara Harbor • Marina 1'}
            </span>
            <span className="text-[#E5CC8F]">
              {liveTrackerSnapshot?.formattedCoords ?? '34°24.4′N, 119°41.3′W'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-[#CBE3E6]">
            {liveTrackerSnapshot?.projection ? (
              <>
                <span>
                  XTE:{' '}
                  <strong className="text-[#FAFBF4]">
                    {liveTrackerSnapshot.projection.xteSide === 'on-track'
                      ? 'On Track'
                      : `${liveTrackerSnapshot.projection.xteNM.toFixed(1)} NM ${liveTrackerSnapshot.projection.xteSide}`}
                  </strong>
                </span>
                {liveTrackerSnapshot.projection.nextPortName && (
                  <span>
                    Next:{' '}
                    <strong className="text-[#E5CC8F]">
                      {liveTrackerSnapshot.projection.nextPortName} (
                      {liveTrackerSnapshot.projection.distanceToNextPortNM.toFixed(0)} NM)
                    </strong>
                  </span>
                )}
                <span>
                  ETA:{' '}
                  <strong className="text-[#FAFBF4]">
                    {new Date(liveTrackerSnapshot.projection.liveEtaIso).toLocaleDateString(
                      'en-US',
                      { month: 'short', day: 'numeric', timeZone: 'UTC' }
                    )}{' '}
                    ({liveTrackerSnapshot.projection.etaBasis === 'live-sog' ? 'Live SOG' : 'Polar'})
                  </strong>
                </span>
              </>
            ) : (
              <span>
                No underway fixes logged yet &bull; Actual track renders in Reef Emerald once underway
              </span>
            )}
          </div>
        </div>
      )}

      {/* Integrated 12-Month Pelagic Climatology Scrubber Bar */}
      <div
        role="region"
        aria-label="Seasonal climatology month scrubber"
        className="border-t border-[#1B576E] bg-[#09384E] px-4 sm:px-5 py-3.5 text-[#FAFBF4] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              SEASONAL CLIMATOLOGY &amp; GATE SCRUBBER
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              <span className="font-display text-lg sm:text-xl tracking-[0.04em] uppercase leading-none text-[#FAFBF4] tabular-nums">
                {climatologyBrief.monthLabel} {routeDerivedYear}
              </span>
              <span className="font-mono text-[11px] text-[#CBE3E6] tabular-nums">
                {climatologyBrief.activeHazardsCount} Active Hazard{' '}
                {climatologyBrief.activeHazardsCount === 1 ? 'Zone' : 'Zones'}
              </span>
            </div>
          </div>

          {/* Live Gate & Hurricane Status Chips (zero raw emojis) */}
          <div className="flex flex-wrap items-center gap-1.5" aria-live="polite">
            {climatologyBrief.summaryBadges.map((badge) => {
              const toneClass =
                badge.status === 'closed' || badge.status === 'active'
                  ? 'border-[#D84F29]/70 bg-[#D84F29]/20 text-[#FAFBF4]'
                  : badge.status === 'caution'
                    ? 'border-[#C39F58]/70 bg-[#C39F58]/20 text-[#FAFBF4]'
                    : 'border-[#1B7A5E]/70 bg-[#1B7A5E]/25 text-[#E3F0F0]';
              return (
                <span
                  key={badge.id}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] tabular-nums ${toneClass}`}
                >
                  {renderSummaryBadgeIcon(badge.iconKind)}
                  <span>{badge.label}:</span>
                  <span>{badge.detail}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Slider + Play/Pause + Sync / Shift Departure Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={prefersReducedMotion}
            aria-pressed={isPlaying}
            aria-label={
              prefersReducedMotion
                ? 'Seasonal playback disabled when reduced motion is enabled'
                : isPlaying
                  ? 'Pause monthly climatology cycle'
                  : 'Play monthly climatology cycle'
            }
            title={
              prefersReducedMotion
                ? 'Disabled to honor prefers-reduced-motion'
                : isPlaying
                  ? 'Pause'
                  : 'Animate Jan–Dec'
            }
            onClick={() => setIsPlaying((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-full border border-[#367684] bg-[#05202E] text-[#FAFBF4] hover:border-[#C39F58] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
            )}
          </button>

          <div className="flex-1 min-w-[160px] flex items-center gap-2.5">
            <label htmlFor={scrubberId} className="sr-only">
              Climatology preview month
            </label>
            <input
              id={scrubberId}
              type="range"
              min={1}
              max={12}
              step={1}
              value={effectiveMonth}
              aria-valuetext={climatologyBrief.ariaValueText}
              onChange={(e) => {
                const next = Number(e.target.value);
                setIsPlaying(false);
                updatePreviewMonth(next === routeDerivedMonth ? null : next);
              }}
              className="w-full h-2 cursor-pointer rounded-full accent-[#D84F29] bg-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
            />
          </div>

          {isPreviewingOverride && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  updatePreviewMonth(null);
                  setIsPlaying(false);
                }}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border border-[#C39F58]/70 bg-[#05202E] hover:bg-[#1B576E] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <RotateCcw className="h-3 w-3 text-[#C39F58] shrink-0" aria-hidden="true" />
                <span>
                  Previewing {climatologyBrief.monthShort} · Sync to Route
                </span>
              </button>

              {onApplyStartMonth && (
                <button
                  type="button"
                  onClick={handleShiftDeparture}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4]"
                >
                  <CalendarCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Shift Departure</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 12-Month Quick-Pick Bar (JAN–DEC) */}
        <div
          role="group"
          aria-label="Select climatology month"
          className="grid grid-cols-6 sm:grid-cols-12 gap-1"
        >
          {MONTH_SHORT_NAMES.map((abbr, idx) => {
            const monthNum = idx + 1;
            const isActive = effectiveMonth === monthNum;
            const isRouteMonth = routeDerivedMonth === monthNum;
            return (
              <button
                key={abbr}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setIsPlaying(false);
                  updatePreviewMonth(monthNum === routeDerivedMonth ? null : monthNum);
                }}
                className={`relative flex flex-col items-center justify-center min-h-[44px] sm:min-h-[34px] rounded-lg border font-mono text-[10px] font-bold uppercase tracking-[0.08em] tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                  isActive
                    ? 'border-[#D84F29] bg-[#D84F29] text-white'
                    : 'border-[#1B576E] bg-[#05202E]/70 text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4]'
                }`}
              >
                <span>{abbr}</span>
                {isRouteMonth && (
                  <span
                    className={`mt-0.5 h-1 w-1 rounded-full ${
                      isActive ? 'bg-[#FAFBF4]' : 'bg-[#C39F58]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active-Route Marine Life & Advisories Strip (synced to 12-month scrubber & vessel LOA) */}
        {showMarineLife && routeMarineAdvisories.badges.length > 0 && (
          <div
            data-testid="voyages-marine-advisory-strip"
            aria-live="polite"
            className="rounded-xl border border-[#1B576E] bg-[#05202E]/75 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="min-w-0 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58] tabular-nums">
                MARINE LIFE &amp; ADVISORIES ({routeMarineAdvisories.totalActiveHits})
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {routeMarineAdvisories.badges.map((badge) => {
                  const toneClass =
                    badge.tone === 'urgent'
                      ? 'border-[#D84F29]/80 bg-[#D84F29]/25 text-[#FAFBF4]'
                      : badge.tone === 'caution'
                        ? 'border-[#C39F58]/75 bg-[#C39F58]/20 text-[#FAFBF4]'
                        : 'border-[#367684]/80 bg-[#0E7490]/25 text-[#E3F0F0]';
                  return (
                    <span
                      key={badge.id}
                      title={`${badge.label}: ${badge.detail}`}
                      className={`inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] tabular-nums ${toneClass}`}
                    >
                      {renderMarineAdvisoryBadgeIcon(badge.kind)}
                      <span>{badge.label}</span>
                      <span className="text-[#CBE3E6] font-normal normal-case tracking-normal break-words">
                        · {badge.detail}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/whales"
                className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded-full border border-[#367684] bg-[#09384E] hover:border-[#C39F58] hover:text-[#FAFBF4] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#CBE3E6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <span>Whale Atlas</span>
                <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
              {routeMarineAdvisories.orcaHits.length > 0 && (
                <Link
                  href="/playbook?tab=iberian-orca"
                  className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded-full border border-[#D84F29] bg-[#D84F29] hover:bg-[#BD3F1D] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4]"
                >
                  <span>Orca Protocol</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Corridor Water-Type, Overlay & Marker Legend */}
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
            <span>Blocked / Closed Gate</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full border-t-2 border-dashed border-[#1B576E]" aria-hidden="true" />
            <span>Ocean Current</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-3.5 rounded-sm border border-dashed border-[#D84F29] bg-[#D84F29]/20"
              aria-hidden="true"
            />
            <span>NARW / Orca Advisory</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1 w-4 rounded-full border-t-2 border-dashed border-[#0E7490]"
              aria-hidden="true"
            />
            <span>Whale Migration</span>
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
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1B7A5E]" aria-hidden="true" />
            <span>Custom / Live Track</span>
          </span>
        </div>
      </div>
    </section>
  );
}
