'use client';

import Link from 'next/link';
import { SEEDED_ROSTER_ENTRIES } from '@/data/roster-seed';

export default function LiveRosterStrip() {
  const skipperEntry = SEEDED_ROSTER_ENTRIES[0];

  const highlights = [
    { label: 'Confirmed Crew', value: '2 Confirmed', sub: 'Captain & First Mate' },
    { label: 'Legs Available', value: '12 Legs Open', sub: 'Pacific to Mediterranean' },
    { label: 'Private Cabins', value: '3 Cabins Total', sub: '1 Master + 2 Aft Doubles' },
    { label: 'Connectivity', value: 'Starlink Gen 3', sub: '50–150 Mbps Offshore' },
  ];

  return (
    <section className="rounded-2xl border border-[#182b3d] bg-gradient-to-b from-[#0b2239] to-[#081726] p-5 sm:p-8 shadow-2xl space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-mono font-medium text-emerald-400 border border-emerald-500/20">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live Crew &amp; Berth Status
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-2">
            Who&apos;s Aboard &amp; Cabin Availability
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Berths are strictly limited to ensure safety, private cabin space, and maximum comfort underway and in anchorages.
          </p>
        </div>

        <Link
          href="/join"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#38bdf8] px-5 py-2.5 text-xs font-bold text-[#081726] shadow-lg shadow-[#38bdf8]/20 hover:scale-105 active:scale-95 transition shrink-0"
        >
          <span>Claim a Berth / RSVP Now →</span>
        </Link>
      </div>

      {/* Highlights Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {highlights.map((h) => (
          <div
            key={h.label}
            className="rounded-xl border border-[#182b3d] bg-[#081726]/80 p-3.5 space-y-1"
          >
            <div className="text-[11px] font-mono text-slate-400">{h.label}</div>
            <div className="text-base font-extrabold text-white">{h.value}</div>
            <div className="text-[11px] text-slate-400">{h.sub}</div>
          </div>
        ))}
      </div>

      {/* Lead Skipper & Seeded Crew Card */}
      <div className="rounded-xl border border-[#1e3a54] bg-[#0e2a47]/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b2239] border border-[#1e3a54] text-xl">
            ⚓
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-bold text-white">
                {skipperEntry.display_name}
              </span>
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-mono font-bold text-amber-300 border border-amber-400/30">
                SKIPPER
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 italic">
              &quot;{skipperEntry.hype_note}&quot;
            </p>
            <div className="text-[11px] font-mono text-[#38bdf8] mt-1">
              Confirmed for all 12 legs • Santa Barbara to Italy
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/join"
            className="rounded-lg border border-[#38bdf8] bg-[#38bdf8]/10 px-3.5 py-2 text-xs font-semibold text-[#38bdf8] hover:bg-[#38bdf8] hover:text-[#081726] transition"
          >
            Join the Roster →
          </Link>
        </div>
      </div>

      {/* Berth Allocation Policy Callout */}
      <div className="rounded-xl border border-[#182b3d] bg-[#081726] p-4 text-xs text-slate-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono">
        <div>
          <span className="text-slate-200 font-semibold">Berth Policy: </span>
          Maximum 4 crew underway for double watches; up to 6 guests at anchor. Private cabins allocated in order of confirmed RSVPs.
        </div>
        <Link
          href="/yacht"
          className="text-[#38bdf8] hover:underline shrink-0"
        >
          Inspect Jeanneau 49 Cabins →
        </Link>
      </div>
    </section>
  );
}
