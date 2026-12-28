'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import CasualLegSignupBoard from '@/components/join/CasualLegSignupBoard';
import CrewLogisticsHub from '@/components/join/CrewLogisticsHub';
import RsvpForm from '@/components/join/RsvpForm';
import LiveRosterBoard from '@/components/join/LiveRosterBoard';
import KevinInviteQuote from '@/components/shared/KevinInviteQuote';
import { RosterEntry, ParticipationType } from '@/types/rsvp';
import { CanonicalPortSlug } from '@/types/ports';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  Anchor,
  ChevronDown,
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
  const legParam = searchParams.get('leg');
  const typeParam = searchParams.get('type');
  const voyageParam = searchParams.get('voyage') ?? searchParams.get('scenario');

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
  const [rosterRefreshKey, setRosterRefreshKey] = useState(0);
  const [activeVoyageInfo, setActiveVoyageInfo] = useState<{
    id: string;
    title: string;
    isFlagship: boolean;
  } | null>(null);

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
    <div className="min-h-screen chart-grid-bg text-[#09384E] pb-16">
      {/* Compact Conversion-First Header Band */}
      <section className="border-b border-[#C9CDBB] bg-[#FAFBF4]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-[#1B576E] hover:text-[#D84F29] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to 3D Globe &amp; Passage Chart</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center">
            <div className="lg:col-span-7 space-y-2.5 min-w-0">
              <h1 className="font-serif font-bold text-3xl sm:text-4xl lg:text-[42px] tracking-tight text-[#09384E] leading-[1.06]">
                CLAIM YOUR BERTH ON S/V SUR LA MER
              </h1>
              <p className="text-sm text-[#2D4E5E] max-w-2xl leading-relaxed">
                Join Jeff Burton &amp; Kevin Brown on an offshore watch or fly in for harbor weeks across our 12 major milestones&mdash;or switch expeditions below to claim legs on an alternate route.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <div className="inline-flex items-center gap-2 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-1.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                    Departure
                  </span>
                  <span className="font-display text-lg leading-none text-[#09384E] tabular-nums">
                    OCT 2027
                  </span>
                  <span className="text-[11px] text-[#53717F]">Santa Barbara, CA</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-1.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                    Grand Finale
                  </span>
                  <span className="font-display text-lg leading-none text-[#D84F29] tabular-nums">
                    JUL&ndash;AUG 2028
                  </span>
                  <span className="text-[11px] text-[#53717F]">Capri &amp; Amalfi Coast</span>
                </div>
              </div>

              {selectedPortData && (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[#C8B484] bg-[#F2F4E7] px-3.5 py-2 text-xs font-mono text-[#09384E]">
                  <Compass className="h-4 w-4 text-[#D84F29]" aria-hidden="true" />
                  <span>
                    Pre-selected Milestone #{selectedPortData.orderNumber}:{' '}
                    <strong>{selectedPortData.name}</strong> ({selectedPortData.arrivalWindow})
                  </span>
                </div>
              )}

              {activeVoyageInfo && !activeVoyageInfo.isFlagship && (
                <div className="inline-flex flex-wrap items-center gap-2.5 rounded-xl border border-[#C39F58] bg-[#F2F4E7] px-3.5 py-2 text-xs text-[#09384E]">
                  <Compass className="h-4 w-4 text-[#8C6B2C] shrink-0" aria-hidden="true" />
                  <span>
                    Viewing legs for: <strong>{activeVoyageInfo.title}</strong>
                  </span>
                  <Link
                    href={`/voyages?scenario=${encodeURIComponent(activeVoyageInfo.id)}#route-ballot`}
                    className="rounded font-mono text-[11px] font-bold text-[#1B576E] underline decoration-[#C39F58] underline-offset-4 hover:text-[#D84F29] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                  >
                    Compare Routes &amp; Vote
                  </Link>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 min-w-0">
              <KevinInviteQuote
                variant="join"
                sharePath={
                  initialPortSlug
                    ? `/join?port=${encodeURIComponent(initialPortSlug)}`
                    : legParam
                      ? `/join?leg=${encodeURIComponent(legParam)}`
                      : voyageParam
                        ? `/join?voyage=${encodeURIComponent(voyageParam)}`
                        : undefined
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Content — Casual Friends & Family Leg Signup First Above the Fold */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 space-y-10">
        {/* 1. Primary Action: Casual Crew Leg Signup Board */}
        <CasualLegSignupBoard
          initialPortSlug={initialPortSlug}
          initialLegParam={legParam}
          initialParticipationType={initialParticipationType}
          initialVoyageId={voyageParam}
          onActiveVoyageChange={setActiveVoyageInfo}
          onRegistrationsUpdated={() => setRosterRefreshKey((prev) => prev + 1)}
        />

        {/* 1b. Collapsible Classic Boarding Pass Note Form (No Crew Handle Needed) */}
        <details className="group rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 sm:px-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-inset">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                QUICK NOTE WITHOUT A HANDLE
              </div>
              <div className="text-sm sm:text-base font-bold text-[#09384E] mt-0.5">
                Sending a quick note without creating a crew handle?
              </div>
              <p className="text-xs text-[#53717F] mt-0.5">
                Expand the classic boarding pass form if you prefer to send a one-off RSVP directly to Kevin &amp; Jeff.
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#09384E] group-open:bg-[#09384E] group-open:text-[#FAFBF4] transition-colors">
              <span>Open Form</span>
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
            </span>
          </summary>
          <div className="border-t border-[#E5E7D8] p-4 sm:p-6">
            <RsvpForm
              initialPortSlug={initialPortSlug}
              initialParticipationType={initialParticipationType}
              onSuccess={handleRsvpSuccess}
            />
          </div>
        </details>

        {/* 2. Onboard Logistics Trust Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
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
              50&ndash;150 Mbps satellite Wi-Fi underway and in remote anchorages, powered by 800W solar and a 600Ah lithium house bank.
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

        {/* 3. Authentic Vessel & Crew Snapshot Strip (Moved Below Form for Zero Conversion Friction) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
                loading="lazy"
                style={{ objectPosition: shot.pos }}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#062535]/90 via-[#062535]/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 px-3 sm:px-4 py-2.5 sm:py-3">
                <div className="font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58] truncate">
                  {shot.label}
                </div>
                <div className="text-[11px] sm:text-xs font-semibold text-[#FAFBF4] truncate">{shot.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* 4. Cruising Culture & Sundowner Expectations Tie-In */}
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#E3F0F0] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#CBE3E6] bg-[#FAFBF4] text-[#8C6B2C] shrink-0 mt-0.5">
              <Sun className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6E521F]">
                FIRST TIME AT ANCHOR? KNOW THE COCKPIT VIBE
              </p>
              <h2 className="font-serif font-bold text-base sm:text-lg text-[#09384E] leading-snug">
                Sundowners, Gin Pennants, BYOB Tumblers &amp; Cruiser&apos;s Midnight (21:00)
              </h2>
              <p className="text-xs sm:text-sm text-[#2D4E5E] max-w-2xl leading-relaxed">
                Step off the dinghy feeling like a seasoned cruiser&mdash;read our playful field guide to unwritten anchorage etiquette, boat cards, and regional pours before you pack.
              </p>
            </div>
          </div>

          <Link
            href="/sundowners"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#09384E] bg-[#09384E] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] hover:bg-[#1B576E] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09384E] focus-visible:ring-offset-2"
          >
            <span>Explore Sundowners Guide</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* 4b. Crew-Gated Logistics Hub (Berth Allocator, Flight Tracker & Qualifications) */}
        <CrewLogisticsHub
          voyageId={activeVoyageInfo?.id ?? voyageParam ?? undefined}
          voyageTitle={activeVoyageInfo?.title}
          initialLegNumber={
            legParam && /^\d+$/.test(legParam)
              ? Math.max(1, Number.parseInt(legParam, 10))
              : 1
          }
        />

        {/* 5. Live Public Ship's Manifest */}
        <section id="live-manifest-section" className="scroll-mt-[calc(var(--nav-height)+24px)]">
          <LiveRosterBoard
            newEntry={latestEntry}
            initialPortFilter={initialPortSlug}
            refreshKey={rosterRefreshKey}
            voyageId={activeVoyageInfo?.id}
            voyageTitle={activeVoyageInfo?.title}
          />
        </section>

        {/* 6. Sunlit Vellum Bottom Reference Strip (Avoids Double-Navy Stacking Above Footer) */}
        <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start sm:items-center gap-3">
            <Anchor className="h-6 w-6 text-[#8C6B2C] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div className="text-sm text-[#2D4E5E]">
              <strong className="text-[#09384E]">Still picking your favorite milestone?</strong>{' '}
              <span>Compare all 12 ports, arrival festivals, and waterfront stays side by side.</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/ports"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-2 text-xs font-bold text-[#09384E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              <Calendar className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
              <span>Browse 12 Milestones</span>
            </Link>
            <Link
              href="/yacht"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#09384E] px-4 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09384E] focus-visible:ring-offset-2"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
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
