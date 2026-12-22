'use client';

import Link from 'next/link';
import { PASSAGE_LEGS, CANONICAL_SLUGS_MAP } from './passage-data';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  Compass,
  Wind,
  Sailboat,
  ShieldCheck,
  Calendar,
  MapPin,
  BedDouble,
  Wine,
  ArrowRight,
  Route,
} from 'lucide-react';

interface TelemetryHUDProps {
  progress: number;
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
  onProgressChange: (val: number) => void;
}

export default function TelemetryHUD({
  progress,
  activePortIndex,
  onSelectPort,
  onProgressChange,
}: TelemetryHUDProps) {
  const leg = PASSAGE_LEGS[activePortIndex] || PASSAGE_LEGS[0];
  const canonicalPort = CANONICAL_PORTS[activePortIndex] || CANONICAL_PORTS[0];
  const portSlug = CANONICAL_SLUGS_MAP[activePortIndex] || 'santa-barbara';
  const clampedProgress = Math.max(0, Math.min(1100, progress));
  const legIdx = Math.min(PASSAGE_LEGS.length - 2, Math.floor(clampedProgress / 100));
  const legFrac = (clampedProgress - legIdx * 100) / 100;
  const startNM = PASSAGE_LEGS[legIdx]?.cumNM ?? 0;
  const endNM = PASSAGE_LEGS[legIdx + 1]?.cumNM ?? startNM;
  const liveNM = Math.round(startNM + (endNM - startNM) * legFrac);
  const topEvent = canonicalPort.seasonalEvents[0];
  const topStay = canonicalPort.familyGuide.lodging[0];

  return (
    <div className="space-y-6">
      {/* 12 Major Milestones Ribbon & Voyage Scrubber */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E]">
              12 MAJOR VOYAGE MILESTONES
            </h2>
            <p className="text-sm text-[#2D4E5E] mt-0.5">
              Scrub the passage timeline or click any milestone to rotate the 3D globe and inspect winds, arrival festivals, and harborfront stays.
            </p>
          </div>
          <div className="font-mono text-xs font-bold text-[#09384E] tabular-nums shrink-0">
            {liveNM.toLocaleString()} / 9,350 NM LOGGED
          </div>
        </div>

        {/* Scrubber Track */}
        <div className="space-y-2">
          <input
            type="range"
            min={0}
            max={1100}
            step={1}
            value={Math.round(progress)}
            onChange={(e) => onProgressChange(Number(e.target.value))}
            aria-label="Voyage passage timeline scrubber"
            className="w-full h-2 rounded-full bg-[#D4D7C5] accent-[#D84F29] cursor-pointer"
          />
          <div className="flex justify-between font-mono text-[10px] text-[#53717F]">
            <span>01 SANTA BARBARA (OCT 2027)</span>
            <span className="hidden sm:inline">05 PANAMA CANAL (FEB 2028)</span>
            <span className="hidden md:inline">09 HORTA, AZORES (MAY 2028)</span>
            <span>12 AMALFI COAST (AUG 2028)</span>
          </div>
        </div>

        {/* 12 Clickable Milestone Pills — single-row snap rail on mobile, 6-col grid on desktop */}
        <div className="flex sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 overflow-x-auto sm:overflow-visible snap-x snap-mandatory no-scrollbar pb-1 sm:pb-0 -mx-1 px-1 sm:mx-0 sm:px-0">
          {PASSAGE_LEGS.map((p, idx) => {
            const isActive = idx === activePortIndex;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPort(idx)}
                className={`flex min-h-[42px] shrink-0 sm:shrink snap-start items-center gap-2 rounded-lg border px-3 sm:px-2.5 py-2 text-left transition-all cursor-pointer ${
                  isActive
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:border-[#987B48] hover:bg-[#FAFBF4]'
                }`}
              >
                <span
                  className={`font-mono text-[10px] font-bold tabular-nums ${
                    isActive ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="whitespace-nowrap sm:truncate text-xs font-semibold">{p.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Milestone Telemetry & Fun Dossier Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Sailor Telemetry & Conditions */}
        <div className="lg:col-span-7 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7D8] pb-3">
              <div>
                <div className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#8C6B2C]">
                  Milestone {String(activePortIndex + 1).padStart(2, '0')} &bull; {leg.monthLabel} &bull; {leg.region}
                </div>
                <h3 className="font-display text-3xl sm:text-4xl tracking-[0.03em] text-[#09384E] mt-1">
                  {leg.name}
                </h3>
              </div>
              <div className="text-right font-mono">
                <div className="text-lg font-bold text-[#09384E] tabular-nums">
                  {leg.legNM > 0 ? `+${leg.legNM} NM` : 'START'}
                </div>
                <div className="text-[11px] text-[#53717F]">
                  {leg.days > 0 ? `${leg.days} days underway` : 'Shakedown departure'}
                </div>
              </div>
            </div>
            <p className="text-sm text-[#2D4E5E] leading-relaxed pt-1">{leg.tagline}</p>
          </div>

          {/* 4-Metric Nautical Instrument Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#53717F]">
                <Wind className="h-3.5 w-3.5 text-[#1B576E]" />
                <span>Prevailing Wind</span>
              </div>
              <div className="font-display text-2xl text-[#09384E] mt-1 tabular-nums">
                {leg.windDir} {leg.windMin}&ndash;{leg.windMax} KT
              </div>
              <div className="text-[11px] text-[#53717F] truncate">{leg.seaState}</div>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#53717F]">
                <Sailboat className="h-3.5 w-3.5 text-[#1B576E]" />
                <span>J49 Target</span>
              </div>
              <div className="font-display text-2xl text-[#09384E] mt-1 tabular-nums">
                {leg.boatSpeed.toFixed(1)} KTS
              </div>
              <div className="text-[11px] text-[#53717F] truncate">{leg.pos} ({leg.twa}&deg; TWA)</div>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#53717F]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#1B7A5E]" />
                <span>Storm Risk</span>
              </div>
              <div className="font-display text-2xl text-[#1B7A5E] mt-1 tabular-nums">
                {leg.hurricaneRisk}% RISK
              </div>
              <div className="text-[11px] text-[#53717F] truncate">Peak avoided: {leg.peakDangerHere}%</div>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#53717F]">
                <Compass className="h-3.5 w-3.5 text-[#8C6B2C]" />
                <span>Fun Index</span>
              </div>
              <div className="font-display text-2xl text-[#D84F29] mt-1 tabular-nums">
                {leg.funIndex} / 100
              </div>
              <div className="text-[11px] text-[#53717F] truncate">{leg.waterAir}</div>
            </div>
          </div>

          <div className="rounded-xl border border-[#D4D7C5] bg-[#E3F0F0]/65 px-4 py-3 text-xs text-[#09384E]">
            <span className="font-mono font-bold uppercase text-[#1B576E]">Skipper&apos;s Note: </span>
            {leg.tip}
          </div>
        </div>

        {/* Right 5 Cols: Harbor Fiesta, Waterfront Lodging & Action Card */}
        <div className="lg:col-span-5 rounded-2xl border border-[#09384E] bg-[#09384E] text-[#EDF1ED] p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="border-b border-[#1B576E] pb-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#C39F58]">
                Ashore at {leg.short} &bull; {canonicalPort.anchorages.length} Branded Anchorages
              </div>
              <h4 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#FAFBF4] mt-0.5">
                EVENTS, STAYS &amp; HARBOR LIFE
              </h4>
            </div>

            {topEvent && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-[#C39F58]">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Arrival Event &bull; {topEvent.dateRange}</span>
                </div>
                <div className="text-sm font-bold text-[#FAFBF4]">{topEvent.name}</div>
                <p className="text-xs text-[#CBE3E6] leading-relaxed">{topEvent.description}</p>
              </div>
            )}

            {topStay && (
              <div className="space-y-1 pt-1">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-[#C39F58]">
                  <BedDouble className="h-3.5 w-3.5" />
                  <span>Harborfront Stay ({topStay.priceTier}) &bull; {topStay.distanceToBoat}</span>
                </div>
                <div className="text-sm font-bold text-[#FAFBF4]">{topStay.name}</div>
                <p className="text-xs text-[#CBE3E6] leading-relaxed">{topStay.description}</p>
              </div>
            )}

            <div className="flex items-center gap-4 pt-1 text-xs font-mono text-[#A5CED4]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#C39F58]" />
                {leg.stay}
              </span>
              <span className="inline-flex items-center gap-1.5 truncate">
                <Wine className="h-3.5 w-3.5 text-[#C39F58]" />
                {leg.drink}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <Link
              href={`/ports/${portSlug}`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C39F58] px-4 py-2.5 text-xs font-bold text-[#FAFBF4] hover:bg-[#0E465F] transition-colors"
            >
              <span>Full Milestone Dossier</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href={`/join?port=${portSlug}`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D84F29] px-4 py-2.5 text-xs font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors"
            >
              <span>Claim {leg.short} Berth</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Full 11-Leg Coastal Atlas & Passage Workbench Gateway */}
      <div className="rounded-xl border border-[#C8B484] bg-[#FAFBF4] px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Route className="h-5 w-5 text-[#8C6B2C] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">
            <strong className="text-[#09384E]">All 11 Legs &amp; 110 Photo-Verified Coastal Anchorages Live: </strong>
            Explore every cove, island bay, and harbor stay between California and Italy&mdash;or test seasonal winds and watch schedules in the Sailor&apos;s Passage Workbench.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/ports"
            className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#09384E] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] hover:bg-[#1B576E] transition-colors whitespace-nowrap"
          >
            12 Milestones &amp; 110 Anchorages &rarr;
          </Link>
          <Link
            href="/passages"
            className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] hover:bg-[#E3F0F0] transition-colors whitespace-nowrap"
          >
            Passage Workbench
          </Link>
        </div>
      </div>
    </div>
  );
}
