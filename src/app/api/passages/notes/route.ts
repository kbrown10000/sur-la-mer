import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import {
  getCrewFromRequest,
  isSkipperHandle,
  pickAvatarColor,
} from '@/lib/crew-auth';
import {
  createFallbackAnchorageNote,
  findFallbackCrewById,
  listFallbackAnchorageNotesByVoyageOrCorridors,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { AnchorageNoteRecord } from '@/types/planner';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const MAX_CORRIDOR_IDS_PARAM = 30;

const RESERVED_OBJECT_KEYS = new Set<string>([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'tolocalestring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

function isReservedObjectKey(key: string): boolean {
  return RESERVED_OBJECT_KEYS.has(key.toLowerCase());
}

interface RawAnchorageNoteRow {
  id: string;
  voyage_id?: string | null;
  corridor_id?: string | null;
  anchorage_id: string;
  leg_number: number;
  crew_id: string;
  body: string;
  created_at: string;
}

interface SafeCrewMeta {
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
}

const CreateAnchorageNoteSchema = z.object({
  voyageId: z.string().trim().max(120).optional(),
  corridorId: z.string().trim().max(120).nullable().optional(),
  anchorageId: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine((v) => !isReservedObjectKey(v), {
      message: 'Invalid anchorage identifier.',
    }),
  legNumber: z.number().int().min(1),
  body: z.string().trim().min(2).max(360),
});

export async function GET(req: NextRequest): Promise<
  NextResponse<{
    success: boolean;
    notes?: AnchorageNoteRecord[];
    fallback?: boolean;
    message?: string;
  }>
> {
  try {
    const rawVoyageId = req.nextUrl.searchParams.get('voyageId');
    const rawCorridorIds = req.nextUrl.searchParams.get('corridorIds');
    const rawAnchorageId = req.nextUrl.searchParams.get('anchorageId');

    // Parse & validate optional anchorageId
    let effectiveAnchorageId: string | undefined;
    if (rawAnchorageId !== null && rawAnchorageId.trim() !== '') {
      const trimmed = rawAnchorageId.trim();
      if (trimmed.length > 120 || isReservedObjectKey(trimmed)) {
        return NextResponse.json(
          { success: false, message: 'Invalid anchorageId query parameter.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      effectiveAnchorageId = trimmed;
    }

    // Parse & validate optional corridorIds CSV (capped at 30, every ID in CORRIDOR_EDGE_MAP)
    const corridorIdList: string[] = [];
    if (rawCorridorIds !== null && rawCorridorIds.trim() !== '') {
      const tokens = rawCorridorIds
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      const unique = Array.from(new Set(tokens));
      if (unique.length > MAX_CORRIDOR_IDS_PARAM) {
        return NextResponse.json(
          {
            success: false,
            message: `Too many corridorIds (maximum ${MAX_CORRIDOR_IDS_PARAM}).`,
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      for (const cid of unique) {
        if (isReservedObjectKey(cid) || !CORRIDOR_EDGE_MAP.has(cid)) {
          return NextResponse.json(
            {
              success: false,
              message: `Unknown corridorId "${cid}" in corridorIds.`,
            },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        corridorIdList.push(cid);
      }
    }

    let effectiveVoyageId: string | undefined;
    if (rawVoyageId !== null && rawVoyageId.trim() !== '') {
      const parsedVoyageId = parseVoyageIdParam(rawVoyageId);
      if (parsedVoyageId === 'invalid') {
        return NextResponse.json(
          { success: false, message: 'Invalid voyageId query parameter.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      effectiveVoyageId = parsedVoyageId;
    } else if (corridorIdList.length === 0) {
      effectiveVoyageId = FLAGSHIP_VOYAGE_ID;
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const selectCols =
        'id, voyage_id, corridor_id, anchorage_id, leg_number, crew_id, body, created_at';

      // Dual parameterized Promise.all + JS Map deduplication (ZERO PostgREST .or() interpolation)
      const queries: Array<
        PromiseLike<{ data: RawAnchorageNoteRow[] | null; error: unknown }>
      > = [];

      if (effectiveVoyageId) {
        let q = supabase
          .from('anchorage_notes')
          .select(selectCols)
          .eq('voyage_id', effectiveVoyageId);
        if (effectiveAnchorageId) {
          q = q.eq('anchorage_id', effectiveAnchorageId);
        }
        queries.push(
          q.order('created_at', { ascending: false }) as unknown as PromiseLike<{
            data: RawAnchorageNoteRow[] | null;
            error: unknown;
          }>
        );
      }

      if (corridorIdList.length > 0) {
        let q = supabase
          .from('anchorage_notes')
          .select(selectCols)
          .in('corridor_id', corridorIdList);
        if (effectiveAnchorageId) {
          q = q.eq('anchorage_id', effectiveAnchorageId);
        }
        queries.push(
          q.order('created_at', { ascending: false }) as unknown as PromiseLike<{
            data: RawAnchorageNoteRow[] | null;
            error: unknown;
          }>
        );
      }

      const results = await Promise.all(queries);
      for (const res of results) {
        if (res.error) {
          console.error('Supabase anchorage_notes GET error:', res.error);
          return NextResponse.json(
            { success: false, message: 'Could not load anchorage notes.' },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }
      }

      const deduped = new Map<string, RawAnchorageNoteRow>();
      for (const res of results) {
        for (const row of res.data || []) {
          if (!deduped.has(row.id)) {
            deduped.set(row.id, row);
          }
        }
      }

      const mergedRows = Array.from(deduped.values()).sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
      );

      const crewIds = Array.from(new Set(mergedRows.map((r) => r.crew_id)));
      const crewMap = new Map<string, SafeCrewMeta>();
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
            avatarColor:
              (c.avatar_color as string) || pickAvatarColor(c.handle as string),
          });
        }
      }

      const notes: AnchorageNoteRecord[] = mergedRows.map((row) => {
        const author = crewMap.get(row.crew_id);
        return {
          id: row.id,
          voyageId:
            typeof row.voyage_id === 'string' && row.voyage_id.trim().length > 0
              ? row.voyage_id.trim()
              : FLAGSHIP_VOYAGE_ID,
          corridorId: row.corridor_id ? String(row.corridor_id) : null,
          anchorageId: row.anchorage_id,
          legNumber: Number(row.leg_number),
          crewId: row.crew_id,
          authorHandle: author?.handle ?? 'crew',
          authorDisplayName: author?.displayName ?? 'Crew Member',
          authorAvatarColor: author?.avatarColor ?? '#1B576E',
          authorIsSkipper: author?.isSkipper ?? false,
          body: row.body,
          createdAt: row.created_at,
        };
      });

      return NextResponse.json(
        { success: true, notes, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const fallbackRows = listFallbackAnchorageNotesByVoyageOrCorridors({
      voyageId: effectiveVoyageId,
      corridorIds: corridorIdList,
      anchorageId: effectiveAnchorageId,
    });

    const notes: AnchorageNoteRecord[] = fallbackRows.map((row) => {
      const account = findFallbackCrewById(row.crewId);
      return {
        id: row.id,
        voyageId: row.voyageId || FLAGSHIP_VOYAGE_ID,
        corridorId: row.corridorId ?? null,
        anchorageId: row.anchorageId,
        legNumber: row.legNumber,
        crewId: row.crewId,
        authorHandle: account?.handle ?? 'crew',
        authorDisplayName: account?.displayName ?? 'Crew Member',
        authorAvatarColor: account?.avatarColor ?? '#1B576E',
        authorIsSkipper: account
          ? account.isSkipper || isSkipperHandle(account.handle)
          : false,
        body: row.body,
        createdAt: row.createdAt,
      };
    });

    return NextResponse.json(
      { success: true, notes, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error listing anchorage notes:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error loading anchorage notes.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest): Promise<
  NextResponse<{
    success: boolean;
    note?: AnchorageNoteRecord;
    fallback?: boolean;
    message?: string;
    errors?: Record<string, string[]>;
  }>
> {
  try {
    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in to post an anchorage note.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: 'Invalid JSON request payload.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = CreateAnchorageNoteSchema.safeParse(payload);
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'general';
        if (!fieldErrors[key]) fieldErrors[key] = [];
        fieldErrors[key].push(issue.message);
      }
      return NextResponse.json(
        {
          success: false,
          message: 'Note must be between 2 and 360 characters.',
          errors: fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const {
      anchorageId,
      legNumber,
      body,
      voyageId: rawVoyageId,
      corridorId: rawCorridorId,
    } = parsed.data;
    const voyageId = parseVoyageIdParam(rawVoyageId);
    if (voyageId === 'invalid') {
      return NextResponse.json(
        { success: false, message: 'Invalid voyageId.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const corridorId = rawCorridorId?.trim() || null;
    if (corridorId && (isReservedObjectKey(corridorId) || !CORRIDOR_EDGE_MAP.has(corridorId))) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unknown corridorId.',
          errors: { corridorId: ['Corridor identifier was not recognized.'] },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const maxLegs = await resolveVoyageMaxLegs(voyageId, supabase, corridorId);
    if (legNumber > maxLegs) {
      return NextResponse.json(
        {
          success: false,
          message: `legNumber must be between 1 and ${maxLegs} for this voyage.`,
          errors: {
            legNumber: [`legNumber must be between 1 and ${maxLegs}.`],
          },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (supabase) {
      const { data: inserted, error } = await supabase
        .from('anchorage_notes')
        .insert({
          voyage_id: voyageId,
          corridor_id: corridorId,
          anchorage_id: anchorageId,
          leg_number: legNumber,
          crew_id: caller.id,
          body,
        })
        .select('id, voyage_id, corridor_id, anchorage_id, leg_number, crew_id, body, created_at')
        .single();

      if (error || !inserted) {
        console.error('Supabase anchorage_notes POST error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not post anchorage note right now.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const note: AnchorageNoteRecord = {
        id: inserted.id,
        voyageId:
          typeof inserted.voyage_id === 'string' && inserted.voyage_id.trim().length > 0
            ? inserted.voyage_id.trim()
            : voyageId,
        corridorId: inserted.corridor_id ? String(inserted.corridor_id) : corridorId,
        anchorageId: inserted.anchorage_id,
        legNumber: Number(inserted.leg_number),
        crewId: caller.id,
        authorHandle: caller.handle,
        authorDisplayName: caller.displayName,
        authorAvatarColor: caller.avatarColor,
        authorIsSkipper: caller.isSkipper,
        body: inserted.body,
        createdAt: inserted.created_at,
      };

      return NextResponse.json(
        { success: true, note, fallback: false },
        { status: 201, headers: NO_STORE_HEADERS }
      );
    }

    const saved = createFallbackAnchorageNote({
      voyageId,
      corridorId,
      anchorageId,
      legNumber,
      crewId: caller.id,
      body,
    });

    const note: AnchorageNoteRecord = {
      id: saved.id,
      voyageId: saved.voyageId,
      corridorId: saved.corridorId ?? null,
      anchorageId: saved.anchorageId,
      legNumber: saved.legNumber,
      crewId: caller.id,
      authorHandle: caller.handle,
      authorDisplayName: caller.displayName,
      authorAvatarColor: caller.avatarColor,
      authorIsSkipper: caller.isSkipper,
      body: saved.body,
      createdAt: saved.createdAt,
    };

    return NextResponse.json(
      { success: true, note, fallback: true },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error creating anchorage note:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error posting note.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
