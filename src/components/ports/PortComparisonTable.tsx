'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { CanonicalPort } from '@/types/ports';
import PassportStampSVG from './PassportStampSVG';
import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Search,
  Calendar,
  Wind,
  Plane,
  ArrowRight,
} from 'lucide-react';

interface PortComparisonTableProps {
  ports: CanonicalPort[];
  hideFilters?: boolean;
}

type SortField = 'order' | 'name' | 'legNM' | 'cumNM' | 'funIndex';
type SortDirection = 'asc' | 'desc';

export default function PortComparisonTable({
  ports,
  hideFilters = false,
}: PortComparisonTableProps) {
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('order');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const filteredPorts = useMemo(() => {
    return ports.filter((port) => {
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
          port.familyGuide.nearestAirport.toLowerCase().includes(q) ||
          port.tagline.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [ports, selectedRegion, searchQuery]);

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
    <div className="space-y-4">
      {!hideFilters && (
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
            {[
              { id: 'all', label: 'All 12 Milestones' },
              { id: 'pacific', label: 'Pacific Coast (4)' },
              { id: 'caribbean', label: 'Caribbean & Bahamas (3)' },
              { id: 'atlantic', label: 'Atlantic Crossing (2)' },
              { id: 'mediterranean', label: 'Mediterranean (3)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedRegion(tab.id)}
                aria-pressed={selectedRegion === tab.id}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedRegion === tab.id
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'bg-[#FAFBF4] text-[#2D4E5E] hover:text-[#09384E] border border-[#D4D7C5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-[#53717F] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter ledger by port, wind, airport..."
              className="w-full bg-[#FAFBF4] border border-[#D4D7C5] rounded-full pl-9 pr-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F] focus-visible:outline-none focus:border-[#C39F58] focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
            />
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#09384E] text-[#FAFBF4] uppercase font-mono text-[11px]">
              <tr>
                <th
                  scope="col"
                  aria-sort={
                    sortField === 'order'
                      ? sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="py-3.5 px-4 whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('order')}
                    className={`inline-flex items-center gap-1.5 rounded px-1 -mx-1 hover:text-[#E5CC8F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                      sortField === 'order' ? 'text-[#E5CC8F]' : ''
                    }`}
                  >
                    <span># Milestone</span>
                    {sortField === 'order' ? (
                      sortDirection === 'asc' ? (
                        <ArrowUp className="w-3.5 h-3.5 text-[#E5CC8F]" aria-hidden="true" />
                      ) : (
                        <ArrowDown className="w-3.5 h-3.5 text-[#E5CC8F]" aria-hidden="true" />
                      )
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-[#A5CED4]/60" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Region</th>
                <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Arrival Window</th>
                <th
                  scope="col"
                  aria-sort={
                    sortField === 'legNM'
                      ? sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="py-3.5 px-4 whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('legNM')}
                    className={`inline-flex items-center gap-1.5 rounded px-1 -mx-1 hover:text-[#E5CC8F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                      sortField === 'legNM' ? 'text-[#E5CC8F]' : ''
                    }`}
                  >
                    <span>Leg NM</span>
                    {sortField === 'legNM' ? (
                      sortDirection === 'asc' ? (
                        <ArrowUp className="w-3.5 h-3.5 text-[#E5CC8F]" aria-hidden="true" />
                      ) : (
                        <ArrowDown className="w-3.5 h-3.5 text-[#E5CC8F]" aria-hidden="true" />
                      )
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-[#A5CED4]/60" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    sortField === 'cumNM'
                      ? sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="py-3.5 px-4 whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('cumNM')}
                    className={`inline-flex items-center gap-1.5 rounded px-1 -mx-1 hover:text-[#E5CC8F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                      sortField === 'cumNM' ? 'text-[#E5CC8F]' : ''
                    }`}
                  >
                    <span>Cum NM</span>
                    {sortField === 'cumNM' ? (
                      sortDirection === 'asc' ? (
                        <ArrowUp className="w-3.5 h-3.5 text-[#E5CC8F]" aria-hidden="true" />
                      ) : (
                        <ArrowDown className="w-3.5 h-3.5 text-[#E5CC8F]" aria-hidden="true" />
                      )
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-[#A5CED4]/60" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Prevailing Wind</th>
                <th
                  scope="col"
                  aria-sort={
                    sortField === 'funIndex'
                      ? sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="py-3.5 px-4 whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('funIndex')}
                    className={`inline-flex items-center gap-1.5 rounded px-1 -mx-1 hover:text-[#E5CC8F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                      sortField === 'funIndex' ? 'text-[#E5CC8F]' : ''
                    }`}
                  >
                    <span>Fun</span>
                    {sortField === 'funIndex' ? (
                      sortDirection === 'asc' ? (
                        <ArrowUp className="w-3.5 h-3.5 text-[#E5CC8F]" aria-hidden="true" />
                      ) : (
                        <ArrowDown className="w-3.5 h-3.5 text-[#E5CC8F]" aria-hidden="true" />
                      )
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-[#A5CED4]/60" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Fly-In Airport</th>
                <th scope="col" className="py-3.5 px-4 text-right whitespace-nowrap">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7D8]">
              {sortedPorts.map((port) => (
                <tr key={port.slug} className="hover:bg-[#F2F4E7] transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <PassportStampSVG slug={port.slug} size={40} />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#8C6B2C]">{port.orderNumber}</span>
                          <Link href={`/ports/${port.slug}`} className="font-bold text-[#09384E] hover:text-[#D84F29]">
                            {port.shortName}
                          </Link>
                        </div>
                        <span className="text-[10px] text-[#53717F] font-mono">{port.coordinates.formatted}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-[#2D4E5E]">
                    {port.region.split('•')[0].trim()}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F4E7] border border-[#D4D7C5] px-2.5 py-0.5 text-[#09384E] font-mono font-medium">
                      <Calendar className="w-3 h-3 text-[#8C6B2C]" />
                      {port.arrivalWindow}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-[#09384E] tabular-nums">
                    {port.legNM} NM
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[#53717F] tabular-nums">
                    {port.cumNM} NM
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[#1B576E]">
                    <div className="flex items-center gap-1.5">
                      <Wind className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[130px]">{port.prevailingWind}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold text-[#8C6B2C] tabular-nums">
                    {port.funIndex}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[#09384E]">
                    <div className="flex items-center gap-1.5">
                      <Plane className="w-3.5 h-3.5 text-[#1B576E] shrink-0" />
                      <span>{port.familyGuide.nearestAirport.split(' ')[0]}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-right">
                    <Link
                      href={`/ports/${port.slug}`}
                      className="px-3.5 py-1.5 rounded-full text-xs font-bold text-[#FAFBF4] bg-[#09384E] hover:bg-[#D84F29] transition-colors inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <span>Explore Dossier</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!hideFilters && sortedPorts.length === 0 && (
          <div className="p-8 text-center text-[#53717F]">
            No milestones found matching &ldquo;{searchQuery}&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}
