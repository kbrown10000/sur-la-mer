'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  CanonicalPort,
  InsiderTipCategory,
  RestaurantCategory,
} from '@/types/ports';
import { getPortLifestyleGuide } from '@/data/port-lifestyle';
import {
  SECURE_MARINA_HUBS,
  getMarinasForMilestone,
  getMilestoneTravelHub,
} from '@/data/airports-and-marinas';
import {
  Plane,
  Clock,
  Car,
  Hotel,
  Calendar,
  Compass,
  UtensilsCrossed,
  DollarSign,
  ArrowRight,
  Sparkles,
  MapPin,
  GlassWater,
  ExternalLink,
  Sailboat,
  Camera,
  X,
  ChevronLeft,
  ChevronRight,
  Ticket,
  Wine,
  Anchor,
  Lightbulb,
  Sun,
  Flame,
  Navigation,
  Star,
  ShieldCheck,
  ShieldAlert,
  Ship,
  Wrench,
} from 'lucide-react';

interface FamilyVisitorGuideProps {
  port: CanonicalPort;
}

const TIP_ICON_MAP: Record<InsiderTipCategory, React.ComponentType<{ className?: string }>> = {
  Timing: Clock,
  Booking: Ticket,
  'Local Secret': Sparkles,
  'Getting Around': Car,
  Nightlife: Wine,
  'Boat-to-Shore': Anchor,
};

const RESTAURANT_CATEGORIES: Array<'All' | RestaurantCategory> = [
  'All',
  'Sunset & Views',
  'Fine Dining & Farm-to-Table',
  'Beach Club & Cocktails',
  'Local Gem & Street Food',
];

export default function FamilyVisitorGuide({ port }: FamilyVisitorGuideProps) {
  const { familyGuide, seasonalEvents, shortName, slug } = port;
  const lifestyle = getPortLifestyleGuide(slug);
  const travelHub = getMilestoneTravelHub(slug);
  const { primary: primaryMarina, alternates: alternateMarinas } =
    getMarinasForMilestone(slug);

  const [selectedCategory, setSelectedCategory] = useState<'All' | RestaurantCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const gallery = lifestyle.gallery;

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);

  const goPrevPhoto = useCallback(() => {
    setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + gallery.length) % gallery.length));
  }, [gallery.length]);

  const goNextPhoto = useCallback(() => {
    setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % gallery.length));
  }, [gallery.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') goPrevPhoto();
      if (e.key === 'ArrowRight') goNextPhoto();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, goPrevPhoto, goNextPhoto]);

  // Combine canonical seasonal events (enriched with photos, links & tips) + extra festivals
  const allEvents = [
    ...seasonalEvents.map((event) => {
      const enrichment = lifestyle.eventEnrichments[event.name];
      return {
        ...event,
        url: enrichment?.url ?? event.url,
        location: enrichment?.location ?? event.location,
        insiderTip: enrichment?.insiderTip ?? event.insiderTip,
        imageUrl: enrichment?.imageUrl ?? event.imageUrl,
        imageAlt: enrichment?.imageAlt ?? event.imageAlt ?? event.name,
        imageCredit: enrichment?.imageCredit ?? event.imageCredit,
      };
    }),
    ...lifestyle.extraEvents,
  ];

  // Available restaurant filter categories for this port
  const availableCategories = RESTAURANT_CATEGORIES.filter(
    (cat) => cat === 'All' || lifestyle.restaurants.some((r) => r.category === cat)
  );

  const filteredRestaurants =
    selectedCategory === 'All'
      ? lifestyle.restaurants
      : lifestyle.restaurants.filter((r) => r.category === selectedCategory);

  const enrichedLodging = familyGuide.lodging.map((lodge) => {
    const enrichment = lifestyle.lodgingEnrichments[lodge.name];
    return {
      ...lodge,
      bookingUrl: enrichment?.bookingUrl ?? lodge.bookingUrl,
      vibeTag: enrichment?.vibeTag,
      highlight: enrichment?.highlight,
      imageUrl: enrichment?.imageUrl,
      imageAlt: enrichment?.imageAlt ?? lodge.name,
    };
  });

  const enrichedAdventures = familyGuide.adventures.map((adv) => {
    const enrichment = lifestyle.adventureEnrichments[adv.title];
    return {
      ...adv,
      url: enrichment?.url ?? adv.url,
      bestTime: enrichment?.bestTime ?? adv.bestTime,
      proTip: enrichment?.proTip ?? adv.proTip,
      imageUrl: enrichment?.imageUrl ?? adv.imageUrl,
      imageAlt: enrichment?.imageAlt ?? adv.imageAlt ?? adv.title,
    };
  });

  return (
    <div className="space-y-12">
      {/* 1. DESTINATION VIBE HERO + PHOTO POSTCARD MOSAIC */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm">
        {/* Pelagic Editorial Banner */}
        <div className="bg-[#09384E] text-[#FAFBF4] p-6 sm:p-8 space-y-5 relative overflow-hidden">
          <div
            className="absolute top-0 left-0 right-0 h-1.5"
            style={{
              backgroundImage: `linear-gradient(to right, ${port.palette.primary}, ${port.palette.secondary}, ${port.palette.accent})`,
            }}
          />
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2.5 max-w-3xl">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                Shoreside Celebration Guide &bull; Adults &amp; Crew Guests &bull; {port.arrivalWindow}
              </p>
              <h3 className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-[0.03em] text-[#FAFBF4] leading-[0.98]">
                {lifestyle.heroHeadline}
              </h3>
              <p className="text-sm sm:text-base text-[#CBE3E6] leading-relaxed">
                {lifestyle.vibeTagline}
              </p>
            </div>

            <div className="shrink-0 rounded-xl border border-[#1B576E] bg-[#062535] p-4 max-w-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#C39F58]">
                <Flame className="w-3.5 h-3.5 text-[#D84F29]" />
                <span>Evening Energy</span>
              </div>
              <p className="text-xs text-[#EDF1ED] leading-relaxed">{lifestyle.eveningEnergy}</p>
            </div>
          </div>

          {/* Quick Jump Anchor Strip */}
          <div className="pt-3 border-t border-[#1B576E] flex flex-wrap items-center gap-2">
            {[
              { href: '#destination-photos', label: `Photos (${gallery.length})`, icon: Camera },
              { href: '#destination-festivals', label: `Festivals (${allEvents.length})`, icon: Sparkles },
              { href: '#destination-restaurants', label: `Top Restaurants (${lifestyle.restaurants.length})`, icon: UtensilsCrossed },
              { href: '#destination-tips', label: `Insider Tips (${lifestyle.insiderTips.length})`, icon: Lightbulb },
              { href: '#destination-adventures', label: `Adventures (${enrichedAdventures.length})`, icon: Compass },
              { href: '#destination-stays', label: `Waterfront Stays (${enrichedLodging.length})`, icon: Hotel },
              { href: '#destination-logistics', label: 'Fly-In & Budget', icon: Plane },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#367684] bg-[#062535]/80 hover:bg-[#D84F29] hover:border-[#D84F29] px-3 py-1.5 font-mono text-[11px] font-bold text-[#FAFBF4] transition-colors"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </div>
        </div>

        {/* Interactive Photo Postcard Mosaic */}
        <div id="destination-photos" className="p-4 sm:p-6 bg-[#F2F4E7] space-y-3 scroll-mt-28">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              Postcards from {shortName} &mdash; Click Any Photo to Expand
            </span>
            <span className="font-mono text-[11px] text-[#53717F] hidden sm:inline tabular-nums">
              {gallery.length} Verified Location Photographs
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {gallery.map((photo, idx) => {
              const isHeroTile = idx === 0;
              return (
                <button
                  key={photo.imageUrl + idx}
                  type="button"
                  onClick={() => openLightbox(idx)}
                  className={`group relative overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#E3F0F0] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] ${
                    isHeroTile ? 'sm:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[260px] lg:min-h-[360px]' : 'aspect-[16/10]'
                  }`}
                >
                  <img
                    src={photo.imageUrl}
                    alt={photo.caption}
                    loading={idx < 2 ? 'eager' : 'lazy'}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#062535]/85 via-[#062535]/20 to-transparent" />
                  <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-[#09384E]/80 backdrop-blur-sm px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4]">
                    <MapPin className="w-2.5 h-2.5 text-[#C39F58]" />
                    <span>{photo.locationTag}</span>
                  </div>
                  <div className="absolute top-2.5 right-2.5 rounded-md bg-[#FAFBF4]/90 px-2 py-0.5 font-mono text-[10px] font-bold text-[#09384E] opacity-0 group-hover:opacity-100 transition-opacity">
                    View
                  </div>
                  <div className="absolute bottom-0 inset-x-0 p-3">
                    <p
                      className={`text-[#FAFBF4] font-medium leading-snug ${
                        isHeroTile ? 'text-sm sm:text-base' : 'text-xs line-clamp-2'
                      }`}
                    >
                      {photo.caption}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. FESTIVALS, PARTIES & SEASONAL EVENTS */}
      <section id="destination-festivals" className="space-y-4 scroll-mt-28">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            Arrival Window &bull; {port.arrivalWindow}
          </p>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h3 className="font-display text-3xl sm:text-4xl tracking-[0.03em] text-[#09384E]">
              FESTIVALS, FIESTAS &amp; LIVE EVENTS IN {shortName.toUpperCase()}
            </h3>
            <span className="font-mono text-xs text-[#53717F]">
              Timed to S/V Sur La Mer’s Arrival
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {allEvents.map((event, idx) => (
            <article
              key={`${event.name}-${idx}`}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm hover:border-[#B08B4B] transition-colors flex flex-col justify-between"
            >
              <div>
                {event.imageUrl && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E3F0F0] border-b border-[#D4D7C5]">
                    <img
                      src={event.imageUrl}
                      alt={event.imageAlt || event.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#062535]/70 via-transparent to-transparent" />
                    <span className="absolute top-3 left-3 rounded-md bg-[#09384E]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#C39F58]">
                      {event.category}
                    </span>
                    <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-[#FAFBF4]/95 px-2.5 py-1 font-mono text-[11px] font-bold text-[#09384E]">
                      <Calendar className="w-3.5 h-3.5 text-[#D84F29]" />
                      <span>{event.dateRange}</span>
                    </div>
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-3">
                  <div>
                    <h4 className="font-display text-2xl sm:text-3xl tracking-[0.03em] text-[#09384E] leading-tight">
                      {event.name}
                    </h4>
                    {event.location && (
                      <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#1B576E]">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#D84F29]" />
                        <span>{event.location}</span>
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-[#2D4E5E] leading-relaxed">{event.description}</p>

                  {event.insiderTip && (
                    <div className="rounded-xl bg-[#E3F0F0] border border-[#CBE3E6] p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                        <Sparkles className="w-3.5 h-3.5 text-[#8C6B2C]" />
                        <span>Crew Insider Play</span>
                      </div>
                      <p className="text-xs text-[#09384E] leading-relaxed">{event.insiderTip}</p>
                    </div>
                  )}
                </div>
              </div>

              {event.url && (
                <div className="px-5 sm:px-6 pb-5 pt-1">
                  <a
                    href={event.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#09384E] hover:text-[#FAFBF4] hover:border-[#09384E] px-4 py-2 font-mono text-xs font-bold text-[#09384E] transition-colors"
                  >
                    <span>Official Event Guide &amp; Details</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* 3. TOP RESTAURANTS, BEACH CLUBS & BARS */}
      <section id="destination-restaurants" className="space-y-5 scroll-mt-28">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              Curated Dining &amp; Nightlife &bull; Cliffside Tables to Barefoot Gems
            </p>
            <h3 className="font-display text-3xl sm:text-4xl tracking-[0.03em] text-[#09384E]">
              WHERE TO EAT, DRINK &amp; CELEBRATE IN {shortName.toUpperCase()}
            </h3>
          </div>

          {/* Interactive Vibe Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {availableCategories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold transition-colors border ${
                    active
                      ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                      : 'bg-[#FAFBF4] text-[#2D4E5E] border-[#D4D7C5] hover:border-[#09384E]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRestaurants.map((spot) => (
            <article
              key={spot.name}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm hover:border-[#B08B4B] transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E3F0F0] border-b border-[#D4D7C5]">
                  <img
                    src={spot.imageUrl}
                    alt={spot.imageAlt}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#062535]/70 via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 rounded-md bg-[#FAFBF4]/95 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#09384E]">
                    {spot.vibeTag}
                  </span>
                  <span className="absolute top-3 right-3 rounded-md bg-[#09384E]/95 px-2.5 py-1 font-mono text-xs font-bold text-[#C39F58]">
                    {spot.priceTier}
                  </span>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center gap-1.5 text-[11px] font-semibold text-[#FAFBF4]">
                    <MapPin className="w-3.5 h-3.5 text-[#C39F58] shrink-0" />
                    <span className="truncate">{spot.neighborhood}</span>
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <div>
                    <h4 className="font-display text-2xl tracking-[0.03em] text-[#09384E] leading-tight">
                      {spot.name}
                    </h4>
                    <p className="font-mono text-[11px] font-semibold text-[#1B576E] mt-0.5">
                      {spot.cuisine}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">{spot.description}</p>

                  <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-3 space-y-1">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C]">
                      <Star className="w-3 h-3 text-[#D84F29]" />
                      <span>Must Order</span>
                    </div>
                    <p className="text-xs font-semibold text-[#09384E] leading-snug">{spot.mustOrder}</p>
                  </div>

                  <div className="flex items-start gap-2 text-xs text-[#2D4E5E]">
                    <Clock className="w-3.5 h-3.5 text-[#1B7A5E] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#09384E]">Pro Booking Tip:</strong> {spot.reservationTip}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2">
                <a
                  href={spot.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#09384E] hover:bg-[#D84F29] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#FAFBF4] transition-colors"
                >
                  <span>Visit Restaurant &amp; Reserve</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </article>
          ))}
        </div>

        {/* Harbor Signature Libation & Local Dish Callout */}
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] flex items-center justify-center shrink-0">
                <GlassWater className="w-5 h-5 text-[#8C6B2C]" />
              </div>
              <div>
                <span className="text-[10px] text-[#53717F] uppercase font-mono font-bold tracking-wider block">
                  Signature Harbor Libation
                </span>
                <span className="font-bold text-[#09384E]">{familyGuide.signatureDrink}</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-5 h-5 text-[#1B7A5E]" />
              </div>
              <div>
                <span className="text-[10px] text-[#53717F] uppercase font-mono font-bold tracking-wider block">
                  Signature Local Dish
                </span>
                <span className="font-bold text-[#09384E]">{familyGuide.signatureDish}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SPECIAL INSIDER TIPS */}
      <section id="destination-tips" className="space-y-4 scroll-mt-28">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            Know Before You Land &bull; Skip Tourist Traps
          </p>
          <h3 className="font-display text-3xl sm:text-4xl tracking-[0.03em] text-[#09384E]">
            SPECIAL INSIDER TIPS FOR {shortName.toUpperCase()}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {lifestyle.insiderTips.map((item, idx) => {
            const Icon = TIP_ICON_MAP[item.category] ?? Lightbulb;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 shadow-sm flex flex-col gap-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#E3F0F0] border border-[#CBE3E6] flex items-center justify-center text-[#09384E] shrink-0">
                    <Icon className="w-4 h-4 text-[#1B576E]" />
                  </div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                    {item.category}
                  </span>
                </div>
                <h4 className="text-base font-bold text-[#09384E] leading-snug">{item.title}</h4>
                <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">{item.tip}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. MUST-DO ADVENTURES ASHORE & ON THE WATER */}
      <section id="destination-adventures" className="space-y-4 scroll-mt-28">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#1B7A5E]">
            By Sail, Tender &amp; Foot &bull; High-Energy Highlights
          </p>
          <h3 className="font-display text-3xl sm:text-4xl tracking-[0.03em] text-[#09384E]">
            MUST-DO ADVENTURES IN {shortName.toUpperCase()}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {enrichedAdventures.map((adv, idx) => (
            <article
              key={idx}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm hover:border-[#1B7A5E] transition-colors flex flex-col justify-between"
            >
              <div>
                {adv.imageUrl && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E3F0F0] border-b border-[#D4D7C5]">
                    <img
                      src={adv.imageUrl}
                      alt={adv.imageAlt || adv.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#062535]/65 via-transparent to-transparent" />
                    <span className="absolute top-3 left-3 rounded-md bg-[#1B7A5E] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4]">
                      {adv.tag}
                    </span>
                    {adv.bestTime && (
                      <div className="absolute bottom-2.5 left-3 right-3 inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#FAFBF4]">
                        <Sun className="w-3.5 h-3.5 text-[#C39F58] shrink-0" />
                        <span className="truncate">{adv.bestTime}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-5 space-y-2.5">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#E3F0F0] border border-[#CBE3E6] flex items-center justify-center text-[#09384E] shrink-0 mt-0.5">
                      <Sailboat className="w-4 h-4 text-[#1B576E]" />
                    </div>
                    <div>
                      <h4 className="font-display text-2xl tracking-[0.03em] text-[#09384E] leading-tight">
                        {adv.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed mt-1">{adv.desc}</p>
                    </div>
                  </div>

                  {adv.proTip && (
                    <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-3 text-xs text-[#2D4E5E] leading-relaxed">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C] mr-1.5">
                        Skipper Note:
                      </span>
                      {adv.proTip}
                    </div>
                  )}
                </div>
              </div>

              {adv.url && (
                <div className="px-5 pb-5 pt-1">
                  <a
                    href={adv.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#1B576E] hover:text-[#D84F29] transition-colors"
                  >
                    <span>Explore Experience &amp; Local Guide</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* 6. IDEAL 3-DAY GAME PLAN */}
      <section className="rounded-2xl bg-[#09384E] text-[#FAFBF4] p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
            How to Do It Right &bull; Long Weekend Blueprint
          </p>
          <h3 className="font-display text-3xl sm:text-4xl tracking-[0.03em] text-[#FAFBF4]">
            3 PERFECT DAYS WITH S/V SUR LA MER IN {shortName.toUpperCase()}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {lifestyle.idealThreeDayFlow.map((step) => (
            <div
              key={step.dayLabel}
              className="rounded-xl border border-[#1B576E] bg-[#062535] p-5 space-y-2"
            >
              <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#C39F58]">
                <Navigation className="w-3.5 h-3.5 text-[#D84F29]" />
                <span>{step.dayLabel}</span>
              </div>
              <h4 className="font-display text-2xl tracking-[0.03em] text-[#FAFBF4] leading-tight">
                {step.title}
              </h4>
              <p className="text-xs sm:text-sm text-[#CBE3E6] leading-relaxed">{step.plan}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. CURATED HARBORFRONT STAYS */}
      <section id="destination-stays" className="space-y-4 scroll-mt-28">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#1B576E]">
            Steps from the Dinghy Dock &bull; Hand-Picked Waterfront Properties
          </p>
          <h3 className="font-display text-3xl sm:text-4xl tracking-[0.03em] text-[#09384E]">
            WHERE TO STAY IN {shortName.toUpperCase()}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {enrichedLodging.map((lodge, idx) => (
            <article
              key={idx}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm hover:border-[#1B576E] transition-colors flex flex-col justify-between"
            >
              <div>
                {lodge.imageUrl && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E3F0F0] border-b border-[#D4D7C5]">
                    <img
                      src={lodge.imageUrl}
                      alt={lodge.imageAlt}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#062535]/65 via-transparent to-transparent" />
                    {lodge.vibeTag && (
                      <span className="absolute top-3 left-3 rounded-md bg-[#FAFBF4]/95 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#09384E]">
                        {lodge.vibeTag}
                      </span>
                    )}
                    <span className="absolute top-3 right-3 font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-[#09384E] text-[#C39F58]">
                      {lodge.priceTier}
                    </span>
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-2.5">
                  <h4 className="font-display text-2xl sm:text-3xl tracking-[0.03em] text-[#09384E] leading-tight">
                    {lodge.name}
                  </h4>
                  <div className="flex items-center gap-1.5 text-xs text-[#1B7A5E] font-semibold">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{lodge.distanceToBoat}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">{lodge.description}</p>
                  {lodge.highlight && (
                    <div className="rounded-xl bg-[#E3F0F0] border border-[#CBE3E6] px-3.5 py-2.5 text-xs font-semibold text-[#09384E]">
                      {lodge.highlight}
                    </div>
                  )}
                </div>
              </div>

              {lodge.bookingUrl && (
                <div className="px-5 sm:px-6 pb-5 pt-1">
                  <a
                    href={lodge.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-[#09384E] bg-[#FAFBF4] hover:bg-[#09384E] hover:text-[#FAFBF4] px-4 py-2 font-mono text-xs font-bold text-[#09384E] transition-colors"
                  >
                    <span>Inspect Property &amp; Check Rates</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* 8. FLY-IN LOGISTICS & SECURE LEAVE-THE-BOAT MARINA */}
      <section
        id="destination-logistics"
        className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 shadow-sm space-y-4 scroll-mt-28"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#1B576E]">
            <Plane className="w-4 h-4 shrink-0" />
            <span>Guest &amp; Crew Fly-In Logistics &amp; Safe Marina Base</span>
          </div>
          <Link
            href="/ports?view=hubs"
            className="text-xs font-medium text-[#1B576E] hover:text-[#D84F29] underline decoration-[#C39F58] underline-offset-4 inline-flex items-center gap-1 transition-colors"
          >
            <span>All {SECURE_MARINA_HUBS.length} Safe Marinas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Card 1: Primary & Backup Airport */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center gap-2 text-[#53717F] text-[11px] uppercase font-mono">
              <Plane className="w-3.5 h-3.5 text-[#1B576E]" />
              <span>Primary &amp; Backup Airport</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-[#09384E] px-2 py-0.5 font-mono text-xs font-bold text-[#FAFBF4] tracking-wider tabular-nums">
                {travelHub.primaryAirport.code}
              </span>
              <span className="text-sm font-bold text-[#09384E] leading-snug">
                {travelHub.primaryAirport.name}
              </span>
            </div>
            {travelHub.primaryAirport.usPreclearance && (
              <span className="inline-block rounded bg-[#E3F0F0] text-[#1B576E] border border-[#CBE3E6] px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                US Customs Preclearance
              </span>
            )}
            {travelHub.backupAirport ? (
              <div className="pt-1 border-t border-[#D4D7C5]/70 space-y-1">
                <p className="text-[11px] text-[#2D4E5E] font-mono tabular-nums">
                  Backup: <strong className="text-[#09384E]">{travelHub.backupAirport.code}</strong> ({travelHub.backupAirport.transferDuration})
                </p>
                {travelHub.backupAirport.usPreclearance && (
                  <span className="inline-block rounded bg-[#E3F0F0] text-[#1B576E] border border-[#CBE3E6] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase">
                    {travelHub.backupAirport.code} &middot; US Preclearance
                  </span>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[#53717F]">
                Primary commercial gateway for {shortName}
              </p>
            )}
          </div>

          {/* Card 2: CA & US East Flight Times */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#53717F] text-[11px] uppercase font-mono">
                <Clock className="w-3.5 h-3.5 text-[#8C6B2C]" />
                <span>Commercial Flight Times</span>
              </div>
              {travelHub.primaryAirport.nonstopFromCa && (
                <span className="rounded bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase">
                  CA Nonstop
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#53717F] block">
                  CA (SBA / LAX)
                </span>
                <p className="text-xs font-bold text-[#09384E] font-mono tabular-nums leading-snug">
                  {travelHub.flightFromCa}
                </p>
              </div>
              <div className="pt-1 border-t border-[#D4D7C5]/70">
                <span className="font-mono text-[10px] uppercase text-[#53717F] block">
                  US East (JFK / MIA / BOS)
                </span>
                <p className="text-xs font-semibold text-[#2D4E5E] font-mono tabular-nums leading-snug">
                  {travelHub.flightFromUsEast}
                </p>
              </div>
            </div>
          </div>

          {/* Card 3: Door-to-Dock Transfer */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center gap-2 text-[#53717F] text-[11px] uppercase font-mono">
              {travelHub.primaryAirport.transferMode === 'hopper-or-ferry' ? (
                <Ship className="w-3.5 h-3.5 text-[#1B576E]" />
              ) : travelHub.primaryAirport.transferMode === 'walk' ? (
                <Navigation className="w-3.5 h-3.5 text-[#1B7A5E]" />
              ) : (
                <Car className="w-3.5 h-3.5 text-[#1B7A5E]" />
              )}
              <span>Door-to-Dock Transfer</span>
            </div>
            <p className="text-sm font-bold text-[#09384E] font-mono tabular-nums leading-snug">
              {travelHub.primaryAirport.transferDuration}
            </p>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              {travelHub.primaryAirport.transferNote}
            </p>
          </div>
        </div>

        {/* Compact Secure Leave-the-Boat Marina Base Inset Card */}
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
              SECURE LEAVE-THE-BOAT MARINA BASE &bull; 49&apos; LOA / 7.0&apos; DRAFT CLEARED
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {travelHub.canLeaveBoatAtMilestone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span>Safe at Milestone</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D84F29]/12 text-[#BD3F1D] border border-[#D84F29]/30 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                  <ShieldAlert className="w-3 h-3 shrink-0" />
                  <span>Detour Required</span>
                </span>
              )}

              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums border ${
                  primaryMarina.detourType === 'on-route'
                    ? 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/30'
                    : 'bg-[#B08B4B]/20 text-[#8C6B2C] border-[#B08B4B]/40'
                }`}
              >
                {primaryMarina.detourType === 'on-route' ? 'ON-ROUTE' : 'DETOUR'} &middot;{' '}
                {primaryMarina.detourLabel}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
            <div className="lg:col-span-7 space-y-2 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h4 className="text-base font-bold text-[#09384E]">{primaryMarina.name}</h4>
                <span className="font-mono text-[11px] text-[#53717F]">
                  {primaryMarina.location}, {primaryMarina.country}
                </span>
              </div>
              <p className="text-xs text-[#2D4E5E] leading-relaxed">
                {travelHub.leaveBoatVerdict}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FAFBF4] border border-[#D4D7C5] px-2 py-0.5 text-[#09384E] font-bold tabular-nums">
                  <Anchor className="w-3 h-3 text-[#1B576E] shrink-0" />
                  <span>
                    Max {primaryMarina.maxDraftFt}&apos; draft / {primaryMarina.maxLoaFt}&apos; LOA
                  </span>
                </span>
                {primaryMarina.haulOutAvailable && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#1B7A5E]/10 border border-[#1B7A5E]/30 px-2 py-0.5 text-[#1B7A5E] font-bold">
                    <Wrench className="w-3 h-3 shrink-0" />
                    <span>Haul-Out</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FAFBF4] border border-[#D4D7C5] px-2 py-0.5 text-[#2D4E5E] tabular-nums">
                  <Plane className="w-3 h-3 text-[#1B576E] shrink-0" />
                  <span>
                    {primaryMarina.nearestAirportCode} &middot; {primaryMarina.airportTransfer}
                  </span>
                </span>
                {primaryMarina.securityHighlights.slice(0, 2).map((highlight) => (
                  <span
                    key={highlight}
                    className="inline-flex items-center gap-1 rounded-md bg-[#FAFBF4] border border-[#D4D7C5] px-2 py-0.5 text-[#2D4E5E]"
                  >
                    <ShieldCheck className="w-3 h-3 text-[#1B7A5E] shrink-0" />
                    <span>{highlight}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#E3F0F0]/80 border border-[#CBE3E6] p-3.5 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                <Hotel className="w-3.5 h-3.5 shrink-0" />
                <span>{primaryMarina.attachedStay.label}</span>
              </div>
              <p className="text-sm font-bold text-[#09384E] leading-snug">
                {primaryMarina.attachedStay.propertyName}
              </p>
              <p className="text-xs text-[#2D4E5E] leading-snug">
                {primaryMarina.attachedStay.detail}
              </p>
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#D4D7C5] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href={primaryMarina.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#1B576E] hover:text-[#D84F29] transition-colors"
              >
                <span>Inspect {primaryMarina.name}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {alternateMarinas[0] && (
                <span className="font-mono text-[11px] text-[#53717F] tabular-nums">
                  Backup: <strong className="text-[#09384E]">{alternateMarinas[0].name}</strong> ({alternateMarinas[0].detourLabel})
                </span>
              )}
            </div>

            <Link
              href="/ports?view=hubs"
              className="text-xs font-medium text-[#1B576E] hover:text-[#D84F29] underline decoration-[#C39F58] underline-offset-4 inline-flex items-center gap-1 transition-colors"
            >
              <span>12 Airports &amp; {SECURE_MARINA_HUBS.length} Safe Marinas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="pt-3.5 border-t border-[#E5E7D8] flex flex-wrap items-center justify-between gap-3 text-xs text-[#2D4E5E]">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#8C6B2C]" />
            <span className="font-bold text-[#09384E]">Optimal Visiting Window: </span>
            <span>{familyGuide.bestMeetDays}</span>
          </div>
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#1B7A5E]" />
            <span className="font-bold text-[#09384E]">Est. Daily Budget: </span>
            <span className="font-mono text-[#1B7A5E] font-bold tabular-nums">
              ${familyGuide.estDailyBudgetUsd} USD/day
            </span>
          </div>
        </div>
      </section>

      {/* 9. RENDEZVOUS CTA */}
      <div className="rounded-2xl border-2 border-[#B08B4B] bg-[#FAFBF4] p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
        <div className="space-y-1.5 text-center md:text-left">
          <h3 className="font-display text-3xl tracking-[0.04em] text-[#09384E]">
            MEET S/V SUR LA MER IN {shortName.toUpperCase()}
          </h3>
          <p className="text-sm text-[#2D4E5E] max-w-xl">
            Fly in, check into a harborfront suite, and step aboard for sunset sails, cliffside dinners, reef swims, and festival nights.
          </p>
        </div>
        <Link
          href={`/join?port=${slug}`}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors text-sm whitespace-nowrap shrink-0"
        >
          <span>Claim Port Visit in {shortName}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* FULL-SCREEN PHOTO LIGHTBOX MODAL */}
      {lightboxIndex !== null && gallery[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-[#062535]/95 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo gallery for ${shortName}`}
          onClick={closeLightbox}
        >
          <div
            className="relative max-w-5xl w-full rounded-2xl overflow-hidden border border-[#1B576E] bg-[#09384E] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close photo viewer"
              className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-[#062535]/85 hover:bg-[#D84F29] text-[#FAFBF4] flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative aspect-[16/10] w-full bg-[#062535] flex items-center justify-center">
              <img
                src={gallery[lightboxIndex].imageUrl}
                alt={gallery[lightboxIndex].caption}
                className="h-full w-full object-contain"
              />
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevPhoto}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#062535]/85 hover:bg-[#D84F29] text-[#FAFBF4] flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextPhoto}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#062535]/85 hover:bg-[#D84F29] text-[#FAFBF4] flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#09384E] text-[#FAFBF4] border-t border-[#1B576E]">
              <div className="space-y-0.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C39F58]">
                  {gallery[lightboxIndex].locationTag}
                </span>
                <p className="text-sm text-[#FAFBF4]">{gallery[lightboxIndex].caption}</p>
              </div>
              <span className="font-mono text-xs text-[#CBE3E6] shrink-0 tabular-nums">
                {lightboxIndex + 1} / {gallery.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
