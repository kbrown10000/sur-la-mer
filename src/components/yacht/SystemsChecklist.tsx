'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Compass,
  Gauge,
  Layers,
  LifeBuoy,
  Lock,
  Minus,
  Package,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import {
  MAINTENANCE_SEED_BASELINE_ISO,
  MAINTENANCE_SYSTEM_IDS,
  MAINTENANCE_SYSTEM_LABELS,
  buildDefaultMaintenanceSeed,
} from '@/data/vessel-maintenance-seed';
import { SYSTEMS_CHECKLIST } from '@/data/yacht-specs';
import { summarizeMaintenanceReadiness } from '@/lib/maintenance-math';
import type {
  EvaluatedMaintenanceTask,
  EvaluatedSpareItem,
  MaintenanceApiResponse,
  MaintenanceReadinessSummary,
  MaintenanceSystemId,
  VesselHourMeter,
  VesselMaintenanceLog,
} from '@/types/maintenance';

const STATUS_CONFIG = {
  nominal: {
    label: 'Nominal',
    color: 'bg-[#1B7A5E]/10 text-[#1B7A5E] border-[#1B7A5E]/30',
  },
  ready: {
    label: 'Offshore Ready',
    color: 'bg-[#1B576E]/10 text-[#1B576E] border-[#1B576E]/30',
  },
  redundant: {
    label: 'Dual Redundant',
    color: 'bg-[#B08B4B]/15 text-[#8C6B2C] border-[#B08B4B]/40',
  },
};

const SYSTEM_ICONS: Record<string, React.ReactNode> = {
  'sys-sails': <Compass className="w-5 h-5 text-[#1B576E]" aria-hidden="true" />,
  'sys-engine': <Wrench className="w-5 h-5 text-[#8C6B2C]" aria-hidden="true" />,
  'sys-water': <Layers className="w-5 h-5 text-[#1B7A5E]" aria-hidden="true" />,
  'sys-power': <Zap className="w-5 h-5 text-[#8C6B2C]" aria-hidden="true" />,
  'sys-comms': <Radio className="w-5 h-5 text-[#1B576E]" aria-hidden="true" />,
  'sys-safety': <LifeBuoy className="w-5 h-5 text-[#D84F29]" aria-hidden="true" />,
};

const TASK_FILTER_OPTIONS: ReadonlyArray<{
  id: 'all' | MaintenanceSystemId;
  label: string;
}> = [
  { id: 'all', label: 'All Tasks' },
  { id: 'sys-engine', label: 'Propulsion' },
  { id: 'sys-water', label: 'Watermaker' },
  { id: 'sys-sails', label: 'Rigging & Sails' },
  { id: 'sys-power', label: 'Power' },
  { id: 'sys-comms', label: 'Comms' },
  { id: 'sys-safety', label: 'Safety' },
];

const SPARE_FILTER_OPTIONS: ReadonlyArray<{
  id: 'all' | 'alerts' | MaintenanceSystemId;
  label: string;
}> = [
  { id: 'all', label: 'All Spares' },
  { id: 'alerts', label: 'Low / Out Only' },
  { id: 'sys-engine', label: 'Engine' },
  { id: 'sys-water', label: 'Water' },
  { id: 'sys-sails', label: 'Rigging' },
  { id: 'sys-power', label: 'Power' },
  { id: 'sys-comms', label: 'Comms' },
  { id: 'sys-safety', label: 'Safety' },
];

interface MaintenanceClientState {
  source: 'seed' | 'supabase' | 'fallback';
  meters: VesselHourMeter[];
  tasks: EvaluatedMaintenanceTask[];
  logs: VesselMaintenanceLog[];
  spares: EvaluatedSpareItem[];
  summary: MaintenanceReadinessSummary;
}

function createInitialSeedState(): MaintenanceClientState {
  const seed = buildDefaultMaintenanceSeed(MAINTENANCE_SEED_BASELINE_ISO);
  const evaluated = summarizeMaintenanceReadiness(
    { meters: seed.meters, tasks: seed.tasks, spares: seed.spares },
    MAINTENANCE_SEED_BASELINE_ISO
  );
  return {
    source: 'seed',
    meters: seed.meters,
    tasks: evaluated.evaluatedTasks,
    logs: seed.logs,
    spares: evaluated.evaluatedSpares,
    summary: evaluated.summary,
  };
}

function formatUtcShortDate(iso: string | null | undefined): string {
  if (!iso) return 'Not logged';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso.slice(0, 10);
  const d = new Date(parsed);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function slugifyKey(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function SystemsChecklist() {
  const { crew, openAuthModal } = useCrew();

  // Existing static redundancy overview state (preserved verbatim)
  const [activeFilter, setActiveFilter] = useState<
    'all' | 'nominal' | 'ready' | 'redundant'
  >('all');
  const [checkedSpares, setCheckedSpares] = useState<Record<string, boolean>>({});

  // Live Ship's Maintenance, Engine Hours & Spares Ledger state
  const [ledger, setLedger] = useState<MaintenanceClientState>(() =>
    createInitialSeedState()
  );
  const [loadingLive, setLoadingLive] = useState<boolean>(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters for tasks & spares
  const [taskSystemFilter, setTaskSystemFilter] = useState<
    'all' | MaintenanceSystemId
  >('all');
  const [spareFilter, setSpareFilter] = useState<
    'all' | 'alerts' | MaintenanceSystemId
  >('all');

  // Inline Update Hours form state
  const [editingMeterKey, setEditingMeterKey] = useState<string | null>(null);
  const [meterHoursInput, setMeterHoursInput] = useState<string>('');
  const [meterNoteInput, setMeterNoteInput] = useState<string>('');

  // Inline Log Service drawer/form state
  const [loggingTaskKey, setLoggingTaskKey] = useState<string | null>(null);
  const [serviceHoursInput, setServiceHoursInput] = useState<string>('');
  const [serviceSummaryInput, setServiceSummaryInput] = useState<string>('');
  const [servicePartsInput, setServicePartsInput] = useState<string>('');
  const [serviceDecrementSpareKey, setServiceDecrementSpareKey] =
    useState<string>('');
  const [serviceDecrementQty, setServiceDecrementQty] = useState<string>('1');

  // Skipper-only Add/Edit Task form state
  const [showSkipperTaskForm, setShowSkipperTaskForm] = useState<boolean>(false);
  const [newTaskTitle, setNewTaskTitle] = useState<string>('');
  const [newTaskSystemId, setNewTaskSystemId] =
    useState<MaintenanceSystemId>('sys-engine');
  const [newTaskMeterKey, setNewTaskMeterKey] = useState<string>('yanmar-main');
  const [newTaskIntervalHours, setNewTaskIntervalHours] =
    useState<string>('250');
  const [newTaskIntervalDays, setNewTaskIntervalDays] = useState<string>('365');
  const [newTaskCritical, setNewTaskCritical] = useState<boolean>(true);

  // Skipper-only Add/Edit Spare form state
  const [showSkipperSpareForm, setShowSkipperSpareForm] =
    useState<boolean>(false);
  const [newSpareName, setNewSpareName] = useState<string>('');
  const [newSpareSystemId, setNewSpareSystemId] =
    useState<MaintenanceSystemId>('sys-engine');
  const [newSparePartNumber, setNewSparePartNumber] = useState<string>('');
  const [newSpareStowage, setNewSpareStowage] = useState<string>('');
  const [newSpareQty, setNewSpareQty] = useState<string>('2');
  const [newSpareMinQty, setNewSpareMinQty] = useState<string>('1');
  const [newSpareUnit, setNewSpareUnit] = useState<string>('pcs');
  const [newSpareCritical, setNewSpareCritical] = useState<boolean>(true);

  const toggleSpare = (spareName: string) => {
    setCheckedSpares((prev) => ({
      ...prev,
      [spareName]: !prev[spareName],
    }));
  };

  const applyApiPayload = useCallback((data: MaintenanceApiResponse) => {
    if (
      data.success &&
      Array.isArray(data.meters) &&
      Array.isArray(data.tasks) &&
      Array.isArray(data.logs) &&
      Array.isArray(data.spares) &&
      data.summary
    ) {
      setLedger({
        source: data.source ?? 'fallback',
        meters: data.meters,
        tasks: data.tasks,
        logs: data.logs,
        spares: data.spares,
        summary: data.summary,
      });
    }
  }, []);

  const fetchMaintenanceLedger = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingLive(true);
      try {
        const res = await fetch('/api/yacht/maintenance', {
          signal,
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as MaintenanceApiResponse;
        if (!signal?.aborted) {
          applyApiPayload(data);
        }
      } catch {
        // Offline or network interruption: retain seeded/last-known state gracefully
      } finally {
        if (!signal?.aborted) {
          setLoadingLive(false);
        }
      }
    },
    [applyApiPayload]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchMaintenanceLedger(controller.signal);
    return () => controller.abort();
  }, [fetchMaintenanceLedger]);

  const submitMaintenanceMutation = useCallback(
    async (
      key: string,
      payload: Record<string, unknown>,
      onSuccess?: () => void
    ) => {
      if (!crew) {
        openAuthModal({
          mode: 'login',
          reason:
            'Sign in with your crew handle to update engine hours, log maintenance service, or adjust spares stock.',
        });
        return;
      }

      setBusyKey(key);
      setStatusFeedback(null);
      try {
        const res = await fetch('/api/yacht/maintenance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as MaintenanceApiResponse;
        if (!res.ok || !data.success) {
          setStatusFeedback({
            tone: 'error',
            text: data.message || 'Could not save maintenance update.',
          });
          return;
        }
        applyApiPayload(data);
        setStatusFeedback({
          tone: 'success',
          text: data.message || 'Ship maintenance ledger updated.',
        });
        onSuccess?.();
      } catch {
        setStatusFeedback({
          tone: 'error',
          text: 'Network error while saving maintenance update. Try again once connected.',
        });
      } finally {
        setBusyKey(null);
      }
    },
    [crew, openAuthModal, applyApiPayload]
  );

  const openMeterEditor = (meter: VesselHourMeter) => {
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: `Sign in as crew to update ${meter.label} hours.`,
      });
      return;
    }
    setEditingMeterKey(meter.meterKey);
    setMeterHoursInput(meter.currentHours.toFixed(1));
    setMeterNoteInput('');
    setStatusFeedback(null);
  };

  const handleMeterSubmit = async (
    e: React.FormEvent,
    meter: VesselHourMeter
  ) => {
    e.preventDefault();
    const parsedHours = Number.parseFloat(meterHoursInput);
    if (!Number.isFinite(parsedHours) || parsedHours < 0 || parsedHours > 100000) {
      setStatusFeedback({
        tone: 'error',
        text: 'Enter a valid meter reading between 0 and 100,000 hours.',
      });
      return;
    }
    await submitMaintenanceMutation(
      `meter:${meter.meterKey}`,
      {
        action: 'update_hours',
        meterKey: meter.meterKey,
        currentHours: parsedHours,
        note: meterNoteInput.trim() || null,
      },
      () => {
        setEditingMeterKey(null);
        setMeterNoteInput('');
      }
    );
  };

  const openServiceDrawer = (task: EvaluatedMaintenanceTask) => {
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: `Sign in as crew to log service for ${task.title}.`,
      });
      return;
    }
    setLoggingTaskKey(task.taskKey);
    setServiceHoursInput(
      task.currentMeterHours !== null ? task.currentMeterHours.toFixed(1) : ''
    );
    setServiceSummaryInput('');
    setServicePartsInput('');
    setServiceDecrementSpareKey('');
    setServiceDecrementQty('1');
    setStatusFeedback(null);
  };

  const handleLogServiceSubmit = async (
    e: React.FormEvent,
    task: EvaluatedMaintenanceTask
  ) => {
    e.preventDefault();
    if (!serviceSummaryInput.trim()) {
      setStatusFeedback({
        tone: 'error',
        text: 'Enter a concise summary of the work completed.',
      });
      return;
    }
    const parsedHours =
      serviceHoursInput.trim() !== ''
        ? Number.parseFloat(serviceHoursInput)
        : null;
    if (
      parsedHours !== null &&
      (!Number.isFinite(parsedHours) || parsedHours < 0 || parsedHours > 100000)
    ) {
      setStatusFeedback({
        tone: 'error',
        text: 'Hours at service must be between 0 and 100,000.',
      });
      return;
    }
    const parsedDecQty = Number.parseInt(serviceDecrementQty, 10);

    await submitMaintenanceMutation(
      `task:${task.taskKey}`,
      {
        action: 'log_service',
        taskKey: task.taskKey,
        hoursAtService: parsedHours,
        summary: serviceSummaryInput.trim(),
        partsUsed: servicePartsInput.trim() || null,
        decrementSpareKey: serviceDecrementSpareKey || null,
        decrementQty:
          serviceDecrementSpareKey && Number.isFinite(parsedDecQty)
            ? Math.max(1, parsedDecQty)
            : null,
      },
      () => {
        setLoggingTaskKey(null);
        setServiceSummaryInput('');
        setServicePartsInput('');
        setServiceDecrementSpareKey('');
      }
    );
  };

  const handleSpareStep = async (spare: EvaluatedSpareItem, delta: number) => {
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: `Sign in as crew to adjust spares quantity for ${spare.name}.`,
      });
      return;
    }
    if (delta < 0 && spare.quantityOnHand <= 0) return;
    await submitMaintenanceMutation(`spare:${spare.spareKey}`, {
      action: 'adjust_spare_qty',
      spareKey: spare.spareKey,
      delta,
    });
  };

  const handleSkipperTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = slugifyKey(newTaskTitle);
    if (!key) {
      setStatusFeedback({
        tone: 'error',
        text: 'Provide a descriptive title for the maintenance task.',
      });
      return;
    }
    const hasLinkedMeter = Boolean(newTaskMeterKey);
    const hours =
      hasLinkedMeter && newTaskIntervalHours.trim()
        ? Number.parseInt(newTaskIntervalHours, 10)
        : null;
    const days = newTaskIntervalDays.trim()
      ? Number.parseInt(newTaskIntervalDays, 10)
      : null;
    if (
      !(
        (hasLinkedMeter &&
          hours !== null &&
          Number.isFinite(hours) &&
          hours > 0) ||
        (days !== null && Number.isFinite(days) && days > 0)
      )
    ) {
      setStatusFeedback({
        tone: 'error',
        text: hasLinkedMeter
          ? 'Specify an interval in hours, days, or both.'
          : 'Calendar-only tasks require a valid interval in days.',
      });
      return;
    }

    await submitMaintenanceMutation(
      'skipper:upsert-task',
      {
        action: 'upsert_task',
        taskKey: key,
        systemId: newTaskSystemId,
        title: newTaskTitle.trim(),
        meterKey: newTaskMeterKey || null,
        intervalHours: hasLinkedMeter && hours && hours > 0 ? hours : null,
        intervalDays: days && days > 0 ? days : null,
        criticalForOffshore: newTaskCritical,
      },
      () => {
        setShowSkipperTaskForm(false);
        setNewTaskTitle('');
      }
    );
  };

  const handleSkipperSpareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = slugifyKey(newSpareName);
    if (!key) {
      setStatusFeedback({
        tone: 'error',
        text: 'Provide a spare part name.',
      });
      return;
    }
    const qty = Number.parseInt(newSpareQty, 10);
    const minQty = Number.parseInt(newSpareMinQty, 10);
    if (
      !Number.isFinite(qty) ||
      qty < 0 ||
      !Number.isFinite(minQty) ||
      minQty < 0
    ) {
      setStatusFeedback({
        tone: 'error',
        text: 'Stock and minimum required quantities must be 0 or greater.',
      });
      return;
    }

    await submitMaintenanceMutation(
      'skipper:upsert-spare',
      {
        action: 'upsert_spare',
        spareKey: key,
        systemId: newSpareSystemId,
        name: newSpareName.trim(),
        partNumber: newSparePartNumber.trim() || null,
        stowageLocation: newSpareStowage.trim() || null,
        quantityOnHand: qty,
        minRequiredQty: minQty,
        unit: newSpareUnit.trim() || 'pcs',
        criticalForOffshore: newSpareCritical,
      },
      () => {
        setShowSkipperSpareForm(false);
        setNewSpareName('');
        setNewSparePartNumber('');
        setNewSpareStowage('');
      }
    );
  };

  const filteredSystems =
    activeFilter === 'all'
      ? SYSTEMS_CHECKLIST
      : SYSTEMS_CHECKLIST.filter((s) => s.status === activeFilter);

  const filteredTasks = useMemo(() => {
    const base =
      taskSystemFilter === 'all'
        ? ledger.tasks
        : ledger.tasks.filter((t) => t.systemId === taskSystemFilter);
    const rank = { overdue: 0, 'due-soon': 1, ok: 2 } as const;
    return [...base].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [ledger.tasks, taskSystemFilter]);

  const filteredSpares = useMemo(() => {
    const base =
      spareFilter === 'all'
        ? ledger.spares
        : spareFilter === 'alerts'
          ? ledger.spares.filter((s) => s.stockStatus !== 'ok')
          : ledger.spares.filter((s) => s.systemId === spareFilter);
    const rank = { out: 0, low: 1, ok: 2 } as const;
    return [...base].sort((a, b) => rank[a.stockStatus] - rank[b.stockStatus]);
  }, [ledger.spares, spareFilter]);

  const recentLogs = useMemo(() => ledger.logs.slice(0, 10), [ledger.logs]);

  return (
    <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-5 border-b border-[#D4D7C5]">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
            PASSAGE READINESS &amp; SPARES INVENTORY
          </p>
          <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
            BLUEWATER SYSTEMS &amp; REDUNDANCY
          </h2>
          <p className="text-[#2D4E5E] text-sm mt-2 max-w-2xl">
            Every critical system aboard S/V Sur La Mer carries dedicated offshore spares, independent power feeds, and logged preventive service intervals.
          </p>
        </div>

        {/* Filter Buttons */}
        <div
          role="group"
          aria-label="Filter vessel systems by readiness status"
          className="flex flex-wrap items-center gap-2"
        >
          {(['all', 'nominal', 'ready', 'redundant'] as const).map((tabId) => {
            const labels: Record<typeof tabId, string> = {
              all: 'All Systems',
              nominal: 'Nominal',
              ready: 'Offshore Ready',
              redundant: 'Dual Redundant',
            };
            const isActive = activeFilter === tabId;
            return (
              <button
                type="button"
                key={tabId}
                aria-pressed={isActive}
                onClick={() => setActiveFilter(tabId)}
                className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  isActive
                    ? 'bg-[#09384E] border border-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E] border border-[#D4D7C5]'
                }`}
              >
                {labels[tabId]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Capability Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-7">
        <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
            Energy Independence
          </div>
          <div className="font-bold text-[#09384E] text-sm sm:text-base mt-1">
            800W Solar / 600Ah LiFePO4
          </div>
          <div className="text-[11px] text-[#1B7A5E] font-medium mt-0.5">
            Silent anchorages, zero generator
          </div>
        </div>
        <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
            Fresh Water Autonomy
          </div>
          <div className="font-bold text-[#09384E] text-sm sm:text-base mt-1">
            700L + 60 L/hr RO
          </div>
          <div className="text-[11px] text-[#1B576E] font-medium mt-0.5">
            Rainman 12V reverse osmosis
          </div>
        </div>
        <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
            Offshore Comms
          </div>
          <div className="font-bold text-[#09384E] text-sm sm:text-base mt-1">
            Starlink + Iridium GO!
          </div>
          <div className="text-[11px] text-[#1B576E] font-medium mt-0.5">
            50–150 Mbps Wi-Fi worldwide
          </div>
        </div>
        <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
            Heavy Weather Defense
          </div>
          <div className="font-bold text-[#09384E] text-sm sm:text-base mt-1">
            Jordan Drogue + 8p Raft
          </div>
          <div className="text-[11px] text-[#BD3F1D] font-medium mt-0.5">
            Hydrostatic Viking SOLAS A
          </div>
        </div>
      </div>

      {/* Systems Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredSystems.map((item) => {
          const statusInfo = STATUS_CONFIG[item.status];
          const icon = SYSTEM_ICONS[item.id] || (
            <Wrench className="w-5 h-5 text-[#1B576E]" aria-hidden="true" />
          );

          return (
            <div
              key={item.id}
              className="bg-[#F2F4E7] border border-[#D4D7C5] hover:border-[#1B576E] rounded-xl p-5 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 bg-[#FAFBF4] rounded-lg border border-[#D4D7C5] shrink-0">
                      {icon}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-[#09384E] text-sm">
                        {item.system}
                      </h3>
                      <div className="flex items-center gap-1 text-[11px] text-[#53717F] mt-0.5">
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{item.serviceInterval}</span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border uppercase shrink-0 ${statusInfo.color}`}
                  >
                    {statusInfo.label}
                  </span>
                </div>

                <p className="text-[#2D4E5E] text-xs leading-relaxed mb-4 bg-[#FAFBF4] p-3 rounded-lg border border-[#D4D7C5]">
                  {item.specification}
                </p>
              </div>

              <div className="pt-3 border-t border-[#D4D7C5]">
                <div className="font-mono text-[10px] font-bold text-[#8C6B2C] uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Critical Spares Aboard</span>
                  <span className="text-[#53717F] font-normal normal-case">
                    Click to verify
                  </span>
                </div>
                <div className="space-y-1.5">
                  {item.sparesCarried.map((spare, idx) => {
                    const isChecked = checkedSpares[spare];
                    return (
                      <button
                        type="button"
                        key={idx}
                        aria-pressed={Boolean(isChecked)}
                        onClick={() => toggleSpare(spare)}
                        className={`w-full text-left flex items-start gap-2 p-2 rounded-lg transition-colors text-xs border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          isChecked
                            ? 'bg-[#1B7A5E]/10 text-[#09384E] border-[#1B7A5E]/35 font-medium'
                            : 'bg-[#FAFBF4] hover:bg-[#E3F0F0] text-[#2D4E5E] border-transparent'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                            isChecked ? 'text-[#1B7A5E]' : 'text-[#9CBBC4]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="line-clamp-1">{spare}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* LIVE SHIP'S MAINTENANCE LOG, ENGINE HOURS & SPARES COMMAND DECK     */}
      {/* =================================================================== */}
      <div
        id="maintenance-command-deck"
        data-testid="maintenance-command-deck"
        className="mt-10 pt-8 border-t border-[#D4D7C5] space-y-8"
      >
        {/* Status Toast / Inline Alert */}
        {statusFeedback && (
          <div
            role={statusFeedback.tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
              statusFeedback.tone === 'error'
                ? 'border-[#D84F29]/50 bg-[#D84F29]/10 text-[#BD3F1D]'
                : 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#145F49]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {statusFeedback.tone === 'error' ? (
                <AlertTriangle
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="font-medium">{statusFeedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusFeedback(null)}
              aria-label="Dismiss status message"
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg hover:bg-black/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* 1. PELAGIC-900 ENGINE & SYSTEMS HOUR-METER STRIP */}
        <section
          aria-label="Live engine and systems hour meters"
          className="rounded-2xl bg-[#09384E] text-[#FAFBF4] border border-[#1B576E] p-5 sm:p-6 shadow-sm"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#1B576E]">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                LIVE SHIP&apos;S MAINTENANCE LOG · HOUR METERS
              </p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none text-[#FAFBF4]">
                PROPULSION, GENERATOR &amp; WATERMAKER TELEMETRY
              </h3>
              <p className="mt-1.5 text-xs text-[#CBE3E6] max-w-2xl">
                Overdue interval services and low offshore-critical spares auto-surface inside the{' '}
                <Link
                  href="/voyages"
                  className="text-[#C39F58] underline underline-offset-2 hover:text-[#FAFBF4]"
                >
                  /voyages Pre-Departure Readiness Checklist
                </Link>{' '}
                and printable Passage Dossier.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Live Readiness Summary Pill */}
              <div
                data-testid="maintenance-readiness-summary"
                className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] tabular-nums"
              >
                {ledger.summary.overdueTasksCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#D84F29] text-white px-2.5 py-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{ledger.summary.overdueTasksCount} Overdue</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B7A5E] text-white px-2.5 py-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Schedule Nominal</span>
                  </span>
                )}
                {ledger.summary.lowSparesCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#D84F29] text-white px-2.5 py-1.5">
                    <Package className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{ledger.summary.lowSparesCount} Spares Low</span>
                  </span>
                )}
                {ledger.summary.dueSoonTasksCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#C39F58] text-[#09384E] px-2.5 py-1.5">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{ledger.summary.dueSoonTasksCount} Due Soon</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void fetchMaintenanceLedger()}
                disabled={loadingLive}
                aria-label="Refresh ship maintenance ledger"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-full border border-[#367684] bg-[#05202E] text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loadingLive ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {crew ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#367684] bg-[#05202E] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#CBE3E6]">
                  <Wrench
                    className="w-3 h-3 text-[#C39F58]"
                    aria-hidden="true"
                  />
                  <span>
                    @{crew.handle}
                    {crew.isSkipper ? ' · Skipper' : ' · Crew'}
                  </span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    openAuthModal({
                      mode: 'login',
                      reason:
                        'Sign in with your crew handle to update engine hours, log service work, or adjust spares stock.',
                    })
                  }
                  className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E]"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign in as Crew to Log</span>
                </button>
              )}
            </div>
          </div>

          {/* 3 Recessed Hour-Meter Instrument Cards */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            {ledger.meters.map((meter) => {
              const isEditing = editingMeterKey === meter.meterKey;
              const isSaving = busyKey === `meter:${meter.meterKey}`;
              return (
                <div
                  key={meter.meterKey}
                  data-testid={`hour-meter-${meter.meterKey}`}
                  className="rounded-xl bg-[#05202E] border border-[#1B576E] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                          {MAINTENANCE_SYSTEM_LABELS[meter.systemId]}
                        </p>
                        <h4 className="mt-1 font-sans text-sm font-bold text-[#FAFBF4]">
                          {meter.label}
                        </h4>
                      </div>
                      <Gauge
                        className="w-4 h-4 text-[#C39F58] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="font-display text-4xl tracking-[0.04em] text-[#FAFBF4] tabular-nums leading-none">
                        {meter.currentHours.toLocaleString('en-US', {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                      </span>
                      <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#CBE3E6]">
                        HRS
                      </span>
                    </div>

                    <p className="mt-1.5 font-mono text-[10px] text-[#CBE3E6]/80 tabular-nums">
                      Logged {formatUtcShortDate(meter.updatedAt)}
                      {meter.updatedByHandle ? ` · @${meter.updatedByHandle}` : ''}
                    </p>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={(e) => void handleMeterSubmit(e, meter)}
                      className="pt-3 border-t border-[#1B576E] space-y-2.5"
                    >
                      <div>
                        <label
                          htmlFor={`meter-hours-${meter.meterKey}`}
                          className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58] mb-1"
                        >
                          New Meter Reading (hrs)
                        </label>
                        <input
                          id={`meter-hours-${meter.meterKey}`}
                          type="number"
                          step="0.1"
                          min="0"
                          max="100000"
                          inputMode="decimal"
                          value={meterHoursInput}
                          onChange={(e) => setMeterHoursInput(e.target.value)}
                          required
                          className="w-full min-h-[44px] rounded-xl border border-[#367684] bg-[#09384E] px-3 py-2 font-mono text-sm text-[#FAFBF4] tabular-nums focus-visible:outline-none focus-visible:border-[#C39F58] focus-visible:ring-2 focus-visible:ring-[#C39F58]/50"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`meter-note-${meter.meterKey}`}
                          className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#CBE3E6] mb-1"
                        >
                          Passage / Check Note (optional)
                        </label>
                        <input
                          id={`meter-note-${meter.meterKey}`}
                          type="text"
                          maxLength={180}
                          placeholder="e.g. Post-crossing motoring check"
                          value={meterNoteInput}
                          onChange={(e) => setMeterNoteInput(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-[#367684] bg-[#09384E] px-3 py-2 text-xs text-[#FAFBF4] placeholder:text-[#CBE3E6]/50 focus-visible:outline-none focus-visible:border-[#C39F58] focus-visible:ring-2 focus-visible:ring-[#C39F58]/50"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="flex-1 min-h-[44px] rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                        >
                          {isSaving ? 'Saving…' : 'Save Hours'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMeterKey(null)}
                          className="min-h-[44px] rounded-full border border-[#367684] bg-[#09384E] hover:border-[#C39F58] px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#CBE3E6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openMeterEditor(meter)}
                      className="w-full min-h-[44px] sm:min-h-[38px] rounded-full border border-[#367684] bg-[#09384E] hover:border-[#C39F58] hover:text-[#FAFBF4] px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
                    >
                      {crew ? 'Update Hours' : 'Sign in to Update Hours'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. SERVICE INTERVAL SCHEDULE & LOG SERVICE CONTROL */}
        <section
          aria-label="Preventive maintenance service interval schedule"
          className="space-y-4"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                PREVENTIVE INTERVAL SCHEDULE · SUN ODYSSEY 49
              </p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
                SERVICE INTERVALS &amp; RIGGING AUDITS ({ledger.tasks.length})
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Filter maintenance tasks by system"
                className="flex flex-wrap items-center gap-1.5"
              >
                {TASK_FILTER_OPTIONS.map((opt) => {
                  const active = taskSystemFilter === opt.id;
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      aria-pressed={active}
                      onClick={() => setTaskSystemFilter(opt.id)}
                      className={`min-h-[44px] sm:min-h-[34px] rounded-lg px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                        active
                          ? 'bg-[#09384E] border border-[#09384E] text-[#FAFBF4] shadow-sm'
                          : 'bg-[#FAFBF4] border border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {crew?.isSkipper && (
                <button
                  type="button"
                  onClick={() => setShowSkipperTaskForm((v) => !v)}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border border-[#09384E] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showSkipperTaskForm ? 'Close Form' : 'Add Task'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Skipper-only Upsert Task Form */}
          {crew?.isSkipper && showSkipperTaskForm && (
            <form
              onSubmit={(e) => void handleSkipperTaskSubmit(e)}
              className="rounded-xl border border-[#1B576E] bg-[#E3F0F0]/60 p-4 space-y-3"
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                SKIPPER CATALOG · ADD OR UPDATE MAINTENANCE INTERVAL
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="skipper-task-title"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    Task Title
                  </label>
                  <input
                    id="skipper-task-title"
                    type="text"
                    maxLength={140}
                    required
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="e.g. Heat Exchanger Acid Flush & Coolant Change"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  />
                </div>
                <div>
                  <label
                    htmlFor="skipper-task-system"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    System
                  </label>
                  <select
                    id="skipper-task-system"
                    value={newTaskSystemId}
                    onChange={(e) =>
                      setNewTaskSystemId(e.target.value as MaintenanceSystemId)
                    }
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs font-semibold text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  >
                    {MAINTENANCE_SYSTEM_IDS.map((sysId) => (
                      <option key={sysId} value={sysId}>
                        {MAINTENANCE_SYSTEM_LABELS[sysId]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="skipper-task-meter"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    Linked Meter
                  </label>
                  <select
                    id="skipper-task-meter"
                    value={newTaskMeterKey}
                    onChange={(e) => {
                      const nextMeter = e.target.value;
                      setNewTaskMeterKey(nextMeter);
                      if (!nextMeter) {
                        setNewTaskIntervalHours('');
                      }
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs font-semibold text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  >
                    <option value="">Calendar Only (No Meter)</option>
                    {ledger.meters.map((m) => (
                      <option key={m.meterKey} value={m.meterKey}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="skipper-task-hours"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    Interval (Hours)
                  </label>
                  <input
                    id="skipper-task-hours"
                    type="number"
                    min="1"
                    max="100000"
                    inputMode="numeric"
                    disabled={!newTaskMeterKey}
                    placeholder={newTaskMeterKey ? 'e.g. 250' : 'Calendar only'}
                    value={newTaskMeterKey ? newTaskIntervalHours : ''}
                    onChange={(e) => setNewTaskIntervalHours(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums disabled:bg-[#E8EBD8] disabled:text-[#53717F] disabled:cursor-not-allowed focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  />
                </div>
                <div>
                  <label
                    htmlFor="skipper-task-days"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    Interval (Days)
                  </label>
                  <input
                    id="skipper-task-days"
                    type="number"
                    min="1"
                    max="3650"
                    inputMode="numeric"
                    value={newTaskIntervalDays}
                    onChange={(e) => setNewTaskIntervalDays(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  />
                </div>
                <div className="flex items-end">
                  <label className="inline-flex min-h-[44px] items-center gap-2 text-xs font-medium text-[#09384E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newTaskCritical}
                      onChange={(e) => setNewTaskCritical(e.target.checked)}
                      className="h-4 w-4 rounded border-[#D4D7C5] accent-[#09384E]"
                    />
                    <span>Offshore Critical (T-48h flag)</span>
                  </label>
                </div>
                <div className="flex items-end justify-end">
                  <button
                    type="submit"
                    disabled={busyKey === 'skipper:upsert-task'}
                    className="w-full sm:w-auto min-h-[44px] rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                  >
                    {busyKey === 'skipper:upsert-task' ? 'Saving…' : 'Save Task'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Task Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredTasks.map((task) => {
              const isLogging = loggingTaskKey === task.taskKey;
              const isSaving = busyKey === `task:${task.taskKey}`;
              const statusBadge =
                task.status === 'overdue'
                  ? {
                      label: 'Overdue',
                      cls: 'bg-[#D84F29] text-white border-[#D84F29]',
                      bar: 'bg-[#D84F29]',
                    }
                  : task.status === 'due-soon'
                    ? {
                        label: 'Due Soon',
                        cls: 'bg-[#B08B4B]/20 text-[#6E521F] border-[#8C6B2C]/50',
                        bar: 'bg-[#8C6B2C]',
                      }
                    : {
                        label: 'Nominal',
                        cls: 'bg-[#1B7A5E]/10 text-[#145F49] border-[#1B7A5E]/35',
                        bar: 'bg-[#1B7A5E]',
                      };

              return (
                <div
                  key={task.taskKey}
                  data-testid={`maint-task-${task.taskKey}`}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                    task.status === 'overdue'
                      ? 'border-[#D84F29]/55 bg-[#D84F29]/[0.03]'
                      : 'border-[#D4D7C5] bg-[#F2F4E7]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6E521F]">
                            {MAINTENANCE_SYSTEM_LABELS[task.systemId]}
                          </span>
                          {task.criticalForOffshore && (
                            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-[#1B576E] bg-[#E3F0F0] border border-[#CBE3E6] px-1.5 py-0.5 rounded">
                              Offshore Critical
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1 font-sans text-sm font-bold text-[#09384E]">
                          {task.title}
                        </h4>
                      </div>
                      <span
                        className={`font-mono text-[10px] font-bold uppercase tracking-[0.1em] px-2 py-0.5 rounded border shrink-0 ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>

                    {/* Progress Bar & Tabular Interval Telemetry */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums mb-1">
                        <span className="text-[#2D4E5E]">
                          {task.hoursSinceLastService !== null &&
                          task.intervalHours !== null
                            ? `${task.hoursSinceLastService.toFixed(1)} / ${task.intervalHours} h`
                            : task.daysSinceLastService !== null &&
                                task.intervalDays !== null
                              ? `${task.daysSinceLastService} / ${task.intervalDays} d`
                              : 'Interval Active'}
                          {task.hoursSinceLastService !== null &&
                          task.intervalHours !== null &&
                          task.daysSinceLastService !== null &&
                          task.intervalDays !== null
                            ? ` · ${task.daysSinceLastService}/${task.intervalDays} d`
                            : ''}
                        </span>
                        <span
                          className={`font-bold ${
                            task.status === 'overdue'
                              ? 'text-[#BD3F1D]'
                              : task.status === 'due-soon'
                                ? 'text-[#6E521F]'
                                : 'text-[#145F49]'
                          }`}
                        >
                          {task.dueSummary}
                        </span>
                      </div>
                      <div
                        className="h-2 w-full rounded-full bg-[#D4D7C5]/75 overflow-hidden"
                        role="progressbar"
                        aria-valuenow={task.progressPct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${task.title} service interval progress`}
                      >
                        <div
                          className={`h-full rounded-full ${statusBadge.bar}`}
                          style={{ width: `${Math.max(4, task.progressPct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-xs text-[#2D4E5E] bg-[#FAFBF4] rounded-lg border border-[#D4D7C5] px-3 py-2">
                      <p className="font-mono text-[10px] text-[#53717F] tabular-nums">
                        Last Service: {formatUtcShortDate(task.lastServiceAt)}
                        {task.lastServiceHours !== null
                          ? ` at ${task.lastServiceHours.toFixed(1)} h`
                          : ''}
                        {task.lastServicedByHandle
                          ? ` · @${task.lastServicedByHandle}`
                          : ''}
                      </p>
                      {task.lastServiceNote && (
                        <p className="mt-1 text-xs text-[#2D4E5E]">
                          {task.lastServiceNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Inline Log Service Form */}
                  {isLogging ? (
                    <form
                      onSubmit={(e) => void handleLogServiceSubmit(e, task)}
                      className="pt-3 border-t border-[#D4D7C5] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {task.meterKey && (
                          <div>
                            <label
                              htmlFor={`svc-hours-${task.taskKey}`}
                              className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6E521F] mb-1"
                            >
                              Meter Hours at Service
                            </label>
                            <input
                              id={`svc-hours-${task.taskKey}`}
                              type="number"
                              step="0.1"
                              min="0"
                              max="100000"
                              inputMode="decimal"
                              value={serviceHoursInput}
                              onChange={(e) =>
                                setServiceHoursInput(e.target.value)
                              }
                              className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                            />
                          </div>
                        )}
                        <div className={task.meterKey ? '' : 'sm:col-span-2'}>
                          <label
                            htmlFor={`svc-parts-${task.taskKey}`}
                            className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6E521F] mb-1"
                          >
                            Parts / Consumables Used (optional)
                          </label>
                          <input
                            id={`svc-parts-${task.taskKey}`}
                            type="text"
                            maxLength={240}
                            placeholder="e.g. 1x Racor 2010PM-OR"
                            value={servicePartsInput}
                            onChange={(e) => setServicePartsInput(e.target.value)}
                            className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`svc-summary-${task.taskKey}`}
                          className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6E521F] mb-1"
                        >
                          Work Completed Summary
                        </label>
                        <input
                          id={`svc-summary-${task.taskKey}`}
                          type="text"
                          required
                          maxLength={240}
                          placeholder="Describe service performed & sea-trial check…"
                          value={serviceSummaryInput}
                          onChange={(e) => setServiceSummaryInput(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                        />
                      </div>

                      {/* Optional Spares Ledger Decrement */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`svc-spare-${task.taskKey}`}
                            className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                          >
                            Deduct from Spares Ledger (optional)
                          </label>
                          <select
                            id={`svc-spare-${task.taskKey}`}
                            value={serviceDecrementSpareKey}
                            onChange={(e) =>
                              setServiceDecrementSpareKey(e.target.value)
                            }
                            className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs font-medium text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                          >
                            <option value="">Do not deduct stock</option>
                            {ledger.spares.map((sp) => (
                              <option key={sp.spareKey} value={sp.spareKey}>
                                {sp.name} ({sp.quantityOnHand} {sp.unit})
                              </option>
                            ))}
                          </select>
                        </div>
                        {serviceDecrementSpareKey && (
                          <div>
                            <label
                              htmlFor={`svc-spare-qty-${task.taskKey}`}
                              className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                            >
                              Qty Used
                            </label>
                            <input
                              id={`svc-spare-qty-${task.taskKey}`}
                              type="number"
                              min="1"
                              max="999"
                              inputMode="numeric"
                              value={serviceDecrementQty}
                              onChange={(e) =>
                                setServiceDecrementQty(e.target.value)
                              }
                              className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="min-h-[44px] rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                        >
                          {isSaving ? 'Logging…' : 'Confirm Service Log'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLoggingTaskKey(null)}
                          className="min-h-[44px] rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="pt-2 border-t border-[#D4D7C5] flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                        Interval:{' '}
                        {[
                          task.intervalHours ? `${task.intervalHours}h` : null,
                          task.intervalDays ? `${task.intervalDays}d` : null,
                        ]
                          .filter(Boolean)
                          .join(' / ')}
                      </span>
                      <button
                        type="button"
                        onClick={() => openServiceDrawer(task)}
                        className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          task.status === 'overdue'
                            ? 'bg-[#D84F29] hover:bg-[#BD3F1D] text-white'
                            : 'bg-[#FAFBF4] hover:bg-[#E3F0F0] text-[#09384E] border border-[#D4D7C5]'
                        }`}
                      >
                        <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Log Service</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. CRITICAL SPARES STOCK LEDGER */}
        <section
          aria-label="Critical offshore spares stock ledger"
          className="space-y-4 pt-6 border-t border-[#D4D7C5]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                CRITICAL SPARES STOCK LEDGER · STOWAGE &amp; MINIMUMS
              </p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
                ONBOARD SPARES INVENTORY ({ledger.spares.length} ITEMS)
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Filter critical spares ledger"
                className="flex flex-wrap items-center gap-1.5"
              >
                {SPARE_FILTER_OPTIONS.map((opt) => {
                  const active = spareFilter === opt.id;
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      aria-pressed={active}
                      onClick={() => setSpareFilter(opt.id)}
                      className={`min-h-[44px] sm:min-h-[34px] rounded-lg px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                        active
                          ? 'bg-[#09384E] border border-[#09384E] text-[#FAFBF4] shadow-sm'
                          : 'bg-[#FAFBF4] border border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
                      }`}
                    >
                      {opt.label}
                      {opt.id === 'alerts' && ledger.summary.lowSparesCount > 0
                        ? ` (${ledger.summary.lowSparesCount})`
                        : ''}
                    </button>
                  );
                })}
              </div>

              {crew?.isSkipper && (
                <button
                  type="button"
                  onClick={() => setShowSkipperSpareForm((v) => !v)}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border border-[#09384E] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showSkipperSpareForm ? 'Close Form' : 'Add Spare'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Skipper-only Add/Edit Spare Form */}
          {crew?.isSkipper && showSkipperSpareForm && (
            <form
              onSubmit={(e) => void handleSkipperSpareSubmit(e)}
              className="rounded-xl border border-[#1B576E] bg-[#E3F0F0]/60 p-4 space-y-3"
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                SKIPPER CATALOG · ADD OR UPDATE CRITICAL SPARE
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="skipper-spare-name"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    Spare Part Name
                  </label>
                  <input
                    id="skipper-spare-name"
                    type="text"
                    required
                    maxLength={140}
                    value={newSpareName}
                    onChange={(e) => setNewSpareName(e.target.value)}
                    placeholder="e.g. Yanmar Secondary Fuel Filter Cartridge"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  />
                </div>
                <div>
                  <label
                    htmlFor="skipper-spare-system"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    System
                  </label>
                  <select
                    id="skipper-spare-system"
                    value={newSpareSystemId}
                    onChange={(e) =>
                      setNewSpareSystemId(e.target.value as MaintenanceSystemId)
                    }
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs font-semibold text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  >
                    {MAINTENANCE_SYSTEM_IDS.map((sysId) => (
                      <option key={sysId} value={sysId}>
                        {MAINTENANCE_SYSTEM_LABELS[sysId]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="skipper-spare-pn"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    Part Number
                  </label>
                  <input
                    id="skipper-spare-pn"
                    type="text"
                    maxLength={80}
                    value={newSparePartNumber}
                    onChange={(e) => setNewSparePartNumber(e.target.value)}
                    placeholder="e.g. 119802-55801"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  />
                </div>
                <div>
                  <label
                    htmlFor="skipper-spare-stowage"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    Stowage Locker
                  </label>
                  <input
                    id="skipper-spare-stowage"
                    type="text"
                    maxLength={120}
                    value={newSpareStowage}
                    onChange={(e) => setNewSpareStowage(e.target.value)}
                    placeholder="e.g. Engine Room Starboard Bin"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  />
                </div>
                <div>
                  <label
                    htmlFor="skipper-spare-qty"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    On Hand / Min
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      id="skipper-spare-qty"
                      type="number"
                      min="0"
                      max="9999"
                      inputMode="numeric"
                      aria-label="Quantity on hand"
                      value={newSpareQty}
                      onChange={(e) => setNewSpareQty(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                    <input
                      id="skipper-spare-min"
                      type="number"
                      min="0"
                      max="9999"
                      inputMode="numeric"
                      aria-label="Minimum required quantity"
                      value={newSpareMinQty}
                      onChange={(e) => setNewSpareMinQty(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="skipper-spare-unit"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] mb-1"
                  >
                    Unit
                  </label>
                  <input
                    id="skipper-spare-unit"
                    type="text"
                    maxLength={24}
                    value={newSpareUnit}
                    onChange={(e) => setNewSpareUnit(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                  />
                </div>
                <div className="flex flex-col justify-end gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#09384E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newSpareCritical}
                      onChange={(e) => setNewSpareCritical(e.target.checked)}
                      className="h-4 w-4 rounded border-[#D4D7C5] accent-[#09384E]"
                    />
                    <span>Offshore Critical</span>
                  </label>
                  <button
                    type="submit"
                    disabled={busyKey === 'skipper:upsert-spare'}
                    className="min-h-[44px] rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                  >
                    {busyKey === 'skipper:upsert-spare'
                      ? 'Saving…'
                      : 'Save Spare'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {filteredSpares.length === 0 ? (
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-6 text-center">
              <p className="font-sans text-sm font-bold text-[#09384E]">
                All spares in this view meet minimum offshore stock levels.
              </p>
              <button
                type="button"
                onClick={() => setSpareFilter('all')}
                className="mt-3 min-h-[44px] rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
              >
                Show All Spares
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredSpares.map((spare) => {
                const isUpdating = busyKey === `spare:${spare.spareKey}`;
                const badge =
                  spare.stockStatus === 'out'
                    ? {
                        label: 'Out of Stock',
                        cls: 'bg-[#D84F29] text-white border-[#D84F29]',
                      }
                    : spare.stockStatus === 'low'
                      ? {
                          label: 'Reorder',
                          cls: 'bg-[#D84F29]/15 text-[#BD3F1D] border-[#D84F29]/50',
                        }
                      : {
                          label: 'Nominal',
                          cls: 'bg-[#1B7A5E]/10 text-[#145F49] border-[#1B7A5E]/35',
                        };

                return (
                  <div
                    key={spare.spareKey}
                    data-testid={`spare-row-${spare.spareKey}`}
                    className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      spare.stockStatus !== 'ok'
                        ? 'border-[#D84F29]/50 bg-[#D84F29]/[0.03]'
                        : 'border-[#D4D7C5] bg-[#F2F4E7]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-mono text-[10px] font-bold uppercase tracking-[0.1em] px-2 py-0.5 rounded border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {spare.partNumber && (
                          <span className="font-mono text-[10px] text-[#53717F]">
                            P/N {spare.partNumber}
                          </span>
                        )}
                      </div>
                      <h4 className="font-sans text-sm font-bold text-[#09384E]">
                        {spare.name}
                      </h4>
                      <p className="font-mono text-[10px] text-[#2D4E5E]">
                        {spare.stowageLocation || 'Stowage unassigned'} ·{' '}
                        {MAINTENANCE_SYSTEM_LABELS[spare.systemId]}
                      </p>
                    </div>

                    {/* Accessible 44x44px Stock Stepper */}
                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#D4D7C5]">
                      <div className="text-left sm:text-right mr-1">
                        <div className="font-mono text-sm font-bold text-[#09384E] tabular-nums">
                          {spare.quantityOnHand} / {spare.minRequiredQty}{' '}
                          <span className="text-[10px] font-normal text-[#53717F]">
                            {spare.unit}
                          </span>
                        </div>
                        <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#53717F]">
                          On Hand / Min
                        </div>
                      </div>

                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isUpdating || spare.quantityOnHand <= 0}
                          onClick={() => void handleSpareStep(spare, -1)}
                          aria-label={`Decrease quantity of ${spare.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] hover:border-[#09384E] text-[#09384E] transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating || spare.quantityOnHand >= 9999}
                          onClick={() => void handleSpareStep(spare, 1)}
                          aria-label={`Increase quantity of ${spare.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] hover:border-[#09384E] text-[#09384E] transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. RECENT SERVICE LOG */}
        <section
          aria-label="Recent ship maintenance log entries"
          className="space-y-3 pt-6 border-t border-[#D4D7C5]"
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                SHIP&apos;S ENGINEERING AUDIT TRAIL
              </p>
              <h3 className="mt-1 font-display text-2xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
                RECENT SERVICE &amp; METER LOG ({recentLogs.length})
              </h3>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
              Latest 10 logged entries
            </span>
          </div>

          {recentLogs.length === 0 ? (
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-5 text-xs text-[#2D4E5E]">
              No maintenance entries recorded yet. Log an hour-meter update or preventive service above.
            </div>
          ) : (
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] divide-y divide-[#D4D7C5]">
              {recentLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#53717F] tabular-nums">
                      <span className="inline-flex items-center gap-1 font-bold text-[#6E521F] uppercase tracking-[0.1em]">
                        <ClipboardList
                          className="w-3 h-3"
                          aria-hidden="true"
                        />
                        <span>{MAINTENANCE_SYSTEM_LABELS[entry.systemId]}</span>
                      </span>
                      <span>·</span>
                      <span>{formatUtcShortDate(entry.performedAt)}</span>
                      {entry.hoursAtService !== null && (
                        <>
                          <span>·</span>
                          <span className="font-bold text-[#09384E]">
                            {entry.hoursAtService.toFixed(1)} h
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#09384E]">
                      {entry.summary}
                    </p>
                    {entry.partsUsed && (
                      <p className="font-mono text-[10px] text-[#2D4E5E]">
                        Parts: {entry.partsUsed}
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[#1B576E] shrink-0">
                    @{entry.loggedByHandle}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
