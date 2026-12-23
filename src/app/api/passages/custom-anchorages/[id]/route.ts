import { NextRequest, NextResponse } from 'next/server';
import { getCrewFromRequest } from '@/lib/crew-auth';
import {
  deleteFallbackCustomAnchorage,
  findFallbackCustomAnchorageById,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<
  NextResponse<{
    success: boolean;
    removed?: boolean;
    id?: string;
    fallback?: boolean;
    message?: string;
  }>
> {
  try {
    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in required.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { success: false, message: 'Custom anchorage not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: existing, error: findErr } = await supabase
        .from('custom_anchorages')
        .select('id, crew_id')
        .eq('id', id)
        .maybeSingle();

      if (findErr) {
        if (findErr.code === '22P02') {
          return NextResponse.json(
            { success: false, message: 'Custom anchorage not found.' },
            { status: 404, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase custom_anchorages DELETE lookup error:', findErr);
        return NextResponse.json(
          { success: false, message: 'Could not look up custom anchorage.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!existing) {
        return NextResponse.json(
          { success: false, message: 'Custom anchorage not found.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      if (existing.crew_id !== caller.id && !caller.isSkipper) {
        return NextResponse.json(
          {
            success: false,
            message: 'You can only delete your own custom anchorages.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const { error: delErr } = await supabase
        .from('custom_anchorages')
        .delete()
        .eq('id', id);

      if (delErr) {
        console.error('Supabase custom_anchorages DELETE error:', delErr);
        return NextResponse.json(
          { success: false, message: 'Could not delete custom anchorage.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const [votesDel, notesDel] = await Promise.all([
        supabase.from('anchorage_votes').delete().eq('anchorage_id', id),
        supabase.from('anchorage_notes').delete().eq('anchorage_id', id),
      ]);
      if (votesDel.error || notesDel.error) {
        console.warn('Orphaned votes/notes cleanup warning on custom anchorage delete:', {
          votesError: votesDel.error,
          notesError: notesDel.error,
        });
      }

      return NextResponse.json(
        { success: true, removed: true, id, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const existing = findFallbackCustomAnchorageById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Custom anchorage not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (existing.crewId !== caller.id && !caller.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'You can only delete your own custom anchorages.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const removed = deleteFallbackCustomAnchorage(id);
    return NextResponse.json(
      { success: true, removed, id, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error deleting custom anchorage:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error deleting custom anchorage.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
