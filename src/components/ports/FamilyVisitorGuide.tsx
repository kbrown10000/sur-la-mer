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
} from 'lucide-react';

interface FamilyVisitorGuideProps {
  port: CanonicalPort;
}

export default function FamilyVisitorGuide({ port }: FamilyVisitorGuideProps) {
  const { familyGuide, seasonalEvents, shortName, slug } = port;

  return (
    <div className="space-y-8">
      {/* Top Banner: Airport & Fly-in Logistics */}
      <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-6 shadow-xl">
        <div className="flex items-center gap-2 mb-4 text-sky-400 font-mono text-xs uppercase tracking-widest">
          <Plane className="w-4 h-4 text-sky-400" />
          <span>Guest & Family Fly-In Logistics</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-4">
            <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono mb-1.5">
              <Plane className="w-4 h-4 text-sky-400" />
              <span>Nearest Airport</span>
            </div>
            <p className="text-base font-bold text-slate-100 font-mono">
              {familyGuide.nearestAirport}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Direct / Hub connections</p>
          </div>

          <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-4">
            <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono mb-1.5">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Flight Time from CA</span>
            </div>
            <p className="text-base font-bold text-slate-100 font-mono">
              {familyGuide.flightTimeFromCa}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Average commercial routing</p>
          </div>

          <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-4">
            <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-mono mb-1.5">
              <Car className="w-4 h-4 text-emerald-400" />
              <span>Harbor Transfer</span>
            </div>
            <p className="text-xs font-semibold text-slate-200 leading-snug">
              {familyGuide.airportTransfer}
            </p>
            <p className="text-[11px] text-emerald-400 mt-1">Steps to the dinghy dock</p>
          </div>
        </div>

        {/* Best Days & Daily Budget Bar */}
        <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Calendar className="w-4 h-4 text-amber-400" />
            <span className="font-semibold text-amber-200">Optimal Visiting Window: </span>
            <span>{familyGuide.bestMeetDays}</span>
          </div>

          <div className="flex items-center gap-2 text-slate-300">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold text-emerald-200">Est. Daily Budget: </span>
            <span className="font-mono text-emerald-400 font-bold">${familyGuide.estDailyBudgetUsd} USD/day</span>
          </div>
        </div>
      </div>

      {/* Seasonal Events & Festivals During Arrival Window */}
      <div>
        <div className="flex items-center gap-2 mb-4 text-amber-400 font-mono text-xs uppercase tracking-widest">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>Real Seasonal Events & Festivals ({port.arrivalWindow})</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {seasonalEvents.map((event, idx) => (
            <div
              key={idx}
              className="bg-[#0b2239] border border-[#1e3a54] hover:border-amber-500/50 rounded-2xl p-5 transition-all shadow-md flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h4 className="text-base font-bold text-slate-100">{event.name}</h4>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-950/80 border border-amber-600/40 text-amber-300">
                    {event.category}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-sky-300 font-mono mb-2">
                  <Calendar className="w-3.5 h-3.5 text-sky-400" />
                  <span>{event.dateRange}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {event.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Curated Harborfront Lodging (Steps from the Boat) */}
      <div>
        <div className="flex items-center gap-2 mb-4 text-sky-400 font-mono text-xs uppercase tracking-widest">
          <Hotel className="w-4 h-4 text-sky-400" />
          <span>Curated Harborfront Lodging (Steps from Boat)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {familyGuide.lodging.map((lodge, idx) => (
            <div
              key={idx}
              className="bg-[#0b2239] border border-[#1e3a54] hover:border-sky-400/50 rounded-2xl p-5 transition-all shadow-md flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h4 className="text-base font-bold text-slate-100">{lodge.name}</h4>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-amber-300">
                    {lodge.priceTier}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-emerald-300 font-medium mb-2.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{lodge.distanceToBoat}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {lodge.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Family Adventures & Experiences */}
      <div>
        <div className="flex items-center gap-2 mb-4 text-emerald-400 font-mono text-xs uppercase tracking-widest">
          <Compass className="w-4 h-4 text-emerald-400" />
          <span>Must-Do Adventures in {shortName}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {familyGuide.adventures.map((adv, idx) => (
            <div
              key={idx}
              className="bg-[#081726] border border-[#1e3a54] hover:border-emerald-500/50 rounded-2xl p-5 transition-all flex items-start gap-4"
            >
              <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-2xl shrink-0">
                {adv.icon}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/60">
                    {adv.tag}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-100">{adv.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{adv.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Local Flavors: Signature Dish & Cocktail */}
      <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4 text-amber-400 font-mono text-xs uppercase tracking-widest">
          <UtensilsCrossed className="w-4 h-4 text-amber-400" />
          <span>Local Flavor & Culinary Traditions</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="bg-[#081726] border border-amber-900/30 rounded-xl p-4 flex items-center gap-3">
            <GlassWater className="w-8 h-8 text-amber-400 shrink-0" />
            <div>
              <span className="text-xs text-slate-400 uppercase font-mono block">Signature Harbor Libation</span>
              <span className="font-bold text-slate-100">{familyGuide.signatureDrink}</span>
            </div>
          </div>

          <div className="bg-[#081726] border border-amber-900/30 rounded-xl p-4 flex items-center gap-3">
            <UtensilsCrossed className="w-8 h-8 text-emerald-400 shrink-0" />
            <div>
              <span className="text-xs text-slate-400 uppercase font-mono block">Signature Local Dish</span>
              <span className="font-bold text-slate-100">{familyGuide.signatureDish}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Claim CTA Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-[#0b2239] to-sky-950 border border-emerald-500/40 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold border border-emerald-400/30">
            <span>Visitor & Rendezvous Berth</span>
          </div>
          <h3 className="text-xl md:text-2xl font-bold text-slate-100">
            Meet S/V Sur La Mer in {shortName}
          </h3>
          <p className="text-sm text-slate-300 max-w-xl">
            Fly in, check into harborfront suites, and join us for dinghy sunset cocktail cruises, swimming, and port exploration.
          </p>
        </div>
        <Link
          href={`/join?port=${slug}`}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-slate-950 bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 hover:from-emerald-300 hover:to-teal-200 transition-all duration-200 shadow-lg shadow-emerald-500/20 text-sm whitespace-nowrap shrink-0 group"
        >
          <span>Claim Port Visit in {shortName}</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
