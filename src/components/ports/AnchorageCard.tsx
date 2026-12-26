'use client';

import React, { useMemo, useState } from 'react';
import { Anchorage } from '@/types/ports';
import {
  Anchor,
  ShieldCheck,
  Radio,
  MapPin,
  Check,
  Copy,
  Waves,
  Compass,
  Utensils,
  Ship,
  Crosshair,
  Expand,
} from 'lucide-react';
import {
  evaluateAnchorageSuitability,
  extractBottomLabel,
} from '@/lib/anchorage-suitability';
import SurLaMerFitBadge from '@/components/shared/SurLaMerFitBadge';
import AnchoragePhotoLightbox, {
  normalizePhotoCredit,
} from '@/components/shared/AnchoragePhotoLightbox';

interface AnchorageCardProps {
  anchorage: Anchorage;
  index: number;
  portSlug?: string;
  isSelected?: boolean;
  onInspectIn3D?: () => void;
}

export default function AnchorageCard({
  anchorage,
  index,
  isSelected = false,
  onInspectIn3D,
}: AnchorageCardProps) {
  const [copied, setCopied] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const bottomLabel = useMemo(
    () => extractBottomLabel(anchorage.holding, anchorage.bottomType),
    [anchorage.holding, anchorage.bottomType]
  );

  const fitVerdict = useMemo(
    () => evaluateAnchorageSuitability(anchorage),
    [anchorage]
  );

  const showCompactFitBadge =
    fitVerdict.verdict !== 'GOOD_FIT' &&
    fitVerdict.verdict !== 'OFFSHORE_WAYPOINT';

  const cleanCredit = normalizePhotoCredit(anchorage.imageCredit);
  const hasSafePhoto = Boolean(
    typeof anchorage.imageUrl === 'string' &&
      anchorage.imageUrl.startsWith('/images/') &&
      !anchorage.imageUrl.includes('..') &&
      !anchorage.imageUrl.includes('\\')
  );

  const handleCopyCoords = () => {
    navigator.clipboard?.writeText(anchorage.formattedCoords);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <article
        className={`rounded-2xl border overflow-hidden transition-colors flex flex-col justify-between ${
          isSelected
            ? 'border-[#09384E] bg-[#E3F0F0]/45 ring-1 ring-[#09384E] shadow-md'
            : 'border-[#D4D7C5] bg-[#FAFBF4] shadow-sm hover:border-[#987B48]'
        }`}
      >
        <div>
          {/* Verified Anchorage Photograph (Click to Expand Lightbox) */}
          {hasSafePhoto && anchorage.imageUrl && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={`Expand photograph of ${anchorage.name}`}
              className="group relative block aspect-[16/10] w-full overflow-hidden bg-[#E3F0F0] border-b border-[#D4D7C5] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1B576E]"
            >
              <img
                src={anchorage.imageUrl}
                alt={anchorage.imageAlt || anchorage.name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-[#05202E]/35 via-[#05202E]/15 to-transparent" />
              <span
                className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FAFBF4]/40 bg-[#09384E]/80 text-[#FAFBF4] backdrop-blur-sm transition-colors group-hover:border-[#C39F58] group-hover:bg-[#09384E]"
                aria-hidden="true"
              >
                <Expand className="h-3.5 w-3.5" />
              </span>
              {cleanCredit && (
                <div className="absolute bottom-2 right-2 max-w-[90%] rounded-md bg-[#09384E]/75 backdrop-blur-sm px-2 py-0.5 text-[10px] font-mono text-[#FAFBF4] truncate">
                  Photo: {cleanCredit}
                </div>
              )}
            </button>
          )}

          <div className="p-5 md:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#09384E] text-[#C39F58] text-xs font-mono font-bold tabular-nums shrink-0">
                  0{index + 1}
                </span>
                <h3 className="font-display text-2xl tracking-[0.03em] text-[#09384E] leading-tight">
                  {anchorage.name}
                </h3>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                {isSelected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#09384E] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] shadow-sm">
                    <Check className="w-3 h-3 text-[#C39F58]" aria-hidden="true" />
                    <span>Active in 3D</span>
                  </span>
                )}
                <span className="rounded-full bg-[#E3F0F0] border border-[#A5CED4] px-2.5 py-0.5 text-[11px] font-semibold text-[#09384E] whitespace-nowrap shrink-0">
                  {anchorage.vibeBadge}
                </span>
              </div>
            </div>

            {showCompactFitBadge && (
              <SurLaMerFitBadge
                input={anchorage}
                evaluation={fitVerdict}
                compact
              />
            )}

            {/* GPS Bar with 3D Satellite & Copy */}
            <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#2D4E5E] bg-[#F2F4E7] rounded-lg px-3 py-2 border border-[#D4D7C5]">
              <div className="flex items-center gap-1.5 truncate tabular-nums">
                <MapPin className="w-3.5 h-3.5 text-[#D84F29] shrink-0" aria-hidden="true" />
                <span className="truncate">{anchorage.formattedCoords}</span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {onInspectIn3D && (
                  <button
                    type="button"
                    onClick={onInspectIn3D}
                    className="flex items-center gap-1 text-[11px] font-bold text-[#8C6B2C] hover:text-[#D84F29] transition-colors cursor-pointer"
                    title={`Fly 3D satellite view to ${anchorage.name}`}
                  >
                    <Crosshair className="w-3 h-3" aria-hidden="true" />
                    <span>3D View</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyCoords}
                  className="flex items-center gap-1 text-[11px] font-bold text-[#1B576E] hover:text-[#D84F29] cursor-pointer"
                  title="Copy GPS coordinates"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-[#1B7A5E]" aria-hidden="true" />
                      <span className="text-[#1B7A5E]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Technical Anchorage Grid */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-[#53717F] mb-1">
                  <Anchor className="w-3 h-3 text-[#8C6B2C]" aria-hidden="true" />
                  <span className="text-[10px] uppercase font-mono">Depth</span>
                </div>
                <span className="text-[#09384E] font-bold font-mono text-sm tabular-nums block">
                  {anchorage.depthFt} ft
                </span>
                <span className="text-[10px] text-[#53717F] font-mono tabular-nums">
                  ~{(anchorage.depthFt * 0.3048).toFixed(1)}m
                </span>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-[#53717F] mb-1">
                  <Radio className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
                  <span className="text-[10px] uppercase font-mono">VHF</span>
                </div>
                <span className="text-[#09384E] font-bold font-mono text-sm truncate block tabular-nums">
                  {anchorage.vhfChannel}
                </span>
                <span className="text-[10px] text-[#53717F]">Port hail</span>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-[#53717F] mb-1">
                  <Waves className="w-3 h-3 text-[#1B7A5E]" aria-hidden="true" />
                  <span className="text-[10px] uppercase font-mono">Bottom</span>
                </div>
                <span
                  className="text-[#09384E] font-bold text-xs truncate block"
                  title={anchorage.holding}
                >
                  {bottomLabel}
                </span>
                <span className="text-[10px] text-[#53717F]">Holding</span>
              </div>
            </div>

            {/* Protection & Holding Details */}
            <div className="space-y-2 text-xs text-[#2D4E5E]">
              <div className="flex items-start gap-2 rounded-xl bg-[#E3F0F0]/65 border border-[#CBE3E6] p-2.5">
                <ShieldCheck className="w-4 h-4 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-bold text-[#09384E]">Protection: </span>
                  <span>{anchorage.shelterQuality}</span>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-2.5">
                <Anchor className="w-4 h-4 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-bold text-[#09384E]">Holding Ground: </span>
                  <span>{anchorage.holding}</span>
                </div>
              </div>

              {anchorage.dinghyTip && (
                <div className="flex items-start gap-2 rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-2.5">
                  <Ship className="w-4 h-4 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-[#09384E]">Dinghy Landing: </span>
                    <span>{anchorage.dinghyTip}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Researched Experience & Things To Do */}
            {anchorage.experienceSummary && (
              <div className="space-y-2 pt-2 border-t border-[#E5E7D8]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C] block">
                  What It Feels Like
                </span>
                <p className="text-xs text-[#09384E] leading-relaxed">
                  {anchorage.experienceSummary}
                </p>
              </div>
            )}

            {anchorage.thingsToDo && anchorage.thingsToDo.length > 0 && (
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E] flex items-center gap-1.5">
                  <Compass className="w-3 h-3" aria-hidden="true" />
                  <span>Things To Do Ashore</span>
                </span>
                <ul className="space-y-1.5">
                  {anchorage.thingsToDo.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#2D4E5E] leading-snug">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#D84F29] shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {anchorage.localFoodDrink && (
              <div className="flex items-start gap-2 rounded-xl bg-[#FFF7ED] border border-[#E6C9A2] px-3 py-2 text-xs text-[#2D4E5E]">
                <Utensils className="w-3.5 h-3.5 text-[#D84F29] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-bold text-[#09384E]">Eat &amp; Drink: </span>
                  <span>{anchorage.localFoodDrink}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Cruiser Lore */}
        <div className="px-5 md:px-6 pb-5 pt-3 border-t border-[#E5E7D8]">
          <p className="text-xs text-[#2D4E5E] italic leading-relaxed">
            &ldquo;{anchorage.cruiserLore}&rdquo;
          </p>
        </div>
      </article>

      {hasSafePhoto && anchorage.imageUrl && (
        <AnchoragePhotoLightbox
          isOpen={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
          src={anchorage.imageUrl}
          alt={anchorage.imageAlt || anchorage.name}
          title={anchorage.name}
          subtitle={anchorage.experienceSummary || anchorage.shelterQuality}
          formattedCoords={anchorage.formattedCoords}
          credit={anchorage.imageCredit}
        />
      )}
    </>
  );
}
