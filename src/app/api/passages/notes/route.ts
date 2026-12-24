import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCrewFromRequest } from '@/lib/crew-auth';
import {
  createFallbackAnchorageNote,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { AnchorageNoteRecord } from '@/types/planner';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const RESERVED_OBJECT_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
]);

const CreateAnchorageNoteSchema = z.object({
  voyageId: z.string().trim().max(120).optional(),
  anchorageId: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine((v) => !RESERVED_OBJECT_KEYS.has(v), {
      message: 'Invalid anchorage identifier.',
    }),
  legNumber: z.number().int().min(1),
  body: z.string().trim().min(2).max(360),
});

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

    const { anchorageId, legNumber, body, voyageId: rawVoyageId } = parsed.data;
    const voyageId = parseVoyageIdParam(rawVoyageId);
    if (voyageId === 'invalid') {
      return NextResponse.json(
        { success: false, message: 'Invalid voyageId.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const maxLegs = await resolveVoyageMaxLegs(voyageId, supabase);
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
          anchorage_id: anchorageId,
          leg_number: legNumber,
          crew_id: caller.id,
          body,
        })
        .select('id, anchorage_id, leg_number, crew_id, body, created_at')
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
      anchorageId,
      legNumber,
      crewId: caller.id,
      body,
    });

    const note: AnchorageNoteRecord = {
      id: saved.id,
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
