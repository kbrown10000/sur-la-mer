'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  projectMercator,
  unprojectMercator,
  getBoatPosition,
  getWindVector,
} from '@/lib/voyage-math';
import { ROUTE_TRACK, PORT_TRACK_INDICES, OCEAN_CURRENTS, STORM_ZONES } from '@/data/route-track';
import { PASSAGE_LEGS } from './passage-data';

// Accurate nautical land polygons [lon, lat]
const LAND_POLYGONS: [number, number][][] = [
  // North & Central America
  [
    [-126, 47.5], [-124.4, 43.0], [-124.2, 40.4], [-122.5, 37.8], [-121.9, 36.6],
    [-120.6, 34.5], [-119.7, 34.4], [-118.4, 33.9], [-117.2, 32.7], [-116.6, 31.8],
    [-115.6, 29.6], [-114.2, 27.8], [-112.1, 24.8], [-109.9, 22.9], [-109.5, 23.4],
    [-110.4, 24.3], [-111.5, 26.2], [-113.0, 28.9], [-114.8, 31.6], [-113.5, 31.2],
    [-111.2, 27.9], [-109.3, 25.5], [-106.4, 23.2], [-105.4, 20.6], [-104.3, 19.1],
    [-101.6, 17.6], [-99.9, 16.8], [-96.5, 15.7], [-95.0, 16.2], [-92.2, 14.5],
    [-89.0, 13.5], [-87.5, 13.0], [-85.7, 11.0], [-85.2, 9.6], [-83.6, 8.6],
    [-82.8, 8.1], [-80.5, 7.3], [-79.5, 8.9], [-78.2, 8.3], [-77.3, 8.7],
    [-78.0, 9.2], [-79.9, 9.4], [-82.5, 9.4], [-83.7, 11.0], [-83.2, 15.0],
    [-86.0, 15.9], [-88.2, 15.9], [-88.2, 18.5], [-87.0, 21.4], [-90.4, 21.1],
    [-90.6, 19.8], [-92.5, 18.6], [-95.2, 18.8], [-97.8, 22.2], [-97.2, 26.0],
    [-95.0, 29.3], [-90.0, 29.1], [-88.5, 30.2], [-84.5, 29.8], [-82.6, 28.0],
    [-81.1, 25.2], [-80.1, 25.8], [-80.5, 28.5], [-81.4, 30.8], [-79.2, 33.4],
    [-75.5, 35.2], [-75.8, 37.5], [-74.0, 40.6], [-70.0, 41.8], [-67.0, 44.8],
    [-63.5, 44.6], [-60.0, 46.5], [-64.0, 47.5], [-126, 47.5]
  ],
  // South America (North Coast)
  [
    [-77.3, 8.7], [-75.5, 10.4], [-73.5, 11.3], [-71.5, 12.2], [-69.8, 11.5],
    [-67.0, 10.6], [-62.0, 10.6], [-58.5, 7.0], [-52.0, 4.0], [-78.5, 4.0], [-77.3, 8.7]
  ],
  // Cuba
  [[-84.9, 21.9], [-82.4, 23.1], [-79.5, 22.8], [-76.0, 21.2], [-74.2, 20.2], [-75.8, 19.9], [-77.8, 20.5], [-80.4, 21.8], [-83.0, 22.4], [-84.9, 21.9]],
  // Hispaniola
  [[-74.4, 18.4], [-72.8, 19.9], [-69.4, 19.3], [-68.4, 18.4], [-71.4, 17.6], [-72.8, 18.2], [-74.4, 18.4]],
  // Jamaica
  [[-78.3, 18.3], [-76.3, 18.1], [-76.2, 17.9], [-77.5, 17.8], [-78.3, 18.3]],
  // Puerto Rico
  [[-67.2, 18.4], [-65.6, 18.4], [-65.7, 18.0], [-67.1, 18.0]],
  // Europe (Iberia, France, Italy, Balkans)
  [
    [-9.2, 43.0], [-8.9, 41.2], [-9.4, 38.7], [-8.9, 37.0], [-7.4, 37.2],
    [-5.6, 36.0], [-4.4, 36.7], [-2.1, 36.8], [-0.4, 38.3], [0.2, 38.8],
    [1.2, 41.1], [3.2, 42.3], [3.8, 43.4], [5.4, 43.3], [7.5, 43.8],
    [8.9, 44.4], [10.3, 43.5], [11.2, 42.4], [12.3, 41.8], [14.2, 40.8],
    [14.7, 40.6], [15.8, 39.2], [15.7, 38.0], [16.5, 38.8], [17.1, 40.4],
    [18.5, 40.1], [17.2, 41.1], [16.0, 41.9], [14.1, 42.8], [13.5, 43.6],
    [12.3, 45.4], [13.8, 45.6], [14.4, 44.9], [16.4, 43.5], [19.4, 41.2],
    [20.5, 39.6], [20.5, 47.5], [-4.5, 47.5], [-1.7, 43.4], [-6.5, 43.6], [-9.2, 43.0]
  ],
  // Sicily
  [[12.4, 37.9], [15.6, 38.2], [15.1, 36.7], [13.4, 37.3], [12.4, 37.9]],
  // Sardinia
  [[8.2, 41.2], [9.8, 41.1], [9.6, 39.1], [8.4, 39.0], [8.2, 41.2]],
  // Corsica
  [[8.6, 42.5], [9.5, 42.9], [9.4, 41.4], [8.7, 41.6], [8.6, 42.5]],
  // Mallorca
  [[2.35, 39.6], [3.35, 39.9], [3.2, 39.3], [2.5, 39.45], [2.35, 39.6]],
  // Menorca
  [[3.8, 40.0], [4.3, 39.95], [4.15, 39.8], [3.85, 39.88]],
  // North & West Africa
  [
    [-17.5, 14.7], [-16.6, 19.5], [-16.2, 23.0], [-13.2, 27.8], [-9.6, 30.4],
    [-7.6, 33.6], [-5.8, 35.8], [-3.0, 35.2], [0.5, 36.2], [3.1, 36.8],
    [7.8, 36.9], [10.8, 37.2], [10.6, 35.0], [11.5, 33.2], [15.2, 32.3],
    [20.5, 32.5], [20.5, 4.0], [-17.5, 4.0], [-17.5, 14.7]
  ]
];

// Small island dots [lon, lat, radius]
const SMALL_ISLANDS: [number, number, number][] = [
  [-78.5, 26.6, 3.2], [-77.3, 25.0, 3.0], [-76.5, 24.2, 2.8], [-75.5, 23.4, 2.5], [-74.8, 22.4, 2.2],
  [-64.5, 18.4, 1.8], [-63.1, 18.1, 1.8], [-61.8, 17.1, 2.0], [-61.5, 16.2, 2.2],
  [-61.0, 14.6, 2.0], [-61.0, 13.9, 1.8], [-61.6, 12.1, 1.8], [-61.2, 10.6, 2.5],
  [-64.7, 32.35, 2.6], // Bermuda
  [-28.6, 38.53, 2.4], [-28.2, 38.45, 2.2], [-27.2, 38.7, 2.0], [-25.6, 37.75, 2.5], // Azores
  [-16.9, 32.7, 2.2], [-16.5, 28.2, 2.5], [-15.5, 28.0, 2.2], // Madeira & Canaries
  [-81.35, 19.3, 2.0] // Grand Cayman
];

interface Particle {
  x: number; // 0..1
  y: number; // 0..1
  age: number;
  maxAge: number;
}

interface OceanMapCanvasProps {
  progress: number;
  onProgressChange: (newProgress: number) => void;
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
}

export default function OceanMapCanvas({
  progress,
  onProgressChange,
  activePortIndex,
  onSelectPort,
}: OceanMapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Layer Toggles
  const [showWind, setShowWind] = useState(true);
  const [showCurrents, setShowCurrents] = useState(true);
  const [showHurricanes, setShowHurricanes] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  // Playback State
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0);
  const [hoveredPort, setHoveredPort] = useState<number | null>(null);
  const [tooltipData, setTooltipData] = useState<{
    x: number;
    y: number;
    port: typeof PASSAGE_LEGS[number];
  } | null>(null);

  // Ref to hold mutable animation state
  const animRef = useRef({
    tick: 0,
    progress: progress,
    isPlaying: false,
    speedMultiplier: 1.0,
    particles: [] as Particle[],
  });

  // Keep animRef in sync with props
  useEffect(() => {
    animRef.current.progress = progress;
  }, [progress]);

  useEffect(() => {
    animRef.current.isPlaying = isPlaying;
    animRef.current.speedMultiplier = speedMultiplier;
  }, [isPlaying, speedMultiplier]);

  // Initialize particles once
  useEffect(() => {
    const count = 300;
    const parts: Particle[] = [];
    for (let i = 0; i < count; i++) {
      parts.push({
        x: Math.random(),
        y: Math.random(),
        age: Math.floor(Math.random() * 60),
        maxAge: 45 + Math.floor(Math.random() * 35),
      });
    }
    animRef.current.particles = parts;
  }, []);

  // Main Canvas Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      const state = animRef.current;
      state.tick++;

      // Handle play animation advancement
      if (state.isPlaying) {
        let nextProg = state.progress + 0.45 * state.speedMultiplier;
        if (nextProg > 1100) {
          nextProg = 0; // loop
        }
        state.progress = nextProg;
        onProgressChange(nextProg);
      }

      // Responsive dimensions & HiDPI setup
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Current boat & season calculation
      const boat = getBoatPosition(state.progress, ROUTE_TRACK, PORT_TRACK_INDICES);
      const leg0 = PASSAGE_LEGS[boat.leg] || PASSAGE_LEGS[0];
      const leg1 = PASSAGE_LEGS[Math.min(11, boat.leg + 1)] || leg0;
      const currentMonth = leg0.monthNum + (leg1.monthNum - leg0.monthNum) * boat.frac;

      // 1. Deep Ocean Gradient
      const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
      oceanGrad.addColorStop(0, '#061320');
      oceanGrad.addColorStop(0.5, '#081726');
      oceanGrad.addColorStop(1, '#0a1d30');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Graticule (Lat/Lon Grid)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let lon = -120; lon <= 20; lon += 15) {
        const [x] = projectMercator(lon, 20, width, height);
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let lat = 10; lat <= 45; lat += 10) {
        const [, y] = projectMercator(0, lat, width, height);
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Tropic of Cancer dashed line (23.4°N)
      const [, tropicY] = projectMercator(0, 23.4, width, height);
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, tropicY);
      ctx.lineTo(width, tropicY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.6)';
      ctx.font = '10px monospace';
      ctx.fillText('TROPIC OF CANCER 23.4°N', 10, tropicY - 4);
      ctx.restore();

      // 3. Seasonal Hurricane / Storm Zones (pulsing heat clouds)
      if (showHurricanes) {
        const calMonth = (((currentMonth - 1) % 12) + 1);
        const epacRisk = calMonth >= 5.5 && calMonth <= 11.4
          ? Math.max(0.08, Math.sin(((calMonth - 5.2) / 6.3) * Math.PI))
          : 0.04;
        const atlRisk = calMonth >= 6.0 && calMonth <= 11.5
          ? Math.max(0.08, Math.sin(((calMonth - 5.8) / 5.8) * Math.PI))
          : 0.04;

        const drawStorm = (lon: number, lat: number, rLon: number, strength: number, label: string) => {
          const [cx, cy] = projectMercator(lon, lat, width, height);
          const [rx] = projectMercator(lon + rLon, lat, width, height);
          const rad = Math.abs(rx - cx) * (0.55 + strength * 0.55);
          const pulse = 1 + Math.sin(state.tick * 0.05) * 0.04;
          const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, rad * pulse);
          const alpha = 0.06 + strength * 0.28;
          g.addColorStop(0, `rgba(239, 68, 68, ${alpha.toFixed(2)})`);
          g.addColorStop(0.65, `rgba(249, 115, 22, ${(alpha * 0.4).toFixed(2)})`);
          g.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, rad * pulse, 0, Math.PI * 2);
          ctx.fill();

          if (strength > 0.2) {
            ctx.fillStyle = 'rgba(252, 165, 165, 0.85)';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(label, cx, cy);
            ctx.textAlign = 'left';
          }
        };

        drawStorm(-108, 16.5, 11, epacRisk, epacRisk > 0.35 ? '🌀 E. Pac Hurricane Belt' : '🌀 E. Pac (Tail-End)');
        drawStorm(-62, 20.5, 16, atlRisk, atlRisk > 0.35 ? '🌀 Atlantic Hurricane Belt' : '🌀 Atlantic (Off-Season)');
      }

      // 4. Animated Wind Streamlines
      if (showWind) {
        ctx.lineCap = 'round';
        for (let i = 0; i < state.particles.length; i++) {
          const p = state.particles[i];
          const px = p.x * width;
          const py = p.y * height;
          const [lon, lat] = unprojectMercator(px, py, width, height);
          const vec = getWindVector(lon, lat, currentMonth);
          const speed = 1.4;
          const nx = px + vec.u * speed;
          const ny = py + vec.v * speed;

          const lifeAlpha = Math.sin((p.age / p.maxAge) * Math.PI);
          ctx.strokeStyle = '#38bdf8';
          ctx.globalAlpha = Math.max(0.04, lifeAlpha * 0.75);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + vec.u * 7.5, py + vec.v * 7.5);
          ctx.stroke();

          p.x = nx / width;
          p.y = ny / height;
          p.age += 1;
          if (p.age > p.maxAge || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) {
            p.x = Math.random();
            p.y = Math.random();
            p.age = 0;
          }
        }
        ctx.globalAlpha = 1.0;

        // Azores High Pressure Swirl Center
        const m = (((currentMonth - 1) % 12) + 1);
        const summerF = Math.max(0, Math.sin(((m - 3) / 12) * Math.PI * 2));
        const [hx, hy] = projectMercator(-35 + summerF * 6, 31 + summerF * 4.5, width, height);
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(hx, hy, width * 0.075, height * 0.12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('H  AZORES HIGH', hx, hy + 4);
        ctx.restore();
      }

      // 5. Ocean Currents (Gulf Stream, Cal Current, Gibraltar Inflow)
      if (showCurrents) {
        OCEAN_CURRENTS.forEach((curr) => {
          ctx.save();
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -state.tick * 0.65;
          ctx.beginPath();
          curr.points.forEach(([lo, la], idx) => {
            const [x, y] = projectMercator(lo, la, width, height);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();

          // Current Name label at mid-point
          const midPt = curr.points[Math.floor(curr.points.length / 2)];
          const [lx, ly] = projectMercator(midPt[0], midPt[1], width, height);
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 10px monospace';
          ctx.fillText(`${curr.name} (+${curr.speedKts}kt)`, lx + 4, ly - 5);
          ctx.restore();
        });
      }

      // 6. Landmass Polygons & Islands
      ctx.fillStyle = '#142538';
      ctx.strokeStyle = '#233d59';
      ctx.lineWidth = 1.2;
      LAND_POLYGONS.forEach((poly) => {
        ctx.beginPath();
        poly.forEach(([lon, lat], idx) => {
          const [x, y] = projectMercator(lon, lat, width, height);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Small Islands
      SMALL_ISLANDS.forEach(([lon, lat, r]) => {
        const [x, y] = projectMercator(lon, lat, width, height);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // 7. Full Voyage Track (Future dashed line + Sailed solid glowing line)
      ctx.save();
      // Future dashed track
      ctx.beginPath();
      ROUTE_TRACK.forEach((pt, idx) => {
        const [x, y] = projectMercator(pt.lon, pt.lat, width, height);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 5]);
      ctx.stroke();

      // Sailed portion
      ctx.setLineDash([]);
      ctx.beginPath();
      const pIdx0 = PORT_TRACK_INDICES[boat.leg] ?? 0;
      const pIdx1 = PORT_TRACK_INDICES[Math.min(PORT_TRACK_INDICES.length - 1, boat.leg + 1)] ?? (ROUTE_TRACK.length - 1);
      const boatTrackLimit = pIdx0 + boat.frac * (pIdx1 - pIdx0);

      for (let i = 0; i <= Math.floor(boatTrackLimit); i++) {
        const [x, y] = projectMercator(ROUTE_TRACK[i].lon, ROUTE_TRACK[i].lat, width, height);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const [bx, by] = projectMercator(boat.lon, boat.lat, width, height);
      ctx.lineTo(bx, by);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3.2;
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 9;
      ctx.stroke();
      ctx.restore();

      // 8. 12 Canonical Port Beacons & Labels
      PASSAGE_LEGS.forEach((pt, i) => {
        const [x, y] = projectMercator(pt.lon, pt.lat, width, height);
        const isActive = i === activePortIndex;
        const isHovered = i === hoveredPort;
        const isReached = state.progress >= i * 100 - 2;

        // Glowing pulsing ring for active port
        if (isActive) {
          const ringR = 10 + Math.sin(state.tick * 0.1) * 3;
          ctx.beginPath();
          ctx.arc(x, y, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Port dot
        ctx.beginPath();
        ctx.arc(x, y, isActive || isHovered ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? '#f59e0b' : isReached ? '#10b981' : '#38bdf8';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#081726';
        ctx.stroke();

        // Label offset
        if (showLabels) {
          ctx.font = (isActive ? 'bold 11px' : '10px') + ' sans-serif';
          const label = `${i + 1}. ${pt.short}`;
          const offsets = [
            [8, -8], [8, 14], [-8, 16], [-12, 16], [8, 15],
            [-10, -10], [8, -8], [10, 4], [0, -13], [0, 18], [6, -10], [-14, 18],
          ];
          const [ox, oy] = offsets[i] || [8, -8];
          const lx = x + ox;
          const ly = y + oy;

          ctx.save();
          ctx.textAlign = ox < 0 ? 'right' : ox === 0 ? 'center' : 'left';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(8, 23, 38, 0.9)';
          ctx.strokeText(label, lx, ly);
          ctx.fillStyle = isActive ? '#f59e0b' : '#f1f5f9';
          ctx.fillText(label, lx, ly);
          ctx.restore();
        }
      });

      // 9. Animated Jeanneau 49 Sailboat Marker
      ctx.save();
      ctx.translate(bx, by);

      // Gold halo around boat
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      halo.addColorStop(0, 'rgba(245, 158, 11, 0.6)');
      halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();

      // Gentle heel oscillation
      const heel = Math.sin(state.tick * 0.08) * 0.07;
      ctx.rotate(heel);

      // Hull
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#081726';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-11, 3);
      ctx.lineTo(12, 3);
      ctx.lineTo(8, 7.5);
      ctx.lineTo(-9, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mainsail
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -14);
      ctx.quadraticCurveTo(-8, -6, -9, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Billowing Spinnaker / Genoa (Golden Yellow)
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(1, -13);
      ctx.quadraticCurveTo(13, -6, 10, 2);
      ctx.lineTo(1, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      ctx.restore();
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [showWind, showCurrents, showHurricanes, showLabels, activePortIndex, hoveredPort, onProgressChange]);

  // Mouse Move on Canvas for Hover Tooltip & Port Snapping
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let foundIdx: number | null = null;
    let minD = 22;

    PASSAGE_LEGS.forEach((pt, i) => {
      const [x, y] = projectMercator(pt.lon, pt.lat, rect.width, rect.height);
      const d = Math.hypot(mx - x, my - y);
      if (d < minD) {
        minD = d;
        foundIdx = i;
      }
    });

    setHoveredPort(foundIdx);

    if (foundIdx !== null) {
      setTooltipData({
        x: Math.min(rect.width - 240, Math.max(10, mx + 15)),
        y: Math.max(10, my - 85),
        port: PASSAGE_LEGS[foundIdx],
      });
    } else {
      setTooltipData(null);
    }
  }, []);

  const handleMouseLeave = useCallback(() => {
    setHoveredPort(null);
    setTooltipData(null);
  }, []);

  const handleCanvasClick = useCallback(() => {
    if (hoveredPort !== null) {
      onSelectPort(hoveredPort);
      onProgressChange(hoveredPort * 100);
    }
  }, [hoveredPort, onSelectPort, onProgressChange]);

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const cycleSpeed = () => {
    if (speedMultiplier === 1.0) setSpeedMultiplier(2.0);
    else if (speedMultiplier === 2.0) setSpeedMultiplier(3.5);
    else setSpeedMultiplier(1.0);
  };

  return (
    <div
      id="passage-command"
      ref={containerRef}
      className="rounded-2xl border border-[#182b3d] bg-[#081726] overflow-hidden shadow-2xl space-y-0"
    >
      {/* Chart Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#182b3d] bg-[#0b2239]/80 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <h2 className="text-xs sm:text-sm font-bold text-white tracking-wide uppercase">
            Trans-Oceanic Mercator Ocean Chart &amp; Wind Streamlines
          </h2>
        </div>

        {/* Layer Toggles */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#182b3d] bg-[#081726]/80 px-2.5 py-1 text-slate-300 hover:text-white cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showWind}
              onChange={(e) => setShowWind(e.target.checked)}
              className="accent-[#38bdf8] rounded"
            />
            <span>Wind Vectors</span>
          </label>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#182b3d] bg-[#081726]/80 px-2.5 py-1 text-slate-300 hover:text-white cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showCurrents}
              onChange={(e) => setShowCurrents(e.target.checked)}
              className="accent-[#f59e0b] rounded"
            />
            <span>Currents</span>
          </label>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#182b3d] bg-[#081726]/80 px-2.5 py-1 text-slate-300 hover:text-white cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showHurricanes}
              onChange={(e) => setShowHurricanes(e.target.checked)}
              className="accent-rose-500 rounded"
            />
            <span>Storm Zones</span>
          </label>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#182b3d] bg-[#081726]/80 px-2.5 py-1 text-slate-300 hover:text-white cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="accent-[#38bdf8] rounded"
            />
            <span>Port Labels</span>
          </label>
        </div>
      </div>

      {/* Main Interactive Canvas */}
      <div className="relative w-full overflow-x-auto no-scrollbar bg-[#061320]">
        <div className="min-w-[700px] relative">
          <canvas
            ref={canvasRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={handleCanvasClick}
            className="w-full block cursor-pointer"
            style={{ aspectRatio: '2.25 / 1' }}
          />

          {/* Hover Tooltip */}
          {tooltipData && (
            <div
              className="pointer-events-none absolute z-30 rounded-xl border border-[#1e3a54] bg-[#081726]/95 p-3 text-xs shadow-2xl backdrop-blur-md max-w-[240px]"
              style={{ left: `${tooltipData.x}px`, top: `${tooltipData.y}px` }}
            >
              <div className="flex items-center gap-1.5 font-bold text-white">
                <span className="text-amber-400 font-mono">#{tooltipData.port.id + 1}</span>
                <span>{tooltipData.port.name}</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#38bdf8]">
                {tooltipData.port.monthLabel} • {tooltipData.port.cumNM.toLocaleString()} NM total
              </div>
              <div className="mt-1 text-[11px] text-slate-300">
                Wind: {tooltipData.port.windDir} {tooltipData.port.windMin}–{tooltipData.port.windMax} kts
              </div>
              <div className="mt-1 text-[10px] text-emerald-400 font-semibold">
                Fun Index: {tooltipData.port.funIndex}/100 • Click to Inspect
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Scrubber & Playback Controls Bar */}
      <div className="border-t border-[#182b3d] bg-[#0b2239] px-4 py-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        {/* Play / Speed Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={togglePlay}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition shadow ${
              isPlaying
                ? 'bg-amber-500 text-[#081726] hover:bg-amber-400'
                : 'bg-[#38bdf8] text-[#081726] hover:bg-[#38bdf8]/90'
            }`}
          >
            <span>{isPlaying ? '⏸ Pause' : '▶ Sail Voyage'}</span>
          </button>

          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded-lg border border-[#1e3a54] bg-[#081726] px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-200 hover:border-[#38bdf8] transition"
            title="Cycle Voyage Speed"
          >
            {speedMultiplier.toFixed(1)}×
          </button>

          <span className="text-xs font-mono text-slate-400 hidden sm:inline">
            Leg {Math.min(11, Math.floor(progress / 100)) + 1} of 12
          </span>
        </div>

        {/* Scrubber Slider */}
        <div className="flex-1 flex flex-col gap-1 min-w-[200px]">
          <input
            type="range"
            min="0"
            max="1100"
            step="1"
            value={Math.round(progress)}
            onChange={(e) => {
              const val = Number(e.target.value);
              onProgressChange(val);
              const leg = Math.min(11, Math.floor(val / 100));
              onSelectPort(leg);
            }}
            className="w-full accent-[#38bdf8] cursor-pointer h-1.5 bg-[#182b3d] rounded-lg"
            aria-label="Voyage passage progress scrubber"
          />
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-0.5">
            <span>OCT (SB)</span>
            <span>NOV (CABO)</span>
            <span>FEB (PAN)</span>
            <span>MAR (BAH)</span>
            <span>MAY (AZR)</span>
            <span>AUG (ITA)</span>
          </div>
        </div>

        {/* Quick Port Jump Pills */}
        <div className="hidden lg:flex items-center gap-1 shrink-0">
          {PASSAGE_LEGS.map((p, idx) => (
            <button
              key={p.short}
              onClick={() => {
                onSelectPort(idx);
                onProgressChange(idx * 100);
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-mono transition ${
                activePortIndex === idx
                  ? 'bg-[#38bdf8] text-[#081726] font-bold shadow'
                  : 'text-slate-400 hover:text-white hover:bg-[#182b3d]'
              }`}
            >
              {p.short.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
