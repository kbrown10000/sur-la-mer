import crypto from 'node:crypto';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { SEEDED_LEG_HOSTS } from '@/data/leg-hosts';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { sanitizePlainText } from '@/data/store-products';
import { isReservedObjectKey } from '@/lib/planner-store';
import type { LegHostRecord, LegHostTheme, LegHostsResponse } from '@/types/leg-hosts';

const HOST_THEMES = [
  'family',
  'friends',
  'colleagues-bots',
  'celebration',
] as const satisfies readonly LegHostTheme[];

export const LegHostSubmissionSchema = z.object({
  voyageId: z.string().trim().max(120).optional(),
  corridorId: z.string().trim().max(120).nullable().optional(),
  legNumber: z.number().int().min(1, 'Leg must be 1 or greater'),
  hostName: z
    .string()
    .transform((v) => sanitizePlainText(v, 60))
    .pipe(z.string().min(2, 'Enter your name, family name, or team (2+ chars)').max(60)),
  email: z
    .string()
    .trim()
    .email('Enter a valid private email so Kevin & Jeff can coordinate with you')
    .max(120),
  theme: z.enum(HOST_THEMES),
  title: z
    .string()
    .transform((v) => sanitizePlainText(v, 80))
    .pipe(z.string().min(3, 'Give your hosted leg a short title (3+ chars)').max(80)),
  tagline: z
    .string()
    .transform((v) => sanitizePlainText(v, 220))
    .pipe(z.string().min(8, 'Add a quick note inviting your circle (8+ chars)').max(220)),
  website: z.string().max(120).optional(),
});

export type ValidatedLegHostSubmission = z.infer<typeof LegHostSubmissionSchema>;

interface PrivateLegHostContact {
  legHostId: string;
  email: string;
  createdAt: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __surLaMerLegHosts: Map<string, LegHostRecord> | undefined;
  // eslint-disable-next-line no-var
  var __surLaMerLegHostContacts: Map<string, PrivateLegHostContact> | undefined;
}

function hostMapKey(voyageId: string, legNumber: number): string {
  return `${voyageId}:${legNumber}`;
}

function getFallbackHostMap(): Map<string, LegHostRecord> {
  if (!globalThis.__surLaMerLegHosts) {
    globalThis.__surLaMerLegHosts = new Map<string, LegHostRecord>();
  }
  return globalThis.__surLaMerLegHosts;
}

function getFallbackContactMap(): Map<string, PrivateLegHostContact> {
  if (!globalThis.__surLaMerLegHostContacts) {
    globalThis.__surLaMerLegHostContacts = new Map<string, PrivateLegHostContact>();
  }
  return globalThis.__surLaMerLegHostContacts;
}

export function resetFallbackLegHostsForTests(): void {
  globalThis.__surLaMerLegHosts = new Map<string, LegHostRecord>();
  globalThis.__surLaMerLegHostContacts = new Map<string, PrivateLegHostContact>();
}

function mergeWithSeeded(
  liveHosts: LegHostRecord[],
  includeSeeded: boolean
): LegHostRecord[] {
  const byKey = new Map<string, LegHostRecord>();
  if (includeSeeded) {
    for (const seeded of SEEDED_LEG_HOSTS) {
      byKey.set(hostMapKey(seeded.voyageId || FLAGSHIP_VOYAGE_ID, seeded.legNumber), seeded);
    }
  }
  for (const live of liveHosts) {
    const vId = live.voyageId || FLAGSHIP_VOYAGE_ID;
    byKey.set(hostMapKey(vId, live.legNumber), {
      ...live,
      voyageId: vId,
    });
  }
  return Array.from(byKey.values()).sort((a, b) => {
    if (a.voyageId !== b.voyageId) {
      return a.voyageId.localeCompare(b.voyageId);
    }
    return a.legNumber - b.legNumber;
  });
}

export function getFallbackHostedLegCountsByVoyage(): Record<string, number> {
  const merged = mergeWithSeeded(Array.from(getFallbackHostMap().values()), true);
  const counts: Record<string, number> = Object.create(null);
  for (const host of merged) {
    const vId = host.voyageId || FLAGSHIP_VOYAGE_ID;
    if (isReservedObjectKey(vId)) continue;
    counts[vId] = (counts[vId] ?? 0) + 1;
  }
  return counts;
}

export async function getLegHosts(
  voyageId: string = FLAGSHIP_VOYAGE_ID
): Promise<LegHostsResponse> {
  const normalized = voyageId.trim() || FLAGSHIP_VOYAGE_ID;
  const isAll = normalized === 'all';
  const includeSeeded = isAll || normalized === FLAGSHIP_VOYAGE_ID;
  const supabase = getSupabaseServerClient();

  if (supabase) {
    try {
      let query = supabase
        .from('leg_hosts')
        .select(
          'id, voyage_id, corridor_id, leg_number, host_name, theme, title, tagline, bots_at_work_summary, created_at'
        )
        .order('leg_number', { ascending: true });

      if (!isAll) {
        query = query.eq('voyage_id', normalized);
      }

      const { data, error } = await query;

      if (!error && Array.isArray(data)) {
        const live: LegHostRecord[] = data.map((row) => ({
          id: String(row.id),
          voyageId:
            typeof row.voyage_id === 'string' && row.voyage_id.trim().length > 0
              ? row.voyage_id.trim()
              : FLAGSHIP_VOYAGE_ID,
          corridorId: row.corridor_id ? String(row.corridor_id) : null,
          legNumber: Number(row.leg_number),
          hostName: String(row.host_name),
          theme: row.theme as LegHostTheme,
          title: String(row.title),
          tagline: String(row.tagline),
          botsAtWorkSummary: row.bots_at_work_summary ? String(row.bots_at_work_summary) : null,
          createdAt: String(row.created_at),
        }));

        return {
          success: true,
          hosts: mergeWithSeeded(live, includeSeeded),
          source: 'supabase',
        };
      }
    } catch (error) {
      console.warn('Supabase leg_hosts query failed, falling back to memory:', error);
    }
  }

  const allLocal = Array.from(getFallbackHostMap().values());
  const filteredLocal = isAll
    ? allLocal
    : allLocal.filter((h) => (h.voyageId || FLAGSHIP_VOYAGE_ID) === normalized);

  return {
    success: true,
    hosts: mergeWithSeeded(filteredLocal, includeSeeded),
    source: 'fallback',
  };
}

export async function upsertLegHost(
  input: ValidatedLegHostSubmission & {
    voyageId?: string;
    corridorId?: string | null;
  }
): Promise<{ host: LegHostRecord; source: 'supabase' | 'fallback' }> {
  const voyageId = input.voyageId?.trim() || FLAGSHIP_VOYAGE_ID;
  const corridorId = input.corridorId?.trim() || null;
  const createdAt = new Date().toISOString();
  const botsSummary =
    input.theme === 'colleagues-bots'
      ? 'AI agents running via Starlink Maritime while the crew trims sails and hosts 17:30 cockpit demos.'
      : null;

  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('leg_hosts')
        .upsert(
          {
            voyage_id: voyageId,
            corridor_id: corridorId,
            leg_number: input.legNumber,
            host_name: input.hostName,
            theme: input.theme,
            title: input.title,
            tagline: input.tagline,
            bots_at_work_summary: botsSummary,
          },
          { onConflict: 'voyage_id,leg_number' }
        )
        .select(
          'id, voyage_id, corridor_id, leg_number, host_name, theme, title, tagline, bots_at_work_summary, created_at'
        )
        .single();

      if (!error && data) {
        const { error: contactErr } = await supabase
          .from('leg_host_contacts')
          .upsert(
            {
              leg_host_id: data.id,
              email: input.email,
            },
            { onConflict: 'leg_host_id' }
          );

        if (contactErr) {
          console.error('Supabase leg_host_contacts upsert warning:', contactErr);
        }

        return {
          host: {
            id: String(data.id),
            voyageId:
              typeof data.voyage_id === 'string' && data.voyage_id.trim().length > 0
                ? data.voyage_id.trim()
                : voyageId,
            corridorId: data.corridor_id ? String(data.corridor_id) : corridorId,
            legNumber: Number(data.leg_number),
            hostName: String(data.host_name),
            theme: data.theme as LegHostTheme,
            title: String(data.title),
            tagline: String(data.tagline),
            botsAtWorkSummary: data.bots_at_work_summary
              ? String(data.bots_at_work_summary)
              : null,
            createdAt: String(data.created_at),
          },
          source: 'supabase',
        };
      }
    } catch (error) {
      console.warn('Supabase leg_hosts upsert failed, falling back to memory:', error);
    }
  }

  const id = `local-host-${crypto.randomUUID()}`;
  const record: LegHostRecord = {
    id,
    voyageId,
    corridorId,
    legNumber: input.legNumber,
    hostName: input.hostName,
    theme: input.theme,
    title: input.title,
    tagline: input.tagline,
    botsAtWorkSummary: botsSummary,
    createdAt,
  };

  getFallbackHostMap().set(hostMapKey(voyageId, input.legNumber), record);
  getFallbackContactMap().set(id, {
    legHostId: id,
    email: input.email,
    createdAt,
  });

  return { host: record, source: 'fallback' };
}
