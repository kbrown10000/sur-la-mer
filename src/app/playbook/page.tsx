'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PlaybookNav } from '@/components/playbook/PlaybookNav';
import { HurricaneMatrix } from '@/components/playbook/HurricaneMatrix';
import { CanalTimeline } from '@/components/playbook/CanalTimeline';
import { SchengenClock } from '@/components/playbook/SchengenClock';
import { PackingChecklist } from '@/components/playbook/PackingChecklist';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  Shield,
  ArrowRight,
  ChevronRight,
  Radio,
  Clock,
  CheckCircle2,
} from 'lucide-react';

function PlaybooksContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  const getValidTab = (tab: string | null): string => {
    if (tab && BLUEWATER_PLAYBOOKS.some((p) => p.id === tab)) {
      return tab;
    }
    return 'hurricane-avoidance';
  };

  const [activeTab, setActiveTab] = useState<string>(() => getValidTab(tabParam));

  useEffect(() => {
    if (tabParam && BLUEWATER_PLAYBOOKS.some((p) => p.id === tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const activePlaybook =
    BLUEWATER_PLAYBOOKS.find((p) => p.id === activeTab) || BLUEWATER_PLAYBOOKS[0];

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tabId);
      window.history.replaceState(null, '', url.pathname + url.search);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-20">
      {/* Sunlit Hydrographic Pilot-Book Header */}
      <section className="relative overflow-hidden border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-5 lg:py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C] mb-1.5">
                OFFSHORE SEAMANSHIP PROTOCOLS &amp; PILOT MANUALS
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl tracking-[0.04em] text-[#09384E] leading-[0.95] uppercase">
                BLUEWATER PLAYBOOKS
              </h1>
              <p className="text-base sm:text-lg text-[#1B576E] font-semibold mt-1.5">
                5 Tactical Field Manuals for S/V Sur La Mer&apos;s 9,350 NM Ocean Crossing
              </p>
              <p className="text-[#2D4E5E] text-sm sm:text-base max-w-3xl mt-2 leading-relaxed">
                Threading the seasonal hurricane valley, choreographing the Panama Canal locks, respecting the 20-meter Iberian orca contour, managing the European 90-day Schengen clock, and packing right for your first ocean leg.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/join"
                className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.14em] transition-colors shadow-sm inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <span>Join As Crew / Guest</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/yacht"
                className="min-h-[42px] px-4 py-2.5 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <span>Jeanneau 49 Specs</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#1B576E]" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Horizontal / Grid Playbook Switcher */}
        <div className="mb-5">
          <PlaybookNav activeId={activeTab} onSelect={handleSelectTab} />
        </div>

        {/* Tab 1: Hurricane Matrix */}
        {activeTab === 'hurricane-avoidance' && <HurricaneMatrix />}

        {/* Tab 2: Panama Canal */}
        {activeTab === 'panama-canal' && <CanalTimeline />}

        {/* Tab 3: Iberian Orca Advisory & Gibraltar Tactics */}
        {activeTab === 'iberian-orca' && (
          <div className="space-y-8">
            <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
                MARINE WILDLIFE &amp; STRAIT PILOTAGE
              </p>
              <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
                IBERIAN ORCA ADVISORY &amp; GIBRALTAR TACTICS
              </h2>
              <p className="text-[#2D4E5E] text-sm lg:text-base mt-2.5 leading-relaxed max-w-4xl">
                {activePlaybook.summary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#D4D7C5]">
                <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
                  <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
                    Primary Navigation Rule
                  </div>
                  <div className="font-display text-2xl text-[#1B7A5E] mt-1 tracking-[0.03em]">
                    &lt; 20M DEPTH CONTOUR
                  </div>
                  <div className="text-xs text-[#2D4E5E] mt-1">
                    Interactions statistically near zero inside shallow coastal waters
                  </div>
                </div>

                <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
                  <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
                    Immediate Helm Action
                  </div>
                  <div className="font-display text-2xl text-[#8C6B2C] mt-1 tracking-[0.03em]">
                    HELM LOOSE · AUTOPILOT OFF
                  </div>
                  <div className="text-xs text-[#2D4E5E] mt-1">
                    Drop sails, silence sonar pinging, stay low and calm in cockpit
                  </div>
                </div>

                <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
                  <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
                    Strait of Gibraltar Timing
                  </div>
                  <div className="font-display text-2xl text-[#1B576E] mt-1 tracking-[0.03em]">
                    INCOMING FLOOD TIDE
                  </div>
                  <div className="text-xs text-[#2D4E5E] mt-1">
                    +2.5 to +3.5 kts eastward inflow boost into the Med
                  </div>
                </div>
              </div>
            </div>

            {/* 8-Step Interaction Protocol */}
            <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
              <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-4 flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#8C6B2C]" />
                <span>GTOA Interaction Response Protocol</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  {
                    step: '01',
                    title: 'Disengage Autopilot',
                    desc: 'Hit STANDBY immediately to prevent stress loads on the linear drive ram.',
                  },
                  {
                    step: '02',
                    title: 'Leave Helm Free',
                    desc: 'Let twin wheels swing freely without hand resistance to reduce rudder torque.',
                  },
                  {
                    step: '03',
                    title: 'Drop / Furl All Sails',
                    desc: 'Roll the genoa and douse the main to halt forward momentum through the water.',
                  },
                  {
                    step: '04',
                    title: 'Silence Depth Sounder',
                    desc: 'Switch off ultrasonic transducer pings that can attract curious juveniles.',
                  },
                  {
                    step: '05',
                    title: 'Keep Low in Cockpit',
                    desc: 'Stay seated inside the cockpit well away from transom and coamings.',
                  },
                  {
                    step: '06',
                    title: 'Document & Video',
                    desc: 'Capture dorsal fin markings from safe cover for the GTOA sighting catalog.',
                  },
                  {
                    step: '07',
                    title: 'Hail Tarifa Traffic',
                    desc: 'Report coordinates and interaction duration on VHF Channel 10 or 16.',
                  },
                  {
                    step: '08',
                    title: 'Verify Steering Gear',
                    desc: 'Inspect rudder quadrant and backup stainless tiller before resuming passage.',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="bg-[#F2F4E7] p-4 rounded-xl border border-[#D4D7C5]"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-mono w-7 h-7 rounded-full bg-[#09384E] text-[#C39F58] text-xs font-bold flex items-center justify-center shrink-0">
                        {item.step}
                      </span>
                      <h4 className="text-xs font-bold text-[#09384E]">{item.title}</h4>
                    </div>
                    <p className="text-xs text-[#2D4E5E] leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Gibraltar Tidal Gate & TSS Discipline */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
                <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-3 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#1B576E]" />
                  <span>Gibraltar Tidal Gate Navigation</span>
                </h3>
                <div className="space-y-3 text-xs text-[#2D4E5E] leading-relaxed">
                  <p>
                    Only 7.7 NM wide at its narrowest throat, the Strait funnels Atlantic surface water eastward at 1.5–2.5 kts continuously to replenish Mediterranean evaporation.
                  </p>
                  <div className="bg-[#E3F0F0] p-3.5 rounded-xl border border-[#CBE3E6]">
                    <strong className="text-[#09384E] block mb-1">Timing the Inflow:</strong>
                    Depart Tarifa on the incoming flood tide (high water Tarifa). Combined Atlantic inflow and tidal flood deliver a +3.5 knot escalator straight into Gibraltar Bay.
                  </div>
                  <div className="bg-[#D84F29]/10 p-3.5 rounded-xl border border-[#D84F29]/30">
                    <strong className="text-[#BD3F1D] block mb-1">
                      Respect the &ldquo;Levante&rdquo; Gale:
                    </strong>
                    When a 30+ kt easterly Levante opposes the incoming 2.5-kt current, steep standing waves stack across the strait. Wait comfortably in Lagos or Barbate for a westerly Poniente window.
                  </div>
                </div>
              </div>

              <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
                <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-3 flex items-center gap-2">
                  <Radio className="w-5 h-5 text-[#1B576E]" />
                  <span>Traffic Separation Scheme (TSS)</span>
                </h3>
                <div className="space-y-3 text-xs text-[#2D4E5E] leading-relaxed">
                  <p>
                    Over 100,000 commercial ships transit annually through this internationally enforced shipping highway.
                  </p>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2.5 bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
                      <CheckCircle2 className="w-4 h-4 text-[#1B7A5E] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#09384E]">COLREGS Rule 10:</strong> Cross shipping lanes strictly at a 90° heading relative to traffic flow.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5 bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
                      <CheckCircle2 className="w-4 h-4 text-[#1B7A5E] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#09384E]">Dual Radar &amp; AIS Guard Zones:</strong> Continuous Doppler radar with AIS CPA alarms locked at 1.5 NM.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5 bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
                      <CheckCircle2 className="w-4 h-4 text-[#1B7A5E] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#09384E]">Tarifa Traffic Watch:</strong> Active VHF Ch 10 bridge watch maintained from Cape Trafalgar to Europa Point.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Schengen Clock */}
        {activeTab === 'customs-schengen' && <SchengenClock />}

        {/* Tab 5: Family & Guest Packing Guide */}
        {activeTab === 'family-guest-guide' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#062535] shadow-sm">
                <img
                  src="/images/vessel/dinghy-beach-cove.jpg"
                  alt="Inflatable dinghy on an empty sandy cove with S/V Sur La Mer anchored in the bay"
                  style={{ objectPosition: '50% 56%' }}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#062535]/90 via-[#062535]/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                    DINGHY ASHORE · ZERO CROWDS
                  </div>
                  <div className="font-display text-2xl tracking-[0.04em] text-[#FAFBF4] leading-tight">
                    PRIVATE COVE BEACH LANDINGS
                  </div>
                </div>
              </div>
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#062535] shadow-sm">
                <img
                  src="/images/vessel/turquoise-cove-bluff.jpg"
                  alt="S/V Sur La Mer anchored in turquoise water over emerald kelp viewed from an island bluff"
                  style={{ objectPosition: '50% 42%' }}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#062535]/90 via-[#062535]/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                    WHAT YOU&apos;RE PACKING FOR
                  </div>
                  <div className="font-display text-2xl tracking-[0.04em] text-[#FAFBF4] leading-tight">
                    TURQUOISE COVES &amp; ISLAND TRAILS
                  </div>
                </div>
              </div>
            </div>
            <PackingChecklist />
          </div>
        )}

        {/* Sunlit Vellum Closing CTA */}
        <section className="mt-14 bg-[#FAFBF4] text-[#09384E] border border-[#C8B484] rounded-2xl overflow-hidden shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-center">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C] mb-2">
                CREW &amp; GUEST SIGN-UPS OPEN
              </p>
              <h2 className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
                READY TO MOVE THE BLUE DOT?
              </h2>
              <p className="text-[#2D4E5E] text-sm sm:text-base mt-3 leading-relaxed max-w-2xl">
                RSVP for an offshore passage watch under spinnaker, line-handle through the Panama Canal, or fly in for harborfront evenings across 12 iconic milestones with Jeff Burton &amp; Kevin Brown.
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-7">
                <Link
                  href="/join"
                  className="min-h-[44px] px-6 py-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.14em] transition-colors shadow-sm flex items-center gap-2"
                >
                  <span>Reserve Your Berth Now</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/yacht"
                  className="min-h-[44px] px-6 py-3 rounded-full bg-[#F2F4E7] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] transition-colors flex items-center gap-2"
                >
                  <span>Tour the Jeanneau 49 Deck</span>
                  <ChevronRight className="w-4 h-4 text-[#1B576E]" />
                </Link>
              </div>
            </div>

            <div className="relative lg:col-span-5 min-h-[240px] lg:min-h-full bg-[#062535] border-t lg:border-t-0 lg:border-l border-[#D4D7C5]">
              <img
                src="/images/vessel/spinnaker-sleigh-ride.jpg"
                alt="S/V Sur La Mer flying her blue-and-white asymmetrical cruising spinnaker underway"
                loading="lazy"
                style={{ objectPosition: '50% 42%' }}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#062535]/85 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
                S/V SUR LA MER &middot; FULL PRESS UNDER SPINNAKER
              </div>
            </div>
          </div>
        </section>

        {/* Cross-Link to New Multi-Destination Corridor Playbooks */}
        <section className="mt-8 rounded-2xl border border-[#C39F58]/80 bg-[#09384E] p-6 sm:p-8 text-[#FAFBF4] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              EXPANDED ROUTE &amp; CANAL FIELD MANUALS
            </p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl tracking-[0.04em] uppercase leading-none">
              SEAWAY, ERIE–OSWEGO &amp; GIBRALTAR LAYOVER PLAYBOOKS
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#CBE3E6] leading-relaxed">
              Explore the 7-lock St. Lawrence Seaway (MLO) chamber elevation profile, the 30-lock Erie–Oswego mast-down unstepping playbook, and the westbound Gibraltar trade-wind winter layover strategy inside the Route Modeler Studio.
            </p>
          </div>
          <Link
            href="/voyages"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E]"
          >
            <span>Open Route Modeler</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}

export default function PlaybooksPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F2F4E7]" />}>
      <PlaybooksContent />
    </Suspense>
  );
}
