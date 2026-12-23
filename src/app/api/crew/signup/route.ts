import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { CrewAuthResponse, CrewProfile } from '@/types/crew';
import {
  buildSessionCookie,
  createSessionTokenForCrew,
  hashPassword,
  hasSessionSecret,
  isSkipperHandle,
  isValidHandle,
  normalizeHandle,
  pickAvatarColor,
  verifyInviteCode,
} from '@/lib/crew-auth';
import {
  createFallbackCrewAccount,
  toSafeCrewProfile,
} from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const CrewSignupSchema = z.object({
  handle: z
    .string()
    .max(64, 'Handle is too long.')
    .transform((v) => normalizeHandle(v))
    .refine((v) => isValidHandle(v), {
      message:
        'Handle must be 2–24 characters using letters, numbers, hyphens, or underscores (starting with a letter or number).',
    }),
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(40, 'Display name must be 40 characters or fewer.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
  inviteCode: z
    .string()
    .trim()
    .min(1, 'Boat invite code is required.')
    .max(64, 'Boat invite code is too long.'),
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
    if (!checkRateLimit(`crew-signup:${clientIp}`, 15, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many signup attempts. Please wait a few minutes and try again.',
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

    const parsed = CrewSignupSchema.safeParse(body);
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
          message: 'Please check your signup details.',
          errors: fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { handle, displayName, password, inviteCode } = parsed.data;

    if (!verifyInviteCode(inviteCode)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid boat invite code. Ask Kevin or Jeff for the crew code.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    if (!hasSessionSecret()) {
      console.error(
        'Crew signup unavailable: CREW_SESSION_SECRET is not configured in production.'
      );
      return NextResponse.json(
        {
          success: false,
          message: 'Crew signups are temporarily unavailable. Please try again shortly.',
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const passwordHash = hashPassword(password);
    const skipper = isSkipperHandle(handle);
    const avatarColor = pickAvatarColor(handle);
    const supabase = getSupabaseServerClient();

    let crew: CrewProfile;
    let fallback = false;

    if (supabase) {
      const { data: inserted, error } = await supabase
        .from('crew_accounts')
        .insert({
          handle,
          display_name: displayName,
          password_hash: passwordHash,
          is_skipper: skipper,
          avatar_color: avatarColor,
        })
        .select('id, handle, display_name, is_skipper, avatar_color, created_at')
        .single();

      if (error) {
        if (error.code === '23505') {
          return NextResponse.json(
            {
              success: false,
              message: `Handle @${handle} is already taken. Sign in instead or choose another handle.`,
            },
            { status: 409, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase crew signup error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not create crew account right now.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      crew = {
        id: inserted.id,
        handle: inserted.handle,
        displayName: inserted.display_name,
        isSkipper: Boolean(inserted.is_skipper) || isSkipperHandle(inserted.handle),
        avatarColor: inserted.avatar_color || avatarColor,
        createdAt: inserted.created_at,
      };
    } else {
      fallback = true;
      try {
        const account = createFallbackCrewAccount({
          handle,
          displayName,
          passwordHash,
          isSkipper: skipper,
          avatarColor,
        });
        crew = toSafeCrewProfile(account);
      } catch (err) {
        if (err instanceof Error && err.message === 'DUPLICATE_HANDLE') {
          return NextResponse.json(
            {
              success: false,
              message: `Handle @${handle} is already taken. Sign in instead or choose another handle.`,
            },
            { status: 409, headers: NO_STORE_HEADERS }
          );
        }
        throw err;
      }
    }

    const token = createSessionTokenForCrew({ id: crew.id, handle: crew.handle });
    const res = NextResponse.json<CrewAuthResponse>(
      {
        success: true,
        crew,
        fallback,
        message: `Welcome aboard, ${crew.displayName}!`,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
    res.cookies.set(buildSessionCookie(token));
    return res;
  } catch (error) {
    console.error('Unexpected error during crew signup:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error during signup.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
