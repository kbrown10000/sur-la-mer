import { NextResponse } from 'next/server';
import { getSupabaseServerClient, getFallbackRosterEntries } from '@/lib/supabase/server';
import { RosterEntry, RosterListResponse } from '@/types/rsvp';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse<RosterListResponse>> {
  try {
    const supabase = getSupabaseServerClient();

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('roster_entries')
          .select('id, display_name, participation_type, port_slugs, party_size, sailing_experience, hype_note, status, created_at')
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const entries: RosterEntry[] = data.map((row) => ({
            id: row.id,
            display_name: row.display_name,
            participation_type: row.participation_type,
            port_slugs: row.port_slugs,
            party_size: row.party_size,
            sailing_experience: row.sailing_experience,
            hype_note: row.hype_note,
            status: row.status,
            created_at: row.created_at,
          }));

          return NextResponse.json(
            {
              success: true,
              count: entries.length,
              entries,
              fallback: false,
            },
            {
              status: 200,
              headers: {
                'Cache-Control': 'no-store, max-age=0',
              },
            }
          );
        }
      } catch (err) {
        console.warn('Supabase query failed, falling back to local seed data:', err);
      }
    }

    // Graceful offline fallback with seeded skipper data and any runtime entries
    const fallbackEntries = getFallbackRosterEntries();

    return NextResponse.json(
      {
        success: true,
        count: fallbackEntries.length,
        entries: fallbackEntries,
        fallback: true,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  } catch (error) {
    console.error('Error fetching roster:', error);
    const fallbackEntries = getFallbackRosterEntries();
    return NextResponse.json(
      {
        success: true,
        count: fallbackEntries.length,
        entries: fallbackEntries,
        fallback: true,
      },
      { status: 200 }
    );
  }
}
