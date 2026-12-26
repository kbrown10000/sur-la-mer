import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { VESSEL_PHOTO_MAP } from '@/data/vessel-gallery';
import GinPennantSignal from '@/components/sundowners/GinPennantSignal';
import SundownerTimeline from '@/components/sundowners/SundownerTimeline';
import CockpitEtiquette from '@/components/sundowners/CockpitEtiquette';
import BoatCardStudio from '@/components/sundowners/BoatCardStudio';
import DrinkLocker from '@/components/sundowners/DrinkLocker';
import CockpitJukeboxSection from '@/components/sundowners/CockpitJukeboxSection';
import YardarmClockStrip from '@/components/sundowners/YardarmClockStrip';
import CockpitArcadeHub from '@/components/sundowners/CockpitArcadeHub';
import { ArrowRight, Compass, Anchor, Sun, Radio, Award } from 'lucide-react';
import { buildSocialMetadata } from '@/lib/social-metadata';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Sundowners & Cruising Culture • S/V Sur La Mer',
  ogTitle: 'Sundowners & Cruising Culture',
  description:
    'Celebrate the daily sunset cockpit ritual at anchor aboard S/V Sur La Mer—from hoisting the Gin Pennant and morning VHF nets to BYOB etiquette, Cruiser Boat Cards, and the 9,350 NM Drink Locker.',
  ogDescription:
    'Hoist the Gin Pennant, explore morning VHF nets, design Cruiser Boat Cards & browse our 12-port Drink Locker.',
  path: '/sundowners',
  imagePath: '/og/sundowners.jpg',
  imageAlt: 'Sundowners & Cruising Culture aboard S/V Sur La Mer',
});

const FEATURED_SHOTS = [
  VESSEL_PHOTO_MAP['cockpit-brunch-channel-islands'],
  VESSEL_PHOTO_MAP['aft-deck-davits-watch'],
  VESSEL_PHOTO_MAP['sur-la-mer-anchored-cove'],
].filter(Boolean);

export default function SundownersPage() {
  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-24">
      {/* Band 1: Sunlit Hydrographic Hero */}
      <section className="relative border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-6 lg:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-5">
            <div className="space-y-3 max-w-3xl">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#6E521F]">
                CRUISING CULTURE &bull; COCKPIT FIELD GUIDE
              </p>
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl tracking-[0.04em] text-[#09384E] leading-[0.94] uppercase">
                SUNDOWNERS AT ANCHOR
              </h1>
              <p className="text-lg sm:text-xl text-[#1B576E] font-semibold">
                Two boats in a bay make a fleet. Three boats make a sunset cocktail party.
              </p>
              <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
                Offshore sailing gets all the weather-routing drama, but the soul of cruising happens at 17:30 on the hook—when chores wrap up, the Gin Pennant climbs the starboard spreader, dinghies idle across flat water, and strangers become lifelong passage friends. Whether you are flying in for your first night aboard <em>S/V Sur La Mer</em> or you have crossed oceans before, consider this your warm invitation into the culture.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/join"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white shadow-sm transition-colors hover:bg-[#BD3F1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <span>Save a Seat in the Cockpit</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#drink-locker"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <Sun className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                <span>Jump to Drink Locker</span>
              </a>
              <a
                href="#cockpit-jukebox"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <Radio className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                <span>Buffett Jukebox &amp; Coach</span>
              </a>
              <a
                href="#cockpit-arcade"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <Award className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                <span>Cockpit Arcade</span>
              </a>
            </div>
          </div>

          {/* Interactive Gin Pennant Module + Real Vessel Cockpit Photography */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7">
              <GinPennantSignal />
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              {FEATURED_SHOTS.slice(0, 2).map((photo) => (
                <figure
                  key={photo.id}
                  className="relative overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#062535] shadow-sm min-h-[190px]"
                >
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    style={{ objectPosition: photo.objectPosition }}
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#062535]/90 via-[#062535]/35 to-transparent" />
                  <figcaption className="absolute inset-x-0 bottom-0 p-4">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                      {photo.kicker}
                    </div>
                    <div className="text-sm font-bold text-[#FAFBF4] mt-0.5">{photo.title}</div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          {/* Live "It's 5 O'Clock Somewhere" Yardarm Clock */}
          <YardarmClockStrip />
        </div>
      </section>

      {/* Band 2: The Evening Rhythm Timeline */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <SundownerTimeline />
      </div>

      {/* Band 3: Unwritten Cockpit Code & Pre-Dinghy Check (Seafoam Wash) */}
      <section className="mt-16 border-y border-[#D4D7C5] bg-[#E3F0F0] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <CockpitEtiquette />
        </div>
      </section>

      {/* Band 4: Boat Cards & Three Cruiser Questions */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <BoatCardStudio />
      </div>

      {/* Band 5: The 9,350 NM Sundowner Drink Locker (Vellum Band) */}
      <section className="mt-16 border-y border-[#D4D7C5] bg-[#FAFBF4] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] p-8 font-mono text-xs text-[#53717F]">
                Loading 9,350 NM Sundowner Drink Locker...
              </div>
            }
          >
            <DrinkLocker />
          </Suspense>
        </div>
      </section>

      {/* Band 5.5: Jimmy Buffett Cockpit Jukebox & Coach Salty McGuffin */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <CockpitJukeboxSection />
      </div>

      {/* Band 5.6: The Cockpit Arcade (Roulette, Crew Rank Quiz, Horn Soundboard & Bottles) */}
      <section className="mt-16 border-y border-[#D4D7C5] bg-[#E3F0F0] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <CockpitArcadeHub />
        </div>
      </section>

      {/* Band 6: Sunlit Seafoam Closing Invitation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <div className="rounded-2xl border border-[#C8B484] bg-[#E3F0F0] p-8 sm:p-10 text-[#09384E] flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
          <div className="space-y-2 max-w-2xl min-w-0">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#6E521F]">
              SUN OVER THE YARDARM &bull; OCT 2027 – AUG 2028
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-[0.04em] text-[#09384E] leading-none uppercase">
              BRING YOUR TUMBLER. WE&apos;LL HANDLE THE HORIZON.
            </h2>
            <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
              Pick a milestone across Mexico, Central America, the Caribbean, the Azores, or the Mediterranean—step onto the ship&apos;s manifest and meet us in the cockpit when the Gin Pennant goes up.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/join"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FAFBF4] transition-colors hover:bg-[#BD3F1D] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
            >
              <Anchor className="h-4 w-4" aria-hidden="true" />
              <span>Claim a Berth</span>
            </Link>
            <Link
              href="/ports"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#F2F4E7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              <Compass className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
              <span>Browse 12 Milestones</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
