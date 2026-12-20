import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { RosterEntry } from '@/types/rsvp';
import { SEEDED_ROSTER_ENTRIES } from '@/data/roster-seed';

let serverClient: SupabaseClient | null = null;

/**
 * Returns a Supabase server client initialized with service role key,
 * or null if environment variables are not configured.
 * This client bypasses RLS for server-side operations (e.g. saving private contact info).
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  if (serverClient) {
    return serverClient;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  try {
    serverClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    return serverClient;
  } catch (error) {
    console.warn('Failed to initialize Supabase server service client:', error);
    return null;
  }
}

// -------------------------------------------------------------
// In-Memory Fallback Store & Rate Limiter for Disconnected Mode
// -------------------------------------------------------------

declare global {
  // eslint-disable-next-line no-var
  var __surLaMerRosterStore: RosterEntry[] | undefined;
  // eslint-disable-next-line no-var
  var __surLaMerRateLimits: Map<string, number[]> | undefined;
}

if (!globalThis.__surLaMerRosterStore) {
  globalThis.__surLaMerRosterStore = [];
}

if (!globalThis.__surLaMerRateLimits) {
  globalThis.__surLaMerRateLimits = new Map<string, number[]>();
}

/**
 * Add a new entry to the in-memory fallback roster
 */
export function addFallbackRosterEntry(entry: RosterEntry): void {
  if (!globalThis.__surLaMerRosterStore) {
    globalThis.__surLaMerRosterStore = [];
  }
  globalThis.__surLaMerRosterStore.unshift(entry);
}

/**
 * Retrieve all in-memory fallback entries combined with seeded baseline data.
 * Deduplicates by entry ID.
 */
export function getFallbackRosterEntries(): RosterEntry[] {
  const custom = globalThis.__surLaMerRosterStore || [];
  const map = new Map<string, RosterEntry>();

  // Add custom session entries first (newest on top)
  for (const entry of custom) {
    map.set(entry.id, entry);
  }

  // Add seeded entries if not already present
  for (const entry of SEEDED_ROSTER_ENTRIES) {
    if (!map.has(entry.id)) {
      map.set(entry.id, entry);
    }
  }

  return Array.from(map.values());
}

/**
 * Basic IP rate limiter: max 5 requests per 10-minute window.
 * Returns true if allowed, false if rate limited.
 */
export function checkRateLimit(ip: string, maxRequests = 5, windowMs = 10 * 60 * 1000): boolean {
  if (!globalThis.__surLaMerRateLimits) {
    globalThis.__surLaMerRateLimits = new Map<string, number[]>();
  }

  const now = Date.now();
  const timestamps = globalThis.__surLaMerRateLimits.get(ip) || [];
  const activeTimestamps = timestamps.filter((t) => now - t < windowMs);

  if (activeTimestamps.length >= maxRequests) {
    globalThis.__surLaMerRateLimits.set(ip, activeTimestamps);
    return false;
  }

  activeTimestamps.push(now);
  globalThis.__surLaMerRateLimits.set(ip, activeTimestamps);
  return true;
}
