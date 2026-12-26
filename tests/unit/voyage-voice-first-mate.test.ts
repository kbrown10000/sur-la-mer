import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildScenarioWithCorridorPatch,
  selectScopedVoiceSummaries,
} from '@/components/voyages/VoyageModelerClient';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { NETWORK_DOSSIER_NODE_IDS } from '@/data/network/port-dossiers';
import {
  CURATED_VOYAGE_PRESETS,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_EASTERN_MED_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import {
  buildVoiceGuideSystemInstruction,
  describeCurrentPage,
  isAllowedGuidePath,
  SITE_GUIDE_ROUTES,
  VOICE_GUIDE_TOOLS,
} from '@/lib/voice-guide-prompt';
import { executeVoiceGuideTool } from '@/lib/voice-guide-tools';
import {
  clampLegNumber,
  clampStopNights,
  executeVoiceToolCall,
  isForbiddenVoiceKey,
  resolveMonthNumber,
  resolvePlaybookQuery,
  resolvePresetQuery,
  resolveRouteStopQuery,
  sanitizeToolArgs,
  toSpokenText,
} from '@/lib/voyage-voice-actions';
import {
  getVoyageVoiceSnapshot,
  isVoyageVoiceControllerRegistered,
  notifyVoyageVoiceSnapshotChange,
  registerVoyageVoiceController,
  type VoyageVoiceAction,
  type VoyageVoiceController,
  type VoyageVoiceSnapshot,
} from '@/lib/voyage-voice-bridge';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import type { VoyageScenario } from '@/types/routing';

function buildFixtureSnapshot(
  scenario: VoyageScenario = VOYAGE_A2_SCENARIO,
  overrides: Partial<VoyageVoiceSnapshot> = {}
): VoyageVoiceSnapshot {
  const startIso = overrides.startDateIso ?? scenario.defaultStartDateIso;
  const tl = computeVoyageTimeline(
    scenario,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP,
    SUR_LA_MER_ENVELOPE,
    startIso
  );
  return {
    voyageId: scenario.id,
    title: scenario.title,
    shortTitle: scenario.shortTitle ?? scenario.title,
    originName: NAV_NODE_MAP.get(scenario.originNodeId)?.shortName ?? scenario.originNodeId,
    destinationName:
      NAV_NODE_MAP.get(scenario.destinationNodeId)?.shortName ??
      scenario.destinationNodeId,
    startDateIso: startIso,
    activeOverlayMonth: Number(startIso.slice(5, 7)) || 5,
    vesselName: SUR_LA_MER_ENVELOPE.name,
    optMode: 'compare-all',
    overallVerdict: tl.overallVerdict,
    totalDistanceNM: tl.totalDistanceNM,
    totalUnderwayDays: tl.totalUnderwayDays,
    totalLayoverDays: tl.totalLayoverDays,
    totalLocks: tl.totalLocks,
    mastUnstepRequired: tl.mastUnstepRequired,
    tollsTotalUsd: 3975,
    selectedLegIndex: null,
    deepDiveTab: 'ports',
    activePortId: scenario.destinationNodeId,
    activePlaybookId: 'st-lawrence-seaway',
    legs: tl.legs.map((leg, idx) => {
      const edge = CORRIDOR_EDGE_MAP.get(leg.edgeId);
      const ref = scenario.corridorRefs[leg.legIndex];
      return {
        legNumber: idx + 1,
        edgeId: leg.edgeId,
        fromNodeId: leg.fromNodeId,
        toNodeId: leg.toNodeId,
        fromName: NAV_NODE_MAP.get(leg.fromNodeId)?.shortName ?? leg.fromNodeId,
        toName: NAV_NODE_MAP.get(leg.toNodeId)?.shortName ?? leg.toNodeId,
        distanceNM: leg.distanceNM,
        underwayDays: leg.underwayDays,
        departDateIso: leg.departDateIso,
        arriveDateIso: leg.arriveDateIso,
        anchorNightsAtDest: ref?.anchorNightsAtDest ?? 0,
        verdict: tl.legFeasibility[idx]?.verdict ?? tl.overallVerdict,
        minBridgeClearanceFt: edge?.constraints.maxFixedAirDraftFt ?? null,
        minDepthFt: edge?.constraints.minControllingDepthFt ?? null,
        lockCount: edge?.constraints.lockCount ?? 0,
      };
    }),
    lockDeadlineSummary: [
      {
        corridorName: 'Montreal to Kingston (Seaway)',
        daysSlack: 24,
        status: 'clear',
        closingDateIso: '2028-10-20',
      },
    ],
    fuelLedgerSummary: {
      totalDieselGal: 310,
      criticalStopsCount: 0,
      lowestReservePct: 48.5,
    },
    liveWeatherSummary: {
      edgeId: tl.legs[0]?.edgeId ?? 'sb-to-cabo',
      bestDayIso: '2027-10-29',
      verdict: 'GO',
      peakWindKts: 18,
      peakWaveFt: 4.2,
    },
    budgetSummary: {
      netTotalUsd: 18400,
      upfrontUsd: 19460,
      perCrewUsd: 4600,
      perCrewPerDayUsd: 68,
      crewCount: 4,
    },
    readinessSummary: {
      completionPct: 45,
      completedCount: 9,
      totalCount: 20,
      watchSystem: '3-on / 6-off',
    },
    ...overrides,
  };
}

function createInteractiveMockController(initialScenario: VoyageScenario = VOYAGE_A2_SCENARIO) {
  let state = buildFixtureSnapshot(initialScenario);
  const actionsLog: VoyageVoiceAction[] = [];
  let dossierOpenedCount = 0;

  const controller: VoyageVoiceController = {
    getSnapshot: () => state,
    dispatch: (action) => {
      actionsLog.push(action);
      switch (action.type) {
        case 'load_preset': {
          const preset = CURATED_VOYAGE_PRESETS.find((p) => p.id === action.presetId);
          if (!preset) return { ok: false, error: 'Unknown preset' };
          state = buildFixtureSnapshot(preset);
          return { ok: true, snapshot: state };
        }
        case 'load_variant': {
          state = buildFixtureSnapshot(VOYAGE_A2_SCENARIO, {
            voyageId: `variant-${action.variantCode.toLowerCase()}`,
          });
          return { ok: true, snapshot: state };
        }
        case 'scrub_climatology_month': {
          if (action.applyAsDeparture) {
            const yr = state.startDateIso.slice(0, 4);
            const day = state.startDateIso.slice(8, 10);
            const nextIso = `${yr}-${String(action.month).padStart(2, '0')}-${day}`;
            state = {
              ...state,
              startDateIso: nextIso,
              activeOverlayMonth: action.month,
            };
          } else {
            state = {
              ...state,
              activeOverlayMonth: action.month,
            };
          }
          return { ok: true, snapshot: state };
        }
        case 'adjust_stop_nights': {
          const targetLeg = state.legs[action.legIndex];
          if (!targetLeg) return { ok: false, error: 'Invalid leg index' };
          const nextNights =
            action.mode === 'add'
              ? Math.max(0, Math.min(30, targetLeg.anchorNightsAtDest + action.nights))
              : Math.max(0, Math.min(30, action.nights));
          const delta = nextNights - targetLeg.anchorNightsAtDest;
          state = {
            ...state,
            deepDiveTab: 'customizer',
            totalLayoverDays: state.totalLayoverDays + delta,
            legs: state.legs.map((leg, i) =>
              i === action.legIndex ? { ...leg, anchorNightsAtDest: nextNights } : leg
            ),
            lockDeadlineSummary: state.lockDeadlineSummary.map((d) => ({
              ...d,
              daysSlack: d.daysSlack - delta,
            })),
          };
          return { ok: true, snapshot: state };
        }
        case 'select_leg': {
          state = { ...state, selectedLegIndex: action.legIndex };
          return { ok: true, snapshot: state };
        }
        case 'open_panel': {
          if (action.panel === 'dossier') {
            dossierOpenedCount += 1;
            return {
              ok: true,
              snapshot: state,
              data: { openedDossierWithDraft: true },
            };
          }
          state = {
            ...state,
            deepDiveTab: action.panel,
            activePortId: action.portNodeId ?? state.activePortId,
            activePlaybookId: action.playbookId ?? state.activePlaybookId,
          };
          return { ok: true, snapshot: state };
        }
      }
    },
  };

  return {
    controller,
    actionsLog,
    getState: () => state,
    setState: (next: VoyageVoiceSnapshot) => {
      state = next;
    },
    getDossierOpenedCount: () => dossierOpenedCount,
  };
}

describe('Phase 5 — Voice-Driven First Mate Integration for /voyages', () => {
  let activeCleanup: (() => void) | null = null;

  afterEach(() => {
    activeCleanup?.();
    activeCleanup = null;
    vi.restoreAllMocks();
  });

  describe('Strict Gemini Live v1alpha BidiGenerateContentConstrained Schema Contract', () => {
    const ALLOWED_SCHEMA_TYPES = new Set(['OBJECT', 'STRING', 'INTEGER', 'BOOLEAN']);
    const FORBIDDEN_JSON_SCHEMA_KEYS = new Set([
      'minimum',
      'maximum',
      'default',
      'additionalProperties',
      '$schema',
      'oneOf',
      'anyOf',
    ]);

    it('declares all 8 First Mate tools with ZERO empty properties:{}, UPPERCASE Schema.Type only, enum only on STRING, and zero unsupported JSON Schema keywords', () => {
      const declarations = VOICE_GUIDE_TOOLS.flatMap((t) => [...t.functionDeclarations]);
      const names = declarations.map((d) => d.name);

      expect(names).toContain('navigate_to_page');
      expect(names).toContain('get_active_voyage_context');
      expect(names).toContain('load_voyage_preset');
      expect(names).toContain('scrub_climatology_month');
      expect(names).toContain('adjust_stop_nights');
      expect(names).toContain('select_voyage_leg');
      expect(names).toContain('read_corridor_playbook');
      expect(names).toContain('open_voyage_panel');
      // Existing site tools preserved
      expect(names).toContain('get_current_page_context');
      expect(names).toContain('calculate_provisioning');
      expect(names).toContain('control_cockpit_audio');

      function auditSchemaNode(node: Record<string, unknown>, trail: string): void {
        for (const key of Object.keys(node)) {
          expect(
            FORBIDDEN_JSON_SCHEMA_KEYS.has(key),
            `Unsupported JSON Schema keyword "${key}" found at ${trail}`
          ).toBe(false);
        }

        if ('type' in node) {
          expect(typeof node.type, `Schema type must be string at ${trail}`).toBe('string');
          expect(
            ALLOWED_SCHEMA_TYPES.has(String(node.type)),
            `Invalid or non-uppercase Schema.Type "${String(node.type)}" at ${trail}`
          ).toBe(true);
        }

        if ('enum' in node) {
          expect(
            node.type,
            `enum is only valid on STRING properties at ${trail}`
          ).toBe('STRING');
          expect(Array.isArray(node.enum)).toBe(true);
          expect((node.enum as unknown[]).length).toBeGreaterThan(0);
        }

        if ('properties' in node) {
          expect(node.properties && typeof node.properties === 'object').toBe(true);
          const props = node.properties as Record<string, Record<string, unknown>>;
          const propKeys = Object.keys(props);
          expect(
            propKeys.length,
            `Empty properties: {} is forbidden in Gemini Live v1alpha at ${trail}`
          ).toBeGreaterThan(0);

          for (const propName of propKeys) {
            auditSchemaNode(props[propName], `${trail}.properties.${propName}`);
          }
        }
      }

      for (const decl of declarations) {
        expect(decl.description.length).toBeGreaterThan(10);
        if ('parameters' in decl && decl.parameters) {
          auditSchemaNode(
            decl.parameters as unknown as Record<string, unknown>,
            decl.name
          );
        }
      }
    });
  });

  describe('Path Allowlist Hardening, Page Descriptions & System Instruction', () => {
    it('allows /voyages/dossier and all 38 network port dossiers while rejecting traversal, invalid ports, control chars, backslashes, and javascript:', () => {
      expect(isAllowedGuidePath('/voyages/dossier')).toBe(true);
      expect(isAllowedGuidePath('/voyages/dossier?scenario=sb-to-lake-america-seaway')).toBe(
        true
      );
      expect(isAllowedGuidePath('/voyages?scenario=gibraltar-to-greece-croatia')).toBe(true);
      expect(isAllowedGuidePath('/voyages/ports/honolulu-hawaii')).toBe(true);

      for (const nodeId of NETWORK_DOSSIER_NODE_IDS) {
        expect(isAllowedGuidePath(`/voyages/ports/${nodeId}`)).toBe(true);
      }

      // Hardened security rejections across full raw path
      expect(isAllowedGuidePath('/voyages/ports/invalid')).toBe(false);
      expect(isAllowedGuidePath('/voyages/ports/not-a-port')).toBe(false);
      expect(isAllowedGuidePath('/voyages/../etc/passwd')).toBe(false);
      expect(isAllowedGuidePath('/voyages/%2e%2e/secret')).toBe(false);
      expect(isAllowedGuidePath('/voyages\r\nSet-Cookie: evil=1')).toBe(false);
      expect(isAllowedGuidePath('/voyages?q=ok\nheader')).toBe(false);
      expect(isAllowedGuidePath('/voyages\u0000null')).toBe(false);
      expect(isAllowedGuidePath('/voyages\u007Fdel')).toBe(false);
      expect(isAllowedGuidePath('/voyages\\..\\admin')).toBe(false);
      expect(isAllowedGuidePath('/voyages?next=javascript:alert(1)')).toBe(false);
      expect(isAllowedGuidePath('/voyages#JavaScript:void(0)')).toBe(false);
      expect(isAllowedGuidePath('javascript:alert(1)')).toBe(false);
      expect(isAllowedGuidePath('//evil.example.com')).toBe(false);
    });

    it('describes /voyages/dossier and /voyages/ports/<id> and embeds 9 presets, 7 playbooks, and live snapshot into system instruction', () => {
      expect(describeCurrentPage('/voyages/dossier')).toContain('Printable Passage Dossier');
      expect(describeCurrentPage('/voyages/ports/honolulu-hawaii')).toContain('Honolulu');

      const snap = buildFixtureSnapshot(VOYAGE_EASTERN_MED_SCENARIO);
      const instruction = buildVoiceGuideSystemInstruction({
        crewName: 'Kevin Brown',
        currentPath: '/voyages',
        voyageSnapshot: snap,
      });

      expect(instruction).toContain('gibraltar-to-greece-croatia');
      expect(instruction).toContain('sb-to-south-pacific');
      expect(instruction).toContain('maine-to-greenland');
      expect(instruction).toContain('st-lawrence-seaway');
      expect(instruction).toContain('high-latitude-greenland-ice');
      expect(instruction).toContain('get_active_voyage_context');
      expect(instruction).toContain('Cruising Kitty');
      expect(instruction).toContain('Readiness & Watch Bill');
      expect(instruction).toContain('NEVER recite markdown bullets');
    });
  });

  describe('Ref-Backed Bridge Registration, Stability & Zero Stale Closures', () => {
    it('maintains referential snapshot stability between updates and ignores stale unmounts', () => {
      expect(getVoyageVoiceSnapshot()).toBeNull();
      expect(isVoyageVoiceControllerRegistered()).toBe(false);

      const mockA = createInteractiveMockController(VOYAGE_A2_SCENARIO);
      const unregisterA = registerVoyageVoiceController(mockA.controller);

      const snap1 = getVoyageVoiceSnapshot();
      const snap2 = getVoyageVoiceSnapshot();
      expect(snap1).not.toBeNull();
      expect(snap1).toBe(snap2); // Strict referential stability for useSyncExternalStore

      // Update underlying state and notify -> new snapshot reflected without stale closure
      const updated = buildFixtureSnapshot(VOYAGE_EASTERN_MED_SCENARIO);
      mockA.setState(updated);
      notifyVoyageVoiceSnapshotChange();
      expect(getVoyageVoiceSnapshot()?.voyageId).toBe('gibraltar-to-greece-croatia');

      // Registering a newer controller before unregistering the old one keeps the new controller live
      const mockB = createInteractiveMockController(VOYAGE_A2_SCENARIO);
      const unregisterB = registerVoyageVoiceController(mockB.controller);
      unregisterA();
      expect(isVoyageVoiceControllerRegistered()).toBe(true);
      expect(getVoyageVoiceSnapshot()?.voyageId).toBe('sb-to-lake-america-seaway');

      unregisterB();
      expect(isVoyageVoiceControllerRegistered()).toBe(false);
      expect(getVoyageVoiceSnapshot()).toBeNull();
    });
  });

  describe('Pure Fuzzy Matching, Arg Clamping, Spoken Formatting & Prototype Defense', () => {
    it('resolves natural spoken queries for presets, playbooks, route stops, and months', () => {
      expect(resolvePresetQuery('Gibraltar to Greece')?.id).toBe(
        'gibraltar-to-greece-croatia'
      );
      expect(resolvePresetQuery('South Pacific')?.id).toBe('sb-to-south-pacific');
      expect(resolvePresetQuery('Florida to Toronto')?.id).toBe('fl-to-toronto-seaway');
      expect(resolvePresetQuery('Erie Canal')?.id).toBe('fl-to-toronto-erie');
      expect(resolvePresetQuery('Santa Barbara to Lake America')?.id).toBe(
        'sb-to-lake-america-seaway'
      );
      expect(resolvePresetQuery('Maine to Greenland')?.id).toBe('maine-to-greenland');
      expect(resolvePresetQuery('Chicago')?.kind).toBe('variant');
      expect(resolvePresetQuery('__proto__')).toBeNull();
      expect(resolvePresetQuery('constructor')).toBeNull();
      expect(resolvePresetQuery('xyzzy-nowhere')).toBeNull();

      expect(resolvePlaybookQuery('Seaway')?.id).toBe('st-lawrence-seaway');
      expect(resolvePlaybookQuery('Erie Canal')?.id).toBe('erie-oswego-mast-down');
      expect(resolvePlaybookQuery('Meltemi')?.id).toBe('eastern-med-meltemi-adriatic');
      expect(resolvePlaybookQuery('Greenland ice')?.id).toBe(
        'high-latitude-greenland-ice'
      );
      expect(resolvePlaybookQuery('prototype')).toBeNull();

      const snap = buildFixtureSnapshot(VOYAGE_A2_SCENARIO);
      expect(resolveRouteStopQuery('Montreal', snap.legs)?.nodeId).toBe('montreal');
      expect(resolveRouteStopQuery('Quebec', snap.legs)?.nodeId).toBe('quebec-city');
      expect(resolveRouteStopQuery('Lake America', snap.legs)?.nodeId).toBe('toronto');
      expect(resolveRouteStopQuery('Tokyo', snap.legs)).toBeNull();

      expect(resolveMonthNumber('September')).toBe(9);
      expect(resolveMonthNumber('sep')).toBe(9);
      expect(resolveMonthNumber(0)).toBe(1);
      expect(resolveMonthNumber(15)).toBe(12);
      expect(resolveMonthNumber(-3)).toBe(1);
      expect(resolveMonthNumber('banana')).toBeNull();
      expect(resolveMonthNumber(Number.NaN)).toBeNull();
    });

    it('clamps numeric bounds, strips markdown/URLs/emojis, and defends against prototype pollution', () => {
      expect(clampStopNights(-5)).toBe(0);
      expect(clampStopNights(99)).toBe(30);
      expect(clampStopNights(3.4)).toBe(3);
      expect(clampStopNights('not-a-number')).toBeNull();

      expect(clampLegNumber(0, 7)).toBe(1);
      expect(clampLegNumber(-4, 7)).toBe(1);
      expect(clampLegNumber(99, 7)).toBe(7);
      expect(clampLegNumber('bad', 7)).toBeNull();

      const spoken = toSpokenText(
        '- **Check** [SLSMC](https://greatlakes-seaway.com) → https://example.com ⛵️ `VHF 14`'
      );
      expect(spoken).not.toContain('**');
      expect(spoken).not.toContain('https://');
      expect(spoken).not.toContain('⛵');
      expect(spoken).toContain('Check SLSMC');
      expect(spoken).toContain('VHF 14');

      const pollutedPayload = JSON.parse(
        '{"__proto__":{"polluted":true},"constructor":"bad","prototype":"bad","query":"Seaway"}'
      );
      const sanitized = sanitizeToolArgs(pollutedPayload);
      expect(sanitized.query).toBe('Seaway');
      expect('__proto__' in sanitized).toBe(false);
      expect('constructor' in sanitized).toBe(false);
      expect('prototype' in sanitized).toBe(false);
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });
  });

  describe('All 8 First Mate Voice Tools (On /voyages, Off /voyages & Batched Calls)', () => {
    it('executes all 8 tools on /voyages with zero DB mutations, D6 non-destructive vs departure scrub, in-place delegation, and dossier draft preservation', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      const mock = createInteractiveMockController(VOYAGE_A2_SCENARIO);
      activeCleanup = registerVoyageVoiceController(mock.controller);

      const pushedPaths: string[] = [];
      const transcriptEntries: string[] = [];
      const ctx = {
        currentPath: '/voyages',
        router: { push: (p: string) => pushedPaths.push(p) },
        appendTranscript: (_role: 'user' | 'guide' | 'system', text: string) => {
          transcriptEntries.push(text);
        },
      };

      // 1. get_active_voyage_context returns live Phase 1/3/4 telemetry
      const ctxRes = await executeVoiceToolCall(
        { name: 'get_active_voyage_context', args: { focus: 'all' } },
        ctx
      );
      expect(ctxRes.ok).toBe(true);
      expect(ctxRes.data?.voyageId).toBe('sb-to-lake-america-seaway');
      expect((ctxRes.data?.budgetSummary as { perCrewPerDayUsd: number }).perCrewPerDayUsd).toBe(
        68
      );
      expect((ctxRes.data?.readinessSummary as { completionPct: number }).completionPct).toBe(
        45
      );
      expect((ctxRes.data?.liveWeatherSummary as { verdict: string }).verdict).toBe('GO');

      // 2. navigate_to_page targeting /voyages?scenario=... delegates in-place (no router.push!)
      const navInPlace = await executeVoiceToolCall(
        {
          name: 'navigate_to_page',
          args: { path: '/voyages?scenario=gibraltar-to-greece-croatia' },
        },
        ctx
      );
      expect(navInPlace.ok).toBe(true);
      expect(navInPlace.data?.delegatedInPlace).toBe(true);
      expect(pushedPaths).toHaveLength(0);
      expect(mock.getState().voyageId).toBe('gibraltar-to-greece-croatia');

      // 3. Batched [load_voyage_preset, scrub_climatology_month(9)] preserves month 9 non-destructively (Decision D6)
      const loadRes = await executeVoiceToolCall(
        { name: 'load_voyage_preset', args: { query: 'Santa Barbara to Lake America' } },
        ctx
      );
      expect(loadRes.ok).toBe(true);
      const originalStartDate = mock.getState().startDateIso;

      const scrubPreviewRes = await executeVoiceToolCall(
        {
          name: 'scrub_climatology_month',
          args: { month: 9, apply_as_departure: false },
        },
        ctx
      );
      expect(scrubPreviewRes.ok).toBe(true);
      expect(mock.getState().activeOverlayMonth).toBe(9);
      expect(mock.getState().startDateIso).toBe(originalStartDate); // Non-destructive!

      // 4. scrub_climatology_month with apply_as_departure=true updates startDateIso
      const scrubDepartureRes = await executeVoiceToolCall(
        {
          name: 'scrub_climatology_month',
          args: { month: 15, apply_as_departure: true }, // Clamped 15 -> 12
        },
        ctx
      );
      expect(scrubDepartureRes.ok).toBe(true);
      expect(scrubDepartureRes.data?.month).toBe(12);
      expect(mock.getState().startDateIso.slice(5, 7)).toBe('12');

      // 5. adjust_stop_nights adds 3 nights in Montreal, switches to customizer, and reports slack
      const nightsRes = await executeVoiceToolCall(
        {
          name: 'adjust_stop_nights',
          args: { stop_query: 'Montreal', nights: 3, mode: 'add' },
        },
        ctx
      );
      expect(nightsRes.ok).toBe(true);
      expect(mock.getState().deepDiveTab).toBe('customizer');
      expect(nightsRes.data?.updatedAnchorNights).toBe(5); // 2 default + 3 added
      expect(
        (nightsRes.data?.worstLockDeadline as { daysSlack: number }).daysSlack
      ).toBe(21);

      // 6. select_voyage_leg clamps leg_number >= 1 and returns clearances + matching live weather
      const legRes = await executeVoiceToolCall(
        { name: 'select_voyage_leg', args: { leg_number: 0 } }, // Clamped 0 -> 1
        ctx
      );
      expect(legRes.ok).toBe(true);
      expect(legRes.data?.legNumber).toBe(1);
      expect(mock.getState().selectedLegIndex).toBe(0);
      expect((legRes.data?.liveWeatherWindow as { verdict: string }).verdict).toBe('GO');

      // 7. read_corridor_playbook focuses playbooks tab on /voyages & strips markdown/URLs
      const pbRes = await executeVoiceToolCall(
        { name: 'read_corridor_playbook', args: { playbook_query: 'Seaway' } },
        ctx
      );
      expect(pbRes.ok).toBe(true);
      expect(mock.getState().deepDiveTab).toBe('playbooks');
      expect(mock.getState().activePlaybookId).toBe('st-lawrence-seaway');
      expect(Array.isArray(pbRes.data?.gearAndClearanceChecklist)).toBe(true);

      // 8. open_voyage_panel('ports', 'Montreal') & open_voyage_panel('dossier') preserve active draft
      const portTabRes = await executeVoiceToolCall(
        { name: 'open_voyage_panel', args: { panel: 'ports', port_query: 'Montreal' } },
        ctx
      );
      expect(portTabRes.ok).toBe(true);
      expect(mock.getState().deepDiveTab).toBe('ports');
      expect(mock.getState().activePortId).toBe('montreal');

      const dossierRes = await executeVoiceToolCall(
        { name: 'open_voyage_panel', args: { panel: 'dossier' } },
        ctx
      );
      expect(dossierRes.ok).toBe(true);
      expect(dossierRes.data?.openedDossierWithDraft).toBe(true);
      expect(mock.getDossierOpenedCount()).toBe(1);

      expect(transcriptEntries.length).toBeGreaterThanOrEqual(8);
      // ZERO autonomous server/DB writes across all 8 First Mate tools!
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('handles off-/voyages gracefully: read_corridor_playbook works anywhere, load_voyage_preset navigates, chart/stop tools return helpful error', async () => {
      expect(isVoyageVoiceControllerRegistered()).toBe(false);
      const pushed: string[] = [];
      const ctx = {
        currentPath: '/yacht',
        router: { push: (p: string) => pushed.push(p) },
      };

      const pbOffPage = await executeVoiceToolCall(
        { name: 'read_corridor_playbook', args: { playbook_query: 'Seaway' } },
        ctx
      );
      expect(pbOffPage.ok).toBe(true);
      expect(pbOffPage.data?.id).toBe('st-lawrence-seaway');

      const loadOffPage = await executeVoiceToolCall(
        { name: 'load_voyage_preset', args: { query: 'Gibraltar to Greece' } },
        ctx
      );
      expect(loadOffPage.ok).toBe(true);
      expect(pushed).toContain('/voyages?scenario=gibraltar-to-greece-croatia');

      const scrubOffPage = await executeVoiceToolCall(
        { name: 'scrub_climatology_month', args: { month: 9 } },
        ctx
      );
      expect(scrubOffPage.ok).toBe(false);
      expect(scrubOffPage.error).toMatch(/Open \/voyages first/i);

      const nightsOffPage = await executeVoiceToolCall(
        { name: 'adjust_stop_nights', args: { stop_query: 'Montreal', nights: 3 } },
        ctx
      );
      expect(nightsOffPage.ok).toBe(false);
      expect(nightsOffPage.error).toMatch(/Open \/voyages first/i);

      const legOffPage = await executeVoiceToolCall(
        { name: 'select_voyage_leg', args: { leg_number: 1 } },
        ctx
      );
      expect(legOffPage.ok).toBe(false);
      expect(legOffPage.error).toMatch(/Open \/voyages first/i);

      const panelOffPage = await executeVoiceToolCall(
        { name: 'open_voyage_panel', args: { panel: 'budget' } },
        ctx
      );
      expect(panelOffPage.ok).toBe(false);
      expect(panelOffPage.error).toMatch(/Open \/voyages first/i);
    });
  });

  describe('Non-Fatal No-Mic Degradation (Decision D6 + Execution Advisory 2) & UI Guardrails', () => {
    const rootDir = process.cwd();

    it('enforces Advisory 2 mic cleanup, non-fatal text-only fallback, and toggleMute guard in useVoiceGuideSession.ts', () => {
      const src = fs.readFileSync(
        path.join(rootDir, 'src/components/shared/useVoiceGuideSession.ts'),
        'utf8'
      );

      // Extract catch (micErr) block
      const catchMatch = src.match(/catch\s*\(micErr\)\s*\{([\s\S]*?)\n\s*\}/);
      expect(catchMatch).not.toBeNull();
      const catchBody = catchMatch![1];

      const stopIdx = catchBody.indexOf('void mic.stop();');
      const clearRefIdx = catchBody.indexOf('micRef.current = null;');
      const setAvailIdx = catchBody.indexOf('setMicAvailable(false);');

      expect(stopIdx).toBeGreaterThanOrEqual(0);
      expect(clearRefIdx).toBeGreaterThan(stopIdx);
      expect(setAvailIdx).toBeGreaterThan(clearRefIdx);
      expect(catchBody).toContain('setIsMuted(true);');
      expect(catchBody).not.toContain('cleanupResources()');
      expect(catchBody).not.toContain("setStatus('error')");

      // toggleMute must early-return when !micRef.current
      expect(src).toMatch(
        /const toggleMute = useCallback\(\(\) => \{\s*if \(!micRef\.current\) return;/
      );
    });

    it('preserves CockpitCompanionDock print:hidden, disables Mute without mic, and complies with AGENTS.md design guardrails', () => {
      const panelSrc = fs.readFileSync(
        path.join(rootDir, 'src/components/shared/VoiceGuidePanel.tsx'),
        'utf8'
      );
      const dockSrc = fs.readFileSync(
        path.join(rootDir, 'src/components/shared/CockpitCompanionDock.tsx'),
        'utf8'
      );

      expect(panelSrc).toContain('FIRST MATE LINKED');
      expect(panelSrc).toContain('disabled={session.status !== \'live\' || !session.micAvailable}');
      expect(panelSrc).toContain('session.micNotice');
      expect(panelSrc).not.toContain('border-l-4');
      expect(panelSrc).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

      expect(dockSrc).toContain('print:hidden');
    });
  });

  describe('Phase 5 Iter 2 — Pure Corridor Patching, Scoped Snapshots & Static Hygiene', () => {
    const rootDir = process.cwd();

    it('deep-clones corridor refs and layovers immutably, handles -custom idempotently, and supports batched edits', () => {
      const source: VoyageScenario = {
        ...VOYAGE_B1_SCENARIO,
        corridorRefs: VOYAGE_B1_SCENARIO.corridorRefs.map((ref, idx) =>
          idx === 0
            ? {
                ...ref,
                selectedAnchorageIds: ['anch-1'],
                intermediateNightsByStop: { 'stop-a': 2 },
              }
            : { ...ref }
        ),
        layovers: [
          {
            nodeId: 'halifax',
            reason: 'winter-ice-closure',
            minStayDays: 30,
            targetResumeMonthIndex: 4,
            recommendedHarbors: ['Halifax Marina'],
            note: 'Winter layover test',
          },
        ],
      };

      const montrealIdx = source.corridorRefs.findIndex((r) => {
        const edge = CORRIDOR_EDGE_MAP.get(r.edgeId);
        return edge?.toNodeId === 'montreal' || edge?.fromNodeId === 'montreal';
      });
      const quebecIdx = source.corridorRefs.findIndex((r) => {
        const edge = CORRIDOR_EDGE_MAP.get(r.edgeId);
        return edge?.toNodeId === 'quebec-city' || edge?.fromNodeId === 'quebec-city';
      });
      expect(montrealIdx).toBeGreaterThanOrEqual(0);
      expect(quebecIdx).toBeGreaterThanOrEqual(0);

      // First patch on curated preset -> -custom & isCuratedPreset: false
      const firstPatched = buildScenarioWithCorridorPatch(source, montrealIdx, {
        anchorNightsAtDest: 4,
      });
      expect(firstPatched).not.toBeNull();
      expect(firstPatched!.id).toBe(`${VOYAGE_B1_SCENARIO.id}-custom`);
      expect(firstPatched!.isCuratedPreset).toBe(false);
      expect(firstPatched!.corridorRefs[montrealIdx].anchorNightsAtDest).toBe(4);

      // Mutating cloned nested arrays/records must not affect source
      firstPatched!.corridorRefs[0].selectedAnchorageIds!.push('mutated');
      firstPatched!.corridorRefs[0].intermediateNightsByStop!['stop-a'] = 99;
      firstPatched!.layovers[0].recommendedHarbors.push('Mutated Harbor');
      expect(source.corridorRefs[0].selectedAnchorageIds).toEqual(['anch-1']);
      expect(source.corridorRefs[0].intermediateNightsByStop).toEqual({ 'stop-a': 2 });
      expect(source.layovers[0].recommendedHarbors).toEqual(['Halifax Marina']);

      // Second batched patch preserves -custom (never -custom-custom) and keeps BOTH edits
      const secondPatched = buildScenarioWithCorridorPatch(
        firstPatched!,
        quebecIdx,
        { anchorNightsAtDest: 3 }
      );
      expect(secondPatched).not.toBeNull();
      expect(secondPatched!.id).toBe(`${VOYAGE_B1_SCENARIO.id}-custom`);
      expect(secondPatched!.corridorRefs[montrealIdx].anchorNightsAtDest).toBe(4);
      expect(secondPatched!.corridorRefs[quebecIdx].anchorNightsAtDest).toBe(3);

      // Batched [load_voyage_preset("Gibraltar to Greece"), adjust_stop_nights(Corfu)]
      const corfuIdx = VOYAGE_EASTERN_MED_SCENARIO.corridorRefs.findIndex((r) => {
        const edge = CORRIDOR_EDGE_MAP.get(r.edgeId);
        return edge?.toNodeId === 'corfu-ionian';
      });
      expect(corfuIdx).toBeGreaterThanOrEqual(0);
      const medPatched = buildScenarioWithCorridorPatch(
        VOYAGE_EASTERN_MED_SCENARIO,
        corfuIdx,
        { anchorNightsAtDest: 7 }
      );
      expect(medPatched!.id).toBe('gibraltar-to-greece-croatia-custom');
      expect(medPatched!.corridorRefs[corfuIdx].anchorNightsAtDest).toBe(7);

      // Out of bounds returns null
      expect(buildScenarioWithCorridorPatch(source, -1, { anchorNightsAtDest: 2 })).toBeNull();
      expect(
        buildScenarioWithCorridorPatch(source, source.corridorRefs.length, {
          anchorNightsAtDest: 2,
        })
      ).toBeNull();
    });

    it('scopes liveWeatherSummary and readinessSummary strictly to targetScenario without cross-voyage leaks', () => {
      const sbWeather: VoyageVoiceSnapshot['liveWeatherSummary'] = {
        edgeId: 'sb-to-cabo',
        bestDayIso: '2026-06-12',
        verdict: 'GO',
        peakWindKts: 15,
        peakWaveFt: 4,
      };
      const readiness: VoyageVoiceSnapshot['readinessSummary'] = {
        completionPct: 75,
        completedCount: 9,
        totalCount: 12,
        watchSystem: '3-on / 6-off',
      };

      // Matching edge & matching base ID (including -custom) retains both
      const sameVoyage = selectScopedVoiceSummaries(
        { ...VOYAGE_A2_SCENARIO, id: `${VOYAGE_A2_SCENARIO.id}-custom` },
        VOYAGE_A2_SCENARIO.id,
        sbWeather,
        readiness
      );
      expect(sameVoyage.liveWeatherSummary).toEqual(sbWeather);
      expect(sameVoyage.readinessSummary).toEqual(readiness);

      // Different voyage drops both unrelated weather edge and unrelated readiness
      const switchedVoyage = selectScopedVoiceSummaries(
        VOYAGE_EASTERN_MED_SCENARIO,
        VOYAGE_A2_SCENARIO.id,
        sbWeather,
        readiness
      );
      expect(switchedVoyage.liveWeatherSummary).toBeNull();
      expect(switchedVoyage.readinessSummary).toBeNull();
    });

    it('enforces clean hook deps, direct buildScenarioWithCorridorPatch wiring, dossier overrides, and route-switch focus resets in VoyageModelerClient.tsx', () => {
      const src = fs.readFileSync(
        path.join(rootDir, 'src/components/voyages/VoyageModelerClient.tsx'),
        'utf8'
      );

      // No readinessVersion counter or eslint-disable around activeReadinessSummary
      expect(src).not.toContain('readinessVersion');
      const readinessBlockMatch = src.match(
        /const activeReadinessSummary = useMemo\([\s\S]*?\}, \[[^\]]+\]\);/
      );
      expect(readinessBlockMatch).not.toBeNull();
      expect(readinessBlockMatch![0]).not.toContain('eslint-disable');
      expect(readinessBlockMatch![0]).toContain('readinessSnapshot');

      // case 'adjust_stop_nights' uses buildScenarioWithCorridorPatch directly on rt.scenario
      const adjustMatch = src.match(/case 'adjust_stop_nights': \{[\s\S]*?return \{ ok: true, snapshot: nextSnap \};/);
      expect(adjustMatch).not.toBeNull();
      expect(adjustMatch![0]).toContain('buildScenarioWithCorridorPatch(');
      expect(adjustMatch![0]).toContain('rt.scenario');
      expect(adjustMatch![0]).not.toContain('rt.updateCorridorRef');

      // case 'open_panel' ('dossier') passes synchronous rt overrides to openPrintableDossier
      const dossierMatch = src.match(/if \(action\.panel === 'dossier'\) \{[\s\S]*?openedDossierWithDraft: true/);
      expect(dossierMatch).not.toBeNull();
      expect(dossierMatch![0]).toContain('scenario: rt.scenario');
      expect(dossierMatch![0]).toContain('startDateIso: rt.startDateIso');
      expect(dossierMatch![0]).toContain('activeVariantCode: rt.activeVariantCode');
      expect(dossierMatch![0]).toContain('viaNodeIds: rt.viaNodeIds');
      expect(dossierMatch![0]).toContain('optMode: rt.optMode');

      // Missing route-switch handlers now invoke resetPanelFocusForRouteSwitch()
      const toggleViaMatch = src.match(/const handleToggleViaNode = [\s\S]*?\n  \};/);
      expect(toggleViaMatch?.[0]).toContain('resetPanelFocusForRouteSwitch()');
      const switchLayoverMatch = src.match(/const handleSwitchLayoverHub = useCallback\([\s\S]*?\[activeScenario, resetPanelFocusForRouteSwitch\]/);
      expect(switchLayoverMatch?.[0]).toContain('resetPanelFocusForRouteSwitch()');
      const comparatorMatch = src.match(/onSelectCandidate=\{\(cand\) => \{[\s\S]*?\}\}/);
      expect(comparatorMatch?.[0]).toContain('resetPanelFocusForRouteSwitch()');
    });
  });

  describe('Phase 5 Iter 2 — Security Hardening, Spoken Sanitization & Resolver Accuracy', () => {
    it('blocks all encoded, multi-encoded, scheme, traversal, malformed, and oversized vectors in isAllowedGuidePath while preserving all 64 valid routes', () => {
      const hostilePaths = [
        '/voyages?next=javascript%3Aalert(1)',
        '/voyages?next=java%73cript:alert(1)',
        '/voyages?x=%6a%61%76%61%73%63%72%69%70%74%3aalert(1)',
        '/voyages#javascript%3aalert(1)',
        '/voyages?x=data:text/html,evil',
        '/voyages?x=vbscript:msgbox(1)',
        '/voyages?x=%2e.',
        '/voyages?x=.%2e',
        '/voyages?' + 'a'.repeat(100_000),
        '/voyages#' + 'a'.repeat(100_000),
        '/voyages?' + 'a'.repeat(504), // length 513 > 512
        ' '.repeat(600) + '/voyages',
        '/voyages?x=%256a%2561%2576%2561%2573%2563%2572%2569%2570%2574%253aalert(1)',
        '/voyages?x=%252e.',
        '/voyages?x=%25256a%252561',
        '/voyages?x=%ZZ',
        '/voyages?x=%C0%AF',
        '/voyages?x=%0d%0a',
        '/voyages?x=%5c',
        '/ports/amalfi%2ditaly',
        '/voyages//ports/montreal',
        '//evil.com/voyages',
      ];
      for (const hostile of hostilePaths) {
        expect(isAllowedGuidePath(hostile), `Expected reject: ${hostile.slice(0, 64)}`).toBe(false);
      }

      // Length 512 boundary passes
      const maxLenValid = `/voyages?p=${'a'.repeat(512 - '/voyages?p='.length)}`;
      expect(maxLenValid.length).toBe(512);
      expect(isAllowedGuidePath(maxLenValid)).toBe(true);

      // All 64 valid routes pass
      for (const r of SITE_GUIDE_ROUTES) {
        expect(isAllowedGuidePath(r.path)).toBe(true);
      }
      expect(isAllowedGuidePath('/voyages/dossier')).toBe(true);
      for (const slug of CANONICAL_PORT_SLUGS) {
        expect(isAllowedGuidePath(`/ports/${slug}`)).toBe(true);
      }
      for (const nodeId of NETWORK_DOSSIER_NODE_IDS) {
        expect(isAllowedGuidePath(`/voyages/ports/${nodeId}`)).toBe(true);
      }
      expect(
        isAllowedGuidePath('/voyages/dossier?scenario=sb-to-south-pacific&draft=draft-1')
      ).toBe(true);
      expect(isAllowedGuidePath('/voyages?scenario=fl-to-toronto-seaway&label=St.%20Lawrence')).toBe(
        true
      );
      expect(isAllowedGuidePath('/ports/santa-barbara?tab=anchorages')).toBe(true);
    });

    it('sanitizes tool summaries across hostile navigate_to_page and unknown tool names in both executeVoiceToolCall and direct executeVoiceGuideTool', async () => {
      const transcripts: string[] = [];
      const navigated: string[] = [];
      const ctx = {
        currentPath: '/voyages?secret=https://evil.com&note=**bold**🚀',
        navigate: (p: string) => navigated.push(p),
        appendTranscript: (_role: 'user' | 'guide' | 'system', text: string) =>
          transcripts.push(text),
      };

      const blocked = await executeVoiceToolCall(
        { name: 'navigate_to_page', args: { path: 'https://evil.com **bold** 🚀' } },
        ctx
      );
      expect(blocked.ok).toBe(false);
      expect(blocked.summary).toBe('Blocked invalid route');
      expect(transcripts[transcripts.length - 1]).toBe('Blocked invalid route');

      const acceptedWithQuery = await executeVoiceToolCall(
        {
          name: 'navigate_to_page',
          args: { path: '/voyages?ref=https://evil.com&note=**bold**🚀' },
        },
        ctx
      );
      expect(acceptedWithQuery.ok).toBe(true);
      expect(acceptedWithQuery.summary).toBe('Opened /voyages');
      expect(acceptedWithQuery.summary).not.toContain('evil.com');
      expect(transcripts[transcripts.length - 1]).toBe('Opened /voyages');

      const oversized = await executeVoiceToolCall(
        { name: 'navigate_to_page', args: { path: `/voyages?${'A'.repeat(100_000)}` } },
        ctx
      );
      expect(oversized.ok).toBe(false);
      expect(oversized.summary).toBe('Blocked invalid route');
      expect(oversized.summary.length).toBeLessThanOrEqual(180);

      const unknownViaAction = await executeVoiceToolCall(
        { name: 'https://evil.com/tool *bold* 🚀', args: {} },
        ctx
      );
      expect(unknownViaAction.ok).toBe(false);
      expect(unknownViaAction.summary).toBe('Unknown voice tool requested');
      expect(unknownViaAction.summary).not.toContain('evil.com');
      expect(unknownViaAction.summary.length).toBeLessThanOrEqual(180);

      const legacyCtx = {
        currentPath: '/voyages?ref=https://evil.com&tag=**bold**🚀',
        navigate: (p: string) => navigated.push(p),
        soundConch: () => false,
        playRadioTrack: () => {},
        stopRadio: () => {},
      };
      const unknownDirect = await executeVoiceGuideTool(
        'https://evil.com/tool *bold* 🚀',
        {},
        legacyCtx
      );
      expect(unknownDirect.ok).toBe(false);
      expect(unknownDirect.summary).toBe('Unknown voice tool requested');
      expect(unknownDirect.error).not.toContain('evil.com');

      const pageCtxDirect = await executeVoiceGuideTool('get_current_page_context', {}, legacyCtx);
      expect(pageCtxDirect.ok).toBe(true);
      expect(pageCtxDirect.summary).toBe('Checked current page (/voyages)');

      const blockedDirect = await executeVoiceGuideTool(
        'navigate_to_page',
        { path: 'https://evil.com **bold** 🚀' },
        legacyCtx
      );
      expect(blockedDirect.ok).toBe(false);
      expect(blockedDirect.summary).toBe('Blocked invalid route');
    });

    it('rejects all 16 adversarial false-positive resolver strings while resolving all 12 natural-language voice queries accurately', () => {
      const falsePositivePlaybooks = [
        'venice',
        'service',
        'novice',
        'price',
        'advice',
        'notice',
        'police',
        'eerie',
      ];
      for (const q of falsePositivePlaybooks) {
        expect(resolvePlaybookQuery(q), `Expected null playbook for "${q}"`).toBeNull();
      }

      const falsePositivePresets = [
        'formula1',
        'plan a100',
        'vitamin b3',
        'c200',
        'c3po',
        'a4 paper',
        'a3 paper',
        'b12 vitamin',
      ];
      for (const q of falsePositivePresets) {
        expect(resolvePresetQuery(q), `Expected null preset for "${q}"`).toBeNull();
      }

      // 12+ natural-language queries
      expect(resolvePresetQuery('load Gibraltar to Greece')?.id).toBe(
        'gibraltar-to-greece-croatia'
      );
      expect(resolvePresetQuery('load Florida to Toronto')?.id).toBe('fl-to-toronto-seaway');
      expect(resolvePlaybookQuery('read the Seaway lock checklist')?.id).toBe(
        'st-lawrence-seaway'
      );
      expect(resolvePresetQuery('Erie canal')?.id).toBe('fl-to-toronto-erie');
      expect(resolvePlaybookQuery('Erie canal')?.id).toBe('erie-oswego-mast-down');

      const a2Snap = buildFixtureSnapshot(VOYAGE_A2_SCENARIO);
      expect(resolveRouteStopQuery('add 3 nights in Montreal', a2Snap.legs)?.nodeId).toBe(
        'montreal'
      );
      expect(resolveRouteStopQuery('add 3 nights in Halifax', a2Snap.legs)?.nodeId).toBe(
        'halifax'
      );

      const varA3 = resolvePresetQuery('variant A3');
      expect(varA3?.kind).toBe('variant');
      if (varA3?.kind === 'variant') expect(varA3.variantCode).toBe('A3');

      const varC2 = resolvePresetQuery('C2');
      expect(varC2?.kind).toBe('variant');
      if (varC2?.kind === 'variant') expect(varC2.variantCode).toBe('C2');

      expect(resolvePresetQuery('Hawaii')?.id).toBe('sb-to-south-pacific');
      expect(resolvePresetQuery('South Pacific')?.id).toBe('sb-to-south-pacific');
      expect(resolvePresetQuery('Greenland')?.id).toBe('maine-to-greenland');
      expect(resolvePlaybookQuery('Greenland')?.id).toBe('high-latitude-greenland-ice');
      expect(resolvePresetQuery('Great Lakes')?.id).toBe('sb-to-lake-america-seaway');
      expect(resolvePlaybookQuery('Great Lakes')?.id).toBe('st-lawrence-seaway');
      expect(resolvePresetQuery('Caribbean')?.id).toBe('caribbean-island-hop');
      expect(resolvePlaybookQuery('Caribbean')?.id).toBe('caribbean-hurricane-hole-arc');
    });

    it('strips all 13 Object.prototype keys case-insensitively and rejects them in resolvers', () => {
      const protoKeys = [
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
        'TOSTRING',
        'CONSTRUCTOR',
      ];
      const hostilePayload: Record<string, unknown> = { query: 'Seaway' };
      for (const k of protoKeys) {
        Object.defineProperty(hostilePayload, k, {
          value: 'polluted',
          enumerable: true,
          configurable: true,
        });
        expect(isForbiddenVoiceKey(k)).toBe(true);
        expect(resolvePresetQuery(k)).toBeNull();
        expect(resolvePlaybookQuery(k)).toBeNull();
      }
      const cleaned = sanitizeToolArgs(hostilePayload);
      expect(Object.keys(cleaned)).toEqual(['query']);
      expect(cleaned.query).toBe('Seaway');
    });

    it('returns sanitized failure-aware summaries on { ok: false } controller rejections and supports variant climatology lookup', async () => {
      const rejectingUnreg = registerVoyageVoiceController({
        getSnapshot: () => buildFixtureSnapshot(VOYAGE_A2_SCENARIO),
        dispatch: () => ({
          ok: false,
          error: 'Controller rejected **action** https://evil.com 🚀',
        }),
      });

      const ctx = { currentPath: '/voyages' };

      try {
        const scrubRes = await executeVoiceToolCall(
          { name: 'scrub_climatology_month', args: { month: 9 } },
          ctx
        );
        expect(scrubRes.ok).toBe(false);
        expect(scrubRes.summary).not.toMatch(/^(Scrubbed|Moved)/);
        expect(scrubRes.summary).toContain('Controller rejected action');
        expect(scrubRes.summary).not.toContain('https://');
        expect(scrubRes.summary).not.toContain('**');
        expect(scrubRes.summary).not.toContain('🚀');
        expect(scrubRes.summary.length).toBeLessThanOrEqual(180);

        const nightsRes = await executeVoiceToolCall(
          { name: 'adjust_stop_nights', args: { stop_query: 'Montreal', nights: 3, mode: 'add' } },
          ctx
        );
        expect(nightsRes.ok).toBe(false);
        expect(nightsRes.summary).not.toMatch(/^(Added|Set)/);
        expect(nightsRes.summary).toContain('Controller rejected action');

        const legRes = await executeVoiceToolCall(
          { name: 'select_voyage_leg', args: { leg_number: 1 } },
          ctx
        );
        expect(legRes.ok).toBe(false);
        expect(legRes.summary).not.toMatch(/^Selected/);
        expect(legRes.summary).toContain('Controller rejected action');

        const panelRes = await executeVoiceToolCall(
          { name: 'open_voyage_panel', args: { panel: 'ports', port_query: 'Montreal' } },
          ctx
        );
        expect(panelRes.ok).toBe(false);
        expect(panelRes.summary).not.toMatch(/^Opened/);
        expect(panelRes.summary).toContain('Controller rejected action');

        const pbRes = await executeVoiceToolCall(
          { name: 'read_corridor_playbook', args: { playbook_query: 'Seaway' } },
          ctx
        );
        expect(pbRes.ok).toBe(true);
        expect(pbRes.summary).toMatch(/^Read /);
        expect(pbRes.summary).not.toMatch(/^Opened /);
      } finally {
        rejectingUnreg();
      }

      // Variant climatology lookup (exact variant ID + -custom variant ID)
      for (const variantId of [
        'variant-a3-sb-to-toronto-erie',
        'variant-a3-sb-to-toronto-erie-custom',
      ]) {
        const snap = buildFixtureSnapshot(VOYAGE_A2_SCENARIO, { voyageId: variantId });
        const unreg = registerVoyageVoiceController({
          getSnapshot: () => snap,
          dispatch: () => ({ ok: true, snapshot: snap }),
        });

        try {
          const varScrub = await executeVoiceToolCall(
            { name: 'scrub_climatology_month', args: { month: 9 } },
            ctx
          );
          expect(varScrub.ok).toBe(true);
          expect(varScrub.data?.climatologyBrief).toBeTruthy();
        } finally {
          unreg();
        }
      }
    });
  });
});
