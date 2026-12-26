'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  Award,
  Check,
  Flag,
  ListOrdered,
  MessageSquare,
  Share2,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { getAlternateRouteStory } from '@/data/network/alternate-route-stories';
import {
  getVerdictBadgeClasses,
  VerdictIcon,
} from '@/components/voyages/VesselCompatibilityRibbon';
import type { SavedScenarioSummary } from '@/components/voyages/VoyageModelerClient';
import {
  getSavedVoyageVoterName,
  saveVoyageVoterName,
} from '@/lib/voyage-voter';
import type {
  FeasibilityVerdict,
  NamingDisplayMode,
  RouteVoteTier,
  VoyageRouteTally,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';

export type VoyageRegionFilterId =
  | 'all'
  | 'americas-lakes'
  | 'atlantic-caribbean'
  | 'pacific'
  | 'mediterranean'
  | 'northern-europe';

export const VOYAGE_REGION_FILTERS: ReadonlyArray<{
  id: VoyageRegionFilterId;
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'americas-lakes', label: 'Americas & Lakes' },
  { id: 'atlantic-caribbean', label: 'Atlantic & Caribbean' },
  { id: 'pacific', label: 'Pacific' },
  { id: 'mediterranean', label: 'Mediterranean' },
  { id: 'northern-europe', label: 'Northern Europe' },
];

/**
 * Classifies a VoyageScenario into a cruising-region chip bucket for scalable preset filtering.
 * Uses explicit `scenario.regionGroup` when declared, falling back to destination/origin hydrography.
 */
export function classifyScenarioRegion(
  scenario: VoyageScenario
): Exclude<VoyageRegionFilterId, 'all'> {
  if (scenario.regionGroup) {
    switch (scenario.regionGroup) {
      case 'americas-lakes':
        return 'americas-lakes';
      case 'pacific':
        return 'pacific';
      case 'mediterranean':
        return 'mediterranean';
      case 'northern-europe':
        return 'northern-europe';
      case 'atlantic-caribbean':
      case 'caribbean':
      case 'north-atlantic':
      case 'flagship':
      default:
        return 'atlantic-caribbean';
    }
  }

  const destNode = NAV_NODE_MAP.get(scenario.destinationNodeId);
  const originNode = NAV_NODE_MAP.get(scenario.originNodeId);
  const destBasin = destNode?.basin;
  const originBasin = originNode?.basin;

  if (
    destBasin === 'mediterranean' ||
    destBasin === 'eastern_mediterranean' ||
    destBasin === 'adriatic'
  ) {
    return 'mediterranean';
  }
  if (
    destBasin === 'central_pacific' ||
    destBasin === 'south_pacific' ||
    (destBasin === 'east_pacific' && originBasin === 'east_pacific')
  ) {
    return 'pacific';
  }
  if (destBasin === 'north_sea_baltic' || originBasin === 'north_sea_baltic') {
    return 'northern-europe';
  }
  if (
    originBasin === 'mediterranean' ||
    originBasin === 'north_atlantic' ||
    destBasin === 'caribbean' ||
    destBasin === 'north_atlantic' ||
    destBasin === 'subarctic_atlantic'
  ) {
    return 'atlantic-caribbean';
  }
  return 'americas-lakes';
}

export interface AlternateRouteBallotProps {
  curatedPresets: Array<{
    preset: VoyageScenario;
    timeline: VoyageTimelineResult;
  }>;
  savedScenarios: SavedScenarioSummary[];
  activeScenarioId: string;
  namingMode: NamingDisplayMode;
  tallies: Record<string, VoyageRouteTally>;
  myVotes: Record<string, RouteVoteTier>;
  totalUniqueBackers: number;
  totalTopPicks: number;
  busyVoyageId: string | null;
  voteFeedback: { type: 'success' | 'error'; text: string } | null;
  signedInDisplayName?: string | null;
  onSelectPreset: (preset: VoyageScenario) => void;
  onSelectSavedScenario: (saved: SavedScenarioSummary) => void;
  onVote: (
    voyageId: string,
    tier: RouteVoteTier,
    opts?: { voterName?: string; pitchNote?: string }
  ) => Promise<void>;
  onRemoveVote: (voyageId: string) => Promise<void>;
  onCopyRouteLink: (voyageId: string) => Promise<void>;
  onInspectOnMap?: () => void;
}

type BallotFilter = 'all' | 'curated' | 'crew';
type BallotSortMode = 'ranked' | 'curated';

/**
 * Composite momentum score used to rank voyages on the "Vote on Our Next Voyage" leaderboard.
 */
export function computeVoyageMomentumScore(
  tally?: VoyageRouteTally | null
): number {
  if (!tally) return 0;
  return (
    tally.topPickCount * 3 +
    tally.wouldJoinCount +
    tally.legSignupCrewCount * 2 +
    (tally.hostedLegCount ?? 0) * 2
  );
}

interface BallotEntry {
  id: string;
  kind: 'curated' | 'crew';
  region: Exclude<VoyageRegionFilterId, 'all'>;
  preset?: VoyageScenario;
  saved?: SavedScenarioSummary;
  scenario: VoyageScenario;
  distanceNM?: number;
  locksCount?: number;
  verdict?: FeasibilityVerdict;
  hasLayover: boolean;
  authorHandle?: string;
  isOfficial?: boolean;
}

export default function AlternateRouteBallot({
  curatedPresets,
  savedScenarios,
  activeScenarioId,
  namingMode,
  tallies,
  myVotes,
  totalUniqueBackers,
  totalTopPicks,
  busyVoyageId,
  voteFeedback,
  signedInDisplayName,
  onSelectPreset,
  onSelectSavedScenario,
  onVote,
  onRemoveVote,
  onCopyRouteLink,
  onInspectOnMap,
}: AlternateRouteBallotProps) {
  const [filter, setFilter] = useState<BallotFilter>('all');
  const [sortMode, setSortMode] = useState<BallotSortMode>('ranked');
  const [regionFilter, setRegionFilter] = useState<VoyageRegionFilterId>('all');
  const [pitchOpenId, setPitchOpenId] = useState<string | null>(null);
  const [pitchName, setPitchName] = useState<string>(() =>
    signedInDisplayName ? signedInDisplayName : ''
  );
  const [pitchNote, setPitchNote] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const sourceEntries: BallotEntry[] = useMemo(() => {
    const curatedEntries: BallotEntry[] = curatedPresets.map(
      ({ preset, timeline }) => ({
        id: preset.id,
        kind: 'curated',
        region: classifyScenarioRegion(preset),
        preset,
        scenario: preset,
        distanceNM: timeline.totalDistanceNM,
        locksCount: timeline.totalLocks,
        verdict: timeline.overallVerdict,
        hasLayover: preset.layovers.length > 0,
      })
    );

    const crewEntries: BallotEntry[] = savedScenarios.map((saved) => {
      const scenario: VoyageScenario = {
        id: saved.id,
        slug: saved.slug,
        title: saved.title,
        tagline: saved.description || `Pitched by @${saved.authorHandle}`,
        vesselProfileId: saved.vesselProfileId || 'jeanneau-so-49',
        originNodeId: saved.originNodeId,
        destinationNodeId: saved.destinationNodeId,
        defaultStartDateIso: saved.startDate,
        corridorRefs: saved.corridorRefs,
        layovers: saved.layovers,
        bounds: { lonMin: -125, lonMax: 20, latMin: 5, latMax: 55 },
      };
      return {
        id: saved.id,
        kind: 'crew',
        region: classifyScenarioRegion(scenario),
        saved,
        scenario,
        hasLayover: saved.layovers.length > 0,
        authorHandle: saved.authorHandle,
        isOfficial: saved.isOfficial,
      };
    });

    if (filter === 'curated') return curatedEntries;
    if (filter === 'crew') return crewEntries;
    return [...curatedEntries, ...crewEntries];
  }, [curatedPresets, savedScenarios, filter]);

  const regionCounts = useMemo(() => {
    const counts: Record<VoyageRegionFilterId, number> = {
      all: sourceEntries.length,
      'americas-lakes': 0,
      'atlantic-caribbean': 0,
      pacific: 0,
      mediterranean: 0,
      'northern-europe': 0,
    };
    for (const entry of sourceEntries) {
      counts[entry.region] += 1;
    }
    return counts;
  }, [sourceEntries]);

  const visibleRegionChips = useMemo(
    () =>
      VOYAGE_REGION_FILTERS.filter(
        (chip) => chip.id === 'all' || regionCounts[chip.id] > 0
      ),
    [regionCounts]
  );

  const effectiveRegionFilter: VoyageRegionFilterId =
    regionFilter !== 'all' && regionCounts[regionFilter] === 0
      ? 'all'
      : regionFilter;

  const filteredEntries: BallotEntry[] = useMemo(() => {
    if (effectiveRegionFilter === 'all') return sourceEntries;
    return sourceEntries.filter((entry) => entry.region === effectiveRegionFilter);
  }, [sourceEntries, effectiveRegionFilter]);

  const rankedEntries: BallotEntry[] = useMemo(() => {
    return [...filteredEntries]
      .map((entry, idx) => ({
        entry,
        idx,
        score: computeVoyageMomentumScore(tallies[entry.id]),
        topPicks: tallies[entry.id]?.topPickCount ?? 0,
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.topPicks !== a.topPicks) return b.topPicks - a.topPicks;
        return a.idx - b.idx;
      })
      .map((item) => item.entry);
  }, [filteredEntries, tallies]);

  const entries: BallotEntry[] = useMemo(
    () => (sortMode === 'ranked' ? rankedEntries : filteredEntries),
    [sortMode, rankedEntries, filteredEntries]
  );

  const rankById = useMemo(() => {
    const map = new Map<string, number>();
    rankedEntries.forEach((entry, index) => {
      map.set(entry.id, index + 1);
    });
    return map;
  }, [rankedEntries]);

  // Identify single leader when at least one momentum point exists
  const leaderId = useMemo(() => {
    const top = rankedEntries[0];
    if (!top) return null;
    const score = computeVoyageMomentumScore(tallies[top.id]);
    return score > 0 ? top.id : null;
  }, [rankedEntries, tallies]);

  const topThreePodium = useMemo(() => rankedEntries.slice(0, 3), [rankedEntries]);

  const handleToggleTopPick = (voyageId: string) => {
    const current = myVotes[voyageId];
    if (current === 'top_pick') {
      void onRemoveVote(voyageId);
    } else {
      void onVote(voyageId, 'top_pick');
    }
  };

  const handleToggleWouldJoin = (voyageId: string) => {
    const current = myVotes[voyageId];
    if (current === 'would_join') {
      void onRemoveVote(voyageId);
    } else {
      void onVote(voyageId, 'would_join');
    }
  };

  const handleOpenPitch = (voyageId: string) => {
    if (pitchOpenId === voyageId) {
      setPitchOpenId(null);
      return;
    }
    setPitchName(signedInDisplayName || getSavedVoyageVoterName() || '');
    setPitchNote('');
    setPitchOpenId(voyageId);
  };

  const handleSubmitPitch = async (
    e: React.FormEvent,
    voyageId: string,
    tier: RouteVoteTier
  ) => {
    e.preventDefault();
    const cleanName = pitchName.trim().slice(0, 40);
    const cleanNote = pitchNote.trim().slice(0, 220);
    if (!signedInDisplayName && cleanName) {
      saveVoyageVoterName(cleanName);
    }
    await onVote(voyageId, tier, {
      ...(cleanName ? { voterName: cleanName } : {}),
      pitchNote: cleanNote,
    });
    setPitchOpenId(null);
    setPitchNote('');
  };

  const handleShareClick = async (voyageId: string) => {
    await onCopyRouteLink(voyageId);
    setCopiedId(voyageId);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === voyageId ? null : prev));
    }, 2000);
  };

  return (
    <div className="space-y-4">
      {/* Ballot Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            VOTE ON OUR NEXT VOYAGE &bull; LIVE CREW &amp; FAMILY LEADERBOARD
          </p>
          <h2 className="mt-1 font-serif font-bold text-2xl sm:text-3xl tracking-tight text-[#09384E] leading-tight">
            Vote on Alternate Routes or Pick the Flagship
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#2D4E5E] max-w-2xl">
            Pick one <strong>#1 Pick</strong> and mark <strong>I&apos;d Join</strong> on every route you would actually sail or fly into. Leaderboard momentum blends #1 picks, crew votes, leg sign-ups, and hosted legs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-3 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2 font-mono text-[11px] text-[#09384E] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
              <strong>{totalUniqueBackers}</strong>{' '}
              <span className="text-[#53717F]">
                {totalUniqueBackers === 1 ? 'backer' : 'backers'}
              </span>
            </span>
            <span className="text-[#D4D7C5]" aria-hidden="true">
              |
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Star className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
              <strong>{totalTopPicks}</strong>{' '}
              <span className="text-[#53717F]">#1 picks</span>
            </span>
          </div>

          {/* Ranked Leaderboard vs Curated Order Toggle */}
          <div
            role="group"
            aria-label="Sort expedition ballot"
            className="inline-flex items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] p-1"
          >
            <button
              type="button"
              aria-pressed={sortMode === 'ranked'}
              onClick={() => setSortMode('ranked')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                sortMode === 'ranked'
                  ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                  : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              <Trophy
                className={`h-3 w-3 ${sortMode === 'ranked' ? 'text-[#C39F58]' : 'text-[#8C6B2C]'}`}
                aria-hidden="true"
              />
              <span>Ranked Leaderboard</span>
            </button>
            <button
              type="button"
              aria-pressed={sortMode === 'curated'}
              onClick={() => setSortMode('curated')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                sortMode === 'curated'
                  ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                  : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              <ListOrdered className="h-3 w-3" aria-hidden="true" />
              <span>Curated Order</span>
            </button>
          </div>

          {savedScenarios.length > 0 && (
            <div
              role="group"
              aria-label="Filter expedition ballot"
              className="inline-flex items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] p-1"
            >
              {(
                [
                  { id: 'all', label: `All (${curatedPresets.length + savedScenarios.length})` },
                  { id: 'curated', label: `${curatedPresets.length} Curated` },
                  { id: 'crew', label: `Crew-Pitched (${savedScenarios.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-full px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                    filter === tab.id
                      ? 'bg-[#09384E] text-[#FAFBF4]'
                      : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top-3 Podium Summary Strip */}
      {topThreePodium.length >= 3 && (
        <div
          aria-label="Top 3 voyage leaderboard podium"
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          {topThreePodium.map((entry, idx) => {
            const rank = idx + 1;
            const story = getAlternateRouteStory(entry.scenario, namingMode);
            const tally = tallies[entry.id];
            const score = computeVoyageMomentumScore(tally);
            const isFirst = rank === 1;
            const isSelected = activeScenarioId === entry.id;

            return (
              <button
                key={`podium-${entry.id}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  if (entry.kind === 'curated' && entry.preset) {
                    onSelectPreset(entry.preset);
                  } else if (entry.kind === 'crew' && entry.saved) {
                    onSelectSavedScenario(entry.saved);
                  }
                }}
                className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                  isFirst
                    ? 'border-[#1B576E] bg-[#09384E] text-[#FAFBF4] shadow-sm hover:bg-[#0B435D]'
                    : isSelected
                      ? 'border-[#09384E] bg-[#E3F0F0]/60 text-[#09384E] ring-1 ring-[#09384E]'
                      : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:border-[#8C6B2C]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-display text-3xl leading-none tabular-nums ${
                        isFirst ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
                      }`}
                    >
                      #{rank}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                          isFirst ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
                        }`}
                      >
                        {isFirst ? 'Current Leader' : rank === 2 ? 'Runner-Up' : 'Third Place'}
                      </div>
                      <div
                        className={`font-serif font-bold text-sm sm:text-base leading-snug truncate ${
                          isFirst ? 'text-[#FAFBF4]' : 'text-[#09384E]'
                        }`}
                      >
                        {story.shortTitle}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      isFirst
                        ? 'border-[#C39F58]/60 bg-[#05202E] text-[#C39F58]'
                        : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E]'
                    }`}
                  >
                    {isFirst ? (
                      <Trophy className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Award className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                    )}
                    <span>{score} pts</span>
                  </span>
                </div>

                <div
                  className={`mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums ${
                    isFirst ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                  }`}
                >
                  <span>{tally?.topPickCount ?? 0} #1 picks</span>
                  <span>&bull;</span>
                  <span>{tally?.wouldJoinCount ?? 0} join</span>
                  <span>&bull;</span>
                  <span>{tally?.legSignupCrewCount ?? 0} crew</span>
                  <span>&bull;</span>
                  <span>{tally?.hostedLegCount ?? 0} hosted</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Region Filter Chip Bar (defaults to 'All' so all presets stay visible on load; empty regions auto-hide until populated) */}
      {visibleRegionChips.length > 1 && (
        <div
          role="group"
          aria-label="Filter expeditions by cruising region"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mr-1">
            Cruising Region:
          </span>
          {visibleRegionChips.map((chip) => {
            const isActive = effectiveRegionFilter === chip.id;
            const count = regionCounts[chip.id];
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setRegionFilter(chip.id)}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  isActive
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={
                    isActive ? 'text-[#C39F58]' : 'text-[#53717F]'
                  }
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Live Vote Feedback Banner */}
      {voteFeedback && (
        <div
          role={voteFeedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            voteFeedback.type === 'error'
              ? 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#9B2F12]'
              : 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#11523E]'
          }`}
        >
          {voteFeedback.text}
        </div>
      )}

      {/* Ballot Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {entries.map((entry) => {
          const story = getAlternateRouteStory(entry.scenario, namingMode);
          const isSelected = activeScenarioId === entry.id;
          const isLeader = leaderId === entry.id;
          const rank = rankById.get(entry.id);
          const myTier = myVotes[entry.id];
          const isBusy = busyVoyageId === entry.id;
          const anyVoteBusy = busyVoyageId !== null;
          const tally = tallies[entry.id] ?? {
            voyageId: entry.id,
            topPickCount: 0,
            wouldJoinCount: 0,
            totalBackers: 0,
            legSignupCrewCount: 0,
            legSignupBerths: 0,
            hostedLegCount: 0,
            anchorageNoteCount: 0,
            recentEndorsements: [],
          };
          const noteEndorsements = tally.recentEndorsements
            .filter((r) => r.pitchNote.trim().length > 0)
            .slice(0, 2);
          const verdictBadge = entry.verdict
            ? getVerdictBadgeClasses(entry.verdict)
            : null;
          const isPitchOpen = pitchOpenId === entry.id;

          return (
            <article
              key={entry.id}
              className={`flex flex-col justify-between overflow-hidden rounded-2xl border transition-colors ${
                isSelected
                  ? 'border-[#09384E] bg-[#E3F0F0]/55 ring-1 ring-[#09384E] shadow-sm'
                  : 'border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#8C6B2C]'
              }`}
            >
              <div>
                {/* Hero Photography Band */}
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#062535] border-b border-[#D4D7C5]">
                  <img
                    src={story.heroImage}
                    alt={story.heroImageAlt}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#062535]/85 via-[#062535]/35 to-transparent" />
                  <div className="absolute top-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md border border-[#FAFBF4]/35 bg-[#062535]/75 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58]">
                      {entry.kind === 'crew'
                        ? `@${entry.authorHandle ?? 'crew'}${entry.isOfficial ? ' • Official' : ''}`
                        : story.badgeLabel}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {sortMode === 'ranked' && rank !== undefined && !isLeader && (
                        <span className="inline-flex items-center rounded-md border border-[#FAFBF4]/30 bg-[#062535]/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FAFBF4] tabular-nums">
                          #{rank}
                        </span>
                      )}
                      {isLeader && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#C39F58] bg-[#09384E] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] tabular-nums">
                          <Trophy className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
                          <span>#1 Most Backed</span>
                        </span>
                      )}
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#E5CC8F] bg-[#09384E] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] shadow-sm">
                          <Check className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
                          <span>On Chart</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 font-mono text-[11px] font-bold text-[#FAFBF4] tabular-nums">
                    <span>
                      {entry.distanceNM !== undefined
                        ? `${entry.distanceNM.toLocaleString()} NM`
                        : `${entry.scenario.corridorRefs.length} corridors`}
                    </span>
                    <span className="text-[#CBE3E6] truncate">
                      {story.seasonSummary}
                    </span>
                  </div>
                </div>

                {/* Clickable Route Selector Body */}
                <div className="p-4 sm:p-5 space-y-3">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      if (entry.kind === 'curated' && entry.preset) {
                        onSelectPreset(entry.preset);
                      } else if (entry.kind === 'crew' && entry.saved) {
                        onSelectSavedScenario(entry.saved);
                      }
                    }}
                    className="group w-full text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif font-bold text-lg text-[#09384E] leading-snug group-hover:text-[#1B576E] transition-colors min-w-0">
                        {story.shortTitle}
                      </h3>
                      {verdictBadge && entry.verdict && (
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${verdictBadge.bg} ${verdictBadge.text} ${verdictBadge.border}`}
                        >
                          <VerdictIcon verdict={entry.verdict} className="h-2.5 w-2.5" />
                          <span>
                            {entry.verdict === 'CONDITIONAL_MAST_DOWN'
                              ? 'Mast Down'
                              : entry.verdict}
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#53717F] tabular-nums">
                      {story.commitmentLabel}
                      {entry.locksCount !== undefined && entry.locksCount > 0
                        ? ` • ${entry.locksCount} locks`
                        : ''}
                    </p>
                  </button>

                  <p className="text-xs text-[#2D4E5E] leading-relaxed">
                    {story.whyChoose}
                  </p>

                  {/* Signature Stops & Tags */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {story.bestForTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-[#D4D7C5] bg-[#F2F4E7] px-2 py-0.5 font-mono text-[10px] font-bold text-[#2D4E5E]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Live Tabular Momentum Row */}
                  <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/80 px-2.5 py-2 text-center font-mono tabular-nums">
                    <div>
                      <div className="text-sm font-bold text-[#09384E]">
                        {tally.topPickCount}
                      </div>
                      <div className="text-[9px] uppercase text-[#53717F]">
                        #1 Picks
                      </div>
                    </div>
                    <div className="border-x border-[#D4D7C5]">
                      <div className="text-sm font-bold text-[#1B7A5E]">
                        {tally.wouldJoinCount}
                      </div>
                      <div className="text-[9px] uppercase text-[#53717F]">
                        I&apos;d Join
                      </div>
                    </div>
                    <div className="border-r border-[#D4D7C5]">
                      <div className="text-sm font-bold text-[#1B576E]">
                        {tally.legSignupCrewCount}
                      </div>
                      <div className="text-[9px] uppercase text-[#53717F]">
                        On Legs
                      </div>
                    </div>
                    <div>
                      <div className="inline-flex items-center justify-center gap-0.5 text-sm font-bold text-[#8C6B2C]">
                        <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{tally.hostedLegCount ?? 0}</span>
                      </div>
                      <div className="text-[9px] uppercase text-[#53717F]">
                        Hosted
                      </div>
                    </div>
                  </div>

                  {/* Recent Pitch Quotes */}
                  {noteEndorsements.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {noteEndorsements.map((rec) => (
                        <p
                          key={rec.id}
                          className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-1.5 text-[11px] text-[#2D4E5E] leading-snug"
                        >
                          <span className="font-bold text-[#09384E]">
                            {rec.handle ? `@${rec.handle}` : rec.displayName}:
                          </span>{' '}
                          &ldquo;{rec.pitchNote}&rdquo;
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Footer */}
              <div className="border-t border-[#D4D7C5] bg-[#F2F4E7]/60 px-4 py-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={anyVoteBusy}
                    aria-busy={isBusy || undefined}
                    aria-pressed={myTier === 'top_pick'}
                    onClick={() => handleToggleTopPick(entry.id)}
                    className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 ${
                      myTier === 'top_pick'
                        ? 'border-[#D84F29] bg-[#D84F29] text-white'
                        : 'border-[#B08B4B] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <Star className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isBusy ? 'Saving…' : myTier === 'top_pick' ? '#1 Pick' : 'My #1 Pick'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={anyVoteBusy}
                    aria-busy={isBusy || undefined}
                    aria-pressed={myTier === 'would_join' || myTier === 'top_pick'}
                    onClick={() => handleToggleWouldJoin(entry.id)}
                    className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B7A5E] focus-visible:ring-offset-2 ${
                      myTier === 'would_join'
                        ? 'border-[#1B7A5E] bg-[#1B7A5E] text-white'
                        : myTier === 'top_pick'
                          ? 'border-[#1B7A5E]/50 bg-[#E3F0F0] text-[#11523E]'
                          : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>I&apos;d Join</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareClick(entry.id)}
                    aria-label={
                      copiedId === entry.id
                        ? `Copied vote link for ${story.shortTitle}`
                        : `Copy share and vote link for ${story.shortTitle}`
                    }
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4] text-[#1B576E] hover:bg-[#E3F0F0] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                  >
                    {copiedId === entry.id ? (
                      <Check className="h-4 w-4 text-[#1B7A5E]" aria-hidden="true" />
                    ) : (
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenPitch(entry.id)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-[11px] font-semibold text-[#1B576E] hover:text-[#09384E] underline decoration-[#C39F58] underline-offset-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] rounded"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isPitchOpen ? 'Close pitch note' : 'Add a 1-line pitch'}</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (entry.kind === 'curated' && entry.preset) {
                          onSelectPreset(entry.preset);
                        } else if (entry.kind === 'crew' && entry.saved) {
                          onSelectSavedScenario(entry.saved);
                        }
                        onInspectOnMap?.();
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#09384E] bg-[#09384E] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] hover:bg-[#1B576E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
                    >
                      <span>Inspect on Map</span>
                      <ArrowRight className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
                    </button>

                    <Link
                      href={`/join?voyage=${encodeURIComponent(entry.id)}`}
                      className="inline-flex min-h-[36px] items-center gap-1 text-[11px] font-bold text-[#09384E] hover:text-[#D84F29] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] rounded"
                    >
                      <Anchor className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                      <span>Claim Legs</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {isPitchOpen && (
                  <form
                    onSubmit={(e) =>
                      void handleSubmitPitch(
                        e,
                        entry.id,
                        myTier ?? 'would_join'
                      )
                    }
                    className="pt-2 border-t border-[#D4D7C5] space-y-2"
                  >
                    {!signedInDisplayName && (
                      <div>
                        <label
                          htmlFor={`pitch-name-${entry.id}`}
                          className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                        >
                          Your First Name (Optional)
                        </label>
                        <input
                          id={`pitch-name-${entry.id}`}
                          type="text"
                          maxLength={40}
                          value={pitchName}
                          onChange={(e) => setPitchName(e.target.value)}
                          placeholder="e.g., Sarah"
                          className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                        />
                      </div>
                    )}
                    <div>
                      <label
                        htmlFor={`pitch-note-${entry.id}`}
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                      >
                        Why pick this route?
                      </label>
                      <input
                        id={`pitch-note-${entry.id}`}
                        type="text"
                        maxLength={220}
                        value={pitchNote}
                        onChange={(e) => setPitchNote(e.target.value)}
                        placeholder="e.g., Warm Caribbean winter + zero freezing beat!"
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={anyVoteBusy}
                      aria-busy={isBusy || undefined}
                      className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full bg-[#09384E] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4] hover:bg-[#1B576E] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                    >
                      {isBusy ? 'Saving…' : 'Save Vote & Pitch'}
                    </button>
                  </form>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
