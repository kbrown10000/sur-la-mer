import React from 'react';
import Link from 'next/link';
import {
  Compass,
  Clock,
  ArrowRight,
  Navigation,
  Calendar,
  SlidersHorizontal,
} from 'lucide-react';

/**
 * Educational Migration Biology & Route Pacing Band for /whales.
 * Explains Eastern Pacific gray whale southbound timing relative to S/V Sur La Mer's
 * flagship schedule and compares the Magdalena Bay "Go Slow vs. Go Fast" pacing trade-off.
 * Follows design-system/MASTER.md: Sunlit Hydrographic Chartroom aesthetic with zero raw Unicode emojis.
 */
export default function WhaleMigrationPacingBand() {
  return (
    <section
      aria-labelledby="migration-pacing-heading"
      className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#D4D7C5]"
    >
      {/* Section Header */}
      <div className="max-w-4xl mb-10">
        <p className="font-mono text-xs uppercase tracking-widest text-[#8C6B2C] mb-2 font-bold">
          MIGRATION BIOLOGY &amp; ROUTE PACING
        </p>
        <h2
          id="migration-pacing-heading"
          className="font-display text-3xl sm:text-4xl text-[#09384E] uppercase tracking-wide leading-tight"
        >
          Sailing South With the Vanguard &amp; The Magdalena Bay Trade-Off
        </h2>
        <p className="font-sans text-sm sm:text-base text-[#2D4E5E] mt-3 leading-relaxed">
          Understanding how Eastern Pacific gray whale migration aligns with our southbound Baja transit—and
          how shifting your stay in Magdalena Bay reshapes every downstream ocean window to the Azores.
        </p>
      </div>

      {/* Two-Card Chartroom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Card: Eastern Pacific Gray Whale Direction & Timing */}
        <article className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-start gap-3.5 mb-5">
              <div className="w-10 h-10 rounded-xl bg-[#E3F0F0] border border-[#CBE3E6] text-[#1B576E] flex items-center justify-center flex-shrink-0">
                <Navigation className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#8C6B2C] font-bold">
                  DIRECTION &amp; SEASONAL ALIGNMENT
                </p>
                <h3 className="font-sans font-bold text-lg text-[#09384E] leading-snug mt-0.5">
                  Eastern Pacific Gray Whale Direction &amp; Timing
                </h3>
              </div>
            </div>

            <p className="font-sans text-sm text-[#2D4E5E] leading-relaxed mb-5">
              <em>S/V Sur La Mer</em> sails{' '}
              <strong className="text-[#09384E]">south with the vanguard</strong>—departing Santa Barbara
              in <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums">Late Oct</span>{' '}
              and running the Baja coast in{' '}
              <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums">Early Nov</span>—
              <strong className="text-[#09384E]">not</strong> against the migration. We travel in the same
              southbound direction as early migrating whales, arriving ahead of the main California
              southbound peak and the winter lagoon calving peak in Baja.
            </p>

            {/* Seasonal Timing Ladder */}
            <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] divide-y divide-[#D4D7C5]">
              <div className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full bg-[#1B576E] flex-shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#09384E] tabular-nums">
                      Late Oct – Early Nov
                    </span>
                  </div>
                  <p className="font-sans text-xs text-[#2D4E5E] mt-1 leading-relaxed">
                    <strong className="text-[#09384E]">Sur La Mer Flagship Transit:</strong> Santa Barbara
                    Channel to Baja coast, sailing south alongside the earliest vanguard scouts.
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#1B576E] flex-shrink-0 tabular-nums">
                  34°N → 24°N
                </span>
              </div>

              <div className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full bg-[#8C6B2C] flex-shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#09384E] tabular-nums">
                      Dec – Jan
                    </span>
                  </div>
                  <p className="font-sans text-xs text-[#2D4E5E] mt-1 leading-relaxed">
                    <strong className="text-[#09384E]">California Southbound Peak:</strong> Highest
                    coastal migration density passing Point Conception and the Channel Islands.
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#8C6B2C] flex-shrink-0">
                  COASTAL PEAK
                </span>
              </div>

              <div className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full bg-[#1B7A5E] flex-shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#09384E] tabular-nums">
                      Jan – Mar
                    </span>
                  </div>
                  <p className="font-sans text-xs text-[#2D4E5E] mt-1 leading-relaxed">
                    <strong className="text-[#09384E]">Magdalena Bay Lagoon Calving Peak:</strong> Peak
                    mother-calf nursery aggregations in Bahía Magdalena and San Ignacio lagoons.
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#1B7A5E] flex-shrink-0">
                  LAGOON PEAK
                </span>
              </div>
            </div>
          </div>

          <div className="pt-5 mt-6 border-t border-[#D4D7C5] flex items-center gap-2 font-mono text-[11px] text-[#53717F]">
            <Compass className="w-3.5 h-3.5 text-[#8C6B2C] flex-shrink-0" aria-hidden="true" />
            <span>
              Same southbound heading as the Eastern Pacific gray whale stock—early by{' '}
              <span className="tabular-nums font-bold text-[#09384E]">6–10</span> weeks for calving lagoons.
            </span>
          </div>
        </article>

        {/* Right Card: The Mag Bay "Go Slow vs. Go Fast" Trade-Off */}
        <article className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-start gap-3.5 mb-5">
              <div className="w-10 h-10 rounded-xl bg-[#E3F0F0] border border-[#CBE3E6] text-[#1B7A5E] flex items-center justify-center flex-shrink-0">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#8C6B2C] font-bold">
                  DOWNSTREAM SCHEDULE IMPACT
                </p>
                <h3 className="font-sans font-bold text-lg text-[#09384E] leading-snug mt-0.5">
                  The Mag Bay &ldquo;Go Slow vs. Go Fast&rdquo; Trade-Off
                </h3>
              </div>
            </div>

            <p className="font-sans text-sm text-[#2D4E5E] leading-relaxed mb-5">
              Every ocean crossing balances wildlife peaks against hurricane seasons. Waiting in Baja for
              peak gray whale mother-calf encounters is possible—provided you compress Central America and
              Caribbean stops to protect the spring Atlantic crossing.
            </p>

            {/* Two-Pace Comparison Stack */}
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#09384E] flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#1B576E]" aria-hidden="true" />
                    <span>Flagship Pace</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[#1B576E] tabular-nums">
                    Late Oct – Nov Baja
                  </span>
                </div>
                <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                  Catches early gray whale scouts and the <strong className="text-[#09384E]">Baja Ha-Ha</strong>{' '}
                  rally, lands in Costa Rica for{' '}
                  <strong className="text-[#1B7A5E]">peak humpbacks (Dec–Jan)</strong>, preserves relaxed
                  Panama &amp; Caribbean cruising, and delivers an unhurried spring Atlantic crossing.
                </p>
              </div>

              <div className="rounded-xl bg-[#E3F0F0]/60 border border-[#CBE3E6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#09384E] flex items-center gap-2">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#1B7A5E]" aria-hidden="true" />
                    <span>Whale-Chaser Pace</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[#1B7A5E] tabular-nums">
                    Linger in Mag Bay Jan – Feb
                  </span>
                </div>
                <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                  Stays in Baja for{' '}
                  <strong className="text-[#1B7A5E]">peak gray whale mother-calf lagoon encounters</strong>,
                  then trims Central America and Caribbean stays to still hit the{' '}
                  <strong className="text-[#09384E] tabular-nums">May</strong> Azores Whale Triangle window
                  cleanly before Atlantic hurricane season.
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Planner CTAs */}
          <div className="pt-5 mt-6 border-t border-[#D4D7C5] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link
              href="/voyages?persona=whale-chaser"
              className="min-h-[44px] px-5 py-3 rounded-full bg-[#D84F29] text-white font-mono text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#BD3F1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>Test Whale-Chaser Pace in /voyages</span>
              <ArrowRight className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            </Link>

            <Link
              href="/voyages?persona=techno-festival,yoga-wellness"
              className="min-h-[44px] px-5 py-3 rounded-full bg-[#FAFBF4] text-[#09384E] border border-[#D4D7C5] font-mono text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#E3F0F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>Compare Festival &amp; Yoga Pace</span>
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}
