import { RosterEntry } from '@/types/rsvp';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';

export const INITIAL_SKIPPER_ENTRY: RosterEntry = {
  id: '00000000-0000-0000-0000-000000000001',
  display_name: 'Captain & Crew • S/V Sur La Mer',
  participation_type: 'both',
  port_slugs: [...CANONICAL_PORT_SLUGS],
  party_size: 2,
  sailing_experience: 'ocean_veteran',
  hype_note: 'Casting off lines in Santa Barbara and moving the Blue Dot all the way to Italy!',
  status: 'skipper',
  created_at: '2026-12-20T00:00:00Z',
};

export const SEEDED_ROSTER_ENTRIES: RosterEntry[] = [
  INITIAL_SKIPPER_ENTRY,
];
