import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import {
  getCrewFromRequest,
  isSkipperHandle,
  pickAvatarColor,
} from '@/lib/crew-auth';
import {
  deleteFallbackVoyageScenario,
  findFallbackCrewById,
  getFallbackVoyageScenarioById,
  updateFallbackVoyageScenario,
} from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import type {
  CorridorRef,
  LayoverBlock,
  NamingDisplayMode,
} from '@/types/routing';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{2,79}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const RESERVED_PRESET_SLUGS = new Set<string>(
  CURATED_VOYAGE_PRESETS.flatMap((preset) => [preset.id, preset.slug])
);

interface SafeCrewMeta {
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
}

interface SavedVoyageScenarioRecord {
  id: string;
  slug: string;
  crewId: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarColor: string;
  authorIsSkipper: boolean;
  title: string;
  description: string;
  vesselProfileId: string;
  originNodeId: string;
  destinationNodeId: string;
  corridorRefs: CorridorRef[];
  layovers: LayoverBlock[];
  startDate: string;
  namingMode: NamingDisplayMode;
  isOfficial: boolean;
  createdAt: string;
  updatedAt: string;
}

function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  return (forwardedFor ? forwardedFor.split(',')[0].trim() : realIp) || '127.0.0.1';
}

function isValidIsoDateString(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) {
    return false;
  }
  const [yStr, mStr, dStr] = value.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 2000 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

async function parseSafeJsonBody(
  req: NextRequest
): Promise<{ ok: true; data: unknown } | { ok: false; message: string }> {
  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, message: 'Invalid JSON request payload.' };
  }

  let forbiddenKeyFound = false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        forbiddenKeyFound = true;
      }
      return value;
    });
  } catch {
    return { ok: false, message: 'Invalid JSON request payload.' };
  }

  if (forbiddenKeyFound) {
    return { ok: false, message: 'Forbidden object key in JSON payload.' };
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
        if (FORBIDDEN_JSON_KEYS.has(key)) {
          return { ok: false, message: 'Forbidden object key in JSON payload.' };
        }
        stack.push((current as Record<string, unknown>)[key]);
      }
    }
  }

  return { ok: true, data: parsed };
}

const CorridorRefSchema = z.object({
  edgeId: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine((id) => CORRIDOR_EDGE_MAP.has(id), {
      message: 'Unknown corridor edgeId.',
    }),
  direction: z.enum(['forward', 'reverse']),
  anchorNightsAtDest: z.number().int().min(0).max(365).optional(),
  selectedAnchorageIds: z
    .array(z.string().trim().min(1).max(80))
    .max(20)
    .transform((ids) => ids.filter((id) => !FORBIDDEN_JSON_KEYS.has(id)))
    .optional(),
  intermediateNightsByStop: z
    .record(z.string().trim().min(1).max(80), z.number().int().min(0).max(30))
    .refine((rec) => Object.keys(rec).length <= 20, {
      message: 'intermediateNightsByStop may contain at most 20 stops.',
    })
    .transform((rec) => {
      const clean: Record<string, number> = {};
      for (const [key, val] of Object.entries(rec)) {
        const trimmedKey = key.trim();
        if (!trimmedKey || FORBIDDEN_JSON_KEYS.has(trimmedKey)) continue;
        clean[trimmedKey] = val;
      }
      return clean;
    })
    .optional(),
});

const LayoverBlockSchema = z.object({
  nodeId: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((id) => NAV_NODE_MAP.has(id), {
      message: 'Layover nodeId must be a registered NavNode.',
    }),
  reason: z.enum([
    'winter-ice-closure',
    'hurricane-season',
    'spring-staging',
    'refit-or-cruising',
  ]),
  minStayDays: z.number().int().min(0).max(365),
  targetResumeMonthIndex: z.number().int().min(0).max(11),
  targetResumeDay: z.number().int().min(1).max(31).optional(),
  recommendedHarbors: z
    .array(z.string().trim().min(1).max(120))
    .max(10)
    .optional()
    .default([]),
  note: z.string().trim().max(400).optional().default(''),
});

const PatchScenarioSchema = z
  .object({
    title: z.string().trim().min(2).max(100).optional(),
    slug: z
      .string()
      .trim()
      .regex(
        SLUG_REGEX,
        'Slug must be 3–80 lowercase alphanumeric characters or hyphens.'
      )
      .optional(),
    description: z.string().trim().max(400).nullable().optional(),
    vesselProfileId: z.string().trim().min(1).max(80).optional(),
    originNodeId: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .refine((id) => NAV_NODE_MAP.has(id), {
        message: 'Unknown originNodeId.',
      })
      .optional(),
    destinationNodeId: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .refine((id) => NAV_NODE_MAP.has(id), {
        message: 'Unknown destinationNodeId.',
      })
      .optional(),
    corridorRefs: z.array(CorridorRefSchema).min(1).max(30).optional(),
    layovers: z.array(LayoverBlockSchema).max(10).optional(),
    startDate: z
      .string()
      .trim()
      .refine(isValidIsoDateString, {
        message: 'startDate must be a valid YYYY-MM-DD calendar date.',
      })
      .optional(),
    namingMode: z.enum(['dual', 'international', 'us-federal']).optional(),
    isOfficial: z.boolean().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one field must be provided to update a voyage scenario.',
  });

function validateCorridorChain(
  originNodeId: string,
  destinationNodeId: string,
  corridorRefs: CorridorRef[]
): string | null {
  if (!NAV_NODE_MAP.has(originNodeId)) {
    return `Unknown originNodeId: ${originNodeId}`;
  }
  if (!NAV_NODE_MAP.has(destinationNodeId)) {
    return `Unknown destinationNodeId: ${destinationNodeId}`;
  }
  if (corridorRefs.length === 0) {
    return 'corridorRefs must contain at least one corridor leg.';
  }

  let currentNodeId = originNodeId;
  for (let i = 0; i < corridorRefs.length; i += 1) {
    const ref = corridorRefs[i];
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    if (!edge) {
      return `Unknown corridor edgeId at index ${i}: ${ref.edgeId}`;
    }
    if (ref.direction === 'reverse' && !edge.reversible) {
      return `Corridor "${ref.edgeId}" is not reversible.`;
    }
    const legStart = ref.direction === 'forward' ? edge.fromNodeId : edge.toNodeId;
    const legEnd = ref.direction === 'forward' ? edge.toNodeId : edge.fromNodeId;
    if (legStart !== currentNodeId) {
      return `Disconnected corridor chain at index ${i}: expected start "${currentNodeId}", got "${legStart}".`;
    }
    currentNodeId = legEnd;
  }

  if (currentNodeId !== destinationNodeId) {
    return `Corridor chain ends at "${currentNodeId}" instead of destinationNodeId "${destinationNodeId}".`;
  }
  return null;
}

function normalizeCorridorRefs(raw: unknown): CorridorRef[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: CorridorRef[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.edgeId !== 'string' ||
      (rec.direction !== 'forward' && rec.direction !== 'reverse')
    ) {
      continue;
    }
    const normalized: CorridorRef = {
      edgeId: rec.edgeId,
      direction: rec.direction,
    };
    if (
      typeof rec.anchorNightsAtDest === 'number' &&
      Number.isFinite(rec.anchorNightsAtDest)
    ) {
      normalized.anchorNightsAtDest = Math.max(
        0,
        Math.min(365, Math.round(rec.anchorNightsAtDest))
      );
    }
    if (Array.isArray(rec.selectedAnchorageIds)) {
      const cleanIds: string[] = [];
      for (const rawId of rec.selectedAnchorageIds) {
        if (typeof rawId !== 'string') continue;
        const trimmed = rawId.trim();
        if (trimmed.length >= 1 && trimmed.length <= 80 && !FORBIDDEN_JSON_KEYS.has(trimmed)) {
          cleanIds.push(trimmed);
          if (cleanIds.length >= 20) break;
        }
      }
      normalized.selectedAnchorageIds = cleanIds;
    }
    if (
      rec.intermediateNightsByStop &&
      typeof rec.intermediateNightsByStop === 'object' &&
      !Array.isArray(rec.intermediateNightsByStop)
    ) {
      const cleanNights: Record<string, number> = {};
      let count = 0;
      for (const [k, v] of Object.entries(
        rec.intermediateNightsByStop as Record<string, unknown>
      )) {
        const trimmedKey = k.trim();
        if (
          !trimmedKey ||
          trimmedKey.length > 80 ||
          FORBIDDEN_JSON_KEYS.has(trimmedKey)
        ) {
          continue;
        }
        if (typeof v === 'number' && Number.isFinite(v)) {
          cleanNights[trimmedKey] = Math.max(0, Math.min(30, Math.round(v)));
          count += 1;
          if (count >= 20) break;
        }
      }
      normalized.intermediateNightsByStop = cleanNights;
    }
    out.push(normalized);
  }
  return out;
}

function normalizeLayovers(raw: unknown): LayoverBlock[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (item): item is LayoverBlock =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as LayoverBlock).nodeId === 'string'
  );
}

function resolveFallbackAuthor(crewId: string): SafeCrewMeta {
  const account = findFallbackCrewById(crewId);
  if (!account) {
    return {
      handle: 'crew',
      displayName: 'Crew Member',
      isSkipper: false,
      avatarColor: '#1B576E',
    };
  }
  return {
    handle: account.handle,
    displayName: account.displayName,
    isSkipper: account.isSkipper || isSkipperHandle(account.handle),
    avatarColor: account.avatarColor,
  };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<
  NextResponse<{
    success: boolean;
    scenario?: SavedVoyageScenarioRecord;
    fallback?: boolean;
    message?: string;
  }>
> {
  try {
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { success: false, message: 'Invalid scenario ID format.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: row, error } = await supabase
        .from('voyage_scenarios')
        .select(
          'id, slug, crew_id, title, description, vessel_profile_id, origin_node_id, destination_node_id, corridor_refs, layovers, start_date, naming_mode, is_official, created_at, updated_at'
        )
        .eq('id', id)
        .maybeSingle();

      if (error) {
        if (error.code === '22P02') {
          return NextResponse.json(
            { success: false, message: 'Invalid scenario ID format.' },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase voyage_scenarios GET [id] error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not load voyage scenario.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!row) {
        return NextResponse.json(
          { success: false, message: 'Voyage scenario not found.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      const { data: authorRow } = await supabase
        .from('crew_accounts')
        .select('id, handle, display_name, is_skipper, avatar_color')
        .eq('id', row.crew_id)
        .maybeSingle();

      const authorHandle = authorRow?.handle || 'crew';
      const scenario: SavedVoyageScenarioRecord = {
        id: row.id,
        slug: row.slug,
        crewId: row.crew_id,
        authorHandle,
        authorDisplayName: authorRow?.display_name || 'Crew Member',
        authorAvatarColor:
          authorRow?.avatar_color || pickAvatarColor(authorHandle),
        authorIsSkipper: authorRow
          ? Boolean(authorRow.is_skipper) || isSkipperHandle(authorRow.handle)
          : false,
        title: row.title,
        description: row.description || '',
        vesselProfileId: row.vessel_profile_id || 'jeanneau-so-49',
        originNodeId: row.origin_node_id,
        destinationNodeId: row.destination_node_id,
        corridorRefs: normalizeCorridorRefs(row.corridor_refs),
        layovers: normalizeLayovers(row.layovers),
        startDate: row.start_date,
        namingMode: (row.naming_mode as NamingDisplayMode) || 'dual',
        isOfficial: Boolean(row.is_official),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };

      return NextResponse.json(
        { success: true, scenario, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const found = getFallbackVoyageScenarioById(id);
    if (!found) {
      return NextResponse.json(
        { success: false, message: 'Voyage scenario not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const author = resolveFallbackAuthor(found.crewId);
    const scenario: SavedVoyageScenarioRecord = {
      id: found.id,
      slug: found.slug,
      crewId: found.crewId,
      authorHandle: author.handle,
      authorDisplayName: author.displayName,
      authorAvatarColor: author.avatarColor,
      authorIsSkipper: author.isSkipper,
      title: found.title,
      description: found.description || '',
      vesselProfileId: found.vesselProfileId,
      originNodeId: found.originNodeId,
      destinationNodeId: found.destinationNodeId,
      corridorRefs: found.corridorRefs,
      layovers: found.layovers,
      startDate: found.startDate,
      namingMode: found.namingMode,
      isOfficial: found.isOfficial,
      createdAt: found.createdAt,
      updatedAt: found.updatedAt,
    };

    return NextResponse.json(
      { success: true, scenario, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error fetching voyage scenario:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error loading voyage scenario.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<
  NextResponse<{
    success: boolean;
    scenario?: SavedVoyageScenarioRecord;
    fallback?: boolean;
    message?: string;
    errors?: Record<string, string[]>;
  }>
> {
  try {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(`scenarios:${clientIp}`, 15, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many scenario requests. Please wait a few minutes and try again.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in required.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { success: false, message: 'Invalid scenario ID format.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const bodyResult = await parseSafeJsonBody(req);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, message: bodyResult.message },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = PatchScenarioSchema.safeParse(bodyResult.data);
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
          message: 'Invalid voyage scenario update payload.',
          errors: fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const patch = parsed.data;
    if (patch.isOfficial !== undefined && !caller.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'Only Skippers can change official voyage scenario status.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    if (patch.slug !== undefined && RESERVED_PRESET_SLUGS.has(patch.slug)) {
      return NextResponse.json(
        {
          success: false,
          message: 'That scenario slug is reserved for a curated voyage preset.',
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: existing, error: findErr } = await supabase
        .from('voyage_scenarios')
        .select(
          'id, slug, crew_id, origin_node_id, destination_node_id, corridor_refs'
        )
        .eq('id', id)
        .maybeSingle();

      if (findErr) {
        if (findErr.code === '22P02') {
          return NextResponse.json(
            { success: false, message: 'Invalid scenario ID format.' },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase voyage_scenarios PATCH lookup error:', findErr);
        return NextResponse.json(
          { success: false, message: 'Could not look up voyage scenario.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!existing) {
        return NextResponse.json(
          { success: false, message: 'Voyage scenario not found.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      if (existing.crew_id !== caller.id && !caller.isSkipper) {
        return NextResponse.json(
          {
            success: false,
            message: 'You can only edit your own voyage scenarios.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const mergedOrigin = patch.originNodeId ?? existing.origin_node_id;
      const mergedDest = patch.destinationNodeId ?? existing.destination_node_id;
      const mergedCorridors =
        patch.corridorRefs ?? normalizeCorridorRefs(existing.corridor_refs);
      if (
        patch.originNodeId !== undefined ||
        patch.destinationNodeId !== undefined ||
        patch.corridorRefs !== undefined
      ) {
        const chainError = validateCorridorChain(
          mergedOrigin,
          mergedDest,
          mergedCorridors
        );
        if (chainError) {
          return NextResponse.json(
            {
              success: false,
              message: chainError,
              errors: { corridorRefs: [chainError] },
            },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
      }

      const dbUpdate: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (patch.title !== undefined) dbUpdate.title = patch.title;
      if (patch.slug !== undefined) dbUpdate.slug = patch.slug;
      if (patch.description !== undefined) {
        dbUpdate.description = patch.description?.trim() || null;
      }
      if (patch.vesselProfileId !== undefined) {
        dbUpdate.vessel_profile_id = patch.vesselProfileId;
      }
      if (patch.originNodeId !== undefined) {
        dbUpdate.origin_node_id = patch.originNodeId;
      }
      if (patch.destinationNodeId !== undefined) {
        dbUpdate.destination_node_id = patch.destinationNodeId;
      }
      if (patch.corridorRefs !== undefined) {
        dbUpdate.corridor_refs = patch.corridorRefs;
      }
      if (patch.layovers !== undefined) {
        dbUpdate.layovers = patch.layovers;
      }
      if (patch.startDate !== undefined) {
        dbUpdate.start_date = patch.startDate;
      }
      if (patch.namingMode !== undefined) {
        dbUpdate.naming_mode = patch.namingMode;
      }
      if (patch.isOfficial !== undefined) {
        dbUpdate.is_official = patch.isOfficial;
      }

      const { data: updated, error: updateErr } = await supabase
        .from('voyage_scenarios')
        .update(dbUpdate)
        .eq('id', id)
        .select(
          'id, slug, crew_id, title, description, vessel_profile_id, origin_node_id, destination_node_id, corridor_refs, layovers, start_date, naming_mode, is_official, created_at, updated_at'
        )
        .single();

      if (updateErr) {
        if (updateErr.code === '23505') {
          return NextResponse.json(
            {
              success: false,
              message: 'A voyage scenario with that slug already exists.',
            },
            { status: 409, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase voyage_scenarios PATCH error:', updateErr);
        return NextResponse.json(
          { success: false, message: 'Could not update voyage scenario.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!updated) {
        return NextResponse.json(
          { success: false, message: 'Could not update voyage scenario.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const { data: authorRow } = await supabase
        .from('crew_accounts')
        .select('id, handle, display_name, is_skipper, avatar_color')
        .eq('id', updated.crew_id)
        .maybeSingle();

      const authorHandle = authorRow?.handle || caller.handle;
      const scenario: SavedVoyageScenarioRecord = {
        id: updated.id,
        slug: updated.slug,
        crewId: updated.crew_id,
        authorHandle,
        authorDisplayName: authorRow?.display_name || caller.displayName,
        authorAvatarColor:
          authorRow?.avatar_color || pickAvatarColor(authorHandle),
        authorIsSkipper: authorRow
          ? Boolean(authorRow.is_skipper) || isSkipperHandle(authorRow.handle)
          : caller.isSkipper,
        title: updated.title,
        description: updated.description || '',
        vesselProfileId: updated.vessel_profile_id || 'jeanneau-so-49',
        originNodeId: updated.origin_node_id,
        destinationNodeId: updated.destination_node_id,
        corridorRefs: normalizeCorridorRefs(updated.corridor_refs),
        layovers: normalizeLayovers(updated.layovers),
        startDate: updated.start_date,
        namingMode: (updated.naming_mode as NamingDisplayMode) || 'dual',
        isOfficial: Boolean(updated.is_official),
        createdAt: updated.created_at,
        updatedAt: updated.updated_at,
      };

      return NextResponse.json(
        { success: true, scenario, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    // Offline fallback mode
    const existing = getFallbackVoyageScenarioById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Voyage scenario not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (existing.crewId !== caller.id && !caller.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'You can only edit your own voyage scenarios.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const mergedOrigin = patch.originNodeId ?? existing.originNodeId;
    const mergedDest = patch.destinationNodeId ?? existing.destinationNodeId;
    const mergedCorridors = patch.corridorRefs ?? existing.corridorRefs;
    if (
      patch.originNodeId !== undefined ||
      patch.destinationNodeId !== undefined ||
      patch.corridorRefs !== undefined
    ) {
      const chainError = validateCorridorChain(
        mergedOrigin,
        mergedDest,
        mergedCorridors
      );
      if (chainError) {
        return NextResponse.json(
          {
            success: false,
            message: chainError,
            errors: { corridorRefs: [chainError] },
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    let updated;
    try {
      updated = updateFallbackVoyageScenario(id, {
        ...(patch.slug !== undefined ? { slug: patch.slug } : {}),
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.description !== undefined
          ? { description: patch.description?.trim() || null }
          : {}),
        ...(patch.vesselProfileId !== undefined
          ? { vesselProfileId: patch.vesselProfileId }
          : {}),
        ...(patch.originNodeId !== undefined
          ? { originNodeId: patch.originNodeId }
          : {}),
        ...(patch.destinationNodeId !== undefined
          ? { destinationNodeId: patch.destinationNodeId }
          : {}),
        ...(patch.corridorRefs !== undefined
          ? { corridorRefs: patch.corridorRefs }
          : {}),
        ...(patch.layovers !== undefined ? { layovers: patch.layovers } : {}),
        ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
        ...(patch.namingMode !== undefined
          ? { namingMode: patch.namingMode }
          : {}),
        ...(patch.isOfficial !== undefined
          ? { isOfficial: patch.isOfficial }
          : {}),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_SLUG') {
        return NextResponse.json(
          {
            success: false,
            message: 'A voyage scenario with that slug already exists.',
          },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }
      throw err;
    }

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Voyage scenario not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const author = resolveFallbackAuthor(updated.crewId);
    const scenario: SavedVoyageScenarioRecord = {
      id: updated.id,
      slug: updated.slug,
      crewId: updated.crewId,
      authorHandle: author.handle,
      authorDisplayName: author.displayName,
      authorAvatarColor: author.avatarColor,
      authorIsSkipper: author.isSkipper,
      title: updated.title,
      description: updated.description || '',
      vesselProfileId: updated.vesselProfileId,
      originNodeId: updated.originNodeId,
      destinationNodeId: updated.destinationNodeId,
      corridorRefs: updated.corridorRefs,
      layovers: updated.layovers,
      startDate: updated.startDate,
      namingMode: updated.namingMode,
      isOfficial: updated.isOfficial,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };

    return NextResponse.json(
      { success: true, scenario, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error updating voyage scenario:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error updating voyage scenario.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<
  NextResponse<{
    success: boolean;
    deletedId?: string;
    removed?: boolean;
    fallback?: boolean;
    message?: string;
  }>
> {
  try {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(`scenarios:${clientIp}`, 15, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many scenario requests. Please wait a few minutes and try again.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    const caller = await getCrewFromRequest(req);
    if (!caller) {
      return NextResponse.json(
        { success: false, message: 'Sign in required.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { success: false, message: 'Invalid scenario ID format.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: existing, error: findErr } = await supabase
        .from('voyage_scenarios')
        .select('id, crew_id')
        .eq('id', id)
        .maybeSingle();

      if (findErr) {
        if (findErr.code === '22P02') {
          return NextResponse.json(
            { success: false, message: 'Invalid scenario ID format.' },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase voyage_scenarios DELETE lookup error:', findErr);
        return NextResponse.json(
          { success: false, message: 'Could not look up voyage scenario.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!existing) {
        return NextResponse.json(
          { success: false, message: 'Voyage scenario not found.' },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      if (existing.crew_id !== caller.id && !caller.isSkipper) {
        return NextResponse.json(
          {
            success: false,
            message: 'You can only delete your own voyage scenarios.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const { error: delErr } = await supabase
        .from('voyage_scenarios')
        .delete()
        .eq('id', id);

      if (delErr) {
        console.error('Supabase voyage_scenarios DELETE error:', delErr);
        return NextResponse.json(
          { success: false, message: 'Could not delete voyage scenario.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        { success: true, deletedId: id, removed: true, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const existing = getFallbackVoyageScenarioById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Voyage scenario not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (existing.crewId !== caller.id && !caller.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'You can only delete your own voyage scenarios.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const removed = deleteFallbackVoyageScenario(id);
    return NextResponse.json(
      { success: true, deletedId: id, removed, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error deleting voyage scenario:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error deleting voyage scenario.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
