import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/supabase/server';
import {
  LegHostSubmissionSchema,
  getLegHosts,
  upsertLegHost,
} from '@/lib/leg-hosts-store';
import type { LegHostCreateResponse, LegHostsResponse } from '@/types/leg-hosts';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse<LegHostsResponse>> {
  const state = await getLegHosts();
  return NextResponse.json(state, { status: 200 });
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
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: 'Invalid JSON request payload.' },
        { status: 400 }
      );
    }

    // Honeypot anti-spam check
    const rawWebsite = (body as Record<string, unknown>)?.website;
    if (typeof rawWebsite === 'string' && rawWebsite.trim().length > 0) {
      return NextResponse.json(
        { success: true, message: 'Leg sponsorship received.' },
        { status: 200 }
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
        { status: 400 }
      );
    }

    const { host, source } = await upsertLegHost(validation.data);

    return NextResponse.json(
      {
        success: true,
        message: `Leg ${host.legNumber} is now hosted as "${host.title}"! Copy the invite link to rally your circle.`,
        host,
        source,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/legs/hosts failed:', error);
    return NextResponse.json(
      { success: false, message: 'Unable to save leg sponsorship right now.' },
      { status: 500 }
    );
  }
}
