import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import {
  GET as readinessGET,
  PATCH as readinessPATCH,
  PUT as readinessPUT,
} from '@/app/api/voyages/readiness/route';
import { resetFallbackPlannerStore } from '@/lib/planner-store';
import * as supabaseServer from '@/lib/supabase/server';

const ALL_13_PROTO_KEYS = [
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'toLocaleString',
  'hasOwnProperty',
  'isPrototypeOf',
  'propertyIsEnumerable',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
];

function makeReq(
  url: string,
  method: string,
  body?: unknown,
  opts?: { cookie?: string; ip?: string; rawBody?: string }
): NextRequest {
  const headers: Record<string, string> = {
    'x-real-ip': opts?.ip || '10.94.0.1',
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
  ip = '10.94.0.5'
): Promise<{ cookie: string; crewId: string; handle: string }> {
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
  return { cookie: match![0], crewId: data.crew.id, handle: data.crew.handle };
}

describe('/api/voyages/readiness — Offshore Watch Bill & Readiness Checklist API', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(null);
    vi.spyOn(supabaseServer, 'checkRateLimit').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects unauthenticated guest writes with 401 and supports public GET reads', async () => {
    const getRes = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=sb-to-south-pacific',
        'GET'
      )
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.success).toBe(true);
    expect(getData.source).toBe('fallback');
    expect(getData.voyageRow.legNumber).toBe(0);
    expect(getData.legWatchConfigs).toEqual({});

    const putRes = await readinessPUT(
      makeReq('http://localhost:3000/api/voyages/readiness', 'PUT', {
        action: 'toggle_item',
        voyageId: 'sb-to-south-pacific',
        itemId: 'core:ditch-bag',
        checked: true,
      })
    );
    expect(putRes.status).toBe(401);

    const patchRes = await readinessPATCH(
      makeReq('http://localhost:3000/api/voyages/readiness', 'PATCH', {
        action: 'toggle_item',
        voyageId: 'sb-to-south-pacific',
        itemId: 'core:ditch-bag',
        checked: true,
      })
    );
    expect(patchRes.status).toBe(401);
  });

  it('validates GET query parameters (invalid voyageId, leg=99 -> 400)', async () => {
    const badLeg = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=sb-to-south-pacific&leg=99',
        'GET'
      )
    );
    expect(badLeg.status).toBe(400);

    const badVoyage = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=__proto__',
        'GET'
      )
    );
    expect(badVoyage.status).toBe(400);

    // Explicitly passed empty or whitespace-only ?leg= MUST return 400 (while omitted leg returns 200)
    const emptyLeg = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=sb-to-south-pacific&leg=',
        'GET'
      )
    );
    expect(emptyLeg.status).toBe(400);

    const spaceLeg = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=sb-to-south-pacific&leg=%20%20',
        'GET'
      )
    );
    expect(spaceLeg.status).toBe(400);
  });

  it('rejects unknown voyageId, > 64 KB UTF-8 body (413), all 13 Object.prototype keys (400), and out-of-range update_watch_config legNumber (400)', async () => {
    const crew = await signupCrew('watchcap', 'Watch Captain', '10.94.0.10');

    // Unknown voyageId -> 400
    const unknownRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'toggle_item',
          voyageId: 'nonexistent-voyage-xyz',
          itemId: 'core:ditch-bag',
          checked: true,
        },
        { cookie: crew.cookie }
      )
    );
    expect(unknownRes.status).toBe(400);

    // > 64 KB UTF-8 payload -> 413
    const hugeDetail = 'x'.repeat(66 * 1024);
    const oversizedRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        undefined,
        {
          cookie: crew.cookie,
          rawBody: JSON.stringify({
            action: 'add_custom_item',
            voyageId: 'sb-to-south-pacific',
            item: { bucket: 'T-48h', title: 'Big', detail: hugeDetail },
          }),
        }
      )
    );
    expect(oversizedRes.status).toBe(413);

    // All 13 Object.prototype keys rejected case-insensitively -> 400
    for (const key of ALL_13_PROTO_KEYS) {
      const rawBody = `{"action":"toggle_item","voyageId":"sb-to-south-pacific","itemId":"core:ditch-bag","checked":true,"${key}":{"polluted":true}}`;
      const protoRes = await readinessPUT(
        makeReq('http://localhost:3000/api/voyages/readiness', 'PUT', undefined, {
          cookie: crew.cookie,
          rawBody,
        })
      );
      expect(protoRes.status).toBe(400);

      const upperBody = `{"action":"toggle_item","voyageId":"sb-to-south-pacific","itemId":"core:ditch-bag","checked":true,"${key.toUpperCase()}":{"polluted":true}}`;
      const upperRes = await readinessPUT(
        makeReq('http://localhost:3000/api/voyages/readiness', 'PUT', undefined, {
          cookie: crew.cookie,
          rawBody: upperBody,
        })
      );
      expect(upperRes.status).toBe(400);
    }

    // Out-of-range legNumber for a shorter voyage (sb-to-south-pacific has 4 legs)
    const badLegRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'update_watch_config',
          voyageId: 'sb-to-south-pacific',
          legNumber: 12,
          watchConfig: {
            legNumber: 12,
            system: 'swedish-watch',
            watchstanders: ['Jeff', 'Kevin', 'Maya'],
            doggedWatches: true,
            skipperFloat: false,
            timezoneOffsetHours: -10,
            includeMaybeCrew: false,
          },
        },
        { cookie: crew.cookie }
      )
    );
    expect(badLegRes.status).toBe(400);
  });

  it('merges concurrent multi-crew toggle_item deltas without lost updates and enforces server-side @handle stamping', async () => {
    const alice = await signupCrew('alice_nav', 'Alice Navigator', '10.94.0.21');
    const bob = await signupCrew('bob_helm', 'Bob Helmsman', '10.94.0.22');

    // Alice checks core:ditch-bag while attempting to forge checkedByHandle & checkedAt
    const res1 = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'toggle_item',
          voyageId: 'sb-to-south-pacific',
          itemId: 'core:ditch-bag',
          checked: true,
          checkedByHandle: 'forged_skipper',
          checkedAt: '1999-01-01T00:00:00Z',
        },
        { cookie: alice.cookie }
      )
    );
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.voyageRow.checklistItems['core:ditch-bag'].checked).toBe(true);
    expect(data1.voyageRow.checklistItems['core:ditch-bag'].checkedByHandle).toBe(
      'alice_nav'
    );
    expect(data1.voyageRow.checklistItems['core:ditch-bag'].checkedAt).not.toBe(
      '1999-01-01T00:00:00Z'
    );

    // Bob checks clr:fiji-frcs-biosecurity via PATCH; Alice's checkmark & @handle MUST stay intact!
    const res2 = await readinessPATCH(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PATCH',
        {
          action: 'toggle_item',
          voyageId: 'sb-to-south-pacific',
          itemId: 'clr:fiji-frcs-biosecurity',
          checked: true,
        },
        { cookie: bob.cookie }
      )
    );
    expect(res2.status).toBe(200);
    const data2 = await res2.json();
    expect(data2.voyageRow.checklistItems['core:ditch-bag'].checked).toBe(true);
    expect(data2.voyageRow.checklistItems['core:ditch-bag'].checkedByHandle).toBe(
      'alice_nav'
    );
    expect(
      data2.voyageRow.checklistItems['clr:fiji-frcs-biosecurity'].checked
    ).toBe(true);
    expect(
      data2.voyageRow.checklistItems['clr:fiji-frcs-biosecurity'].checkedByHandle
    ).toBe('bob_helm');
  });

  it('serializes true concurrent Promise.all([PUT(alice, itemA), PATCH(bob, itemB)]) mutations without lost updates', async () => {
    const alice = await signupCrew('alice_conc', 'Alice Concurrent', '10.94.0.41');
    const bob = await signupCrew('bob_conc', 'Bob Concurrent', '10.94.0.42');

    const [resAlice, resBob] = await Promise.all([
      readinessPUT(
        makeReq(
          'http://localhost:3000/api/voyages/readiness',
          'PUT',
          {
            action: 'toggle_item',
            voyageId: 'maine-to-greenland',
            itemId: 'core:ditch-bag',
            checked: true,
          },
          { cookie: alice.cookie }
        )
      ),
      readinessPATCH(
        makeReq(
          'http://localhost:3000/api/voyages/readiness',
          'PATCH',
          {
            action: 'toggle_item',
            voyageId: 'maine-to-greenland',
            itemId: 'clr:greenland-arctic-command',
            checked: true,
          },
          { cookie: bob.cookie }
        )
      ),
    ]);

    expect(resAlice.status).toBe(200);
    expect(resBob.status).toBe(200);

    const finalGet = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=maine-to-greenland',
        'GET'
      )
    );
    expect(finalGet.status).toBe(200);
    const finalData = await finalGet.json();
    expect(finalData.voyageRow.checklistItems['core:ditch-bag']?.checked).toBe(
      true
    );
    expect(
      finalData.voyageRow.checklistItems['core:ditch-bag']?.checkedByHandle
    ).toBe('alice_conc');
    expect(
      finalData.voyageRow.checklistItems['clr:greenland-arctic-command']?.checked
    ).toBe(true);
    expect(
      finalData.voyageRow.checklistItems['clr:greenland-arctic-command']
        ?.checkedByHandle
    ).toBe('bob_conc');
  });

  it('rejects emoji-only add_custom_item titles (400, writes nothing) and NUL control bytes in itemId (400)', async () => {
    const crew = await signupCrew('san_crew', 'Sanitizer Crew', '10.94.0.43');

    // Emoji-only custom item -> 400 and nothing stored
    const emojiRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'add_custom_item',
          voyageId: 'sb-to-south-pacific',
          item: {
            bucket: 'T-48h',
            title: '🌊⛵',
            detail: '☑️',
          },
        },
        { cookie: crew.cookie }
      )
    );
    expect(emojiRes.status).toBe(400);

    const afterEmojiGet = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=sb-to-south-pacific',
        'GET'
      )
    );
    const afterEmojiData = await afterEmojiGet.json();
    expect(afterEmojiData.voyageRow.customItems).toEqual([]);

    // NUL byte in itemId -> 400 (prevents PostgreSQL jsonb 22P05 crash)
    const nulRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'toggle_item',
          voyageId: 'sb-to-south-pacific',
          itemId: 'core:ditch\u0000bag',
          checked: true,
        },
        { cookie: crew.cookie }
      )
    );
    expect(nulRes.status).toBe(400);

    // Note with emojis/control chars is sanitized cleanly before persistence
    const noteRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'toggle_item',
          voyageId: 'sb-to-south-pacific',
          itemId: 'core:ditch-bag',
          checked: true,
          note: 'Packed\u0000flares 🌊',
        },
        { cookie: crew.cookie }
      )
    );
    expect(noteRes.status).toBe(200);
    const noteData = await noteRes.json();
    expect(noteData.voyageRow.checklistItems['core:ditch-bag'].note).toBe(
      'Packed flares'
    );
  });

  it('retries Supabase optimistic CAS conflict on updated_at and preserves concurrent rows', async () => {
    const crew = await signupCrew('cas_crew', 'CAS Crew', '10.94.0.44');

    // Stateful mock Supabase client simulating a 23505 insert race then an updated_at CAS retry
    let dbRow: Record<string, unknown> | null = null;
    let simulatedInsertConflictOnce = true;
    let simulatedCasMismatchOnce = true;

    const mockSupabase = {
      from: (table: string) => {
        if (table === 'crew_accounts') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: crew.crewId,
                    handle: crew.handle,
                    display_name: 'CAS Crew',
                    is_skipper: false,
                    avatar_color: '#1B576E',
                    created_at: '2026-12-26T00:00:00.000Z',
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        expect(table).toBe('voyage_readiness_state');
        return {
          select: () => ({
            eq: (_col1: string, _val1: unknown) => ({
              eq: (_col2: string, _val2: unknown) => ({
                maybeSingle: async () => ({
                  data: dbRow ? { ...dbRow } : null,
                  error: null,
                }),
              }),
              order: async () => ({
                data: dbRow ? [{ ...dbRow }] : [],
                error: null,
              }),
            }),
          }),
          insert: async (payload: Record<string, unknown>) => {
            if (simulatedInsertConflictOnce) {
              simulatedInsertConflictOnce = false;
              // Simulate another instance inserting concurrently with alice's checkmark
              dbRow = {
                id: 'row-1',
                voyage_id: payload.voyage_id,
                leg_number: payload.leg_number,
                watch_config: {},
                checklist_items: {
                  'core:ditch-bag': {
                    checked: true,
                    checkedByHandle: 'remote_alice',
                    checkedAt: '2026-12-26T10:00:00.000Z',
                  },
                },
                custom_items: [],
                updated_by_crew_id: 'remote-crew',
                updated_at: '2026-12-26T10:00:00.000Z',
              };
              return { error: { code: '23505', message: 'duplicate key value' } };
            }
            dbRow = { id: 'row-1', ...payload };
            return { error: null };
          },
          update: (payload: Record<string, unknown>) => ({
            eq: () => ({
              eq: () => ({
                eq: (_col: string, expectedUpdatedAt: string) => ({
                  select: async () => {
                    if (simulatedCasMismatchOnce && dbRow) {
                      simulatedCasMismatchOnce = false;
                      // Simulate concurrent update changing updated_at & adding another item
                      dbRow = {
                        ...dbRow,
                        checklist_items: {
                          ...(dbRow.checklist_items as Record<string, unknown>),
                          'core:watch-briefing-mob': {
                            checked: true,
                            checkedByHandle: 'remote_bob',
                            checkedAt: '2026-12-26T10:00:01.000Z',
                          },
                        },
                        updated_at: '2026-12-26T10:00:01.000Z',
                      };
                      return { data: [], error: null };
                    }
                    if (!dbRow || dbRow.updated_at !== expectedUpdatedAt) {
                      return { data: [], error: null };
                    }
                    dbRow = { ...dbRow, ...payload };
                    return { data: [{ id: dbRow.id }], error: null };
                  },
                }),
              }),
            }),
          }),
        };
      },
    };

    vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
      mockSupabase as unknown as ReturnType<
        typeof supabaseServer.getSupabaseServerClient
      >
    );

    const res = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'toggle_item',
          voyageId: 'sb-to-south-pacific',
          itemId: 'clr:fiji-frcs-biosecurity',
          checked: true,
        },
        { cookie: crew.cookie }
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('supabase');
    expect(data.voyageRow.checklistItems['core:ditch-bag'].checkedByHandle).toBe(
      'remote_alice'
    );
    expect(
      data.voyageRow.checklistItems['core:watch-briefing-mob'].checkedByHandle
    ).toBe('remote_bob');
    expect(
      data.voyageRow.checklistItems['clr:fiji-frcs-biosecurity'].checkedByHandle
    ).toBe('cas_crew');
  });

  it('persists per-leg watch configs, returns { voyageRow, legWatchConfigs } on GET omitting leg, enforces max 25 custom items, and isolates voyages', async () => {
    const crew = await signupCrew('crew_lead', 'Crew Lead', '10.94.0.31');

    // Update Leg 1 watch bill on sb-to-south-pacific
    const wbRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'update_watch_config',
          voyageId: 'sb-to-south-pacific',
          legNumber: 1,
          watchConfig: {
            legNumber: 1,
            system: 'two-person-watch',
            watchstanders: ['Jeff Burton', 'Kevin Brown', 'Crew Lead', 'Sarah'],
            doggedWatches: true,
            skipperFloat: false,
            timezoneOffsetHours: -9,
            includeMaybeCrew: true,
          },
        },
        { cookie: crew.cookie }
      )
    );
    expect(wbRes.status).toBe(200);

    // GET without leg returns both voyageRow (with selectedWatchLegNumber = 1) and legWatchConfigs['1']
    const getAll = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=sb-to-south-pacific',
        'GET'
      )
    );
    expect(getAll.status).toBe(200);
    const allData = await getAll.json();
    expect(allData.voyageRow.watchConfig.selectedWatchLegNumber).toBe(1);
    expect(allData.legWatchConfigs['1'].system).toBe('two-person-watch');
    expect(allData.legWatchConfigs['1'].timezoneOffsetHours).toBe(-9);

    // Different voyage stays isolated
    const otherRes = await readinessGET(
      makeReq(
        'http://localhost:3000/api/voyages/readiness?voyageId=maine-to-greenland',
        'GET'
      )
    );
    const otherData = await otherRes.json();
    expect(otherData.legWatchConfigs).toEqual({});

    // Add 25 custom items -> succeeds; 26th -> 400
    let lastCreatedId = '';
    for (let i = 1; i <= 25; i += 1) {
      const addRes = await readinessPUT(
        makeReq(
          'http://localhost:3000/api/voyages/readiness',
          'PUT',
          {
            action: 'add_custom_item',
            voyageId: 'sb-to-south-pacific',
            item: {
              bucket: 'T-12h',
              title: `Custom check ${i}`,
              detail: `Detail ${i}`,
            },
          },
          { cookie: crew.cookie }
        )
      );
      expect(addRes.status).toBe(200);
      const addData = await addRes.json();
      lastCreatedId =
        addData.voyageRow.customItems[addData.voyageRow.customItems.length - 1]
          .id;
    }

    const overflowRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'add_custom_item',
          voyageId: 'sb-to-south-pacific',
          item: {
            bucket: 'T-0h',
            title: 'Custom check 26 (over cap)',
            detail: '',
          },
        },
        { cookie: crew.cookie }
      )
    );
    expect(overflowRes.status).toBe(400);

    // Delete custom item works cleanly
    const delRes = await readinessPUT(
      makeReq(
        'http://localhost:3000/api/voyages/readiness',
        'PUT',
        {
          action: 'delete_custom_item',
          voyageId: 'sb-to-south-pacific',
          itemId: lastCreatedId,
        },
        { cookie: crew.cookie }
      )
    );
    expect(delRes.status).toBe(200);
    const delData = await delRes.json();
    expect(delData.voyageRow.customItems.length).toBe(24);
  });
});
