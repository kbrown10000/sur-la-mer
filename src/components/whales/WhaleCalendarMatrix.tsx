'use client';

import React from 'react';
import { WhaleSpeciesId, OverlapTier } from '@/types/whales';
import { getSpeciesCalendarMatrix } from '@/lib/whales-geojson';
import WhaleSilhouetteSVG from './WhaleSilhouetteSVG';
import { Calendar, Compass, ArrowUpRight } from 'lucide-react';

export interface WhaleCalendarMatrixProps {
  selectedSpecies: WhaleSpeciesId | 'all';
  selectedZoneId: string | null;
  onSelectCell: (speciesId: WhaleSpeciesId, zoneId: string | null) => void;
}

const TIER_STYLES: Record<
  OverlapTier,
  { label: string; badge: string; pill: string }
> = {
  peak: {
    label: 'PEAK',
    badge: 'bg-[#1B7A5E] text-[#FAFBF4] border-[#135944]',
    pill: 'bg-[#1B7A5E]',
  },
  strong: {
    label: 'STRONG',
    badge: 'bg-[#1B576E] text-[#FAFBF4] border-[#09384E]',
    pill: 'bg-[#1B576E]',
  },
  shoulder: {
    label: 'SHOULDER',
    badge: 'bg-[#F2F4E7] text-[#8C6B2C] border-[#B08B4B]/60',
    pill: 'bg-[#B08B4B]',
  },
};

/**
 * 7 Species × 12 Canonical Milestones seasonal matrix.
 * Allows passage crew to inspect honest seasonal cetacean overlap along S/V Sur La Mer's exact dates.
 * Follows DESIGN.md: Elevated Vellum, sticky left column for mobile, and zero raw Unicode emojis.
 */
export default function WhaleCalendarMatrix({
  selectedSpecies,
  selectedZoneId,
  onSelectCell,
}: WhaleCalendarMatrixProps) {
  const rows = getSpeciesCalendarMatrix();

  const handleCellClick = (speciesId: WhaleSpeciesId, zoneId: string | null) => {
    onSelectCell(speciesId, zoneId);
    if (typeof window !== 'undefined') {
      const mapEl = document.getElementById('whale-atlas-map');
      if (mapEl) {
        mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#8C6B2C] mb-1">
            OCT 2027 – AUG 2028 CHRONOLOGY
          </p>
          <h2 className="font-display text-3xl sm:text-4xl text-[#09384E] uppercase tracking-wide">
            Voyage Whale Calendar Matrix
          </h2>
          <p className="font-sans text-sm text-[#2D4E5E] max-w-2xl mt-1 leading-relaxed">
            Honest seasonal timing for <em>S/V Sur La Mer</em>&apos;s arrival windows across all 12 milestones.
            Click any populated cell to focus that habitat zone on the chart.
          </p>
        </div>

        {/* Legend Bar */}
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] font-mono text-[11px] self-start md:self-auto">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B7A5E]" aria-hidden="true" />
            <span className="font-bold text-[#09384E]">Peak:</span>
            <span className="text-[#53717F]">Calving / Feed Peak</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B576E]" aria-hidden="true" />
            <span className="font-bold text-[#09384E]">Strong:</span>
            <span className="text-[#53717F]">High Probability</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B08B4B]" aria-hidden="true" />
            <span className="font-bold text-[#09384E]">Shoulder:</span>
            <span className="text-[#53717F]">Migrants / Early</span>
          </div>
        </div>
      </div>

      {/* Responsive Horizontal Scroll Matrix Container */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="border-b border-[#D4D7C5] bg-[#E3F0F0]/60">
                <th
                  scope="col"
                  className="sticky left-0 z-20 bg-[#E3F0F0] py-3.5 px-4 font-mono text-[11px] font-bold uppercase tracking-wider text-[#09384E] border-r border-[#D4D7C5] min-w-[180px] shadow-[2px_0_4px_rgba(0,0,0,0.03)]"
                >
                  Cetacean Species
                </th>
                {rows[0]?.cells.map((cell) => (
                  <th
                    key={cell.portSlug}
                    scope="col"
                    className="py-3 px-3 font-mono text-[10px] uppercase tracking-wider text-[#09384E] border-r border-[#D4D7C5]/60 text-center min-w-[82px]"
                  >
                    <span className="block font-bold text-[#8C6B2C] tabular-nums">
                      {cell.orderNumber}
                    </span>
                    <span className="block font-bold truncate max-w-[84px] mx-auto text-[#09384E]" title={cell.portName}>
                      {cell.portName}
                    </span>
                    <span className="block text-[9px] text-[#53717F] font-normal truncate">
                      {cell.arrivalWindow.split(' ')[0]}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#D4D7C5]/60">
              {rows.map((row) => {
                const isSpeciesActive = selectedSpecies === row.species.id;

                return (
                  <tr
                    key={row.species.id}
                    className={`transition-colors hover:bg-[#F2F4E7]/60 ${
                      isSpeciesActive ? 'bg-[#E3F0F0]/40' : ''
                    }`}
                  >
                    {/* Sticky Species Header Cell */}
                    <th
                      scope="row"
                      className={`sticky left-0 z-10 py-3 px-4 border-r border-[#D4D7C5] shadow-[2px_0_4px_rgba(0,0,0,0.03)] ${
                        isSpeciesActive ? 'bg-[#E3F0F0]' : 'bg-[#FAFBF4]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleCellClick(row.species.id, null)}
                        className="flex items-center gap-2.5 text-left w-full group"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: row.species.color }}
                          aria-hidden="true"
                        />
                        <div className="truncate">
                          <span className="font-sans font-bold text-xs text-[#09384E] block group-hover:text-[#1B576E] transition-colors truncate">
                            {row.species.commonName}
                          </span>
                          <span className="font-sans italic text-[10px] text-[#53717F] block truncate">
                            {row.species.scientificName}
                          </span>
                        </div>
                      </button>
                    </th>

                    {/* Milestone Cells */}
                    {row.cells.map((cell) => {
                      const tier = cell.tier;
                      const isCellSelected =
                        isSpeciesActive &&
                        cell.zoneId !== null &&
                        selectedZoneId === cell.zoneId;

                      if (!tier) {
                        return (
                          <td
                            key={cell.portSlug}
                            className="py-3 px-2 text-center border-r border-[#D4D7C5]/40 text-[#D4D7C5] font-mono text-xs"
                          >
                            &mdash;
                          </td>
                        );
                      }

                      const style = TIER_STYLES[tier];

                      return (
                        <td
                          key={cell.portSlug}
                          className={`py-2 px-1 text-center border-r border-[#D4D7C5]/40 ${
                            isCellSelected ? 'bg-[#09384E]/10' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCellClick(cell.speciesId, cell.zoneId)}
                            title={`${row.species.commonName} at ${cell.portName}: ${style.label} (${cell.seasonalNote || cell.arrivalWindow})`}
                            className={`w-full py-1.5 px-1 rounded font-mono text-[9px] font-bold tracking-wider border transition-all transform active:scale-95 flex flex-col items-center justify-center ${style.badge} ${
                              isCellSelected ? 'ring-2 ring-[#09384E]' : 'hover:opacity-90'
                            }`}
                          >
                            <span>{style.label}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}