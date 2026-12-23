import { NextRequest, NextResponse } from 'next/server';
import type { CrewAuthResponse } from '@/types/crew';
import { getCrewFromRequest } from '@/lib/crew-auth';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest
): Promise<NextResponse<CrewAuthResponse>> {
  try {
    const crew = await getCrewFromRequest(req);
    return NextResponse.json<CrewAuthResponse>(
      {
        success: true,
        crew,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  } catch (error) {
    console.error('Error reading crew session:', error);
    return NextResponse.json<CrewAuthResponse>(
      {
        success: true,
        crew: null,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  }
}
