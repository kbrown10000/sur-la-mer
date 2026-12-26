'use client';

import React, { useState } from 'react';
import {
  ShoppingBag,
  Sparkles,
  Satellite,
  Sun,
  Check,
  Eye,
  Heart,
  Flame,
  ArrowDown,
} from 'lucide-react';
import type { StoreProduct, StoreSize } from '@/types/store';
import { formatSizeLabel } from '@/data/store-products';

interface FlagshipDropHeroProps {
  flagshipTee: StoreProduct;
  strawHat: StoreProduct;
  totalPiecesReserved: number;
  batchTargetPieces: number;
  totalVotes: number;
  topItemTitle: string;
  flagshipVotes: number;
  flagshipReserved: number;
  isFlagshipVoted: boolean;
  seaBagCount: number;
  onAddToSeaBag: (
    product: StoreProduct,
    size: StoreSize,
    colorwayId: string
  ) => void;
  onToggleVote: (slug: string) => void;
  onQuickInspect: (product: StoreProduct) => void;
  onOpenSeaBag: () => void;
}

export default function FlagshipDropHero({
  flagshipTee,
  strawHat,
  totalPiecesReserved,
  batchTargetPieces,
  totalVotes,
  topItemTitle,
  flagshipVotes,
  flagshipReserved,
  isFlagshipVoted,
  seaBagCount,
  onAddToSeaBag,
  onToggleVote,
  onQuickInspect,
  onOpenSeaBag,
}: FlagshipDropHeroProps) {
  const [viewMode, setViewMode] = useState<'tee' | 'art'>('art');
  const [selectedColorwayId, setSelectedColorwayId] = useState(
    flagshipTee.colorways[0].id
  );
  const [selectedSize, setSelectedSize] = useState<StoreSize>('L');
  const [justPackedTee, setJustPackedTee] = useState(false);
  const [justPackedHat, setJustPackedHat] = useState(false);

  const activeColorway =
    flagshipTee.colorways.find((c) => c.id === selectedColorwayId) ??
    flagshipTee.colorways[0];

  const batchProgressPct = Math.min(
    100,
    Math.round((totalPiecesReserved / Math.max(1, batchTargetPieces)) * 100)
  );

  const handlePackTee = () => {
    onAddToSeaBag(flagshipTee, selectedSize, activeColorway.id);
    setJustPackedTee(true);
    setTimeout(() => setJustPackedTee(false), 1800);
  };

  const handlePackHat = () => {
    onAddToSeaBag(strawHat, 'ONE_SIZE', strawHat.colorways[0].id);
    setJustPackedHat(true);
    setTimeout(() => setJustPackedHat(false), 1800);
  };

  return (
    <section className="relative border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* LEFT 5 COLUMNS: Editorial Story & CTAs */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
                THE BLUE DOT STORE &middot; BATCH 01 CREW DROP
              </p>
              <h1 className="font-serif font-bold text-4xl sm:text-5xl xl:text-[54px] leading-[1.03] tracking-tight text-[#09384E]">
                LIVE YOUR BEST
                <br />
                LIFE NOW
              </h1>
              <p className="text-base sm:text-lg font-semibold text-[#1B576E] leading-snug">
                Small-batch voyage tees, hand-woven Mexican straw hats &amp; cockpit gear for{' '}
                <em>S/V Sur La Mer</em>.
              </p>
            </div>

            <div className="space-y-3.5 text-sm sm:text-[15px] leading-[1.68] text-[#2D4E5E] max-w-[60ch]">
              <p>
                Trading a stationary blue dot on your porch for 9,350 nautical miles from Santa
                Barbara to Amalfi calls for a proper sea bag. Every piece in Batch 01 celebrates
                our favorite offshore truth: you can ship code with AI agents over Starlink and
                still catch sunset in Zihuatanejo.
              </p>
              <p className="text-[#09384E] font-medium">
                <strong>No credit card today.</strong> Pack your sizes into your Sea Bag and lock
                your crew reservation&mdash;Jeff &amp; Kevin print Batch 01 at cost and hand it
                off at Santa Barbara, your Milestone Port, or straight to your door.
              </p>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handlePackTee}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FAFBF4] shadow-sm transition-all hover:bg-[#BD3F1D] hover:-translate-y-0.5 active:translate-y-0"
              >
                {justPackedTee ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Packed in Sea Bag</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    <span>Pack the Starlink Tee &bull; ${flagshipTee.estimatedPriceUsd}</span>
                  </>
                )}
              </button>

              <a
                href="#custom-tee-studio"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0] hover:border-[#1B576E]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#8C6B2C]" />
                <span>Stamp Your Custom Tee</span>
              </a>
            </div>

            {/* Companion Flagship Card: Baja Sol Mexican Straw Hat */}
            <div className="rounded-2xl border border-[#C8B484] bg-[#F2F4E7] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  <Sun className="h-3.5 w-3.5 text-[#C39F58]" />
                  <span>FLAGSHIP HEADWEAR &middot; BAJA TO AMALFI</span>
                </span>
                <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums">
                  ${strawHat.estimatedPriceUsd} EST.
                </span>
              </div>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onQuickInspect(strawHat)}
                  className="group relative h-24 w-28 shrink-0 overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                  aria-label={`Inspect ${strawHat.name}`}
                >
                  <img
                    src={strawHat.imageSrc}
                    alt={strawHat.imageAlt}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <h2 className="text-base font-bold text-[#09384E] leading-tight">
                    {strawHat.name}
                  </h2>
                  <p className="text-xs text-[#2D4E5E] leading-relaxed">
                    Hand-woven Mexican palm straw with vintage chart under-brim, navy chin cord &amp;
                    brass toggle.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handlePackHat}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#09384E] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors hover:bg-[#1B576E]"
                    >
                      {justPackedHat ? (
                        <>
                          <Check className="h-3 w-3 text-[#C39F58]" />
                          <span>Hat Packed!</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-3 w-3 text-[#C39F58]" />
                          <span>Pack Straw Hat</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickInspect(strawHat)}
                      className="font-mono text-[11px] font-bold text-[#1B576E] underline decoration-[#C39F58] underline-offset-4 hover:text-[#09384E]"
                    >
                      Specs &rarr;
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Jump Links */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#53717F]">
              <a
                href="#outfitter-rack"
                className="inline-flex items-center gap-1 text-[#09384E] font-bold underline decoration-[#C39F58] underline-offset-4 hover:text-[#1B576E]"
              >
                <span>Browse Full Outfitter Rack</span>
                <ArrowDown className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={onOpenSeaBag}
                className="inline-flex items-center gap-1.5 text-[#1B576E] font-bold hover:text-[#09384E] tabular-nums"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-[#8C6B2C]" />
                <span>Open Sea Bag ({seaBagCount})</span>
              </button>
            </div>
          </div>

          {/* RIGHT 7 COLUMNS: Interactive Flagship "Tethered by Starlink" Tee Stage */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-[#C8B484] bg-[#FAFBF4] shadow-sm">
              {/* Top Stage Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4D7C5] bg-[#F2F4E7] px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                  <Satellite className="h-4 w-4 text-[#1B576E]" />
                  <span>FLAGSHIP DROP &bull; SKU {flagshipTee.sku}</span>
                </div>

                {/* Front/Back Graphic View Switcher */}
                <div
                  role="tablist"
                  aria-label="Flagship shirt view switcher"
                  className="inline-flex rounded-full border border-[#C39F58]/80 bg-[#FAFBF4] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'art'}
                    onClick={() => setViewMode('art')}
                    className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ${
                      viewMode === 'art'
                        ? 'bg-[#09384E] text-[#FAFBF4]'
                        : 'text-[#2D4E5E] hover:text-[#09384E]'
                    }`}
                  >
                    Back Print Art
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'tee'}
                    onClick={() => setViewMode('tee')}
                    className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ${
                      viewMode === 'tee'
                        ? 'bg-[#09384E] text-[#FAFBF4]'
                        : 'text-[#2D4E5E] hover:text-[#09384E]'
                    }`}
                  >
                    Tee Flatlay
                  </button>
                </div>
              </div>

              {/* Main Flagship Artwork Frame */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2F4E7]">
                <img
                  src={
                    viewMode === 'art' && flagshipTee.altImageSrc
                      ? flagshipTee.altImageSrc
                      : flagshipTee.imageSrc
                  }
                  alt={flagshipTee.imageAlt}
                  className="h-full w-full object-cover transition-opacity duration-300"
                />

                {/* Top-Left Subtle Caption Stamp */}
                <div className="absolute left-3 top-3 rounded-lg border border-[#C8B484]/90 bg-[#FAFBF4]/95 px-3 py-1.5 backdrop-blur-sm shadow-sm">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                    JEFF, KEVIN &amp; AI AGENTS ON DECK
                  </div>
                  <div className="text-xs font-bold text-[#09384E]">
                    {viewMode === 'art'
                      ? '4-Color Vintage Maritime Back Print'
                      : '6.5 oz Garment-Dyed Heavyweight Cotton'}
                  </div>
                </div>

                {/* Quick Inspect Trigger */}
                <button
                  type="button"
                  onClick={() => onQuickInspect(flagshipTee)}
                  className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4]/95 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] shadow-sm transition-colors hover:bg-[#E3F0F0]"
                >
                  <Eye className="h-3.5 w-3.5 text-[#1B576E]" />
                  <span>Full Details</span>
                </button>
              </div>

              {/* Interactive Colorway + Size + Pack Bar */}
              <div className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] leading-none uppercase">
                      {flagshipTee.name}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#2D4E5E] leading-relaxed">
                      {flagshipTee.tagline}
                    </p>
                  </div>
                  <div className="shrink-0 sm:text-right">
                    <div className="font-display text-3xl text-[#09384E] tabular-nums leading-none">
                      ${flagshipTee.estimatedPriceUsd}
                    </div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F] mt-1">
                      AT-COST BATCH EST.
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#E5E7D8] pt-4">
                  {/* Colorways */}
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                      Colorway:{' '}
                      <span className="text-[#09384E]">{activeColorway.name}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {flagshipTee.colorways.map((cw) => {
                        const active = cw.id === activeColorway.id;
                        return (
                          <button
                            key={cw.id}
                            type="button"
                            onClick={() => setSelectedColorwayId(cw.id)}
                            aria-label={`Select ${cw.name}`}
                            aria-pressed={active}
                            className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform ${
                              active
                                ? 'scale-110 border-[#D84F29] ring-2 ring-[#D84F29]/30'
                                : 'border-[#D4D7C5] hover:scale-105'
                            }`}
                            style={{ backgroundColor: cw.hex }}
                          >
                            {active && (
                              <Check
                                className="h-3.5 w-3.5"
                                style={{ color: cw.inkHex }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sizes */}
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                      Crew Size:{' '}
                      <span className="text-[#09384E]">{formatSizeLabel(selectedSize)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {flagshipTee.sizes.map((size) => {
                        const active = size === selectedSize;
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setSelectedSize(size)}
                            aria-pressed={active}
                            className={`min-w-[38px] rounded-lg border px-2.5 py-1.5 font-mono text-xs font-bold transition-colors ${
                              active
                                ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                                : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                            }`}
                          >
                            {formatSizeLabel(size)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7D8] pt-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleVote(flagshipTee.slug)}
                      aria-pressed={isFlagshipVoted}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 font-mono text-xs font-bold tabular-nums transition-colors ${
                        isFlagshipVoted
                          ? 'border-[#D84F29] bg-[#D84F29] text-[#FAFBF4] shadow-sm'
                          : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          isFlagshipVoted ? 'fill-current' : 'text-[#8C6B2C]'
                        }`}
                      />
                      <span>{flagshipVotes} Votes</span>
                    </button>

                    <span className="font-mono text-xs font-bold text-[#1B7A5E] tabular-nums">
                      {flagshipReserved} Reserved in Batch 01
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handlePackTee}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm transition-colors hover:bg-[#BD3F1D]"
                  >
                    {justPackedTee ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Added to Sea Bag</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4" />
                        <span>Pack {formatSizeLabel(selectedSize)} Tee</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Bleed Deep Pelagic Navy Batch 01 Telemetry Strip */}
      <div className="border-t border-[#1B576E] bg-[#09384E] text-[#EDF1ED]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Batch Progress Meter */}
            <div className="md:col-span-5 space-y-2">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em]">
                <span className="inline-flex items-center gap-1.5 text-[#C39F58] font-bold">
                  <Flame className="h-3.5 w-3.5" />
                  <span>Batch 01 Screen-Print Target</span>
                </span>
                <span className="text-[#FAFBF4] font-bold tabular-nums">
                  {totalPiecesReserved} / {batchTargetPieces} Pieces ({batchProgressPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#062535] border border-[#1B576E]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#1B7A5E] via-[#C39F58] to-[#D84F29] transition-all duration-500"
                  style={{ width: `${batchProgressPct}%` }}
                />
              </div>
            </div>

            {/* 3 Tabular Telemetry Readouts */}
            <div className="md:col-span-7 grid grid-cols-3 gap-2.5 font-mono tabular-nums">
              <div className="rounded-xl border border-[#1B576E] bg-[#062535] px-3.5 py-2.5">
                <div className="text-[9px] uppercase tracking-[0.14em] text-[#8FB3BF]">
                  Crew Upvotes
                </div>
                <div className="font-display text-2xl tracking-[0.04em] text-[#C39F58] mt-0.5 leading-none">
                  {totalVotes}
                </div>
              </div>

              <div className="rounded-xl border border-[#1B576E] bg-[#062535] px-3.5 py-2.5">
                <div className="text-[9px] uppercase tracking-[0.14em] text-[#8FB3BF]">
                  #1 Most Wanted
                </div>
                <div className="text-xs sm:text-sm font-sans font-bold text-[#FAFBF4] mt-1 truncate">
                  {topItemTitle}
                </div>
              </div>

              <div className="rounded-xl border border-[#1B576E] bg-[#062535] px-3.5 py-2.5">
                <div className="text-[9px] uppercase tracking-[0.14em] text-[#8FB3BF]">
                  Crew Checkout
                </div>
                <div className="text-xs sm:text-sm font-sans font-bold text-[#1B7A5E] mt-1">
                  $0 Due Today
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
