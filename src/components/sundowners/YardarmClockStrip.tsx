'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Play,
  Sun,
  Volume2,
  Wine,
} from 'lucide-react';
import {
  computeYardarmStatus,
  formatSundownerDelta,
  type YardarmClockSnapshot,
} from '@/lib/cockpit-arcade';
import { playNauticalSound } from '@/lib/nautical-audio';
import { dispatchCockpitCompanionEvent } from '@/components/shared/CockpitCompanionDock';

export default function YardarmClockStrip() {
  const [snapshot, setSnapshot] = useState<YardarmClockSnapshot | null>(null);
  const [showAllPorts, setShowAllPorts] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');

  useEffect(() => {
    const update = () => setSnapshot(computeYardarmStatus(new Date()));
    update();
    const interval = window.setInterval(update, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  function handleConch() {
    const ok = playNauticalSound('sunset-conch');
    setLiveStatus(
      ok
        ? 'Sunset conch sounded for the closest 17:30 harbor.'
        : 'Conch audio unavailable in this browser.'
    );
  }

  function handlePlayBuffett(trackId: string, trackTitle: string) {
    dispatchCockpitCompanionEvent({ tab: 'radio', trackId, autoPlay: true });
    setLiveStatus(`Launched ${trackTitle} in Buffett Radio.`);
  }

  if (!snapshot) {
    return (
      <section
        id="yardarm-clock"
        aria-label="Live 5 O’Clock Somewhere Yardarm Clock"
        className="scroll-mt-24 rounded-2xl border border-[#1B576E] bg-[#09384E] p-5 sm:p-6 text-[#FAFBF4] shadow-sm min-h-[144px] flex items-center"
      >
        <div className="font-mono text-xs uppercase tracking-[0.16em] text-[#C39F58]">
          Syncing 12-milestone yardarm clocks across 9,350 NM…
        </div>
      </section>
    );
  }

  const { winner, allPorts, isGoldenHourSomewhere } = snapshot;

  return (
    <section
      id="yardarm-clock"
      aria-labelledby="yardarm-clock-heading"
      className="scroll-mt-24 rounded-2xl border border-[#1B576E] bg-[#09384E] p-5 sm:p-6 text-[#FAFBF4] shadow-sm space-y-5"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveStatus}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#C39F58]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>LIVE YARDARM CLOCK &bull; IT&apos;S 5 O&apos;CLOCK SOMEWHERE</span>
            </span>
            {isGoldenHourSomewhere && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7A5E] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4]">
                <Sun className="h-3 w-3" aria-hidden="true" />
                <span>Golden Hour Live</span>
              </span>
            )}
          </div>

          <h2
            id="yardarm-clock-heading"
            className="font-display text-3xl sm:text-4xl tracking-[0.04em] uppercase leading-none text-[#FAFBF4]"
          >
            {winner.name} &mdash;{' '}
            <span className="text-[#C39F58] tabular-nums">{winner.localTimeFormatted}</span>
          </h2>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#CBE3E6]">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#E3F0F0] tabular-nums">
              {formatSundownerDelta(winner.minutesDeltaFromSundowner)} ({winner.tzLabel})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wine className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
              <span>
                Pouring: <strong className="text-[#FAFBF4]">{winner.signatureDrink}</strong>
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handlePlayBuffett(winner.buffettTrackId, winner.buffettTrackTitle)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D]"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Play {winner.buffettTrackTitle}</span>
          </button>

          <button
            type="button"
            onClick={handleConch}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#C39F58]/70 bg-[#062535] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#C39F58] transition-colors hover:bg-[#1B576E] hover:text-[#FAFBF4]"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>Sound Conch</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAllPorts((prev) => !prev)}
            aria-expanded={showAllPorts}
            aria-controls="all-yardarm-clocks"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#1B576E] bg-[#062535] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#CBE3E6] transition-colors hover:bg-[#1B576E] hover:text-[#FAFBF4]"
          >
            <span>All 12 Clocks</span>
            {showAllPorts ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {showAllPorts && (
        <div
          id="all-yardarm-clocks"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 border-t border-[#1B576E] pt-4"
        >
          {allPorts.map((port) => {
            const isLeader = port.slug === winner.slug;
            return (
              <div
                key={port.slug}
                className={`rounded-xl border p-3 space-y-1 ${
                  isLeader
                    ? 'border-[#C39F58] bg-[#062535]'
                    : 'border-[#1B576E]/80 bg-[#05202E]/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/ports/${port.slug}`}
                    className="truncate text-xs font-bold text-[#FAFBF4] hover:text-[#C39F58]"
                  >
                    {port.name}
                  </Link>
                  <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#C39F58]">
                    {port.localTimeFormatted}
                  </span>
                </div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A5CED4] tabular-nums">
                  {formatSundownerDelta(port.minutesDeltaFromSundowner)}
                </p>
                <p className="truncate text-[11px] text-[#CBE3E6]">
                  <Compass className="inline h-3 w-3 mr-1 text-[#C39F58]" aria-hidden="true" />
                  {port.signatureDrink}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
