'use client';

import React from 'react';
import { WHALE_SPECIES } from '@/data/whales';
import { WhaleSpeciesId } from '@/types/whales';
import WhaleSilhouetteSVG from './WhaleSilhouetteSVG';
import { Compass, Waves, ArrowUpRight, CheckCircle2 } from 'lucide-react';

export interface WhaleSpeciesCardsProps {
  selectedSpecies: WhaleSpeciesId | 'all';
  onSelectSpecies: (speciesId: WhaleSpeciesId) => void;
}

/**
 * 7 Field Identification Cards featuring bespoke vector silhouettes,
 * biological specs, field identification cues, and one-click map focus.
 * Follows DESIGN.md: Elevated Vellum cards, tabular-nums telemetry, and zero raw Unicode emojis.
 */
export default function WhaleSpeciesCards({
  selectedSpecies,
  onSelectSpecies,
}: WhaleSpeciesCardsProps) {
  const handleShowOnMap = (speciesId: WhaleSpeciesId) => {
    onSelectSpecies(speciesId);
    if (typeof window !== 'undefined') {
      const mapEl = document.getElementById('whale-atlas-map');
      if (mapEl) {
        mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <p className="font-mono text-xs uppercase tracking-widest text-[#8C6B2C] mb-1">
          FIELD RECONNAISSANCE & IDENTIFICATION GUIDE
        </p>
        <h2 className="font-display text-3xl sm:text-4xl text-[#09384E] uppercase tracking-wide">
          7 Cetaceans of the 9,350 NM Crossing
        </h2>
        <p className="font-sans text-sm sm:text-base text-[#2D4E5E] max-w-3xl mt-2 leading-relaxed">
          From the nutrient-rich upwelling trenches of California and the shallow warm nurseries of Costa Rica
          to the 3,000-meter abyssal canyons of the Azores Whale Triangle and Gibraltar shelf breaks,
          every species on <em>S/V Sur La Mer</em>&apos;s horizon carries a distinctive blow signature, dive behavior,
          and migratory timetable.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {WHALE_SPECIES.map((species) => {
          const isSelected = selectedSpecies === species.id;

          return (
            <article
              key={species.id}
              id={`species-card-${species.id}`}
              className={`group rounded-2xl border transition-all duration-300 flex flex-col justify-between overflow-hidden ${
                isSelected
                  ? 'bg-[#FAFBF4] border-[#09384E] shadow-md ring-2 ring-[#09384E]/20'
                  : 'bg-[#FAFBF4] border-[#D4D7C5] hover:border-[#8C6B2C]/50 hover:shadow-sm'
              }`}
            >
              <div>
                {/* Real Wildlife Photograph Banner */}
                <figure className="relative aspect-[16/10] w-full overflow-hidden bg-[#062535] border-b border-[#D4D7C5]">
                  <img
                    src={species.imageUrl}
                    alt={species.imageAlt}
                    loading="lazy"
                    style={{ objectPosition: species.imagePosition || 'center center' }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#062535]/85 via-[#062535]/30 to-transparent" />
                  {isSelected && (
                    <span className="absolute top-3 right-3 font-mono text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-[#09384E]/95 text-[#FAFBF4] border border-[#C39F58]/60 shadow-sm">
                      Active on Map
                    </span>
                  )}
                  <figcaption className="absolute inset-x-0 bottom-0 px-3.5 py-2 flex items-end justify-between gap-2">
                    <span className="font-mono text-[9px] tracking-wide text-[#E3F0F0]/90 truncate">
                      {species.imageCredit}
                    </span>
                  </figcaption>
                </figure>

                {/* Header & Species Identity */}
                <div className="p-6 pb-4">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: species.color }}
                          aria-hidden="true"
                        />
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C6B2C]">
                          {species.family}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl text-[#09384E] tracking-wide leading-none">
                        {species.commonName}
                      </h3>
                      <p className="font-sans italic text-xs text-[#53717F] mt-0.5">
                        {species.scientificName}
                      </p>
                    </div>
                  </div>

                  {/* Compact Spout & Fluke Field-ID Silhouette Strip */}
                  <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#E3F0F0]/55 border border-[#D4D7C5]/70 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E] block">
                        Spout &amp; Profile ID
                      </span>
                      <span className="font-sans text-[11px] text-[#2D4E5E] leading-snug line-clamp-2 block mt-0.5">
                        {species.blowDescription}
                      </span>
                    </div>
                    <WhaleSilhouetteSVG
                      speciesId={species.id}
                      color={species.color}
                      strokeColor={species.strokeColor}
                      className="w-24 sm:w-28 h-auto flex-shrink-0 drop-shadow-sm"
                    />
                  </div>

                {/* Physical Specifications Grid (Tabular-nums) */}
                <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[#F2F4E7]/70 border border-[#D4D7C5]/50 mb-4 font-mono text-xs text-[#09384E]">
                  <div>
                    <span className="text-[10px] block uppercase text-[#53717F]">Length</span>
                    <span className="font-bold tabular-nums">{species.lengthRange}</span>
                  </div>
                  <div>
                    <span className="text-[10px] block uppercase text-[#53717F]">Weight</span>
                    <span className="font-bold tabular-nums">{species.weightRange}</span>
                  </div>
                  <div>
                    <span className="text-[10px] block uppercase text-[#53717F]">Spout</span>
                    <span className="font-bold tabular-nums">{species.blowHeightFt}</span>
                  </div>
                  <div>
                    <span className="text-[10px] block uppercase text-[#53717F]">Dive Depth</span>
                    <span className="font-bold text-[11px] truncate block" title={species.diveProfile}>
                      {species.diveProfile.split(';')[0]}
                    </span>
                  </div>
                </div>

                {/* Blow signature & behavior description */}
                <div className="mb-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B576E] mb-1 font-mono uppercase tracking-wider">
                    <Waves className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Blow Signature</span>
                  </div>
                  <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                    {species.blowDescription}
                  </p>
                </div>

                {/* Identification Tips */}
                <div className="mb-4">
                  <span className="text-[11px] font-bold text-[#09384E] uppercase tracking-wider font-mono block mb-1.5">
                    Field Identification Cues
                  </span>
                  <ul className="space-y-1.5 font-sans text-xs text-[#2D4E5E]">
                    {species.identificationTips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[#1B7A5E] flex-shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Voyage Highlight */}
                <div className="pt-3 border-t border-[#D4D7C5]/60">
                  <span className="text-[11px] font-bold text-[#8C6B2C] uppercase tracking-wider font-mono block mb-1">
                    Voyage Highlight
                  </span>
                  <p className="font-sans text-xs text-[#09384E] leading-relaxed">
                    {species.voyageHighlight}
                  </p>
                </div>
              </div>
              </div>

              {/* Action Footer */}
              <div className="p-4 bg-[#F2F4E7]/50 border-t border-[#D4D7C5] flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleShowOnMap(species.id)}
                  className={`w-full py-2.5 px-4 rounded-full font-mono text-xs uppercase tracking-wider font-bold transition-colors flex items-center justify-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#09384E] text-[#F2F4E7] hover:bg-[#062535]'
                      : 'bg-[#FAFBF4] text-[#09384E] border border-[#D4D7C5] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isSelected ? 'Active on Map' : 'Show on Map'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}