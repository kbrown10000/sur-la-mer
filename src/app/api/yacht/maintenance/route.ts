import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCrewFromRequest } from '@/lib/crew-auth';
import {
  MaintenanceStoreError,
  adjustSpareQuantity,
  getMaintenanceSnapshot,
  isForbiddenMaintenanceProtoKey,
  logMaintenanceService,
  parseSafeMaintenanceJsonBody,
  updateHourMeter,
  upsertMaintenanceTask,
  upsertSpareItem,
} from '@/lib/maintenance-store';
import { checkRateLimit, getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };
const MAX_BODY_BYTES = 64 * 1024;
const SLUG_KEY_REGEX = /^[a-z0-9][a-z0-9_-]{0,79}$/i;

const SafeKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine(
    (key) => SLUG_KEY_REGEX.test(key) && !isForbiddenMaintenanceProtoKey(key),
    { message: 'Key must be an alphanumeric slug (letters, numbers, -, _).' }
  );

const SystemIdSchema = z.enum([
  'sys-sails',
  'sys-engine',
  'sys-water',
  'sys-power',
  'sys-comms',
  'sys-safety',
]);

const MaintenanceMutationSchema = z
  .discriminatedUnion('action', [
    z.object({
      action: z.literal('update_hours'),
      meterKey: SafeKeySchema,
      currentHours: z.number().finite().min(0).max(100000),
      note: z.string().trim().max(180).nullable().optional(),
    }),
    z.object({
      action: z.literal('log_service'),
      taskKey: SafeKeySchema,
      hoursAtService: z.number().finite().min(0).max(100000).nullable().optional(),
      performedAt: z
        .string()
        .trim()
        .max(64)
        .refine((v) => Number.isFinite(Date.parse(v)), {
          message: 'Invalid performedAt timestamp.',
        })
        .nullable()
        .optional(),
      summary: z.string().trim().min(1).max(240),
      partsUsed: z.string().trim().max(240).nullable().optional(),
      decrementSpareKey: SafeKeySchema.nullable().optional(),
      decrementQty: z.number().int().min(1).max(999).nullable().optional(),
    }),
    z.object({
      action: z.literal('adjust_spare_qty'),
      spareKey: SafeKeySchema,
      delta: z.number().int().min(-9999).max(9999).optional(),
      quantityOnHand: z.number().int().min(0).max(9999).optional(),
    }),
    z.object({
      action: z.literal('upsert_task'),
      taskKey: SafeKeySchema,
      systemId: SystemIdSchema,
      title: z.string().trim().min(1).max(140),
      meterKey: SafeKeySchema.nullable().optional(),
      intervalHours: z.number().int().min(1).max(100000).nullable().optional(),
      intervalDays: z.number().int().min(1).max(3650).nullable().optional(),
      criticalForOffshore: z.boolean().default(true),
    }),
    z.object({
      action: z.literal('upsert_spare'),
      spareKey: SafeKeySchema,
      systemId: SystemIdSchema,
      name: z.string().trim().min(1).max(140),
      partNumber: z.string().trim().max(80).nullable().optional(),
      stowageLocation: z.string().trim().max(120).nullable().optional(),
      quantityOnHand: z.number().int().min(0).max(9999).optional(),
      minRequiredQty: z.number().int().min(0).max(9999),
      unit: z.string().trim().min(1).max(24).optional(),
      criticalForOffshore: z.boolean().default(true),
    }),
  ])
  .superRefine((data, ctx) => {
    if (data.action === 'upsert_task') {
      const hasMeter = Boolean(data.meterKey);
      const hasHours = data.intervalHours != null;
      const hasDays = data.intervalDays != null;
      if (hasHours && !hasMeter) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['intervalHours'],
          message: 'Hour-based maintenance intervals require a linked hour meter.',
        });
      }
      if (!((hasMeter && hasHours) || hasDays)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['intervalDays'],
          message:
            'Maintenance task must specify an hour interval with a linked meter or a calendar day interval.',
        });
      }
    }
  });

export async function GET() {
  try {
    const supabase = getSupabaseServerClient();
    const snapshot = await getMaintenanceSnapshot(supabase);
    return NextResponse.json(
      {
        success: true,
        ...snapshot,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('GET /api/yacht/maintenance failed:', err);
    return NextResponse.json(
      {
        success: false,
        message: 'Could not load ship maintenance ledger.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const crew = await getCrewFromRequest(req);
    if (!crew) {
      return NextResponse.json(
        {
          success: false,
          message: 'Crew sign-in required to update ship maintenance or spares.',
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    if (!checkRateLimit(`maint:${crew.id}`, 60, 10 * 60 * 1000)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Rate limit exceeded. Please wait before logging more updates.',
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    const bodyResult = await parseSafeMaintenanceJsonBody(req, MAX_BODY_BYTES);
    if (!bodyResult.ok) {
      return NextResponse.json(
        {
          success: false,
          message: bodyResult.message,
        },
        { status: bodyResult.status, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = MaintenanceMutationSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message ||
            'Invalid maintenance update payload.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const payload = parsed.data;
    const supabase = getSupabaseServerClient();
    const actor = {
      id: crew.id,
      handle: crew.handle,
      isSkipper: crew.isSkipper,
    };

    if (
      (payload.action === 'upsert_task' || payload.action === 'upsert_spare') &&
      !crew.isSkipper
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'Skipper privileges required to edit maintenance catalog items.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    let snapshot;
    let message = 'Ship maintenance ledger updated.';

    switch (payload.action) {
      case 'update_hours':
        snapshot = await updateHourMeter(supabase, {
          meterKey: payload.meterKey,
          currentHours: payload.currentHours,
          note: payload.note ?? null,
          actor,
        });
        message = 'Hour meter updated and logged.';
        break;
      case 'log_service':
        snapshot = await logMaintenanceService(supabase, {
          taskKey: payload.taskKey,
          hoursAtService: payload.hoursAtService ?? null,
          performedAt: payload.performedAt ?? null,
          summary: payload.summary,
          partsUsed: payload.partsUsed ?? null,
          decrementSpareKey: payload.decrementSpareKey ?? null,
          decrementQty: payload.decrementQty ?? null,
          actor,
        });
        message = 'Maintenance service logged.';
        break;
      case 'adjust_spare_qty':
        if (
          payload.delta === undefined &&
          payload.quantityOnHand === undefined
        ) {
          return NextResponse.json(
            {
              success: false,
              message:
                'Provide either delta or quantityOnHand when adjusting spares.',
            },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        snapshot = await adjustSpareQuantity(supabase, {
          spareKey: payload.spareKey,
          delta: payload.delta,
          quantityOnHand: payload.quantityOnHand,
          actor,
        });
        message = 'Spares ledger quantity updated.';
        break;
      case 'upsert_task':
        snapshot = await upsertMaintenanceTask(supabase, {
          taskKey: payload.taskKey,
          systemId: payload.systemId,
          title: payload.title,
          meterKey: payload.meterKey ?? null,
          intervalHours: payload.intervalHours ?? null,
          intervalDays: payload.intervalDays ?? null,
          criticalForOffshore: payload.criticalForOffshore,
          actor,
        });
        message = 'Maintenance task schedule saved.';
        break;
      case 'upsert_spare':
        snapshot = await upsertSpareItem(supabase, {
          spareKey: payload.spareKey,
          systemId: payload.systemId,
          name: payload.name,
          partNumber: payload.partNumber ?? null,
          stowageLocation: payload.stowageLocation ?? null,
          quantityOnHand: payload.quantityOnHand,
          minRequiredQty: payload.minRequiredQty,
          unit: payload.unit,
          criticalForOffshore: payload.criticalForOffshore,
          actor,
        });
        message = 'Spares ledger catalog item saved.';
        break;
    }

    return NextResponse.json(
      {
        success: true,
        message,
        ...snapshot,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof MaintenanceStoreError) {
      return NextResponse.json(
        {
          success: false,
          message: err.message,
        },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    console.error('POST /api/yacht/maintenance failed:', err);
    return NextResponse.json(
      {
        success: false,
        message: 'Could not save ship maintenance update.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
