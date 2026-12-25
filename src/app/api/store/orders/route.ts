import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/supabase/server';
import { StoreOrderSubmissionSchema } from '@/lib/store-schema';
import { createStoreReservation } from '@/lib/store-persistence';
import type { StoreOrderResponse } from '@/types/store';

export async function POST(req: NextRequest): Promise<NextResponse<StoreOrderResponse>> {
  try {
    // 1. IP extraction & rate limiting (8 reservations / 10 minutes per IP)
    const forwardedFor = req.headers.get('x-forwarded-for');
    const realIp = req.headers.get('x-real-ip');
    const clientIp = (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1';

    if (!checkRateLimit(`store-order:${clientIp}`, 8, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many reservations in a short window. Please wait a few minutes and try again.',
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
          message: 'Invalid JSON request payload.',
        },
        { status: 400 }
      );
    }

    // 3. Honeypot anti-spam check: silently accept and drop if filled
    const rawWebsite = (body as Record<string, unknown>)?.website;
    if (typeof rawWebsite === 'string' && rawWebsite.trim().length > 0) {
      return NextResponse.json(
        {
          success: true,
          message: 'Batch 01 reservation recorded.',
        },
        { status: 200 }
      );
    }

    // 4. Zod schema & canonical catalog validation
    const validation = StoreOrderSubmissionSchema.safeParse(body);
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
          message: 'Please check your reservation details and try again.',
          errors,
        },
        { status: 400 }
      );
    }

    // 5. Dual-table persistence with strict PII separation and server-authoritative pricing
    const { reservation, source } = await createStoreReservation(validation.data);

    return NextResponse.json(
      {
        success: true,
        message: `Locked in for Batch 01! Reservation ${reservation.reservationCode} is on the crew manifest.`,
        reservation,
        source,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/store/orders failed:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Something went wrong saving your reservation. Please try again.',
      },
      { status: 500 }
    );
  }
}
