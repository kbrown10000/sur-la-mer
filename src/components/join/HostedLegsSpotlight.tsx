'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  Flag,
  Satellite,
  Copy,
  Check,
  ShoppingBag,
  ArrowDown,
  Users,
} from 'lucide-react';
import type { LegHostRecord } from '@/types/leg-hosts';
import { buildHostedLegShareMessage } from '@/data/leg-hosts';

interface HostedLegsSpotlightProps {
  hosts: LegHostRecord[];
  onOpenHostModal: (legNumber: number) => void;
  onJumpToLeg: (legNumber: number) => void;
}

export default function HostedLegsSpotlight({
  hosts,
  onOpenHostModal,
  onJumpToLeg,
}: HostedLegsSpotlightProps) {
  const [copiedBots, setCopiedBots] = useState(false);

  const botsLegHost =
    hosts.find((h) => h.theme === 'colleagues-bots') ??
    hosts.find((h) => h.legNumber === 10) ??
    null;

  const openLegsCount = Math.max(0, 11 - hosts.length);

  const firstOpenLeg = (() => {
    const taken = new Set(hosts.map((h) => h.legNumber));
    for (let n = 1; n <= 11; n++) {
      if (!taken.has(n)) return n;
    }
    return 1;
  })();

  const handleCopyBotsInvite = async () => {
    if (!botsLegHost) return;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    const text = buildHostedLegShareMessage(botsLegHost, origin);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBots(true);
      setTimeout(() => setCopiedBots(false), 2200);
    } catch {
      setCopiedBots(false);
    }
  };

  return (
    <section
      aria-labelledby="hosted-legs-spotlight-heading"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
    >
      {/* LEFT 6 COLS: Sponsor / Host a Leg Concept */}
      <div className="lg:col-span-6 rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-sm">
        <div className="space-y-3">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            HOSTED LEGS &middot; RALLY YOUR CIRCLE
          </p>
          <h2
            id="hosted-legs-spotlight-heading"
            className="font-serif font-bold text-2xl sm:text-3xl text-[#09384E] leading-tight"
          >
            Sponsor a Leg &mdash; Bring Your Crew Together
          </h2>
          <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">
            Big trips happen when one friend, family, or colleague raises their hand first.
            <strong> Anchor any open leg</strong> as a Family Week, Friends Reunion, or Colleague
            Sprint&mdash;we&apos;ll badge your leg on the board and hand you a one-tap invite text
            so the rest of your circle jumps on the exact same dates.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px] tabular-nums">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-1.5 font-bold text-[#09384E]">
              <Users className="h-3.5 w-3.5 text-[#1B576E]" />
              <span>{hosts.length} Hosted Legs Live</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8B484] bg-[#E3F0F0] px-3 py-1.5 font-bold text-[#09384E]">
              <Flag className="h-3.5 w-3.5 text-[#D84F29]" />
              <span>{openLegsCount} Legs Open to Sponsor</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-[#E5E7D8] pt-4">
          <button
            type="button"
            onClick={() => onOpenHostModal(firstOpenLeg)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm transition-colors hover:bg-[#BD3F1D]"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Sponsor / Host an Open Leg</span>
          </button>
          <span className="text-[11px] text-[#53717F]">
            Zero cost &mdash; just pick a leg &amp; spark the group chat.
          </span>
        </div>
      </div>

      {/* RIGHT 6 COLS: Flagship "Bots at Work" Colleague Leg Feature Card (Pelagic Navy) */}
      <div className="lg:col-span-6 rounded-2xl border border-[#1B576E] bg-[#09384E] p-5 sm:p-6 text-[#EDF1ED] flex flex-col justify-between gap-5 shadow-md">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              <Bot className="h-3.5 w-3.5" />
              <span>FLAGSHIP COLLEAGUE LEG &middot; LEG 10 (GIBRALTAR &rarr; MALLORCA)</span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#A5CED4]">
              <Satellite className="h-3 w-3 text-[#C39F58]" />
              <span>STARLINK MARITIME</span>
            </span>
          </div>

          <h3 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#FAFBF4] leading-none uppercase">
            BOTS AT WORK &middot; HUMANS ON WATCH
          </h3>

          <p className="text-xs sm:text-sm text-[#CBE3E6] leading-relaxed">
            {botsLegHost?.tagline ??
              'Our signature colleague & builder leg: autonomous AI agents push code over Starlink Maritime while we sail from Gibraltar to Ibiza and Palma de Mallorca—then hoist the Gin Pennant at 17:30.'}
          </p>

          <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-3 text-xs text-[#A5CED4] leading-relaxed">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58] block mb-1">
              DAILY OFFSHORE RHYTHM
            </span>
            {botsLegHost?.botsAtWorkSummary ??
              'Morning standups over Starlink Maritime (120+ Mbps), bots grinding PRs in the background, and Balearic cala swims every afternoon.'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-[#1B576E] pt-4">
          <button
            type="button"
            onClick={() => onJumpToLeg(botsLegHost?.legNumber ?? 10)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#C39F58] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#D6B778]"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>Jump to Leg {botsLegHost?.legNumber ?? 10}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyBotsInvite}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#1B576E] bg-[#062535] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors hover:border-[#C39F58]"
          >
            {copiedBots ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#C39F58]" />
                <span>Colleague Invite Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#C39F58]" />
                <span>Copy Colleague Invite</span>
              </>
            )}
          </button>

          <Link
            href="/store#outfitter-rack"
            className="inline-flex min-h-[40px] items-center gap-1.5 font-mono text-[11px] font-bold text-[#C39F58] underline decoration-[#C39F58] underline-offset-4 hover:text-[#FAFBF4] ml-auto"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Bots at Work Tee &rarr;</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
