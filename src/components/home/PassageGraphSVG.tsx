'use client';

import { useState } from 'react';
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
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const inspectedIndex = hoveredIndex ?? activePortIndex;
  const activeLeg = PASSAGE_LEGS[inspectedIndex] || PASSAGE_LEGS[0];

  // Two cleanly separated, horizontally aligned chart bands sharing the same 12 milestone columns:
  // Band 1 (Top): Steady Trade Winds (0-32 kt left) + J49 Boat Speed (4-10 kt right)
  // Band 2 (Bottom): Hurricane Safety — Our Safe 0-5% Window (bold green hero) vs Skipped Hurricane Season (faded background silhouette)
  const W = 920;
  const padL = 56;
  const padR = 54;
  const padB = 64;

  const topPanelY = 28;
  const topPanelH = 122;
  const panelGap = 40;
  const botPanelY = topPanelY + topPanelH + panelGap;
  const botPanelH = 100;
  const H = botPanelY + botPanelH + padB;

  const plotW = W - padL - padR;
  const stepX = plotW / (PASSAGE_LEGS.length - 1);

  const xAt = (i: number) => padL + i * stepX;
  const yWind = (kts: number) => topPanelY + topPanelH * (1 - kts / 32);
  const ySpeed = (kts: number) => topPanelY + topPanelH * (1 - (kts - 4) / 6);
  const yRisk = (pct: number) => botPanelY + botPanelH * (1 - pct / 100);

  let windPoly = '';
  PASSAGE_LEGS.forEach((p, i) => {
    windPoly += `${xAt(i).toFixed(1)},${yWind(p.windMax).toFixed(1)} `;
  });
  for (let i = PASSAGE_LEGS.length - 1; i >= 0; i--) {
    windPoly += `${xAt(i).toFixed(1)},${yWind(PASSAGE_LEGS[i].windMin).toFixed(1)} `;
  }

  const speedPts = PASSAGE_LEGS.map(
    (p, i) => `${xAt(i).toFixed(1)},${ySpeed(p.boatSpeed).toFixed(1)}`
  ).join(' ');

  let peakDangerPath = `M ${xAt(0).toFixed(1)} ${botPanelY + botPanelH} `;
  PASSAGE_LEGS.forEach((p, i) => {
    peakDangerPath += `L ${xAt(i).toFixed(1)} ${yRisk(p.peakDangerHere).toFixed(1)} `;
  });
  peakDangerPath += `L ${xAt(PASSAGE_LEGS.length - 1).toFixed(1)} ${botPanelY + botPanelH} Z`;

  const ourRiskPts = PASSAGE_LEGS.map(
    (p, i) => `${xAt(i).toFixed(1)},${yRisk(p.hurricaneRisk).toFixed(1)}`
  ).join(' ');

  const safeZoneTopY = yRisk(15);
  const safeZoneH = botPanelY + botPanelH - safeZoneTopY;

  return (
    <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 shadow-sm space-y-4">
      {/* Header & Reassuring Plain-English Summary */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              CLIMATOLOGY &amp; SAFETY TIMING
            </p>
            <span className="inline-flex items-center rounded-full bg-[#1B7A5E]/12 border border-[#1B7A5E]/30 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#1B7A5E]">
              All 12 Stops Safe (0&ndash;5% Storm Risk)
            </span>
          </div>
          <h3 className="font-serif font-bold text-2xl sm:text-3xl tracking-[-0.01em] text-[#09384E] mt-1">
            Why Our Schedule Stays Clear of Hurricanes
          </h3>
          <p className="text-xs sm:text-sm text-[#2D4E5E] mt-1 max-w-3xl leading-relaxed">
            Good news: <strong className="text-[#1B7A5E]">every stop stays in the green 0&ndash;5% safe zone.</strong> We sail Mexico <em>after</em> Pacific hurricane season ends and cross the Caribbean &amp; Atlantic <em>before</em> Atlantic hurricane season begins. The faint gray mountains show the storm months we skip.
          </p>
        </div>

        {/* Clean Plain-English Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono text-[#2D4E5E] shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm bg-[#367684]/25 border border-[#1B576E]" />
            <span>Trade Winds</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-[#1B7A5E]" />
            <span>J49 Speed</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm bg-[#1B7A5E]/20 border border-[#1B7A5E]" />
            <span>Our Safe Dates</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-sm bg-[#53717F]/12 border border-dashed border-[#53717F]/70" />
            <span>Skipped Storm Season</span>
          </span>
        </div>
      </div>

      {/* Live Inspected Milestone Readout Bar — Instant Good-News Decoding */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-3 text-xs">
        <div className="col-span-2 sm:col-span-1 border-b sm:border-b-0 sm:border-r border-[#D4D7C5] pb-2 sm:pb-0 sm:pr-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C6B2C] font-bold">
            {String(inspectedIndex + 1).padStart(2, '0')} / 12 &bull; {activeLeg.monthLabel}
          </div>
          <div className="font-serif font-bold text-base text-[#09384E] leading-tight mt-0.5">
            {activeLeg.short}
          </div>
        </div>

        <div className="sm:pl-1">
          <div className="font-mono text-[10px] uppercase text-[#53717F]">Trade Wind</div>
          <div className="font-mono font-bold text-[#09384E] tabular-nums mt-0.5">
            {activeLeg.windDir} {activeLeg.windMin}&ndash;{activeLeg.windMax} kt
          </div>
        </div>

        <div>
          <div className="font-mono text-[10px] uppercase text-[#53717F]">J49 Boat Speed</div>
          <div className="font-mono font-bold text-[#1B7A5E] tabular-nums mt-0.5">
            {activeLeg.boatSpeed.toFixed(1)} kt avg
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <div className="font-mono text-[10px] uppercase text-[#53717F]">Our Hurricane Risk</div>
          <div className="font-mono font-bold tabular-nums mt-0.5">
            <span className="text-[#1B7A5E]">{activeLeg.hurricaneRisk}% &middot; Safe</span>
            <span className="block text-[10px] font-normal text-[#53717F]">
              Skips {activeLeg.peakDangerHere}% storm season
            </span>
          </div>
        </div>

        <div>
          <div className="font-mono text-[10px] uppercase text-[#53717F]">Fun Index</div>
          <div className="font-mono font-bold text-[#8C6B2C] tabular-nums mt-0.5">
            {activeLeg.funIndex} / 100
          </div>
        </div>
      </div>

      {/* Synchronized Two-Band SVG Chart */}
      <div className="w-full overflow-x-auto no-scrollbar">
        <div className="min-w-[760px]">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto block select-none"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            {/* ==================== PANEL 1: SAILING WIND & J49 SPEED ==================== */}
            <text
              x={padL}
              y={14}
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
              fill="#1B576E"
              letterSpacing="0.08em"
            >
              1. STEADY TRADE WINDS (KT) &amp; DIRECTION
            </text>
            <text
              x={W - padR}
              y={14}
              textAnchor="end"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
              fill="#1B7A5E"
              letterSpacing="0.08em"
            >
              J49 BOAT SPEED (KT)
            </text>

            {/* Panel 1 Horizontal Grid + Left Wind Axis */}
            {[0, 8, 16, 24, 32].map((kts) => {
              const y = yWind(kts);
              return (
                <g key={`wind-${kts}`}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke={kts === 0 ? '#B8BDA8' : '#E2E4D5'}
                    strokeDasharray={kts === 0 ? undefined : '3 3'}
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

            {/* Panel 1 Right J49 Speed Axis */}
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

            {/* Trade Wind Shaded Corridor */}
            <polygon
              points={windPoly}
              fill="rgba(54, 118, 132, 0.22)"
              stroke="#1B576E"
              strokeWidth="1.5"
            />

            {/* J49 Boat Speed Line */}
            <polyline
              points={speedPts}
              fill="none"
              stroke="#1B7A5E"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* ==================== PANEL 2: HURRICANE SAFETY (0-100%) ==================== */}
            <text
              x={padL}
              y={botPanelY - 12}
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
              fill="#1B7A5E"
              letterSpacing="0.08em"
            >
              2. HURRICANE SAFETY &mdash; OUR GREEN SAFE DATES VS. SKIPPED STORM MONTHS
            </text>
            <text
              x={W - padR}
              y={botPanelY - 12}
              textAnchor="end"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
              fill="#1B7A5E"
            >
              ALL STOPS: 0&ndash;5% RISK (SAFE)
            </text>

            {/* Panel 2 Safe Green Zone Band (0% to 15%) */}
            <rect
              x={padL}
              y={safeZoneTopY}
              width={plotW}
              height={safeZoneH}
              fill="rgba(27, 122, 94, 0.14)"
            />

            {/* Panel 2 Horizontal Grid (0%, 50%, 100%) */}
            {[0, 50, 100].map((pct) => {
              const y = yRisk(pct);
              return (
                <g key={`risk-${pct}`}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke={pct === 0 ? '#1B7A5E' : '#E2E4D5'}
                    strokeOpacity={pct === 0 ? 0.45 : 1}
                    strokeDasharray={pct === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#53717F"
                  >
                    {pct}%
                  </text>
                </g>
              );
            })}

            {/* Right-edge Safe Zone Label */}
            <text
              x={W - padR + 8}
              y={yRisk(6) + 3}
              textAnchor="start"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
              fill="#1B7A5E"
            >
              SAFE
            </text>

            {/* Skipped Hurricane Season Background Silhouette (quiet slate—NOT scary alarm red) */}
            <path
              d={peakDangerPath}
              fill="rgba(83, 113, 127, 0.12)"
              stroke="rgba(83, 113, 127, 0.52)"
              strokeDasharray="4 3"
              strokeWidth="1.35"
            />

            {/* Calm Contextual Labels for Skipped Storm Seasons */}
            <text
              x={xAt(1.85)}
              y={yRisk(88) - 4}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="600"
              fill="#53717F"
            >
              SKIPPED: AUG&ndash;SEP STORMS
            </text>
            <text
              x={xAt(6.1)}
              y={yRisk(82) - 4}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="600"
              fill="#53717F"
            >
              SKIPPED: AUG&ndash;OCT STORMS
            </text>

            {/* Our Actual Safe Voyage Risk Floor Line — Bold Green Good-News Hero */}
            <polyline
              points={ourRiskPts}
              fill="none"
              stroke="#1B7A5E"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* ==================== SHARED INTERACTIVE COLUMNS & X-AXIS ==================== */}
            {PASSAGE_LEGS.map((p, i) => {
              const cx = xAt(i);
              const colW = stepX;
              const isSelected = i === activePortIndex;
              const isInspected = i === inspectedIndex;
              const midWindY = yWind((p.windMin + p.windMax) / 2);
              const spY = ySpeed(p.boatSpeed);
              const ourRiskY = yRisk(p.hurricaneRisk);
              const peakRiskY = yRisk(p.peakDangerHere);
              const labelDef = MILESTONE_AXIS_LABELS[i] || { line1: p.short };

              return (
                <g
                  key={p.short}
                  className="cursor-pointer"
                  onClick={() => onSelectPort(i)}
                  onMouseEnter={() => setHoveredIndex(i)}
                >
                  {/* Full-height hover/click hit target spanning both bands */}
                  <rect
                    x={cx - colW / 2}
                    y={topPanelY}
                    width={colW}
                    height={botPanelY + botPanelH - topPanelY + 54}
                    fill={isInspected ? '#1B576E' : 'transparent'}
                    fillOpacity={isInspected ? 0.08 : 0}
                  />

                  {/* Synchronized Column Guide Lines */}
                  <line
                    x1={cx}
                    y1={topPanelY}
                    x2={cx}
                    y2={topPanelY + topPanelH}
                    stroke={isSelected ? '#1B7A5E' : isInspected ? '#8C6B2C' : '#E2E4D5'}
                    strokeWidth={isSelected ? 1.8 : isInspected ? 1.3 : 0.9}
                  />
                  <line
                    x1={cx}
                    y1={botPanelY}
                    x2={cx}
                    y2={botPanelY + botPanelH}
                    stroke={isSelected ? '#1B7A5E' : isInspected ? '#8C6B2C' : '#E2E4D5'}
                    strokeWidth={isSelected ? 1.8 : isInspected ? 1.3 : 0.9}
                  />

                  {/* Wind Direction Vector inside Wind Band */}
                  <g transform={`translate(${cx}, ${midWindY}) rotate(${p.windDeg})`}>
                    <line x1="0" y1="-5" x2="0" y2="5" stroke="#09384E" strokeWidth="1.6" />
                    <polygon points="0,7 -3,1.5 3,1.5" fill="#09384E" />
                  </g>

                  {/* J49 Boat Speed Node */}
                  <circle
                    cx={cx}
                    cy={spY}
                    r={isInspected ? 5.5 : 3.8}
                    fill="#1B7A5E"
                    stroke="#FAFBF4"
                    strokeWidth="1.8"
                  />

                  {/* Skipped Peak Reference Dot on Inspected Column */}
                  {isInspected && (
                    <circle
                      cx={cx}
                      cy={peakRiskY}
                      r="3.8"
                      fill="#53717F"
                      stroke="#FAFBF4"
                      strokeWidth="1.4"
                    />
                  )}

                  {/* Our Actual Safe Storm Risk Node (Green Safe Floor) */}
                  <circle
                    cx={cx}
                    cy={ourRiskY}
                    r={isInspected ? 5.5 : 4}
                    fill="#1B7A5E"
                    stroke="#FAFBF4"
                    strokeWidth="1.8"
                  />

                  {/* Distinct, Non-Truncated 2-Line Milestone Labels */}
                  <text
                    x={cx}
                    y={botPanelY + botPanelH + (labelDef.line2 ? 15 : 20)}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={isSelected || isInspected ? '700' : '600'}
                    fill={isSelected ? '#1B7A5E' : '#09384E'}
                  >
                    <tspan x={cx}>{labelDef.line1}</tspan>
                    {labelDef.line2 && (
                      <tspan x={cx} dy="12">
                        {labelDef.line2}
                      </tspan>
                    )}
                  </text>

                  <text
                    x={cx}
                    y={botPanelY + botPanelH + 46}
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
