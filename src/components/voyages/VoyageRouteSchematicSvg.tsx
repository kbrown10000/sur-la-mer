import React from 'react';
import type {
  DossierSchematicData,
} from '@/lib/voyage-dossier';
import type { WaterType } from '@/types/routing';

export const SCHEMATIC_VIEWBOX_WIDTH = 960;
export const SCHEMATIC_VIEWBOX_HEIGHT = 440;
const PAD_LEFT = 54;
const PAD_RIGHT = 36;
const PAD_TOP = 32;
const PAD_BOTTOM = 44;

export interface VoyageRouteSchematicSvgProps {
  title: string;
  originName: string;
  destinationName: string;
  totalDistanceNM: number;
  schematic: DossierSchematicData;
  className?: string;
}

function sanitizeSchematicBounds(
  bounds: DossierSchematicData['bounds']
): DossierSchematicData['bounds'] {
  const crossesAntimeridian = Boolean(bounds?.crossesAntimeridian);
  const defaultLonMin = crossesAntimeridian ? 140 : -125;
  const defaultLonMax = crossesAntimeridian ? 220 : 20;
  let lonMin = Number.isFinite(bounds?.lonMin) ? bounds.lonMin : defaultLonMin;
  let lonMax = Number.isFinite(bounds?.lonMax) ? bounds.lonMax : defaultLonMax;
  let latMin = Number.isFinite(bounds?.latMin) ? bounds.latMin : 5;
  let latMax = Number.isFinite(bounds?.latMax) ? bounds.latMax : 55;

  if (crossesAntimeridian) {
    lonMin = Math.max(0, Math.min(360, lonMin));
    lonMax = Math.max(0, Math.min(360, lonMax));
  } else {
    lonMin = Math.max(-180, Math.min(180, lonMin));
    lonMax = Math.max(-180, Math.min(180, lonMax));
  }
  latMin = Math.max(-85, Math.min(85, latMin));
  latMax = Math.max(-85, Math.min(85, latMax));

  if (lonMax <= lonMin) {
    lonMax = Math.min(crossesAntimeridian ? 360 : 180, lonMin + 1);
    if (lonMax <= lonMin) {
      lonMin = Math.max(crossesAntimeridian ? 0 : -180, lonMax - 1);
    }
  }
  if (latMax <= latMin) {
    latMax = Math.min(85, latMin + 1);
    if (latMax <= latMin) {
      latMin = Math.max(-85, latMax - 1);
    }
  }

  return { lonMin, lonMax, latMin, latMax, crossesAntimeridian };
}

export function projectSchematicCoordinate(
  lon: number,
  lat: number,
  bounds: DossierSchematicData['bounds']
): [number, number] {
  const safeBounds = sanitizeSchematicBounds(bounds);
  const safeLonRaw = Number.isFinite(lon) ? lon : 0;
  const safeLat = Number.isFinite(lat) ? Math.max(-85, Math.min(85, lat)) : 0;
  const shiftedLon =
    safeBounds.crossesAntimeridian && safeLonRaw < 0
      ? safeLonRaw + 360
      : safeLonRaw;

  const lonSpan = Math.max(0.5, safeBounds.lonMax - safeBounds.lonMin);
  const latSpan = Math.max(0.5, safeBounds.latMax - safeBounds.latMin);

  const plotW = SCHEMATIC_VIEWBOX_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = SCHEMATIC_VIEWBOX_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const x = PAD_LEFT + ((shiftedLon - safeBounds.lonMin) / lonSpan) * plotW;
  const y = PAD_TOP + ((safeBounds.latMax - safeLat) / latSpan) * plotH;

  return [
    Number(Math.max(0, Math.min(SCHEMATIC_VIEWBOX_WIDTH, x)).toFixed(2)),
    Number(Math.max(0, Math.min(SCHEMATIC_VIEWBOX_HEIGHT, y)).toFixed(2)),
  ];
}

function getTrackStrokeColor(waterType: WaterType, verdict: string): string {
  if (verdict === 'BLOCKED') return '#D84F29';
  switch (waterType) {
    case 'inland-canal':
    case 'inland-river':
      return '#B08B4B';
    case 'freshwater-lake':
      return '#1B7A5E';
    case 'coastal':
    case 'tidal-estuary':
      return '#1B576E';
    default:
      return '#09384E';
  }
}

function formatLonTick(lonValue: number): string {
  if (!Number.isFinite(lonValue)) return '0°';
  const normalized = ((((lonValue + 180) % 360) + 360) % 360) - 180;
  const rounded = Math.round(normalized);
  if (rounded === 0) return '0°';
  if (Math.abs(rounded) === 180) return '180°';
  return rounded > 0 ? `${rounded}°E` : `${Math.abs(rounded)}°W`;
}

function formatLatTick(latValue: number): string {
  if (!Number.isFinite(latValue)) return '0°';
  const rounded = Math.round(latValue);
  if (rounded === 0) return '0°';
  return rounded > 0 ? `${rounded}°N` : `${Math.abs(rounded)}°S`;
}

function buildGridTicks(minVal: number, maxVal: number): number[] {
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || maxVal <= minVal) {
    return [];
  }
  const span = Math.max(1, maxVal - minVal);
  const step = span <= 26 ? 5 : span <= 65 ? 10 : 15;
  const first = Math.ceil(minVal / step) * step;
  const ticks: number[] = [];
  for (let v = first; v <= maxVal; v += step) {
    ticks.push(v);
    if (ticks.length >= 24) break;
  }
  return ticks;
}

/**
 * Pure 300-DPI vector SVG route schematic for print/PDF passage dossiers.
 * Uses antimeridian-safe equirectangular projection with zero WebGL dependencies.
 */
export default function VoyageRouteSchematicSvg({
  title,
  originName,
  destinationName,
  totalDistanceNM,
  schematic,
  className = '',
}: VoyageRouteSchematicSvgProps) {
  const { bounds, stops, segments, intermediateMarkers } = schematic;
  const safeBounds = sanitizeSchematicBounds(bounds);
  const safeDistanceNM = Number.isFinite(totalDistanceNM)
    ? Math.max(0, totalDistanceNM)
    : 0;

  const lonTicks = buildGridTicks(safeBounds.lonMin, safeBounds.lonMax);
  const latTicks = buildGridTicks(safeBounds.latMin, safeBounds.latMax);

  const plotRight = SCHEMATIC_VIEWBOX_WIDTH - PAD_RIGHT;
  const plotBottom = SCHEMATIC_VIEWBOX_HEIGHT - PAD_BOTTOM;

  const ariaLabel = `Vector hydrographic route schematic for ${title}: ${originName} to ${destinationName}, ${safeDistanceNM.toLocaleString('en-US')} nautical miles across ${stops.length} waypoints.`;

  return (
    <figure
      className={`rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden print-avoid-break ${className}`}
      style={{
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      <div className="bg-[#E3F0F0] p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${SCHEMATIC_VIEWBOX_WIDTH} ${SCHEMATIC_VIEWBOX_HEIGHT}`}
          role="img"
          aria-label={ariaLabel}
          className="w-full h-auto block rounded-xl border border-[#C8B484]/70 bg-[#E3F0F0]"
          style={{
            WebkitPrintColorAdjust: 'exact',
            printColorAdjust: 'exact',
          }}
        >
          <title>{`${title} — Hydrographic Route Schematic`}</title>
          <desc>{ariaLabel}</desc>

          {/* Chart Paper Ocean Frame */}
          <rect
            x="0"
            y="0"
            width={SCHEMATIC_VIEWBOX_WIDTH}
            height={SCHEMATIC_VIEWBOX_HEIGHT}
            fill="#E3F0F0"
          />
          <rect
            x={PAD_LEFT}
            y={PAD_TOP}
            width={plotRight - PAD_LEFT}
            height={plotBottom - PAD_TOP}
            fill="#EDF5F5"
            stroke="#8C6B2C"
            strokeWidth="1.2"
          />

          {/* Longitude Graticule (5° / 10° / 15° steps) */}
          {lonTicks.map((lonTick) => {
            const [x] = projectSchematicCoordinate(
              safeBounds.crossesAntimeridian && lonTick > 180 ? lonTick - 360 : lonTick,
              safeBounds.latMin,
              safeBounds
            );
            if (x < PAD_LEFT + 2 || x > plotRight - 2) return null;
            return (
              <g key={`lon-${lonTick}`}>
                <line
                  x1={x}
                  y1={PAD_TOP}
                  x2={x}
                  y2={plotBottom}
                  stroke="#1B576E"
                  strokeOpacity="0.18"
                  strokeWidth="0.8"
                  strokeDasharray="3 4"
                />
                <text
                  x={x}
                  y={plotBottom + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill="#53717F"
                >
                  {formatLonTick(lonTick)}
                </text>
              </g>
            );
          })}

          {/* Latitude Graticule (5° / 10° / 15° steps) */}
          {latTicks.map((latTick) => {
            const [, y] = projectSchematicCoordinate(safeBounds.lonMin, latTick, safeBounds);
            if (y < PAD_TOP + 2 || y > plotBottom - 2) return null;
            return (
              <g key={`lat-${latTick}`}>
                <line
                  x1={PAD_LEFT}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  stroke="#1B576E"
                  strokeOpacity="0.18"
                  strokeWidth="0.8"
                  strokeDasharray="3 4"
                />
                <text
                  x={PAD_LEFT - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill="#53717F"
                >
                  {formatLatTick(latTick)}
                </text>
              </g>
            );
          })}

          {/* Vector Compass Rose (Top-Right Chart Corner) */}
          <g transform={`translate(${plotRight - 46}, ${PAD_TOP + 46})`} aria-hidden="true">
            <circle
              cx="0"
              cy="0"
              r="26"
              fill="#FAFBF4"
              fillOpacity="0.88"
              stroke="#B08B4B"
              strokeWidth="1.2"
            />
            <circle
              cx="0"
              cy="0"
              r="21"
              fill="none"
              stroke="#C39F58"
              strokeWidth="0.7"
              strokeDasharray="2 2"
            />
            <polygon points="0,-18 4,-3 0,-6 -4,-3" fill="#D84F29" />
            <polygon points="0,18 4,3 0,6 -4,3" fill="#09384E" />
            <polygon points="18,0 3,4 6,0 3,-4" fill="#1B576E" />
            <polygon points="-18,0 -3,4 -6,0 -3,-4" fill="#1B576E" />
            <text
              x="0"
              y="-28"
              textAnchor="middle"
              fontSize="9"
              fontFamily="monospace"
              fontWeight="800"
              fill="#09384E"
            >
              N
            </text>
            <text
              x="31"
              y="3"
              textAnchor="middle"
              fontSize="8"
              fontFamily="monospace"
              fontWeight="700"
              fill="#53717F"
            >
              E
            </text>
            <text
              x="0"
              y="36"
              textAnchor="middle"
              fontSize="8"
              fontFamily="monospace"
              fontWeight="700"
              fill="#53717F"
            >
              S
            </text>
            <text
              x="-31"
              y="3"
              textAnchor="middle"
              fontSize="8"
              fontFamily="monospace"
              fontWeight="700"
              fill="#53717F"
            >
              W
            </text>
          </g>

          {/* Route Track Segments (Antimeridian-Safe Multi-Segments) */}
          {segments.map((seg) => {
            const stroke = getTrackStrokeColor(seg.waterType, seg.verdict);
            const dash =
              seg.verdict === 'BLOCKED'
                ? '6 4'
                : seg.verdict === 'CONDITIONAL_MAST_DOWN'
                  ? '7 3'
                  : undefined;

            const pathD = seg.antimeridianSegments
              .filter((line) => line.length >= 2)
              .map((line) =>
                line
                  .map(([lon, lat], ptIdx) => {
                    const [x, y] = projectSchematicCoordinate(lon, lat, safeBounds);
                    return `${ptIdx === 0 ? 'M' : 'L'}${x},${y}`;
                  })
                  .join(' ')
              )
              .join(' ');

            if (!pathD) return null;

            return (
              <g key={`seg-${seg.legIndex}-${seg.edgeId}`}>
                <path
                  d={pathD}
                  fill="none"
                  stroke="#FAFBF4"
                  strokeWidth="5.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity="0.85"
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={dash}
                />
              </g>
            );
          })}

          {/* Intermediate & Crew Custom Anchorage Diamond Markers */}
          {intermediateMarkers.map((marker) => {
            const [cx, cy] = projectSchematicCoordinate(marker.lon, marker.lat, safeBounds);
            const fill = marker.isCustomPin
              ? '#1B576E'
              : marker.isFuelStop
                ? '#C39F58'
                : '#1B7A5E';
            const r = 5.5;
            const points = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
            return (
              <g key={`int-${marker.legIndex}-${marker.id}`} data-testid={`schematic-pin-${marker.id}`}>
                <polygon
                  points={points}
                  fill={fill}
                  stroke="#FAFBF4"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}

          {/* Ordered Numbered Waypoint Callouts */}
          {stops.map((stop, idx) => {
            const [cx, cy] = projectSchematicCoordinate(stop.lon, stop.lat, safeBounds);
            const fill = stop.isOrigin
              ? '#1B7A5E'
              : stop.isDestination
                ? '#D84F29'
                : stop.isLayover
                  ? '#C39F58'
                  : stop.isLockOrChoke
                    ? '#8C6B2C'
                    : '#09384E';

            const placeLabelLeft = cx > SCHEMATIC_VIEWBOX_WIDTH - 175;
            const verticalOffset = idx % 2 === 0 ? -11 : 16;
            const labelX = placeLabelLeft ? cx - 12 : cx + 12;
            const labelY = Math.max(PAD_TOP + 12, Math.min(plotBottom - 8, cy + verticalOffset));
            const shortLabel = stop.shortName.split(',')[0]?.trim() || stop.shortName;

            return (
              <g key={`stop-${stop.order}-${stop.nodeId}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={stop.isOrigin || stop.isDestination ? 9.5 : 8}
                  fill={fill}
                  stroke="#FAFBF4"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={cy + 3.2}
                  textAnchor="middle"
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="800"
                  fill="#FAFBF4"
                >
                  {stop.order}
                </text>
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={placeLabelLeft ? 'end' : 'start'}
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill="#09384E"
                  stroke="#EDF5F5"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}

          {/* Corner Cartouche Metadata */}
          <text
            x={PAD_LEFT + 10}
            y={PAD_TOP + 18}
            fontSize="10"
            fontFamily="monospace"
            fontWeight="800"
            fill="#09384E"
          >
            {`TRACK SCHEMATIC • ${safeDistanceNM.toLocaleString('en-US')} NM • ${stops.length} WAYPOINTS`}
          </text>
        </svg>
      </div>

      {/* Compact Chartroom Legend */}
      <figcaption className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-t border-[#D4D7C5] bg-[#FAFBF4] font-mono text-[10px] uppercase tracking-[0.1em] text-[#53717F]">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#09384E]" aria-hidden="true" />
            <span>Offshore Ocean</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#1B576E]" aria-hidden="true" />
            <span>Coastal / Estuary</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#B08B4B]" aria-hidden="true" />
            <span>Inland Canal / Locks</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#1B7A5E]" aria-hidden="true" />
            <span>Freshwater Lake</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1B7A5E]" aria-hidden="true" />
            <span>Origin</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D84F29]" aria-hidden="true" />
            <span>Destination</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C39F58]" aria-hidden="true" />
            <span>Layover Hub</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rotate-45 bg-[#1B7A5E]" aria-hidden="true" />
            <span>Anchorage / Custom Pin ({intermediateMarkers.length})</span>
          </span>
        </div>
      </figcaption>
    </figure>
  );
}
