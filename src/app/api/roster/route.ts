import { NextResponse } from 'next/server';
import { getSupabaseServerClient, getFallbackRosterEntries } from '@/lib/supabase/server';
import {
  findFallbackCrewById,
  listFallbackLegRegistrations,
} from '@/lib/planner-store';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import type { CanonicalPortSlug } from '@/types/ports';
import type {
  ParticipationType,
  RosterEntry,
  RosterListResponse,
} from '@/types/rsvp';
import type { LegParticipationRole, LegRegistrationStatus } from '@/types/crew';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

interface RawLegRegForRoster {
  crewId: string;
  displayName: string;
  legNumber: number;
  status: LegRegistrationStatus;
  participationRole: LegParticipationRole;
  partySize: number;
  note: string | null;
  updatedAt: string;
}

function mapRolesToParticipationType(
  roles: LegParticipationRole[]
): ParticipationType {
  const set = new Set(roles);
  if (set.size === 1 && set.has('sail_crew')) {
    return 'sail_leg';
  }
  if (set.size === 1 && set.has('meet_at_anchor')) {
    return 'port_visit';
  }
  return 'both';
}

function buildRosterEntriesFromLegRegistrations(
  rows: RawLegRegForRoster[]
): RosterEntry[] {
  const byCrew = new Map<string, RawLegRegForRoster[]>();
  for (const row of rows) {
    const existing = byCrew.get(row.crewId) || [];
    existing.push(row);
    byCrew.set(row.crewId, existing);
  }

  const synthesized: RosterEntry[] = [];

  for (const [crewId, regs] of byCrew.entries()) {
    const sortedByLeg = [...regs].sort((a, b) => a.legNumber - b.legNumber);
    const sortedByRecent = [...regs].sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    );

    const portSlugs: CanonicalPortSlug[] = [];
    const seenSlugs = new Set<string>();
    for (const reg of sortedByLeg) {
      const passage = SAILOR_PASSAGES[reg.legNumber - 1];
      const slug = passage?.joinPortSlug as CanonicalPortSlug | undefined;
      if (slug && !seenSlugs.has(slug)) {
        seenSlugs.add(slug);
        portSlugs.push(slug);
      }
    }

    if (portSlugs.length === 0) {
      continue;
    }

    const partySize = Math.min(
      8,
      Math.max(1, ...regs.map((r) => Number(r.partySize) || 1))
    );
    const participationType = mapRolesToParticipationType(
      regs.map((r) => r.participationRole)
    );
    const hasConfirmed = regs.some((r) => r.status === 'confirmed');
    const latestNote =
      sortedByRecent.find((r) => typeof r.note === 'string' && r.note.trim().length > 0)
        ?.note?.trim() ?? null;
    const latestUpdatedAt = sortedByRecent[0]?.updatedAt || new Date().toISOString();

    // Strictly project ONLY the 9 canonical RosterEntry keys; NEVER emit status: 'skipper'
    const entry: RosterEntry = {
      id: `crew-${crewId}`,
      display_name: sortedByRecent[0].displayName,
      participation_type: participationType,
      port_slugs: portSlugs,
      party_size: partySize,
      sailing_experience: null,
      hype_note: latestNote,
      status: hasConfirmed ? 'confirmed' : 'interested',
      created_at: latestUpdatedAt,
    };

    synthesized.push(entry);
  }

  return synthesized.sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  );
}

function mergeRosterEntries(
  baseEntries: RosterEntry[],
  crewEntries: RosterEntry[]
): RosterEntry[] {
  const seenIds = new Set<string>();
  const merged: RosterEntry[] = [];

  for (const entry of baseEntries) {
    if (!seenIds.has(entry.id)) {
      seenIds.add(entry.id);
      merged.push(entry);
    }
  }

  for (const entry of crewEntries) {
    if (!seenIds.has(entry.id)) {
      seenIds.add(entry.id);
      merged.push(entry);
    }
  }

  return merged;
}

function getFallbackMergedRoster(): RosterEntry[] {
  const baseEntries = getFallbackRosterEntries();
  const fallbackRegs = listFallbackLegRegistrations();

  const rawRegs: RawLegRegForRoster[] = fallbackRegs.flatMap((reg) => {
    const account = findFallbackCrewById(reg.crewId);
    if (!account) {
      return [];
    }
    return [
      {
        crewId: reg.crewId,
        displayName: account.displayName,
        legNumber: reg.legNumber,
        status: reg.status,
        participationRole: reg.participationRole,
        partySize: reg.partySize,
        note: reg.note || null,
        updatedAt: reg.updatedAt,
      },
    ];
  });

  const crewEntries = buildRosterEntriesFromLegRegistrations(rawRegs);
  return mergeRosterEntries(baseEntries, crewEntries);
}

export async function GET(): Promise<NextResponse<RosterListResponse>> {
  try {
    const supabase = getSupabaseServerClient();

    if (supabase) {
      try {
        const [{ data: rosterData, error: rosterError }, { data: regData, error: regError }] =
          await Promise.all([
            supabase
              .from('roster_entries')
              .select(
                'id, display_name, participation_type, port_slugs, party_size, sailing_experience, hype_note, status, created_at'
              )
              .order('created_at', { ascending: false }),
            supabase
              .from('leg_registrations')
              .select(
                'crew_id, leg_number, status, participation_role, party_size, note, updated_at'
              )
              .order('updated_at', { ascending: false }),
          ]);

        if (!rosterError && rosterData && rosterData.length > 0) {
          const baseEntries: RosterEntry[] = rosterData.map((row) => ({
            id: row.id,
            display_name: row.display_name,
            participation_type: row.participation_type,
            port_slugs: row.port_slugs,
            party_size: row.party_size,
            sailing_experience: row.sailing_experience,
            hype_note: row.hype_note,
            status: row.status,
            created_at: row.created_at,
          }));

          let crewEntries: RosterEntry[] = [];
          if (!regError && regData && regData.length > 0) {
            const crewIds = Array.from(
              new Set(regData.map((r) => r.crew_id as string))
            );
            const { data: crewRows } = await supabase
              .from('crew_accounts')
              .select('id, display_name')
              .in('id', crewIds);

            const nameById = new Map<string, string>();
            for (const c of crewRows || []) {
              nameById.set(c.id, c.display_name);
            }

            const rawRegs: RawLegRegForRoster[] = regData.flatMap((r) => {
              const displayName = nameById.get(r.crew_id);
              if (!displayName) {
                return [];
              }
              return [
                {
                  crewId: r.crew_id,
                  displayName,
                  legNumber: Number(r.leg_number),
                  status: r.status as LegRegistrationStatus,
                  participationRole: r.participation_role as LegParticipationRole,
                  partySize: Number(r.party_size) || 1,
                  note: r.note || null,
                  updatedAt: r.updated_at,
                },
              ];
            });

            crewEntries = buildRosterEntriesFromLegRegistrations(rawRegs);
          }

          const entries = mergeRosterEntries(baseEntries, crewEntries);

          return NextResponse.json(
            {
              success: true,
              count: entries.length,
              entries,
              fallback: false,
            },
            {
              status: 200,
              headers: NO_STORE_HEADERS,
            }
          );
        }
      } catch (err) {
        console.warn('Supabase query failed, falling back to local seed data:', err);
      }
    }

    const fallbackEntries = getFallbackMergedRoster();

    return NextResponse.json(
      {
        success: true,
        count: fallbackEntries.length,
        entries: fallbackEntries,
        fallback: true,
      },
      {
        status: 200,
        headers: NO_STORE_HEADERS,
      }
    );
  } catch (error) {
    console.error('Error fetching roster:', error);
    const fallbackEntries = getFallbackMergedRoster();
    return NextResponse.json(
      {
        success: true,
        count: fallbackEntries.length,
        entries: fallbackEntries,
        fallback: true,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }
}
