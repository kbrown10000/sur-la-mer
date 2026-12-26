import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { getCrewFromRequest } from '@/lib/crew-auth';
import { DISPATCH_CATEGORIES } from '@/lib/logbook-schema';
import {
  addFallbackLogbookDispatch,
  getFallbackLogbookDispatches,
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

function preprocessRequiredNumber(val: unknown): unknown {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '') return undefined;
    return Number(trimmed);
  }
  return val;
}

function preprocessNullableOptionalNumber(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '') return null;
    return Number(trimmed);
  }
  return val;
}

function preprocessDefaultZeroNumber(val: unknown): unknown {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '') return undefined;
    return Number(trimmed);
  }
  return val;
}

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
  lat: z.preprocess(
    preprocessRequiredNumber,
    z.number().finite().min(-90).max(90)
  ),
  lon: z.preprocess(
    preprocessRequiredNumber,
    z.number().finite().min(-180).max(180)
  ),
  sogKts: z.preprocess(
    preprocessNullableOptionalNumber,
    z.number().finite().min(0).max(40).nullable().optional()
  ),
  cogDeg: z.preprocess(
    preprocessNullableOptionalNumber,
    z.number().finite().min(0).max(360).nullable().optional()
  ),
  twsKts: z.preprocess(
    preprocessNullableOptionalNumber,
    z.number().finite().min(0).max(120).nullable().optional()
  ),
  twdDeg: z.preprocess(
    preprocessNullableOptionalNumber,
    z.number().finite().min(0).max(360).nullable().optional()
  ),
  barometerHpa: z.preprocess(
    preprocessNullableOptionalNumber,
    z.number().finite().min(870).max(1080).nullable().optional()
  ),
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
  cumulativeNM: z.preprocess(
    preprocessDefaultZeroNumber,
    z.number().finite().min(0).max(50000).optional().default(0)
  ),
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

function codePointLength(value: string): number {
  return Array.from(value).length;
}

function sliceCodePoints(value: string, max: number): string {
  return Array.from(value).slice(0, max).join('');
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

    const mapSupabaseDispatchRow = (
      row: Record<string, unknown>,
      fallbackSource: VoyageDispatch['source'],
      fallbackBarometer: number
    ): VoyageDispatch => ({
      id: String(row.id),
      logNumber: String(row.log_number),
      title: String(row.title),
      author: String(row.author),
      role: String(row.role),
      category: row.category as VoyageDispatch['category'],
      publishedAt: String(row.published_at),
      locationLabel: String(row.location_label),
      formattedCoords: String(row.formatted_coords),
      cumulativeNM: Number(row.cumulative_nm) || 0,
      windTelemetry: String(row.wind_telemetry),
      seaState: String(row.sea_state),
      barometerHpa: Number(row.barometer_hpa) || fallbackBarometer,
      source: (row.source as VoyageDispatch['source']) || fallbackSource,
      summary: String(row.summary),
      body: String(row.body),
      portSlug: typeof row.port_slug === 'string' ? row.port_slug : undefined,
      lat: Number(row.lat),
      lon: Number(row.lon),
      voyageId:
        typeof row.voyage_id === 'string' && row.voyage_id
          ? row.voyage_id
          : position.voyageId,
      corridorId:
        typeof row.corridor_id === 'string' ? row.corridor_id : undefined,
      positionFixId:
        typeof row.position_fix_id === 'string'
          ? row.position_fix_id
          : position.id,
    });

    let linkedDispatch: VoyageDispatch | undefined;
    if (data.publishToLogbook) {
      const dispatchSource = mapTrackerSourceToDispatchSource(position.source);
      const safeBarometerHpa = clampDispatchBarometerHpa(position.barometerHpa);

      if (deduplicated) {
        // Idempotent retry: never create a duplicate voyage_dispatches row; return existing if present
        if (supabase) {
          try {
            const { data: existingRow } = await supabase
              .from('voyage_dispatches')
              .select('*')
              .eq('position_fix_id', position.id)
              .limit(1)
              .maybeSingle();
            if (existingRow) {
              linkedDispatch = mapSupabaseDispatchRow(
                existingRow as unknown as Record<string, unknown>,
                dispatchSource,
                safeBarometerHpa
              );
            }
          } catch (err) {
            console.warn('Existing voyage_dispatches lookup failed:', err);
          }
        }
        if (!linkedDispatch) {
          linkedDispatch = getFallbackLogbookDispatches().find(
            (d) => d.positionFixId === position.id
          );
        }
      } else {
        const rawFormattedCoords = sliceCodePoints(
          formatDDM(position.lat, position.lon).trim(),
          40
        ).trim();
        const formattedCoords =
          codePointLength(rawFormattedCoords) >= 5
            ? rawFormattedCoords
            : `${position.lat.toFixed(2)}, ${position.lon.toFixed(2)}`;

        const rawAuthor = sliceCodePoints(
          (crew?.displayName || 'S/V Sur La Mer').trim(),
          60
        ).trim();
        const authorName =
          codePointLength(rawAuthor) >= 2 ? rawAuthor : 'S/V Sur La Mer';

        const rawRole = sliceCodePoints(
          (crew?.isSkipper
            ? 'Skipper • S/V Sur La Mer'
            : 'Automated Vessel Telemetry'
          ).trim(),
          60
        ).trim();
        const authorRole =
          codePointLength(rawRole) >= 2
            ? rawRole
            : 'Automated Vessel Telemetry';

        const defaultLoc = sliceCodePoints(`At Sea (${formattedCoords})`, 80).trim();
        const rawLoc = (position.locationLabel ?? '').trim();
        const slicedLoc = sliceCodePoints(rawLoc, 80).trim();
        const dispatchLocationLabel =
          codePointLength(slicedLoc) >= 3 ? slicedLoc : defaultLoc;

        const defaultTitle = sliceCodePoints(
          `Position Check-In: ${dispatchLocationLabel}`,
          120
        ).trim();
        const rawTitle = sliceCodePoints(
          (data.logbookTitle || defaultTitle).trim(),
          120
        ).trim();
        const dispatchTitle =
          codePointLength(rawTitle) >= 5 ? rawTitle : defaultTitle;

        const fallbackSummary = sliceCodePoints(
          `Live position report from ${dispatchLocationLabel} (${position.vesselStatus}${position.sogKts !== null ? `, ${position.sogKts.toFixed(1)} kts SOG` : ''}).`,
          260
        ).trim();
        const trimmedNote = (position.note ?? '').trim();
        const rawSummary = sliceCodePoints(
          (
            data.logbookSummary ||
            (codePointLength(trimmedNote) >= 12 ? trimmedNote : fallbackSummary)
          ).trim(),
          260
        ).trim();
        const dispatchSummary =
          codePointLength(rawSummary) >= 12 ? rawSummary : fallbackSummary;

        const fallbackBody = sliceCodePoints(
          `${trimmedNote ? `${trimmedNote} ` : ''}Logged at ${formattedCoords} (${position.vesselStatus}${position.sogKts !== null ? `, SOG ${position.sogKts.toFixed(1)} kts` : ''}${position.cogDeg !== null ? `, COG ${Math.round(position.cogDeg)}°T` : ''}).`,
          2000
        ).trim();
        const rawBody = sliceCodePoints(
          (data.logbookBody || fallbackBody).trim(),
          2000
        ).trim();
        const dispatchBody =
          codePointLength(rawBody) >= 20 ? rawBody : fallbackBody;

        const rawWindTelemetry = sliceCodePoints(
          formatWindTelemetry(position.twsKts, position.twdDeg).trim(),
          40
        ).trim();
        const windTelemetry =
          codePointLength(rawWindTelemetry) >= 2
            ? rawWindTelemetry
            : 'Variable light airs';

        const rawSeaState = sliceCodePoints(
          (data.seaState || 'Logged underway').trim(),
          50
        ).trim();
        const seaState =
          codePointLength(rawSeaState) >= 2 ? rawSeaState : 'Logged underway';
        const dispatchCumulativeNM = Math.max(
          0,
          Math.min(12000, Math.round(data.cumulativeNM ?? 0))
        );

        let insertedLive = false;
        if (supabase) {
          try {
            const { data: existingRow } = await supabase
              .from('voyage_dispatches')
              .select('*')
              .eq('position_fix_id', position.id)
              .limit(1)
              .maybeSingle();

            if (existingRow) {
              insertedLive = true;
              linkedDispatch = mapSupabaseDispatchRow(
                existingRow as unknown as Record<string, unknown>,
                dispatchSource,
                safeBarometerHpa
              );
            } else {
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
                  location_label: dispatchLocationLabel,
                  formatted_coords: formattedCoords,
                  cumulative_nm: dispatchCumulativeNM,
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
                linkedDispatch = mapSupabaseDispatchRow(
                  insertedRow as unknown as Record<string, unknown>,
                  dispatchSource,
                  safeBarometerHpa
                );
              }
            }
          } catch (err) {
            console.warn('Linked voyage_dispatches insert fell back:', err);
          }
        }

        if (!insertedLive) {
          const existingFallback = getFallbackLogbookDispatches().find(
            (d) => d.positionFixId === position.id
          );
          if (existingFallback) {
            linkedDispatch = existingFallback;
          } else {
            const logNumber = getNextLogNumber();
            const fallbackDispatch: VoyageDispatch = {
              id: crypto.randomUUID(),
              logNumber,
              title: dispatchTitle,
              author: authorName,
              role: authorRole,
              category: data.logbookCategory,
              publishedAt: recordedAt,
              locationLabel: dispatchLocationLabel,
              formattedCoords,
              cumulativeNM: dispatchCumulativeNM,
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
