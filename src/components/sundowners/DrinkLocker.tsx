'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  OFFSHORE_CLASSIC_DRINKS,
  PORT_SUNDOWNER_PAIRINGS,
  resolveValidPortSlug,
  type SundownerRegion,
} from '@/data/sundowners';
import {
  GlassWater,
  Sparkles,
  Utensils,
  ArrowRight,
  Compass,
  MapPin,
} from 'lucide-react';

type RegionFilter = 'All 12 Milestones' | SundownerRegion;

const REGION_FILTERS: RegionFilter[] = [
  'All 12 Milestones',
  'Pacific & Mexico',
  'Caribbean & Atlantic',
  'Mediterranean',
];

export default function DrinkLocker() {
  const searchParams = useSearchParams();
  const highlightedSlug = resolveValidPortSlug(searchParams.get('port'));

  const [regionFilter, setRegionFilter] = useState<RegionFilter>('All 12 Milestones');

  const visiblePorts = useMemo(() => {
    if (regionFilter === 'All 12 Milestones') return CANONICAL_PORTS;
    return CANONICAL_PORTS.filter(
      (port) => PORT_SUNDOWNER_PAIRINGS[port.slug].regionGroup === regionFilter
    );
  }, [regionFilter]);

  return (
    <section id="drink-locker" aria-labelledby="drink-locker-heading" className="scroll-mt-24 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
            LATITUDE BY LATITUDE · ALCOHOLIC &amp; ZERO-PROOF PARITY
          </p>
          <h2
            id="drink-locker-heading"
            className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-[0.04em] text-[#09384E] leading-none uppercase"
          >
            THE 9,350 NM SUNDOWNER LOCKER
          </h2>
          <p className="text-sm sm:text-base text-[#2D4E5E] max-w-2xl leading-relaxed">
            What lands in the cockpit shifts with every ocean basin—paired with a simple galley nibble and a crisp zero-proof pour so everyone holds a cold glass as the sun drops.
          </p>
        </div>

        {/* Region Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter sundowner drinks by region">
          {REGION_FILTERS.map((filter) => {
            const active = regionFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setRegionFilter(filter)}
                aria-pressed={active}
                className={`rounded-full px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] transition-colors border ${
                  active
                    ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                    : 'bg-[#FAFBF4] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>
      </div>

      {/* Four Timeless Offshore Classics Strip */}
      <div className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-6 sm:p-7 text-[#EDF1ED] space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1B576E] pb-3.5">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              UNIVERSAL BLUEWATER REPERTOIRE
            </p>
            <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#FAFBF4] mt-0.5 uppercase">
              FOUR TIMELESS OFFSHORE CLASSICS
            </h3>
          </div>
          <span className="font-mono text-xs text-[#CBE3E6]">
            Know these four and you can tend bar in any anchorage on Earth.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {OFFSHORE_CLASSIC_DRINKS.map((drink) => (
            <div
              key={drink.id}
              className="rounded-xl border border-[#1B576E] bg-[#062535] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58]">
                  {drink.origin}
                </div>
                <h4 className="font-display text-2xl tracking-[0.03em] text-[#FAFBF4] leading-tight">
                  {drink.name}
                </h4>
                <p className="text-xs text-[#CBE3E6] leading-relaxed">{drink.ingredients}</p>
                <p className="text-xs text-[#8FB3BF] leading-relaxed pt-1">{drink.story}</p>
              </div>

              <div className="rounded-lg border border-[#1B576E] bg-[#09384E] p-2.5 text-[11px]">
                <span className="font-mono font-bold uppercase tracking-wider text-[#7BE4C4] block">
                  Zero-Proof Twist
                </span>
                <span className="text-[#EDF1ED] leading-snug block mt-0.5">
                  {drink.zeroProofTwist}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 12-Milestone Regional Pours Driven Directly From CANONICAL_PORTS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visiblePorts.map((port) => {
          const pairing = PORT_SUNDOWNER_PAIRINGS[port.slug];
          const isHighlighted = highlightedSlug === port.slug;

          return (
            <article
              key={port.slug}
              className={`rounded-2xl border p-6 flex flex-col justify-between gap-4 transition-all shadow-sm ${
                isHighlighted
                  ? 'border-[#1B576E] bg-[#E3F0F0] ring-2 ring-[#C39F58]'
                  : 'border-[#D4D7C5] bg-[#FAFBF4]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="font-bold uppercase tracking-[0.14em] text-[#8C6B2C] tabular-nums">
                    MILESTONE {port.orderNumber} &bull; {port.arrivalWindow}
                  </span>
                  {isHighlighted && (
                    <span className="font-bold uppercase tracking-[0.12em] text-[#1B7A5E]">
                      SELECTED PORT
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] leading-none uppercase">
                    {port.shortName}
                  </h3>
                  <p className="text-xs text-[#53717F] mt-1 inline-flex items-center gap-1 font-mono">
                    <MapPin className="h-3 w-3 text-[#1B576E]" />
                    <span className="tabular-nums">{port.coordinates.formatted}</span>
                  </p>
                </div>

                <p className="text-xs text-[#2D4E5E] leading-relaxed italic">
                  {pairing.cockpitVibe}
                </p>

                <div className="space-y-2.5 pt-1">
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E]">
                      <GlassWater className="h-3.5 w-3.5" />
                      <span>Signature Sundowner</span>
                    </div>
                    <p className="text-sm font-bold text-[#09384E] mt-1 leading-snug">
                      {port.signatureDrink}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#CBE3E6] bg-[#FAFBF4] p-3">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B7A5E]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Zero-Proof Counterpart</span>
                    </div>
                    <p className="text-xs font-semibold text-[#09384E] mt-0.5 leading-snug">
                      {pairing.zeroProofAlt}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                      <Utensils className="h-3.5 w-3.5" />
                      <span>Cockpit Nibble</span>
                    </div>
                    <p className="text-xs text-[#2D4E5E] mt-0.5 leading-snug">
                      {pairing.galleyNibble}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#D4D7C5] flex items-center justify-between gap-2 text-xs font-bold">
                <Link
                  href={`/ports/${port.slug}`}
                  className="inline-flex items-center gap-1.5 text-[#1B576E] hover:text-[#09384E] transition-colors"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>Port Dossier</span>
                </Link>
                <Link
                  href={`/join?port=${port.slug}`}
                  className="inline-flex items-center gap-1 text-[#D84F29] hover:text-[#BD3F1D] transition-colors"
                >
                  <span>Join This Leg</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
