import Link from 'next/link';
import { CANONICAL_PORTS } from '@/data/ports';
import { ArrowRight, Compass, Radio } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="relative bg-[#09384E] text-[#EDF1ED] print:hidden">
      {/* Top Brass Latitude Hairline */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#8C6B2C] via-[#C39F58] to-[#8C6B2C]" />

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Vessel Thesis & CTA */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <Compass className="h-6 w-6 text-[#C39F58]" />
              <span className="font-display text-3xl tracking-[0.06em] text-[#FAFBF4]">
                S/V SUR LA MER
              </span>
            </div>
            <p className="text-sm text-[#CBE3E6] leading-relaxed max-w-sm">
              Jeff Burton and Kevin Brown chose in their mid-fifties to live now&mdash;trading a stationary Google Maps dot stuck at home coding with agents for a 10-month, 9,350-nautical-mile voyage across Planet Earth aboard <em>S/V Sur La Mer</em>.
            </p>
            <div className="font-mono text-xs text-[#C39F58] space-y-1 pt-1">
              <div>LATE OCT 2027 &mdash; AUG 2028</div>
              <div>12 MAJOR MILESTONES &bull; 110 VERIFIED ANCHORAGES</div>
            </div>
            <div className="pt-2">
              <Link
                href="/join"
                className="inline-flex items-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 text-sm font-bold text-[#FAFBF4] transition-colors hover:bg-[#BD3F1D]"
              >
                <span>Reserve Your Spot</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* 12 Major Milestones Index */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1B576E] pb-2">
              <h3 className="font-display text-xl tracking-[0.08em] text-[#C39F58]">
                12 MAJOR VOYAGE MILESTONES
              </h3>
              <Link
                href="/ports"
                className="font-mono text-xs text-[#C39F58] hover:text-[#FAFBF4] underline decoration-[#C39F58] underline-offset-4 inline-flex items-center gap-1 transition-colors"
              >
                <span>Full Atlas</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-xs">
              {CANONICAL_PORTS.map((port) => (
                <Link
                  key={port.slug}
                  href={`/ports/${port.slug}`}
                  className="group flex items-baseline gap-1.5 py-1 text-[#CBE3E6] hover:text-[#FAFBF4] transition-colors"
                >
                  <span className="font-mono text-[10px] text-[#C39F58] tabular-nums">
                    {port.orderNumber}
                  </span>
                  <span className="truncate group-hover:underline">{port.shortName}</span>
                </Link>
              ))}
            </div>
            <p className="text-[11px] font-mono text-[#8FB3BF] pt-1">
              All 11 Legs Live: 110 photo-verified coastal anchorages across 15+ nations from California to Amalfi, Italy.
            </p>
          </div>

          {/* Vessel & Seamanship Links */}
          <div className="lg:col-span-3 space-y-4">
            <div className="border-b border-[#1B576E] pb-2">
              <h3 className="font-display text-xl tracking-[0.08em] text-[#C39F58]">
                CHARTROOM DESK
              </h3>
            </div>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  Interactive 3D Globe &amp; Chart
                </Link>
              </li>
              <li>
                <Link href="/passages" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  Sailor&apos;s Passage Workbench
                </Link>
              </li>
              <li>
                <Link href="/voyages" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  Alternate Routes &amp; Modeler
                </Link>
              </li>
              <li>
                <Link href="/whales" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  Whales of the Voyage Atlas
                </Link>
              </li>
              <li>
                <Link href="/logbook" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  Expedition Calendar &amp; Ship&apos;s Log
                </Link>
              </li>
              <li>
                <Link href="/ports" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  12 Milestone Dossiers &amp; Stays
                </Link>
              </li>
              <li>
                <Link href="/yacht" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  Jeanneau 49 Specs &amp; Polars
                </Link>
              </li>
              <li>
                <Link href="/playbook" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  5 Bluewater Playbooks
                </Link>
              </li>
              <li>
                <Link href="/sundowners" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  Sundowners &amp; Cruising Culture
                </Link>
              </li>
              <li>
                <Link href="/store" className="text-[#CBE3E6] hover:text-[#FAFBF4] hover:underline">
                  The Blue Dot Store (Apparel)
                </Link>
              </li>
              <li>
                <Link href="/join" className="text-[#D84F29] font-semibold hover:text-[#E56540] hover:underline">
                  Crew &amp; Family Berth Sign-Up
                </Link>
              </li>
            </ul>
            <div className="rounded-lg border border-[#1B576E] bg-[#062535] p-3 text-xs font-mono text-[#A5CED4] flex items-center gap-2.5">
              <Radio className="h-4 w-4 text-[#C39F58] shrink-0" />
              <span>Starlink Gen 3 Maritime &bull; PredictWind Offshore Routing</span>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Telemetry Line */}
        <div className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#1B576E] pt-6 text-xs font-mono text-[#8FB3BF]">
          <div>S/V SUR LA MER &bull; SANTA BARBARA (34&deg;24&apos;N) TO AMALFI (40&deg;38&apos;N)</div>
          <div>MOVE THE BLUE DOT &bull; 9,350 NM EXPEDITION HUB</div>
        </div>
      </div>
    </footer>
  );
}
