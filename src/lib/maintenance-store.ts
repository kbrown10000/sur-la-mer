import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  buildDefaultMaintenanceSeed,
  MAINTENANCE_SYSTEM_IDS,
} from '@/data/vessel-maintenance-seed';
import {
  cleanMaintenanceCopy,
  isValidMaintenanceSystemId,
  summarizeMaintenanceReadiness,
} from '@/lib/maintenance-math';
import type {
  MaintenanceSystemId,
  VesselHourMeter,
  VesselMaintenanceLog,
  VesselMaintenanceSnapshot,
  VesselMaintenanceTask,
  VesselSpareItem,
} from '@/types/maintenance';

interface FallbackMaintenanceStoreState {
  meters: Map<string, VesselHourMeter>;
  tasks: Map<string, VesselMaintenanceTask>;
  logs: VesselMaintenanceLog[];
  spares: Map<string, VesselSpareItem>;
  seeded: boolean;
}

type GlobalWithMaintenanceStore = typeof globalThis & {
  __surLaMerMaintenanceStore?: FallbackMaintenanceStoreState;
};

export class MaintenanceStoreError extends Error {
  status: 400 | 403 | 404 | 409;
  constructor(status: 400 | 403 | 404 | 409, message: string) {
    super(message);
    this.name = 'MaintenanceStoreError';
    this.status = status;
  }
}

function createEmptyStore(): FallbackMaintenanceStoreState {
  return {
    meters: new Map<string, VesselHourMeter>(),
    tasks: new Map<string, VesselMaintenanceTask>(),
    logs: [],
    spares: new Map<string, VesselSpareItem>(),
    seeded: false,
  };
}

function ensureFallbackStoreSeeded(
  store: FallbackMaintenanceStoreState,
  nowIso: string
): void {
  if (store.seeded) return;
  const seed = buildDefaultMaintenanceSeed(nowIso);
  for (const m of seed.meters) {
    store.meters.set(m.meterKey, { ...m });
  }
  for (const t of seed.tasks) {
    store.tasks.set(t.taskKey, { ...t });
  }
  for (const s of seed.spares) {
    store.spares.set(s.spareKey, { ...s });
  }
  store.logs = seed.logs.map((l) => ({ ...l }));
  store.seeded = true;
}

function getFallbackMaintenanceStore(
  nowIso: string = new Date().toISOString()
): FallbackMaintenanceStoreState {
  const g = globalThis as GlobalWithMaintenanceStore;
  if (!g.__surLaMerMaintenanceStore) {
    g.__surLaMerMaintenanceStore = createEmptyStore();
  }
  ensureFallbackStoreSeeded(g.__surLaMerMaintenanceStore, nowIso);
  return g.__surLaMerMaintenanceStore;
}

/**
 * Resets the standalone offline maintenance fallback store.
 * Standalone — zero circular import with src/lib/planner-store.ts.
 */
export function resetFallbackMaintenanceStoreForTests(): void {
  const g = globalThis as GlobalWithMaintenanceStore;
  g.__surLaMerMaintenanceStore = createEmptyStore();
}

export const MAINTENANCE_FORBIDDEN_PROTO_KEYS = new Set<string>([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'tolocalestring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

export function isForbiddenMaintenanceProtoKey(key: string): boolean {
  return MAINTENANCE_FORBIDDEN_PROTO_KEYS.has(key.toLowerCase());
}

/**
 * Parses a JSON request body with a strict UTF-8 byte cap (default 64 KB) and
 * rejects any of the 13 forbidden prototype-pollution object keys (case-insensitive)
 * during both JSON.parse reviver traversal and recursive object walk.
 */
export async function parseSafeMaintenanceJsonBody(
  req: Request,
  maxBytes: number = 64 * 1024
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; message: string }
> {
  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON request payload.' };
  }

  const byteLength = new TextEncoder().encode(rawText).length;
  if (byteLength > maxBytes) {
    return {
      ok: false,
      status: 413,
      message: `Request payload exceeds the ${Math.round(maxBytes / 1024)} KB limit.`,
    };
  }

  if (rawText.trim().length === 0) {
    return { ok: true, data: {} };
  }

  let forbiddenKeyFound = false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (key !== '' && isForbiddenMaintenanceProtoKey(key)) {
        forbiddenKeyFound = true;
      }
      return value;
    });
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON request payload.' };
  }

  if (forbiddenKeyFound) {
    return {
      ok: false,
      status: 400,
      message: 'Forbidden object key in JSON payload.',
    };
  }

  const stack: unknown[] = [parsed];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object') continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
    } else {
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (isForbiddenMaintenanceProtoKey(key)) {
          return {
            ok: false,
            status: 400,
            message: 'Forbidden object key in JSON payload.',
          };
        }
        stack.push((current as Record<string, unknown>)[key]);
      }
    }
  }

  return { ok: true, data: parsed };
}

function coerceSystemId(value: unknown): MaintenanceSystemId {
  return isValidMaintenanceSystemId(value) ? value : 'sys-engine';
}

function roundTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

function mapMeterRow(row: Record<string, unknown>): VesselHourMeter {
  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    meterKey: typeof row.meter_key === 'string' ? row.meter_key : 'yanmar-main',
    systemId: coerceSystemId(row.system_id),
    label: typeof row.label === 'string' ? cleanMaintenanceCopy(row.label, 120) : '',
    currentHours: roundTenth(Number(row.current_hours ?? 0)),
    updatedByCrewId:
      typeof row.updated_by_crew_id === 'string' ? row.updated_by_crew_id : null,
    updatedByHandle:
      typeof row.updated_by_handle === 'string' ? row.updated_by_handle : null,
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

function mapTaskRow(row: Record<string, unknown>): VesselMaintenanceTask {
  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    taskKey: typeof row.task_key === 'string' ? row.task_key : '',
    systemId: coerceSystemId(row.system_id),
    title: typeof row.title === 'string' ? cleanMaintenanceCopy(row.title, 140) : '',
    meterKey: typeof row.meter_key === 'string' ? row.meter_key : null,
    intervalHours:
      row.interval_hours !== null && row.interval_hours !== undefined
        ? Number(row.interval_hours)
        : null,
    intervalDays:
      row.interval_days !== null && row.interval_days !== undefined
        ? Number(row.interval_days)
        : null,
    lastServiceHours:
      row.last_service_hours !== null && row.last_service_hours !== undefined
        ? roundTenth(Number(row.last_service_hours))
        : null,
    lastServiceAt:
      typeof row.last_service_at === 'string' ? row.last_service_at : null,
    lastServiceNote:
      typeof row.last_service_note === 'string'
        ? cleanMaintenanceCopy(row.last_service_note, 300)
        : null,
    lastServicedByHandle:
      typeof row.last_serviced_by_handle === 'string'
        ? row.last_serviced_by_handle
        : null,
    criticalForOffshore: Boolean(row.critical_for_offshore),
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

function mapLogRow(row: Record<string, unknown>): VesselMaintenanceLog {
  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    taskKey: typeof row.task_key === 'string' ? row.task_key : null,
    systemId: coerceSystemId(row.system_id),
    meterKey: typeof row.meter_key === 'string' ? row.meter_key : null,
    hoursAtService:
      row.hours_at_service !== null && row.hours_at_service !== undefined
        ? roundTenth(Number(row.hours_at_service))
        : null,
    performedAt:
      typeof row.performed_at === 'string'
        ? row.performed_at
        : new Date().toISOString(),
    summary:
      typeof row.summary === 'string' ? cleanMaintenanceCopy(row.summary, 240) : '',
    partsUsed:
      typeof row.parts_used === 'string'
        ? cleanMaintenanceCopy(row.parts_used, 240)
        : null,
    loggedByCrewId:
      typeof row.logged_by_crew_id === 'string' ? row.logged_by_crew_id : null,
    loggedByHandle:
      typeof row.logged_by_handle === 'string' ? row.logged_by_handle : 'crew',
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
  };
}

function mapSpareRow(row: Record<string, unknown>): VesselSpareItem {
  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    spareKey: typeof row.spare_key === 'string' ? row.spare_key : '',
    systemId: coerceSystemId(row.system_id),
    name: typeof row.name === 'string' ? cleanMaintenanceCopy(row.name, 140) : '',
    partNumber:
      typeof row.part_number === 'string'
        ? cleanMaintenanceCopy(row.part_number, 80)
        : null,
    stowageLocation:
      typeof row.stowage_location === 'string'
        ? cleanMaintenanceCopy(row.stowage_location, 120)
        : null,
    quantityOnHand: Math.max(0, Math.round(Number(row.quantity_on_hand ?? 0))),
    minRequiredQty: Math.max(0, Math.round(Number(row.min_required_qty ?? 1))),
    unit:
      typeof row.unit === 'string'
        ? cleanMaintenanceCopy(row.unit, 24) || 'pcs'
        : 'pcs',
    criticalForOffshore: Boolean(row.critical_for_offshore),
    lastVerifiedAt:
      typeof row.last_verified_at === 'string' ? row.last_verified_at : null,
    updatedByHandle:
      typeof row.updated_by_handle === 'string' ? row.updated_by_handle : null,
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

const METER_ORDER = new Map<string, number>([
  ['yanmar-main', 0],
  ['aux-generator', 1],
  ['rainman-watermaker', 2],
]);

const SYSTEM_ORDER = new Map<MaintenanceSystemId, number>(
  MAINTENANCE_SYSTEM_IDS.map((id, idx) => [id, idx])
);

function sortMeters(meters: VesselHourMeter[]): VesselHourMeter[] {
  return [...meters].sort((a, b) => {
    const rankA = METER_ORDER.get(a.meterKey) ?? 99;
    const rankB = METER_ORDER.get(b.meterKey) ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return a.label.localeCompare(b.label);
  });
}

function sortTasks(tasks: VesselMaintenanceTask[]): VesselMaintenanceTask[] {
  return [...tasks].sort((a, b) => {
    const sysA = SYSTEM_ORDER.get(a.systemId) ?? 99;
    const sysB = SYSTEM_ORDER.get(b.systemId) ?? 99;
    if (sysA !== sysB) return sysA - sysB;
    return a.title.localeCompare(b.title);
  });
}

function sortSpares(spares: VesselSpareItem[]): VesselSpareItem[] {
  return [...spares].sort((a, b) => {
    const sysA = SYSTEM_ORDER.get(a.systemId) ?? 99;
    const sysB = SYSTEM_ORDER.get(b.systemId) ?? 99;
    if (sysA !== sysB) return sysA - sysB;
    return a.name.localeCompare(b.name);
  });
}

function sortLogsDesc(logs: VesselMaintenanceLog[]): VesselMaintenanceLog[] {
  return [...logs]
    .sort((a, b) => Date.parse(b.performedAt) - Date.parse(a.performedAt))
    .slice(0, 30);
}

function buildSnapshot(
  source: 'supabase' | 'fallback',
  meters: VesselHourMeter[],
  tasks: VesselMaintenanceTask[],
  logs: VesselMaintenanceLog[],
  spares: VesselSpareItem[],
  nowIso: string
): VesselMaintenanceSnapshot {
  const orderedMeters = sortMeters(meters);
  const orderedTasks = sortTasks(tasks);
  const orderedSpares = sortSpares(spares);
  const orderedLogs = sortLogsDesc(logs);
  const evaluated = summarizeMaintenanceReadiness(
    {
      meters: orderedMeters,
      tasks: orderedTasks,
      spares: orderedSpares,
    },
    nowIso
  );

  return {
    source,
    meters: orderedMeters,
    tasks: evaluated.evaluatedTasks,
    logs: orderedLogs,
    spares: evaluated.evaluatedSpares,
    summary: evaluated.summary,
    readinessAlerts: evaluated.readinessAlerts,
  };
}

/**
 * Idempotently seeds empty Supabase maintenance tables using onConflict upsert
 * (ignoreDuplicates: true) so first boot populates canonical SO 49 data without
 * ever clobbering existing crew-logged hours, tasks, or spares.
 */
async function ensureSupabaseTablesSeeded(
  supabase: SupabaseClient,
  nowIso: string
): Promise<boolean> {
  const [metersRes, tasksRes, sparesRes] = await Promise.all([
    supabase.from('vessel_hour_meters').select('meter_key').limit(1),
    supabase.from('vessel_maintenance_tasks').select('task_key').limit(1),
    supabase.from('vessel_spares_ledger').select('spare_key').limit(1),
  ]);

  if (metersRes.error || tasksRes.error || sparesRes.error) {
    return false;
  }

  const needsMeters = !metersRes.data || metersRes.data.length === 0;
  const needsTasks = !tasksRes.data || tasksRes.data.length === 0;
  const needsSpares = !sparesRes.data || sparesRes.data.length === 0;

  if (!needsMeters && !needsTasks && !needsSpares) {
    return true;
  }

  const seed = buildDefaultMaintenanceSeed(nowIso);

  // Seed meters FIRST because vessel_maintenance_tasks.meter_key references vessel_hour_meters(meter_key)
  if (needsMeters) {
    const meterRows = seed.meters.map((m) => ({
      meter_key: m.meterKey,
      system_id: m.systemId,
      label: m.label,
      current_hours: m.currentHours,
      updated_by_crew_id: null,
      updated_by_handle: m.updatedByHandle,
      updated_at: m.updatedAt,
    }));
    const { error } = await supabase
      .from('vessel_hour_meters')
      .upsert(meterRows, { onConflict: 'meter_key', ignoreDuplicates: true });
    if (error) return false;
  }

  if (needsTasks) {
    const taskRows = seed.tasks.map((t) => ({
      task_key: t.taskKey,
      system_id: t.systemId,
      title: t.title,
      meter_key: t.meterKey,
      interval_hours: t.intervalHours,
      interval_days: t.intervalDays,
      last_service_hours: t.lastServiceHours,
      last_service_at: t.lastServiceAt,
      last_service_note: t.lastServiceNote,
      last_serviced_by_handle: t.lastServicedByHandle,
      critical_for_offshore: t.criticalForOffshore,
      updated_at: t.updatedAt,
    }));
    const { error } = await supabase
      .from('vessel_maintenance_tasks')
      .upsert(taskRows, { onConflict: 'task_key', ignoreDuplicates: true });
    if (error) return false;
  }

  if (needsSpares) {
    const spareRows = seed.spares.map((s) => ({
      spare_key: s.spareKey,
      system_id: s.systemId,
      name: s.name,
      part_number: s.partNumber,
      stowage_location: s.stowageLocation,
      quantity_on_hand: s.quantityOnHand,
      min_required_qty: s.minRequiredQty,
      unit: s.unit,
      critical_for_offshore: s.criticalForOffshore,
      last_verified_at: s.lastVerifiedAt,
      updated_by_handle: s.updatedByHandle,
      updated_at: s.updatedAt,
    }));
    const { error } = await supabase
      .from('vessel_spares_ledger')
      .upsert(spareRows, { onConflict: 'spare_key', ignoreDuplicates: true });
    if (error) return false;
  }

  // Seed baseline logs only if the logs table is completely empty
  const logsCheck = await supabase
    .from('vessel_maintenance_logs')
    .select('id')
    .limit(1);
  if (!logsCheck.error && (!logsCheck.data || logsCheck.data.length === 0)) {
    const logRows = seed.logs.map((l) => ({
      task_key: l.taskKey,
      system_id: l.systemId,
      meter_key: l.meterKey,
      hours_at_service: l.hoursAtService,
      performed_at: l.performedAt,
      summary: l.summary,
      parts_used: l.partsUsed,
      logged_by_crew_id: null,
      logged_by_handle: l.loggedByHandle,
      created_at: l.createdAt,
    }));
    await supabase.from('vessel_maintenance_logs').insert(logRows);
  }

  return true;
}

export async function getMaintenanceSnapshot(
  supabase: SupabaseClient | null,
  nowIso: string = new Date().toISOString()
): Promise<VesselMaintenanceSnapshot> {
  if (supabase) {
    try {
      const seededOk = await ensureSupabaseTablesSeeded(supabase, nowIso);
      if (seededOk) {
        const [metersRes, tasksRes, logsRes, sparesRes] = await Promise.all([
          supabase.from('vessel_hour_meters').select('*'),
          supabase.from('vessel_maintenance_tasks').select('*'),
          supabase
            .from('vessel_maintenance_logs')
            .select('*')
            .order('performed_at', { ascending: false })
            .limit(30),
          supabase.from('vessel_spares_ledger').select('*'),
        ]);

        if (
          !metersRes.error &&
          !tasksRes.error &&
          !logsRes.error &&
          !sparesRes.error &&
          Array.isArray(metersRes.data) &&
          Array.isArray(tasksRes.data) &&
          Array.isArray(logsRes.data) &&
          Array.isArray(sparesRes.data)
        ) {
          return buildSnapshot(
            'supabase',
            metersRes.data.map((r) => mapMeterRow(r as Record<string, unknown>)),
            tasksRes.data.map((r) => mapTaskRow(r as Record<string, unknown>)),
            logsRes.data.map((r) => mapLogRow(r as Record<string, unknown>)),
            sparesRes.data.map((r) => mapSpareRow(r as Record<string, unknown>)),
            nowIso
          );
        }
      }
    } catch (err) {
      console.warn('Supabase maintenance snapshot error, falling back:', err);
    }
  }

  const store = getFallbackMaintenanceStore(nowIso);
  return buildSnapshot(
    'fallback',
    Array.from(store.meters.values()),
    Array.from(store.tasks.values()),
    store.logs,
    Array.from(store.spares.values()),
    nowIso
  );
}

export interface MaintenanceActor {
  id: string;
  handle: string;
  isSkipper: boolean;
}

export interface UpdateHourMeterInput {
  meterKey: string;
  currentHours: number;
  note?: string | null;
  actor: MaintenanceActor;
}

export async function updateHourMeter(
  supabase: SupabaseClient | null,
  input: UpdateHourMeterInput
): Promise<VesselMaintenanceSnapshot> {
  const nowIso = new Date().toISOString();
  const nextHours = roundTenth(input.currentHours);
  const cleanNote = input.note ? cleanMaintenanceCopy(input.note, 180) : null;

  if (supabase) {
    const seededOk = await ensureSupabaseTablesSeeded(supabase, nowIso).catch(
      () => false
    );
    if (seededOk) {
      const { data: existingRow, error: fetchErr } = await supabase
        .from('vessel_hour_meters')
        .select('*')
        .eq('meter_key', input.meterKey)
        .maybeSingle();

      if (!fetchErr) {
        if (!existingRow) {
          throw new MaintenanceStoreError(
            404,
            `Unknown hour meter "${input.meterKey}".`
          );
        }
        const existing = mapMeterRow(existingRow as Record<string, unknown>);
        if (nextHours < existing.currentHours && !input.actor.isSkipper) {
          throw new MaintenanceStoreError(
            403,
            `Only skippers may reduce meter hours (${existing.currentHours.toFixed(1)} h -> ${nextHours.toFixed(1)} h).`
          );
        }

        const { error: updateErr } = await supabase
          .from('vessel_hour_meters')
          .update({
            current_hours: nextHours,
            updated_by_crew_id: input.actor.id,
            updated_by_handle: input.actor.handle,
            updated_at: nowIso,
          })
          .eq('meter_key', input.meterKey);

        if (!updateErr) {
          const summary = cleanMaintenanceCopy(
            `Updated ${existing.label} meter: ${existing.currentHours.toFixed(1)} h -> ${nextHours.toFixed(1)} h${cleanNote ? ` (${cleanNote})` : ''}.`,
            240
          );
          await supabase.from('vessel_maintenance_logs').insert({
            task_key: null,
            system_id: existing.systemId,
            meter_key: existing.meterKey,
            hours_at_service: nextHours,
            performed_at: nowIso,
            summary,
            parts_used: null,
            logged_by_crew_id: input.actor.id,
            logged_by_handle: input.actor.handle,
            created_at: nowIso,
          });
          return getMaintenanceSnapshot(supabase, nowIso);
        }
      }
    }
  }

  const store = getFallbackMaintenanceStore(nowIso);
  const existing = store.meters.get(input.meterKey);
  if (!existing) {
    throw new MaintenanceStoreError(
      404,
      `Unknown hour meter "${input.meterKey}".`
    );
  }
  if (nextHours < existing.currentHours && !input.actor.isSkipper) {
    throw new MaintenanceStoreError(
      403,
      `Only skippers may reduce meter hours (${existing.currentHours.toFixed(1)} h -> ${nextHours.toFixed(1)} h).`
    );
  }

  const updatedMeter: VesselHourMeter = {
    ...existing,
    currentHours: nextHours,
    updatedByCrewId: input.actor.id,
    updatedByHandle: input.actor.handle,
    updatedAt: nowIso,
  };
  store.meters.set(existing.meterKey, updatedMeter);

  const summary = cleanMaintenanceCopy(
    `Updated ${existing.label} meter: ${existing.currentHours.toFixed(1)} h -> ${nextHours.toFixed(1)} h${cleanNote ? ` (${cleanNote})` : ''}.`,
    240
  );
  store.logs.unshift({
    id: crypto.randomUUID(),
    taskKey: null,
    systemId: existing.systemId,
    meterKey: existing.meterKey,
    hoursAtService: nextHours,
    performedAt: nowIso,
    summary,
    partsUsed: null,
    loggedByCrewId: input.actor.id,
    loggedByHandle: input.actor.handle,
    createdAt: nowIso,
  });

  return getMaintenanceSnapshot(null, nowIso);
}

export interface LogServiceInput {
  taskKey: string;
  hoursAtService?: number | null;
  performedAt?: string | null;
  summary: string;
  partsUsed?: string | null;
  decrementSpareKey?: string | null;
  decrementQty?: number | null;
  actor: MaintenanceActor;
}

export async function logMaintenanceService(
  supabase: SupabaseClient | null,
  input: LogServiceInput
): Promise<VesselMaintenanceSnapshot> {
  const nowIso = new Date().toISOString();
  const performedAtIso =
    input.performedAt && Number.isFinite(Date.parse(input.performedAt))
      ? new Date(Date.parse(input.performedAt)).toISOString()
      : nowIso;
  const cleanSummary = cleanMaintenanceCopy(input.summary, 240);
  if (!cleanSummary) {
    throw new MaintenanceStoreError(400, 'Service summary cannot be empty.');
  }
  const cleanParts = input.partsUsed
    ? cleanMaintenanceCopy(input.partsUsed, 240)
    : null;
  const decrementQty =
    typeof input.decrementQty === 'number' && Number.isFinite(input.decrementQty)
      ? Math.max(1, Math.min(999, Math.round(input.decrementQty)))
      : 1;

  if (supabase) {
    const seededOk = await ensureSupabaseTablesSeeded(supabase, nowIso).catch(
      () => false
    );
    if (seededOk) {
      const { data: taskRow, error: taskFetchErr } = await supabase
        .from('vessel_maintenance_tasks')
        .select('*')
        .eq('task_key', input.taskKey)
        .maybeSingle();

      if (!taskFetchErr) {
        if (!taskRow) {
          throw new MaintenanceStoreError(
            404,
            `Unknown maintenance task "${input.taskKey}".`
          );
        }
        const task = mapTaskRow(taskRow as Record<string, unknown>);

        let resolvedHours: number | null =
          typeof input.hoursAtService === 'number' &&
          Number.isFinite(input.hoursAtService)
            ? roundTenth(input.hoursAtService)
            : null;

        let linkedMeter: VesselHourMeter | null = null;
        if (task.meterKey) {
          const { data: meterRow } = await supabase
            .from('vessel_hour_meters')
            .select('*')
            .eq('meter_key', task.meterKey)
            .maybeSingle();
          if (meterRow) {
            linkedMeter = mapMeterRow(meterRow as Record<string, unknown>);
            if (resolvedHours === null) {
              resolvedHours = linkedMeter.currentHours;
            }
          }
        }

        let spareToDecrement: VesselSpareItem | null = null;
        if (input.decrementSpareKey) {
          const { data: spareRow, error: spareFetchErr } = await supabase
            .from('vessel_spares_ledger')
            .select('*')
            .eq('spare_key', input.decrementSpareKey)
            .maybeSingle();
          if (spareFetchErr || !spareRow) {
            throw new MaintenanceStoreError(
              404,
              `Unknown spare item "${input.decrementSpareKey}".`
            );
          }
          spareToDecrement = mapSpareRow(spareRow as Record<string, unknown>);
        }

        const { error: taskUpdateErr } = await supabase
          .from('vessel_maintenance_tasks')
          .update({
            last_service_hours: resolvedHours,
            last_service_at: performedAtIso,
            last_service_note: cleanMaintenanceCopy(cleanSummary, 300),
            last_serviced_by_handle: input.actor.handle,
            updated_at: nowIso,
          })
          .eq('task_key', task.taskKey);

        if (!taskUpdateErr) {
          if (
            linkedMeter &&
            resolvedHours !== null &&
            resolvedHours > linkedMeter.currentHours
          ) {
            await supabase
              .from('vessel_hour_meters')
              .update({
                current_hours: resolvedHours,
                updated_by_crew_id: input.actor.id,
                updated_by_handle: input.actor.handle,
                updated_at: nowIso,
              })
              .eq('meter_key', linkedMeter.meterKey);
          }

          if (spareToDecrement) {
            const nextQty = Math.max(
              0,
              spareToDecrement.quantityOnHand - decrementQty
            );
            await supabase
              .from('vessel_spares_ledger')
              .update({
                quantity_on_hand: nextQty,
                last_verified_at: nowIso,
                updated_by_handle: input.actor.handle,
                updated_at: nowIso,
              })
              .eq('spare_key', spareToDecrement.spareKey);
          }

          const finalParts =
            cleanParts ||
            (spareToDecrement
              ? cleanMaintenanceCopy(
                  `${decrementQty}x ${spareToDecrement.name}${
                    spareToDecrement.partNumber
                      ? ` (${spareToDecrement.partNumber})`
                      : ''
                  }`,
                  240
                )
              : null);

          await supabase.from('vessel_maintenance_logs').insert({
            task_key: task.taskKey,
            system_id: task.systemId,
            meter_key: task.meterKey,
            hours_at_service: resolvedHours,
            performed_at: performedAtIso,
            summary: cleanSummary,
            parts_used: finalParts,
            logged_by_crew_id: input.actor.id,
            logged_by_handle: input.actor.handle,
            created_at: nowIso,
          });

          return getMaintenanceSnapshot(supabase, nowIso);
        }
      }
    }
  }

  const store = getFallbackMaintenanceStore(nowIso);
  const task = store.tasks.get(input.taskKey);
  if (!task) {
    throw new MaintenanceStoreError(
      404,
      `Unknown maintenance task "${input.taskKey}".`
    );
  }

  let spareToDecrement: VesselSpareItem | null = null;
  if (input.decrementSpareKey) {
    const foundSpare = store.spares.get(input.decrementSpareKey);
    if (!foundSpare) {
      throw new MaintenanceStoreError(
        404,
        `Unknown spare item "${input.decrementSpareKey}".`
      );
    }
    spareToDecrement = foundSpare;
  }

  const linkedMeter = task.meterKey ? store.meters.get(task.meterKey) ?? null : null;
  let resolvedHours: number | null =
    typeof input.hoursAtService === 'number' &&
    Number.isFinite(input.hoursAtService)
      ? roundTenth(input.hoursAtService)
      : linkedMeter
        ? linkedMeter.currentHours
        : null;

  if (linkedMeter && resolvedHours !== null && resolvedHours > linkedMeter.currentHours) {
    store.meters.set(linkedMeter.meterKey, {
      ...linkedMeter,
      currentHours: resolvedHours,
      updatedByCrewId: input.actor.id,
      updatedByHandle: input.actor.handle,
      updatedAt: nowIso,
    });
  }

  store.tasks.set(task.taskKey, {
    ...task,
    lastServiceHours: resolvedHours,
    lastServiceAt: performedAtIso,
    lastServiceNote: cleanMaintenanceCopy(cleanSummary, 300),
    lastServicedByHandle: input.actor.handle,
    updatedAt: nowIso,
  });

  if (spareToDecrement) {
    store.spares.set(spareToDecrement.spareKey, {
      ...spareToDecrement,
      quantityOnHand: Math.max(0, spareToDecrement.quantityOnHand - decrementQty),
      lastVerifiedAt: nowIso,
      updatedByHandle: input.actor.handle,
      updatedAt: nowIso,
    });
  }

  const finalParts =
    cleanParts ||
    (spareToDecrement
      ? cleanMaintenanceCopy(
          `${decrementQty}x ${spareToDecrement.name}${
            spareToDecrement.partNumber ? ` (${spareToDecrement.partNumber})` : ''
          }`,
          240
        )
      : null);

  store.logs.unshift({
    id: crypto.randomUUID(),
    taskKey: task.taskKey,
    systemId: task.systemId,
    meterKey: task.meterKey,
    hoursAtService: resolvedHours,
    performedAt: performedAtIso,
    summary: cleanSummary,
    partsUsed: finalParts,
    loggedByCrewId: input.actor.id,
    loggedByHandle: input.actor.handle,
    createdAt: nowIso,
  });

  return getMaintenanceSnapshot(null, nowIso);
}

export interface AdjustSpareQtyInput {
  spareKey: string;
  delta?: number;
  quantityOnHand?: number;
  actor: MaintenanceActor;
}

export async function adjustSpareQuantity(
  supabase: SupabaseClient | null,
  input: AdjustSpareQtyInput
): Promise<VesselMaintenanceSnapshot> {
  const nowIso = new Date().toISOString();

  const computeNextQty = (current: number): number => {
    if (
      typeof input.quantityOnHand === 'number' &&
      Number.isFinite(input.quantityOnHand)
    ) {
      return Math.max(0, Math.min(9999, Math.round(input.quantityOnHand)));
    }
    if (typeof input.delta === 'number' && Number.isFinite(input.delta)) {
      return Math.max(0, Math.min(9999, Math.round(current + input.delta)));
    }
    throw new MaintenanceStoreError(
      400,
      'Provide either delta or quantityOnHand to adjust spare stock.'
    );
  };

  if (supabase) {
    const seededOk = await ensureSupabaseTablesSeeded(supabase, nowIso).catch(
      () => false
    );
    if (seededOk) {
      const { data: spareRow, error: fetchErr } = await supabase
        .from('vessel_spares_ledger')
        .select('*')
        .eq('spare_key', input.spareKey)
        .maybeSingle();

      if (!fetchErr) {
        if (!spareRow) {
          throw new MaintenanceStoreError(
            404,
            `Unknown spare item "${input.spareKey}".`
          );
        }
        const existing = mapSpareRow(spareRow as Record<string, unknown>);
        const nextQty = computeNextQty(existing.quantityOnHand);
        const { error: updateErr } = await supabase
          .from('vessel_spares_ledger')
          .update({
            quantity_on_hand: nextQty,
            last_verified_at: nowIso,
            updated_by_handle: input.actor.handle,
            updated_at: nowIso,
          })
          .eq('spare_key', existing.spareKey);

        if (!updateErr) {
          return getMaintenanceSnapshot(supabase, nowIso);
        }
      }
    }
  }

  const store = getFallbackMaintenanceStore(nowIso);
  const existing = store.spares.get(input.spareKey);
  if (!existing) {
    throw new MaintenanceStoreError(
      404,
      `Unknown spare item "${input.spareKey}".`
    );
  }
  const nextQty = computeNextQty(existing.quantityOnHand);
  store.spares.set(existing.spareKey, {
    ...existing,
    quantityOnHand: nextQty,
    lastVerifiedAt: nowIso,
    updatedByHandle: input.actor.handle,
    updatedAt: nowIso,
  });

  return getMaintenanceSnapshot(null, nowIso);
}

export interface UpsertTaskInput {
  taskKey: string;
  systemId: MaintenanceSystemId;
  title: string;
  meterKey?: string | null;
  intervalHours?: number | null;
  intervalDays?: number | null;
  criticalForOffshore: boolean;
  actor: MaintenanceActor;
}

export async function upsertMaintenanceTask(
  supabase: SupabaseClient | null,
  input: UpsertTaskInput
): Promise<VesselMaintenanceSnapshot> {
  const nowIso = new Date().toISOString();
  const cleanTitle = cleanMaintenanceCopy(input.title, 140);
  if (!cleanTitle) {
    throw new MaintenanceStoreError(400, 'Task title cannot be empty.');
  }
  if (input.intervalHours == null && input.intervalDays == null) {
    throw new MaintenanceStoreError(
      400,
      'Maintenance task must specify intervalHours, intervalDays, or both.'
    );
  }

  if (supabase) {
    const seededOk = await ensureSupabaseTablesSeeded(supabase, nowIso).catch(
      () => false
    );
    if (seededOk) {
      if (input.meterKey) {
        const { data: meterRow, error: meterErr } = await supabase
          .from('vessel_hour_meters')
          .select('meter_key, current_hours')
          .eq('meter_key', input.meterKey)
          .maybeSingle();
        if (!meterErr && !meterRow) {
          throw new MaintenanceStoreError(
            404,
            `Unknown hour meter "${input.meterKey}".`
          );
        }
      }

      const { data: existingRow } = await supabase
        .from('vessel_maintenance_tasks')
        .select('*')
        .eq('task_key', input.taskKey)
        .maybeSingle();

      const { error: upsertErr } = await supabase
        .from('vessel_maintenance_tasks')
        .upsert(
          {
            task_key: input.taskKey,
            system_id: input.systemId,
            title: cleanTitle,
            meter_key: input.meterKey ?? null,
            interval_hours: input.intervalHours ?? null,
            interval_days: input.intervalDays ?? null,
            last_service_hours: existingRow
              ? existingRow.last_service_hours
              : null,
            last_service_at: existingRow ? existingRow.last_service_at : nowIso,
            last_service_note: existingRow
              ? existingRow.last_service_note
              : null,
            last_serviced_by_handle: existingRow
              ? existingRow.last_serviced_by_handle
              : input.actor.handle,
            critical_for_offshore: input.criticalForOffshore,
            updated_at: nowIso,
          },
          { onConflict: 'task_key' }
        );

      if (!upsertErr) {
        return getMaintenanceSnapshot(supabase, nowIso);
      }
    }
  }

  const store = getFallbackMaintenanceStore(nowIso);
  let linkedMeter: VesselHourMeter | null = null;
  if (input.meterKey) {
    const found = store.meters.get(input.meterKey);
    if (!found) {
      throw new MaintenanceStoreError(
        404,
        `Unknown hour meter "${input.meterKey}".`
      );
    }
    linkedMeter = found;
  }

  const existing = store.tasks.get(input.taskKey);
  store.tasks.set(input.taskKey, {
    id: existing?.id ?? crypto.randomUUID(),
    taskKey: input.taskKey,
    systemId: input.systemId,
    title: cleanTitle,
    meterKey: input.meterKey ?? null,
    intervalHours: input.intervalHours ?? null,
    intervalDays: input.intervalDays ?? null,
    lastServiceHours:
      existing !== undefined
        ? existing.lastServiceHours
        : linkedMeter
          ? linkedMeter.currentHours
          : null,
    lastServiceAt: existing !== undefined ? existing.lastServiceAt : nowIso,
    lastServiceNote: existing?.lastServiceNote ?? null,
    lastServicedByHandle: existing?.lastServicedByHandle ?? input.actor.handle,
    criticalForOffshore: input.criticalForOffshore,
    updatedAt: nowIso,
  });

  return getMaintenanceSnapshot(null, nowIso);
}

export interface UpsertSpareInput {
  spareKey: string;
  systemId: MaintenanceSystemId;
  name: string;
  partNumber?: string | null;
  stowageLocation?: string | null;
  quantityOnHand?: number;
  minRequiredQty: number;
  unit?: string;
  criticalForOffshore: boolean;
  actor: MaintenanceActor;
}

export async function upsertSpareItem(
  supabase: SupabaseClient | null,
  input: UpsertSpareInput
): Promise<VesselMaintenanceSnapshot> {
  const nowIso = new Date().toISOString();
  const cleanName = cleanMaintenanceCopy(input.name, 140);
  if (!cleanName) {
    throw new MaintenanceStoreError(400, 'Spare item name cannot be empty.');
  }
  const cleanPart = input.partNumber
    ? cleanMaintenanceCopy(input.partNumber, 80)
    : null;
  const cleanStow = input.stowageLocation
    ? cleanMaintenanceCopy(input.stowageLocation, 120)
    : null;
  const cleanUnit = input.unit ? cleanMaintenanceCopy(input.unit, 24) || 'pcs' : 'pcs';

  if (supabase) {
    const seededOk = await ensureSupabaseTablesSeeded(supabase, nowIso).catch(
      () => false
    );
    if (seededOk) {
      const { data: existingRow } = await supabase
        .from('vessel_spares_ledger')
        .select('*')
        .eq('spare_key', input.spareKey)
        .maybeSingle();

      const resolvedQty =
        typeof input.quantityOnHand === 'number'
          ? input.quantityOnHand
          : existingRow
            ? Number(existingRow.quantity_on_hand ?? 0)
            : input.minRequiredQty;

      const { error: upsertErr } = await supabase
        .from('vessel_spares_ledger')
        .upsert(
          {
            spare_key: input.spareKey,
            system_id: input.systemId,
            name: cleanName,
            part_number: cleanPart,
            stowage_location: cleanStow,
            quantity_on_hand: Math.max(0, Math.min(9999, Math.round(resolvedQty))),
            min_required_qty: Math.max(
              0,
              Math.min(9999, Math.round(input.minRequiredQty))
            ),
            unit: cleanUnit,
            critical_for_offshore: input.criticalForOffshore,
            last_verified_at: nowIso,
            updated_by_handle: input.actor.handle,
            updated_at: nowIso,
          },
          { onConflict: 'spare_key' }
        );

      if (!upsertErr) {
        return getMaintenanceSnapshot(supabase, nowIso);
      }
    }
  }

  const store = getFallbackMaintenanceStore(nowIso);
  const existing = store.spares.get(input.spareKey);
  const resolvedQty =
    typeof input.quantityOnHand === 'number'
      ? input.quantityOnHand
      : existing
        ? existing.quantityOnHand
        : input.minRequiredQty;

  store.spares.set(input.spareKey, {
    id: existing?.id ?? crypto.randomUUID(),
    spareKey: input.spareKey,
    systemId: input.systemId,
    name: cleanName,
    partNumber: cleanPart,
    stowageLocation: cleanStow,
    quantityOnHand: Math.max(0, Math.min(9999, Math.round(resolvedQty))),
    minRequiredQty: Math.max(0, Math.min(9999, Math.round(input.minRequiredQty))),
    unit: cleanUnit,
    criticalForOffshore: input.criticalForOffshore,
    lastVerifiedAt: nowIso,
    updatedByHandle: input.actor.handle,
    updatedAt: nowIso,
  });

  return getMaintenanceSnapshot(null, nowIso);
}
