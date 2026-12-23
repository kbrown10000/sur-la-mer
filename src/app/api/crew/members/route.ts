import { NextRequest, NextResponse } from 'next/server';
import type { CrewMembersResponse, CrewProfile } from '@/types/crew';
import { getCrewFromRequest, isSkipperHandle, pickAvatarColor } from '@/lib/crew-auth';
import {
  getFallbackPrivateNote,
  listFallbackCrewAccounts,
  toSafeCrewProfile,
} from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

export async function GET(
  req: NextRequest
): Promise<NextResponse<CrewMembersResponse>> {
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
        { success: false, message: 'Skipper privileges required.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const [{ data: rows, error }, { data: notesRows }] = await Promise.all([
        supabase
          .from('crew_accounts')
          .select('id, handle, display_name, is_skipper, avatar_color, created_at')
          .order('created_at', { ascending: true }),
        supabase
          .from('leg_registration_private_notes')
          .select('crew_id, contact_or_note'),
      ]);

      if (error) {
        console.error('Supabase crew members fetch error:', error);
        return NextResponse.json(
          { success: false, message: 'Failed to load crew directory.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const noteMap = new Map<string, string>();
      for (const n of notesRows || []) {
        if (n.contact_or_note) {
          noteMap.set(n.crew_id, n.contact_or_note);
        }
      }

      const members: CrewProfile[] = (rows || []).map((row) => {
        const profile: CrewProfile = {
          id: row.id,
          handle: row.handle,
          displayName: row.display_name,
          isSkipper: Boolean(row.is_skipper) || isSkipperHandle(row.handle),
          avatarColor: row.avatar_color || pickAvatarColor(row.handle),
          createdAt: row.created_at,
        };
        const privateNote = noteMap.get(row.id);
        if (privateNote) {
          profile.privateNote = privateNote;
        }
        return profile;
      });

      return NextResponse.json<CrewMembersResponse>(
        { success: true, members, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const members = listFallbackCrewAccounts().map((account) => ({
      ...toSafeCrewProfile(account, getFallbackPrivateNote(account.id)),
      isSkipper: account.isSkipper || isSkipperHandle(account.handle),
    }));

    return NextResponse.json<CrewMembersResponse>(
      { success: true, members, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error listing crew members:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error loading crew members.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
