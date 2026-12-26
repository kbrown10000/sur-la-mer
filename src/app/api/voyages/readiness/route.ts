import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { getCrewFromRequest } from '@/lib/crew-auth';
import {
  getFallbackVoyageReadiness,
  isRecognizedVoyageId,
  isReservedObjectKey,
  listFallbackVoyageReadinessForVoyage,
  parseVoyageIdParam,
  resolveVoyageMaxLegs,
  upsertFallbackVoyageReadiness,
} from '@/lib/planner-store';
import {
  MAX_CHECKLIST_STATUS_KEYS,
  MAX_CUSTOM_READINESS_ITEMS,
  cleanReadinessCopy,
  sanitizeChecklistStatusMap,
  sanitizeCustomReadinessItems,
} from '@/lib/readiness-checklist';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import {
  isForbiddenReadinessProtoKey,
  sanitizeWatchBillConfig,
} from '@/lib/watch-bill';
import type {
  ChecklistItemStatus,
  CustomReadinessItem,
  VoyageReadinessApiResponse,
  VoyageReadinessRecord,
  WatchBillConfig,
} from '@/types/readiness';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };
const MAX_BODY_BYTES = 64 * 1024;
const VOYAGE_ID_REGEX = /^[a-z0-9][a-z0-9_-]{0,119}$/i;
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const MAX_CAS_ATTEMPTS = 3;

const VOYAGE_READINESS_LOCKS = new Map<string, Promise<void>>();

async function withVoyageReadinessLock<T>(
  voyageId: string,
  fn: () => Promise<T>
): Promise<T> {
  const prev = VOYAGE_READINESS_LOCKS.get(voyageId) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = prev.then(() => gate);
  VOYAGE_READINESS_LOCKS.set(voyageId, tail);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (VOYAGE_READINESS_LOCKS.get(voyageId) === tail) {
      VOYAGE_READINESS_LOCKS.delete(voyageId);
    }
  }
}

function nextDistinctUpdatedAt(expectedUpdatedAt: string | null): string {
  const nowMs = Date.now();
  if (!expectedUpdatedAt) {
    return new Date(nowMs).toISOString();
  }
  const prevMs = Date.parse(expectedUpdatedAt);
  if (Number.isFinite(prevMs) && nowMs <= prevMs) {
    return new Date(prevMs + 1).toISOString();
  }
  return new Date(nowMs).toISOString();
}

const CountdownBucketSchema = z.enum(['T-14d', 'T-48h', 'T-12h', 'T-0h']);
const WatchSystemSchema = z.enum([
  'three-on-six-off',
  'swedish-watch',
  'two-person-watch',
  'four-on-eight-off',
]);

const SafeVoyageIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine(
    (id) => !isReservedObjectKey(id) && VOYAGE_ID_REGEX.test(id),
    { message: 'Invalid voyageId.' }
  );

const WatchBillConfigSchema = z.object({
  legNumber: z.number().int().min(0).max(30).optional(),
  system: WatchSystemSchema,
  watchstanders: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(60)
        .refine((n) => !isForbiddenReadinessProtoKey(n), {
          message: 'Invalid watchstander name.',
        })
    )
    .min(2)
    .max(8),
  doggedWatches: z.boolean(),
  skipperFloat: z.boolean(),
  timezoneOffsetHours: z.number().int().min(-12).max(14),
  includeMaybeCrew: z.boolean(),
  selectedWatchLegNumber: z.number().int().min(0).max(30).optional(),
});

const ReadinessMutationSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('toggle_item'),
    voyageId: SafeVoyageIdSchema,
    itemId: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine(
        (id) =>
          !isForbiddenReadinessProtoKey(id) && !CONTROL_CHAR_REGEX.test(id),
        {
          message: 'Invalid checklist itemId.',
        }
      ),
    checked: z.boolean(),
    note: z.string().trim().max(200).nullable().optional(),
  }),
  z.object({
    action: z.literal('add_custom_item'),
    voyageId: SafeVoyageIdSchema,
    item: z.object({
      bucket: CountdownBucketSchema,
      title: z.string().trim().min(1).max(120),
      detail: z.string().trim().max(300).optional().default(''),
    }),
  }),
  z.object({
    action: z.literal('delete_custom_item'),
    voyageId: SafeVoyageIdSchema,
    itemId: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine(
        (id) =>
          id.startsWith('custom:') &&
          !isForbiddenReadinessProtoKey(id) &&
          !CONTROL_CHAR_REGEX.test(id),
        { message: 'Custom itemId must begin with "custom:".' }
      ),
  }),
  z.object({
    action: z.literal('update_watch_config'),
    voyageId: SafeVoyageIdSchema,
    legNumber: z.number().int().min(0).max(30),
    watchConfig: WatchBillConfigSchema,
  }),
]);

function isForbiddenKeyCaseInsensitive(key: string): boolean {
  return isReservedObjectKey(key) || isForbiddenReadinessProtoKey(key);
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
    if (!current || typeof current !== 'object') {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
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

function parseLegQueryParam(raw: string | null): number | null | 'invalid' {
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return 'invalid';
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 30) {
    return 'invalid';
  }
  return parsed;
}

function createEmptyReadinessRecord(
  voyageId: string,
  legNumber: number
): VoyageReadinessRecord {
  return {
    id: `virtual:${voyageId}:${legNumber}`,
    voyageId,
    legNumber,
    watchConfig: {},
    checklistItems: {},
    customItems: [],
    updatedByCrewId: null,
    updatedAt: new Date(0).toISOString(),
  };
}

function normalizeDbRow(row: Record<string, unknown>): VoyageReadinessRecord {
  const rawWatchConfig =
    row.watch_config &&
    typeof row.watch_config === 'object' &&
    !Array.isArray(row.watch_config)
      ? (row.watch_config as Record<string, unknown>)
      : {};

  const hasWatchFields = Object.keys(rawWatchConfig).some(
    (k) => !isForbiddenKeyCaseInsensitive(k)
  );
  let watchConfig: Partial<WatchBillConfig> = {};
  if (hasWatchFields) {
    const legNum =
      typeof row.leg_number === 'number' && Number.isFinite(row.leg_number)
        ? row.leg_number
        : 0;
    const sanitized = sanitizeWatchBillConfig(rawWatchConfig, {
      legNumber: legNum,
    });
    // Only keep explicit keys present on the row so leg=0 pointers don't overwrite defaults unnecessarily
    const nextCfg: Partial<WatchBillConfig> = {};
    if (Object.hasOwn(rawWatchConfig, 'system')) nextCfg.system = sanitized.system;
    if (Object.hasOwn(rawWatchConfig, 'watchstanders'))
      nextCfg.watchstanders = sanitized.watchstanders;
    if (Object.hasOwn(rawWatchConfig, 'doggedWatches'))
      nextCfg.doggedWatches = sanitized.doggedWatches;
    if (Object.hasOwn(rawWatchConfig, 'skipperFloat'))
      nextCfg.skipperFloat = sanitized.skipperFloat;
    if (Object.hasOwn(rawWatchConfig, 'timezoneOffsetHours'))
      nextCfg.timezoneOffsetHours = sanitized.timezoneOffsetHours;
    if (Object.hasOwn(rawWatchConfig, 'includeMaybeCrew'))
      nextCfg.includeMaybeCrew = sanitized.includeMaybeCrew;
    if (Object.hasOwn(rawWatchConfig, 'legNumber'))
      nextCfg.legNumber = sanitized.legNumber;
    if (
      Object.hasOwn(rawWatchConfig, 'selectedWatchLegNumber') &&
      sanitized.selectedWatchLegNumber !== undefined
    ) {
      nextCfg.selectedWatchLegNumber = sanitized.selectedWatchLegNumber;
    }
    watchConfig = nextCfg;
  }

  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    voyageId: typeof row.voyage_id === 'string' ? row.voyage_id : '',
    legNumber:
      typeof row.leg_number === 'number' && Number.isFinite(row.leg_number)
        ? row.leg_number
        : 0,
    watchConfig,
    checklistItems: sanitizeChecklistStatusMap(row.checklist_items),
    customItems: sanitizeCustomReadinessItems(row.custom_items),
    updatedByCrewId:
      typeof row.updated_by_crew_id === 'string'
        ? row.updated_by_crew_id
        : null,
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

async function loadVoyageReadinessRows(
  voyageId: string,
  supabase: SupabaseClient | null
): Promise<
  | {
      ok: true;
      source: 'supabase' | 'fallback';
      rows: VoyageReadinessRecord[];
    }
  | { ok: false; message: string }
> {
  if (supabase) {
    const { data, error } = await supabase
      .from('voyage_readiness_state')
      .select(
        'id, voyage_id, leg_number, watch_config, checklist_items, custom_items, updated_by_crew_id, updated_at'
      )
      .eq('voyage_id', voyageId)
      .order('leg_number', { ascending: true });

    if (error) {
      console.error('Supabase voyage_readiness_state GET error:', error);
      return {
        ok: false,
        message: 'Could not load voyage readiness state right now.',
      };
    }

    const rows = (data || []).map((r) =>
      normalizeDbRow(r as unknown as Record<string, unknown>)
    );
    return { ok: true, source: 'supabase', rows };
  }

  const rows = listFallbackVoyageReadinessForVoyage(voyageId).map((r) => ({
    ...r,
    checklistItems: sanitizeChecklistStatusMap(r.checklistItems),
    customItems: sanitizeCustomReadinessItems(r.customItems),
  }));
  return { ok: true, source: 'fallback', rows };
}

function shapeReadinessResponse(
  voyageId: string,
  source: 'supabase' | 'fallback',
  rows: VoyageReadinessRecord[],
  requestedLeg: number | null
): VoyageReadinessApiResponse {
  const voyageRow =
    rows.find((r) => r.legNumber === 0) ??
    createEmptyReadinessRecord(voyageId, 0);

  const legWatchConfigs: Record<string, Partial<WatchBillConfig>> = {};
  for (const row of rows) {
    if (row.legNumber >= 1 && Object.keys(row.watchConfig).length > 0) {
      legWatchConfigs[String(row.legNumber)] = row.watchConfig;
    }
  }

  const response: VoyageReadinessApiResponse = {
    success: true,
    source,
    voyageRow,
    legWatchConfigs,
  };

  if (requestedLeg !== null) {
    response.legRow =
      requestedLeg === 0
        ? voyageRow
        : rows.find((r) => r.legNumber === requestedLeg) ?? null;
  }

  return response;
}

async function readSingleRow(
  voyageId: string,
  legNumber: number,
  supabase: SupabaseClient | null
): Promise<VoyageReadinessRecord | null> {
  if (supabase) {
    const { data, error } = await supabase
      .from('voyage_readiness_state')
      .select(
        'id, voyage_id, leg_number, watch_config, checklist_items, custom_items, updated_by_crew_id, updated_at'
      )
      .eq('voyage_id', voyageId)
      .eq('leg_number', legNumber)
      .maybeSingle();

    if (error) {
      throw new Error(`READINESS_READ_ERROR:${error.message}`);
    }
    return data
      ? normalizeDbRow(data as unknown as Record<string, unknown>)
      : null;
  }

  const found = getFallbackVoyageReadiness(voyageId, legNumber);
  if (!found) return null;
  return {
    ...found,
    checklistItems: sanitizeChecklistStatusMap(found.checklistItems),
    customItems: sanitizeCustomReadinessItems(found.customItems),
  };
}

async function writeSingleRowCas(
  input: {
    voyageId: string;
    legNumber: number;
    watchConfig: Partial<WatchBillConfig>;
    checklistItems: Record<string, ChecklistItemStatus>;
    customItems: CustomReadinessItem[];
    updatedByCrewId: string;
    updatedAt: string;
  },
  expectedUpdatedAt: string | null,
  supabase: SupabaseClient | null
): Promise<'written' | 'conflict'> {
  if (supabase) {
    if (expectedUpdatedAt === null) {
      const { error } = await supabase.from('voyage_readiness_state').insert({
        voyage_id: input.voyageId,
        leg_number: input.legNumber,
        watch_config: input.watchConfig,
        checklist_items: input.checklistItems,
        custom_items: input.customItems,
        updated_by_crew_id: input.updatedByCrewId,
        updated_at: input.updatedAt,
      });
      if (error) {
        // Postgres unique_violation (23505): concurrent insert on (voyage_id, leg_number)
        if (error.code === '23505') {
          return 'conflict';
        }
        throw new Error(`READINESS_WRITE_ERROR:${error.message}`);
      }
      return 'written';
    }

    const { data, error } = await supabase
      .from('voyage_readiness_state')
      .update({
        watch_config: input.watchConfig,
        checklist_items: input.checklistItems,
        custom_items: input.customItems,
        updated_by_crew_id: input.updatedByCrewId,
        updated_at: input.updatedAt,
      })
      .eq('voyage_id', input.voyageId)
      .eq('leg_number', input.legNumber)
      .eq('updated_at', expectedUpdatedAt)
      .select('id');

    if (error) {
      throw new Error(`READINESS_WRITE_ERROR:${error.message}`);
    }
    if (!Array.isArray(data) || data.length === 0) {
      return 'conflict';
    }
    return 'written';
  }

  upsertFallbackVoyageReadiness({
    voyageId: input.voyageId,
    legNumber: input.legNumber,
    watchConfig: input.watchConfig,
    checklistItems: input.checklistItems,
    customItems: input.customItems,
    updatedByCrewId: input.updatedByCrewId,
  });
  return 'written';
}

type CasMutationStepResult =
  | {
      ok: true;
      watchConfig: Partial<WatchBillConfig>;
      checklistItems: Record<string, ChecklistItemStatus>;
      customItems: CustomReadinessItem[];
    }
  | { ok: false; status: number; message: string };

async function mutateRowWithCas(
  voyageId: string,
  legNumber: number,
  crewId: string,
  supabase: SupabaseClient | null,
  computeNext: (
    existing: VoyageReadinessRecord | null,
    nowIso: string
  ) => CasMutationStepResult
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  for (let attempt = 1; attempt <= MAX_CAS_ATTEMPTS; attempt += 1) {
    const existing = await readSingleRow(voyageId, legNumber, supabase);
    const expectedUpdatedAt = existing ? existing.updatedAt : null;
    const nowIso = nextDistinctUpdatedAt(expectedUpdatedAt);

    const computed = computeNext(existing, nowIso);
    if (!computed.ok) {
      return computed;
    }

    const writeResult = await writeSingleRowCas(
      {
        voyageId,
        legNumber,
        watchConfig: computed.watchConfig,
        checklistItems: computed.checklistItems,
        customItems: computed.customItems,
        updatedByCrewId: crewId,
        updatedAt: nowIso,
      },
      expectedUpdatedAt,
      supabase
    );

    if (writeResult === 'written') {
      return { ok: true };
    }
  }

  return {
    ok: false,
    status: 409,
    message: 'Concurrent readiness update conflict. Please retry your change.',
  };
}

export async function GET(
  req: NextRequest
): Promise<NextResponse<VoyageReadinessApiResponse>> {
  try {
    const voyageId = parseVoyageIdParam(req.nextUrl.searchParams.get('voyageId'));
    if (voyageId === 'invalid') {
      return NextResponse.json(
        { success: false, message: 'Invalid voyageId parameter.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const legParam = parseLegQueryParam(req.nextUrl.searchParams.get('leg'));
    if (legParam === 'invalid') {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid leg parameter. Must be an integer between 0 and 30.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const loaded = await loadVoyageReadinessRows(voyageId, supabase);
    if (!loaded.ok) {
      return NextResponse.json(
        { success: false, message: loaded.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      shapeReadinessResponse(voyageId, loaded.source, loaded.rows, legParam),
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error in GET /api/voyages/readiness:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error loading voyage readiness.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

async function handleMutation(
  req: NextRequest
): Promise<NextResponse<VoyageReadinessApiResponse>> {
  try {
    const crew = await getCrewFromRequest(req);
    if (!crew) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Sign in as crew to sync watch bills and readiness checkmarks.',
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    if (!checkRateLimit(`readiness:${crew.id}`, 60, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Too many readiness updates in a short window. Please wait a moment and try again.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    const bodyResult = await parseSafeJsonBody(req);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, message: bodyResult.message },
        { status: bodyResult.status, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = ReadinessMutationSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || 'Invalid readiness payload.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const mutation = parsed.data;
    const supabase = getSupabaseServerClient();
    const recognized = await isRecognizedVoyageId(mutation.voyageId, supabase);
    if (!recognized) {
      return NextResponse.json(
        { success: false, message: 'Unknown or unrecognized voyageId.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Pre-validate non-DB constraints before entering the per-voyage mutation lock
    let sanitizedCustomTitle = '';
    let sanitizedCustomDetail = '';
    if (mutation.action === 'add_custom_item') {
      sanitizedCustomTitle = cleanReadinessCopy(mutation.item.title, 120);
      sanitizedCustomDetail = cleanReadinessCopy(mutation.item.detail, 300);
      if (!sanitizedCustomTitle) {
        return NextResponse.json(
          {
            success: false,
            message:
              'Custom checklist item title must contain readable text (emojis and control characters are not allowed).',
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    if (mutation.action === 'update_watch_config') {
      const maxLegs = await resolveVoyageMaxLegs(mutation.voyageId, supabase);
      if (mutation.legNumber !== 0 && mutation.legNumber > maxLegs) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid legNumber ${mutation.legNumber} for voyage "${mutation.voyageId}" (max ${maxLegs} legs).`,
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    return await withVoyageReadinessLock(mutation.voyageId, async () => {
      let requestedLeg: number | null = null;

      if (mutation.action === 'toggle_item') {
        const result = await mutateRowWithCas(
          mutation.voyageId,
          0,
          crew.id,
          supabase,
          (existing, nowIso) => {
            const mergedChecklist = sanitizeChecklistStatusMap(
              existing?.checklistItems ?? {}
            );

            const alreadyPresent = Object.prototype.hasOwnProperty.call(
              mergedChecklist,
              mutation.itemId
            );
            if (
              !alreadyPresent &&
              Object.keys(mergedChecklist).length >= MAX_CHECKLIST_STATUS_KEYS
            ) {
              return {
                ok: false,
                status: 400,
                message: `Checklist status limit (${MAX_CHECKLIST_STATUS_KEYS} items) reached for this voyage.`,
              };
            }

            const prevEntry = alreadyPresent
              ? mergedChecklist[mutation.itemId]
              : undefined;
            let nextNote: string | null | undefined;
            if (mutation.note !== undefined) {
              if (mutation.note === null) {
                nextNote = null;
              } else {
                const cleanedNote = cleanReadinessCopy(mutation.note, 200);
                nextNote = cleanedNote.length > 0 ? cleanedNote : null;
              }
            } else if (prevEntry?.note !== undefined) {
              nextNote = prevEntry.note;
            }

            // Server-authoritative stamping ONLY on the mutated item; client-forged handles/timestamps stripped by Zod
            const nextEntry: ChecklistItemStatus = {
              checked: mutation.checked,
              checkedByHandle: mutation.checked ? crew.handle : null,
              checkedAt: mutation.checked ? nowIso : null,
              ...(nextNote !== undefined ? { note: nextNote } : {}),
            };

            mergedChecklist[mutation.itemId] = nextEntry;

            return {
              ok: true,
              watchConfig: existing?.watchConfig ?? {},
              checklistItems: mergedChecklist,
              customItems: sanitizeCustomReadinessItems(
                existing?.customItems ?? []
              ),
            };
          }
        );

        if (!result.ok) {
          return NextResponse.json(
            { success: false, message: result.message },
            { status: result.status, headers: NO_STORE_HEADERS }
          );
        }
      } else if (mutation.action === 'add_custom_item') {
        const newItemId = `custom:${crypto
          .randomUUID()
          .replace(/-/g, '')
          .slice(0, 12)}`;

        const result = await mutateRowWithCas(
          mutation.voyageId,
          0,
          crew.id,
          supabase,
          (existing, nowIso) => {
            const existingCustom = sanitizeCustomReadinessItems(
              existing?.customItems ?? []
            );

            if (existingCustom.length >= MAX_CUSTOM_READINESS_ITEMS) {
              return {
                ok: false,
                status: 400,
                message: `Maximum of ${MAX_CUSTOM_READINESS_ITEMS} custom checklist items allowed per voyage.`,
              };
            }

            const newItem: CustomReadinessItem = {
              id: newItemId,
              bucket: mutation.item.bucket,
              title: sanitizedCustomTitle,
              detail: sanitizedCustomDetail,
              createdByHandle: crew.handle,
              createdAt: nowIso,
            };

            return {
              ok: true,
              watchConfig: existing?.watchConfig ?? {},
              checklistItems: sanitizeChecklistStatusMap(
                existing?.checklistItems ?? {}
              ),
              customItems: [...existingCustom, newItem],
            };
          }
        );

        if (!result.ok) {
          return NextResponse.json(
            { success: false, message: result.message },
            { status: result.status, headers: NO_STORE_HEADERS }
          );
        }
      } else if (mutation.action === 'delete_custom_item') {
        const result = await mutateRowWithCas(
          mutation.voyageId,
          0,
          crew.id,
          supabase,
          (existing) => {
            const existingCustom = sanitizeCustomReadinessItems(
              existing?.customItems ?? []
            );
            const nextCustom = existingCustom.filter(
              (item) => item.id !== mutation.itemId
            );
            const mergedChecklist = sanitizeChecklistStatusMap(
              existing?.checklistItems ?? {}
            );
            if (
              Object.prototype.hasOwnProperty.call(
                mergedChecklist,
                mutation.itemId
              )
            ) {
              delete mergedChecklist[mutation.itemId];
            }

            return {
              ok: true,
              watchConfig: existing?.watchConfig ?? {},
              checklistItems: mergedChecklist,
              customItems: nextCustom,
            };
          }
        );

        if (!result.ok) {
          return NextResponse.json(
            { success: false, message: result.message },
            { status: result.status, headers: NO_STORE_HEADERS }
          );
        }
      } else if (mutation.action === 'update_watch_config') {
        requestedLeg = mutation.legNumber;
        const sanitizedWatchConfig = sanitizeWatchBillConfig({
          ...mutation.watchConfig,
          legNumber: mutation.legNumber,
        });

        const legResult = await mutateRowWithCas(
          mutation.voyageId,
          mutation.legNumber,
          crew.id,
          supabase,
          (existingLegRow) => ({
            ok: true,
            watchConfig: sanitizedWatchConfig,
            checklistItems: sanitizeChecklistStatusMap(
              existingLegRow?.checklistItems ?? {}
            ),
            customItems: sanitizeCustomReadinessItems(
              existingLegRow?.customItems ?? []
            ),
          })
        );

        if (!legResult.ok) {
          return NextResponse.json(
            { success: false, message: legResult.message },
            { status: legResult.status, headers: NO_STORE_HEADERS }
          );
        }

        // Update voyage-level pointer on leg_number = 0 so /voyages/dossier opens the crew's selected watch leg
        if (mutation.legNumber >= 1) {
          const pointerResult = await mutateRowWithCas(
            mutation.voyageId,
            0,
            crew.id,
            supabase,
            (voyageRow) => ({
              ok: true,
              watchConfig: {
                ...(voyageRow?.watchConfig ?? {}),
                selectedWatchLegNumber: mutation.legNumber,
              },
              checklistItems: sanitizeChecklistStatusMap(
                voyageRow?.checklistItems ?? {}
              ),
              customItems: sanitizeCustomReadinessItems(
                voyageRow?.customItems ?? []
              ),
            })
          );

          if (!pointerResult.ok) {
            return NextResponse.json(
              { success: false, message: pointerResult.message },
              { status: pointerResult.status, headers: NO_STORE_HEADERS }
            );
          }
        }
      }

      const loaded = await loadVoyageReadinessRows(mutation.voyageId, supabase);
      if (!loaded.ok) {
        return NextResponse.json(
          { success: false, message: loaded.message },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        shapeReadinessResponse(
          mutation.voyageId,
          loaded.source,
          loaded.rows,
          requestedLeg
        ),
        { status: 200, headers: NO_STORE_HEADERS }
      );
    });
  } catch (error) {
    console.error('Unexpected error in PUT/PATCH /api/voyages/readiness:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error updating voyage readiness.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(
  req: NextRequest
): Promise<NextResponse<VoyageReadinessApiResponse>> {
  return handleMutation(req);
}

export async function PATCH(
  req: NextRequest
): Promise<NextResponse<VoyageReadinessApiResponse>> {
  return handleMutation(req);
}
