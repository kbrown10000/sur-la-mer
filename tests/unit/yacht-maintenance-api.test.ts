import fs from 'fs';
import path from 'path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import {
  GET as maintenanceGET,
  POST as maintenancePOST,
} from '@/app/api/yacht/maintenance/route';
import {
  MAINTENANCE_FORBIDDEN_PROTO_KEYS,
  MaintenanceStoreError,
  adjustSpareQuantity,
  getMaintenanceSnapshot,
  logMaintenanceService,
  resetFallbackMaintenanceStoreForTests,
  updateHourMeter,
  upsertMaintenanceTask,
  upsertSpareItem,
} from '@/lib/maintenance-store';
import { resetFallbackPlannerStore } from '@/lib/planner-store';

function makeReq(
  url: string,
  opts: {
    method?: string;
    body?: unknown;
    rawBody?: string;
    cookie?: string;
    ip?: string;
  } = {}
): NextRequest {
  const headers = new Headers();
  headers.set('x-forwarded-for', opts.ip ?? '10.77.0.1');
  if (opts.cookie) headers.set('cookie', opts.cookie);

  const init: {
    method: string;
    headers: Headers;
    body?: string;
  } = {
    method: opts.method ?? 'GET',
    headers,
  };

  if (opts.rawBody !== undefined) {
    headers.set('content-type', 'application/json');
    init.body = opts.rawBody;
  } else if (opts.body !== undefined) {
    headers.set('content-type', 'application/json');
    init.body = JSON.stringify(opts.body);
  }

  return new NextRequest(`http://localhost:3000${url}`, init);
}

async function signup(
  handle: string,
  displayName: string,
  ip: string
): Promise<string> {
  const res = await signupPOST(
    makeReq('/api/crew/signup', {
      method: 'POST',
      ip,
      body: {
        handle,
        displayName,
        password: 'BlueDot2027!Password',
        inviteCode: 'bluedot27',
      },
    })
  );
  expect(res.status).toBe(201);
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(/slm_crew_session=([^;]+)/);
  expect(match).not.toBeNull();
  return `slm_crew_session=${match![1]}`;
}

describe('Ship Maintenance & Spares API (/api/yacht/maintenance)', () => {
  beforeEach(() => {
    resetFallbackPlannerStore();
    resetFallbackMaintenanceStoreForTests();
    if (globalThis.__surLaMerRateLimits instanceof Map) {
      globalThis.__surLaMerRateLimits.clear();
    }
  });

  it('serves public GET with no-store Cache-Control and nominal seeded snapshot', async () => {
    const res = await maintenanceGET();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store, max-age=0');

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.source).toBe('fallback');
    expect(data.meters).toHaveLength(3);
    expect(data.tasks).toHaveLength(10);
    expect(data.spares).toHaveLength(14);
    expect(data.summary.overdueTasksCount).toBe(0);
    expect(data.summary.lowSparesCount).toBe(0);
    expect(data.readinessAlerts).toEqual([]);
  });

  it('rejects unauthenticated guest POST with 401', async () => {
    const res = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        body: {
          action: 'update_hours',
          meterKey: 'yanmar-main',
          currentHours: 1450,
        },
      })
    );
    expect(res.status).toBe(401);
  });

  it('enforces crew vs skipper hour-meter guards, logs audit trail, and triggers overdue readiness alerts', async () => {
    const crewCookie = await signup('mate_alice', 'Alice Mate', '10.77.1.1');
    const skipperCookie = await signup('kevin', 'Captain Kevin', '10.77.1.2');

    // Crew can advance engine hours past 150h oil interval (1360 + 160 = 1520)
    const advanceRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        body: {
          action: 'update_hours',
          meterKey: 'yanmar-main',
          currentHours: 1520.5,
          note: 'Post-crossing motoring reading',
        },
      })
    );
    expect(advanceRes.status).toBe(200);
    const advanced = await advanceRes.json();
    expect(advanced.success).toBe(true);
    expect(advanced.summary.overdueTasksCount).toBeGreaterThanOrEqual(1);
    expect(
      advanced.readinessAlerts.some(
        (a: { id: string }) => a.id === 'maint:task:yanmar-oil-filter'
      )
    ).toBe(true);
    expect(advanced.logs[0].loggedByHandle).toBe('mate_alice');
    expect(advanced.logs[0].summary).toContain('1520.5 h');

    // Non-skipper crew CANNOT reduce meter hours (403)
    const rollbackDenied = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        body: {
          action: 'update_hours',
          meterKey: 'yanmar-main',
          currentHours: 1410.0,
        },
      })
    );
    expect(rollbackDenied.status).toBe(403);

    // Skipper CAN correct/reduce meter hours (200)
    const rollbackOk = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: skipperCookie,
        body: {
          action: 'update_hours',
          meterKey: 'yanmar-main',
          currentHours: 1515.0,
          note: 'Corrected reading against tachometer log',
        },
      })
    );
    expect(rollbackOk.status).toBe(200);
    const rolled = await rollbackOk.json();
    const yanmar = rolled.meters.find(
      (m: { meterKey: string }) => m.meterKey === 'yanmar-main'
    );
    expect(yanmar.currentHours).toBe(1515.0);
  });

  it('logs service, clears overdue state, bumps meter if higher, and decrements selected spare stock (clamped >= 0)', async () => {
    const crewCookie = await signup('crew_sam', 'Sam Crew', '10.77.2.1');

    // Push Yanmar hours to trigger overdue oil change
    await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        body: {
          action: 'update_hours',
          meterKey: 'yanmar-main',
          currentHours: 1525.0,
        },
      })
    );

    // Log service at 1530.0 h and decrement 2x yanmar oil filters (4 -> 2, below min 3!)
    const svcRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        body: {
          action: 'log_service',
          taskKey: 'yanmar-oil-filter',
          hoursAtService: 1530.0,
          summary: 'Completed 150h oil & filter service underway prep',
          decrementSpareKey: 'yanmar-oil-filter-129150',
          decrementQty: 2,
        },
      })
    );
    expect(svcRes.status).toBe(200);
    const svcData = await svcRes.json();

    // Meter bumped to 1530.0
    const yanmar = svcData.meters.find(
      (m: { meterKey: string }) => m.meterKey === 'yanmar-main'
    );
    expect(yanmar.currentHours).toBe(1530.0);

    // Oil change task is back to nominal
    const oilTask = svcData.tasks.find(
      (t: { taskKey: string }) => t.taskKey === 'yanmar-oil-filter'
    );
    expect(oilTask.status).toBe('ok');
    expect(oilTask.lastServiceHours).toBe(1530.0);

    // Spare decremented from 4 -> 2 (min 3 -> low stock readiness alert emitted!)
    const oilFilterSpare = svcData.spares.find(
      (s: { spareKey: string }) => s.spareKey === 'yanmar-oil-filter-129150'
    );
    expect(oilFilterSpare.quantityOnHand).toBe(2);
    expect(oilFilterSpare.stockStatus).toBe('low');
    expect(
      svcData.readinessAlerts.some(
        (a: { id: string }) => a.id === 'maint:spare:yanmar-oil-filter-129150'
      )
    ).toBe(true);

    // Adjusting via large negative delta clamps safely at 0
    const clampRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        body: {
          action: 'adjust_spare_qty',
          spareKey: 'yanmar-oil-filter-129150',
          delta: -50,
        },
      })
    );
    expect(clampRes.status).toBe(200);
    const clampedData = await clampRes.json();
    const zeroSpare = clampedData.spares.find(
      (s: { spareKey: string }) => s.spareKey === 'yanmar-oil-filter-129150'
    );
    expect(zeroSpare.quantityOnHand).toBe(0);
    expect(zeroSpare.stockStatus).toBe('out');
  });

  it('restricts upsert_task and upsert_spare to skippers (403 for crew, 200 for skipper)', async () => {
    const crewCookie = await signup('deckhand_lee', 'Lee', '10.77.3.1');
    const skipperCookie = await signup('kevin', 'Captain Kevin', '10.77.3.2');

    const crewTaskRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        body: {
          action: 'upsert_task',
          taskKey: 'heat-exchanger-flush',
          systemId: 'sys-engine',
          title: 'Heat Exchanger Acid Flush',
          meterKey: 'yanmar-main',
          intervalHours: 500,
          intervalDays: 730,
          criticalForOffshore: true,
        },
      })
    );
    expect(crewTaskRes.status).toBe(403);

    const crewSpareRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        body: {
          action: 'upsert_spare',
          spareKey: 'coolant-glycol-5l',
          systemId: 'sys-engine',
          name: 'Extended-Life Marine Coolant (5L)',
          minRequiredQty: 1,
          quantityOnHand: 2,
          criticalForOffshore: false,
        },
      })
    );
    expect(crewSpareRes.status).toBe(403);

    const skipperTaskRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: skipperCookie,
        body: {
          action: 'upsert_task',
          taskKey: 'heat-exchanger-flush',
          systemId: 'sys-engine',
          title: 'Heat Exchanger Acid Flush',
          meterKey: 'yanmar-main',
          intervalHours: 500,
          intervalDays: 730,
          criticalForOffshore: true,
        },
      })
    );
    expect(skipperTaskRes.status).toBe(200);
    const taskData = await skipperTaskRes.json();
    expect(
      taskData.tasks.some(
        (t: { taskKey: string }) => t.taskKey === 'heat-exchanger-flush'
      )
    ).toBe(true);

    const skipperSpareRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: skipperCookie,
        body: {
          action: 'upsert_spare',
          spareKey: 'coolant-glycol-5l',
          systemId: 'sys-engine',
          name: 'Extended-Life Marine Coolant (5L)',
          partNumber: 'YAN-COOL-5L',
          stowageLocation: 'Port Aft Lazarette',
          minRequiredQty: 1,
          quantityOnHand: 2,
          unit: 'jugs',
          criticalForOffshore: false,
        },
      })
    );
    expect(skipperSpareRes.status).toBe(200);
    const spareData = await skipperSpareRes.json();
    expect(
      spareData.spares.some(
        (s: { spareKey: string }) => s.spareKey === 'coolant-glycol-5l'
      )
    ).toBe(true);
  });

  it('rejects all 13 prototype-pollution keys case-insensitively (400) and payloads > 64 KB (413)', async () => {
    const crewCookie = await signup('sec_tester', 'Sec Tester', '10.77.4.1');

    expect(MAINTENANCE_FORBIDDEN_PROTO_KEYS.size).toBe(13);

    for (const protoKey of Array.from(MAINTENANCE_FORBIDDEN_PROTO_KEYS)) {
      // Test both exact and uppercase case-insensitive variants
      for (const variant of [protoKey, protoKey.toUpperCase()]) {
        const rawBody = `{"action":"adjust_spare_qty","spareKey":"racor-2010pm-or","delta":1,"nested":{"${variant}":true}}`;
        const res = await maintenancePOST(
          makeReq('/api/yacht/maintenance', {
            method: 'POST',
            cookie: crewCookie,
            rawBody,
          })
        );
        expect(res.status).toBe(400);
      }
    }

    // 64 KB payload cap -> 413
    const hugeNote = 'A'.repeat(65 * 1024);
    const oversizedRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        rawBody: JSON.stringify({
          action: 'update_hours',
          meterKey: 'yanmar-main',
          currentHours: 1425,
          note: hugeNote,
        }),
      })
    );
    expect(oversizedRes.status).toBe(413);
  });

  it('enforces per-crew rate limit (429 after 60 writes in window)', async () => {
    const crewCookie = await signup('rate_tester', 'Rate Tester', '10.77.5.1');
    for (let i = 0; i < 60; i += 1) {
      const res = await maintenancePOST(
        makeReq('/api/yacht/maintenance', {
          method: 'POST',
          cookie: crewCookie,
          body: {
            action: 'adjust_spare_qty',
            spareKey: 'racor-2010pm-or',
            quantityOnHand: 6,
          },
        })
      );
      expect(res.status).toBe(200);
    }

    const limitedRes = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: crewCookie,
        body: {
          action: 'adjust_spare_qty',
          spareKey: 'racor-2010pm-or',
          quantityOnHand: 6,
        },
      })
    );
    expect(limitedRes.status).toBe(429);
  });

  it('rejects meterless hour-interval tasks via POST /api/yacht/maintenance with HTTP 400', async () => {
    const skipperCookie = await signup('kevin', 'Captain Kevin', '10.77.6.1');

    const meterlessOnlyHours = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: skipperCookie,
        body: {
          action: 'upsert_task',
          taskKey: 'broken-meterless-hours',
          systemId: 'sys-engine',
          title: 'Meterless Hour Interval Task',
          meterKey: null,
          intervalHours: 250,
          intervalDays: null,
          criticalForOffshore: true,
        },
      })
    );
    expect(meterlessOnlyHours.status).toBe(400);
    const body1 = await meterlessOnlyHours.json();
    expect(body1.message).toContain('linked hour meter');

    const meterlessDual = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: skipperCookie,
        body: {
          action: 'upsert_task',
          taskKey: 'broken-meterless-dual',
          systemId: 'sys-engine',
          title: 'Meterless Dual Interval Task',
          meterKey: null,
          intervalHours: 250,
          intervalDays: 365,
          criticalForOffshore: true,
        },
      })
    );
    expect(meterlessDual.status).toBe(400);

    const noActiveInterval = await maintenancePOST(
      makeReq('/api/yacht/maintenance', {
        method: 'POST',
        cookie: skipperCookie,
        body: {
          action: 'upsert_task',
          taskKey: 'empty-interval-task',
          systemId: 'sys-engine',
          title: 'No Active Interval',
          meterKey: 'yanmar-main',
          intervalHours: null,
          intervalDays: null,
          criticalForOffshore: false,
        },
      })
    );
    expect(noActiveInterval.status).toBe(400);
  });
});

interface MockSupabaseHarnessOptions {
  delayMs?: number;
  failOn?: (
    op: 'select' | 'insert' | 'update' | 'upsert',
    table: string
  ) => string | null;
  onBeforeUpdate?: (
    table: string,
    rows: Record<string, unknown>[],
    filters: Array<{ col: string; val: unknown }>
  ) => void;
}

function createSchemaFaithfulMockSupabase(
  options: MockSupabaseHarnessOptions = {}
) {
  const tables: Record<string, Record<string, unknown>[]> = {
    vessel_hour_meters: [],
    vessel_maintenance_tasks: [],
    vessel_maintenance_logs: [],
    vessel_spares_ledger: [],
  };
  let uuidSeq = 100;

  const waitDelay = async () => {
    if (options.delayMs && options.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, options.delayMs));
    }
  };

  const client = {
    from(table: string) {
      const getTable = () => {
        if (!tables[table]) tables[table] = [];
        return tables[table];
      };

      return {
        select(_cols?: string) {
          const filters: Array<{ col: string; val: unknown }> = [];
          let orderCol: string | null = null;
          let orderAsc = true;
          let limitCount: number | null = null;
          let singleMode = false;

          const execute = async () => {
            await waitDelay();
            const failMsg = options.failOn?.('select', table);
            if (failMsg) {
              return { data: null, error: { message: failMsg } };
            }
            let rows = getTable().filter((row) =>
              filters.every((f) => row[f.col] === f.val)
            );
            if (orderCol) {
              const col = orderCol;
              rows = [...rows].sort((a, b) => {
                const av = String(a[col] ?? '');
                const bv = String(b[col] ?? '');
                return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
              });
            }
            if (limitCount !== null) {
              rows = rows.slice(0, limitCount);
            }
            const cloned = rows.map((r) => ({ ...r }));
            if (singleMode) {
              return { data: cloned[0] ?? null, error: null };
            }
            return { data: cloned, error: null };
          };

          const builder = {
            eq(col: string, val: unknown) {
              filters.push({ col, val });
              return builder;
            },
            order(col: string, opts?: { ascending?: boolean }) {
              orderCol = col;
              orderAsc = opts?.ascending !== false;
              return builder;
            },
            limit(n: number) {
              limitCount = n;
              return builder;
            },
            maybeSingle() {
              singleMode = true;
              return execute();
            },
            then<TResult1 = unknown, TResult2 = never>(
              onfulfilled?:
                | ((value: {
                    data: Record<string, unknown>[] | null;
                    error: { message: string } | null;
                  }) => TResult1 | PromiseLike<TResult1>)
                | null,
              onrejected?:
                | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
                | null
            ) {
              return execute().then(
                onfulfilled as never,
                onrejected as never
              );
            },
          };
          return builder;
        },

        async insert(payload: Record<string, unknown> | Record<string, unknown>[]) {
          await waitDelay();
          const failMsg = options.failOn?.('insert', table);
          if (failMsg) {
            return { data: null, error: { message: failMsg } };
          }
          const rows = Array.isArray(payload) ? payload : [payload];
          const target = getTable();
          for (const raw of rows) {
            const nextId =
              typeof raw.id === 'string'
                ? raw.id
                : `00000000-0000-4000-8000-${String(++uuidSeq).padStart(12, '0')}`;
            target.push({ id: nextId, ...raw });
          }
          return { data: rows, error: null };
        },

        async upsert(
          payload: Record<string, unknown> | Record<string, unknown>[],
          opts?: { onConflict?: string; ignoreDuplicates?: boolean }
        ) {
          await waitDelay();
          const failMsg = options.failOn?.('upsert', table);
          if (failMsg) {
            return { data: null, error: { message: failMsg } };
          }
          const conflictCol = opts?.onConflict ?? 'id';
          const ignoreDuplicates = Boolean(opts?.ignoreDuplicates);
          const rows = Array.isArray(payload) ? payload : [payload];
          const target = getTable();
          for (const raw of rows) {
            const matchIdx = target.findIndex(
              (existing) => existing[conflictCol] === raw[conflictCol]
            );
            if (matchIdx >= 0) {
              if (!ignoreDuplicates) {
                target[matchIdx] = { ...target[matchIdx], ...raw };
              }
            } else {
              const nextId =
                typeof raw.id === 'string'
                  ? raw.id
                  : `00000000-0000-4000-8000-${String(++uuidSeq).padStart(12, '0')}`;
              target.push({ id: nextId, ...raw });
            }
          }
          return { data: rows, error: null };
        },

        update(patch: Record<string, unknown>) {
          const filters: Array<{ col: string; val: unknown }> = [];
          let selectRequested = false;

          const execute = async () => {
            await waitDelay();
            const failMsg = options.failOn?.('update', table);
            if (failMsg) {
              return { data: null, error: { message: failMsg } };
            }
            const target = getTable();
            options.onBeforeUpdate?.(table, target, filters);
            const matched: Record<string, unknown>[] = [];
            for (let i = 0; i < target.length; i += 1) {
              if (filters.every((f) => target[i][f.col] === f.val)) {
                target[i] = { ...target[i], ...patch };
                matched.push({ ...target[i] });
              }
            }
            return {
              data: selectRequested ? matched : null,
              error: null,
            };
          };

          const builder = {
            eq(col: string, val: unknown) {
              filters.push({ col, val });
              return builder;
            },
            select(_cols?: string) {
              selectRequested = true;
              return execute();
            },
            then<TResult1 = unknown, TResult2 = never>(
              onfulfilled?:
                | ((value: {
                    data: Record<string, unknown>[] | null;
                    error: { message: string } | null;
                  }) => TResult1 | PromiseLike<TResult1>)
                | null,
              onrejected?:
                | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
                | null
            ) {
              return execute().then(
                onfulfilled as never,
                onrejected as never
              );
            },
          };
          return builder;
        },
      };
    },
  };

  return {
    client: client as unknown as SupabaseClient,
    tables,
  };
}

describe('Maintenance Store — Mocked Supabase Parity, Concurrency, CAS & Fail-Closed Guards', () => {
  const skipperActor = { id: 'skipper-1', handle: 'kevin', isSkipper: true };
  const crewActor = { id: 'crew-1', handle: 'mate_sam', isSkipper: false };

  beforeEach(() => {
    resetFallbackMaintenanceStoreForTests();
  });

  it('initializes last_service_hours to meterRow.current_hours in Supabase for new meter-linked tasks AND upgraded calendar-only tasks (status ok, 0 overdue)', async () => {
    const { client } = createSchemaFaithfulMockSupabase();

    // 1. Brand-new meter-linked task
    const snap1 = await upsertMaintenanceTask(client, {
      taskKey: 'new-yanmar-heat-exchanger',
      systemId: 'sys-engine',
      title: 'Heat Exchanger Descale',
      meterKey: 'yanmar-main',
      intervalHours: 500,
      intervalDays: 365,
      criticalForOffshore: true,
      actor: skipperActor,
    });
    expect(snap1.source).toBe('supabase');
    const created = snap1.tasks.find(
      (t) => t.taskKey === 'new-yanmar-heat-exchanger'
    );
    expect(created).toBeDefined();
    expect(created!.lastServiceHours).toBe(1420.0);
    expect(created!.status).toBe('ok');
    expect(snap1.summary.overdueTasksCount).toBe(0);

    // 2. Existing calendar-only task upgraded to link to a meter
    const snap2 = await upsertMaintenanceTask(client, {
      taskKey: 'rigging-standing-inspection',
      systemId: 'sys-sails',
      title: 'Standing Rigging & Auxiliary Engine Check',
      meterKey: 'yanmar-main',
      intervalHours: 250,
      intervalDays: 180,
      criticalForOffshore: true,
      actor: skipperActor,
    });
    const upgraded = snap2.tasks.find(
      (t) => t.taskKey === 'rigging-standing-inspection'
    );
    expect(upgraded).toBeDefined();
    expect(upgraded!.lastServiceHours).toBe(1420.0);
    expect(upgraded!.status).toBe('ok');
    expect(snap2.summary.overdueTasksCount).toBe(0);

    // 3. Fallback parity check for upgrading an existing calendar-only task
    const fallbackUpgradedSnap = await upsertMaintenanceTask(null, {
      taskKey: 'rigging-standing-inspection',
      systemId: 'sys-sails',
      title: 'Standing Rigging & Auxiliary Engine Check',
      meterKey: 'yanmar-main',
      intervalHours: 250,
      intervalDays: 180,
      criticalForOffshore: true,
      actor: skipperActor,
    });
    const fallbackUpgraded = fallbackUpgradedSnap.tasks.find(
      (t) => t.taskKey === 'rigging-standing-inspection'
    );
    expect(fallbackUpgraded!.lastServiceHours).toBe(1420.0);
    expect(fallbackUpgraded!.status).toBe('ok');
  });

  it('deduplicates 3 concurrent cold-boot getMaintenanceSnapshot calls to strictly 3 baseline log rows', async () => {
    const { client, tables } = createSchemaFaithfulMockSupabase({ delayMs: 15 });

    const [s1, s2, s3] = await Promise.all([
      getMaintenanceSnapshot(client),
      getMaintenanceSnapshot(client),
      getMaintenanceSnapshot(client),
    ]);

    expect(s1.source).toBe('supabase');
    expect(s2.source).toBe('supabase');
    expect(s3.source).toBe('supabase');
    expect(tables.vessel_maintenance_logs).toHaveLength(3);
    expect(s1.logs).toHaveLength(3);
    expect(tables.vessel_maintenance_logs.map((r) => r.id)).toEqual([
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000003',
    ]);
  });

  it('fails closed with MaintenanceStoreError(503) on Supabase errors and never falls back to memory or allows non-skipper rollback', async () => {
    // Seed first so tables exist, then inject failures
    let failMode: 'none' | 'select-meter' | 'update-meter' | 'insert-log' = 'none';
    const { client } = createSchemaFaithfulMockSupabase({
      failOn(op, table) {
        if (failMode === 'select-meter' && op === 'select' && table === 'vessel_hour_meters') {
          return 'Simulated select timeout';
        }
        if (failMode === 'update-meter' && op === 'update' && table === 'vessel_hour_meters') {
          return 'Simulated update deadlock';
        }
        if (failMode === 'insert-log' && op === 'insert' && table === 'vessel_maintenance_logs') {
          return 'Simulated log insert error';
        }
        return null;
      },
    });

    await getMaintenanceSnapshot(client);

    // Fetch error while non-skipper attempts rollback -> MUST fail closed 503 (never fallback!)
    failMode = 'select-meter';
    await expect(
      updateHourMeter(client, {
        meterKey: 'yanmar-main',
        currentHours: 1000.0,
        actor: crewActor,
      })
    ).rejects.toMatchObject({
      name: 'MaintenanceStoreError',
      status: 503,
    });

    // Update error -> MUST fail closed 503
    failMode = 'update-meter';
    await expect(
      updateHourMeter(client, {
        meterKey: 'yanmar-main',
        currentHours: 1450.0,
        actor: crewActor,
      })
    ).rejects.toMatchObject({
      name: 'MaintenanceStoreError',
      status: 503,
    });

    // Audit log insert error -> MUST fail closed 503
    failMode = 'insert-log';
    await expect(
      updateHourMeter(client, {
        meterKey: 'yanmar-main',
        currentHours: 1460.0,
        actor: crewActor,
      })
    ).rejects.toMatchObject({
      name: 'MaintenanceStoreError',
      status: 503,
    });
  });

  it('retries optimistic CAS cleanly on 1 transient conflict and throws 409 when all 3 attempts conflict', async () => {
    // 1. Transient conflict on adjustSpareQuantity (delta mode)
    let transientFired = false;
    const h1 = createSchemaFaithfulMockSupabase({
      onBeforeUpdate(table, rows, filters) {
        if (
          !transientFired &&
          table === 'vessel_spares_ledger' &&
          filters.some((f) => f.col === 'quantity_on_hand')
        ) {
          transientFired = true;
          const row = rows.find((r) => r.spare_key === 'racor-2010pm-or');
          if (row) {
            // Concurrent writer reduced stock from 6 -> 5 before our CAS update lands
            row.quantity_on_hand = 5;
          }
        }
      },
    });
    await getMaintenanceSnapshot(h1.client);

    const adjusted = await adjustSpareQuantity(h1.client, {
      spareKey: 'racor-2010pm-or',
      delta: -1,
      actor: crewActor,
    });
    const racor = adjusted.spares.find((s) => s.spareKey === 'racor-2010pm-or');
    // Retried against latest value 5 -> 5 - 1 = 4
    expect(racor!.quantityOnHand).toBe(4);

    // 2. Persistent conflict on adjustSpareQuantity -> exhausts 3 CAS attempts -> 409
    let conflictCount = 0;
    const h2 = createSchemaFaithfulMockSupabase({
      onBeforeUpdate(table, rows, filters) {
        if (
          table === 'vessel_spares_ledger' &&
          filters.some((f) => f.col === 'quantity_on_hand')
        ) {
          conflictCount += 1;
          const row = rows.find((r) => r.spare_key === 'racor-2010pm-or');
          if (row) {
            row.quantity_on_hand = Number(row.quantity_on_hand) + 1;
          }
        }
      },
    });
    await getMaintenanceSnapshot(h2.client);

    await expect(
      adjustSpareQuantity(h2.client, {
        spareKey: 'racor-2010pm-or',
        delta: -1,
        actor: crewActor,
      })
    ).rejects.toMatchObject({
      name: 'MaintenanceStoreError',
      status: 409,
    });
    expect(conflictCount).toBe(3);

    // 3. Transient conflict on logMaintenanceService (decrementSpareKey)
    let logTransientFired = false;
    const h3 = createSchemaFaithfulMockSupabase({
      onBeforeUpdate(table, rows, filters) {
        if (
          !logTransientFired &&
          table === 'vessel_spares_ledger' &&
          filters.some((f) => f.col === 'quantity_on_hand')
        ) {
          logTransientFired = true;
          const row = rows.find(
            (r) => r.spare_key === 'yanmar-oil-filter-129150'
          );
          if (row) row.quantity_on_hand = 3;
        }
      },
    });
    await getMaintenanceSnapshot(h3.client);

    const svcSnap = await logMaintenanceService(h3.client, {
      taskKey: 'yanmar-oil-filter',
      hoursAtService: 1430.0,
      summary: 'Oil and filter service after transient CAS retry',
      decrementSpareKey: 'yanmar-oil-filter-129150',
      decrementQty: 1,
      actor: crewActor,
    });
    const oilFilter = svcSnap.spares.find(
      (s) => s.spareKey === 'yanmar-oil-filter-129150'
    );
    expect(oilFilter!.quantityOnHand).toBe(2);

    // 4. Persistent conflict on logMaintenanceService -> 409 and task/log untouched
    const h4 = createSchemaFaithfulMockSupabase({
      onBeforeUpdate(table, rows, filters) {
        if (
          table === 'vessel_spares_ledger' &&
          filters.some((f) => f.col === 'quantity_on_hand')
        ) {
          const row = rows.find(
            (r) => r.spare_key === 'yanmar-oil-filter-129150'
          );
          if (row) row.quantity_on_hand = Number(row.quantity_on_hand) + 1;
        }
      },
    });
    await getMaintenanceSnapshot(h4.client);
    const logsBefore = h4.tables.vessel_maintenance_logs.length;

    await expect(
      logMaintenanceService(h4.client, {
        taskKey: 'yanmar-oil-filter',
        hoursAtService: 1435.0,
        summary: 'Should abort on 409 spare conflict',
        decrementSpareKey: 'yanmar-oil-filter-129150',
        decrementQty: 1,
        actor: crewActor,
      })
    ).rejects.toMatchObject({
      name: 'MaintenanceStoreError',
      status: 409,
    });
    expect(h4.tables.vessel_maintenance_logs).toHaveLength(logsBefore);
  });

  it('enforces store-layer 403 skipper guards on upsertMaintenanceTask and upsertSpareItem', async () => {
    const { client } = createSchemaFaithfulMockSupabase();

    for (const db of [null, client]) {
      await expect(
        upsertMaintenanceTask(db, {
          taskKey: 'unauthorized-task',
          systemId: 'sys-engine',
          title: 'Unauthorized Task',
          meterKey: 'yanmar-main',
          intervalHours: 250,
          intervalDays: 365,
          criticalForOffshore: true,
          actor: crewActor,
        })
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof MaintenanceStoreError && err.status === 403
      );

      await expect(
        upsertSpareItem(db, {
          spareKey: 'unauthorized-spare',
          systemId: 'sys-engine',
          name: 'Unauthorized Spare',
          minRequiredQty: 1,
          quantityOnHand: 1,
          criticalForOffshore: true,
          actor: crewActor,
        })
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof MaintenanceStoreError && err.status === 403
      );
    }
  });
});

describe('SQL Migration & RLS Audit (20261227000000_ship_maintenance_spares.sql)', () => {
  const migrationPath = path.join(
    process.cwd(),
    'supabase/migrations/20261227000000_ship_maintenance_spares.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');
  const executableSql = sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .toLowerCase();

  const TABLES = [
    'public.vessel_hour_meters',
    'public.vessel_maintenance_tasks',
    'public.vessel_maintenance_logs',
    'public.vessel_spares_ledger',
  ];

  it('defines all 4 operational tables idempotently with RLS enabled and index on logs', () => {
    for (const table of TABLES) {
      expect(executableSql).toContain(`create table if not exists ${table}`);
      expect(executableSql).toContain(
        `alter table ${table} enable row level security;`
      );
      expect(executableSql).toMatch(
        new RegExp(
          `drop policy if exists\\s+"[^"]+"\\s+on\\s+${table.replace('.', '\\.')};`
        )
      );
      expect(executableSql).toMatch(
        new RegExp(
          `create policy\\s+"[^"]+"\\s+on\\s+${table.replace('.', '\\.')}\\s+for select\\s+to anon, authenticated\\s+using \\(true\\);`
        )
      );
    }

    expect(executableSql).toContain(
      'create index if not exists idx_vessel_maintenance_logs_performed_at'
    );
  });

  it('has ZERO direct INSERT/UPDATE/DELETE policies for anon/authenticated and NEVER touches voyage_route_votes', () => {
    expect(executableSql).not.toMatch(/for\s+(insert|update|delete|all)\b/);
    expect(sql.toLowerCase()).not.toContain('voyage_route_votes');
  });
});
