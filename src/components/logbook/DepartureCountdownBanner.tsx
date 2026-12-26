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
      className="relative overflow-hidden border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg text-[#09384E]"
    >
      <div className="relative mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-6 space-y-4">
        {/* Main 2-Column Hero Row */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          {/* Left: Sunlit Editorial Title + Anchor/CTA Controls */}
          <div className="lg:col-span-6 space-y-2.5 min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[#1B7A5E] ring-4 ring-[#1B7A5E]/20 animate-pulse"
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                {CURRENT_VESSEL_TELEMETRY.statusLabel}
              </span>
            </div>

            <h1 className="font-serif font-bold text-3xl sm:text-4xl lg:text-[40px] tracking-tight text-[#09384E] leading-[1.06]">
              Ship&apos;s Log &amp; Expedition Calendar
            </h1>

            <p className="max-w-xl text-sm text-[#2D4E5E] leading-relaxed">
              Track every month, weather window, festival, and fly-in airport across our 9,350-NM voyage from Santa Barbara to the Amalfi Coast&mdash;plus live Starlink &amp; Garmin inReach ocean dispatches.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href="/join"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <span>Claim a Berth</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <a
                href="#calendar"
                className="inline-flex min-h-[40px] items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2 font-mono text-[11px] font-bold text-[#09384E] hover:border-[#1B576E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                11-Month Expedition Calendar
              </a>
              <a
                href="#dispatches"
                className="inline-flex min-h-[40px] items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2 font-mono text-[11px] font-bold text-[#09384E] hover:border-[#1B576E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                Captain&apos;s Dispatch Log
              </a>
            </div>
          </div>

          {/* Right: Compact Pelagic Navy Chronometer + Live Telemetry Card */}
          <div className="lg:col-span-6 min-w-0">
            <div className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-4 text-[#FAFBF4] shadow-sm space-y-3">
              {/* Chronometer Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B576E] pb-2.5">
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                  <Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {countdown?.isUnderway
                      ? 'UNDERWAY ELAPSED TIME'
                      : 'CAST-OFF CHRONOMETER'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[#CBE3E6] tabular-nums">
                    OCT 28, 2027 &bull; 08:00 PDT
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#C39F58]/50 bg-[#05202E] px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#E5CC8F]">
                    <Satellite className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>SAT-READY</span>
                  </span>
                </div>
              </div>

              {/* 4-Column Tabular Countdown */}
              <div className="grid grid-cols-4 gap-2">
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
                    className="rounded-xl border border-[#1B576E] bg-[#05202E]/85 px-2 py-2 text-center"
                  >
                    <div className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#FAFBF4] tabular-nums leading-none">
                      {unit.value}
                    </div>
                    <div className="mt-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#C39F58]">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Compact Berth / GPS / Odometer Bar */}
              <div className="rounded-xl border border-[#1B576E]/90 bg-[#05202E]/75 px-3 py-2 space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Navigation className="h-3.5 w-3.5 shrink-0 text-[#D84F29]" aria-hidden="true" />
                    <span className="font-semibold text-[#FAFBF4] truncate">
                      {CURRENT_VESSEL_TELEMETRY.harborLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 sm:justify-end min-w-0">
                    <Compass className="h-3.5 w-3.5 shrink-0 text-[#C39F58]" aria-hidden="true" />
                    <span className="font-mono font-semibold text-[#E5CC8F] tabular-nums truncate">
                      {CURRENT_VESSEL_TELEMETRY.formattedCoords}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="inline-flex items-center gap-1.5 text-[#CBE3E6]">
                      <Radio className="h-3 w-3 shrink-0 text-[#C39F58]" aria-hidden="true" />
                      <span>VOYAGE ODOMETER</span>
                    </span>
                    <span className="font-semibold text-[#FAFBF4] tabular-nums">
                      {CURRENT_VESSEL_TELEMETRY.cumulativeNM.toLocaleString()} /{' '}
                      {CURRENT_VESSEL_TELEMETRY.totalVoyageNM.toLocaleString()} NM ({progressPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#09384E] border border-[#1B576E]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C39F58] to-[#D84F29]"
                      style={{ width: `${Math.max(progressPct, 3)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Compact 1-Row 5-Stage Pre-Departure Commissioning Progress Strip */}
        <div className="border-t border-[#D4D7C5] pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
              PRE-DEPARTURE COMMISSIONING CHECKLIST
            </span>
            <span className="font-mono text-[10px] font-semibold text-[#53717F] tabular-nums">
              110 / 110 ANCHORAGES CHARTED &bull; 5 STAGES TO CAST-OFF
            </span>
          </div>

          <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {READINESS_MILESTONES.map((step, index) => {
              const isDone = step.status === 'completed';
              const isActive = step.status === 'in-progress';
              return (
                <li
                  key={step.id}
                  title={`${step.title} — ${step.detail}`}
                  className={`rounded-xl border px-2.5 py-2 transition-colors ${
                    isDone
                      ? 'border-[#1B7A5E]/50 bg-[#E3F0F0]/75'
                      : isActive
                        ? 'border-[#C39F58] bg-[#F2F4E7] ring-1 ring-[#C39F58]/50'
                        : 'border-[#D4D7C5] bg-[#FAFBF4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`font-mono text-[9.5px] font-bold uppercase tracking-[0.1em] tabular-nums truncate ${
                        isDone
                          ? 'text-[#145F49]'
                          : isActive
                            ? 'text-[#6E521F]'
                            : 'text-[#53717F]'
                      }`}
                    >
                      0{index + 1} &middot; {step.window}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#145F49]" aria-hidden="true" />
                    ) : isActive ? (
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#6E521F]" aria-hidden="true" />
                    ) : (
                      <Anchor className="h-3 w-3 shrink-0 text-[#53717F]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-[#09384E] leading-tight line-clamp-1">
                    {step.title}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
