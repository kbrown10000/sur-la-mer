'use client';

import React, { useMemo, useState } from 'react';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import {
  calculateVoyageRhythm,
  formatShortDate,
} from '@/lib/passage-planner';
import {
  AlertTriangle,
  Anchor,
  Calendar,
  CheckCircle2,
  Compass,
  RotateCcw,
  Sailboat,
  Wind,
} from 'lucide-react';
import ChartSelect from '@/components/shared/ChartSelect';

type VibePreset = 'keep-moving' | 'balanced' | 'linger';

function buildPresetAllocations(preset: VibePreset): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of SAILOR_PASSAGES) {
    if (preset === 'keep-moving') {
      out[p.id] = Math.max(p.minAnchorDays, Math.round(p.defaultAnchorDays * 0.65));
    } else if (preset === 'linger') {
      out[p.id] = Math.min(p.maxAnchorDays, Math.round(p.defaultAnchorDays * 1.45));
    } else {
      out[p.id] = p.defaultAnchorDays;
    }
  }
  return out;
}

const DEPARTURE_OPTIONS = [
  { label: 'Oct 15, 2027 (Early)', date: new Date(Date.UTC(2027, 9, 15)) },
  { label: 'Oct 28, 2027 (Target)', date: new Date(Date.UTC(2027, 9, 28)) },
  { label: 'Nov 10, 2027 (Relaxed)', date: new Date(Date.UTC(2027, 10, 10)) },
  { label: 'Nov 24, 2027 (Late Baja)', date: new Date(Date.UTC(2027, 10, 24)) },
];

export default function AnchorageRhythmPlanner() {
  const [preset, setPreset] = useState<VibePreset | 'custom'>('balanced');
  const [anchorDays, setAnchorDays] = useState<Record<string, number>>(() =>
    buildPresetAllocations('balanced')
  );
  const [departIdx, setDepartIdx] = useState<number>(1);
  const [avgSpeedKts, setAvgSpeedKts] = useState<number>(6.8);
  const [pacificMode, setPacificMode] = useState<'coastal-hops' | 'three-day-pushes'>(
    'coastal-hops'
  );

  const rhythm = useMemo(
    () =>
      calculateVoyageRhythm(SAILOR_PASSAGES, anchorDays, {
        startDate: DEPARTURE_OPTIONS[departIdx].date,
        avgSpeedKts,
        pacificCoastalMode: pacificMode,
      }),
    [anchorDays, departIdx, avgSpeedKts, pacificMode]
  );

  const handleApplyPreset = (next: VibePreset) => {
    setPreset(next);
    setAnchorDays(buildPresetAllocations(next));
  };

  const handleLegDaysChange = (id: string, days: number) => {
    setPreset('custom');
    setAnchorDays((prev) => ({ ...prev, [id]: days }));
  };

  return (
    <section className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-8 shadow-sm space-y-7">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            LOOSE DURATION &amp; TIME-AT-ANCHORAGE SANDBOX
          </p>
          <h2 className="font-display text-3xl sm:text-5xl tracking-[0.04em] text-[#09384E] uppercase leading-[0.95]">
            HOW LONG AT ANCHOR VS. AT SEA?
          </h2>
          <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
            Not that we want to plan much&mdash;cruising schedules are famously written in sand at low tide. Nudge the sliders just to feel the real rhythm of a 9,350 NM voyage (spoiler: most of your time is spent swinging happily on the hook, not pounding offshore) and see how lingering shifts your Atlantic weather window.
          </p>
        </div>

        {/* Vibe Preset Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(
            [
              { id: 'keep-moving', label: 'Keep Moving' },
              { id: 'balanced', label: 'Balanced Blue Dot' },
              { id: 'linger', label: 'Linger & Gunkhole' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={preset === item.id}
              onClick={() => handleApplyPreset(item.id)}
              className={`rounded-full px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer border ${
                preset === item.id
                  ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                  : 'bg-[#F2F4E7] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
              }`}
            >
              {item.label}
            </button>
          ))}
          {preset === 'custom' && (
            <span className="rounded-full border border-[#8C6B2C]/50 bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E]">
              Custom Mix
            </span>
          )}
        </div>
      </div>

      {/* Top Controls + Summary Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Global Loose Knobs */}
        <div className="lg:col-span-5 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              LOOSE VOYAGE DIALS
            </span>
            <button
              type="button"
              onClick={() => {
                setDepartIdx(1);
                setAvgSpeedKts(6.8);
                setPacificMode('coastal-hops');
                handleApplyPreset('balanced');
              }}
              className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#1B576E] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          {/* Launch Window */}
          <div className="space-y-1.5">
            <label
              htmlFor="departure-window-select"
              className="block font-mono text-[11px] font-bold uppercase text-[#09384E]"
            >
              Rough Santa Barbara Launch
            </label>
            <ChartSelect
              id="departure-window-select"
              value={departIdx}
              onChange={(e) => setDepartIdx(Number(e.target.value))}
            >
              {DEPARTURE_OPTIONS.map((opt, idx) => (
                <option key={opt.label} value={idx}>
                  {opt.label}
                </option>
              ))}
            </ChartSelect>
          </div>

          {/* Pacific Cruising Style Toggle */}
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] font-bold uppercase text-[#09384E]">
              Pacific Side Style (CA &rarr; Panama)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPacificMode('coastal-hops')}
                className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  pacificMode === 'coastal-hops'
                    ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                    : 'bg-[#FAFBF4] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                }`}
              >
                <div className="font-mono text-[10px] font-bold uppercase">
                  Coastal Coves +4d/leg
                </div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    pacificMode === 'coastal-hops' ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                  }`}
                >
                  More tuck-ins &amp; beach days
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPacificMode('three-day-pushes')}
                className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  pacificMode === 'three-day-pushes'
                    ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                    : 'bg-[#FAFBF4] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                }`}
              >
                <div className="font-mono text-[10px] font-bold uppercase">
                  3-Day Stretches
                </div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    pacificMode === 'three-day-pushes' ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                  }`}
                >
                  Crisper hops down the coast
                </div>
              </button>
            </div>
          </div>

          {/* Average Boat Speed Slider */}
          <label className="block space-y-1.5">
            <div className="flex justify-between font-mono text-[11px] text-[#09384E] tabular-nums">
              <span className="font-bold uppercase">Average Cruising Pace</span>
              <span className="font-bold text-[#1B7A5E]">
                {avgSpeedKts.toFixed(1)} kts (~{Math.round(avgSpeedKts * 24)} NM/day)
              </span>
            </div>
            <input
              type="range"
              min={5.5}
              max={8.0}
              step={0.1}
              value={avgSpeedKts}
              onChange={(e) => setAvgSpeedKts(Number(e.target.value))}
              aria-label="Average cruising speed in knots"
              className="w-full h-2 rounded-full bg-[#D4D7C5] accent-[#1B7A5E] cursor-pointer"
            />
            <div className="flex justify-between font-mono text-[10px] text-[#53717F]">
              <span>5.5 kts Chill</span>
              <span>6.8 kts J49 Normal</span>
              <span>8.0 kts Brisk</span>
            </div>
          </label>
        </div>

        {/* Right 7 Cols: Live Sea vs Anchor Ratio & Guardrails */}
        <div className="lg:col-span-7 rounded-xl border border-[#1B576E] bg-[#09384E] text-[#FAFBF4] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg bg-[#062535] border border-[#1B576E] p-3">
              <div className="font-mono text-[10px] uppercase text-[#8FB3BF]">
                Time at Anchor
              </div>
              <div className="font-display text-3xl text-[#C39F58] tabular-nums leading-none mt-1">
                {rhythm.totalAnchorDays} DAYS
              </div>
              <div className="font-mono text-[10px] text-[#CBE3E6] mt-1 tabular-nums">
                {rhythm.pctAtAnchor}% of trip
              </div>
            </div>

            <div className="rounded-lg bg-[#062535] border border-[#1B576E] p-3">
              <div className="font-mono text-[10px] uppercase text-[#8FB3BF]">
                Days Underway
              </div>
              <div className="font-display text-3xl text-[#FAFBF4] tabular-nums leading-none mt-1">
                {rhythm.totalSeaDays} DAYS
              </div>
              <div className="font-mono text-[10px] text-[#CBE3E6] mt-1 tabular-nums">
                {rhythm.pctAtSea}% of trip
              </div>
            </div>

            <div className="rounded-lg bg-[#062535] border border-[#1B576E] p-3">
              <div className="font-mono text-[10px] uppercase text-[#8FB3BF]">
                Total Span
              </div>
              <div className="font-display text-3xl text-[#FAFBF4] tabular-nums leading-none mt-1">
                {rhythm.totalMonths} MOS
              </div>
              <div className="font-mono text-[10px] text-[#CBE3E6] mt-1 tabular-nums">
                {rhythm.totalDays} total days
              </div>
            </div>

            <div className="rounded-lg bg-[#062535] border border-[#1B576E] p-3">
              <div className="font-mono text-[10px] uppercase text-[#8FB3BF]">
                Est. Amalfi Toast
              </div>
              <div className="font-display text-2xl sm:text-3xl text-[#C39F58] tabular-nums leading-none mt-1">
                {formatShortDate(rhythm.finishDate).toUpperCase()}
              </div>
              <div className="font-mono text-[10px] text-[#CBE3E6] mt-1">
                Flexible target
              </div>
            </div>
          </div>

          {/* Visual Ratio Bar: At Anchor vs Underway */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase">
              <span className="inline-flex items-center gap-1.5 text-[#C39F58]">
                <Anchor className="w-3.5 h-3.5" />
                Swinging on the Hook &amp; Exploring ({rhythm.pctAtAnchor}%)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#CBE3E6]">
                <Sailboat className="w-3.5 h-3.5" />
                Underway ({rhythm.pctAtSea}%)
              </span>
            </div>
            <div className="h-4 w-full rounded-full overflow-hidden bg-[#062535] border border-[#1B576E] flex">
              <div
                className="h-full bg-[#1B7A5E] transition-all duration-300"
                style={{ width: `${rhythm.pctAtAnchor}%` }}
              />
              <div
                className="h-full bg-[#C39F58] transition-all duration-300"
                style={{ width: `${rhythm.pctAtSea}%` }}
              />
            </div>
          </div>

          {/* Live Seasonal Guardrail Check */}
          <div className="space-y-2">
            {rhythm.guardrails.map((g) => (
              <div
                key={g.title}
                className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${
                  g.severity === 'warn'
                    ? 'bg-[#D84F29]/20 border-[#D84F29]/60 text-[#FAFBF4]'
                    : g.severity === 'watch'
                    ? 'bg-[#B08B4B]/20 border-[#C39F58]/50 text-[#FAFBF4]'
                    : 'bg-[#1B7A5E]/20 border-[#1B7A5E]/60 text-[#FAFBF4]'
                }`}
              >
                {g.severity === 'good' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                )}
                <div className="text-xs leading-relaxed">
                  <strong className="block font-mono uppercase tracking-wider text-[11px]">
                    {g.title}
                  </strong>
                  <span className="text-[#EDF1ED]">{g.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Per-Passage Loose Anchorage Sliders */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#09384E]">
            <Compass className="w-4 h-4 text-[#8C6B2C]" />
            <span>Nudge Days at Each Stop (See How the Calendar Flows)</span>
          </div>
          <span className="font-mono text-[11px] text-[#53717F]">
            Green = sweet window &middot; Brass = shoulder &middot; Coral = storm season
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SAILOR_PASSAGES.map((p, i) => {
            const legRes = rhythm.legs[i];
            const currentBase = anchorDays[p.id] ?? p.defaultAnchorDays;
            const verdictDot =
              legRes.verdictAtDeparture === 'optimal'
                ? 'bg-[#1B7A5E]'
                : legRes.verdictAtDeparture === 'avoid'
                ? 'bg-[#D84F29]'
                : 'bg-[#B08B4B]';

            return (
              <div
                key={p.id}
                className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${verdictDot}`}
                        title={`Departure weather verdict: ${legRes.verdictAtDeparture}`}
                      />
                      <span className="font-mono text-[10px] font-bold uppercase text-[#8C6B2C] tabular-nums">
                        LEG {String(p.legNumber).padStart(2, '0')}
                      </span>
                      <span className="text-sm font-bold text-[#09384E] truncate">
                        {p.shortTitle}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-[10px] text-[#53717F] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatShortDate(legRes.departDate)} &rarr; {formatShortDate(legRes.arriveDate)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#1B576E] font-semibold">
                        <Wind className="w-3 h-3" />
                        {legRes.seaDays}d at sea
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display text-2xl text-[#09384E] leading-none tabular-nums">
                      {legRes.anchorDays} DAYS
                    </div>
                    <div className="font-mono text-[9px] uppercase text-[#53717F] mt-0.5">
                      at anchor
                    </div>
                  </div>
                </div>

                <input
                  type="range"
                  min={p.minAnchorDays}
                  max={p.maxAnchorDays}
                  step={1}
                  value={currentBase}
                  onChange={(e) => handleLegDaysChange(p.id, Number(e.target.value))}
                  aria-label={`Days lingering after ${p.shortTitle}`}
                  className="w-full h-2 rounded-full bg-[#D4D7C5] accent-[#09384E] cursor-pointer"
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
