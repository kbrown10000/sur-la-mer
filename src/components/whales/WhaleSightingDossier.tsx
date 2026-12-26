'use client';

import React from 'react';
import Link from 'next/link';
import { WhaleZone, WhaleSpeciesId, WhaleTheater, OverlapTier } from '@/types/whales';
import { WHALE_SPECIES, WHALE_THEATERS, WHALE_ZONES } from '@/data/whales';
import { CANONICAL_PORTS } from '@/data/ports';
import WhaleSilhouetteSVG from './WhaleSilhouetteSVG';
import {
  Compass,
  Anchor,
  Calendar,
  Waves,
  Sparkles,
  AlertTriangle,
  ArrowRight,
  MapPin,
  X,
  Info,
} from 'lucide-react';

export interface WhaleSightingDossierProps {
  selectedZone: WhaleZone | null;
  selectedSpecies: WhaleSpeciesId | 'all';
  selectedTheater: WhaleTheater | null;
  onSelectSpecies: (speciesId: WhaleSpeciesId) => void;
  onClearZone?: () => void;
}

const TIER_BADGES: Record<
  OverlapTier,
  { label: string; bg: string; text: string; border: string }
> = {
  peak: {
    label: 'PEAK SEASON',
    bg: 'bg-[#1B7A5E]',
    text: 'text-[#FAFBF4]',
    border: 'border-[#135944]',
  },
  strong: {
    label: 'STRONG PROBABILITY',
    bg: 'bg-[#1B576E]',
    text: 'text-[#FAFBF4]',
    border: 'border-[#09384E]',
  },
  shoulder: {
    label: 'SHOULDER / EARLY',
    bg: 'bg-[#F2F4E7]',
    text: 'text-[#8C6B2C]',
    border: 'border-[#B08B4B]/60',
  },
};

/**
 * Contextual Sighting Dossier detail panel.
 * Displays deep intelligence for the currently selected WhaleZone,
 * honest seasonal presence breakdown, bonus wildlife callouts, and leg CTAs.
 * Follows DESIGN.md: Elevated Vellum, zero raw Unicode emojis, Signal-Buoy Coral strictly for primary CTAs and orca alert.
 */
export default function WhaleSightingDossier({
  selectedZone,
  selectedSpecies,
  selectedTheater,
  onSelectSpecies,
  onClearZone,
}: WhaleSightingDossierProps) {
  // If no zone is selected, render overview / theater intelligence
  if (!selectedZone) {
    const activeSpeciesObj =
      selectedSpecies !== 'all'
        ? WHALE_SPECIES.find((s) => s.id === selectedSpecies)
        : null;

    const matchingZones =
      selectedSpecies === 'all'
        ? WHALE_ZONES
        : WHALE_ZONES.filter((z) =>
            z.speciesPresence.some((p) => p.speciesId === selectedSpecies)
          );

    return (
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-5 flex flex-col justify-between h-full shadow-sm lg:max-h-[clamp(472px,calc(100dvh-158px),612px)] lg:overflow-y-auto overscroll-contain">
        <div>
          <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-[#D4D7C5]">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#8C6B2C]" aria-hidden="true" />
              <span className="font-mono text-xs uppercase tracking-wider font-bold text-[#8C6B2C]">
                SIGHTING DOSSIER & RECONNAISSANCE
              </span>
            </div>
            <span className="font-mono text-xs text-[#53717F] tabular-nums">
              {matchingZones.length} Active Zones
            </span>
          </div>

          {activeSpeciesObj ? (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: activeSpeciesObj.color }}
                  aria-hidden="true"
                />
                <h3 className="font-display text-2xl text-[#09384E] tracking-wide">
                  {activeSpeciesObj.commonName}
                </h3>
              </div>
              <p className="font-sans italic text-xs text-[#53717F] mb-3">
                {activeSpeciesObj.scientificName} &middot; {activeSpeciesObj.family}
              </p>
              <figure className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#062535] mb-3 shadow-sm">
                <img
                  src={activeSpeciesObj.imageUrl}
                  alt={activeSpeciesObj.imageAlt}
                  style={{ objectPosition: activeSpeciesObj.imagePosition || 'center center' }}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#062535]/85 to-transparent" />
                <figcaption className="absolute inset-x-0 bottom-0 px-3 py-1.5 font-mono text-[9px] text-[#E3F0F0]/90 truncate">
                  {activeSpeciesObj.imageCredit}
                </figcaption>
              </figure>
              <div className="px-3 py-2 rounded-xl bg-[#E3F0F0]/60 border border-[#D4D7C5]/60 mb-4 flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                  Blow: {activeSpeciesObj.blowHeightFt}
                </span>
                <WhaleSilhouetteSVG
                  speciesId={activeSpeciesObj.id}
                  color={activeSpeciesObj.color}
                  strokeColor={activeSpeciesObj.strokeColor}
                  className="w-24 h-auto flex-shrink-0 drop-shadow-sm"
                />
              </div>
              <p className="font-sans text-xs sm:text-sm text-[#2D4E5E] leading-relaxed mb-4">
                {activeSpeciesObj.voyageHighlight}
              </p>
            </div>
          ) : selectedTheater ? (
            <div className="mb-6">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#8C6B2C] font-bold block mb-1">
                Regional Whale Theater
              </span>
              <h3 className="font-display text-2xl text-[#09384E] tracking-wide mb-1">
                {selectedTheater.name}
              </h3>
              <p className="font-sans text-xs text-[#53717F] mb-3">
                {selectedTheater.subtitle}
              </p>
              <p className="font-sans text-xs sm:text-sm text-[#2D4E5E] leading-relaxed mb-4">
                {selectedTheater.description}
              </p>
            </div>
          ) : (
            <div className="mb-6">
              <h3 className="font-display text-2xl text-[#09384E] tracking-wide mb-2">
                The 9,350 NM Cetacean Track
              </h3>
              <p className="font-sans text-xs sm:text-sm text-[#2D4E5E] leading-relaxed mb-4">
                Select any marine zone on the chart, click a regional theater pill,
                or tap a cell in the Voyage Whale Calendar below to inspect precise bathymetry,
                blow profiles, seasonal probabilities, and landfall ports.
              </p>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] mb-4">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#1B576E] flex-shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                Click any highlighted marine polygon on the map or select a populated cell in the
                seasonal matrix to open this zone&apos;s full intelligence dossier.
              </p>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#D4D7C5] flex flex-col gap-2">
          <Link
            href="/join"
            className="w-full py-3 px-5 rounded-full bg-[#D84F29] text-white font-mono text-xs uppercase tracking-wider font-bold text-center hover:bg-[#BD3F1D] transition-colors shadow-sm flex items-center justify-center gap-2"
          >
            <span>Claim a Berth on the Voyage</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            href="/ports"
            className="w-full py-2.5 px-4 rounded-full bg-[#FAFBF4] border border-[#D4D7C5] text-[#09384E] font-mono text-xs uppercase tracking-wider font-bold text-center hover:bg-[#E3F0F0] transition-colors"
          >
            Explore All 12 Milestone Ports
          </Link>
        </div>
      </div>
    );
  }

  // Zone details
  const theater = WHALE_THEATERS.find((t) => t.id === selectedZone.theaterId);
  const canonicalPort = CANONICAL_PORTS.find(
    (p) => p.slug === selectedZone.canonicalPortSlug
  );

  const hasOrca = selectedZone.speciesPresence.some((p) => p.speciesId === 'orca');

  // Featured species photo for the selected zone: prefer the active species if present, else top-listed species
  const featuredPresence =
    (selectedSpecies !== 'all'
      ? selectedZone.speciesPresence.find((p) => p.speciesId === selectedSpecies)
      : undefined) || selectedZone.speciesPresence[0];
  const featuredSpecies = featuredPresence
    ? WHALE_SPECIES.find((s) => s.id === featuredPresence.speciesId)
    : undefined;

  return (
    <div className="bg-[#FAFBF4] border border-[#09384E] rounded-2xl p-5 flex flex-col justify-between h-full shadow-md lg:max-h-[clamp(472px,calc(100dvh-158px),612px)] lg:overflow-y-auto overscroll-contain">
      <div>
        {/* Top Header & Dismiss Button */}
        <div className="flex items-start justify-between gap-3 pb-3 mb-4 border-b border-[#D4D7C5]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-[11px] uppercase tracking-wider font-bold text-[#8C6B2C]">
                {theater?.shortName || 'Whale Sanctuary'}
              </span>
              <span className="text-[#D4D7C5]">&middot;</span>
              <span className="font-mono text-[11px] text-[#53717F] tabular-nums">
                Milestone {selectedZone.orderNumber}
              </span>
            </div>
            <h3 className="font-display text-2xl text-[#09384E] tracking-wide leading-tight">
              {selectedZone.name}
            </h3>
          </div>

          {onClearZone && (
            <button
              type="button"
              onClick={onClearZone}
              className="p-1.5 rounded-full text-[#53717F] hover:text-[#09384E] hover:bg-[#E3F0F0] transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
              aria-label="Close zone dossier"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Featured Whale Species Photograph for this Zone */}
        {featuredSpecies && (
          <figure className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#062535] mb-4 shadow-sm">
            <img
              src={featuredSpecies.imageUrl}
              alt={featuredSpecies.imageAlt}
              style={{ objectPosition: featuredSpecies.imagePosition || 'center center' }}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#062535]/90 via-[#062535]/35 to-transparent" />
            <figcaption className="absolute inset-x-0 bottom-0 px-3 py-2 flex items-end justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] truncate">
                Featured: {featuredSpecies.commonName}
              </span>
              <span className="font-mono text-[9px] text-[#CBE3E6]/90 truncate max-w-[55%] text-right">
                {featuredSpecies.imageCredit}
              </span>
            </figcaption>
          </figure>
        )}

        {/* Milestone & Coordinate Badges */}
        <div className="flex flex-wrap items-center gap-2 mb-4 font-mono text-xs">
          {canonicalPort && (
            <Link
              href={`/ports/${canonicalPort.slug}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E3F0F0] text-[#09384E] hover:bg-[#CBE3E6] transition-colors"
            >
              <Anchor className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
              <span className="font-bold">{canonicalPort.name}</span>
            </Link>
          )}

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F2F4E7] text-[#2D4E5E] border border-[#D4D7C5]">
            <Calendar className="w-3 h-3 text-[#8C6B2C]" aria-hidden="true" />
            <span className="tabular-nums">
              {canonicalPort?.arrivalWindow || 'Voyage Window'}
            </span>
          </span>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F2F4E7] text-[#53717F] border border-[#D4D7C5] tabular-nums">
            <MapPin className="w-3 h-3" aria-hidden="true" />
            <span>{selectedZone.coordinates.formatted}</span>
          </span>
        </div>

        {/* Bathymetry & Passage Context */}
        <div className="p-3.5 rounded-xl bg-[#F2F4E7]/70 border border-[#D4D7C5] mb-5 space-y-2">
          <div className="flex items-start gap-2">
            <Waves className="w-3.5 h-3.5 text-[#1B576E] flex-shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
              <strong className="font-mono uppercase text-[10px] text-[#09384E] block">
                Bathymetry Profile
              </strong>
              {selectedZone.depthDescription}
            </p>
          </div>
          <p className="font-sans text-xs text-[#53717F] italic leading-relaxed pt-1.5 border-t border-[#D4D7C5]/50">
            {selectedZone.passageContext}
          </p>
        </div>

        {/* Species Presence Breakdown */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#09384E]">
              Cetacean Presence on Our Watch
            </span>
            <span className="font-mono text-[10px] text-[#53717F]">
              {selectedZone.speciesPresence.length} Recorded
            </span>
          </div>

          <div className="space-y-3">
            {selectedZone.speciesPresence.map((presence) => {
              const sp = WHALE_SPECIES.find((s) => s.id === presence.speciesId);
              if (!sp) return null;

              const badge = TIER_BADGES[presence.tier];
              const isCurrentSpecies = selectedSpecies === presence.speciesId;

              return (
                <div
                  key={presence.speciesId}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    isCurrentSpecies
                      ? 'bg-[#E3F0F0]/60 border-[#09384E] shadow-sm'
                      : 'bg-[#FAFBF4] border-[#D4D7C5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <button
                      type="button"
                      onClick={() => onSelectSpecies(presence.speciesId)}
                      className="flex items-center gap-2 group text-left rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: sp.color }}
                        aria-hidden="true"
                      />
                      <span className="font-sans font-bold text-xs text-[#09384E] group-hover:text-[#1B576E] transition-colors">
                        {sp.commonName}
                      </span>
                    </button>

                    <span
                      className={`font-mono text-[9px] uppercase tracking-wider font-bold px-2 py-0.5 rounded border ${badge.bg} ${badge.text} ${badge.border}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-16 flex-shrink-0 p-1 rounded bg-[#F2F4E7] border border-[#D4D7C5]/60 flex items-center justify-center">
                      <WhaleSilhouetteSVG
                        speciesId={presence.speciesId}
                        color={sp.color}
                        strokeColor={sp.strokeColor}
                        className="w-full h-auto"
                      />
                    </div>
                    <p className="font-sans text-xs text-[#2D4E5E] leading-relaxed">
                      {presence.seasonalNote}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bonus Wildlife on this Leg */}
        {selectedZone.bonusWildlife.length > 0 && (
          <div className="p-3.5 rounded-xl bg-[#E3F0F0]/50 border border-[#D4D7C5] mb-5">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1B7A5E] mb-2">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bonus Wildlife on This Leg</span>
            </div>
            <ul className="grid grid-cols-1 gap-1.5 font-sans text-xs text-[#09384E]">
              {selectedZone.bonusWildlife.map((item, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1B7A5E] flex-shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Special Iberian Orca Advisory Callout */}
        {hasOrca && (
          <div className="p-4 rounded-xl bg-[#1E293B] text-[#FAFBF4] border border-[#D84F29] mb-5">
            <div className="flex items-center gap-2 mb-1.5">
              <AlertTriangle className="w-4 h-4 text-[#D84F29] flex-shrink-0" aria-hidden="true" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#FAFBF4]">
                Iberian Orca Safety Advisory
              </span>
            </div>
            <p className="font-sans text-xs text-[#E3F0F0] leading-relaxed mb-3">
              Active tuna-hunting Gladis subpopulation corridor. <em>S/V Sur La Mer</em> adheres to the
              mandatory shallow-water coastal contour protocol (&lt;20m depth) and daily GT Orca
              Atlantica radio updates.
            </p>
            <Link
              href="/playbook?tab=iberian-orca"
              className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-mono text-[11px] uppercase tracking-wider font-bold transition-colors"
            >
              <span>Read Iberian Orca Advisory (&lt;20m Protocol)</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>

      {/* Action Footer CTAs */}
      <div className="pt-4 border-t border-[#D4D7C5] flex flex-col gap-2 mt-2">
        <Link
          href={`/join?port=${selectedZone.canonicalPortSlug}`}
          className="w-full py-3 px-5 rounded-full bg-[#D84F29] text-white font-mono text-xs uppercase tracking-wider font-bold text-center hover:bg-[#BD3F1D] transition-colors shadow-sm flex items-center justify-center gap-2"
        >
          <span>Join S/V Sur La Mer for This Leg</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
        <Link
          href={`/ports/${selectedZone.canonicalPortSlug}`}
          className="w-full py-2.5 px-4 rounded-full bg-[#FAFBF4] border border-[#D4D7C5] text-[#09384E] font-mono text-xs uppercase tracking-wider font-bold text-center hover:bg-[#E3F0F0] transition-colors flex items-center justify-center gap-1.5"
        >
          <Anchor className="w-3.5 h-3.5 text-[#1B576E]" aria-hidden="true" />
          <span>Port Guide &amp; Anchorages</span>
        </Link>
      </div>
    </div>
  );
}