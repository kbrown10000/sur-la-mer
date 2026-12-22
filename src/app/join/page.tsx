'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import RsvpForm from '@/components/join/RsvpForm';
import LiveRosterBoard from '@/components/join/LiveRosterBoard';
import { RosterEntry, ParticipationType } from '@/types/rsvp';
import { CanonicalPortSlug } from '@/types/ports';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  Anchor,
  Compass,
  ShieldCheck,
  Radio,
  Users,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Sun,
} from 'lucide-react';

function JoinPortalContent() {
  const searchParams = useSearchParams();
  const portParam = searchParams.get('port');
  const typeParam = searchParams.get('type');

  const initialPortSlug: CanonicalPortSlug | null =
    portParam && CANONICAL_PORTS.some((p) => p.slug === portParam)
      ? (portParam as CanonicalPortSlug)
      : null;

  const initialParticipationType: ParticipationType | null =
    typeParam === 'crew' || typeParam === 'sail_leg'
      ? 'sail_leg'
      : typeParam === 'port_visit'
        ? 'port_visit'
        : typeParam === 'both'
          ? 'both'
          : null;

  const [latestEntry, setLatestEntry] = useState<RosterEntry | null>(null);

  const selectedPortData = initialPortSlug
    ? CANONICAL_PORTS.find((p) => p.slug === initialPortSlug)
    : null;

  const handleRsvpSuccess = (entry: RosterEntry) => {
    setLatestEntry(entry);
    setTimeout(() => {
      const rosterElement = document.getElementById('live-manifest-section');
      if (rosterElement) {
        rosterElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 350);
  };

  return (
    <div className="min-h-screen chart-grid-bg text-[#09384E] pb-20">
      {/* Header Band */}
      <section className="border-b border-[#C9CDBB] bg-[#FAFBF4]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B576E] hover:text-[#D84F29] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to 3D Globe &amp; Passage Chart</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3">
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl tracking-[0.02em] text-[#09384E] leading-[0.94]">
                CLAIM YOUR BERTH ON S/V SUR LA MER
              </h1>
              <p className="text-base sm:text-lg text-[#2D4E5E] max-w-2xl leading-relaxed">
                Trade the stationary Google Maps dot pinned to your house for open water. Join Jeff Burton &amp; Kevin Brown on an ocean passage or harbor rendezvous across our 12 major milestones and step onto the ship&apos;s manifest.
              </p>

              {selectedPortData && (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[#C8B484] bg-[#F2F4E7] px-4 py-2 text-xs font-mono text-[#09384E]">
                  <Compass className="h-4 w-4 text-[#D84F29]" />
                  <span>
                    Pre-selected Milestone #{selectedPortData.orderNumber}:{' '}
                    <strong>{selectedPortData.name}</strong> ({selectedPortData.arrivalWindow})
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
                <div className="font-mono text-[10px] uppercase text-[#53717F]">Departure</div>
                <div className="font-display text-2xl text-[#09384E] mt-0.5">OCT 2027</div>
                <div className="text-[11px] text-[#53717F]">Santa Barbara, CA</div>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
                <div className="font-mono text-[10px] uppercase text-[#53717F]">Grand Finale</div>
                <div className="font-display text-2xl text-[#D84F29] mt-0.5">JUL–AUG 2028</div>
                <div className="text-[11px] text-[#53717F]">Capri &amp; Amalfi Coast</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 pt-10 space-y-12">
        {/* Authentic Vessel & Crew Snapshot Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              src: '/images/vessel/sur-la-mer-slip.jpg',
              alt: 'S/V Sur La Mer in Santa Barbara Harbor with deep navy hull and gold stripe',
              label: 'THE BOAT · S/V SUR LA MER',
              sub: 'Santa Barbara Harbor',
              pos: '50% 52%',
            },
            {
              src: '/images/vessel/spinnaker-sleigh-ride.jpg',
              alt: 'S/V Sur La Mer sailing downwind under blue-and-white cruising spinnaker',
              label: 'UNDER SAIL · SPINNAKER',
              sub: 'Downwind Ocean Sleigh Ride',
              pos: '50% 42%',
            },
            {
              src: '/images/vessel/turquoise-cove-bluff.jpg',
              alt: 'S/V Sur La Mer anchored in crystal-clear turquoise island cove viewed from bluff',
              label: 'ANCHORAGES · CRYSTAL WATER',
              sub: 'Turquoise Island Coves',
              pos: '50% 44%',
            },
            {
              src: '/images/vessel/dinghy-beach-cove.jpg',
              alt: 'Inflatable dinghy landed on an empty sandy cove with S/V Sur La Mer anchored in the bay',
              label: 'ASHORE · EMPTY BEACHES',
              sub: 'Dinghy Landings & Island Trails',
              pos: '50% 56%',
            },
          ].map((shot) => (
            <div
              key={shot.src}
              className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#062535] shadow-sm"
            >
              <img
                src={shot.src}
                alt={shot.alt}
                style={{ objectPosition: shot.pos }}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#062535]/90 via-[#062535]/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 px-4 py-3">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                  {shot.label}
                </div>
                <div className="text-xs font-semibold text-[#FAFBF4]">{shot.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Boarding Pass Form */}
        <RsvpForm
          initialPortSlug={initialPortSlug}
          initialParticipationType={initialParticipationType}
          onSuccess={handleRsvpSuccess}
        />

        {/* Cruising Culture & Sundowner Expectations Tie-In */}
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#E3F0F0] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#CBE3E6] bg-[#FAFBF4] text-[#8C6B2C] shrink-0 mt-0.5">
              <Sun className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                FIRST TIME AT ANCHOR? KNOW THE COCKPIT VIBE
              </p>
              <h2 className="text-base sm:text-lg font-bold text-[#09384E] leading-snug">
                Sundowners, Gin Pennants, BYOB Tumblers &amp; Cruiser&apos;s Midnight (21:00)
              </h2>
              <p className="text-xs sm:text-sm text-[#2D4E5E] max-w-2xl leading-relaxed">
                Step off the dinghy feeling like a seasoned cruiser—read our playful field guide to unwritten anchorage etiquette, boat cards, and regional pours before you pack.
              </p>
            </div>
          </div>

          <Link
            href="/sundowners"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#09384E] bg-[#09384E] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] hover:bg-[#1B576E] transition-colors shrink-0"
          >
            <span>Explore Sundowners Guide</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Onboard Logistics Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 space-y-2 shadow-sm">
            <div className="flex items-center gap-2 text-[#09384E] font-bold text-sm">
              <Users className="h-4 w-4 text-[#D84F29]" />
              <span>3 Private Cabins &bull; Safe Crew Limits</span>
            </div>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              Owner&apos;s forward suite plus two private aft double staterooms. Maximum 4 crew underway on offshore legs; up to 6 guests comfortably at anchor.
            </p>
          </div>
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 space-y-2 shadow-sm">
            <div className="flex items-center gap-2 text-[#09384E] font-bold text-sm">
              <Radio className="h-4 w-4 text-[#1B576E]" />
              <span>Starlink Maritime &amp; Remote Work Ready</span>
            </div>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              50–150 Mbps satellite Wi-Fi underway and in remote anchorages, powered by 800W solar and a 600Ah lithium house bank.
            </p>
          </div>
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 space-y-2 shadow-sm">
            <div className="flex items-center gap-2 text-[#09384E] font-bold text-sm">
              <ShieldCheck className="h-4 w-4 text-[#1B7A5E]" />
              <span>Privacy-First Ship&apos;s Manifest</span>
            </div>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              Only your display name, selected milestones, role, and hype note appear publicly below. Email, phone, and skipper notes stay strictly confidential.
            </p>
          </div>
        </div>

        {/* Live Public Ship's Manifest */}
        <section id="live-manifest-section" className="scroll-mt-24">
          <LiveRosterBoard newEntry={latestEntry} initialPortFilter={initialPortSlug} />
        </section>

        {/* Bottom Reference Links */}
        <div className="rounded-2xl bg-[#09384E] text-[#EDF1ED] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Anchor className="h-6 w-6 text-[#C39F58] shrink-0" />
            <div className="text-sm">
              <strong className="text-[#FAFBF4]">Still picking your favorite milestone?</strong>{' '}
              <span className="text-[#CBE3E6]">Compare all 12 ports, arrival festivals, and waterfront stays side by side.</span>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/ports"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C39F58] px-4 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#C39F58] hover:text-[#09384E] transition-colors"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Browse 12 Milestones</span>
            </Link>
            <Link
              href="/yacht"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Tour Jeanneau 49</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F4E7] flex items-center justify-center p-8 text-[#09384E] font-mono text-sm">
          Loading Voyage Manifest...
        </div>
      }
    >
      <JoinPortalContent />
    </Suspense>
  );
}
