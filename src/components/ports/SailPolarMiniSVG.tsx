'use client';

import React from 'react';

interface SailPolarMiniSVGProps {
  polarTwa: number; // True Wind Angle in degrees (0 to 180)
  prevailingWind: string;
  sailRecommendation: string;
  seaState?: string;
  targetSpeedKts?: number;
  size?: number;
  className?: string;
}

export default function SailPolarMiniSVG({
  polarTwa,
  prevailingWind,
  sailRecommendation,
  seaState,
  targetSpeedKts,
  size = 240,
  className = '',
}: SailPolarMiniSVGProps) {
  // Center coordinates for radial polar (100, 110 in a 200x210 viewBox)
  const cx = 100;
  const cy = 100;
  const maxRadius = 75; // represents 10 kts

  // Point of sail classification
  const getPointOfSail = (twa: number): { label: string; color: string } => {
    if (twa < 40) return { label: 'In Irons / No Sail Zone', color: '#ef4444' };
    if (twa <= 55) return { label: 'Close-Hauled', color: '#38bdf8' };
    if (twa <= 80) return { label: 'Close Reach', color: '#06b6d4' };
    if (twa <= 110) return { label: 'Beam Reach', color: '#10b981' };
    if (twa <= 145) return { label: 'Broad Reach', color: '#f59e0b' };
    if (twa <= 165) return { label: 'Deep Broad Reach', color: '#f97316' };
    return { label: 'Dead Run', color: '#818cf8' };
  };

  const pointOfSail = getPointOfSail(polarTwa);

  // Approximate Jeanneau 49 polar speeds at 15 kts TWS:
  // 45°: 7.1, 60°: 7.8, 90°: 8.2, 120°: 8.1, 150°: 7.4, 180°: 6.5
  const polarCurvePoints = [
    { twa: 40, spd: 5.5 },
    { twa: 50, spd: 7.2 },
    { twa: 65, spd: 7.9 },
    { twa: 90, spd: 8.4 },
    { twa: 110, spd: 8.5 },
    { twa: 130, spd: 8.2 },
    { twa: 145, spd: 7.8 },
    { twa: 160, spd: 7.1 },
    { twa: 180, spd: 6.5 },
  ];

  // Convert TWA and speed to SVG (x, y). Note: 0° is straight UP (wind origin)
  // Angle measured from UP (0°) clockwise
  const toXY = (twaDeg: number, spdKts: number) => {
    const rad = ((twaDeg - 90) * Math.PI) / 180;
    const r = (Math.min(spdKts, 10) / 10) * maxRadius;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  // Symmetrical right-hand side curve path string
  const pathData = polarCurvePoints
    .map((pt, i) => {
      const { x, y } = toXY(pt.twa, pt.spd);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  // Mirror left-hand side curve for aesthetic symmetry
  const mirrorPathData = polarCurvePoints
    .slice()
    .reverse()
    .map((pt, i) => {
      // mirror over vertical axis: angle = 360 - twa
      const { x, y } = toXY(360 - pt.twa, pt.spd);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  // Estimate leg target speed if not passed
  const estimatedSpeed =
    targetSpeedKts ??
    (polarTwa < 45
      ? 6.0
      : polarTwa <= 60
      ? 7.5
      : polarTwa <= 110
      ? 8.4
      : polarTwa <= 145
      ? 8.2
      : 7.2);

  const activeVector = toXY(polarTwa, estimatedSpeed);

  return (
    <div
      className={`bg-slate-900/80 border border-slate-700/60 rounded-xl p-4 flex flex-col items-center select-none shadow-lg ${className}`}
      style={{ maxWidth: size + 40 }}
    >
      <div className="w-full flex items-center justify-between text-xs mb-1">
        <span className="font-semibold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Jeanneau 49 Polar Target
        </span>
        <span className="text-amber-400 font-mono font-bold">{estimatedSpeed.toFixed(1)} kts</span>
      </div>

      <div className="relative" style={{ width: size, height: size * 0.95 }}>
        <svg
          viewBox="0 0 200 200"
          width="100%"
          height="100%"
          className="overflow-visible"
        >
          <defs>
            <radialGradient id="polarGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
            </radialGradient>
            <linearGradient id="activeBeam" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {/* Background Polar Glow */}
          <circle cx={cx} cy={cy} r={maxRadius} fill="url(#polarGlow)" />

          {/* Concentric Speed Rings: 2.5, 5, 7.5, 10 kts */}
          {[2.5, 5.0, 7.5, 10.0].map((spd) => {
            const r = (spd / 10) * maxRadius;
            return (
              <g key={spd}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke="#334155"
                  strokeWidth="0.8"
                  strokeDasharray={spd === 10 ? 'none' : '2,3'}
                />
                <text
                  x={cx + 3}
                  y={cy - r + 3}
                  fill="#64748b"
                  fontSize="6"
                  fontFamily="monospace"
                >
                  {spd}k
                </text>
              </g>
            );
          })}

          {/* Angle Radial Grid Lines */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
            const rad = ((angle - 90) * Math.PI) / 180;
            const x2 = cx + maxRadius * Math.cos(rad);
            const y2 = cy + maxRadius * Math.sin(rad);
            return (
              <line
                key={angle}
                x1={cx}
                y1={cy}
                x2={x2}
                y2={y2}
                stroke="#334155"
                strokeWidth="0.7"
              />
            );
          })}

          {/* Angle Degree Labels */}
          <text x={cx} y={cy - maxRadius - 4} textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontWeight="bold">
            0° WIND
          </text>
          <text x={cx + maxRadius + 10} y={cy + 2} textAnchor="start" fill="#64748b" fontSize="6.5">
            90°
          </text>
          <text x={cx} y={cy + maxRadius + 11} textAnchor="middle" fill="#64748b" fontSize="6.5">
            180°
          </text>

          {/* True Wind Vector Indicator (pointing down from 0°) */}
          <g transform={`translate(${cx}, 10)`}>
            <line x1="0" y1="0" x2="0" y2="16" stroke="#38bdf8" strokeWidth="2" />
            <polygon points="-3,14 3,14 0,18" fill="#38bdf8" />
          </g>

          {/* Theoretical Polar Envelope Curves (Port & Starboard) */}
          <path
            d={`${pathData} L ${cx} ${cy} Z`}
            fill="#38bdf8"
            fillOpacity="0.08"
            stroke="#38bdf8"
            strokeWidth="1.6"
          />
          <path
            d={`${mirrorPathData} L ${cx} ${cy} Z`}
            fill="#38bdf8"
            fillOpacity="0.05"
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeDasharray="2,2"
            opacity="0.6"
          />

          {/* Active Leg Point of Sail Vector */}
          <line
            x1={cx}
            y1={cy}
            x2={activeVector.x}
            y2={activeVector.y}
            stroke="url(#activeBeam)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Target Speed Operating Point Beacon */}
          <circle
            cx={activeVector.x}
            cy={activeVector.y}
            r="5"
            fill="#f59e0b"
            className="animate-pulse"
          />
          <circle
            cx={activeVector.x}
            cy={activeVector.y}
            r="2"
            fill="#ffffff"
          />

          {/* Vessel Silhouette at Center */}
          <g transform={`translate(${cx - 5}, ${cy - 8}) scale(0.5)`}>
            <path
              d="M10 0 C6 6 4 18 10 32 C16 18 14 6 10 0 Z"
              fill="#e2e8f0"
              stroke="#0f172a"
              strokeWidth="1.5"
            />
          </g>
        </svg>
      </div>

      {/* Point of Sail & Wind Summary */}
      <div className="w-full mt-2 pt-2 border-t border-slate-800 text-center">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold mb-1" style={{ backgroundColor: `${pointOfSail.color}20`, color: pointOfSail.color, border: `1px solid ${pointOfSail.color}50` }}>
          <span>{pointOfSail.label}</span>
          <span className="opacity-80">({polarTwa}° TWA)</span>
        </div>
        <p className="text-[11px] text-slate-300 font-mono truncate" title={prevailingWind}>
          {prevailingWind}
        </p>
        <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1 italic" title={sailRecommendation}>
          {sailRecommendation}
        </p>
      </div>
    </div>
  );
}
