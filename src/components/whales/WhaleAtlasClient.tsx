'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  WhaleSpeciesId,
  WhaleTheaterId,
  WHALE_SPECIES_IDS,
  WHALE_THEATER_IDS,
} from '@/types/whales';
import {
  WHALE_SPECIES,
  WHALE_THEATERS,
  WHALE_ZONES,
} from '@/data/whales';
import WhaleAtlasMap from './WhaleAtlasMap';
import WhaleSightingDossier from './WhaleSightingDossier';
import WhaleCalendarMatrix from './WhaleCalendarMatrix';
import WhaleSpeciesCards from './WhaleSpeciesCards';
import { Compass, Filter, MapPin, Layers, RotateCcw } from 'lucide-react';

/**
 * Main Client Orchestrator for Whales of the Voyage Atlas.
 * Synchronizes URL query parameters (?species=&zone=), species filter rail,
 * 5 regional theater selectors, dual-mode map, sighting dossier, calendar matrix, and field guide.
 * Follows DESIGN.md: Sunlit Hydrographic Chartroom aesthetic with zero raw Unicode emojis.
 */
export default function WhaleAtlasClient() {
  const searchParams = useSearchParams();

  // Initial URL params sanitization
  const initialSpecies = useMemo((): WhaleSpeciesId | 'all' => {
    const sp = searchParams.get('species');
    if (sp && (WHALE_SPECIES_IDS as readonly string[]).includes(sp)) {
      return sp as WhaleSpeciesId;
    }
    return 'all';
  }, [searchParams]);

  const initialZoneId = useMemo((): string | null => {
    const zid = searchParams.get('zone');
    if (zid && WHALE_ZONES.some((z) => z.id === zid)) {
      return zid;
    }
    return null;
  }, [searchParams]);

  // Primary interactive state
  const [selectedSpecies, setSelectedSpecies] = useState<WhaleSpeciesId | 'all'>(initialSpecies);
  const [selectedTheaterId, setSelectedTheaterId] = useState<WhaleTheaterId | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(initialZoneId);
  const [mapMode, setMapMode] = useState<'satellite' | 'chart'>('satellite');

  // Synchronize state changes to URL without reloading the page
  const updateURL = useCallback(
    (species: WhaleSpeciesId | 'all', zoneId: string | null) => {
      if (typeof window === 'undefined') return;

      const params = new URLSearchParams(window.location.search);

      if (species !== 'all') {
        params.set('species', species);
      } else {
        params.delete('species');
      }

      if (zoneId) {
        params.set('zone', zoneId);
      } else {
        params.delete('zone');
      }

      const queryString = params.toString();
      const newPath = queryString
        ? `${window.location.pathname}?${queryString}`
        : window.location.pathname;

      window.history.replaceState(null, '', newPath);
    },
    []
  );

  // Handlers
  const handleSelectSpecies = (speciesId: WhaleSpeciesId | 'all') => {
    setSelectedSpecies(speciesId);
    // If the currently selected zone does not contain this species, clear zone
    if (speciesId !== 'all' && selectedZoneId) {
      const zone = WHALE_ZONES.find((z) => z.id === selectedZoneId);
      const hasSp = zone?.speciesPresence.some((p) => p.speciesId === speciesId);
      if (!hasSp) {
        setSelectedZoneId(null);
        updateURL(speciesId, null);
        return;
      }
    }
    updateURL(speciesId, selectedZoneId);
  };

  const handleSelectZone = (zoneId: string) => {
    setSelectedZoneId(zoneId);
    const zone = WHALE_ZONES.find((z) => z.id === zoneId);
    if (zone) {
      setSelectedTheaterId(zone.theaterId);
    }
    updateURL(selectedSpecies, zoneId);
  };

  const handleClearZone = () => {
    setSelectedZoneId(null);
    updateURL(selectedSpecies, null);
  };

  const handleSelectTheater = (theaterId: WhaleTheaterId | null) => {
    setSelectedTheaterId(theaterId);
    setSelectedZoneId(null);
    updateURL(selectedSpecies, null);
  };

  const handleSelectCalendarCell = (speciesId: WhaleSpeciesId, zoneId: string | null) => {
    setSelectedSpecies(speciesId);
    setSelectedZoneId(zoneId);
    if (zoneId) {
      const zone = WHALE_ZONES.find((z) => z.id === zoneId);
      if (zone) {
        setSelectedTheaterId(zone.theaterId);
      }
    }
    updateURL(speciesId, zoneId);
  };

  const selectedZone = selectedZoneId
    ? WHALE_ZONES.find((z) => z.id === selectedZoneId) || null
    : null;

  const selectedTheater = selectedTheaterId
    ? WHALE_THEATERS.find((t) => t.id === selectedTheaterId) || null
    : null;

  return (
    <div className="w-full">
      {/* Interactive Controls Bar: Species Filter Rail & Theater Selectors */}
      <div className="bg-[#FAFBF4] border-b border-[#D4D7C5] sticky top-[var(--nav-height)] z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col gap-3">
          {/* Top Row: Species Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C6B2C] mr-1 flex-shrink-0">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Species:</span>
            </div>

            <button
              type="button"
              aria-pressed={selectedSpecies === 'all'}
              onClick={() => handleSelectSpecies('all')}
              className={`px-3 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider font-bold transition-all flex-shrink-0 flex items-center gap-1.5 ${
                selectedSpecies === 'all'
                  ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                  : 'bg-[#F2F4E7] text-[#2D4E5E] border border-[#D4D7C5] hover:bg-[#E3F0F0]'
              }`}
            >
              <span>All Cetaceans</span>
              <span className="text-[10px] opacity-75 tabular-nums">(7)</span>
            </button>

            {WHALE_SPECIES.map((sp) => {
              const isSelected = selectedSpecies === sp.id;
              const zoneCount = WHALE_ZONES.filter((z) =>
                z.speciesPresence.some((p) => p.speciesId === sp.id)
              ).length;

              return (
                <button
                  key={sp.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectSpecies(sp.id)}
                  className={`px-3 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider font-bold transition-all flex-shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'bg-[#F2F4E7] text-[#2D4E5E] border border-[#D4D7C5] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: sp.color }}
                    aria-hidden="true"
                  />
                  <span>{sp.commonName}</span>
                  <span className="text-[10px] opacity-75 tabular-nums">({zoneCount})</span>
                </button>
              );
            })}
          </div>

          {/* Bottom Row: 5 Whale Theaters */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#D4D7C5]/60 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C6B2C] mr-1 flex-shrink-0">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Theaters:</span>
              </div>

              <button
                type="button"
                aria-pressed={selectedTheaterId === null}
                onClick={() => handleSelectTheater(null)}
                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] uppercase tracking-wider font-bold transition-all flex items-center gap-1 flex-shrink-0 ${
                  selectedTheaterId === null
                    ? 'bg-[#1B576E] text-[#FAFBF4]'
                    : 'bg-[#FAFBF4] text-[#53717F] hover:text-[#09384E] border border-[#D4D7C5]'
                }`}
              >
                <span>Full Voyage</span>
              </button>

              {WHALE_THEATERS.map((theater) => {
                const isSelected = selectedTheaterId === theater.id;

                return (
                  <button
                    key={theater.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectTheater(theater.id)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] uppercase tracking-wider font-bold transition-all flex-shrink-0 flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#1B576E] text-[#FAFBF4]'
                        : 'bg-[#FAFBF4] text-[#2D4E5E] border border-[#D4D7C5] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <MapPin className="w-3 h-3 text-[#B08B4B]" aria-hidden="true" />
                    <span>{theater.shortName}</span>
                  </button>
                );
              })}
            </div>

            {selectedZoneId && (
              <button
                type="button"
                onClick={handleClearZone}
                className="font-mono text-[11px] text-[#8C6B2C] hover:text-[#09384E] flex items-center gap-1 flex-shrink-0 underline pl-2"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear Zone Pin</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Map & Dossier Container */}
      <section className="py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Map Viewport (8 Columns on Desktop) */}
          <div className="lg:col-span-8 flex flex-col">
            <WhaleAtlasMap
              selectedSpecies={selectedSpecies}
              selectedTheaterId={selectedTheaterId}
              selectedZoneId={selectedZoneId}
              mapMode={mapMode}
              onSelectZone={handleSelectZone}
              onClearZone={handleClearZone}
              onSelectTheater={handleSelectTheater}
              onChangeMapMode={setMapMode}
            />
          </div>

          {/* Sighting Dossier (4 Columns on Desktop) */}
          <div className="lg:col-span-4 flex flex-col">
            <WhaleSightingDossier
              selectedZone={selectedZone}
              selectedSpecies={selectedSpecies}
              selectedTheater={selectedTheater}
              onSelectSpecies={handleSelectSpecies}
              onClearZone={handleClearZone}
            />
          </div>
        </div>
      </section>

      {/* Voyage Whale Calendar Matrix Section */}
      <div className="border-t border-[#D4D7C5] bg-[#FAFBF4]/60">
        <WhaleCalendarMatrix
          selectedSpecies={selectedSpecies}
          selectedZoneId={selectedZoneId}
          onSelectCell={handleSelectCalendarCell}
        />
      </div>

      {/* 7 Species Field Identification Cards Section */}
      <div className="border-t border-[#D4D7C5] bg-[#F2F4E7]">
        <WhaleSpeciesCards
          selectedSpecies={selectedSpecies}
          onSelectSpecies={handleSelectSpecies}
        />
      </div>
    </div>
  );
}