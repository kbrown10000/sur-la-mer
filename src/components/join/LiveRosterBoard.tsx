'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { RosterEntry, RosterListResponse } from '@/types/rsvp';
import { CANONICAL_PORTS } from '@/data/ports';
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
}

export default function LiveRosterBoard({
  newEntry,
  initialPortFilter,
  refreshKey,
}: LiveRosterBoardProps) {
  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedPort, setSelectedPort] = useState<string>(initialPortFilter || 'all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchRoster = async () => {
    try {
      setRefreshing(true);
      const res = await fetch('/api/roster', { cache: 'no-store' });
      if (res.ok) {
        const data: RosterListResponse = await res.json();
        if (data.success && Array.isArray(data.entries)) {
          setEntries(data.entries);
          setIsDemoMode(Boolean(data.fallback));
        }
      }
    } catch (err) {
      console.warn('Failed to load live roster:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRoster();
  }, [refreshKey]);

  useEffect(() => {
    if (initialPortFilter) setSelectedPort(initialPortFilter);
  }, [initialPortFilter]);

  useEffect(() => {
    if (newEntry) {
      setEntries((prev) => (prev.some((e) => e.id === newEntry.id) ? prev : [newEntry, ...prev]));
    }
  }, [newEntry]);

  const portNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of CANONICAL_PORTS) map.set(p.slug, p.shortName);
    return map;
  }, []);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (selectedPort !== 'all' && !entry.port_slugs.includes(selectedPort as CanonicalPortSlug)) return false;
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
    const oceanCrew = entries.filter((e) => e.participation_type === 'sail_leg' || e.participation_type === 'both').length;
    const portGuests = entries.filter((e) => e.participation_type === 'port_visit' || e.participation_type === 'both').length;
    const coveredPorts = new Set(entries.flatMap((e) => e.port_slugs)).size;
    return { totalPeople, totalEntries: entries.length, oceanCrew, portGuests, coveredPorts };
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
        <div>
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-[#1B7A5E]">
            <span className="h-2 w-2 rounded-full bg-[#1B7A5E]" />
            <span>Live Ship&apos;s Manifest</span>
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
            Who&apos;s sailing and meeting us across all 12 milestones. Personal contact info is never displayed.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchRoster}
          disabled={refreshing}
          className="self-start md:self-auto inline-flex items-center gap-2 rounded-full border border-[#C8CBB8] bg-[#F2F4E7] px-4 py-2 text-xs font-bold text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh Manifest</span>
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#1B576E]" />
            <span>Berths Claimed</span>
          </div>
          <div className="mt-1 font-display text-2xl text-[#09384E] tabular-nums">
            {metrics.totalPeople}{' '}
            <span className="font-mono text-xs text-[#53717F]">({metrics.totalEntries})</span>
          </div>
        </div>
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1.5">
            <Sailboat className="h-3.5 w-3.5 text-[#1B576E]" />
            <span>Offshore Crew</span>
          </div>
          <div className="mt-1 font-display text-2xl text-[#1B576E] tabular-nums">{metrics.oceanCrew}</div>
        </div>
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1.5">
            <Anchor className="h-3.5 w-3.5 text-[#1B7A5E]" />
            <span>Harbor Guests</span>
          </div>
          <div className="mt-1 font-display text-2xl text-[#1B7A5E] tabular-nums">{metrics.portGuests}</div>
        </div>
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
          <div className="font-mono text-[10px] uppercase text-[#53717F] flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 text-[#8C6B2C]" />
            <span>Milestones Covered</span>
          </div>
          <div className="mt-1 font-display text-2xl text-[#D84F29] tabular-nums">{metrics.coveredPorts} / 12</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#53717F]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, hype note, or milestone..."
            className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] pl-10 pr-4 py-2 text-xs text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
          />
        </div>
        <label htmlFor="roster-filter-port" className="sr-only">
          Filter by milestone
        </label>
        <ChartSelect
          id="roster-filter-port"
          aria-label="Filter by milestone"
          selectSize="sm"
          wrapperClassName="w-full md:w-52"
          active={selectedPort !== 'all'}
          value={selectedPort}
          onChange={(e) => setSelectedPort(e.target.value)}
        >
          <option value="all">All 12 Milestones</option>
          {CANONICAL_PORTS.map((p) => (
            <option key={p.slug} value={p.slug}>
              #{p.orderNumber} {p.shortName}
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
          Loading live vessel manifest...
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C8CBB8] py-12 px-4 text-center">
          <Sailboat className="mx-auto h-8 w-8 text-[#8C6B2C] mb-2" />
          <p className="text-sm font-bold text-[#09384E]">No matching voyagers yet</p>
          <p className="text-xs text-[#53717F] mt-1">
            Be the first to claim a berth on this milestone using the form above!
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
