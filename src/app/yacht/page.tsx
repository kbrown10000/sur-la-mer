import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { JEANNEAU_49_SPECS } from '@/data/yacht-specs';
import { DeckPlanSVG } from '@/components/yacht/DeckPlanSVG';
import { PolarChartSVG } from '@/components/yacht/PolarChartSVG';
import { SystemsChecklist } from '@/components/yacht/SystemsChecklist';
import { ProvisioningCalculator } from '@/components/yacht/ProvisioningCalculator';
import VesselPhotoGallery from '@/components/vessel/VesselPhotoGallery';
import { buildSocialMetadata } from '@/lib/social-metadata';
import {
  ChevronRight,
  ArrowRight,
  Compass,
} from 'lucide-react';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Yacht Command Deck | S/V Sur La Mer (Jeanneau Sun Odyssey 49)',
  ogTitle: 'S/V Sur La Mer — Jeanneau 49 Deck',
  description:
    'Vessel specifications, 3-cabin architectural deck cutaway, VPP polar target speed diagrams, systems checklist, and provisioning calculator for S/V Sur La Mer.',
  ogDescription:
    '3-cabin deck cutaway, VPP polar curves, offshore systems checklist & provisioning math aboard our 49ft flagship.',
  path: '/yacht',
  imagePath: '/og/yacht.jpg',
  imageAlt: 'S/V Sur La Mer — Jeanneau Sun Odyssey 49 Command Deck',
});

export default function YachtCommandDeckPage() {
  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-20">
      {/* Vessel Header & Sunlit Naval Blueprint Hero */}
      <section className="relative overflow-hidden border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C] mb-2">
                FLAGSHIP DOSSIER · PHILIPPE BRIAND NAVAL ARCHITECTURE
              </p>
              <h1 className="font-serif font-bold text-5xl sm:text-6xl lg:text-7xl tracking-[0.02em] text-[#09384E] leading-[0.95] uppercase">
                S/V SUR LA MER
              </h1>
              <p className="text-lg sm:text-xl text-[#1B576E] font-semibold mt-2">
                Jeanneau Sun Odyssey 49 — 3-Cabin Bluewater Owner Version
              </p>
              <p className="text-[#2D4E5E] text-sm sm:text-base max-w-3xl mt-3 leading-relaxed">
                Deep pelagic-navy hull, gold cove stripe, and bluewater-outfitted for fast, comfortable ocean passages from Santa Barbara to the Amalfi Coast: 800W solar array, 600Ah LiFePO4 house bank, stainless stern davits with West Marine tender, Rainman reverse-osmosis watermaker, dual autopilots, and Starlink Maritime broadband from harbor to mid-ocean.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/join"
                className="px-6 py-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.14em] transition-colors shadow-sm flex items-center gap-2"
              >
                <span>Claim a Cabin or Berth</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/ports"
                className="px-5 py-3 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] transition-colors flex items-center gap-1.5"
              >
                <Compass className="w-4 h-4 text-[#1B576E]" />
                <span>12 Milestones</span>
              </Link>
            </div>
          </div>

          {/* Brass Latitude Rule */}
          <div className="brass-latitude-ruler my-8" />

          {/* Quick Specifications Ledger Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-[#FAFBF4] border border-[#D4D7C5] p-4 rounded-xl shadow-sm">
              <span className="font-mono text-[10px] text-[#53717F] uppercase tracking-wider font-semibold block">
                Length Overall
              </span>
              <span className="font-display text-2xl tracking-[0.04em] text-[#09384E] mt-1 block tabular-nums">
                {JEANNEAU_49_SPECS.loaFeet}
              </span>
              <span className="font-mono text-[11px] text-[#1B576E]">{JEANNEAU_49_SPECS.loaMeters} m LOA</span>
            </div>

            <div className="bg-[#FAFBF4] border border-[#D4D7C5] p-4 rounded-xl shadow-sm">
              <span className="font-mono text-[10px] text-[#53717F] uppercase tracking-wider font-semibold block">
                Beam & Draft
              </span>
              <span className="font-display text-2xl tracking-[0.04em] text-[#09384E] mt-1 block tabular-nums">
                {JEANNEAU_49_SPECS.beamFeet}
              </span>
              <span className="font-mono text-[11px] text-[#1B576E]">
                Draft: {JEANNEAU_49_SPECS.draftFeet.split(' ')[0]} Fin
              </span>
            </div>

            <div className="bg-[#FAFBF4] border border-[#D4D7C5] p-4 rounded-xl shadow-sm">
              <span className="font-mono text-[10px] text-[#53717F] uppercase tracking-wider font-semibold block">
                Working Sail Area
              </span>
              <span className="font-display text-2xl tracking-[0.04em] text-[#09384E] mt-1 block tabular-nums">
                {JEANNEAU_49_SPECS.sailAreaTotalSqFt} SQ FT
              </span>
              <span className="font-mono text-[11px] text-[#1B576E]">
                {JEANNEAU_49_SPECS.sailAreaTotalSqM} m² Briand Rig
              </span>
            </div>

            <div className="bg-[#FAFBF4] border border-[#D4D7C5] p-4 rounded-xl shadow-sm">
              <span className="font-mono text-[10px] text-[#53717F] uppercase tracking-wider font-semibold block">
                Auxiliary Diesel
              </span>
              <span className="font-display text-2xl tracking-[0.04em] text-[#09384E] mt-1 block tabular-nums">
                YANMAR 75 HP
              </span>
              <span className="font-mono text-[11px] text-[#8C6B2C]">360 L Fuel · 515 NM</span>
            </div>

            <div className="bg-[#FAFBF4] border border-[#D4D7C5] p-4 rounded-xl shadow-sm">
              <span className="font-mono text-[10px] text-[#53717F] uppercase tracking-wider font-semibold block">
                Fresh Water
              </span>
              <span className="font-display text-2xl tracking-[0.04em] text-[#09384E] mt-1 block tabular-nums">
                700 LITERS
              </span>
              <span className="font-mono text-[11px] text-[#1B7A5E]">+ 60 L/hr RO Maker</span>
            </div>

            <div className="bg-[#FAFBF4] border border-[#D4D7C5] p-4 rounded-xl shadow-sm">
              <span className="font-mono text-[10px] text-[#53717F] uppercase tracking-wider font-semibold block">
                Solar & Lithium
              </span>
              <span className="font-display text-2xl tracking-[0.04em] text-[#09384E] mt-1 block tabular-nums">
                800W SOLAR
              </span>
              <span className="font-mono text-[11px] text-[#8C6B2C]">600Ah LiFePO4 Bank</span>
            </div>
          </div>

          {/* Quick Jump Anchors */}
          <div className="flex flex-wrap items-center gap-2.5 mt-6">
            {[
              { href: '#photo-dossier', label: 'Photo Dossier' },
              { href: '#deck-plan', label: 'Deck Cutaway' },
              { href: '#polar-speeds', label: 'VPP Polar Speeds' },
              { href: '#systems-checklist', label: 'Systems & Spares' },
              { href: '#provisioning-calc', label: 'Provisioning Calculator' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-4 py-2 rounded-lg bg-[#E3F0F0] hover:bg-[#CBE3E6] border border-[#CBE3E6] text-xs font-bold text-[#09384E] transition-colors flex items-center gap-1.5"
              >
                <span>{item.label}</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#1B576E]" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content Sections */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <section id="photo-dossier" className="scroll-mt-24">
          <VesselPhotoGallery variant="yacht" />
        </section>

        <section id="deck-plan" className="scroll-mt-24">
          <DeckPlanSVG />
        </section>

        <section id="polar-speeds" className="scroll-mt-24">
          <PolarChartSVG />
        </section>

        <section id="systems-checklist" className="scroll-mt-24">
          <SystemsChecklist />
        </section>

        <section id="provisioning-calc" className="scroll-mt-24">
          <ProvisioningCalculator />
        </section>

        {/* Sunlit Vellum Berth Reservation Banner */}
        <section className="bg-[#FAFBF4] text-[#09384E] border border-[#C8B484] rounded-2xl p-8 lg:p-10 shadow-sm relative overflow-hidden">
          <div className="max-w-3xl relative z-10">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C] mb-2">
              CASTING OFF LINES · LATE OCTOBER 2027
            </p>
            <h2 className="font-serif font-bold text-4xl sm:text-5xl tracking-[0.02em] text-[#09384E] uppercase leading-none">
              STEP ABOARD S/V SUR LA MER
            </h2>
            <p className="text-[#2D4E5E] text-sm sm:text-base mt-3 leading-relaxed">
              Take a night watch across the Atlantic, handle lines inside the Panama Canal locks, or fly into Amalfi for limoncello at anchor. Berths across the 12 Major Milestones are allocated first-come to verified crew and guests.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-7">
              <Link
                href="/join"
                className="min-h-[44px] px-6 py-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.14em] transition-colors shadow-sm flex items-center gap-2"
              >
                <span>Reserve Your Berth & Cabin</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/playbook"
                className="min-h-[44px] px-6 py-3 rounded-full bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] font-bold text-xs uppercase tracking-[0.12em] transition-colors flex items-center gap-2"
              >
                <span>Bluewater Playbooks</span>
                <ChevronRight className="w-4 h-4 text-[#C39F58]" />
              </Link>
              <Link
                href="/ports"
                className="min-h-[44px] px-6 py-3 rounded-full bg-[#F2F4E7] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] transition-colors flex items-center"
              >
                Explore 12 Milestones
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
