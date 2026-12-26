import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import { resolveDestinationQuery } from '@/lib/alias-resolver';
import {
  getCrewFromRequest,
  isSkipperHandle,
  pickAvatarColor,
} from '@/lib/crew-auth';
import {
  createFallbackVoyageScenario,
  findFallbackCrewById,
  listFallbackVoyageScenarios,
} from '@/lib/planner-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';
import type {
  CorridorRef,
  LayoverBlock,
  NamingDisplayMode,
  VoyageScenario,
} from '@/types/routing';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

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

const CreateScenarioSchema = z.object({
  title: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .regex(
      SLUG_REGEX,
      'Slug must be 3–80 lowercase alphanumeric characters or hyphens.'
    ),
  description: z.string().trim().max(400).nullable().optional(),
  vesselProfileId: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .optional()
    .default('jeanneau-so-49'),
  originNodeId: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((id) => NAV_NODE_MAP.has(id), {
      message: 'Unknown originNodeId.',
    }),
  destinationNodeId: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((id) => NAV_NODE_MAP.has(id), {
      message: 'Unknown destinationNodeId.',
    }),
  corridorRefs: z.array(CorridorRefSchema).min(1).max(30),
  layovers: z.array(LayoverBlockSchema).max(10).optional().default([]),
  startDate: z
    .string()
    .trim()
    .refine(isValidIsoDateString, {
      message: 'startDate must be a valid YYYY-MM-DD calendar date.',
    }),
  namingMode: z
    .enum(['dual', 'international', 'us-federal'])
    .optional()
    .default('dual'),
  isOfficial: z.boolean().optional().default(false),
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

function resolveFilterNodeIds(raw: string | null): Set<string> | null {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return null;
  }
  if (NAV_NODE_MAP.has(trimmed)) {
    return new Set([trimmed]);
  }
  const resolved = resolveDestinationQuery(trimmed);
  if (!resolved) {
    return new Set<string>();
  }
  return new Set<string>([resolved.nodeId, ...resolved.candidateNodeIds]);
}

function matchesOriginDest(
  originNodeId: string,
  destinationNodeId: string,
  originFilter: Set<string> | null,
  destFilter: Set<string> | null
): boolean {
  if (originFilter !== null && !originFilter.has(originNodeId)) {
    return false;
  }
  if (destFilter !== null && !destFilter.has(destinationNodeId)) {
    return false;
  }
  return true;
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

export async function GET(req: NextRequest): Promise<
  NextResponse<{
    success: boolean;
    curatedPresets?: VoyageScenario[];
    scenarios?: SavedVoyageScenarioRecord[];
    fallback?: boolean;
    message?: string;
  }>
> {
  try {
    const originFilter = resolveFilterNodeIds(
      req.nextUrl.searchParams.get('origin')
    );
    const destFilter = resolveFilterNodeIds(
      req.nextUrl.searchParams.get('dest') ??
        req.nextUrl.searchParams.get('destination')
    );

    const curatedPresets = CURATED_VOYAGE_PRESETS.filter((preset) =>
      matchesOriginDest(
        preset.originNodeId,
        preset.destinationNodeId,
        originFilter,
        destFilter
      )
    );

    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data: rows, error } = await supabase
        .from('voyage_scenarios')
        .select(
          'id, slug, crew_id, title, description, vessel_profile_id, origin_node_id, destination_node_id, corridor_refs, layovers, start_date, naming_mode, is_official, created_at, updated_at'
        )
        .order('updated_at', { ascending: false });

      if (error) {
        console.error('Supabase voyage_scenarios GET error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not load voyage scenarios.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const filteredRows = (rows || []).filter((row) =>
        matchesOriginDest(
          row.origin_node_id,
          row.destination_node_id,
          originFilter,
          destFilter
        )
      );

      const crewIds = Array.from(
        new Set(filteredRows.map((row) => row.crew_id as string))
      );
      const crewMap = new Map<string, SafeCrewMeta>();
      if (crewIds.length > 0) {
        const { data: crewRows } = await supabase
          .from('crew_accounts')
          .select('id, handle, display_name, is_skipper, avatar_color')
          .in('id', crewIds);

        for (const c of crewRows || []) {
          crewMap.set(c.id, {
            handle: c.handle,
            displayName: c.display_name,
            isSkipper: Boolean(c.is_skipper) || isSkipperHandle(c.handle),
            avatarColor: c.avatar_color || pickAvatarColor(c.handle),
          });
        }
      }

      const scenarios: SavedVoyageScenarioRecord[] = filteredRows.map((row) => {
        const author = crewMap.get(row.crew_id) || {
          handle: 'crew',
          displayName: 'Crew Member',
          isSkipper: false,
          avatarColor: '#1B576E',
        };
        return {
          id: row.id,
          slug: row.slug,
          crewId: row.crew_id,
          authorHandle: author.handle,
          authorDisplayName: author.displayName,
          authorAvatarColor: author.avatarColor,
          authorIsSkipper: author.isSkipper,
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
      });

      return NextResponse.json(
        { success: true, curatedPresets, scenarios, fallback: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const fallbackRows = listFallbackVoyageScenarios().filter((row) =>
      matchesOriginDest(
        row.originNodeId,
        row.destinationNodeId,
        originFilter,
        destFilter
      )
    );

    const scenarios: SavedVoyageScenarioRecord[] = fallbackRows.map((row) => {
      const account = findFallbackCrewById(row.crewId);
      const author: SafeCrewMeta = account
        ? {
            handle: account.handle,
            displayName: account.displayName,
            isSkipper: account.isSkipper || isSkipperHandle(account.handle),
            avatarColor: account.avatarColor,
          }
        : {
            handle: 'crew',
            displayName: 'Crew Member',
            isSkipper: false,
            avatarColor: '#1B576E',
          };

      return {
        id: row.id,
        slug: row.slug,
        crewId: row.crewId,
        authorHandle: author.handle,
        authorDisplayName: author.displayName,
        authorAvatarColor: author.avatarColor,
        authorIsSkipper: author.isSkipper,
        title: row.title,
        description: row.description || '',
        vesselProfileId: row.vesselProfileId,
        originNodeId: row.originNodeId,
        destinationNodeId: row.destinationNodeId,
        corridorRefs: row.corridorRefs,
        layovers: row.layovers,
        startDate: row.startDate,
        namingMode: row.namingMode,
        isOfficial: row.isOfficial,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    });

    return NextResponse.json(
      { success: true, curatedPresets, scenarios, fallback: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error listing voyage scenarios:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error loading voyage scenarios.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest): Promise<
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
        { success: false, message: 'Sign in to save a voyage scenario.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const bodyResult = await parseSafeJsonBody(req);
    if (!bodyResult.ok) {
      return NextResponse.json(
        { success: false, message: bodyResult.message },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = CreateScenarioSchema.safeParse(bodyResult.data);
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
          message: 'Please check your voyage scenario fields.',
          errors: fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const data = parsed.data;
    const chainError = validateCorridorChain(
      data.originNodeId,
      data.destinationNodeId,
      data.corridorRefs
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

    if (data.isOfficial === true && !caller.isSkipper) {
      return NextResponse.json(
        {
          success: false,
          message: 'Only Skippers can mark a voyage scenario as official.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    if (RESERVED_PRESET_SLUGS.has(data.slug)) {
      return NextResponse.json(
        {
          success: false,
          message: 'That scenario slug is reserved for a curated voyage preset.',
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const normalizedDescription = data.description?.trim() || null;
    const supabase = getSupabaseServerClient();

    if (supabase) {
      const nowIso = new Date().toISOString();
      const { data: inserted, error } = await supabase
        .from('voyage_scenarios')
        .insert({
          slug: data.slug,
          crew_id: caller.id,
          title: data.title,
          description: normalizedDescription,
          vessel_profile_id: data.vesselProfileId,
          origin_node_id: data.originNodeId,
          destination_node_id: data.destinationNodeId,
          corridor_refs: data.corridorRefs,
          layovers: data.layovers,
          start_date: data.startDate,
          naming_mode: data.namingMode,
          is_official: data.isOfficial,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select(
          'id, slug, crew_id, title, description, vessel_profile_id, origin_node_id, destination_node_id, corridor_refs, layovers, start_date, naming_mode, is_official, created_at, updated_at'
        )
        .single();

      if (error) {
        if (error.code === '23505') {
          return NextResponse.json(
            {
              success: false,
              message: 'A voyage scenario with that slug already exists.',
            },
            { status: 409, headers: NO_STORE_HEADERS }
          );
        }
        console.error('Supabase voyage_scenarios POST error:', error);
        return NextResponse.json(
          { success: false, message: 'Could not save voyage scenario.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (!inserted) {
        return NextResponse.json(
          { success: false, message: 'Could not save voyage scenario.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const scenario: SavedVoyageScenarioRecord = {
        id: inserted.id,
        slug: inserted.slug,
        crewId: caller.id,
        authorHandle: caller.handle,
        authorDisplayName: caller.displayName,
        authorAvatarColor: caller.avatarColor,
        authorIsSkipper: caller.isSkipper,
        title: inserted.title,
        description: inserted.description || '',
        vesselProfileId: inserted.vessel_profile_id || data.vesselProfileId,
        originNodeId: inserted.origin_node_id,
        destinationNodeId: inserted.destination_node_id,
        corridorRefs: normalizeCorridorRefs(inserted.corridor_refs),
        layovers: normalizeLayovers(inserted.layovers),
        startDate: inserted.start_date,
        namingMode: (inserted.naming_mode as NamingDisplayMode) || data.namingMode,
        isOfficial: Boolean(inserted.is_official),
        createdAt: inserted.created_at,
        updatedAt: inserted.updated_at,
      };

      return NextResponse.json(
        { success: true, scenario, fallback: false },
        { status: 201, headers: NO_STORE_HEADERS }
      );
    }

    let saved;
    try {
      saved = createFallbackVoyageScenario({
        slug: data.slug,
        crewId: caller.id,
        title: data.title,
        description: normalizedDescription,
        vesselProfileId: data.vesselProfileId,
        originNodeId: data.originNodeId,
        destinationNodeId: data.destinationNodeId,
        corridorRefs: data.corridorRefs,
        layovers: data.layovers,
        startDate: data.startDate,
        namingMode: data.namingMode,
        isOfficial: data.isOfficial,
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

    const scenario: SavedVoyageScenarioRecord = {
      id: saved.id,
      slug: saved.slug,
      crewId: saved.crewId,
      authorHandle: caller.handle,
      authorDisplayName: caller.displayName,
      authorAvatarColor: caller.avatarColor,
      authorIsSkipper: caller.isSkipper,
      title: saved.title,
      description: saved.description || '',
      vesselProfileId: saved.vesselProfileId,
      originNodeId: saved.originNodeId,
      destinationNodeId: saved.destinationNodeId,
      corridorRefs: saved.corridorRefs,
      layovers: saved.layovers,
      startDate: saved.startDate,
      namingMode: saved.namingMode,
      isOfficial: saved.isOfficial,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    };

    return NextResponse.json(
      { success: true, scenario, fallback: true },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Unexpected error creating voyage scenario:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error saving voyage scenario.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
