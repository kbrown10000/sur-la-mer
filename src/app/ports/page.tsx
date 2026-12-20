'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { CANONICAL_PORTS } from '@/data/ports';
import PortCard from '@/components/ports/PortCard';
import PortComparisonTable from '@/components/ports/PortComparisonTable';
import {
  Compass,
  LayoutGrid,
  Table as TableIcon,
  Search,
  Anchor,
  Navigation,
  Globe2,
  Sparkles,
  ArrowRight,
  UserPlus,
} from 'lucide-react';

export default function PortsDirectoryPage() {
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Filter ports based on region and search query
  const filteredPorts = useMemo(() => {
    return CANONICAL_PORTS.filter((port) => {
      // Region filter
      if (selectedRegion === 'pacific' && port.id > 3) return false;
      if (selectedRegion === 'caribbean' && (port.id < 4 || port.id > 6)) return false;
      if (selectedRegion === 'atlantic' && (port.id < 7 || port.id > 8)) return false;
      if (selectedRegion === 'mediterranean' && port.id < 9) return false;

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = port.name.toLowerCase().includes(q) || port.shortName.toLowerCase().includes(q);
        const matchesRegion = port.region.toLowerCase().includes(q);
        const matchesWind = port.prevailingWind.toLowerCase().includes(q);
        const matchesTagline = port.tagline.toLowerCase().includes(q);
        return matchesName || matchesRegion || matchesWind || matchesTagline;
      }

      return true;
    });
  }, [selectedRegion, searchQuery]);

  return (
    <div className="min-h-screen bg-[#081726] text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Hero Section */}
        <div className="relative text-center space-y-6 pt-4 pb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-950/80 border border-sky-800/80 text-sky-300 text-xs font-mono uppercase tracking-widest">
            <Compass className="w-3.5 h-3.5 text-sky-400 animate-spin-slow" />
            <span>Voyage Master Directory • 12 Canonical Landfalls</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white max-w-4xl mx-auto leading-tight">
            12 Ports.{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-teal-300 to-amber-300">
              9,350 Nautical Miles.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            From the American Riviera through the Panama Canal, across the Atlantic Azores High, to the sun-drenched cliffs of Capri and Amalfi. Explore sailor dossiers, anchorages, and visitor guides.
          </p>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl mx-auto pt-4">
            <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-4 text-center">
              <span className="text-2xl font-black font-mono text-sky-300">12</span>
              <span className="text-xs text-slate-400 block mt-0.5">Legendary Ports</span>
            </div>
            <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-4 text-center">
              <span className="text-2xl font-black font-mono text-emerald-300">36+</span>
              <span className="text-xs text-slate-400 block mt-0.5">Named Anchorages</span>
            </div>
            <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-4 text-center">
              <span className="text-2xl font-black font-mono text-amber-300">9,350</span>
              <span className="text-xs text-slate-400 block mt-0.5">Expedition Miles</span>
            </div>
            <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-4 text-center">
              <span className="text-2xl font-black font-mono text-cyan-300">4</span>
              <span className="text-xs text-slate-400 block mt-0.5">Ocean Basins</span>
            </div>
          </div>
        </div>

        {/* Filters, Search & View Mode Switcher */}
        <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-xl">
          {/* Region Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 md:pb-0 no-scrollbar">
            {[
              { id: 'all', label: 'All Ports (12)' },
              { id: 'pacific', label: 'Pacific Coast (4)' },
              { id: 'caribbean', label: 'Caribbean & Bahamas (3)' },
              { id: 'atlantic', label: 'Atlantic Crossing (2)' },
              { id: 'mediterranean', label: 'Mediterranean (3)' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedRegion(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedRegion === tab.id
                    ? 'bg-sky-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                    : 'bg-[#081726] text-slate-400 hover:text-slate-200 border border-[#1e3a54]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Right Controls: Search & Grid/Table Toggle */}
          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ports, winds..."
                className="w-full bg-[#081726] border border-[#1e3a54] rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>

            {/* View Mode Toggle Buttons */}
            <div className="flex items-center bg-[#081726] border border-[#1e3a54] rounded-xl p-1 shrink-0">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Poster Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'table'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Matrix Table View"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Content View: Poster Grid OR Matrix Table */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredPorts.map((port) => (
              <PortCard key={port.slug} port={port} />
            ))}
          </div>
        ) : (
          <PortComparisonTable ports={filteredPorts} />
        )}

        {filteredPorts.length === 0 && (
          <div className="text-center py-16 bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-8">
            <Anchor className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-300">No ports found</h3>
            <p className="text-sm text-slate-400 mt-1">
              Try adjusting your region filter or search terms.
            </p>
          </div>
        )}

        {/* Bottom Callout Banner: Direct Roster Claim Integration */}
        <div className="bg-gradient-to-r from-sky-950 via-[#0b2239] to-amber-950 border border-sky-500/40 rounded-3xl p-8 md:p-12 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center md:text-left max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold border border-amber-400/30">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Casting Off October 2027</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              Claim Your Berth on S/V Sur La Mer
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Whether you want to stand watch on an ocean passage or meet the yacht for sunset cocktails in Capri, join the expedition roster now to secure your berth.
            </p>
          </div>

          <Link
            href="/join"
            className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl font-bold text-slate-950 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 transition-all duration-200 shadow-xl shadow-amber-500/20 text-base whitespace-nowrap shrink-0 group"
          >
            <UserPlus className="w-5 h-5" />
            <span>Join the Expedition Roster</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>
    </div>
  );
}
