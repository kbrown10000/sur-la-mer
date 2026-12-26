import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  BOTTLE_CATEGORIES,
  SEEDED_BOTTLES,
  type BottleCategory,
  type MessageBottle,
} from '@/data/cockpit-arcade';
import { sanitizeBottleField } from '@/lib/cockpit-arcade';
import { checkRateLimit } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const MAX_STORED_BOTTLES = 60;

// Ephemeral in-memory toast store seeded with starter crew bottles (combined with client localStorage).
let bottleStore: MessageBottle[] = [...SEEDED_BOTTLES];

const BottleSubmissionSchema = z.object({
  author: z.string().trim().min(2, 'Please include your name.').max(50),
  homePort: z.string().trim().max(50).optional().default('At Sea'),
  category: z.enum(BOTTLE_CATEGORIES as [BottleCategory, ...BottleCategory[]]).default('Cockpit Toast'),
  message: z.string().trim().min(6, 'Please write a short note before tossing the bottle.').max(280),
});

export async function GET() {
  return NextResponse.json(
    {
      success: true,
      count: bottleStore.length,
      bottles: bottleStore,
    },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'unknown';

    const allowed = checkRateLimit(`bottles:${ip}`, 10, 60_000);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many bottles tossed at once—take a breath and try again in a minute.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = BottleSubmissionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid bottle message.',
        },
        { status: 400 }
      );
    }

    const newBottle: MessageBottle = {
      id: `bottle-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author: sanitizeBottleField(parsed.data.author, 50),
      homePort: sanitizeBottleField(parsed.data.homePort || 'At Sea', 50) || 'At Sea',
      category: parsed.data.category,
      message: sanitizeBottleField(parsed.data.message, 280),
      createdAt: new Date().toISOString(),
    };

    bottleStore = [newBottle, ...bottleStore].slice(0, MAX_STORED_BOTTLES);

    return NextResponse.json(
      {
        success: true,
        bottle: newBottle,
        count: bottleStore.length,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Could not read bottle payload. Please send valid JSON.' },
      { status: 400 }
    );
  }
}
