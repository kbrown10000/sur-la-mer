'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  Check,
  Compass,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { getAlternateRouteStory } from '@/data/network/alternate-route-stories';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import { getOrCreateVoyageVoterKey } from '@/lib/voyage-voter';
import type { SavedScenarioSummary } from '@/components/voyages/VoyageModelerClient';
import type {
  RouteVoteTier,
  VoyageRouteTally,
  VoyageVotesResponse,
} from '@/types/routing';

const FEATURED_HOME_VOYAGE_IDS = [
  'sb-to-amalfi-2027',
  'sb-to-lake-america-seaway',
  'fl-to-toronto-seaway',
  'gibraltar-to-toronto-trades',
];

export default function AlternateRoutesShowcase() {
  const [voterKey, setVoterKey] = useState<string>('');
  const [tallies, setTallies] = useState<Record<string, VoyageRouteTally>>({});
  const [myVotes, setMyVotes] = useState<Record<string, RouteVoteTier>>({});
  const [totalUniqueBackers, setTotalUniqueBackers] = useState<number>(0);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenarioSummary[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const featuredCards = useMemo(() => {
    return FEATURED_HOME_VOYAGE_IDS.flatMap((id) => {
      const preset = CURATED_VOYAGE_PRESETS.find((p) => p.id === id);
      if (!preset) return [];
      const timeline = computeVoyageTimeline(
        preset,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        preset.defaultStartDateIso
      );
      const story = getAlternateRouteStory(preset, 'dual');
      return [{ preset, timeline, story }];
    });
  }, []);

  useEffect(() => {
    const key = getOrCreateVoyageVoterKey();
    setVoterKey(key);

    const controller = new AbortController();
    Promise.all([
      fetch(`/api/voyages/votes?voterKey=${encodeURIComponent(key)}`, {
        signal: controller.signal,
        cache: 'no-store',
      })
        .then((r) => (r.ok ? (r.json() as Promise<VoyageVotesResponse>) : null))
        .catch(() => null),
      fetch('/api/voyages/scenarios', {
        signal: controller.signal,
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([votesData, scenariosData]) => {
      if (controller.signal.aborted) return;
      if (votesData?.success) {
        setTallies(votesData.tallies ?? {});
        setMyVotes(votesData.myVotes ?? {});
        setTotalUniqueBackers(votesData.totalUniqueBackers ?? 0);
      }
      if (Array.isArray(scenariosData?.scenarios)) {
        setSavedScenarios(scenariosData.scenarios);
      }
    });

    return () => controller.abort();
  }, []);

  const handleVote = useCallback(
    async (voyageId: string, tier: RouteVoteTier) => {
      const effectiveKey = voterKey || getOrCreateVoyageVoterKey();
      if (!voterKey) setVoterKey(effectiveKey);
      const current = myVotes[voyageId];
      const action: 'set' | 'remove' = current === tier ? 'remove' : 'set';

      setBusyId(voyageId);
      setStatusMessage(null);
      try {
        const res = await fetch('/api/voyages/votes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            voyageId,
            action,
            ...(action === 'set' ? { preferenceTier: tier } : {}),
            voterKey: effectiveKey,
          }),
        });
        const data = (await res.json()) as VoyageVotesResponse;
        if (!res.ok || !data.success) {
          setStatusMessage({
            type: 'error',
            text: data.message || 'Could not record your vote right now.',
          });
          return;
        }
        setTallies(data.tallies ?? {});
        setMyVotes(data.myVotes ?? {});
        setTotalUniqueBackers(data.totalUniqueBackers ?? 0);
        setStatusMessage({
          type: 'success',
          text:
            action === 'remove'
              ? 'Removed your vote from that route.'
              : tier === 'top_pick'
                ? 'Saved as your #1 Pick! Vote on any others you would join.'
                : 'Added your "I\'d Join" vote to the expedition ballot.',
        });
      } catch {
        setStatusMessage({
          type: 'error',
          text: 'Network error recording your vote. Please try again.',
        });
      } finally {
        setBusyId(null);
      }
    },
    [voterKey, myVotes]
  );

  return (
    <section
      aria-label="Alternate routes and live crew ballot"
      className="bg-[#FAFBF4] border-b border-[#D4D7C5]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#D4D7C5] pb-5">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              EXPEDITION BALLOT &bull; HELP SHAPE THE VOYAGE
            </p>
            <h2 className="font-serif font-bold text-3xl sm:text-4xl tracking-tight text-[#09384E] leading-tight">
              Italy Is the Flagship &mdash; Explore &amp; Vote on Alternate Routes
            </h2>
            <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
              Santa Barbara to the Amalfi Coast is our baseline plan, and we&apos;re also modeling Lake Ontario (NOAA: Lake America), Florida to Toronto, and a trade-wind return from Gibraltar. Cast a one-tap vote for your favorite or claim legs directly.
            </p>
          </div>

          <div className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2 font-mono text-[11px] text-[#09384E] tabular-nums self-start lg:self-auto">
            <Users className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
            <span>
              <strong>{totalUniqueBackers}</strong>{' '}
              {totalUniqueBackers === 1 ? 'voter' : 'voters'} weighing in
            </span>
          </div>
        </div>

        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              statusMessage.type === 'error'
                ? 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#9B2F12]'
                : 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#11523E]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* 4-Card Curated Showcase Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {featuredCards.map(({ preset, timeline, story }) => {
            const tally = tallies[preset.id];
            const myTier = myVotes[preset.id];
            const isBusy = busyId === preset.id;

            return (
              <article
                key={preset.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7]/50 transition-colors hover:border-[#B08B4B]"
              >
                <div>
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#062535] border-b border-[#D4D7C5]">
                    <img
                      src={story.heroImage}
                      alt={story.heroImageAlt}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#062535]/85 via-[#062535]/30 to-transparent" />
                    <div className="absolute top-2.5 left-2.5">
                      <span className="rounded-md border border-[#FAFBF4]/30 bg-[#062535]/75 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-[#C39F58]">
                        {story.badgeLabel}
                      </span>
                    </div>
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 font-mono text-[10px] font-bold text-[#FAFBF4] tabular-nums">
                      <span>{timeline.totalDistanceNM.toLocaleString()} NM</span>
                      <span className="text-[#CBE3E6] truncate">{story.seasonSummary}</span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <h3 className="font-serif font-bold text-lg text-[#09384E] leading-snug">
                      {story.shortTitle}
                    </h3>
                    <p className="text-xs text-[#2D4E5E] leading-relaxed line-clamp-3">
                      {story.whyChoose}
                    </p>

                    <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-1.5 text-center font-mono tabular-nums">
                      <div>
                        <div className="text-xs font-bold text-[#09384E]">
                          {tally?.topPickCount ?? 0}
                        </div>
                        <div className="text-[9px] uppercase text-[#53717F]">#1</div>
                      </div>
                      <div className="border-x border-[#D4D7C5]">
                        <div className="text-xs font-bold text-[#1B7A5E]">
                          {tally?.wouldJoinCount ?? 0}
                        </div>
                        <div className="text-[9px] uppercase text-[#53717F]">Join</div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#1B576E]">
                          {tally?.legSignupCrewCount ?? 0}
                        </div>
                        <div className="text-[9px] uppercase text-[#53717F]">Legs</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-pressed={myTier === 'top_pick'}
                      onClick={() => void handleVote(preset.id, 'top_pick')}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full border px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.04em] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] ${
                        myTier === 'top_pick'
                          ? 'border-[#D84F29] bg-[#D84F29] text-white'
                          : 'border-[#B08B4B] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      <Star className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{myTier === 'top_pick' ? '#1 Pick' : 'My #1 Pick'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      aria-pressed={myTier === 'would_join' || myTier === 'top_pick'}
                      onClick={() => void handleVote(preset.id, 'would_join')}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full border px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.04em] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B7A5E] ${
                        myTier === 'would_join'
                          ? 'border-[#1B7A5E] bg-[#1B7A5E] text-white'
                          : myTier === 'top_pick'
                            ? 'border-[#1B7A5E]/50 bg-[#E3F0F0] text-[#11523E]'
                            : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>I&apos;d Join</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-1 text-[11px] font-bold">
                    <Link
                      href={`/voyages?scenario=${encodeURIComponent(preset.id)}`}
                      className="inline-flex items-center gap-1 text-[#1B576E] hover:text-[#09384E] underline decoration-[#C39F58] underline-offset-4"
                    >
                      <Compass className="h-3 w-3" aria-hidden="true" />
                      <span>Inspect Chart</span>
                    </Link>
                    <Link
                      href={`/join?voyage=${encodeURIComponent(preset.id)}`}
                      className="inline-flex items-center gap-1 text-[#09384E] hover:text-[#D84F29]"
                    >
                      <span>Claim Legs</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Optional Crew-Pitched Proposals Teaser Strip */}
        {savedScenarios.length > 0 && (
          <div className="rounded-2xl border border-[#C39F58] bg-[#F2F4E7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#2D4E5E]">
              <Sparkles className="h-4 w-4 text-[#8C6B2C] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                <strong className="text-[#09384E]">
                  {savedScenarios.length} custom crew-pitched{' '}
                  {savedScenarios.length === 1 ? 'route' : 'routes'}
                </strong>{' '}
                live on the ballot &mdash; latest: <em>{savedScenarios[0].title}</em> by @{savedScenarios[0].authorHandle}.
              </span>
            </div>
            <Link
              href="/voyages#route-ballot"
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] hover:text-[#D84F29] underline decoration-[#C39F58] underline-offset-4"
            >
              <span>Vote on Crew Proposals</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Bottom CTA Row */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href="/voyages"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#BD3F1D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Open Full Route Ballot &amp; Build Your Own Route</span>
          </Link>
          <Link
            href="/join"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
          >
            <Anchor className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
            <span>Claim a Berth on Any Route</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
