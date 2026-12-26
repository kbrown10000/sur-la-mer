'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  VESSEL_GALLERY_PHOTOS,
  VESSEL_PHOTO_MAP,
  type VesselPhoto,
  type VesselPhotoCategory,
} from '@/data/vessel-gallery';
import { Camera, ChevronLeft, ChevronRight, Expand, MapPin, X } from 'lucide-react';

interface VesselPhotoGalleryProps {
  variant?: 'manifesto' | 'yacht';
  /** Optional photo IDs already featured elsewhere on the same page to avoid repetition */
  excludeIds?: string[];
}

type GalleryFilter = 'all' | VesselPhotoCategory;

const ALL_FILTER_TABS: { id: GalleryFilter; label: string }[] = [
  { id: 'all', label: 'All Frames' },
  { id: 'below-deck', label: 'Below Deck' },
  { id: 'under-sail', label: 'Under Sail' },
  { id: 'at-anchor', label: 'At Anchor & Cove' },
];

export default function VesselPhotoGallery({
  variant = 'manifesto',
  excludeIds = [],
}: VesselPhotoGalleryProps) {
  const [activeFilter, setActiveFilter] = useState<GalleryFilter>('all');
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const excludeKey = excludeIds.join(',');
  const basePhotos = useMemo(() => {
    if (!excludeKey) return VESSEL_GALLERY_PHOTOS;
    const excluded = new Set(excludeKey.split(','));
    return VESSEL_GALLERY_PHOTOS.filter((photo) => !excluded.has(photo.id));
  }, [excludeKey]);

  const categoryCounts = useMemo(
    () => ({
      all: basePhotos.length,
      'below-deck': basePhotos.filter((p) => p.category === 'below-deck').length,
      'under-sail': basePhotos.filter((p) => p.category === 'under-sail').length,
      'at-anchor': basePhotos.filter((p) => p.category === 'at-anchor').length,
    }),
    [basePhotos]
  );

  const availableTabs = useMemo(
    () =>
      ALL_FILTER_TABS.filter((tab) => tab.id === 'all' || categoryCounts[tab.id] > 0),
    [categoryCounts]
  );

  const visiblePhotos = useMemo(() => {
    if (variant !== 'yacht' || activeFilter === 'all') {
      return basePhotos;
    }
    return basePhotos.filter((photo) => photo.category === activeFilter);
  }, [variant, activeFilter, basePhotos]);

  const activeIndex = useMemo(() => {
    if (!activePhotoId) return null;
    const idx = visiblePhotos.findIndex((p) => p.id === activePhotoId);
    return idx !== -1 ? idx : null;
  }, [activePhotoId, visiblePhotos]);

  const activePhoto: VesselPhoto | null =
    activeIndex !== null ? visiblePhotos[activeIndex] : null;

  const openLightbox = useCallback((photoId: string) => {
    if (typeof document !== 'undefined') {
      lastFocusedRef.current = document.activeElement as HTMLElement | null;
    }
    setActivePhotoId(photoId);
  }, []);

  const closeLightbox = useCallback(() => {
    setActivePhotoId(null);
    requestAnimationFrame(() => {
      lastFocusedRef.current?.focus();
    });
  }, []);

  const stepLightbox = useCallback(
    (delta: number) => {
      setActivePhotoId((prevId) => {
        if (!prevId || visiblePhotos.length === 0) return null;
        const currentIdx = visiblePhotos.findIndex((p) => p.id === prevId);
        if (currentIdx === -1) return visiblePhotos[0].id;
        const nextIdx = (currentIdx + delta + visiblePhotos.length) % visiblePhotos.length;
        return visiblePhotos[nextIdx].id;
      });
    },
    [visiblePhotos]
  );

  useEffect(() => {
    if (!activePhotoId) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') stepLightbox(1);
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePhotoId, closeLightbox, stepLightbox]);

  const saloonPhoto = VESSEL_PHOTO_MAP['saloon-below-deck'];
  const slipPhoto = VESSEL_PHOTO_MAP['sur-la-mer-slip'];
  const spinnakerPhoto = VESSEL_PHOTO_MAP['spinnaker-sleigh-ride'];
  const helmChannelPhoto = VESSEL_PHOTO_MAP['helm-santa-barbara-channel'];
  const turquoiseBluffPhoto = VESSEL_PHOTO_MAP['turquoise-cove-bluff'];
  const dinghyBeachPhoto = VESSEL_PHOTO_MAP['dinghy-beach-cove'];
  const helmJoyPhoto = VESSEL_PHOTO_MAP['helm-joy-underway'];
  const brunchPhoto = VESSEL_PHOTO_MAP['cockpit-brunch-channel-islands'];
  const davitsPhoto = VESSEL_PHOTO_MAP['aft-deck-davits-watch'];
  const anchoredPhoto = VESSEL_PHOTO_MAP['sur-la-mer-anchored-cove'];

  const useCuratedYachtBento =
    variant === 'yacht' &&
    activeFilter === 'all' &&
    excludeIds.includes('saloon-below-deck') &&
    excludeIds.includes('sur-la-mer-slip');

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            {variant === 'yacht'
              ? '03 · REAL PHOTOGRAPHY · UNDER SAIL, HELM & ANCHORAGES'
              : 'REAL LIFE OFF THE SCREEN · JEFF BURTON, KEVIN BROWN & S/V SUR LA MER'}
          </p>
          <h3 className="font-serif font-bold text-3xl sm:text-4xl tracking-[0.02em] text-[#09384E] leading-tight">
            {variant === 'yacht'
              ? 'UNDER SAIL, AT THE HELM & ON THE HOOK'
              : 'THE BOAT & CREW MOVING THE BLUE DOT'}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {variant === 'yacht' && (
            <div
              role="group"
              aria-label="Filter vessel photographs"
              className="flex flex-wrap items-center gap-1.5"
            >
              {availableTabs.map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                      isActive
                        ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                        : 'bg-[#FAFBF4] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`ml-1.5 tabular-nums ${
                        isActive ? 'text-[#C39F58]' : 'text-[#53717F]'
                      }`}
                    >
                      {categoryCounts[tab.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#53717F]">
            <Camera className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
            <span className="tabular-nums">
              Inspect any frame ({visiblePhotos.length})
            </span>
          </div>
        </div>
      </div>

      {/* Editorial Bento Photo Grid */}
      {variant === 'yacht' ? (
        useCuratedYachtBento ? (
          <div className="space-y-4">
            {/* Row 1 (Underway Trio): Spinnaker Sleigh Ride (5) + Helm Channel (4) + Saltwater Joy (3) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <PhotoTile
                photo={spinnakerPhoto}
                onOpen={openLightbox}
                className="lg:col-span-5 aspect-[4/5] min-h-[300px] lg:aspect-auto lg:h-[420px]"
                featured
              />
              <div className="lg:col-span-4 grid grid-cols-1 gap-4">
                <PhotoTile
                  photo={helmChannelPhoto}
                  onOpen={openLightbox}
                  className="aspect-[16/10] min-h-[200px] lg:aspect-auto lg:h-[202px]"
                />
                <PhotoTile
                  photo={davitsPhoto}
                  onOpen={openLightbox}
                  className="aspect-[16/10] min-h-[200px] lg:aspect-auto lg:h-[202px]"
                />
              </div>
              <PhotoTile
                photo={helmJoyPhoto}
                onOpen={openLightbox}
                className="lg:col-span-3 aspect-[4/5] min-h-[300px] lg:aspect-auto lg:h-[420px]"
              />
            </div>

            {/* Row 2 (Anchorages & Island Life): Turquoise Cove (4) + Dinghy Beach (4) + Cockpit Brunch (4) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <PhotoTile
                photo={turquoiseBluffPhoto}
                onOpen={openLightbox}
                className="aspect-[4/3] min-h-[220px]"
              />
              <PhotoTile
                photo={dinghyBeachPhoto}
                onOpen={openLightbox}
                className="aspect-[4/3] min-h-[220px]"
              />
              <PhotoTile
                photo={brunchPhoto}
                onOpen={openLightbox}
                className="aspect-[4/3] min-h-[220px]"
              />
            </div>

            {/* Row 3 (Wide Horizon Closer): One Boat, Endless Horizon */}
            <PhotoTile
              photo={anchoredPhoto}
              onOpen={openLightbox}
              className="aspect-[16/9] min-h-[220px] lg:aspect-auto lg:h-[300px]"
              featured
            />
          </div>
        ) : (
          <div
            className={`grid gap-4 ${
              visiblePhotos.length === 1
                ? 'grid-cols-1'
                : visiblePhotos.length === 2
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {visiblePhotos.map((photo) => (
              <PhotoTile
                key={photo.id}
                photo={photo}
                onOpen={openLightbox}
                featured={visiblePhotos.length === 1}
                className={
                  visiblePhotos.length === 1
                    ? 'aspect-[16/9] max-h-[540px]'
                    : 'aspect-[4/3] min-h-[220px]'
                }
              />
            ))}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {/* Mobile horizontal editorial filmstrip (<md) */}
          <div className="flex md:hidden items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#8C6B2C]">
            <span>Swipe crew &amp; vessel gallery</span>
            <span className="tabular-nums">{VESSEL_GALLERY_PHOTOS.length} frames &rarr;</span>
          </div>
          <div className="flex md:grid md:grid-cols-12 gap-3.5 md:gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-1 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0">
            {/* Row 1 (Hero Trio · 360px): Hull Portrait (4) + Below-Deck Saloon (5) + Spinnaker (3) */}
            <PhotoTile
              photo={slipPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-4 md:aspect-auto md:h-[360px]"
              featured
            />
            <PhotoTile
              photo={saloonPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-5 md:aspect-auto md:h-[360px]"
              featured
            />
            <PhotoTile
              photo={spinnakerPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-3 md:aspect-auto md:h-[360px]"
            />

            {/* Row 2 (Underway & Island Magic · 320px): Helm Channel (5) + Turquoise Cove (4) + Helm Joy (3) */}
            <PhotoTile
              photo={helmChannelPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-5 md:aspect-auto md:h-[320px]"
            />
            <PhotoTile
              photo={turquoiseBluffPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-4 md:aspect-auto md:h-[320px]"
              featured
            />
            <PhotoTile
              photo={helmJoyPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-3 md:aspect-auto md:h-[320px]"
            />

            {/* Row 3 (Life Aboard · 260px): Dinghy Beach (3) + Cockpit Brunch (3) + Davits (3) + Anchored Cove (3) */}
            <PhotoTile
              photo={dinghyBeachPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-3 md:aspect-auto md:h-[260px]"
            />
            <PhotoTile
              photo={brunchPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-3 md:aspect-auto md:h-[260px]"
            />
            <PhotoTile
              photo={davitsPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-3 md:aspect-auto md:h-[260px]"
            />
            <PhotoTile
              photo={anchoredPhoto}
              onOpen={openLightbox}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-3 md:aspect-auto md:h-[260px]"
            />
          </div>
        </div>
      )}

      {/* Full-Frame Lightbox Modal */}
      {activePhoto && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#062535]/92 backdrop-blur-sm p-4 sm:p-6 overscroll-contain"
          onClick={closeLightbox}
        >
          <div
            className="relative w-full max-w-5xl rounded-2xl border border-[#1B576E] bg-[#09384E] text-[#FAFBF4] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-4 border-b border-[#1B576E] px-5 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono text-xs font-bold text-[#C39F58] tabular-nums shrink-0">
                  {String(activeIndex + 1).padStart(2, '0')} /{' '}
                  {String(visiblePhotos.length).padStart(2, '0')}
                </span>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A5CED4] truncate">
                  {activePhoto.kicker}
                </span>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeLightbox}
                aria-label="Close photo lightbox"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1B576E] bg-[#062535] text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Image Stage */}
            <div className="relative bg-[#062535] flex items-center justify-center max-h-[70vh] overflow-hidden">
              <img
                src={activePhoto.src}
                alt={activePhoto.alt}
                className="max-h-[70vh] w-auto max-w-full object-contain"
              />

              {visiblePhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepLightbox(-1)}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C39F58]/60 bg-[#09384E]/85 text-[#FAFBF4] hover:bg-[#09384E] hover:border-[#C39F58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] transition-colors"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLightbox(1)}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C39F58]/60 bg-[#09384E]/85 text-[#FAFBF4] hover:bg-[#09384E] hover:border-[#C39F58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] transition-colors"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {/* Caption Footer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#1B576E] px-5 py-4">
              <div className="space-y-1 min-w-0">
                <h4 className="font-display text-2xl tracking-[0.04em] text-[#FAFBF4] leading-none">
                  {activePhoto.title}
                </h4>
                <p className="text-xs sm:text-sm text-[#CBE3E6] leading-relaxed max-w-2xl">
                  {activePhoto.caption}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#C39F58] shrink-0">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{activePhoto.location}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PhotoTile({
  photo,
  onOpen,
  className = '',
  featured = false,
}: {
  photo: VesselPhoto;
  onOpen: (photoId: string) => void;
  className?: string;
  featured?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(photo.id)}
      className={`group relative block w-full overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#09384E] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 ${className}`}
    >
      <img
        src={photo.src}
        alt={photo.alt}
        loading="lazy"
        style={{ objectPosition: photo.objectPosition }}
        className="h-full w-full object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.03]"
      />

      {/* Subtle Bottom Pelagic Scrim for Crisp Caption Legibility (~32% height) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-[#062535]/85 to-transparent" />

      {/* Top-Right Expand Cue */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#FAFBF4]/35 bg-[#09384E]/75 text-[#FAFBF4] opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        <Expand className="h-3.5 w-3.5" />
      </span>

      {/* Bottom Editorial Caption */}
      <div className="absolute inset-x-0 bottom-0 p-4 space-y-0.5">
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
          {photo.kicker}
        </div>
        <div
          className={`font-display tracking-[0.04em] text-[#FAFBF4] leading-tight ${
            featured ? 'text-2xl sm:text-[26px]' : 'text-xl sm:text-2xl'
          }`}
        >
          {photo.title}
        </div>
        <div className="font-mono text-[10px] text-[#CBE3E6]/90 truncate">
          {photo.location}
        </div>
      </div>
    </button>
  );
}
