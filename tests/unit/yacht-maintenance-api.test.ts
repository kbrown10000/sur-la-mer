import fs from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import {
  GET as maintenanceGET,
  POST as maintenancePOST,
} from '@/app/api/yacht/maintenance/route';
import {
  MAINTENANCE_FORBIDDEN_PROTO_KEYS,
  resetFallbackMaintenanceStoreForTests,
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
