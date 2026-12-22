'use client';

import React, { useMemo, useState } from 'react';
import { Wind, Compass, Sparkles, AlertCircle } from 'lucide-react';
import {
  interpolatePolarSpeed,
  getPointOfSailName,
  getOptimalSailConfiguration,
  normalizeTwa,
} from '@/lib/polar-math';
import { JEANNEAU_49_POLARS } from '@/data/yacht-specs';

export interface SailPolarMiniSVGProps {
  polarTwa?: number;
  prevailingWind?: string;
  sailRecommendation?: string;
  seaState?: string;
  targetSpeedKts?: number;
  twsKts?: number;
  heelAngleDeg?: number;
  size?: number;
  className?: string;
  showLegend?: boolean;
}

const TWS_SERIES = [
  { tws: 10, label: '10 kts Light Trades', color: '#1B576E', strokeDash: '3,2' },
  { tws: 15, label: '15 kts Moderate Breeze', color: '#1B7A5E', strokeDash: 'none' },
  { tws: 20, label: '20 kts Fresh Breeze', color: '#8C6B2C', strokeDash: 'none' },
  { tws: 25, label: '25 kts Strong Trades', color: '#D84F29', strokeDash: 'none' },
] as const;

export default function SailPolarMiniSVG({
  polarTwa = 120,
  prevailingWind = 'NE Trades 15–20 kts',
  sailRecommendation,
  seaState,
  targetSpeedKts,
  twsKts = 18,
  heelAngleDeg,
  size = 280,
  className = '',
  showLegend = true,
}: SailPolarMiniSVGProps) {
  const [hoveredTws, setHoveredTws] = useState<number | null>(null);

  // Normalized TWA (0° to 180°)
  const normalizedTwa = useMemo(() => normalizeTwa(polarTwa), [polarTwa]);

  // Active True Wind Speed (kts) clamped to realistic ranges
  const activeTws = Math.max(5, Math.min(35, twsKts));

  // Calculated boat speed if not explicitly passed
  const calculatedSpeed = useMemo(() => {
    if (typeof targetSpeedKts === 'number' && !Number.isNaN(targetSpeedKts)) {
      return targetSpeedKts;
    }
    return interpolatePolarSpeed(normalizedTwa, activeTws);
  }, [normalizedTwa, activeTws, targetSpeedKts]);

  // Point of Sail classification
  const pointOfSail = useMemo(() => {
    const name = getPointOfSailName(normalizedTwa);
    let color = '#1B576E';
    if (normalizedTwa < 38) color = '#D84F29';
    else if (normalizedTwa <= 52) color = '#09384E';
    else if (normalizedTwa <= 75) color = '#1B576E';
    else if (normalizedTwa <= 105) color = '#1B7A5E';
    else if (normalizedTwa <= 135) color = '#8C6B2C';
    else if (normalizedTwa <= 165) color = '#D84F29';
    else color = '#367684';
    return { name, color };
  }, [normalizedTwa]);

  // Effective sail recommendation
  const effectiveSailPlan = useMemo(() => {
    return (
      sailRecommendation ?? getOptimalSailConfiguration(normalizedTwa, activeTws)
    );
  }, [sailRecommendation, normalizedTwa, activeTws]);

  // SVG Coordinate Geometry (Semicircular polar chart 0° to 180°)
  // Center is at left: cx = 52, cy = 145. Max radius (10 kts) = 125 px.
  const cx = 52;
  const cy = 145;
  const maxRadius = 125;
  const maxKts = 10;

  // Polar to Cartesian conversion for right semicircle (TWA 0° to 180°)
  // 0° = North (Head to wind), 90° = East (Beam reach), 180° = South (Dead run)
  const polarToXY = (twaDeg: number, speedKts: number) => {
    const r = (Math.max(0, Math.min(speedKts, 11)) / maxKts) * maxRadius;
    const rad = (twaDeg * Math.PI) / 180;
    const x = cx + r * Math.sin(rad);
    const y = cy - r * Math.cos(rad);
    return { x, y };
  };

  // Generate curve path for a given TWS across 38° to 180°
  const getCurvePath = (tws: number) => {
    const points: Array<{ x: number; y: number }> = [];
    for (let twa = 38; twa <= 180; twa += 3) {
      const spd = interpolatePolarSpeed(twa, tws);
      points.push(polarToXY(twa, spd));
    }
    // ensure 180 is included
    const lastSpd = interpolatePolarSpeed(180, tws);
    points.push(polarToXY(180, lastSpd));

    return points.reduce((acc, pt, idx) => {
      return `${acc} ${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    }, '');
  };

  // Upwind VMG (~42°-45°) and Downwind VMG (~140°-150°) optimal calculations
  const { upwindVmg, downwindVmg } = useMemo(() => {
    // Find upwind VMG peak
    let bestUpTwa = 43;
    let bestUpVmg = 0;
    let bestUpSpd = 0;
    for (let a = 38; a <= 55; a += 1) {
      const spd = interpolatePolarSpeed(a, activeTws);
      const vmg = spd * Math.cos((a * Math.PI) / 180);
      if (vmg > bestUpVmg) {
        bestUpVmg = vmg;
        bestUpTwa = a;
        bestUpSpd = spd;
      }
    }

    // Find downwind VMG peak
    let bestDownTwa = 145;
    let bestDownVmg = 0;
    let bestDownSpd = 0;
    for (let a = 130; a <= 165; a += 1) {
      const spd = interpolatePolarSpeed(a, activeTws);
      const vmg = spd * Math.cos(((180 - a) * Math.PI) / 180);
      if (vmg > bestDownVmg) {
        bestDownVmg = vmg;
        bestDownTwa = a;
        bestDownSpd = spd;
      }
    }

    return {
      upwindVmg: {
        twa: bestUpTwa,
        speed: bestUpSpd,
        vmg: Number(bestUpVmg.toFixed(1)),
        pt: polarToXY(bestUpTwa, bestUpSpd),
      },
      downwindVmg: {
        twa: bestDownTwa,
        speed: bestDownSpd,
        vmg: Number(bestDownVmg.toFixed(1)),
        pt: polarToXY(bestDownTwa, bestDownSpd),
      },
    };
  }, [activeTws]);

  // Active condition vector endpoint
  const activePoint = polarToXY(normalizedTwa, calculatedSpeed);

  // No-go zone (< 38°) wedge path
  const noGoPath = useMemo(() => {
    const end = polarToXY(38, maxKts);
    return `M ${cx} ${cy} L ${cx} ${cy - maxRadius} A ${maxRadius} ${maxRadius} 0 0 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)} Z`;
  }, []);

  // Speed rings data (2, 4, 6, 8, 10 kts)
  const speedRings = [2, 4, 6, 8, 10];

  // Radial spokes (0, 30, 45, 60, 90, 120, 135, 150, 180)
  const spokes = [
    { twa: 0, label: '0° WIND' },
    { twa: 30, label: '30°' },
    { twa: 45, label: '45° Close' },
    { twa: 60, label: '60°' },
    { twa: 90, label: '90° Beam' },
    { twa: 120, label: '120°' },
    { twa: 135, label: '135° Broad' },
    { twa: 150, label: '150°' },
    { twa: 180, label: '180° Run' },
  ];

  return (
    <div
      className={`rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 flex flex-col items-center select-none shadow-sm transition-all duration-200 ${className}`}
      style={{ maxWidth: size + 72 }}
    >
      {/* Telemetry Header */}
      <div className="w-full flex items-center justify-between text-xs mb-3 pb-2 border-b border-[#D8DECD]">
        <div className="flex items-center gap-1.5 font-mono font-bold text-[#09384E] uppercase tracking-wider text-[11px]">
          <Compass className="w-3.5 h-3.5 text-[#1B576E]" />
          <span>Jeanneau 49 Polar</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-[#53717F] font-semibold">
            {activeTws} kt TWS
          </span>
          <span className="bg-[#D84F29]/10 text-[#D84F29] border border-[#D84F29]/30 rounded px-1.5 py-0.5 font-mono font-bold text-[11px] tabular-nums">
            {calculatedSpeed.toFixed(1)} kts Vb
          </span>
        </div>
      </div>

      {/* Semicircular Polar SVG (0° to 180° Starboard Tack) */}
      <div className="relative w-full" style={{ aspectRatio: '270 / 285' }}>
        <svg
          viewBox="0 0 270 285"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label={`Jeanneau 49 polar diagram showing boat speed at ${normalizedTwa} degrees TWA in ${activeTws} knots wind`}
        >
          <defs>
            {/* Hatch pattern for No-Go Zone */}
            <pattern
              id="noGoHatchMini"
              width="6"
              height="6"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="6" stroke="#D84F29" strokeWidth="1" strokeOpacity="0.25" />
            </pattern>

            {/* Gradient fill for active polar area */}
            <radialGradient id="activePolarGlow" cx={cx} cy={cy} r={maxRadius} gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1B576E" stopOpacity="0.18" />
              <stop offset="70%" stopColor="#1B7A5E" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#8C6B2C" stopOpacity="0.02" />
            </radialGradient>
          </defs>

          {/* Semicircle Chart Background Canvas */}
          <path
            d={`M ${cx} ${cy - maxRadius} A ${maxRadius} ${maxRadius} 0 0 1 ${cx} ${cy + maxRadius} Z`}
            fill="#F2F4E7"
            fillOpacity="0.75"
            stroke="#D8DECD"
            strokeWidth="0.8"
          />

          {/* No-Go Zone (< 38° in irons) */}
          <path d={noGoPath} fill="url(#noGoHatchMini)" />
          <path
            d={noGoPath}
            fill="#D84F29"
            fillOpacity="0.08"
            stroke="#D84F29"
            strokeWidth="0.9"
            strokeDasharray="2,2"
          />
          <text
            x={cx + 36}
            y={cy - 72}
            fill="#D84F29"
            fontSize="6.5"
            fontWeight="bold"
            fontFamily="monospace"
            transform={`rotate(20, ${cx + 36}, ${cy - 72})`}
          >
            NO-GO &lt;38&deg;
          </text>

          {/* Concentric Boat Speed Rings (2, 4, 6, 8, 10 kts) */}
          {speedRings.map((spd) => {
            const r = (spd / maxKts) * maxRadius;
            return (
              <g key={`ring-${spd}`}>
                <path
                  d={`M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r}`}
                  fill="none"
                  stroke={spd === 10 ? '#A5C3CC' : '#D0D8C8'}
                  strokeWidth={spd === 10 ? '1.1' : '0.7'}
                  strokeDasharray={spd === 10 ? 'none' : '2,3'}
                />
                {/* Speed label on vertical center axis */}
                <text
                  x={cx - 3}
                  y={cy - r + 3}
                  textAnchor="end"
                  fill="#53717F"
                  fontSize="6.5"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {spd}k
                </text>
              </g>
            );
          })}

          {/* Radial Spokes (TWA angles) */}
          {spokes.map(({ twa, label }) => {
            const rad = (twa * Math.PI) / 180;
            const spokeX = cx + maxRadius * Math.sin(rad);
            const spokeY = cy - maxRadius * Math.cos(rad);
            const labelR = maxRadius + 14;
            const labelX = cx + labelR * Math.sin(rad);
            const labelY = cy - labelR * Math.cos(rad);

            return (
              <g key={`spoke-${twa}`}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={spokeX}
                  y2={spokeY}
                  stroke={twa === 0 || twa === 90 || twa === 180 ? '#A5C3CC' : '#E0E5D7'}
                  strokeWidth={twa === 0 || twa === 90 || twa === 180 ? '0.9' : '0.5'}
                />
                {/* Degree / Point of sail label */}
                <text
                  x={labelX}
                  y={labelY + (twa === 0 ? -2 : twa === 180 ? 4 : 2)}
                  textAnchor={twa === 0 || twa === 180 ? 'middle' : 'start'}
                  fill={twa === 0 ? '#09384E' : twa === 90 ? '#1B576E' : '#6A828F'}
                  fontSize={twa === 0 || twa === 90 ? '7.5' : '6.5'}
                  fontWeight={twa === 0 || twa === 90 ? 'bold' : 'normal'}
                  fontFamily="sans-serif"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* True Wind Direction Indicator Arrow at 0° */}
          <g transform={`translate(${cx}, ${cy - maxRadius - 8})`}>
            <line x1="0" y1="-12" x2="0" y2="4" stroke="#09384E" strokeWidth="2" strokeLinecap="round" />
            <polygon points="-3.5,0 3.5,0 0,6" fill="#09384E" />
          </g>

          {/* 4 Reference Polar Curves (10, 15, 20, 25 kts TWS) */}
          {TWS_SERIES.map((series) => {
            const isHovered = hoveredTws === series.tws;
            const isClosest = Math.abs(activeTws - series.tws) <= 2.5;
            const path = getCurvePath(series.tws);

            return (
              <g key={`curve-${series.tws}`}>
                <path
                  d={path}
                  fill="none"
                  stroke={series.color}
                  strokeWidth={isHovered ? '2.8' : isClosest ? '2.0' : '1.2'}
                  strokeDasharray={series.strokeDash}
                  strokeOpacity={isHovered ? 1 : isClosest ? 0.95 : 0.45}
                  className="transition-all duration-150"
                />
              </g>
            );
          })}

          {/* Active Interpolated Polar Curve (if not matching standard series exactly) */}
          {!TWS_SERIES.some((s) => s.tws === activeTws) && (
            <path
              d={getCurvePath(activeTws)}
              fill="none"
              stroke="#09384E"
              strokeWidth="2.2"
              strokeDasharray="none"
              strokeOpacity="0.9"
            />
          )}

          {/* Optimal Upwind VMG Indicator (~43°) */}
          <g transform={`translate(${upwindVmg.pt.x}, ${upwindVmg.pt.y})`}>
            <polygon points="0,-4 4,0 0,4 -4,0" fill="#1B7A5E" stroke="#FAFBF4" strokeWidth="1" />
            <title>{`Optimal Upwind VMG: ${upwindVmg.twa}° TWA, ${upwindVmg.speed.toFixed(1)} kt Vb (VMG ${upwindVmg.vmg} kt)`}</title>
          </g>

          {/* Optimal Downwind VMG Indicator (~145°) */}
          <g transform={`translate(${downwindVmg.pt.x}, ${downwindVmg.pt.y})`}>
            <polygon points="0,-4 4,0 0,4 -4,0" fill="#8C6B2C" stroke="#FAFBF4" strokeWidth="1" />
            <title>{`Optimal Downwind VMG: ${downwindVmg.twa}° TWA, ${downwindVmg.speed.toFixed(1)} kt Vb (VMG ${downwindVmg.vmg} kt)`}</title>
          </g>

          {/* Active Operating Vector Line */}
          <line
            x1={cx}
            y1={cy}
            x2={activePoint.x}
            y2={activePoint.y}
            stroke="#D84F29"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Target marker dot at active point */}
          <circle cx={activePoint.x} cy={activePoint.y} r="8" fill="none" stroke="#D84F29" strokeOpacity="0.35" strokeWidth="1.5" />
          <circle cx={activePoint.x} cy={activePoint.y} r="4.5" fill="#D84F29" />
          <circle cx={activePoint.x} cy={activePoint.y} r="1.8" fill="#FAFBF4" />

          {/* Speed badge callout near active vector */}
          <g transform={`translate(${Math.min(220, activePoint.x + 8)}, ${Math.max(16, activePoint.y - 6)})`}>
            <rect
              x="-2"
              y="-8"
              width="44"
              height="14"
              rx="3"
              fill="#09384E"
              fillOpacity="0.92"
              stroke="#D8DECD"
              strokeWidth="0.5"
            />
            <text x="20" y="2" textAnchor="middle" fill="#FAFBF4" fontSize="7" fontWeight="bold" fontFamily="monospace">
              {calculatedSpeed.toFixed(1)} kts
            </text>
          </g>

          {/* Center Origin: Jeanneau 49 Stylized Vessel Silhouette */}
          <g transform={`translate(${cx}, ${cy})`}>
            <circle cx="0" cy="0" r="4" fill="#09384E" />
            {/* S/V Sur La Mer hull icon pointed towards 0° wind */}
            <path
              d="M 0 -13 C 3.2 -7, 3.2 8, 0 13 C -3.2 8, -3.2 -7, 0 -13 Z"
              fill="#09384E"
              stroke="#FAFBF4"
              strokeWidth="1.2"
            />
            <circle cx="0" cy="-2" r="1.2" fill="#FAFBF4" />
          </g>
        </svg>
      </div>

      {/* Wind Curves Interactive Legend */}
      {showLegend && (
        <div className="w-full mt-2 pt-2 border-t border-[#D8DECD] flex flex-wrap items-center justify-center gap-1.5 text-[10px]">
          {TWS_SERIES.map((s) => (
            <button
              key={s.tws}
              type="button"
              onMouseEnter={() => setHoveredTws(s.tws)}
              onMouseLeave={() => setHoveredTws(null)}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded border transition-colors ${
                Math.abs(activeTws - s.tws) <= 2
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold'
                  : 'border-[#D8DECD] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E5EAD8]'
              }`}
            >
              <span className="w-2 h-0.5 rounded-full" style={{ backgroundColor: s.color }} />
              <span>{s.tws}k</span>
            </button>
          ))}
          <span className="text-[10px] text-[#53717F] font-mono ml-1">
            ▲ VMG: {upwindVmg.twa}&deg; ({upwindVmg.speed.toFixed(1)}k) &middot; ▼ {downwindVmg.twa}&deg; ({downwindVmg.speed.toFixed(1)}k)
          </span>
        </div>
      )}

      {/* Telemetry Footer */}
      <div className="w-full mt-2 pt-2 border-t border-[#D8DECD] text-center space-y-1.5">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <div
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold"
            style={{
              backgroundColor: `${pointOfSail.color}15`,
              color: pointOfSail.color,
              border: `1px solid ${pointOfSail.color}40`,
            }}
          >
            <span>{pointOfSail.name}</span>
            <span className="font-mono">({normalizedTwa}&deg; TWA)</span>
          </div>

          {typeof heelAngleDeg === 'number' && !Number.isNaN(heelAngleDeg) && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-[#8C6B2C]/12 text-[#8C6B2C] border border-[#8C6B2C]/30">
              Heel: {heelAngleDeg}&deg;
            </span>
          )}
        </div>

        {prevailingWind && (
          <p className="text-[11px] text-[#09384E] font-mono truncate" title={prevailingWind}>
            {prevailingWind}
          </p>
        )}

        <p className="text-[11px] text-[#53717F] italic leading-tight" title={effectiveSailPlan}>
          {effectiveSailPlan}
        </p>

        {seaState && (
          <p className="text-[10px] text-[#6A828F] font-mono">
            Swell: {seaState}
          </p>
        )}
      </div>
    </div>
  );
}
