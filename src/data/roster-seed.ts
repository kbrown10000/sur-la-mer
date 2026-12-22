import { RosterEntry } from '@/types/rsvp';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';

export const INITIAL_SKIPPER_ENTRY: RosterEntry = {
  id: '00000000-0000-0000-0000-000000000001',
  display_name: 'Jeff Burton & Kevin Brown • S/V Sur La Mer',
  participation_type: 'both',
  port_slugs: [...CANONICAL_PORT_SLUGS],
  party_size: 2,
  sailing_experience: 'ocean_veteran',
  hype_note:
    'Mid-fifties realization: time to live now. Moving the blue dot around the blue dot — off the home screen and across two oceans to Italy.',
  status: 'skipper',
  created_at: '2026-12-20T00:00:00Z',
};

export const SEEDED_ROSTER_ENTRIES: RosterEntry[] = [
  INITIAL_SKIPPER_ENTRY,
];
