import type { CanonicalPortSlug } from './ports';

export type ParticipationType = 'sail_leg' | 'port_visit' | 'both';

export type SailingExperience =
  | 'ocean_veteran'
  | 'coastal_sailor'
  | 'enthusiastic_rookie'
  | 'land_lover';

export type RosterStatus = 'confirmed' | 'interested' | 'skipper';

export interface RosterEntry {
  id: string;
  display_name: string;
  participation_type: ParticipationType;
  port_slugs: CanonicalPortSlug[];
  party_size: number;
  sailing_experience?: SailingExperience | null;
  hype_note?: string | null;
  status: RosterStatus;
  created_at: string;
}

export interface RsvpContact {
  id: string;
  roster_entry_id: string;
  email: string;
  phone?: string | null;
  private_notes?: string | null;
  created_at: string;
}

export interface RsvpSubmissionPayload {
  displayName: string;
  email: string;
  phone?: string;
  participationType: ParticipationType;
  portSlugs: CanonicalPortSlug[];
  partySize: number;
  sailingExperience?: SailingExperience;
  hypeNote?: string;
  privateNotes?: string;
  website?: string; // honeypot
}

export interface RsvpSubmissionResponse {
  success: boolean;
  entry?: RosterEntry;
  fallback?: boolean;
  message?: string;
  errors?: Record<string, string[]>;
}

export interface RosterListResponse {
  success: boolean;
  count: number;
  entries: RosterEntry[];
  fallback?: boolean;
}
