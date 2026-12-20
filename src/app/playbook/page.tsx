'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PlaybookNav } from '@/components/playbook/PlaybookNav';
import { HurricaneMatrix } from '@/components/playbook/HurricaneMatrix';
import { CanalTimeline } from '@/components/playbook/CanalTimeline';
import { SchengenClock } from '@/components/playbook/SchengenClock';
import { PackingChecklist } from '@/components/playbook/PackingChecklist';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  Compass,
  Shield,
  LifeBuoy,
  Anchor,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  ChevronRight,
  Waves,
  Radio,
  Clock,
  CheckCircle2,
} from 'lucide-react';

export default function PlaybooksPage() {
  const [activeTab, setActiveTab] = useState<string>('hurricane-avoidance');

  const activePlaybook = BLUEWATER_PLAYBOOKS.find(p => p.id === activeTab) || BLUEWATER_PLAYBOOKS[0];

  return (
    <div className="min-h-screen bg-[#081726] text-slate-100 pb-20">
      {/* Header & Hero */}
      <section className="relative overflow-hidden border-b border-[#182b3d] bg-gradient-to-b from-[#0b2239] to-[#081726] py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-widest mb-3">
            <Compass className="w-4 h-4 text-cyan-400" />
            <span>Offshore Seamanship Protocols & Tactical Guides</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight">
            Bluewater Expedition Playbooks
          </h1>
          <p className="text-lg sm:text-xl text-cyan-300 font-medium mt-2">
            5 Essential Field Manuals for S/V Sur La Mer's 9,350 NM Trans-Oceanic Voyage
          </p>
          <p className="text-slate-300 text-sm sm:text-base max-w-3xl mt-3 leading-relaxed">
            From threading the seasonal hurricane valley to navigating Panama Canal locks, adhering to the 20-meter orca contour in Iberia, tracking the 90-day European Schengen visa clock, and onboarding first-time guest sailors.
          </p>

          {/* Quick CTA button */}
          <div className="flex items-center gap-4 mt-6">
            <Link
              href="/join"
              className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#081726] font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-cyan-500/20 flex items-center gap-2"
            >
              <span>Join As Crew / Guest</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/yacht"
              className="px-5 py-2.5 rounded-xl bg-[#0e2a47] hover:bg-[#18395e] border border-[#1e3a54] text-white font-semibold text-xs transition-all flex items-center gap-1.5"
            >
              <span>Inspect Jeanneau 49 Specs</span>
              <ChevronRight className="w-3.5 h-3.5 text-cyan-400" />
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Navigation Tab Bar */}
        <div className="mb-8">
          <PlaybookNav activeId={activeTab} onSelect={setActiveTab} />
        </div>

        {/* Tab 1: Hurricane Matrix */}
        {activeTab === 'hurricane-avoidance' && (
          <div className="animate-in fade-in duration-300">
            <HurricaneMatrix />
          </div>
        )}

        {/* Tab 2: Panama Canal */}
        {activeTab === 'panama-canal' && (
          <div className="animate-in fade-in duration-300">
            <CanalTimeline />
          </div>
        )}

        {/* Tab 3: Iberian Orca Advisory & Gibraltar Tactics */}
        {activeTab === 'iberian-orca' && (
          <div className="animate-in fade-in duration-300 space-y-8">
            {/* Hero Overview */}
            <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
              <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-2">
                <Waves className="w-4 h-4 text-cyan-400" />
                <span>Marine Wildlife & Strait Pilotage</span>
              </div>
              <h2 className="text-2xl lg:text-3xl font-extrabold text-white">
                Iberian Orca Advisory & Gibraltar Strait Tactics
              </h2>
              <p className="text-slate-300 text-sm lg:text-base mt-2 leading-relaxed max-w-4xl">
                {activePlaybook.summary}
              </p>

              {/* Protocol Badges */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#1e3a54]">
                <div className="bg-[#081726] p-4 rounded-xl border border-[#182b3d]">
                  <div className="text-xs text-slate-400 uppercase font-semibold">Primary Navigation Rule</div>
                  <div className="text-lg font-bold text-emerald-400 mt-1">&lt; 20m Depth Contour</div>
                  <div className="text-xs text-slate-400 mt-1">Interactions statistically near zero in shallow water</div>
                </div>

                <div className="bg-[#081726] p-4 rounded-xl border border-[#182b3d]">
                  <div className="text-xs text-slate-400 uppercase font-semibold">Immediate Helm Action</div>
                  <div className="text-lg font-bold text-amber-400 mt-1">Helm Loose / Autopilot Off</div>
                  <div className="text-xs text-slate-400 mt-1">Drop sails, silence sonar, stay calm in cockpit</div>
                </div>

                <div className="bg-[#081726] p-4 rounded-xl border border-[#182b3d]">
                  <div className="text-xs text-slate-400 uppercase font-semibold">Strait of Gibraltar Timing</div>
                  <div className="text-lg font-bold text-cyan-400 mt-1">Incoming Flood Tide</div>
                  <div className="text-xs text-cyan-400 mt-1">+2.5 to +3.5 kts speed boost eastward</div>
                </div>
              </div>
            </div>

            {/* 7-Step Interaction Action Protocol */}
            <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
              <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Shield className="w-5 h-5 text-amber-400" />
                <span>GTOA Interaction Response Protocol (7 Sequential Steps)</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { step: '1', title: 'Disengage Autopilot', desc: 'Immediately hit STANDBY to avoid stress fractures on the autopilot linear drive arm.' },
                  { step: '2', title: 'Leave Helm Free', desc: 'Let the twin carbon wheels swing freely without hand resistance to minimize rudder torque.' },
                  { step: '3', title: 'Drop / Furl All Sails', desc: 'Douse the genoa and dump main halyard to stop forward vessel movement through water.' },
                  { step: '4', title: 'Silence Depth Sounder', desc: 'Turn off active ultrasonic pinging from the transducer which may attract cetaceans.' },
                  { step: '5', title: 'Keep Low in Cockpit', desc: 'Maintain crew safety away from high coamings or swim platform until pod moves on.' },
                  { step: '6', title: 'Document & Video', desc: 'Photograph dorsal fin markings for GTOA scientific identification catalog.' },
                  { step: '7', title: 'Contact Tarifa Traffic', desc: 'Hail maritime safety on VHF Channel 10 or 16 reporting position and interaction duration.' },
                  { step: '8', title: 'Inspect Emergency Tiller', desc: 'Verify backup stainless tiller in lazarette before resuming coastal passage.' },
                ].map((item) => (
                  <div key={item.step} className="bg-[#081726] p-4 rounded-xl border border-[#182b3d]">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-6 h-6 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800 text-xs font-bold flex items-center justify-center">
                        {item.step}
                      </span>
                      <h4 className="text-xs font-bold text-white">{item.title}</h4>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Strait of Gibraltar Pilotage & Tidal Gate */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
                <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-cyan-400" />
                  <span>Strait of Gibraltar Tidal Gate Navigation</span>
                </h3>
                <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                  <p>
                    The Strait is a narrow marine gorge separating Europe and Africa (only 7.7 NM wide at its narrowest point). Water constantly rushes from the Atlantic into the Mediterranean at 1.5–2.5 kts to replace evaporated Mediterranean seawater.
                  </p>
                  <div className="bg-[#081726] p-3 rounded-lg border border-[#1e3a54]">
                    <strong className="text-white block mb-1">Timing the Inflow:</strong>
                    Depart Tarifa on the incoming flood tide (high water Tarifa). The combined Atlantic current and tidal flood creates a powerful +3.5 knot escalator straight through into Gibraltar Bay.
                  </div>
                  <div className="bg-[#081726] p-3 rounded-lg border border-[#1e3a54]">
                    <strong className="text-amber-400 block mb-1">Beware the "Levante" Gale:</strong>
                    When a strong easterly Levante blows at 30+ kts against the incoming 2.5-kt Atlantic current, steep, treacherous standing waves build. Never fight a Levante; wait in Sagres or Lagos for a westerly Poniente.
                  </div>
                </div>
              </div>

              <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
                <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <Radio className="w-5 h-5 text-indigo-400" />
                  <span>Traffic Separation Scheme (TSS) Discipline</span>
                </h3>
                <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                  <p>
                    With over 100,000 commercial merchant vessels passing annually, the Strait is governed by an internationally enforced Traffic Separation Scheme (TSS).
                  </p>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2 bg-[#081726] p-2.5 rounded-lg border border-[#182b3d]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span><strong>COLREGS Rule 10:</strong> Sailing yachts must cross traffic separation lanes strictly at right angles (90 degrees to traffic flow).</span>
                    </li>
                    <li className="flex items-start gap-2 bg-[#081726] p-2.5 rounded-lg border border-[#182b3d]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span><strong>Dual Radar / AIS Guard Zones:</strong> S/V Sur La Mer runs continuous Doppler radar guard zones with AIS alarms set for 1.5 NM closest point of approach (CPA).</span>
                    </li>
                    <li className="flex items-start gap-2 bg-[#081726] p-2.5 rounded-lg border border-[#182b3d]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span><strong>Tarifa Traffic Watch:</strong> Continuous radio watch maintained on VHF 10 throughout the entire passage.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Schengen Clock */}
        {activeTab === 'customs-schengen' && (
          <div className="animate-in fade-in duration-300">
            <SchengenClock />
          </div>
        )}

        {/* Tab 5: Family & Guest Guide */}
        {activeTab === 'family-guest-guide' && (
          <div className="animate-in fade-in duration-300">
            <PackingChecklist />
          </div>
        )}

        {/* Bottom Call to Action */}
        <section className="mt-16 bg-gradient-to-r from-[#0b2239] via-[#0f3459] to-[#0b2239] border border-cyan-500/40 rounded-3xl p-8 lg:p-12 shadow-2xl relative overflow-hidden">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-widest mb-3">
              <Sparkles className="w-4 h-4" />
              <span>Sign Up to Move the Blue Dot</span>
            </div>
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              Ready to Join the Crew Aboard S/V Sur La Mer?
            </h2>
            <p className="text-slate-300 text-sm sm:text-base mt-2 leading-relaxed">
              RSVP for an ocean leg, join us in harbor for sunset sails, or meet the boat in paradise. Berths and cabin allocations are limited for safety and comfort.
            </p>

            <div className="flex flex-wrap items-center gap-4 mt-6">
              <Link
                href="/join"
                className="px-6 py-3.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#081726] font-bold text-sm tracking-wide transition-all shadow-xl shadow-cyan-500/25 flex items-center gap-2"
              >
                <span>Reserve Your Berth Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/yacht"
                className="px-6 py-3.5 rounded-xl bg-[#0e2a47] hover:bg-[#18395e] border border-[#1e3a54] text-white font-semibold text-sm transition-all flex items-center gap-2"
              >
                <span>Tour the Jeanneau 49 Deck</span>
                <ChevronRight className="w-4 h-4 text-cyan-400" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
