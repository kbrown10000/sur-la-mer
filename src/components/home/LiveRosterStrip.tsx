'use client';

import Link from 'next/link';
import { SEEDED_ROSTER_ENTRIES } from '@/data/roster-seed';
import { ArrowRight, Users, Radio, BedDouble, Compass } from 'lucide-react';

export default function LiveRosterStrip() {
  const skipperEntry = SEEDED_ROSTER_ENTRIES[0];

  const highlights = [
    { label: 'Confirmed Crew', value: '2 Confirmed', sub: 'Jeff Burton & Kevin Brown', icon: Users },
    { label: 'Milestones Open', value: '12 Legs Open', sub: 'Pacific to Mediterranean', icon: Compass },
    { label: 'Private Cabins', value: '3 Staterooms', sub: '1 Master + 2 Aft Doubles', icon: BedDouble },
    { label: 'Offshore Wi-Fi', value: 'Starlink Gen 3', sub: '50–150 Mbps Underway', icon: Radio },
  ];

  return (
    <section className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E7D8] pb-5">
        <div>
          <h2 className="font-display text-4xl sm:text-5xl tracking-[0.03em] text-[#09384E] leading-none">
            SHIP&apos;S MANIFEST &amp; BERTH AVAILABILITY
          </h2>
          <p className="text-sm text-[#2D4E5E] mt-2 max-w-2xl">
            Berths are capped at 4 underway for comfortable double watches and up to 6 guests at anchor. Private cabins are allocated in order of confirmed RSVPs.
          </p>
        </div>

        <Link
          href="/join"
          className="inline-flex items-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 text-sm font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors shrink-0 self-start md:self-auto"
        >
          <span>Join the Roster</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Key Capacity Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {highlights.map((h) => {
          const Icon = h.icon;
          return (
            <div
              key={h.label}
              className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#53717F]">
                  {h.label}
                </span>
                <Icon className="h-4 w-4 text-[#8C6B2C]" />
              </div>
              <div className="font-display text-2xl sm:text-3xl text-[#09384E] tracking-wide">
                {h.value}
              </div>
              <div className="text-xs text-[#53717F]">{h.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Skipper Entry Row */}
      <div className="rounded-xl border border-[#09384E] bg-[#09384E] text-[#EDF1ED] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <div className="flex -space-x-3 shrink-0">
            <img
              src="/images/vessel/helm-joy-underway.jpg"
              alt="Crew at the helm in offshore gear"
              loading="lazy"
              style={{ objectPosition: '50% 22%' }}
              className="h-14 w-14 rounded-full border-2 border-[#C39F58] object-cover shadow-md"
            />
            <img
              src="/images/vessel/helm-santa-barbara-channel.jpg"
              alt="Crew steering underway off Santa Barbara"
              loading="lazy"
              style={{ objectPosition: '54% 22%' }}
              className="h-14 w-14 rounded-full border-2 border-[#C39F58] object-cover shadow-md"
            />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-2xl tracking-[0.04em] text-[#FAFBF4]">
                {skipperEntry.display_name}
              </span>
              <span className="rounded-full border border-[#C39F58] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#C39F58]">
                CO-SKIPPERS
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#CBE3E6] mt-1 italic">
              &ldquo;{skipperEntry.hype_note}&rdquo;
            </p>
            <div className="font-mono text-[11px] text-[#A5CED4] mt-1">
              Confirmed for all 12 milestones &bull; Santa Barbara to Amalfi Coast
            </div>
          </div>
        </div>

        <Link
          href="/join"
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#C39F58] px-4 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#C39F58] hover:text-[#09384E] transition-colors shrink-0"
        >
          <span>Add Your Name</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono text-[#53717F]">
        <span>
          Berth Policy: Max 4 crew on ocean passages; up to 6 guests at anchor. Zero prior experience needed for harbor visits.
        </span>
        <Link href="/yacht" className="font-bold text-[#09384E] hover:text-[#D84F29] underline shrink-0">
          Tour Jeanneau 49 Cabins &rarr;
        </Link>
      </div>
    </section>
  );
}
