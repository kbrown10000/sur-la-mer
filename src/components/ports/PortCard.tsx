'use client';

import React from 'react';
import Link from 'next/link';
import { CanonicalPort } from '@/types/ports';
import PassportStampSVG from './PassportStampSVG';
import {
  MapPin,
  Calendar,
  Compass,
  Wind,
  Anchor,
  Sparkles,
  ArrowRight,
  UserPlus,
} from 'lucide-react';

interface PortCardProps {
  port: CanonicalPort;
}

export default function PortCard({ port }: PortCardProps) {
  const {
    slug,
    orderNumber,
    shortName,
    name,
    region,
    coordinates,
    arrivalWindow,
    legNM,
    cumNM,
    prevailingWind,
    funIndex,
    tagline,
    anchorages,
    seasonalEvents,
    palette,
  } = port;

  const primaryEvent = seasonalEvents[0];

  return (
    <div className="group relative bg-[#0b2239] border border-[#1e3a54] hover:border-sky-400/60 rounded-3xl overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-sky-950/50 flex flex-col justify-between">
      {/* Top Gradient Accent Strip */}
      <div
        className="h-2 w-full bg-gradient-to-r"
        style={{
          backgroundImage: `linear-gradient(to right, ${palette.primary}, ${palette.secondary}, ${palette.accent})`,
        }}
      />

      <div className="p-6">
        {/* Header: Order Number, Coordinates & Arrival Window */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span
              className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold border"
              style={{
                backgroundColor: `${palette.primary}15`,
                color: palette.primary,
                borderColor: `${palette.primary}40`,
              }}
            >
              PORT {orderNumber}
            </span>
            <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-sky-400 shrink-0" />
              <span className="truncate max-w-[120px] sm:max-w-none">{coordinates.formatted}</span>
            </span>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-900 border border-slate-700/80 text-amber-300 whitespace-nowrap">
            <Calendar className="w-3 h-3 text-amber-400" />
            <span>{arrivalWindow}</span>
          </span>
        </div>

        {/* Center Section: Passport Stamp & Port Details */}
        <div className="flex items-start gap-4 mb-4">
          {/* Circular Stamp Thumbnail */}
          <div className="shrink-0 transition-transform duration-300 group-hover:scale-105">
            <PassportStampSVG slug={slug} size={92} />
          </div>

          {/* Port Titles & Region */}
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-bold text-slate-100 group-hover:text-sky-300 transition-colors truncate">
              {shortName}
            </h3>
            <p className="text-xs text-sky-400 font-medium truncate mb-1">
              {region}
            </p>
            <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
              {tagline}
            </p>
          </div>
        </div>

        {/* Key Metrics: Leg NM, Prevailing Wind, Fun Index */}
        <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-800/80 text-xs mb-4">
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase font-mono">Distance</span>
            <span className="font-bold font-mono text-slate-100">{legNM} NM</span>
            <span className="text-[10px] text-slate-400">{cumNM} NM Total</span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase font-mono">Wind</span>
            <span className="font-bold font-mono text-sky-300 truncate" title={prevailingWind}>
              {prevailingWind.split(' ')[0]} {prevailingWind.split(' ')[1]}
            </span>
            <span className="text-[10px] text-slate-400 truncate" title={prevailingWind}>
              {prevailingWind}
            </span>
          </div>

          <div className="flex flex-col items-end">
            <span className="text-[10px] text-slate-400 uppercase font-mono">Fun Index</span>
            <span className="font-bold font-mono text-amber-400">{funIndex}/100</span>
            <span className="text-[10px] text-emerald-400 flex items-center gap-0.5">
              <Anchor className="w-2.5 h-2.5" />
              <span>{anchorages.length} stops</span>
            </span>
          </div>
        </div>

        {/* Seasonal Event Teaser */}
        {primaryEvent && (
          <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-3 flex items-start gap-2.5 text-xs mb-4">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-amber-200 font-semibold truncate block">
                {primaryEvent.name}
              </span>
              <p className="text-slate-400 text-[11px] line-clamp-1">
                {primaryEvent.description}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Action Footer: Explore Dossier & Quick Join */}
      <div className="p-4 bg-[#081726] border-t border-[#1e3a54] flex items-center justify-between gap-3">
        <Link
          href={`/ports/${slug}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold text-sky-300 hover:text-white bg-sky-950/60 hover:bg-sky-900/80 border border-sky-800/60 transition-all"
        >
          <span>Port Dossier</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>

        <Link
          href={`/join?port=${slug}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 transition-all shadow-md shadow-amber-500/10 whitespace-nowrap"
          title={`Join S/V Sur La Mer in ${shortName}`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Claim Berth</span>
        </Link>
      </div>
    </div>
  );
}
