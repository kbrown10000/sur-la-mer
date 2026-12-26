import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import type { CorridorWeatherWindowResponse } from '@/types/weather-router';

interface HookHarness {
  active: boolean;
  states: unknown[];
  refs: Array<{ current: unknown }>;
  callbacks: Array<{ fn: unknown; deps?: readonly unknown[] }>;
  effects: Array<{
    fn: () => void | (() => void);
    deps?: readonly unknown[];
    cleanup?: () => void;
    ran: boolean;
  }>;
  stateIdx: number;
  refIdx: number;
  cbIdx: number;
  effectIdx: number;
}

const harness: HookHarness = {
  active: false,
  states: [],
  refs: [],
  callbacks: [],
  effects: [],
  stateIdx: 0,
  refIdx: 0,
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
      if (!harness.active) {
        return actual.useState(initial);
      }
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
      if (!harness.active) {
        return actual.useRef(initial);
      }
      const idx = harness.refIdx++;
      if (idx >= harness.refs.length) {
        harness.refs.push({ current: initial });
      }
      return harness.refs[idx] as React.MutableRefObject<T>;
    },
    useCallback<T extends (...args: never[]) => unknown>(
      fn: T,
      deps: readonly unknown[]
    ) {
      if (!harness.active) {
        return actual.useCallback(fn, deps);
      }
      const idx = harness.cbIdx++;
      const prev = harness.callbacks[idx];
      if (!prev || depsChanged(prev.deps, deps)) {
        harness.callbacks[idx] = { fn, deps };
      }
      return harness.callbacks[idx].fn as T;
    },
    useEffect(fn: () => void | (() => void), deps?: readonly unknown[]) {
      if (!harness.active) {
        return actual.useEffect(fn, deps);
      }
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

import LiveDepartureWindowPanel, {
  type LiveDepartureWindowPanelProps,
} from '@/components/voyages/LiveDepartureWindowPanel';

function resetHarness() {
  harness.active = false;
  harness.states = [];
  harness.refs = [];
  harness.callbacks = [];
  harness.effects = [];
  harness.stateIdx = 0;
  harness.refIdx = 0;
  harness.cbIdx = 0;
  harness.effectIdx = 0;
}

function renderStateful(props: LiveDepartureWindowPanelProps): string {
  harness.active = true;
  harness.stateIdx = 0;
  harness.refIdx = 0;
  harness.cbIdx = 0;
  harness.effectIdx = 0;

  const element = LiveDepartureWindowPanel(props);
  harness.active = false;
  return renderToStaticMarkup(element);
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

function buildMockResponse(edgeId: string): CorridorWeatherWindowResponse {
  return {
    status: 'live',
    edgeId,
    direction: 'forward',
    vesselId: SUR_LA_MER_ENVELOPE.id,
    fetchedAt: '2026-07-10T08:00:00Z',
    isInlandCorridor: false,
    samplePoints: [
      {
        index: 0,
        label: 'Origin (0 NM)',
        lat: 34.4,
        lon: -119.7,
        cumulativeNM: 0,
        segmentNM: 555,
        bearingDeg: 255,
        isInland: false,
      },
    ],
    buoys: {
      origin: {
        stationId: '46053',
        stationName: 'East Santa Barbara Channel',
        source: 'NOAA NDBC',
        observedAt: '2026-07-10T07:30:00Z',
        windSpeedKts: 14,
        windGustKts: 17,
        windDirectionDeg: 290,
        waveHeightFt: 3.5,
        wavePeriodSec: 9,
        pressureHpa: 1016,
        waterTempC: 16.7,
        waterTempF: 62,
        ageHours: 0.5,
        isStale: false,
      },
      destination: null,
      coverageNote: 'NDBC/EC Live Buoy + Open-Meteo Marine Grid',
    },
    windows: Array.from({ length: 7 }, (_, dayIndex) => ({
      dayIndex,
      departIso: `2026-07-${String(10 + dayIndex).padStart(2, '0')}T08:00:00Z`,
      verdict: 'GO' as const,
      score: 92,
      peakWindKts: 14,
      peakGustKts: 17,
      peakWaveFt: 3.5,
      minSwellPeriodSec: 9,
      minPressureHpa: 1016,
      maxPressureDrop3hHpa: 0,
      avgPolarSogKts: 7.4,
      estimatedTransitHours: 300,
      motorHoursPct: 0,
      maxHeelDeg: 14,
      dominantSailPlan: 'Full Main + 130% Genoa',
      horizonTruncated: true,
      liveCoverageNM: 1600,
      reasons: ['Santa Barbara favorable trade-wind departure window.'],
    })),
    bestWindowIndex: 0,
    horizonNote:
      'Live 7-Day Departure Window (first ~1,600 NM); remaining passage uses monthly climatology.',
  };
}

describe('LiveDepartureWindowPanel state transitions, error recovery & reverse fallback labels', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    unmountStateful();
    resetHarness();
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('swaps fallback origin/destination labels on direction="reverse" when fromNode/toNode are omitted and performs zero SSR fetches', () => {
    const fetchSpy = vi.fn(() => {
      throw new Error('fetch must not run during SSR');
    });
    global.fetch = fetchSpy as unknown as typeof fetch;

    const hawaiiEdge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
    const reverseHtml = renderToStaticMarkup(
      <LiveDepartureWindowPanel
        edge={hawaiiEdge}
        direction="reverse"
        vessel={SUR_LA_MER_ENVELOPE}
      />
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(reverseHtml).toContain(`${hawaiiEdge.toNodeId} → ${hawaiiEdge.fromNodeId}`);
  });

  it('clears stale corridor data & map sample points on leg switch, renders role="alert" on HTTP 502 failure, and cleans up on unmount', async () => {
    const leg1Edge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
    const leg2Edge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
    const leg1From = NAV_NODE_MAP.get(leg1Edge.fromNodeId);
    const leg1To = NAV_NODE_MAP.get(leg1Edge.toNodeId);
    const leg2From = NAV_NODE_MAP.get(leg2Edge.fromNodeId);
    const leg2To = NAV_NODE_MAP.get(leg2Edge.toNodeId);

    const onLoaded = vi.fn();

    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('edgeId=sb-to-hawaii')) {
        return new Response(JSON.stringify(buildMockResponse('sb-to-hawaii')), {
          status: 200,
        });
      }
      return new Response('Bad Gateway', { status: 502 });
    }) as unknown as typeof fetch;

    // 1. Mount & load Leg 1 (sb-to-hawaii)
    renderStateful({
      edge: leg1Edge,
      direction: 'forward',
      vessel: SUR_LA_MER_ENVELOPE,
      fromNode: leg1From,
      toNode: leg1To,
      onLoaded,
    });
    flushEffects();
    await new Promise((r) => setTimeout(r, 10));

    const loadedLeg1Html = renderStateful({
      edge: leg1Edge,
      direction: 'forward',
      vessel: SUR_LA_MER_ENVELOPE,
      fromNode: leg1From,
      toNode: leg1To,
      onLoaded,
    });
    expect(loadedLeg1Html).toContain('46053');
    expect(loadedLeg1Html).toContain('Santa Barbara favorable trade-wind departure window.');
    expect(onLoaded).toHaveBeenCalledWith(expect.objectContaining({ edgeId: 'sb-to-hawaii' }));

    // 2. Switch to Leg 2 (montreal-to-kingston-seaway): immediate render BEFORE fetch settles must NOT show Leg 1 data
    const switchingHtml = renderStateful({
      edge: leg2Edge,
      direction: 'forward',
      vessel: SUR_LA_MER_ENVELOPE,
      fromNode: leg2From,
      toNode: leg2To,
      onLoaded,
    });
    expect(switchingHtml).not.toContain('46053');
    expect(switchingHtml).not.toContain('Santa Barbara favorable trade-wind departure window.');

    // Flush Leg 2 effect (clears data + calls onLoaded(null)) and wait for HTTP 502 failure
    flushEffects();
    expect(onLoaded).toHaveBeenLastCalledWith(null);
    await new Promise((r) => setTimeout(r, 10));

    const failedLeg2Html = renderStateful({
      edge: leg2Edge,
      direction: 'forward',
      vessel: SUR_LA_MER_ENVELOPE,
      fromNode: leg2From,
      toNode: leg2To,
      onLoaded,
    });
    expect(failedLeg2Html).toContain('role="alert"');
    expect(failedLeg2Html).toContain('Try again');
    expect(failedLeg2Html).toContain('HTTP 502');
    expect(failedLeg2Html).not.toContain('46053');
    expect(failedLeg2Html).not.toContain('Santa Barbara favorable trade-wind departure window.');

    // 3. Unmount cleanup notifies parent with null
    onLoaded.mockClear();
    unmountStateful();
    expect(onLoaded).toHaveBeenCalledWith(null);
  });

  it('surfaces inline role="alert" recovery banner when a manual Refresh fails on an already-loaded corridor', async () => {
    const leg1Edge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
    const leg1From = NAV_NODE_MAP.get(leg1Edge.fromNodeId);
    const leg1To = NAV_NODE_MAP.get(leg1Edge.toNodeId);

    let callCount = 0;
    global.fetch = vi.fn().mockImplementation(async () => {
      callCount += 1;
      if (callCount === 1) {
        return new Response(JSON.stringify(buildMockResponse('sb-to-hawaii')), {
          status: 200,
        });
      }
      return new Response('Service Unavailable', { status: 503 });
    }) as unknown as typeof fetch;

    const props: LiveDepartureWindowPanelProps = {
      edge: leg1Edge,
      direction: 'forward',
      vessel: SUR_LA_MER_ENVELOPE,
      fromNode: leg1From,
      toNode: leg1To,
    };

    renderStateful(props);
    flushEffects();
    await new Promise((r) => setTimeout(r, 10));

    // Trigger manual Refresh via the component's memoized handleRefresh callback (index 0)
    const handleRefresh = harness.callbacks[0].fn as () => void;
    handleRefresh();

    renderStateful(props);
    flushEffects();
    await new Promise((r) => setTimeout(r, 10));

    const refreshedHtml = renderStateful(props);
    expect(refreshedHtml).toContain('role="alert"');
    expect(refreshedHtml).toContain('Try again');
    expect(refreshedHtml).toContain('HTTP 503');
  });
});

