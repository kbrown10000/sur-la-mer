import crypto from 'node:crypto';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { SEEDED_LEG_HOSTS } from '@/data/leg-hosts';
import { sanitizePlainText } from '@/data/store-products';
import type { LegHostRecord, LegHostTheme, LegHostsResponse } from '@/types/leg-hosts';

const HOST_THEMES = [
  'family',
  'friends',
  'colleagues-bots',
  'celebration',
] as const satisfies readonly LegHostTheme[];

export const LegHostSubmissionSchema = z.object({
  legNumber: z.number().int().min(1, 'Leg must be between 1 and 11').max(11, 'Leg must be between 1 and 11'),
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
  var __surLaMerLegHosts: Map<number, LegHostRecord> | undefined;
  // eslint-disable-next-line no-var
  var __surLaMerLegHostContacts: Map<string, PrivateLegHostContact> | undefined;
}

function getFallbackHostMap(): Map<number, LegHostRecord> {
  if (!globalThis.__surLaMerLegHosts) {
    globalThis.__surLaMerLegHosts = new Map<number, LegHostRecord>();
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
  globalThis.__surLaMerLegHosts = new Map<number, LegHostRecord>();
  globalThis.__surLaMerLegHostContacts = new Map<string, PrivateLegHostContact>();
}

function mergeWithSeeded(liveHosts: LegHostRecord[]): LegHostRecord[] {
  const byLeg = new Map<number, LegHostRecord>();
  for (const seeded of SEEDED_LEG_HOSTS) {
    byLeg.set(seeded.legNumber, seeded);
  }
  for (const live of liveHosts) {
    byLeg.set(live.legNumber, live);
  }
  return Array.from(byLeg.values()).sort((a, b) => a.legNumber - b.legNumber);
}

export async function getLegHosts(): Promise<LegHostsResponse> {
  const supabase = getSupabaseServerClient();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('leg_hosts')
        .select('id, leg_number, host_name, theme, title, tagline, bots_at_work_summary, created_at')
        .order('leg_number', { ascending: true });

      if (!error && Array.isArray(data)) {
        const live: LegHostRecord[] = data.map((row) => ({
          id: String(row.id),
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
          hosts: mergeWithSeeded(live),
          source: 'supabase',
        };
      }
    } catch (error) {
      console.warn('Supabase leg_hosts query failed, falling back to memory:', error);
    }
  }

  return {
    success: true,
    hosts: mergeWithSeeded(Array.from(getFallbackHostMap().values())),
    source: 'fallback',
  };
}

export async function upsertLegHost(
  input: ValidatedLegHostSubmission
): Promise<{ host: LegHostRecord; source: 'supabase' | 'fallback' }> {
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
            leg_number: input.legNumber,
            host_name: input.hostName,
            theme: input.theme,
            title: input.title,
            tagline: input.tagline,
            bots_at_work_summary: botsSummary,
          },
          { onConflict: 'leg_number' }
        )
        .select('id, leg_number, host_name, theme, title, tagline, bots_at_work_summary, created_at')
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
    legNumber: input.legNumber,
    hostName: input.hostName,
    theme: input.theme,
    title: input.title,
    tagline: input.tagline,
    botsAtWorkSummary: botsSummary,
    createdAt,
  };

  getFallbackHostMap().set(input.legNumber, record);
  getFallbackContactMap().set(id, {
    legHostId: id,
    email: input.email,
    createdAt,
  });

  return { host: record, source: 'fallback' };
}
