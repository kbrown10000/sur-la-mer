import { NextRequest, NextResponse } from 'next/server';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { getVoyageById } from '@/data/network/voyage-presets';
import { getCrewFromRequest, isSkipperHandle, pickAvatarColor } from '@/lib/crew-auth';
import { formatDDM } from '@/lib/nautical-gpx';
import {
  findFallbackCrewById,
  findFallbackCustomAnchorageById,
  getFallbackPlannerStore,
  getFallbackVoyageScenarioById,
  getFallbackVoyageScenarioBySlug,
  listFallbackAnchorageNotes,
  listFallbackAnchorageVotes,
  listFallbackCustomAnchorages,
  listFallbackPassagePlans,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
} from '@/lib/planner-store';
import { getLegAnchorageCatalog } from '@/lib/route-builder';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type {
  AnchorageNoteRecord,
  AnchorageVoteSummary,
  PassageCollabState,
  PlannerAnchorage,
  SavedPassagePlan,
} from '@/types/planner';
import type { CorridorEdge, CorridorRef } from '@/types/routing';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

interface SafeCrewMeta {
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
}

function parseRequiredLegParam(
  raw: string | null,
  maxLegs: number
): number | null {
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > maxLegs) {
    return null;
  }
  return n;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RESERVED_NIGHTS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

async function resolveActiveCorridorEdge(
  voyageId: string,
  legNumber: number,
  isFlagship: boolean,
  supabase: ReturnType<typeof getSupabaseServerClient>
): Promise<CorridorEdge | undefined> {
  let corridorRefs: CorridorRef[] | undefined =
    getVoyageById(voyageId)?.corridorRefs;

  if (!corridorRefs && !isFlagship) {
    if (supabase) {
      try {
        const tableQuery = supabase.from('voyage_scenarios');
        if (tableQuery && typeof tableQuery.select === 'function') {
          const col = UUID_REGEX.test(voyageId) ? 'id' : 'slug';
          const { data } = await tableQuery
            .select('corridor_refs')
            .eq(col, voyageId)
            .maybeSingle();
          if (data && Array.isArray(data.corridor_refs)) {
            corridorRefs = data.corridor_refs as CorridorRef[];
          }
        }
      } catch {
        // Fall through to local fallback scenario store when table or mock is absent
      }
    }

    if (!corridorRefs) {
      corridorRefs =
        getFallbackVoyageScenarioById(voyageId)?.corridorRefs ??
        getFallbackVoyageScenarioBySlug(voyageId)?.corridorRefs;
    }
  }

  const ref = corridorRefs?.[legNumber - 1];
  if (!ref || typeof ref.edgeId !== 'string') {
    return undefined;
  }
  return CORRIDOR_EDGE_MAP.get(ref.edgeId);
}

function normalizeNightsRecord(raw: unknown): Record<string, number> {
  const result: Record<string, number> = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return result;
  }
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (RESERVED_NIGHTS_KEYS.has(key)) {
      continue;
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      result[key] = Math.max(0, Math.min(14, Math.round(val)));
    }
  }
  return result;
}

export async function GET(req: NextRequest): Promise<
  NextResponse<{
    success: boolean;
    state?: PassageCollabState;
    fallback?: boolean;
    message?: string;
  }>
> {
  try {
    const voyageId = parseVoyageIdParam(req.nextUrl.searchParams.get('voyageId'));
    if (voyageId === 'invalid') {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid voyageId query parameter.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const maxLegs = await resolveVoyageMaxLegs(voyageId, supabase);
    const legNumber = parseRequiredLegParam(
      req.nextUrl.searchParams.get('leg'),
      maxLegs
    );
    if (legNumber === null) {
      return NextResponse.json(
        {
          success: false,
          message: `Query parameter leg (integer 1–${maxLegs}) is required.`,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const caller = await getCrewFromRequest(req);
    const isFlagship = voyageId === FLAGSHIP_VOYAGE_ID;
    const activeEdge = await resolveActiveCorridorEdge(
      voyageId,
      legNumber,
      isFlagship,
      supabase
    );
    const legNodeIds = activeEdge
      ? [activeEdge.fromNodeId, activeEdge.toNodeId]
      : [];
    const catalogStopIds = isFlagship
      ? getLegAnchorageCatalog(legNumber).map((s) => s.id)
      : activeEdge?.legacyLegNumber
        ? getLegAnchorageCatalog(activeEdge.legacyLegNumber).map((s) => s.id)
        : [];
    const sharedLookupIds = Array.from(
      new Set([...catalogStopIds, ...legNodeIds])
    );
    const sharedLookupSet = new Set(sharedLookupIds);

    if (supabase) {
      const [
        { data: planRows, error: plansErr },
        { data: customRows, error: customErr },
        { data: votesByLeg, error: votesLegErr },
        { data: votesByShared, error: votesSharedErr },
        { data: notesByLeg, error: notesLegErr },
        { data: notesByShared, error: notesSharedErr },
      ] = await Promise.all([
        supabase
          .from('passage_plans')
          .select(
            'id, leg_number, crew_id, title, description, start_stop_id, end_stop_id, selected_stop_ids, nights_by_stop, month_index, is_official, created_at, updated_at'
          )
          .eq('voyage_id', voyageId)
          .eq('leg_number', legNumber)
          .order('is_official', { ascending: false })
          .order('updated_at', { ascending: false }),
        supabase
          .from('custom_anchorages')
          .select(
            'id, voyage_id, corridor_id, leg_number, crew_id, name, lat, lon, milepost_nm, depth_ft, shelter_note, vibe_note, created_at'
          )
          .eq('voyage_id', voyageId)
          .eq('leg_number', legNumber)
          .order('milepost_nm', { ascending: true })
          .order('created_at', { ascending: true }),
        isFlagship
          ? supabase
              .from('anchorage_votes')
              .select('anchorage_id, leg_number, crew_id, created_at')
              .eq('leg_number', legNumber)
          : Promise.resolve({ data: [], error: null }),
        isFlagship && sharedLookupIds.length > 0
          ? supabase
              .from('anchorage_votes')
              .select('anchorage_id, leg_number, crew_id, created_at')
              .in('anchorage_id', sharedLookupIds)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from('anchorage_notes')
          .select('id, anchorage_id, leg_number, crew_id, body, created_at')
          .eq('voyage_id', voyageId)
          .eq('leg_number', legNumber)
          .order('created_at', { ascending: false }),
        sharedLookupIds.length > 0
          ? supabase
              .from('anchorage_notes')
              .select('id, anchorage_id, leg_number, crew_id, body, created_at')
              .in('anchorage_id', sharedLookupIds)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);

      const ownedCustomIds = new Set(
        (customRows || []).map((c) => c.id as string)
      );

      let scopedNonFlagshipVotes: Array<{
        anchorage_id: string;
        leg_number: number;
        crew_id: string;
        created_at: string;
      }> = [];
      let nonFlagshipVotesErr: unknown = null;

      if (!isFlagship && !customErr) {
        const allowedAnchorageIds = Array.from(
          new Set([...sharedLookupIds, ...ownedCustomIds])
        );
        if (allowedAnchorageIds.length > 0) {
          const { data: allowedVotes, error: allowedVotesErr } = await supabase
            .from('anchorage_votes')
            .select('anchorage_id, leg_number, crew_id, created_at')
            .in('anchorage_id', allowedAnchorageIds);
          scopedNonFlagshipVotes = allowedVotes || [];
          nonFlagshipVotesErr = allowedVotesErr;
        }
      }

      if (
        plansErr ||
        customErr ||
        votesLegErr ||
        votesSharedErr ||
        nonFlagshipVotesErr ||
        notesLegErr ||
        notesSharedErr
      ) {
        console.error('Supabase passages/state GET error:', {
          plansErr,
          customErr,
          votesLegErr,
          votesSharedErr,
          nonFlagshipVotesErr,
          notesLegErr,
          notesSharedErr,
        });
        return NextResponse.json(
          { success: false, message: 'Could not load passage collaboration state.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      // Deduplicate votes across leg_number + shared physical anchorage_id
      const voteMap = new Map<
        string,
        { anchorage_id: string; crew_id: string; created_at: string }
      >();
      const rawCandidateVotes = isFlagship
        ? [
            ...(votesByLeg || []).filter((v) => {
              if (
                UUID_REGEX.test(v.anchorage_id) &&
                !ownedCustomIds.has(v.anchorage_id)
              ) {
                return false;
              }
              if (
                NAV_NODE_MAP.has(v.anchorage_id) &&
                !sharedLookupSet.has(v.anchorage_id)
              ) {
                return false;
              }
              return true;
            }),
            ...(votesByShared || []),
          ]
        : scopedNonFlagshipVotes;
      for (const v of rawCandidateVotes) {
        const key = `${v.anchorage_id}:${v.crew_id}`;
        if (!voteMap.has(key)) {
          voteMap.set(key, v);
        }
      }
      const allVotes = Array.from(voteMap.values());

      // Deduplicate notes across leg_number + shared boundary anchorage_id
      const noteMap = new Map<
        string,
        {
          id: string;
          anchorage_id: string;
          leg_number: number;
          crew_id: string;
          body: string;
          created_at: string;
        }
      >();
      for (const n of [...(notesByLeg || []), ...(notesByShared || [])]) {
        if (!noteMap.has(n.id)) {
          noteMap.set(n.id, n);
        }
      }
      const allNotes = Array.from(noteMap.values()).sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
      );

      // Load safe public crew metadata ONLY (never password_hash, never private notes)
      const crewIds = new Set<string>();
      for (const p of planRows || []) crewIds.add(p.crew_id);
      for (const c of customRows || []) crewIds.add(c.crew_id);
      for (const v of allVotes) crewIds.add(v.crew_id);
      for (const n of allNotes) crewIds.add(n.crew_id);

      const crewMap = new Map<string, SafeCrewMeta>();
      if (crewIds.size > 0) {
        const { data: crewRows } = await supabase
          .from('crew_accounts')
          .select('id, handle, display_name, is_skipper, avatar_color')
          .in('id', Array.from(crewIds));

        for (const c of crewRows || []) {
          crewMap.set(c.id, {
            handle: c.handle,
            displayName: c.display_name,
            isSkipper: Boolean(c.is_skipper) || isSkipperHandle(c.handle),
            avatarColor: c.avatar_color || pickAvatarColor(c.handle),
          });
        }
      }

      const fallbackMeta = (crewId: string): SafeCrewMeta =>
        crewMap.get(crewId) || {
          handle: 'crew',
          displayName: 'Crew Member',
          isSkipper: false,
          avatarColor: '#1B576E',
        };

      const plans: SavedPassagePlan[] = (planRows || []).map((row) => {
        const author = fallbackMeta(row.crew_id);
        return {
          id: row.id,
          legNumber: Number(row.leg_number),
          crewId: row.crew_id,
          authorHandle: author.handle,
          authorDisplayName: author.displayName,
          authorAvatarColor: author.avatarColor,
          authorIsSkipper: author.isSkipper,
          title: row.title,
          description: row.description || '',
          startStopId: row.start_stop_id,
          endStopId: row.end_stop_id,
          selectedStopIds: Array.isArray(row.selected_stop_ids)
            ? row.selected_stop_ids
            : [],
          nightsByStop: normalizeNightsRecord(row.nights_by_stop),
          monthIndex: Number(row.month_index),
          isOfficial: Boolean(row.is_official),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      });

      const customAnchorages: PlannerAnchorage[] = (customRows || []).map((row) => {
        const author = fallbackMeta(row.crew_id);
        const lat = Number(row.lat);
        const lon = Number(row.lon);
        return {
          id: row.id,
          voyageId: row.voyage_id || voyageId,
          corridorId: row.corridor_id ?? null,
          legNumber: Number(row.leg_number),
          tier: 'custom',
          kind: 'anchorage',
          name: row.name,
          shortName: row.name,
          subtitle: row.vibe_note || undefined,
          lat,
          lon,
          formattedCoords: formatDDM(lat, lon),
          milepostNM: Number(row.milepost_nm) || 0,
          zoneLabel: 'Crew Custom Pin',
          country: 'Custom Pin',
          depthFt: row.depth_ft !== null && row.depth_ft !== undefined ? Number(row.depth_ft) : undefined,
          shelterQuality: row.shelter_note || undefined,
          vibeBadge: row.vibe_note || 'Crew Pin',
          createdByHandle: author.handle,
          createdByDisplayName: author.displayName,
          createdByCrewId: row.crew_id,
        };
      });

      const votesByAnchorage: Record<string, AnchorageVoteSummary> = Object.create(null);
      for (const v of allVotes) {
        const voter = fallbackMeta(v.crew_id);
        if (!Object.hasOwn(votesByAnchorage, v.anchorage_id)) {
          votesByAnchorage[v.anchorage_id] = {
            count: 0,
            voterCrewIds: [],
            voterHandles: [],
            votedByMe: false,
          };
        }
        const summary = votesByAnchorage[v.anchorage_id];
        summary.count += 1;
        summary.voterCrewIds.push(v.crew_id);
        summary.voterHandles.push(voter.handle);
        if (caller && caller.id === v.crew_id) {
          summary.votedByMe = true;
        }
      }

      const notesByAnchorage: Record<string, AnchorageNoteRecord[]> = Object.create(null);
      for (const n of allNotes) {
        const author = fallbackMeta(n.crew_id);
        if (!Object.hasOwn(notesByAnchorage, n.anchorage_id)) {
          notesByAnchorage[n.anchorage_id] = [];
        }
        notesByAnchorage[n.anchorage_id].push({
          id: n.id,
          anchorageId: n.anchorage_id,
          legNumber: Number(n.leg_number),
          crewId: n.crew_id,
          authorHandle: author.handle,
          authorDisplayName: author.displayName,
          authorAvatarColor: author.avatarColor,
          authorIsSkipper: author.isSkipper,
          body: n.body,
          createdAt: n.created_at,
        });
      }

      return NextResponse.json(
        {
          success: true,
          state: {
            legNumber,
            plans,
            customAnchorages,
            votesByAnchorage,
            notesByAnchorage,
          },
          fallback: false,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    // Offline / test fallback mode
    const resolveFallbackCrew = (crewId: string): SafeCrewMeta => {
      const account = findFallbackCrewById(crewId);
      if (!account) {
        return {
          handle: 'crew',
          displayName: 'Crew Member',
          isSkipper: false,
          avatarColor: '#1B576E',
        };
      }
      return {
        handle: account.handle,
        displayName: account.displayName,
        isSkipper: account.isSkipper || isSkipperHandle(account.handle),
        avatarColor: account.avatarColor,
      };
    };

    const rawPlans = listFallbackPassagePlans(legNumber, voyageId);
    const rawCustom = listFallbackCustomAnchorages(legNumber, voyageId);
    const ownedCustomIds = new Set(rawCustom.map((c) => c.id));
    const allowedAnchorageIds = Array.from(
      new Set([...sharedLookupIds, ...ownedCustomIds])
    );
    const allowedSet = new Set(allowedAnchorageIds);
    const rawVotes = isFlagship
      ? listFallbackAnchorageVotes(legNumber, allowedAnchorageIds).filter((v) => {
          if (UUID_REGEX.test(v.anchorageId) && !ownedCustomIds.has(v.anchorageId)) {
            return false;
          }
          const customPin = findFallbackCustomAnchorageById(v.anchorageId);
          if (customPin && (customPin.voyageId || FLAGSHIP_VOYAGE_ID) !== voyageId) {
            return false;
          }
          if (
            NAV_NODE_MAP.has(v.anchorageId) &&
            !sharedLookupSet.has(v.anchorageId)
          ) {
            return false;
          }
          return true;
        })
      : getFallbackPlannerStore().anchorageVotes.filter((v) =>
          allowedSet.has(v.anchorageId)
        );
    const rawNotes = listFallbackAnchorageNotes(legNumber, sharedLookupIds, voyageId);

    const plans: SavedPassagePlan[] = rawPlans.map((row) => {
      const author = resolveFallbackCrew(row.crewId);
      return {
        id: row.id,
        legNumber: row.legNumber,
        crewId: row.crewId,
        authorHandle: author.handle,
        authorDisplayName: author.displayName,
        authorAvatarColor: author.avatarColor,
        authorIsSkipper: author.isSkipper,
        title: row.title,
        description: row.description,
        startStopId: row.startStopId,
        endStopId: row.endStopId,
        selectedStopIds: [...row.selectedStopIds],
        nightsByStop: normalizeNightsRecord(row.nightsByStop),
        monthIndex: row.monthIndex,
        isOfficial: row.isOfficial,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    });

    const customAnchorages: PlannerAnchorage[] = rawCustom.map((row) => {
      const author = resolveFallbackCrew(row.crewId);
      return {
        id: row.id,
        voyageId: row.voyageId || voyageId,
        corridorId: row.corridorId ?? null,
        legNumber: row.legNumber,
        tier: 'custom',
        kind: 'anchorage',
        name: row.name,
        shortName: row.name,
        subtitle: row.vibeNote,
        lat: row.lat,
        lon: row.lon,
        formattedCoords: formatDDM(row.lat, row.lon),
        milepostNM: row.milepostNM,
        zoneLabel: 'Crew Custom Pin',
        country: 'Custom Pin',
        depthFt: row.depthFt,
        shelterQuality: row.shelterNote,
        vibeBadge: row.vibeNote || 'Crew Pin',
        createdByHandle: author.handle,
        createdByDisplayName: author.displayName,
        createdByCrewId: row.crewId,
      };
    });

    const votesByAnchorage: Record<string, AnchorageVoteSummary> = Object.create(null);
    for (const v of rawVotes) {
      const voter = resolveFallbackCrew(v.crewId);
      if (!Object.hasOwn(votesByAnchorage, v.anchorageId)) {
        votesByAnchorage[v.anchorageId] = {
          count: 0,
          voterCrewIds: [],
          voterHandles: [],
          votedByMe: false,
        };
      }
      const summary = votesByAnchorage[v.anchorageId];
      summary.count += 1;
      summary.voterCrewIds.push(v.crewId);
      summary.voterHandles.push(voter.handle);
      if (caller && caller.id === v.crewId) {
        summary.votedByMe = true;
      }
    }

    const notesByAnchorage: Record<string, AnchorageNoteRecord[]> = Object.create(null);
    for (const n of rawNotes) {
      const author = resolveFallbackCrew(n.crewId);
      if (!Object.hasOwn(notesByAnchorage, n.anchorageId)) {
        notesByAnchorage[n.anchorageId] = [];
      }
      notesByAnchorage[n.anchorageId].push({
        id: n.id,
        anchorageId: n.anchorageId,
        legNumber: n.legNumber,
        crewId: n.crewId,
        authorHandle: author.handle,
        authorDisplayName: author.displayName,
        authorAvatarColor: author.avatarColor,
        authorIsSkipper: author.isSkipper,
        body: n.body,
        createdAt: n.createdAt,
      });
    }

    return NextResponse.json(
      {
        success: true,
        state: {
          legNumber,
          plans,
          customAnchorages,
          votesByAnchorage,
          notesByAnchorage,
        },
        fallback: true,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error loading passages collab state:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error loading passage state.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
