'use client';

import { PASSAGE_LEGS } from './passage-data';

interface PassageGraphSVGProps {
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
}

const MILESTONE_AXIS_LABELS: { line1: string; line2?: string }[] = [
  { line1: 'Santa', line2: 'Barbara' },
  { line1: 'Cabo' },
  { line1: 'Zihuatanejo' },
  { line1: 'Costa', line2: 'Rica' },
  { line1: 'Panama &', line2: 'San Blas' },
  { line1: 'Grand', line2: 'Cayman' },
  { line1: 'Exuma', line2: 'Cays' },
  { line1: 'Bermuda' },
  { line1: 'Azores' },
  { line1: 'Gibraltar' },
  { line1: 'Mallorca' },
  { line1: 'Amalfi' },
];

export default function PassageGraphSVG({
  activePortIndex,
  onSelectPort,
}: PassageGraphSVGProps) {
  const W = 920;
  const H = 240;
  const padL = 48;
  const padR = 48;
  const padT = 28;
  const padB = 62;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const stepX = plotW / (PASSAGE_LEGS.length - 1);

  const xAt = (i: number) => padL + i * stepX;
  const yWind = (kts: number) => padT + plotH * (1 - kts / 32);
  const ySpeed = (kts: number) => padT + plotH * (1 - kts / 10);
  const yRisk = (pct: number) => padT + plotH * (1 - pct / 100);

  let windPoly = '';
  PASSAGE_LEGS.forEach((p, i) => {
    windPoly += `${xAt(i).toFixed(1)},${yWind(p.windMax).toFixed(1)} `;
  });
  for (let i = PASSAGE_LEGS.length - 1; i >= 0; i--) {
    windPoly += `${xAt(i).toFixed(1)},${yWind(PASSAGE_LEGS[i].windMin).toFixed(1)} `;
  }

  let peakDangerPath = `M ${xAt(0).toFixed(1)} ${padT + plotH} `;
  PASSAGE_LEGS.forEach((p, i) => {
    peakDangerPath += `L ${xAt(i).toFixed(1)} ${yRisk(p.peakDangerHere).toFixed(1)} `;
  });
  peakDangerPath += `L ${xAt(PASSAGE_LEGS.length - 1).toFixed(1)} ${padT + plotH} Z`;

  const speedPts = PASSAGE_LEGS.map(
    (p, i) => `${xAt(i).toFixed(1)},${ySpeed(p.boatSpeed).toFixed(1)}`
  ).join(' ');

  return (
    <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E]">
            SEASONAL WIND, J49 SPEED &amp; HURRICANE VALLEY CHART
          </h3>
          <p className="text-xs sm:text-sm text-[#2D4E5E] mt-0.5">
            Departure timing threads the calm trade-wind corridor between Eastern Pacific and Atlantic hurricane peaks. Click any milestone column to fly the globe there.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3.5 text-[11px] font-mono text-[#2D4E5E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm bg-[#367684]/30 border border-[#1B576E]" />
            <span>Wind Band</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded bg-[#1B7A5E]" />
            <span>J49 Speed</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm bg-[#D84F29]/15 border border-[#D84F29]/60" />
            <span>Avoided Storm Peak</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B08B4B]" />
            <span>Fun Index</span>
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto no-scrollbar">
        <div className="min-w-[760px]">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none">
            {/* Horizontal Chart Grid Lines */}
            {[0, 8, 16, 24, 32].map((kts) => {
              const y = yWind(kts);
              return (
                <g key={`wind-${kts}`}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke="#D4D7C5"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#53717F"
                  >
                    {kts}kt
                  </text>
                </g>
              );
            })}

            {/* Right Speed Scale */}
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
                  fill="#1B7A5E"
                >
                  {s}kt
                </text>
              );
            })}

            {/* Peak Hurricane Danger Envelope */}
            <path
              d={peakDangerPath}
              fill="rgba(216, 79, 41, 0.11)"
              stroke="rgba(216, 79, 41, 0.55)"
              strokeDasharray="4 3"
              strokeWidth="1.4"
            />
            <text
              x={xAt(5.5)}
              y={padT + 16}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fill="#BD3F1D"
            >
              OFF-SEASON HURRICANE PEAKS (AVOIDED BY TIMING)
            </text>

            {/* Wind Speed Ribbon */}
            <polygon
              points={windPoly}
              fill="rgba(54, 118, 132, 0.2)"
              stroke="#1B576E"
              strokeWidth="1.6"
            />

            {/* J49 Boat Speed Polyline */}
            <polyline
              points={speedPts}
              fill="none"
              stroke="#1B7A5E"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Interactive Milestone Columns */}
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
                  className="cursor-pointer"
                  onClick={() => onSelectPort(i)}
                >
                  <rect
                    x={cx - colW / 2}
                    y={padT}
                    width={colW}
                    height={plotH}
                    fill={isActive ? '#1B576E' : 'transparent'}
                    fillOpacity={isActive ? 0.1 : 0}
                  />

                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={padT + plotH}
                    stroke={isActive ? '#D84F29' : '#D4D7C5'}
                    strokeWidth={isActive ? 2 : 1}
                  />

                  {/* Wind Direction Vector */}
                  <g transform={`translate(${cx}, ${midWindY}) rotate(${p.windDeg})`}>
                    <line x1="0" y1="-6" x2="0" y2="6" stroke="#09384E" strokeWidth="1.8" />
                    <polygon points="0,8 -3.5,2 3.5,2" fill="#09384E" />
                  </g>

                  {/* J49 Speed Node */}
                  <circle
                    cx={cx}
                    cy={spY}
                    r={isActive ? 6 : 4}
                    fill="#1B7A5E"
                    stroke="#FAFBF4"
                    strokeWidth="1.8"
                  />

                  {/* Fun Index Brass Dot */}
                  <circle cx={cx} cy={padT - 10} r={funR} fill="#B08B4B" />

                  {/* Distinct, Non-Truncated Milestone X-Axis Labels */}
                  {(() => {
                    const labelDef = MILESTONE_AXIS_LABELS[i] || { line1: p.short };
                    return (
                      <text
                        x={cx}
                        y={padT + plotH + (labelDef.line2 ? 14 : 18)}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={isActive ? '700' : '600'}
                        fill={isActive ? '#D84F29' : '#09384E'}
                      >
                        <tspan x={cx}>{labelDef.line1}</tspan>
                        {labelDef.line2 && (
                          <tspan x={cx} dy="12">
                            {labelDef.line2}
                          </tspan>
                        )}
                      </text>
                    );
                  })()}

                  <text
                    x={cx}
                    y={padT + plotH + 44}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontFamily="monospace"
                    fill="#53717F"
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
