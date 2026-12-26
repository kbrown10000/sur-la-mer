import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { getCrewFromRequest } from '@/lib/crew-auth';
import { DISPATCH_CATEGORIES } from '@/lib/logbook-schema';
import {
  addFallbackLogbookDispatch,
  getNextLogNumber,
} from '@/lib/logbook-store';
import { formatDDM } from '@/lib/nautical-gpx';
import { parseVoyageIdParam } from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import {
  clampDispatchBarometerHpa,
  insertVesselPosition,
  mapTrackerSourceToDispatchSource,
  normalizeExternalFixId,
  parseSafeTrackerJsonBody,
  verifyTimingSafeBearerSecret,
} from '@/lib/tracker-store';
import type { VoyageDispatch } from '@/types/logbook';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import {
  TRACKER_SOURCES,
  VESSEL_OPERATIONAL_STATUSES,
  type VesselPositionFix,
} from '@/types/tracker';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };
const MAX_BODY_BYTES = 64 * 1024;
const CANONICAL_PORT_SLUG_SET = new Set<string>(CANONICAL_PORT_SLUGS);

const TrackerPositionCreateSchema = z.object({
  voyageId: z.string().trim().max(120).optional(),
  corridorId: z.string().trim().max(120).nullable().optional(),
  recordedAt: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), {
      message: 'recordedAt must be a valid ISO timestamp.',
    })
    .optional(),
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
  sogKts: z.coerce.number().finite().min(0).max(40).nullable().optional(),
  cogDeg: z.coerce.number().finite().min(0).max(360).nullable().optional(),
  twsKts: z.coerce.number().finite().min(0).max(120).nullable().optional(),
  twdDeg: z.coerce.number().finite().min(0).max(360).nullable().optional(),
  barometerHpa: z.coerce
    .number()
    .finite()
    .min(870)
    .max(1080)
    .nullable()
    .optional(),
  vesselStatus: z
    .enum(VESSEL_OPERATIONAL_STATUSES)
    .optional()
    .default('underway'),
  source: z.enum(TRACKER_SOURCES).optional(),
  externalFixId: z.string().max(120).nullable().optional(),
  locationLabel: z.string().trim().max(100).nullable().optional(),
  note: z.string().trim().max(400).nullable().optional(),
  publishToLogbook: z.boolean().optional().default(false),
  logbookTitle: z.string().trim().min(5).max(120).optional(),
  logbookSummary: z.string().trim().min(12).max(260).optional(),
  logbookBody: z.string().trim().min(20).max(2000).optional(),
  logbookCategory: z.enum(DISPATCH_CATEGORIES).optional().default('passage-log'),
  cumulativeNM: z.coerce.number().finite().min(0).max(50000).optional().default(0),
  seaState: z.string().trim().min(2).max(50).optional(),
  portSlug: z
    .string()
    .trim()
    .refine(
      (val) => CANONICAL_PORT_SLUG_SET.has(val) || NAV_NODE_MAP.has(val),
      {
        message: 'portSlug must be a canonical port slug or registered navigation node ID.',
      }
    )
    .optional(),
});

function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  return (
    (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1'
  );
}

function formatWindTelemetry(twsKts: number | null, twdDeg: number | null): string {
  if (twsKts === null) return 'Variable light airs';
  const roundedSpeed = Math.round(twsKts);
  if (twdDeg === null) return `${roundedSpeed} kts`;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((twdDeg % 360) + 360) % 360) / 45) % 8;
  return `${dirs[idx]} ${roundedSpeed} kts`;
}

export async function POST(
  req: NextRequest
): Promise<
  NextResponse<{
    success: boolean;
    position?: VesselPositionFix;
    dispatch?: VoyageDispatch;
    fallback?: boolean;
    deduplicated?: boolean;
    message: string;
    errors?: Record<string, string[]>;
  }>
> {
  try {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(`tracker-pos:${clientIp}`, 30, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Rate limit exceeded. Please wait before posting another position fix.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    // Auth: Skipper session cookie OR fail-closed Bearer TRACKER_WEBHOOK_SECRET
    const authHeader = req.headers.get('authorization');
    const webhookAuthorized = verifyTimingSafeBearerSecret(
      authHeader,
      process.env.TRACKER_WEBHOOK_SECRET
    );

    let crew: Awaited<ReturnType<typeof getCrewFromRequest>> = null;
    if (!webhookAuthorized) {
      crew = await getCrewFromRequest(req);
      if (!crew) {
        return NextResponse.json(
          {
            success: false,
            message:
              'Skipper authentication or valid tracker webhook bearer token required.',
          },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }
      if (!crew.isSkipper) {
        return NextResponse.json(
          {
            success: false,
            message: 'Only Skippers can log live vessel positions.',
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

    const parsed = TrackerPositionCreateSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'general';
        if (!fieldErrors[key]) fieldErrors[key] = [];
        fieldErrors[key].push(issue.message);
      }
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || 'Validation failed.',
          errors: fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const data = parsed.data;
    const voyageId = parseVoyageIdParam(data.voyageId ?? FLAGSHIP_VOYAGE_ID);
    if (voyageId === 'invalid') {
      return NextResponse.json(
        { success: false, message: 'Invalid voyageId.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const resolvedSource =
      data.source ?? (webhookAuthorized ? 'starlink-webhook' : 'skipper-checkin');
    const recordedAt = data.recordedAt
      ? new Date(Date.parse(data.recordedAt)).toISOString()
      : new Date().toISOString();
    const normalizedExternalFixId = normalizeExternalFixId(data.externalFixId);

    const supabase = getSupabaseServerClient();
    const { position, fallback, deduplicated } = await insertVesselPosition(
      {
        voyageId,
        corridorId: data.corridorId || null,
        recordedAt,
        lat: data.lat,
        lon: data.lon,
        sogKts: data.sogKts ?? null,
        cogDeg: data.cogDeg ?? null,
        twsKts: data.twsKts ?? null,
        twdDeg: data.twdDeg ?? null,
        barometerHpa: data.barometerHpa ?? null,
        vesselStatus: data.vesselStatus,
        source: resolvedSource,
        externalFixId: normalizedExternalFixId,
        locationLabel: data.locationLabel || null,
        note: data.note || null,
        createdByCrewId: crew?.id ?? null,
      },
      supabase
    );

    let linkedDispatch: VoyageDispatch | undefined;
    if (data.publishToLogbook) {
      const formattedCoords = formatDDM(position.lat, position.lon);
      const dispatchSource = mapTrackerSourceToDispatchSource(position.source);
      const safeBarometerHpa = clampDispatchBarometerHpa(position.barometerHpa);
      const authorName = crew?.displayName || 'Skipper • S/V Sur La Mer';
      const authorRole = crew?.isSkipper
        ? 'Skipper • S/V Sur La Mer'
        : 'Automated Vessel Telemetry';
      const locationText =
        position.locationLabel || `At Sea (${formattedCoords})`;
      const dispatchTitle =
        data.logbookTitle ||
        `Position Check-In: ${locationText}`.slice(0, 120);
      const dispatchSummary =
        data.logbookSummary ||
        (position.note && position.note.length >= 12
          ? position.note.slice(0, 260)
          : `Live position report from ${locationText} (${position.vesselStatus}${position.sogKts !== null ? `, ${position.sogKts.toFixed(1)} kts SOG` : ''}).`);
      const dispatchBody =
        data.logbookBody ||
        `${position.note ? `${position.note} ` : ''}Logged at ${formattedCoords} (${position.vesselStatus}${position.sogKts !== null ? `, SOG ${position.sogKts.toFixed(1)} kts` : ''}${position.cogDeg !== null ? `, COG ${Math.round(position.cogDeg)}°T` : ''}).`;
      const windTelemetry = formatWindTelemetry(position.twsKts, position.twdDeg);
      const seaState = data.seaState || 'Logged underway';
      const cumulativeNM = Math.round(data.cumulativeNM ?? 0);

      let insertedLive = false;
      if (supabase) {
        try {
          let liveLogNumber = getNextLogNumber();
          const { count } = await supabase
            .from('voyage_dispatches')
            .select('*', { count: 'exact', head: true });
          if (typeof count === 'number' && Number.isFinite(count)) {
            liveLogNumber = `LOG #${String(count + 1).padStart(3, '0')}`;
          }

          const { data: insertedRow, error } = await supabase
            .from('voyage_dispatches')
            .insert({
              log_number: liveLogNumber,
              title: dispatchTitle,
              author: authorName,
              role: authorRole,
              category: data.logbookCategory,
              published_at: recordedAt,
              location_label: locationText,
              formatted_coords: formattedCoords,
              cumulative_nm: cumulativeNM,
              wind_telemetry: windTelemetry,
              sea_state: seaState,
              barometer_hpa: safeBarometerHpa,
              source: dispatchSource,
              summary: dispatchSummary,
              body: dispatchBody,
              port_slug: data.portSlug || null,
              lat: position.lat,
              lon: position.lon,
              voyage_id: position.voyageId,
              corridor_id: position.corridorId,
              position_fix_id: position.id,
            })
            .select()
            .single();

          if (!error && insertedRow) {
            insertedLive = true;
            linkedDispatch = {
              id: insertedRow.id,
              logNumber: insertedRow.log_number,
              title: insertedRow.title,
              author: insertedRow.author,
              role: insertedRow.role,
              category: insertedRow.category,
              publishedAt: insertedRow.published_at,
              locationLabel: insertedRow.location_label,
              formattedCoords: insertedRow.formatted_coords,
              cumulativeNM: Number(insertedRow.cumulative_nm) || 0,
              windTelemetry: insertedRow.wind_telemetry,
              seaState: insertedRow.sea_state,
              barometerHpa: Number(insertedRow.barometer_hpa) || safeBarometerHpa,
              source: insertedRow.source || dispatchSource,
              summary: insertedRow.summary,
              body: insertedRow.body,
              portSlug: insertedRow.port_slug || undefined,
              lat: Number(insertedRow.lat),
              lon: Number(insertedRow.lon),
              voyageId: insertedRow.voyage_id || position.voyageId,
              corridorId: insertedRow.corridor_id || undefined,
              positionFixId: insertedRow.position_fix_id || position.id,
            };
          }
        } catch (err) {
          console.warn('Linked voyage_dispatches insert fell back:', err);
        }
      }

      if (!insertedLive) {
        const logNumber = getNextLogNumber();
        const fallbackDispatch: VoyageDispatch = {
          id: crypto.randomUUID(),
          logNumber,
          title: dispatchTitle,
          author: authorName,
          role: authorRole,
          category: data.logbookCategory,
          publishedAt: recordedAt,
          locationLabel: locationText,
          formattedCoords,
          cumulativeNM,
          windTelemetry,
          seaState,
          barometerHpa: safeBarometerHpa,
          source: dispatchSource,
          summary: dispatchSummary,
          body: dispatchBody,
          portSlug: data.portSlug,
          lat: position.lat,
          lon: position.lon,
          voyageId: position.voyageId,
          corridorId: position.corridorId ?? undefined,
          positionFixId: position.id,
        };
        addFallbackLogbookDispatch(fallbackDispatch);
        linkedDispatch = fallbackDispatch;
      }
    }

    return NextResponse.json(
      {
        success: true,
        position,
        ...(linkedDispatch ? { dispatch: linkedDispatch } : {}),
        fallback,
        deduplicated,
        message: linkedDispatch
          ? 'Position fix logged and published to Captain’s Logbook.'
          : 'Live vessel position fix recorded.',
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error in POST /api/tracker/positions:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error recording position fix.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
