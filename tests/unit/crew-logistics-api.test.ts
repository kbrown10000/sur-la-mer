import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import {
  DELETE as logisticsDELETE,
  GET as logisticsGET,
  PUT as logisticsPUT,
} from '@/app/api/crew/logistics/route';
import {
  CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS,
  resetFallbackCrewLogisticsStoreForTests,
} from '@/lib/crew-logistics-store';
import { resetFallbackPlannerStore } from '@/lib/planner-store';
import * as supabaseServer from '@/lib/supabase/server';

function makeReq(
  url: string,
  method: string,
  body?: unknown,
  opts?: { cookie?: string; ip?: string; rawBody?: string }
): NextRequest {
  const headers: Record<string, string> = {
    'x-real-ip': opts?.ip || '10.95.0.1',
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
  ip = '10.95.0.5'
): Promise<{ cookie: string; crewId: string; handle: string; isSkipper: boolean }> {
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
  return {
    cookie: match![0],
    crewId: data.crew.id,
    handle: data.crew.handle,
    isSkipper: Boolean(data.crew.isSkipper),
  };
}

describe('/api/crew/logistics — Security, RBAC, Field-Level Privacy & Fail-Closed Persistence', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    resetFallbackCrewLogisticsStoreForTests();
    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(null);
    vi.spyOn(supabaseServer, 'checkRateLimit').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 401 with Cache-Control: no-store for unauthenticated guests on GET, PUT, and DELETE', async () => {
    const getRes = await logisticsGET(
      makeReq('http://localhost:3000/api/crew/logistics?voyageId=sb-to-amalfi-2027&leg=1', 'GET')
    );
    expect(getRes.status).toBe(401);
    expect(getRes.headers.get('cache-control')).toContain('no-store');

    const putRes = await logisticsPUT(
      makeReq('http://localhost:3000/api/crew/logistics', 'PUT', {
        action: 'assign_berth',
        voyageId: 'sb-to-amalfi-2027',
        legNumber: 1,
        berthId: 'saloon-port-sea',
      })
    );
    expect(putRes.status).toBe(401);
    expect(putRes.headers.get('cache-control')).toContain('no-store');

    const delRes = await logisticsDELETE(
      makeReq(
        'http://localhost:3000/api/crew/logistics?kind=travel&voyageId=sb-to-amalfi-2027&leg=1',
        'DELETE'
      )
    );
    expect(delRes.status).toBe(401);
    expect(delRes.headers.get('cache-control')).toContain('no-store');
  });

  it('enforces strict field-level privacy redaction (crew B cannot read crew A emergency/medical/bookingRef; self & skipper CAN)', async () => {
    const skipper = await signupCrew('kevin', 'Kevin Brown', '10.95.0.10');
    const crewA = await signupCrew('alice', 'Alice Mariner', '10.95.0.11');
    const crewB = await signupCrew('bob', 'Bob Helmsman', '10.95.0.12');
    expect(skipper.isSkipper).toBe(true);
    expect(crewA.isSkipper).toBe(false);
    expect(crewB.isSkipper).toBe(false);

    // Crew A saves qualifications with private emergency contact & medical notes
    const qualRes = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'upsert_qualification',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          certifications: ['asa-108', 'vhf-src-dsc', 'wilderness-marine-first-aid'],
          offshoreNm: 2500,
          nightWatchExperience: true,
          canStandSoloWatch: true,
          emergencyContactName: 'Jane Mariner',
          emergencyContactPhone: '+1-555-0199',
          emergencyContactRelation: 'Sister',
          medicalNotes: 'Penicillin allergy',
        },
        { cookie: crewA.cookie }
      )
    );
    expect(qualRes.status).toBe(200);
    expect(qualRes.headers.get('cache-control')).toContain('no-store');

    // Crew A saves travel itinerary with private bookingRef
    const travelRes = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'upsert_travel',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          arrivalIata: 'SBA',
          arrivalFlight: 'UA 5412',
          arrivalAt: '2027-10-14T16:00:00Z',
          departureIata: 'SJD',
          departureFlight: 'AS 219',
          departureAt: '2027-10-26T18:00:00Z',
          transferPlan: 'Taxi from SBA to harbor',
          bookingRef: 'SECRET-PNR-99X',
        },
        { cookie: crewA.cookie }
      )
    );
    expect(travelRes.status).toBe(200);

    // 1. Crew A (self) sees own private fields
    const selfGet = await logisticsGET(
      makeReq(
        'http://localhost:3000/api/crew/logistics?voyageId=sb-to-amalfi-2027&leg=1',
        'GET',
        undefined,
        { cookie: crewA.cookie }
      )
    );
    expect(selfGet.status).toBe(200);
    const selfData = await selfGet.json();
    expect(selfData.myQualification.emergencyContactName).toBe('Jane Mariner');
    expect(selfData.myQualification.emergencyContactPhone).toBe('+1-555-0199');
    expect(selfData.myQualification.medicalNotes).toBe('Penicillin allergy');
    expect(selfData.itineraries[0].bookingRef).toBe('SECRET-PNR-99X');

    // 2. Crew B (peer) sees Alice's certs & flight times, ZERO private fields!
    const peerGet = await logisticsGET(
      makeReq(
        'http://localhost:3000/api/crew/logistics?voyageId=sb-to-amalfi-2027&leg=1',
        'GET',
        undefined,
        { cookie: crewB.cookie }
      )
    );
    expect(peerGet.status).toBe(200);
    const peerText = await peerGet.text();
    expect(peerText).not.toContain('Jane Mariner');
    expect(peerText).not.toContain('+1-555-0199');
    expect(peerText).not.toContain('Penicillin allergy');
    expect(peerText).not.toContain('SECRET-PNR-99X');

    const peerData = JSON.parse(peerText);
    const aliceQualForBob = peerData.qualifications.find(
      (q: { crewId: string }) => q.crewId === crewA.crewId
    );
    expect(aliceQualForBob.certifications).toContain('asa-108');
    expect(aliceQualForBob.hasEmergencyContactOnFile).toBe(true);
    expect(aliceQualForBob.emergencyContactName).toBeUndefined();
    expect(aliceQualForBob.emergencyContactPhone).toBeUndefined();
    expect(aliceQualForBob.emergencyContactRelation).toBeUndefined();
    expect(aliceQualForBob.medicalNotes).toBeUndefined();

    const aliceTravelForBob = peerData.itineraries.find(
      (t: { crewId: string }) => t.crewId === crewA.crewId
    );
    expect(aliceTravelForBob.arrivalIata).toBe('SBA');
    expect(aliceTravelForBob.bookingRef).toBeUndefined();

    // 3. Skipper CAN read Alice's emergency contact, medical notes, and bookingRef
    const skipperGet = await logisticsGET(
      makeReq(
        'http://localhost:3000/api/crew/logistics?voyageId=sb-to-amalfi-2027&leg=1',
        'GET',
        undefined,
        { cookie: skipper.cookie }
      )
    );
    expect(skipperGet.status).toBe(200);
    const skipperData = await skipperGet.json();
    const aliceQualForSkipper = skipperData.qualifications.find(
      (q: { crewId: string }) => q.crewId === crewA.crewId
    );
    expect(aliceQualForSkipper.emergencyContactName).toBe('Jane Mariner');
    expect(aliceQualForSkipper.emergencyContactPhone).toBe('+1-555-0199');
    expect(aliceQualForSkipper.medicalNotes).toBe('Penicillin allergy');
    expect(skipperData.itineraries[0].bookingRef).toBe('SECRET-PNR-99X');
  });

  it('enforces RBAC (403) on non-skipper escalations for berths, qualifications, and travel itineraries', async () => {
    const skipper = await signupCrew('jeff', 'Jeff Burton', '10.95.0.20');
    const crewA = await signupCrew('claire', 'Claire Crew', '10.95.0.21');
    const crewB = await signupCrew('diego', 'Diego Crew', '10.95.0.22');

    // Non-skipper CANNOT set berth status to 'confirmed' or 'assigned'
    const escalateStatus = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'assign_berth',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          berthId: 'saloon-port-sea',
          status: 'confirmed',
        },
        { cookie: crewA.cookie }
      )
    );
    expect(escalateStatus.status).toBe(403);

    // Non-skipper CANNOT assign a berth to another crew member
    const assignOther = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'assign_berth',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          berthId: 'saloon-port-sea',
          crewId: crewB.crewId,
          status: 'requested',
        },
        { cookie: crewA.cookie }
      )
    );
    expect(assignOther.status).toBe(403);

    // Crew A legitimately requests unoccupied berth
    const reqBerth = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'assign_berth',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          berthId: 'saloon-port-sea',
          status: 'requested',
        },
        { cookie: crewA.cookie }
      )
    );
    expect(reqBerth.status).toBe(200);

    // Crew B CANNOT overwrite Crew A's occupied berth
    const stealBerth = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'assign_berth',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          berthId: 'saloon-port-sea',
          status: 'requested',
        },
        { cookie: crewB.cookie }
      )
    );
    expect(stealBerth.status).toBe(403);

    // Crew B CANNOT clear Crew A's berth
    const clearOtherBerth = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'clear_berth',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          berthId: 'saloon-port-sea',
        },
        { cookie: crewB.cookie }
      )
    );
    expect(clearOtherBerth.status).toBe(403);

    // Skipper confirms Crew A's berth
    const confirmBerth = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'assign_berth',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          berthId: 'saloon-port-sea',
          crewId: crewA.crewId,
          status: 'confirmed',
          note: 'Lee cloth starboard watch bunk',
        },
        { cookie: skipper.cookie }
      )
    );
    expect(confirmBerth.status).toBe(200);

    // Crew A CANNOT clear their own berth once skipper confirmed it (403)
    const clearConfirmedSelf = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'clear_berth',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          berthId: 'saloon-port-sea',
        },
        { cookie: crewA.cookie }
      )
    );
    expect(clearConfirmedSelf.status).toBe(403);

    // Non-skipper CANNOT update another crew's qualification or travel or delete another crew's travel
    const mutOtherQual = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'upsert_qualification',
          crewId: crewB.crewId,
          certifications: ['rya-yachtmaster'],
          offshoreNm: 9999,
          nightWatchExperience: true,
          canStandSoloWatch: true,
        },
        { cookie: crewA.cookie }
      )
    );
    expect(mutOtherQual.status).toBe(403);

    const mutOtherTravel = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'upsert_travel',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          crewId: crewB.crewId,
          arrivalIata: 'SBA',
        },
        { cookie: crewA.cookie }
      )
    );
    expect(mutOtherTravel.status).toBe(403);

    const delOtherTravel = await logisticsDELETE(
      makeReq(
        `http://localhost:3000/api/crew/logistics?kind=travel&voyageId=sb-to-amalfi-2027&leg=1&crewId=${crewB.crewId}`,
        'DELETE',
        undefined,
        { cookie: crewA.cookie }
      )
    );
    expect(delOtherTravel.status).toBe(403);
  });

  it('rejects all 13 prototype-pollution keys (400), >64 KB payloads (413), invalid voyageId/OOB legNumber (400), and invalid IATA/timestamps (400)', async () => {
    const crew = await signupCrew('tester', 'Security Tester', '10.95.0.30');

    for (const key of CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS) {
      const rawBody = `{"action":"assign_berth","voyageId":"sb-to-amalfi-2027","legNumber":1,"berthId":"saloon-port-sea","${key}":{"polluted":true}}`;
      const res = await logisticsPUT(
        makeReq('http://localhost:3000/api/crew/logistics', 'PUT', undefined, {
          cookie: crew.cookie,
          rawBody,
        })
      );
      expect(res.status, `key ${key} should return 400`).toBe(400);
    }

    // > 64 KB payload -> 413
    const oversized = JSON.stringify({
      action: 'upsert_qualification',
      medicalNotes: 'x'.repeat(70 * 1024),
    });
    const res413 = await logisticsPUT(
      makeReq('http://localhost:3000/api/crew/logistics', 'PUT', undefined, {
        cookie: crew.cookie,
        rawBody: oversized,
      })
    );
    expect(res413.status).toBe(413);

    // Unrecognized voyageId -> 400
    const badVoyage = await logisticsGET(
      makeReq(
        'http://localhost:3000/api/crew/logistics?voyageId=nonexistent-voyage-xyz&leg=1',
        'GET',
        undefined,
        { cookie: crew.cookie }
      )
    );
    expect(badVoyage.status).toBe(400);

    // Out-of-bounds legNumber for flagship (max 11) -> 400
    const oobLeg = await logisticsGET(
      makeReq(
        'http://localhost:3000/api/crew/logistics?voyageId=sb-to-amalfi-2027&leg=25',
        'GET',
        undefined,
        { cookie: crew.cookie }
      )
    );
    expect(oobLeg.status).toBe(400);

    // Invalid IATA code -> 400
    const badIata = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'upsert_travel',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          arrivalIata: 'SB1',
        },
        { cookie: crew.cookie }
      )
    );
    expect(badIata.status).toBe(400);

    // departureAt earlier than arrivalAt -> 400
    const invertedDates = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'upsert_travel',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          arrivalIata: 'SBA',
          arrivalAt: '2027-10-20T12:00:00Z',
          departureIata: 'SJD',
          departureAt: '2027-10-19T12:00:00Z',
        },
        { cookie: crew.cookie }
      )
    );
    expect(invertedDates.status).toBe(400);
  });

  it('fails closed with HTTP 503 when Supabase is configured and a database query fails (NEVER silent 200 RAM fallback)', async () => {
    const crew = await signupCrew('failclosed', 'Fail Closed Crew', '10.95.0.40');

    // Mock a configured Supabase client where crew_accounts auth lookup succeeds
    // for getCrewFromRequest, while crew_qualifications / berth / travel queries fail.
    const fakeSupabase = {
      from: (table: string) => {
        if (table === 'crew_accounts') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: crew.crewId,
                    handle: crew.handle,
                    display_name: 'Fail Closed Crew',
                    is_skipper: false,
                    avatar_color: '#1B576E',
                    created_at: new Date().toISOString(),
                  },
                  error: null,
                }),
              }),
              order: async () => ({
                data: null,
                error: { message: 'simulated db outage' },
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
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: null,
                  error: { message: 'simulated db outage' },
                }),
                eq: () => ({
                  maybeSingle: async () => ({
                    data: null,
                    error: { message: 'simulated db outage' },
                  }),
                }),
                then: (resolve: (v: unknown) => void) =>
                  resolve({ data: null, error: { message: 'simulated db outage' } }),
              }),
              maybeSingle: async () => ({
                data: null,
                error: { message: 'simulated db outage' },
              }),
            }),
            then: (resolve: (v: unknown) => void) =>
              resolve({ data: null, error: { message: 'simulated db outage' } }),
          }),
          upsert: async () => ({ error: { message: 'simulated db outage' } }),
          insert: async () => ({ error: { message: 'simulated db outage' } }),
          delete: () => ({
            eq: () => ({
              eq: () => ({
                eq: async () => ({ error: { message: 'simulated db outage' } }),
              }),
            }),
          }),
        };
      },
    };

    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
      fakeSupabase as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>
    );

    const getRes = await logisticsGET(
      makeReq(
        'http://localhost:3000/api/crew/logistics?voyageId=sb-to-amalfi-2027&leg=1',
        'GET',
        undefined,
        { cookie: crew.cookie }
      )
    );
    expect(getRes.status).toBe(503);
    expect(getRes.headers.get('cache-control')).toContain('no-store');

    const putRes = await logisticsPUT(
      makeReq(
        'http://localhost:3000/api/crew/logistics',
        'PUT',
        {
          action: 'assign_berth',
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          berthId: 'saloon-port-sea',
          status: 'requested',
        },
        { cookie: crew.cookie }
      )
    );
    expect(putRes.status).toBe(503);
    expect(putRes.headers.get('cache-control')).toContain('no-store');

    const delRes = await logisticsDELETE(
      makeReq(
        'http://localhost:3000/api/crew/logistics?kind=travel&voyageId=sb-to-amalfi-2027&leg=1',
        'DELETE',
        undefined,
        { cookie: crew.cookie }
      )
    );
    expect(delRes.status).toBe(503);
    expect(delRes.headers.get('cache-control')).toContain('no-store');
  });
});
