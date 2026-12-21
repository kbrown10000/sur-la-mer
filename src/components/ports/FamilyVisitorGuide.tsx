'use client';

import React from 'react';
import Link from 'next/link';
import { CanonicalPort } from '@/types/ports';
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
} from 'lucide-react';

interface FamilyVisitorGuideProps {
  port: CanonicalPort;
}

export default function FamilyVisitorGuide({ port }: FamilyVisitorGuideProps) {
  const { familyGuide, seasonalEvents, shortName, slug } = port;

  return (
    <div className="space-y-8">
      {/* Fly-in Logistics */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#1B576E]">
          <Plane className="w-4 h-4" />
          <span>Guest &amp; Family Fly-In Logistics</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
            <div className="flex items-center gap-2 text-[#53717F] text-[11px] uppercase font-mono mb-1.5">
              <Plane className="w-3.5 h-3.5 text-[#1B576E]" />
              <span>Nearest Airport</span>
            </div>
            <p className="text-base font-bold text-[#09384E] font-mono">{familyGuide.nearestAirport}</p>
            <p className="text-[11px] text-[#53717F] mt-1">Direct / hub connections</p>
          </div>

          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
            <div className="flex items-center gap-2 text-[#53717F] text-[11px] uppercase font-mono mb-1.5">
              <Clock className="w-3.5 h-3.5 text-[#8C6B2C]" />
              <span>Flight Time from CA</span>
            </div>
            <p className="text-base font-bold text-[#09384E] font-mono">{familyGuide.flightTimeFromCa}</p>
            <p className="text-[11px] text-[#53717F] mt-1">Average commercial routing</p>
          </div>

          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
            <div className="flex items-center gap-2 text-[#53717F] text-[11px] uppercase font-mono mb-1.5">
              <Car className="w-3.5 h-3.5 text-[#1B7A5E]" />
              <span>Harbor Transfer</span>
            </div>
            <p className="text-xs font-semibold text-[#09384E] leading-snug">{familyGuide.airportTransfer}</p>
            <p className="text-[11px] text-[#1B7A5E] font-medium mt-1">Steps to the dinghy dock</p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E5E7D8] flex flex-wrap items-center justify-between gap-3 text-xs text-[#2D4E5E]">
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
      </div>

      {/* Seasonal Events & Festivals */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#8C6B2C]">
          <Sparkles className="w-4 h-4" />
          <span>Seasonal Arrival Events &amp; Festivals ({port.arrivalWindow})</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {seasonalEvents.map((event, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 shadow-sm hover:border-[#987B48] transition-colors space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-2xl tracking-[0.03em] text-[#09384E] leading-tight">
                  {event.name}
                </h4>
                <span className="rounded-md bg-[#F2F4E7] border border-[#C8B484] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#8C6B2C] shrink-0">
                  {event.category}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[#1B576E] font-mono font-semibold">
                <Calendar className="w-3.5 h-3.5" />
                <span>{event.dateRange}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">{event.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Curated Harborfront Lodging */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#1B576E]">
          <Hotel className="w-4 h-4" />
          <span>Curated Harborfront Places to Stay (Steps from the Boat)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {familyGuide.lodging.map((lodge, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 shadow-sm hover:border-[#1B576E] transition-colors flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-2xl tracking-[0.03em] text-[#09384E] leading-tight">
                    {lodge.name}
                  </h4>
                  <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#09384E] text-[#C39F58]">
                    {lodge.priceTier}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#1B7A5E] font-semibold">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{lodge.distanceToBoat}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">{lodge.description}</p>
              </div>
              {lodge.bookingUrl && (
                <a
                  href={lodge.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#1B576E] hover:text-[#D84F29] pt-1"
                >
                  <span>Inspect Waterfront Property</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Top Adventures */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#1B7A5E]">
          <Compass className="w-4 h-4" />
          <span>Must-Do Adventures Ashore &amp; On the Water in {shortName}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {familyGuide.adventures.map((adv, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 shadow-sm flex items-start gap-4"
            >
              <div className="w-11 h-11 rounded-xl bg-[#E3F0F0] border border-[#A5CED4] flex items-center justify-center text-[#09384E] shrink-0">
                <Sailboat className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <span className="inline-block font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F2F4E7] text-[#1B7A5E] border border-[#D4D7C5]">
                  {adv.tag}
                </span>
                <h4 className="text-sm font-bold text-[#09384E]">{adv.title}</h4>
                <p className="text-xs text-[#2D4E5E] leading-relaxed">{adv.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Culinary & Libations */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4 font-mono text-xs font-bold uppercase tracking-wider text-[#8C6B2C]">
          <UtensilsCrossed className="w-4 h-4" />
          <span>Local Flavor &amp; Harbor Traditions</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 flex items-center gap-3">
            <GlassWater className="w-7 h-7 text-[#8C6B2C] shrink-0" />
            <div>
              <span className="text-[11px] text-[#53717F] uppercase font-mono block">Signature Harbor Libation</span>
              <span className="font-bold text-[#09384E]">{familyGuide.signatureDrink}</span>
            </div>
          </div>
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 flex items-center gap-3">
            <UtensilsCrossed className="w-7 h-7 text-[#1B7A5E] shrink-0" />
            <div>
              <span className="text-[11px] text-[#53717F] uppercase font-mono block">Signature Local Dish</span>
              <span className="font-bold text-[#09384E]">{familyGuide.signatureDish}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Rendezvous CTA */}
      <div className="rounded-2xl border-2 border-[#B08B4B] bg-[#FAFBF4] p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
        <div className="space-y-1.5 text-center md:text-left">
          <h3 className="font-display text-3xl tracking-[0.04em] text-[#09384E]">
            MEET S/V SUR LA MER IN {shortName.toUpperCase()}
          </h3>
          <p className="text-sm text-[#2D4E5E] max-w-xl">
            Fly in, check into a harborfront suite, and step aboard for sunset dinghy cruises, reef swims, and festival nights.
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
    </div>
  );
}
