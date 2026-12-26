import { NextRequest, NextResponse } from 'next/server';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import {
  isRecognizedVoyageId,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
} from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import {
  LegHostSubmissionSchema,
  getLegHosts,
  upsertLegHost,
} from '@/lib/leg-hosts-store';
import type { LegHostCreateResponse, LegHostsResponse } from '@/types/leg-hosts';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

export async function GET(): Promise<NextResponse<LegHostsResponse>>;
export async function GET(req: NextRequest): Promise<NextResponse<LegHostsResponse>>;
export async function GET(
  req?: NextRequest
): Promise<NextResponse<LegHostsResponse>> {
  const rawVoyageId = req?.nextUrl?.searchParams.get('voyageId');
  let effectiveVoyageId: string = FLAGSHIP_VOYAGE_ID;

  if (rawVoyageId !== null && rawVoyageId !== undefined && rawVoyageId.trim() !== '') {
    const trimmed = rawVoyageId.trim();
    if (trimmed === 'all') {
      effectiveVoyageId = 'all';
    } else {
      const parsed = parseVoyageIdParam(trimmed);
      if (parsed === 'invalid') {
        return NextResponse.json(
          {
            success: false,
            hosts: [],
            source: 'fallback',
            message: 'Invalid voyageId query parameter.',
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      effectiveVoyageId = parsed;
    }
  }

  const state = await getLegHosts(effectiveVoyageId);
  return NextResponse.json(state, { status: 200, headers: NO_STORE_HEADERS });
}

export async function POST(req: NextRequest): Promise<NextResponse<LegHostCreateResponse>> {
  try {
    const forwardedFor = req.headers.get('x-forwarded-for');
    const realIp = req.headers.get('x-real-ip');
    const clientIp = (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1';

    if (!checkRateLimit(`leg-host:${clientIp}`, 8, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many leg host requests in a short window. Please wait a few minutes.',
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

    // Honeypot anti-spam check
    const rawWebsite = (body as Record<string, unknown>)?.website;
    if (typeof rawWebsite === 'string' && rawWebsite.trim().length > 0) {
      return NextResponse.json(
        { success: true, message: 'Leg sponsorship received.' },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const validation = LegHostSubmissionSchema.safeParse(body);
    if (!validation.success) {
      const errors: Record<string, string[]> = {};
      for (const issue of validation.error.issues) {
        const key = issue.path.join('.') || 'general';
        if (!errors[key]) errors[key] = [];
        errors[key].push(issue.message);
      }
      return NextResponse.json(
        {
          success: false,
          message: 'Please check your leg host details and try again.',
          errors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const rawVoyageId = validation.data.voyageId;
    if (rawVoyageId && rawVoyageId.trim() === 'all') {
      return NextResponse.json(
        {
          success: false,
          message: 'Please choose a specific voyage to host a leg.',
          errors: { voyageId: ['Cannot host a leg under voyageId "all".'] },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsedVoyageId = parseVoyageIdParam(rawVoyageId);
    if (parsedVoyageId === 'invalid') {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid voyageId.',
          errors: { voyageId: ['Invalid voyageId format.'] },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const corridorId = validation.data.corridorId?.trim() || null;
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
    const recognized = await isRecognizedVoyageId(parsedVoyageId, supabase);
    if (!recognized) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unknown voyage or saved scenario ID.',
          errors: { voyageId: ['Voyage ID is not recognized.'] },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const maxLegs = await resolveVoyageMaxLegs(parsedVoyageId, supabase, corridorId);
    if (validation.data.legNumber > maxLegs) {
      return NextResponse.json(
        {
          success: false,
          message: `Leg must be between 1 and ${maxLegs} for this voyage.`,
          errors: { legNumber: [`Leg must be between 1 and ${maxLegs}.`] },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { host, source } = await upsertLegHost({
      ...validation.data,
      voyageId: parsedVoyageId,
      corridorId,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Leg ${host.legNumber} is now hosted as "${host.title}"! Copy the invite link to rally your circle.`,
        host,
        source,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('POST /api/legs/hosts failed:', error);
    return NextResponse.json(
      { success: false, message: 'Unable to save leg sponsorship right now.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
