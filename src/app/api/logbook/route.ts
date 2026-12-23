import { NextRequest, NextResponse } from 'next/server';
import {
  LogbookListResponse,
  LogbookSubmissionResponse,
  VoyageDispatch,
} from '@/types/logbook';
import { LogbookSubmissionSchema } from '@/lib/logbook-schema';
import {
  addFallbackLogbookDispatch,
  getFallbackLogbookDispatches,
  getNextLogNumber,
} from '@/lib/logbook-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import { getCrewFromRequest } from '@/lib/crew-auth';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse<LogbookListResponse>> {
  try {
    const supabase = getSupabaseServerClient();

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('voyage_dispatches')
          .select(
            'id, log_number, title, author, role, category, published_at, location_label, formatted_coords, cumulative_nm, wind_telemetry, sea_state, barometer_hpa, source, summary, body, image_url, image_alt, port_slug'
          )
          .order('published_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const dispatches: VoyageDispatch[] = data.map((row) => ({
            id: row.id,
            logNumber: row.log_number,
            title: row.title,
            author: row.author,
            role: row.role,
            category: row.category,
            publishedAt: row.published_at,
            locationLabel: row.location_label,
            formattedCoords: row.formatted_coords,
            cumulativeNM: Number(row.cumulative_nm) || 0,
            windTelemetry: row.wind_telemetry,
            seaState: row.sea_state,
            barometerHpa: Number(row.barometer_hpa) || 1016,
            source: row.source || 'Captain Desk',
            summary: row.summary,
            body: row.body,
            imageUrl: row.image_url || undefined,
            imageAlt: row.image_alt || undefined,
            portSlug: row.port_slug || undefined,
          }));

          return NextResponse.json(
            {
              success: true,
              count: dispatches.length,
              dispatches,
              fallback: false,
            },
            {
              status: 200,
              headers: { 'Cache-Control': 'no-store, max-age=0' },
            }
          );
        }
      } catch (err) {
        console.warn('Supabase voyage_dispatches query fell back to local seed:', err);
      }
    }

    const fallbackDispatches = getFallbackLogbookDispatches();
    return NextResponse.json(
      {
        success: true,
        count: fallbackDispatches.length,
        dispatches: fallbackDispatches,
        fallback: true,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  } catch (error) {
    console.error('Error fetching logbook dispatches:', error);
    const fallbackDispatches = getFallbackLogbookDispatches();
    return NextResponse.json(
      {
        success: true,
        count: fallbackDispatches.length,
        dispatches: fallbackDispatches,
        fallback: true,
      },
      { status: 200 }
    );
  }
}

export async function POST(
  req: NextRequest
): Promise<NextResponse<LogbookSubmissionResponse>> {
  try {
    const forwardedFor = req.headers.get('x-forwarded-for');
    const realIp = req.headers.get('x-real-ip');
    const clientIp =
      (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1';

    if (!checkRateLimit(`logbook:${clientIp}`, 10, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Rate limit exceeded. Please wait before posting another dispatch.',
        },
        { status: 429, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const crew = await getCrewFromRequest(req);
      if (!crew) {
        return NextResponse.json(
          {
            success: false,
            message: 'Sign in with a Skipper handle to publish to the Captain’s Logbook.',
          },
          { status: 401, headers: { 'Cache-Control': 'no-store, max-age=0' } }
        );
      }
      if (!crew.isSkipper) {
        return NextResponse.json(
          {
            success: false,
            message: 'Only Skippers (kevin or jeff) can publish to the Captain’s Logbook.',
          },
          { status: 403, headers: { 'Cache-Control': 'no-store, max-age=0' } }
        );
      }
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: 'Invalid JSON request payload' },
        { status: 400 }
      );
    }

    const rawWebsite = (body as Record<string, unknown>)?.website;
    if (typeof rawWebsite === 'string' && rawWebsite.trim().length > 0) {
      return NextResponse.json(
        { success: true, message: 'Dispatch received.' },
        { status: 200 }
      );
    }

    const parsed = LogbookSubmissionSchema.safeParse(body);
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
          message: 'Validation failed',
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const nowIso = new Date().toISOString();
    const logNumber = getNextLogNumber();

    if (supabase) {
      try {
        let liveLogNumber = logNumber;
        const { count } = await supabase
          .from('voyage_dispatches')
          .select('*', { count: 'exact', head: true });
        if (typeof count === 'number' && Number.isFinite(count)) {
          liveLogNumber = `LOG #${String(count + 1).padStart(3, '0')}`;
        }

        const { data: inserted, error } = await supabase
          .from('voyage_dispatches')
          .insert({
            log_number: liveLogNumber,
            title: data.title,
            author: data.author,
            role: data.role,
            category: data.category,
            published_at: nowIso,
            location_label: data.locationLabel,
            formatted_coords: data.formattedCoords,
            cumulative_nm: Math.round(data.cumulativeNM),
            wind_telemetry: data.windTelemetry,
            sea_state: data.seaState,
            barometer_hpa: Math.round(data.barometerHpa),
            source: data.source,
            summary: data.summary,
            body: data.body,
            port_slug: data.portSlug || null,
          })
          .select()
          .single();

        if (error) {
          console.warn('Supabase voyage_dispatches insert error, falling back:', error);
        }

        if (!error && inserted) {
          const dispatch: VoyageDispatch = {
            id: inserted.id,
            logNumber: inserted.log_number,
            title: inserted.title,
            author: inserted.author,
            role: inserted.role,
            category: inserted.category,
            publishedAt: inserted.published_at,
            locationLabel: inserted.location_label,
            formattedCoords: inserted.formatted_coords,
            cumulativeNM: Number(inserted.cumulative_nm) || 0,
            windTelemetry: inserted.wind_telemetry,
            seaState: inserted.sea_state,
            barometerHpa: Number(inserted.barometer_hpa) || 1016,
            source: inserted.source || 'Captain Desk',
            summary: inserted.summary,
            body: inserted.body,
            portSlug: inserted.port_slug || undefined,
          };

          return NextResponse.json(
            {
              success: true,
              dispatch,
              fallback: false,
              message: 'Ship’s log dispatch published to live voyage feed.',
            },
            { status: 201 }
          );
        }
      } catch (err) {
        console.warn('Supabase voyage_dispatches insert fell back to memory store:', err);
      }
    }

    const fallbackDispatch: VoyageDispatch = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `dispatch-${Date.now()}`,
      logNumber,
      title: data.title,
      author: data.author,
      role: data.role,
      category: data.category,
      publishedAt: nowIso,
      locationLabel: data.locationLabel,
      formattedCoords: data.formattedCoords,
      cumulativeNM: data.cumulativeNM,
      windTelemetry: data.windTelemetry,
      seaState: data.seaState,
      barometerHpa: data.barometerHpa,
      source: data.source,
      summary: data.summary,
      body: data.body,
      portSlug: data.portSlug,
    };

    addFallbackLogbookDispatch(fallbackDispatch);

    return NextResponse.json(
      {
        success: true,
        dispatch: fallbackDispatch,
        fallback: true,
        message: 'Captain’s dispatch logged to active session feed.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Unexpected error publishing logbook dispatch:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error publishing dispatch.' },
      { status: 500 }
    );
  }
}
