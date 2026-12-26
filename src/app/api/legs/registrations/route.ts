import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import type {
  LegParticipationRole,
  LegRegistrationRecord,
  LegRegistrationsResponse,
  LegRegistrationStatus,
} from '@/types/crew';
import { getCrewFromRequest, isSkipperHandle, pickAvatarColor } from '@/lib/crew-auth';
import {
  deleteFallbackLegRegistration,
  findFallbackCrewById,
  getFallbackPrivateNote,
  listFallbackLegRegistrations,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
  updateFallbackLegRegistrationStatus,
  upsertFallbackLegRegistration,
  upsertFallbackPrivateNote,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UpsertRegistrationSchema = z.object({
  voyageId: z.string().trim().max(120).optional(),
  corridorId: z.string().trim().max(120).nullable().optional(),
  legNumber: z.number().int().min(1),
  status: z.enum(['in', 'maybe', 'confirmed']).default('in'),
  participationRole: z
    .enum(['sail_crew', 'meet_at_anchor', 'both'])
    .default('both'),
  partySize: z.number().int().min(1).max(6).default(1),
  note: z.string().trim().max(240).optional().default(''),
  privateNote: z.string().max(400).optional(),
});

const PatchRegistrationStatusSchema = z.object({
  voyageId: z.string().trim().max(120).optional(),
  crewId: z.string().trim().min(1),
  legNumber: z.number().int().min(1),
  status: z.enum(['confirmed', 'in']),
});

function parseLegParam(
  raw: string | null,
  maxLegs: number
): number | null | 'invalid' {
  if (raw === null || raw === '') {
    return null;
  }
  if (!/^\d+$/.test(raw)) {
    return 'invalid';
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > maxLegs) {
    return 'invalid';
  }
  return n;
}

export async function GET(
  req: NextRequest
): Promise<NextResponse<LegRegistrationsResponse>> {
  try {
    const voyageId = parseVoyageIdParam(req.nextUrl.searchParams.get('voyageId'));
    if (voyageId === 'invalid') {
      return NextResponse.json(
        { success: false, message: 'Invalid voyageId parameter.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const maxLegs = await resolveVoyageMaxLegs(voyageId, supabase);
    const legParam = parseLegParam(req.nextUrl.searchParams.get('leg'), maxLegs);
    if (legParam === 'invalid') {
      return NextResponse.json(
        {
          success: false,
          message: `Invalid leg parameter. Must be an integer 1–${maxLegs}.`,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const caller = await getCrewFromRequest(req);

    if (supabase) {
      let query = supabase
        .from('leg_registrations')
        .select(
          'id, voyage_id, corridor_id, crew_id, leg_number, status, participation_role, party_size, note, updated_at'
        )
        .eq('voyage_id', voyageId)
        .order('updated_at', { ascending: false });

      if (legParam !== null) {
        query = query.eq('leg_number', legParam);
      }

      const { data: regRows, error } = await query;
      if (error) {
        console.error('Supabase leg_registrations GET error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not load leg registrations.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const crewIds = Array.from(
        new Set((regRows || []).map((r) => r.crew_id as string))
      );

      const crewMap = new Map<
        string,
        {
          handle: string;
          displayName: string;
          isSkipper: boolean;
          avatarColor: string;
        }
      >();

      if (crewIds.length > 0) {
        const { data: crewRows, error: crewError } = await supabase
          .from('crew_accounts')
          .select('id, handle, display_name, is_skipper, avatar_color')
          .in('id', crewIds);

        if (crewError) {
          console.error('Supabase crew_accounts GET error:', crewError);
          return NextResponse.json(
            { success: false, message: 'Could not load leg registrations.' },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }

        for (const c of crewRows || []) {
          crewMap.set(c.id, {
            handle: c.handle,
            displayName: c.display_name,
            isSkipper: Boolean(c.is_skipper) || isSkipperHandle(c.handle),
            avatarColor: c.avatar_color || pickAvatarColor(c.handle),
          });
        }
      }

      const privateNoteMap = new Map<string, string>();
      if (caller && crewIds.length > 0) {
        if (caller.isSkipper) {
          const { data: noteRows } = await supabase
            .from('leg_registration_private_notes')
            .select('crew_id, contact_or_note')
            .in('crew_id', crewIds);
          for (const n of noteRows || []) {
            if (n.contact_or_note) {
              privateNoteMap.set(n.crew_id, n.contact_or_note);
            }
          }
        } else if (crewIds.includes(caller.id)) {
          const { data: noteRow } = await supabase
            .from('leg_registration_private_notes')
            .select('crew_id, contact_or_note')
            .eq('crew_id', caller.id)
            .maybeSingle();
          if (noteRow?.contact_or_note) {
            privateNoteMap.set(noteRow.crew_id, noteRow.contact_or_note);
          }
        }
      }

      const registrations: LegRegistrationRecord[] = (regRows || []).flatMap(
        (row) => {
          const crewInfo = crewMap.get(row.crew_id);
          if (!crewInfo) {
            return [];
          }
          const rec: LegRegistrationRecord = {
            id: row.id,
            voyageId:
              typeof row.voyage_id === 'string' && row.voyage_id.trim().length > 0
                ? row.voyage_id.trim()
                : voyageId,
            corridorId: row.corridor_id ? String(row.corridor_id) : null,
            crewId: row.crew_id,
            handle: crewInfo.handle,
            displayName: crewInfo.displayName,
            isSkipper: crewInfo.isSkipper,
            avatarColor: crewInfo.avatarColor,
            legNumber: Number(row.leg_number),
            status: row.status as LegRegistrationStatus,
            participationRole: row.participation_role as LegParticipationRole,
            partySize: Number(row.party_size) || 1,
            note: row.note || '',
            updatedAt: row.updated_at,
          };

          const canSeePrivate =
            caller !== null && (caller.isSkipper || caller.id === row.crew_id);
          if (canSeePrivate) {
            const pNote = privateNoteMap.get(row.crew_id);
            if (pNote) {
              rec.privateNote = pNote;
            }
          }
          return [rec];
        }
      );

      return NextResponse.json<LegRegistrationsResponse>(
        { success: true, registrations, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const fallbackRows = listFallbackLegRegistrations(
      legParam === null ? undefined : legParam,
      voyageId
    );
    const registrations: LegRegistrationRecord[] = fallbackRows.flatMap((row) => {
      const account = findFallbackCrewById(row.crewId);
      if (!account) {
        return [];
      }
      const rec: LegRegistrationRecord = {
        id: row.id,
        voyageId: row.voyageId || voyageId,
        corridorId: row.corridorId ?? null,
        crewId: row.crewId,
        handle: account.handle,
        displayName: account.displayName,
        isSkipper: account.isSkipper || isSkipperHandle(account.handle),
        avatarColor: account.avatarColor,
        legNumber: row.legNumber,
        status: row.status,
        participationRole: row.participationRole,
        partySize: row.partySize,
        note: row.note,
        updatedAt: row.updatedAt,
      };
      const canSeePrivate =
        caller !== null && (caller.isSkipper || caller.id === row.crewId);
      if (canSeePrivate) {
        const pNote = getFallbackPrivateNote(row.crewId);
        if (pNote) {
          rec.privateNote = pNote;
        }
      }
      return [rec];
    });

    return NextResponse.json<LegRegistrationsResponse>(
      { success: true, registrations, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error fetching leg registrations:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error loading registrations.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(
  req: NextRequest
): Promise<NextResponse<LegRegistrationsResponse>> {
  try {
    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in to register for a voyage leg.' },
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

    const parsed = UpsertRegistrationSchema.safeParse(body);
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
          message: 'Please check your leg registration details.',
          errors: fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const {
      voyageId: rawVoyageId,
      corridorId: rawCorridorId,
      legNumber,
      status,
      participationRole,
      partySize,
      note,
      privateNote,
    } = parsed.data;
    const voyageId = parseVoyageIdParam(rawVoyageId);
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

    const corridorId = rawCorridorId?.trim() || null;
    if (corridorId && !CORRIDOR_EDGE_MAP.has(corridorId)) {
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
      if (status === 'confirmed' && !caller.isSkipper) {
        const { data: existingRow } = await supabase
          .from('leg_registrations')
          .select('status')
          .eq('crew_id', caller.id)
          .eq('voyage_id', voyageId)
          .eq('leg_number', legNumber)
          .maybeSingle();

        if (existingRow?.status !== 'confirmed') {
          return NextResponse.json(
            { success: false, message: 'Only Skippers can confirm a berth.' },
            { status: 403, headers: NO_STORE_HEADERS }
          );
        }
      }

      const nowIso = new Date().toISOString();
      const { data: upserted, error } = await supabase
        .from('leg_registrations')
        .upsert(
          {
            crew_id: caller.id,
            voyage_id: voyageId,
            corridor_id: corridorId,
            leg_number: legNumber,
            status,
            participation_role: participationRole,
            party_size: partySize,
            note: note || null,
            updated_at: nowIso,
          },
          { onConflict: 'crew_id,voyage_id,leg_number' }
        )
        .select(
          'id, crew_id, leg_number, status, participation_role, party_size, note, updated_at'
        )
        .single();

      if (error || !upserted) {
        console.error('Supabase leg_registrations upsert error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not save leg registration right now.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      let effectivePrivateNote = caller.privateNote;
      if (privateNote !== undefined) {
        const trimmedPrivate = privateNote.trim();
        if (trimmedPrivate.length > 0) {
          const { error: privateNoteErr } = await supabase
            .from('leg_registration_private_notes')
            .upsert(
              {
                crew_id: caller.id,
                contact_or_note: trimmedPrivate,
                updated_at: nowIso,
              },
              { onConflict: 'crew_id' }
            );
          if (privateNoteErr) {
            console.error(
              'Supabase leg_registration_private_notes upsert error:',
              privateNoteErr
            );
            return NextResponse.json(
              {
                success: false,
                message: 'Could not save private skipper note right now.',
              },
              { status: 500, headers: NO_STORE_HEADERS }
            );
          }
          effectivePrivateNote = trimmedPrivate;
        } else {
          const { error: privateNoteErr } = await supabase
            .from('leg_registration_private_notes')
            .delete()
            .eq('crew_id', caller.id);
          if (privateNoteErr) {
            console.error(
              'Supabase leg_registration_private_notes delete error:',
              privateNoteErr
            );
            return NextResponse.json(
              {
                success: false,
                message: 'Could not clear private skipper note right now.',
              },
              { status: 500, headers: NO_STORE_HEADERS }
            );
          }
          effectivePrivateNote = undefined;
        }
      }

      const registration: LegRegistrationRecord = {
        id: upserted.id,
        voyageId,
        corridorId,
        crewId: caller.id,
        handle: caller.handle,
        displayName: caller.displayName,
        isSkipper: caller.isSkipper,
        avatarColor: caller.avatarColor,
        legNumber: Number(upserted.leg_number),
        status: upserted.status as LegRegistrationStatus,
        participationRole: upserted.participation_role as LegParticipationRole,
        partySize: Number(upserted.party_size) || 1,
        note: upserted.note || '',
        updatedAt: upserted.updated_at,
      };
      if (effectivePrivateNote) {
        registration.privateNote = effectivePrivateNote;
      }

      return NextResponse.json<LegRegistrationsResponse>(
        { success: true, registration, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    // Offline fallback mode
    if (status === 'confirmed' && !caller.isSkipper) {
      const existing = listFallbackLegRegistrations(legNumber, voyageId).find(
        (r) => r.crewId === caller.id
      );
      if (existing?.status !== 'confirmed') {
        return NextResponse.json(
          { success: false, message: 'Only Skippers can confirm a berth.' },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }
    }

    const saved = upsertFallbackLegRegistration({
      crewId: caller.id,
      voyageId,
      corridorId,
      legNumber,
      status,
      participationRole,
      partySize,
      note,
    });

    if (privateNote !== undefined) {
      upsertFallbackPrivateNote(caller.id, privateNote);
    }

    const savedPrivateNote = getFallbackPrivateNote(caller.id);
    const registration: LegRegistrationRecord = {
      id: saved.id,
      voyageId: saved.voyageId || voyageId,
      corridorId: saved.corridorId ?? corridorId,
      crewId: caller.id,
      handle: caller.handle,
      displayName: caller.displayName,
      isSkipper: caller.isSkipper,
      avatarColor: caller.avatarColor,
      legNumber: saved.legNumber,
      status: saved.status,
      participationRole: saved.participationRole,
      partySize: saved.partySize,
      note: saved.note,
      updatedAt: saved.updatedAt,
    };
    if (savedPrivateNote) {
      registration.privateNote = savedPrivateNote;
    }

    return NextResponse.json<LegRegistrationsResponse>(
      { success: true, registration, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error saving leg registration:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error saving registration.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
  req: NextRequest
): Promise<NextResponse<LegRegistrationsResponse>> {
  try {
    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in required.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    if (!caller.isSkipper) {
      return NextResponse.json(
        { success: false, message: 'Only Skippers can confirm leg berths.' },
        { status: 403, headers: NO_STORE_HEADERS }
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

    const parsed = PatchRegistrationStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: 'Invalid berth confirmation payload.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { voyageId: rawVoyageId, crewId, legNumber, status } = parsed.data;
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
      if (!UUID_REGEX.test(crewId)) {
        return NextResponse.json(
          { success: false, message: 'Leg registration not found.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      const { data: updated, error } = await supabase
        .from('leg_registrations')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('crew_id', crewId)
        .eq('voyage_id', voyageId)
        .eq('leg_number', legNumber)
        .select(
          'id, crew_id, leg_number, status, participation_role, party_size, note, updated_at'
        )
        .maybeSingle();

      if (error) {
        console.error('Supabase leg_registrations PATCH error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not update berth status.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }
      if (!updated) {
        return NextResponse.json(
          { success: false, message: 'Leg registration not found.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      const [{ data: crewRow }, { data: noteRow }] = await Promise.all([
        supabase
          .from('crew_accounts')
          .select('id, handle, display_name, is_skipper, avatar_color')
          .eq('id', crewId)
          .maybeSingle(),
        supabase
          .from('leg_registration_private_notes')
          .select('contact_or_note')
          .eq('crew_id', crewId)
          .maybeSingle(),
      ]);

      const registration: LegRegistrationRecord = {
        id: updated.id,
        crewId: updated.crew_id,
        handle: crewRow?.handle || 'crew',
        displayName: crewRow?.display_name || 'Crew Member',
        isSkipper: crewRow
          ? Boolean(crewRow.is_skipper) || isSkipperHandle(crewRow.handle)
          : false,
        avatarColor: crewRow?.avatar_color || '#1B576E',
        legNumber: Number(updated.leg_number),
        status: updated.status as LegRegistrationStatus,
        participationRole: updated.participation_role as LegParticipationRole,
        partySize: Number(updated.party_size) || 1,
        note: updated.note || '',
        updatedAt: updated.updated_at,
      };
      if (noteRow?.contact_or_note) {
        registration.privateNote = noteRow.contact_or_note;
      }

      return NextResponse.json<LegRegistrationsResponse>(
        { success: true, registration, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const updated = updateFallbackLegRegistrationStatus(
      crewId,
      legNumber,
      status,
      voyageId
    );
    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Leg registration not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const account = findFallbackCrewById(crewId);
    const pNote = getFallbackPrivateNote(crewId);
    const registration: LegRegistrationRecord = {
      id: updated.id,
      crewId: updated.crewId,
      handle: account?.handle || 'crew',
      displayName: account?.displayName || 'Crew Member',
      isSkipper: account
        ? account.isSkipper || isSkipperHandle(account.handle)
        : false,
      avatarColor: account?.avatarColor || '#1B576E',
      legNumber: updated.legNumber,
      status: updated.status,
      participationRole: updated.participationRole,
      partySize: updated.partySize,
      note: updated.note,
      updatedAt: updated.updatedAt,
    };
    if (pNote) {
      registration.privateNote = pNote;
    }

    return NextResponse.json<LegRegistrationsResponse>(
      { success: true, registration, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error confirming leg berth:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error updating berth status.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  req: NextRequest
): Promise<NextResponse<{ success: boolean; removed?: boolean; fallback?: boolean; message?: string }>> {
  try {
    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in required.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const voyageId = parseVoyageIdParam(req.nextUrl.searchParams.get('voyageId'));
    if (voyageId === 'invalid') {
      return NextResponse.json(
        { success: false, message: 'Invalid voyageId parameter.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const maxLegs = await resolveVoyageMaxLegs(voyageId, supabase);
    const legParam = parseLegParam(req.nextUrl.searchParams.get('leg'), maxLegs);
    if (legParam === null || legParam === 'invalid') {
      return NextResponse.json(
        {
          success: false,
          message: `Query parameter leg (1–${maxLegs}) is required.`,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (supabase) {
      const { data: deleted, error } = await supabase
        .from('leg_registrations')
        .delete()
        .eq('crew_id', caller.id)
        .eq('voyage_id', voyageId)
        .eq('leg_number', legParam)
        .select('id');

      if (error) {
        console.error('Supabase leg_registrations DELETE error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not remove leg registration.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        { success: true, removed: (deleted?.length || 0) > 0, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const removed = deleteFallbackLegRegistration(caller.id, legParam, voyageId);
    return NextResponse.json(
      { success: true, removed, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error deleting leg registration:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error removing registration.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
