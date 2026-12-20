'use client';

import Link from 'next/link';
import { PASSAGE_LEGS, CANONICAL_SLUGS_MAP } from './passage-data';

interface TelemetryHUDProps {
  progress: number;
  activePortIndex: number;
}

export default function TelemetryHUD({ progress, activePortIndex }: TelemetryHUDProps) {
  // Current active leg data
  const currentLeg = PASSAGE_LEGS[activePortIndex] || PASSAGE_LEGS[0];
  const currentSlug = CANONICAL_SLUGS_MAP[activePortIndex] || 'santa-barbara';

  // Interpolated mileage based on progress (0..1100 -> 0..9350)
  const leg = Math.min(10, Math.floor(progress / 100));
  const frac = (progress - leg * 100) / 100;
  const cumStart = PASSAGE_LEGS[leg]?.cumNM ?? 0;
  const cumNext = PASSAGE_LEGS[Math.min(11, leg + 1)]?.cumNM ?? 9350;
  const milesLogged = Math.round(cumStart + (cumNext - cumStart) * frac);
  const totalMiles = 9350;
  const percentComplete = Math.min(100, Math.max(0, (milesLogged / totalMiles) * 100));

  // Determine risk level styling
  const isSafeValley = currentLeg.hurricaneRisk <= 5;

  return (
    <div className="rounded-2xl border border-[#182b3d] bg-gradient-to-b from-[#0b2239] to-[#081726] p-4 sm:p-5 shadow-xl space-y-4">
      {/* Top Bar: Current Leg Title & Join CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#182b3d] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[#38bdf8]/15 px-2 py-0.5 text-[11px] font-mono font-bold text-[#38bdf8] border border-[#38bdf8]/30">
              LEG {String(activePortIndex + 1).padStart(2, '0')} OF 12
            </span>
            <span className="text-xs font-mono text-slate-400">
              {currentLeg.region}
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold text-white mt-1">
            {currentLeg.name}
          </h3>
          <p className="text-xs text-slate-300 mt-0.5 line-clamp-1">
            {currentLeg.tagline}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/ports/${currentSlug}`}
            className="rounded-lg border border-[#1e3a54] bg-[#0e2a47] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white hover:border-[#38bdf8] transition"
          >
            Port Dossier →
          </Link>

          <Link
            href={`/join?port=${currentSlug}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#0284c7] to-[#38bdf8] px-4 py-2 text-xs font-bold text-[#081726] shadow-md shadow-[#38bdf8]/20 hover:scale-105 active:scale-95 transition"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            <span>Join Leg {activePortIndex + 1}</span>
          </Link>
        </div>
      </div>

      {/* Real-Time Telemetry Gauges Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
        {/* Gauge 1: Season Window */}
        <div className="rounded-xl border border-[#182b3d] bg-[#081726]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Season Window
          </div>
          <div className="mt-1 text-sm font-bold font-mono text-white truncate">
            {currentLeg.monthLabel}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400 truncate">
            Stay: {currentLeg.stay}
          </div>
        </div>

        {/* Gauge 2: Miles Logged */}
        <div className="rounded-xl border border-[#182b3d] bg-[#081726]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Miles Logged
          </div>
          <div className="mt-1 text-sm font-bold font-mono text-[#38bdf8]">
            {milesLogged.toLocaleString()} <span className="text-[11px] text-slate-400">/ 9,350 NM</span>
          </div>
          <div className="mt-1 w-full bg-[#182b3d] rounded-full h-1 overflow-hidden">
            <div
              className="bg-[#38bdf8] h-full rounded-full transition-all duration-300"
              style={{ width: `${percentComplete}%` }}
            />
          </div>
        </div>

        {/* Gauge 3: Prevailing Wind */}
        <div className="rounded-xl border border-[#182b3d] bg-[#081726]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Prevailing Wind
          </div>
          <div className="mt-1 text-sm font-bold font-mono text-white">
            {currentLeg.windDir} {currentLeg.windMin}–{currentLeg.windMax} <span className="text-xs text-slate-400">kts</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400 truncate">
            Direction: {currentLeg.windDeg}° Azimuth
          </div>
        </div>

        {/* Gauge 4: J49 Boat Speed & POS */}
        <div className="rounded-xl border border-[#182b3d] bg-[#081726]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            J49 Speed &amp; POS
          </div>
          <div className="mt-1 text-sm font-bold font-mono text-emerald-400">
            {currentLeg.boatSpeed.toFixed(1)} kts <span className="text-[11px] text-slate-300">• {currentLeg.pos}</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400 truncate">
            {currentLeg.sails}
          </div>
        </div>

        {/* Gauge 5: Water / Air Temp */}
        <div className="rounded-xl border border-[#182b3d] bg-[#081726]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Water / Air Temp
          </div>
          <div className="mt-1 text-sm font-bold font-mono text-amber-300">
            {currentLeg.waterAir}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400 truncate">
            Sea: {currentLeg.seaState}
          </div>
        </div>

        {/* Gauge 6: Hurricane Risk */}
        <div className="rounded-xl border border-[#182b3d] bg-[#081726]/80 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Hurricane Risk
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                isSafeValley ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span
              className={`text-sm font-bold font-mono ${
                isSafeValley ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {currentLeg.hurricaneRisk}% (SAFE)
            </span>
          </div>
          <div className="mt-0.5 text-[10px] text-emerald-300 font-semibold truncate">
            Off-Season Valley
          </div>
        </div>
      </div>

      {/* Skipper Tactical Summary Callout */}
      <div className="rounded-xl border border-[#1e3a54] bg-[#0e2a47]/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <span className="text-base">🧭</span>
          <div>
            <span className="font-bold text-amber-400">Skipper&apos;s Tactical Dossier: </span>
            <span className="text-slate-200">{currentLeg.tip}</span>
          </div>
        </div>
        <div className="shrink-0 font-mono text-[11px] text-slate-400">
          Current Assist: <span className="text-[#38bdf8] font-bold">{currentLeg.current}</span>
        </div>
      </div>
    </div>
  );
}
