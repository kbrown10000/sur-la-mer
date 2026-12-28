export type MaintenanceSystemId =
  | 'sys-sails'
  | 'sys-engine'
  | 'sys-water'
  | 'sys-power'
  | 'sys-comms'
  | 'sys-safety';

export type MaintenanceTaskStatus = 'ok' | 'due-soon' | 'overdue';

export type SpareStockStatus = 'ok' | 'low' | 'out';

export interface VesselHourMeter {
  id: string;
  meterKey: string;
  systemId: MaintenanceSystemId;
  label: string;
  currentHours: number;
  updatedByCrewId: string | null;
  updatedByHandle: string | null;
  updatedAt: string;
}

export interface VesselMaintenanceTask {
  id: string;
  taskKey: string;
  systemId: MaintenanceSystemId;
  title: string;
  meterKey: string | null;
  intervalHours: number | null;
  intervalDays: number | null;
  lastServiceHours: number | null;
  lastServiceAt: string | null;
  lastServiceNote: string | null;
  lastServicedByHandle: string | null;
  criticalForOffshore: boolean;
  updatedAt: string;
}

export interface EvaluatedMaintenanceTask extends VesselMaintenanceTask {
  status: MaintenanceTaskStatus;
  currentMeterHours: number | null;
  hoursSinceLastService: number | null;
  hoursRemaining: number | null;
  daysSinceLastService: number | null;
  daysRemaining: number | null;
  /** 0..100 clamped progress bar percentage for the tighter of hours or days */
  progressPct: number;
  /** Concise human-readable remaining/overdue telemetry summary */
  dueSummary: string;
}

export interface VesselMaintenanceLog {
  id: string;
  taskKey: string | null;
  systemId: MaintenanceSystemId;
  meterKey: string | null;
  hoursAtService: number | null;
  performedAt: string;
  summary: string;
  partsUsed: string | null;
  loggedByCrewId: string | null;
  loggedByHandle: string;
  createdAt: string;
}

export interface VesselSpareItem {
  id: string;
  spareKey: string;
  systemId: MaintenanceSystemId;
  name: string;
  partNumber: string | null;
  stowageLocation: string | null;
  quantityOnHand: number;
  minRequiredQty: number;
  unit: string;
  criticalForOffshore: boolean;
  lastVerifiedAt: string | null;
  updatedByHandle: string | null;
  updatedAt: string;
}

export interface EvaluatedSpareItem extends VesselSpareItem {
  stockStatus: SpareStockStatus;
  deficitQty: number;
}

export interface MaintenanceReadinessAlert {
  /** Deterministic ID: 'maint:task:<taskKey>' | 'maint:spare:<spareKey>' */
  id: string;
  kind: 'overdue-task' | 'low-spare';
  taskKey?: string;
  spareKey?: string;
  systemId: MaintenanceSystemId;
  title: string;
  detail: string;
  criticalForOffshore: boolean;
  severity: 'overdue' | 'low' | 'out';
}

export interface MaintenanceReadinessSummary {
  totalTasks: number;
  overdueTasksCount: number;
  dueSoonTasksCount: number;
  nominalTasksCount: number;
  totalSpares: number;
  lowSparesCount: number;
  outOfStockSparesCount: number;
  criticalLowSparesCount: number;
  /** Count of blocking readiness alerts surfaced into /voyages & /voyages/dossier */
  blockingCount: number;
}

export interface VesselMaintenanceSnapshot {
  source: 'supabase' | 'fallback';
  meters: VesselHourMeter[];
  tasks: EvaluatedMaintenanceTask[];
  logs: VesselMaintenanceLog[];
  spares: EvaluatedSpareItem[];
  summary: MaintenanceReadinessSummary;
  readinessAlerts: MaintenanceReadinessAlert[];
}

export interface MaintenanceApiResponse {
  success: boolean;
  message?: string;
  source?: 'supabase' | 'fallback';
  meters?: VesselHourMeter[];
  tasks?: EvaluatedMaintenanceTask[];
  logs?: VesselMaintenanceLog[];
  spares?: EvaluatedSpareItem[];
  summary?: MaintenanceReadinessSummary;
  readinessAlerts?: MaintenanceReadinessAlert[];
}
