import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import type { CrewProfile } from '@/types/crew';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import {
  findFallbackCrewById,
  getFallbackPrivateNote,
  toSafeCrewProfile,
} from '@/lib/planner-store';

export const CREW_COOKIE_NAME = 'slm_crew_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const HANDLE_REGEX = /^[a-z0-9][a-z0-9_-]{1,23}$/;

const DEV_FALLBACK_INVITE_CODE = 'bluedot27';
const DEV_FALLBACK_SESSION_SECRET = 'sur-la-mer-dev-session-secret-local-only';
const DEFAULT_SKIPPER_HANDLES = 'kevin,jeff';

const AVATAR_COLORS = [
  '#1B576E', // ocean slate
  '#D84F29', // coral
  '#1B7A5E', // kelp green
  '#8C6B2C', // burnished brass
  '#09384E', // pelagic navy
  '#2E6F7E', // coastal teal
  '#A84A28', // sunset terracotta
  '#4A6B4E', // pine cove
] as const;

export interface CrewSessionPayload {
  crewId: string;
  handle: string;
  exp: number;
}

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function isValidHandle(handle: string): boolean {
  return HANDLE_REGEX.test(handle);
}

export function pickAvatarColor(handle: string): string {
  const normalized = normalizeHandle(handle);
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }

  const [, saltHex, expectedHex] = parts;
  if (!saltHex || !expectedHex || !/^[0-9a-f]{128}$/i.test(expectedHex)) {
    return false;
  }

  let expectedBuf: Buffer;
  try {
    expectedBuf = Buffer.from(expectedHex, 'hex');
  } catch {
    return false;
  }

  if (expectedBuf.length !== 64) {
    return false;
  }

  const derivedBuf = crypto.scryptSync(password, saltHex, 64);
  if (derivedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

function getSessionSecret(): string | null {
  const configured = process.env.CREW_SESSION_SECRET?.trim();
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    return null;
  }
  return DEV_FALLBACK_SESSION_SECRET;
}

export function hasSessionSecret(): boolean {
  return getSessionSecret() !== null;
}

export function signSessionToken(payload: CrewSessionPayload): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('CREW_SESSION_SECRET is required in production');
  }

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): CrewSessionPayload | null {
  const secret = getSessionSecret();
  if (!secret || !token) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const raw = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as Partial<CrewSessionPayload>;
    if (
      typeof parsed.crewId !== 'string' ||
      !parsed.crewId ||
      typeof parsed.handle !== 'string' ||
      !parsed.handle ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }
    if (parsed.exp <= Date.now()) {
      return null;
    }
    return {
      crewId: parsed.crewId,
      handle: parsed.handle,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function verifyInviteCode(input: string): boolean {
  const configured = process.env.CREW_INVITE_CODE?.trim();
  const expected =
    configured ||
    (process.env.NODE_ENV === 'production' ? null : DEV_FALLBACK_INVITE_CODE);

  if (!expected) {
    return false;
  }

  const normalizedInput = input.trim().toLowerCase();
  const normalizedExpected = expected.trim().toLowerCase();
  if (!normalizedInput || !normalizedExpected) {
    return false;
  }

  // Compare fixed-length SHA-256 digests so timingSafeEqual never leaks length or throws RangeError
  const inputDigest = crypto.createHash('sha256').update(normalizedInput, 'utf8').digest();
  const expectedDigest = crypto
    .createHash('sha256')
    .update(normalizedExpected, 'utf8')
    .digest();

  return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

export function isSkipperHandle(handle: string): boolean {
  const normalized = normalizeHandle(handle);
  if (!normalized) {
    return false;
  }
  const raw = process.env.SKIPPER_HANDLES || DEFAULT_SKIPPER_HANDLES;
  const skippers = new Set(
    raw
      .split(',')
      .map((item) => normalizeHandle(item))
      .filter(Boolean)
  );
  return skippers.has(normalized);
}

export function buildSessionCookie(token: string): {
  name: string;
  value: string;
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: '/';
  maxAge: number;
} {
  return {
    name: CREW_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function buildClearSessionCookie(): {
  name: string;
  value: string;
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: '/';
  maxAge: number;
} {
  return {
    name: CREW_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  };
}

export function createSessionTokenForCrew(crew: {
  id: string;
  handle: string;
}): string {
  return signSessionToken({
    crewId: crew.id,
    handle: crew.handle,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  });
}

export async function getCrewFromRequest(
  req: NextRequest
): Promise<CrewProfile | null> {
  const token = req.cookies.get(CREW_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return null;
  }

  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const { data: row, error } = await supabase
        .from('crew_accounts')
        .select('id, handle, display_name, is_skipper, avatar_color, created_at')
        .eq('id', payload.crewId)
        .maybeSingle();

      if (!error && row) {
        const { data: noteRow } = await supabase
          .from('leg_registration_private_notes')
          .select('contact_or_note')
          .eq('crew_id', row.id)
          .maybeSingle();

        const profile: CrewProfile = {
          id: row.id,
          handle: row.handle,
          displayName: row.display_name,
          isSkipper: Boolean(row.is_skipper) || isSkipperHandle(row.handle),
          avatarColor: row.avatar_color || pickAvatarColor(row.handle),
          createdAt: row.created_at,
        };
        if (noteRow?.contact_or_note) {
          profile.privateNote = noteRow.contact_or_note;
        }
        return profile;
      }
      return null;
    } catch (err) {
      console.warn('Supabase crew session lookup failed, checking fallback store:', err);
    }
  }

  const fallbackAccount = findFallbackCrewById(payload.crewId);
  if (!fallbackAccount) {
    return null;
  }

  const privateNote = getFallbackPrivateNote(fallbackAccount.id);
  return {
    ...toSafeCrewProfile(fallbackAccount, privateNote),
    isSkipper: fallbackAccount.isSkipper || isSkipperHandle(fallbackAccount.handle),
  };
}
