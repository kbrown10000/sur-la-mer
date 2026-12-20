'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { CanonicalPort } from '@/types/ports';
import PassportStampSVG from './PassportStampSVG';
import {
  ArrowUpDown,
  Search,
  MapPin,
  Calendar,
  Wind,
  Anchor,
  Plane,
  ArrowRight,
  UserPlus,
  Sparkles,
} from 'lucide-react';

interface PortComparisonTableProps {
  ports: CanonicalPort[];
}

type SortField = 'order' | 'name' | 'legNM' | 'cumNM' | 'funIndex';
type SortDirection = 'asc' | 'desc';

export default function PortComparisonTable({ ports }: PortComparisonTableProps) {
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('order');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Filter ports based on region and search query
  const filteredPorts = useMemo(() => {
    return ports.filter((port) => {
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
        const matchesAirport = port.familyGuide.nearestAirport.toLowerCase().includes(q);
        const matchesTagline = port.tagline.toLowerCase().includes(q);
        return matchesName || matchesRegion || matchesWind || matchesAirport || matchesTagline;
      }

      return true;
    });
  }, [ports, selectedRegion, searchQuery]);

  // Sort filtered ports
  const sortedPorts = useMemo(() => {
    return [...filteredPorts].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'order':
          comparison = a.id - b.id;
          break;
        case 'name':
          comparison = a.shortName.localeCompare(b.shortName);
          break;
        case 'legNM':
          comparison = a.legNM - b.legNM;
          break;
        case 'cumNM':
          comparison = a.cumNM - b.cumNM;
          break;
        case 'funIndex':
          comparison = a.funIndex - b.funIndex;
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredPorts, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar: Search & Region Filter Tabs */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Region Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 md:pb-0 no-scrollbar">
          {[
            { id: 'all', label: 'All 12 Ports' },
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
                  : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative min-w-[260px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search port, airport, wind, region..."
            className="w-full bg-[#081726] border border-[#1e3a54] rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
        </div>
      </div>

      {/* Comparison Master Matrix Table */}
      <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#081726] border-b border-[#1e3a54] text-slate-400 uppercase font-mono text-[11px]">
              <tr>
                <th
                  onClick={() => handleSort('order')}
                  className="py-3.5 px-4 cursor-pointer hover:text-sky-300 transition-colors whitespace-nowrap"
                >
                  <div className="flex items-center gap-1">
                    <span># & Port</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">Region</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Arrival Window</th>
                <th
                  onClick={() => handleSort('legNM')}
                  className="py-3.5 px-4 cursor-pointer hover:text-sky-300 transition-colors whitespace-nowrap"
                >
                  <div className="flex items-center gap-1">
                    <span>Leg NM</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('cumNM')}
                  className="py-3.5 px-4 cursor-pointer hover:text-sky-300 transition-colors whitespace-nowrap"
                >
                  <div className="flex items-center gap-1">
                    <span>Cum NM</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">Prevailing Wind</th>
                <th
                  onClick={() => handleSort('funIndex')}
                  className="py-3.5 px-4 cursor-pointer hover:text-sky-300 transition-colors whitespace-nowrap"
                >
                  <div className="flex items-center gap-1">
                    <span>Fun Index</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">Fly-In Airport</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {sortedPorts.map((port) => (
                <tr
                  key={port.slug}
                  className="hover:bg-slate-900/50 transition-colors group"
                >
                  {/* Order, Stamp & Port Name */}
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="shrink-0">
                        <PassportStampSVG slug={port.slug} size={42} />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-sky-400 font-bold">
                            {port.orderNumber}
                          </span>
                          <Link
                            href={`/ports/${port.slug}`}
                            className="font-bold text-slate-100 hover:text-sky-300 transition-colors"
                          >
                            {port.shortName}
                          </Link>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {port.coordinates.formatted}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Region */}
                  <td className="py-4 px-4 whitespace-nowrap text-slate-300">
                    <span className="truncate max-w-[140px] block" title={port.region}>
                      {port.region.split('•')[0].trim()}
                    </span>
                  </td>

                  {/* Arrival Window */}
                  <td className="py-4 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 text-amber-300 font-medium">
                      <Calendar className="w-3 h-3 text-amber-400" />
                      <span>{port.arrivalWindow}</span>
                    </span>
                  </td>

                  {/* Leg NM */}
                  <td className="py-4 px-4 whitespace-nowrap font-mono font-bold text-slate-200">
                    {port.legNM} NM
                  </td>

                  {/* Cum NM */}
                  <td className="py-4 px-4 whitespace-nowrap font-mono text-slate-400">
                    {port.cumNM} NM
                  </td>

                  {/* Prevailing Wind */}
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 text-sky-300 font-mono">
                      <Wind className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span className="truncate max-w-[130px]" title={port.prevailingWind}>
                        {port.prevailingWind}
                      </span>
                    </div>
                  </td>

                  {/* Fun Index */}
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-14 h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-full"
                          style={{ width: `${port.funIndex}%` }}
                        />
                      </div>
                      <span className="font-mono font-bold text-amber-400">
                        {port.funIndex}
                      </span>
                    </div>
                  </td>

                  {/* Airport */}
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Plane className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span className="font-mono text-slate-100 font-semibold truncate max-w-[120px]" title={port.familyGuide.nearestAirport}>
                        {port.familyGuide.nearestAirport.split(' ')[0]}
                      </span>
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="py-4 px-4 whitespace-nowrap text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/ports/${port.slug}`}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-sky-300 hover:text-white bg-sky-950/60 hover:bg-sky-900 border border-sky-800/60 transition-all inline-flex items-center gap-1"
                        title="View Full Dossier"
                      >
                        <span>Dossier</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>

                      <Link
                        href={`/join?port=${port.slug}`}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 transition-all shadow-sm shadow-amber-500/20 inline-flex items-center gap-1"
                        title={`Claim Berth in ${port.shortName}`}
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Claim</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {sortedPorts.length === 0 && (
          <div className="p-8 text-center text-slate-400">
            No ports found matching &ldquo;{searchQuery}&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}
