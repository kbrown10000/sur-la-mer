'use client';

import React, { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ShoppingBag,
  Heart,
  Eye,
  Check,
  X,
  Compass,
  SlidersHorizontal,
  Sparkles,
  Anchor,
} from 'lucide-react';
import type { StoreCategoryId, StoreProduct, StoreSize } from '@/types/store';
import { STORE_CATEGORIES, formatSizeLabel } from '@/data/store-products';
import { CANONICAL_PORTS } from '@/data/ports';
import ChartSelect from '@/components/shared/ChartSelect';

type SortOption = 'featured' | 'most-voted' | 'most-reserved' | 'price-asc';

interface StoreCatalogGridProps {
  products: StoreProduct[];
  itemVotes: Record<string, number>;
  itemReservations: Record<string, number>;
  votedSlugs: Set<string>;
  inspectedProduct: StoreProduct | null;
  onInspectProduct: (product: StoreProduct | null) => void;
  onToggleVote: (slug: string) => void;
  onAddToSeaBag: (
    product: StoreProduct,
    size: StoreSize,
    colorwayId: string
  ) => void;
}

function ProductCard({
  product,
  votes,
  reserved,
  isVoted,
  onToggleVote,
  onInspect,
  onAdd,
}: {
  product: StoreProduct;
  votes: number;
  reserved: number;
  isVoted: boolean;
  onToggleVote: (slug: string) => void;
  onInspect: (product: StoreProduct) => void;
  onAdd: (product: StoreProduct, size: StoreSize, colorwayId: string) => void;
}) {
  const [selectedColorwayId, setSelectedColorwayId] = useState(
    product.colorways[0].id
  );
  const [selectedSize, setSelectedSize] = useState<StoreSize>(
    product.sizes.includes('L') ? 'L' : product.sizes[0]
  );
  const [justAdded, setJustAdded] = useState(false);

  const activeColorway =
    product.colorways.find((c) => c.id === selectedColorwayId) ??
    product.colorways[0];

  const handlePack = () => {
    onAdd(product, selectedSize, activeColorway.id);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] transition-all hover:border-[#B08B4B] shadow-sm">
      {/* Clean Sunlit Product Artwork Frame */}
      <div className="group relative aspect-[4/3] w-full overflow-hidden bg-[#F2F4E7] border-b border-[#E5E7D8]">
        <button
          type="button"
          onClick={() => onInspect(product)}
          className="block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D84F29]"
          aria-label={`Inspect ${product.name}`}
        >
          <img
            src={product.imageSrc}
            alt={product.imageAlt}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </button>

        {/* Top-Left Badge */}
        {product.badge && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-[#C8B484] bg-[#FAFBF4]/95 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#09384E] shadow-sm">
            {product.badge}
          </div>
        )}

        {/* Top-Right Upvote Pill */}
        <button
          type="button"
          onClick={() => onToggleVote(product.slug)}
          aria-label={isVoted ? `Remove vote for ${product.name}` : `Vote for ${product.name}`}
          aria-pressed={isVoted}
          className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums shadow-sm transition-colors ${
            isVoted
              ? 'border-[#D84F29] bg-[#D84F29] text-[#FAFBF4]'
              : 'border-[#D4D7C5] bg-[#FAFBF4]/95 text-[#09384E] hover:bg-[#E3F0F0]'
          }`}
        >
          <Heart
            className={`h-3 w-3 ${isVoted ? 'fill-current' : 'text-[#8C6B2C]'}`}
          />
          <span>{votes}</span>
        </button>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
            <span>{product.sku}</span>
            <span className="text-[#1B7A5E] tabular-nums">{reserved} RESERVED</span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg font-bold text-[#09384E] leading-snug">
              <button
                type="button"
                onClick={() => onInspect(product)}
                className="text-left hover:text-[#1B576E] transition-colors"
              >
                {product.name}
              </button>
            </h3>
            <span className="font-display text-2xl text-[#09384E] tabular-nums shrink-0 leading-none">
              ${product.estimatedPriceUsd}
            </span>
          </div>

          <p className="text-xs sm:text-[13px] text-[#2D4E5E] leading-relaxed">
            {product.tagline}
          </p>

          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F] pt-0.5">
            {product.sailorSpec}
          </p>
        </div>

        {/* Selectors + Actions */}
        <div className="space-y-3 border-t border-[#E5E7D8] pt-3.5">
          {/* Colorway Swatches */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {product.colorways.map((cw) => {
                const active = cw.id === activeColorway.id;
                return (
                  <button
                    key={cw.id}
                    type="button"
                    title={cw.name}
                    aria-label={`${product.shortTitle} colorway ${cw.name}`}
                    aria-pressed={active}
                    onClick={() => setSelectedColorwayId(cw.id)}
                    className={`h-5 w-5 rounded-full border transition-transform ${
                      active
                        ? 'scale-110 border-[#D84F29] ring-2 ring-[#D84F29]/30'
                        : 'border-[#B08B4B]/60 hover:scale-105'
                    }`}
                    style={{ backgroundColor: cw.hex }}
                  />
                );
              })}
            </div>
            <span className="truncate font-mono text-[10px] text-[#53717F]">
              {activeColorway.name}
            </span>
          </div>

          {/* Size Selector */}
          <div className="flex flex-wrap items-center gap-1">
            {product.sizes.map((size) => {
              const active = size === selectedSize;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  aria-pressed={active}
                  className={`rounded-md border px-2 py-1 font-mono text-[10px] font-bold transition-colors ${
                    active
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  {formatSizeLabel(size)}
                </button>
              );
            })}
          </div>

          {/* Pack & Inspect Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handlePack}
              className={`flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                justAdded
                  ? 'bg-[#1B7A5E] text-[#FAFBF4]'
                  : 'bg-[#09384E] text-[#FAFBF4] hover:bg-[#D84F29]'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Packed!</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>Pack in Sea Bag</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onInspect(product)}
              aria-label={`Quick inspect ${product.name}`}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] transition-colors hover:bg-[#E3F0F0] hover:border-[#1B576E]"
            >
              <Eye className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function ProductQuickViewModal({
  product,
  votes,
  reserved,
  isVoted,
  onClose,
  onToggleVote,
  onAdd,
}: {
  product: StoreProduct;
  votes: number;
  reserved: number;
  isVoted: boolean;
  onClose: () => void;
  onToggleVote: (slug: string) => void;
  onAdd: (product: StoreProduct, size: StoreSize, colorwayId: string) => void;
}) {
  const [selectedColorwayId, setSelectedColorwayId] = useState(
    product.colorways[0].id
  );
  const [selectedSize, setSelectedSize] = useState<StoreSize>(
    product.sizes.includes('L') ? 'L' : product.sizes[0]
  );
  const [showAltImage, setShowAltImage] = useState(false);
  const [justPacked, setJustPacked] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const activeColorway =
    product.colorways.find((c) => c.id === selectedColorwayId) ??
    product.colorways[0];

  const linkedPort = product.linkedPortSlug
    ? CANONICAL_PORTS.find((p) => p.slug === product.linkedPortSlug)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#062535]/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-product-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#C8B484] bg-[#FAFBF4] text-[#09384E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#D4D7C5] bg-[#F2F4E7]/95 px-5 py-3.5 backdrop-blur-sm">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            OUTFITTER DOSSIER &middot; {product.sku}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product dossier"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-5 sm:p-7">
          {/* Left 6 cols: Artwork */}
          <div className="md:col-span-6 space-y-3">
            <div className="overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] aspect-[4/3]">
              <img
                src={
                  showAltImage && product.altImageSrc
                    ? product.altImageSrc
                    : product.imageSrc
                }
                alt={product.imageAlt}
                className="h-full w-full object-cover"
              />
            </div>

            {product.altImageSrc && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAltImage(false)}
                  className={`flex-1 rounded-lg border px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
                    !showAltImage
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  Product View
                </button>
                <button
                  type="button"
                  onClick={() => setShowAltImage(true)}
                  className={`flex-1 rounded-lg border px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
                    showAltImage
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  {product.altImageLabel || 'Back Graphic'}
                </button>
              </div>
            )}

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-1">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                Material &amp; Construction
              </div>
              <p className="text-xs text-[#2D4E5E] leading-relaxed">
                {product.fabricOrMaterial}
              </p>
            </div>
          </div>

          {/* Right 6 cols: Details & Controls */}
          <div className="md:col-span-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <h3
                    id="quick-view-product-title"
                    className="font-serif font-bold text-2xl sm:text-3xl text-[#09384E] leading-tight"
                  >
                    {product.name}
                  </h3>
                  <span className="font-display text-3xl text-[#09384E] tabular-nums shrink-0">
                    ${product.estimatedPriceUsd}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E]">
                  {product.sailorSpec}
                </p>
              </div>

              <p className="text-sm text-[#2D4E5E] leading-relaxed">
                {product.description}
              </p>

              <ul className="space-y-1.5 border-y border-[#E5E7D8] py-3.5">
                {product.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-xs text-[#09384E]">
                    <Anchor className="h-3.5 w-3.5 text-[#C39F58] shrink-0 mt-0.5" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              {/* Colorway */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Colorway: <span className="text-[#09384E]">{activeColorway.name}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.colorways.map((cw) => {
                    const active = cw.id === activeColorway.id;
                    return (
                      <button
                        key={cw.id}
                        type="button"
                        onClick={() => setSelectedColorwayId(cw.id)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                          active
                            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                            : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] font-semibold hover:bg-[#F2F4E7]'
                        }`}
                      >
                        <span
                          className={`h-3.5 w-3.5 rounded-full border ${
                            active
                              ? 'border-[#FAFBF4]/80 ring-1 ring-[#FAFBF4]/75'
                              : 'border-[#8C6B2C]/50'
                          }`}
                          style={{ backgroundColor: cw.hex }}
                        />
                        <span>{cw.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Size: <span className="text-[#09384E]">{formatSizeLabel(selectedSize)}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {product.sizes.map((size) => {
                    const active = size === selectedSize;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        aria-pressed={active}
                        className={`min-w-[44px] rounded-lg border px-3 py-2 font-mono text-xs font-bold transition-colors ${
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

            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onAdd(product, selectedSize, activeColorway.id);
                    setJustPacked(true);
                    setTimeout(() => setJustPacked(false), 1600);
                  }}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FAFBF4] shadow-sm transition-colors hover:bg-[#BD3F1D]"
                >
                  {justPacked ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Packed in Sea Bag</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      <span>Pack in Sea Bag &bull; ${product.estimatedPriceUsd}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleVote(product.slug)}
                  aria-pressed={isVoted}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2.5 font-mono text-xs font-bold tabular-nums transition-colors ${
                    isVoted
                      ? 'border-[#D84F29] bg-[#D84F29] text-[#FAFBF4] shadow-sm'
                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${
                      isVoted ? 'fill-current' : 'text-[#8C6B2C]'
                    }`}
                  />
                  <span>{votes}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#53717F]">
                <span className="font-mono text-[11px] font-bold text-[#1B7A5E] tabular-nums">
                  {reserved} claimed for Batch 01 &bull; $0 due today
                </span>
                {linkedPort && (
                  <Link
                    href={`/ports/${linkedPort.slug}`}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#1B576E] underline decoration-[#C39F58] underline-offset-4 hover:text-[#09384E]"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>Inspired by {linkedPort.shortName} &rarr;</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StoreCatalogGrid({
  products,
  itemVotes,
  itemReservations,
  votedSlugs,
  inspectedProduct,
  onInspectProduct,
  onToggleVote,
  onAddToSeaBag,
}: StoreCatalogGridProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | StoreCategoryId>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const filteredProducts = useMemo(() => {
    const base =
      activeCategory === 'all'
        ? [...products]
        : products.filter((p) => p.category === activeCategory);

    if (sortBy === 'most-voted') {
      base.sort((a, b) => (itemVotes[b.slug] ?? 0) - (itemVotes[a.slug] ?? 0));
    } else if (sortBy === 'most-reserved') {
      base.sort(
        (a, b) => (itemReservations[b.slug] ?? 0) - (itemReservations[a.slug] ?? 0)
      );
    } else if (sortBy === 'price-asc') {
      base.sort((a, b) => a.estimatedPriceUsd - b.estimatedPriceUsd);
    }
    return base;
  }, [products, activeCategory, sortBy, itemVotes, itemReservations]);

  return (
    <section id="outfitter-rack" aria-labelledby="outfitter-rack-heading" className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
            BATCH 01 OUTFITTER RACK &middot; {products.length} VOYAGE ESSENTIALS
          </p>
          <h2
            id="outfitter-rack-heading"
            className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl text-[#09384E] leading-tight"
          >
            Gear Built for Tradewinds &amp; Sundowners
          </h2>
          <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
            Upvote the pieces you want prioritized for Batch 01, pick your colorway and size, and
            pack your Sea Bag. Every estimate reflects our at-cost crew print run.
          </p>
        </div>

        {/* Sort Control */}
        <label className="inline-flex items-center gap-2 self-start lg:self-end">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#8C6B2C] shrink-0" aria-hidden="true" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
            Sort:
          </span>
          <ChartSelect
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort store items"
            selectSize="sm"
            active={sortBy !== 'featured'}
            className="rounded-lg"
          >
            <option value="featured">Skipper&apos;s Picks</option>
            <option value="most-voted">Most Voted</option>
            <option value="most-reserved">Most Reserved</option>
            <option value="price-asc">Price: Low to High</option>
          </ChartSelect>
        </label>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter store gear by category">
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'all'}
          onClick={() => setActiveCategory('all')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.12em] transition-colors ${
            activeCategory === 'all'
              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
          }`}
        >
          <span>All Gear</span>
          <span className="tabular-nums opacity-80">({products.length})</span>
        </button>

        {STORE_CATEGORIES.map((cat) => {
          const count = products.filter((p) => p.category === cat.id).length;
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveCategory(cat.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.12em] transition-colors ${
                active
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                  : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
              }`}
            >
              <span>{cat.shortLabel}</span>
              <span className="tabular-nums opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredProducts.map((product) => (
          <ProductCard
            key={product.slug}
            product={product}
            votes={itemVotes[product.slug] ?? 0}
            reserved={itemReservations[product.slug] ?? 0}
            isVoted={votedSlugs.has(product.slug)}
            onToggleVote={onToggleVote}
            onInspect={onInspectProduct}
            onAdd={onAddToSeaBag}
          />
        ))}
      </div>

      {/* Subtle Studio Callout Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-[#C8B484] bg-[#FAFBF4] px-5 py-4">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-[#C39F58] shrink-0" />
          <p className="text-sm text-[#09384E]">
            <strong>Want your own crew handle &amp; Milestone Port stamped on a tee?</strong> Jump
            down to our interactive Custom Crew Tee Studio below.
          </p>
        </div>
        <a
          href="#custom-tee-studio"
          className="shrink-0 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#1B576E] underline decoration-[#C39F58] underline-offset-4 hover:text-[#09384E]"
        >
          Open Tee Studio &rarr;
        </a>
      </div>

      {/* Quick-Inspect Dossier Modal */}
      {inspectedProduct && (
        <ProductQuickViewModal
          product={inspectedProduct}
          votes={itemVotes[inspectedProduct.slug] ?? 0}
          reserved={itemReservations[inspectedProduct.slug] ?? 0}
          isVoted={votedSlugs.has(inspectedProduct.slug)}
          onClose={() => onInspectProduct(null)}
          onToggleVote={onToggleVote}
          onAdd={onAddToSeaBag}
        />
      )}
    </section>
  );
}
