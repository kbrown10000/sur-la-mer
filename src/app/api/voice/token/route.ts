import { NextRequest, NextResponse } from 'next/server';
import { getCrewFromRequest } from '@/lib/crew-auth';
import { VOICE_GUIDE_MODEL, VOICE_GUIDE_VOICE } from '@/lib/voice-guide-prompt';

export const dynamic = 'force-dynamic';

const GEMINI_AUTH_TOKENS_URL =
  'https://generativelanguage.googleapis.com/v1alpha/auth_tokens';

const TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes session window
const NEW_SESSION_TTL_MS = 2 * 60 * 1000; // 2 minutes to open WebSocket
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_MINTS = 15;

declare global {
  // eslint-disable-next-line no-var
  var __surLaMerVoiceTokenRateLimits: Map<string, number[]> | undefined;
}

function getRateLimitMap(): Map<string, number[]> {
  if (!globalThis.__surLaMerVoiceTokenRateLimits) {
    globalThis.__surLaMerVoiceTokenRateLimits = new Map<string, number[]>();
  }
  return globalThis.__surLaMerVoiceTokenRateLimits;
}

function checkCrewRateLimit(crewId: string): boolean {
  const map = getRateLimitMap();
  const now = Date.now();
  const recent = (map.get(crewId) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_MINTS) {
    map.set(crewId, recent);
    return false;
  }
  recent.push(now);
  map.set(crewId, recent);
  return true;
}

function getGeminiLiveApiKey(): string | null {
  const candidates = [
    process.env.GEMINI_LIVE_API_KEY,
    process.env.GEMINI_API_KEY_LIVE,
    process.env.GEMINI_API_KEY,
  ];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

export interface VoiceTokenResponse {
  success: boolean;
  token?: string;
  model?: string;
  voiceName?: string;
  expiresAt?: string;
  crew?: {
    handle: string;
    displayName: string;
  };
  error?: string;
}

export async function POST(
  req: NextRequest
): Promise<NextResponse<VoiceTokenResponse>> {
  const crew = await getCrewFromRequest(req);
  if (!crew) {
    return NextResponse.json<VoiceTokenResponse>(
      {
        success: false,
        error: 'Sign in with your crew account to start the Voice Guide.',
      },
      {
        status: 401,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  }

  if (!checkCrewRateLimit(crew.id)) {
    return NextResponse.json<VoiceTokenResponse>(
      {
        success: false,
        error: 'Too many voice sessions started recently. Please wait a few minutes and try again.',
      },
      {
        status: 429,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  }

  const apiKey = getGeminiLiveApiKey();
  if (!apiKey) {
    return NextResponse.json<VoiceTokenResponse>(
      {
        success: false,
        error: 'Voice Guide is not configured on this deployment yet (missing GEMINI_LIVE_API_KEY).',
      },
      {
        status: 503,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  }

  const now = Date.now();
  const expireTime = new Date(now + TOKEN_TTL_MS).toISOString();
  const newSessionExpireTime = new Date(now + NEW_SESSION_TTL_MS).toISOString();

  try {
    const upstream = await fetch(
      `${GEMINI_AUTH_TOKENS_URL}?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uses: 1,
          expireTime,
          newSessionExpireTime,
        }),
        cache: 'no-store',
      }
    );

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      console.error('Gemini Live ephemeral token error:', upstream.status, errText.slice(0, 200));
      return NextResponse.json<VoiceTokenResponse>(
        {
          success: false,
          error: 'Could not start a live voice session right now. Please try again in a moment.',
        },
        {
          status: 502,
          headers: { 'Cache-Control': 'no-store, max-age=0' },
        }
      );
    }

    const data = (await upstream.json()) as { name?: unknown };
    if (typeof data.name !== 'string' || !data.name.trim()) {
      return NextResponse.json<VoiceTokenResponse>(
        {
          success: false,
          error: 'Voice service returned an invalid session token.',
        },
        {
          status: 502,
          headers: { 'Cache-Control': 'no-store, max-age=0' },
        }
      );
    }

    return NextResponse.json<VoiceTokenResponse>(
      {
        success: true,
        token: data.name,
        model: VOICE_GUIDE_MODEL,
        voiceName: VOICE_GUIDE_VOICE,
        expiresAt: expireTime,
        crew: {
          handle: crew.handle,
          displayName: crew.displayName,
        },
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  } catch (error) {
    console.error('Failed to mint Gemini Live ephemeral token:', error);
    return NextResponse.json<VoiceTokenResponse>(
      {
        success: false,
        error: 'Network error while connecting to the voice service.',
      },
      {
        status: 502,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  }
}
