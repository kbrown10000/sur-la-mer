import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import {
  getCrewFromRequest,
  isSkipperHandle,
  pickAvatarColor,
} from '@/lib/crew-auth';
import { formatDDM } from '@/lib/nautical-gpx';
import {
  createFallbackCustomAnchorage,
  findFallbackCrewById,
  listFallbackCustomAnchorages,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { PlannerAnchorage } from '@/types/planner';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };
const MAX_CORRIDOR_IDS_QUERY = 30;

interface SafeCrewMeta {
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
}

interface RawCustomAnchorageRow {
  id: string;
  voyage_id?: string | null;
  corridor_id?: string | null;
  leg_number: number;
  crew_id: string;
  name: string;
  lat: number | string;
  lon: number | string;
  milepost_nm: number | string | null;
  depth_ft?: number | string | null;
  shelter_note?: string | null;
  vibe_note?: string | null;
  created_at: string;
}

function mapSupabaseCustomRow(
  row: RawCustomAnchorageRow,
  author: SafeCrewMeta
): PlannerAnchorage {
  const lat = Number(row.lat);
  const lon = Number(row.lon);
  return {
    id: row.id,
    voyageId: row.voyage_id || FLAGSHIP_VOYAGE_ID,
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
    depthFt:
      row.depth_ft !== null && row.depth_ft !== undefined
        ? Number(row.depth_ft)
        : undefined,
    shelterQuality: row.shelter_note || undefined,
    vibeBadge: row.vibe_note || 'Crew Pin',
    createdByHandle: author.handle,
    createdByDisplayName: author.displayName,
    createdByCrewId: row.crew_id,
  };
}

export async function GET(req: NextRequest): Promise<
  NextResponse<{
    success: boolean;
    anchorages?: PlannerAnchorage[];
    fallback?: boolean;
    message?: string;
  }>
> {
  try {
    const rawVoyageId = req.nextUrl.searchParams.get('voyageId');
    const rawCorridorId = req.nextUrl.searchParams.get('corridorId');
    const rawCorridorIds = req.nextUrl.searchParams.get('corridorIds');

    // Collect and validate corridorId / corridorIds (capped at 30)
    const corridorIdList: string[] = [];
    const seenCorridors = new Set<string>();

    if (rawCorridorId !== null && rawCorridorId.trim() !== '') {
      const id = rawCorridorId.trim();
      seenCorridors.add(id);
      corridorIdList.push(id);
    }

    if (rawCorridorIds !== null && rawCorridorIds.trim() !== '') {
      const parts = rawCorridorIds
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      for (const id of parts) {
        if (!seenCorridors.has(id)) {
          seenCorridors.add(id);
          corridorIdList.push(id);
        }
      }
    }

    if (corridorIdList.length > MAX_CORRIDOR_IDS_QUERY) {
      return NextResponse.json(
        {
          success: false,
          message: `At most ${MAX_CORRIDOR_IDS_QUERY} corridorIds may be requested at once.`,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    for (const id of corridorIdList) {
      if (!CORRIDOR_EDGE_MAP.has(id)) {
        return NextResponse.json(
          {
            success: false,
            message: `Unknown corridorId: ${id}.`,
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    let effectiveVoyageId: string | undefined;
    if (rawVoyageId !== null && rawVoyageId.trim() !== '') {
      const parsedVoyageId = parseVoyageIdParam(rawVoyageId);
      if (parsedVoyageId === 'invalid') {
        return NextResponse.json(
          {
            success: false,
            message: 'Invalid voyageId query parameter.',
          },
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
        'id, voyage_id, corridor_id, leg_number, crew_id, name, lat, lon, milepost_nm, depth_ft, shelter_note, vibe_note, created_at';

      const queries: Array<
        PromiseLike<{ data: RawCustomAnchorageRow[] | null; error: unknown }>
      > = [];

      if (effectiveVoyageId) {
        queries.push(
          supabase
            .from('custom_anchorages')
            .select(selectCols)
            .eq('voyage_id', effectiveVoyageId)
            .order('milepost_nm', { ascending: true })
            .order('created_at', { ascending: true }) as unknown as PromiseLike<{
            data: RawCustomAnchorageRow[] | null;
            error: unknown;
          }>
        );
      }

      if (corridorIdList.length > 0) {
        queries.push(
          supabase
            .from('custom_anchorages')
            .select(selectCols)
            .in('corridor_id', corridorIdList)
            .order('milepost_nm', { ascending: true })
            .order('created_at', { ascending: true }) as unknown as PromiseLike<{
            data: RawCustomAnchorageRow[] | null;
            error: unknown;
          }>
        );
      }

      const results = await Promise.all(queries);
      for (const res of results) {
        if (res.error) {
          console.error('Supabase custom_anchorages GET error:', res.error);
          return NextResponse.json(
            {
              success: false,
              message: 'Could not load custom anchorages.',
            },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }
      }

      const deduped = new Map<string, RawCustomAnchorageRow>();
      for (const res of results) {
        for (const row of res.data || []) {
          if (!deduped.has(row.id)) {
            deduped.set(row.id, row);
          }
        }
      }

      const mergedRows = Array.from(deduped.values()).sort((a, b) => {
        const mpDiff = (Number(a.milepost_nm) || 0) - (Number(b.milepost_nm) || 0);
        if (mpDiff !== 0) return mpDiff;
        return Date.parse(a.created_at) - Date.parse(b.created_at);
      });

      const crewIds = Array.from(new Set(mergedRows.map((r) => r.crew_id)));
      const crewMap = new Map<string, SafeCrewMeta>();
      if (crewIds.length > 0) {
        const { data: crewRows } = await supabase
          .from('crew_accounts')
          .select('id, handle, display_name, is_skipper, avatar_color')
          .in('id', crewIds);

        for (const c of crewRows || []) {
          crewMap.set(c.id, {
            handle: c.handle,
            displayName: c.display_name,
            isSkipper: Boolean(c.is_skipper) || isSkipperHandle(c.handle),
            avatarColor: c.avatar_color || pickAvatarColor(c.handle),
          });
        }
      }

      const anchorages: PlannerAnchorage[] = mergedRows.map((row) => {
        const author = crewMap.get(row.crew_id) || {
          handle: 'crew',
          displayName: 'Crew Member',
          isSkipper: false,
          avatarColor: '#1B576E',
        };
        return mapSupabaseCustomRow(row, author);
      });

      return NextResponse.json(
        { success: true, anchorages, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    // Offline / test fallback mode
    const rawRows = listFallbackCustomAnchorages({
      voyageId: effectiveVoyageId,
      corridorIds: corridorIdList.length > 0 ? corridorIdList : undefined,
    });

    const anchorages: PlannerAnchorage[] = rawRows.map((row) => {
      const account = findFallbackCrewById(row.crewId);
      const author: SafeCrewMeta = account
        ? {
            handle: account.handle,
            displayName: account.displayName,
            isSkipper: account.isSkipper || isSkipperHandle(account.handle),
            avatarColor: account.avatarColor,
          }
        : {
            handle: 'crew',
            displayName: 'Crew Member',
            isSkipper: false,
            avatarColor: '#1B576E',
          };

      return {
        id: row.id,
        voyageId: row.voyageId || FLAGSHIP_VOYAGE_ID,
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

    return NextResponse.json(
      { success: true, anchorages, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error listing custom anchorages:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error loading custom anchorages.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

const CreateCustomAnchorageSchema = z.object({
  voyageId: z.string().trim().max(120).optional(),
  corridorId: z.string().trim().max(120).nullable().optional(),
  legNumber: z.number().int().min(1),
  name: z.string().trim().min(2).max(80),
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  milepostNM: z.number().int().min(0).max(25000).optional().default(0),
  depthFt: z.number().int().min(1).max(300).nullable().optional(),
  shelterNote: z.string().trim().max(200).optional(),
  vibeNote: z.string().trim().max(240).optional(),
});

export async function POST(req: NextRequest): Promise<
  NextResponse<{
    success: boolean;
    anchorage?: PlannerAnchorage;
    fallback?: boolean;
    message?: string;
    errors?: Record<string, string[]>;
  }>
> {
  try {
    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in to drop a custom anchorage pin.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: 'Invalid JSON request payload.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = CreateCustomAnchorageSchema.safeParse(body);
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
          message: 'Please check your custom anchorage coordinates and details.',
          errors: fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const data = parsed.data;
    const voyageId = parseVoyageIdParam(data.voyageId);
    if (voyageId === 'invalid') {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid voyageId.',
          errors: { voyageId: ['Invalid voyageId format.'] },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const corridorId = data.corridorId?.trim() || null;
    if (corridorId !== null && !CORRIDOR_EDGE_MAP.has(corridorId)) {
      return NextResponse.json(
        {
          success: false,
          message: `Unknown corridorId: ${corridorId}.`,
          errors: { corridorId: ['Unknown corridorId.'] },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const maxLegs = await resolveVoyageMaxLegs(voyageId, supabase, corridorId);
    if (data.legNumber > maxLegs) {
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

    const depthFt =
      data.depthFt !== null && data.depthFt !== undefined
        ? data.depthFt
        : undefined;
    const shelterNote = data.shelterNote || undefined;
    const vibeNote = data.vibeNote || undefined;

    if (supabase) {
      const { data: inserted, error } = await supabase
        .from('custom_anchorages')
        .insert({
          voyage_id: voyageId,
          corridor_id: corridorId,
          leg_number: data.legNumber,
          crew_id: caller.id,
          name: data.name,
          lat: data.lat,
          lon: data.lon,
          milepost_nm: data.milepostNM,
          depth_ft: depthFt ?? null,
          shelter_note: shelterNote ?? null,
          vibe_note: vibeNote ?? null,
        })
        .select(
          'id, voyage_id, corridor_id, leg_number, crew_id, name, lat, lon, milepost_nm, depth_ft, shelter_note, vibe_note, created_at'
        )
        .single();

      if (error || !inserted) {
        console.error('Supabase custom_anchorages POST error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not save custom anchorage pin.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const lat = Number(inserted.lat);
      const lon = Number(inserted.lon);
      const anchorage: PlannerAnchorage = {
        id: inserted.id,
        voyageId: inserted.voyage_id || voyageId,
        corridorId: inserted.corridor_id ?? corridorId,
        legNumber: Number(inserted.leg_number),
        tier: 'custom',
        kind: 'anchorage',
        name: inserted.name,
        shortName: inserted.name,
        subtitle: inserted.vibe_note || undefined,
        lat,
        lon,
        formattedCoords: formatDDM(lat, lon),
        milepostNM: Number(inserted.milepost_nm) || 0,
        zoneLabel: 'Crew Custom Pin',
        country: 'Custom Pin',
        depthFt:
          inserted.depth_ft !== null && inserted.depth_ft !== undefined
            ? Number(inserted.depth_ft)
            : undefined,
        shelterQuality: inserted.shelter_note || undefined,
        vibeBadge: inserted.vibe_note || 'Crew Pin',
        createdByHandle: caller.handle,
        createdByDisplayName: caller.displayName,
        createdByCrewId: caller.id,
      };

      return NextResponse.json(
        { success: true, anchorage, fallback: false },
        { status: 201, headers: NO_STORE_HEADERS }
      );
    }

    const saved = createFallbackCustomAnchorage({
      voyageId,
      corridorId,
      legNumber: data.legNumber,
      crewId: caller.id,
      name: data.name,
      lat: data.lat,
      lon: data.lon,
      milepostNM: data.milepostNM,
      depthFt,
      shelterNote,
      vibeNote,
    });

    const anchorage: PlannerAnchorage = {
      id: saved.id,
      voyageId: saved.voyageId || voyageId,
      corridorId: saved.corridorId ?? null,
      legNumber: saved.legNumber,
      tier: 'custom',
      kind: 'anchorage',
      name: saved.name,
      shortName: saved.name,
      subtitle: saved.vibeNote,
      lat: saved.lat,
      lon: saved.lon,
      formattedCoords: formatDDM(saved.lat, saved.lon),
      milepostNM: saved.milepostNM,
      zoneLabel: 'Crew Custom Pin',
      country: 'Custom Pin',
      depthFt: saved.depthFt,
      shelterQuality: saved.shelterNote,
      vibeBadge: saved.vibeNote || 'Crew Pin',
      createdByHandle: caller.handle,
      createdByDisplayName: caller.displayName,
      createdByCrewId: caller.id,
    };

    return NextResponse.json(
      { success: true, anchorage, fallback: true },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error creating custom anchorage:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error saving custom anchorage.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
