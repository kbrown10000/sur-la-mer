import { NextRequest, NextResponse } from 'next/server';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { resolveKnownVoyageById } from '@/data/network/voyage-presets';
import { runPassageWeatherWatch } from '@/lib/passage-watch';
import { parseVoyageIdParam } from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import {
  isForbiddenTrackerProtoKey,
  redactTrackerSyncStatus,
  syncConfiguredTrackerFeeds,
  verifyTimingSafeBearerSecret,
} from '@/lib/tracker-store';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

const ALLOWED_QUERY_KEYS = new Set(['voyageId', 'corridorId', 'dryRun']);

function sanitizeCronErrorMessage(raw: string): string {
  const preScrubbed = raw
    .replace(
      /\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d{1,5})?\/[^\s"'<>)]+/gi,
      '[redacted-url]'
    )
    .replace(
      /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\/[^\s"'<>)]+/gi,
      '[redacted-url]'
    )
    .replace(/\blocalhost(?::\d{1,5})?\/[^\s"'<>)]+/gi, '[redacted-url]')
    .replace(/\/Feed\/Share\/[^\s"'<>)]+/gi, '[redacted-url]');
  return redactTrackerSyncStatus(preScrubbed);
}

/**
 * Dedicated Vercel Cron endpoint (`GET /api/cron/passage-watch`).
 * Strictly fail-closed Bearer CRON_SECRET auth (never cookies or unauthenticated runs).
 * Runs idempotent satellite tracker feed sync + deteriorating 48h corridor weather watch.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  // 1. Fail-closed Bearer CRON_SECRET authentication
  const isAuthorized = verifyTimingSafeBearerSecret(
    req.headers.get('authorization'),
    process.env.CRON_SECRET
  );

  if (!isAuthorized) {
    return NextResponse.json(
      {
        success: false,
        message: 'Unauthorized. Valid Bearer CRON_SECRET (>= 16 chars) is required.',
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  // 2. Strict query parameter validation & prototype-pollution defense
  const { searchParams } = req.nextUrl;
  for (const [key, value] of searchParams.entries()) {
    if (
      isForbiddenTrackerProtoKey(key) ||
      isForbiddenTrackerProtoKey(value) ||
      !ALLOWED_QUERY_KEYS.has(key)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid or disallowed query parameter.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  let validatedVoyageId: string | undefined;
  const rawVoyageId = searchParams.get('voyageId');
  if (rawVoyageId !== null && rawVoyageId.trim() !== '') {
    const parsedVoyage = parseVoyageIdParam(rawVoyageId);
    if (parsedVoyage === 'invalid' || !resolveKnownVoyageById(parsedVoyage)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unrecognized or invalid voyageId query parameter.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    validatedVoyageId = parsedVoyage;
  }

  let validatedCorridorId: string | undefined;
  const rawCorridorId = searchParams.get('corridorId');
  if (rawCorridorId !== null && rawCorridorId.trim() !== '') {
    const trimmedCorridor = rawCorridorId.trim();
    if (
      isForbiddenTrackerProtoKey(trimmedCorridor) ||
      !CORRIDOR_EDGE_MAP.has(trimmedCorridor)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unrecognized or invalid corridorId query parameter.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    validatedCorridorId = trimmedCorridor;
  }

  let dryRun = false;
  const rawDryRun = searchParams.get('dryRun');
  if (rawDryRun !== null && rawDryRun.trim() !== '') {
    const lower = rawDryRun.trim().toLowerCase();
    if (lower === '1' || lower === 'true') {
      dryRun = true;
    } else if (lower === '0' || lower === 'false') {
      dryRun = false;
    } else {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid dryRun parameter; expected 1, 0, true, or false.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  const ranAtIso = new Date().toISOString();
  const supabase = getSupabaseServerClient();

  try {
    // Step 1: Idempotent satellite tracker feed sync with strict status redaction
    const rawSync = await syncConfiguredTrackerFeeds({ supabase });
    const trackerSync = {
      syncedAt: rawSync.syncedAt,
      totalInserted: rawSync.totalInserted,
      totalDeduplicated: rawSync.totalDeduplicated,
      results: rawSync.results.map((item) => ({
        provider: item.provider,
        status: item.status,
        insertedCount: item.insertedCount,
        deduplicatedCount: item.deduplicatedCount,
        message: sanitizeCronErrorMessage(item.message),
      })),
    };

    // Step 2 & 3: Deteriorating weather window watch & deduplicated advisory persistence
    const watchOutcome = await runPassageWeatherWatch({
      supabase,
      voyageId: validatedVoyageId,
      corridorId: validatedCorridorId,
      dryRun,
      ranAtIso,
    });

    if (!watchOutcome.ok) {
      return NextResponse.json(
        {
          success: false,
          message: 'Failed to persist deteriorating weather advisory.',
          error: sanitizeCronErrorMessage(watchOutcome.persistenceError),
          ranAtIso,
          trackerSync,
          weatherWatch: watchOutcome.weatherWatch,
        },
        { status: 502, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        ranAtIso,
        trackerSync,
        weatherWatch: watchOutcome.weatherWatch,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    const safeMsg =
      sanitizeCronErrorMessage(
        err instanceof Error ? err.message : 'Passage watch cron failed.'
      ) || 'Passage watch cron failed.';
    return NextResponse.json(
      {
        success: false,
        message: safeMsg,
        ranAtIso,
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
