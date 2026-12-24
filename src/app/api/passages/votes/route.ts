import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCrewFromRequest } from '@/lib/crew-auth';
import {
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
  toggleFallbackAnchorageVote,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';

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

const ToggleVoteSchema = z.object({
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
});

export async function POST(req: NextRequest): Promise<
  NextResponse<{
    success: boolean;
    anchorageId?: string;
    voted?: boolean;
    count?: number;
    fallback?: boolean;
    message?: string;
  }>
> {
  try {
    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in to heart an anchorage.' },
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

    const parsed = ToggleVoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: 'Invalid anchorage vote payload.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { anchorageId, legNumber, voyageId: rawVoyageId } = parsed.data;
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
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (supabase) {
      const { data: existing, error: findErr } = await supabase
        .from('anchorage_votes')
        .select('anchorage_id, crew_id')
        .eq('anchorage_id', anchorageId)
        .eq('crew_id', caller.id)
        .maybeSingle();

      if (findErr) {
        console.error('Supabase anchorage_votes lookup error:', findErr);
        return NextResponse.json(
          { success: false, message: 'Could not update vote right now.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      let voted: boolean;
      if (existing) {
        const { error: delErr } = await supabase
          .from('anchorage_votes')
          .delete()
          .eq('anchorage_id', anchorageId)
          .eq('crew_id', caller.id);
        if (delErr) {
          console.error('Supabase anchorage_votes delete error:', delErr);
          return NextResponse.json(
            { success: false, message: 'Could not remove vote right now.' },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }
        voted = false;
      } else {
        const { error: insErr } = await supabase.from('anchorage_votes').insert({
          anchorage_id: anchorageId,
          leg_number: legNumber,
          crew_id: caller.id,
        });
        if (insErr && insErr.code !== '23505') {
          console.error('Supabase anchorage_votes insert error:', insErr);
          return NextResponse.json(
            { success: false, message: 'Could not record vote right now.' },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }
        voted = true;
      }

      const { count } = await supabase
        .from('anchorage_votes')
        .select('crew_id', { count: 'exact', head: true })
        .eq('anchorage_id', anchorageId);

      return NextResponse.json(
        {
          success: true,
          anchorageId,
          voted,
          count: count ?? (voted ? 1 : 0),
          fallback: false,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const result = toggleFallbackAnchorageVote(anchorageId, legNumber, caller.id);
    return NextResponse.json(
      {
        success: true,
        anchorageId,
        voted: result.voted,
        count: result.count,
        fallback: true,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error toggling anchorage vote:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error updating vote.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
