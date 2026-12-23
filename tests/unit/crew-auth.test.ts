import { describe, it, expect, afterEach } from 'vitest';
import {
  CREW_COOKIE_NAME,
  normalizeHandle,
  isValidHandle,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  verifyInviteCode,
  isSkipperHandle,
  buildSessionCookie,
} from '@/lib/crew-auth';

describe('Crew Auth Crypto & Session Helpers', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('normalizes handles to lowercase trimmed slugs and validates allowed characters', () => {
    expect(normalizeHandle('  @Captain-Kev  ')).toBe('captain-kev');
    expect(normalizeHandle('@@Sarah_99')).toBe('sarah_99');
    expect(isValidHandle('captain-kev')).toBe(true);
    expect(isValidHandle('a')).toBe(false);
    expect(isValidHandle('-badstart')).toBe(false);
    expect(isValidHandle('has spaces')).toBe(false);
    expect(isValidHandle('a'.repeat(25))).toBe(false);
  });

  it('hashes passwords with unique per-password salts and verifies via timingSafeEqual', () => {
    const h1 = hashPassword('sea-breeze-99');
    const h2 = hashPassword('sea-breeze-99');
    expect(h1).not.toBe(h2);
    expect(h1.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('sea-breeze-99', h1)).toBe(true);
    expect(verifyPassword('wrong-pass', h1)).toBe(false);
    expect(verifyPassword('sea-breeze-99', 'malformed-hash')).toBe(false);
    expect(verifyPassword('sea-breeze-99', 'scrypt$abcd$1234')).toBe(false);
  });

  it('signs and verifies HMAC session tokens and rejects tampered or expired tokens', () => {
    const token = signSessionToken({
      crewId: 'crew-1',
      handle: 'kevin',
      exp: Date.now() + 60_000,
    });
    expect(verifySessionToken(token)?.handle).toBe('kevin');
    expect(verifySessionToken(token)?.crewId).toBe('crew-1');
    expect(verifySessionToken(token + 'x')).toBeNull();
    expect(verifySessionToken('not-a-valid-token')).toBeNull();
    expect(verifySessionToken('a.b.c')).toBeNull();

    const expired = signSessionToken({
      crewId: 'crew-1',
      handle: 'kevin',
      exp: Date.now() - 1_000,
    });
    expect(verifySessionToken(expired)).toBeNull();
  });

  it('validates boat invite code case-insensitively and recognizes skipper handles', () => {
    expect(verifyInviteCode('  BlueDot27 ')).toBe(true);
    expect(verifyInviteCode('bluedot27')).toBe(true);
    expect(verifyInviteCode('wrongcode')).toBe(false);
    expect(verifyInviteCode('')).toBe(false);
    expect(verifyInviteCode('a-very-long-different-length-code-123456')).toBe(false);

    expect(isSkipperHandle('kevin')).toBe(true);
    expect(isSkipperHandle('  @JEFF ')).toBe(true);
    expect(isSkipperHandle('sarah')).toBe(false);
  });

  it('fails closed in production when CREW_INVITE_CODE or CREW_SESSION_SECRET is missing', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.CREW_INVITE_CODE;
    delete process.env.CREW_SESSION_SECRET;

    expect(verifyInviteCode('bluedot27')).toBe(false);
    expect(() =>
      signSessionToken({ crewId: 'crew-1', handle: 'kevin', exp: Date.now() + 60_000 })
    ).toThrow();
    expect(verifySessionToken('abc.def')).toBeNull();

    process.env.CREW_INVITE_CODE = 'custom-prod-code';
    process.env.CREW_SESSION_SECRET = 'prod-secret-key-at-least-32-chars-long';
    expect(verifyInviteCode('CUSTOM-PROD-CODE')).toBe(true);
    expect(verifyInviteCode('bluedot27')).toBe(false);

    const token = signSessionToken({
      crewId: 'crew-prod',
      handle: 'kevin',
      exp: Date.now() + 60_000,
    });
    expect(verifySessionToken(token)?.crewId).toBe('crew-prod');

    const cookie = buildSessionCookie(token);
    expect(cookie.name).toBe(CREW_COOKIE_NAME);
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe('lax');
    expect(cookie.secure).toBe(true);
    expect(cookie.path).toBe('/');
    expect(cookie.maxAge).toBe(60 * 60 * 24 * 30);
  });
});
