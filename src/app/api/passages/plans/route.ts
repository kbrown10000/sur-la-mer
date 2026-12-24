import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCrewFromRequest } from '@/lib/crew-auth';
import {
  createFallbackPassagePlan,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { SavedPassagePlan } from '@/types/planner';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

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

const CreatePassagePlanSchema = z.object({
  voyageId: z.string().trim().max(120).optional(),
  corridorId: z.string().trim().max(120).nullable().optional(),
  legNumber: z.number().int().min(1),
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().default(''),
  startStopId: z.string().trim().min(1).max(120),
  endStopId: z.string().trim().min(1).max(120),
  selectedStopIds: z.array(z.string().trim().min(1).max(120)).min(2).max(60),
  nightsByStop: NightsByStopSchema.optional().default({}),
  monthIndex: z.number().int().min(0).max(11),
  isOfficial: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest): Promise<
  NextResponse<{
    success: boolean;
    plan?: SavedPassagePlan;
    fallback?: boolean;
    message?: string;
    errors?: Record<string, string[]>;
  }>
> {
  try {
    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in to save a passage plan.' },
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

    const parsed = CreatePassagePlanSchema.safeParse(body);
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
          message: 'Please check your passage plan fields.',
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

    if (data.isOfficial && !caller.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'Only Skippers can pin an Official Boat Plan.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const corridorId = data.corridorId?.trim() || null;
    if (supabase) {
      if (data.isOfficial) {
        await supabase
          .from('passage_plans')
          .update({ is_official: false, updated_at: new Date().toISOString() })
          .eq('voyage_id', voyageId)
          .eq('leg_number', data.legNumber)
          .eq('is_official', true);
      }

      const nowIso = new Date().toISOString();
      const { data: inserted, error } = await supabase
        .from('passage_plans')
        .insert({
          voyage_id: voyageId,
          corridor_id: corridorId,
          leg_number: data.legNumber,
          crew_id: caller.id,
          title: data.title,
          description: data.description || null,
          start_stop_id: data.startStopId,
          end_stop_id: data.endStopId,
          selected_stop_ids: data.selectedStopIds,
          nights_by_stop: data.nightsByStop,
          month_index: data.monthIndex,
          is_official: data.isOfficial,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select(
          'id, leg_number, crew_id, title, description, start_stop_id, end_stop_id, selected_stop_ids, nights_by_stop, month_index, is_official, created_at, updated_at'
        )
        .single();

      if (error || !inserted) {
        console.error('Supabase passage_plans POST error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not save passage plan.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const plan: SavedPassagePlan = {
        id: inserted.id,
        legNumber: Number(inserted.leg_number),
        crewId: caller.id,
        authorHandle: caller.handle,
        authorDisplayName: caller.displayName,
        authorAvatarColor: caller.avatarColor,
        authorIsSkipper: caller.isSkipper,
        title: inserted.title,
        description: inserted.description || '',
        startStopId: inserted.start_stop_id,
        endStopId: inserted.end_stop_id,
        selectedStopIds: Array.isArray(inserted.selected_stop_ids)
          ? inserted.selected_stop_ids
          : data.selectedStopIds,
        nightsByStop:
          inserted.nights_by_stop && typeof inserted.nights_by_stop === 'object'
            ? (inserted.nights_by_stop as Record<string, number>)
            : data.nightsByStop,
        monthIndex: Number(inserted.month_index),
        isOfficial: Boolean(inserted.is_official),
        createdAt: inserted.created_at,
        updatedAt: inserted.updated_at,
      };

      return NextResponse.json(
        { success: true, plan, fallback: false },
        { status: 201, headers: NO_STORE_HEADERS }
      );
    }

    const saved = createFallbackPassagePlan({
      voyageId,
      corridorId,
      legNumber: data.legNumber,
      crewId: caller.id,
      title: data.title,
      description: data.description,
      startStopId: data.startStopId,
      endStopId: data.endStopId,
      selectedStopIds: data.selectedStopIds,
      nightsByStop: data.nightsByStop,
      monthIndex: data.monthIndex,
      isOfficial: data.isOfficial,
    });

    const plan: SavedPassagePlan = {
      id: saved.id,
      legNumber: saved.legNumber,
      crewId: saved.crewId,
      authorHandle: caller.handle,
      authorDisplayName: caller.displayName,
      authorAvatarColor: caller.avatarColor,
      authorIsSkipper: caller.isSkipper,
      title: saved.title,
      description: saved.description,
      startStopId: saved.startStopId,
      endStopId: saved.endStopId,
      selectedStopIds: [...saved.selectedStopIds],
      nightsByStop: { ...saved.nightsByStop },
      monthIndex: saved.monthIndex,
      isOfficial: saved.isOfficial,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    };

    return NextResponse.json(
      { success: true, plan, fallback: true },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error creating passage plan:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error saving passage plan.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
