'use client';

import React, { Suspense, useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CANONICAL_PORTS } from '@/data/ports';
import PortCard from '@/components/ports/PortCard';
import PortComparisonTable from '@/components/ports/PortComparisonTable';
import AirportsAndMarinasGuide from '@/components/ports/AirportsAndMarinasGuide';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
import {
  ActiveSelectionBar,
  type ActiveSelectionChip,
} from '@/components/shared/ActiveSelectionBar';
import { OceanBasin } from '@/types/hubs';
import {
  LayoutGrid,
  Table as TableIcon,
  Plane,
  Search,
  Anchor,
  ArrowRight,
  UserPlus,
  Route,
} from 'lucide-react';

type DirectoryViewMode = 'grid' | 'table' | 'hubs';

const REGION_LABELS: Record<'all' | OceanBasin, string> = {
  all: 'All Basins',
  pacific: 'Pacific Coast',
  caribbean: 'Caribbean & Bahamas',
  atlantic: 'Atlantic Crossing',
  mediterranean: 'Mediterranean',
};

const VIEW_MODE_LABELS: Record<DirectoryViewMode, string> = {
  grid: 'Editorial Cards',
  table: 'Admiralty Ledger',
  hubs: 'Airports & Marinas',
};

function parseViewMode(value: string | null): DirectoryViewMode {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'table' || normalized === 'hubs' || normalized === 'grid') {
    return normalized;
  }
  return 'grid';
}

function PortsDirectoryContent() {
  const searchParams = useSearchParams();
  const viewParam = searchParams.get('view');

  const [selectedRegion, setSelectedRegion] = useState<'all' | OceanBasin>('all');
  const [viewMode, setViewMode] = useState<DirectoryViewMode>(() =>
    parseViewMode(viewParam)
  );
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    setViewMode(parseViewMode(viewParam));
  }, [viewParam]);

  const handleSelectViewMode = (mode: DirectoryViewMode) => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (mode === 'grid') {
        url.searchParams.delete('view');
      } else {
        url.searchParams.set('view', mode);
      }
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  };

  const filteredPorts = useMemo(() => {
    return CANONICAL_PORTS.filter((port) => {
      if (selectedRegion === 'pacific' && port.id > 3) return false;
      if (selectedRegion === 'caribbean' && (port.id < 4 || port.id > 6)) return false;
      if (selectedRegion === 'atlantic' && (port.id < 7 || port.id > 8)) return false;
      if (selectedRegion === 'mediterranean' && port.id < 9) return false;

      const trimmedQuery = searchQuery.trim();
      if (trimmedQuery) {
        const q = trimmedQuery.toLowerCase();
        return (
          port.name.toLowerCase().includes(q) ||
          port.shortName.toLowerCase().includes(q) ||
          port.region.toLowerCase().includes(q) ||
          port.prevailingWind.toLowerCase().includes(q) ||
          port.tagline.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [selectedRegion, searchQuery]);

  const trimmedSearch = searchQuery.trim();
  const hasActiveFilters = selectedRegion !== 'all' || trimmedSearch.length > 0;

  const handleClearFilters = () => {
    setSelectedRegion('all');
    setSearchQuery('');
  };

  const activeSelectionTitle =
    viewMode === 'hubs' && trimmedSearch.length > 0
      ? `${REGION_LABELS[selectedRegion]} (Hubs Directory)`
      : `${REGION_LABELS[selectedRegion]} (${filteredPorts.length} ${
          filteredPorts.length === 1 ? 'Port' : 'Ports'
        })`;

  const activeSelectionChips = useMemo<ActiveSelectionChip[]>(() => {
    const chips: ActiveSelectionChip[] = [
      {
        label: 'View',
        value: VIEW_MODE_LABELS[viewMode],
        tone: 'pelagic',
      },
    ];
    if (trimmedSearch.length > 0) {
      chips.push({
        label: 'Search',
        value: trimmedSearch,
        tone: 'brass',
      });
    }
    chips.push(
      viewMode === 'hubs' && trimmedSearch.length > 0
        ? {
            label: 'Scope',
            value: 'IATA, Marinas & Hotels',
            tone: 'reef',
          }
        : {
            label: 'Matching',
            value: `${filteredPorts.length} of ${CANONICAL_PORTS.length}`,
            tone: 'reef',
          }
    );
    return chips;
  }, [viewMode, trimmedSearch, filteredPorts.length]);

  return (
    <div className="min-h-screen chart-grid-bg text-[#09384E] py-5 sm:py-6 px-4 sm:px-6 lg:px-8">
      <div
        className={`${
          viewMode === 'grid' ? 'max-w-7xl' : 'max-w-[1440px]'
        } mx-auto space-y-5`}
      >
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#C9CDBB] pb-5">
          <div className="space-y-2 max-w-3xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#6E521F]">
              EXPEDITION ATLAS &bull; SANTA BARBARA TO AMALFI COAST
            </p>
            <h1 className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl tracking-tight text-[#09384E] leading-[1.05]">
              12 MAJOR MILESTONES. 9,350 NAUTICAL MILES.
            </h1>
            <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
              From Santa Barbara through the Panama Canal, across the Azores High, to the sunlit cliffs of Capri and Amalfi. Inspect every milestone&apos;s custom passport stamp, verified anchorages, arrival festivals, and harborfront stays.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2.5 text-center">
              <span className="font-display text-2xl sm:text-3xl text-[#09384E] tabular-nums block leading-none">12</span>
              <span className="font-mono text-[10px] uppercase text-[#53717F] mt-1 block">Milestones</span>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2.5 text-center">
              <span className="font-display text-2xl sm:text-3xl text-[#1B7A5E] tabular-nums block leading-none">110</span>
              <span className="font-mono text-[10px] uppercase text-[#53717F] mt-1 block">Anchorages</span>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2.5 text-center">
              <span className="font-display text-2xl sm:text-3xl text-[#D84F29] tabular-nums block leading-none">9,350</span>
              <span className="font-mono text-[10px] uppercase text-[#53717F] mt-1 block">Nautical Miles</span>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2.5 text-center">
              <span className="font-display text-2xl sm:text-3xl text-[#8C6B2C] tabular-nums block leading-none">4</span>
              <span className="font-mono text-[10px] uppercase text-[#53717F] mt-1 block">Ocean Basins</span>
            </div>
          </div>
        </div>

        {/* All 11 Coastal Legs Live — Compact 1-Row HorizontalScrollRail */}
        <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] px-4 py-2.5 flex flex-col lg:flex-row lg:items-center gap-2.5 lg:gap-3 text-xs text-[#2D4E5E] shadow-sm">
          <div className="flex items-center gap-2 shrink-0">
            <Route className="h-4 w-4 text-[#8C6B2C] shrink-0" aria-hidden="true" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] whitespace-nowrap">
              ALL 11 LEGS LIVE &bull; 110 COVES
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <HorizontalScrollRail
              label="coastal legs"
              leftAriaLabel="Scroll coastal legs left"
              rightAriaLabel="Scroll coastal legs right"
              fadeFromClassName="from-[#FAFBF4]"
              itemCount={11}
              trackClassName="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x"
            >
              {[
                { href: '/ports/santa-barbara#leg-1-anchorages', label: 'Leg 1 · Baja' },
                { href: '/ports/zihuatanejo#leg-2-anchorages', label: 'Leg 2 · Gold Coast' },
                { href: '/ports/costa-rica#leg-3-anchorages', label: 'Leg 3 · Central Am.' },
                { href: '/ports/panama-san-blas#leg-4-anchorages', label: 'Leg 4 · San Blas' },
                { href: '/ports/grand-cayman#leg-5-anchorages', label: 'Leg 5 · Caymans' },
                { href: '/ports/exuma-cays#leg-6-anchorages', label: 'Leg 6 · Exumas' },
                { href: '/ports/bermuda#leg-7-anchorages', label: 'Leg 7 · Bermuda' },
                { href: '/ports/horta-azores#leg-8-anchorages', label: 'Leg 8 · Azores' },
                { href: '/ports/gibraltar#leg-9-anchorages', label: 'Leg 9 · Gibraltar' },
                { href: '/ports/mallorca#leg-10-anchorages', label: 'Leg 10 · Balearics' },
              ].map((leg) => (
                <Link
                  key={leg.href}
                  href={leg.href}
                  className="inline-flex min-h-[34px] shrink-0 snap-start items-center justify-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-1 text-xs font-bold text-[#09384E] hover:border-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
                >
                  {leg.label}
                </Link>
              ))}
              <Link
                href="/ports/amalfi-italy#leg-11-anchorages"
                className="inline-flex min-h-[34px] shrink-0 snap-start items-center justify-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-3.5 py-1 text-xs font-bold text-[#FAFBF4] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
              >
                <span>Leg 11 · Amalfi Finale</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </HorizontalScrollRail>
          </div>
        </div>

        {/* Filters, Search & Grid/Ledger/Hubs Switcher */}
        <div
          data-testid="ports-filter-bar"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-2.5 shadow-sm"
        >
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
            <div
              data-testid="ports-basin-tabs"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0 no-scrollbar"
            >
              {(
                [
                  { id: 'all', label: 'All Milestones (12)' },
                  { id: 'pacific', label: 'Pacific Coast (4)' },
                  { id: 'caribbean', label: 'Caribbean & Bahamas (3)' },
                  { id: 'atlantic', label: 'Atlantic Crossing (2)' },
                  { id: 'mediterranean', label: 'Mediterranean (3)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedRegion(tab.id)}
                  aria-pressed={selectedRegion === tab.id}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                    selectedRegion === tab.id
                      ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'bg-[#F2F4E7] border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              className="flex items-center bg-[#F2F4E7] border border-[#D4D7C5] rounded-lg p-0.5 shrink-0 gap-0.5"
              role="group"
              aria-label="Directory view mode"
            >
              <button
                type="button"
                onClick={() => handleSelectViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors flex-1 sm:flex-initial focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                  viewMode === 'grid'
                    ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                }`}
                title="Milestone Poster Grid"
                aria-label="Poster Grid View"
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors flex-1 sm:flex-initial focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                  viewMode === 'table'
                    ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                }`}
                title="Admiralty Matrix Ledger"
                aria-label="Matrix Table View"
              >
                <TableIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ledger</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectViewMode('hubs')}
                aria-pressed={viewMode === 'hubs'}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors flex-1 sm:flex-initial focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                  viewMode === 'hubs'
                    ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                }`}
                title="Fly-In Airports & Secure Leave-the-Boat Marinas"
                aria-label="Airports & Marinas View"
              >
                <Plane className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Airports &amp; Marinas</span>
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E5E7D8] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="w-4 h-4 text-[#53717F] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  viewMode === 'hubs'
                    ? 'Search IATA (SJO, PVR, NAP), marina, hotel...'
                    : 'Search milestones, winds...'
                }
                aria-label={
                  viewMode === 'hubs'
                    ? 'Search airports, marinas, or hotels'
                    : 'Search milestones or winds'
                }
                className="w-full bg-[#F2F4E7] border border-[#D4D7C5] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#09384E] placeholder:text-[#53717F] focus-visible:outline-none focus-visible:border-[#09384E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
              />
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <p className="font-mono text-[11px] text-[#53717F] hidden sm:block tabular-nums">
                {viewMode === 'hubs'
                  ? 'Shareable logistics link: /ports?view=hubs'
                  : viewMode === 'table'
                    ? `${filteredPorts.length} of 12 milestones in Admiralty ledger`
                    : `${filteredPorts.length} of 12 milestones shown · Switch to Airports & Marinas for fly-in IATA hubs`}
              </p>
            </div>
          </div>
        </div>

        {/* Active Selection Context Strip */}
        <ActiveSelectionBar
          kicker="ACTIVE"
          title={activeSelectionTitle}
          chips={activeSelectionChips}
          onReset={hasActiveFilters ? handleClearFilters : undefined}
          resetLabel="Clear Filters"
          maxWidthClass={viewMode === 'grid' ? 'max-w-7xl' : 'max-w-[1440px]'}
          className="rounded-xl border border-[#D4D7C5] shadow-sm"
        />

        {/* Content */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPorts.map((port) => (
              <PortCard key={port.slug} port={port} />
            ))}
          </div>
        ) : viewMode === 'table' ? (
          <PortComparisonTable ports={filteredPorts} hideFilters />
        ) : (
          <AirportsAndMarinasGuide
            selectedBasin={selectedRegion}
            searchQuery={searchQuery}
            onClearFilters={handleClearFilters}
          />
        )}

        {viewMode !== 'hubs' && filteredPorts.length === 0 && (
          <div className="text-center py-16 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-8">
            <Anchor className="w-10 h-10 text-[#8C6B2C] mx-auto mb-3" />
            <h3 className="font-serif font-bold text-2xl text-[#09384E]">NO MILESTONES MATCH YOUR FILTER</h3>
            <p className="text-sm text-[#53717F] mt-1">
              Try clearing your search or choosing another ocean basin.
            </p>
          </div>
        )}

        {/* Sunlit Closing CTA Banner */}
        <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-7 md:p-9 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="space-y-2 text-center md:text-left max-w-2xl">
            <h2 className="font-serif font-bold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-[#09384E]">
              CLAIM YOUR BERTH ON S/V SUR LA MER
            </h2>
            <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
              Stand offshore night watches or meet the yacht for sunset cocktails in Capri. Reserve your berth or harbor visit on the live ship&apos;s manifest.
            </p>
          </div>

          <Link
            href="/join"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 px-7 py-3 rounded-full font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors text-sm whitespace-nowrap shrink-0 shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            <span>Join the Expedition Roster</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Network Port Dossiers Cross-Link */}
        <section className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-6 sm:p-8 text-[#FAFBF4] space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                22 NEW MULTI-DESTINATION NETWORK PORT DOSSIERS
              </p>
              <h2 className="mt-1 font-display text-3xl sm:text-4xl tracking-[0.04em] uppercase leading-none">
                BEYOND AMALFI: GREAT LAKES, GULF &amp; CARIBBEAN HUBS
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-[#CBE3E6] leading-relaxed">
                Deep-draft marinas, staging anchorages, fly-in airports, and VHF pilotage for every new hub on Santa Barbara &rarr; Lake America / Lake Ontario, Florida &rarr; Toronto, and Gibraltar &rarr; Toronto.
              </p>
            </div>
            <Link
              href="/voyages"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E]"
            >
              <span>Open Route Modeler</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#1B576E]">
            {[
              { href: '/voyages/ports/toronto', label: 'Toronto (Lake Ontario / Lake America)' },
              { href: '/voyages/ports/halifax', label: 'Halifax, NS' },
              { href: '/voyages/ports/montreal', label: 'Montréal (Seaway)' },
              { href: '/voyages/ports/catskill-albany', label: 'Catskill / Albany (Mast Crane)' },
              { href: '/voyages/ports/st-martin', label: 'St. Martin (Winter Layover)' },
              { href: '/voyages/ports/las-palmas-canaries', label: 'Las Palmas (Canaries)' },
              { href: '/voyages/ports/chicago-monroe', label: 'Chicago (Welland)' },
            ].map((hub) => (
              <Link
                key={hub.href}
                href={hub.href}
                className="inline-flex items-center gap-1 rounded-full border border-[#CBE3E6]/35 bg-[#062535] hover:bg-[#1B576E] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <span>{hub.label}</span>
                <ArrowRight className="w-3 h-3 text-[#C39F58]" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function PortsDirectoryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen chart-grid-bg" />}>
      <PortsDirectoryContent />
    </Suspense>
  );
}
