'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Navigation,
  Radio,
  Satellite,
  Timer,
} from 'lucide-react';
import {
  CURRENT_VESSEL_TELEMETRY,
  READINESS_MILESTONES,
  VOYAGE_DEPARTURE_ISO,
} from '@/data/expedition-calendar';
import {
  computeDepartureCountdown,
  DepartureCountdown,
} from '@/lib/logbook-schema';

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

export default function DepartureCountdownBanner() {
  const [countdown, setCountdown] = useState<DepartureCountdown | null>(null);

  useEffect(() => {
    const tick = () => {
      setCountdown(computeDepartureCountdown(Date.now(), VOYAGE_DEPARTURE_ISO));
    };
    tick();
    const timerId = window.setInterval(tick, 1000);
    return () => window.clearInterval(timerId);
  }, []);

  const progressPct = Math.min(
    100,
    Math.round(
      (CURRENT_VESSEL_TELEMETRY.cumulativeNM /
        CURRENT_VESSEL_TELEMETRY.totalVoyageNM) *
        100
    )
  );

  return (
    <section
      id="countdown"
      className="relative overflow-hidden border-b-2 border-[#B08B4B] bg-[#09384E] text-[#FAFBF4]"
    >
      {/* Subtle Admiralty chart grid overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #C39F58 1px, transparent 1px), linear-gradient(to bottom, #C39F58 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
        {/* Top Eyebrow + Quick Anchor Jumps */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1B576E] pb-5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#1B7A5E] ring-4 ring-[#1B7A5E]/30 animate-pulse" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C39F58]">
              {CURRENT_VESSEL_TELEMETRY.statusLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <a
              href="#calendar"
              className="rounded-full border border-[#1B576E] bg-[#062535] px-3.5 py-1.5 text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4] transition-colors"
            >
              11-Month Expedition Calendar
            </a>
            <a
              href="#dispatches"
              className="rounded-full border border-[#1B576E] bg-[#062535] px-3.5 py-1.5 text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4] transition-colors"
            >
              Captain&apos;s Dispatch Log
            </a>
            <Link
              href="/join"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-1.5 font-sans font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors"
            >
              <span>Claim a Berth</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Main 2-Column Command Grid */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left: Title + Live Ticking Cast-Off Chronometer */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl tracking-[0.04em] text-[#FAFBF4] leading-[0.98]">
                SHIP&apos;S LOG &amp; EXPEDITION CALENDAR
              </h1>
              <p className="max-w-2xl text-sm sm:text-base text-[#CBE3E6] leading-relaxed">
                Track every month, weather window, festival, and fly-in airport across our 9,350-nautical-mile voyage from Santa Barbara to the Amalfi Coast&mdash;plus live vessel dispatches ready for Starlink &amp; Garmin inReach ocean pings.
              </p>
            </div>

            {/* Live Cast-Off Chronometer */}
            <div className="rounded-2xl border border-[#B08B4B]/60 bg-[#062535]/90 p-5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1B576E]">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#C39F58]">
                  <Timer className="h-4 w-4" />
                  <span>
                    {countdown?.isUnderway
                      ? 'UNDERWAY ELAPSED VOYAGE TIME'
                      : 'COUNTDOWN TO SANTA BARBARA CAST-OFF'}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#9CC2CC]">
                  THU OCT 28, 2027 &bull; 08:00 PDT
                </span>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-3 sm:gap-4">
                {[
                  {
                    label: 'DAYS',
                    value: countdown ? String(countdown.days) : '---',
                  },
                  {
                    label: 'HOURS',
                    value: countdown ? padTwo(countdown.hours) : '--',
                  },
                  {
                    label: 'MIN',
                    value: countdown ? padTwo(countdown.minutes) : '--',
                  },
                  {
                    label: 'SEC',
                    value: countdown ? padTwo(countdown.seconds) : '--',
                  },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl border border-[#1B576E] bg-[#09384E]/75 px-3 py-3 text-center"
                  >
                    <div className="font-display text-3xl sm:text-5xl tracking-[0.04em] text-[#FAFBF4] tabular-nums leading-none">
                      {unit.value}
                    </div>
                    <div className="mt-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C39F58]">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Blue Dot Telemetry HUD */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#1B576E] bg-[#062535]/95 p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-[#1B576E] pb-3">
                <div className="flex items-center gap-2">
                  <Navigation className="h-4 w-4 text-[#D84F29]" />
                  <h2 className="font-display text-xl tracking-[0.08em] text-[#FAFBF4]">
                    BLUE DOT LIVE TELEMETRY
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7A5E]/20 border border-[#1B7A5E]/60 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7FE3BE]">
                  <Satellite className="h-3 w-3" />
                  SAT-READY
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-[#1B576E]/80 bg-[#09384E]/60 p-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8FB3BF]">
                    Current Berth
                  </div>
                  <div className="mt-1 font-semibold text-[#FAFBF4]">
                    {CURRENT_VESSEL_TELEMETRY.harborLabel}
                  </div>
                </div>

                <div className="rounded-lg border border-[#1B576E]/80 bg-[#09384E]/60 p-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8FB3BF]">
                    GPS Coordinates
                  </div>
                  <div className="mt-1 font-mono font-semibold text-[#C39F58] tabular-nums">
                    {CURRENT_VESSEL_TELEMETRY.formattedCoords}
                  </div>
                </div>
              </div>

              {/* Cumulative Voyage Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-[#9CC2CC]">VOYAGE ODOMETER</span>
                  <span className="text-[#FAFBF4] tabular-nums">
                    {CURRENT_VESSEL_TELEMETRY.cumulativeNM.toLocaleString()} /{' '}
                    {CURRENT_VESSEL_TELEMETRY.totalVoyageNM.toLocaleString()} NM ({progressPct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#09384E] border border-[#1B576E]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C39F58] to-[#D84F29]"
                    style={{ width: `${Math.max(progressPct, 3)}%` }}
                  />
                </div>
              </div>

              {/* Comms Stack + Next Waypoint */}
              <div className="space-y-2 pt-1 text-xs">
                <div className="flex items-start gap-2 text-[#CBE3E6]">
                  <Radio className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C39F58]" />
                  <span>{CURRENT_VESSEL_TELEMETRY.commsStack}</span>
                </div>
                <div className="flex items-start gap-2 text-[#CBE3E6]">
                  <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D84F29]" />
                  <span>
                    <strong className="text-[#FAFBF4]">Next Departure:</strong>{' '}
                    {CURRENT_VESSEL_TELEMETRY.nextMilestone}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 5-Stage Pre-Departure Readiness Strip */}
        <div className="mt-8 border-t border-[#1B576E] pt-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C39F58]">
              PRE-DEPARTURE COMMISSIONING CHECKLIST
            </span>
            <span className="font-mono text-[11px] text-[#8FB3BF]">
              110 / 110 ANCHORAGES CHARTED &bull; 5 STAGES TO CAST-OFF
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {READINESS_MILESTONES.map((step) => {
              const isDone = step.status === 'completed';
              const isActive = step.status === 'in-progress';
              return (
                <div
                  key={step.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isDone
                      ? 'border-[#1B7A5E]/70 bg-[#1B7A5E]/15'
                      : isActive
                        ? 'border-[#C39F58] bg-[#C39F58]/10'
                        : 'border-[#1B576E] bg-[#062535]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#C39F58]">
                      {step.window}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-[#7FE3BE]" />
                    ) : isActive ? (
                      <Clock className="h-4 w-4 text-[#C39F58]" />
                    ) : (
                      <Anchor className="h-3.5 w-3.5 text-[#7CA2B0]" />
                    )}
                  </div>
                  <h3 className="mt-1.5 text-xs font-bold text-[#FAFBF4] leading-snug">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-[#B7D3DA] leading-relaxed line-clamp-3">
                    {step.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
