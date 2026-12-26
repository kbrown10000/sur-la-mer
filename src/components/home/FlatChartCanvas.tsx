'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ROUTE_TRACK,
  PORT_TRACK_INDICES,
  OCEAN_CURRENTS,
  STORM_ZONES,
  LAND_POLYGONS,
  SMALL_ISLANDS,
} from '@/data/route-track';
import { projectMercator, getBoatPosition } from '@/lib/voyage-math';
import { getStormHeat, getWindVectorAt } from '@/lib/globe-geojson';
import { PASSAGE_LEGS } from './passage-data';
import { PassageLeg } from '@/types/voyage';
import type { LiveTrackerSnapshot } from '@/types/tracker';
import { Plus, Minus, RotateCcw } from 'lucide-react';

function projFlat(lon: number, lat: number, W: number, H: number): { x: number; y: number } {
  const [x, y] = projectMercator(lon, lat, W, H);
  return { x, y };
}

function getCurrentLegFromProgress(progress: number, legs: PassageLeg[]): PassageLeg {
  const clamped = Math.max(0, Math.min(1100, progress));
  const idx = Math.min(legs.length - 1, Math.round(clamped / 100));
  return legs[idx] || legs[0];
}

const GLOBE_EXTRA_POLYGONS: [number, number][][] = [
  [
    [-44, 60], [-51, 64], [-55, 70], [-60, 76], [-45, 81], [-22, 81],
    [-18, 74], [-25, 68], [-38, 63], [-44, 60],
  ],
  [
    [-126, 47.5], [-135, 56], [-150, 61], [-164, 60], [-160, 70], [-125, 70],
    [-95, 68], [-82, 62], [-64, 60], [-55, 52], [-60, 46.5], [-64, 47.5], [-126, 47.5],
  ],
  [
    [-78.5, 4.0], [-52.0, 4.0], [-48.0, 0.0], [-35.0, -6.0], [-38.5, -14.0],
    [-42.0, -23.0], [-53.0, -33.0], [-64.0, -42.0], [-69.0, -54.0],
    [-74.0, -48.0], [-72.0, -35.0], [-71.0, -18.0], [-81.0, -5.0], [-78.5, 4.0],
  ],
  [
    [-5.5, 50.0], [-3.0, 51.4], [-4.5, 53.3], [-5.2, 57.5], [-2.0, 58.6],
    [-1.5, 55.2], [1.7, 52.5], [0.5, 50.8], [-5.5, 50.0],
  ],
  [
    [-10.2, 51.6], [-9.5, 54.4], [-6.0, 55.0], [-6.2, 52.2], [-10.2, 51.6],
  ],
  [
    [-4.5, 47.5], [20.5, 47.5], [32.0, 46.5], [35.0, 55.0], [28.0, 62.0],
    [18.0, 68.0], [6.0, 62.0], [8.5, 57.0], [9.0, 54.0], [4.5, 52.0],
    [1.5, 50.8], [-4.5, 48.5], [-4.5, 47.5],
  ],
  [
    [20.5, 39.6], [23.5, 37.8], [26.0, 40.5], [30.0, 41.2], [36.0, 36.5],
    [35.0, 31.5], [20.5, 32.5], [20.5, 39.6],
  ],
  [
    [-17.5, 14.7], [-17.5, 4.0], [20.5, 4.0], [32.0, 4.0], [42.0, 12.0],
    [38.0, 22.0], [33.0, 31.0], [20.5, 32.5], [20.5, 4.0], [10.0, 4.0],
    [9.0, -6.0], [14.0, -22.0], [19.0, -34.0], [28.0, -32.0], [35.0, -22.0],
    [40.0, -5.0], [32.0, 4.0], [-17.5, 4.0],
  ],
];

const DEG2RAD = Math.PI / 180;

interface WindParticle {
  lon: number;
  lat: number;
  age: number;
  maxAge: number;
}

function projectOrtho(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number,
  cx: number,
  cy: number,
  R: number
): { x: number; y: number; visible: boolean; z: number } {
  const lam = lon * DEG2RAD;
  const phi = lat * DEG2RAD;
  const lam0 = centerLon * DEG2RAD;
  const phi0 = centerLat * DEG2RAD;
  const dLam = lam - lam0;

  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosPhi0 = Math.cos(phi0);
  const sinPhi0 = Math.sin(phi0);

  const z = sinPhi0 * sinPhi + cosPhi0 * cosPhi * Math.cos(dLam);
  const x = cx + R * cosPhi * Math.sin(dLam);
  const y = cy - R * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * Math.cos(dLam));
  return { x, y, visible: z >= -0.02, z };
}

export interface FlatChartCanvasProps {
  mode: 'flat' | 'globe-fallback';
  progress: number;
  showWind: boolean;
  showCurrents: boolean;
  showStorms: boolean;
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
  liveTrackerMode?: boolean;
  liveTrackerSnapshot?: LiveTrackerSnapshot | null;
}

/**
 * Sunlit Bathymetric Hydrographic Flat Chart (and automatic 2D orthographic
 * canvas globe fallback when WebGL2 is unavailable).
 */
export default function FlatChartCanvas({
  mode,
  progress,
  showWind,
  showCurrents,
  showStorms,
  activePortIndex,
  onSelectPort,
  liveTrackerMode = false,
  liveTrackerSnapshot = null,
}: FlatChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isGlobeFallback = mode === 'globe-fallback';

  const cameraRef = useRef({
    lon: -56,
    lat: 27,
    targetLon: -56,
    targetLat: 27,
    zoom: 1.0,
    targetZoom: 1.0,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    dragDistance: 0,
  });

  const [zoomDisplay, setZoomDisplay] = useState(1);

  useEffect(() => {
    const leg = PASSAGE_LEGS[activePortIndex] || PASSAGE_LEGS[0];
    const targetLon =
      activePortIndex === 0
        ? -64
        : Math.max(-108, Math.min(8, leg.lon * 0.72 - 14));
    const targetLat = Math.max(14, Math.min(38, leg.lat * 0.7 + 8));

    cameraRef.current.targetLon = targetLon;
    cameraRef.current.targetLat = targetLat;
  }, [activePortIndex]);

  const windParticlesRef = useRef<WindParticle[]>([]);

  useEffect(() => {
    const particles: WindParticle[] = [];
    for (let i = 0; i < 190; i++) {
      particles.push({
        lon: -125 + Math.random() * 145,
        lat: 6 + Math.random() * 41,
        age: Math.random() * 100,
        maxAge: 75 + Math.random() * 85,
      });
    }
    windParticlesRef.current = particles;
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isGlobeFallback) return;
    const cam = cameraRef.current;
    cam.isDragging = true;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    cam.dragDistance = 0;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cam = cameraRef.current;
    if (!cam.isDragging || !isGlobeFallback) return;
    const dx = e.clientX - cam.lastX;
    const dy = e.clientY - cam.lastY;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    cam.dragDistance += Math.hypot(dx, dy);

    const sensitivity = 0.34 / cam.zoom;
    cam.targetLon = Math.max(-145, Math.min(38, cam.targetLon - dx * sensitivity));
    cam.targetLat = Math.max(-18, Math.min(58, cam.targetLat + dy * sensitivity));
    cam.lon = cam.targetLon;
    cam.lat = cam.targetLat;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cam = cameraRef.current;
    if (cam.isDragging) {
      cam.isDragging = false;
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isGlobeFallback && cameraRef.current.dragDistance > 6) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const W = rect.width;
    const H = rect.height;

    let closestIdx = -1;
    let closestDist = 28;

    if (isGlobeFallback) {
      const cam = cameraRef.current;
      const cx = W * 0.52;
      const cy = H * 0.54;
      const R = Math.min(W, H) * 0.455 * cam.zoom;
      PASSAGE_LEGS.forEach((leg, i) => {
        const pt = projectOrtho(leg.lon, leg.lat, cam.lon, cam.lat, cx, cy, R);
        if (!pt.visible) return;
        const d = Math.hypot(clickX - pt.x, clickY - pt.y);
        if (d < closestDist) {
          closestDist = d;
          closestIdx = i;
        }
      });
    } else {
      PASSAGE_LEGS.forEach((leg, i) => {
        const pt = projFlat(leg.lon, leg.lat, W, H);
        const d = Math.hypot(clickX - pt.x, clickY - pt.y);
        if (d < closestDist) {
          closestDist = d;
          closestIdx = i;
        }
      });
    }

    if (closestIdx !== -1) {
      onSelectPort(closestIdx);
    }
  };

  const adjustZoom = (delta: number) => {
    const next = Math.max(
      0.85,
      Math.min(1.65, Number((cameraRef.current.targetZoom + delta).toFixed(2)))
    );
    cameraRef.current.targetZoom = next;
    setZoomDisplay(next);
  };

  const resetView = () => {
    cameraRef.current.targetLon = -58;
    cameraRef.current.targetLat = 27;
    cameraRef.current.targetZoom = 1.0;
    setZoomDisplay(1);
  };

  const renderStateRef = useRef({
    progress,
    showWind,
    showCurrents,
    showStorms,
    activePortIndex,
    isGlobeFallback,
    liveTrackerMode,
    liveTrackerSnapshot,
  });
  renderStateRef.current = {
    progress,
    showWind,
    showCurrents,
    showStorms,
    activePortIndex,
    isGlobeFallback,
    liveTrackerMode,
    liveTrackerSnapshot,
  };

  useEffect(() => {
    let animId: number;
    let frame = 0;

    const render = () => {
      frame++;
      const {
        progress: curProgress,
        showWind: curShowWind,
        showCurrents: curShowCurrents,
        showStorms: curShowStorms,
        activePortIndex: curActivePortIndex,
        isGlobeFallback: curIsGlobeFallback,
        liveTrackerMode: curLiveTrackerMode,
        liveTrackerSnapshot: curLiveTrackerSnapshot,
      } = renderStateRef.current;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        animId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = container.getBoundingClientRect();
      const W = Math.max(300, Math.round(rect.width));
      const H = Math.max(300, Math.round(rect.height));

      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W, H);

      const boat = getBoatPosition(curProgress, ROUTE_TRACK, PORT_TRACK_INDICES);
      const curLeg = getCurrentLegFromProgress(curProgress, PASSAGE_LEGS);
      const monthNum = curLeg.monthNum;

      if (curIsGlobeFallback) {
        const cam = cameraRef.current;
        if (!cam.isDragging) {
          cam.lon += (cam.targetLon - cam.lon) * 0.065;
          cam.lat += (cam.targetLat - cam.lat) * 0.065;
        }
        cam.zoom += (cam.targetZoom - cam.zoom) * 0.1;

        const cx = W * 0.52;
        const cy = H * 0.54;
        const R = Math.min(W, H) * 0.455 * cam.zoom;

        const halo = ctx.createRadialGradient(
          cx - R * 0.25,
          cy - R * 0.25,
          R * 0.72,
          cx,
          cy,
          R * 1.18
        );
        halo.addColorStop(0, 'rgba(165, 206, 212, 0.28)');
        halo.addColorStop(0.68, 'rgba(27, 87, 110, 0.12)');
        halo.addColorStop(1, 'rgba(242, 244, 231, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();

        const oceanGrad = ctx.createRadialGradient(
          cx - R * 0.36,
          cy - R * 0.34,
          R * 0.08,
          cx + R * 0.1,
          cy + R * 0.1,
          R * 1.18
        );
        oceanGrad.addColorStop(0, '#59B1B8');
        oceanGrad.addColorStop(0.28, '#2E7E90');
        oceanGrad.addColorStop(0.62, '#13516B');
        oceanGrad.addColorStop(0.88, '#0A354B');
        oceanGrad.addColorStop(1, '#051F2E');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

        if (curShowStorms) {
          STORM_ZONES.forEach((zone) => {
            const heat = getStormHeat(monthNum, zone.basin);
            const p = projectOrtho(zone.lon, zone.lat, cam.lon, cam.lat, cx, cy, R);
            if (!p.visible) return;
            const pulse = 1 + 0.06 * Math.sin(frame * 0.06);
            const rad = R * (zone.radiusLon / 64) * pulse;
            const sg = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, rad);
            if (heat > 0.35) {
              sg.addColorStop(0, `rgba(216, 79, 41, ${0.42 * heat})`);
              sg.addColorStop(1, 'rgba(216, 79, 41, 0)');
            } else {
              sg.addColorStop(0, 'rgba(27, 122, 94, 0.22)');
              sg.addColorStop(1, 'rgba(27, 122, 94, 0)');
            }
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        const allPolys = [...GLOBE_EXTRA_POLYGONS, ...LAND_POLYGONS];
        const landGrad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        landGrad.addColorStop(0, '#E8DFBE');
        landGrad.addColorStop(0.45, '#96A679');
        landGrad.addColorStop(0.85, '#59745B');
        landGrad.addColorStop(1, '#365047');

        allPolys.forEach((poly) => {
          let visibleCount = 0;
          const pts = poly.map(([lon, lat]) => {
            const p = projectOrtho(lon, lat, cam.lon, cam.lat, cx, cy, R);
            if (p.visible) visibleCount++;
            return p;
          });
          if (visibleCount < 2) return;
          ctx.beginPath();
          pts.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.closePath();
          ctx.fillStyle = landGrad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(242, 244, 231, 0.36)';
          ctx.lineWidth = 1;
          ctx.stroke();
        });

        if (curShowCurrents) {
          OCEAN_CURRENTS.forEach((curr) => {
            ctx.save();
            ctx.strokeStyle = 'rgba(165, 206, 212, 0.55)';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([8, 8]);
            ctx.lineDashOffset = -(frame * 0.55);
            ctx.beginPath();
            let started = false;
            curr.points.forEach(([lon, lat]) => {
              const p = projectOrtho(lon, lat, cam.lon, cam.lat, cx, cy, R);
              if (p.visible) {
                if (!started) {
                  ctx.moveTo(p.x, p.y);
                  started = true;
                } else {
                  ctx.lineTo(p.x, p.y);
                }
              }
            });
            ctx.stroke();
            ctx.restore();
          });
        }

        if (curShowWind) {
          ctx.strokeStyle = 'rgba(242, 248, 250, 0.42)';
          ctx.lineWidth = 1.1;
          windParticlesRef.current.forEach((pt) => {
            const v = getWindVectorAt(pt.lon, pt.lat, monthNum);
            const oldLon = pt.lon;
            const oldLat = pt.lat;
            pt.lon += v.dx * 0.35;
            pt.lat += v.dy * 0.35;
            pt.age += 1;
            if (pt.age > pt.maxAge || pt.lon < -126 || pt.lon > 22 || pt.lat < 4 || pt.lat > 47) {
              pt.lon = -124 + Math.random() * 144;
              pt.lat = 6 + Math.random() * 40;
              pt.age = 0;
              return;
            }
            const p1 = projectOrtho(oldLon, oldLat, cam.lon, cam.lat, cx, cy, R);
            const p2 = projectOrtho(pt.lon, pt.lat, cam.lon, cam.lat, cx, cy, R);
            if (!p1.visible || !p2.visible) return;
            ctx.globalAlpha = Math.sin((pt.age / pt.maxAge) * Math.PI) * 0.65;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p1.x + (p2.x - p1.x) * 6.5, p1.y + (p2.y - p1.y) * 6.5);
            ctx.stroke();
          });
          ctx.globalAlpha = 1;
        }

        ctx.save();
        ctx.strokeStyle = 'rgba(235, 118, 82, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        let started = false;
        ROUTE_TRACK.forEach((pt) => {
          const p = projectOrtho(pt.lon, pt.lat, cam.lon, cam.lat, cx, cy, R);
          if (p.visible) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        });
        ctx.stroke();
        ctx.restore();

        PASSAGE_LEGS.forEach((leg, i) => {
          const p = projectOrtho(leg.lon, leg.lat, cam.lon, cam.lat, cx, cy, R);
          if (!p.visible) return;
          const isActive = i === curActivePortIndex;
          ctx.beginPath();
          ctx.arc(p.x, p.y, isActive ? 6 : 4, 0, Math.PI * 2);
          ctx.fillStyle = isActive ? '#D84F29' : '#F2F4E7';
          ctx.fill();
          ctx.strokeStyle = '#05202E';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        });

        // Actual GPS track & geo-pinned logbook dispatches on 2D globe fallback
        if (
          curLiveTrackerSnapshot &&
          (curLiveTrackerMode || curLiveTrackerSnapshot.hasUnderwayFixes)
        ) {
          if (curLiveTrackerSnapshot.track.length >= 2) {
            ctx.save();
            ctx.strokeStyle = '#1B7A5E';
            ctx.lineWidth = 3;
            ctx.beginPath();
            let startedLive = false;
            curLiveTrackerSnapshot.track.forEach((pt) => {
              const p = projectOrtho(pt.lon, pt.lat, cam.lon, cam.lat, cx, cy, R);
              if (p.visible) {
                if (!startedLive) {
                  ctx.moveTo(p.x, p.y);
                  startedLive = true;
                } else {
                  ctx.lineTo(p.x, p.y);
                }
              } else {
                startedLive = false;
              }
            });
            ctx.stroke();
            ctx.restore();
          }

          if (curLiveTrackerMode) {
            curLiveTrackerSnapshot.dispatches.forEach((d) => {
              const p = projectOrtho(d.lon, d.lat, cam.lon, cam.lat, cx, cy, R);
              if (!p.visible) return;
              ctx.beginPath();
              ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
              ctx.fillStyle = '#C39F58';
              ctx.fill();
              ctx.strokeStyle = '#09384E';
              ctx.lineWidth = 1.4;
              ctx.stroke();
            });
          }
        }

        const beaconLon = curLiveTrackerMode
          ? (curLiveTrackerSnapshot?.latestPosition?.lon ??
            curLiveTrackerSnapshot?.baselineTelemetry.lon ??
            boat.lon)
          : boat.lon;
        const beaconLat = curLiveTrackerMode
          ? (curLiveTrackerSnapshot?.latestPosition?.lat ??
            curLiveTrackerSnapshot?.baselineTelemetry.lat ??
            boat.lat)
          : boat.lat;

        const boatGlobe = projectOrtho(beaconLon, beaconLat, cam.lon, cam.lat, cx, cy, R);
        if (boatGlobe.visible) {
          ctx.beginPath();
          ctx.arc(boatGlobe.x, boatGlobe.y, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = curLiveTrackerMode ? '#1B7A5E' : '#09384E';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#C39F58';
          ctx.stroke();
        }

        ctx.restore();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(176, 139, 75, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        // ============================================================
        // FLAT SUNLIT BATHYMETRIC HYDROGRAPHIC CHART MODE
        // ============================================================
        const seaGrad = ctx.createLinearGradient(0, 0, W, H);
        seaGrad.addColorStop(0, '#D7EDF0');
        seaGrad.addColorStop(0.55, '#BBDDE4');
        seaGrad.addColorStop(1, '#9FC9D5');
        ctx.fillStyle = seaGrad;
        ctx.fillRect(0, 0, W, H);

        // Engraved Hydrographic Graticule Grid
        ctx.strokeStyle = 'rgba(9, 56, 78, 0.14)';
        ctx.lineWidth = 0.85;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(9, 56, 78, 0.62)';

        for (let lat = 10; lat <= 45; lat += 10) {
          const y = projFlat(-60, lat, W, H).y;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
          ctx.textAlign = 'left';
          ctx.fillText(`${lat}°N`, 10, y - 4);
        }
        for (let lon = -120; lon <= 15; lon += 15) {
          const x = projFlat(lon, 25, W, H).x;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
          const lbl = lon === 0 ? '0°' : lon < 0 ? `${Math.abs(lon)}°W` : `${lon}°E`;
          ctx.textAlign = 'left';
          ctx.fillText(lbl, x + 4, 15);
        }

        // Storm Zones on Flat Chart
        if (curShowStorms) {
          STORM_ZONES.forEach((zone) => {
            const heat = getStormHeat(monthNum, zone.basin);
            const c = projFlat(zone.lon, zone.lat, W, H);
            const edge = projFlat(zone.lon + zone.radiusLon, zone.lat, W, H);
            const pulse = 1 + 0.05 * Math.sin(frame * 0.06);
            const rx = Math.abs(edge.x - c.x) * pulse;
            const ry = rx * 0.54;

            ctx.save();
            ctx.beginPath();
            ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
            ctx.fillStyle =
              heat > 0.35
                ? `rgba(216, 79, 41, ${0.22 * heat})`
                : 'rgba(27, 122, 94, 0.14)';
            ctx.fill();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = heat > 0.35 ? '#D84F29' : '#1B7A5E';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.restore();
          });
        }

        // Sailcloth Parchment Continents
        LAND_POLYGONS.forEach((poly) => {
          ctx.beginPath();
          poly.forEach(([lon, lat], idx) => {
            const p = projFlat(lon, lat, W, H);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.closePath();
          ctx.fillStyle = '#EDE9D7';
          ctx.fill();
          ctx.strokeStyle = '#9A865D';
          ctx.lineWidth = 1.15;
          ctx.stroke();
        });

        SMALL_ISLANDS.forEach(([lon, lat, r]) => {
          const p = projFlat(lon, lat, W, H);
          ctx.fillStyle = '#E6DFC5';
          ctx.strokeStyle = '#9A865D';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(2, r), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // Ocean Currents on Flat Chart
        if (curShowCurrents) {
          OCEAN_CURRENTS.forEach((curr) => {
            ctx.save();
            ctx.strokeStyle = 'rgba(27, 87, 110, 0.45)';
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 8]);
            ctx.lineDashOffset = -(frame * 0.55);
            ctx.beginPath();
            curr.points.forEach(([lon, lat], idx) => {
              const p = projFlat(lon, lat, W, H);
              if (idx === 0) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
            });
            ctx.stroke();
            ctx.restore();
          });
        }

        // Animated Wind Vectors on Flat Chart
        if (curShowWind) {
          ctx.strokeStyle = 'rgba(9, 56, 78, 0.34)';
          ctx.lineWidth = 1.1;
          windParticlesRef.current.forEach((pt) => {
            const v = getWindVectorAt(pt.lon, pt.lat, monthNum);
            const oldLon = pt.lon;
            const oldLat = pt.lat;
            pt.lon += v.dx * 0.35;
            pt.lat += v.dy * 0.35;
            pt.age += 1;

            if (pt.age > pt.maxAge || pt.lon < -126 || pt.lon > 22 || pt.lat < 4 || pt.lat > 47) {
              pt.lon = -124 + Math.random() * 144;
              pt.lat = 6 + Math.random() * 40;
              pt.age = 0;
              return;
            }

            const p1 = projFlat(oldLon, oldLat, W, H);
            const p2 = projFlat(pt.lon, pt.lat, W, H);
            ctx.globalAlpha = Math.sin((pt.age / pt.maxAge) * Math.PI) * 0.7;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p1.x + (p2.x - p1.x) * 6, p1.y + (p2.y - p1.y) * 6);
            ctx.stroke();
          });
          ctx.globalAlpha = 1;
        }

        // Planned Route Track (Pelagic Dashed)
        ctx.save();
        ctx.strokeStyle = 'rgba(216, 79, 41, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ROUTE_TRACK.forEach((pt, idx) => {
          const p = projFlat(pt.lon, pt.lat, W, H);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();

        // Active Sailed Track (Deep Pelagic Navy)
        ctx.save();
        ctx.strokeStyle = '#09384E';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        const clampedProgress = Math.max(0, Math.min(1100, curProgress));
        const legIdx = Math.min(PORT_TRACK_INDICES.length - 2, Math.floor(clampedProgress / 100));
        const legFrac = (clampedProgress - legIdx * 100) / 100;
        const startTrackIdx = PORT_TRACK_INDICES[legIdx] ?? 0;
        const endTrackIdx = PORT_TRACK_INDICES[legIdx + 1] ?? startTrackIdx;
        const maxIdx = Math.max(
          0,
          Math.min(
            ROUTE_TRACK.length - 1,
            Math.floor(startTrackIdx + legFrac * (endTrackIdx - startTrackIdx))
          )
        );
        for (let i = 0; i <= maxIdx; i++) {
          const p = projFlat(ROUTE_TRACK[i].lon, ROUTE_TRACK[i].lat, W, H);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        const boatP = projFlat(boat.lon, boat.lat, W, H);
        ctx.lineTo(boatP.x, boatP.y);
        ctx.stroke();
        ctx.restore();

        // 12 Major Milestones on Flat Chart
        PASSAGE_LEGS.forEach((leg, i) => {
          const p = projFlat(leg.lon, leg.lat, W, H);
          const isActive = i === curActivePortIndex;
          const isVisited = i * 100 <= curProgress;

          if (isActive) {
            const pulseR = 10 + 4 * Math.sin(frame * 0.08);
            ctx.beginPath();
            ctx.arc(p.x, p.y, pulseR, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(216, 79, 41, 0.22)';
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, isActive ? 6 : 4, 0, Math.PI * 2);
          ctx.fillStyle = isActive ? '#D84F29' : isVisited ? '#09384E' : '#FAFBF4';
          ctx.fill();
          ctx.strokeStyle = '#09384E';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.font = isActive
            ? '700 11px "Public Sans", system-ui, sans-serif'
            : '600 9.5px "Public Sans", system-ui, sans-serif';
          ctx.fillStyle = isActive ? '#D84F29' : '#09384E';
          ctx.textAlign = 'center';
          const dy = i % 2 === 0 ? -11 : 16;
          ctx.fillText(leg.short, p.x, p.y + dy);
        });

        // Actual GPS track & geo-pinned logbook dispatches on Flat Chart
        if (
          curLiveTrackerSnapshot &&
          (curLiveTrackerMode || curLiveTrackerSnapshot.hasUnderwayFixes)
        ) {
          if (curLiveTrackerSnapshot.track.length >= 2) {
            ctx.save();
            ctx.strokeStyle = '#1B7A5E';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            curLiveTrackerSnapshot.track.forEach((pt, idx) => {
              const p = projFlat(pt.lon, pt.lat, W, H);
              if (idx === 0) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
            });
            ctx.stroke();
            ctx.restore();
          }

          if (curLiveTrackerMode) {
            curLiveTrackerSnapshot.dispatches.forEach((d) => {
              const p = projFlat(d.lon, d.lat, W, H);
              ctx.beginPath();
              ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
              ctx.fillStyle = '#C39F58';
              ctx.fill();
              ctx.strokeStyle = '#09384E';
              ctx.lineWidth = 1.4;
              ctx.stroke();
            });
          }
        }

        // Boat Marker on Flat Chart
        const flatBeaconPos = curLiveTrackerMode
          ? projFlat(
              curLiveTrackerSnapshot?.latestPosition?.lon ??
                curLiveTrackerSnapshot?.baselineTelemetry.lon ??
                boat.lon,
              curLiveTrackerSnapshot?.latestPosition?.lat ??
                curLiveTrackerSnapshot?.baselineTelemetry.lat ??
                boat.lat,
              W,
              H
            )
          : boatP;

        ctx.save();
        ctx.translate(flatBeaconPos.x, flatBeaconPos.y);
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fillStyle = curLiveTrackerMode ? '#1B7A5E' : '#D84F29';
        ctx.fill();
        ctx.strokeStyle = '#FAFBF4';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Crisp inner chart border
        ctx.strokeStyle = '#987B48';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, W - 2, H - 2);
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={handleCanvasClick}
        className={`h-full w-full block ${
          isGlobeFallback ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
        }`}
        aria-label="Interactive Bathymetric Chart showing S/V Sur La Mer's 9,350 NM voyage across 12 major milestones"
      />

      {isGlobeFallback && (
        <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-5 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => adjustZoom(0.15)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C39F58]/60 bg-[#09384E]/85 text-[#FAFBF4] hover:bg-[#09384E] transition-colors"
            title={`Zoom in (${Math.round(zoomDisplay * 100)}%)`}
            aria-label="Zoom in globe"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => adjustZoom(-0.15)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C39F58]/60 bg-[#09384E]/85 text-[#FAFBF4] hover:bg-[#09384E] transition-colors"
            title="Zoom out"
            aria-label="Zoom out globe"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C39F58]/60 bg-[#09384E]/85 text-[#FAFBF4] hover:bg-[#09384E] transition-colors"
            title="Reset globe view"
            aria-label="Reset globe camera"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
