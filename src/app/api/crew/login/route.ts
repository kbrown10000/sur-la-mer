import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { CrewAuthResponse, CrewProfile } from '@/types/crew';
import {
  buildSessionCookie,
  createSessionTokenForCrew,
  hasSessionSecret,
  isSkipperHandle,
  normalizeHandle,
  pickAvatarColor,
  verifyPassword,
} from '@/lib/crew-auth';
import {
  findFallbackCrewByHandle,
  getFallbackPrivateNote,
  toSafeCrewProfile,
} from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const CrewLoginSchema = z.object({
  handle: z
    .string()
    .max(64, 'Handle is too long.')
    .transform((v) => normalizeHandle(v))
    .refine((v) => v.length >= 2, { message: 'Please enter your handle.' }),
  password: z
    .string()
    .min(1, 'Please enter your password.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  return (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1';
}

export async function POST(
  req: NextRequest
): Promise<NextResponse<CrewAuthResponse>> {
  try {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(`crew-login:${clientIp}`, 20, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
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

    const parsed = CrewLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: 'Please enter both your handle and password.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (!hasSessionSecret()) {
      console.error(
        'Crew login unavailable: CREW_SESSION_SECRET is not configured in production.'
      );
      return NextResponse.json(
        {
          success: false,
          message: 'Crew sign-in is temporarily unavailable. Please try again shortly.',
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const { handle, password } = parsed.data;
    const supabase = getSupabaseServerClient();

    let crew: CrewProfile | null = null;
    let fallback = false;

    if (supabase) {
      const { data: row, error } = await supabase
        .from('crew_accounts')
        .select(
          'id, handle, display_name, password_hash, is_skipper, avatar_color, created_at'
        )
        .eq('handle', handle)
        .maybeSingle();

      if (error) {
        console.error('Supabase crew login error:', error);
        return NextResponse.json(
          { success: false, message: 'Unable to sign in right now.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!row || !verifyPassword(password, row.password_hash)) {
        return NextResponse.json(
          { success: false, message: 'Invalid handle or password.' },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }

      const { data: noteRow } = await supabase
        .from('leg_registration_private_notes')
        .select('contact_or_note')
        .eq('crew_id', row.id)
        .maybeSingle();

      crew = {
        id: row.id,
        handle: row.handle,
        displayName: row.display_name,
        isSkipper: Boolean(row.is_skipper) || isSkipperHandle(row.handle),
        avatarColor: row.avatar_color || pickAvatarColor(row.handle),
        createdAt: row.created_at,
      };
      if (noteRow?.contact_or_note) {
        crew.privateNote = noteRow.contact_or_note;
      }
    } else {
      fallback = true;
      const account = findFallbackCrewByHandle(handle);
      if (!account || !verifyPassword(password, account.passwordHash)) {
        return NextResponse.json(
          { success: false, message: 'Invalid handle or password.' },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }
      const privateNote = getFallbackPrivateNote(account.id);
      crew = {
        ...toSafeCrewProfile(account, privateNote),
        isSkipper: account.isSkipper || isSkipperHandle(account.handle),
      };
    }

    const token = createSessionTokenForCrew({ id: crew.id, handle: crew.handle });
    const res = NextResponse.json<CrewAuthResponse>(
      {
        success: true,
        crew,
        fallback,
        message: `Welcome back, ${crew.displayName}!`,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
    res.cookies.set(buildSessionCookie(token));
    return res;
  } catch (error) {
    console.error('Unexpected error during crew login:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error during sign-in.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
