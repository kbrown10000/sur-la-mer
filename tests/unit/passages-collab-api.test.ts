import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import { PUT as regsPUT } from '@/app/api/legs/registrations/route';
import { GET as stateGET } from '@/app/api/passages/state/route';
import { POST as plansPOST } from '@/app/api/passages/plans/route';
import {
  PATCH as planPATCH,
  DELETE as planDELETE,
} from '@/app/api/passages/plans/[id]/route';
import {
  GET as customGET,
  POST as customPOST,
} from '@/app/api/passages/custom-anchorages/route';
import { DELETE as customDELETE } from '@/app/api/passages/custom-anchorages/[id]/route';
import { POST as votesPOST } from '@/app/api/passages/votes/route';
import { POST as notesPOST } from '@/app/api/passages/notes/route';
import { DELETE as noteDELETE } from '@/app/api/passages/notes/[id]/route';
import { CREW_COOKIE_NAME } from '@/lib/crew-auth';
import {
  getFallbackPlannerStore,
  resetFallbackPlannerStore,
} from '@/lib/planner-store';
import * as supabaseServer from '@/lib/supabase/server';

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(new RegExp(`${CREW_COOKIE_NAME}=([^;]+)`));
  return match ? `${CREW_COOKIE_NAME}=${match[1]}` : '';
}

function makeReq(
  url: string,
  method: string,
  body?: unknown,
  opts?: { cookie?: string; ip?: string }
): NextRequest {
  const headers: Record<string, string> = {
    'x-forwarded-for': opts?.ip || '10.20.30.1',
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

async function signupCrew(
  handle: string,
  displayName: string,
  password: string,
  ip = '10.20.30.2'
): Promise<{ cookie: string; crewId: string }> {
  const res = await signupPOST(
    makeReq(
      'http://localhost:3000/api/crew/signup',
      'POST',
      {
        handle,
        displayName,
        password,
        inviteCode: 'bluedot27',
      },
      { ip }
    )
  );
  expect(res.status).toBe(201);
  const json = await res.json();
  return {
    cookie: extractSessionCookie(res),
    crewId: json.crew.id as string,
  };
}

describe('Passages Collaboration APIs (Plans, Custom Anchorages, Votes, Notes & State)', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    if (globalThis.__surLaMerRateLimits) {
      globalThis.__surLaMerRateLimits.clear();
    }
    vi.restoreAllMocks();
  });

  it('rejects unauthenticated writes with 401 and invalid leg queries with 400', async () => {
    const fakeUuid = '11111111-1111-4111-8111-111111111111';

    const badStateMissing = await stateGET(
      makeReq('http://localhost:3000/api/passages/state', 'GET')
    );
    expect(badStateMissing.status).toBe(400);

    const badStateRange = await stateGET(
      makeReq('http://localhost:3000/api/passages/state?leg=12', 'GET')
    );
    expect(badStateRange.status).toBe(400);

    const r1 = await plansPOST(
      makeReq('http://localhost:3000/api/passages/plans', 'POST', {
        legNumber: 1,
        title: 'Anon Plan',
        startStopId: 'santa-barbara-harbor',
        endStopId: 'medano-bay-cabo',
        selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
        monthIndex: 10,
      })
    );
    expect(r1.status).toBe(401);

    const r2 = await planPATCH(
      makeReq(`http://localhost:3000/api/passages/plans/${fakeUuid}`, 'PATCH', {
        title: 'Hacked',
      }),
      { params: Promise.resolve({ id: fakeUuid }) }
    );
    expect(r2.status).toBe(401);

    const r3 = await planDELETE(
      makeReq(`http://localhost:3000/api/passages/plans/${fakeUuid}`, 'DELETE'),
      { params: Promise.resolve({ id: fakeUuid }) }
    );
    expect(r3.status).toBe(401);

    const r4 = await customPOST(
      makeReq('http://localhost:3000/api/passages/custom-anchorages', 'POST', {
        legNumber: 1,
        name: 'Anon Cove',
        lat: 28.0,
        lon: -115.0,
      })
    );
    expect(r4.status).toBe(401);

    const r5 = await customDELETE(
      makeReq(
        `http://localhost:3000/api/passages/custom-anchorages/${fakeUuid}`,
        'DELETE'
      ),
      { params: Promise.resolve({ id: fakeUuid }) }
    );
    expect(r5.status).toBe(401);

    const r6 = await votesPOST(
      makeReq('http://localhost:3000/api/passages/votes', 'POST', {
        anchorageId: 'bahia-tortugas',
        legNumber: 1,
      })
    );
    expect(r6.status).toBe(401);

    const r7 = await notesPOST(
      makeReq('http://localhost:3000/api/passages/notes', 'POST', {
        anchorageId: 'bahia-tortugas',
        legNumber: 1,
        body: 'Great fish tacos near the pier.',
      })
    );
    expect(r7.status).toBe(401);

    const r8 = await noteDELETE(
      makeReq(`http://localhost:3000/api/passages/notes/${fakeUuid}`, 'DELETE'),
      { params: Promise.resolve({ id: fakeUuid }) }
    );
    expect(r8.status).toBe(401);
  });

  it('allows authenticated crew to create plans, custom pins, toggle votes, post notes, and read them back without leaking secrets', async () => {
    const sarah = await signupCrew('sarah', 'Sarah Jenkins', 'baja-sail-123');

    // Give Sarah a private skipper note to prove /api/passages/state never leaks it
    await regsPUT(
      makeReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 1,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 1,
          note: 'Ready for night watch!',
          privateNote: 'TOP-SECRET-PHONE-555-0199',
        },
        { cookie: sarah.cookie }
      )
    );

    // 1. Create a draft plan
    const planRes = await plansPOST(
      makeReq(
        'http://localhost:3000/api/passages/plans',
        'POST',
        {
          legNumber: 1,
          title: "Sarah's Baja Gunkhole",
          description: 'Slow cruise with extra time in Turtle Bay',
          startStopId: 'santa-barbara-harbor',
          endStopId: 'medano-bay-cabo',
          selectedStopIds: [
            'santa-barbara-harbor',
            'bahia-tortugas',
            'medano-bay-cabo',
          ],
          nightsByStop: { 'bahia-tortugas': 2, 'medano-bay-cabo': 3 },
          monthIndex: 10,
        },
        { cookie: sarah.cookie }
      )
    );
    expect(planRes.status).toBe(201);
    const planJson = await planRes.json();
    expect(planJson.plan.title).toBe("Sarah's Baja Gunkhole");
    expect(planJson.plan.authorHandle).toBe('sarah');
    expect(planJson.plan.isOfficial).toBe(false);
    const planId = planJson.plan.id as string;

    // Owner can PATCH her own plan
    const patchRes = await planPATCH(
      makeReq(
        `http://localhost:3000/api/passages/plans/${planId}`,
        'PATCH',
        { title: "Sarah's Baja Sunset Cruise" },
        { cookie: sarah.cookie }
      ),
      { params: Promise.resolve({ id: planId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.plan.title).toBe("Sarah's Baja Sunset Cruise");

    // 2. Drop a custom anchorage
    const pinRes = await customPOST(
      makeReq(
        'http://localhost:3000/api/passages/custom-anchorages',
        'POST',
        {
          legNumber: 1,
          name: 'Secret Lobster Bight',
          lat: 27.25,
          lon: -114.42,
          milepostNM: 530,
          depthFt: 26,
          shelterNote: 'Calm NW lee',
          vibeNote: 'Zero crowds, glowing bioluminescence',
        },
        { cookie: sarah.cookie }
      )
    );
    expect(pinRes.status).toBe(201);
    const pinJson = await pinRes.json();
    expect(pinJson.anchorage.tier).toBe('custom');
    expect(pinJson.anchorage.createdByHandle).toBe('sarah');
    expect(pinJson.anchorage.formattedCoords).toMatch(/\d{2}°\d{2}\.\d{2}'N/);

    // 3. Toggle vote ON, OFF, then ON again
    const voteOn1 = await votesPOST(
      makeReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        { anchorageId: 'bahia-tortugas', legNumber: 1 },
        { cookie: sarah.cookie }
      )
    );
    expect(voteOn1.status).toBe(200);
    expect(await voteOn1.json()).toMatchObject({
      success: true,
      voted: true,
      count: 1,
    });

    const voteOff = await votesPOST(
      makeReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        { anchorageId: 'bahia-tortugas', legNumber: 1 },
        { cookie: sarah.cookie }
      )
    );
    expect(voteOff.status).toBe(200);
    expect(await voteOff.json()).toMatchObject({
      success: true,
      voted: false,
      count: 0,
    });

    const voteOn2 = await votesPOST(
      makeReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        { anchorageId: 'bahia-tortugas', legNumber: 1 },
        { cookie: sarah.cookie }
      )
    );
    expect(voteOn2.status).toBe(200);

    // 4. Post an anchorage note
    const noteRes = await notesPOST(
      makeReq(
        'http://localhost:3000/api/passages/notes',
        'POST',
        {
          anchorageId: 'bahia-tortugas',
          legNumber: 1,
          body: 'Fuel panga monitors VHF 16 — bring pesos for pastries ashore!',
        },
        { cookie: sarah.cookie }
      )
    );
    expect(noteRes.status).toBe(201);
    const noteJson = await noteRes.json();
    expect(noteJson.note.authorHandle).toBe('sarah');

    // 5. Read combined state as Sarah and as anonymous; verify zero secret leakage
    const stateSarahRes = await stateGET(
      makeReq('http://localhost:3000/api/passages/state?leg=1', 'GET', undefined, {
        cookie: sarah.cookie,
      })
    );
    expect(stateSarahRes.status).toBe(200);
    expect(stateSarahRes.headers.get('cache-control')).toContain('no-store');
    const stateText = await stateSarahRes.text();
    expect(stateText).not.toContain('password_hash');
    expect(stateText).not.toContain('passwordHash');
    expect(stateText).not.toContain('scrypt$');
    expect(stateText).not.toContain('TOP-SECRET-PHONE-555-0199');
    expect(stateText).not.toContain('privateNote');

    const stateJson = JSON.parse(stateText);
    expect(stateJson.success).toBe(true);
    expect(stateJson.state.plans).toHaveLength(1);
    expect(stateJson.state.plans[0].title).toBe("Sarah's Baja Sunset Cruise");
    expect(stateJson.state.customAnchorages).toHaveLength(1);
    expect(stateJson.state.votesByAnchorage['bahia-tortugas']).toMatchObject({
      count: 1,
      votedByMe: true,
      voterHandles: ['sarah'],
    });
    expect(stateJson.state.notesByAnchorage['bahia-tortugas']).toHaveLength(1);

    // Anonymous caller sees public data with votedByMe: false
    const stateAnonRes = await stateGET(
      makeReq('http://localhost:3000/api/passages/state?leg=1', 'GET')
    );
    const stateAnonJson = await stateAnonRes.json();
    expect(stateAnonJson.state.votesByAnchorage['bahia-tortugas'].votedByMe).toBe(
      false
    );
  });

  it('enforces strict ownership & skipper RBAC (403 on cross-user edits/deletes, isOfficial toggle & skipper moderation)', async () => {
    const sarah = await signupCrew('sarah', 'Sarah Jenkins', 'sarah-pass-1');
    const mike = await signupCrew('mike', 'Mike Deckhand', 'mike-pass-1');
    const kevin = await signupCrew('kevin', 'Kevin Brown', 'skipper-pass-1');

    // Non-skipper cannot create plan with isOfficial: true
    const nonSkipperOfficialCreate = await plansPOST(
      makeReq(
        'http://localhost:3000/api/passages/plans',
        'POST',
        {
          legNumber: 1,
          title: 'Fake Official',
          startStopId: 'santa-barbara-harbor',
          endStopId: 'medano-bay-cabo',
          selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
          monthIndex: 10,
          isOfficial: true,
        },
        { cookie: sarah.cookie }
      )
    );
    expect(nonSkipperOfficialCreate.status).toBe(403);

    // Sarah creates plan, custom pin, and note
    const planAJson = await (
      await plansPOST(
        makeReq(
          'http://localhost:3000/api/passages/plans',
          'POST',
          {
            legNumber: 1,
            title: 'Plan A',
            startStopId: 'santa-barbara-harbor',
            endStopId: 'medano-bay-cabo',
            selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
            monthIndex: 10,
          },
          { cookie: sarah.cookie }
        )
      )
    ).json();
    const planAId = planAJson.plan.id as string;

    const planBJson = await (
      await plansPOST(
        makeReq(
          'http://localhost:3000/api/passages/plans',
          'POST',
          {
            legNumber: 1,
            title: 'Plan B',
            startStopId: 'santa-barbara-harbor',
            endStopId: 'medano-bay-cabo',
            selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
            monthIndex: 10,
          },
          { cookie: mike.cookie }
        )
      )
    ).json();
    const planBId = planBJson.plan.id as string;

    const pinJson = await (
      await customPOST(
        makeReq(
          'http://localhost:3000/api/passages/custom-anchorages',
          'POST',
          {
            legNumber: 1,
            name: 'Sarah Pin',
            lat: 27.1,
            lon: -114.2,
          },
          { cookie: sarah.cookie }
        )
      )
    ).json();
    const pinId = pinJson.anchorage.id as string;

    const noteJson = await (
      await notesPOST(
        makeReq(
          'http://localhost:3000/api/passages/notes',
          'POST',
          {
            anchorageId: 'bahia-tortugas',
            legNumber: 1,
            body: 'Sarah tip on holding.',
          },
          { cookie: sarah.cookie }
        )
      )
    ).json();
    const noteId = noteJson.note.id as string;

    // Mike (non-owner, non-skipper) gets 403 on Sarah's plan, pin, and note
    expect(
      (
        await planPATCH(
          makeReq(
            `http://localhost:3000/api/passages/plans/${planAId}`,
            'PATCH',
            { title: 'Hijacked' },
            { cookie: mike.cookie }
          ),
          { params: Promise.resolve({ id: planAId }) }
        )
      ).status
    ).toBe(403);

    expect(
      (
        await planDELETE(
          makeReq(
            `http://localhost:3000/api/passages/plans/${planAId}`,
            'DELETE',
            undefined,
            { cookie: mike.cookie }
          ),
          { params: Promise.resolve({ id: planAId }) }
        )
      ).status
    ).toBe(403);

    expect(
      (
        await customDELETE(
          makeReq(
            `http://localhost:3000/api/passages/custom-anchorages/${pinId}`,
            'DELETE',
            undefined,
            { cookie: mike.cookie }
          ),
          { params: Promise.resolve({ id: pinId }) }
        )
      ).status
    ).toBe(403);

    expect(
      (
        await noteDELETE(
          makeReq(
            `http://localhost:3000/api/passages/notes/${noteId}`,
            'DELETE',
            undefined,
            { cookie: mike.cookie }
          ),
          { params: Promise.resolve({ id: noteId }) }
        )
      ).status
    ).toBe(403);

    // Mike cannot pin his OWN plan as official (403)
    expect(
      (
        await planPATCH(
          makeReq(
            `http://localhost:3000/api/passages/plans/${planBId}`,
            'PATCH',
            { isOfficial: true },
            { cookie: mike.cookie }
          ),
          { params: Promise.resolve({ id: planBId }) }
        )
      ).status
    ).toBe(403);

    // Invalid UUIDs return 404 cleanly
    expect(
      (
        await planPATCH(
          makeReq(
            'http://localhost:3000/api/passages/plans/not-a-uuid',
            'PATCH',
            { title: 'Test' },
            { cookie: kevin.cookie }
          ),
          { params: Promise.resolve({ id: 'not-a-uuid' }) }
        )
      ).status
    ).toBe(404);

    // Skipper Kevin pins Plan A as Official, then pins Plan B as Official -> Plan A is cleared!
    const pinOfficialA = await planPATCH(
      makeReq(
        `http://localhost:3000/api/passages/plans/${planAId}`,
        'PATCH',
        { isOfficial: true },
        { cookie: kevin.cookie }
      ),
      { params: Promise.resolve({ id: planAId }) }
    );
    expect(pinOfficialA.status).toBe(200);
    expect((await pinOfficialA.json()).plan.isOfficial).toBe(true);

    const pinOfficialB = await planPATCH(
      makeReq(
        `http://localhost:3000/api/passages/plans/${planBId}`,
        'PATCH',
        { isOfficial: true },
        { cookie: kevin.cookie }
      ),
      { params: Promise.resolve({ id: planBId }) }
    );
    expect(pinOfficialB.status).toBe(200);
    expect((await pinOfficialB.json()).plan.isOfficial).toBe(true);

    const stateAfterOfficial = await (
      await stateGET(makeReq('http://localhost:3000/api/passages/state?leg=1', 'GET'))
    ).json();
    const officialPlans = stateAfterOfficial.state.plans.filter(
      (p: { isOfficial: boolean }) => p.isOfficial
    );
    expect(officialPlans).toHaveLength(1);
    expect(officialPlans[0].id).toBe(planBId);

    // Skipper Kevin can moderate/delete Sarah's custom pin and note
    expect(
      (
        await customDELETE(
          makeReq(
            `http://localhost:3000/api/passages/custom-anchorages/${pinId}`,
            'DELETE',
            undefined,
            { cookie: kevin.cookie }
          ),
          { params: Promise.resolve({ id: pinId }) }
        )
      ).status
    ).toBe(200);

    expect(
      (
        await noteDELETE(
          makeReq(
            `http://localhost:3000/api/passages/notes/${noteId}`,
            'DELETE',
            undefined,
            { cookie: kevin.cookie }
          ),
          { params: Promise.resolve({ id: noteId }) }
        )
      ).status
    ).toBe(200);
  });

  it('shares votes and notes across adjacent legs on boundary harbors (e.g., St. George’s Bermuda on Legs 7 & 8)', async () => {
    const sarah = await signupCrew('sarah', 'Sarah Jenkins', 'atlantic-pass-1');

    // Sarah votes & posts a note on Bermuda while browsing Leg 7
    await votesPOST(
      makeReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        { anchorageId: 'st-georges-harbour-town-cut', legNumber: 7 },
        { cookie: sarah.cookie }
      )
    );
    await notesPOST(
      makeReq(
        'http://localhost:3000/api/passages/notes',
        'POST',
        {
          anchorageId: 'st-georges-harbour-town-cut',
          legNumber: 7,
          body: 'Check in with Bermuda Radio on VHF 27 well before Town Cut!',
        },
        { cookie: sarah.cookie }
      )
    );

    // Querying Leg 8 state surfaces the shared boundary vote & note on St. George's!
    const leg8Res = await stateGET(
      makeReq('http://localhost:3000/api/passages/state?leg=8', 'GET', undefined, {
        cookie: sarah.cookie,
      })
    );
    expect(leg8Res.status).toBe(200);
    const leg8Json = await leg8Res.json();

    expect(
      leg8Json.state.votesByAnchorage['st-georges-harbour-town-cut']
    ).toMatchObject({
      count: 1,
      votedByMe: true,
      voterHandles: ['sarah'],
    });
    expect(
      leg8Json.state.notesByAnchorage['st-georges-harbour-town-cut']
    ).toHaveLength(1);
    expect(
      leg8Json.state.notesByAnchorage['st-georges-harbour-town-cut'][0].body
    ).toContain('Bermuda Radio');

    // Bidirectional: vote on Horta from Leg 9 appears on Leg 8 as well
    await votesPOST(
      makeReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        { anchorageId: 'horta-marina-peter-cafe', legNumber: 9 },
        { cookie: sarah.cookie }
      )
    );
    const leg8AfterHorta = await (
      await stateGET(
        makeReq('http://localhost:3000/api/passages/state?leg=8', 'GET', undefined, {
          cookie: sarah.cookie,
        })
      )
    ).json();
    expect(
      leg8AfterHorta.state.votesByAnchorage['horta-marina-peter-cafe']
    ).toMatchObject({ count: 1, votedByMe: true });
  });

  it('validates payloads (400), guards invalid UUIDs (404) on all dynamic routes, and lets owners delete their own plans', async () => {
    const sarah = await signupCrew('sarah', 'Sarah Jenkins', 'valid-pass-1');

    // Validation 400s
    expect(
      (
        await customPOST(
          makeReq(
            'http://localhost:3000/api/passages/custom-anchorages',
            'POST',
            { legNumber: 1, name: 'Bad Lat', lat: 95, lon: -115 },
            { cookie: sarah.cookie }
          )
        )
      ).status
    ).toBe(400);

    expect(
      (
        await notesPOST(
          makeReq(
            'http://localhost:3000/api/passages/notes',
            'POST',
            { anchorageId: 'bahia-tortugas', legNumber: 1, body: 'x' },
            { cookie: sarah.cookie }
          )
        )
      ).status
    ).toBe(400);

    expect(
      (
        await plansPOST(
          makeReq(
            'http://localhost:3000/api/passages/plans',
            'POST',
            {
              legNumber: 1,
              title: 'Too Few Stops',
              startStopId: 'santa-barbara-harbor',
              endStopId: 'santa-barbara-harbor',
              selectedStopIds: ['santa-barbara-harbor'],
              monthIndex: 10,
            },
            { cookie: sarah.cookie }
          )
        )
      ).status
    ).toBe(400);

    // Invalid UUID 404 guards across all dynamic routes
    expect(
      (
        await customDELETE(
          makeReq(
            'http://localhost:3000/api/passages/custom-anchorages/bad-id',
            'DELETE',
            undefined,
            { cookie: sarah.cookie }
          ),
          { params: Promise.resolve({ id: 'bad-id' }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await noteDELETE(
          makeReq(
            'http://localhost:3000/api/passages/notes/bad-id',
            'DELETE',
            undefined,
            { cookie: sarah.cookie }
          ),
          { params: Promise.resolve({ id: 'bad-id' }) }
        )
      ).status
    ).toBe(404);

    // Owner creates and deletes her own plan
    const created = await (
      await plansPOST(
        makeReq(
          'http://localhost:3000/api/passages/plans',
          'POST',
          {
            legNumber: 2,
            title: 'Temporary Draft',
            startStopId: 'medano-bay-cabo',
            endStopId: 'zihuatanejo-bay',
            selectedStopIds: ['medano-bay-cabo', 'zihuatanejo-bay'],
            monthIndex: 11,
          },
          { cookie: sarah.cookie }
        )
      )
    ).json();
    const delRes = await planDELETE(
      makeReq(
        `http://localhost:3000/api/passages/plans/${created.plan.id}`,
        'DELETE',
        undefined,
        { cookie: sarah.cookie }
      ),
      { params: Promise.resolve({ id: created.plan.id }) }
    );
    expect(delRes.status).toBe(200);
    expect((await delRes.json()).removed).toBe(true);
  });

  it('rejects prototype-key anchorageIds (400), never 500s GET /api/passages/state on prototype keys (fallback & Supabase), bounds nightsByStop (400), cascades custom pin deletes, and handles vote 23505 race', async () => {
    const sarah = await signupCrew('sarah', 'Sarah Jenkins', 'proto-safe-1');

    // 1. Prototype-key anchorageIds rejected with 400 on votes & notes
    for (const badId of ['toString', 'constructor', 'valueOf', '__proto__', 'prototype', 'hasOwnProperty']) {
      const vRes = await votesPOST(
        makeReq(
          'http://localhost:3000/api/passages/votes',
          'POST',
          { anchorageId: badId, legNumber: 1 },
          { cookie: sarah.cookie }
        )
      );
      expect(vRes.status).toBe(400);

      const nRes = await notesPOST(
        makeReq(
          'http://localhost:3000/api/passages/notes',
          'POST',
          { anchorageId: badId, legNumber: 1, body: 'Prototype test note' },
          { cookie: sarah.cookie }
        )
      );
      expect(nRes.status).toBe(400);
    }

    // 2. Even if legacy prototype-key rows exist in fallback store, GET /api/passages/state returns 200 (never 500)
    const store = getFallbackPlannerStore();
    store.anchorageVotes.push({
      anchorageId: 'toString',
      legNumber: 1,
      crewId: sarah.crewId,
      createdAt: new Date().toISOString(),
    });
    store.anchorageNotes.push({
      id: '22222222-2222-4222-8222-222222222222',
      anchorageId: 'constructor',
      legNumber: 1,
      crewId: sarah.crewId,
      body: 'Legacy prototype key note',
      createdAt: new Date().toISOString(),
    });

    const fallbackStateRes = await stateGET(
      makeReq('http://localhost:3000/api/passages/state?leg=1', 'GET', undefined, {
        cookie: sarah.cookie,
      })
    );
    expect(fallbackStateRes.status).toBe(200);
    const fallbackStateJson = await fallbackStateRes.json();
    expect(fallbackStateJson.state.votesByAnchorage.toString.count).toBe(1);
    expect(fallbackStateJson.state.notesByAnchorage.constructor).toHaveLength(1);

    // 3. Oversized or prototype-keyed nightsByStop returns 400 on POST and PATCH
    const oversizedNights: Record<string, number> = {};
    for (let i = 0; i < 61; i += 1) {
      oversizedNights[`stop-${i}`] = 1;
    }

    const oversizedCreate = await plansPOST(
      makeReq(
        'http://localhost:3000/api/passages/plans',
        'POST',
        {
          legNumber: 1,
          title: 'Oversized Nights Plan',
          startStopId: 'santa-barbara-harbor',
          endStopId: 'medano-bay-cabo',
          selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
          nightsByStop: oversizedNights,
          monthIndex: 10,
        },
        { cookie: sarah.cookie }
      )
    );
    expect(oversizedCreate.status).toBe(400);

    const longKeyCreate = await plansPOST(
      makeReq(
        'http://localhost:3000/api/passages/plans',
        'POST',
        {
          legNumber: 1,
          title: 'Long Key Nights Plan',
          startStopId: 'santa-barbara-harbor',
          endStopId: 'medano-bay-cabo',
          selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
          nightsByStop: { ['k'.repeat(121)]: 1 },
          monthIndex: 10,
        },
        { cookie: sarah.cookie }
      )
    );
    expect(longKeyCreate.status).toBe(400);

    const protoKeyCreate = await plansPOST(
      makeReq(
        'http://localhost:3000/api/passages/plans',
        'POST',
        {
          legNumber: 1,
          title: 'Proto Key Plan',
          startStopId: 'santa-barbara-harbor',
          endStopId: 'medano-bay-cabo',
          selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
          nightsByStop: { constructor: 2 },
          monthIndex: 10,
        },
        { cookie: sarah.cookie }
      )
    );
    expect(protoKeyCreate.status).toBe(400);

    const rawProtoCreate = await plansPOST(
      new NextRequest('http://localhost:3000/api/passages/plans', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: sarah.cookie,
          'x-forwarded-for': '10.20.30.1',
        },
        body: '{"legNumber":1,"title":"Raw Proto Plan","startStopId":"santa-barbara-harbor","endStopId":"medano-bay-cabo","selectedStopIds":["santa-barbara-harbor","medano-bay-cabo"],"nightsByStop":{"__proto__":2},"monthIndex":10}',
      })
    );
    expect(rawProtoCreate.status).toBe(400);

    // Create a valid plan then confirm PATCH also rejects >60 nightsByStop keys
    const validPlan = await (
      await plansPOST(
        makeReq(
          'http://localhost:3000/api/passages/plans',
          'POST',
          {
            legNumber: 1,
            title: 'Valid Plan For Patch Test',
            startStopId: 'santa-barbara-harbor',
            endStopId: 'medano-bay-cabo',
            selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
            monthIndex: 10,
          },
          { cookie: sarah.cookie }
        )
      )
    ).json();

    const oversizedPatch = await planPATCH(
      makeReq(
        `http://localhost:3000/api/passages/plans/${validPlan.plan.id}`,
        'PATCH',
        { nightsByStop: oversizedNights },
        { cookie: sarah.cookie }
      ),
      { params: Promise.resolve({ id: validPlan.plan.id }) }
    );
    expect(oversizedPatch.status).toBe(400);

    // 4. Deleting a custom anchorage cascade-deletes its orphaned votes & notes
    const pinCreated = await (
      await customPOST(
        makeReq(
          'http://localhost:3000/api/passages/custom-anchorages',
          'POST',
          { legNumber: 2, name: 'Cascade Cove', lat: 20.5, lon: -105.5 },
          { cookie: sarah.cookie }
        )
      )
    ).json();
    const customId = pinCreated.anchorage.id as string;

    await votesPOST(
      makeReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        { anchorageId: customId, legNumber: 2 },
        { cookie: sarah.cookie }
      )
    );
    await notesPOST(
      makeReq(
        'http://localhost:3000/api/passages/notes',
        'POST',
        { anchorageId: customId, legNumber: 2, body: 'Temporary custom pin note' },
        { cookie: sarah.cookie }
      )
    );

    const delPinRes = await customDELETE(
      makeReq(
        `http://localhost:3000/api/passages/custom-anchorages/${customId}`,
        'DELETE',
        undefined,
        { cookie: sarah.cookie }
      ),
      { params: Promise.resolve({ id: customId }) }
    );
    expect(delPinRes.status).toBe(200);

    const leg2State = await (
      await stateGET(makeReq('http://localhost:3000/api/passages/state?leg=2', 'GET'))
    ).json();
    expect(leg2State.state.votesByAnchorage[customId]).toBeUndefined();
    expect(leg2State.state.notesByAnchorage[customId]).toBeUndefined();

    // 5. Mocked Supabase branch: prototype keys in DB never 500 GET /api/passages/state, and 23505 vote race succeeds
    const fakeSupabase = {
      from: (table: string) => {
        if (table === 'crew_accounts') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: sarah.crewId,
                    handle: 'sarah',
                    display_name: 'Sarah Jenkins',
                    is_skipper: false,
                    avatar_color: '#1B576E',
                    created_at: new Date().toISOString(),
                  },
                  error: null,
                }),
              }),
              in: async () => ({
                data: [
                  {
                    id: sarah.crewId,
                    handle: 'sarah',
                    display_name: 'Sarah Jenkins',
                    is_skipper: false,
                    avatar_color: '#1B576E',
                  },
                ],
                error: null,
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
        if (table === 'passage_plans') {
          const chain = {
            eq: () => chain,
            order: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          };
          return {
            select: () => chain,
          };
        }
        if (table === 'custom_anchorages') {
          const chain = {
            eq: () => chain,
            order: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          };
          return {
            select: () => chain,
          };
        }
        if (table === 'anchorage_votes') {
          return {
            select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
              if (opts?.head) {
                return {
                  eq: async () => ({ count: 1, error: null }),
                };
              }
              return {
                eq: (col: string) => {
                  if (col === 'leg_number') {
                    return Promise.resolve({
                      data: [
                        {
                          anchorage_id: 'toString',
                          leg_number: 1,
                          crew_id: sarah.crewId,
                          created_at: new Date().toISOString(),
                        },
                      ],
                      error: null,
                    });
                  }
                  return {
                    eq: () => ({
                      maybeSingle: async () => ({ data: null, error: null }),
                    }),
                  };
                },
                in: async () => ({ data: [], error: null }),
              };
            },
            insert: async () => ({ error: { code: '23505', message: 'duplicate key' } }),
          };
        }
        if (table === 'anchorage_notes') {
          const notesChain = {
            eq: () => notesChain,
            order: async () => ({
              data: [
                {
                  id: '33333333-3333-4333-8333-333333333333',
                  anchorage_id: 'constructor',
                  leg_number: 1,
                  crew_id: sarah.crewId,
                  body: 'Supabase prototype key note',
                  created_at: new Date().toISOString(),
                },
              ],
              error: null,
            }),
          };
          return {
            select: () => ({
              eq: () => notesChain,
              in: () => ({
                order: async () => ({ data: [], error: null }),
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

    const liveStateRes = await stateGET(
      makeReq('http://localhost:3000/api/passages/state?leg=1', 'GET', undefined, {
        cookie: sarah.cookie,
      })
    );
    expect(liveStateRes.status).toBe(200);
    const liveStateJson = await liveStateRes.json();
    expect(liveStateJson.fallback).toBe(false);
    expect(liveStateJson.state.votesByAnchorage.toString.count).toBe(1);
    expect(liveStateJson.state.notesByAnchorage.constructor).toHaveLength(1);

    // Concurrent duplicate insert (23505) returns 200 voted: true
    const raceVoteRes = await votesPOST(
      makeReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        { anchorageId: 'bahia-tortugas', legNumber: 1 },
        { cookie: sarah.cookie }
      )
    );
    expect(raceVoteRes.status).toBe(200);
    expect(await raceVoteRes.json()).toMatchObject({
      success: true,
      voted: true,
      count: 1,
    });
  });

  it('supports GET /api/passages/custom-anchorages OR union with safe crew fields, validates corridorId (400), and enforces resolveVoyageMaxLegs precedence', async () => {
    const sarah = await signupCrew('sarahp2', 'Sarah P2', 'seaway-pass-123', '10.20.44.1');

    // Attach private note to prove GET /api/passages/custom-anchorages NEVER leaks it or passwordHash
    await regsPUT(
      makeReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 1,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 1,
          note: 'Standing by',
          privateNote: 'SUPER-SECRET-P2-CONTACT',
        },
        { cookie: sarah.cookie, ip: '10.20.44.1' }
      )
    );

    // 1. Unknown corridorId rejects 400 on POST and GET
    const badPost = await customPOST(
      makeReq(
        'http://localhost:3000/api/passages/custom-anchorages',
        'POST',
        {
          voyageId: 'fl-to-toronto-seaway',
          corridorId: 'non-existent-corridor-999',
          legNumber: 1,
          name: 'Bogus Pin',
          lat: 45.0,
          lon: -74.0,
        },
        { cookie: sarah.cookie, ip: '10.20.44.1' }
      )
    );
    expect(badPost.status).toBe(400);

    const badGetSingle = await customGET(
      makeReq(
        'http://localhost:3000/api/passages/custom-anchorages?corridorId=non-existent-corridor-999',
        'GET'
      )
    );
    expect(badGetSingle.status).toBe(400);

    const badGetList = await customGET(
      makeReq(
        'http://localhost:3000/api/passages/custom-anchorages?voyageId=fl-to-toronto-seaway&corridorIds=montreal-to-kingston-seaway,unknown-edge-x',
        'GET'
      )
    );
    expect(badGetList.status).toBe(400);

    // 2. Flagship sb-to-amalfi-2027 strictly enforces legNumber <= 11 EVEN when valid corridorId is supplied
    const flagshipLeg12 = await customPOST(
      makeReq(
        'http://localhost:3000/api/passages/custom-anchorages',
        'POST',
        {
          voyageId: 'sb-to-amalfi-2027',
          corridorId: 'montreal-to-kingston-seaway',
          legNumber: 12,
          name: 'Should Reject Flagship Leg 12',
          lat: 45.1,
          lon: -74.5,
        },
        { cookie: sarah.cookie, ip: '10.20.44.1' }
      )
    );
    expect(flagshipLeg12.status).toBe(400);

    // 3. Unsaved dynamic route allows legNumber: 13 when valid corridorId is supplied
    const dynamicLeg13 = await customPOST(
      makeReq(
        'http://localhost:3000/api/passages/custom-anchorages',
        'POST',
        {
          voyageId: 'unsaved-dynamic-voyage-13',
          corridorId: 'montreal-to-kingston-seaway',
          legNumber: 13,
          name: 'Thousand Islands Cove',
          lat: 44.32,
          lon: -75.95,
          depthFt: 22,
        },
        { cookie: sarah.cookie, ip: '10.20.44.1' }
      )
    );
    expect(dynamicLeg13.status).toBe(201);
    const dynamicJson = await dynamicLeg13.json();
    expect(dynamicJson.anchorage.voyageId).toBe('unsaved-dynamic-voyage-13');
    expect(dynamicJson.anchorage.corridorId).toBe('montreal-to-kingston-seaway');
    const pinByCorridorId = dynamicJson.anchorage.id as string;

    // 4. Create another pin matching voyageId (different corridorId) to verify OR union deduplication
    const voyageMatchPin = await customPOST(
      makeReq(
        'http://localhost:3000/api/passages/custom-anchorages',
        'POST',
        {
          voyageId: 'fl-to-toronto-seaway',
          corridorId: 'miami-to-halifax-offshore',
          legNumber: 1,
          name: 'Lunenburg Staging Bight',
          lat: 44.37,
          lon: -64.31,
        },
        { cookie: sarah.cookie, ip: '10.20.44.1' }
      )
    );
    expect(voyageMatchPin.status).toBe(201);
    const pinByVoyageId = (await voyageMatchPin.json()).anchorage.id as string;

    // Query with BOTH voyageId=fl-to-toronto-seaway AND corridorIds=montreal-to-kingston-seaway,miami-to-halifax-offshore
    // Expects union of both rows deduplicated by id
    const unionRes = await customGET(
      makeReq(
        'http://localhost:3000/api/passages/custom-anchorages?voyageId=fl-to-toronto-seaway&corridorIds=montreal-to-kingston-seaway,miami-to-halifax-offshore',
        'GET'
      )
    );
    expect(unionRes.status).toBe(200);
    const unionRaw = await unionRes.text();
    expect(unionRaw).not.toContain('SUPER-SECRET-P2-CONTACT');
    expect(unionRaw).not.toContain('passwordHash');
    expect(unionRaw).not.toContain('password_hash');

    const unionJson = JSON.parse(unionRaw);
    expect(unionJson.success).toBe(true);
    const returnedIds = unionJson.anchorages.map((a: { id: string }) => a.id);
    expect(returnedIds).toContain(pinByCorridorId);
    expect(returnedIds).toContain(pinByVoyageId);
    expect(new Set(returnedIds).size).toBe(returnedIds.length);
    expect(unionJson.anchorages[0].createdByHandle).toBe('sarahp2');
    expect(unionJson.anchorages[0].voyageId).toBeDefined();
  });
});
