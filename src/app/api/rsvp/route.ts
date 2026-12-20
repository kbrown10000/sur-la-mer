import { NextRequest, NextResponse } from 'next/server';
import { RsvpSubmissionSchema } from '@/lib/rsvp-schema';
import {
  getSupabaseServerClient,
  addFallbackRosterEntry,
  checkRateLimit,
} from '@/lib/supabase/server';
import { RosterEntry, RsvpSubmissionResponse } from '@/types/rsvp';

export async function POST(req: NextRequest): Promise<NextResponse<RsvpSubmissionResponse>> {
  try {
    // 1. IP extraction & Rate Limiting (5 requests / 10 minutes)
    const forwardedFor = req.headers.get('x-forwarded-for');
    const realIp = req.headers.get('x-real-ip');
    const clientIp = (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1';

    if (!checkRateLimit(clientIp, 5, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Rate limit exceeded. Please wait a few minutes before submitting another RSVP.',
        },
        { status: 429 }
      );
    }

    // 2. Parse JSON body
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid JSON request payload',
        },
        { status: 400 }
      );
    }

    // 3. Honeypot Anti-Spam Check: If 'website' has any value, drop silently with 200 OK
    const rawWebsite = (body as Record<string, unknown>)?.website;
    if (typeof rawWebsite === 'string' && rawWebsite.trim().length > 0) {
      return NextResponse.json(
        {
          success: true,
          message: 'RSVP received successfully.',
        },
        { status: 200 }
      );
    }

    // 4. Zod Schema Validation
    const validationResult = RsvpSubmissionSchema.safeParse(body);
    if (!validationResult.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of validationResult.error.issues) {
        const path = issue.path.join('.') || 'general';
        if (!fieldErrors[path]) {
          fieldErrors[path] = [];
        }
        fieldErrors[path].push(issue.message);
      }

      return NextResponse.json(
        {
          success: false,
          message: 'Validation failed',
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // 5. Try Supabase Service Role Insertion (Dual-Table Insert)
    const supabase = getSupabaseServerClient();

    if (supabase) {
      try {
        // Step A: Insert public roster entry (NO PII)
        const { data: rosterData, error: rosterError } = await supabase
          .from('roster_entries')
          .insert({
            display_name: data.displayName,
            participation_type: data.participationType,
            port_slugs: data.portSlugs,
            party_size: data.partySize,
            sailing_experience: data.sailingExperience || null,
            hype_note: data.hypeNote || null,
            status: 'interested',
          })
          .select()
          .single();

        if (rosterError || !rosterData) {
          console.error('Supabase roster insert failed, falling back to memory store:', rosterError);
          // Fall through to fallback engine below
        } else {
          // Step B: Insert private contacts entry (STRICT PII ISOLATION)
          const { error: contactError } = await supabase.from('rsvp_contacts').insert({
            roster_entry_id: rosterData.id,
            email: data.email,
            phone: data.phone || null,
            private_notes: data.privateNotes || null,
          });

          if (contactError) {
            console.error('Supabase contact insert warning:', contactError);
          }

          const entry: RosterEntry = {
            id: rosterData.id,
            display_name: rosterData.display_name,
            participation_type: rosterData.participation_type,
            port_slugs: rosterData.port_slugs,
            party_size: rosterData.party_size,
            sailing_experience: rosterData.sailing_experience,
            hype_note: rosterData.hype_note,
            status: rosterData.status,
            created_at: rosterData.created_at,
          };

          return NextResponse.json(
            {
              success: true,
              entry,
              fallback: false,
              message: 'Berth interest confirmed! Welcome aboard the expedition roster.',
            },
            { status: 201 }
          );
        }
      } catch (err) {
        console.error('Supabase error during RSVP submission:', err);
        // Fall through to in-memory fallback
      }
    }

    // 6. Graceful In-Memory Fallback Engine (when Supabase credentials are missing or unreachable)
    const fallbackEntry: RosterEntry = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `fallback-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      display_name: data.displayName,
      participation_type: data.participationType,
      port_slugs: data.portSlugs,
      party_size: data.partySize,
      sailing_experience: data.sailingExperience || null,
      hype_note: data.hypeNote || null,
      status: 'interested',
      created_at: new Date().toISOString(),
    };

    addFallbackRosterEntry(fallbackEntry);

    return NextResponse.json(
      {
        success: true,
        entry: fallbackEntry,
        fallback: true,
        message: 'RSVP recorded in demo/offline mode. (Database disconnected)',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Unexpected error handling RSVP submission:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'An unexpected internal error occurred. Please try again.',
      },
      { status: 500 }
    );
  }
}
