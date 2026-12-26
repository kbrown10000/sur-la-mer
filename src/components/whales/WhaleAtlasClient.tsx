'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  WhaleSpeciesId,
  WhaleTheaterId,
  WHALE_SPECIES_IDS,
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
import ChartSelect from '@/components/shared/ChartSelect';
import {
  ActiveSelectionBar,
  type ActiveSelectionChip,
} from '@/components/shared/ActiveSelectionBar';
import { Filter, RotateCcw } from 'lucide-react';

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

  const handleResetFilters = () => {
    setSelectedSpecies('all');
    setSelectedTheaterId(null);
    setSelectedZoneId(null);
    updateURL('all', null);
  };

  const selectedZone = selectedZoneId
    ? WHALE_ZONES.find((z) => z.id === selectedZoneId) || null
    : null;

  const selectedTheater = selectedTheaterId
    ? WHALE_THEATERS.find((t) => t.id === selectedTheaterId) || null
    : null;

  const filteredZoneCount = useMemo(() => {
    return WHALE_ZONES.filter((z) => {
      const matchesSpecies =
        selectedSpecies === 'all' ||
        z.speciesPresence.some((p) => p.speciesId === selectedSpecies);
      const matchesTheater =
        selectedTheaterId === null || z.theaterId === selectedTheaterId;
      return matchesSpecies && matchesTheater;
    }).length;
  }, [selectedSpecies, selectedTheaterId]);

  const selectedSpeciesObj = selectedSpecies !== 'all'
    ? WHALE_SPECIES.find((sp) => sp.id === selectedSpecies) || null
    : null;

  const hasAnySelection =
    selectedSpecies !== 'all' || selectedTheaterId !== null || selectedZoneId !== null;

  const activeSelectionChips = useMemo<ActiveSelectionChip[]>(() => {
    const chips: ActiveSelectionChip[] = [
      {
        label: 'Theater',
        value: selectedTheater ? selectedTheater.shortName : 'Full Voyage (5)',
        tone: selectedTheater ? 'pelagic' : 'default',
      },
      {
        label: 'Coverage',
        value: `${filteredZoneCount} ${filteredZoneCount === 1 ? 'Zone' : 'Zones'}`,
        tone: 'reef',
      },
    ];
    if (selectedZone) {
      chips.push({
        label: 'Zone',
        value: selectedZone.name,
        tone: 'brass',
      });
    }
    return chips;
  }, [selectedTheater, filteredZoneCount, selectedZone]);

  return (
    <div className="w-full">
      {/* Compact Single-Row Sticky Controls Toolbar: Species Rail + Theater ChartSelect + Summary */}
      <div className="bg-[#FAFBF4]/95 backdrop-blur-sm border-b border-[#D4D7C5] sticky top-[var(--nav-height)] z-30 shadow-sm">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8 py-2 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2">
          {/* Left: Species Chips in Horizontal Scroll Rail */}
          <div
            role="group"
            aria-label="Filter whale atlas by species"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1"
          >
            <div className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] mr-0.5 flex-shrink-0">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Species</span>
            </div>

            <button
              type="button"
              aria-pressed={selectedSpecies === 'all'}
              onClick={() => handleSelectSpecies('all')}
              className={`px-2.5 py-1 rounded-full font-mono text-[11px] uppercase tracking-wider transition-colors flex-shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                selectedSpecies === 'all'
                  ? 'bg-[#09384E] border border-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                  : 'bg-[#FAFBF4] border border-[#D4D7C5] text-[#2D4E5E] font-semibold hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
              }`}
            >
              <span>All</span>
              <span className="text-[10px] opacity-80 tabular-nums">(7)</span>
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
                  className={`px-2.5 py-1 rounded-full font-mono text-[11px] uppercase tracking-wider transition-colors flex-shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                    isSelected
                      ? 'bg-[#09384E] border border-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                      : 'bg-[#FAFBF4] border border-[#D4D7C5] text-[#2D4E5E] font-semibold hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: sp.color }}
                    aria-hidden="true"
                  />
                  <span>{sp.commonName}</span>
                  <span className="text-[10px] opacity-80 tabular-nums">({zoneCount})</span>
                </button>
              );
            })}
          </div>

          {/* Right: Compact Theater ChartSelect */}
          <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0 xl:pl-3 xl:border-l xl:border-[#D4D7C5]/80">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="whale-theater-select"
                className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] whitespace-nowrap"
              >
                Theater
              </label>
              <ChartSelect
                id="whale-theater-select"
                aria-label="Filter by regional whale theater"
                selectSize="sm"
                active={selectedTheaterId !== null}
                value={selectedTheaterId ?? ''}
                onChange={(e) =>
                  handleSelectTheater((e.target.value || null) as WhaleTheaterId | null)
                }
                wrapperClassName="w-[188px] sm:w-[205px]"
                className="py-1.5 text-[11px] font-mono uppercase tracking-wider rounded-lg"
              >
                <option value="">Full Voyage (5)</option>
                {WHALE_THEATERS.map((theater) => (
                  <option key={theater.id} value={theater.id}>
                    {theater.shortName}
                  </option>
                ))}
              </ChartSelect>
            </div>
          </div>
        </div>
      </div>

      {/* Active Selection Context Strip (non-sticky to preserve laptop viewport height) */}
      <ActiveSelectionBar
        kicker="WHALE ATLAS"
        title={selectedSpeciesObj ? selectedSpeciesObj.commonName : 'All Cetacean Species'}
        chips={activeSelectionChips}
        onReset={hasAnySelection ? handleResetFilters : undefined}
        resetLabel="Reset Filters"
        maxWidthClass="max-w-[1440px]"
        actions={
          selectedZoneId ? (
            <button
              type="button"
              onClick={handleClearZone}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#8C6B2C]/50 bg-[#FAFBF4] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#6E521F] hover:bg-[#E8EBD8] hover:text-[#09384E] transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Clear Zone Pin</span>
            </button>
          ) : undefined
        }
      />

      {/* Main Map & Dossier Container */}
      <section className="py-5 px-4 sm:px-6 lg:px-6 xl:px-8 max-w-[1440px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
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