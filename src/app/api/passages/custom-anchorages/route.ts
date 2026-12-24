import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCrewFromRequest } from '@/lib/crew-auth';
import { formatDDM } from '@/lib/nautical-gpx';
import {
  createFallbackCustomAnchorage,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { PlannerAnchorage } from '@/types/planner';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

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

    const supabase = getSupabaseServerClient();
    const maxLegs = await resolveVoyageMaxLegs(voyageId, supabase);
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

    const corridorId = data.corridorId?.trim() || null;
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
          'id, leg_number, crew_id, name, lat, lon, milepost_nm, depth_ft, shelter_note, vibe_note, created_at'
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
