import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { JEANNEAU_49_SPECS } from '@/data/yacht-specs';
import { DeckPlanSVG } from '@/components/yacht/DeckPlanSVG';
import { PolarChartSVG } from '@/components/yacht/PolarChartSVG';
import { SystemsChecklist } from '@/components/yacht/SystemsChecklist';
import { ProvisioningCalculator } from '@/components/yacht/ProvisioningCalculator';
import {
  Compass,
  Anchor,
  Wind,
  ShieldCheck,
  Zap,
  Users,
  ChevronRight,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Yacht Command Deck | S/V Sur La Mer (Jeanneau Sun Odyssey 49)',
  description:
    'Vessel specifications, 3-cabin architectural deck cutaway, VPP polar target speed diagrams, systems checklist, and provisioning calculator for S/V Sur La Mer.',
};

export default function YachtCommandDeckPage() {
  return (
    <div className="min-h-screen bg-[#081726] text-slate-100 pb-20">
      {/* Vessel Header & Master Hero */}
      <section className="relative overflow-hidden border-b border-[#182b3d] bg-gradient-to-b from-[#0b2239] to-[#081726] py-16 lg:py-24">
        {/* Subtle background glow */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-widest mb-3">
            <Anchor className="w-4 h-4 text-cyan-400" />
            <span>Trans-Oceanic Expedition Flagship</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight">
            S/V Sur La Mer
          </h1>
          <p className="text-xl sm:text-2xl text-cyan-300 font-medium mt-2">
            Jeanneau Sun Odyssey 49 — Philippe Briand Naval Architecture
          </p>
          <p className="text-slate-300 text-sm sm:text-base max-w-3xl mt-4 leading-relaxed">
            Engineered for fast, stable ocean passages from Santa Barbara to the Amalfi Coast. A 3-cabin Owner Version performance cruiser equipped with 800W solar, 600Ah lithium bank, Rainman reverse osmosis watermaker, and Starlink maritime satellite internet.
          </p>

          {/* Quick Specifications Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-8">
            <div className="bg-[#0b2239]/80 border border-[#1e3a54] p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Length Overall</span>
              <span className="text-lg font-bold text-white mt-0.5 block">{JEANNEAU_49_SPECS.loaFeet}</span>
              <span className="text-[10px] text-cyan-400 font-mono">{JEANNEAU_49_SPECS.loaMeters} m LOA</span>
            </div>

            <div className="bg-[#0b2239]/80 border border-[#1e3a54] p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Beam & Draft</span>
              <span className="text-lg font-bold text-white mt-0.5 block">{JEANNEAU_49_SPECS.beamFeet}</span>
              <span className="text-[10px] text-cyan-400 font-mono">Draft: {JEANNEAU_49_SPECS.draftFeet.split(' ')[0]} (Deep Fin)</span>
            </div>

            <div className="bg-[#0b2239]/80 border border-[#1e3a54] p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Working Sail Area</span>
              <span className="text-lg font-bold text-white mt-0.5 block">{JEANNEAU_49_SPECS.sailAreaTotalSqFt} sq ft</span>
              <span className="text-[10px] text-cyan-400 font-mono">{JEANNEAU_49_SPECS.sailAreaTotalSqM} m² (Briand Rig)</span>
            </div>

            <div className="bg-[#0b2239]/80 border border-[#1e3a54] p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Auxiliary Diesel</span>
              <span className="text-lg font-bold text-white mt-0.5 block">Yanmar 75 HP</span>
              <span className="text-[10px] text-amber-400 font-mono">360 L Fuel (515 NM)</span>
            </div>

            <div className="bg-[#0b2239]/80 border border-[#1e3a54] p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Fresh Water Autonomy</span>
              <span className="text-lg font-bold text-white mt-0.5 block">700 Liters</span>
              <span className="text-[10px] text-emerald-400 font-mono">+ 60 L/hr Watermaker</span>
            </div>

            <div className="bg-[#0b2239]/80 border border-[#1e3a54] p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Energy System</span>
              <span className="text-lg font-bold text-white mt-0.5 block">800W Solar</span>
              <span className="text-[10px] text-yellow-400 font-mono">600Ah LiFePO4 Bank</span>
            </div>
          </div>

          {/* Quick Jump Links */}
          <div className="flex flex-wrap items-center gap-3 mt-8">
            <a
              href="#deck-plan"
              className="px-4 py-2 rounded-xl bg-[#0e2a47] hover:bg-[#18395e] border border-[#1e3a54] text-xs font-semibold text-cyan-300 transition-all flex items-center gap-1.5"
            >
              <span>Deck Architecture</span>
              <ChevronRight className="w-3.5 h-3.5 text-cyan-400" />
            </a>
            <a
              href="#polar-speeds"
              className="px-4 py-2 rounded-xl bg-[#0e2a47] hover:bg-[#18395e] border border-[#1e3a54] text-xs font-semibold text-cyan-300 transition-all flex items-center gap-1.5"
            >
              <span>VPP Polar Speeds</span>
              <ChevronRight className="w-3.5 h-3.5 text-cyan-400" />
            </a>
            <a
              href="#systems-checklist"
              className="px-4 py-2 rounded-xl bg-[#0e2a47] hover:bg-[#18395e] border border-[#1e3a54] text-xs font-semibold text-cyan-300 transition-all flex items-center gap-1.5"
            >
              <span>Systems & Spares</span>
              <ChevronRight className="w-3.5 h-3.5 text-cyan-400" />
            </a>
            <a
              href="#provisioning-calc"
              className="px-4 py-2 rounded-xl bg-[#0e2a47] hover:bg-[#18395e] border border-[#1e3a54] text-xs font-semibold text-cyan-300 transition-all flex items-center gap-1.5"
            >
              <span>Provisioning Calculator</span>
              <ChevronRight className="w-3.5 h-3.5 text-cyan-400" />
            </a>
            <Link
              href="/join"
              className="ml-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-600 hover:from-cyan-400 hover:to-sky-500 text-[#081726] font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-cyan-500/20 flex items-center gap-2"
            >
              <span>Join As Crew</span>
              <ArrowRight className="w-4 h-4 text-[#081726]" />
            </Link>
          </div>
        </div>
      </section>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
        {/* Section 1: Architectural Deck Plan */}
        <section id="deck-plan" className="scroll-mt-8">
          <DeckPlanSVG />
        </section>

        {/* Section 2: VPP Polar Target Speeds */}
        <section id="polar-speeds" className="scroll-mt-8">
          <PolarChartSVG />
        </section>

        {/* Section 3: Bluewater Systems Checklist */}
        <section id="systems-checklist" className="scroll-mt-8">
          <SystemsChecklist />
        </section>

        {/* Section 4: Provisioning & Watch-Bill Calculator */}
        <section id="provisioning-calc" className="scroll-mt-8">
          <ProvisioningCalculator />
        </section>

        {/* High-Conversion "Book a Berth" CTA Banner */}
        <section className="bg-gradient-to-r from-[#0b2239] via-[#0f3459] to-[#0b2239] border border-cyan-500/40 rounded-3xl p-8 lg:p-12 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 -mt-12 -mr-12 w-64 h-64 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="max-w-3xl relative z-10">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-widest mb-3">
              <Sparkles className="w-4 h-4" />
              <span>Casting Off Lines Late October 2027</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Ready to Step Aboard S/V Sur La Mer?
            </h2>
            <p className="text-slate-300 text-base mt-3 leading-relaxed">
              Whether you want to take the helm on an ocean leg, experience the Panama Canal lock ascent, or rendezvous in the Italian sun at Capri, there are a limited number of berths available across the 12 canonical stops.
            </p>

            <div className="flex flex-wrap items-center gap-4 mt-8">
              <Link
                href="/join"
                className="px-6 py-3.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#081726] font-bold text-sm tracking-wide transition-all shadow-xl shadow-cyan-500/25 flex items-center gap-2"
              >
                <span>Reserve Your Berth & Cabin</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/playbook"
                className="px-6 py-3.5 rounded-xl bg-[#0e2a47] hover:bg-[#18395e] border border-[#1e3a54] text-white font-semibold text-sm transition-all flex items-center gap-2"
              >
                <span>Review Bluewater Playbooks</span>
                <ChevronRight className="w-4 h-4 text-cyan-400" />
              </Link>
              <Link
                href="/ports"
                className="px-6 py-3.5 rounded-xl bg-[#081726] hover:bg-[#0e2a47] border border-[#1e3a54] text-slate-300 hover:text-white font-semibold text-sm transition-all"
              >
                Explore 12 Ports
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
