import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import {
  DELETE as regsDELETE,
  GET as regsGET,
  PATCH as regsPATCH,
  PUT as regsPUT,
} from '@/app/api/legs/registrations/route';
import { POST as logbookPOST } from '@/app/api/logbook/route';
import { POST as customPOST } from '@/app/api/passages/custom-anchorages/route';
import { POST as notesPOST } from '@/app/api/passages/notes/route';
import { POST as plansPOST } from '@/app/api/passages/plans/route';
import { PATCH as planPATCH } from '@/app/api/passages/plans/[id]/route';
import { GET as stateGET } from '@/app/api/passages/state/route';
import { POST as votesPOST } from '@/app/api/passages/votes/route';
import { GET as rosterGET } from '@/app/api/roster/route';
import {
  GET as scenariosGET,
  POST as scenariosPOST,
} from '@/app/api/voyages/scenarios/route';
import {
  DELETE as scenarioDELETE,
  GET as scenarioGET,
  PATCH as scenarioPATCH,
} from '@/app/api/voyages/scenarios/[id]/route';
import { LogbookSubmissionSchema } from '@/lib/logbook-schema';
import { resetFallbackPlannerStore } from '@/lib/planner-store';
import * as supabaseServer from '@/lib/supabase/server';

function makeJsonReq(
  url: string,
  method: string,
  body?: unknown,
  opts?: { cookie?: string; ip?: string; rawBody?: string }
): NextRequest {
  const headers: Record<string, string> = {
    'x-real-ip': opts?.ip || '10.44.0.1',
  };
  if (opts?.cookie) {
    headers.cookie = opts.cookie;
  }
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
  ip = '10.44.0.10'
): Promise<{ cookie: string; crewId: string }> {
  const res = await signupPOST(
    makeJsonReq(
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
  const payload = await res.json();
  return { cookie: match![0], crewId: payload.crew.id as string };
}

const VALID_MIAMI_TORONTO_PAYLOAD = {
  title: 'Miami to Toronto Seaway Custom',
  slug: 'miami-toronto-custom-2028',
  description: 'Custom summer delivery via Gulf Stream and 7 MLO locks.',
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'miami',
  destinationNodeId: 'toronto',
  corridorRefs: [
    { edgeId: 'miami-to-halifax-offshore', direction: 'forward' as const, anchorNightsAtDest: 4 },
    { edgeId: 'halifax-to-cabot-strait', direction: 'forward' as const, anchorNightsAtDest: 1 },
    { edgeId: 'cabot-to-tadoussac', direction: 'forward' as const, anchorNightsAtDest: 2 },
    { edgeId: 'tadoussac-to-quebec-city', direction: 'forward' as const, anchorNightsAtDest: 2 },
    { edgeId: 'quebec-city-to-montreal', direction: 'forward' as const, anchorNightsAtDest: 2 },
    { edgeId: 'montreal-to-kingston-seaway', direction: 'forward' as const, anchorNightsAtDest: 2 },
    { edgeId: 'kingston-to-toronto', direction: 'forward' as const, anchorNightsAtDest: 0 },
  ],
  layovers: [
    {
      nodeId: 'halifax',
      reason: 'spring-staging' as const,
      minStayDays: 7,
      targetResumeMonthIndex: 5,
      targetResumeDay: 15,
      recommendedHarbors: ['Halifax RNSYS', 'Lunenburg'],
      note: 'Wait for late-June Gulf of St. Lawrence clearing.',
    },
  ],
  startDate: '2028-05-18',
  namingMode: 'dual' as const,
};

describe('Multi-Voyage SQL Migration, Scenarios API & Cross-Voyage Isolation', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    if (globalThis.__surLaMerRateLimits) {
      globalThis.__surLaMerRateLimits.clear();
    }
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verifies 20261224000000_multi_voyage_modeling.sql is additive, idempotent, and preserves Option A votes & private RLS', () => {
    const sqlPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261224000000_multi_voyage_modeling.sql'
    );
    expect(fs.existsSync(sqlPath)).toBe(true);
    const sql = fs.readFileSync(sqlPath, 'utf8');

    // Zero destructive operations
    expect(sql).not.toMatch(/\bdrop\s+table\b/i);
    expect(sql).not.toMatch(/\bdrop\s+column\b/i);
    expect(sql).not.toMatch(/\btruncate\b/i);

    // Adds voyage_id & corridor_id idempotently to voyage-scoped tables
    for (const table of ['leg_registrations', 'passage_plans', 'custom_anchorages']) {
      expect(sql).toMatch(
        new RegExp(
          `alter table public\\.${table}[\\s\\S]*?add column if not exists voyage_id text not null default 'sb-to-amalfi-2027'`,
          'i'
        )
      );
      expect(sql).toMatch(
        new RegExp(
          `alter table public\\.${table}[\\s\\S]*?add column if not exists corridor_id text`,
          'i'
        )
      );
    }
    expect(sql).toMatch(
      /alter table public\.anchorage_notes[\s\S]*?add column if not exists voyage_id text not null default 'sb-to-amalfi-2027'/i
    );

    // Option A: anchorage_votes MUST NOT add voyage_id
    expect(sql).not.toMatch(
      /alter table public\.anchorage_votes[\s\S]*?add column[\s\S]*?voyage_id/i
    );
    expect(sql).toMatch(
      /alter table public\.anchorage_votes add constraint anchorage_votes_leg_number_check check \(leg_number >= 1\)/i
    );

    // Drops BOTH old and new unique constraints before adding composite unique key
    const dropOldIdx = sql.indexOf('drop constraint if exists leg_registrations_crew_id_leg_number_key');
    const dropNewIdx = sql.indexOf('drop constraint if exists leg_registrations_crew_voyage_leg_key');
    const addNewIdx = sql.indexOf(
      'add constraint leg_registrations_crew_voyage_leg_key unique (crew_id, voyage_id, leg_number)'
    );
    expect(dropOldIdx).toBeGreaterThan(-1);
    expect(dropNewIdx).toBeGreaterThan(dropOldIdx);
    expect(addNewIdx).toBeGreaterThan(dropNewIdx);

    // Every ADD CONSTRAINT <name> is preceded by DROP CONSTRAINT IF EXISTS <name>
    const addMatches = Array.from(sql.matchAll(/add constraint\s+([a-z0-9_]+)/gi));
    expect(addMatches.length).toBeGreaterThanOrEqual(8);
    for (const m of addMatches) {
      const constraintName = m[1];
      const dropPattern = new RegExp(`drop constraint if exists\\s+${constraintName}\\b`, 'i');
      const dropMatch = dropPattern.exec(sql);
      expect(dropMatch, `Missing idempotent drop for ${constraintName}`).not.toBeNull();
      expect(dropMatch!.index).toBeLessThan(m.index!);
    }

    // Raised caps
    expect(sql).toMatch(/custom_anchorages_milepost_nm_check check \(milepost_nm between 0 and 25000\)/i);
    expect(sql).toMatch(/voyage_dispatches_cumulative_nm_check check \(cumulative_nm between 0 and 50000\)/i);

    // 4 composite indexes
    expect(sql).toMatch(/create index if not exists idx_leg_registrations_voyage_leg/i);
    expect(sql).toMatch(/create index if not exists idx_passage_plans_voyage_leg/i);
    expect(sql).toMatch(/create index if not exists idx_custom_anchorages_voyage_leg/i);
    expect(sql).toMatch(/create index if not exists idx_anchorage_notes_voyage_leg/i);

    // voyage_scenarios table + SELECT-only RLS
    expect(sql).toMatch(/create table if not exists public\.voyage_scenarios/i);
    expect(sql).toMatch(/alter table public\.voyage_scenarios enable row level security/i);
    expect(sql).toMatch(/drop policy if exists "voyage_scenarios_public_read" on public\.voyage_scenarios/i);
    expect(sql).toMatch(/create policy "voyage_scenarios_public_read"/i);
    expect(sql).not.toMatch(/for (insert|update|delete|all) to (anon|authenticated)/i);
    expect(sql).not.toMatch(/create policy[\s\S]*?on public\.(crew_accounts|leg_registration_private_notes|rsvp_contacts)/i);
  });

  it('supports full scenario CRUD, alias-aware GET filtering (?dest=Lake America), RBAC, and zero PII exposure', async () => {
    const sarah = await signupCrew('sarah', 'Sarah Jenkins', '10.44.1.1');
    const tom = await signupCrew('tom', 'Tom Sailor', '10.44.1.2');
    const kevin = await signupCrew('kevin', 'Kevin Brown', '10.44.1.3');

    // Attach a private note to sarah to prove it NEVER leaks on scenario responses
    await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 1,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 1,
          note: 'Ready to sail',
          privateNote: 'SECRET-PHONE-555-0199',
        },
        { cookie: sarah.cookie }
      )
    );

    // Unauthenticated POST -> 401
    const unauthPost = await scenariosPOST(
      makeJsonReq('http://localhost:3000/api/voyages/scenarios', 'POST', VALID_MIAMI_TORONTO_PAYLOAD, {
        ip: '10.44.1.20',
      })
    );
    expect(unauthPost.status).toBe(401);

    // Non-skipper cannot create with isOfficial: true -> 403
    const nonSkipperOfficialPost = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        { ...VALID_MIAMI_TORONTO_PAYLOAD, isOfficial: true },
        { cookie: sarah.cookie, ip: '10.44.1.21' }
      )
    );
    expect(nonSkipperOfficialPost.status).toBe(403);

    // Valid crew POST -> 201
    const createRes = await scenariosPOST(
      makeJsonReq('http://localhost:3000/api/voyages/scenarios', 'POST', VALID_MIAMI_TORONTO_PAYLOAD, {
        cookie: sarah.cookie,
        ip: '10.44.1.22',
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = await createRes.json();
    expect(createdJson.success).toBe(true);
    expect(createdJson.scenario.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(createdJson.scenario.slug).toBe('miami-toronto-custom-2028');
    expect(createdJson.scenario.authorHandle).toBe('sarah');
    expect(createdJson.scenario.isOfficial).toBe(false);
    expect(createdJson.scenario.layovers).toHaveLength(1);
    const createdRaw = JSON.stringify(createdJson);
    expect(createdRaw).not.toContain('passwordHash');
    expect(createdRaw).not.toContain('password_hash');
    expect(createdRaw).not.toContain('SECRET-PHONE-555-0199');
    expect(createdRaw).not.toContain('privateNote');

    const scenarioId = createdJson.scenario.id as string;

    // GET list without filters returns all 9 curatedPresets + saved scenario
    const listAllRes = await scenariosGET(
      makeJsonReq('http://localhost:3000/api/voyages/scenarios', 'GET')
    );
    expect(listAllRes.status).toBe(200);
    const listAll = await listAllRes.json();
    expect(listAll.curatedPresets).toHaveLength(9);
    expect(listAll.scenarios).toHaveLength(1);
    expect(JSON.stringify(listAll)).not.toContain('SECRET-PHONE-555-0199');

    // Alias-aware filter ?dest=Lake America matches toronto presets & custom scenario
    const aliasFilterRes = await scenariosGET(
      makeJsonReq('http://localhost:3000/api/voyages/scenarios?dest=Lake%20America', 'GET')
    );
    expect(aliasFilterRes.status).toBe(200);
    const aliasFilter = await aliasFilterRes.json();
    expect(aliasFilter.curatedPresets.map((p: { id: string }) => p.id).sort()).toEqual([
      'fl-to-toronto-erie',
      'fl-to-toronto-seaway',
      'gibraltar-to-toronto-trades',
      'sb-to-lake-america-seaway',
    ]);
    expect(aliasFilter.scenarios).toHaveLength(1);

    // Filter ?origin=miami&dest=toronto
    const miamiTorontoRes = await scenariosGET(
      makeJsonReq('http://localhost:3000/api/voyages/scenarios?origin=miami&dest=toronto', 'GET')
    );
    const miamiToronto = await miamiTorontoRes.json();
    expect(miamiToronto.curatedPresets).toHaveLength(2);
    expect(miamiToronto.scenarios).toHaveLength(1);

    // GET single scenario by UUID -> 200
    const getSingleRes = await scenarioGET(
      makeJsonReq(`http://localhost:3000/api/voyages/scenarios/${scenarioId}`, 'GET'),
      { params: Promise.resolve({ id: scenarioId }) }
    );
    expect(getSingleRes.status).toBe(200);
    const singleJson = await getSingleRes.json();
    expect(singleJson.scenario.id).toBe(scenarioId);

    // Non-owner cannot PATCH -> 403
    const nonOwnerPatch = await scenarioPATCH(
      makeJsonReq(
        `http://localhost:3000/api/voyages/scenarios/${scenarioId}`,
        'PATCH',
        { title: 'Hijacked Title' },
        { cookie: tom.cookie, ip: '10.44.1.23' }
      ),
      { params: Promise.resolve({ id: scenarioId }) }
    );
    expect(nonOwnerPatch.status).toBe(403);

    // Owner cannot elevate isOfficial: true via PATCH -> 403
    const ownerOfficialPatch = await scenarioPATCH(
      makeJsonReq(
        `http://localhost:3000/api/voyages/scenarios/${scenarioId}`,
        'PATCH',
        { isOfficial: true },
        { cookie: sarah.cookie, ip: '10.44.1.24' }
      ),
      { params: Promise.resolve({ id: scenarioId }) }
    );
    expect(ownerOfficialPatch.status).toBe(403);

    // Owner can PATCH title & namingMode -> 200
    const ownerPatch = await scenarioPATCH(
      makeJsonReq(
        `http://localhost:3000/api/voyages/scenarios/${scenarioId}`,
        'PATCH',
        { title: 'Miami → Toronto Revised', namingMode: 'us-federal' },
        { cookie: sarah.cookie, ip: '10.44.1.25' }
      ),
      { params: Promise.resolve({ id: scenarioId }) }
    );
    expect(ownerPatch.status).toBe(200);
    const ownerPatchedJson = await ownerPatch.json();
    expect(ownerPatchedJson.scenario.title).toBe('Miami → Toronto Revised');
    expect(ownerPatchedJson.scenario.namingMode).toBe('us-federal');

    // Skipper CAN set isOfficial: true on PATCH and POST
    const skipperPatch = await scenarioPATCH(
      makeJsonReq(
        `http://localhost:3000/api/voyages/scenarios/${scenarioId}`,
        'PATCH',
        { isOfficial: true },
        { cookie: kevin.cookie, ip: '10.44.1.26' }
      ),
      { params: Promise.resolve({ id: scenarioId }) }
    );
    expect(skipperPatch.status).toBe(200);
    expect((await skipperPatch.json()).scenario.isOfficial).toBe(true);

    const skipperOfficialCreate = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        {
          ...VALID_MIAMI_TORONTO_PAYLOAD,
          slug: 'skipper-official-seaway',
          title: 'Skipper Official Seaway Plan',
          isOfficial: true,
        },
        { cookie: kevin.cookie, ip: '10.44.1.27' }
      )
    );
    expect(skipperOfficialCreate.status).toBe(201);
    expect((await skipperOfficialCreate.json()).scenario.isOfficial).toBe(true);

    // Non-owner cannot DELETE -> 403
    const nonOwnerDelete = await scenarioDELETE(
      makeJsonReq(`http://localhost:3000/api/voyages/scenarios/${scenarioId}`, 'DELETE', undefined, {
        cookie: tom.cookie,
        ip: '10.44.1.28',
      }),
      { params: Promise.resolve({ id: scenarioId }) }
    );
    expect(nonOwnerDelete.status).toBe(403);

    // Owner CAN DELETE -> 200 and subsequent GET -> 404
    const ownerDelete = await scenarioDELETE(
      makeJsonReq(`http://localhost:3000/api/voyages/scenarios/${scenarioId}`, 'DELETE', undefined, {
        cookie: sarah.cookie,
        ip: '10.44.1.29',
      }),
      { params: Promise.resolve({ id: scenarioId }) }
    );
    expect(ownerDelete.status).toBe(200);
    expect(await ownerDelete.json()).toMatchObject({
      success: true,
      deletedId: scenarioId,
    });

    const afterDelGet = await scenarioGET(
      makeJsonReq(`http://localhost:3000/api/voyages/scenarios/${scenarioId}`, 'GET'),
      { params: Promise.resolve({ id: scenarioId }) }
    );
    expect(afterDelGet.status).toBe(404);
  });

  it('enforces rate limits (429), UUID 400, reserved preset slug 409, prototype-key rejection 400, and Zod/corridor bounds', async () => {
    const sarah = await signupCrew('sarah', 'Sarah Jenkins', '10.44.2.1');

    // Invalid UUID -> 400 on GET, PATCH, DELETE
    expect(
      (
        await scenarioGET(
          makeJsonReq('http://localhost:3000/api/voyages/scenarios/not-a-uuid', 'GET'),
          { params: Promise.resolve({ id: 'not-a-uuid' }) }
        )
      ).status
    ).toBe(400);
    expect(
      (
        await scenarioPATCH(
          makeJsonReq(
            'http://localhost:3000/api/voyages/scenarios/not-a-uuid',
            'PATCH',
            { title: 'X' },
            { cookie: sarah.cookie, ip: '10.44.2.2' }
          ),
          { params: Promise.resolve({ id: 'not-a-uuid' }) }
        )
      ).status
    ).toBe(400);
    expect(
      (
        await scenarioDELETE(
          makeJsonReq('http://localhost:3000/api/voyages/scenarios/not-a-uuid', 'DELETE', undefined, {
            cookie: sarah.cookie,
            ip: '10.44.2.3',
          }),
          { params: Promise.resolve({ id: 'not-a-uuid' }) }
        )
      ).status
    ).toBe(400);

    // Prototype pollution keys -> 400 on POST
    for (const rawBody of [
      '{"__proto__":{"isAdmin":true},"title":"Bad","slug":"bad-proto","originNodeId":"miami","destinationNodeId":"toronto","corridorRefs":[],"startDate":"2028-05-18"}',
      '{"constructor":{"prototype":{"polluted":true}},"title":"Bad","slug":"bad-ctor","originNodeId":"miami","destinationNodeId":"toronto","corridorRefs":[],"startDate":"2028-05-18"}',
      '{"title":"Bad","slug":"bad-nested","originNodeId":"miami","destinationNodeId":"toronto","corridorRefs":[{"edgeId":"miami-to-halifax-offshore","direction":"forward","prototype":{}}],"startDate":"2028-05-18"}',
    ]) {
      const res = await scenariosPOST(
        makeJsonReq('http://localhost:3000/api/voyages/scenarios', 'POST', undefined, {
          cookie: sarah.cookie,
          ip: '10.44.2.4',
          rawBody,
        })
      );
      expect(res.status).toBe(400);
    }

    // Reserved curated preset slug collision -> 409
    const presetSlugCollision = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        { ...VALID_MIAMI_TORONTO_PAYLOAD, slug: 'fl-to-toronto-seaway' },
        { cookie: sarah.cookie, ip: '10.44.2.5' }
      )
    );
    expect(presetSlugCollision.status).toBe(409);

    // Invalid slug regex -> 400
    const badSlug = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        { ...VALID_MIAMI_TORONTO_PAYLOAD, slug: 'INVALID_SLUG!' },
        { cookie: sarah.cookie, ip: '10.44.2.6' }
      )
    );
    expect(badSlug.status).toBe(400);

    // Invalid calendar date (2027-02-31) -> 400
    const badDate = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        { ...VALID_MIAMI_TORONTO_PAYLOAD, slug: 'bad-date-route', startDate: '2027-02-31' },
        { cookie: sarah.cookie, ip: '10.44.2.7' }
      )
    );
    expect(badDate.status).toBe(400);

    // corridorRefs > 30 -> 400
    const tooManyCorridors = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        {
          ...VALID_MIAMI_TORONTO_PAYLOAD,
          slug: 'too-many-legs',
          corridorRefs: Array.from({ length: 31 }, () => ({
            edgeId: 'miami-to-halifax-offshore',
            direction: 'forward',
          })),
        },
        { cookie: sarah.cookie, ip: '10.44.2.8' }
      )
    );
    expect(tooManyCorridors.status).toBe(400);

    // layovers > 10 -> 400
    const tooManyLayovers = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        {
          ...VALID_MIAMI_TORONTO_PAYLOAD,
          slug: 'too-many-layovers',
          layovers: Array.from({ length: 11 }, () => ({
            nodeId: 'halifax',
            reason: 'spring-staging',
            minStayDays: 5,
            targetResumeMonthIndex: 5,
            recommendedHarbors: ['Halifax'],
            note: 'Wait',
          })),
        },
        { cookie: sarah.cookie, ip: '10.44.2.9' }
      )
    );
    expect(tooManyLayovers.status).toBe(400);

    // Disconnected corridor chain -> 400
    const disconnected = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        {
          ...VALID_MIAMI_TORONTO_PAYLOAD,
          slug: 'disconnected-chain',
          corridorRefs: [
            { edgeId: 'miami-to-halifax-offshore', direction: 'forward' },
            { edgeId: 'kingston-to-toronto', direction: 'forward' },
          ],
        },
        { cookie: sarah.cookie, ip: '10.44.2.10' }
      )
    );
    expect(disconnected.status).toBe(400);

    // Reversing non-reversible edge (bermuda-to-horta) -> 400
    const nonReversible = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        {
          ...VALID_MIAMI_TORONTO_PAYLOAD,
          slug: 'non-reversible-test',
          originNodeId: 'horta-azores',
          destinationNodeId: 'bermuda',
          corridorRefs: [{ edgeId: 'bermuda-to-horta', direction: 'reverse' }],
        },
        { cookie: sarah.cookie, ip: '10.44.2.11' }
      )
    );
    expect(nonReversible.status).toBe(400);

    // Rate limit exhaustion -> 429 on 16th request from same IP
    const rlIp = '10.44.2.99';
    for (let i = 0; i < 15; i += 1) {
      const r = await scenariosPOST(
        makeJsonReq('http://localhost:3000/api/voyages/scenarios', 'POST', { title: 'x' }, {
          cookie: sarah.cookie,
          ip: rlIp,
        })
      );
      expect(r.status).toBe(400);
    }
    const rateLimited = await scenariosPOST(
      makeJsonReq('http://localhost:3000/api/voyages/scenarios', 'POST', VALID_MIAMI_TORONTO_PAYLOAD, {
        cookie: sarah.cookie,
        ip: rlIp,
      })
    );
    expect(rateLimited.status).toBe(429);
  });

  it('isolates Official Boat Plans, passages state, custom anchorages, Option A votes, registrations, and roster across voyages', async () => {
    const kevin = await signupCrew('kevin', 'Kevin Brown', '10.44.3.1');
    const maya = await signupCrew('maya', 'Maya Lin', '10.44.3.2');

    // 1. Official Plan isolation: Pin Flagship Leg 1 Official Plan, then pin Toronto Leg 1 Official Plan via POST and PATCH
    const flagshipPlanRes = await plansPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/plans',
        'POST',
        {
          legNumber: 1,
          title: 'Flagship Official Baja',
          startStopId: 'santa-barbara-harbor',
          endStopId: 'medano-bay-cabo',
          selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
          monthIndex: 10,
          isOfficial: true,
        },
        { cookie: kevin.cookie }
      )
    );
    expect(flagshipPlanRes.status).toBe(201);
    const flagshipPlanId = (await flagshipPlanRes.json()).plan.id as string;

    const torontoPlanRes = await plansPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/plans',
        'POST',
        {
          voyageId: 'fl-to-toronto-seaway',
          corridorId: 'miami-to-halifax-offshore',
          legNumber: 1,
          title: 'Toronto Seaway Leg 1 Official',
          startStopId: 'miami',
          endStopId: 'halifax',
          selectedStopIds: ['miami', 'halifax'],
          monthIndex: 4,
          isOfficial: true,
        },
        { cookie: kevin.cookie }
      )
    );
    expect(torontoPlanRes.status).toBe(201);

    const torontoAltRes = await plansPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/plans',
        'POST',
        {
          voyageId: 'fl-to-toronto-seaway',
          legNumber: 1,
          title: 'Toronto Seaway Leg 1 Alt',
          startStopId: 'miami',
          endStopId: 'halifax',
          selectedStopIds: ['miami', 'halifax'],
          monthIndex: 5,
          isOfficial: false,
        },
        { cookie: kevin.cookie }
      )
    );
    const torontoAltId = (await torontoAltRes.json()).plan.id as string;

    // Promote Toronto Alt via PATCH -> unpins Toronto Leg 1 Official, NEVER Flagship Leg 1 Official
    const promoteTorontoAlt = await planPATCH(
      makeJsonReq(
        `http://localhost:3000/api/passages/plans/${torontoAltId}`,
        'PATCH',
        { isOfficial: true },
        { cookie: kevin.cookie }
      ),
      { params: Promise.resolve({ id: torontoAltId }) }
    );
    expect(promoteTorontoAlt.status).toBe(200);

    // 2. Flagship Leg 1 note, custom anchorage, and catalog vote must NOT leak into fl-to-toronto-seaway Leg 1
    await notesPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/notes',
        'POST',
        {
          anchorageId: 'santa-barbara-harbor',
          legNumber: 1,
          body: 'Flagship Stearns Wharf departure briefing.',
        },
        { cookie: maya.cookie }
      )
    );
    await votesPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        { anchorageId: 'santa-barbara-harbor', legNumber: 1 },
        { cookie: maya.cookie }
      )
    );
    const customHighMilepost = await customPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/custom-anchorages',
        'POST',
        {
          voyageId: 'sb-to-lake-america-seaway',
          corridorId: 'kingston-to-toronto',
          legNumber: 13,
          name: 'Toronto Islands West Cove',
          lat: 43.62,
          lon: -79.39,
          milepostNM: 12500,
        },
        { cookie: maya.cookie }
      )
    );
    expect(customHighMilepost.status).toBe(201);

    // Verify Flagship Leg 1 still has its Official Plan intact
    const flagshipState = await (
      await stateGET(makeJsonReq('http://localhost:3000/api/passages/state?leg=1', 'GET'))
    ).json();
    expect(flagshipState.state.plans).toHaveLength(1);
    expect(flagshipState.state.plans[0].id).toBe(flagshipPlanId);
    expect(flagshipState.state.plans[0].isOfficial).toBe(true);
    expect(flagshipState.state.notesByAnchorage['santa-barbara-harbor']).toHaveLength(1);
    expect(flagshipState.state.votesByAnchorage['santa-barbara-harbor'].count).toBe(1);

    // Verify fl-to-toronto-seaway Leg 1 sees ONLY Toronto plans and ZERO Santa Barbara notes/votes
    const torontoState = await (
      await stateGET(
        makeJsonReq(
          'http://localhost:3000/api/passages/state?voyageId=fl-to-toronto-seaway&leg=1',
          'GET'
        )
      )
    ).json();
    expect(torontoState.state.plans).toHaveLength(2);
    expect(torontoState.state.plans[0].id).toBe(torontoAltId);
    expect(torontoState.state.plans[0].isOfficial).toBe(true);
    expect(torontoState.state.plans[1].isOfficial).toBe(false);
    expect(torontoState.state.notesByAnchorage['santa-barbara-harbor']).toBeUndefined();
    expect(torontoState.state.votesByAnchorage['santa-barbara-harbor']).toBeUndefined();

    // 3. Voyage-aware leg bounds
    expect(
      (
        await stateGET(
          makeJsonReq(
            'http://localhost:3000/api/passages/state?voyageId=sb-to-lake-america-seaway&leg=13',
            'GET'
          )
        )
      ).status
    ).toBe(200);
    expect(
      (
        await stateGET(
          makeJsonReq(
            'http://localhost:3000/api/passages/state?voyageId=sb-to-lake-america-seaway&leg=14',
            'GET'
          )
        )
      ).status
    ).toBe(400);
    expect(
      (
        await stateGET(
          makeJsonReq(
            'http://localhost:3000/api/passages/state?voyageId=fl-to-toronto-erie&leg=5',
            'GET'
          )
        )
      ).status
    ).toBe(400);

    // 4. Option A physical-place global votes: voting same physical anchorage across voyages toggles (1 -> 0)
    const vote1 = await (
      await votesPOST(
        makeJsonReq(
          'http://localhost:3000/api/passages/votes',
          'POST',
          { voyageId: 'sb-to-amalfi-2027', anchorageId: 'bermuda', legNumber: 7 },
          { cookie: maya.cookie }
        )
      )
    ).json();
    expect(vote1).toMatchObject({ success: true, voted: true, count: 1 });

    const vote2 = await (
      await votesPOST(
        makeJsonReq(
          'http://localhost:3000/api/passages/votes',
          'POST',
          { voyageId: 'gibraltar-to-toronto-trades', anchorageId: 'bermuda', legNumber: 5 },
          { cookie: maya.cookie }
        )
      )
    ).json();
    expect(vote2).toMatchObject({ success: true, voted: false, count: 0 });

    // 5. Cross-voyage leg registrations & GET /api/roster isolation
    const torontoReg = await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          voyageId: 'fl-to-toronto-seaway',
          corridorId: 'miami-to-halifax-offshore',
          legNumber: 1,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 2,
          note: 'Joining Miami to Halifax!',
        },
        { cookie: maya.cookie }
      )
    );
    expect(torontoReg.status).toBe(200);

    // Default flagship GET /api/roster (0-arg) MUST NOT include Maya's Toronto Leg 1 sign-up
    const flagshipRoster = await (await rosterGET()).json();
    expect(
      flagshipRoster.entries.find((e: { display_name: string }) => e.display_name === 'Maya Lin')
    ).toBeUndefined();

    // Scoped GET /api/roster?voyageId=fl-to-toronto-seaway includes Maya with exact 9 keys
    const torontoRoster = await (
      await rosterGET(
        makeJsonReq('http://localhost:3000/api/roster?voyageId=fl-to-toronto-seaway', 'GET')
      )
    ).json();
    expect(torontoRoster.entries).toHaveLength(1);
    expect(torontoRoster.entries[0].display_name).toBe('Maya Lin');
    expect(torontoRoster.entries[0].port_slugs).toEqual(['halifax']);
    expect(Object.keys(torontoRoster.entries[0]).sort()).toEqual([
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

    // Multi-voyage leg registration coexistence & independent PATCH/DELETE
    await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          legNumber: 1,
          status: 'in',
          participationRole: 'both',
          partySize: 1,
          note: 'Flagship Baja leg!',
        },
        { cookie: maya.cookie }
      )
    );
    const confirmToronto = await regsPATCH(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PATCH',
        {
          voyageId: 'fl-to-toronto-seaway',
          crewId: maya.crewId,
          legNumber: 1,
          status: 'confirmed',
        },
        { cookie: kevin.cookie }
      )
    );
    expect(confirmToronto.status).toBe(200);

    // Flagship Leg 1 stays 'in' while Toronto Leg 1 is 'confirmed'
    const flagshipRegs = await (
      await regsGET(makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'GET'))
    ).json();
    expect(flagshipRegs.registrations[0].status).toBe('in');

    // Deleting Toronto Leg 1 leaves Flagship Leg 1 untouched
    const delToronto = await regsDELETE(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations?voyageId=fl-to-toronto-seaway&leg=1',
        'DELETE',
        undefined,
        { cookie: maya.cookie }
      )
    );
    expect(delToronto.status).toBe(200);
    const flagshipAfterDel = await (
      await regsGET(makeJsonReq('http://localhost:3000/api/legs/registrations?leg=1', 'GET'))
    ).json();
    expect(flagshipAfterDel.registrations).toHaveLength(1);
  });

  it('verifies Supabase upsert onConflict crew_id,voyage_id,leg_number and PATCH plans/[id] voyage_id unpin scoping', async () => {
    const kevin = await signupCrew('kevin', 'Kevin Brown', '10.44.4.1');
    const upsertCalls: Array<{ payload: Record<string, unknown>; opts: Record<string, unknown> }> = [];
    const unpinEqCalls: Array<[string, unknown]> = [];
    const planUuid = '22222222-2222-4222-8222-222222222222';

    const fakeSupabase = {
      from: (table: string) => {
        if (table === 'crew_accounts') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: kevin.crewId,
                    handle: 'kevin',
                    display_name: 'Kevin Brown',
                    is_skipper: true,
                    avatar_color: '#1B576E',
                    created_at: new Date().toISOString(),
                  },
                  error: null,
                }),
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
        if (table === 'leg_registrations') {
          return {
            upsert: (payload: Record<string, unknown>, opts: Record<string, unknown>) => {
              upsertCalls.push({ payload, opts });
              return {
                select: () => ({
                  single: async () => ({
                    data: {
                      id: '44444444-4444-4444-8444-444444444444',
                      crew_id: kevin.crewId,
                      leg_number: payload.leg_number,
                      status: payload.status,
                      participation_role: payload.participation_role,
                      party_size: payload.party_size,
                      note: payload.note,
                      updated_at: new Date().toISOString(),
                    },
                    error: null,
                  }),
                }),
              };
            },
          };
        }
        if (table === 'passage_plans') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: planUuid,
                    leg_number: 1,
                    crew_id: kevin.crewId,
                    voyage_id: 'fl-to-toronto-seaway',
                  },
                  error: null,
                }),
              }),
            }),
            update: (vals: Record<string, unknown>) => {
              if (vals.is_official === false) {
                const chain = {
                  eq: (col: string, val: unknown) => {
                    unpinEqCalls.push([col, val]);
                    return chain;
                  },
                  neq: () => chain,
                };
                return chain;
              }
              return {
                eq: () => ({
                  select: () => ({
                    single: async () => ({
                      data: {
                        id: planUuid,
                        leg_number: 1,
                        crew_id: kevin.crewId,
                        title: 'Toronto Official',
                        description: '',
                        start_stop_id: 'miami',
                        end_stop_id: 'halifax',
                        selected_stop_ids: ['miami', 'halifax'],
                        nights_by_stop: {},
                        month_index: 4,
                        is_official: true,
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                      },
                      error: null,
                    }),
                  }),
                }),
              };
            },
          };
        }
        return {};
      },
    };

    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
      fakeSupabase as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>
    );

    const putRes = await regsPUT(
      makeJsonReq(
        'http://localhost:3000/api/legs/registrations',
        'PUT',
        {
          voyageId: 'fl-to-toronto-seaway',
          corridorId: 'miami-to-halifax-offshore',
          legNumber: 1,
          status: 'confirmed',
          participationRole: 'sail_crew',
          partySize: 2,
          note: 'Live Supabase upsert check',
        },
        { cookie: kevin.cookie }
      )
    );
    expect(putRes.status).toBe(200);
    expect(upsertCalls).toHaveLength(1);
    expect(upsertCalls[0].opts).toEqual({
      onConflict: 'crew_id,voyage_id,leg_number',
    });
    expect(upsertCalls[0].payload.voyage_id).toBe('fl-to-toronto-seaway');

    const patchRes = await planPATCH(
      makeJsonReq(
        `http://localhost:3000/api/passages/plans/${planUuid}`,
        'PATCH',
        { isOfficial: true },
        { cookie: kevin.cookie }
      ),
      { params: Promise.resolve({ id: planUuid }) }
    );
    expect(patchRes.status).toBe(200);
    expect(unpinEqCalls).toContainEqual(['voyage_id', 'fl-to-toronto-seaway']);
    expect(unpinEqCalls).toContainEqual(['leg_number', 1]);
  });

  it('accepts cumulativeNM up to 50000 and registered NavNode portSlugs in Logbook schema & POST /api/logbook', async () => {
    const validToronto = LogbookSubmissionSchema.safeParse({
      title: 'Entering Lake Ontario / Lake America After 7 Seaway Locks',
      author: 'Kevin Brown',
      category: 'passage-log',
      locationLabel: 'Toronto Harbour • Marina Quay West',
      formattedCoords: '43°38.2′N, 79°23.5′W',
      cumulativeNM: 48500,
      windTelemetry: 'SW 12 kts',
      seaState: '1 ft lake chop',
      barometerHpa: 1017,
      summary: 'Cleared St. Lawrence Seaway MLO locks and tied up along Toronto waterfront.',
      body: 'Smooth motoring through Kingston and Lake Ontario with light southwest breeze and crystal clear freshwater visibility all the way into Marina Quay West.',
      portSlug: 'toronto',
    });
    expect(validToronto.success).toBe(true);

    const overCap = LogbookSubmissionSchema.safeParse({
      title: 'Over Cap Test Entry',
      author: 'Kevin Brown',
      category: 'passage-log',
      locationLabel: 'Mid-Ocean',
      formattedCoords: '43°38.2′N, 79°23.5′W',
      cumulativeNM: 50001,
      windTelemetry: 'SW 12 kts',
      seaState: '2 ft chop',
      barometerHpa: 1015,
      summary: 'Testing upper nautical mile ceiling enforcement in schema.',
      body: 'This dispatch exceeds the 50,000 nautical mile cap and should be rejected by schema validation.',
      portSlug: 'toronto',
    });
    expect(overCap.success).toBe(false);

    const invalidPort = LogbookSubmissionSchema.safeParse({
      title: 'Invalid Port Slug Test',
      author: 'Kevin Brown',
      category: 'passage-log',
      locationLabel: 'Nowhere',
      formattedCoords: '43°38.2′N, 79°23.5′W',
      cumulativeNM: 1000,
      windTelemetry: 'SW 12 kts',
      seaState: '2 ft chop',
      barometerHpa: 1015,
      summary: 'Testing unregistered port slug rejection in schema.',
      body: 'This dispatch uses an unregistered portSlug and must be rejected by LogbookSubmissionSchema.',
      portSlug: 'unregistered-ghost-harbor',
    });
    expect(invalidPort.success).toBe(false);

    const postRes = await logbookPOST(
      makeJsonReq(
        'http://localhost:3000/api/logbook',
        'POST',
        {
          title: 'St. Lawrence Seaway Arrival at Toronto Waterfront',
          author: 'Kevin Brown',
          category: 'harbor-dispatch',
          locationLabel: 'Toronto Harbour • Lake Ontario (Lake America)',
          formattedCoords: '43°38.2′N, 79°23.5′W',
          cumulativeNM: 16432,
          windTelemetry: 'WSW 10 kts',
          seaState: '1 ft harbor ripple',
          barometerHpa: 1018,
          summary: 'Arrived in Toronto after transiting all seven MLO Seaway locks mast-up.',
          body: 'Cleared CBSA reporting via TRC 1-888-226-7277 and settled into Toronto harbor after an unforgettable run from Miami via Halifax and Montreal.',
          portSlug: 'toronto',
        },
        { ip: '10.44.5.1' }
      )
    );
    expect(postRes.status).toBe(201);
    const created = await postRes.json();
    expect(created.dispatch.portSlug).toBe('toronto');
    expect(created.dispatch.cumulativeNM).toBe(16432);
  });

  it('enforces corridor-resolved physical-anchorage scoping and custom-pin vote isolation in both fallback and mocked live Supabase modes', async () => {
    const maya = await signupCrew('maya', 'Maya Lin', '10.44.6.1');

    // --- PART A: Offline fallback mode ---
    // 1. Flagship Leg 1 custom pin + votes on santa-barbara, cabo-san-lucas, santa-barbara-harbor, and Flagship custom pin
    const flagshipPinRes = await customPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/custom-anchorages',
        'POST',
        {
          legNumber: 1,
          name: 'Flagship Baja Secret Cove',
          lat: 26.5,
          lon: -113.2,
          milepostNM: 410,
        },
        { cookie: maya.cookie }
      )
    );
    expect(flagshipPinRes.status).toBe(201);
    const flagshipPinId = (await flagshipPinRes.json()).anchorage.id as string;

    for (const anchorageId of [
      'santa-barbara',
      'cabo-san-lucas',
      'santa-barbara-harbor',
      flagshipPinId,
    ]) {
      const vr = await votesPOST(
        makeJsonReq(
          'http://localhost:3000/api/passages/votes',
          'POST',
          { anchorageId, legNumber: 1 },
          { cookie: maya.cookie }
        )
      );
      expect(vr.status).toBe(200);
    }

    // 2. Non-flagship (fl-to-toronto-seaway) Leg 1 custom pin + vote on pin and 'halifax'
    const torontoPinRes = await customPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/custom-anchorages',
        'POST',
        {
          voyageId: 'fl-to-toronto-seaway',
          corridorId: 'miami-to-halifax-offshore',
          legNumber: 1,
          name: 'Halifax Approach Pin',
          lat: 44.6,
          lon: -63.5,
          milepostNM: 1200,
        },
        { cookie: maya.cookie }
      )
    );
    expect(torontoPinRes.status).toBe(201);
    const torontoPinId = (await torontoPinRes.json()).anchorage.id as string;

    for (const anchorageId of [torontoPinId, 'halifax']) {
      const vr = await votesPOST(
        makeJsonReq(
          'http://localhost:3000/api/passages/votes',
          'POST',
          { voyageId: 'fl-to-toronto-seaway', anchorageId, legNumber: 1 },
          { cookie: maya.cookie }
        )
      );
      expect(vr.status).toBe(200);
    }

    // 3. Option A cross-leg shared physical anchorage: vote on 'miami' on sb-to-lake-america-seaway Leg 6
    const miamiVoteRes = await votesPOST(
      makeJsonReq(
        'http://localhost:3000/api/passages/votes',
        'POST',
        {
          voyageId: 'sb-to-lake-america-seaway',
          anchorageId: 'miami',
          legNumber: 6,
        },
        { cookie: maya.cookie }
      )
    );
    expect(miamiVoteRes.status).toBe(200);

    // Probe 2A (fallback): Flagship L1 votes MUST NOT leak into fl-to-toronto-seaway L1,
    // while own pin + 'halifax' + Option A cross-leg 'miami' (Probe 2E) MUST be visible
    const torontoL1Fallback = await (
      await stateGET(
        makeJsonReq(
          'http://localhost:3000/api/passages/state?voyageId=fl-to-toronto-seaway&leg=1',
          'GET',
          undefined,
          { cookie: maya.cookie }
        )
      )
    ).json();
    expect(torontoL1Fallback.state.votesByAnchorage['santa-barbara']).toBeUndefined();
    expect(torontoL1Fallback.state.votesByAnchorage['cabo-san-lucas']).toBeUndefined();
    expect(torontoL1Fallback.state.votesByAnchorage['santa-barbara-harbor']).toBeUndefined();
    expect(torontoL1Fallback.state.votesByAnchorage[flagshipPinId]).toBeUndefined();
    expect(torontoL1Fallback.state.votesByAnchorage[torontoPinId]).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(torontoL1Fallback.state.votesByAnchorage['halifax']).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(torontoL1Fallback.state.votesByAnchorage['miami']).toMatchObject({
      count: 1,
      votedByMe: true,
    });

    // Probe 2C (fallback): Non-flagship L1 custom pin & 'halifax' votes MUST NOT leak into Flagship L1
    const flagshipL1Fallback = await (
      await stateGET(
        makeJsonReq('http://localhost:3000/api/passages/state?leg=1', 'GET', undefined, {
          cookie: maya.cookie,
        })
      )
    ).json();
    expect(flagshipL1Fallback.state.votesByAnchorage[torontoPinId]).toBeUndefined();
    expect(flagshipL1Fallback.state.votesByAnchorage['halifax']).toBeUndefined();
    expect(flagshipL1Fallback.state.votesByAnchorage[flagshipPinId]).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(flagshipL1Fallback.state.votesByAnchorage['santa-barbara-harbor']).toMatchObject({
      count: 1,
      votedByMe: true,
    });

    // Probe 2D / Combo 13 (fallback): sb-to-lake-america-seaway L1 (sb-to-cabo, legacyLegNumber: 1)
    // preserves Option A shared vote on 'santa-barbara-harbor' & 'santa-barbara', while isolating foreign custom pins
    const lakeAmericaL1Fallback = await (
      await stateGET(
        makeJsonReq(
          'http://localhost:3000/api/passages/state?voyageId=sb-to-lake-america-seaway&leg=1',
          'GET',
          undefined,
          { cookie: maya.cookie }
        )
      )
    ).json();
    expect(lakeAmericaL1Fallback.state.votesByAnchorage['santa-barbara-harbor']).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(lakeAmericaL1Fallback.state.votesByAnchorage['santa-barbara']).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(lakeAmericaL1Fallback.state.votesByAnchorage[flagshipPinId]).toBeUndefined();
    expect(lakeAmericaL1Fallback.state.votesByAnchorage[torontoPinId]).toBeUndefined();

    // --- PART B: Mocked live Supabase mode (stateful relational query emulator) ---
    const nowIso = new Date().toISOString();
    const dbFlagshipPinId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const dbTorontoPinId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    const dbTables: Record<string, Array<Record<string, unknown>>> = {
      crew_accounts: [
        {
          id: maya.crewId,
          handle: 'maya',
          display_name: 'Maya Lin',
          is_skipper: false,
          avatar_color: '#1B576E',
          created_at: nowIso,
        },
      ],
      passage_plans: [],
      custom_anchorages: [
        {
          id: dbFlagshipPinId,
          voyage_id: 'sb-to-amalfi-2027',
          leg_number: 1,
          crew_id: maya.crewId,
          name: 'Flagship Live Pin',
          lat: 26.5,
          lon: -113.2,
          milepost_nm: 410,
          depth_ft: 20,
          shelter_note: null,
          vibe_note: null,
          created_at: nowIso,
        },
        {
          id: dbTorontoPinId,
          voyage_id: 'fl-to-toronto-seaway',
          leg_number: 1,
          crew_id: maya.crewId,
          name: 'Toronto Live Pin',
          lat: 44.6,
          lon: -63.5,
          milepost_nm: 1200,
          depth_ft: 25,
          shelter_note: null,
          vibe_note: null,
          created_at: nowIso,
        },
      ],
      anchorage_votes: [
        { anchorage_id: 'santa-barbara', leg_number: 1, crew_id: maya.crewId, created_at: nowIso },
        { anchorage_id: 'cabo-san-lucas', leg_number: 1, crew_id: maya.crewId, created_at: nowIso },
        {
          anchorage_id: 'santa-barbara-harbor',
          leg_number: 1,
          crew_id: maya.crewId,
          created_at: nowIso,
        },
        { anchorage_id: dbFlagshipPinId, leg_number: 1, crew_id: maya.crewId, created_at: nowIso },
        { anchorage_id: dbTorontoPinId, leg_number: 1, crew_id: maya.crewId, created_at: nowIso },
        { anchorage_id: 'halifax', leg_number: 1, crew_id: maya.crewId, created_at: nowIso },
        { anchorage_id: 'miami', leg_number: 6, crew_id: maya.crewId, created_at: nowIso },
      ],
      anchorage_notes: [],
    };

    const makeStatefulQuery = (rows: Array<Record<string, unknown>>) => {
      let filtered = [...rows];
      const builder = {
        eq(col: string, val: unknown) {
          filtered = filtered.filter((r) => r[col] === val);
          return builder;
        },
        in(col: string, vals: unknown[]) {
          const set = new Set(vals);
          filtered = filtered.filter((r) => set.has(r[col]));
          return builder;
        },
        order() {
          return builder;
        },
        maybeSingle: async () => ({ data: filtered[0] ?? null, error: null }),
        then(
          resolve: (val: { data: Array<Record<string, unknown>>; error: null }) => unknown,
          reject?: (err: unknown) => unknown
        ) {
          return Promise.resolve({ data: filtered, error: null }).then(resolve, reject);
        },
      };
      return builder;
    };

    const statefulSupabase = {
      from: (table: string) => ({
        select: () => makeStatefulQuery(dbTables[table] || []),
      }),
    };

    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
      statefulSupabase as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>
    );

    // Probe 2B & 2E (mocked live Supabase): fl-to-toronto-seaway L1 isolates Flagship ports/catalog/custom pin,
    // keeps own pin + 'halifax' + cross-leg 'miami'
    const torontoL1Live = await (
      await stateGET(
        makeJsonReq(
          'http://localhost:3000/api/passages/state?voyageId=fl-to-toronto-seaway&leg=1',
          'GET',
          undefined,
          { cookie: maya.cookie }
        )
      )
    ).json();
    expect(torontoL1Live.fallback).toBe(false);
    expect(torontoL1Live.state.votesByAnchorage['santa-barbara']).toBeUndefined();
    expect(torontoL1Live.state.votesByAnchorage['cabo-san-lucas']).toBeUndefined();
    expect(torontoL1Live.state.votesByAnchorage['santa-barbara-harbor']).toBeUndefined();
    expect(torontoL1Live.state.votesByAnchorage[dbFlagshipPinId]).toBeUndefined();
    expect(torontoL1Live.state.votesByAnchorage[dbTorontoPinId]).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(torontoL1Live.state.votesByAnchorage['halifax']).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(torontoL1Live.state.votesByAnchorage['miami']).toMatchObject({
      count: 1,
      votedByMe: true,
    });

    // Probe 2C (mocked live Supabase): Flagship L1 isolates non-flagship custom pin & 'halifax'
    const flagshipL1Live = await (
      await stateGET(
        makeJsonReq('http://localhost:3000/api/passages/state?leg=1', 'GET', undefined, {
          cookie: maya.cookie,
        })
      )
    ).json();
    expect(flagshipL1Live.fallback).toBe(false);
    expect(flagshipL1Live.state.votesByAnchorage[dbTorontoPinId]).toBeUndefined();
    expect(flagshipL1Live.state.votesByAnchorage['halifax']).toBeUndefined();
    expect(flagshipL1Live.state.votesByAnchorage[dbFlagshipPinId]).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(flagshipL1Live.state.votesByAnchorage['santa-barbara-harbor']).toMatchObject({
      count: 1,
      votedByMe: true,
    });

    // Probe 2D / Combo 13 (mocked live Supabase): sb-to-lake-america-seaway L1 keeps 'santa-barbara-harbor'
    const lakeAmericaL1Live = await (
      await stateGET(
        makeJsonReq(
          'http://localhost:3000/api/passages/state?voyageId=sb-to-lake-america-seaway&leg=1',
          'GET',
          undefined,
          { cookie: maya.cookie }
        )
      )
    ).json();
    expect(lakeAmericaL1Live.fallback).toBe(false);
    expect(lakeAmericaL1Live.state.votesByAnchorage['santa-barbara-harbor']).toMatchObject({
      count: 1,
      votedByMe: true,
    });
    expect(lakeAmericaL1Live.state.votesByAnchorage[dbFlagshipPinId]).toBeUndefined();
    expect(lakeAmericaL1Live.state.votesByAnchorage[dbTorontoPinId]).toBeUndefined();
  });

  it('rejects invalid/prototype-key voyageId with 400 on GET /api/roster and falls back on non-flagship DB regError', async () => {
    for (const badId of ['__proto__', 'constructor', 'prototype', '../etc/passwd']) {
      const res = await rosterGET(
        makeJsonReq(
          `http://localhost:3000/api/roster?voyageId=${encodeURIComponent(badId)}`,
          'GET'
        )
      );
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
    }

    // Non-flagship Supabase regError falls back cleanly instead of returning fallback: false
    const failingRegSupabase = {
      from: (table: string) => {
        if (table === 'leg_registrations') {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: null,
                  error: { message: 'db connection lost' },
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            order: async () => ({ data: [], error: null }),
          }),
        };
      },
    };
    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
      failingRegSupabase as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>
    );

    const errRes = await rosterGET(
      makeJsonReq('http://localhost:3000/api/roster?voyageId=fl-to-toronto-seaway', 'GET')
    );
    expect(errRes.status).toBe(200);
    const errJson = await errRes.json();
    expect(errJson.fallback).toBe(true);
  });

  it('round-trips selectedAnchorageIds and intermediateNightsByStop across POST/GET/PATCH and strips/rejects prototype keys', async () => {
    const skipper = await signupCrew('kevinp2', 'Kevin P2', '10.44.9.1');

    const payloadWithStops = {
      ...VALID_MIAMI_TORONTO_PAYLOAD,
      slug: 'miami-toronto-stops-roundtrip',
      corridorRefs: VALID_MIAMI_TORONTO_PAYLOAD.corridorRefs.map((ref, idx) =>
        idx === 0
          ? {
              ...ref,
              selectedAnchorageIds: ['dossier-halifax-nw-arm', 'fuel-miami-halifax-1'],
              intermediateNightsByStop: {
                'dossier-halifax-nw-arm': 3,
                'fuel-miami-halifax-1': 0,
              },
            }
          : ref
      ),
    };

    const postRes = await scenariosPOST(
      makeJsonReq(
        'http://localhost:3000/api/voyages/scenarios',
        'POST',
        payloadWithStops,
        { cookie: skipper.cookie, ip: '10.44.9.2' }
      )
    );
    expect(postRes.status).toBe(201);
    const created = (await postRes.json()).scenario;
    expect(created.corridorRefs[0].selectedAnchorageIds).toEqual([
      'dossier-halifax-nw-arm',
      'fuel-miami-halifax-1',
    ]);
    expect(created.corridorRefs[0].intermediateNightsByStop).toEqual({
      'dossier-halifax-nw-arm': 3,
      'fuel-miami-halifax-1': 0,
    });

    // Mutate returned arrays/records locally to confirm fallback store deep-cloning prevents aliasing
    created.corridorRefs[0].selectedAnchorageIds.push('mutated-leak');
    created.corridorRefs[0].intermediateNightsByStop['dossier-halifax-nw-arm'] = 29;

    const getRes = await scenarioGET(
      makeJsonReq(`http://localhost:3000/api/voyages/scenarios/${created.id}`, 'GET'),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(getRes.status).toBe(200);
    const fetched = (await getRes.json()).scenario;
    expect(fetched.corridorRefs[0].selectedAnchorageIds).toEqual([
      'dossier-halifax-nw-arm',
      'fuel-miami-halifax-1',
    ]);
    expect(fetched.corridorRefs[0].intermediateNightsByStop).toEqual({
      'dossier-halifax-nw-arm': 3,
      'fuel-miami-halifax-1': 0,
    });

    // PATCH updates intermediateNightsByStop cleanly
    const patchRes = await scenarioPATCH(
      makeJsonReq(
        `http://localhost:3000/api/voyages/scenarios/${created.id}`,
        'PATCH',
        {
          corridorRefs: VALID_MIAMI_TORONTO_PAYLOAD.corridorRefs.map((ref, idx) =>
            idx === 0
              ? {
                  ...ref,
                  selectedAnchorageIds: ['dossier-halifax-nw-arm'],
                  intermediateNightsByStop: { 'dossier-halifax-nw-arm': 5 },
                }
              : ref
          ),
        },
        { cookie: skipper.cookie, ip: '10.44.9.3' }
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()).scenario;
    expect(patched.corridorRefs[0].intermediateNightsByStop).toEqual({
      'dossier-halifax-nw-arm': 5,
    });

    // Prototype key inside intermediateNightsByStop is rejected with 400
    const protoPayload = JSON.stringify({
      ...VALID_MIAMI_TORONTO_PAYLOAD,
      slug: 'miami-toronto-proto-stops',
    }).replace(
      '"anchorNightsAtDest":4',
      '"anchorNightsAtDest":4,"intermediateNightsByStop":{"__proto__":2,"safe-stop":1}'
    );
    const protoRes = await scenariosPOST(
      makeJsonReq('http://localhost:3000/api/voyages/scenarios', 'POST', undefined, {
        cookie: skipper.cookie,
        ip: '10.44.9.4',
        rawBody: protoPayload,
      })
    );
    expect(protoRes.status).toBe(400);
  });
});
