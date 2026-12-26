'use client';

import React, { useId, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Compass,
  Filter,
  MapPin,
  Navigation,
  Search,
} from 'lucide-react';
import type { HydrographicBasin, NavNode } from '@/types/routing';

export type PortDirectoryRegionId =
  | 'americas-lakes'
  | 'atlantic-caribbean'
  | 'pacific'
  | 'mediterranean'
  | 'northern-europe';

export interface RegionPortGroup {
  id: PortDirectoryRegionId;
  label: string;
  nodes: NavNode[];
}

const PORT_REGION_ORDER: ReadonlyArray<{
  id: PortDirectoryRegionId;
  label: string;
}> = [
  { id: 'americas-lakes', label: 'Americas & Great Lakes' },
  { id: 'atlantic-caribbean', label: 'Atlantic & Caribbean' },
  { id: 'pacific', label: 'Pacific' },
  { id: 'mediterranean', label: 'Mediterranean' },
  { id: 'northern-europe', label: 'Northern Europe' },
];

export function classifyNavNodeRegion(
  basin: HydrographicBasin
): PortDirectoryRegionId {
  switch (basin) {
    case 'east_pacific':
    case 'central_pacific':
    case 'south_pacific':
      return 'pacific';
    case 'mediterranean':
    case 'eastern_mediterranean':
    case 'adriatic':
      return 'mediterranean';
    case 'north_sea_baltic':
      return 'northern-europe';
    case 'caribbean':
    case 'north_atlantic':
    case 'subarctic_atlantic':
      return 'atlantic-caribbean';
    case 'great_lakes':
    case 'st_lawrence_seaway':
    case 'st_lawrence_estuary':
    case 'inland_canal_us':
    case 'inland_river_us':
    case 'us_east_coast':
    case 'gulf_of_mexico':
    case 'panama_canal':
    case 'patagonia_high_lat':
    default:
      return 'americas-lakes';
  }
}

/**
 * Groups NavNodes deterministically into cruising-region buckets for scalable port pickers.
 * Empty regions are automatically omitted until populated by network nodes.
 */
export function groupNavNodesByRegion(
  nodes: readonly NavNode[]
): RegionPortGroup[] {
  const buckets = new Map<PortDirectoryRegionId, NavNode[]>();
  for (const def of PORT_REGION_ORDER) {
    buckets.set(def.id, []);
  }
  for (const node of nodes) {
    const regionId = classifyNavNodeRegion(node.basin);
    buckets.get(regionId)?.push(node);
  }
  return PORT_REGION_ORDER.map((def) => ({
    id: def.id,
    label: def.label,
    nodes: (buckets.get(def.id) ?? []).sort((a, b) =>
      a.name.localeCompare(b.name)
    ),
  })).filter((group) => group.nodes.length > 0);
}

export interface OriginDestSearchBarProps {
  nodes: readonly NavNode[];
  quickSuggestions: readonly string[];
  originInput: string;
  destInput: string;
  onOriginChange: (value: string) => void;
  onDestChange: (value: string) => void;
  onSwapEndpoints: () => void;
}

export default function OriginDestSearchBar({
  nodes,
  quickSuggestions,
  originInput,
  destInput,
  onOriginChange,
  onDestChange,
  onSwapEndpoints,
}: OriginDestSearchBarProps) {
  const directoryPanelId = useId();
  const filterInputId = useId();
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [directoryTarget, setDirectoryTarget] = useState<'origin' | 'dest'>('dest');
  const [directoryQuery, setDirectoryQuery] = useState('');

  const groupedRegions = useMemo(() => groupNavNodesByRegion(nodes), [nodes]);

  const filteredRegions = useMemo(() => {
    const q = directoryQuery.trim().toLowerCase();
    if (!q) return groupedRegions;
    return groupedRegions
      .map((group) => ({
        ...group,
        nodes: group.nodes.filter(
          (n) =>
            n.name.toLowerCase().includes(q) ||
            n.shortName.toLowerCase().includes(q) ||
            n.country.toLowerCase().includes(q) ||
            n.id.toLowerCase().includes(q)
        ),
      }))
      .filter((group) => group.nodes.length > 0);
  }, [groupedRegions, directoryQuery]);

  const handlePickFromDirectory = (node: NavNode) => {
    if (directoryTarget === 'origin') {
      onOriginChange(node.shortName);
    } else {
      onDestChange(node.shortName);
    }
    setDirectoryOpen(false);
    setDirectoryQuery('');
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4 min-w-0">
          <label
            htmlFor="voyage-origin-input"
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1"
          >
            Origin Port or Basin
          </label>
          <div className="relative">
            <Navigation
              className="h-4 w-4 text-[#1B576E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="voyage-origin-input"
              type="text"
              list="voyage-node-suggestions"
              aria-label="Origin port or basin"
              placeholder="Santa Barbara, Miami, Gibraltar..."
              value={originInput}
              onChange={(e) => onOriginChange(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-9 pr-3 py-2.5 text-sm font-semibold text-[#09384E] placeholder:text-[#53717F]/70 focus-visible:border-[#1B576E] focus-visible:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            />
          </div>
        </div>

        <div className="md:col-span-1 flex justify-center">
          <button
            type="button"
            onClick={onSwapEndpoints}
            aria-label="Swap origin and destination"
            title="Swap origin and destination"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="md:col-span-5 min-w-0">
          <label
            htmlFor="voyage-dest-input"
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1"
          >
            Destination (Port, Basin, or Alias)
          </label>
          <div className="relative">
            <Search
              className="h-4 w-4 text-[#8C6B2C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="voyage-dest-input"
              type="search"
              list="voyage-node-suggestions"
              aria-label="Destination port or basin search"
              placeholder='Try "Lake America", "Toronto", "Gulf of America", "Chicago"'
              value={destInput}
              onChange={(e) => onDestChange(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] pl-9 pr-3 py-2.5 text-sm font-semibold text-[#09384E] placeholder:text-[#53717F]/70 focus-visible:border-[#1B576E] focus-visible:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Model Route</span>
          </button>
        </div>
      </div>

      {/* Region-Grouped Port Directory Trigger & Expandable Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={directoryOpen}
          aria-controls={directoryPanelId}
          onClick={() => setDirectoryOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
        >
          <Filter className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
          <span>
            {directoryOpen
              ? 'Hide Regional Port Directory'
              : `Browse ${nodes.length} Ports by Region`}
          </span>
        </button>

        <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
          {groupedRegions.length} cruising regions &bull; {nodes.length} indexed harbors
        </span>
      </div>

      {directoryOpen && (
        <div
          id={directoryPanelId}
          className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/80 p-3.5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div
              role="group"
              aria-label="Choose whether selected port fills Origin or Destination"
              className="inline-flex items-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4] p-0.5 self-start"
            >
              <button
                type="button"
                aria-pressed={directoryTarget === 'origin'}
                onClick={() => setDirectoryTarget('origin')}
                className={`min-h-[44px] sm:min-h-[32px] rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  directoryTarget === 'origin'
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                Set Origin
              </button>
              <button
                type="button"
                aria-pressed={directoryTarget === 'dest'}
                onClick={() => setDirectoryTarget('dest')}
                className={`min-h-[44px] sm:min-h-[32px] rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  directoryTarget === 'dest'
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                Set Destination
              </button>
            </div>

            <div className="relative flex-1 sm:max-w-xs min-w-0">
              <label htmlFor={filterInputId} className="sr-only">
                Filter ports by name or country
              </label>
              <Search
                className="h-3.5 w-3.5 text-[#53717F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id={filterInputId}
                type="search"
                value={directoryQuery}
                onChange={(e) => setDirectoryQuery(e.target.value)}
                placeholder="Filter ports or countries…"
                className="w-full min-h-[44px] sm:min-h-[34px] rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] pl-8 pr-3 py-1.5 text-xs font-medium text-[#09384E] placeholder:text-[#53717F]/70 focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
              />
            </div>
          </div>

          {filteredRegions.length === 0 ? (
            <p className="font-mono text-xs text-[#53717F] py-2">
              No harbors match &ldquo;{directoryQuery}&rdquo;. Clear the filter to browse all {nodes.length} indexed ports.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredRegions.map((group) => (
                <div
                  key={group.id}
                  className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#D4D7C5] pb-1.5">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                      {group.label}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[#53717F] tabular-nums">
                      {group.nodes.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.nodes.map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => handlePickFromDirectory(node)}
                        className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] hover:border-[#1B576E] px-2.5 py-1 text-[11px] font-semibold text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                      >
                        <MapPin
                          className="h-3 w-3 text-[#1B576E] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{node.shortName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <datalist id="voyage-node-suggestions">
        {quickSuggestions.map((s) => (
          <option key={s} value={s} />
        ))}
        {nodes.map((n) => (
          <option key={n.id} value={n.name} />
        ))}
      </datalist>
    </div>
  );
}
