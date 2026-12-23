import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getCrewFromRequest,
  hashPassword,
  normalizeHandle,
} from '@/lib/crew-auth';
import { updateFallbackCrewPasswordHash } from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const ResetPasswordSchema = z.object({
  handle: z
    .string()
    .max(64, 'Crew handle is too long.')
    .transform((v) => normalizeHandle(v))
    .refine((v) => v.length >= 2, { message: 'Valid crew handle is required.' }),
  newPassword: z
    .string()
    .min(6, 'New password must be at least 6 characters.')
    .max(128, 'New password must be 128 characters or fewer.'),
});

export async function POST(
  req: NextRequest
): Promise<NextResponse<{ success: boolean; message: string; fallback?: boolean }>> {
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
        { success: false, message: 'Only Skippers can reset a crew password.' },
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

    const parsed = ResetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid password reset request.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { handle, newPassword } = parsed.data;
    const newHash = hashPassword(newPassword);
    const supabase = getSupabaseServerClient();

    if (supabase) {
      // Rotate ONLY password_hash in place — crew_id, plans, pins, votes, and leg registrations stay intact.
      const { data: updated, error } = await supabase
        .from('crew_accounts')
        .update({ password_hash: newHash })
        .eq('handle', handle)
        .select('id, handle')
        .maybeSingle();

      if (error) {
        console.error('Supabase password reset error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not update password right now.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!updated) {
        return NextResponse.json(
          { success: false, message: `Crew handle @${handle} not found.` },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        {
          success: true,
          fallback: false,
          message: `Password updated in place for @${handle}. All saved routes and leg registrations remain intact.`,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const updated = updateFallbackCrewPasswordHash(handle, newHash);
    if (!updated) {
      return NextResponse.json(
        { success: false, message: `Crew handle @${handle} not found.` },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        fallback: true,
        message: `Password updated in place for @${handle}. All saved routes and leg registrations remain intact.`,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error resetting crew password:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error resetting password.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
