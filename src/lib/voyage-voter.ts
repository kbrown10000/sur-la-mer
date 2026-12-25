export const VOYAGE_VOTER_STORAGE_KEY = 'sur_la_mer_route_voter_v1';
export const VOYAGE_VOTER_NAME_KEY = 'sur_la_mer_route_voter_name_v1';

const VALID_ANON_KEY_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export function getOrCreateVoyageVoterKey(): string {
  if (typeof window === 'undefined') {
    return 'anon_ssr_guest';
  }
  try {
    const existing = window.localStorage.getItem(VOYAGE_VOTER_STORAGE_KEY);
    if (
      existing &&
      VALID_ANON_KEY_REGEX.test(existing) &&
      !existing.startsWith('crew:')
    ) {
      return existing;
    }
    const generated = `anon_${Math.random().toString(36).slice(2, 10)}${Date.now()
      .toString(36)
      .slice(-4)}`;
    window.localStorage.setItem(VOYAGE_VOTER_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `anon_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function getSavedVoyageVoterName(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(VOYAGE_VOTER_NAME_KEY);
    return raw ? raw.trim().slice(0, 40) : '';
  } catch {
    return '';
  }
}

export function saveVoyageVoterName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = name.trim().slice(0, 40);
    if (clean) {
      window.localStorage.setItem(VOYAGE_VOTER_NAME_KEY, clean);
    } else {
      window.localStorage.removeItem(VOYAGE_VOTER_NAME_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}
