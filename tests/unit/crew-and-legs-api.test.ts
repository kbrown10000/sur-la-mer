import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import { POST as loginPOST } from '@/app/api/crew/login/route';
import { POST as logoutPOST } from '@/app/api/crew/logout/route';
import { GET as meGET } from '@/app/api/crew/me/route';
import { GET as membersGET } from '@/app/api/crew/members/route';
import { POST as resetPasswordPOST } from '@/app/api/crew/reset-password/route';
import {
  GET as regsGET,
  PUT as regsPUT,
  PATCH as regsPATCH,
  DELETE as regsDELETE,
} from '@/app/api/legs/registrations/route';
import { GET as rosterGET } from '@/app/api/roster/route';
import { POST as rsvpPOST } from '@/app/api/rsvp/route';
import { POST as logbookPOST } from '@/app/api/logbook/route';
import { CREW_COOKIE_NAME, hashPassword, verifyPassword } from '@/lib/crew-auth';
import { resetFallbackPlannerStore } from '@/lib/planner-store';
import * as supabaseServer from '@/lib/supabase/server';

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(new RegExp(`${CREW_COOKIE_NAME}=([^;]+)`));
  return match ? `${CREW_COOKIE_NAME}=${match[1]}` : '';
}

function makeJsonReq(
  url: string,
  method: string,
  body?: unknown,
  opts?: { cookie?: string; ip?: string }
): NextRequest {
  const headers: Record<string, string> = {
    'x-forwarded-for': opts?.ip || '10.10.10.1',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (opts?.cookie) {
    headers.cookie = opts.cookie;
  }
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Crew Auth, Skipper Tools, Leg Registrations & Roster/Logbook APIs', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    if (globalThis.__surLaMerRosterStore) {
      globalThis.__surLaMerRosterStore = [];
    }
    if (globalThis.__surLaMerRateLimits) {
      globalThis.__surLaMerRateLimits.clear();
    }
    vi.restoreAllMocks();
  });

  it('rejects wrong invite code (403), accepts bluedot27 (201), sets cookie, assigns skipper role, rejects duplicate handle (409)', async () => {
    const badInviteRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'sarah',
        displayName: 'Sarah Jenkins',
        password: 'ocean-password-1',
        inviteCode: 'wrong-code',
      })
    );
    expect(badInviteRes.status).toBe(403);

    const kevinRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: '@Kevin',
        displayName: 'Kevin Brown',
        password: 'skipper-secret-1',
        inviteCode: 'BlueDot27',
      })
    );
    expect(kevinRes.status).toBe(201);
    const kevinText = await kevinRes.text();
    expect(kevinText).not.toContain('password_hash');
    expect(kevinText).not.toContain('passwordHash');
    expect(kevinText).not.toContain('scrypt$');
    const kevinJson = JSON.parse(kevinText);
    expect(kevinJson.success).toBe(true);
    expect(kevinJson.crew.handle).toBe('kevin');
    expect(kevinJson.crew.isSkipper).toBe(true);
    const kevinCookie = extractSessionCookie(kevinRes);
    expect(kevinCookie).toContain(`${CREW_COOKIE_NAME}=`);

    const sarahRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'sarah',
        displayName: 'Sarah Jenkins',
        password: 'sarah-password-1',
        inviteCode: 'bluedot27',
      })
    );
    expect(sarahRes.status).toBe(201);
    const sarahJson = await sarahRes.json();
    expect(sarahJson.crew.handle).toBe('sarah');
    expect(sarahJson.crew.isSkipper).toBe(false);

    // Duplicate handle rejected with 409 Conflict
    const dupRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: '@SARAH',
        displayName: 'Other Sarah',
        password: 'another-password',
        inviteCode: 'bluedot27',
      })
    );
    expect(dupRes.status).toBe(409);

    // /api/crew/me returns crew when authenticated and null when unauthenticated
    const meAuthRes = await meGET(
      makeJsonReq('http://localhost:3000/api/crew/me', 'GET', undefined, {
        cookie: kevinCookie,
      })
    );
    expect(meAuthRes.status).toBe(200);
    const meAuthJson = await meAuthRes.json();
    expect(meAuthJson.crew.handle).toBe('kevin');
    expect(meAuthJson.crew.password_hash).toBeUndefined();

    const meAnonRes = await meGET(
      makeJsonReq('http://localhost:3000/api/crew/me', 'GET')
    );
    expect((await meAnonRes.json()).crew).toBeNull();

    // Logout clears cookie
    const logoutRes = await logoutPOST();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('set-cookie')).toContain('Max-Age=0');
  });

  it('isolates privateNote strictly to skipper and row owner, and merges registrations cleanly into GET /api/roster', async () => {
    const kevinRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'kevin',
        displayName: 'Kevin Brown',
        password: 'skipper-password',
        inviteCode: 'bluedot27',
      })
    );
    const kevinCookie = extractSessionCookie(kevinRes);

    const sarahRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'sarah',
        displayName: 'Sarah Jenkins',
        password: 'sarah-password-1',
        inviteCode: 'bluedot27',
      })
    );
    const sarahCookie = extractSessionCookie(sarahRes);
    const sarahCrewId = (await sarahRes.json()).crew.id;

    const alexRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'alex',
        displayName: 'Alex Rivera',
        password: 'alex-password-1',
        inviteCode: 'bluedot27',
      })
    );
    const alexCookie = extractSessionCookie(alexRes);

    // Unauthenticated PUT fails with 401
    const unauthPut = await regsPUT(
      makeJsonReq('http://localhost:3000/api/legs/registrations', 'PUT', {
        legNumber: 1,
        status: 'in',
        participationRole: 'sail_crew',
        partySize: 2,
        note: 'Cannot wait for Baja!',
      })
    );
    expect(unauthPut.status).toBe(401);

    // Sarah registers for Leg 1 with privateNote
    const putRes = await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 1,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 2,
          note: 'Excited for the Channel Islands & Cabo!',
          privateNote: 'Call 555-0100 — flying into SBA on Oct 15',
        },
        { cookie: sarahCookie }
      )
    );
    expect(putRes.status).toBe(200);

    // Kevin also registers for Leg 1 so we verify skipper status NEVER overrides seeded skipper in /api/roster
    const kevinPut = await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 1,
          status: 'confirmed',
          participationRole: 'both',
          partySize: 1,
          note: 'Helm ready',
        },
        { cookie: kevinCookie }
      )
    );
    expect(kevinPut.status).toBe(200);

    // Unauthenticated GET strips privateNote and password_hash
    const anonGet = await regsGET(
      makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'GET')
    );
    expect(anonGet.status).toBe(200);
    const anonText = await anonGet.text();
    expect(anonText).not.toContain('555-0100');
    expect(anonText).not.toContain('password_hash');
    const anonJson = JSON.parse(anonText);
    const sarahAnon = anonJson.registrations.find(
      (r: { handle: string }) => r.handle === 'sarah'
    );
    expect(sarahAnon).toBeDefined();
    expect(sarahAnon.privateNote).toBeUndefined();
    expect(sarahAnon.note).toBe('Excited for the Channel Islands & Cabo!');

    // Other non-skipper Alex does NOT see Sarah's privateNote
    const alexGet = await regsGET(
      makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'GET', undefined, {
        cookie: alexCookie,
      })
    );
    const alexText = await alexGet.text();
    expect(alexText).not.toContain('555-0100');

    // Sarah DOES see her own privateNote
    const sarahGet = await regsGET(
      makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'GET', undefined, {
        cookie: sarahCookie,
      })
    );
    const sarahGetJson = await sarahGet.json();
    const sarahSelf = sarahGetJson.registrations.find(
      (r: { crewId: string }) => r.crewId === sarahCrewId
    );
    expect(sarahSelf.privateNote).toBe('Call 555-0100 — flying into SBA on Oct 15');

    // Skipper Kevin DOES see Sarah's privateNote
    const kevinGet = await regsGET(
      makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'GET', undefined, {
        cookie: kevinCookie,
      })
    );
    const kevinGetJson = await kevinGet.json();
    const sarahFromSkipper = kevinGetJson.registrations.find(
      (r: { crewId: string }) => r.crewId === sarahCrewId
    );
    expect(sarahFromSkipper.privateNote).toBe(
      'Call 555-0100 — flying into SBA on Oct 15'
    );

    // GET /api/roster merges Sarah mapped to cabo-san-lucas with strictly 9 whitelisted keys and zero PII
    const rosterRes = await rosterGET();
    expect(rosterRes.status).toBe(200);
    const rosterText = await rosterRes.text();
    expect(rosterText).not.toContain('555-0100');
    expect(rosterText).not.toContain('password_hash');
    const rosterJson = JSON.parse(rosterText);

    const allowedKeys = new Set([
      'id',
      'display_name',
      'participation_type',
      'port_slugs',
      'party_size',
      'sailing_experience',
      'hype_note',
      'status',
      'created_at',
    ]);
    for (const entry of rosterJson.entries) {
      for (const k of Object.keys(entry)) {
        expect(allowedKeys.has(k)).toBe(true);
      }
    }

    const sarahRoster = rosterJson.entries.find(
      (e: { display_name: string }) => e.display_name === 'Sarah Jenkins'
    );
    expect(sarahRoster).toBeDefined();
    expect(sarahRoster.port_slugs).toEqual(['cabo-san-lucas']);
    expect(sarahRoster.participation_type).toBe('sail_leg');
    expect(sarahRoster.party_size).toBe(2);
    expect(sarahRoster.status).toBe('interested');

    // Only the seeded entry has status === 'skipper'
    const skipperEntries = rosterJson.entries.filter(
      (e: { status: string }) => e.status === 'skipper'
    );
    expect(skipperEntries).toHaveLength(1);
    expect(skipperEntries[0].display_name).toContain('Jeff Burton & Kevin Brown');
  });

  it('enforces Skipper RBAC and in-place password reset preserving crewId & registrations', async () => {
    const kevinRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'kevin',
        displayName: 'Kevin Brown',
        password: 'kevin-password-1',
        inviteCode: 'bluedot27',
      })
    );
    const kevinCookie = extractSessionCookie(kevinRes);

    const sarahRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'sarah',
        displayName: 'Sarah Jenkins',
        password: 'old-sarah-password',
        inviteCode: 'bluedot27',
      })
    );
    const sarahCookie = extractSessionCookie(sarahRes);
    const sarahCrewId = (await sarahRes.json()).crew.id;

    // Sarah registers for Leg 1
    await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 1,
          status: 'in',
          participationRole: 'both',
          partySize: 1,
          note: 'Ready for Baja!',
        },
        { cookie: sarahCookie }
      )
    );

    // Unauthenticated callers get 401 on skipper endpoints
    expect(
      (await membersGET(makeJsonReq('http://localhost:3000/api/crew/members', 'GET'))).status
    ).toBe(401);
    expect(
      (
        await resetPasswordPOST(
          makeJsonReq('http://localhost:3000/api/crew/reset-password', 'POST', {
            handle: 'sarah',
            newPassword: 'new-password-123',
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await regsPATCH(
          makeJsonReq('http://localhost:3000/api/legs/registrations', 'PATCH', {
            crewId: sarahCrewId,
            legNumber: 1,
            status: 'confirmed',
          })
        )
      ).status
    ).toBe(401);

    // Non-skipper Sarah gets 403 on skipper endpoints
    expect(
      (
        await membersGET(
          makeJsonReq('http://localhost:3000/api/crew/members', 'GET', undefined, {
            cookie: sarahCookie,
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await regsPATCH(
          makeJsonReq(
            'http://localhost:3000/api/legs/registrations',
            'PATCH',
            {
              crewId: sarahCrewId,
              legNumber: 1,
              status: 'confirmed',
            },
            { cookie: sarahCookie }
          )
        )
      ).status
    ).toBe(403);
    expect(
      (
        await resetPasswordPOST(
          makeJsonReq(
            'http://localhost:3000/api/crew/reset-password',
            'POST',
            {
              handle: 'sarah',
              newPassword: 'hacked-password',
            },
            { cookie: sarahCookie }
          )
        )
      ).status
    ).toBe(403);

    // Skipper Kevin lists members (without password_hash)
    const membersRes = await membersGET(
      makeJsonReq('http://localhost:3000/api/crew/members', 'GET', undefined, {
        cookie: kevinCookie,
      })
    );
    expect(membersRes.status).toBe(200);
    const membersText = await membersRes.text();
    expect(membersText).not.toContain('password_hash');
    expect(JSON.parse(membersText).members).toHaveLength(2);

    // Skipper Kevin confirms Sarah's berth
    const confirmRes = await regsPATCH(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PATCH',
        {
          crewId: sarahCrewId,
          legNumber: 1,
          status: 'confirmed',
        },
        { cookie: kevinCookie }
      )
    );
    expect(confirmRes.status).toBe(200);
    expect((await confirmRes.json()).registration.status).toBe('confirmed');

    // Skipper Kevin resets Sarah's password in place
    const resetRes = await resetPasswordPOST(
      makeJsonReq(
        'http://localhost:3000/api/crew/reset-password',
        'POST',
        {
          handle: 'sarah',
          newPassword: 'fresh-temp-password',
        },
        { cookie: kevinCookie }
      )
    );
    expect(resetRes.status).toBe(200);

    // Old password now fails with 401
    const oldLoginRes = await loginPOST(
      makeJsonReq('http://localhost:3000/api/crew/login', 'POST', {
        handle: 'sarah',
        password: 'old-sarah-password',
      })
    );
    expect(oldLoginRes.status).toBe(401);

    // New password succeeds with 200 and preserves crewId + Leg 1 confirmed registration
    const newLoginRes = await loginPOST(
      makeJsonReq('http://localhost:3000/api/crew/login', 'POST', {
        handle: 'sarah',
        password: 'fresh-temp-password',
      })
    );
    expect(newLoginRes.status).toBe(200);
    const newLoginJson = await newLoginRes.json();
    expect(newLoginJson.crew.id).toBe(sarahCrewId);
    const newSarahCookie = extractSessionCookie(newLoginRes);

    const regsAfterReset = await regsGET(
      makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'GET')
    );
    const regsAfterJson = await regsAfterReset.json();
    const sarahReg = regsAfterJson.registrations.find(
      (r: { crewId: string }) => r.crewId === sarahCrewId
    );
    expect(sarahReg).toBeDefined();
    expect(sarahReg.status).toBe('confirmed');
    expect(sarahReg.note).toBe('Ready for Baja!');

    // Sarah can delete her own Leg 1 registration
    const delRes = await regsDELETE(
      makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'DELETE', undefined, {
        cookie: newSarahCookie,
      })
    );
    expect(delRes.status).toBe(200);
    const afterDel = await regsGET(
      makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'GET')
    );
    expect((await afterDel.json()).registrations).toHaveLength(0);
  });

  it('isolates crew auth rate-limit buckets from /api/rsvp rate limits', async () => {
    const sharedIp = '198.51.100.77';
    // Fire 6 failed logins from sharedIp
    for (let i = 0; i < 6; i += 1) {
      await loginPOST(
        makeJsonReq(
          'http://localhost:3000/api/crew/login',
          'POST',
          { handle: 'ghost', password: 'nope' },
          { ip: sharedIp }
        )
      );
    }

    // /api/rsvp from the exact same IP must still succeed (201), proving prefixed rate-limit keys
    const rsvpRes = await rsvpPOST(
      makeJsonReq(
        'http://localhost:3000/api/rsvp',
        'POST',
        {
          displayName: 'Rate Limit Isolation Sailor',
          email: 'sailor@example.org',
          participationType: 'sail_leg',
          portSlugs: ['cabo-san-lucas'],
          partySize: 1,
        },
        { ip: sharedIp }
      )
    );
    expect(rsvpRes.status).toBe(201);
  });

  it('requires an authenticated Skipper on POST /api/logbook when Supabase is configured', async () => {
    // Sign up Sarah (non-skipper) and Kevin (skipper) in offline mode first to obtain signed cookies
    const sarahRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'sarah',
        displayName: 'Sarah Jenkins',
        password: 'sarah-password',
        inviteCode: 'bluedot27',
      })
    );
    const sarahCookie = extractSessionCookie(sarahRes);
    const sarahId = (await sarahRes.json()).crew.id;

    const kevinRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'kevin',
        displayName: 'Kevin Brown',
        password: 'kevin-password',
        inviteCode: 'bluedot27',
      })
    );
    const kevinCookie = extractSessionCookie(kevinRes);
    const kevinId = (await kevinRes.json()).crew.id;

    const validLogbookBody = {
      title: 'Live Skipper Gate Dispatch Verification Entry',
      author: 'Kevin Brown',
      category: 'route-weather',
      source: 'Captain Desk',
      locationLabel: 'Santa Barbara Harbor • Slip C-14',
      formattedCoords: '34°24.4′N, 119°41.3′W',
      cumulativeNM: 0,
      windTelemetry: 'WNW 12 kts',
      seaState: '2 ft channel swell',
      barometerHpa: 1018,
      portSlug: 'santa-barbara',
      summary: 'Verifying live Supabase skipper authentication and automatic log numbering.',
      body: 'Confirming that only authenticated skippers can publish live Captain Logbook entries when Supabase is connected.',
    };

    // Mock getSupabaseServerClient to simulate live Supabase DB
    const fakeSupabase = {
      from: (table: string) => {
        if (table === 'crew_accounts') {
          return {
            select: () => ({
              eq: (_col: string, val: string) => ({
                maybeSingle: async () => {
                  if (val === kevinId) {
                    return {
                      data: {
                        id: kevinId,
                        handle: 'kevin',
                        display_name: 'Kevin Brown',
                        is_skipper: true,
                        avatar_color: '#1B576E',
                        created_at: new Date().toISOString(),
                      },
                      error: null,
                    };
                  }
                  if (val === sarahId) {
                    return {
                      data: {
                        id: sarahId,
                        handle: 'sarah',
                        display_name: 'Sarah Jenkins',
                        is_skipper: false,
                        avatar_color: '#D84F29',
                        created_at: new Date().toISOString(),
                      },
                      error: null,
                    };
                  }
                  return { data: null, error: null };
                },
              }),
            }),
          };
        }
        if (table === 'leg_registration_private_notes') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          };
        }
        if (table === 'voyage_dispatches') {
          return {
            select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
              if (opts?.head) {
                return Promise.resolve({ count: 6, error: null });
              }
              return { order: async () => ({ data: [], error: null }) };
            },
            insert: (row: Record<string, unknown>) => ({
              select: () => ({
                single: async () => ({
                  data: { id: 'live-dispatch-7', ...row },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {};
      },
    };

    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
      fakeSupabase as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>
    );

    // Unauthenticated → 401
    const unauthRes = await logbookPOST(
      makeJsonReq('http://localhost:3000/api/logbook', 'POST', validLogbookBody, {
        ip: '10.99.0.1',
      })
    );
    expect(unauthRes.status).toBe(401);

    // Non-skipper Sarah → 403
    const nonSkipperRes = await logbookPOST(
      makeJsonReq('http://localhost:3000/api/logbook', 'POST', validLogbookBody, {
        cookie: sarahCookie,
        ip: '10.99.0.2',
      })
    );
    expect(nonSkipperRes.status).toBe(403);

    // Skipper Kevin → 201 with live log number LOG #007
    const skipperRes = await logbookPOST(
      makeJsonReq('http://localhost:3000/api/logbook', 'POST', validLogbookBody, {
        cookie: kevinCookie,
        ip: '10.99.0.3',
      })
    );
    expect(skipperRes.status).toBe(201);
    const skipperJson = await skipperRes.json();
    expect(skipperJson.fallback).toBe(false);
    expect(skipperJson.dispatch.logNumber).toBe('LOG #007');
  });

  it('rejects non-skipper self-confirm (403), invalid leg params (400), unknown reset handle (404), and merges multi-leg registrations in both fallback and live roster', async () => {
    const kevinRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'kevin',
        displayName: 'Kevin Brown',
        password: 'kevin-password-1',
        inviteCode: 'bluedot27',
      })
    );
    const kevinCookie = extractSessionCookie(kevinRes);

    const mayaRes = await signupPOST(
      makeJsonReq('http://localhost:3000/api/crew/signup', 'POST', {
        handle: 'maya',
        displayName: 'Maya Lin',
        password: 'maya-password-1',
        inviteCode: 'bluedot27',
      })
    );
    const mayaCookie = extractSessionCookie(mayaRes);

    // Non-skipper cannot self-confirm via PUT
    const selfConfirmRes = await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 6,
          status: 'confirmed',
          participationRole: 'meet_at_anchor',
          partySize: 2,
          note: 'Flying into Exumas!',
        },
        { cookie: mayaCookie }
      )
    );
    expect(selfConfirmRes.status).toBe(403);

    // Invalid leg query params return 400
    expect(
      (
        await regsGET(
          makeJsonReq('http://localhost:3000/api/legs/registrations?leg=99', 'GET')
        )
      ).status
    ).toBe(400);
    expect(
      (
        await regsGET(
          makeJsonReq('http://localhost:3000/api/legs/registrations?leg=abc', 'GET')
        )
      ).status
    ).toBe(400);

    // Unknown handle on reset-password returns 404
    const missingReset = await resetPasswordPOST(
      makeJsonReq(
        'http://localhost:3000/api/crew/reset-password',
        'POST',
        { handle: 'nonexistent', newPassword: 'temp-password-9' },
        { cookie: kevinCookie }
      )
    );
    expect(missingReset.status).toBe(404);

    // Maya registers for Leg 6 (meet_at_anchor -> port_visit) then also Leg 10 (sail_crew -> mixed = both)
    await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 6,
          status: 'maybe',
          participationRole: 'meet_at_anchor',
          partySize: 2,
          note: 'Exuma pigs!',
        },
        { cookie: mayaCookie }
      )
    );
    const r1 = await (await rosterGET()).json();
    const maya1 = r1.entries.find(
      (e: { display_name: string }) => e.display_name === 'Maya Lin'
    );
    expect(maya1.participation_type).toBe('port_visit');
    expect(maya1.port_slugs).toEqual(['exuma-cays']);

    await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 10,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 3,
          note: 'Balearics watchstander!',
        },
        { cookie: mayaCookie }
      )
    );
    const r2 = await (await rosterGET()).json();
    const maya2 = r2.entries.find(
      (e: { display_name: string }) => e.display_name === 'Maya Lin'
    );
    expect(maya2.participation_type).toBe('both');
    expect(maya2.port_slugs).toEqual(['exuma-cays', 'mallorca']);
    expect(maya2.party_size).toBe(3);

    // Live Supabase branch of GET /api/roster merges leg_registrations with strict 9 keys
    const fakeSupabase = {
      from: (table: string) => {
        if (table === 'roster_entries') {
          return {
            select: () => ({
              order: async () => ({
                data: [
                  {
                    id: '00000000-0000-0000-0000-000000000001',
                    display_name: 'Jeff Burton & Kevin Brown • S/V Sur La Mer',
                    participation_type: 'both',
                    port_slugs: ['santa-barbara', 'cabo-san-lucas'],
                    party_size: 2,
                    sailing_experience: 'ocean_veteran',
                    hype_note: 'Casting off!',
                    status: 'skipper',
                    created_at: '2026-12-20T00:00:00Z',
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        if (table === 'leg_registrations') {
          const regsChain = {
            eq: () => regsChain,
            order: async () => ({
              data: [
                {
                  crew_id: 'crew-live-1',
                  leg_number: 8,
                  status: 'confirmed',
                  participation_role: 'sail_crew',
                  party_size: 2,
                  note: 'Atlantic crossing ready!',
                  updated_at: '2026-12-23T12:00:00Z',
                },
              ],
              error: null,
            }),
          };
          return {
            select: () => regsChain,
          };
        }
        if (table === 'crew_accounts') {
          return {
            select: () => ({
              in: async () => ({
                data: [{ id: 'crew-live-1', display_name: 'Live Crew Elena' }],
                error: null,
              }),
            }),
          };
        }
        return {};
      },
    };

    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
      fakeSupabase as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>
    );

    const liveRosterRes = await rosterGET();
    expect(liveRosterRes.status).toBe(200);
    const liveRoster = await liveRosterRes.json();
    expect(liveRoster.fallback).toBe(false);
    const elena = liveRoster.entries.find(
      (e: { display_name: string }) => e.display_name === 'Live Crew Elena'
    );
    expect(elena).toBeDefined();
    expect(elena.port_slugs).toEqual(['horta-azores']);
    expect(elena.participation_type).toBe('sail_leg');
    expect(elena.status).toBe('confirmed');
    expect(Object.keys(elena).sort()).toEqual([
      'created_at',
      'display_name',
      'hype_note',
      'id',
      'participation_type',
      'party_size',
      'port_slugs',
      'sailing_experience',
      'status',
    ]);
  });

  it('caps oversized login/signup/reset auth inputs (400), tightens verifyPassword hex check, and fails closed (503) in production without creating an orphaned account', async () => {
    // 1. Tightened verifyPassword rejects trailing non-hex garbage
    const validHash = hashPassword('Sailing2027!');
    expect(verifyPassword('Sailing2027!', validHash)).toBe(true);
    expect(verifyPassword('Sailing2027!', `${validHash}zzzz`)).toBe(false);

    // 2. Oversized login password (>128 chars) and handle (>64 chars) return 400 immediately
    const bigPassLogin = await loginPOST(
      makeJsonReq(
        'http://localhost:3000/api/crew/login',
        'POST',
        { handle: 'alice', password: 'A'.repeat(129) },
        { ip: '10.88.0.1' }
      )
    );
    expect(bigPassLogin.status).toBe(400);

    const bigHandleLogin = await loginPOST(
      makeJsonReq(
        'http://localhost:3000/api/crew/login',
        'POST',
        { handle: 'a'.repeat(65), password: 'valid-password' },
        { ip: '10.88.0.2' }
      )
    );
    expect(bigHandleLogin.status).toBe(400);

    // Oversized inviteCode (>64 chars) on signup returns 400
    const bigInviteSignup = await signupPOST(
      makeJsonReq(
        'http://localhost:3000/api/crew/signup',
        'POST',
        {
          handle: 'alice',
          displayName: 'Alice Sailor',
          password: 'alice-password-1',
          inviteCode: 'x'.repeat(65),
        },
        { ip: '10.88.0.3' }
      )
    );
    expect(bigInviteSignup.status).toBe(400);

    // 3. NODE_ENV=production with CREW_INVITE_CODE set and missing CREW_SESSION_SECRET fails closed (503) BEFORE DB insert (no orphaned handle!)
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.CREW_SESSION_SECRET;
    const prevInvite = process.env.CREW_INVITE_CODE;

    try {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('CREW_INVITE_CODE', 'bluedot27');
      delete process.env.CREW_SESSION_SECRET;

      const failedSignup = await signupPOST(
        makeJsonReq(
          'http://localhost:3000/api/crew/signup',
          'POST',
          {
            handle: 'notorphaned',
            displayName: 'Not Orphaned Crew',
            password: 'secure-password-1',
            inviteCode: 'bluedot27',
          },
          { ip: '10.88.0.4' }
        )
      );
      expect(failedSignup.status).toBe(503);

      const failedLogin = await loginPOST(
        makeJsonReq(
          'http://localhost:3000/api/crew/login',
          'POST',
          { handle: 'notorphaned', password: 'secure-password-1' },
          { ip: '10.88.0.5' }
        )
      );
      expect(failedLogin.status).toBe(503);

      // Once CREW_SESSION_SECRET is configured, retrying the exact same handle succeeds with 201 (proving zero orphan!)
      vi.stubEnv('CREW_SESSION_SECRET', 'prod-secret-for-test-only-123456');
      const retrySignup = await signupPOST(
        makeJsonReq(
          'http://localhost:3000/api/crew/signup',
          'POST',
          {
            handle: 'notorphaned',
            displayName: 'Not Orphaned Crew',
            password: 'secure-password-1',
            inviteCode: 'bluedot27',
          },
          { ip: '10.88.0.6' }
        )
      );
      expect(retrySignup.status).toBe(201);
    } finally {
      vi.unstubAllEnvs();
      if (prevNodeEnv !== undefined) {
        (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      }
      if (prevSecret !== undefined) {
        process.env.CREW_SESSION_SECRET = prevSecret;
      } else {
        delete process.env.CREW_SESSION_SECRET;
      }
      if (prevInvite !== undefined) {
        process.env.CREW_INVITE_CODE = prevInvite;
      } else {
        delete process.env.CREW_INVITE_CODE;
      }
    }
  });
});
