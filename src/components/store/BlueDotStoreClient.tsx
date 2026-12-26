'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ShoppingBag, Anchor, Compass, Sun } from 'lucide-react';
import {
  BATCH_01_TARGET_PIECES,
  SEA_BAG_STORAGE_KEY,
  SEEDED_STORE_RESERVATIONS,
  SEEDED_STORE_VOTES,
  STORE_PRODUCTS,
  STORE_VOTED_SLUGS_KEY,
  STORE_VOTER_STORAGE_KEY,
  buildSeaBagLineId,
  calculateSeaBagTotals,
  hydrateSeaBag,
} from '@/data/store-products';
import type {
  CustomTeeConfig,
  PublicStoreReservation,
  SeaBagItem,
  StoreProduct,
  StoreSize,
  StoreStateResponse,
  StoreVoteResponse,
} from '@/types/store';
import FlagshipDropHero from '@/components/store/FlagshipDropHero';
import StoreCatalogGrid from '@/components/store/StoreCatalogGrid';
import CustomTeeStudio from '@/components/store/CustomTeeStudio';
import SeaBagDrawer from '@/components/store/SeaBagDrawer';
import CrewBatchBoard from '@/components/store/CrewBatchBoard';
import StoreCrewLookbook from '@/components/store/StoreCrewLookbook';

function computeInitialItemReservations(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const product of STORE_PRODUCTS) {
    counts[product.slug] = 0;
  }
  for (const res of SEEDED_STORE_RESERVATIONS) {
    for (const line of res.items) {
      if (typeof counts[line.itemSlug] === 'number') {
        counts[line.itemSlug] += line.quantity;
      }
    }
  }
  return counts;
}

function getOrCreateVoterKey(): string {
  if (typeof window === 'undefined') return 'crew-guest-ssr';
  try {
    const existing = window.localStorage.getItem(STORE_VOTER_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
      return existing;
    }
    const generated = `crew_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    window.localStorage.setItem(STORE_VOTER_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `crew_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export default function BlueDotStoreClient() {
  const flagshipTee = STORE_PRODUCTS[0];
  const strawHat = STORE_PRODUCTS[1];

  const [itemVotes, setItemVotes] = useState<Record<string, number>>(SEEDED_STORE_VOTES);
  const [itemReservations, setItemReservations] = useState<Record<string, number>>(
    computeInitialItemReservations
  );
  const [recentReservations, setRecentReservations] = useState<PublicStoreReservation[]>(
    SEEDED_STORE_RESERVATIONS
  );
  const [batchTargetPieces, setBatchTargetPieces] = useState(BATCH_01_TARGET_PIECES);
  const [totalPiecesReserved, setTotalPiecesReserved] = useState(() =>
    SEEDED_STORE_RESERVATIONS.reduce((sum, r) => sum + r.totalItems, 0)
  );
  const [totalVotes, setTotalVotes] = useState(() =>
    Object.values(SEEDED_STORE_VOTES).reduce((sum, n) => sum + n, 0)
  );

  const [seaBag, setSeaBag] = useState<SeaBagItem[]>([]);
  const [bagHydrated, setBagHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inspectedProduct, setInspectedProduct] = useState<StoreProduct | null>(null);
  const [votedSlugs, setVotedSlugs] = useState<Set<string>>(new Set());
  const [voterKey, setVoterKey] = useState<string>('crew-guest');
  const [toastText, setToastText] = useState<string | null>(null);

  const triggerToast = useCallback((message: string) => {
    setToastText(message);
  }, []);

  useEffect(() => {
    if (!toastText) return;
    const timer = setTimeout(() => setToastText(null), 2600);
    return () => clearTimeout(timer);
  }, [toastText]);

  // Hydrate Sea Bag & local vote state from localStorage safely
  useEffect(() => {
    setVoterKey(getOrCreateVoterKey());
    try {
      const savedBag = window.localStorage.getItem(SEA_BAG_STORAGE_KEY);
      setSeaBag(hydrateSeaBag(savedBag));

      const savedVotesRaw = window.localStorage.getItem(STORE_VOTED_SLUGS_KEY);
      if (savedVotesRaw) {
        const parsed = JSON.parse(savedVotesRaw);
        if (Array.isArray(parsed)) {
          setVotedSlugs(
            new Set(parsed.filter((s): s is string => typeof s === 'string'))
          );
        }
      }
    } catch {
      setSeaBag([]);
    } finally {
      setBagHydrated(true);
    }
  }, []);

  // Persist Sea Bag to localStorage after hydration
  useEffect(() => {
    if (!bagHydrated) return;
    try {
      window.localStorage.setItem(SEA_BAG_STORAGE_KEY, JSON.stringify(seaBag));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [seaBag, bagHydrated]);

  const refreshStoreState = useCallback(async () => {
    try {
      const res = await fetch('/api/store/state', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as StoreStateResponse;
      if (data.success) {
        setBatchTargetPieces(data.batchTargetPieces);
        setTotalPiecesReserved(data.totalPiecesReserved);
        setTotalVotes(data.totalVotes);
        setItemVotes(data.itemVotes);
        setItemReservations(data.itemReservations);
        setRecentReservations(data.recentReservations);
      }
    } catch {
      // Graceful offline fallback keeps seeded Batch 01 state visible
    }
  }, []);

  useEffect(() => {
    void refreshStoreState();
  }, [refreshStoreState]);

  const handleAddToSeaBag = useCallback(
    (
      product: StoreProduct,
      size: StoreSize,
      colorwayId: string,
      customTee?: CustomTeeConfig
    ) => {
      const lineId = buildSeaBagLineId(product.slug, size, colorwayId, customTee);
      setSeaBag((prev) => {
        const idx = prev.findIndex((item) => item.lineId === lineId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: Math.min(20, next[idx].quantity + 1),
          };
          return next;
        }
        return [
          ...prev,
          {
            lineId,
            itemSlug: product.slug,
            size,
            colorwayId,
            quantity: 1,
            ...(customTee ? { customTee } : {}),
          },
        ];
      });
      triggerToast(`Packed ${product.shortTitle} in your Sea Bag`);
    },
    [triggerToast]
  );

  const handleAddCustomTee = useCallback(
    (size: StoreSize, colorwayId: string, customTee: CustomTeeConfig) => {
      handleAddToSeaBag(flagshipTee, size, colorwayId, customTee);
      setDrawerOpen(true);
    },
    [flagshipTee, handleAddToSeaBag]
  );

  const handleUpdateQuantity = useCallback((lineId: string, delta: number) => {
    setSeaBag((prev) =>
      prev
        .map((item) =>
          item.lineId === lineId
            ? { ...item, quantity: Math.min(20, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const handleRemoveItem = useCallback((lineId: string) => {
    setSeaBag((prev) => prev.filter((item) => item.lineId !== lineId));
  }, []);

  const handleClearBag = useCallback(() => {
    setSeaBag([]);
  }, []);

  const handleToggleVote = useCallback(
    async (slug: string) => {
      const currentlyVoted = votedSlugs.has(slug);
      const action = currentlyVoted ? 'remove' : 'upvote';

      // Optimistic UI update
      setVotedSlugs((prev) => {
        const next = new Set(prev);
        if (action === 'upvote') next.add(slug);
        else next.delete(slug);
        try {
          window.localStorage.setItem(
            STORE_VOTED_SLUGS_KEY,
            JSON.stringify(Array.from(next))
          );
        } catch {
          // Ignore storage error
        }
        return next;
      });

      setItemVotes((prev) => ({
        ...prev,
        [slug]: Math.max(0, (prev[slug] ?? 0) + (action === 'upvote' ? 1 : -1)),
      }));
      setTotalVotes((prev) => Math.max(0, prev + (action === 'upvote' ? 1 : -1)));

      try {
        const res = await fetch('/api/store/votes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemSlug: slug, voterKey, action }),
        });
        if (res.ok) {
          const data = (await res.json()) as StoreVoteResponse;
          if (data.success && typeof data.voteCount === 'number') {
            setItemVotes((prev) => ({
              ...prev,
              [slug]: data.voteCount!,
            }));
          }
        }
      } catch {
        // Optimistic local state stays responsive even offline
      }
    },
    [votedSlugs, voterKey]
  );

  const handleOrderSuccess = useCallback(
    (reservation: PublicStoreReservation) => {
      setRecentReservations((prev) => [
        reservation,
        ...prev.filter((r) => r.id !== reservation.id),
      ]);
      setTotalPiecesReserved((prev) => prev + reservation.totalItems);
      setItemReservations((prev) => {
        const next = { ...prev };
        for (const line of reservation.items) {
          next[line.itemSlug] = (next[line.itemSlug] ?? 0) + line.quantity;
        }
        return next;
      });
      void refreshStoreState();
    },
    [refreshStoreState]
  );

  const { totalItems: seaBagCount, estimatedTotalUsd: seaBagEstimate } = useMemo(
    () => calculateSeaBagTotals(seaBag),
    [seaBag]
  );

  const topItemTitle = useMemo(() => {
    let best = STORE_PRODUCTS[0];
    let bestScore = -1;
    for (const p of STORE_PRODUCTS) {
      const score = (itemReservations[p.slug] ?? 0) * 3 + (itemVotes[p.slug] ?? 0);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best.shortTitle;
  }, [itemReservations, itemVotes]);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F2F4E7] text-[#09384E] pb-24">
      {/* Band 1: Sunlit Hydrographic Flagship Hero & Pelagic Batch 01 Telemetry */}
      <FlagshipDropHero
        flagshipTee={flagshipTee}
        strawHat={strawHat}
        totalPiecesReserved={totalPiecesReserved}
        batchTargetPieces={batchTargetPieces}
        totalVotes={totalVotes}
        topItemTitle={topItemTitle}
        flagshipVotes={itemVotes[flagshipTee.slug] ?? 0}
        flagshipReserved={itemReservations[flagshipTee.slug] ?? 0}
        isFlagshipVoted={votedSlugs.has(flagshipTee.slug)}
        seaBagCount={seaBagCount}
        onAddToSeaBag={handleAddToSeaBag}
        onToggleVote={handleToggleVote}
        onQuickInspect={setInspectedProduct}
        onOpenSeaBag={() => setDrawerOpen(true)}
      />

      {/* Band 2: Filterable 12-Piece Outfitter Rack */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14">
        <StoreCatalogGrid
          products={STORE_PRODUCTS}
          itemVotes={itemVotes}
          itemReservations={itemReservations}
          votedSlugs={votedSlugs}
          inspectedProduct={inspectedProduct}
          onInspectProduct={setInspectedProduct}
          onToggleVote={handleToggleVote}
          onAddToSeaBag={handleAddToSeaBag}
        />
      </div>

      {/* Band 3: Interactive Custom Crew Tee Studio (Seafoam Wash) */}
      <section className="mt-16 border-y border-[#D4D7C5] bg-[#E3F0F0] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <CustomTeeStudio
            flagshipTee={flagshipTee}
            onAddCustomTee={handleAddCustomTee}
          />
        </div>
      </section>

      {/* Band 4: Real Boat, Real Crew Lookbook (Vellum Band) */}
      <section className="border-b border-[#D4D7C5] bg-[#FAFBF4] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <StoreCrewLookbook />
        </div>
      </section>

      {/* Band 5: Live Batch 01 Crew Print-Run Tally & Claims Board */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14">
        <CrewBatchBoard
          products={STORE_PRODUCTS}
          itemVotes={itemVotes}
          itemReservations={itemReservations}
          recentReservations={recentReservations}
          totalPiecesReserved={totalPiecesReserved}
          batchTargetPieces={batchTargetPieces}
        />
      </div>

      {/* Band 5: Closing Invitation */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14">
        <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-8 sm:p-10 text-[#09384E] flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
              MOVE THE BLUE DOT &bull; LIVE YOUR BEST LIFE NOW
            </p>
            <h2 className="font-serif font-bold text-3xl sm:text-4xl text-[#09384E] leading-tight">
              Got the Straw Hat. Now Claim a Berth.
            </h2>
            <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
              The shirt looks good at home&mdash;it looks way better anchored in Zihuatanejo, the
              Exumas, or the Amalfi Coast. Step onto the ship&apos;s manifest or check out cockpit
              sundowner etiquette.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/join"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FAFBF4] transition-colors hover:bg-[#BD3F1D] shadow-sm"
            >
              <Anchor className="h-4 w-4" />
              <span>Claim a Berth</span>
            </Link>
            <Link
              href="/sundowners"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
            >
              <Sun className="h-4 w-4 text-[#8C6B2C]" />
              <span>Sundowners Guide</span>
            </Link>
            <Link
              href="/ports"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
            >
              <Compass className="h-4 w-4 text-[#1B576E]" />
              <span>12 Milestones</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Floating Sea Bag Quick-Open Pill */}
      <div
        className="fixed bottom-[72px] left-4 sm:bottom-4 z-40 flex flex-col items-start gap-2 print:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {toastText && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#C39F58] bg-[#09384E] px-4 py-2 font-mono text-xs font-bold text-[#FAFBF4] shadow-lg"
          >
            {toastText}
          </div>
        )}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label={`Open Sea Bag with ${seaBagCount} items`}
          className="inline-flex min-h-[48px] items-center gap-2.5 rounded-full border-2 border-[#C39F58] bg-[#09384E] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-xl transition-all hover:bg-[#D84F29] hover:border-[#FAFBF4] hover:-translate-y-0.5"
        >
          <ShoppingBag className="h-4 w-4 text-[#C39F58]" />
          <span>Sea Bag</span>
          <span className="rounded-full bg-[#D84F29] px-2 py-0.5 text-[11px] font-bold text-[#FAFBF4] tabular-nums">
            {seaBagCount}
          </span>
          {seaBagEstimate > 0 && (
            <span className="hidden sm:inline text-[#CBE3E6] tabular-nums">
              &bull; ~${seaBagEstimate}
            </span>
          )}
        </button>
      </div>

      {/* Sea Bag Reservation Slide-Over Drawer */}
      <SeaBagDrawer
        open={drawerOpen}
        items={seaBag}
        onClose={() => setDrawerOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearBag={handleClearBag}
        onOrderSuccess={handleOrderSuccess}
      />
    </div>
  );
}
