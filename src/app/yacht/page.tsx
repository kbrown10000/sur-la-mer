import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { JEANNEAU_49_SPECS } from '@/data/yacht-specs';
import { VESSEL_PHOTO_MAP } from '@/data/vessel-gallery';
import { DeckPlanSVG } from '@/components/yacht/DeckPlanSVG';
import { PolarChartSVG } from '@/components/yacht/PolarChartSVG';
import { SystemsChecklist } from '@/components/yacht/SystemsChecklist';
import { ProvisioningCalculator } from '@/components/yacht/ProvisioningCalculator';
import VesselPhotoGallery from '@/components/vessel/VesselPhotoGallery';
import { buildSocialMetadata } from '@/lib/social-metadata';
import {
  ArrowRight,
  BedDouble,
  Camera,
  ChevronRight,
  Compass,
  Gauge,
  Layers,
  Package,
  Sun,
  Utensils,
  Wrench,
} from 'lucide-react';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Yacht Command Deck | S/V Sur La Mer (Jeanneau Sun Odyssey 49)',
  ogTitle: 'S/V Sur La Mer — Jeanneau 49 Deck',
  description:
    'Step aboard S/V Sur La Mer: deep pelagic-navy hull, sunlit teak saloon with full-length starboard galley, 3-cabin Owner Version deck cutaway, VPP polar curves, offshore systems checklist, and provisioning calculator.',
  ogDescription:
    'Sunlit teak saloon, full-length starboard galley, 3-cabin deck cutaway, VPP polar curves & offshore systems aboard our 49ft flagship.',
  path: '/yacht',
  imagePath: '/og/yacht.jpg',
  imageAlt: 'S/V Sur La Mer — Jeanneau Sun Odyssey 49 Command Deck',
});

const SECTION_NAV = [
  { href: '#below-deck', label: 'Below Deck', icon: BedDouble },
  { href: '#deck-plan', label: '3-Cabin Cutaway', icon: Layers },
  { href: '#photo-dossier', label: 'Photo Dossier', icon: Camera },
  { href: '#polar-speeds', label: 'VPP Polars', icon: Gauge },
  { href: '#systems-checklist', label: 'Systems & Spares', icon: Wrench },
  { href: '#provisioning-calc', label: 'Provisioning', icon: Package },
] as const;

const BELOW_DECK_HIGHLIGHTS = [
  {
    icon: Utensils,
    kicker: 'STARBOARD GALLEY',
    title: 'Full-Length Longitudinal Sea Galley',
    detail:
      'Runs the entire starboard side of the saloon with continuous Corian counters, stainless grab rails, 140L front-opening fridge, 100L top-loading freezer, twin sinks, and gimbaled stove.',
  },
  {
    icon: Sun,
    kicker: 'PORT SALOON',
    title: 'U-Shaped Teak Dinette for 8',
    detail:
      'Cream leather U-settee and centerline bench opposite the galley around a folding varnished teak table, bathed in light from panoramic coachroof windows.',
  },
  {
    icon: BedDouble,
    kicker: 'ACCOMMODATIONS',
    title: `${JEANNEAU_49_SPECS.accommodations.cabins} Cabins · ${JEANNEAU_49_SPECS.accommodations.heads} Heads · ${JEANNEAU_49_SPECS.accommodations.berths} Berths`,
    detail:
      "Full-beam forward owner's island queen suite with en-suite stall shower plus twin double aft guest staterooms near the boat's center of motion.",
  },
  {
    icon: Compass,
    kicker: 'OFFSHORE AUTONOMY',
    title: 'Starlink, 800W Solar & 60 L/hr RO',
    detail:
      '600Ah LiFePO4 house bank, Rainman reverse-osmosis watermaker, and Starlink Maritime broadband keep life below deck effortless from harbor to mid-ocean.',
  },
] as const;

export default function YachtCommandDeckPage() {
  const saloonPhoto = VESSEL_PHOTO_MAP['saloon-below-deck'];
  const slipPhoto = VESSEL_PHOTO_MAP['sur-la-mer-slip'];

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E]">
      {/* Band 1: Asymmetric Sunlit Hydrographic Flagship Hero (Exterior & Cockpit — zero overlap with Below Deck) */}
      <section className="relative overflow-hidden bg-[#FAFBF4] chart-grid-bg border-b border-[#D4D7C5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-5 space-y-3.5 min-w-0">
              <div className="space-y-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                  FLAGSHIP DOSSIER · PHILIPPE BRIAND NAVAL ARCHITECTURE
                </p>
                <h1 className="font-serif font-bold text-4xl sm:text-5xl lg:text-6xl tracking-[0.02em] text-[#09384E] leading-[0.95] uppercase text-balance">
                  S/V SUR LA MER
                </h1>
                <p className="text-base sm:text-lg text-[#1B576E] font-semibold leading-snug">
                  Jeanneau Sun Odyssey 49 — 3-Cabin Bluewater Owner Version
                </p>
              </div>

              <p className="text-[#2D4E5E] text-sm sm:text-base leading-relaxed max-w-[60ch]">
                Deep pelagic-navy hull, gold cove stripe, and a sunlit varnished-teak interior outfitted for fast, comfortable ocean passages from Santa Barbara to the Amalfi Coast: 800W solar, 600Ah LiFePO4 house bank, Rainman RO watermaker, dual autopilots, stainless stern davits, and Starlink Maritime.
              </p>

              {/* Hero CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/join"
                  className="min-h-[44px] px-6 py-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-mono font-bold text-xs uppercase tracking-[0.14em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 inline-flex items-center gap-2"
                >
                  <span>Claim a Cabin or Berth</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#below-deck"
                  className="min-h-[44px] px-5 py-3 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-mono font-bold text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 inline-flex items-center gap-1.5"
                >
                  <BedDouble className="w-4 h-4 text-[#1B576E]" aria-hidden="true" />
                  <span>Step Below Deck</span>
                </a>
                <Link
                  href="/ports"
                  className="min-h-[44px] px-4 py-3 rounded-full text-[#1B576E] hover:text-[#09384E] hover:bg-[#E3F0F0]/70 font-mono font-bold text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 inline-flex items-center gap-1.5"
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>12 Milestones</span>
                </Link>
              </div>
            </div>

            {/* Right Architectural Visual Collage: 3 Distinct Exterior/Cockpit Shots */}
            <div className="lg:col-span-7 grid grid-cols-12 gap-3 min-w-0">
              {/* Primary Tall Portrait: S/V Sur La Mer Hull in Santa Barbara Harbor */}
              <a
                href="#deck-plan"
                className="group relative col-span-12 sm:col-span-7 block overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#09384E] aspect-[4/5] sm:aspect-auto sm:h-[360px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <img
                  src={slipPhoto.src}
                  alt={slipPhoto.alt}
                  style={{ objectPosition: slipPhoto.objectPosition }}
                  className="h-full w-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.02]"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-[#062535]/85 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                    THE VESSEL · SANTA BARBARA HARBOR
                  </p>
                  <p className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#FAFBF4] leading-tight mt-0.5">
                    49&apos; 1&quot; PELAGIC HULL &amp; GOLD COVE STRIPE
                  </p>
                </div>
              </a>

              {/* Right 2-Stack: Spinnaker #56763 + Twin Helms with Crew & Lewy */}
              <div className="col-span-12 sm:col-span-5 grid grid-cols-2 sm:grid-cols-1 gap-3">
                <a
                  href="#polar-speeds"
                  className="group relative block overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#09384E] aspect-[4/3] sm:aspect-auto sm:h-[174px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                >
                  <img
                    src="/images/store/lookbook/spinnaker-56763.jpg"
                    alt="S/V Sur La Mer flying her blue-and-white asymmetrical cruising spinnaker sail #56763 under clear blue Pacific skies"
                    style={{ objectPosition: '50% 35%' }}
                    className="h-full w-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-[#062535]/85 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5">
                    <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                      SAIL #56763 · FULL PRESS
                    </p>
                    <p className="font-display text-xl tracking-[0.04em] text-[#FAFBF4] leading-tight tabular-nums">
                      {JEANNEAU_49_SPECS.sailAreaTotalSqFt.toLocaleString()} SQ FT Rig
                    </p>
                  </div>
                </a>

                <a
                  href="#photo-dossier"
                  className="group relative block overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#09384E] aspect-[4/3] sm:aspect-auto sm:h-[174px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                >
                  <img
                    src="/images/store/lookbook/twin-helms-santa-barbara.jpg"
                    alt="Kevin, Jeff, and Lewy the pug standing between S/V Sur La Mer’s twin helm wheels and teak cockpit table off Santa Barbara"
                    style={{ objectPosition: '50% 24%' }}
                    className="h-full w-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-[#062535]/85 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5">
                    <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                      TWIN HELMS · COCKPIT
                    </p>
                    <p className="font-display text-xl tracking-[0.04em] text-[#FAFBF4] leading-tight">
                      Dual Wheels &amp; Teak Table
                    </p>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Full-Bleed Deep Pelagic Navy Telemetry & Specs Ribbon */}
      <section aria-label="Vessel Principal Dimensions and Telemetry" className="bg-[#09384E] text-[#FAFBF4]">
        <div className="brass-latitude-ruler" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-3.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58] block">
                Length Overall
              </span>
              <span className="font-display text-2xl sm:text-[26px] tracking-[0.04em] text-[#FAFBF4] mt-1 block tabular-nums leading-none">
                {JEANNEAU_49_SPECS.loaFeet}
              </span>
              <span className="font-mono text-[11px] text-[#A5CED4] mt-1 block tabular-nums">
                {JEANNEAU_49_SPECS.loaMeters} m LOA
              </span>
            </div>

            <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-3.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58] block">
                Beam &amp; Draft
              </span>
              <span className="font-display text-2xl sm:text-[26px] tracking-[0.04em] text-[#FAFBF4] mt-1 block tabular-nums leading-none">
                {JEANNEAU_49_SPECS.beamFeet}
              </span>
              <span className="font-mono text-[11px] text-[#A5CED4] mt-1 block tabular-nums">
                Draft {JEANNEAU_49_SPECS.draftFeet.split(' ')[0]} Fin
              </span>
            </div>

            <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-3.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58] block">
                Working Sail Area
              </span>
              <span className="font-display text-2xl sm:text-[26px] tracking-[0.04em] text-[#FAFBF4] mt-1 block tabular-nums leading-none">
                {JEANNEAU_49_SPECS.sailAreaTotalSqFt.toLocaleString()} SQ FT
              </span>
              <span className="font-mono text-[11px] text-[#A5CED4] mt-1 block tabular-nums">
                {JEANNEAU_49_SPECS.sailAreaTotalSqM} m² Briand Rig
              </span>
            </div>

            <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-3.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58] block">
                Auxiliary Diesel
              </span>
              <span className="font-display text-2xl sm:text-[26px] tracking-[0.04em] text-[#FAFBF4] mt-1 block tabular-nums leading-none">
                YANMAR {JEANNEAU_49_SPECS.engineHorsepower} HP
              </span>
              <span className="font-mono text-[11px] text-[#A5CED4] mt-1 block tabular-nums">
                {JEANNEAU_49_SPECS.fuelCapacityTotalLiters} L Fuel · 515 NM
              </span>
            </div>

            <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-3.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58] block">
                Fresh Water
              </span>
              <span className="font-display text-2xl sm:text-[26px] tracking-[0.04em] text-[#FAFBF4] mt-1 block tabular-nums leading-none">
                {JEANNEAU_49_SPECS.freshWaterCapacityLiters} LITERS
              </span>
              <span className="font-mono text-[11px] text-[#7BD4B8] mt-1 block tabular-nums">
                +{JEANNEAU_49_SPECS.watermakerRateLitersPerHour} L/hr RO Maker
              </span>
            </div>

            <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-3.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58] block">
                Solar &amp; Lithium
              </span>
              <span className="font-display text-2xl sm:text-[26px] tracking-[0.04em] text-[#FAFBF4] mt-1 block tabular-nums leading-none">
                {JEANNEAU_49_SPECS.solarCapacityWatts}W SOLAR
              </span>
              <span className="font-mono text-[11px] text-[#A5CED4] mt-1 block tabular-nums">
                {JEANNEAU_49_SPECS.batteryCapacityAmpHours}Ah LiFePO4 Bank
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Band 3: Anchored Chartroom Section Navigation Strip */}
      <nav
        aria-label="Yacht dossier sections"
        className="sticky top-[var(--nav-height)] z-30 border-b border-[#D4D7C5] bg-[#F2F4E7]/95 backdrop-blur-sm"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="hidden lg:inline-block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] mr-2 shrink-0">
            JUMP TO:
          </span>
          {SECTION_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.href}
                href={item.href}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-xs font-bold text-[#09384E] transition-colors inline-flex items-center gap-1.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <Icon className="w-3.5 h-3.5 text-[#1B576E]" aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>
      </nav>

      {/* Band 4: Dedicated "Life Below Deck · Main Saloon" Feature Spread (ONLY appearance of saloon-below-deck.jpg) */}
      <section id="below-deck" className="scroll-mt-[calc(var(--nav-height)+60px)] bg-[#FAFBF4] border-b border-[#D4D7C5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                01 · LIFE BELOW DECK · OWNER&apos;S VERSION INTERIOR
              </p>
              <h2 className="font-serif font-bold text-3xl sm:text-4xl lg:text-[42px] tracking-[0.02em] text-[#09384E] leading-tight uppercase">
                STEP INSIDE THE SALOON &amp; STARBOARD GALLEY
              </h2>
            </div>
            <p className="text-sm text-[#2D4E5E] max-w-md leading-relaxed">
              Wide 14&apos;8&quot; beam, a full-length starboard sea galley, and panoramic coachroof glass make S/V Sur La Mer feel like a sunlit coastal apartment from Santa Barbara to the Amalfi Coast.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Widescreen Saloon Photograph */}
            <figure className="lg:col-span-7 overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#09384E]">
              <div className="aspect-[16/9] w-full overflow-hidden">
                <img
                  src={saloonPhoto.src}
                  alt={saloonPhoto.alt}
                  style={{ objectPosition: saloonPhoto.objectPosition }}
                  className="h-full w-full object-cover"
                />
              </div>
              <figcaption className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-[#1B576E] bg-[#09384E] px-5 py-3.5 text-[#FAFBF4]">
                <div className="min-w-0">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58] block">
                    {saloonPhoto.kicker}
                  </span>
                  <span className="text-xs sm:text-sm text-[#CBE3E6]">
                    Full-length starboard sea galley, port cream U-shaped settee, folding teak table &amp; forward owner&apos;s suite.
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#A5CED4] tabular-nums shrink-0">
                  6&apos;5&quot; Headroom · 3 Cabins
                </span>
              </figcaption>
            </figure>

            {/* Four Ruled Architectural Interior Cards */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
              {BELOW_DECK_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.kicker}
                    className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 flex items-start gap-3.5"
                  >
                    <div className="h-9 w-9 rounded-lg bg-[#E3F0F0] border border-[#CBE3E6] text-[#1B576E] flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                        {item.kicker}
                      </p>
                      <h3 className="font-sans text-sm sm:text-base font-bold text-[#09384E] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Band 5: 3-Cabin Architectural Deck Cutaway (Directly connects to the saloon photo above) */}
      <section id="deck-plan" className="scroll-mt-[calc(var(--nav-height)+60px)] bg-[#E3F0F0]/55 border-b border-[#D4D7C5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-5">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              02 · ARCHITECTURAL CUTAWAY · INTERACTIVE COMPARTMENTS
            </p>
            <h2 className="font-serif font-bold text-3xl sm:text-4xl lg:text-[42px] tracking-[0.02em] text-[#09384E] leading-tight uppercase">
              3-CABIN DECK &amp; ACCOMMODATION PLAN
            </h2>
          </div>
          <DeckPlanSVG />
        </div>
      </section>

      {/* Band 6: Remaining 8 Unique Vessel Photos (excludes saloon & slip already shown above) */}
      <section id="photo-dossier" className="scroll-mt-[calc(var(--nav-height)+60px)] bg-[#F2F4E7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
          <VesselPhotoGallery
            variant="yacht"
            excludeIds={['saloon-below-deck', 'sur-la-mer-slip']}
          />
        </div>
      </section>

      {/* Band 7: VPP Polar Speed Curves */}
      <section id="polar-speeds" className="scroll-mt-[calc(var(--nav-height)+60px)] bg-[#E3F0F0]/55 border-y border-[#D4D7C5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-5">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              04 · VPP PERFORMANCE ENVELOPE · TARGET BOAT SPEEDS
            </p>
            <h2 className="font-serif font-bold text-3xl sm:text-4xl lg:text-[42px] tracking-[0.02em] text-[#09384E] leading-tight uppercase">
              VELOCITY PREDICTION POLAR DIAGRAM
            </h2>
          </div>
          <PolarChartSVG />
        </div>
      </section>

      {/* Band 8: Offshore Systems & Spares Checklist */}
      <section id="systems-checklist" className="scroll-mt-[calc(var(--nav-height)+60px)] bg-[#F2F4E7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-5">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              05 · BLUEWATER REFIT · REDUNDANCY &amp; SPARES
            </p>
            <h2 className="font-serif font-bold text-3xl sm:text-4xl lg:text-[42px] tracking-[0.02em] text-[#09384E] leading-tight uppercase">
              OFFSHORE SYSTEMS &amp; READINESS LEDGER
            </h2>
          </div>
          <SystemsChecklist />
        </div>
      </section>

      {/* Band 9: Passage Provisioning Calculator */}
      <section id="provisioning-calc" className="scroll-mt-[calc(var(--nav-height)+60px)] bg-[#E3F0F0]/55 border-y border-[#D4D7C5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-5">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              06 · OCEAN LOGISTICS · FUEL, WATER &amp; GALLEY MATH
            </p>
            <h2 className="font-serif font-bold text-3xl sm:text-4xl lg:text-[42px] tracking-[0.02em] text-[#09384E] leading-tight uppercase">
              PASSAGE PROVISIONING CALCULATOR
            </h2>
          </div>
          <ProvisioningCalculator />
        </div>
      </section>

      {/* Band 10: Pelagic Navy Berth Reservation Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
        <div className="bg-[#09384E] text-[#FAFBF4] border border-[#1B576E] rounded-2xl p-6 lg:p-8 relative overflow-hidden">
          <div className="brass-latitude-ruler absolute inset-x-0 top-0" />
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 relative z-10">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#C39F58]">
                CASTING OFF LINES · LATE OCTOBER 2027
              </p>
              <h2 className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl tracking-[0.02em] text-[#FAFBF4] uppercase leading-tight">
                STEP ABOARD S/V SUR LA MER
              </h2>
              <p className="text-[#CBE3E6] text-sm sm:text-base leading-relaxed">
                Take a night watch across the Atlantic, handle lines inside the Panama Canal locks, or fly into Amalfi for limoncello at anchor. Berths across the 12 Major Milestones are allocated first-come to verified crew and guests.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/join"
                className="min-h-[44px] px-6 py-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-mono font-bold text-xs uppercase tracking-[0.14em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E] inline-flex items-center gap-2"
              >
                <span>Reserve Your Berth &amp; Cabin</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/playbook"
                className="min-h-[44px] px-5 py-3 rounded-full bg-[#062535] hover:bg-[#1B576E] border border-[#1B576E] text-[#FAFBF4] font-mono font-bold text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E] inline-flex items-center gap-2"
              >
                <span>Bluewater Playbooks</span>
                <ChevronRight className="w-4 h-4 text-[#C39F58]" aria-hidden="true" />
              </Link>
              <Link
                href="/ports"
                className="min-h-[44px] px-5 py-3 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] text-[#09384E] font-mono font-bold text-xs uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E] inline-flex items-center"
              >
                Explore 12 Milestones
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
