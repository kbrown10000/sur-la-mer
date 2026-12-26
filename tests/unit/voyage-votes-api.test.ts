import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import { PUT as regsPUT } from '@/app/api/legs/registrations/route';
import { POST as scenariosPOST } from '@/app/api/voyages/scenarios/route';
import {
  GET as votesGET,
  POST as votesPOST,
} from '@/app/api/voyages/votes/route';
import { resetFallbackLegHostsForTests } from '@/lib/leg-hosts-store';
import { resetFallbackPlannerStore } from '@/lib/planner-store';
import * as supabaseServer from '@/lib/supabase/server';

function makeReq(
  url: string,
  method: string,
  body?: unknown,
  opts?: { cookie?: string; ip?: string; rawBody?: string }
): NextRequest {
  const headers: Record<string, string> = {
    'x-real-ip': opts?.ip || '10.91.0.1',
  };
  if (opts?.cookie) headers.cookie = opts.cookie;
  if (opts?.rawBody !== undefined || body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  return new NextRequest(url, {
    method,
    headers,
    body:
      opts?.rawBody !== undefined
        ? opts.rawBody
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
  });
}

async function signupCrew(
  handle: string,
  displayName: string,
  ip = '10.91.0.5'
): Promise<{ cookie: string; crewId: string }> {
  const res = await signupPOST(
    makeReq(
      'http://localhost:3000/api/crew/signup',
      'POST',
      {
        handle,
        displayName,
        password: 'sailing-password-27',
        inviteCode: 'bluedot27',
      },
      { ip }
    )
  );
  expect(res.status).toBe(201);
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(/slm_crew_session=[^;]+/);
  expect(match).not.toBeNull();
  const data = await res.json();
  return { cookie: match![0], crewId: data.crew.id };
}

describe('/api/voyages/votes — Alternate Route Ballot & Backing API', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    resetFallbackLegHostsForTests();
    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(null);
    vi.spyOn(supabaseServer, 'checkRateLimit').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('supports guest would_join approval voting, atomic top_pick exclusivity, and removal', async () => {
    const guestKey = 'anon_guest_alpha_1';

    // Vote would_join on 2 routes
    const r1 = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
        voyageId: 'sb-to-lake-america-seaway',
        action: 'set',
        preferenceTier: 'would_join',
        voterKey: guestKey,
        voterName: 'Sarah',
        pitchNote: 'Love the St. Lawrence Seaway!',
      })
    );
    expect(r1.status).toBe(200);
    const d1 = await r1.json();
    expect(d1.success).toBe(true);
    expect(d1.myVotes['sb-to-lake-america-seaway']).toBe('would_join');
    expect(d1.tallies['sb-to-lake-america-seaway'].wouldJoinCount).toBe(1);
    expect(d1.tallies['sb-to-lake-america-seaway'].recentEndorsements[0].displayName).toBe('Sarah');
    expect(d1.tallies['sb-to-lake-america-seaway'].recentEndorsements[0].pitchNote).toBe(
      'Love the St. Lawrence Seaway!'
    );

    const r2 = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
        voyageId: 'fl-to-toronto-seaway',
        action: 'set',
        preferenceTier: 'would_join',
        voterKey: guestKey,
      })
    );
    expect(r2.status).toBe(200);
    const d2 = await r2.json();
    expect(d2.myVotes['sb-to-lake-america-seaway']).toBe('would_join');
    expect(d2.myVotes['fl-to-toronto-seaway']).toBe('would_join');
    expect(d2.totalUniqueBackers).toBe(1);

    // Promote Gibraltar to #1 Pick
    const r3 = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
        voyageId: 'gibraltar-to-toronto-trades',
        action: 'set',
        preferenceTier: 'top_pick',
        voterKey: guestKey,
      })
    );
    expect(r3.status).toBe(200);
    const d3 = await r3.json();
    expect(d3.myVotes['gibraltar-to-toronto-trades']).toBe('top_pick');
    expect(d3.totalTopPicks).toBe(1);

    // Move #1 Pick to sb-to-amalfi-2027 — Gibraltar must demote atomically to would_join
    const r4 = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
        voyageId: 'sb-to-amalfi-2027',
        action: 'set',
        preferenceTier: 'top_pick',
        voterKey: guestKey,
      })
    );
    expect(r4.status).toBe(200);
    const d4 = await r4.json();
    expect(d4.myVotes['sb-to-amalfi-2027']).toBe('top_pick');
    expect(d4.myVotes['gibraltar-to-toronto-trades']).toBe('would_join');
    expect(d4.tallies['gibraltar-to-toronto-trades'].topPickCount).toBe(0);
    expect(d4.tallies['gibraltar-to-toronto-trades'].wouldJoinCount).toBe(1);
    expect(d4.totalTopPicks).toBe(1);

    // Remove vote from fl-to-toronto-seaway
    const r5 = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
        voyageId: 'fl-to-toronto-seaway',
        action: 'remove',
        voterKey: guestKey,
      })
    );
    expect(r5.status).toBe(200);
    const d5 = await r5.json();
    expect(d5.myVotes['fl-to-toronto-seaway']).toBeUndefined();
    expect(d5.tallies['fl-to-toronto-seaway'].totalBackers).toBe(0);

    // Never leaks voter_key in public endorsements
    const serialized = JSON.stringify(d5);
    expect(serialized).not.toContain(guestKey);
  });

  it('binds authenticated crew votes server-side and exposes safe public handle metadata', async () => {
    const { cookie } = await signupCrew('maya-helm', 'Maya Vance');

    const res = await votesPOST(
      makeReq(
        'http://localhost:3000/api/voyages/votes',
        'POST',
        {
          voyageId: 'sb-to-lake-america-seaway',
          action: 'set',
          preferenceTier: 'top_pick',
          voterKey: 'client_spoof_ignored',
          pitchNote: 'Ready for the Seaway locks!',
        },
        { cookie }
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.myVotes['sb-to-lake-america-seaway']).toBe('top_pick');
    const endorsement =
      data.tallies['sb-to-lake-america-seaway'].recentEndorsements[0];
    expect(endorsement.handle).toBe('maya-helm');
    expect(endorsement.displayName).toBe('Maya Vance');
    expect(endorsement.avatarColor).toBeTruthy();

    // Anonymous GET with spoofed key should NOT see Maya's vote
    const spoofGet = await votesGET(
      makeReq(
        'http://localhost:3000/api/voyages/votes?voterKey=client_spoof_ignored',
        'GET'
      )
    );
    const spoofData = await spoofGet.json();
    expect(spoofData.myVotes).toEqual({});

    // Authenticated GET sees Maya's vote
    const authGet = await votesGET(
      makeReq('http://localhost:3000/api/voyages/votes', 'GET', undefined, {
        cookie,
      })
    );
    const authData = await authGet.json();
    expect(authData.myVotes['sb-to-lake-america-seaway']).toBe('top_pick');
  });

  it('rejects unknown voyageId (404), forged crew: guest key (400), and __proto__ keys (400)', async () => {
    const unknownRes = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
        voyageId: 'atlantis-nonexistent',
        action: 'set',
        preferenceTier: 'would_join',
        voterKey: 'anon_ok_1234',
      })
    );
    expect(unknownRes.status).toBe(404);

    const forgedRes = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
        voyageId: 'sb-to-amalfi-2027',
        action: 'set',
        preferenceTier: 'top_pick',
        voterKey: 'crew:00000000-0000-0000-0000-000000000001',
      })
    );
    expect(forgedRes.status).toBe(400);

    const protoRes = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', undefined, {
        rawBody:
          '{"voyageId":"sb-to-amalfi-2027","action":"set","voterKey":"anon_ok_1234","__proto__":{"polluted":true}}',
      })
    );
    expect(protoRes.status).toBe(400);
  });

  it('accepts reference variants (variant-a1..c3) and custom saved scenarios, and aggregates leg signups', async () => {
    const { cookie } = await signupCrew('liam-sail', 'Liam Brooks', '10.91.0.8');

    // Vote on reference variant-a1
    const varRes = await votesPOST(
      makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
        voyageId: 'variant-a1',
        action: 'set',
        preferenceTier: 'would_join',
        voterKey: 'anon_variant_fan',
      })
    );
    expect(varRes.status).toBe(200);
    const varData = await varRes.json();
    expect(varData.tallies['variant-a1'].wouldJoinCount).toBe(1);

    // Save custom scenario and vote on it
    const scenRes = await scenariosPOST(
      makeReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        {
          title: 'Key West to Miami Quick Hop',
          slug: 'kw-miami-quick-hop',
          description: 'Warm weekend shakedown',
          originNodeId: 'key-west',
          destinationNodeId: 'miami',
          corridorRefs: [{ edgeId: 'key-west-to-miami', direction: 'forward' }],
          layovers: [],
          startDate: '2028-04-10',
          namingMode: 'dual',
        },
        { cookie }
      )
    );
    expect(scenRes.status).toBe(201);
    const scenData = await scenRes.json();
    const customId = scenData.scenario.id as string;

    const customVoteRes = await votesPOST(
      makeReq(
        'http://localhost:3000/api/voyages/votes',
        'POST',
        {
          voyageId: customId,
          action: 'set',
          preferenceTier: 'top_pick',
        },
        { cookie }
      )
    );
    expect(customVoteRes.status).toBe(200);

    // Register Liam on 2 legs of fl-to-toronto-seaway (partySize 2 + 1 = 3 berths, 1 distinct crew)
    const reg1 = await regsPUT(
      makeReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          voyageId: 'fl-to-toronto-seaway',
          corridorId: 'miami-to-halifax-offshore',
          legNumber: 1,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 2,
          note: 'Ready for Gulf Stream!',
        },
        { cookie }
      )
    );
    expect(reg1.status).toBe(200);

    const reg2 = await regsPUT(
      makeReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          voyageId: 'fl-to-toronto-seaway',
          legNumber: 2,
          status: 'maybe',
          participationRole: 'both',
          partySize: 1,
          note: 'Halifax stop too',
        },
        { cookie }
      )
    );
    expect(reg2.status).toBe(200);

    const summaryRes = await votesGET(
      makeReq('http://localhost:3000/api/voyages/votes', 'GET', undefined, {
        cookie,
      })
    );
    expect(summaryRes.status).toBe(200);
    const summary = await summaryRes.json();
    expect(summary.tallies[customId].topPickCount).toBe(1);
    expect(summary.tallies['fl-to-toronto-seaway'].legSignupCrewCount).toBe(1);
    expect(summary.tallies['fl-to-toronto-seaway'].legSignupBerths).toBe(3);
  });
});
