import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/supabase/server';
import { StoreVoteSchema } from '@/lib/store-schema';
import { toggleStoreItemVote } from '@/lib/store-persistence';
import type { StoreVoteResponse } from '@/types/store';

export async function POST(req: NextRequest): Promise<NextResponse<StoreVoteResponse>> {
  try {
    const forwardedFor = req.headers.get('x-forwarded-for');
    const realIp = req.headers.get('x-real-ip');
    const clientIp = (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1';

    if (!checkRateLimit(`store-vote:${clientIp}`, 40, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Easy on the helm! Give the vote counter a moment before tapping again.',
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

    const validation = StoreVoteSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: validation.error.issues[0]?.message || 'Invalid vote payload.',
        },
        { status: 400 }
      );
    }

    const { itemSlug, voterKey, action } = validation.data;
    const result = await toggleStoreItemVote(itemSlug, voterKey, action);

    return NextResponse.json(
      {
        success: true,
        itemSlug,
        voteCount: result.voteCount,
        voted: result.voted,
        source: result.source,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/store/votes failed:', error);
    return NextResponse.json(
      { success: false, message: 'Unable to record vote right now.' },
      { status: 500 }
    );
  }
}
