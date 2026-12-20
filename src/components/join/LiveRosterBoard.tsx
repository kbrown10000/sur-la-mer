'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { RosterEntry, ParticipationType, RosterStatus, RosterListResponse } from '@/types/rsvp';
import { CANONICAL_PORTS } from '@/data/ports';
import { CanonicalPortSlug } from '@/types/ports';
import { PARTICIPATION_LABELS, EXPERIENCE_LABELS } from '@/lib/rsvp-schema';
import {
  Users,
  Anchor,
  Compass,
  Sailboat,
  Filter,
  Search,
  RefreshCw,
  Sparkles,
  ShieldAlert,
  Clock,
  Heart,
  Calendar,
} from 'lucide-react';

interface LiveRosterBoardProps {
  /** Optimistic new entry added immediately after form submission */
  newEntry?: RosterEntry | null;
  /** Initial selected port filter if arriving via ?port=slug */
  initialPortFilter?: CanonicalPortSlug | null;
}

export default function LiveRosterBoard({
  newEntry,
  initialPortFilter,
}: LiveRosterBoardProps) {
  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [selectedPort, setSelectedPort] = useState<string>(initialPortFilter || 'all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch roster entries from /api/roster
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
  }, []);

  // Sync initialPortFilter if it changes
  useEffect(() => {
    if (initialPortFilter) {
      setSelectedPort(initialPortFilter);
    }
  }, [initialPortFilter]);

  // Insert optimistic entry if provided
  useEffect(() => {
    if (newEntry) {
      setEntries((prev) => {
        if (prev.some((e) => e.id === newEntry.id)) {
          return prev;
        }
        return [newEntry, ...prev];
      });
    }
  }, [newEntry]);

  // Port name lookup map
  const portNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of CANONICAL_PORTS) {
      map.set(p.slug, p.shortName);
    }
    return map;
  }, []);

  // Filtered entries
  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      // Port filter
      if (selectedPort !== 'all') {
        if (!entry.port_slugs.includes(selectedPort as CanonicalPortSlug)) {
          return false;
        }
      }

      // Role filter
      if (selectedRole !== 'all') {
        if (entry.participation_type !== selectedRole) {
          return false;
        }
      }

      // Status filter
      if (selectedStatus !== 'all') {
        if (entry.status !== selectedStatus) {
          return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = entry.display_name.toLowerCase().includes(q);
        const matchesHype = entry.hype_note?.toLowerCase().includes(q) ?? false;
        const matchesPorts = entry.port_slugs.some((slug) => {
          const name = portNameMap.get(slug) || slug;
          return name.toLowerCase().includes(q);
        });
        if (!matchesName && !matchesHype && !matchesPorts) {
          return false;
        }
      }

      return true;
    });
  }, [entries, selectedPort, selectedRole, selectedStatus, searchQuery, portNameMap]);

  // Summary Metrics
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
      const date = new Date(isoString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return 'Active';
    }
  };

  return (
    <div className="rounded-2xl border border-[#1e3a54] bg-[#081726]/95 p-6 sm:p-8 shadow-2xl backdrop-blur">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#1e3a54] pb-6 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Live Expedition Manifest
            </span>
            {isDemoMode && (
              <span className="rounded-full bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                Offline Seed Mode
              </span>
            )}
          </div>
          <h3 className="mt-1 text-2xl font-black text-white">Public Voyage Roster</h3>
          <p className="mt-1 text-xs text-slate-300">
            Real-time crew &amp; guest directory across all 12 ports. PII is strictly filtered at the
            database boundary.
          </p>
        </div>

        <button
          onClick={fetchRoster}
          disabled={refreshing}
          className="self-start md:self-auto inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0b2239] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:border-cyan-400 hover:text-white transition disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh Manifest</span>
        </button>
      </div>

      {/* Manifest Metrics HUD */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="rounded-xl border border-[#1e3a54] bg-[#0b2239]/60 p-3.5">
          <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-cyan-400" />
            <span>Berths Claimed</span>
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-white">
            {metrics.totalPeople}{' '}
            <span className="text-xs font-normal text-slate-400">
              ({metrics.totalEntries} entries)
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#1e3a54] bg-[#0b2239]/60 p-3.5">
          <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sailboat className="h-3.5 w-3.5 text-cyan-400" />
            <span>Offshore Crew</span>
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-cyan-400">
            {metrics.oceanCrew}
          </div>
        </div>

        <div className="rounded-xl border border-[#1e3a54] bg-[#0b2239]/60 p-3.5">
          <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Anchor className="h-3.5 w-3.5 text-emerald-400" />
            <span>Harbor Guests</span>
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-emerald-400">
            {metrics.portGuests}
          </div>
        </div>

        <div className="rounded-xl border border-[#1e3a54] bg-[#0b2239]/60 p-3.5">
          <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 text-amber-400" />
            <span>Ports Represented</span>
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-amber-400">
            {metrics.coveredPorts} / 12
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 mb-6">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, hype note, or port..."
            className="w-full rounded-xl border border-[#1e3a54] bg-[#081726] pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        {/* Port Filter Dropdown */}
        <div className="w-full md:w-56">
          <select
            value={selectedPort}
            onChange={(e) => setSelectedPort(e.target.value)}
            className="w-full rounded-xl border border-[#1e3a54] bg-[#0b2239] px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="all">All 12 Ports</option>
            {CANONICAL_PORTS.map((p) => (
              <option key={p.slug} value={p.slug}>
                #{p.orderNumber} {p.shortName}
              </option>
            ))}
          </select>
        </div>

        {/* Role Filter */}
        <div className="w-full md:w-44">
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="w-full rounded-xl border border-[#1e3a54] bg-[#0b2239] px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="all">All Roles</option>
            <option value="sail_leg">Sail Crew</option>
            <option value="port_visit">Port Guest</option>
            <option value="both">Both / Flexible</option>
          </select>
        </div>

        {/* Status Filter */}
        <div className="w-full md:w-36">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full rounded-xl border border-[#1e3a54] bg-[#0b2239] px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="interested">Interested</option>
            <option value="skipper">Skipper</option>
          </select>
        </div>
      </div>

      {/* Roster Cards List */}
      {loading ? (
        <div className="py-16 text-center text-slate-400">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent mb-3" />
          <p className="text-xs font-medium">Loading live vessel manifest...</p>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#1e3a54] py-12 px-4 text-center">
          <Sailboat className="mx-auto h-8 w-8 text-slate-600 mb-2" />
          <p className="text-sm font-semibold text-slate-300">No matching voyagers found</p>
          <p className="text-xs text-slate-500 mt-1">
            Try adjusting your search filters or be the first to claim a berth for this leg!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEntries.map((entry) => {
            const roleMeta = PARTICIPATION_LABELS[entry.participation_type];
            const expMeta = entry.sailing_experience
              ? EXPERIENCE_LABELS[entry.sailing_experience]
              : null;
            const isSkipper = entry.status === 'skipper';

            return (
              <div
                key={entry.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                  isSkipper
                    ? 'border-amber-500/40 bg-gradient-to-br from-amber-950/20 via-[#0b2239] to-[#081726]'
                    : 'border-[#1e3a54] bg-[#0b2239]/40 hover:border-cyan-500/30'
                }`}
              >
                <div>
                  {/* Top Bar: Name, Status & Party */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white">
                          {entry.display_name}
                        </span>
                        {isSkipper && (
                          <span className="rounded bg-amber-400/20 border border-amber-400/40 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300 uppercase tracking-wider">
                            Skipper
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${roleMeta.badge}`}
                        >
                          {roleMeta.short}
                        </span>
                        {expMeta && (
                          <span
                            className={`hidden sm:inline-block rounded-full border px-2 py-0.5 text-[10px] ${expMeta.badge}`}
                          >
                            {expMeta.label.split(' ')[0]}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#081726] border border-white/10 px-2 py-0.5 text-xs font-bold text-amber-400">
                        <Users className="h-3 w-3" />
                        {entry.party_size}
                      </span>
                    </div>
                  </div>

                  {/* Hype Note */}
                  {entry.hype_note && (
                    <p className="mt-2 text-xs italic text-slate-300 leading-relaxed bg-[#081726]/40 rounded-lg p-2.5 border border-white/5">
                      &ldquo;{entry.hype_note}&rdquo;
                    </p>
                  )}
                </div>

                {/* Footer: Ports & Date */}
                <div className="mt-3 pt-3 border-t border-white/5 flex flex-col gap-2">
                  <div className="flex flex-wrap gap-1">
                    {entry.port_slugs.map((slug) => {
                      const portName = portNameMap.get(slug) || slug;
                      return (
                        <span
                          key={slug}
                          className="rounded bg-[#081726] border border-[#1e3a54] px-1.5 py-0.5 text-[10px] font-medium text-slate-300"
                        >
                          {portName}
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-slate-300" />
                      {formatDate(entry.created_at)}
                    </span>
                    <span className="text-slate-300 capitalize flex items-center gap-1">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          entry.status === 'confirmed' || entry.status === 'skipper'
                            ? 'bg-emerald-400'
                            : 'bg-cyan-400'
                        }`}
                      />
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
