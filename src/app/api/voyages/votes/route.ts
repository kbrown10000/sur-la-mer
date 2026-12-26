import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { SEEDED_LEG_HOSTS } from '@/data/leg-hosts';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import {
  getCrewFromRequest,
  isSkipperHandle,
  pickAvatarColor,
} from '@/lib/crew-auth';
import { getFallbackHostedLegCountsByVoyage } from '@/lib/leg-hosts-store';
import {
  findFallbackCrewById,
  getFallbackAnchorageNoteCountsByVoyage,
  getFallbackLegSignupCountsByVoyage,
  isRecognizedVoyageId,
  isReservedObjectKey,
  listFallbackVoyageRouteVotes,
  parseVoyageIdParam,
  removeFallbackVoyageRouteVote,
  upsertFallbackVoyageRouteVote,
} from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import type {
  RouteEndorsementRecord,
  RouteVoteTier,
  VoyageRouteTally,
  VoyageVotesResponse,
} from '@/types/routing';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const ANON_VOTER_KEY_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;
const VOYAGE_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,119}$/i;
const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

interface RawVoteRow {
  id: string;
  voyageId: string;
  voterKey: string;
  crewId: string | null;
  voterName: string | null;
  preferenceTier: RouteVoteTier;
  pitchNote: string | null;
  updatedAt: string;
}

interface SafeCrewMeta {
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
}

const VotePayloadSchema = z.object({
  voyageId: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .refine(
      (id) => !isReservedObjectKey(id) && VOYAGE_ID_REGEX.test(id),
      { message: 'Invalid voyageId.' }
    ),
  action: z.enum(['set', 'remove']),
  preferenceTier: z.enum(['top_pick', 'would_join']).optional(),
  voterKey: z.string().trim().max(80).optional(),
  voterName: z.string().trim().max(40).nullable().optional(),
  pitchNote: z.string().trim().max(220).nullable().optional(),
});

function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  return (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1';
}

function isValidAnonKey(raw: string | null | undefined): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('crew:')) return false;
  return ANON_VOTER_KEY_REGEX.test(trimmed);
}

async function parseSafeJsonBody(
  req: NextRequest
): Promise<{ ok: true; data: unknown } | { ok: false; message: string }> {
  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, message: 'Invalid JSON request payload.' };
  }

  let forbiddenKeyFound = false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        forbiddenKeyFound = true;
      }
      return value;
    });
  } catch {
    return { ok: false, message: 'Invalid JSON request payload.' };
  }

  if (forbiddenKeyFound) {
    return { ok: false, message: 'Forbidden object key in JSON payload.' };
  }

  const stack: unknown[] = [parsed];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object') {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
    } else {
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (FORBIDDEN_JSON_KEYS.has(key)) {
          return { ok: false, message: 'Forbidden object key in JSON payload.' };
        }
        stack.push((current as Record<string, unknown>)[key]);
      }
    }
  }

  return { ok: true, data: parsed };
}

function createEmptyTally(voyageId: string): VoyageRouteTally {
  return {
    voyageId,
    topPickCount: 0,
    wouldJoinCount: 0,
    totalBackers: 0,
    legSignupCrewCount: 0,
    legSignupBerths: 0,
    hostedLegCount: 0,
    anchorageNoteCount: 0,
    recentEndorsements: [],
  };
}

async function buildVotesSummaryResponse(
  effectiveVoterKey: string | null,
  supabase: SupabaseClient | null
): Promise<VoyageVotesResponse> {
  let votes: RawVoteRow[] = [];
  const crewMap = new Map<string, SafeCrewMeta>();
  let legCounts: Record<string, { crewCount: number; berths: number }> = Object.create(null);
  let hostedLegCounts: Record<string, number> = Object.create(null);
  let anchorageNoteCounts: Record<string, number> = Object.create(null);

  if (supabase) {
    const safeSelect = async (
      table: string,
      cols: string
    ): Promise<{ data: Array<Record<string, unknown>> | null; error: unknown }> => {
      try {
        const tbl = supabase.from(table);
        if (!tbl || typeof tbl.select !== 'function') {
          return { data: null, error: null };
        }
        const res = await tbl.select(cols);
        return {
          data: Array.isArray(res.data)
            ? (res.data as unknown as Array<Record<string, unknown>>)
            : null,
          error: res.error ?? null,
        };
      } catch {
        return { data: null, error: null };
      }
    };

    const [voteRes, regRes, hostRes, noteRes] = await Promise.all([
      supabase
        .from('voyage_route_votes')
        .select(
          'id, voyage_id, voter_key, crew_id, voter_name, preference_tier, pitch_note, updated_at'
        )
        .order('updated_at', { ascending: false }),
      supabase
        .from('leg_registrations')
        .select('voyage_id, crew_id, party_size'),
      safeSelect('leg_hosts', 'voyage_id, leg_number'),
      safeSelect('anchorage_notes', 'voyage_id'),
    ]);

    if (voteRes.error) {
      console.error('Supabase voyage_route_votes GET error:', voteRes.error);
      return {
        success: false,
        message: 'Could not load route votes right now.',
      };
    }

    votes = (voteRes.data || []).map((row) => ({
      id: row.id as string,
      voyageId: row.voyage_id as string,
      voterKey: row.voter_key as string,
      crewId: (row.crew_id as string | null) ?? null,
      voterName: (row.voter_name as string | null) ?? null,
      preferenceTier:
        row.preference_tier === 'top_pick' ? 'top_pick' : 'would_join',
      pitchNote: (row.pitch_note as string | null) ?? null,
      updatedAt: row.updated_at as string,
    }));

    const crewIds = Array.from(
      new Set(votes.map((v) => v.crewId).filter((id): id is string => Boolean(id)))
    );
    if (crewIds.length > 0) {
      const { data: crewRows } = await supabase
        .from('crew_accounts')
        .select('id, handle, display_name, is_skipper, avatar_color')
        .in('id', crewIds);

      for (const c of crewRows || []) {
        crewMap.set(c.id as string, {
          handle: c.handle as string,
          displayName: c.display_name as string,
          isSkipper: Boolean(c.is_skipper) || isSkipperHandle(c.handle as string),
          avatarColor: (c.avatar_color as string) || pickAvatarColor(c.handle as string),
        });
      }
    }

    if (!regRes.error && Array.isArray(regRes.data)) {
      const crewSets = new Map<string, Set<string>>();
      const berthSums = new Map<string, number>();
      for (const row of regRes.data) {
        const vId =
          typeof row.voyage_id === 'string' && row.voyage_id.trim().length > 0
            ? row.voyage_id.trim()
            : 'sb-to-amalfi-2027';
        let set = crewSets.get(vId);
        if (!set) {
          set = new Set<string>();
          crewSets.set(vId, set);
        }
        if (typeof row.crew_id === 'string') {
          set.add(row.crew_id);
        }
        const partySize = Number(row.party_size) || 1;
        berthSums.set(vId, (berthSums.get(vId) ?? 0) + partySize);
      }
      for (const [vId, set] of crewSets.entries()) {
        if (isReservedObjectKey(vId) || parseVoyageIdParam(vId) === 'invalid') {
          continue;
        }
        legCounts[vId] = {
          crewCount: set.size,
          berths: berthSums.get(vId) ?? 0,
        };
      }
    }

    // Aggregate hosted legs merged with seeded flagship hosts (deduped by voyage_id:leg_number)
    const hostedByVoyage = new Map<string, Set<number>>();
    for (const seeded of SEEDED_LEG_HOSTS) {
      const vId = seeded.voyageId || FLAGSHIP_VOYAGE_ID;
      let legs = hostedByVoyage.get(vId);
      if (!legs) {
        legs = new Set<number>();
        hostedByVoyage.set(vId, legs);
      }
      legs.add(seeded.legNumber);
    }
    if (!hostRes.error && Array.isArray(hostRes.data)) {
      for (const row of hostRes.data) {
        const vId =
          typeof row.voyage_id === 'string' && row.voyage_id.trim().length > 0
            ? row.voyage_id.trim()
            : FLAGSHIP_VOYAGE_ID;
        if (isReservedObjectKey(vId) || parseVoyageIdParam(vId) === 'invalid') {
          continue;
        }
        const legNum = Number(row.leg_number);
        if (!Number.isInteger(legNum) || legNum < 1) continue;
        let legs = hostedByVoyage.get(vId);
        if (!legs) {
          legs = new Set<number>();
          hostedByVoyage.set(vId, legs);
        }
        legs.add(legNum);
      }
    }
    for (const [vId, legs] of hostedByVoyage.entries()) {
      if (isReservedObjectKey(vId) || parseVoyageIdParam(vId) === 'invalid') {
        continue;
      }
      hostedLegCounts[vId] = legs.size;
    }

    if (!noteRes.error && Array.isArray(noteRes.data)) {
      for (const row of noteRes.data) {
        const vId =
          typeof row.voyage_id === 'string' && row.voyage_id.trim().length > 0
            ? row.voyage_id.trim()
            : FLAGSHIP_VOYAGE_ID;
        if (isReservedObjectKey(vId) || parseVoyageIdParam(vId) === 'invalid') {
          continue;
        }
        anchorageNoteCounts[vId] = (anchorageNoteCounts[vId] ?? 0) + 1;
      }
    }
  } else {
    votes = listFallbackVoyageRouteVotes();
    for (const v of votes) {
      if (v.crewId && !crewMap.has(v.crewId)) {
        const acc = findFallbackCrewById(v.crewId);
        if (acc) {
          crewMap.set(v.crewId, {
            handle: acc.handle,
            displayName: acc.displayName,
            isSkipper: acc.isSkipper || isSkipperHandle(acc.handle),
            avatarColor: acc.avatarColor,
          });
        }
      }
    }
    legCounts = getFallbackLegSignupCountsByVoyage();
    hostedLegCounts = getFallbackHostedLegCountsByVoyage();
    anchorageNoteCounts = getFallbackAnchorageNoteCountsByVoyage();
  }

  const tallies: Record<string, VoyageRouteTally> = Object.create(null);
  for (const preset of CURATED_VOYAGE_PRESETS) {
    tallies[preset.id] = createEmptyTally(preset.id);
  }

  const ensureTally = (voyageId: string): VoyageRouteTally | null => {
    if (
      isReservedObjectKey(voyageId) ||
      parseVoyageIdParam(voyageId) === 'invalid'
    ) {
      return null;
    }
    if (!Object.prototype.hasOwnProperty.call(tallies, voyageId)) {
      tallies[voyageId] = createEmptyTally(voyageId);
    }
    return tallies[voyageId];
  };

  for (const [voyageId, counts] of Object.entries(legCounts)) {
    const tally = ensureTally(voyageId);
    if (!tally) continue;
    tally.legSignupCrewCount = counts.crewCount;
    tally.legSignupBerths = counts.berths;
  }

  for (const [voyageId, count] of Object.entries(hostedLegCounts)) {
    const tally = ensureTally(voyageId);
    if (!tally) continue;
    tally.hostedLegCount = count;
  }

  for (const [voyageId, count] of Object.entries(anchorageNoteCounts)) {
    const tally = ensureTally(voyageId);
    if (!tally) continue;
    tally.anchorageNoteCount = count;
  }

  const myVotes: Record<string, RouteVoteTier> = Object.create(null);
  const uniqueBackers = new Set<string>();
  let totalTopPicks = 0;

  // Votes arrive sorted newest-first; ensure deterministic order
  const sortedVotes = [...votes].sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
  );

  for (const vote of sortedVotes) {
    const tally = ensureTally(vote.voyageId);
    if (!tally) continue;
    uniqueBackers.add(vote.voterKey);
    tally.totalBackers += 1;

    if (vote.preferenceTier === 'top_pick') {
      tally.topPickCount += 1;
      totalTopPicks += 1;
    } else {
      tally.wouldJoinCount += 1;
    }

    if (effectiveVoterKey && vote.voterKey === effectiveVoterKey) {
      myVotes[vote.voyageId] = vote.preferenceTier;
    }

    if (tally.recentEndorsements.length < 8) {
      const crewMeta = vote.crewId ? crewMap.get(vote.crewId) : undefined;
      const cleanName =
        crewMeta?.displayName || vote.voterName?.trim() || 'Crew Friend';
      const endorsement: RouteEndorsementRecord = {
        id: vote.id,
        voyageId: vote.voyageId,
        displayName: cleanName,
        ...(crewMeta
          ? {
              handle: crewMeta.handle,
              avatarColor: crewMeta.avatarColor,
              isSkipper: crewMeta.isSkipper,
            }
          : {}),
        preferenceTier: vote.preferenceTier,
        pitchNote: vote.pitchNote?.trim() || '',
        updatedAt: vote.updatedAt,
      };
      tally.recentEndorsements.push(endorsement);
    }
  }

  return {
    success: true,
    tallies,
    myVotes,
    totalUniqueBackers: uniqueBackers.size,
    totalTopPicks,
    fallback: !supabase,
  };
}

export async function GET(
  req: NextRequest
): Promise<NextResponse<VoyageVotesResponse>> {
  try {
    const caller = await getCrewFromRequest(req);
    const rawVoterKey = req.nextUrl.searchParams.get('voterKey');
    const effectiveVoterKey = caller
      ? `crew:${caller.id}`
      : isValidAnonKey(rawVoterKey)
        ? rawVoterKey.trim()
        : null;

    const supabase = getSupabaseServerClient();
    const summary = await buildVotesSummaryResponse(effectiveVoterKey, supabase);
    if (!summary.success) {
      return NextResponse.json(summary, { status: 500, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json(summary, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Unexpected error in GET /api/voyages/votes:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error loading route votes.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(
  req: NextRequest
): Promise<NextResponse<VoyageVotesResponse>> {
  try {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(`voyage-votes:${clientIp}`, 40, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many votes in a short window. Please wait a moment and try again.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    const bodyResult = await parseSafeJsonBody(req);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, message: bodyResult.message },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = VotePayloadSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid vote payload.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const {
      voyageId,
      action,
      preferenceTier,
      voterKey: rawAnonKey,
      voterName,
      pitchNote,
    } = parsed.data;

    const caller = await getCrewFromRequest(req);
    let effectiveVoterKey: string;
    let crewId: string | null = null;

    if (caller) {
      // Authenticated crew always bind server-side; ignore client-supplied voterKey
      effectiveVoterKey = `crew:${caller.id}`;
      crewId = caller.id;
    } else {
      if (!isValidAnonKey(rawAnonKey)) {
        return NextResponse.json(
          {
            success: false,
            message: 'A valid anonymous voterKey is required when voting as a guest.',
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      effectiveVoterKey = rawAnonKey.trim();
    }

    const supabase = getSupabaseServerClient();
    const recognized = await isRecognizedVoyageId(voyageId, supabase);
    if (!recognized) {
      return NextResponse.json(
        { success: false, message: 'Unknown voyage or alternate route ID.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (action === 'set') {
      const targetTier: RouteVoteTier = preferenceTier ?? 'would_join';
      const cleanName = caller
        ? caller.displayName
        : voterName !== undefined
          ? voterName?.trim() || null
          : undefined;
      const cleanPitch =
        pitchNote !== undefined ? pitchNote?.trim() || null : undefined;

      if (supabase) {
        const nowIso = new Date().toISOString();

        if (targetTier === 'top_pick') {
          const { error: demoteErr } = await supabase
            .from('voyage_route_votes')
            .update({ preference_tier: 'would_join', updated_at: nowIso })
            .eq('voter_key', effectiveVoterKey)
            .neq('voyage_id', voyageId)
            .eq('preference_tier', 'top_pick');
          if (demoteErr) {
            console.error('Supabase voyage_route_votes demote error:', demoteErr);
            return NextResponse.json(
              { success: false, message: 'Could not update your #1 pick right now.' },
              { status: 500, headers: NO_STORE_HEADERS }
            );
          }
        }

        const upsertPayload: Record<string, unknown> = {
          voyage_id: voyageId,
          voter_key: effectiveVoterKey,
          crew_id: crewId,
          preference_tier: targetTier,
          updated_at: nowIso,
        };
        if (cleanName !== undefined) {
          upsertPayload.voter_name = cleanName;
        }
        if (cleanPitch !== undefined) {
          upsertPayload.pitch_note = cleanPitch;
        }

        const { error: upsertErr } = await supabase
          .from('voyage_route_votes')
          .upsert(upsertPayload, { onConflict: 'voyage_id,voter_key' });

        if (upsertErr) {
          console.error('Supabase voyage_route_votes upsert error:', upsertErr);
          return NextResponse.json(
            { success: false, message: 'Could not record your vote right now.' },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }
      } else {
        upsertFallbackVoyageRouteVote({
          voyageId,
          voterKey: effectiveVoterKey,
          crewId,
          voterName: cleanName,
          preferenceTier: targetTier,
          pitchNote: cleanPitch,
        });
      }
    } else {
      if (supabase) {
        const { error: delErr } = await supabase
          .from('voyage_route_votes')
          .delete()
          .eq('voyage_id', voyageId)
          .eq('voter_key', effectiveVoterKey);
        if (delErr) {
          console.error('Supabase voyage_route_votes delete error:', delErr);
          return NextResponse.json(
            { success: false, message: 'Could not remove your vote right now.' },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }
      } else {
        removeFallbackVoyageRouteVote(voyageId, effectiveVoterKey);
      }
    }

    const summary = await buildVotesSummaryResponse(effectiveVoterKey, supabase);
    if (!summary.success) {
      return NextResponse.json(summary, { status: 500, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json(summary, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Unexpected error in POST /api/voyages/votes:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error recording vote.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
