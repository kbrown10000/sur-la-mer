import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import VoyageDossierPrintClient from '@/components/voyages/VoyageDossierPrintClient';
import { CORRIDOR_EDGES, CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  CURATED_VOYAGE_PRESETS,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import {
  resetFallbackPlannerStore,
  upsertFallbackVoyageReadiness,
} from '@/lib/planner-store';
import {
  buildPreDepartureChecklist,
  sanitizeChecklistStatusMap,
  sanitizeCustomReadinessItems,
  summarizeReadinessProgress,
} from '@/lib/readiness-checklist';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import { isFreshwaterOrInland } from '@/lib/transit-constraints';
import {
  buildVoyageDossierData,
  DOSSIER_DRAFT_STORAGE_PREFIX,
  loadVoyageDossierDraft,
  saveVoyageDossierDraft,
  shouldPersistDossierDraft,
} from '@/lib/voyage-dossier';
import {
  DEFAULT_WATCH_BILL_CONFIG,
  deriveLegTimezoneOffsetHours,
  generateOffshoreWatchBill,
  isDefaultWatchBillConfig,
  isMultiDayOffshoreLeg,
  sanitizeWatchBillConfig,
} from '@/lib/watch-bill';
import type { WatchSystemId } from '@/types/readiness';

const RAW_EMOJI_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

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

describe('Offshore Watch Bill Engine (src/lib/watch-bill.ts)', () => {
  it('matches exactly 56/70 multi-day offshore & long-coastal corridors and excludes all 13 pure inland canals/rivers/lakes', () => {
    let offshoreCount = 0;
    let pureInlandCount = 0;

    for (const edge of CORRIDOR_EDGES) {
      const estHours = edge.distanceNM / SUR_LA_MER_ENVELOPE.cruisingMotorSpeedKts;
      const qualifies = isMultiDayOffshoreLeg(
        { underwayHours: estHours, distanceNM: edge.distanceNM },
        edge
      );
      if (qualifies) {
        offshoreCount += 1;
      }

      if (isFreshwaterOrInland(edge.waterType) && edge.id !== 'costa-rica-to-panama') {
        pureInlandCount += 1;
        expect(qualifies).toBe(false);
      }
    }

    expect(CORRIDOR_EDGES.length).toBe(70);
    expect(pureInlandCount).toBe(13);
    expect(offshoreCount).toBe(56);

    // Key flagship ocean passages must qualify
    for (const oceanId of [
      'sb-to-hawaii',
      'cabo-to-marquesas',
      'tahiti-to-fiji',
      'canaries-to-st-lucia-trades',
      'st-johns-to-qaqortoq',
    ]) {
      const edge = CORRIDOR_EDGE_MAP.get(oceanId)!;
      expect(edge).toBeDefined();
      expect(
        isMultiDayOffshoreLeg(
          {
            underwayHours: edge.distanceNM / SUR_LA_MER_ENVELOPE.cruisingMotorSpeedKts,
            distanceNM: edge.distanceNM,
          },
          edge
        )
      ).toBe(true);
    }

    // Key pure inland corridors must NOT qualify
    for (const inlandId of [
      'montreal-to-kingston-seaway',
      'catskill-to-oswego-erie-oswego',
      'nyc-to-catskill-hudson',
    ]) {
      const edge = CORRIDOR_EDGE_MAP.get(inlandId)!;
      expect(edge).toBeDefined();
      expect(
        isMultiDayOffshoreLeg(
          {
            underwayHours: edge.distanceNM / SUR_LA_MER_ENVELOPE.cruisingMotorSpeedKts,
            distanceNM: edge.distanceNM,
          },
          edge
        )
      ).toBe(false);
    }
  });

  it('computes antimeridian-safe midpoint timezones and produces clean +0 (never -0) on gibraltar-to-mallorca', () => {
    // Tahiti (-149.57) -> Fiji (+177.38): midpoint is ~-166.1° => UTC-11 (not Central Europe +1!)
    const tahiti = NAV_NODE_MAP.get('tahiti-papeete')!;
    const fiji = NAV_NODE_MAP.get('denarau-fiji')!;
    const fijiTz = deriveLegTimezoneOffsetHours(tahiti.lon, fiji.lon);
    expect(fijiTz).toBe(-11);

    // Gibraltar (-5.35) -> Mallorca (+2.65): midpoint is -1.35° => clean 0 (Object.is(tz, 0))
    const gibraltar = NAV_NODE_MAP.get('gibraltar')!;
    const mallorca = NAV_NODE_MAP.get('mallorca')!;
    const gibMallorcaTz = deriveLegTimezoneOffsetHours(gibraltar.lon, mallorca.lon);
    expect(Object.is(gibMallorcaTz, 0)).toBe(true);
    expect(Object.is(gibMallorcaTz, -0)).toBe(false);

    // Major ports sanity checks (Math.round(lon/15) eliminates truncation bias)
    const sb = NAV_NODE_MAP.get('santa-barbara')!;
    const honolulu = NAV_NODE_MAP.get('honolulu-hawaii')!;
    const sbHawaiiTz = deriveLegTimezoneOffsetHours(sb.lon, honolulu.lon);
    expect(sbHawaiiTz).toBe(-9);

    const stJohns = NAV_NODE_MAP.get('st-johns-newfoundland')!;
    const qaqortoq = NAV_NODE_MAP.get('qaqortoq-greenland')!;
    const greenlandTz = deriveLegTimezoneOffsetHours(stJohns.lon, qaqortoq.lon);
    expect(greenlandTz).toBe(-3);

    // Non-finite guard
    expect(Object.is(deriveLegTimezoneOffsetHours(NaN, 10), 0)).toBe(true);
  });

  it('guarantees exact [0, 24) continuity with zero gaps or overlaps across all 4 watch systems and crew counts 2..8', () => {
    const systems: WatchSystemId[] = [
      'three-on-six-off',
      'swedish-watch',
      'two-person-watch',
      'four-on-eight-off',
    ];

    for (const system of systems) {
      for (const doggedWatches of [true, false]) {
        for (let n = 2; n <= 8; n += 1) {
          const watchstanders = Array.from({ length: n }, (_, i) => `Crew ${i + 1}`);
          const schedule = generateOffshoreWatchBill(
            {
              legNumber: 1,
              system,
              watchstanders,
              doggedWatches,
              skipperFloat: false,
              timezoneOffsetHours: -5,
              includeMaybeCrew: false,
            },
            { daysCount: 3 }
          );

          expect(schedule.days.length).toBe(3);
          expect(schedule.totalHoursPerDay).toBe(24);

          for (const day of schedule.days) {
            expect(day.slots.length).toBeGreaterThan(0);
            expect(day.slots[0].startHourUtc).toBe(0);
            expect(day.slots[day.slots.length - 1].endHourUtc).toBe(24);

            let totalHrs = 0;
            for (let i = 0; i < day.slots.length; i += 1) {
              const slot = day.slots[i];
              expect(slot.endHourUtc).toBeGreaterThan(slot.startHourUtc);
              if (i > 0) {
                expect(slot.startHourUtc).toBe(day.slots[i - 1].endHourUtc);
              }
              expect(slot.onWatch.length).toBeGreaterThanOrEqual(1);
              expect(slot.standbyBuddy.length).toBeGreaterThan(0);
              totalHrs += slot.endHourUtc - slot.startHourUtc;
            }
            expect(totalHrs).toBe(24);
          }
        }
      }
    }
  });

  it('enforces Advisory 1 on two-person-watch: 7 blocks/day (3/3 night + 4/4 day), zero midnight double-watch, solo-with-advisory for N=3, and stride-2 pairs with zero consecutive slots for odd N=5, 7', () => {
    // Check exact 7-block template
    const base2 = generateOffshoreWatchBill(
      {
        system: 'two-person-watch',
        watchstanders: ['Alice', 'Bob'],
        timezoneOffsetHours: 0,
      },
      { daysCount: 3 }
    );
    expect(base2.days[0].slots.map((s) => [s.startHourUtc, s.endHourUtc])).toEqual([
      [0, 3],
      [3, 6],
      [6, 9],
      [9, 13],
      [13, 17],
      [17, 21],
      [21, 24],
    ]);

    // Verify ZERO consecutive-slot overlap (including across midnight) for ALL N in 2..8
    for (let n = 2; n <= 8; n += 1) {
      const watchstanders = Array.from({ length: n }, (_, i) => `Crew ${i + 1}`);
      const sched = generateOffshoreWatchBill(
        {
          system: 'two-person-watch',
          watchstanders,
          skipperFloat: false,
        },
        { daysCount: 3 }
      );

      const allSlots = sched.days.flatMap((d) => d.slots);
      for (let i = 1; i < allSlots.length; i += 1) {
        const prev = new Set(allSlots[i - 1].onWatch);
        const curr = allSlots[i].onWatch;
        for (const member of curr) {
          expect(prev.has(member)).toBe(false);
        }
      }

      if (n === 2) {
        expect(allSlots[0].onWatch).toEqual(['Crew 1']);
        expect(allSlots[6].onWatch).toEqual(['Crew 1']); // Day 1 21:00-00:00
        expect(allSlots[7].onWatch).toEqual(['Crew 2']); // Day 2 00:00-03:00 (no midnight double watch!)
      } else if (n === 3) {
        expect(allSlots[0].onWatch.length).toBe(1);
        expect(sched.advisories.some((a) => /3 active watchstanders/i.test(a))).toBe(
          true
        );
      } else if (n === 4 || n === 6 || n === 8) {
        expect(allSlots[0].onWatch.length).toBe(2);
        expect(allSlots[0].onWatch).toEqual(['Crew 1', 'Crew 2']);
        expect(allSlots[1].onWatch).toEqual(['Crew 3', 'Crew 4']);
      } else if (n === 5) {
        // Stride-2 pairs: [0,1], [2,3], [4,0], [1,2], [3,4]...
        expect(allSlots[0].onWatch).toEqual(['Crew 1', 'Crew 2']);
        expect(allSlots[1].onWatch).toEqual(['Crew 3', 'Crew 4']);
        expect(allSlots[2].onWatch).toEqual(['Crew 5', 'Crew 1']);
        expect(sched.rotatesDaily).toBe(true);
        expect(sched.advisories.some((a) => /stride-2/i.test(a))).toBe(true);
      } else if (n === 7) {
        expect(allSlots[0].onWatch).toEqual(['Crew 1', 'Crew 2']);
        expect(allSlots[1].onWatch).toEqual(['Crew 3', 'Crew 4']);
        expect(allSlots[2].onWatch).toEqual(['Crew 5', 'Crew 6']);
        expect(allSlots[3].onWatch).toEqual(['Crew 7', 'Crew 1']);
        expect(sched.rotatesDaily).toBe(false);
        expect(sched.advisories.some((a) => /stride-2/i.test(a))).toBe(true);
      }
    }
  });

  it('emits non-coprime advisories (N=4 on 3-on/6-off, N=5 on Swedish, N=2 on 3-on/6-off) and handles skipper-float safely', () => {
    const n4ThreeSix = generateOffshoreWatchBill({
      system: 'three-on-six-off',
      watchstanders: ['A', 'B', 'C', 'D'],
    });
    expect(n4ThreeSix.rotatesDaily).toBe(false);
    expect(n4ThreeSix.advisories.some((a) => /8 mod 4 = 0/i.test(a))).toBe(true);

    const n5Swedish = generateOffshoreWatchBill({
      system: 'swedish-watch',
      watchstanders: ['A', 'B', 'C', 'D', 'E'],
    });
    expect(n5Swedish.rotatesDaily).toBe(false);
    expect(n5Swedish.advisories.some((a) => /5 mod 5 = 0/i.test(a))).toBe(true);

    const n2ThreeSix = generateOffshoreWatchBill({
      system: 'three-on-six-off',
      watchstanders: ['A', 'B'],
    });
    expect(n2ThreeSix.rotatesDaily).toBe(false);
    expect(n2ThreeSix.advisories.some((a) => /3-on\/3-off/i.test(a))).toBe(true);

    // Skipper-float auto-disabled when N < 4
    const floatUnder4 = generateOffshoreWatchBill({
      system: 'three-on-six-off',
      watchstanders: ['Skipper', 'Crew B', 'Crew C'],
      skipperFloat: true,
    });
    expect(floatUnder4.floatingSkipper).toBeNull();
    expect(floatUnder4.config.skipperFloat).toBe(false);
    expect(floatUnder4.activeWatchstanders).toEqual(['Skipper', 'Crew B', 'Crew C']);
    expect(
      floatUnder4.advisories.some((a) => /at least 4 crew/i.test(a))
    ).toBe(true);

    // Skipper-float enabled when N >= 4 removes first skipper and unlocks daily rotation on 3-on/6-off!
    const float4 = generateOffshoreWatchBill({
      system: 'three-on-six-off',
      watchstanders: ['Skipper Jeff', 'Kevin', 'Sarah', 'Maya'],
      skipperFloat: true,
    });
    expect(float4.floatingSkipper).toBe('Skipper Jeff');
    expect(float4.config.skipperFloat).toBe(true);
    expect(float4.activeWatchstanders).toEqual(['Kevin', 'Sarah', 'Maya']);
    expect(float4.rotatesDaily).toBe(true);
  });

  it('blocks all 13 Object.prototype keys case-insensitively in sanitizeWatchBillConfig', () => {
    const poisoned: Record<string, unknown> = {
      system: 'swedish-watch',
      watchstanders: ['Jeff', 'Kevin', '__proto__', 'ToString', 'constructor'],
      timezoneOffsetHours: -8,
    };
    for (const k of ALL_13_PROTO_KEYS) {
      Object.defineProperty(poisoned, k, {
        value: 'POLLUTED',
        enumerable: true,
        configurable: true,
      });
    }

    const clean = sanitizeWatchBillConfig(poisoned);
    expect(clean.system).toBe('swedish-watch');
    expect(clean.watchstanders).toEqual(['Jeff', 'Kevin']);
    expect(clean.timezoneOffsetHours).toBe(-8);
    expect(isDefaultWatchBillConfig(DEFAULT_WATCH_BILL_CONFIG)).toBe(true);
    expect(isDefaultWatchBillConfig(clean)).toBe(false);

    // Fallback watchstanders must also filter out forbidden prototype keys & deduplicate
    const cleanFallback = sanitizeWatchBillConfig(undefined, {
      watchstanders: ['__proto__', 'constructor', 'toString'],
    });
    expect(cleanFallback.watchstanders).toEqual(
      DEFAULT_WATCH_BILL_CONFIG.watchstanders
    );

    const mixedFallback = sanitizeWatchBillConfig(undefined, {
      watchstanders: ['Alice', '__proto__', 'Bob', 'alice', 'constructor'],
    });
    expect(mixedFallback.watchstanders).toEqual(['Alice', 'Bob']);

    // Offline fallback planner store must drop whitespace-padded prototype keys
    resetFallbackPlannerStore();
    const stored = upsertFallbackVoyageReadiness({
      voyageId: 'sb-to-amalfi-2027',
      legNumber: 0,
      checklistItems: {
        ' __proto__ ': { checked: true },
        ' constructor ': { checked: true },
        'core:ditch-bag': { checked: true, checkedByHandle: 'skipper' },
      },
    });
    expect(Object.keys(stored.checklistItems)).toEqual(['core:ditch-bag']);
    resetFallbackPlannerStore();
  });
});

describe('Pre-Departure Readiness Checklist & Dossier Section 08', () => {
  it('auto-derives Fiji 48h FRCS/BAF, Greenland GREENPOS/Arctic Command, Panama ACP, and Seaway directives with deterministic stable IDs and zero emojis', () => {
    const southPacific = CURATED_VOYAGE_PRESETS.find(
      (p) => p.id === 'sb-to-south-pacific'
    )!;
    const spTimeline = computeVoyageTimeline(
      southPacific,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      southPacific.defaultStartDateIso
    );
    const spLedger = computeVoyageRegulatoryLedger(
      southPacific,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    const spChecklist = buildPreDepartureChecklist(
      southPacific,
      spTimeline,
      spLedger,
      SUR_LA_MER_ENVELOPE
    );
    expect(spChecklist.some((i) => i.id === 'clr:fiji-frcs-biosecurity')).toBe(true);
    expect(
      spChecklist.some(
        (i) => /FRCS/i.test(i.detail) && /48 hours/i.test(i.detail)
      )
    ).toBe(true);

    // Greenland route: GREENPOS & Arctic Command
    const greenland = CURATED_VOYAGE_PRESETS.find(
      (p) => p.id === 'maine-to-greenland'
    )!;
    const glTimeline = computeVoyageTimeline(
      greenland,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      greenland.defaultStartDateIso
    );
    const glLedger = computeVoyageRegulatoryLedger(
      greenland,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    const glChecklist = buildPreDepartureChecklist(
      greenland,
      glTimeline,
      glLedger,
      SUR_LA_MER_ENVELOPE
    );
    expect(glChecklist.some((i) => i.id === 'clr:greenland-arctic-command')).toBe(
      true
    );
    expect(glChecklist.some((i) => /GREENPOS/i.test(i.detail))).toBe(true);

    // Flagship Panama ACP + SailClear
    const flagTimeline = computeVoyageTimeline(
      FLAGSHIP_VOYAGE_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      FLAGSHIP_VOYAGE_SCENARIO.defaultStartDateIso
    );
    const flagLedger = computeVoyageRegulatoryLedger(
      FLAGSHIP_VOYAGE_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    const flagChecklist = buildPreDepartureChecklist(
      FLAGSHIP_VOYAGE_SCENARIO,
      flagTimeline,
      flagLedger,
      SUR_LA_MER_ENVELOPE
    );
    expect(flagChecklist.some((i) => i.id === 'clr:panama-acp-96h-zarpe')).toBe(
      true
    );
    expect(flagChecklist.some((i) => i.id === 'clr:bermuda-sailclear')).toBe(true);
    expect(flagChecklist.some((i) => i.id === 'core:ditch-bag')).toBe(true);

    // Seaway route (Voyage B1) & Mast-down route (Voyage B2)
    const b1Timeline = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B1_SCENARIO.defaultStartDateIso
    );
    const b1Ledger = computeVoyageRegulatoryLedger(
      VOYAGE_B1_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    const b1Checklist = buildPreDepartureChecklist(
      VOYAGE_B1_SCENARIO,
      b1Timeline,
      b1Ledger,
      SUR_LA_MER_ENVELOPE
    );
    expect(b1Checklist.some((i) => i.id.startsWith('pb:st-lawrence-seaway:'))).toBe(
      true
    );

    const b2Timeline = computeVoyageTimeline(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B2_SCENARIO.defaultStartDateIso
    );
    const b2Ledger = computeVoyageRegulatoryLedger(
      VOYAGE_B2_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    const b2Checklist = buildPreDepartureChecklist(
      VOYAGE_B2_SCENARIO,
      b2Timeline,
      b2Ledger,
      SUR_LA_MER_ENVELOPE
    );
    expect(b2Checklist.some((i) => i.id === 'core:mast-unstep-rigging')).toBe(true);

    // Zero raw Unicode emojis or dingbats across all compiled checklists
    for (const item of [...spChecklist, ...glChecklist, ...flagChecklist, ...b1Checklist, ...b2Checklist]) {
      expect(RAW_EMOJI_REGEX.test(item.title)).toBe(false);
      expect(RAW_EMOJI_REGEX.test(item.detail)).toBe(false);
      expect(RAW_EMOJI_REGEX.test(item.sourceLabel)).toBe(false);
    }

    // Progress summarizer math
    const progress = summarizeReadinessProgress(flagChecklist, {
      'core:ditch-bag': { checked: true, checkedByHandle: 'skipper' },
    });
    expect(progress.completed).toBe(1);
    expect(progress.total).toBe(flagChecklist.length);
    expect(progress.completionPct).toBe(Math.round((1 / flagChecklist.length) * 100));
  });

  it('attaches St. Lawrence Seaway playbook on dynamic Tadoussac -> Quebec City -> Montreal routes and verifies every corridor ID referenced in readiness-checklist.ts exists in CORRIDOR_EDGE_MAP', () => {
    // Dynamic route traversing tadoussac-to-quebec-city and quebec-city-to-montreal (WITHOUT montreal-to-kingston-seaway)
    const dynamicStLawrenceScenario = {
      id: 'dynamic-tadoussac-montreal',
      slug: 'dynamic-tadoussac-montreal',
      title: 'Tadoussac to Montreal',
      tagline: 'Dynamic St. Lawrence river passage',
      originNodeId: 'tadoussac',
      destinationNodeId: 'montreal',
      defaultStartDateIso: '2027-07-10',
      vesselProfileId: SUR_LA_MER_ENVELOPE.id,
      bounds: {
        lonMin: -74.0,
        lonMax: -69.5,
        latMin: 45.2,
        latMax: 48.5,
      },
      layovers: [],
      corridorRefs: [
        { edgeId: 'tadoussac-to-quebec-city', direction: 'forward' as const },
        { edgeId: 'quebec-city-to-montreal', direction: 'forward' as const },
      ],
    };

    const dynTimeline = computeVoyageTimeline(
      dynamicStLawrenceScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      dynamicStLawrenceScenario.defaultStartDateIso
    );
    const dynLedger = computeVoyageRegulatoryLedger(
      dynamicStLawrenceScenario,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    const dynChecklist = buildPreDepartureChecklist(
      dynamicStLawrenceScenario,
      dynTimeline,
      dynLedger,
      SUR_LA_MER_ENVELOPE
    );
    expect(
      dynChecklist.some((item) => item.id.startsWith('pb:st-lawrence-seaway:'))
    ).toBe(true);

    // Exhaustive audit: EVERY edgeIds.has('...') referenced in src/lib/readiness-checklist.ts MUST exist in CORRIDOR_EDGE_MAP
    const checklistSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/readiness-checklist.ts'),
      'utf8'
    );
    const edgeRefs = Array.from(
      checklistSrc.matchAll(/edgeIds\.has\(['"]([^'"]+)['"]\)/g),
      (m) => m[1]
    );
    expect(edgeRefs.length).toBeGreaterThan(20);
    for (const edgeId of edgeRefs) {
      expect(
        CORRIDOR_EDGE_MAP.has(edgeId),
        `Expected corridor edge "${edgeId}" in src/lib/readiness-checklist.ts to exist in CORRIDOR_EDGE_MAP`
      ).toBe(true);
    }
  });

  it('blocks all 13 Object.prototype keys in checklist status & custom item sanitizers', () => {
    const poisonedStatus: Record<string, unknown> = {
      'core:ditch-bag': { checked: true, checkedByHandle: 'alice' },
    };
    for (const key of ALL_13_PROTO_KEYS) {
      Object.defineProperty(poisonedStatus, key, {
        value: { checked: true },
        enumerable: true,
        configurable: true,
      });
      Object.defineProperty(poisonedStatus, key.toUpperCase(), {
        value: { checked: true },
        enumerable: true,
        configurable: true,
      });
    }

    const cleanStatus = sanitizeChecklistStatusMap(poisonedStatus);
    expect(Object.keys(cleanStatus)).toEqual(['core:ditch-bag']);

    const cleanCustom = sanitizeCustomReadinessItems([
      { id: '__proto__', bucket: 'T-12h', title: 'Bad', detail: '' },
      { id: 'constructor', bucket: 'T-12h', title: 'Bad 2', detail: '' },
      { id: 'custom:storm-jib', bucket: 'T-48h', title: 'Rig storm jib hanks', detail: 'Check tack strop' },
    ]);
    expect(cleanCustom.length).toBe(1);
    expect(cleanCustom[0].id).toBe('custom:storm-jib');
  });

  it('compiles Section 08 into buildVoyageDossierData, round-trips readiness drafts, rejects proto keys, and renders zero emojis/dingbats in HTML', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );

    const dossier = buildVoyageDossierData(
      VOYAGE_A2_SCENARIO,
      timeline,
      SUR_LA_MER_ENVELOPE,
      [],
      undefined,
      {
        watchBillConfig: {
          legNumber: 1,
          system: 'swedish-watch',
          watchstanders: ['Jeff Burton', 'Kevin Brown', 'Maya Lin'],
          doggedWatches: true,
          skipperFloat: false,
          timezoneOffsetHours: -8,
          includeMaybeCrew: false,
        },
        checklistStatus: {
          'core:ditch-bag': { checked: true, checkedByHandle: 'maya' },
        },
        customChecklistItems: [
          {
            id: 'custom:spare-halyard',
            bucket: 'T-48h',
            title: 'Inspect spare spinnaker halyard',
            detail: 'Whip bitter end before cast-off',
          },
        ],
      }
    );

    expect(dossier.watchBillAndReadiness.qualifyingLegsCount).toBeGreaterThan(0);
    expect(dossier.watchBillAndReadiness.watchBill.config.system).toBe(
      'swedish-watch'
    );
    expect(
      dossier.watchBillAndReadiness.checklist.some(
        (i) => i.id === 'custom:spare-halyard'
      )
    ).toBe(true);
    expect(dossier.watchBillAndReadiness.completionPct).toBeGreaterThan(0);

    // Draft persistence round-trip & proto-key rejection
    const memStorage = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      sessionStorage: {
        getItem: (k: string) => memStorage.get(k) ?? null,
        setItem: (k: string, v: string) => {
          memStorage.set(k, v);
        },
      },
    };

    try {
      expect(
        shouldPersistDossierDraft({
          scenario: VOYAGE_A2_SCENARIO,
          referenceMatch: VOYAGE_A2_SCENARIO,
          hasCustomDossierOptions: true,
        })
      ).toBe(true);

      const key = saveVoyageDossierDraft({
        scenario: VOYAGE_A2_SCENARIO,
        startDateIso: VOYAGE_A2_SCENARIO.defaultStartDateIso,
        watchBillConfig: dossier.watchBillAndReadiness.watchBill.config,
        checklistStatus: {
          'core:ditch-bag': { checked: true, checkedByHandle: 'maya' },
        },
        customChecklistItems: [
          {
            id: 'custom:spare-halyard',
            bucket: 'T-48h',
            title: 'Inspect spare spinnaker halyard',
            detail: 'Whip bitter end before cast-off',
          },
        ],
        createdAtIso: new Date().toISOString(),
      });
      expect(key).not.toBeNull();
      const loaded = loadVoyageDossierDraft(key!);
      expect(loaded?.watchBillConfig?.system).toBe('swedish-watch');
      expect(loaded?.checklistStatus?.['core:ditch-bag']?.checked).toBe(true);
      expect(loaded?.customChecklistItems?.[0]?.id).toBe('custom:spare-halyard');

      // Poisoned draft with any of the 13 Object.prototype keys must be rejected
      for (const protoKey of ALL_13_PROTO_KEYS) {
        const badKey = `bad-${protoKey}`;
        memStorage.set(
          `${DOSSIER_DRAFT_STORAGE_PREFIX}${badKey}`,
          `{"scenario":{"id":"sb-to-toronto-seaway","title":"T","originNodeId":"santa-barbara","destinationNodeId":"toronto","layovers":[],"corridorRefs":[]},"startDateIso":"2026-10-25","checklistStatus":{"${protoKey}":{"checked":true}},"createdAtIso":"2026-12-26T00:00:00Z"}`
        );
        expect(loadVoyageDossierDraft(badKey)).toBeNull();
      }
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }

    // SSR markup of VoyageDossierPrintClient includes Section 08 & zero raw Unicode emojis/dingbats (☐ ☑ ✓)
    const html = renderToStaticMarkup(
      React.createElement(VoyageDossierPrintClient, {
        initialScenario: VOYAGE_A2_SCENARIO,
        initialStartDateIso: VOYAGE_A2_SCENARIO.defaultStartDateIso,
        initialVesselKey: 'sur-la-mer',
      })
    );
    expect(html).toContain('SECTION 08');
    expect(html).toContain('OFFSHORE WATCH BILL');
    expect(RAW_EMOJI_REGEX.test(html)).toBe(false);
    expect(html).not.toContain('☐');
    expect(html).not.toContain('☑');
    expect(html).not.toContain('✓');
  });

  it('preserves leg midpoint timezone (UTC-9) when loadVoyageDossierDraft loads a partial watchBillConfig while still rejecting hostile prototype keys', () => {
    const southPacific = CURATED_VOYAGE_PRESETS.find(
      (p) => p.id === 'sb-to-south-pacific'
    )!;
    expect(southPacific).toBeDefined();

    const memStorage = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      sessionStorage: {
        getItem: (k: string) => memStorage.get(k) ?? null,
        setItem: (k: string, v: string) => {
          memStorage.set(k, v);
        },
      },
    };

    try {
      // 1. Partial watchBillConfig omitting timezoneOffsetHours & legNumber
      const partialKey = 'draft-partial-tz-unit';
      memStorage.set(
        `${DOSSIER_DRAFT_STORAGE_PREFIX}${partialKey}`,
        JSON.stringify({
          scenario: southPacific,
          startDateIso: southPacific.defaultStartDateIso,
          watchBillConfig: { system: 'swedish-watch' },
          createdAtIso: '2026-12-26T00:00:00Z',
        })
      );

      const loaded = loadVoyageDossierDraft(partialKey);
      expect(loaded).not.toBeNull();
      expect(loaded?.watchBillConfig?.system).toBe('swedish-watch');
      expect(loaded?.watchBillConfig?.timezoneOffsetHours).toBeUndefined();
      expect(loaded?.watchBillConfig?.legNumber).toBeUndefined();

      const timeline = computeVoyageTimeline(
        southPacific,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        southPacific.defaultStartDateIso
      );
      const dossier = buildVoyageDossierData(
        southPacific,
        timeline,
        SUR_LA_MER_ENVELOPE,
        [],
        undefined,
        {
          watchBillConfig: loaded?.watchBillConfig,
        }
      );

      expect(dossier.watchBillAndReadiness.watchBill.config.system).toBe(
        'swedish-watch'
      );
      expect(dossier.watchBillAndReadiness.watchBill.config.legNumber).toBe(1);
      expect(
        dossier.watchBillAndReadiness.watchBill.config.timezoneOffsetHours
      ).toBe(-9);
      expect(dossier.watchBillAndReadiness.watchBill.timezoneLabel).toBe(
        'UTC-9'
      );

      // 2. Hostile prototype key inside watchBillConfig is rejected at draft load
      const protoDraftKey = 'draft-partial-proto-unit';
      memStorage.set(
        `${DOSSIER_DRAFT_STORAGE_PREFIX}${protoDraftKey}`,
        `{"scenario":${JSON.stringify(southPacific)},"startDateIso":"${southPacific.defaultStartDateIso}","watchBillConfig":{"system":"swedish-watch","__proto__":{"polluted":true}},"createdAtIso":"2026-12-26T00:00:00Z"}`
      );
      expect(loadVoyageDossierDraft(protoDraftKey)).toBeNull();

      // 3. Hostile prototype watchstander names are stripped while preserving partial TZ omission
      const protoWatchstanderKey = 'draft-partial-watchstander-proto';
      memStorage.set(
        `${DOSSIER_DRAFT_STORAGE_PREFIX}${protoWatchstanderKey}`,
        JSON.stringify({
          scenario: southPacific,
          startDateIso: southPacific.defaultStartDateIso,
          watchBillConfig: {
            system: 'swedish-watch',
            watchstanders: ['__proto__', 'constructor', 'Alice', 'Bob'],
          },
          createdAtIso: '2026-12-26T00:00:00Z',
        })
      );
      const loadedSanitized = loadVoyageDossierDraft(protoWatchstanderKey);
      expect(loadedSanitized).not.toBeNull();
      expect(loadedSanitized?.watchBillConfig?.watchstanders).toEqual([
        'Alice',
        'Bob',
      ]);
      expect(
        loadedSanitized?.watchBillConfig?.timezoneOffsetHours
      ).toBeUndefined();
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
