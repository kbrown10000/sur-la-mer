'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { CanonicalPort } from '@/types/ports';
import PassportStampSVG from './PassportStampSVG';
import {
  ArrowUpDown,
  Search,
  Calendar,
  Wind,
  Plane,
  ArrowRight,
  UserPlus,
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
            className="w-full bg-[#FAFBF4] border border-[#D4D7C5] rounded-full pl-9 pr-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F] focus:outline-none focus:border-[#C39F58]"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#09384E] text-[#FAFBF4] uppercase font-mono text-[11px]">
              <tr>
                <th onClick={() => handleSort('order')} className="py-3.5 px-4 cursor-pointer whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    <span># Milestone</span>
                    <ArrowUpDown className="w-3 h-3 text-[#C39F58]" />
                  </div>
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">Region</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Arrival Window</th>
                <th onClick={() => handleSort('legNM')} className="py-3.5 px-4 cursor-pointer whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    <span>Leg NM</span>
                    <ArrowUpDown className="w-3 h-3 text-[#C39F58]" />
                  </div>
                </th>
                <th onClick={() => handleSort('cumNM')} className="py-3.5 px-4 cursor-pointer whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    <span>Cum NM</span>
                    <ArrowUpDown className="w-3 h-3 text-[#C39F58]" />
                  </div>
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">Prevailing Wind</th>
                <th onClick={() => handleSort('funIndex')} className="py-3.5 px-4 cursor-pointer whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    <span>Fun</span>
                    <ArrowUpDown className="w-3 h-3 text-[#C39F58]" />
                  </div>
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">Fly-In Airport</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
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
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/ports/${port.slug}`}
                        className="px-3 py-1.5 rounded-full text-xs font-bold text-[#09384E] bg-[#F2F4E7] hover:bg-[#09384E] hover:text-[#FAFBF4] border border-[#C8CBB8] transition-colors inline-flex items-center gap-1"
                      >
                        <span>Dossier</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                      <Link
                        href={`/join?port=${port.slug}`}
                        className="px-3 py-1.5 rounded-full text-xs font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors inline-flex items-center gap-1 shadow-sm"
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
          <div className="p-8 text-center text-[#53717F]">
            No milestones found matching &ldquo;{searchQuery}&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}
