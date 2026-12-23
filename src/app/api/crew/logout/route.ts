import { NextResponse } from 'next/server';
import { buildClearSessionCookie } from '@/lib/crew-auth';

export const dynamic = 'force-dynamic';

export async function POST(): Promise<NextResponse<{ success: boolean }>> {
  const res = NextResponse.json(
    { success: true },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    }
  );
  res.cookies.set(buildClearSessionCookie());
  return res;
}
