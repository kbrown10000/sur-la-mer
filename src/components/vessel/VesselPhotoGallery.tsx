'use client';

import { useState, useEffect, useCallback } from 'react';
import { VESSEL_GALLERY_PHOTOS, type VesselPhoto } from '@/data/vessel-gallery';
import { Camera, ChevronLeft, ChevronRight, Expand, MapPin, X } from 'lucide-react';

interface VesselPhotoGalleryProps {
  variant?: 'manifesto' | 'yacht';
}

export default function VesselPhotoGallery({ variant = 'manifesto' }: VesselPhotoGalleryProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const closeLightbox = useCallback(() => setActiveIndex(null), []);

  const stepLightbox = useCallback((delta: number) => {
    setActiveIndex((prev) => {
      if (prev === null) return null;
      return (prev + delta + VESSEL_GALLERY_PHOTOS.length) % VESSEL_GALLERY_PHOTOS.length;
    });
  }, []);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') stepLightbox(1);
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, closeLightbox, stepLightbox]);

  const activePhoto: VesselPhoto | null =
    activeIndex !== null ? VESSEL_GALLERY_PHOTOS[activeIndex] : null;

  const slipPhoto = VESSEL_GALLERY_PHOTOS[0];
  const spinnakerPhoto = VESSEL_GALLERY_PHOTOS[1];
  const helmChannelPhoto = VESSEL_GALLERY_PHOTOS[2];
  const turquoiseBluffPhoto = VESSEL_GALLERY_PHOTOS[3];
  const dinghyBeachPhoto = VESSEL_GALLERY_PHOTOS[4];
  const helmJoyPhoto = VESSEL_GALLERY_PHOTOS[5];
  const brunchPhoto = VESSEL_GALLERY_PHOTOS[6];
  const davitsPhoto = VESSEL_GALLERY_PHOTOS[7];
  const anchoredPhoto = VESSEL_GALLERY_PHOTOS[8];

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            {variant === 'yacht'
              ? 'REAL PHOTOGRAPHY · ABOARD S/V SUR LA MER'
              : 'REAL LIFE OFF THE SCREEN · JEFF BURTON, KEVIN BROWN & S/V SUR LA MER'}
          </p>
          <h3 className="font-serif font-bold text-3xl sm:text-4xl tracking-[0.02em] text-[#09384E] leading-tight">
            {variant === 'yacht'
              ? 'THE ACTUAL BOAT, SAILS, HELM & ANCHORAGES'
              : 'THE BOAT & CREW MOVING THE BLUE DOT'}
          </h3>
        </div>
        <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#53717F]">
          <Camera className="h-3.5 w-3.5 text-[#8C6B2C]" />
          <span>Click any frame to inspect ({VESSEL_GALLERY_PHOTOS.length} photos)</span>
        </div>
      </div>

      {/* Editorial Bento Photo Grid */}
      {variant === 'yacht' ? (
        <div className="space-y-4">
          {/* Top Flagship Row: Hull Portrait (4) + Spinnaker & Helm Cockpit (4) + Right 2-Stack (4) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <PhotoTile
              photo={slipPhoto}
              index={0}
              onOpen={setActiveIndex}
              className="lg:col-span-4 aspect-[4/5] min-h-[300px] lg:aspect-auto lg:h-[470px]"
              featured
            />
            <PhotoTile
              photo={spinnakerPhoto}
              index={1}
              onOpen={setActiveIndex}
              className="lg:col-span-4 aspect-[4/5] min-h-[300px] lg:aspect-auto lg:h-[470px]"
              featured
            />
            <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              <PhotoTile
                photo={helmChannelPhoto}
                index={2}
                onOpen={setActiveIndex}
                className="aspect-[16/10] min-h-[200px] lg:aspect-auto lg:h-[227px]"
              />
              <PhotoTile
                photo={davitsPhoto}
                index={7}
                onOpen={setActiveIndex}
                className="aspect-[16/10] min-h-[200px] lg:aspect-auto lg:h-[227px]"
              />
            </div>
          </div>

          {/* Bottom Anchorage & Lifestyle Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <PhotoTile
              photo={turquoiseBluffPhoto}
              index={3}
              onOpen={setActiveIndex}
              className="aspect-[4/3] min-h-[220px]"
            />
            <PhotoTile
              photo={dinghyBeachPhoto}
              index={4}
              onOpen={setActiveIndex}
              className="aspect-[4/3] min-h-[220px]"
            />
            <PhotoTile
              photo={brunchPhoto}
              index={6}
              onOpen={setActiveIndex}
              className="aspect-[4/3] min-h-[220px]"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Mobile horizontal editorial filmstrip (<md) to prevent 9 stacked full-height photos */}
          <div className="flex md:hidden items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#8C6B2C]">
            <span>Swipe crew &amp; vessel gallery</span>
            <span>{VESSEL_GALLERY_PHOTOS.length} frames &rarr;</span>
          </div>
          <div className="flex md:grid md:grid-cols-12 gap-3.5 md:gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-1 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0">
            {/* Row 1 (Hero Trio · 360px): Hull Portrait (4) + Helm Channel (5) + Spinnaker Sleigh Ride (3) */}
            <PhotoTile
              photo={slipPhoto}
              index={0}
              onOpen={setActiveIndex}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-4 md:aspect-auto md:h-[360px]"
              featured
            />
            <PhotoTile
              photo={helmChannelPhoto}
              index={2}
              onOpen={setActiveIndex}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-5 md:aspect-auto md:h-[360px]"
            />
            <PhotoTile
              photo={spinnakerPhoto}
              index={1}
              onOpen={setActiveIndex}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-3 md:aspect-auto md:h-[360px]"
            />

            {/* Row 2 (Island Magic · 320px): Turquoise Cove Bluff (4) + Dinghy Beach Landing (5) + Helm Joy (3) */}
            <PhotoTile
              photo={turquoiseBluffPhoto}
              index={3}
              onOpen={setActiveIndex}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-4 md:aspect-auto md:h-[320px]"
              featured
            />
            <PhotoTile
              photo={dinghyBeachPhoto}
              index={4}
              onOpen={setActiveIndex}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-5 md:aspect-auto md:h-[320px]"
            />
            <PhotoTile
              photo={helmJoyPhoto}
              index={5}
              onOpen={setActiveIndex}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-3 md:aspect-auto md:h-[320px]"
            />

            {/* Row 3 (Life Aboard · 260px): Cockpit Brunch (5) + Aft Deck Davits (4) + Anchored Cove (3) */}
            <PhotoTile
              photo={brunchPhoto}
              index={6}
              onOpen={setActiveIndex}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-5 md:aspect-auto md:h-[260px]"
            />
            <PhotoTile
              photo={davitsPhoto}
              index={7}
              onOpen={setActiveIndex}
              className="w-[78vw] max-w-[320px] shrink-0 snap-center aspect-[4/3] md:w-auto md:max-w-none md:col-span-4 md:aspect-auto md:h-[260px]"
            />
            <PhotoTile
              photo={anchoredPhoto}
              index={8}
              onOpen={setActiveIndex}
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
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#062535]/92 backdrop-blur-sm p-4 sm:p-6"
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
                  {String(VESSEL_GALLERY_PHOTOS.length).padStart(2, '0')}
                </span>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A5CED4] truncate">
                  {activePhoto.kicker}
                </span>
              </div>
              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close photo lightbox"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1B576E] bg-[#062535] text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Image Stage */}
            <div className="relative bg-[#062535] flex items-center justify-center max-h-[70vh] overflow-hidden">
              <img
                src={activePhoto.src}
                alt={activePhoto.alt}
                className="max-h-[70vh] w-auto max-w-full object-contain"
              />

              <button
                type="button"
                onClick={() => stepLightbox(-1)}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#C39F58]/60 bg-[#09384E]/85 text-[#FAFBF4] hover:bg-[#09384E] hover:border-[#C39F58] transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => stepLightbox(1)}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#C39F58]/60 bg-[#09384E]/85 text-[#FAFBF4] hover:bg-[#09384E] hover:border-[#C39F58] transition-colors"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Caption Footer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#1B576E] px-5 py-4">
              <div className="space-y-1">
                <h4 className="font-display text-2xl tracking-[0.04em] text-[#FAFBF4] leading-none">
                  {activePhoto.title}
                </h4>
                <p className="text-xs sm:text-sm text-[#CBE3E6] leading-relaxed max-w-2xl">
                  {activePhoto.caption}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#C39F58] shrink-0">
                <MapPin className="h-3.5 w-3.5" />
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
  index,
  onOpen,
  className = '',
  featured = false,
}: {
  photo: VesselPhoto;
  index: number;
  onOpen: (idx: number) => void;
  className?: string;
  featured?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(index)}
      className={`group relative block w-full overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#09384E] text-left focus:outline-none focus:ring-2 focus:ring-[#D84F29] focus:ring-offset-2 ${className}`}
    >
      <img
        src={photo.src}
        alt={photo.alt}
        loading="lazy"
        style={{ objectPosition: photo.objectPosition }}
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />

      {/* Subtle Bottom Pelagic Scrim for Crisp Caption Legibility (~32% height) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-[#062535]/85 to-transparent" />

      {/* Top-Right Expand Cue */}
      <span className="pointer-events-none absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#FAFBF4]/35 bg-[#09384E]/70 text-[#FAFBF4] opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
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
