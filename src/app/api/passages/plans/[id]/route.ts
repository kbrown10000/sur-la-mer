import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { getCrewFromRequest, isSkipperHandle, pickAvatarColor } from '@/lib/crew-auth';
import {
  deleteFallbackPassagePlan,
  findFallbackCrewById,
  findFallbackPassagePlanById,
  updateFallbackPassagePlan,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { SavedPassagePlan } from '@/types/planner';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RESERVED_PLAN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const NightsByStopSchema = z
  .record(
    z
      .string()
      .trim()
      .min(1, 'Stop ID cannot be empty.')
      .max(120, 'Stop ID must be 120 characters or fewer.')
      .refine((k) => !RESERVED_PLAN_KEYS.has(k), {
        message: 'Invalid stop identifier.',
      }),
    z.number().int().min(0).max(14)
  )
  .refine((rec) => Object.keys(rec).length <= 60, {
    message: 'nightsByStop may contain at most 60 stops.',
  });

const PatchPassagePlanSchema = z
  .object({
    title: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(300).optional(),
    startStopId: z.string().trim().min(1).max(120).optional(),
    endStopId: z.string().trim().min(1).max(120).optional(),
    selectedStopIds: z
      .array(z.string().trim().min(1).max(120))
      .min(2)
      .max(60)
      .optional(),
    nightsByStop: NightsByStopSchema.optional(),
    monthIndex: z.number().int().min(0).max(11).optional(),
    isOfficial: z.boolean().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one field must be provided to update a passage plan.',
  });

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<
  NextResponse<{
    success: boolean;
    plan?: SavedPassagePlan;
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
        { success: false, message: 'Passage plan not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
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

    const parsed = PatchPassagePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: 'Invalid passage plan update payload.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const patch = parsed.data;
    if (patch.isOfficial !== undefined && !caller.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'Only Skippers can pin or unpin an Official Boat Plan.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: existing, error: findErr } = await supabase
        .from('passage_plans')
        .select('id, leg_number, crew_id, voyage_id')
        .eq('id', id)
        .maybeSingle();

      if (findErr) {
        if (findErr.code === '22P02') {
          return NextResponse.json(
            { success: false, message: 'Passage plan not found.' },
            { status: 404, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase passage_plans PATCH lookup error:', findErr);
        return NextResponse.json(
          { success: false, message: 'Could not look up passage plan.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!existing) {
        return NextResponse.json(
          { success: false, message: 'Passage plan not found.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      if (existing.crew_id !== caller.id && !caller.isSkipper) {
        return NextResponse.json(
          {
            success: false,
            message: 'You can only edit your own passage plans.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const nowIso = new Date().toISOString();
      if (patch.isOfficial === true) {
        const planVoyageId =
          typeof existing.voyage_id === 'string' && existing.voyage_id.trim().length > 0
            ? existing.voyage_id
            : FLAGSHIP_VOYAGE_ID;
        await supabase
          .from('passage_plans')
          .update({ is_official: false, updated_at: nowIso })
          .eq('voyage_id', planVoyageId)
          .eq('leg_number', existing.leg_number)
          .neq('id', id)
          .eq('is_official', true);
      }

      const dbUpdate: Record<string, unknown> = { updated_at: nowIso };
      if (patch.title !== undefined) dbUpdate.title = patch.title;
      if (patch.description !== undefined)
        dbUpdate.description = patch.description || null;
      if (patch.startStopId !== undefined)
        dbUpdate.start_stop_id = patch.startStopId;
      if (patch.endStopId !== undefined) dbUpdate.end_stop_id = patch.endStopId;
      if (patch.selectedStopIds !== undefined)
        dbUpdate.selected_stop_ids = patch.selectedStopIds;
      if (patch.nightsByStop !== undefined)
        dbUpdate.nights_by_stop = patch.nightsByStop;
      if (patch.monthIndex !== undefined)
        dbUpdate.month_index = patch.monthIndex;
      if (patch.isOfficial !== undefined)
        dbUpdate.is_official = patch.isOfficial;

      const { data: updated, error: updateErr } = await supabase
        .from('passage_plans')
        .update(dbUpdate)
        .eq('id', id)
        .select(
          'id, leg_number, crew_id, title, description, start_stop_id, end_stop_id, selected_stop_ids, nights_by_stop, month_index, is_official, created_at, updated_at'
        )
        .single();

      if (updateErr || !updated) {
        console.error('Supabase passage_plans PATCH error:', updateErr);
        return NextResponse.json(
          { success: false, message: 'Could not update passage plan.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const { data: authorRow } = await supabase
        .from('crew_accounts')
        .select('id, handle, display_name, is_skipper, avatar_color')
        .eq('id', updated.crew_id)
        .maybeSingle();

      const authorHandle = authorRow?.handle || caller.handle;
      const plan: SavedPassagePlan = {
        id: updated.id,
        legNumber: Number(updated.leg_number),
        crewId: updated.crew_id,
        authorHandle,
        authorDisplayName: authorRow?.display_name || caller.displayName,
        authorAvatarColor:
          authorRow?.avatar_color || pickAvatarColor(authorHandle),
        authorIsSkipper: authorRow
          ? Boolean(authorRow.is_skipper) || isSkipperHandle(authorRow.handle)
          : caller.isSkipper,
        title: updated.title,
        description: updated.description || '',
        startStopId: updated.start_stop_id,
        endStopId: updated.end_stop_id,
        selectedStopIds: Array.isArray(updated.selected_stop_ids)
          ? updated.selected_stop_ids
          : [],
        nightsByStop:
          updated.nights_by_stop && typeof updated.nights_by_stop === 'object'
            ? (updated.nights_by_stop as Record<string, number>)
            : {},
        monthIndex: Number(updated.month_index),
        isOfficial: Boolean(updated.is_official),
        createdAt: updated.created_at,
        updatedAt: updated.updated_at,
      };

      return NextResponse.json(
        { success: true, plan, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    // Offline fallback mode
    const existing = findFallbackPassagePlanById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Passage plan not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (existing.crewId !== caller.id && !caller.isSkipper) {
      return NextResponse.json(
        { success: false, message: 'You can only edit your own passage plans.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const updated = updateFallbackPassagePlan(id, patch);
    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Passage plan not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const author = findFallbackCrewById(updated.crewId);
    const plan: SavedPassagePlan = {
      id: updated.id,
      legNumber: updated.legNumber,
      crewId: updated.crewId,
      authorHandle: author?.handle || caller.handle,
      authorDisplayName: author?.displayName || caller.displayName,
      authorAvatarColor: author?.avatarColor || caller.avatarColor,
      authorIsSkipper: author
        ? author.isSkipper || isSkipperHandle(author.handle)
        : caller.isSkipper,
      title: updated.title,
      description: updated.description,
      startStopId: updated.startStopId,
      endStopId: updated.endStopId,
      selectedStopIds: [...updated.selectedStopIds],
      nightsByStop: { ...updated.nightsByStop },
      monthIndex: updated.monthIndex,
      isOfficial: updated.isOfficial,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };

    return NextResponse.json(
      { success: true, plan, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error updating passage plan:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error updating passage plan.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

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
        { success: false, message: 'Passage plan not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: existing, error: findErr } = await supabase
        .from('passage_plans')
        .select('id, crew_id')
        .eq('id', id)
        .maybeSingle();

      if (findErr) {
        if (findErr.code === '22P02') {
          return NextResponse.json(
            { success: false, message: 'Passage plan not found.' },
            { status: 404, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase passage_plans DELETE lookup error:', findErr);
        return NextResponse.json(
          { success: false, message: 'Could not look up passage plan.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!existing) {
        return NextResponse.json(
          { success: false, message: 'Passage plan not found.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      if (existing.crew_id !== caller.id && !caller.isSkipper) {
        return NextResponse.json(
          {
            success: false,
            message: 'You can only delete your own passage plans.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const { error: delErr } = await supabase
        .from('passage_plans')
        .delete()
        .eq('id', id);

      if (delErr) {
        console.error('Supabase passage_plans DELETE error:', delErr);
        return NextResponse.json(
          { success: false, message: 'Could not delete passage plan.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        { success: true, removed: true, id, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const existing = findFallbackPassagePlanById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Passage plan not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (existing.crewId !== caller.id && !caller.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'You can only delete your own passage plans.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const removed = deleteFallbackPassagePlan(id);
    return NextResponse.json(
      { success: true, removed, id, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error deleting passage plan:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error deleting passage plan.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
