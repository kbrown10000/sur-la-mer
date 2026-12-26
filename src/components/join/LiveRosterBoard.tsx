'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { RosterEntry, RosterListResponse } from '@/types/rsvp';
import { CANONICAL_PORTS } from '@/data/ports';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { resolveKnownVoyageById } from '@/data/network/voyage-presets';
import { CanonicalPortSlug } from '@/types/ports';
import { PARTICIPATION_LABELS, EXPERIENCE_LABELS } from '@/lib/rsvp-schema';
import {
  Users,
  Anchor,
  Compass,
  Sailboat,
  Search,
  RefreshCw,
  Calendar,
} from 'lucide-react';
import ChartSelect from '@/components/shared/ChartSelect';

interface LiveRosterBoardProps {
  newEntry?: RosterEntry | null;
  initialPortFilter?: CanonicalPortSlug | null;
  refreshKey?: number;
  voyageId?: string | null;
  voyageTitle?: string | null;
}

export default function LiveRosterBoard({
  newEntry,
  initialPortFilter,
  refreshKey,
  voyageId,
  voyageTitle,
}: LiveRosterBoardProps) {
  const hasNonFlagshipVoyage = Boolean(
    voyageId && voyageId.trim().length > 0 && voyageId !== FLAGSHIP_VOYAGE_ID
  );
  const [manifestScope, setManifestScope] = useState<'active' | 'flagship'>('active');

  const effectiveVoyageId =
    hasNonFlagshipVoyage && manifestScope === 'active'
      ? voyageId!.trim()
      : FLAGSHIP_VOYAGE_ID;
  const isFlagshipScope = effectiveVoyageId === FLAGSHIP_VOYAGE_ID;

  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedPort, setSelectedPort] = useState<string>(initialPortFilter || 'all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Reset scope to active voyage whenever the user switches voyages in the board above
  useEffect(() => {
    setManifestScope('active');
  }, [voyageId]);

  // Reset selectedPort filter whenever the active manifest voyage scope changes
  useEffect(() => {
    if (isFlagshipScope && initialPortFilter) {
      setSelectedPort(initialPortFilter);
    } else {
      setSelectedPort('all');
    }
  }, [effectiveVoyageId, isFlagshipScope, initialPortFilter]);

  const activeVoyageIdRef = useRef(effectiveVoyageId);
  const sessionEpochRef = useRef(0);
  if (activeVoyageIdRef.current !== effectiveVoyageId) {
    activeVoyageIdRef.current = effectiveVoyageId;
    sessionEpochRef.current += 1;
  }
  const requestIdRef = useRef(0);

  // Clear previous voyage manifest entries immediately on voyage/scope switch
  // (keeps refreshKey-only refreshes flicker-free)
  useEffect(() => {
    setEntries([]);
    setLoading(true);
    setRefreshing(false);
  }, [effectiveVoyageId]);

  const fetchRoster = useCallback(
    async (signal?: AbortSignal) => {
      const targetVoyageId = effectiveVoyageId;
      const requestEpoch = sessionEpochRef.current;
      const requestId = ++requestIdRef.current;
      try {
        setRefreshing(true);
        const url = isFlagshipScope
          ? '/api/roster'
          : `/api/roster?voyageId=${encodeURIComponent(targetVoyageId)}`;
        const res = await fetch(url, { cache: 'no-store', signal });
        if (
          res.ok &&
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          requestIdRef.current === requestId
        ) {
          const data: RosterListResponse = await res.json();
          if (
            !signal?.aborted &&
            activeVoyageIdRef.current === targetVoyageId &&
            sessionEpochRef.current === requestEpoch &&
            requestIdRef.current === requestId &&
            data.success &&
            Array.isArray(data.entries)
          ) {
            setEntries(data.entries);
            setIsDemoMode(Boolean(data.fallback));
          }
        }
      } catch (err) {
        if (
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          requestIdRef.current === requestId
        ) {
          console.warn('Failed to load live roster:', err);
        }
      } finally {
        if (
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          requestIdRef.current === requestId
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [effectiveVoyageId, isFlagshipScope]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchRoster(controller.signal);
    return () => controller.abort();
  }, [fetchRoster, refreshKey]);

  // Only prepend classic flagship RSVP entries when inspecting the Flagship manifest
  useEffect(() => {
    if (newEntry && isFlagshipScope) {
      setEntries((prev) =>
        prev.some((e) => e.id === newEntry.id) ? prev : [newEntry, ...prev]
      );
    }
  }, [newEntry, isFlagshipScope]);

  const portNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of CANONICAL_PORTS) {
      map.set(p.slug, p.shortName);
    }
    for (const [nodeId, node] of NAV_NODE_MAP.entries()) {
      if (!map.has(nodeId)) {
        map.set(nodeId, node.shortName);
      }
    }
    return map;
  }, []);

  const stopFilterOptions = useMemo(() => {
    if (isFlagshipScope) {
      return CANONICAL_PORTS.map((p) => ({
        slug: p.slug as string,
        label: `#${p.orderNumber} ${p.shortName}`,
      }));
    }

    const orderedSlugs: string[] = [];
    const seen = new Set<string>();
    const addSlug = (slug: string) => {
      if (!slug || seen.has(slug)) return;
      seen.add(slug);
      orderedSlugs.push(slug);
    };

    const knownScenario = resolveKnownVoyageById(effectiveVoyageId);
    if (knownScenario) {
      for (const ref of knownScenario.corridorRefs) {
        const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
        if (edge) {
          const destId = ref.direction === 'forward' ? edge.toNodeId : edge.fromNodeId;
          addSlug(destId);
        }
      }
    }

    for (const entry of entries) {
      for (const slug of entry.port_slugs) {
        addSlug(slug);
      }
    }

    return orderedSlugs.map((slug, idx) => ({
      slug,
      label: `#${idx + 1} ${portNameMap.get(slug) || slug}`,
    }));
  }, [isFlagshipScope, effectiveVoyageId, entries, portNameMap]);

  const totalStopsDenominator = isFlagshipScope
    ? CANONICAL_PORTS.length
    : Math.max(stopFilterOptions.length, 1);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (
        selectedPort !== 'all' &&
        !entry.port_slugs.includes(selectedPort as CanonicalPortSlug)
      ) {
        return false;
      }
      if (selectedRole !== 'all' && entry.participation_type !== selectedRole) return false;
      if (selectedStatus !== 'all' && entry.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = entry.display_name.toLowerCase().includes(q);
        const matchesHype = entry.hype_note?.toLowerCase().includes(q) ?? false;
        const matchesPorts = entry.port_slugs.some((slug) =>
          (portNameMap.get(slug) || slug).toLowerCase().includes(q)
        );
        if (!matchesName && !matchesHype && !matchesPorts) return false;
      }
      return true;
    });
  }, [entries, selectedPort, selectedRole, selectedStatus, searchQuery, portNameMap]);

  const metrics = useMemo(() => {
    const totalPeople = entries.reduce((acc, curr) => acc + (curr.party_size || 1), 0);
    const oceanCrew = entries.filter(
      (e) => e.participation_type === 'sail_leg' || e.participation_type === 'both'
    ).length;
    const portGuests = entries.filter(
      (e) => e.participation_type === 'port_visit' || e.participation_type === 'both'
    ).length;
    const coveredPorts = new Set(entries.flatMap((e) => e.port_slugs)).size;
    return {
      totalPeople,
      totalEntries: entries.length,
      oceanCrew,
      portGuests,
      coveredPorts,
    };
  }, [entries]);

  const formatDate = (isoString?: string) => {
    if (!isoString) return 'Active';
    try {
      return new Date(isoString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return 'Active';
    }
  };

  return (
    <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#E5E7D8] pb-5 mb-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-[#1B7A5E]">
            <span className="h-2 w-2 rounded-full bg-[#1B7A5E]" aria-hidden="true" />
            <span>
              {isFlagshipScope
                ? "Live Ship's Manifest · Flagship Amalfi"
                : `Live Voyage Manifest · ${voyageTitle || effectiveVoyageId}`}
            </span>
            {isDemoMode && (
              <span className="rounded bg-[#F2F4E7] border border-[#C8B484] px-2 py-0.5 text-[10px] text-[#8C6B2C]">
                Session Seed Mode
              </span>
            )}
          </div>
          <h3 className="font-serif font-bold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-[#09384E] mt-1">
            PUBLIC VOYAGE ROSTER
          </h3>
          <p className="text-xs text-[#2D4E5E] mt-0.5">
            {isFlagshipScope
              ? "Who's sailing and meeting us across all 12 flagship milestones. Personal contact info is never displayed."
              : `Crew signed up across ${voyageTitle || effectiveVoyageId} (${stopFilterOptions.length || 'route'} stops). Personal contact info is never displayed.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {hasNonFlagshipVoyage && (
            <div
              role="group"
              aria-label="Choose manifest voyage scope"
              className="inline-flex items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] p-1"
            >
              <button
                type="button"
                aria-pressed={manifestScope === 'active'}
                onClick={() => setManifestScope('active')}
                className={`min-h-[34px] rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  manifestScope === 'active'
                    ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                Active Voyage
              </button>
              <button
                type="button"
                aria-pressed={manifestScope === 'flagship'}
                onClick={() => setManifestScope('flagship')}
                className={`min-h-[34px] rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  manifestScope === 'flagship'
                    ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                Flagship Manifest
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void fetchRoster()}
            disabled={refreshing}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#C8CBB8] bg-[#F2F4E7] px-4 py-2 text-xs font-bold text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Manifest</span>
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
            <span>Berths Claimed</span>
          </div>
          <div className="mt-1 font-display text-2xl text-[#09384E] tabular-nums">
            {metrics.totalPeople}{' '}
            <span className="font-mono text-xs text-[#53717F]">({metrics.totalEntries})</span>
          </div>
        </div>
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1.5">
            <Sailboat className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
            <span>Offshore Crew</span>
          </div>
          <div className="mt-1 font-display text-2xl text-[#1B576E] tabular-nums">{metrics.oceanCrew}</div>
        </div>
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1.5">
            <Anchor className="h-3.5 w-3.5 text-[#1B7A5E]" aria-hidden="true" />
            <span>Harbor Guests</span>
          </div>
          <div className="mt-1 font-display text-2xl text-[#1B7A5E] tabular-nums">{metrics.portGuests}</div>
        </div>
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
            <span>{isFlagshipScope ? 'Milestones Covered' : 'Stops Covered'}</span>
          </div>
          <div className="mt-1 font-display text-2xl text-[#D84F29] tabular-nums">
            {metrics.coveredPorts} / {totalStopsDenominator}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#53717F]" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isFlagshipScope
                ? 'Search by name, hype note, or milestone…'
                : 'Search by name, crew note, or stop…'
            }
            className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] pl-10 pr-4 py-2 text-xs text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
          />
        </div>
        <label htmlFor="roster-filter-port" className="sr-only">
          {isFlagshipScope ? 'Filter by milestone' : 'Filter by voyage stop'}
        </label>
        <ChartSelect
          id="roster-filter-port"
          aria-label={isFlagshipScope ? 'Filter by milestone' : 'Filter by voyage stop'}
          selectSize="sm"
          wrapperClassName="w-full md:w-52"
          active={selectedPort !== 'all'}
          value={selectedPort}
          onChange={(e) => setSelectedPort(e.target.value)}
        >
          <option value="all">
            {isFlagshipScope
              ? 'All 12 Milestones'
              : `All ${stopFilterOptions.length} Route Stops`}
          </option>
          {stopFilterOptions.map((opt) => (
            <option key={opt.slug} value={opt.slug}>
              {opt.label}
            </option>
          ))}
        </ChartSelect>
        <label htmlFor="roster-filter-role" className="sr-only">
          Filter by role
        </label>
        <ChartSelect
          id="roster-filter-role"
          aria-label="Filter by role"
          selectSize="sm"
          wrapperClassName="w-full md:w-44"
          active={selectedRole !== 'all'}
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value)}
        >
          <option value="all">All Roles</option>
          <option value="sail_leg">Sail Crew</option>
          <option value="port_visit">Harbor Guest</option>
          <option value="both">Both / Flexible</option>
        </ChartSelect>
        <label htmlFor="roster-filter-status" className="sr-only">
          Filter by status
        </label>
        <ChartSelect
          id="roster-filter-status"
          aria-label="Filter by status"
          selectSize="sm"
          wrapperClassName="w-full md:w-36"
          active={selectedStatus !== 'all'}
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
        >
          <option value="all">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="interested">Interested</option>
          <option value="skipper">Skipper</option>
        </ChartSelect>
      </div>

      {/* Roster Grid */}
      {loading ? (
        <div className="py-12 text-center text-[#53717F] font-mono text-xs">
          Loading live vessel manifest…
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C8CBB8] py-12 px-4 text-center">
          <Sailboat className="mx-auto h-8 w-8 text-[#8C6B2C] mb-2" aria-hidden="true" />
          <p className="text-sm font-bold text-[#09384E]">No matching voyagers yet</p>
          <p className="text-xs text-[#53717F] mt-1">
            {isFlagshipScope
              ? 'Be the first to claim a berth on this milestone using the form above!'
              : `Be the first crew member to claim a leg on ${voyageTitle || effectiveVoyageId} using the leg board above!`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEntries.map((entry) => {
            const roleMeta = PARTICIPATION_LABELS[entry.participation_type];
            const expMeta = entry.sailing_experience ? EXPERIENCE_LABELS[entry.sailing_experience] : null;
            const isSkipper = entry.status === 'skipper';

            return (
              <div
                key={entry.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  isSkipper
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{entry.display_name}</span>
                        {isSkipper && (
                          <span className="rounded border border-[#C39F58] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C39F58] uppercase">
                            Skipper
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isSkipper
                              ? 'bg-[#1B576E] text-[#FAFBF4]'
                              : 'bg-[#E3F0F0] text-[#09384E] border border-[#A5CED4]'
                          }`}
                        >
                          {roleMeta.short}
                        </span>
                        {expMeta && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isSkipper
                                ? 'bg-[#062535] text-[#CBE3E6]'
                                : 'bg-[#FAFBF4] text-[#53717F] border border-[#D4D7C5]'
                            }`}
                          >
                            {expMeta.label.split(' ')[0]}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                        isSkipper
                          ? 'bg-[#062535] text-[#C39F58]'
                          : 'bg-[#FAFBF4] border border-[#D4D7C5] text-[#D84F29]'
                      }`}
                    >
                      <Users className="h-3 w-3" />
                      {entry.party_size}
                    </span>
                  </div>

                  {entry.hype_note && (
                    <p
                      className={`mt-2 text-xs italic leading-relaxed rounded-lg p-2.5 ${
                        isSkipper
                          ? 'bg-[#062535] text-[#CBE3E6]'
                          : 'bg-[#FAFBF4] text-[#2D4E5E] border border-[#E5E7D8]'
                      }`}
                    >
                      &ldquo;{entry.hype_note}&rdquo;
                    </p>
                  )}
                </div>

                <div
                  className={`mt-3 pt-3 border-t flex flex-col gap-2 ${
                    isSkipper ? 'border-[#1B576E]' : 'border-[#D4D7C5]'
                  }`}
                >
                  <div className="flex flex-wrap gap-1">
                    {entry.port_slugs.map((slug) => (
                      <span
                        key={slug}
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          isSkipper
                            ? 'bg-[#062535] text-[#A5CED4]'
                            : 'bg-[#FAFBF4] border border-[#D4D7C5] text-[#09384E]'
                        }`}
                      >
                        {portNameMap.get(slug) || slug}
                      </span>
                    ))}
                  </div>
                  <div
                    className={`flex items-center justify-between font-mono text-[10px] ${
                      isSkipper ? 'text-[#A5CED4]' : 'text-[#53717F]'
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(entry.created_at)}
                    </span>
                    <span className="capitalize flex items-center gap-1 font-bold">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#1B7A5E]" />
                      {entry.status}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
