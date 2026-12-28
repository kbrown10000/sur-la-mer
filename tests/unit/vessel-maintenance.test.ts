import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SystemsChecklist } from '@/components/yacht/SystemsChecklist';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  MAINTENANCE_SEED_BASELINE_ISO,
  MAINTENANCE_SYSTEM_IDS,
  buildDefaultMaintenanceSeed,
} from '@/data/vessel-maintenance-seed';
import {
  JEANNEAU_49_SPECS,
  SUR_LA_MER_ENVELOPE,
  SYSTEMS_CHECKLIST,
} from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import {
  buildMaintenanceReadinessAlerts,
  cleanMaintenanceCopy,
  evaluateMaintenanceTask,
  evaluateSpareStock,
  sanitizeMaintenanceReadinessAlerts,
  summarizeMaintenanceReadiness,
} from '@/lib/maintenance-math';
import { buildVoyageOfflineFieldPack } from '@/lib/offline-pack';
import { buildPreDepartureChecklist } from '@/lib/readiness-checklist';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import { buildVoyageDossierData } from '@/lib/voyage-dossier';
import type {
  VesselHourMeter,
  VesselMaintenanceTask,
  VesselSpareItem,
} from '@/types/maintenance';

const RAW_EMOJI_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe('Ship Maintenance Seed Catalog & Pure Evaluators', () => {
  it('seeds 3 canonical SO 49 hour meters (75 HP Yanmar), 10 tasks, and 14 spares across all 6 SYSTEMS_CHECKLIST IDs starting strictly nominal', () => {
    const seed = buildDefaultMaintenanceSeed(MAINTENANCE_SEED_BASELINE_ISO);

    expect(seed.meters).toHaveLength(3);
    expect(seed.meters.map((m) => m.meterKey)).toEqual([
      'yanmar-main',
      'aux-generator',
      'rainman-watermaker',
    ]);
    // Must stay harmonized with locked JEANNEAU_49_SPECS (75 HP Yanmar 4JH4-TE)
    expect(JEANNEAU_49_SPECS.engineHorsepower).toBe(75);
    expect(seed.meters[0].label).toContain('75 HP');
    expect(seed.meters[0].label).toContain('4JH4-TE');

    expect(seed.tasks).toHaveLength(10);
    expect(seed.spares).toHaveLength(14);

    // Every canonical SYSTEMS_CHECKLIST ID must be represented in the spares ledger
    const lockedIds = SYSTEMS_CHECKLIST.map((s) => s.id);
    const spareSystemIds = new Set(seed.spares.map((s) => s.systemId));
    for (const id of lockedIds) {
      expect(MAINTENANCE_SYSTEM_IDS).toContain(id);
      expect(spareSystemIds.has(id as (typeof MAINTENANCE_SYSTEM_IDS)[number])).toBe(
        true
      );
    }

    const evalBundle = summarizeMaintenanceReadiness(
      { meters: seed.meters, tasks: seed.tasks, spares: seed.spares },
      MAINTENANCE_SEED_BASELINE_ISO
    );

    expect(evalBundle.summary.overdueTasksCount).toBe(0);
    expect(evalBundle.summary.dueSoonTasksCount).toBe(0);
    expect(evalBundle.summary.nominalTasksCount).toBe(10);
    expect(evalBundle.summary.lowSparesCount).toBe(0);
    expect(evalBundle.summary.outOfStockSparesCount).toBe(0);
    expect(evalBundle.summary.blockingCount).toBe(0);
    expect(evalBundle.readinessAlerts).toEqual([]);
  });

  it('deterministically evaluates hours-based and days-based overdue, due-soon, and nominal tasks using explicit nowIso', () => {
    const meter: VesselHourMeter = {
      id: 'm1',
      meterKey: 'yanmar-main',
      systemId: 'sys-engine',
      label: 'Yanmar 4JH4-TE 75 HP Main Diesel',
      currentHours: 1500.0,
      updatedByCrewId: null,
      updatedByHandle: 'kevin',
      updatedAt: '2026-12-27T12:00:00.000Z',
    };
    const metersByKey = new Map<string, VesselHourMeter>([[meter.meterKey, meter]]);

    const baseTask: VesselMaintenanceTask = {
      id: 't1',
      taskKey: 'yanmar-oil-filter',
      systemId: 'sys-engine',
      title: 'Oil & Filter Change',
      meterKey: 'yanmar-main',
      intervalHours: 150,
      intervalDays: 365,
      lastServiceHours: 1400.0,
      lastServiceAt: '2026-12-01T12:00:00.000Z',
      lastServiceNote: null,
      lastServicedByHandle: 'kevin',
      criticalForOffshore: true,
      updatedAt: '2026-12-01T12:00:00.000Z',
    };

    // Nominal: 100h elapsed of 150h (50h remaining), 26d elapsed of 365d
    const nominal = evaluateMaintenanceTask(
      baseTask,
      metersByKey,
      '2026-12-27T12:00:00.000Z'
    );
    expect(nominal.status).toBe('ok');
    expect(nominal.hoursSinceLastService).toBe(100);
    expect(nominal.hoursRemaining).toBe(50);
    expect(nominal.daysSinceLastService).toBe(26);
    expect(nominal.progressPct).toBe(67);

    // Due soon via hours (<= 25h remaining: 130h elapsed of 150h -> 20h remaining)
    const dueSoonHours = evaluateMaintenanceTask(
      { ...baseTask, lastServiceHours: 1370.0 },
      metersByKey,
      '2026-12-27T12:00:00.000Z'
    );
    expect(dueSoonHours.status).toBe('due-soon');
    expect(dueSoonHours.hoursRemaining).toBe(20);
    expect(dueSoonHours.dueSummary).toBe('20.0 h remaining');

    // Overdue via hours (165h elapsed of 150h -> 15h overdue)
    const overdueHours = evaluateMaintenanceTask(
      { ...baseTask, lastServiceHours: 1335.0 },
      metersByKey,
      '2026-12-27T12:00:00.000Z'
    );
    expect(overdueHours.status).toBe('overdue');
    expect(overdueHours.hoursRemaining).toBe(-15);
    expect(overdueHours.progressPct).toBe(100);
    expect(overdueHours.dueSummary).toBe('15.0 h overdue');

    // Calendar-only task due soon (20d elapsed of 30d -> 10d remaining <= 14d)
    const calTask: VesselMaintenanceTask = {
      ...baseTask,
      id: 't2',
      taskKey: 'lithium-bms-balance',
      systemId: 'sys-power',
      meterKey: null,
      intervalHours: null,
      intervalDays: 30,
      lastServiceHours: null,
      lastServiceAt: '2026-12-07T12:00:00.000Z',
    };
    const dueSoonDays = evaluateMaintenanceTask(
      calTask,
      metersByKey,
      '2026-12-27T12:00:00.000Z'
    );
    expect(dueSoonDays.status).toBe('due-soon');
    expect(dueSoonDays.daysSinceLastService).toBe(20);
    expect(dueSoonDays.daysRemaining).toBe(10);

    // Calendar-only task overdue (35d elapsed of 30d -> 5d overdue)
    const overdueDays = evaluateMaintenanceTask(
      calTask,
      metersByKey,
      '2027-01-11T12:00:00.000Z'
    );
    expect(overdueDays.status).toBe('overdue');
    expect(overdueDays.daysRemaining).toBe(-5);
    expect(overdueDays.dueSummary).toBe('5 d overdue');

    // Never-serviced calendar task defaults to overdue
    const neverServiced = evaluateMaintenanceTask(
      { ...calTask, lastServiceAt: null },
      metersByKey,
      '2026-12-27T12:00:00.000Z'
    );
    expect(neverServiced.status).toBe('overdue');
  });

  it('evaluates spare stock states (ok, low, out) and emits alerts only for overdue tasks and low/out offshore-critical spares', () => {
    const baseSpare: VesselSpareItem = {
      id: 's1',
      spareKey: 'racor-2010pm-or',
      systemId: 'sys-engine',
      name: 'Racor 500 Fuel Filters',
      partNumber: '2010PM-OR',
      stowageLocation: 'Engine Room',
      quantityOnHand: 4,
      minRequiredQty: 4,
      unit: 'pcs',
      criticalForOffshore: true,
      lastVerifiedAt: MAINTENANCE_SEED_BASELINE_ISO,
      updatedByHandle: 'kevin',
      updatedAt: MAINTENANCE_SEED_BASELINE_ISO,
    };

    expect(evaluateSpareStock(baseSpare).stockStatus).toBe('ok');
    expect(evaluateSpareStock({ ...baseSpare, quantityOnHand: 2 })).toMatchObject({
      stockStatus: 'low',
      deficitQty: 2,
    });
    expect(evaluateSpareStock({ ...baseSpare, quantityOnHand: 0 })).toMatchObject({
      stockStatus: 'out',
      deficitQty: 4,
    });

    // Non-critical low spare is tracked in lowSparesCount but does not emit a blocking readiness alert
    const nonCriticalLow = evaluateSpareStock({
      ...baseSpare,
      spareKey: 'shurflo-backup',
      criticalForOffshore: false,
      quantityOnHand: 0,
      minRequiredQty: 1,
    });
    const criticalOut = evaluateSpareStock({
      ...baseSpare,
      quantityOnHand: 0,
    });

    const alerts = buildMaintenanceReadinessAlerts([], [nonCriticalLow, criticalOut]);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].id).toBe('maint:spare:racor-2010pm-or');
    expect(alerts[0].severity).toBe('out');
    expect(RAW_EMOJI_REGEX.test(alerts[0].title)).toBe(false);
    expect(RAW_EMOJI_REGEX.test(alerts[0].detail)).toBe(false);
  });

  it('strips raw emojis and control characters from user maintenance copy and sanitizes alert arrays', () => {
    const cleaned = cleanMaintenanceCopy('⚠️ Changed oil \u0007 🔧 filter\n\tOK ✅', 120);
    expect(cleaned).toBe('Changed oil filter OK');
    expect(RAW_EMOJI_REGEX.test(cleaned)).toBe(false);

    const sanitized = sanitizeMaintenanceReadinessAlerts([
      {
        id: 'maint:task:yanmar-oil-filter',
        kind: 'overdue-task',
        taskKey: 'yanmar-oil-filter',
        systemId: 'sys-engine',
        title: '⚠️ Overdue Service: Oil Change',
        detail: '15.0 h overdue 🔧',
        criticalForOffshore: true,
        severity: 'overdue',
      },
      // Invalid key / bad systemId should be dropped
      {
        id: 'maint:task:__proto__',
        kind: 'overdue-task',
        taskKey: '../bad',
        systemId: 'sys-unknown',
        title: 'Bad',
        detail: 'Bad',
        criticalForOffshore: true,
        severity: 'overdue',
      },
      // Prototype keys that match alphanumeric regex must ALSO be dropped
      {
        id: 'maint:task:constructor',
        kind: 'overdue-task',
        taskKey: 'constructor',
        systemId: 'sys-engine',
        title: 'Proto Attack Task',
        detail: 'Bad',
        criticalForOffshore: true,
        severity: 'overdue',
      },
      {
        id: 'maint:spare:prototype',
        kind: 'low-spare',
        spareKey: 'prototype',
        systemId: 'sys-engine',
        title: 'Proto Attack Spare',
        detail: 'Bad',
        criticalForOffshore: true,
        severity: 'low',
      },
      {
        id: 'maint:spare:toString',
        kind: 'low-spare',
        spareKey: 'toString',
        systemId: 'sys-engine',
        title: 'Proto Attack toString',
        detail: 'Bad',
        criticalForOffshore: true,
        severity: 'out',
      },
    ]);
    expect(sanitized).toHaveLength(1);
    expect(sanitized[0].title).toBe('Overdue Service: Oil Change');
    expect(sanitized[0].detail).toBe('15.0 h overdue');
  });

  it('reports calendar days cleanly when a dual-interval task is overdue by days while hours remain nominal', () => {
    const meter: VesselHourMeter = {
      id: 'm-dual',
      meterKey: 'yanmar-main',
      systemId: 'sys-engine',
      label: 'Yanmar 4JH4-TE 75 HP Main Diesel',
      currentHours: 1420.0,
      updatedByCrewId: null,
      updatedByHandle: 'kevin',
      updatedAt: '2026-12-27T12:00:00.000Z',
    };
    const metersByKey = new Map<string, VesselHourMeter>([[meter.meterKey, meter]]);

    const dualTask: VesselMaintenanceTask = {
      id: 't-dual',
      taskKey: 'yanmar-annual-oil',
      systemId: 'sys-engine',
      title: 'Annual Yanmar Oil & Filter Change',
      meterKey: 'yanmar-main',
      intervalHours: 250,
      intervalDays: 365,
      // Only 20h elapsed (230h remaining -> nominal on hours), but 380d elapsed -> 15d overdue on calendar!
      lastServiceHours: 1400.0,
      lastServiceAt: '2025-12-12T12:00:00.000Z',
      lastServiceNote: null,
      lastServicedByHandle: 'kevin',
      criticalForOffshore: true,
      updatedAt: '2025-12-12T12:00:00.000Z',
    };

    const evaluated = evaluateMaintenanceTask(
      dualTask,
      metersByKey,
      '2026-12-27T12:00:00.000Z'
    );
    expect(evaluated.status).toBe('overdue');
    expect(evaluated.hoursRemaining).toBe(230);
    expect(evaluated.daysRemaining).toBe(-15);
    expect(evaluated.dueSummary).toBe('15 d overdue');

    const alerts = buildMaintenanceReadinessAlerts([evaluated], []);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].detail).toContain('Last serviced 380 d ago');
    expect(alerts[0].detail).toContain('interval 365 d; 15 d overdue');
    expect(alerts[0].detail).not.toContain('20.0 h');
  });
});

describe('Pre-Departure Readiness Checklist & Dossier Maintenance Auto-Surfacing', () => {
  const timeline = computeVoyageTimeline(
    FLAGSHIP_VOYAGE_SCENARIO,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP,
    SUR_LA_MER_ENVELOPE,
    '2027-10-15'
  );
  const ledger = computeVoyageRegulatoryLedger(
    FLAGSHIP_VOYAGE_SCENARIO,
    NAV_NODE_MAP,
    CORRIDOR_EDGE_MAP,
    SUR_LA_MER_ENVELOPE
  );

  it('preserves 100% 5-argument backward compatibility on buildPreDepartureChecklist', () => {
    const fiveArg = buildPreDepartureChecklist(
      FLAGSHIP_VOYAGE_SCENARIO,
      timeline,
      ledger,
      SUR_LA_MER_ENVELOPE,
      []
    );
    const sixArgEmpty = buildPreDepartureChecklist(
      FLAGSHIP_VOYAGE_SCENARIO,
      timeline,
      ledger,
      SUR_LA_MER_ENVELOPE,
      [],
      []
    );
    expect(fiveArg).toEqual(sixArgEmpty);
    expect(fiveArg.some((item) => item.id.startsWith('maint:'))).toBe(false);
  });

  it('auto-surfaces overdue maintenance tasks (T-48h critical / T-14d non-critical) and low/out critical spares (T-14d) into checklist and Passage Dossier Section 08', () => {
    const seed = buildDefaultMaintenanceSeed(MAINTENANCE_SEED_BASELINE_ISO);
    // Advance Yanmar meter so 150h oil change (critical) & 500h gearbox (non-critical) are overdue
    const boostedMeters = seed.meters.map((m) =>
      m.meterKey === 'yanmar-main' ? { ...m, currentHours: 1700.0 } : m
    );
    const depletedSpares = seed.spares.map((s) =>
      s.spareKey === 'yanmar-impeller-129670' ? { ...s, quantityOnHand: 0 } : s
    );

    const evalBundle = summarizeMaintenanceReadiness(
      { meters: boostedMeters, tasks: seed.tasks, spares: depletedSpares },
      MAINTENANCE_SEED_BASELINE_ISO
    );

    expect(evalBundle.summary.overdueTasksCount).toBeGreaterThanOrEqual(4);
    expect(evalBundle.summary.outOfStockSparesCount).toBe(1);

    const checklist = buildPreDepartureChecklist(
      FLAGSHIP_VOYAGE_SCENARIO,
      timeline,
      ledger,
      SUR_LA_MER_ENVELOPE,
      [],
      evalBundle.readinessAlerts
    );

    const oilItem = checklist.find((i) => i.id === 'maint:task:yanmar-oil-filter');
    expect(oilItem).toBeDefined();
    expect(oilItem!.bucket).toBe('T-48h');
    expect(oilItem!.category).toBe('systems');
    expect(oilItem!.required).toBe(true);
    expect(oilItem!.sourceLabel).toBe('Ship Maintenance Log');

    const gearboxItem = checklist.find(
      (i) => i.id === 'maint:task:yanmar-gearbox-shaft'
    );
    expect(gearboxItem).toBeDefined();
    expect(gearboxItem!.bucket).toBe('T-14d');
    expect(gearboxItem!.required).toBe(true);
    expect(gearboxItem!.sourceLabel).toBe('Ship Maintenance Log');

    const impellerItem = checklist.find(
      (i) => i.id === 'maint:spare:yanmar-impeller-129670'
    );
    expect(impellerItem).toBeDefined();
    expect(impellerItem!.bucket).toBe('T-14d');
    expect(impellerItem!.category).toBe('systems');
    expect(impellerItem!.required).toBe(true);
    expect(impellerItem!.sourceLabel).toBe('Spares Ledger');

    // Dossier Section 08 includes the exact surfaced items and alerts
    const dossier = buildVoyageDossierData(
      FLAGSHIP_VOYAGE_SCENARIO,
      timeline,
      SUR_LA_MER_ENVELOPE,
      [],
      ledger,
      { maintenanceAlerts: evalBundle.readinessAlerts }
    );
    expect(dossier.watchBillAndReadiness.maintenanceAlerts.length).toBe(
      evalBundle.readinessAlerts.length
    );
    expect(
      dossier.watchBillAndReadiness.checklist.some(
        (i) => i.id === 'maint:task:yanmar-oil-filter'
      )
    ).toBe(true);
    expect(
      dossier.watchBillAndReadiness.checklist.some(
        (i) => i.id === 'maint:spare:yanmar-impeller-129670'
      )
    ).toBe(true);
  });

  it('sanitizes top-level maintenanceAlerts inside buildVoyageOfflineFieldPack', () => {
    const pack = buildVoyageOfflineFieldPack({
      scenario: FLAGSHIP_VOYAGE_SCENARIO,
      startDateIso: '2027-10-15',
      vesselKey: 'sur-la-mer',
      vessel: SUR_LA_MER_ENVELOPE,
      namingMode: 'dual',
      timeline,
      ledger,
      maintenanceAlerts: [
        {
          id: 'maint:task:yanmar-oil-filter',
          kind: 'overdue-task',
          taskKey: 'yanmar-oil-filter',
          systemId: 'sys-engine',
          title: '⚠️ Overdue Service: Oil Change 🔧',
          detail: '15.0 h overdue ✅',
          criticalForOffshore: true,
          severity: 'overdue',
        },
        {
          id: 'maint:task:constructor',
          kind: 'overdue-task',
          taskKey: 'constructor',
          systemId: 'sys-engine',
          title: 'Malicious Prototype Key',
          detail: 'Should be stripped',
          criticalForOffshore: true,
          severity: 'overdue',
        },
      ],
    });

    expect(pack.maintenanceAlerts).toHaveLength(1);
    expect(pack.maintenanceAlerts![0].title).toBe('Overdue Service: Oil Change');
    expect(pack.maintenanceAlerts![0].detail).toBe('15.0 h overdue');
    expect(pack.maintenanceAlerts).toEqual(
      pack.dossier.watchBillAndReadiness.maintenanceAlerts
    );
  });

  it('renders SystemsChecklist SSR markup cleanly with zero raw Unicode emojis, zero border-l-4, and zero neon hex', () => {
    const html = renderToStaticMarkup(React.createElement(SystemsChecklist));
    expect(html).toContain('BLUEWATER SYSTEMS');
    expect(html).toContain('maintenance-command-deck');
    expect(html).toContain('Yanmar 4JH4-TE 75 HP Main Diesel');
    expect(html).toContain('Racor 500 Primary Fuel Filter Elements');
    expect(RAW_EMOJI_REGEX.test(html)).toBe(false);
    expect(html).not.toContain('border-l-4');
    expect(html.toUpperCase()).not.toContain('#79F0FA');
    expect(html.toUpperCase()).not.toContain('#7BE4C4');

    const src = fs.readFileSync(
      path.join(process.cwd(), 'src/components/yacht/SystemsChecklist.tsx'),
      'utf8'
    );
    expect(RAW_EMOJI_REGEX.test(src)).toBe(false);
    expect(src).not.toContain('border-l-4');
  });
});
