'use client';

import React, { Suspense, useState, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import RsvpForm from '@/components/join/RsvpForm';
import LiveRosterBoard from '@/components/join/LiveRosterBoard';
import { CanonicalPortSlug } from '@/types/ports';
import { CANONICAL_PORTS } from '@/data/ports';
import { RosterEntry } from '@/types/rsvp';
import {
  Compass,
  Sailboat,
  BedDouble,
  Shield,
  HelpCircle,
  Wifi,
  Luggage,
  Sparkles,
  ChevronDown,
  Waves,
  MapPin,
  Anchor,
  Clock,
  HeartHandshake,
} from 'lucide-react';

function JoinContent() {
  const searchParams = useSearchParams();
  const rawPortParam = searchParams.get('port');

  const initialPortSlug: CanonicalPortSlug | null = useMemo(() => {
    if (rawPortParam && CANONICAL_PORTS.some((p) => p.slug === rawPortParam)) {
      return rawPortParam as CanonicalPortSlug;
    }
    return null;
  }, [rawPortParam]);

  const preselectedPort = useMemo(() => {
    if (!initialPortSlug) return null;
    return CANONICAL_PORTS.find((p) => p.slug === initialPortSlug) || null;
  }, [initialPortSlug]);

  const [optimisticEntry, setOptimisticEntry] = useState<RosterEntry | null>(null);

  const handleRsvpSuccess = (entry: RosterEntry) => {
    setOptimisticEntry(entry);
    // Smooth scroll down to roster board so user sees their name appear live
    const rosterElement = document.getElementById('roster-section');
    if (rosterElement) {
      setTimeout(() => {
        rosterElement.scrollIntoView({ behavior: 'smooth' });
      }, 500);
    }
  };

  return (
    <div className="min-h-screen bg-[#081726] text-white">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#1e3a54] bg-gradient-to-b from-[#0b2239] via-[#081726] to-[#081726] pt-12 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.12),transparent_50%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(245,158,11,0.08),transparent_50%)] pointer-events-none" />

        <div className="relative mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Compass className="h-3.5 w-3.5 animate-spin-slow" />
              Expedition Berth Portal
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <Sailboat className="h-3.5 w-3.5" />
              Jeanneau Sun Odyssey 49
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Waves className="h-3.5 w-3.5" />
              9,350 NM • 12 Ports
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
            Claim Your Berth on <br />
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 bg-clip-text text-transparent">
              S/V Sur La Mer
            </span>
          </h1>

          <p className="mt-4 max-w-3xl text-base sm:text-lg text-slate-300 leading-relaxed">
            Move the Blue Dot with us from California to the Mediterranean. Join for an ocean
            passage watch rotation, meet the yacht for sunset cocktails in a tropical harbor, or
            celebrate in the Amalfi Coast.
          </p>

          {preselectedPort && (
            <div className="mt-6 inline-flex items-center gap-3 rounded-2xl border border-cyan-400/50 bg-cyan-950/40 p-3 sm:px-4 text-left shadow-lg">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Selected Leg Pre-Loaded
                </div>
                <div className="text-sm font-extrabold text-white">
                  Port #{preselectedPort.orderNumber}: {preselectedPort.name} ({preselectedPort.arrivalWindow})
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* STATEROOM & BERTH OVERVIEW */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 border-b border-[#1e3a54]/80 bg-[#06121f]">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                <BedDouble className="h-5 w-5 text-cyan-400" />
                Jeanneau 49 Accommodations &amp; Berth Architecture
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Configured in a spacious 3-cabin Owner Version with private master en-suite and twin aft guest cabins.
              </p>
            </div>
            <a
              href="/yacht"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300 underline"
            >
              Explore Interactive 3D Deck Plan &rarr;
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-cyan-500/30 bg-[#0b2239]/60 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-cyan-300 mb-1">
                <span>Forward Master Suite</span>
                <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px]">Owner</span>
              </div>
              <div className="text-sm font-bold text-white">Island Queen Berth</div>
              <p className="mt-1 text-xs text-slate-300">
                Full-beam stateroom, memory foam topper, desk, and dedicated en-suite head with private stall shower.
              </p>
              <div className="mt-3 text-[11px] font-semibold text-cyan-400">Capacity: 2 Adults</div>
            </div>

            <div className="rounded-xl border border-[#1e3a54] bg-[#0b2239]/60 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-1">
                <span>Port Aft Stateroom</span>
                <span className="rounded bg-emerald-500/20 text-emerald-300 px-2 py-0.5 text-[10px]">Guest / Crew</span>
              </div>
              <div className="text-sm font-bold text-white">Double Berth Cabin</div>
              <p className="mt-1 text-xs text-slate-300">
                Quiet offshore berth, hanging locker, leeboard attachments for heavy air, guest head access.
              </p>
              <div className="mt-3 text-[11px] font-semibold text-emerald-400">Capacity: 2 Adults</div>
            </div>

            <div className="rounded-xl border border-[#1e3a54] bg-[#0b2239]/60 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-1">
                <span>Starboard Aft Stateroom</span>
                <span className="rounded bg-emerald-500/20 text-emerald-300 px-2 py-0.5 text-[10px]">Guest / Crew</span>
              </div>
              <div className="text-sm font-bold text-white">Double Berth Cabin</div>
              <p className="mt-1 text-xs text-slate-300">
                Spacious double mattress, ocean breeze portlights, easy cockpit companionway access.
              </p>
              <div className="mt-3 text-[11px] font-semibold text-emerald-400">Capacity: 2 Adults</div>
            </div>

            <div className="rounded-xl border border-[#1e3a54] bg-[#0b2239]/60 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-1">
                <span>Saloon Centerline Berth</span>
                <span className="rounded bg-amber-500/20 text-amber-300 px-2 py-0.5 text-[10px]">Passage Watch</span>
              </div>
              <div className="text-sm font-bold text-white">Low-Motion Sea Berth</div>
              <p className="mt-1 text-xs text-slate-300">
                Deep U-shaped settee convertible to secure sea berth near pitch center, ideal during rough transits.
              </p>
              <div className="mt-3 text-[11px] font-semibold text-amber-400">Capacity: 1 Watchstander</div>
            </div>
          </div>
        </div>
      </section>

      {/* APPLICATION FORM & MANIFEST SECTION */}
      <section className="py-12 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-12">
          {/* Form */}
          <div id="rsvp-form">
            <RsvpForm initialPortSlug={initialPortSlug} onSuccess={handleRsvpSuccess} />
          </div>

          {/* Live Roster Board */}
          <div id="roster-section">
            <LiveRosterBoard
              newEntry={optimisticEntry}
              initialPortFilter={initialPortSlug}
            />
          </div>
        </div>
      </section>

      {/* FREQUENTLY ASKED QUESTIONS */}
      <section className="border-t border-[#1e3a54] bg-[#06121f] py-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="text-center mb-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300 uppercase tracking-wider">
              <HelpCircle className="h-3.5 w-3.5" />
              Voyager Guide
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-white">
              Crew &amp; Visitor Logistics FAQ
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Clear expectations for life aboard, safety standards, and shared adventure.
            </p>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-[#1e3a54] bg-[#081726] p-5">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Luggage className="h-4 w-4 text-cyan-400" />
                What is the luggage policy aboard S/V Sur La Mer?
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <strong>Strictly soft-sided duffel bags only.</strong> Hard-shell rolling suitcases
                cannot be stowed and damage teak varnish and fiberglass liners underway. Soft duffels
                fold flat into bilge and cabin stowage compartments once unpacked.
              </p>
            </div>

            <div className="rounded-xl border border-[#1e3a54] bg-[#081726] p-5">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Wifi className="h-4 w-4 text-cyan-400" />
                Is there internet connectivity offshore for remote work?
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                Yes. <em>S/V Sur La Mer</em> is equipped with a high-performance Starlink Gen 3
                maritime satellite terminal mounted on the aft arch, delivering 50–150 Mbps Wi-Fi
                across all ocean passages for work calls, weather GRIB files, and family check-ins.
              </p>
            </div>

            <div className="rounded-xl border border-[#1e3a54] bg-[#081726] p-5">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Clock className="h-4 w-4 text-cyan-400" />
                How do watch rotations work on offshore sail legs?
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                We operate a structured 4-on / 8-off or rolling 3-hour watch system depending on crew
                complement. Watchstanders monitor radar/AIS, trim sails, log hourly barometric
                pressure, and check bilges. Standby crew sleeps or assists with sail changes and meals.
              </p>
            </div>

            <div className="rounded-xl border border-[#1e3a54] bg-[#081726] p-5">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Anchor className="h-4 w-4 text-cyan-400" />
                Can I visit without sailing offshore?
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                Absolutely! Choose the <strong>Port Visit Guest</strong> option. You can book nearby
                harbor lodging (see our curated port guides) and join us for harbor dinners, calm
                coastal day trips, snorkeling, and exploring local islands.
              </p>
            </div>

            <div className="rounded-xl border border-[#1e3a54] bg-[#081726] p-5">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Shield className="h-4 w-4 text-cyan-400" />
                What safety equipment is provided?
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                The vessel is equipped to Category 0 Ocean specifications: 6-person ocean liferaft with
                EPIRB, Spinlock automatic inflatable PFDs with built-in harness, jacklines, MOB AIS
                beacons, satellite SOS, comprehensive offshore medical trauma kit, and redundant VHF/SSB.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#081726] text-slate-300">
          <div className="text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent mx-auto mb-4" />
            <p className="text-sm font-semibold tracking-wide">Loading Berth Application Portal...</p>
          </div>
        </div>
      }
    >
      <JoinContent />
    </Suspense>
  );
}
