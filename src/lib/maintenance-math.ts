import { MAINTENANCE_SYSTEM_IDS } from '@/data/vessel-maintenance-seed';
import type {
  EvaluatedMaintenanceTask,
  EvaluatedSpareItem,
  MaintenanceReadinessAlert,
  MaintenanceReadinessSummary,
  MaintenanceSystemId,
  MaintenanceTaskStatus,
  SpareStockStatus,
  VesselHourMeter,
  VesselMaintenanceTask,
  VesselSpareItem,
} from '@/types/maintenance';

const UNICODE_EMOJI_STRIP_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D]/gu;

const VALID_SYSTEM_ID_SET = new Set<string>(MAINTENANCE_SYSTEM_IDS);

export const MAINTENANCE_DUE_SOON_PCT = 0.85;
export const MAINTENANCE_DUE_SOON_HOURS = 25;
export const MAINTENANCE_DUE_SOON_DAYS = 14;

/**
 * Strips raw Unicode emojis/dingbats and ASCII control characters from any
 * user-supplied or persisted maintenance text so cockpit UI and print dossiers
 * remain strictly vector-icon-only and clean.
 */
export function cleanMaintenanceCopy(raw: string, maxLen: number): string {
  return raw
    .replace(UNICODE_EMOJI_STRIP_REGEX, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isValidMaintenanceSystemId(
  value: unknown
): value is MaintenanceSystemId {
  return typeof value === 'string' && VALID_SYSTEM_ID_SET.has(value);
}

function roundTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Pure, deterministic evaluator for a single maintenance interval task.
 * Accepts explicit `nowIso` so unit tests and SSR stay 100% deterministic.
 */
export function evaluateMaintenanceTask(
  task: VesselMaintenanceTask,
  metersByKey: ReadonlyMap<string, VesselHourMeter>,
  nowIso: string
): EvaluatedMaintenanceTask {
  const meter = task.meterKey ? metersByKey.get(task.meterKey) ?? null : null;
  const currentMeterHours = meter ? roundTenth(meter.currentHours) : null;

  let hoursSinceLastService: number | null = null;
  let hoursRemaining: number | null = null;
  let hoursRatio = 0;
  let hoursOverdue = false;
  let hoursDueSoon = false;

  if (
    task.meterKey &&
    meter &&
    typeof task.intervalHours === 'number' &&
    task.intervalHours > 0
  ) {
    const baselineHours =
      typeof task.lastServiceHours === 'number' &&
      Number.isFinite(task.lastServiceHours)
        ? task.lastServiceHours
        : 0;
    hoursSinceLastService = roundTenth(
      Math.max(0, currentMeterHours! - baselineHours)
    );
    hoursRemaining = roundTenth(task.intervalHours - hoursSinceLastService);
    hoursRatio = hoursSinceLastService / task.intervalHours;
    hoursOverdue = hoursSinceLastService >= task.intervalHours;
    hoursDueSoon =
      !hoursOverdue &&
      (hoursRatio >= MAINTENANCE_DUE_SOON_PCT ||
        hoursRemaining <= MAINTENANCE_DUE_SOON_HOURS);
  }

  let daysSinceLastService: number | null = null;
  let daysRemaining: number | null = null;
  let daysRatio = 0;
  let daysOverdue = false;
  let daysDueSoon = false;

  const nowMs = Date.parse(nowIso);
  if (
    typeof task.intervalDays === 'number' &&
    task.intervalDays > 0 &&
    Number.isFinite(nowMs)
  ) {
    const lastMs = task.lastServiceAt ? Date.parse(task.lastServiceAt) : NaN;
    if (Number.isFinite(lastMs)) {
      daysSinceLastService = Math.max(
        0,
        Math.floor((nowMs - lastMs) / 86_400_000)
      );
      daysRemaining = task.intervalDays - daysSinceLastService;
      daysRatio = daysSinceLastService / task.intervalDays;
      daysOverdue = daysSinceLastService >= task.intervalDays;
      daysDueSoon =
        !daysOverdue &&
        (daysRatio >= MAINTENANCE_DUE_SOON_PCT ||
          daysRemaining <= MAINTENANCE_DUE_SOON_DAYS);
    } else {
      // Never serviced with an active calendar interval -> treat as overdue
      daysSinceLastService = task.intervalDays;
      daysRemaining = 0;
      daysRatio = 1;
      daysOverdue = true;
    }
  }

  let status: MaintenanceTaskStatus = 'ok';
  if (hoursOverdue || daysOverdue) {
    status = 'overdue';
  } else if (hoursDueSoon || daysDueSoon) {
    status = 'due-soon';
  }

  const maxRatio = Math.max(hoursRatio, daysRatio, 0);
  const progressPct = Math.max(0, Math.min(100, Math.round(maxRatio * 100)));

  let dueSummary = 'Schedule nominal';
  if (hoursOverdue && hoursRemaining !== null) {
    dueSummary = `${Math.abs(hoursRemaining).toFixed(1)} h overdue`;
  } else if (daysOverdue && daysRemaining !== null) {
    dueSummary = `${Math.abs(daysRemaining)} d overdue`;
  } else if (
    hoursRemaining !== null &&
    (daysRemaining === null || hoursRatio >= daysRatio)
  ) {
    dueSummary = `${hoursRemaining.toFixed(1)} h remaining`;
  } else if (daysRemaining !== null) {
    dueSummary = `${daysRemaining} d remaining`;
  }

  return {
    ...task,
    title: cleanMaintenanceCopy(task.title, 140),
    lastServiceNote: task.lastServiceNote
      ? cleanMaintenanceCopy(task.lastServiceNote, 300)
      : null,
    status,
    currentMeterHours,
    hoursSinceLastService,
    hoursRemaining,
    daysSinceLastService,
    daysRemaining,
    progressPct,
    dueSummary,
  };
}

/**
 * Pure evaluator for a single critical spares stock item.
 */
export function evaluateSpareStock(spare: VesselSpareItem): EvaluatedSpareItem {
  let stockStatus: SpareStockStatus = 'ok';
  if (spare.minRequiredQty > 0 && spare.quantityOnHand <= 0) {
    stockStatus = 'out';
  } else if (spare.quantityOnHand < spare.minRequiredQty) {
    stockStatus = 'low';
  }

  return {
    ...spare,
    name: cleanMaintenanceCopy(spare.name, 140),
    partNumber: spare.partNumber ? cleanMaintenanceCopy(spare.partNumber, 80) : null,
    stowageLocation: spare.stowageLocation
      ? cleanMaintenanceCopy(spare.stowageLocation, 120)
      : null,
    unit: cleanMaintenanceCopy(spare.unit, 24) || 'pcs',
    stockStatus,
    deficitQty: Math.max(0, spare.minRequiredQty - spare.quantityOnHand),
  };
}

/**
 * Generates deterministic readiness checklist alerts from evaluated tasks and spares.
 * - Every overdue maintenance task emits `maint:task:<taskKey>`.
 * - Every low/out offshore-critical spare emits `maint:spare:<spareKey>`.
 */
export function buildMaintenanceReadinessAlerts(
  evaluatedTasks: readonly EvaluatedMaintenanceTask[],
  evaluatedSpares: readonly EvaluatedSpareItem[]
): MaintenanceReadinessAlert[] {
  const alerts: MaintenanceReadinessAlert[] = [];

  for (const task of evaluatedTasks) {
    if (task.status !== 'overdue') continue;
    const isHoursOverdue =
      task.hoursSinceLastService !== null &&
      task.intervalHours !== null &&
      task.hoursRemaining !== null &&
      task.hoursRemaining <= 0;
    const meterDetail = isHoursOverdue
      ? `Logged ${task.hoursSinceLastService!.toFixed(1)} h since last service (interval ${task.intervalHours} h; ${task.dueSummary}).`
      : task.daysSinceLastService !== null && task.intervalDays !== null
        ? `Last serviced ${task.daysSinceLastService} d ago (interval ${task.intervalDays} d; ${task.dueSummary}).`
        : task.hoursSinceLastService !== null && task.intervalHours !== null
          ? `Logged ${task.hoursSinceLastService.toFixed(1)} h since last service (interval ${task.intervalHours} h; ${task.dueSummary}).`
          : `Service interval exceeded (${task.dueSummary}).`;

    alerts.push({
      id: `maint:task:${task.taskKey}`,
      kind: 'overdue-task',
      taskKey: task.taskKey,
      systemId: task.systemId,
      title: cleanMaintenanceCopy(`Overdue Service: ${task.title}`, 120),
      detail: cleanMaintenanceCopy(
        `${meterDetail} Complete and log service on /yacht before offshore departure.`,
        280
      ),
      criticalForOffshore: task.criticalForOffshore,
      severity: 'overdue',
    });
  }

  for (const spare of evaluatedSpares) {
    if (!spare.criticalForOffshore || spare.stockStatus === 'ok') continue;
    const statusLabel = spare.stockStatus === 'out' ? 'Out of Stock' : 'Low Stock';
    const partSuffix = spare.partNumber ? ` (P/N ${spare.partNumber})` : '';
    const stowSuffix = spare.stowageLocation
      ? ` Stowage: ${spare.stowageLocation}.`
      : '';

    alerts.push({
      id: `maint:spare:${spare.spareKey}`,
      kind: 'low-spare',
      spareKey: spare.spareKey,
      systemId: spare.systemId,
      title: cleanMaintenanceCopy(`${statusLabel} Spare: ${spare.name}`, 120),
      detail: cleanMaintenanceCopy(
        `On hand ${spare.quantityOnHand} ${spare.unit} vs minimum ${spare.minRequiredQty} ${spare.unit}${partSuffix}.${stowSuffix} Restock before departure.`,
        280
      ),
      criticalForOffshore: true,
      severity: spare.stockStatus === 'out' ? 'out' : 'low',
    });
  }

  return alerts;
}

export interface MaintenanceEvaluationBundle {
  evaluatedTasks: EvaluatedMaintenanceTask[];
  evaluatedSpares: EvaluatedSpareItem[];
  summary: MaintenanceReadinessSummary;
  readinessAlerts: MaintenanceReadinessAlert[];
}

/**
 * Evaluates all tasks and spares against `nowIso` and returns summary counts
 * plus readiness alerts ready for `/yacht`, `/voyages`, and `/voyages/dossier`.
 */
export function summarizeMaintenanceReadiness(
  input: {
    meters: readonly VesselHourMeter[];
    tasks: readonly VesselMaintenanceTask[];
    spares: readonly VesselSpareItem[];
  },
  nowIso: string
): MaintenanceEvaluationBundle {
  const metersByKey = new Map<string, VesselHourMeter>();
  for (const meter of input.meters) {
    metersByKey.set(meter.meterKey, meter);
  }

  const evaluatedTasks = input.tasks.map((task) =>
    evaluateMaintenanceTask(task, metersByKey, nowIso)
  );
  const evaluatedSpares = input.spares.map((spare) => evaluateSpareStock(spare));
  const readinessAlerts = buildMaintenanceReadinessAlerts(
    evaluatedTasks,
    evaluatedSpares
  );

  let overdueTasksCount = 0;
  let dueSoonTasksCount = 0;
  let nominalTasksCount = 0;
  for (const task of evaluatedTasks) {
    if (task.status === 'overdue') overdueTasksCount += 1;
    else if (task.status === 'due-soon') dueSoonTasksCount += 1;
    else nominalTasksCount += 1;
  }

  let lowSparesCount = 0;
  let outOfStockSparesCount = 0;
  let criticalLowSparesCount = 0;
  for (const spare of evaluatedSpares) {
    if (spare.stockStatus === 'out') {
      outOfStockSparesCount += 1;
      lowSparesCount += 1;
      if (spare.criticalForOffshore) criticalLowSparesCount += 1;
    } else if (spare.stockStatus === 'low') {
      lowSparesCount += 1;
      if (spare.criticalForOffshore) criticalLowSparesCount += 1;
    }
  }

  return {
    evaluatedTasks,
    evaluatedSpares,
    summary: {
      totalTasks: evaluatedTasks.length,
      overdueTasksCount,
      dueSoonTasksCount,
      nominalTasksCount,
      totalSpares: evaluatedSpares.length,
      lowSparesCount,
      outOfStockSparesCount,
      criticalLowSparesCount,
      blockingCount: readinessAlerts.length,
    },
    readinessAlerts,
  };
}

const SAFE_ALERT_KEY_REGEX = /^[a-z0-9][a-z0-9_-]{0,79}$/i;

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
 * Sanitizes untrusted MaintenanceReadinessAlert arrays (from sessionStorage drafts
 * or IndexedDB offline field packs) against prototype pollution and invalid fields.
 */
export function sanitizeMaintenanceReadinessAlerts(
  raw: unknown
): MaintenanceReadinessAlert[] {
  if (!Array.isArray(raw)) return [];
  const out: MaintenanceReadinessAlert[] = [];
  const seen = new Set<string>();

  for (const entry of raw) {
    if (out.length >= 40) break;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    const kind = rec.kind;
    if (kind !== 'overdue-task' && kind !== 'low-spare') continue;

    const systemId = rec.systemId;
    if (!isValidMaintenanceSystemId(systemId)) continue;

    const title =
      typeof rec.title === 'string' ? cleanMaintenanceCopy(rec.title, 120) : '';
    const detail =
      typeof rec.detail === 'string' ? cleanMaintenanceCopy(rec.detail, 280) : '';
    if (!title) continue;

    if (kind === 'overdue-task') {
      const taskKey = typeof rec.taskKey === 'string' ? rec.taskKey.trim() : '';
      if (
        !SAFE_ALERT_KEY_REGEX.test(taskKey) ||
        isForbiddenMaintenanceProtoKey(taskKey)
      ) {
        continue;
      }
      const id = `maint:task:${taskKey}`;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        kind: 'overdue-task',
        taskKey,
        systemId,
        title,
        detail: detail || 'Overdue maintenance task logged in Ship Maintenance Log.',
        criticalForOffshore: Boolean(rec.criticalForOffshore),
        severity: 'overdue',
      });
    } else {
      const spareKey = typeof rec.spareKey === 'string' ? rec.spareKey.trim() : '';
      if (
        !SAFE_ALERT_KEY_REGEX.test(spareKey) ||
        isForbiddenMaintenanceProtoKey(spareKey)
      ) {
        continue;
      }
      const id = `maint:spare:${spareKey}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const severity = rec.severity === 'out' ? 'out' : 'low';
      out.push({
        id,
        kind: 'low-spare',
        spareKey,
        systemId,
        title,
        detail: detail || 'Critical spare below minimum offshore quantity.',
        criticalForOffshore: true,
        severity,
      });
    }
  }

  return out;
}
