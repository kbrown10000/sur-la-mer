'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  ROUTE_TRACK,
  PORT_TRACK_INDICES,
  OCEAN_CURRENTS,
  STORM_ZONES,
  LAND_POLYGONS,
  SMALL_ISLANDS,
} from '@/data/route-track';
import {
  projectMercator,
  getBoatPosition,
} from '@/lib/voyage-math';
import { PASSAGE_LEGS } from './passage-data';
import { PassageLeg } from '@/types/voyage';
import { Globe, Map as MapIcon, Plus, Minus, RotateCcw } from 'lucide-react';

function projFlat(lon: number, lat: number, W: number, H: number): { x: number; y: number } {
  const [x, y] = projectMercator(lon, lat, W, H);
  return { x, y };
}

function getCurrentLegFromProgress(progress: number, legs: PassageLeg[]): PassageLeg {
  const clamped = Math.max(0, Math.min(1100, progress));
  const idx = Math.min(legs.length - 1, Math.round(clamped / 100));
  return legs[idx] || legs[0];
}

function getStormHeat(monthNum: number, basin: string): number {
  const m = ((monthNum - 1) % 12) + 1; // 1..12
  if (basin === 'east_pacific') {
    // Eastern Pacific season: May 15 - Nov 30, peak Aug-Sep
    if (m >= 6 && m <= 10.5) return Math.min(1, Math.sin(((m - 5) / 6) * Math.PI));
    return 0.08;
  }
  // Atlantic & Caribbean season: Jun 1 - Nov 30, peak Aug-Oct
  if (m >= 6.5 && m <= 11) return Math.min(1, Math.sin(((m - 6) / 5.5) * Math.PI));
  return 0.06;
}

// Extended continental outlines specifically for full-hemisphere 3D Globe realism
const GLOBE_EXTRA_POLYGONS: [number, number][][] = [
  // Greenland
  [
    [-44, 60], [-51, 64], [-55, 70], [-60, 76], [-45, 81], [-22, 81],
    [-18, 74], [-25, 68], [-38, 63], [-44, 60],
  ],
  // Canada / Hudson / North Atlantic
  [
    [-126, 47.5], [-135, 56], [-150, 61], [-164, 60], [-160, 70], [-125, 70],
    [-95, 68], [-82, 62], [-64, 60], [-55, 52], [-60, 46.5], [-64, 47.5], [-126, 47.5],
  ],
  // Full South America continuation
  [
    [-78.5, 4.0], [-52.0, 4.0], [-48.0, 0.0], [-35.0, -6.0], [-38.5, -14.0],
    [-42.0, -23.0], [-53.0, -33.0], [-64.0, -42.0], [-69.0, -54.0],
    [-74.0, -48.0], [-72.0, -35.0], [-71.0, -18.0], [-81.0, -5.0], [-78.5, 4.0],
  ],
  // UK & Ireland
  [
    [-5.5, 50.0], [-3.0, 51.4], [-4.5, 53.3], [-5.2, 57.5], [-2.0, 58.6],
    [-1.5, 55.2], [1.7, 52.5], [0.5, 50.8], [-5.5, 50.0],
  ],
  [
    [-10.2, 51.6], [-9.5, 54.4], [-6.0, 55.0], [-6.2, 52.2], [-10.2, 51.6],
  ],
  // Northern Europe & Scandinavia
  [
    [-4.5, 47.5], [20.5, 47.5], [32.0, 46.5], [35.0, 55.0], [28.0, 62.0],
    [18.0, 68.0], [6.0, 62.0], [8.5, 57.0], [9.0, 54.0], [4.5, 52.0],
    [1.5, 50.8], [-4.5, 48.5], [-4.5, 47.5],
  ],
  // Greece / Turkey / Eastern Med
  [
    [20.5, 39.6], [23.5, 37.8], [26.0, 40.5], [30.0, 41.2], [36.0, 36.5],
    [35.0, 31.5], [20.5, 32.5], [20.5, 39.6],
  ],
  // West & Central Africa continuation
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

export interface OceanMapCanvasProps {
  progress: number;
  isPlaying: boolean;
  showWind: boolean;
  showCurrents: boolean;
  showStorms: boolean;
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
  mapMode?: 'globe' | 'flat';
  onMapModeChange?: (mode: 'globe' | 'flat') => void;
  compactHeight?: boolean;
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

export default function OceanMapCanvas({
  progress,
  showWind,
  showCurrents,
  showStorms,
  activePortIndex,
  onSelectPort,
  mapMode: controlledMapMode,
  onMapModeChange,
  compactHeight = false,
}: OceanMapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [internalMode, setInternalMode] = useState<'globe' | 'flat'>('globe');
  const mapMode = controlledMapMode ?? internalMode;

  const setMapMode = (mode: 'globe' | 'flat') => {
    setInternalMode(mode);
    onMapModeChange?.(mode);
  };

  // Interactive globe camera state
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
    userOverrode: false,
  });

  const [zoomDisplay, setZoomDisplay] = useState(1);

  // Smoothly fly camera toward active port when port changes
  useEffect(() => {
    const leg = PASSAGE_LEGS[activePortIndex] || PASSAGE_LEGS[0];
    // Frame the active milestone nicely while keeping the epic transatlantic arc in view
    const targetLon =
      activePortIndex === 0
        ? -64 // Overview showing California -> Panama -> Bermuda -> Azores -> Italy
        : Math.max(-108, Math.min(8, leg.lon * 0.72 - 14));
    const targetLat = Math.max(14, Math.min(38, leg.lat * 0.7 + 8));

    cameraRef.current.targetLon = targetLon;
    cameraRef.current.targetLat = targetLat;
    cameraRef.current.userOverrode = false;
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

  const getWindVectorAt = useCallback((lon: number, lat: number, monthNum: number) => {
    let dx = 0;
    let dy = 0;
    if (lon < -105 && lat > 16) {
      dx = 0.24;
      dy = -0.3;
    } else if (lon < -80 && lat < 19) {
      dx = -0.2;
      dy = -0.15;
    } else if (lon >= -88 && lon < -62 && lat < 27) {
      dx = -0.34;
      dy = -0.07;
    } else if (lat >= 31 && lon >= -72 && lon < -10) {
      dx = 0.42;
      dy = 0.08 + Math.sin(lon * 0.08) * 0.04;
    } else if (lon >= -10) {
      dx = 0.25;
      dy = -0.09;
    } else {
      dx = 0.14;
      dy = 0.05;
    }
    const seasonBoost = 1 + 0.14 * Math.sin(monthNum * 0.5);
    return { dx: dx * seasonBoost, dy: dy * seasonBoost };
  }, []);

  // Pointer drag-to-spin & click-to-select milestone
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mapMode !== 'globe') return;
    const cam = cameraRef.current;
    cam.isDragging = true;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    cam.dragDistance = 0;
    cam.userOverrode = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cam = cameraRef.current;
    if (!cam.isDragging || mapMode !== 'globe') return;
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
    if (cameraRef.current.dragDistance > 6) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const W = rect.width;
    const H = rect.height;

    let closestIdx = -1;
    let closestDist = 28;

    if (mapMode === 'globe') {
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
    const next = Math.max(0.85, Math.min(1.65, Number((cameraRef.current.targetZoom + delta).toFixed(2))));
    cameraRef.current.targetZoom = next;
    setZoomDisplay(next);
  };

  const resetView = () => {
    cameraRef.current.targetLon = -58;
    cameraRef.current.targetLat = 27;
    cameraRef.current.targetZoom = 1.0;
    cameraRef.current.userOverrode = false;
    setZoomDisplay(1);
  };

  useEffect(() => {
    let animId: number;
    let frame = 0;

    const render = () => {
      frame++;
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

      const boat = getBoatPosition(progress, ROUTE_TRACK, PORT_TRACK_INDICES);
      const curLeg = getCurrentLegFromProgress(progress, PASSAGE_LEGS);
      const monthNum = curLeg.monthNum;

      if (mapMode === 'globe') {
        // Smooth camera easing
        const cam = cameraRef.current;
        if (!cam.isDragging) {
          cam.lon += (cam.targetLon - cam.lon) * 0.065;
          cam.lat += (cam.targetLat - cam.lat) * 0.065;
        }
        cam.zoom += (cam.targetZoom - cam.zoom) * 0.1;

        const cx = W * 0.52;
        const cy = H * 0.54;
        const R = Math.min(W, H) * 0.455 * cam.zoom;

        // Subtle chartroom halo behind Earth
        const halo = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.72, cx, cy, R * 1.18);
        halo.addColorStop(0, 'rgba(130, 212, 224, 0.26)');
        halo.addColorStop(0.68, 'rgba(54, 118, 132, 0.12)');
        halo.addColorStop(1, 'rgba(242, 244, 231, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
        ctx.fill();

        // Clip everything inside the Earth sphere
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();

        // Sunlit Pelagic Ocean Sphere Gradient (upper-left sunlight, deep bathymetric teal lower-right)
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

        // Graticule Latitude / Longitude Lines on Sphere
        ctx.strokeStyle = 'rgba(230, 245, 247, 0.13)';
        ctx.lineWidth = 0.8;
        for (let lat = -45; lat <= 75; lat += 15) {
          ctx.beginPath();
          let started = false;
          for (let lon = -180; lon <= 180; lon += 4) {
            const p = projectOrtho(lon, lat, cam.lon, cam.lat, cx, cy, R);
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
          }
          ctx.stroke();
        }
        for (let lon = -180; lon < 180; lon += 15) {
          ctx.beginPath();
          let started = false;
          for (let lat = -75; lat <= 80; lat += 4) {
            const p = projectOrtho(lon, lat, cam.lon, cam.lat, cx, cy, R);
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
          }
          ctx.stroke();
        }

        // Storm Zones on 3D Globe
        if (showStorms) {
          STORM_ZONES.forEach((zone) => {
            const heat = getStormHeat(monthNum, zone.basin);
            const p = projectOrtho(zone.lon, zone.lat, cam.lon, cam.lat, cx, cy, R);
            if (!p.visible) return;
            const pulse = 1 + 0.06 * Math.sin(frame * 0.06);
            const rad = R * (zone.radiusLon / 64) * pulse;
            const sg = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, rad);
            if (heat > 0.35) {
              sg.addColorStop(0, `rgba(216, 79, 41, ${0.42 * heat})`);
              sg.addColorStop(0.65, `rgba(216, 79, 41, ${0.18 * heat})`);
              sg.addColorStop(1, 'rgba(216, 79, 41, 0)');
            } else {
              sg.addColorStop(0, 'rgba(46, 196, 152, 0.24)');
              sg.addColorStop(0.7, 'rgba(46, 196, 152, 0.08)');
              sg.addColorStop(1, 'rgba(46, 196, 152, 0)');
            }
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Draw Landmasses on 3D Globe (sunlit warm cartographic terrain)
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
          let started = false;
          pts.forEach((p) => {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          });
          ctx.closePath();
          ctx.fillStyle = landGrad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(242, 244, 231, 0.36)';
          ctx.lineWidth = 1.0;
          ctx.stroke();
        });

        // Small Islands on Globe
        SMALL_ISLANDS.forEach(([lon, lat, r]) => {
          const p = projectOrtho(lon, lat, cam.lon, cam.lat, cx, cy, R);
          if (!p.visible) return;
          ctx.fillStyle = '#DED6B6';
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1.8, r * 0.9), 0, Math.PI * 2);
          ctx.fill();
        });

        // Ocean Currents on Globe
        if (showCurrents) {
          OCEAN_CURRENTS.forEach((curr) => {
            ctx.save();
            ctx.strokeStyle = 'rgba(130, 232, 240, 0.48)';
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

        // Animated Wind Streamlines on Globe
        if (showWind) {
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
            const lifeAlpha = Math.sin((pt.age / pt.maxAge) * Math.PI);
            ctx.globalAlpha = lifeAlpha * 0.65;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p1.x + (p2.x - p1.x) * 6.5, p1.y + (p2.y - p1.y) * 6.5);
            ctx.stroke();
          });
          ctx.globalAlpha = 1;
        }

        // Full Planned Great-Circle Route (Warm Signal-Coral dashed glowing track)
        ctx.save();
        ctx.strokeStyle = 'rgba(235, 118, 82, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        let trackStarted = false;
        ROUTE_TRACK.forEach((pt) => {
          const p = projectOrtho(pt.lon, pt.lat, cam.lon, cam.lat, cx, cy, R);
          if (p.visible) {
            if (!trackStarted) {
              ctx.moveTo(p.x, p.y);
              trackStarted = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            trackStarted = false;
          }
        });
        ctx.stroke();
        ctx.restore();

        // Luminous Cyan Completed / Active Track Arc
        ctx.save();
        ctx.shadowColor = '#7DF2FF';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = '#79F0FA';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        const maxTrackFloat = Math.max(0, Math.min(ROUTE_TRACK.length - 1, (progress / 1100) * (ROUTE_TRACK.length - 1)));
        const maxIdx = Math.floor(maxTrackFloat);
        let sailedStarted = false;
        for (let i = 0; i <= maxIdx; i++) {
          const p = projectOrtho(ROUTE_TRACK[i].lon, ROUTE_TRACK[i].lat, cam.lon, cam.lat, cx, cy, R);
          if (p.visible) {
            if (!sailedStarted) {
              ctx.moveTo(p.x, p.y);
              sailedStarted = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          }
        }
        const boatGlobe = projectOrtho(boat.lon, boat.lat, cam.lon, cam.lat, cx, cy, R);
        if (boatGlobe.visible && sailedStarted) {
          ctx.lineTo(boatGlobe.x, boatGlobe.y);
        }
        ctx.stroke();
        ctx.restore();

        // Subtle Sunlight & Limb Atmospheric Shading Overlay
        const limbGrad = ctx.createRadialGradient(
          cx - R * 0.32,
          cy - R * 0.3,
          R * 0.48,
          cx,
          cy,
          R
        );
        limbGrad.addColorStop(0, 'rgba(255, 250, 224, 0.13)');
        limbGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0)');
        limbGrad.addColorStop(0.92, 'rgba(5, 28, 42, 0.25)');
        limbGrad.addColorStop(1, 'rgba(110, 212, 226, 0.48)');
        ctx.fillStyle = limbGrad;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

        // 12 Major Milestone Beacons on Globe
        PASSAGE_LEGS.forEach((leg, i) => {
          const p = projectOrtho(leg.lon, leg.lat, cam.lon, cam.lat, cx, cy, R);
          if (!p.visible) return;
          const isActive = i === activePortIndex;
          const isVisited = i * 100 <= progress;

          if (isActive) {
            const pulseR = 11 + 5 * Math.sin(frame * 0.09);
            ctx.beginPath();
            ctx.arc(p.x, p.y, pulseR, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(121, 240, 250, 0.28)';
            ctx.fill();
            ctx.strokeStyle = '#79F0FA';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, isActive ? 6.2 : 4.2, 0, Math.PI * 2);
          ctx.fillStyle = isActive ? '#D84F29' : isVisited ? '#79F0FA' : '#F2F4E7';
          ctx.fill();
          ctx.strokeStyle = '#05202E';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Clean strategic milestone labels (active + key oceanic waypoints)
          const showLabel = isActive || [0, 1, 4, 7, 8, 11].includes(i);
          if (showLabel) {
            ctx.font = isActive
              ? '700 12px "Public Sans", system-ui, sans-serif'
              : '600 11px "Public Sans", system-ui, sans-serif';
            const label = leg.short;
            const offsetY = i === 11 ? -14 : i === 7 ? 17 : i === 8 ? 18 : -11;
            const offsetX = i === 11 ? -34 : i === 0 ? 10 : 0;
            ctx.textAlign = i === 0 ? 'left' : 'center';
            ctx.fillStyle = 'rgba(5, 32, 46, 0.72)';
            ctx.fillText(label, p.x + offsetX + 1, p.y + offsetY + 1);
            ctx.fillStyle = isActive ? '#FAFBF4' : '#E3F0F0';
            ctx.fillText(label, p.x + offsetX, p.y + offsetY);
          }
        });

        // Animated Boat Dot / Hull on Globe
        if (boatGlobe.visible) {
          ctx.save();
          ctx.translate(boatGlobe.x, boatGlobe.y);
          ctx.shadowColor = '#79F0FA';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#09384E';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#79F0FA';
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore(); // end sphere clip

        // Outer crisp nautical rim ring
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
        if (showStorms) {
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
            ctx.fillStyle = heat > 0.35 ? `rgba(216, 79, 41, ${0.22 * heat})` : 'rgba(27, 122, 94, 0.14)';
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
        if (showCurrents) {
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
        if (showWind) {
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
        const maxTrackFloat = Math.max(0, Math.min(ROUTE_TRACK.length - 1, (progress / 1100) * (ROUTE_TRACK.length - 1)));
        const maxIdx = Math.floor(maxTrackFloat);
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
          const isActive = i === activePortIndex;
          const isVisited = i * 100 <= progress;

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

        // Boat Marker on Flat Chart
        ctx.save();
        ctx.translate(boatP.x, boatP.y);
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#D84F29';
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
  }, [progress, showWind, showCurrents, showStorms, activePortIndex, mapMode, getWindVectorAt]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full select-none overflow-hidden ${
        compactHeight ? 'h-[380px] sm:h-[460px]' : 'h-[430px] sm:h-[520px] lg:h-[580px]'
      } ${mapMode === 'flat' ? 'rounded-2xl border border-[#B08B4B] shadow-lg' : ''}`}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={handleCanvasClick}
        className={`h-full w-full block ${mapMode === 'globe' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        aria-label="Interactive 3D Globe and Bathymetric Chart showing S/V Sur La Mer's 9,350 NM voyage across 12 major milestones"
      />

      {/* Signature Brushed-Brass 3D GLOBE / FLAT CHART Switcher */}
      <div
        className="absolute top-3 right-3 sm:top-4 sm:right-5 z-20 inline-flex items-center rounded-full border-2 border-[#C39F58] bg-gradient-to-b from-[#9E7936] to-[#7B5D25] p-1 shadow-lg"
        role="group"
        aria-label="Map projection mode"
      >
        <button
          type="button"
          onClick={() => setMapMode('globe')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-[15px] tracking-[0.08em] transition-all ${
            mapMode === 'globe'
              ? 'bg-[#E5CC8F] text-[#09384E] shadow-sm'
              : 'text-[#FAFBF4]/90 hover:text-[#FAFBF4]'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>3D GLOBE</span>
        </button>
        <button
          type="button"
          onClick={() => setMapMode('flat')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-[15px] tracking-[0.08em] transition-all ${
            mapMode === 'flat'
              ? 'bg-[#E5CC8F] text-[#09384E] shadow-sm'
              : 'text-[#FAFBF4]/90 hover:text-[#FAFBF4]'
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
          <span>FLAT CHART</span>
        </button>
      </div>

      {/* Globe Interaction Controls (Zoom / Reset / Hint) */}
      {mapMode === 'globe' && (
        <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-5 z-20 flex items-center gap-1.5">
          <span className="hidden sm:inline-block rounded-full bg-[#09384E]/80 px-3 py-1 font-mono text-[10px] text-[#EDF1ED] backdrop-blur-sm">
            Drag globe to spin &bull; Click any beacon
          </span>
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
