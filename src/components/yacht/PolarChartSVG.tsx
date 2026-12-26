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
import { Compass, Wind } from 'lucide-react';

const TWS_COLORS: Record<
  number,
  { stroke: string; fill: string; label: string; text: string; activeBg: string }
> = {
  10: {
    stroke: '#1B576E',
    fill: 'rgba(27, 87, 110, 0.14)',
    label: '10 kts TWS (Light Trades)',
    text: 'text-[#1B576E]',
    activeBg: 'bg-[#1B576E] text-white border-[#1B576E]',
  },
  15: {
    stroke: '#1B7A5E',
    fill: 'rgba(27, 122, 94, 0.14)',
    label: '15 kts TWS (Moderate Breeze)',
    text: 'text-[#1B7A5E]',
    activeBg: 'bg-[#1B7A5E] text-white border-[#1B7A5E]',
  },
  20: {
    stroke: '#B08B4B',
    fill: 'rgba(176, 139, 75, 0.18)',
    label: '20 kts TWS (Fresh Breeze)',
    text: 'text-[#8C6B2C]',
    activeBg: 'bg-[#8C6B2C] text-white border-[#8C6B2C]',
  },
  25: {
    stroke: '#D84F29',
    fill: 'rgba(216, 79, 41, 0.16)',
    label: '25 kts TWS (Strong Trades)',
    text: 'text-[#BD3F1D]',
    activeBg: 'bg-[#D84F29] text-white border-[#D84F29]',
  },
};

export function PolarChartSVG() {
  const [activeTwa, setActiveTwa] = useState<number>(90);
  const [selectedTws, setSelectedTws] = useState<number | 'all'>('all');

  // SVG Geometry Constants
  const width = 640;
  const height = 560;
  const cx = 320;
  const cy = 285;
  const maxRadius = 215;
  const maxSpeedKts = 11;

  // Polar to Cartesian: 0° = Straight UP (Head to Wind), 180° = Straight DOWN (Dead Run)
  const polarToXY = (twaDeg: number, speedKts: number, isPort = false) => {
    const r = (speedKts / maxSpeedKts) * maxRadius;
    const rad = (twaDeg * Math.PI) / 180;
    const x = cx + (isPort ? -1 : 1) * r * Math.sin(rad);
    const y = cy - r * Math.cos(rad);
    return { x, y };
  };

  const buildPolarCurve = (tws: number) => {
    const points: Array<{ x: number; y: number }> = [];

    for (let twa = 38; twa <= 180; twa += 2) {
      const spd = interpolatePolarSpeed(twa, tws);
      points.push(polarToXY(twa, spd, false));
    }

    const portPoints: Array<{ x: number; y: number }> = [];
    for (let twa = 180; twa >= 38; twa -= 2) {
      const spd = interpolatePolarSpeed(twa, tws);
      portPoints.push(polarToXY(twa, spd, true));
    }

    const all = [...points, ...portPoints];
    if (all.length === 0) return '';

    return (
      `M ${all[0].x.toFixed(1)},${all[0].y.toFixed(1)} ` +
      all
        .slice(1)
        .map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ') +
      ' Z'
    );
  };

  const speed10 = interpolatePolarSpeed(activeTwa, 10);
  const speed15 = interpolatePolarSpeed(activeTwa, 15);
  const speed20 = interpolatePolarSpeed(activeTwa, 20);
  const speed25 = interpolatePolarSpeed(activeTwa, 25);

  const displaySpeed =
    selectedTws === 'all'
      ? speed15
      : interpolatePolarSpeed(activeTwa, selectedTws as number);

  const activeTwsForGuidance = selectedTws === 'all' ? 15 : (selectedTws as number);
  const sailConfig = getOptimalSailConfiguration(activeTwa, activeTwsForGuidance);
  const pointOfSail = getPointOfSailName(activeTwa);
  const dailyRun = estimateDailyPassageRunNM(displaySpeed);
  const heelAngle = calculateVesselHeelAngle(activeTwa, activeTwsForGuidance);

  const speedRings = [2, 4, 6, 8, 10];
  const angleRays = [30, 45, 60, 90, 120, 150, 180];

  const noGoRad = (38 * Math.PI) / 180;
  const noGoXRight = cx + maxRadius * Math.sin(noGoRad);
  const noGoXLeft = cx - maxRadius * Math.sin(noGoRad);
  const noGoY = cy - maxRadius * Math.cos(noGoRad);

  const nearestTwa = JEANNEAU_49_POLARS.reduce(
    (best, r) =>
      Math.abs(r.twa - activeTwa) < Math.abs(best.twa - activeTwa) ? r : best,
    JEANNEAU_49_POLARS[0]
  ).twa;

  return (
    <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-5 border-b border-[#D4D7C5]">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
            VELOCITY PREDICTION PROGRAM (VPP)
          </p>
          <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
            JEANNEAU 49 POLAR TARGET SPEEDS
          </h2>
          <p className="text-[#2D4E5E] text-sm mt-2">
            Philippe Briand hull polars mapping target boat speed (Vb) across True Wind Angles (40° to 180°) and ocean trade-wind strengths.
          </p>
        </div>

        {/* TWS Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedTws('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              selectedTws === 'all'
                ? 'bg-[#09384E] text-[#F2F4E7]'
                : 'bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0] border border-[#D4D7C5]'
            }`}
          >
            All Wind Speeds
          </button>
          {[10, 15, 20, 25].map((tws) => (
            <button
              key={tws}
              onClick={() => setSelectedTws(tws)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                selectedTws === tws
                  ? TWS_COLORS[tws].activeBg
                  : `bg-[#F2F4E7] border-[#D4D7C5] hover:bg-[#E3F0F0] ${TWS_COLORS[tws].text}`
              }`}
            >
              {tws} kts TWS
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: Sunlit Hydrographic Polar Plot */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="relative w-full max-w-[540px] aspect-square flex items-center justify-center bg-[#E3F0F0] border border-[#CBE3E6] rounded-2xl p-2">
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
                const rad = Math.atan2(svgX, -svgY);
                let deg = Math.round((Math.abs(rad) * 180) / Math.PI);
                deg = Math.max(38, Math.min(180, deg));
                setActiveTwa(deg);
              }}
            >
              <defs>
                <linearGradient id="sunlitNoGo" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#D84F29" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#D84F29" stopOpacity="0.04" />
                </linearGradient>
              </defs>

              {/* Outer Compass Paper Disc */}
              <circle
                cx={cx}
                cy={cy}
                r={maxRadius}
                fill="#FAFBF4"
                stroke="#09384E"
                strokeWidth="1.5"
              />

              {/* No-Go Zone Cone (0° to 38° symmetric at TOP) */}
              <path
                d={`M ${cx},${cy} L ${noGoXLeft},${noGoY} A ${maxRadius} ${maxRadius} 0 0 1 ${noGoXRight},${noGoY} Z`}
                fill="url(#sunlitNoGo)"
                stroke="#D84F29"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={cx}
                y={cy - maxRadius * 0.58}
                fill="#BD3F1D"
                fontSize="10"
                textAnchor="middle"
                fontWeight="700"
              >
                NO-GO (&lt; 38°)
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
                      stroke="#9CBBC4"
                      strokeWidth={kts === 8 ? '1.5' : '1'}
                      strokeDasharray={kts === 8 ? 'none' : '3 4'}
                    />
                    <text
                      x={cx + 6}
                      y={cy + r - 3}
                      fill="#53717F"
                      fontSize="9"
                      fontWeight="700"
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
                const y1 = cy - maxRadius * Math.cos(rad);
                const x2 = cx - maxRadius * Math.sin(rad);
                const y2 = cy - maxRadius * Math.cos(rad);

                return (
                  <g key={deg}>
                    <line x1={cx} y1={cy} x2={x1} y2={y1} stroke="#CBE3E6" strokeWidth="1" />
                    {deg < 180 && (
                      <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#CBE3E6" strokeWidth="1" />
                    )}
                    <text
                      x={x1 + 14 * Math.sin(rad)}
                      y={y1 - 14 * Math.cos(rad) + 3}
                      fill="#09384E"
                      fontSize="10"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {deg}°
                    </text>
                  </g>
                );
              })}

              {/* Polar Curves */}
              {([10, 15, 20, 25] as const).map((tws) => {
                const isSelected = selectedTws === 'all' || selectedTws === tws;
                const colorInfo = TWS_COLORS[tws];
                const pathD = buildPolarCurve(tws);

                return (
                  <g
                    key={tws}
                    opacity={isSelected ? 1 : 0.18}
                    className="transition-opacity duration-200"
                  >
                    <path
                      d={pathD}
                      fill={selectedTws === tws ? colorInfo.fill : 'none'}
                      stroke={colorInfo.stroke}
                      strokeWidth={selectedTws === tws ? '3.5' : '2'}
                    />
                  </g>
                );
              })}

              {/* Active TWA Needle & Target Point */}
              {(() => {
                const rad = (activeTwa * Math.PI) / 180;
                const needleX = cx + (maxRadius + 10) * Math.sin(rad);
                const needleY = cy - (maxRadius + 10) * Math.cos(rad);
                const markerPos = polarToXY(activeTwa, displaySpeed);

                return (
                  <g>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={needleX}
                      y2={needleY}
                      stroke="#D84F29"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                    <circle
                      cx={markerPos.x}
                      cy={markerPos.y}
                      r="6.5"
                      fill="#D84F29"
                      stroke="#FAFBF4"
                      strokeWidth="2"
                    />
                    <circle cx={cx} cy={cy} r="5" fill="#09384E" />
                  </g>
                );
              })()}

              {/* True Wind Direction Arrow */}
              <g transform={`translate(${cx}, 22)`}>
                <text
                  x="0"
                  y="0"
                  fill="#09384E"
                  fontSize="10"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  TRUE WIND (0°)
                </text>
                <line x1="0" y1="8" x2="0" y2="26" stroke="#1B576E" strokeWidth="2" />
                <polygon points="0,32 -6,22 6,22" fill="#1B576E" />
              </g>
            </svg>
          </div>

          {/* Interactive Angle Slider */}
          <div className="w-full mt-4 px-2">
            <div className="flex items-center justify-between text-xs text-[#2D4E5E] mb-1.5">
              <span className="flex items-center gap-1.5 font-bold text-[#09384E]">
                <Compass className="w-3.5 h-3.5 text-[#8C6B2C]" />
                True Wind Angle (TWA):
              </span>
              <span className="font-mono text-xs font-bold text-[#F2F4E7] bg-[#09384E] px-2.5 py-0.5 rounded tabular-nums">
                {activeTwa}° · {pointOfSail}
              </span>
            </div>
            <input
              type="range"
              min="38"
              max="180"
              step="1"
              value={activeTwa}
              onChange={(e) => setActiveTwa(Number(e.target.value))}
              className="w-full h-2 bg-[#E3F0F0] rounded-lg appearance-none cursor-pointer accent-[#D84F29]"
            />
            <div className="flex justify-between font-mono text-[10px] text-[#53717F] mt-1">
              <span>38° Close-Hauled</span>
              <span>90° Beam Reach</span>
              <span>135° Broad Reach</span>
              <span>180° Dead Run</span>
            </div>
          </div>
        </div>

        {/* Right: Telemetry & Tactical Guidance */}
        <div className="lg:col-span-5 space-y-4">
          {/* Primary Boat Speed Readout (Pelagic Instrument Card) */}
          <div className="bg-[#09384E] text-[#F2F4E7] rounded-2xl p-5 shadow-md border border-[#1B576E]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#CBE3E6] font-semibold">
                Projected Boat Speed
              </span>
              <span className="font-mono px-2.5 py-0.5 rounded bg-[#062535] text-[#C39F58] text-[11px] font-bold border border-[#B08B4B]/40">
                {pointOfSail}
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-2">
              <span className="font-display text-5xl lg:text-6xl tracking-[0.04em] text-white tabular-nums leading-none">
                {displaySpeed.toFixed(1)}
              </span>
              <span className="font-mono text-[#C39F58] font-bold text-base uppercase">knots</span>
              <span className="font-mono text-[11px] text-[#CBE3E6] ml-auto">
                at {selectedTws === 'all' ? '15 kts baseline' : `${selectedTws} kts`} TWS
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 mt-4 pt-4 border-t border-[#1B576E]">
              <div className="text-center">
                <div className="font-mono text-[10px] text-[#CBE3E6]">10 kts</div>
                <div className="font-mono text-sm font-bold text-white tabular-nums">
                  {speed10.toFixed(1)} kn
                </div>
              </div>
              <div className="text-center">
                <div className="font-mono text-[10px] text-[#7BE0B8]">15 kts</div>
                <div className="font-mono text-sm font-bold text-white tabular-nums">
                  {speed15.toFixed(1)} kn
                </div>
              </div>
              <div className="text-center">
                <div className="font-mono text-[10px] text-[#C39F58]">20 kts</div>
                <div className="font-mono text-sm font-bold text-white tabular-nums">
                  {speed20.toFixed(1)} kn
                </div>
              </div>
              <div className="text-center">
                <div className="font-mono text-[10px] text-[#F28C6E]">25 kts</div>
                <div className="font-mono text-sm font-bold text-white tabular-nums">
                  {speed25.toFixed(1)} kn
                </div>
              </div>
            </div>
          </div>

          {/* Sail Plan Recommendation */}
          <div className="bg-[#E3F0F0] border border-[#CBE3E6] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#1B576E] font-mono text-[11px] font-bold uppercase tracking-wider mb-1">
              <Wind className="w-3.5 h-3.5" />
              <span>Recommended Sail Trim</span>
            </div>
            <p className="text-[#09384E] font-semibold text-sm mt-1">{sailConfig}</p>
          </div>

          {/* 24-Hr Run & Heel */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#F2F4E7] p-4 rounded-xl border border-[#D4D7C5]">
              <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
                24-Hr Day Run
              </div>
              <div className="font-display text-3xl text-[#1B7A5E] mt-1 tabular-nums leading-none">
                {dailyRun} NM
              </div>
              <div className="text-[11px] text-[#53717F] mt-1">Flat water no-current basis</div>
            </div>

            <div className="bg-[#F2F4E7] p-4 rounded-xl border border-[#D4D7C5]">
              <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
                Vessel Heel Angle
              </div>
              <div className="font-display text-3xl text-[#8C6B2C] mt-1 tabular-nums leading-none">
                {heelAngle}°
              </div>
              <div className="text-[11px] text-[#53717F] mt-1">
                {heelAngle > 20
                  ? 'Substantial heeling'
                  : heelAngle > 10
                  ? 'Comfortable offshore trim'
                  : 'Level deck'}
              </div>
            </div>
          </div>

          {/* Reference Polar Matrix */}
          <div className="bg-[#F2F4E7] rounded-xl border border-[#D4D7C5] p-3.5 text-xs">
            <div className="font-bold text-[#09384E] mb-2 flex items-center justify-between">
              <span>Jeanneau 49 Polar Matrix</span>
              <span className="font-mono text-[10px] text-[#53717F]">Click row to inspect</span>
            </div>
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left tabular-nums">
                <thead>
                  <tr className="border-b border-[#D4D7C5] font-mono text-[10px] text-[#53717F]">
                    <th className="py-1.5">TWA</th>
                    <th>Point</th>
                    <th className="text-[#1B576E]">10k</th>
                    <th className="text-[#1B7A5E]">15k</th>
                    <th className="text-[#8C6B2C]">20k</th>
                    <th className="text-[#BD3F1D]">25k</th>
                  </tr>
                </thead>
                <tbody className="text-[#2D4E5E]">
                  {JEANNEAU_49_POLARS.map((row) => {
                    const isNearest = row.twa === nearestTwa;
                    const cellBorder = isNearest ? 'border-y border-[#09384E]' : '';
                    return (
                      <tr
                        key={row.twa}
                        className={`border-b border-[#D4D7C5]/60 hover:bg-[#E3F0F0] cursor-pointer transition-colors ${
                          isNearest ? 'bg-[#CBE3E6]/75 font-bold text-[#09384E]' : ''
                        }`}
                        onClick={() => setActiveTwa(row.twa)}
                      >
                        <td className={`py-1.5 font-mono ${cellBorder}`}>
                          {row.twa}°
                          {isNearest && (
                            <span
                              className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-[#09384E]"
                              aria-hidden="true"
                            />
                          )}
                        </td>
                        <td className={`text-[11px] truncate max-w-[90px] ${cellBorder}`}>
                          {row.pointOfSail}
                        </td>
                        <td className={`font-mono ${cellBorder}`}>{row.tws10}</td>
                        <td className={`font-mono ${cellBorder}`}>{row.tws15}</td>
                        <td className={`font-mono ${cellBorder}`}>{row.tws20}</td>
                        <td className={`font-mono ${cellBorder}`}>{row.tws25}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
