'use client';

import { PASSAGE_LEGS } from './passage-data';

interface PassageGraphSVGProps {
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
}

export default function PassageGraphSVG({
  activePortIndex,
  onSelectPort,
}: PassageGraphSVGProps) {
  const W = 920;
  const H = 220;
  const padL = 46;
  const padR = 46;
  const padT = 26;
  const padB = 48;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const stepX = plotW / (PASSAGE_LEGS.length - 1);

  const xAt = (i: number) => padL + i * stepX;
  const yWind = (kts: number) => padT + plotH * (1 - kts / 32); // 0..32 kts
  const ySpeed = (kts: number) => padT + plotH * (1 - kts / 10); // 0..10 kts
  const yRisk = (pct: number) => padT + plotH * (1 - pct / 100); // 0..100%

  // Build Wind Min-Max Ribbon polygon points
  let windPoly = '';
  PASSAGE_LEGS.forEach((p, i) => {
    windPoly += `${xAt(i).toFixed(1)},${yWind(p.windMax).toFixed(1)} `;
  });
  for (let i = PASSAGE_LEGS.length - 1; i >= 0; i--) {
    windPoly += `${xAt(i).toFixed(1)},${yWind(PASSAGE_LEGS[i].windMin).toFixed(1)} `;
  }

  // Peak Hurricane Danger envelope (the dangerous off-season peak we avoid)
  let peakDangerPath = `M ${xAt(0).toFixed(1)} ${padT + plotH} `;
  PASSAGE_LEGS.forEach((p, i) => {
    peakDangerPath += `L ${xAt(i).toFixed(1)} ${yRisk(p.peakDangerHere).toFixed(1)} `;
  });
  peakDangerPath += `L ${xAt(PASSAGE_LEGS.length - 1).toFixed(1)} ${padT + plotH} Z`;

  // J49 Target Speed polyline points
  const speedPts = PASSAGE_LEGS.map(
    (p, i) => `${xAt(i).toFixed(1)},${ySpeed(p.boatSpeed).toFixed(1)}`
  ).join(' ');

  return (
    <div className="rounded-2xl border border-[#182b3d] bg-[#081726] p-4 sm:p-5 shadow-xl space-y-3">
      {/* Header and Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <span>Seasonal Wind, Boat Speed &amp; Hurricane Valley Graph</span>
            <span className="text-[11px] font-mono text-slate-400 font-normal hidden sm:inline">
              (Click column to jump)
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            Notice how our timing threads the green safety valley between Eastern Pacific and Atlantic storm peaks.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm bg-[#38bdf8]/40 border border-[#38bdf8]" />
            <span className="text-slate-300">Wind Band (kts)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-3.5 rounded bg-emerald-400" />
            <span className="text-slate-300">J49 Speed</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm bg-rose-500/20 border border-rose-500/50" />
            <span className="text-slate-300">Peak Storm Risk (Avoided)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="text-slate-300">Fun Index</span>
          </span>
        </div>
      </div>

      {/* SVG Canvas Container */}
      <div className="w-full overflow-x-auto no-scrollbar">
        <div className="min-w-[760px]">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none">
            {/* Horizontal Grid Lines */}
            {[0, 8, 16, 24, 32].map((kts) => {
              const y = yWind(kts);
              return (
                <g key={`wind-${kts}`}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke="#182b3d"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#64748b"
                  >
                    {kts}kt
                  </text>
                </g>
              );
            })}

            {/* Right Speed Scale (kts) */}
            {[4, 6, 8, 10].map((s) => {
              const y = ySpeed(s);
              return (
                <text
                  key={`speed-${s}`}
                  x={W - padR + 8}
                  y={y + 3}
                  textAnchor="start"
                  fontSize="10"
                  fontFamily="monospace"
                  fill="#34d399"
                >
                  {s}kt
                </text>
              );
            })}

            {/* Peak Hurricane Danger Envelope */}
            <path
              d={peakDangerPath}
              fill="rgba(244, 63, 94, 0.12)"
              stroke="rgba(244, 63, 94, 0.45)"
              strokeDasharray="4 3"
              strokeWidth="1.5"
            />
            <text
              x={xAt(5.5)}
              y={padT + 18}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="rgba(244, 63, 94, 0.85)"
            >
              ⚠ Off-Season Hurricane Peaks (Safely Avoided by Voyage Timing!)
            </text>

            {/* Wind Speed Ribbon */}
            <polygon
              points={windPoly}
              fill="rgba(56, 189, 248, 0.22)"
              stroke="#38bdf8"
              strokeWidth="1.6"
            />

            {/* J49 Boat Speed Polyline */}
            <polyline
              points={speedPts}
              fill="none"
              stroke="#10b981"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Interactive Port Columns */}
            {PASSAGE_LEGS.map((p, i) => {
              const cx = xAt(i);
              const colW = stepX;
              const isActive = i === activePortIndex;
              const midWindY = yWind((p.windMin + p.windMax) / 2);
              const spY = ySpeed(p.boatSpeed);
              const funR = 3.5 + ((p.funIndex - 85) / 15) * 4;

              return (
                <g
                  key={p.short}
                  className="cursor-pointer transition-opacity"
                  onClick={() => onSelectPort(i)}
                >
                  {/* Hover & Active Column Highlight */}
                  <rect
                    x={cx - colW / 2}
                    y={padT}
                    width={colW}
                    height={plotH}
                    fill={isActive ? '#38bdf8' : 'transparent'}
                    fillOpacity={isActive ? 0.12 : 0}
                    className="hover:fill-[#38bdf8] hover:fill-opacity-10 transition-colors"
                  />

                  {/* Vertical Guide Line */}
                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={padT + plotH}
                    stroke={isActive ? '#38bdf8' : '#182b3d'}
                    strokeWidth={isActive ? 2 : 1}
                  />

                  {/* Wind Direction Arrow */}
                  <g transform={`translate(${cx}, ${midWindY}) rotate(${p.windDeg})`}>
                    <line x1="0" y1="-6" x2="0" y2="6" stroke="#38bdf8" strokeWidth="2" />
                    <polygon points="0,8 -3.5,2 3.5,2" fill="#38bdf8" />
                  </g>

                  {/* J49 Speed Node */}
                  <circle
                    cx={cx}
                    cy={spY}
                    r={isActive ? 6 : 4}
                    fill="#10b981"
                    stroke="#081726"
                    strokeWidth="1.8"
                  />

                  {/* Fun Index Badge Dot */}
                  <circle
                    cx={cx}
                    cy={padT - 10}
                    r={funR}
                    fill="#f59e0b"
                    fillOpacity="0.9"
                  />

                  {/* X Axis: Short Port Name */}
                  <text
                    x={cx}
                    y={padT + plotH + 18}
                    textAnchor="middle"
                    fontSize="11"
                    fontFamily="sans-serif"
                    fontWeight={isActive ? '700' : '500'}
                    fill={isActive ? '#38bdf8' : '#e2e8f0'}
                  >
                    {p.short.split(' ')[0]}
                  </text>

                  {/* X Axis: Arrival Month */}
                  <text
                    x={cx}
                    y={padT + plotH + 34}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#94a3b8"
                  >
                    {p.monthLabel.replace('Late ', '').replace('Early ', '')}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
