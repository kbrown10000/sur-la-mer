'use client';

import React from 'react';
import {
  EvaluatedPassageConditions,
  SailorPassage,
  WindowVerdict,
} from '@/types/passages';
import { MONTH_SHORT } from '@/lib/passage-planner';
import WindPointOfSailSVG from './WindPointOfSailSVG';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Compass,
  Gauge,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Waves,
  Wind,
} from 'lucide-react';

interface SeasonalWorkbenchProps {
  passage: SailorPassage;
  monthIndex: number;
  windShiftDeg: number;
  windSpeedDelta: number;
  conditions: EvaluatedPassageConditions;
  onMonthChange: (m: number) => void;
  onWindShiftChange: (deg: number) => void;
  onWindSpeedDeltaChange: (kts: number) => void;
  onSnapToSweetSpot: () => void;
}

const VERDICT_META: Record<
  WindowVerdict,
  {
    label: string;
    barColor: string;
    badgeBg: string;
    badgeText: string;
    border: string;
  }
> = {
  optimal: {
    label: 'OPTIMAL SAILING WINDOW',
    barColor: '#1B7A5E',
    badgeBg: 'bg-[#1B7A5E]/12',
    badgeText: 'text-[#1B7A5E]',
    border: 'border-[#1B7A5E]/35',
  },
  shoulder: {
    label: 'SHOULDER WINDOW · WATCH GRIBS',
    barColor: '#B08B4B',
    badgeBg: 'bg-[#B08B4B]/15',
    badgeText: 'text-[#8C6B2C]',
    border: 'border-[#B08B4B]/40',
  },
  caution: {
    label: 'CAUTION · LUMPY OR EARLY STORM RISK',
    barColor: '#C39F58',
    badgeBg: 'bg-[#C39F58]/12',
    badgeText: 'text-[#8C6B2C]',
    border: 'border-[#C39F58]/35',
  },
  avoid: {
    label: 'DO NOT DEPART · PEAK STORM / GALE SEASON',
    barColor: '#D84F29',
    badgeBg: 'bg-[#D84F29]/15',
    badgeText: 'text-[#BD3F1D]',
    border: 'border-[#D84F29]/45',
  },
};

export default function SeasonalWorkbench({
  passage,
  monthIndex,
  windShiftDeg,
  windSpeedDelta,
  conditions,
  onMonthChange,
  onWindShiftChange,
  onWindSpeedDeltaChange,
  onSnapToSweetSpot,
}: SeasonalWorkbenchProps) {
  const verdict = VERDICT_META[conditions.verdict];
  const hasTweak = windShiftDeg !== 0 || windSpeedDelta !== 0;

  return (
    <div className="space-y-6">
      {/* Main 12-Column Interactive Chartroom Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 7 Cols: Seasonal Slider, 12-Month Window Ribbon & Sailor Briefing */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-5 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-7 shadow-sm">
          {/* Top Passage Title & Best Dates Header */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                LEG {String(passage.legNumber).padStart(2, '0')} &middot;{' '}
                {passage.sectorLabel.toUpperCase()} &middot;{' '}
                {passage.styleBadge.toUpperCase()}
              </p>
              <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums">
                {passage.totalNM.toLocaleString()} NM &middot;{' '}
                {passage.currentLabel}
              </span>
            </div>

            <h2 className="font-display text-3xl sm:text-5xl tracking-[0.04em] text-[#09384E] leading-[0.95] uppercase">
              {passage.fromName} &rarr; {passage.toName}
            </h2>

            <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
              {passage.sailorBrief}
            </p>
          </div>

          {/* Interactive Seasonal Slider Control */}
          <div className="rounded-xl border border-[#D4D7C5]/70 bg-[#F2F4E7]/60 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#53717F]">
                  SEASONAL DEPARTURE SLIDER
                </div>
                <div className="flex items-baseline gap-2.5 mt-0.5">
                  <span className="font-display text-3xl tracking-[0.04em] text-[#09384E] leading-none">
                    {conditions.monthFull.toUpperCase()}
                  </span>
                  <span className="font-mono text-xs text-[#1B576E] font-semibold">
                    Best Dates: {passage.bestDatesLabel}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onSnapToSweetSpot}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#C39F58]" />
                <span>Snap to Best Window</span>
              </button>
            </div>

            {/* Range Slider Jan (0) .. Dec (11) */}
            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={11}
                step={1}
                value={monthIndex}
                onChange={(e) => onMonthChange(Number(e.target.value))}
                aria-label="Select departure month to inspect seasonal wind and storm climatology"
                className="w-full h-2.5 rounded-full appearance-none bg-[#CBE3E6] accent-[#C39F58] cursor-pointer"
              />

              {/* Clickable 12-Month Climatology Ribbon */}
              <div className="grid grid-cols-12 gap-1 pt-1">
                {passage.monthly.map((m) => {
                  const isActive = m.monthIndex === monthIndex;
                  const meta = VERDICT_META[m.verdict];
                  return (
                    <button
                      key={m.monthIndex}
                      type="button"
                      onClick={() => onMonthChange(m.monthIndex)}
                      className={`group flex flex-col items-center gap-1 rounded-lg py-1.5 px-0.5 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                          : 'hover:bg-[#FAFBF4]/80 text-[#2D4E5E]'
                      }`}
                      title={`${MONTH_SHORT[m.monthIndex]}: ${m.windDirLabel} ${m.windMinKts}–${m.windMaxKts} kts (${meta.label})`}
                    >
                      <span
                        className="h-2 w-full max-w-[26px] rounded-full"
                        style={{ backgroundColor: meta.barColor }}
                      />
                      <span className="font-mono text-[10px] font-bold tabular-nums">
                        {MONTH_SHORT[m.monthIndex]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#53717F] pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2 rounded-full bg-[#1B7A5E]" />
                    Optimal
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2 rounded-full bg-[#B08B4B]" />
                    Shoulder
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2 rounded-full bg-[#D84F29]" />
                    Storm / Gale Peak
                  </span>
                </div>
                <span>Planned Blue Dot: {passage.plannedWindowLabel}</span>
              </div>
            </div>
          </div>

          {/* Live Verdict Banner + Seasonal Briefing */}
          <div
            className={`rounded-xl border p-4 space-y-2 ${verdict.badgeBg} ${verdict.border}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className={`inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.12em] ${verdict.badgeText}`}
              >
                {conditions.verdict === 'optimal' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{verdict.label}</span>
              </div>
              <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums">
                Cyclone / Storm Risk: {conditions.stormRiskPct}%
              </span>
            </div>
            <p className="text-sm text-[#09384E] leading-relaxed">
              {conditions.seasonalNote}
            </p>
          </div>

          {/* Key Telemetry Readout Tiles — Unified Hairline Ledger Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 rounded-xl border border-[#D4D7C5] divide-y sm:divide-y-0 sm:divide-x divide-[#D4D7C5] bg-[#F2F4E7]/50 overflow-hidden">
            <div className="p-3.5">
              <div className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#53717F]">
                <Wind className="w-3 h-3 text-[#1B576E]" />
                <span>Prevailing Wind</span>
              </div>
              <div className="font-display text-2xl tracking-[0.03em] text-[#09384E] mt-1 tabular-nums leading-none">
                {conditions.windDirLabel} {conditions.windMinKts}–{conditions.windMaxKts}k
              </div>
              <div className="font-mono text-[10px] text-[#53717F] mt-1 tabular-nums">
                From {conditions.windDirDeg}&deg;T
              </div>
            </div>

            <div className="p-3.5">
              <div className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#53717F]">
                <Waves className="w-3 h-3 text-[#1B576E]" />
                <span>Sea State</span>
              </div>
              <div className="font-display text-2xl tracking-[0.03em] text-[#09384E] mt-1 leading-none">
                {conditions.swellFt.split(' ')[0]} {conditions.swellFt.split(' ')[1]}
              </div>
              <div className="font-mono text-[10px] text-[#53717F] mt-1 truncate" title={conditions.swellFt}>
                {conditions.swellFt}
              </div>
            </div>

            <div className="p-3.5">
              <div className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#53717F]">
                <Gauge className="w-3 h-3 text-[#1B7A5E]" />
                <span>Est. SOG</span>
              </div>
              <div className="font-display text-2xl tracking-[0.03em] text-[#1B7A5E] mt-1 tabular-nums leading-none">
                {conditions.sogKts.toFixed(1)} KTS
              </div>
              <div className="font-mono text-[10px] text-[#53717F] mt-1 tabular-nums">
                ~{conditions.dailyRunNM} NM / 24h
              </div>
            </div>

            <div className="p-3.5">
              <div className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#53717F]">
                <Calendar className="w-3 h-3 text-[#8C6B2C]" />
                <span>Sea Time</span>
              </div>
              <div className="font-display text-2xl tracking-[0.03em] text-[#09384E] mt-1 tabular-nums leading-none">
                ~{conditions.estimatedDays} DAYS
              </div>
              <div className="font-mono text-[10px] text-[#53717F] mt-1">
                {passage.sector === 'pacific-coastal'
                  ? 'Split in coastal hops'
                  : 'Total underway'}
              </div>
            </div>
          </div>

          {/* Interactive "What-If" Wind Shift & Breeze Strength Tinker Bar */}
          <div className="rounded-xl border border-[#D4D7C5]/70 bg-[#F2F4E7]/40 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#8C6B2C]" />
                <span>Test a Weather Shift (Live Polar Sandbox)</span>
              </div>
              {hasTweak && (
                <button
                  type="button"
                  onClick={() => {
                    onWindShiftChange(0);
                    onWindSpeedDeltaChange(0);
                  }}
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#8C6B2C] hover:text-[#09384E] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Climatology
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1">
                <div className="flex justify-between font-mono text-[11px] text-[#2D4E5E] tabular-nums">
                  <span>Wind Direction Shift</span>
                  <span className="font-bold text-[#09384E]">
                    {windShiftDeg > 0 ? `+${windShiftDeg}` : windShiftDeg}&deg;
                  </span>
                </div>
                <input
                  type="range"
                  min={-60}
                  max={60}
                  step={5}
                  value={windShiftDeg}
                  onChange={(e) => onWindShiftChange(Number(e.target.value))}
                  aria-label="Test wind direction shift in degrees"
                  className="w-full h-2 rounded-full bg-[#D4D7C5] accent-[#09384E] cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between font-mono text-[11px] text-[#2D4E5E] tabular-nums">
                  <span>Breeze Strength Delta</span>
                  <span className="font-bold text-[#09384E]">
                    {windSpeedDelta > 0 ? `+${windSpeedDelta}` : windSpeedDelta} kts
                  </span>
                </div>
                <input
                  type="range"
                  min={-8}
                  max={12}
                  step={1}
                  value={windSpeedDelta}
                  onChange={(e) => onWindSpeedDeltaChange(Number(e.target.value))}
                  aria-label="Test wind speed delta in knots"
                  className="w-full h-2 rounded-full bg-[#D4D7C5] accent-[#1B576E] cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Interactive Wind Rose & Sail Trim Instrument */}
        <div className="lg:col-span-5 flex">
          <div className="w-full">
            <WindPointOfSailSVG
              courseHeadingDeg={passage.courseHeadingDeg}
              courseLabel={passage.courseLabel}
              conditions={conditions}
              fromName={passage.fromName}
              toName={passage.toName}
            />
          </div>
        </div>
      </div>

      {/* How This Passage Actually Breaks Down (Coastal Hops vs 3-Day Stretches vs Bluewater Push) */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              REAL-WORLD PASSAGE ANATOMY
            </p>
            <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase">
              {passage.sector === 'pacific-coastal'
                ? 'HOW WE ACTUALLY SAIL IT: COASTAL CRUISING + 2–3 DAY STRETCHES'
                : 'HOW THIS PASSAGE UNFOLDS STEP BY STEP'}
            </h3>
          </div>
          <span className="font-mono text-xs text-[#1B576E] font-semibold inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[#8C6B2C]" />
            <span>{passage.stretches.length} distinct stretches</span>
          </span>
        </div>

        {/* Stretches — De-nested Clean Hairline Ledger */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#D4D7C5] divide-y md:divide-y-0 md:divide-x divide-[#D4D7C5] bg-[#FAFBF4] overflow-hidden">
          {passage.stretches.map((st, idx) => {
            const isLongStretch =
              st.character === '2–3 Day Stretch' || st.character === 'Offshore Push';
            return (
              <div
                key={st.label}
                className="p-4 sm:p-5 flex flex-col justify-between gap-3 bg-[#FAFBF4] hover:bg-[#F2F4E7]/50 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#53717F]">
                      STAGE 0{idx + 1}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                        isLongStretch
                          ? 'bg-[#09384E] text-[#C39F58] border-[#09384E]'
                          : 'bg-[#E3F0F0] text-[#1B576E] border-[#CBE3E6]'
                      }`}
                    >
                      {st.character}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#09384E] leading-snug">
                    {st.label}
                  </h4>
                  <p className="text-xs text-[#2D4E5E] leading-relaxed">
                    {st.note}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#D4D7C5]/70 font-mono text-xs font-bold tabular-nums">
                  <span className="text-[#09384E]">{st.nm} NM</span>
                  <span className="text-[#8C6B2C]">{st.days}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
