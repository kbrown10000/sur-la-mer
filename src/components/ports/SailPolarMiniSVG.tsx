'use client';

import React from 'react';
import { Wind } from 'lucide-react';

interface SailPolarMiniSVGProps {
  polarTwa: number;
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
  targetSpeedKts,
  size = 240,
  className = '',
}: SailPolarMiniSVGProps) {
  const cx = 100;
  const cy = 100;
  const maxRadius = 75;

  const getPointOfSail = (twa: number): { label: string; color: string } => {
    if (twa < 40) return { label: 'In Irons / No Sail Zone', color: '#BD3F1D' };
    if (twa <= 55) return { label: 'Close-Hauled', color: '#09384E' };
    if (twa <= 80) return { label: 'Close Reach', color: '#1B576E' };
    if (twa <= 110) return { label: 'Beam Reach', color: '#1B7A5E' };
    if (twa <= 145) return { label: 'Broad Reach', color: '#9A6E1C' };
    if (twa <= 165) return { label: 'Deep Broad Reach', color: '#D84F29' };
    return { label: 'Dead Run', color: '#367684' };
  };

  const pointOfSail = getPointOfSail(polarTwa);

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

  const toXY = (twaDeg: number, spdKts: number) => {
    const rad = ((twaDeg - 90) * Math.PI) / 180;
    const r = (Math.min(spdKts, 10) / 10) * maxRadius;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const pathData = polarCurvePoints
    .map((pt, i) => {
      const { x, y } = toXY(pt.twa, pt.spd);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const mirrorPathData = polarCurvePoints
    .slice()
    .reverse()
    .map((pt, i) => {
      const { x, y } = toXY(360 - pt.twa, pt.spd);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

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
      className={`rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 flex flex-col items-center select-none shadow-sm ${className}`}
      style={{ maxWidth: size + 64 }}
    >
      <div className="w-full flex items-center justify-between text-xs mb-2 pb-2 border-b border-[#E5E7D8]">
        <span className="font-mono font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
          <Wind className="w-3.5 h-3.5 text-[#1B576E]" />
          J49 Polar Target
        </span>
        <span className="text-[#D84F29] font-mono font-bold tabular-nums">
          {estimatedSpeed.toFixed(1)} kts
        </span>
      </div>

      <div className="relative" style={{ width: size, height: size * 0.95 }}>
        <svg viewBox="0 0 200 200" width="100%" height="100%" className="overflow-visible">
          <circle cx={cx} cy={cy} r={maxRadius} fill="#E3F0F0" fillOpacity="0.65" />

          {[2.5, 5.0, 7.5, 10.0].map((spd) => {
            const r = (spd / 10) * maxRadius;
            return (
              <g key={spd}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke="#A5C3CC"
                  strokeWidth="0.9"
                  strokeDasharray={spd === 10 ? 'none' : '2,3'}
                />
                <text x={cx + 3} y={cy - r + 3} fill="#53717F" fontSize="6" fontFamily="monospace">
                  {spd}k
                </text>
              </g>
            );
          })}

          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
            const rad = ((angle - 90) * Math.PI) / 180;
            return (
              <line
                key={angle}
                x1={cx}
                y1={cy}
                x2={cx + maxRadius * Math.cos(rad)}
                y2={cy + maxRadius * Math.sin(rad)}
                stroke="#C5D9DE"
                strokeWidth="0.7"
              />
            );
          })}

          <text x={cx} y={cy - maxRadius - 4} textAnchor="middle" fill="#09384E" fontSize="6.5" fontWeight="bold">
            0&deg; WIND
          </text>
          <text x={cx + maxRadius + 10} y={cy + 2} textAnchor="start" fill="#53717F" fontSize="6.5">
            90&deg;
          </text>
          <text x={cx} y={cy + maxRadius + 11} textAnchor="middle" fill="#53717F" fontSize="6.5">
            180&deg;
          </text>

          <g transform={`translate(${cx}, 10)`}>
            <line x1="0" y1="0" x2="0" y2="16" stroke="#09384E" strokeWidth="2" />
            <polygon points="-3,14 3,14 0,18" fill="#09384E" />
          </g>

          <path
            d={`${pathData} L ${cx} ${cy} Z`}
            fill="#1B576E"
            fillOpacity="0.14"
            stroke="#09384E"
            strokeWidth="1.6"
          />
          <path
            d={`${mirrorPathData} L ${cx} ${cy} Z`}
            fill="#1B576E"
            fillOpacity="0.06"
            stroke="#1B576E"
            strokeWidth="1.1"
            strokeDasharray="2,2"
          />

          <line
            x1={cx}
            y1={cy}
            x2={activeVector.x}
            y2={activeVector.y}
            stroke="#D84F29"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          <circle cx={activeVector.x} cy={activeVector.y} r="5" fill="#D84F29" />
          <circle cx={activeVector.x} cy={activeVector.y} r="2" fill="#FAFBF4" />

          <g transform={`translate(${cx - 5}, ${cy - 8}) scale(0.5)`}>
            <path
              d="M10 0 C6 6 4 18 10 32 C16 18 14 6 10 0 Z"
              fill="#09384E"
              stroke="#FAFBF4"
              strokeWidth="1.5"
            />
          </g>
        </svg>
      </div>

      <div className="w-full mt-2 pt-3 border-t border-[#E5E7D8] text-center space-y-1">
        <div
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold"
          style={{
            backgroundColor: `${pointOfSail.color}18`,
            color: pointOfSail.color,
            border: `1px solid ${pointOfSail.color}40`,
          }}
        >
          <span>{pointOfSail.label}</span>
          <span>({polarTwa}&deg; TWA)</span>
        </div>
        <p className="text-[11px] text-[#09384E] font-mono truncate" title={prevailingWind}>
          {prevailingWind}
        </p>
        <p className="text-[11px] text-[#53717F] line-clamp-1 italic" title={sailRecommendation}>
          {sailRecommendation}
        </p>
      </div>
    </div>
  );
}
