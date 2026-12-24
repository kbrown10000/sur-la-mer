'use client';

import Link from 'next/link';
import { ArrowRight, Play, MapPin, Globe2, Compass } from 'lucide-react';
import VesselPhotoGallery from '@/components/vessel/VesselPhotoGallery';
import KevinInviteQuote from '@/components/shared/KevinInviteQuote';

interface BlueDotManifestoProps {
  onSailRoute?: () => void;
}

export default function BlueDotManifesto({ onSailRoute }: BlueDotManifestoProps) {
  return (
    <section
      aria-labelledby="blue-dot-manifesto-heading"
      className="bg-[#FAFBF4] border-b border-[#D4D7C5]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT 7 COLUMNS: Editorial Manifesto */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                THE IDEA BEHIND THE VOYAGE &middot; JEFF BURTON &amp; KEVIN BROWN
              </p>
              <h2
                id="blue-dot-manifesto-heading"
                className="font-serif font-bold text-4xl sm:text-5xl xl:text-[56px] leading-[1.05] tracking-tight text-[#09384E]"
              >
                MOVE THE BLUE DOT
                <br />
                AROUND THE BLUE DOT
              </h2>
            </div>

            <div className="space-y-4 text-[15px] sm:text-base leading-[1.68] text-[#2D4E5E] max-w-[65ch]">
              <p>
                Open your Google Maps timeline after months of building and coding with AI agents,
                and your entire world shrinks to a single stationary blue dot pinned to your house.
                You can build across the internet every day and never move a mile on the chart.
              </p>
              <p>
                Zoom all the way out, and that same dot sits on another blue dot&mdash;Planet Earth,
                seventy percent ocean, waiting on the other side of the screen.
              </p>
              <p className="text-[#09384E] font-medium">
                Hitting your mid-fifties brings a clear realization: we need to live now.{' '}
                <strong className="font-bold">Jeff Burton</strong> and{' '}
                <strong className="font-bold">Kevin Brown</strong> made a deliberate choice to untie
                the lines in Santa Barbara aboard <em>S/V Sur La Mer</em> and move the blue dot
                around the blue dot&mdash;9,350 nautical miles across two oceans to Italy.
              </p>
            </div>

            {/* Personal Pull-Quote & One-Tap Invite Share from Kevin */}
            <KevinInviteQuote variant="manifesto" />

            {/* Logbook Attribution + Actions */}
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
              {onSailRoute && (
                <button
                  type="button"
                  onClick={onSailRoute}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm transition-colors hover:bg-[#BD3F1D]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Watch the Blue Dot Cross Oceans</span>
                </button>
              )}

              <Link
                href="/join"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0] hover:border-[#1B576E]"
              >
                <span>Join Jeff &amp; Kevin on a Leg</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Subtle Chartroom Sign-Off */}
            <div className="pt-4 border-t border-[#E5E7D8] flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#53717F]">
              <span className="inline-flex items-center gap-1.5 text-[#09384E] font-bold">
                <Compass className="h-3.5 w-3.5 text-[#8C6B2C]" />
                <span>Jeff Burton &amp; Kevin Brown</span>
              </span>
              <span className="tabular-nums">Departing Oct 2027 &middot; Santa Barbara, CA</span>
              <span className="tabular-nums text-[#8C6B2C]">Live Now</span>
            </div>
          </div>

          {/* RIGHT 5 COLUMNS: Dual-Meaning Hydrographic Comparison Instrument */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#1B576E] bg-[#09384E] text-[#EDF1ED] p-6 sm:p-7 shadow-md space-y-5">
              {/* Instrument Header */}
              <div className="flex items-center justify-between border-b border-[#1B576E] pb-3.5">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                  TWO MEANINGS OF ONE DOT
                </span>
                <span className="font-mono text-[11px] text-[#A5CED4] tabular-nums">
                  0 NM &rarr; 9,350 NM
                </span>
              </div>

              {/* MEANING 01: The Stationary Google Maps Dot */}
              <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#60A5FA]" />
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#CBE3E6]">
                      01 &middot; Google Maps History
                    </span>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8FB3BF] tabular-nums">
                    0.0 NM / DAY
                  </span>
                </div>

                {/* Bespoke Mini SVG: Stationary House Pin */}
                <div className="flex items-center gap-4">
                  <svg
                    viewBox="0 0 112 72"
                    className="h-[68px] w-[106px] shrink-0 rounded-lg border border-[#1B576E]/80 bg-[#082E40]"
                    role="img"
                    aria-label="Stationary blue location dot pinned to one house on a street grid"
                  >
                    {/* Subtle street grid */}
                    <g stroke="#1B576E" strokeWidth="0.9" opacity="0.7">
                      <line x1="0" y1="18" x2="112" y2="18" />
                      <line x1="0" y1="36" x2="112" y2="36" />
                      <line x1="0" y1="54" x2="112" y2="54" />
                      <line x1="28" y1="0" x2="28" y2="72" />
                      <line x1="56" y1="0" x2="56" y2="72" />
                      <line x1="84" y1="0" x2="84" y2="72" />
                    </g>
                    {/* Accuracy halo & pinned blue dot */}
                    <circle cx="56" cy="36" r="18" fill="#3B82F6" opacity="0.16" />
                    <circle cx="56" cy="36" r="10" fill="#3B82F6" opacity="0.28" />
                    <circle cx="56" cy="36" r="5.5" fill="#60A5FA" stroke="#FAFBF4" strokeWidth="2" />
                  </svg>

                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#FAFBF4]">
                      Pinned to the House
                    </div>
                    <p className="text-xs leading-relaxed text-[#A5CED4]">
                      Days blurred together coding with agents&mdash;location history stacked on a
                      single front porch, never leaving the block.
                    </p>
                  </div>
                </div>
              </div>

              {/* Brass Pivot Divider */}
              <div className="flex items-center gap-3 py-0.5">
                <div className="h-px flex-1 bg-[#1B576E]" />
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                  MID-FIFTIES CHOICE &middot; LIVE NOW
                </span>
                <div className="h-px flex-1 bg-[#1B576E]" />
              </div>

              {/* MEANING 02: Planet Earth — Across Oceans */}
              <div className="rounded-xl border border-[#C39F58]/70 bg-[#062535] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Globe2 className="h-4 w-4 text-[#C39F58]" />
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#C39F58]">
                      02 &middot; Planet Earth
                    </span>
                  </div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#C39F58] tabular-nums">
                    9,350 NM &middot; 2 OCEANS
                  </span>
                </div>

                {/* Bespoke Mini SVG: Blue Dot Arcing Across Planet Earth */}
                <div className="flex items-center gap-4">
                  <svg
                    viewBox="0 0 112 72"
                    className="h-[68px] w-[106px] shrink-0 rounded-lg border border-[#1B576E]/80 bg-[#062535]"
                    role="img"
                    aria-label="Planet Earth horizon with an ocean route arc moving the blue dot from California to Italy"
                  >
                    {/* Planet Earth curved globe limb */}
                    <circle cx="56" cy="82" r="64" fill="#0E4A66" stroke="#367684" strokeWidth="1.2" />
                    {/* Latitude graticule arcs */}
                    <path
                      d="M 10 52 Q 56 32 102 52"
                      fill="none"
                      stroke="#1B576E"
                      strokeWidth="0.9"
                      strokeDasharray="2 3"
                    />
                    <path
                      d="M 18 66 Q 56 50 94 66"
                      fill="none"
                      stroke="#1B576E"
                      strokeWidth="0.9"
                      strokeDasharray="2 3"
                    />
                    {/* Ocean crossing route track */}
                    <path
                      d="M 18 46 C 36 56, 52 54, 66 36 C 75 25, 85 24, 95 29"
                      fill="none"
                      stroke="#C39F58"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    {/* Origin marker (Santa Barbara) */}
                    <circle cx="18" cy="46" r="2.6" fill="#FAFBF4" />
                    {/* Moving Blue Dot underway */}
                    <circle cx="66" cy="36" r="8" fill="#60A5FA" opacity="0.25" />
                    <circle cx="66" cy="36" r="4" fill="#60A5FA" stroke="#FAFBF4" strokeWidth="1.6" />
                    {/* Destination marker (Italy) */}
                    <circle cx="95" cy="29" r="3" fill="#D84F29" stroke="#FAFBF4" strokeWidth="1.2" />
                  </svg>

                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#FAFBF4]">
                      Across Two Oceans
                    </div>
                    <p className="text-xs leading-relaxed text-[#CBE3E6]">
                      Pacific, Panama Canal, Caribbean, Atlantic, and Mediterranean&mdash;turning a
                      still dot into a living track across the planet.
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Tabular Instrument Summary */}
              <div className="grid grid-cols-3 gap-2.5 pt-1 font-mono tabular-nums">
                <div className="rounded-lg border border-[#1B576E] bg-[#062535] px-3 py-2">
                  <div className="text-[9px] uppercase tracking-[0.12em] text-[#8FB3BF]">Crew</div>
                  <div className="font-display text-lg tracking-[0.04em] text-[#FAFBF4] mt-0.5">
                    JEFF &amp; KEVIN
                  </div>
                </div>
                <div className="rounded-lg border border-[#1B576E] bg-[#062535] px-3 py-2">
                  <div className="text-[9px] uppercase tracking-[0.12em] text-[#8FB3BF]">Distance</div>
                  <div className="font-display text-lg tracking-[0.04em] text-[#C39F58] mt-0.5">
                    9,350 NM
                  </div>
                </div>
                <div className="rounded-lg border border-[#1B576E] bg-[#062535] px-3 py-2">
                  <div className="text-[9px] uppercase tracking-[0.12em] text-[#8FB3BF]">Window</div>
                  <div className="font-display text-lg tracking-[0.04em] text-[#C39F58] mt-0.5">
                    10 MONTHS
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Real Vessel & Crew Photo Showcase */}
        <div className="mt-12 sm:mt-16 pt-10 sm:pt-12 border-t border-[#D4D7C5]">
          <VesselPhotoGallery variant="manifesto" />
        </div>
      </div>
    </section>
  );
}
