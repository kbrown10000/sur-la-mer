import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCrewFromRequest } from '@/lib/crew-auth';
import { parseVoyageIdParam } from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import { validateTrackerFeedUrl } from '@/lib/tracker-feed-parser';
import {
  getTrackerFeedConfigs,
  parseSafeTrackerJsonBody,
  redactTrackerSyncStatus,
  sanitizeFeedConfigForPublic,
  syncConfiguredTrackerFeeds,
  upsertTrackerFeedConfig,
  verifyTimingSafeBearerSecret,
} from '@/lib/tracker-store';
import { TRACKER_FEED_PROVIDERS } from '@/types/tracker';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };
const MAX_BODY_BYTES = 64 * 1024;

const FeedConfigPatchSchema = z.object({
  provider: z.enum(TRACKER_FEED_PROVIDERS),
  feedUrl: z.string().trim().max(500).nullable().optional(),
  vesselMmsi: z
    .string()
    .trim()
    .regex(/^[0-9]{9}$/, 'Vessel MMSI must be exactly 9 digits.')
    .nullable()
    .optional(),
  activeVoyageId: z.string().trim().max(120).optional(),
  enabled: z.boolean(),
});

const FeedSyncPostSchema = z.object({
  provider: z.enum(TRACKER_FEED_PROVIDERS).optional(),
});

function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  return (
    (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1'
  );
}

/**
 * GET /api/tracker/sync — Strictly Skipper session cookie ONLY.
 * Returns feed configuration state for the Skipper settings UI (never public).
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const crew = await getCrewFromRequest(req);
    if (!crew) {
      return NextResponse.json(
        { success: false, message: 'Skipper session required.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    if (!crew.isSkipper) {
      return NextResponse.json(
        { success: false, message: 'Only Skippers can view tracker feed settings.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const { configs, fallback } = await getTrackerFeedConfigs(supabase);
    return NextResponse.json(
      {
        success: true,
        fallback,
        feeds: configs.map((cfg) => ({
          ...sanitizeFeedConfigForPublic(cfg),
          lastSyncStatus: cfg.lastSyncStatus
            ? redactTrackerSyncStatus(cfg.lastSyncStatus)
            : null,
          feedUrl: cfg.feedUrl,
          vesselMmsi: cfg.vesselMmsi,
        })),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error in GET /api/tracker/sync:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to load tracker feed configuration.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

/**
 * PATCH /api/tracker/sync — STRICTLY Skipper session cookie ONLY.
 * NEVER authorized by CRON_SECRET or TRACKER_WEBHOOK_SECRET!
 */
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  try {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(`tracker-cfg:${clientIp}`, 20, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Rate limit exceeded. Please wait before updating feed settings.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    // Strict Skipper session cookie gate — explicitly ignores Authorization Bearer headers
    const crew = await getCrewFromRequest(req);
    if (!crew) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Skipper session cookie required to modify tracker feed configuration.',
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    if (!crew.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'Only Skippers can modify tracker feed configuration.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const bodyResult = await parseSafeTrackerJsonBody(req, MAX_BODY_BYTES);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, message: bodyResult.message },
        { status: bodyResult.status, headers: NO_STORE_HEADERS }
      );
    }

    const rawData =
      bodyResult.data && typeof bodyResult.data === 'object'
        ? { ...(bodyResult.data as Record<string, unknown>) }
        : bodyResult.data;

    // Normalize empty string feedUrl / vesselMmsi to null for clear-field UX
    if (rawData && typeof rawData === 'object') {
      const obj = rawData as Record<string, unknown>;
      if (typeof obj.feedUrl === 'string' && obj.feedUrl.trim() === '') {
        obj.feedUrl = null;
      }
      if (typeof obj.vesselMmsi === 'string' && obj.vesselMmsi.trim() === '') {
        obj.vesselMmsi = null;
      }
    }

    const parsed = FeedConfigPatchSchema.safeParse(rawData);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || 'Invalid feed configuration.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const data = parsed.data;
    let activeVoyageId: string | undefined;
    if (data.activeVoyageId !== undefined) {
      const parsedVoyageId = parseVoyageIdParam(data.activeVoyageId);
      if (parsedVoyageId === 'invalid') {
        return NextResponse.json(
          { success: false, message: 'Invalid activeVoyageId.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      activeVoyageId = parsedVoyageId;
    }

    let validatedFeedUrl: string | null | undefined = data.feedUrl;
    if (typeof data.feedUrl === 'string' && data.feedUrl.length > 0) {
      const check = validateTrackerFeedUrl(data.feedUrl, data.provider);
      if (!check.ok) {
        return NextResponse.json(
          { success: false, message: check.error },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      validatedFeedUrl = check.url;
    }

    const supabase = getSupabaseServerClient();
    const { config, fallback } = await upsertTrackerFeedConfig(
      {
        provider: data.provider,
        feedUrl: validatedFeedUrl,
        vesselMmsi: data.vesselMmsi,
        activeVoyageId,
        enabled: data.enabled,
      },
      supabase
    );

    return NextResponse.json(
      {
        success: true,
        fallback,
        feed: sanitizeFeedConfigForPublic(config),
        message: `Updated ${data.provider} tracker feed configuration.`,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error in PATCH /api/tracker/sync:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to update tracker feed configuration.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

/**
 * POST /api/tracker/sync — Skipper session cookie OR fail-closed CRON_SECRET / TRACKER_WEBHOOK_SECRET.
 * Runs idempotent external feed sync and deduplicates fixes on (source, external_fix_id).
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(`tracker-sync:${clientIp}`, 20, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Rate limit exceeded. Please wait before syncing tracker feeds again.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    const authHeader = req.headers.get('authorization');
    const cronOrWebhookAuthorized =
      verifyTimingSafeBearerSecret(authHeader, process.env.CRON_SECRET) ||
      verifyTimingSafeBearerSecret(
        authHeader,
        process.env.TRACKER_WEBHOOK_SECRET
      );

    if (!cronOrWebhookAuthorized) {
      const crew = await getCrewFromRequest(req);
      if (!crew) {
        return NextResponse.json(
          {
            success: false,
            message:
              'Skipper authentication or valid bearer sync secret required.',
          },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }
      if (!crew.isSkipper) {
        return NextResponse.json(
          {
            success: false,
            message: 'Only Skippers can trigger external tracker feed sync.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }
    }

    const bodyResult = await parseSafeTrackerJsonBody(req, MAX_BODY_BYTES);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, message: bodyResult.message },
        { status: bodyResult.status, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = FeedSyncPostSchema.safeParse(bodyResult.data ?? {});
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || 'Invalid sync parameters.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const outcome = await syncConfiguredTrackerFeeds({
      supabase,
      provider: parsed.data.provider,
    });

    return NextResponse.json(
      {
        success: true,
        ...outcome,
        message:
          outcome.results.length === 0
            ? 'No enabled external tracker feeds configured.'
            : `Sync complete: ${outcome.totalInserted} new fix(es), ${outcome.totalDeduplicated} duplicate(s) skipped.`,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error in POST /api/tracker/sync:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error syncing tracker feeds.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
