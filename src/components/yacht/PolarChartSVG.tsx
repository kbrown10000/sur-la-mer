'use client';

import React, { useState } from 'react';
import { JEANNEAU_49_POLARS } from '@/data/yacht-specs';
import {
  interpolatePolarSpeed,
  getPointOfSailName,
  getOptimalSailConfiguration,
  estimateDailyPassageRunNM,
  calculateVesselHeelAngle,
} from '@/lib/polar-math';
import { Gauge, Wind, Compass, Sparkles, Sliders } from 'lucide-react';

const TWS_COLORS: Record<number, { stroke: string; fill: string; label: string; text: string }> = {
  10: { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.12)', label: '10 kts TWS (Light Trades)', text: 'text-sky-400' },
  15: { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.12)', label: '15 kts TWS (Moderate Breeze)', text: 'text-emerald-400' },
  20: { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.12)', label: '20 kts TWS (Fresh Breeze)', text: 'text-amber-400' },
  25: { stroke: '#f43f5e', fill: 'rgba(244, 63, 94, 0.12)', label: '25 kts TWS (Strong Ocean Trades)', text: 'text-rose-400' },
};

export function PolarChartSVG() {
  const [activeTwa, setActiveTwa] = useState<number>(90);
  const [selectedTws, setSelectedTws] = useState<number | 'all'>('all');
  const [isHovering, setIsHovering] = useState<boolean>(false);

  // SVG Geometry Constants
  const width = 640;
  const height = 560;
  const cx = 320;
  const cy = 270;
  const maxRadius = 220;
  const maxSpeedKts = 11; // 11 kts outer ring

  // Polar to Cartesian conversion
  // theta=0 is top (North / head to wind).
  // Starboard tack goes clockwise (positive x), Port tack goes counter-clockwise (negative x).
  const polarToXY = (twaDeg: number, speedKts: number, isPort = false) => {
    const r = (speedKts / maxSpeedKts) * maxRadius;
    const rad = (twaDeg * Math.PI) / 180;
    const x = cx + (isPort ? -1 : 1) * r * Math.sin(rad);
    const y = cy - r * Math.cos(rad) * -1; // angle 0 is up, angle 180 is down
    return { x, y };
  };

  // Build SVG path for a specific TWS curve across 40° to 180°
  const buildPolarCurve = (tws: number) => {
    const points: Array<{ x: number; y: number }> = [];

    // Starboard side from 40 to 180
    for (let twa = 38; twa <= 180; twa += 2) {
      const spd = interpolatePolarSpeed(twa, tws);
      points.push(polarToXY(twa, spd, false));
    }

    // Connect across 180 to Port side 180 back to 38
    const portPoints: Array<{ x: number; y: number }> = [];
    for (let twa = 180; twa >= 38; twa -= 2) {
      const spd = interpolatePolarSpeed(twa, tws);
      portPoints.push(polarToXY(twa, spd, true));
    }

    const all = [...points, ...portPoints];
    if (all.length === 0) return '';

    return `M ${all[0].x},${all[0].y} ` + all.slice(1).map(p => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') + ' Z';
  };

  // Speed at active cursor
  const speed10 = interpolatePolarSpeed(activeTwa, 10);
  const speed15 = interpolatePolarSpeed(activeTwa, 15);
  const speed20 = interpolatePolarSpeed(activeTwa, 20);
  const speed25 = interpolatePolarSpeed(activeTwa, 25);

  const displaySpeed = selectedTws === 'all'
    ? speed15
    : interpolatePolarSpeed(activeTwa, selectedTws as number);

  const activeTwsForGuidance = selectedTws === 'all' ? 15 : (selectedTws as number);
  const sailConfig = getOptimalSailConfiguration(activeTwa, activeTwsForGuidance);
  const pointOfSail = getPointOfSailName(activeTwa);
  const dailyRun = estimateDailyPassageRunNM(displaySpeed);
  const heelAngle = calculateVesselHeelAngle(activeTwa, activeTwsForGuidance);

  // Concentric speed circles
  const speedRings = [2, 4, 6, 8, 10];
  const angleRays = [30, 45, 60, 90, 120, 150, 180];

  return (
    <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-2xl">
      {/* Title & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-[#1e3a54]">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Gauge className="w-4 h-4 text-cyan-400" />
            <span>Velocity Prediction Program (VPP)</span>
          </div>
          <h2 className="text-2xl font-bold text-white">Jeanneau 49 Polar Target Speeds</h2>
          <p className="text-slate-400 text-sm mt-1">
            Briand hull polars mapping target boat speed ($V_b$) across True Wind Angles ($40^\circ$ to $180^\circ$) and wind strengths.
          </p>
        </div>

        {/* TWS Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedTws('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              selectedTws === 'all'
                ? 'bg-cyan-500 text-[#081726] font-semibold'
                : 'bg-[#0e2a47] text-slate-300 hover:bg-[#18395e] border border-[#1e3a54]'
            }`}
          >
            All Wind Speeds
          </button>
          {[10, 15, 20, 25].map((tws) => (
            <button
              key={tws}
              onClick={() => setSelectedTws(tws)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                selectedTws === tws
                  ? 'bg-slate-800 font-bold border-cyan-400 ring-1 ring-cyan-400'
                  : 'bg-[#0e2a47] text-slate-300 border-[#1e3a54] hover:bg-[#18395e]'
              } ${TWS_COLORS[tws].text}`}
            >
              {tws} kts TWS
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Layout: Polar Radial Diagram + Live Telemetry Readout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: SVG Polar Plot */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="relative w-full max-w-[560px] aspect-square flex items-center justify-center">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-full select-none"
              role="img"
              aria-label="Radial Polar Diagram for Jeanneau 49"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;
                const scaleX = width / rect.width;
                const scaleY = height / rect.height;
                const svgX = mouseX * scaleX - cx;
                const svgY = mouseY * scaleY - cy;
                // Calculate angle from straight up (0°)
                // atan2(y, x): positive y is down, positive x is right
                const rad = Math.atan2(svgX, svgY);
                let deg = Math.round((Math.abs(rad) * 180) / Math.PI);
                deg = Math.max(38, Math.min(180, deg));
                setActiveTwa(deg);
                setIsHovering(true);
              }}
              onMouseLeave={() => setIsHovering(false)}
            >
              <defs>
                {/* No go zone shading */}
                <linearGradient id="noGoGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0.05" />
                </linearGradient>
              </defs>

              {/* No-Go Zone Cone (0° to 38° symmetric) */}
              <path
                d={`M ${cx},${cy} 
                   L ${cx + maxRadius * Math.sin((38 * Math.PI) / 180)},${cy - maxRadius * Math.cos((38 * Math.PI) / 180) * -1} 
                   A ${maxRadius} ${maxRadius} 0 0 0 ${cx - maxRadius * Math.sin((38 * Math.PI) / 180)},${cy - maxRadius * Math.cos((38 * Math.PI) / 180) * -1} 
                   Z`}
                fill="url(#noGoGrad)"
                stroke="#ef4444"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.6"
              />
              <text x={cx} y={cy - maxRadius * 0.4} fill="#f87171" fontSize="10" textAnchor="middle" fontWeight="bold">
                NO-GO ZONE (&lt; 38°)
              </text>

              {/* Concentric Speed Rings */}
              {speedRings.map((kts) => {
                const r = (kts / maxSpeedKts) * maxRadius;
                return (
                  <g key={kts}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill="none"
                      stroke="#1e3a54"
                      strokeWidth={kts === 8 ? '1.5' : '1'}
                      strokeDasharray={kts === 8 ? 'none' : '2 4'}
                    />
                    <text
                      x={cx + 6}
                      y={cy + r - 3}
                      fill="#64748b"
                      fontSize="9"
                      fontWeight="bold"
                    >
                      {kts} kts
                    </text>
                  </g>
                );
              })}

              {/* Radial Angle Rays */}
              {angleRays.map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const x1 = cx + maxRadius * Math.sin(rad);
                const y1 = cy + maxRadius * Math.cos(rad);
                const x2 = cx - maxRadius * Math.sin(rad);
                const y2 = cy + maxRadius * Math.cos(rad);

                return (
                  <g key={deg}>
                    {/* Starboard ray */}
                    <line x1={cx} y1={cy} x2={x1} y2={y1} stroke="#1e3a54" strokeWidth="1" opacity="0.7" />
                    {/* Port ray */}
                    {deg < 180 && (
                      <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#1e3a54" strokeWidth="1" opacity="0.7" />
                    )}
                    {/* Label */}
                    <text
                      x={x1 + 10 * Math.sin(rad)}
                      y={y1 + 12 * Math.cos(rad)}
                      fill="#94a3b8"
                      fontSize="10"
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      {deg}°
                    </text>
                  </g>
                );
              })}

              {/* Polar Curves for TWS 10, 15, 20, 25 */}
              {([10, 15, 20, 25] as const).map((tws) => {
                const isSelected = selectedTws === 'all' || selectedTws === tws;
                const colorInfo = TWS_COLORS[tws];
                const pathD = buildPolarCurve(tws);

                return (
                  <g key={tws} opacity={isSelected ? 1 : 0.15} className="transition-opacity duration-300">
                    <path
                      d={pathD}
                      fill={selectedTws === tws ? colorInfo.fill : 'none'}
                      stroke={colorInfo.stroke}
                      strokeWidth={selectedTws === tws ? '3.5' : '2'}
                    />
                  </g>
                );
              })}

              {/* Active TWA Angle Needle & Target Marker */}
              {(() => {
                const rad = (activeTwa * Math.PI) / 180;
                const needleX = cx + (maxRadius + 15) * Math.sin(rad);
                const needleY = cy + (maxRadius + 15) * Math.cos(rad);
                const markerPos = polarToXY(activeTwa, displaySpeed);

                return (
                  <g>
                    {/* Ray to cursor */}
                    <line
                      x1={cx}
                      y1={cy}
                      x2={needleX}
                      y2={needleY}
                      stroke="#f59e0b"
                      strokeWidth="2"
                      strokeDasharray="3 3"
                    />
                    {/* Target speed point on curve */}
                    <circle
                      cx={markerPos.x}
                      cy={markerPos.y}
                      r="6"
                      fill="#f59e0b"
                      stroke="#ffffff"
                      strokeWidth="2"
                      className="animate-pulse"
                    />
                    {/* Center Vessel Marker */}
                    <circle cx={cx} cy={cy} r="5" fill="#38bdf8" />
                  </g>
                );
              })()}

              {/* True Wind Direction Arrow at top */}
              <g transform={`translate(${cx}, 25)`}>
                <polygon points="0,0 -8,16 8,16" fill="#38bdf8" />
                <line x1="0" y1="16" x2="0" y2="35" stroke="#38bdf8" strokeWidth="2" />
                <text x="0" y="-8" fill="#38bdf8" fontSize="10" fontWeight="bold" textAnchor="middle">
                  TRUE WIND
                </text>
              </g>
            </svg>
          </div>

          {/* Interactive Angle Slider below chart */}
          <div className="w-full mt-4 px-4">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
              <span className="flex items-center gap-1 font-semibold text-amber-400">
                <Compass className="w-3.5 h-3.5" />
                True Wind Angle (TWA):
              </span>
              <span className="text-sm font-bold text-white bg-[#0e2a47] px-2.5 py-0.5 rounded border border-[#1e3a54]">
                {activeTwa}° ({pointOfSail})
              </span>
            </div>
            <input
              type="range"
              min="38"
              max="180"
              step="1"
              value={activeTwa}
              onChange={(e) => setActiveTwa(Number(e.target.value))}
              className="w-full h-2 bg-[#081726] rounded-lg appearance-none cursor-pointer accent-amber-400"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
              <span>38° Close-Hauled</span>
              <span>90° Beam Reach</span>
              <span>135° Broad Reach</span>
              <span>180° Dead Run</span>
            </div>
          </div>
        </div>

        {/* Right: Real-time Telemetry & Tactical Guidance */}
        <div className="lg:col-span-5 space-y-4">
          {/* Main Speed Card */}
          <div className="bg-[#081726] border border-cyan-500/30 rounded-2xl p-5 relative overflow-hidden shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                Projected Boat Speed
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 text-xs font-bold border border-cyan-800">
                {pointOfSail}
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-4xl lg:text-5xl font-black text-white tracking-tight">
                {displaySpeed.toFixed(1)}
              </span>
              <span className="text-cyan-400 font-semibold text-lg">knots</span>
              <span className="text-xs text-slate-400 ml-auto">
                at {selectedTws === 'all' ? '15 kts (baseline)' : `${selectedTws} kts`} TWS
              </span>
            </div>

            {/* Speeds across all 4 wind intervals */}
            <div className="grid grid-cols-4 gap-2 mt-4 pt-4 border-t border-[#182b3d]">
              <div className="text-center">
                <div className="text-[10px] text-sky-400 font-medium">10 kts</div>
                <div className="text-sm font-bold text-white">{speed10.toFixed(1)} kn</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-emerald-400 font-medium">15 kts</div>
                <div className="text-sm font-bold text-white">{speed15.toFixed(1)} kn</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-amber-400 font-medium">20 kts</div>
                <div className="text-sm font-bold text-white">{speed20.toFixed(1)} kn</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-rose-400 font-medium">25 kts</div>
                <div className="text-sm font-bold text-white">{speed25.toFixed(1)} kn</div>
              </div>
            </div>
          </div>

          {/* Tactical Sail Recommendation */}
          <div className="bg-[#0e2a47] border border-[#1e3a54] rounded-xl p-4">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Recommended Sail Configuration</span>
            </div>
            <p className="text-white font-medium text-sm mt-1">{sailConfig}</p>
          </div>

          {/* 24-Hour Passage Run & Heel Angle */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#081726]/80 p-3.5 rounded-xl border border-[#182b3d]">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">24-Hr Day Run</div>
              <div className="text-xl font-bold text-emerald-400 mt-1">{dailyRun} NM</div>
              <div className="text-[10px] text-slate-400">Calm water no-current basis</div>
            </div>

            <div className="bg-[#081726]/80 p-3.5 rounded-xl border border-[#182b3d]">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Vessel Heel Angle</div>
              <div className="text-xl font-bold text-amber-400 mt-1">{heelAngle}°</div>
              <div className="text-[10px] text-slate-400">
                {heelAngle > 20 ? 'Substantial heeling' : heelAngle > 10 ? 'Comfortable offshore trim' : 'Level deck'}
              </div>
            </div>
          </div>

          {/* Reference Polar Data Table */}
          <div className="bg-[#081726]/60 rounded-xl border border-[#182b3d] p-3 text-xs">
            <div className="font-semibold text-slate-300 mb-2 flex items-center justify-between">
              <span>Standard Jeanneau 49 Matrix</span>
              <span className="text-[10px] text-slate-400">Philippe Briand Hull</span>
            </div>
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#1e3a54] text-[10px] text-slate-400">
                    <th className="py-1">TWA</th>
                    <th>Point</th>
                    <th className="text-sky-400">10k</th>
                    <th className="text-emerald-400">15k</th>
                    <th className="text-amber-400">20k</th>
                    <th className="text-rose-400">25k</th>
                  </tr>
                </thead>
                <tbody className="text-slate-300">
                  {JEANNEAU_49_POLARS.map((row) => (
                    <tr
                      key={row.twa}
                      className={`border-b border-[#182b3d]/50 hover:bg-[#0e2a47] cursor-pointer ${
                        Math.abs(activeTwa - row.twa) <= 10 ? 'bg-cyan-950/40 font-semibold text-white' : ''
                      }`}
                      onClick={() => setActiveTwa(row.twa)}
                    >
                      <td className="py-1 font-mono">{row.twa}°</td>
                      <td className="text-[11px] truncate max-w-[80px]">{row.pointOfSail}</td>
                      <td>{row.tws10}</td>
                      <td>{row.tws15}</td>
                      <td>{row.tws20}</td>
                      <td>{row.tws25}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
