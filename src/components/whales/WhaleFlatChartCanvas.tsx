'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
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
import { CANONICAL_PORTS } from '@/data/ports';
import {
  LAND_POLYGONS,
  SMALL_ISLANDS,
  ROUTE_TRACK,
} from '@/data/route-track';
import { projectMercator } from '@/lib/voyage-math';
import {
  getZonesForSpecies,
  getLeadSpeciesColorForZone,
  computeSpeciesZonesBounds,
} from '@/lib/whales-geojson';
import { Plus, Minus, RotateCcw } from 'lucide-react';

export interface WhaleFlatChartCanvasProps {
  selectedSpecies: WhaleSpeciesId | 'all';
  selectedTheaterId: WhaleTheaterId | null;
  selectedZoneId: string | null;
  onSelectZone: (zoneId: string) => void;
  onSelectTheater?: (theaterId: WhaleTheaterId) => void;
}

/**
 * Sunlit Hydrographic Flat Chart Canvas for Whales of the Voyage Atlas.
 * Reuses projectMercator, LAND_POLYGONS, SMALL_ISLANDS, ROUTE_TRACK, and CANONICAL_PORTS.
 * Renders whale habitat polygons, migration corridors, port markers, and active zone highlights.
 * Supports smooth pan, zoom, hover tooltips, and click hit-testing.
 */
export default function WhaleFlatChartCanvas({
  selectedSpecies,
  selectedTheaterId,
  selectedZoneId,
  onSelectZone,
  onSelectTheater,
}: WhaleFlatChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Transform state: zoom scale and pan offset
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Active zones filtered by selected species
  const activeZones = useMemo(
    () => getZonesForSpecies(selectedSpecies, WHALE_ZONES),
    [selectedSpecies]
  );

  // Active migration corridors filtered by selected species
  const activeCorridors = useMemo(() => {
    if (selectedSpecies === 'all') return WHALE_MIGRATION_CORRIDORS;
    return WHALE_MIGRATION_CORRIDORS.filter((c) =>
      c.species.includes(selectedSpecies)
    );
  }, [selectedSpecies]);

  // Center canvas on selected zone, theater, or species
  useEffect(() => {
    if (!containerRef.current) return;
    const { clientWidth: W, clientHeight: H } = containerRef.current;

    if (selectedZoneId) {
      const zone = WHALE_ZONES.find((z) => z.id === selectedZoneId);
      if (zone) {
        const [zx, zy] = projectMercator(zone.coordinates.lon, zone.coordinates.lat, W, H);
        const targetZoom = 2.4;
        setZoom(targetZoom);
        setPan({
          x: W / 2 - zx * targetZoom,
          y: H / 2 - zy * targetZoom,
        });
        return;
      }
    }

    if (selectedTheaterId) {
      const theater = WHALE_THEATERS.find((t) => t.id === selectedTheaterId);
      if (theater) {
        const [tx, ty] = projectMercator(theater.center[0], theater.center[1], W, H);
        const targetZoom = 1.9;
        setZoom(targetZoom);
        setPan({
          x: W / 2 - tx * targetZoom,
          y: H / 2 - ty * targetZoom,
        });
        return;
      }
    }

    if (selectedSpecies !== 'all' && W > 0 && H > 0) {
      const bounds = computeSpeciesZonesBounds(selectedSpecies);
      if (bounds) {
        const [[minLon, minLat], [maxLon, maxLat]] = bounds;
        const midLon = (minLon + maxLon) / 2;
        const midLat = (minLat + maxLat) / 2;
        const [mx, my] = projectMercator(midLon, midLat, W, H);
        const [x1, y1] = projectMercator(minLon, maxLat, W, H);
        const [x2, y2] = projectMercator(maxLon, minLat, W, H);
        const spanX = Math.max(1, Math.abs(x2 - x1));
        const spanY = Math.max(1, Math.abs(y2 - y1));
        const targetZoom = Math.max(
          1,
          Math.min(2.8, Math.min((W * 0.72) / spanX, (H * 0.72) / spanY))
        );
        setZoom(targetZoom);
        setPan({
          x: W / 2 - mx * targetZoom,
          y: H / 2 - my * targetZoom,
        });
        return;
      }
    }

    // Default global view
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [selectedSpecies, selectedTheaterId, selectedZoneId]);

  // Main rendering routine
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const W = container.clientWidth;
    const H = container.clientHeight;

    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Sea Background: Bathymetric Seafoam
    ctx.fillStyle = '#E3F0F0';
    ctx.fillRect(0, 0, W, H);

    // Apply pan and zoom transform
    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    // 2. Graticule Lines (Latitude & Longitude grid)
    ctx.strokeStyle = 'rgba(212, 215, 197, 0.45)';
    ctx.lineWidth = 0.8 / zoom;
    ctx.setLineDash([2 / zoom, 4 / zoom]);

    // Parallels (every 10 deg)
    for (let lat = 10; lat <= 45; lat += 10) {
      const [, y] = projectMercator(-60, lat, W, H);
      ctx.beginPath();
      ctx.moveTo(-W * 2, y);
      ctx.lineTo(W * 3, y);
      ctx.stroke();
    }

    // Meridians (every 20 deg)
    for (let lon = -120; lon <= 20; lon += 20) {
      const [x] = projectMercator(lon, 25, W, H);
      ctx.beginPath();
      ctx.moveTo(x, -H * 2);
      ctx.lineTo(x, H * 3);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 3. Land Polygons: Sailcloth Paper with 1px Chart Rule outline
    ctx.fillStyle = '#FAFBF4';
    ctx.strokeStyle = '#D4D7C5';
    ctx.lineWidth = 1 / zoom;

    for (const poly of LAND_POLYGONS) {
      if (poly.length < 3) continue;
      ctx.beginPath();
      const [firstX, firstY] = projectMercator(poly[0][0], poly[0][1], W, H);
      ctx.moveTo(firstX, firstY);

      for (let i = 1; i < poly.length; i++) {
        const [px, py] = projectMercator(poly[i][0], poly[i][1], W, H);
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Small islands
    for (const island of SMALL_ISLANDS) {
      const [ix, iy] = projectMercator(island[0], island[1], W, H);
      const r = Math.max(1, (island[2] || 2) / zoom);
      ctx.beginPath();
      ctx.arc(ix, iy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. S/V Sur La Mer Route Track
    ctx.strokeStyle = 'rgba(9, 56, 78, 0.35)';
    ctx.lineWidth = 1.6 / zoom;
    ctx.setLineDash([4 / zoom, 4 / zoom]);
    ctx.beginPath();

    for (let i = 0; i < ROUTE_TRACK.length; i++) {
      const [rx, ry] = projectMercator(ROUTE_TRACK[i].lon, ROUTE_TRACK[i].lat, W, H);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. Migration Corridors (Dashed directional lines)
    for (const corridor of activeCorridors) {
      let corridorColor = '#0E7490';
      if (selectedSpecies !== 'all') {
        const sp = WHALE_SPECIES.find((s) => s.id === selectedSpecies);
        if (sp) corridorColor = sp.color;
      } else if (corridor.species.length > 0) {
        const sp = WHALE_SPECIES.find((s) => s.id === corridor.species[0]);
        if (sp) corridorColor = sp.color;
      }

      ctx.strokeStyle = corridorColor;
      ctx.lineWidth = 2.2 / zoom;
      ctx.setLineDash([5 / zoom, 4 / zoom]);
      ctx.beginPath();

      for (let i = 0; i < corridor.coordinates.length; i++) {
        const [cx, cy] = projectMercator(
          corridor.coordinates[i][0],
          corridor.coordinates[i][1],
          W,
          H
        );
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 6. Whale Habitat Polygons
    for (const zone of activeZones) {
      if (zone.polygon.length < 3) continue;

      const isSelected = selectedZoneId === zone.id;
      const isHovered = hoveredZoneId === zone.id;

      // Determine fill color
      let zoneColor = '#0E7490';
      if (selectedSpecies !== 'all') {
        const sp = WHALE_SPECIES.find((s) => s.id === selectedSpecies);
        if (sp) zoneColor = sp.color;
      } else {
        zoneColor = getLeadSpeciesColorForZone(zone);
      }

      ctx.beginPath();
      const [firstX, firstY] = projectMercator(zone.polygon[0][0], zone.polygon[0][1], W, H);
      ctx.moveTo(firstX, firstY);

      for (let i = 1; i < zone.polygon.length; i++) {
        const [zx, zy] = projectMercator(zone.polygon[i][0], zone.polygon[i][1], W, H);
        ctx.lineTo(zx, zy);
      }
      ctx.closePath();

      // Transparent polygon fill
      ctx.fillStyle = isSelected
        ? `${zoneColor}80`
        : isHovered
        ? `${zoneColor}60`
        : `${zoneColor}35`;
      ctx.fill();

      // Border outline
      ctx.strokeStyle = zoneColor;
      ctx.lineWidth = (isSelected || isHovered ? 2.8 : 1.5) / zoom;
      ctx.stroke();

      // Draw centroid pin & milestone label
      const [cx, cy] = projectMercator(zone.coordinates.lon, zone.coordinates.lat, W, H);

      // Centroid marker halo
      ctx.beginPath();
      ctx.arc(cx, cy, (isSelected ? 7 : 5) / zoom, 0, Math.PI * 2);
      ctx.fillStyle = zoneColor;
      ctx.fill();
      ctx.strokeStyle = '#FAFBF4';
      ctx.lineWidth = 1.8 / zoom;
      ctx.stroke();

      // Number badge when zoomed in
      if (zoom >= 1.4) {
        ctx.font = `bold ${Math.max(9, 11 / zoom)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#09384E';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(zone.orderNumber, cx, cy - (8 / zoom));
      }
    }

    // 7. Canonical Milestone Ports Pins
    for (const port of CANONICAL_PORTS) {
      const [px, py] = projectMercator(port.coordinates.lon, port.coordinates.lat, W, H);

      ctx.beginPath();
      ctx.arc(px, py, 3.5 / zoom, 0, Math.PI * 2);
      ctx.fillStyle = '#09384E';
      ctx.fill();
      ctx.strokeStyle = '#FAFBF4';
      ctx.lineWidth = 1.2 / zoom;
      ctx.stroke();

      if (zoom >= 1.6) {
        ctx.font = `${Math.max(8, 10 / zoom)}px "Public Sans", sans-serif`;
        ctx.fillStyle = '#09384E';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(` ${port.shortName}`, px + (5 / zoom), py);
      }
    }

    ctx.restore(); // Restore pan/zoom transform
    ctx.restore(); // Restore dpr transform
  }, [
    zoom,
    pan,
    selectedSpecies,
    selectedTheaterId,
    selectedZoneId,
    hoveredZoneId,
    activeZones,
    activeCorridors,
  ]);

  // Hit-testing helper
  const findZoneAtPoint = useCallback(
    (clientX: number, clientY: number): WhaleZone | null => {
      const container = containerRef.current;
      if (!container) return null;

      const rect = container.getBoundingClientRect();
      const clickX = clientX - rect.left;
      const clickY = clientY - rect.top;

      const baseCanvasX = (clickX - pan.x) / zoom;
      const baseCanvasY = (clickY - pan.y) / zoom;
      const W = container.clientWidth;
      const H = container.clientHeight;

      // Check distance to zone centroids or bounding boxes
      for (const zone of activeZones) {
        const [cx, cy] = projectMercator(zone.coordinates.lon, zone.coordinates.lat, W, H);
        const dist = Math.hypot(baseCanvasX - cx, baseCanvasY - cy);
        if (dist <= Math.max(14, 24 / zoom)) {
          return zone;
        }

        // Check if inside polygon ring
        let inside = false;
        const poly = zone.polygon;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const [xi, yi] = projectMercator(poly[i][0], poly[i][1], W, H);
          const [xj, yj] = projectMercator(poly[j][0], poly[j][1], W, H);

          const intersect =
            yi > baseCanvasY !== yj > baseCanvasY &&
            baseCanvasX < ((xj - xi) * (baseCanvasY - yi)) / (yj - yi) + xi;
          if (intersect) inside = !inside;
        }

        if (inside) return zone;
      }

      return null;
    },
    [pan, zoom, activeZones]
  );

  // Mouse handlers for dragging, zooming, hovering, clicking
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
      return;
    }

    const hit = findZoneAtPoint(e.clientX, e.clientY);
    if (hit) {
      setHoveredZoneId(hit.id);
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        setTooltipPos({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      }
    } else {
      setHoveredZoneId(null);
      setTooltipPos(null);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleClick = (e: React.MouseEvent) => {
    const hit = findZoneAtPoint(e.clientX, e.clientY);
    if (hit) {
      onSelectZone(hit.id);
      if (onSelectTheater) {
        onSelectTheater(hit.theaterId);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((z) => Math.max(0.7, Math.min(5.0, z * factor)));
  };

  // Zoom controls
  const handleZoomIn = () => setZoom((z) => Math.min(5.0, z * 1.3));
  const handleZoomOut = () => setZoom((z) => Math.max(0.7, z / 1.3));
  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const hoveredZone = hoveredZoneId
    ? WHALE_ZONES.find((z) => z.id === hoveredZoneId)
    : null;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[480px] lg:min-h-[580px] bg-[#E3F0F0] overflow-hidden select-none cursor-grab active:cursor-grabbing"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onClick={handleClick}
      onWheel={handleWheel}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Floating Chart Controls */}
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
        <div className="flex flex-col rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm overflow-hidden font-mono text-xs">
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
            title="Reset Chart View"
            aria-label="Reset Chart View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Indicator & Watermark Badge */}
      <div className="absolute bottom-4 left-4 z-10 pointer-events-none">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAFBF4]/90 backdrop-blur-sm border border-[#D4D7C5] font-mono text-[11px] text-[#09384E]">
          <span className="w-2 h-2 rounded-full bg-[#1B7A5E]" aria-hidden="true" />
          <span className="font-bold">SUNLIT HYDROGRAPHIC CHART</span>
          <span className="text-[#53717F] tabular-nums">({Math.round(zoom * 100)}%)</span>
        </div>
      </div>

      {/* Hover Tooltip */}
      {hoveredZone && tooltipPos && (
        <div
          className="absolute z-20 pointer-events-none px-3 py-2 rounded-lg bg-[#09384E] text-[#FAFBF4] shadow-md text-xs font-mono max-w-xs transform -translate-x-1/2 -translate-y-full mb-3"
          style={{ left: tooltipPos.x, top: tooltipPos.y - 12 }}
        >
          <div className="font-bold uppercase tracking-wider text-[#C39F58]">
            Milestone {hoveredZone.orderNumber}: {hoveredZone.name}
          </div>
          <div className="font-sans text-[11px] text-[#E3F0F0] mt-0.5">
            {hoveredZone.speciesPresence.length} species present &middot; Click to open dossier
          </div>
        </div>
      )}
    </div>
  );
}