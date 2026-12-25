import { NextResponse } from 'next/server';
import { getStoreState } from '@/lib/store-persistence';
import type { StoreStateResponse } from '@/types/store';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse<StoreStateResponse>> {
  const state = await getStoreState();
  return NextResponse.json(state, { status: 200 });
}
