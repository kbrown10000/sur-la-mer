import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import {
  GET as legHostsGET,
  POST as legHostsPOST,
} from '@/app/api/legs/hosts/route';
import {
  GET as regsGET,
  PUT as regsPUT,
} from '@/app/api/legs/registrations/route';
import {
  GET as notesGET,
  POST as notesPOST,
} from '@/app/api/passages/notes/route';
import { DELETE as noteDELETE } from '@/app/api/passages/notes/[id]/route';
import { POST as scenariosPOST } from '@/app/api/voyages/scenarios/route';
import {
  GET as votesGET,
  POST as votesPOST,
} from '@/app/api/voyages/votes/route';
import { computeVoyageMomentumScore } from '@/components/voyages/AlternateRouteBallot';
import {
  filterCorridorNotesForLeg,
  type CorridorNoteLegOption,
} from '@/components/voyages/VoyageCorridorNotesPanel';
import { normalizeCrewVoyageId } from '@/components/voyages/VoyageCrewInterestPanel';
import {
  buildHostedLegShareMessage,
  SEEDED_LEG_HOSTS,
} from '@/data/leg-hosts';
import {
  ALTERNATE_ROUTE_STORIES,
  getAlternateRouteStory,
} from '@/data/network/alternate-route-stories';
import { CORRIDOR_EDGES } from '@/data/network/corridors';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import { resetFallbackLegHostsForTests } from '@/lib/leg-hosts-store';
import {
  getFallbackPlannerStore,
  parseVoyageIdParam,
  resetFallbackPlannerStore,
} from '@/lib/planner-store';
import * as supabaseServer from '@/lib/supabase/server';
import type { LegHostRecord } from '@/types/leg-hosts';
import type { AnchorageNoteRecord } from '@/types/planner';

const RAW_EMOJI_OR_DINGBAT_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

function makeReq(
  url: string,
  method: string,
  body?: unknown,
  opts?: { cookie?: string; ip?: string }
): NextRequest {
  const headers: Record<string, string> = {
    'x-real-ip': opts?.ip || '10.92.0.1',
  };
  if (opts?.cookie) headers.cookie = opts.cookie;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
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
  ip = '10.92.0.5'
): Promise<{ cookie: string; crewId: string }> {
  const res = await signupPOST(
    makeReq(
      'http://localhost:3000/api/crew/signup',
      'POST',
      {
        handle,
        displayName,
        password: 'pacific-watch-password-28',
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

describe('Phase 2: Global Crew Collaboration Across All 9 Voyages', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    resetFallbackLegHostsForTests();
    globalThis.__surLaMerRateLimits?.clear();
    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(null);
    vi.spyOn(supabaseServer, 'checkRateLimit').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Multi-voyage leg_hosts API (/api/legs/hosts)', () => {
    it('supports zero-arg GET backwards compatibility and returns 400 on invalid ?voyageId=', async () => {
      const zeroArgRes = await legHostsGET();
      expect(zeroArgRes.status).toBe(200);
      const zeroArgJson = await zeroArgRes.json();
      expect(zeroArgJson.success).toBe(true);
      expect(zeroArgJson.hosts).toHaveLength(SEEDED_LEG_HOSTS.length);
      expect(
        zeroArgJson.hosts.every(
          (h: LegHostRecord) => h.voyageId === 'sb-to-amalfi-2027'
        )
      ).toBe(true);

      const badProtoRes = await legHostsGET(
        makeReq('http://localhost:3000/api/legs/hosts?voyageId=__proto__', 'GET')
      );
      expect(badProtoRes.status).toBe(400);

      const badCharsRes = await legHostsGET(
        makeReq('http://localhost:3000/api/legs/hosts?voyageId=bad%20id!', 'GET')
      );
      expect(badCharsRes.status).toBe(400);
    });

    it('supports hosting legs across flagship, Pacific, Eastern Med, and saved scenarios without ?voyageId=all collisions', async () => {
      const { cookie } = await signupCrew('pacific-host', 'Elena Cruz', '10.92.0.10');

      // Create a saved scenario
      const scenRes = await scenariosPOST(
        makeReq(
          'http://localhost:3000/api/voyages/scenarios',
          'POST',
          {
            title: 'BVI to Antigua Trade Run',
            slug: 'bvi-to-antigua-trade-run',
            description: 'Short winter reach',
            originNodeId: 'tortola-bvi',
            destinationNodeId: 'antigua',
            corridorRefs: [
              { edgeId: 'st-martin-to-bvi', direction: 'reverse' },
              { edgeId: 'antigua-to-st-martin', direction: 'reverse' },
            ],
            layovers: [],
            startDate: '2028-02-01',
            namingMode: 'dual',
          },
          { cookie }
        )
      );
      expect(scenRes.status).toBe(201);
      const savedScenarioId = (await scenRes.json()).scenario.id as string;

      // Host Leg 1 on Flagship
      const flagshipRes = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          voyageId: 'sb-to-amalfi-2027',
          corridorId: 'sb-to-cabo',
          legNumber: 1,
          hostName: 'Channel Islands Crew',
          email: 'flagship.private@example.com',
          theme: 'friends',
          title: 'Santa Barbara Send-Off Sprint',
          tagline: 'Join us for the Baja run out of Santa Barbara Harbor!',
        })
      );
      expect(flagshipRes.status).toBe(201);

      // Host Leg 1 on South Pacific
      const pacificRes = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          voyageId: 'sb-to-south-pacific',
          corridorId: 'sb-to-hawaii',
          legNumber: 1,
          hostName: 'Aloha Watch',
          email: 'pacific.private@example.com',
          theme: 'colleagues-bots',
          title: 'Transpac Starlink Sprint',
          tagline: '2,225 NM downwind to Honolulu with AI agents on watch.',
        })
      );
      expect(pacificRes.status).toBe(201);

      // Host Leg 1 on Eastern Med
      const medRes = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          voyageId: 'gibraltar-to-greece-croatia',
          corridorId: 'gibraltar-to-mallorca',
          legNumber: 1,
          hostName: 'Ionian Cousins',
          email: 'med.private@example.com',
          theme: 'family',
          title: 'Balearics Family Kickoff',
          tagline: 'Meet us in Palma before heading east to Greece & Croatia!',
        })
      );
      expect(medRes.status).toBe(201);

      // Host Leg 1 on Saved Scenario
      const savedHostRes = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          voyageId: savedScenarioId,
          corridorId: 'st-martin-to-bvi',
          legNumber: 1,
          hostName: 'Caribbean Crew',
          email: 'saved.private@example.com',
          theme: 'celebration',
          title: 'Tortola Sundowners Leg',
          tagline: 'Winter trade-wind celebration from Tortola to St. Martin!',
        })
      );
      expect(savedHostRes.status).toBe(201);

      // Scoped GETs should NOT leak seeded flagship hosts onto non-flagship voyages
      const pacGet = await legHostsGET(
        makeReq(
          'http://localhost:3000/api/legs/hosts?voyageId=sb-to-south-pacific',
          'GET'
        )
      );
      const pacData = await pacGet.json();
      expect(pacData.hosts).toHaveLength(1);
      expect(pacData.hosts[0].voyageId).toBe('sb-to-south-pacific');
      expect(pacData.hosts[0].title).toBe('Transpac Starlink Sprint');

      // ?voyageId=all MUST return all 4 Leg-1 hosts + 2 seeded flagship hosts = 6 total with ZERO collisions
      const allGet = await legHostsGET(
        makeReq('http://localhost:3000/api/legs/hosts?voyageId=all', 'GET')
      );
      expect(allGet.status).toBe(200);
      const allData = await allGet.json();
      const rawAll = JSON.stringify(allData);
      expect(allData.hosts).toHaveLength(6);
      expect(
        allData.hosts.filter((h: LegHostRecord) => h.legNumber === 1)
      ).toHaveLength(4);

      // Zero private email PII leakage anywhere
      expect(rawAll).not.toContain('flagship.private@example.com');
      expect(rawAll).not.toContain('pacific.private@example.com');
      expect(rawAll).not.toContain('med.private@example.com');
      expect(rawAll).not.toContain('saved.private@example.com');
      expect(rawAll).not.toContain('"email"');
    });

    it('rejects voyageId=all, unrecognized voyageId, unknown corridorId, flagship legNumber 12, and drops honeypot spam', async () => {
      const baseBody = {
        legNumber: 1,
        hostName: 'Test Host',
        email: 'test.host@example.com',
        theme: 'friends',
        title: 'Valid Leg Title',
        tagline: 'Come sail with our crew on this corridor!',
      };

      const allReject = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          ...baseBody,
          voyageId: 'all',
        })
      );
      expect(allReject.status).toBe(400);

      const unknownVoyage = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          ...baseBody,
          voyageId: 'atlantis-does-not-exist',
        })
      );
      expect([400, 404]).toContain(unknownVoyage.status);

      const unknownCorridor = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          ...baseBody,
          voyageId: 'sb-to-south-pacific',
          corridorId: 'nonexistent-corridor',
        })
      );
      expect(unknownCorridor.status).toBe(400);

      // Flagship maxLegs = 11 lock
      const flagshipLeg12 = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          ...baseBody,
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 12,
        })
      );
      expect(flagshipLeg12.status).toBe(400);

      // South Pacific has 4 legs -> legNumber 5 rejected
      const pacificLeg5 = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          ...baseBody,
          voyageId: 'sb-to-south-pacific',
          legNumber: 5,
        })
      );
      expect(pacificLeg5.status).toBe(400);

      // Honeypot trap silently drops spam
      const spamRes = await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          ...baseBody,
          voyageId: 'sb-to-south-pacific',
          hostName: 'Spam Bot Syndicate',
          website: 'https://spam.invalid',
        })
      );
      expect(spamRes.status).toBe(200);
      const afterSpam = await (
        await legHostsGET(
          makeReq(
            'http://localhost:3000/api/legs/hosts?voyageId=sb-to-south-pacific',
            'GET'
          )
        )
      ).json();
      expect(afterSpam.hosts).toHaveLength(0);
    });

    it('buildHostedLegShareMessage preserves flagship /join?leg=10 and emits /join?voyage=...&leg=1 for non-flagship', () => {
      const baseUrl = 'https://sur-la-mer-teal.vercel.app';
      const flagshipLeg10 = SEEDED_LEG_HOSTS.find((h) => h.legNumber === 10)!;
      const flagshipMsg = buildHostedLegShareMessage(flagshipLeg10, baseUrl);
      expect(flagshipMsg).toContain(`${baseUrl}/join?leg=10`);
      expect(flagshipMsg).not.toContain('?voyage=');

      const pacificHost: LegHostRecord = {
        id: 'pacific-1',
        voyageId: 'sb-to-south-pacific',
        corridorId: 'sb-to-hawaii',
        legNumber: 1,
        hostName: 'Aloha Watch',
        theme: 'friends',
        title: 'Transpac Friends Run',
        tagline: 'Join us across to Honolulu!',
        createdAt: '2026-12-26T00:00:00.000Z',
      };
      const pacificMsg = buildHostedLegShareMessage(
        pacificHost,
        baseUrl,
        'Santa Barbara → Honolulu · Apr 2028'
      );
      expect(pacificMsg).toContain(
        `${baseUrl}/join?voyage=sb-to-south-pacific&leg=1`
      );
    });
  });

  describe('Multi-voyage leg registrations & -custom normalization', () => {
    it('PUT /api/legs/registrations rejects unknown corridorId (400) and succeeds across non-flagship voyages', async () => {
      const { cookie } = await signupCrew('fiji-sailor', 'Samir Patel', '10.92.0.15');

      const badCorridorRes = await regsPUT(
        makeReq(
          'http://localhost:3000/api/legs/registrations',
          'PUT',
          {
            voyageId: 'sb-to-south-pacific',
            corridorId: 'fake-corridor-id',
            legNumber: 1,
            status: 'in',
            participationRole: 'sail_crew',
            partySize: 1,
            note: 'Testing bad corridor',
          },
          { cookie }
        )
      );
      expect(badCorridorRes.status).toBe(400);

      const goodRes = await regsPUT(
        makeReq(
          'http://localhost:3000/api/legs/registrations',
          'PUT',
          {
            voyageId: 'sb-to-south-pacific',
            corridorId: 'tahiti-to-fiji',
            legNumber: 4,
            status: 'in',
            participationRole: 'sail_crew',
            partySize: 2,
            note: 'Crossing the dateline to Denarau!',
          },
          { cookie }
        )
      );
      expect(goodRes.status).toBe(200);
      const goodData = await goodRes.json();
      expect(goodData.registration.voyageId).toBe('sb-to-south-pacific');
      expect(goodData.registration.corridorId).toBe('tahiti-to-fiji');

      const listRes = await regsGET(
        makeReq(
          'http://localhost:3000/api/legs/registrations?voyageId=sb-to-south-pacific',
          'GET',
          undefined,
          { cookie }
        )
      );
      expect(listRes.status).toBe(200);
      const listData = await listRes.json();
      expect(listData.registrations).toHaveLength(1);
      expect(listData.registrations[0].corridorId).toBe('tahiti-to-fiji');
    });

    it('normalizeCrewVoyageId strips -custom ONLY on known curated presets and leaves UUIDs/dyn-* intact', () => {
      expect(normalizeCrewVoyageId('sb-to-south-pacific-custom')).toBe(
        'sb-to-south-pacific'
      );
      expect(normalizeCrewVoyageId('sb-to-amalfi-2027-custom')).toBe(
        'sb-to-amalfi-2027'
      );
      expect(normalizeCrewVoyageId('dyn-route-custom')).toBe('dyn-route-custom');
      const uuid = '11111111-2222-4333-8444-555555555555';
      expect(normalizeCrewVoyageId(uuid)).toBe(uuid);
    });
  });

  describe('Corridor-scoped anchorage notes API (GET/POST /api/passages/notes)', () => {
    it('supports dual-query union & dedup, caps corridorIds at 30, validates anchorageId/corridorId, and leaks zero PII', async () => {
      const { cookie } = await signupCrew('corridor-noter', 'Nora Chen', '10.92.0.20');

      // POST note with valid corridorId on South Pacific
      const post1 = await notesPOST(
        makeReq(
          'http://localhost:3000/api/passages/notes',
          'POST',
          {
            voyageId: 'sb-to-south-pacific',
            corridorId: 'sb-to-hawaii',
            anchorageId: 'honolulu-hawaii',
            legNumber: 1,
            body: 'Ala Wai transient slips book early; check in with Hawaii Harbors.',
          },
          { cookie }
        )
      );
      expect(post1.status).toBe(201);
      const note1 = (await post1.json()).note;
      expect(note1.corridorId).toBe('sb-to-hawaii');

      // POST note on shared corridor from another voyage (gibraltar-to-mallorca)
      const post2 = await notesPOST(
        makeReq(
          'http://localhost:3000/api/passages/notes',
          'POST',
          {
            voyageId: 'gibraltar-to-greece-croatia',
            corridorId: 'gibraltar-to-mallorca',
            anchorageId: 'mallorca',
            legNumber: 1,
            body: 'Book Palma moorings early in June; great holding in Cala Portals.',
          },
          { cookie }
        )
      );
      expect(post2.status).toBe(201);

      // Invalid corridorId on POST -> 400
      const badPostCorridor = await notesPOST(
        makeReq(
          'http://localhost:3000/api/passages/notes',
          'POST',
          {
            voyageId: 'sb-to-south-pacific',
            corridorId: 'not-a-real-corridor',
            anchorageId: 'honolulu-hawaii',
            legNumber: 1,
            body: 'Should fail validation',
          },
          { cookie }
        )
      );
      expect(badPostCorridor.status).toBe(400);

      // Invalid anchorageId on POST (__proto__ and >120 chars) -> 400
      const badProtoPost = await notesPOST(
        makeReq(
          'http://localhost:3000/api/passages/notes',
          'POST',
          {
            voyageId: 'sb-to-south-pacific',
            anchorageId: '__proto__',
            legNumber: 1,
            body: 'Prototype key must fail',
          },
          { cookie }
        )
      );
      expect(badProtoPost.status).toBe(400);

      const badLongPost = await notesPOST(
        makeReq(
          'http://localhost:3000/api/passages/notes',
          'POST',
          {
            voyageId: 'sb-to-south-pacific',
            anchorageId: 'a'.repeat(121),
            legNumber: 1,
            body: 'Too long anchorageId',
          },
          { cookie }
        )
      );
      expect(badLongPost.status).toBe(400);

      // Dual-query union & dedup on GET (matches voyageId=sb-to-south-pacific AND corridorIds=sb-to-hawaii,gibraltar-to-mallorca)
      const unionRes = await notesGET(
        makeReq(
          'http://localhost:3000/api/passages/notes?voyageId=sb-to-south-pacific&corridorIds=sb-to-hawaii,gibraltar-to-mallorca',
          'GET'
        )
      );
      expect(unionRes.status).toBe(200);
      const unionData = await unionRes.json();
      expect(unionData.notes).toHaveLength(2);
      // Zero duplicate IDs despite note1 matching both voyageId and corridorId
      expect(new Set(unionData.notes.map((n: { id: string }) => n.id)).size).toBe(2);

      // Zero PII leaked
      const serialized = JSON.stringify(unionData);
      expect(serialized).not.toContain('passwordHash');
      expect(serialized).not.toContain('scrypt$');
      expect(serialized).not.toContain('privateNote');
      expect(serialized).not.toContain('"email"');

      // Filter by anchorageId
      const filteredRes = await notesGET(
        makeReq(
          'http://localhost:3000/api/passages/notes?voyageId=sb-to-south-pacific&anchorageId=honolulu-hawaii',
          'GET'
        )
      );
      expect(filteredRes.status).toBe(200);
      expect((await filteredRes.json()).notes).toHaveLength(1);

      // Reject > 30 corridorIds -> 400
      const thirtyOne = CORRIDOR_EDGES.slice(0, 31)
        .map((e) => e.id)
        .join(',');
      const capRes = await notesGET(
        makeReq(
          `http://localhost:3000/api/passages/notes?corridorIds=${encodeURIComponent(thirtyOne)}`,
          'GET'
        )
      );
      expect(capRes.status).toBe(400);

      // Reject invalid corridorId, __proto__ anchorageId, and >120 anchorageId on GET -> 400
      expect(
        (
          await notesGET(
            makeReq(
              'http://localhost:3000/api/passages/notes?corridorIds=fake-edge',
              'GET'
            )
          )
        ).status
      ).toBe(400);
      expect(
        (
          await notesGET(
            makeReq(
              'http://localhost:3000/api/passages/notes?anchorageId=__proto__',
              'GET'
            )
          )
        ).status
      ).toBe(400);
      expect(
        (
          await notesGET(
            makeReq(
              `http://localhost:3000/api/passages/notes?anchorageId=${'x'.repeat(121)}`,
              'GET'
            )
          )
        ).status
      ).toBe(400);

      // Delete works cleanly
      const delRes = await noteDELETE(
        makeReq(
          `http://localhost:3000/api/passages/notes/${note1.id}`,
          'DELETE',
          undefined,
          { cookie }
        ),
        { params: Promise.resolve({ id: note1.id }) }
      );
      expect(delRes.status).toBe(200);
    });

    it('uses dual parameterized Supabase queries (NEVER .or() string interpolation) when Supabase is active', async () => {
      const orSpy = vi.fn();
      const fakeRow = {
        id: '11111111-1111-4111-8111-111111111111',
        voyage_id: 'sb-to-south-pacific',
        corridor_id: 'sb-to-hawaii',
        anchorage_id: 'honolulu-hawaii',
        leg_number: 1,
        crew_id: '22222222-2222-4222-8222-222222222222',
        body: 'Trade winds steady 18 kt ENE.',
        created_at: '2026-12-26T00:00:00.000Z',
      };

      const makeBuilder = (table: string) => {
        const builder = {
          select: vi.fn(() => builder),
          eq: vi.fn(() => builder),
          in: vi.fn(() => {
            if (table === 'crew_accounts') {
              return Promise.resolve({
                data: [
                  {
                    id: fakeRow.crew_id,
                    handle: 'nora',
                    display_name: 'Nora',
                    is_skipper: false,
                    avatar_color: '#1B576E',
                  },
                ],
                error: null,
              });
            }
            return builder;
          }),
          or: orSpy,
          order: vi.fn(() => Promise.resolve({ data: [fakeRow], error: null })),
        };
        return builder;
      };

      vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue({
        from: vi.fn((table: string) => makeBuilder(table)),
      } as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>);

      const res = await notesGET(
        makeReq(
          'http://localhost:3000/api/passages/notes?voyageId=sb-to-south-pacific&corridorIds=sb-to-hawaii',
          'GET'
        )
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.fallback).toBe(false);
      // Both queries returned fakeRow — JS Map must deduplicate to 1 row
      expect(data.notes).toHaveLength(1);
      expect(orSpy).not.toHaveBeenCalled();
    });

    it('filterCorridorNotesForLeg prevents cross-voyage corridor notes from bleeding into unrelated legs with the same legNumber', () => {
      const flagshipLegs: CorridorNoteLegOption[] = [
        {
          legNumber: 1,
          corridorId: 'sb-to-cabo',
          fromNodeId: 'santa-barbara',
          toNodeId: 'cabo',
          label: 'Santa Barbara → Cabo',
        },
        {
          legNumber: 10,
          corridorId: 'gibraltar-to-mallorca',
          fromNodeId: 'gibraltar',
          toNodeId: 'mallorca',
          label: 'Gibraltar → Mallorca',
        },
      ];
      const legByNumber = new Map(flagshipLegs.map((l) => [l.legNumber, l]));
      const legByCorridorId = new Map(flagshipLegs.map((l) => [l.corridorId, l]));

      const notes: AnchorageNoteRecord[] = [
        {
          id: 'note-cross-voyage-mallorca',
          voyageId: 'gibraltar-to-greece-croatia',
          corridorId: 'gibraltar-to-mallorca',
          anchorageId: 'mallorca',
          legNumber: 1, // Leg 1 on Eastern Med, but Leg 10 on Flagship!
          crewId: 'crew-1',
          authorHandle: 'nora',
          authorDisplayName: 'Nora Chen',
          authorAvatarColor: '#1B576E',
          authorIsSkipper: false,
          body: 'Palma anchorage tip posted on Eastern Med Leg 1.',
          createdAt: '2026-12-26T00:00:00.000Z',
        },
        {
          id: 'note-flagship-leg1-legacy',
          voyageId: 'sb-to-amalfi-2027',
          corridorId: null,
          anchorageId: 'cabo',
          legNumber: 1,
          crewId: 'crew-2',
          authorHandle: 'sam',
          authorDisplayName: 'Sam',
          authorAvatarColor: '#1B7A5E',
          authorIsSkipper: false,
          body: 'Legacy Flagship Leg 1 note without corridorId.',
          createdAt: '2026-12-26T00:01:00.000Z',
        },
        {
          id: 'note-other-voyage-no-corridor',
          voyageId: 'sb-to-south-pacific',
          corridorId: null,
          anchorageId: 'honolulu-hawaii',
          legNumber: 1,
          crewId: 'crew-3',
          authorHandle: 'kai',
          authorDisplayName: 'Kai',
          authorAvatarColor: '#8C6B2C',
          authorIsSkipper: false,
          body: 'Unrelated voyage note without corridorId.',
          createdAt: '2026-12-26T00:02:00.000Z',
        },
      ];

      // 'all' includes every fetched note
      expect(
        filterCorridorNotesForLeg(
          notes,
          'all',
          'sb-to-amalfi-2027',
          legByNumber,
          legByCorridorId
        ).map((n) => n.id)
      ).toEqual([
        'note-cross-voyage-mallorca',
        'note-flagship-leg1-legacy',
        'note-other-voyage-no-corridor',
      ]);

      // Flagship Leg 1 (sb-to-cabo) MUST NOT show Eastern Med Leg 1 (gibraltar-to-mallorca) or other-voyage null-corridor note,
      // and MUST still include same-voyage legacy Leg 1 note
      expect(
        filterCorridorNotesForLeg(
          notes,
          '1',
          'sb-to-amalfi-2027',
          legByNumber,
          legByCorridorId
        ).map((n) => n.id)
      ).toEqual(['note-flagship-leg1-legacy']);

      // Flagship Leg 10 (gibraltar-to-mallorca) MUST show the cross-voyage Palma note
      expect(
        filterCorridorNotesForLeg(
          notes,
          '10',
          'sb-to-amalfi-2027',
          legByNumber,
          legByCorridorId
        ).map((n) => n.id)
      ).toEqual(['note-cross-voyage-mallorca']);
    });
  });

  describe('9/9 curated stories & Leaderboard momentum ranking', () => {
    it('provides complete, non-fallback curated stories with verified disk images for all 9 presets', () => {
      expect(CURATED_VOYAGE_PRESETS).toHaveLength(9);
      expect(Object.keys(ALTERNATE_ROUTE_STORIES)).toHaveLength(9);

      for (const preset of CURATED_VOYAGE_PRESETS) {
        expect(ALTERNATE_ROUTE_STORIES[preset.id]).toBeDefined();
        const story = getAlternateRouteStory(preset, 'dual');
        expect(story.badgeLabel).not.toBe('Crew-Pitched Route');
        expect(story.heroImage.startsWith('/images/')).toBe(true);
        const fullPath = path.join(process.cwd(), 'public', story.heroImage);
        expect(
          fs.existsSync(fullPath),
          `Expected verified hero image at ${fullPath}`
        ).toBe(true);
        expect(RAW_EMOJI_OR_DINGBAT_REGEX.test(JSON.stringify(story))).toBe(false);
      }
    });

    it('ranks voyages by composite momentum and exposes additive hostedLegCount & anchorageNoteCount on GET /api/voyages/votes', async () => {
      const { cookie } = await signupCrew('rank-tester', 'Devon Brooks', '10.92.0.30');

      // Cast 1 top_pick (3) + 1 would_join (1) + 1 crew leg signup (2) + 1 hosted leg (2) = 8 pts on South Pacific
      await votesPOST(
        makeReq(
          'http://localhost:3000/api/voyages/votes',
          'POST',
          {
            voyageId: 'sb-to-south-pacific',
            action: 'set',
            preferenceTier: 'top_pick',
          },
          { cookie }
        )
      );
      await votesPOST(
        makeReq('http://localhost:3000/api/voyages/votes', 'POST', {
          voyageId: 'sb-to-south-pacific',
          action: 'set',
          preferenceTier: 'would_join',
          voterKey: 'anon_pacific_backer',
        })
      );
      await regsPUT(
        makeReq(
          'http://localhost:3000/api/legs/registrations',
          'PUT',
          {
            voyageId: 'sb-to-south-pacific',
            corridorId: 'sb-to-hawaii',
            legNumber: 1,
            status: 'in',
            participationRole: 'sail_crew',
            partySize: 2,
          },
          { cookie }
        )
      );
      await legHostsPOST(
        makeReq('http://localhost:3000/api/legs/hosts', 'POST', {
          voyageId: 'sb-to-south-pacific',
          corridorId: 'sb-to-hawaii',
          legNumber: 1,
          hostName: 'Devon & Friends',
          email: 'devon.private@example.com',
          theme: 'friends',
          title: 'Transpac Launch Crew',
          tagline: 'Sailing out to Diamond Head together!',
        })
      );
      await notesPOST(
        makeReq(
          'http://localhost:3000/api/passages/notes',
          'POST',
          {
            voyageId: 'sb-to-south-pacific',
            corridorId: 'sb-to-hawaii',
            anchorageId: 'honolulu-hawaii',
            legNumber: 1,
            body: 'Check into Ko Olina or Ala Wai.',
          },
          { cookie }
        )
      );

      const votesRes = await votesGET(
        makeReq('http://localhost:3000/api/voyages/votes', 'GET', undefined, {
          cookie,
        })
      );
      expect(votesRes.status).toBe(200);
      const data = await votesRes.json();

      const pacTally = data.tallies['sb-to-south-pacific'];
      expect(pacTally.topPickCount).toBe(1);
      expect(pacTally.wouldJoinCount).toBe(1);
      expect(pacTally.legSignupCrewCount).toBe(1);
      expect(pacTally.hostedLegCount).toBe(1);
      expect(pacTally.anchorageNoteCount).toBe(1);
      expect(computeVoyageMomentumScore(pacTally)).toBe(8);

      // Flagship has 2 seeded hosted legs (4 pts) -> Pacific (8 pts) outranks Flagship (4 pts)
      const flagshipTally = data.tallies['sb-to-amalfi-2027'];
      expect(flagshipTally.hostedLegCount).toBe(2);
      expect(computeVoyageMomentumScore(pacTally)).toBeGreaterThan(
        computeVoyageMomentumScore(flagshipTally)
      );
    });
  });

  describe('SQL Migration 20261226000000_global_voyage_collaboration.sql invariants', () => {
    it('is strictly additive, idempotent, preserves voyage_route_votes, and keeps leg_host_contacts private', () => {
      const sqlPath = path.join(
        process.cwd(),
        'supabase/migrations/20261226000000_global_voyage_collaboration.sql'
      );
      expect(fs.existsSync(sqlPath)).toBe(true);
      const sql = fs.readFileSync(sqlPath, 'utf8');

      expect(sql).toMatch(/add column if not exists voyage_id text not null default 'sb-to-amalfi-2027'/i);
      expect(sql).toMatch(/add column if not exists corridor_id text/i);
      expect(sql).toMatch(/drop constraint if exists leg_hosts_leg_number_check/i);
      expect(sql).toMatch(/add constraint leg_hosts_leg_number_check check \(leg_number >= 1\)/i);
      expect(sql).toMatch(/drop constraint if exists leg_hosts_leg_number_key/i);
      expect(sql).toMatch(/drop constraint if exists leg_hosts_voyage_leg_key/i);
      expect(sql).toMatch(/add constraint leg_hosts_voyage_leg_key unique \(voyage_id, leg_number\)/i);
      expect(sql).toMatch(/alter table public\.leg_hosts enable row level security/i);
      expect(sql).toMatch(/alter table public\.leg_host_contacts enable row level security/i);
      expect(sql).not.toMatch(/create policy .* on public\.leg_host_contacts/i);
      expect(sql).not.toMatch(/drop table .*voyage_route_votes/i);
      expect(sql).not.toMatch(/alter table .*voyage_route_votes/i);
    });
  });

  describe('Prototype-key security & runtime integrity hardening', () => {
    it('rejects all Object.prototype keys and mixed-case variants in parseVoyageIdParam, POST /api/passages/notes, and PUT /api/legs/registrations', async () => {
      const { cookie } = await signupCrew('proto-guard', 'Proto Guard', '10.92.0.55');
      const blockedKeys = [
        'toLocaleString',
        'isPrototypeOf',
        'propertyIsEnumerable',
        '__defineGetter__',
        '__defineSetter__',
        '__lookupGetter__',
        '__lookupSetter__',
        '__proto__',
        'constructor',
        'prototype',
        'toString',
        'valueOf',
        'hasOwnProperty',
        'ToLocaleString',
        'ISPROTOTYPEOF',
        'PropertyIsEnumerable',
        '__DEFINEGETTER__',
        'CoNsTrUcToR',
      ];

      for (const key of blockedKeys) {
        expect(parseVoyageIdParam(key)).toBe('invalid');

        const noteVoyageRes = await notesPOST(
          makeReq(
            'http://localhost:3000/api/passages/notes',
            'POST',
            {
              voyageId: key,
              anchorageId: 'test-cove',
              legNumber: 1,
              body: 'Probing reserved voyageId key.',
            },
            { cookie }
          )
        );
        expect(noteVoyageRes.status).toBe(400);

        const noteAnchorageRes = await notesPOST(
          makeReq(
            'http://localhost:3000/api/passages/notes',
            'POST',
            {
              voyageId: 'sb-to-south-pacific',
              anchorageId: key,
              legNumber: 1,
              body: 'Probing reserved anchorageId key.',
            },
            { cookie }
          )
        );
        expect(noteAnchorageRes.status).toBe(400);

        const regRes = await regsPUT(
          makeReq(
            'http://localhost:3000/api/legs/registrations',
            'PUT',
            {
              voyageId: key,
              legNumber: 1,
              status: 'in',
              participationRole: 'sail_crew',
              partySize: 1,
              note: 'Probing reserved voyageId key.',
            },
            { cookie }
          )
        );
        expect(regRes.status).toBe(400);
      }
    });

    it('GET /api/voyages/votes never mutates Object.prototype.toLocaleString or coerces counts in fallback or Supabase mode even with legacy prototype-key rows', async () => {
      const beforeProtoKeys = Object.getOwnPropertyNames(
        Object.prototype.toLocaleString
      );

      // Defense-in-depth fallback path: inject legacy rows directly into fallback store
      const store = getFallbackPlannerStore();
      store.anchorageNotes.push({
        id: 'legacy-proto-note',
        voyageId: 'toLocaleString',
        corridorId: null,
        anchorageId: 'legacy-cove',
        legNumber: 1,
        crewId: 'crew-legacy',
        body: 'Legacy note row',
        createdAt: '2026-12-26T00:00:00.000Z',
      });
      store.legRegistrations.push({
        id: 'legacy-proto-reg',
        crewId: 'crew-legacy',
        voyageId: 'toLocaleString',
        corridorId: null,
        legNumber: 1,
        status: 'in',
        participationRole: 'sail_crew',
        partySize: 1,
        note: 'Legacy reg row',
        updatedAt: '2026-12-26T00:00:00.000Z',
      });

      const fallbackRes = await votesGET(
        makeReq('http://localhost:3000/api/voyages/votes', 'GET')
      );
      expect(fallbackRes.status).toBe(200);
      const fallbackData = await fallbackRes.json();
      expect(fallbackData.success).toBe(true);
      expect(Object.prototype.hasOwnProperty.call(fallbackData.tallies, 'toLocaleString')).toBe(false);
      expect(Object.getOwnPropertyNames(Object.prototype.toLocaleString)).toEqual(
        beforeProtoKeys
      );
      expect(JSON.stringify(fallbackData)).not.toContain('function toLocaleString');

      // Defense-in-depth Supabase path: mocked Supabase returns legacy prototype-key rows
      const mockTables: Record<string, Array<Record<string, unknown>>> = {
        voyage_route_votes: [
          {
            id: 'v-proto',
            voyage_id: 'toLocaleString',
            voter_key: 'anon_legacy',
            crew_id: null,
            voter_name: 'Legacy',
            preference_tier: 'top_pick',
            pitch_note: null,
            updated_at: '2026-12-26T00:00:00.000Z',
          },
        ],
        leg_registrations: [
          { voyage_id: 'toLocaleString', crew_id: 'crew-1', party_size: 2 },
          { voyage_id: 'isPrototypeOf', crew_id: 'crew-2', party_size: 1 },
        ],
        leg_hosts: [
          { voyage_id: 'propertyIsEnumerable', leg_number: 1 },
        ],
        anchorage_notes: [
          { voyage_id: 'toLocaleString' },
          { voyage_id: 'isPrototypeOf' },
        ],
      };

      const makeMockBuilder = (table: string) => {
        const rows = mockTables[table] ?? [];
        const builder = {
          select: vi.fn(() => {
            if (table === 'voyage_route_votes') return builder;
            return Promise.resolve({ data: rows, error: null });
          }),
          order: vi.fn(() => Promise.resolve({ data: rows, error: null })),
          in: vi.fn(() => Promise.resolve({ data: [], error: null })),
        };
        return builder;
      };

      vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue({
        from: vi.fn((table: string) => makeMockBuilder(table)),
      } as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>);

      const supaRes = await votesGET(
        makeReq('http://localhost:3000/api/voyages/votes', 'GET')
      );
      expect(supaRes.status).toBe(200);
      const supaData = await supaRes.json();
      expect(supaData.success).toBe(true);
      expect(supaData.fallback).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(supaData.tallies, 'toLocaleString')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(supaData.tallies, 'isPrototypeOf')).toBe(false);
      expect(
        Object.prototype.hasOwnProperty.call(supaData.tallies, 'propertyIsEnumerable')
      ).toBe(false);
      expect(Object.getOwnPropertyNames(Object.prototype.toLocaleString)).toEqual(
        beforeProtoKeys
      );
      expect(JSON.stringify(supaData)).not.toContain('function toLocaleString');
    });
  });
});
