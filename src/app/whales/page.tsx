import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import WhaleAtlasClient from '@/components/whales/WhaleAtlasClient';
import WhaleMigrationPacingBand from '@/components/whales/WhaleMigrationPacingBand';
import { buildSocialMetadata } from '@/lib/social-metadata';
import {
  Shield,
  Eye,
  Gauge,
  ArrowRight,
  Anchor,
  AlertTriangle,
} from 'lucide-react';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Whales of the Voyage Atlas | S/V Sur La Mer',
  ogTitle: 'Whales of the Voyage — S/V Sur La Mer',
  description:
    "Interactive seasonal cetacean guide along S/V Sur La Mer's 9,350 NM crossing from Santa Barbara to the Amalfi Coast. Explore feeding grounds, calving nurseries, and migration corridors across 7 species.",
  ogDescription:
    '7 whale species, 5 marine theaters & 14 sanctuaries along our 9,350 NM voyage from California to Italy.',
  path: '/whales',
  imagePath: '/og/whales.jpg',
  imageAlt: 'Whales of the Voyage Atlas — 7 Cetacean Species Along 9,350 NM',
});

/**
 * Loading fallback skeleton for Suspense boundary around WhaleAtlasClient
 */
function WhaleAtlasSkeleton() {
  return (
    <div className="w-full py-5 px-4 sm:px-6 lg:px-6 xl:px-8 max-w-[1440px] mx-auto">
      <div className="h-12 bg-[#FAFBF4] border border-[#D4D7C5] rounded-xl mb-5 animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 h-[460px] bg-[#E3F0F0] rounded-2xl border border-[#D4D7C5] animate-pulse" />
        <div className="lg:col-span-4 h-[460px] bg-[#FAFBF4] rounded-2xl border border-[#D4D7C5] animate-pulse" />
      </div>
    </div>
  );
}

/**
 * Whales of the Voyage Atlas Page.
 * Server component delivering the sunlit hero, Suspense-wrapped interactive atlas,
 * migration pacing guide, ethical seamanship guidelines, and closing pelagic CTA band.
 * Follows DESIGN.md: Sunlit Hydrographic Chartroom aesthetic with zero raw Unicode emojis.
 */
export default function WhalesPage() {
  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] selection:bg-[#E3F0F0]">
      {/* 1. Sunlit Hydrographic Hero Header */}
      <section className="border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-5 lg:py-6">
        <div className="px-4 sm:px-6 lg:px-6 xl:px-8 max-w-[1440px] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-4 lg:gap-6">
            <div className="lg:col-span-8 min-w-0">
              {/* Plain-Text Kicker Rule: bare text in burnished brass */}
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6E521F] mb-1.5 font-bold">
                PELAGIC CETACEAN RECONNAISSANCE &middot; 9,350 NM CROSSING
              </p>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] text-[#09384E] uppercase tracking-wide leading-none mb-2">
                Whales of the Voyage Atlas
              </h1>

              <p className="font-sans text-sm sm:text-[15px] text-[#2D4E5E] leading-snug max-w-3xl">
                Along <em>S/V Sur La Mer</em>&apos;s Oct 2027 &ndash; Aug 2028 passage from Santa Barbara via Panama to the Amalfi Coast, chart Eastern Pacific gray whales, Costa Rica humpback calving bays, Azores sperm whales, and Gibraltar&apos;s resident pilot whales.
              </p>
            </div>

            {/* Quick Telemetry Indicators (2x2 Grid) */}
            <div className="lg:col-span-4 grid grid-cols-2 gap-2 font-mono text-xs text-[#09384E]">
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#1B576E] shrink-0" aria-hidden="true" />
                <strong className="tabular-nums">7</strong>
                <span className="truncate">Species</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#8C6B2C] shrink-0" aria-hidden="true" />
                <strong className="tabular-nums">5</strong>
                <span className="truncate">Theaters</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#1B7A5E] shrink-0" aria-hidden="true" />
                <strong className="tabular-nums">14</strong>
                <span className="truncate">Sanctuaries</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#09384E] shrink-0" aria-hidden="true" />
                <strong className="tabular-nums">9,350</strong>
                <span className="truncate">NM Track</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Whale Atlas Client (Suspense Wrapped) */}
      <Suspense fallback={<WhaleAtlasSkeleton />}>
        <WhaleAtlasClient />
      </Suspense>

      {/* 3. Migration Biology & Route Pacing Educational Band */}
      <WhaleMigrationPacingBand />

      {/* 4. Responsible Whale Seamanship & Watchstanding Band */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#D4D7C5]">
        <div className="max-w-4xl mx-auto mb-10 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-[#6E521F] mb-2 font-bold">
            ETHICAL BLUEWATER NAVIGATION
          </p>
          <h2 className="font-display text-3xl sm:text-4xl text-[#09384E] uppercase tracking-wide">
            Responsible Whale Seamanship &amp; Watchstanding
          </h2>
          <p className="font-sans text-sm sm:text-base text-[#2D4E5E] mt-3 leading-relaxed">
            Crossing global cetacean habitats requires heightened navigator vigilance, respectful distance,
            and strict adherence to international marine stewardship protocols. <em>S/V Sur La Mer</em> operates
            under four non-negotiable principles at sea.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
          {/* Rule 1 */}
          <div className="p-6 rounded-2xl bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#E3F0F0] text-[#1B576E] flex items-center justify-center mb-4">
                <Shield className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-sans font-bold text-base text-[#09384E] mb-2">
                100 &amp; 300 Yard Perimeter
              </h3>
              <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                Maintain minimum 100 yards from adult whales and 300 yards from mother-calf pairs.
                Never intercept a pod&apos;s heading or cross between communicating animals.
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase text-[#8C6B2C] font-bold block pt-4 mt-4 border-t border-[#D4D7C5]/50">
              NOAA &amp; Pelagos Compliant
            </span>
          </div>

          {/* Rule 2 */}
          <div className="p-6 rounded-2xl bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#E3F0F0] text-[#1B576E] flex items-center justify-center mb-4">
                <Gauge className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-sans font-bold text-base text-[#09384E] mb-2">
                Speed Reduction Under 10 Knots
              </h3>
              <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                Voluntarily limit vessel speed to under 10 knots in designated high-density migratory channels,
                submerged seamount banks, and submarine canyon drop-offs.
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase text-[#8C6B2C] font-bold block pt-4 mt-4 border-t border-[#D4D7C5]/50">
              Collision Mitigation Protocol
            </span>
          </div>

          {/* Rule 3 */}
          <div className="p-6 rounded-2xl bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#E3F0F0] text-[#1B576E] flex items-center justify-center mb-4">
                <Eye className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-sans font-bold text-base text-[#09384E] mb-2">
                Dedicated Surface Lookout
              </h3>
              <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                Maintain continuous forward 180° visual watches during daylight for blow plumes,
                dorsal slices, and footprint slicks; hydrophone audio monitoring on deep ocean soundings.
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase text-[#8C6B2C] font-bold block pt-4 mt-4 border-t border-[#D4D7C5]/50">
              Continuous Watch Rotation
            </span>
          </div>

          {/* Rule 4 */}
          <div className="p-6 rounded-2xl bg-[#FAFBF4] border border-[#D4D7C5] shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#1E293B] text-[#D84F29] flex items-center justify-center mb-4">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-sans font-bold text-base text-[#09384E] mb-2">
                Iberian Orca &lt;20m Contour
              </h3>
              <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                Strict adherence to coastal shallow-water routing (&lt;20m depth contour) between Cape St. Vincent
                and the Strait of Gibraltar to bypass offshore tuna-hunting pods.
              </p>
            </div>
            <Link
              href="/playbook?tab=iberian-orca"
              className="inline-flex items-center gap-1 font-mono text-[11px] uppercase text-[#D84F29] font-bold pt-4 mt-4 border-t border-[#D4D7C5]/50 hover:underline"
            >
              <span>Read Seamanship Playbook</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Sunlit Seafoam Closing CTA Band (Clean separation above Dark-Navy Footer) */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 bg-[#E3F0F0] text-[#09384E] border-t border-[#CBE3E6]">
        <div className="max-w-4xl mx-auto text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-[#6E521F] mb-2 font-bold">
            CROSS WITH THE BLUE DOT EXPEDITION
          </p>
          <h2 className="font-display text-3xl sm:text-5xl text-[#09384E] uppercase tracking-wide mb-4">
            Witness the Ocean&apos;s Greatest Wanderers
          </h2>
          <p className="font-sans text-sm sm:text-base text-[#2D4E5E] max-w-2xl mx-auto mb-8 leading-relaxed">
            Every leg of <em>S/V Sur La Mer</em>&apos;s 9,350-nautical-mile journey offers berths for guest crew,
            friends, and passionate sailors. Join us for a single coastal stage or a major ocean crossing.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/join"
              className="w-full sm:w-auto min-h-[46px] py-3.5 px-7 rounded-full bg-[#D84F29] text-white font-mono text-xs uppercase tracking-wider font-bold hover:bg-[#BD3F1D] transition-colors shadow-sm flex items-center justify-center gap-2"
            >
              <span>Claim a Berth on a Whale Passage</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>

            <Link
              href="/ports"
              className="w-full sm:w-auto min-h-[46px] py-3.5 px-6 rounded-full bg-[#FAFBF4] border border-[#D4D7C5] text-[#09384E] font-mono text-xs uppercase tracking-wider font-bold hover:bg-[#F2F4E7] transition-colors flex items-center justify-center gap-2"
            >
              <Anchor className="w-4 h-4 text-[#1B576E]" aria-hidden="true" />
              <span>Explore All 12 Milestone Ports</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}