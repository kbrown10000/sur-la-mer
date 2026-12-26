export type LegHostTheme =
  | 'family'
  | 'friends'
  | 'colleagues-bots'
  | 'celebration';

/**
 * Strictly non-PII public leg host/sponsor record.
 * NEVER includes private contact email.
 */
export interface LegHostRecord {
  id: string;
  voyageId: string;
  corridorId?: string | null;
  legNumber: number;
  hostName: string;
  theme: LegHostTheme;
  title: string;
  tagline: string;
  botsAtWorkSummary?: string | null;
  createdAt: string;
  isSeeded?: boolean;
}

export interface LegHostsResponse {
  success: boolean;
  hosts: LegHostRecord[];
  source: 'supabase' | 'fallback';
  message?: string;
}

export interface LegHostSubmissionPayload {
  voyageId?: string;
  corridorId?: string | null;
  legNumber: number;
  hostName: string;
  email: string;
  theme: LegHostTheme;
  title: string;
  tagline: string;
  website?: string;
}

export interface LegHostCreateResponse {
  success: boolean;
  message: string;
  host?: LegHostRecord;
  source?: 'supabase' | 'fallback';
  errors?: Record<string, string[]>;
}
