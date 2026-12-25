'use client';

import React from 'react';
import { Camera, Sun } from 'lucide-react';

interface LookbookMoment {
  id: string;
  src: string;
  alt: string;
  kicker: string;
  caption: string;
  objectPosition?: string;
  spanClass: string;
  heightClass: string;
}

const LOOKBOOK_MOMENTS: LookbookMoment[] = [
  {
    id: 'twin-helms',
    src: '/images/store/lookbook/twin-helms-santa-barbara.jpg',
    alt: 'Jeff and Kevin smiling with arms around each other at the twin helms of S/V Sur La Mer in Santa Barbara with Lewy the pug sitting on the helm seat',
    kicker: 'THE FLAGSHIP TEE INSPIRATION',
    caption: 'Twin helms, Santa Barbara harbor & Lewy on watch.',
    objectPosition: 'center 25%',
    spanClass: 'md:col-span-5',
    heightClass: 'h-[300px] sm:h-[340px]',
  },
  {
    id: 'straw-hat',
    src: '/images/store/lookbook/mexican-straw-hat-underway.jpg',
    alt: 'Skipper underway wearing a wide-brim woven Mexican straw hat with chin cord and blue sunglasses aboard S/V Sur La Mer',
    kicker: 'BAJA SOL PROTOTYPE',
    caption: 'Field-tested Mexican straw hat on the water.',
    objectPosition: 'center 30%',
    spanClass: 'md:col-span-4',
    heightClass: 'h-[300px] sm:h-[340px]',
  },
  {
    id: 'spinnaker',
    src: '/images/store/lookbook/spinnaker-56763.jpg',
    alt: 'S/V Sur La Mer flying her blue and white asymmetrical spinnaker numbered 56763 underway in blue ocean',
    kicker: 'SAIL #56763',
    caption: 'Real blue-and-white spinnaker featured on our Starlink tee.',
    objectPosition: 'center 35%',
    spanClass: 'md:col-span-3',
    heightClass: 'h-[300px] sm:h-[340px]',
  },
  {
    id: 'cockpit-sundowners',
    src: '/images/store/lookbook/cockpit-sundowners-crew.jpg',
    alt: 'Friends and family wearing sun hats relaxing in the cockpit at anchor aboard S/V Sur La Mer',
    kicker: '17:30 AT ANCHOR',
    caption: 'Hats on, drinks cold, cockpit full of friends.',
    objectPosition: 'center 40%',
    spanClass: 'md:col-span-5',
    heightClass: 'h-[260px] sm:h-[300px]',
  },
  {
    id: 'foredeck-yoga',
    src: '/images/store/lookbook/foredeck-yoga.jpg',
    alt: 'Morning tree-pose yoga on the sunlit teak foredeck of S/V Sur La Mer in the harbor',
    kicker: 'FOREDECK BALANCE',
    caption: 'Morning teak-deck yoga before lines come off.',
    objectPosition: 'center 35%',
    spanClass: 'md:col-span-3',
    heightClass: 'h-[260px] sm:h-[300px]',
  },
  {
    id: 'marina-friends',
    src: '/images/store/lookbook/marina-friends.jpg',
    alt: 'Friends smiling together underway in sunglasses and sun caps on S/V Sur La Mer',
    kicker: 'CREW & FAMILY',
    caption: 'Salt air, caps & golden California afternoons.',
    objectPosition: 'center 25%',
    spanClass: 'md:col-span-4',
    heightClass: 'h-[260px] sm:h-[300px]',
  },
  {
    id: 'sharla-underway',
    src: '/images/family/sharla-underway.jpg',
    alt: 'Sharla smiling under the dodger aboard S/V Sur La Mer in her foul-weather jacket and cap, holding Lewy the pug in a life vest',
    kicker: 'SHARLA & LEWY ON WATCH',
    caption: 'Sharla & Lewy under the dodger — foulies zipped, PFD buckled.',
    objectPosition: 'center 35%',
    spanClass: 'md:col-span-4',
    heightClass: 'h-[260px] sm:h-[300px]',
  },
  {
    id: 'cockpit-laughter',
    src: '/images/store/lookbook/cockpit-laughter.jpg',
    alt: 'Crew celebrating with champagne and laughter in the cockpit at dusk aboard S/V Sur La Mer',
    kicker: 'SUNSET CELEBRATION',
    caption: 'No meeting on earth beats an anchorage toast.',
    objectPosition: 'center 25%',
    spanClass: 'md:col-span-3',
    heightClass: 'h-[260px] sm:h-[300px]',
  },
  {
    id: 'sunset-anchor',
    src: '/images/store/lookbook/sunset-anchor-silhouette.jpg',
    alt: 'S/V Sur La Mer silhouetted at anchor against a glowing pink and gold ocean sunset',
    kicker: 'LIVE YOUR BEST LIFE NOW',
    caption: 'The horizon we are chasing from Santa Barbara to Amalfi.',
    objectPosition: 'center 55%',
    spanClass: 'md:col-span-5',
    heightClass: 'h-[260px] sm:h-[300px]',
  },
];

export default function StoreCrewLookbook() {
  return (
    <section
      id="crew-lookbook"
      aria-labelledby="crew-lookbook-heading"
      className="space-y-7"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
            REAL BOAT &middot; REAL CREW &middot; REAL MEMORIES
          </p>
          <h2
            id="crew-lookbook-heading"
            className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl text-[#09384E] leading-tight"
          >
            Field-Tested Aboard <em>S/V Sur La Mer</em>
          </h2>
          <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
            Every shirt, straw hat, and dry bag in The Blue Dot Store comes straight from years of
            real miles, cockpit sundowners, foredeck yoga, and spinnaker sleigh rides with friends
            and family.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[#C8B484] bg-[#FAFBF4] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] self-start md:self-end">
          <Camera className="h-3.5 w-3.5 text-[#8C6B2C]" />
          <span>Crew Archive &bull; Santa Barbara &amp; Beyond</span>
        </div>
      </div>

      {/* Sunlit Editorial Photo Mosaic (Light 34% Bottom Scrims per DESIGN.md) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {LOOKBOOK_MOMENTS.map((item) => (
          <figure
            key={item.id}
            className={`${item.spanClass} ${item.heightClass} group relative w-full min-w-0 overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#09384E] shadow-sm`}
          >
            <img
              src={item.src}
              alt={item.alt}
              style={{ objectPosition: item.objectPosition ?? 'center' }}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-[#062535]/85 via-[#062535]/35 to-transparent" />
            <figcaption className="absolute inset-x-0 bottom-0 p-4">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#C39F58]">
                <Sun className="h-3 w-3 shrink-0" />
                <span>{item.kicker}</span>
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#FAFBF4] mt-0.5 leading-snug">
                {item.caption}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
