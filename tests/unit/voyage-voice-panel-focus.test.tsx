import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CorridorPlaybook } from '@/data/network/corridor-playbooks';
import {
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_EASTERN_MED_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import type { VoyageScenario } from '@/types/routing';

interface HookHarness {
  active: boolean;
  states: unknown[];
  refs: Array<{ current: unknown }>;
  memos: Array<{ value: unknown; deps?: readonly unknown[] }>;
  callbacks: Array<{ fn: unknown; deps?: readonly unknown[] }>;
  effects: Array<{
    fn: () => void | (() => void);
    deps?: readonly unknown[];
    cleanup?: () => void;
    ran: boolean;
  }>;
  stateIdx: number;
  refIdx: number;
  memoIdx: number;
  cbIdx: number;
  effectIdx: number;
}

const harness: HookHarness = {
  active: false,
  states: [],
  refs: [],
  memos: [],
  callbacks: [],
  effects: [],
  stateIdx: 0,
  refIdx: 0,
  memoIdx: 0,
  cbIdx: 0,
  effectIdx: 0,
};

function depsChanged(
  prev: readonly unknown[] | undefined,
  next: readonly unknown[] | undefined
): boolean {
  if (!prev || !next || prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i++) {
    if (!Object.is(prev[i], next[i])) return true;
  }
  return false;
}

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useState<T>(initial: T | (() => T)) {
      if (!harness.active) return actual.useState(initial);
      const idx = harness.stateIdx++;
      if (idx >= harness.states.length) {
        harness.states.push(
          typeof initial === 'function' ? (initial as () => T)() : initial
        );
      }
      const setState = (next: T | ((prev: T) => T)) => {
        harness.states[idx] =
          typeof next === 'function'
            ? (next as (prev: T) => T)(harness.states[idx] as T)
            : next;
      };
      return [harness.states[idx] as T, setState] as const;
    },
    useRef<T>(initial: T) {
      if (!harness.active) return actual.useRef(initial);
      const idx = harness.refIdx++;
      if (idx >= harness.refs.length) {
        harness.refs.push({ current: initial });
      }
      return harness.refs[idx] as React.MutableRefObject<T>;
    },
    useMemo<T>(factory: () => T, deps: readonly unknown[]) {
      if (!harness.active) return actual.useMemo(factory, deps);
      const idx = harness.memoIdx++;
      const prev = harness.memos[idx];
      if (!prev || depsChanged(prev.deps, deps)) {
        harness.memos[idx] = { value: factory(), deps };
      }
      return harness.memos[idx].value as T;
    },
    useCallback<T extends (...args: never[]) => unknown>(
      fn: T,
      deps: readonly unknown[]
    ) {
      if (!harness.active) return actual.useCallback(fn, deps);
      const idx = harness.cbIdx++;
      const prev = harness.callbacks[idx];
      if (!prev || depsChanged(prev.deps, deps)) {
        harness.callbacks[idx] = { fn, deps };
      }
      return harness.callbacks[idx].fn as T;
    },
    useEffect(fn: () => void | (() => void), deps?: readonly unknown[]) {
      if (!harness.active) return actual.useEffect(fn, deps);
      const idx = harness.effectIdx++;
      const prev = harness.effects[idx];
      if (!prev) {
        harness.effects.push({ fn, deps, ran: false });
      } else if (depsChanged(prev.deps, deps)) {
        prev.fn = fn;
        prev.deps = deps;
        prev.ran = false;
      }
    },
  };
});

import CorridorPlaybookPanel, {
  type CorridorPlaybookPanelProps,
  type PlaybookFocusRequest,
} from '@/components/voyages/CorridorPlaybookPanel';
import RoutePortDossiersPanel, {
  type PortFocusRequest,
  type RoutePortDossiersPanelProps,
} from '@/components/voyages/RoutePortDossiersPanel';

function resetHarness() {
  harness.active = false;
  harness.states = [];
  harness.refs = [];
  harness.memos = [];
  harness.callbacks = [];
  harness.effects = [];
  harness.stateIdx = 0;
  harness.refIdx = 0;
  harness.memoIdx = 0;
  harness.cbIdx = 0;
  harness.effectIdx = 0;
}

function flushEffects() {
  for (const eff of harness.effects) {
    if (!eff.ran) {
      eff.cleanup?.();
      const cleanup = eff.fn();
      eff.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
      eff.ran = true;
    }
  }
}

function unmountStateful() {
  for (const eff of harness.effects) {
    eff.cleanup?.();
    eff.cleanup = undefined;
  }
}

function renderTree<P>(component: (props: P) => React.ReactElement | null, props: P) {
  harness.active = true;
  harness.stateIdx = 0;
  harness.refIdx = 0;
  harness.memoIdx = 0;
  harness.cbIdx = 0;
  harness.effectIdx = 0;
  const element = component(props);
  harness.active = false;
  return element;
}

function extractText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (React.isValidElement(node)) {
    return extractText((node.props as { children?: React.ReactNode }).children);
  }
  return '';
}

function findButtons(node: React.ReactNode, acc: React.ReactElement[] = []): React.ReactElement[] {
  if (!node) return acc;
  if (Array.isArray(node)) {
    for (const child of node) findButtons(child, acc);
    return acc;
  }
  if (React.isValidElement(node)) {
    if (node.type === 'button') {
      acc.push(node);
    }
    const children = (node.props as { children?: React.ReactNode }).children;
    if (children) findButtons(children, acc);
  }
  return acc;
}

describe('Phase 5 Iter 2 — Voice Panel Focus & Tab-Switch Persistence (CorridorPlaybookPanel & RoutePortDossiersPanel)', () => {
  afterEach(() => {
    unmountStateful();
    resetHarness();
  });

  describe('CorridorPlaybookPanel', () => {
    function renderPlaybook(props: CorridorPlaybookPanelProps) {
      let tree = renderTree(CorridorPlaybookPanel, props);
      flushEffects();
      tree = renderTree(CorridorPlaybookPanel, props);
      flushEffects();
      return {
        tree,
        html: tree ? renderToStaticMarkup(tree) : '',
        buttons: findButtons(tree),
      };
    }

    it('Repro 1A: Voice -> Manual Click -> Repeat Same Voice deterministically re-focuses Seaway', () => {
      let requestedPlaybook: PlaybookFocusRequest | null = {
        id: 'st-lawrence-seaway',
        seq: 1,
      };
      let preferredPlaybookId: CorridorPlaybook['id'] | null = 'st-lawrence-seaway';
      let activePlaybookId: CorridorPlaybook['id'] = 'st-lawrence-seaway';

      const onManualPlaybookSelect = (id: CorridorPlaybook['id']) => {
        requestedPlaybook = null;
        preferredPlaybookId = id;
        activePlaybookId = id;
      };
      const onActivePlaybookChange = (id: CorridorPlaybook['id']) => {
        activePlaybookId = id;
      };

      // Step 1: Voice requests Seaway on Eastern Med route
      let view = renderPlaybook({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        initialPlaybookId: preferredPlaybookId,
        requestedPlaybook,
        onActivePlaybookChange,
        onManualPlaybookSelect,
      });

      const seawayBtn1 = view.buttons.find((b) =>
        extractText(b).includes('St. Lawrence Seaway')
      )!;
      const erieBtn1 = view.buttons.find((b) => extractText(b).includes('Erie'))!;
      expect(seawayBtn1).toBeDefined();
      expect(erieBtn1).toBeDefined();
      expect((seawayBtn1.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
      expect((erieBtn1.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(false);

      // Step 2: User manually clicks Erie-Oswego
      (erieBtn1.props as { onClick: () => void }).onClick();
      expect(requestedPlaybook).toBeNull();
      expect(preferredPlaybookId).toBe('erie-oswego-mast-down');

      view = renderPlaybook({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        initialPlaybookId: preferredPlaybookId,
        requestedPlaybook,
        onActivePlaybookChange,
        onManualPlaybookSelect,
      });
      const erieBtn2 = view.buttons.find((b) => extractText(b).includes('Erie'))!;
      const seawayBtn2 = view.buttons.find((b) =>
        extractText(b).includes('St. Lawrence Seaway')
      )!;
      // Must stay on Erie-Oswego (never snap back to Eastern Med default)
      expect((erieBtn2.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
      expect((seawayBtn2.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(false);
      expect(activePlaybookId).toBe('erie-oswego-mast-down');

      // Step 3: Voice requests Seaway a second time (same id, bumped seq: 2)
      requestedPlaybook = { id: 'st-lawrence-seaway', seq: 2 };
      preferredPlaybookId = 'st-lawrence-seaway';
      view = renderPlaybook({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        initialPlaybookId: preferredPlaybookId,
        requestedPlaybook,
        onActivePlaybookChange,
        onManualPlaybookSelect,
      });
      const seawayBtn3 = view.buttons.find((b) =>
        extractText(b).includes('St. Lawrence Seaway')
      )!;
      const erieBtn3 = view.buttons.find((b) => extractText(b).includes('Erie'))!;
      expect((seawayBtn3.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
      expect((erieBtn3.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(false);
      expect(activePlaybookId).toBe('st-lawrence-seaway');
    });

    it('Repro 1B: Voice -> Manual Click -> Tab Unmount/Remount preserves manual Erie-Oswego selection', () => {
      let requestedPlaybook: PlaybookFocusRequest | null = {
        id: 'st-lawrence-seaway',
        seq: 1,
      };
      let preferredPlaybookId: CorridorPlaybook['id'] | null = 'st-lawrence-seaway';

      const onManualPlaybookSelect = (id: CorridorPlaybook['id']) => {
        requestedPlaybook = null;
        preferredPlaybookId = id;
      };

      const view1 = renderPlaybook({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        initialPlaybookId: preferredPlaybookId,
        requestedPlaybook,
        onManualPlaybookSelect,
      });
      const erieBtn = view1.buttons.find((b) => extractText(b).includes('Erie'))!;
      (erieBtn.props as { onClick: () => void }).onClick();

      // Simulate switching Deep-Dive tab away (unmount) and back (fresh mount)
      unmountStateful();
      resetHarness();

      const viewRemount = renderPlaybook({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        initialPlaybookId: preferredPlaybookId,
        requestedPlaybook,
        onManualPlaybookSelect,
      });
      const erieAfter = viewRemount.buttons.find((b) => extractText(b).includes('Erie'))!;
      const seawayAfter = viewRemount.buttons.find((b) =>
        extractText(b).includes('St. Lawrence Seaway')
      )!;
      expect((erieAfter.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
      expect((seawayAfter.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(false);
    });

    it('preserves manual choice on night customization (-custom), resets on genuine route switch, and honors batched [load_preset, read_corridor_playbook]', () => {
      const view1 = renderPlaybook({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        initialPlaybookId: null,
        requestedPlaybook: null,
      });
      const erieBtn = view1.buttons.find((b) => extractText(b).includes('Erie'))!;
      (erieBtn.props as { onClick: () => void }).onClick();

      // Night customization changes id to -custom but keeps identical routeIdentityKey -> preserves Erie
      const customMed: VoyageScenario = {
        ...VOYAGE_EASTERN_MED_SCENARIO,
        id: `${VOYAGE_EASTERN_MED_SCENARIO.id}-custom`,
        isCuratedPreset: false,
      };
      const viewCustom = renderPlaybook({
        scenario: customMed,
        initialPlaybookId: 'erie-oswego-mast-down',
        requestedPlaybook: null,
      });
      const erieCustom = viewCustom.buttons.find((b) => extractText(b).includes('Erie'))!;
      expect((erieCustom.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);

      // Genuine route switch to VOYAGE_A2_SCENARIO with cleared focus -> resets to Seaway
      const viewSwitched = renderPlaybook({
        scenario: VOYAGE_A2_SCENARIO,
        initialPlaybookId: null,
        requestedPlaybook: null,
      });
      const seawaySwitched = viewSwitched.buttons.find((b) =>
        extractText(b).includes('St. Lawrence Seaway')
      )!;
      expect((seawaySwitched.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);

      // Batched [load_preset(Eastern Med), read_corridor_playbook('st-lawrence-seaway')] while mounted
      const viewBatched = renderPlaybook({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        initialPlaybookId: 'st-lawrence-seaway',
        requestedPlaybook: { id: 'st-lawrence-seaway', seq: 9 },
      });
      const seawayBatched = viewBatched.buttons.find((b) =>
        extractText(b).includes('St. Lawrence Seaway')
      )!;
      expect((seawayBatched.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
    });
  });

  describe('RoutePortDossiersPanel', () => {
    function renderPorts(props: RoutePortDossiersPanelProps) {
      let tree = renderTree(RoutePortDossiersPanel, props);
      flushEffects();
      tree = renderTree(RoutePortDossiersPanel, props);
      flushEffects();
      return {
        tree,
        html: tree ? renderToStaticMarkup(tree) : '',
        buttons: findButtons(tree),
      };
    }

    it('Repro 2A: Voice -> Manual Click -> Repeat Same Voice deterministically re-focuses Corfu', () => {
      let requestedNode: PortFocusRequest | null = { id: 'corfu-ionian', seq: 1 };
      let preferredPortId: string | null = 'corfu-ionian';
      let activePortId = 'corfu-ionian';

      const onManualNodeSelect = (id: string) => {
        requestedNode = null;
        preferredPortId = id;
        activePortId = id;
      };
      const onActiveNodeChange = (id: string) => {
        activePortId = id;
      };

      // Step 1: Voice focuses Corfu
      let view = renderPorts({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        vessel: SUR_LA_MER_ENVELOPE,
        initialNodeId: preferredPortId,
        requestedNode,
        onActiveNodeChange,
        onManualNodeSelect,
      });
      const corfuBtn1 = view.buttons.find((b) => extractText(b).includes('Corfu'))!;
      const gibraltarBtn1 = view.buttons.find((b) => extractText(b).includes('Gibraltar'))!;
      expect((corfuBtn1.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
      expect((gibraltarBtn1.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(false);

      // Step 2: User manually clicks 01 Gibraltar
      (gibraltarBtn1.props as { onClick: () => void }).onClick();
      expect(requestedNode).toBeNull();
      expect(preferredPortId).toBe('gibraltar');

      view = renderPorts({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        vessel: SUR_LA_MER_ENVELOPE,
        initialNodeId: preferredPortId,
        requestedNode,
        onActiveNodeChange,
        onManualNodeSelect,
      });
      const gibraltarBtn2 = view.buttons.find((b) => extractText(b).includes('Gibraltar'))!;
      const corfuBtn2 = view.buttons.find((b) => extractText(b).includes('Corfu'))!;
      expect((gibraltarBtn2.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
      expect((corfuBtn2.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(false);
      expect(activePortId).toBe('gibraltar');

      // Step 3: Voice requests Corfu a second time (same id, bumped seq: 2)
      requestedNode = { id: 'corfu-ionian', seq: 2 };
      preferredPortId = 'corfu-ionian';
      view = renderPorts({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        vessel: SUR_LA_MER_ENVELOPE,
        initialNodeId: preferredPortId,
        requestedNode,
        onActiveNodeChange,
        onManualNodeSelect,
      });
      const corfuBtn3 = view.buttons.find((b) => extractText(b).includes('Corfu'))!;
      const gibraltarBtn3 = view.buttons.find((b) => extractText(b).includes('Gibraltar'))!;
      expect((corfuBtn3.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
      expect((gibraltarBtn3.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(false);
      expect(activePortId).toBe('corfu-ionian');
    });

    it('Repro 2B: Voice -> Manual Click -> Tab Unmount/Remount preserves manual Gibraltar selection', () => {
      let requestedNode: PortFocusRequest | null = { id: 'corfu-ionian', seq: 1 };
      let preferredPortId: string | null = 'corfu-ionian';

      const onManualNodeSelect = (id: string) => {
        requestedNode = null;
        preferredPortId = id;
      };

      const view1 = renderPorts({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        vessel: SUR_LA_MER_ENVELOPE,
        initialNodeId: preferredPortId,
        requestedNode,
        onManualNodeSelect,
      });
      const gibraltarBtn = view1.buttons.find((b) => extractText(b).includes('Gibraltar'))!;
      (gibraltarBtn.props as { onClick: () => void }).onClick();

      // Switch tab away & back
      unmountStateful();
      resetHarness();

      const viewRemount = renderPorts({
        scenario: VOYAGE_EASTERN_MED_SCENARIO,
        vessel: SUR_LA_MER_ENVELOPE,
        initialNodeId: preferredPortId,
        requestedNode,
        onManualNodeSelect,
      });
      const gibraltarAfter = viewRemount.buttons.find((b) =>
        extractText(b).includes('Gibraltar')
      )!;
      const corfuAfter = viewRemount.buttons.find((b) => extractText(b).includes('Corfu'))!;
      expect((gibraltarAfter.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
      expect((corfuAfter.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(false);
    });

    it('persists off-route voice port focus across tab remount and resets cleanly on route switch', () => {
      let activePortId = '';
      // Off-route port 'corfu-ionian' while on VOYAGE_A2_SCENARIO
      const viewOffRoute = renderPorts({
        scenario: VOYAGE_A2_SCENARIO,
        vessel: SUR_LA_MER_ENVELOPE,
        initialNodeId: 'corfu-ionian',
        requestedNode: { id: 'corfu-ionian', seq: 1 },
        onActiveNodeChange: (id) => {
          activePortId = id;
        },
      });
      expect(activePortId).toBe('corfu-ionian');
      expect(viewOffRoute.html).toContain('Corfu');

      // Tab unmount & remount preserves off-route port via initialNodeId
      unmountStateful();
      resetHarness();
      const viewRemount = renderPorts({
        scenario: VOYAGE_A2_SCENARIO,
        vessel: SUR_LA_MER_ENVELOPE,
        initialNodeId: 'corfu-ionian',
        requestedNode: null,
        onActiveNodeChange: (id) => {
          activePortId = id;
        },
      });
      expect(activePortId).toBe('corfu-ionian');
      expect(viewRemount.html).toContain('Corfu');

      // Switch to VOYAGE_B1_SCENARIO with cleared focus -> resets to 'toronto'
      const viewSwitched = renderPorts({
        scenario: VOYAGE_B1_SCENARIO,
        vessel: SUR_LA_MER_ENVELOPE,
        initialNodeId: null,
        requestedNode: null,
        onActiveNodeChange: (id) => {
          activePortId = id;
        },
      });
      expect(activePortId).toBe('toronto');
      const torontoBtn = viewSwitched.buttons.find((b) => extractText(b).includes('Toronto'))!;
      expect((torontoBtn.props as { 'aria-pressed'?: boolean })['aria-pressed']).toBe(true);
    });
  });
});
