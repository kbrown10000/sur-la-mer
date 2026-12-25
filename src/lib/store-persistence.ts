import crypto from 'node:crypto';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import {
  BATCH_01_TARGET_PIECES,
  SEEDED_STORE_RESERVATIONS,
  SEEDED_STORE_VOTES,
  STORE_PRODUCTS,
  formatReservationCode,
  getProductColorway,
  getStoreProductBySlug,
} from '@/data/store-products';
import type {
  PublicReservationLine,
  PublicStoreReservation,
  StoreStateResponse,
} from '@/types/store';
import type { ValidatedStoreOrderSubmission } from '@/lib/store-schema';
import type { CanonicalPortSlug } from '@/types/ports';

interface PrivateStoreContact {
  reservationId: string;
  email: string;
  shippingNotes: string | null;
  createdAt: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __surLaMerStoreReservations: PublicStoreReservation[] | undefined;
  // eslint-disable-next-line no-var
  var __surLaMerStoreContacts: Map<string, PrivateStoreContact> | undefined;
  // eslint-disable-next-line no-var
  var __surLaMerStoreVotes: Map<string, Set<string>> | undefined;
}

function getFallbackReservations(): PublicStoreReservation[] {
  if (!globalThis.__surLaMerStoreReservations) {
    globalThis.__surLaMerStoreReservations = [];
  }
  return globalThis.__surLaMerStoreReservations;
}

function getFallbackContacts(): Map<string, PrivateStoreContact> {
  if (!globalThis.__surLaMerStoreContacts) {
    globalThis.__surLaMerStoreContacts = new Map<string, PrivateStoreContact>();
  }
  return globalThis.__surLaMerStoreContacts;
}

function getFallbackVotes(): Map<string, Set<string>> {
  if (!globalThis.__surLaMerStoreVotes) {
    globalThis.__surLaMerStoreVotes = new Map<string, Set<string>>();
  }
  return globalThis.__surLaMerStoreVotes;
}

export function resetFallbackStoreForTests(): void {
  globalThis.__surLaMerStoreReservations = [];
  globalThis.__surLaMerStoreContacts = new Map<string, PrivateStoreContact>();
  globalThis.__surLaMerStoreVotes = new Map<string, Set<string>>();
}

/**
 * Authoritatively builds reservation lines & totals from canonical catalog prices.
 * Never trusts client-submitted unit prices or totals.
 */
export function buildAuthoritativeOrderLines(
  inputItems: ValidatedStoreOrderSubmission['items']
): {
  lines: PublicReservationLine[];
  totalItems: number;
  estimatedTotalUsd: number;
} {
  const lines: PublicReservationLine[] = [];
  let totalItems = 0;
  let estimatedTotalUsd = 0;

  for (const item of inputItems) {
    const product = getStoreProductBySlug(item.itemSlug);
    if (!product) {
      throw new Error(`Unknown catalog item: ${item.itemSlug}`);
    }
    const colorway = getProductColorway(product, item.colorwayId);
    const quantity = Math.max(1, Math.min(20, Math.floor(item.quantity)));
    const unitPriceUsd = product.estimatedPriceUsd;

    lines.push({
      itemSlug: product.slug,
      itemName: product.name,
      size: item.size,
      colorwayId: colorway.id,
      colorwayName: colorway.name,
      quantity,
      unitPriceUsd,
      ...(item.customTee ? { customTee: item.customTee } : {}),
    });

    totalItems += quantity;
    estimatedTotalUsd += unitPriceUsd * quantity;
  }

  return { lines, totalItems, estimatedTotalUsd };
}

function aggregateState(
  liveReservations: PublicStoreReservation[],
  extraVoteCounts: Record<string, number>,
  source: 'supabase' | 'fallback'
): StoreStateResponse {
  // Merge live reservations with seeded Batch 01 entries (deduplicated by ID, newest first)
  const mergedMap = new Map<string, PublicStoreReservation>();
  for (const r of liveReservations) {
    mergedMap.set(r.id, r);
  }
  for (const seeded of SEEDED_STORE_RESERVATIONS) {
    if (!mergedMap.has(seeded.id)) {
      mergedMap.set(seeded.id, seeded);
    }
  }

  const allReservations = Array.from(mergedMap.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );

  const itemReservations: Record<string, number> = {};
  const itemVotes: Record<string, number> = {};

  for (const product of STORE_PRODUCTS) {
    itemReservations[product.slug] = 0;
    itemVotes[product.slug] =
      (SEEDED_STORE_VOTES[product.slug] ?? 0) + (extraVoteCounts[product.slug] ?? 0);
  }

  let totalPiecesReserved = 0;
  for (const res of allReservations) {
    for (const line of res.items) {
      if (typeof itemReservations[line.itemSlug] === 'number') {
        itemReservations[line.itemSlug] += line.quantity;
      }
      totalPiecesReserved += line.quantity;
    }
  }

  const totalVotes = Object.values(itemVotes).reduce((sum, count) => sum + count, 0);

  return {
    success: true,
    batchTargetPieces: BATCH_01_TARGET_PIECES,
    totalPiecesReserved,
    totalVotes,
    itemVotes,
    itemReservations,
    recentReservations: allReservations.slice(0, 24),
    source,
  };
}

export async function getStoreState(): Promise<StoreStateResponse> {
  const supabase = getSupabaseServerClient();

  if (supabase) {
    try {
      const [{ data: resRows, error: resError }, { data: voteRows, error: voteError }] =
        await Promise.all([
          supabase
            .from('store_reservations')
            .select(
              'id, reservation_code, display_name, handoff_method, handoff_port_slug, crew_note, items_json, total_items, estimated_total_usd, created_at'
            )
            .order('created_at', { ascending: false })
            .limit(50),
          supabase.from('store_item_votes').select('item_slug'),
        ]);

      if (!resError && !voteError && Array.isArray(resRows) && Array.isArray(voteRows)) {
        const liveReservations: PublicStoreReservation[] = resRows.map((row) => ({
          id: String(row.id),
          reservationCode: String(row.reservation_code),
          displayName: String(row.display_name),
          handoffMethod: row.handoff_method as PublicStoreReservation['handoffMethod'],
          handoffPortSlug: (row.handoff_port_slug as CanonicalPortSlug | null) ?? null,
          crewNote: row.crew_note ? String(row.crew_note) : null,
          items: Array.isArray(row.items_json)
            ? (row.items_json as PublicReservationLine[])
            : [],
          totalItems: Number(row.total_items) || 0,
          estimatedTotalUsd: Number(row.estimated_total_usd) || 0,
          createdAt: String(row.created_at),
        }));

        const extraVotes: Record<string, number> = {};
        for (const v of voteRows) {
          const slug = String(v.item_slug);
          extraVotes[slug] = (extraVotes[slug] ?? 0) + 1;
        }

        return aggregateState(liveReservations, extraVotes, 'supabase');
      }
    } catch (error) {
      console.warn('Supabase store state query failed, using fallback store:', error);
    }
  }

  const fallbackVoteCounts: Record<string, number> = {};
  for (const [slug, voters] of getFallbackVotes().entries()) {
    fallbackVoteCounts[slug] = voters.size;
  }

  return aggregateState(getFallbackReservations(), fallbackVoteCounts, 'fallback');
}

export async function createStoreReservation(
  input: ValidatedStoreOrderSubmission
): Promise<{ reservation: PublicStoreReservation; source: 'supabase' | 'fallback' }> {
  const { lines, totalItems, estimatedTotalUsd } = buildAuthoritativeOrderLines(input.items);
  const handoffPortSlug: CanonicalPortSlug | null =
    input.handoffMethod === 'santa_barbara'
      ? 'santa-barbara'
      : input.handoffMethod === 'milestone_port'
        ? (input.handoffPortSlug ?? null)
        : null;

  const reservationCode = formatReservationCode();
  const createdAt = new Date().toISOString();

  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const { data: resData, error: resError } = await supabase
        .from('store_reservations')
        .insert({
          reservation_code: reservationCode,
          display_name: input.displayName,
          handoff_method: input.handoffMethod,
          handoff_port_slug: handoffPortSlug,
          crew_note: input.crewNote || null,
          items_json: lines,
          total_items: totalItems,
          estimated_total_usd: estimatedTotalUsd,
        })
        .select(
          'id, reservation_code, display_name, handoff_method, handoff_port_slug, crew_note, items_json, total_items, estimated_total_usd, created_at'
        )
        .single();

      if (!resError && resData) {
        // Strict PII isolation: email & shipping notes go exclusively to private table
        const { error: contactError } = await supabase
          .from('store_reservation_contacts')
          .insert({
            reservation_id: resData.id,
            email: input.email,
            shipping_notes: input.shippingNotes || null,
          });

        if (contactError) {
          console.error('Supabase store_reservation_contacts insert warning:', contactError);
        }

        const reservation: PublicStoreReservation = {
          id: String(resData.id),
          reservationCode: String(resData.reservation_code),
          displayName: String(resData.display_name),
          handoffMethod: resData.handoff_method as PublicStoreReservation['handoffMethod'],
          handoffPortSlug: (resData.handoff_port_slug as CanonicalPortSlug | null) ?? null,
          crewNote: resData.crew_note ? String(resData.crew_note) : null,
          items: Array.isArray(resData.items_json)
            ? (resData.items_json as PublicReservationLine[])
            : lines,
          totalItems: Number(resData.total_items) || totalItems,
          estimatedTotalUsd: Number(resData.estimated_total_usd) || estimatedTotalUsd,
          createdAt: String(resData.created_at),
        };

        return { reservation, source: 'supabase' };
      }
    } catch (error) {
      console.warn('Supabase store reservation insert failed, falling back to memory:', error);
    }
  }

  // Fallback in-memory storage (strictly splits public reservation from private contact map)
  const id = `local-res-${crypto.randomUUID()}`;
  const reservation: PublicStoreReservation = {
    id,
    reservationCode,
    displayName: input.displayName,
    handoffMethod: input.handoffMethod,
    handoffPortSlug,
    crewNote: input.crewNote || null,
    items: lines,
    totalItems,
    estimatedTotalUsd,
    createdAt,
  };

  getFallbackReservations().unshift(reservation);
  getFallbackContacts().set(id, {
    reservationId: id,
    email: input.email,
    shippingNotes: input.shippingNotes || null,
    createdAt,
  });

  return { reservation, source: 'fallback' };
}

export async function toggleStoreItemVote(
  itemSlug: string,
  voterKey: string,
  action: 'upvote' | 'remove'
): Promise<{ voteCount: number; voted: boolean; source: 'supabase' | 'fallback' }> {
  const baseSeed = SEEDED_STORE_VOTES[itemSlug] ?? 0;
  const supabase = getSupabaseServerClient();

  if (supabase) {
    try {
      if (action === 'upvote') {
        const { error: upsertErr } = await supabase
          .from('store_item_votes')
          .upsert(
            { item_slug: itemSlug, voter_key: voterKey },
            { onConflict: 'item_slug,voter_key', ignoreDuplicates: true }
          );
        if (upsertErr) throw upsertErr;
      } else {
        const { error: delErr } = await supabase
          .from('store_item_votes')
          .delete()
          .eq('item_slug', itemSlug)
          .eq('voter_key', voterKey);
        if (delErr) throw delErr;
      }

      const { count, error: countErr } = await supabase
        .from('store_item_votes')
        .select('id', { count: 'exact', head: true })
        .eq('item_slug', itemSlug);

      if (!countErr && typeof count === 'number') {
        return {
          voteCount: baseSeed + count,
          voted: action === 'upvote',
          source: 'supabase',
        };
      }
    } catch (error) {
      console.warn('Supabase store vote failed, falling back to memory:', error);
    }
  }

  const votesMap = getFallbackVotes();
  if (!votesMap.has(itemSlug)) {
    votesMap.set(itemSlug, new Set<string>());
  }
  const voterSet = votesMap.get(itemSlug)!;

  if (action === 'upvote') {
    voterSet.add(voterKey);
  } else {
    voterSet.delete(voterKey);
  }

  return {
    voteCount: baseSeed + voterSet.size,
    voted: action === 'upvote',
    source: 'fallback',
  };
}
