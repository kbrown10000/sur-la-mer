'use client';

import React from 'react';
import Link from 'next/link';
import { CanonicalPort } from '@/types/ports';
import PassportStampSVG from './PassportStampSVG';
import { MapPin, Calendar, Anchor, Sparkles, ArrowRight, UserPlus } from 'lucide-react';

interface PortCardProps {
  port: CanonicalPort;
}

export default function PortCard({ port }: PortCardProps) {
  const {
    slug,
    orderNumber,
    shortName,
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
    <div className="group relative rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden transition-all duration-200 hover:border-[#987B48] hover:shadow-lg flex flex-col justify-between">
      {/* Per-Port Signature Micro-Brand Ribbon */}
      <div
        className="h-2 w-full"
        style={{
          backgroundImage: `linear-gradient(to right, ${palette.primary}, ${palette.secondary}, ${palette.accent})`,
        }}
      />

      <div className="p-5 sm:p-6 space-y-4">
        {/* Header: Milestone Index, Coordinates & Arrival Window */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="rounded-md bg-[#09384E] px-2 py-0.5 font-mono text-[11px] font-bold text-[#FAFBF4] tabular-nums shrink-0">
              #{orderNumber}
            </span>
            <span className="font-mono text-[11px] text-[#53717F] flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 text-[#8C6B2C] shrink-0" />
              <span className="truncate">{coordinates.formatted}</span>
            </span>
          </div>

          <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#F2F4E7] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#09384E] whitespace-nowrap">
            <Calendar className="w-3 h-3 text-[#8C6B2C]" />
            <span>{arrivalWindow}</span>
          </span>
        </div>

        {/* Passport Stamp & Port Identity */}
        <div className="flex items-start gap-4">
          <div className="shrink-0 transition-transform duration-300 group-hover:scale-105">
            <PassportStampSVG slug={slug} size={90} />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="font-display text-2xl sm:text-3xl tracking-[0.03em] text-[#09384E] group-hover:text-[#D84F29] transition-colors truncate leading-tight">
              {shortName}
            </h3>
            <p className="font-mono text-[11px] font-semibold text-[#1B576E] truncate mb-1">
              {region}
            </p>
            <p className="text-xs text-[#2D4E5E] line-clamp-2 leading-relaxed">
              {tagline}
            </p>
          </div>
        </div>

        {/* Key Nautical Metrics */}
        <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#E5E7D8] text-xs">
          <div>
            <span className="font-mono text-[10px] uppercase text-[#53717F] block">Distance</span>
            <span className="font-mono font-bold text-[#09384E] tabular-nums">{legNM} NM</span>
            <span className="text-[10px] text-[#53717F] block tabular-nums">{cumNM} NM tot</span>
          </div>

          <div>
            <span className="font-mono text-[10px] uppercase text-[#53717F] block">Wind</span>
            <span className="font-mono font-bold text-[#1B576E] truncate block" title={prevailingWind}>
              {prevailingWind.split(' ')[0]} {prevailingWind.split(' ')[1]}
            </span>
            <span className="text-[10px] text-[#53717F] truncate block">{prevailingWind}</span>
          </div>

          <div className="text-right">
            <span className="font-mono text-[10px] uppercase text-[#53717F] block">Fun Index</span>
            <span className="font-mono font-bold text-[#D84F29] tabular-nums">{funIndex}/100</span>
            <span className="text-[10px] text-[#1B7A5E] inline-flex items-center justify-end gap-0.5 font-medium">
              <Anchor className="w-2.5 h-2.5" />
              <span>{anchorages.length} anchorages</span>
            </span>
          </div>
        </div>

        {/* Seasonal Arrival Event Highlight */}
        {primaryEvent && (
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 flex items-start gap-2.5 text-xs">
            <Sparkles className="w-4 h-4 text-[#B08B4B] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-bold text-[#09384E] truncate block">{primaryEvent.name}</span>
              <p className="text-[#53717F] text-[11px] line-clamp-1">{primaryEvent.description}</p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-5 py-3.5 bg-[#F2F4E7] border-t border-[#D4D7C5] flex items-center justify-between gap-2.5">
        <Link
          href={`/ports/${slug}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-[#09384E] bg-[#FAFBF4] hover:bg-[#09384E] hover:text-[#FAFBF4] border border-[#C8CBB8] transition-colors"
        >
          <span>Milestone Dossier</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>

        <Link
          href={`/join?port=${slug}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors whitespace-nowrap"
          title={`Join S/V Sur La Mer in ${shortName}`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Claim Berth</span>
        </Link>
      </div>
    </div>
  );
}
