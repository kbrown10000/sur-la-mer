import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { getCrewFromRequest } from '@/lib/crew-auth';
import {
  assignVoyageBerth,
  clearVoyageBerth,
  CrewLogisticsStorageError,
  deleteCrewTravelItinerary,
  getCrewLogisticsSnapshot,
  isForbiddenCrewLogisticsProtoKey,
  upsertCrewQualification,
  upsertCrewTravelItinerary,
} from '@/lib/crew-logistics-store';
import {
  isRecognizedVoyageId,
  isReservedObjectKey,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
} from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import {
  VALID_BERTH_IDS,
  VALID_SAILING_CERT_CODES,
  type BerthId,
  type CrewLogisticsApiResponse,
  type SailingCertCode,
} from '@/types/crew-logistics';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };
const MAX_BODY_BYTES = 64 * 1024;
const VOYAGE_ID_REGEX = /^[a-z0-9][a-z0-9_-]{0,119}$/i;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IATA_REGEX = /^[A-Z]{3}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isForbiddenKeyCaseInsensitive(key: string): boolean {
  return isReservedObjectKey(key) || isForbiddenCrewLogisticsProtoKey(key);
}

async function parseSafeJsonBody(
  req: NextRequest
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; message: string }
> {
  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON request payload.' };
  }

  const byteLength = new TextEncoder().encode(rawText).length;
  if (byteLength > MAX_BODY_BYTES) {
    return {
      ok: false,
      status: 413,
      message: 'Request payload exceeds the 64 KB limit.',
    };
  }

  let forbiddenKeyFound = false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (key !== '' && isForbiddenKeyCaseInsensitive(key)) {
        forbiddenKeyFound = true;
      }
      return value;
    });
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON request payload.' };
  }

  if (forbiddenKeyFound) {
    return {
      ok: false,
      status: 400,
      message: 'Forbidden object key in JSON payload.',
    };
  }

  const stack: unknown[] = [parsed];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object') continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
    } else {
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (isForbiddenKeyCaseInsensitive(key)) {
          return {
            ok: false,
            status: 400,
            message: 'Forbidden object key in JSON payload.',
          };
        }
        stack.push((current as Record<string, unknown>)[key]);
      }
    }
  }

  return { ok: true, data: parsed };
}

function getClientRateKey(req: NextRequest, crewId: string, scope: string): string {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    'local';
  return `crew-logistics:${scope}:${crewId}:${ip}`;
}

function parseLegParam(raw: string | null): number | 'invalid' {
  if (raw === null || raw.trim() === '') {
    return 1;
  }
  const trimmed = raw.trim();
  if (!/^\d{1,2}$/.test(trimmed)) {
    return 'invalid';
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 30) {
    return 'invalid';
  }
  return parsed;
}

const ISO_TIMESTAMP_PARTS_REGEX =
  /^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?(Z|([+-])(\d{2}):(\d{2}))?)?$/i;

function isValidIsoTimestampString(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 10 || trimmed.length > 40) return false;
  const match = ISO_TIMESTAMP_PARTS_REGEX.exec(trimmed);
  if (!match) return false;

  if (!isValidCalendarDateString(match[1])) {
    return false;
  }

  if (match[2] !== undefined) {
    const hour = Number(match[2]);
    const minute = Number(match[3]);
    const second = match[4] !== undefined ? Number(match[4]) : 0;
    if (
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59 ||
      second < 0 ||
      second > 59
    ) {
      return false;
    }
  }

  if (match[7] !== undefined && match[8] !== undefined) {
    const tzHour = Number(match[7]);
    const tzMinute = Number(match[8]);
    if (tzHour < 0 || tzHour > 23 || tzMinute < 0 || tzMinute > 59) {
      return false;
    }
  }

  return Number.isFinite(Date.parse(trimmed));
}

function isValidCalendarDateString(raw: string): boolean {
  const trimmed = raw.trim();
  if (!DATE_REGEX.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const SafeVoyageIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((id) => !isForbiddenKeyCaseInsensitive(id) && VOYAGE_ID_REGEX.test(id), {
    message: 'Invalid voyageId.',
  });

const OptionalUuidSchema = z
  .string()
  .trim()
  .refine((val) => UUID_REGEX.test(val), { message: 'Invalid crewId format.' });

const BerthIdSchema = z
  .string()
  .trim()
  .refine((val): val is BerthId => VALID_BERTH_IDS.has(val as BerthId), {
    message: 'Invalid berthId.',
  });

const CertCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    (val): val is SailingCertCode =>
      VALID_SAILING_CERT_CODES.has(val as SailingCertCode),
    { message: 'Invalid sailing certification code.' }
  );

const OptionalIataSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim().toUpperCase();
    return trimmed === '' ? null : trimmed;
  })
  .refine((val) => val === undefined || val === null || IATA_REGEX.test(val), {
    message: 'IATA code must be exactly 3 uppercase letters (e.g. SBA, MIA, NAP).',
  });

const OptionalIsoTimestampSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    return trimmed === '' ? null : trimmed;
  })
  .refine(
    (val) =>
      val === undefined || val === null || isValidIsoTimestampString(val),
    { message: 'Invalid ISO timestamp.' }
  );

const OptionalDateSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    return trimmed === '' ? null : trimmed;
  })
  .refine(
    (val) =>
      val === undefined || val === null || isValidCalendarDateString(val),
    { message: 'Invalid calendar date (expected YYYY-MM-DD).' }
  );

const LogisticsMutationSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('upsert_qualification'),
    voyageId: SafeVoyageIdSchema.optional(),
    legNumber: z.number().int().min(1).max(30).optional(),
    crewId: OptionalUuidSchema.optional(),
    certifications: z.array(CertCodeSchema).max(20).default([]),
    offshoreNm: z.number().int().min(0).max(250_000).default(0),
    nightWatchExperience: z.boolean().default(false),
    canStandSoloWatch: z.boolean().default(false),
    firstAidExpiry: OptionalDateSchema,
    dietaryNotes: z.string().trim().max(240).nullable().optional(),
    emergencyContactName: z.string().trim().max(100).nullable().optional(),
    emergencyContactPhone: z.string().trim().max(60).nullable().optional(),
    emergencyContactRelation: z.string().trim().max(60).nullable().optional(),
    medicalNotes: z.string().trim().max(400).nullable().optional(),
  }),
  z.object({
    action: z.literal('assign_berth'),
    voyageId: SafeVoyageIdSchema,
    legNumber: z.number().int().min(1).max(30),
    berthId: BerthIdSchema,
    crewId: OptionalUuidSchema.nullable().optional(),
    occupantLabel: z.string().trim().max(60).nullable().optional(),
    status: z.enum(['requested', 'assigned', 'confirmed']).optional(),
    note: z.string().trim().max(200).nullable().optional(),
  }),
  z.object({
    action: z.literal('clear_berth'),
    voyageId: SafeVoyageIdSchema,
    legNumber: z.number().int().min(1).max(30),
    berthId: BerthIdSchema,
  }),
  z.object({
    action: z.literal('upsert_travel'),
    voyageId: SafeVoyageIdSchema,
    legNumber: z.number().int().min(1).max(30),
    crewId: OptionalUuidSchema.optional(),
    arrivalIata: OptionalIataSchema,
    arrivalFlight: z.string().trim().max(30).nullable().optional(),
    arrivalAt: OptionalIsoTimestampSchema,
    departureIata: OptionalIataSchema,
    departureFlight: z.string().trim().max(30).nullable().optional(),
    departureAt: OptionalIsoTimestampSchema,
    transferPlan: z.string().trim().max(240).nullable().optional(),
    bookingRef: z.string().trim().max(40).nullable().optional(),
  }),
]);

function handleRouteError(err: unknown): NextResponse {
  if (err instanceof CrewLogisticsStorageError) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: err.status, headers: NO_STORE_HEADERS }
    );
  }
  console.error('Unhandled /api/crew/logistics error:', err);
  return NextResponse.json(
    { success: false, message: 'Crew logistics request failed.' },
    { status: 503, headers: NO_STORE_HEADERS }
  );
}

export async function GET(req: NextRequest) {
  const caller = await getCrewFromRequest(req);
  if (!caller) {
    return NextResponse.json(
      { success: false, message: 'Sign in with a crew handle to access crew logistics.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (!checkRateLimit(getClientRateKey(req, caller.id, 'get'), 60, 60_000)) {
    return NextResponse.json(
      { success: false, message: 'Too many requests. Please slow down.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawVoyage = searchParams.get('voyageId') ?? searchParams.get('voyage');
  const parsedVoyage = parseVoyageIdParam(rawVoyage);
  if (parsedVoyage === 'invalid' || parsedVoyage === 'all') {
    return NextResponse.json(
      { success: false, message: 'Invalid voyageId parameter.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const legNumber = parseLegParam(searchParams.get('leg'));
  if (legNumber === 'invalid') {
    return NextResponse.json(
      { success: false, message: 'Invalid leg parameter.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const supabase = getSupabaseServerClient();
  const recognized = await isRecognizedVoyageId(parsedVoyage, supabase);
  if (!recognized) {
    return NextResponse.json(
      { success: false, message: 'Unrecognized voyageId.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const maxLegs = await resolveVoyageMaxLegs(parsedVoyage, supabase);
  if (legNumber > maxLegs) {
    return NextResponse.json(
      {
        success: false,
        message: `Leg ${legNumber} exceeds the ${maxLegs} leg(s) in this voyage.`,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const { snapshot, fallback } = await getCrewLogisticsSnapshot(
      { voyageId: parsedVoyage, legNumber, caller },
      supabase
    );
    return NextResponse.json<CrewLogisticsApiResponse>(
      {
        success: true,
        fallback,
        ...snapshot,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest) {
  const caller = await getCrewFromRequest(req);
  if (!caller) {
    return NextResponse.json(
      { success: false, message: 'Sign in with a crew handle to update crew logistics.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (!checkRateLimit(getClientRateKey(req, caller.id, 'put'), 40, 60_000)) {
    return NextResponse.json(
      { success: false, message: 'Too many updates. Please wait a moment.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const parsedBody = await parseSafeJsonBody(req);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { success: false, message: parsedBody.message },
      { status: parsedBody.status, headers: NO_STORE_HEADERS }
    );
  }

  const validated = LogisticsMutationSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    return NextResponse.json(
      {
        success: false,
        message: firstIssue?.message || 'Invalid crew logistics payload.',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const payload = validated.data;
  const supabase = getSupabaseServerClient();

  const effectiveVoyageId = payload.voyageId ?? FLAGSHIP_VOYAGE_ID;
  const effectiveLegNumber = payload.legNumber ?? 1;

  const recognized = await isRecognizedVoyageId(effectiveVoyageId, supabase);
  if (!recognized) {
    return NextResponse.json(
      { success: false, message: 'Unrecognized voyageId.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const maxLegs = await resolveVoyageMaxLegs(effectiveVoyageId, supabase);
  if (effectiveLegNumber < 1 || effectiveLegNumber > maxLegs) {
    return NextResponse.json(
      {
        success: false,
        message: `Leg ${effectiveLegNumber} exceeds the ${maxLegs} leg(s) in this voyage.`,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    if (payload.action === 'upsert_qualification') {
      await upsertCrewQualification(
        caller,
        {
          crewId: payload.crewId,
          certifications: payload.certifications,
          offshoreNm: payload.offshoreNm,
          nightWatchExperience: payload.nightWatchExperience,
          canStandSoloWatch: payload.canStandSoloWatch,
          firstAidExpiry: payload.firstAidExpiry,
          dietaryNotes: payload.dietaryNotes,
          emergencyContactName: payload.emergencyContactName,
          emergencyContactPhone: payload.emergencyContactPhone,
          emergencyContactRelation: payload.emergencyContactRelation,
          medicalNotes: payload.medicalNotes,
        },
        supabase
      );
    } else if (payload.action === 'assign_berth') {
      await assignVoyageBerth(
        caller,
        {
          voyageId: payload.voyageId,
          legNumber: payload.legNumber,
          berthId: payload.berthId,
          crewId: payload.crewId,
          occupantLabel: payload.occupantLabel,
          status: payload.status,
          note: payload.note,
        },
        supabase
      );
    } else if (payload.action === 'clear_berth') {
      await clearVoyageBerth(
        caller,
        {
          voyageId: payload.voyageId,
          legNumber: payload.legNumber,
          berthId: payload.berthId,
        },
        supabase
      );
    } else if (payload.action === 'upsert_travel') {
      if (
        payload.arrivalAt &&
        payload.departureAt &&
        Date.parse(payload.departureAt) < Date.parse(payload.arrivalAt)
      ) {
        return NextResponse.json(
          {
            success: false,
            message: 'Departure timestamp must be on or after arrival timestamp.',
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      await upsertCrewTravelItinerary(
        caller,
        {
          voyageId: payload.voyageId,
          legNumber: payload.legNumber,
          crewId: payload.crewId,
          arrivalIata: payload.arrivalIata,
          arrivalFlight: payload.arrivalFlight,
          arrivalAt: payload.arrivalAt,
          departureIata: payload.departureIata,
          departureFlight: payload.departureFlight,
          departureAt: payload.departureAt,
          transferPlan: payload.transferPlan,
          bookingRef: payload.bookingRef,
        },
        supabase
      );
    }

    const { snapshot, fallback } = await getCrewLogisticsSnapshot(
      {
        voyageId: effectiveVoyageId,
        legNumber: effectiveLegNumber,
        caller,
      },
      supabase
    );
    return NextResponse.json<CrewLogisticsApiResponse>(
      {
        success: true,
        fallback,
        ...snapshot,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const caller = await getCrewFromRequest(req);
  if (!caller) {
    return NextResponse.json(
      { success: false, message: 'Sign in with a crew handle to modify crew logistics.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (!checkRateLimit(getClientRateKey(req, caller.id, 'delete'), 30, 60_000)) {
    return NextResponse.json(
      { success: false, message: 'Too many requests. Please wait a moment.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get('kind')?.trim().toLowerCase();
  if (kind !== 'travel') {
    return NextResponse.json(
      { success: false, message: 'Unsupported delete kind (expected kind=travel).' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const rawVoyage = searchParams.get('voyageId') ?? searchParams.get('voyage');
  const parsedVoyage = parseVoyageIdParam(rawVoyage);
  if (parsedVoyage === 'invalid' || parsedVoyage === 'all') {
    return NextResponse.json(
      { success: false, message: 'Invalid voyageId parameter.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const legNumber = parseLegParam(searchParams.get('leg'));
  if (legNumber === 'invalid') {
    return NextResponse.json(
      { success: false, message: 'Invalid leg parameter.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const crewIdParam = searchParams.get('crewId')?.trim();
  if (crewIdParam && !UUID_REGEX.test(crewIdParam)) {
    return NextResponse.json(
      { success: false, message: 'Invalid crewId parameter.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const supabase = getSupabaseServerClient();
  const recognized = await isRecognizedVoyageId(parsedVoyage, supabase);
  if (!recognized) {
    return NextResponse.json(
      { success: false, message: 'Unrecognized voyageId.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const maxLegs = await resolveVoyageMaxLegs(parsedVoyage, supabase);
  if (legNumber > maxLegs) {
    return NextResponse.json(
      {
        success: false,
        message: `Leg ${legNumber} exceeds the ${maxLegs} leg(s) in this voyage.`,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    await deleteCrewTravelItinerary(
      caller,
      {
        voyageId: parsedVoyage,
        legNumber,
        crewId: crewIdParam || undefined,
      },
      supabase
    );
    const { snapshot, fallback } = await getCrewLogisticsSnapshot(
      { voyageId: parsedVoyage, legNumber, caller },
      supabase
    );
    return NextResponse.json<CrewLogisticsApiResponse>(
      {
        success: true,
        fallback,
        ...snapshot,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
