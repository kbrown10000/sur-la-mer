'use client';

import React, { useMemo } from 'react';
import {
  Flame,
  Heart,
  Anchor,
  Compass,
  Package,
  Sparkles,
  Users,
} from 'lucide-react';
import type { PublicStoreReservation, StoreProduct } from '@/types/store';
import { CANONICAL_PORTS } from '@/data/ports';
import { formatSizeLabel } from '@/data/store-products';

interface CrewBatchBoardProps {
  products: StoreProduct[];
  itemVotes: Record<string, number>;
  itemReservations: Record<string, number>;
  recentReservations: PublicStoreReservation[];
  totalPiecesReserved: number;
  batchTargetPieces: number;
}

function getHandoffLabel(res: PublicStoreReservation): string {
  if (res.handoffMethod === 'santa_barbara') {
    return 'Santa Barbara Send-Off';
  }
  if (res.handoffMethod === 'milestone_port' && res.handoffPortSlug) {
    const port = CANONICAL_PORTS.find((p) => p.slug === res.handoffPortSlug);
    return port ? `Port Handoff: ${port.shortName}` : 'Milestone Port Handoff';
  }
  return 'Ship to Home';
}

export default function CrewBatchBoard({
  products,
  itemVotes,
  itemReservations,
  recentReservations,
  totalPiecesReserved,
  batchTargetPieces,
}: CrewBatchBoardProps) {
  const rankedDemand = useMemo(() => {
    return [...products]
      .map((product) => {
        const reserved = itemReservations[product.slug] ?? 0;
        const votes = itemVotes[product.slug] ?? 0;
        return {
          product,
          reserved,
          votes,
          score: reserved * 3 + votes,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [products, itemVotes, itemReservations]);

  const maxScore = Math.max(1, rankedDemand[0]?.score ?? 1);

  return (
    <section
      id="crew-batch-board"
      aria-labelledby="crew-batch-board-heading"
      className="space-y-8"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
            LIVE PRINT-RUN MANIFEST &middot; BATCH 01 DEMAND
          </p>
          <h2
            id="crew-batch-board-heading"
            className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl text-[#09384E] leading-tight"
          >
            What the Crew Is Claiming
          </h2>
          <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
            Every reservation and upvote updates the Batch 01 print sheet in real time so Jeff
            &amp; Kevin know exact sizes and quantities before firing up the screen press.
          </p>
        </div>

        <div className="rounded-xl border border-[#C8B484] bg-[#FAFBF4] px-4 py-3 font-mono text-xs tabular-nums">
          <span className="text-[#8C6B2C] font-bold uppercase tracking-[0.12em]">
            Batch 01 Status:{' '}
          </span>
          <span className="font-bold text-[#09384E]">
            {totalPiecesReserved} / {batchTargetPieces} Pieces Claimed
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 5 COLS: Ranked Print-Run Demand Leaderboard */}
        <div className="lg:col-span-5 rounded-2xl border border-[#1B576E] bg-[#09384E] p-6 text-[#EDF1ED] space-y-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#1B576E] pb-3.5">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
              <Flame className="h-4 w-4 text-[#D84F29]" />
              <span>TOP 6 BATCH 01 LEADERS</span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8FB3BF]">
              CLAIMS + VOTES
            </span>
          </div>

          <div className="space-y-4">
            {rankedDemand.map((entry, idx) => {
              const barWidth = Math.max(
                14,
                Math.round((entry.score / maxScore) * 100)
              );
              return (
                <div key={entry.product.slug} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-[#C39F58] tabular-nums">
                        0{idx + 1}
                      </span>
                      <span className="font-bold text-[#FAFBF4] truncate">
                        {entry.product.shortTitle}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 font-mono text-[11px] tabular-nums">
                      <span className="text-[#CBE3E6]">{entry.reserved} res.</span>
                      <span className="inline-flex items-center gap-1 text-[#C39F58]">
                        <Heart className="h-3 w-3 fill-current" />
                        {entry.votes}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#062535] border border-[#1B576E]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1B7A5E] to-[#C39F58]"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="border-t border-[#1B576E] pt-3.5 text-[11px] font-mono text-[#A5CED4] leading-relaxed">
            Items clearing 10+ combined claims &amp; votes lock into our first Santa Barbara
            screen-print &amp; embroidery order.
          </p>
        </div>

        {/* RIGHT 7 COLS: Live Public Crew Claims Feed (Strictly Zero PII) */}
        <div className="lg:col-span-7 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              <Users className="h-4 w-4 text-[#1B576E]" />
              <span>RECENT CREW RESERVATIONS ({recentReservations.length})</span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
              PUBLIC BOARD &bull; ZERO EMAILS SHOWN
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
            {recentReservations.map((res) => (
              <article
                key={res.id}
                className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 space-y-3 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[#09384E]">
                        {res.displayName}
                      </h3>
                      <span className="font-mono text-[10px] font-bold text-[#8C6B2C] tabular-nums">
                        {res.reservationCode}
                      </span>
                    </div>
                    <div className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1B576E]">
                      {res.handoffMethod === 'santa_barbara' && (
                        <Anchor className="h-3 w-3 text-[#C39F58]" />
                      )}
                      {res.handoffMethod === 'milestone_port' && (
                        <Compass className="h-3 w-3 text-[#C39F58]" />
                      )}
                      {res.handoffMethod === 'ship_home' && (
                        <Package className="h-3 w-3 text-[#C39F58]" />
                      )}
                      <span>{getHandoffLabel(res)}</span>
                    </div>
                  </div>

                  <span className="rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-1 font-mono text-[11px] font-bold text-[#09384E] tabular-nums">
                    {res.totalItems} piece{res.totalItems === 1 ? '' : 's'}
                  </span>
                </div>

                {res.crewNote && (
                  <p className="text-xs sm:text-sm italic text-[#2D4E5E] leading-relaxed">
                    &ldquo;{res.crewNote}&rdquo;
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {res.items.map((line, idx) => (
                    <span
                      key={`${res.id}-${line.itemSlug}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1 font-mono text-[10px] font-bold text-[#09384E]"
                    >
                      {line.customTee && (
                        <Sparkles className="h-3 w-3 text-[#D84F29]" />
                      )}
                      <span>
                        {line.quantity}&times; {line.itemName.replace(/"/g, '')} (
                        {formatSizeLabel(line.size)})
                      </span>
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
