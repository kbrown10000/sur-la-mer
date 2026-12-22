'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { CANONICAL_PORTS } from '@/data/ports';
import PortCard from '@/components/ports/PortCard';
import PortComparisonTable from '@/components/ports/PortComparisonTable';
import {
  LayoutGrid,
  Table as TableIcon,
  Search,
  Anchor,
  ArrowRight,
  UserPlus,
  Route,
} from 'lucide-react';

export default function PortsDirectoryPage() {
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredPorts = useMemo(() => {
    return CANONICAL_PORTS.filter((port) => {
      if (selectedRegion === 'pacific' && port.id > 3) return false;
      if (selectedRegion === 'caribbean' && (port.id < 4 || port.id > 6)) return false;
      if (selectedRegion === 'atlantic' && (port.id < 7 || port.id > 8)) return false;
      if (selectedRegion === 'mediterranean' && port.id < 9) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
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

  return (
    <div className="min-h-screen chart-grid-bg text-[#09384E] py-12 px-4 sm:px-6 lg:px-10">
      <div className="max-w-[1440px] mx-auto space-y-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#C9CDBB] pb-8">
          <div className="space-y-3 max-w-3xl">
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl tracking-[0.02em] text-[#09384E] leading-[0.94]">
              12 MAJOR MILESTONES. 9,350 NAUTICAL MILES.
            </h1>
            <p className="text-base sm:text-lg text-[#2D4E5E] leading-relaxed">
              From Santa Barbara through the Panama Canal, across the Azores High, to the sunlit cliffs of Capri and Amalfi. Inspect every milestone&apos;s custom passport stamp, 3+ anchorages, arrival festivals, and harborfront stays.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-3 text-center">
              <span className="font-display text-3xl text-[#09384E] tabular-nums block">12</span>
              <span className="font-mono text-[10px] uppercase text-[#53717F]">Milestones</span>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-3 text-center">
              <span className="font-display text-3xl text-[#1B7A5E] tabular-nums block">36+</span>
              <span className="font-mono text-[10px] uppercase text-[#53717F]">Anchorages</span>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-3 text-center">
              <span className="font-display text-3xl text-[#D84F29] tabular-nums block">9,350</span>
              <span className="font-mono text-[10px] uppercase text-[#53717F]">Nautical Miles</span>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-3 text-center">
              <span className="font-display text-3xl text-[#8C6B2C] tabular-nums block">4</span>
              <span className="font-mono text-[10px] uppercase text-[#53717F]">Ocean Basins</span>
            </div>
          </div>
        </div>

        {/* Phase 2 Intermediate Stops Live Banner */}
        <div className="rounded-xl border border-[#C8B484] bg-[#FAFBF4] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs sm:text-sm text-[#2D4E5E]">
          <div className="flex items-start gap-3">
            <Route className="h-5 w-5 text-[#8C6B2C] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#09384E]">ALL 11 LEGS LIVE &bull; 110 Photo-Verified Coastal Anchorages (Santa Barbara, CA → Amalfi Coast, Italy &bull; 9,350 NM): </strong>
              Every single bay, atoll, fjord, and cliff cove across the full expedition is now live — from California &amp; Baja (Leg 1), Mexican Gold Coast (Leg 2), Central America (Leg 3), Panama &amp; San Blas (Leg 4), Cayman Islands (Leg 5), Exuma Cays (Leg 6), Bermuda (Leg 7), all nine Azores islands (Leg 8), Madeira, Algarve &amp; Gibraltar (Leg 9), Balearics (Leg 10), to Sardinia, Ponza, Capri &amp; Amalfi (Leg 11 Grand Finale)!
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <Link
              href="/ports/santa-barbara#leg-1-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 1</span>
            </Link>
            <Link
              href="/ports/zihuatanejo#leg-2-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#1B576E] hover:bg-[#09384E] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 2</span>
            </Link>
            <Link
              href="/ports/costa-rica#leg-3-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#1B7A5E] hover:bg-[#145E48] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 3</span>
            </Link>
            <Link
              href="/ports/panama-san-blas#leg-4-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#0E7490] hover:bg-[#09384E] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 4</span>
            </Link>
            <Link
              href="/ports/grand-cayman#leg-5-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#8C6B2C] hover:bg-[#6E5320] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 5</span>
            </Link>
            <Link
              href="/ports/exuma-cays#leg-6-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 6</span>
            </Link>
            <Link
              href="/ports/bermuda#leg-7-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#4F46E5] hover:bg-[#3730A3] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 7</span>
            </Link>
            <Link
              href="/ports/horta-azores#leg-8-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#0F766E] hover:bg-[#115E59] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 8</span>
            </Link>
            <Link
              href="/ports/gibraltar#leg-9-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#B45309] hover:bg-[#92400E] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 9</span>
            </Link>
            <Link
              href="/ports/mallorca#leg-10-anchorages"
              className="inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 10</span>
            </Link>
            <Link
              href="/ports/amalfi-italy#leg-11-anchorages"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-[#FAFBF4] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span>Leg 11 Amalfi Finale</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Filters, Search & Grid/Table Toggle */}
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
            {[
              { id: 'all', label: 'All Milestones (12)' },
              { id: 'pacific', label: 'Pacific Coast (4)' },
              { id: 'caribbean', label: 'Caribbean & Bahamas (3)' },
              { id: 'atlantic', label: 'Atlantic Crossing (2)' },
              { id: 'mediterranean', label: 'Mediterranean (3)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedRegion(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  selectedRegion === tab.id
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'bg-[#F2F4E7] text-[#2D4E5E] hover:text-[#09384E] border border-[#D4D7C5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-[#53717F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search milestones, winds..."
                className="w-full bg-[#F2F4E7] border border-[#D4D7C5] rounded-lg pl-9 pr-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F] focus:outline-none focus:border-[#09384E]"
              />
            </div>

            <div className="flex items-center bg-[#F2F4E7] border border-[#D4D7C5] rounded-lg p-1 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'text-[#53717F] hover:text-[#09384E]'
                }`}
                title="Milestone Poster Grid"
                aria-label="Poster Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'table'
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'text-[#53717F] hover:text-[#09384E]'
                }`}
                title="Admiralty Matrix Ledger"
                aria-label="Matrix Table View"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPorts.map((port) => (
              <PortCard key={port.slug} port={port} />
            ))}
          </div>
        ) : (
          <PortComparisonTable ports={filteredPorts} />
        )}

        {filteredPorts.length === 0 && (
          <div className="text-center py-16 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-8">
            <Anchor className="w-10 h-10 text-[#8C6B2C] mx-auto mb-3" />
            <h3 className="font-display text-2xl text-[#09384E]">NO MILESTONES MATCH YOUR FILTER</h3>
            <p className="text-sm text-[#53717F] mt-1">
              Try clearing your search or choosing another ocean basin.
            </p>
          </div>
        )}

        {/* Bottom CTA Banner */}
        <div className="rounded-2xl bg-[#09384E] text-[#EDF1ED] p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#FAFBF4]">
              CLAIM YOUR BERTH ON S/V SUR LA MER
            </h2>
            <p className="text-sm sm:text-base text-[#CBE3E6] leading-relaxed">
              Stand offshore night watches or meet the yacht for sunset cocktails in Capri. Reserve your berth or harbor visit on the live ship&apos;s manifest.
            </p>
          </div>

          <Link
            href="/join"
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors text-sm whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Join the Expedition Roster</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
