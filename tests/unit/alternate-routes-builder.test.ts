import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALTERNATE_ROUTE_STORIES,
  getAlternateRouteStory,
} from '@/data/network/alternate-route-stories';
import { CORRIDOR_EDGE_MAP, getRouteGraph } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  ALL_VARIANT_SCENARIOS,
  buildScenarioFromVariant,
  CURATED_VOYAGE_PRESETS,
  getVariantScenarioId,
  resolveKnownVoyageById,
  VOYAGE_VARIANT_SUMMARIES,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { findNavigableRoutes } from '@/lib/corridor-router';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import { adaptVoyageToJoinableLegs } from '@/lib/voyage-leg-adapter';

const RAW_EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe('Alternate Routes: Variant Scenarios, Via-Waypoint Routing, Stories & Leg Adapter', () => {
  const graph = getRouteGraph();

  it('builds valid connected VoyageScenarios for all 5 reference variants (including A4 reversed edges)', () => {
    expect(VOYAGE_VARIANT_SUMMARIES).toHaveLength(5);
    expect(ALL_VARIANT_SCENARIOS).toHaveLength(5);

    for (const variant of VOYAGE_VARIANT_SUMMARIES) {
      const scenario = buildScenarioFromVariant(variant);
      const expectedId = getVariantScenarioId(variant.code);
      expect(scenario.id).toBe(expectedId);
      expect(resolveKnownVoyageById(expectedId)?.id).toBe(expectedId);

      // Verify corridor chain continuity from origin -> destination
      let cursor = scenario.originNodeId;
      let totalDist = 0;
      for (const ref of scenario.corridorRefs) {
        const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId)!;
        expect(edge).toBeDefined();
        const start = ref.direction === 'forward' ? edge.fromNodeId : edge.toNodeId;
        const end = ref.direction === 'forward' ? edge.toNodeId : edge.fromNodeId;
        expect(start).toBe(cursor);
        cursor = end;
        totalDist += edge.distanceNM;
      }
      expect(cursor).toBe(scenario.destinationNodeId);
      expect(totalDist).toBe(variant.distanceNM);

      const timeline = computeVoyageTimeline(
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        scenario.defaultStartDateIso
      );
      expect(timeline.totalDistanceNM).toBe(variant.distanceNM);
    }

    // A4 specifically traverses welland-to-chicago and toronto-to-welland in reverse
    const a4 = resolveKnownVoyageById('variant-a4')!;
    const wellandRef = a4.corridorRefs.find((r) => r.edgeId === 'welland-to-chicago');
    const torontoRef = a4.corridorRefs.find((r) => r.edgeId === 'toronto-to-welland');
    expect(wellandRef?.direction).toBe('reverse');
    expect(torontoRef?.direction).toBe('reverse');
  });

  it('routes through must-stop viaNodeIds without cycles and rejects unknown via nodes', () => {
    const viaExumas = findNavigableRoutes(
      {
        originNodeId: 'santa-barbara',
        destinationNodeId: 'toronto',
        viaNodeIds: ['exuma-cays'],
        startDateIso: '2027-10-28',
        mode: 'compare-all',
        allowMultiSeasonLayovers: true,
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(viaExumas.candidates.length).toBeGreaterThan(0);
    const topExumas = viaExumas.candidates[0];
    const visited = topExumas.timeline.legs.map((l) => l.toNodeId);
    expect(visited).toContain('exuma-cays');
    expect(new Set(visited).size).toBe(visited.length);

    const viaBermuda = findNavigableRoutes(
      {
        originNodeId: 'gibraltar',
        destinationNodeId: 'miami',
        viaNodeIds: ['bermuda'],
        startDateIso: '2027-11-12',
        mode: 'compare-all',
        allowMultiSeasonLayovers: true,
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(viaBermuda.candidates.length).toBeGreaterThan(0);
    expect(viaBermuda.candidates[0].timeline.legs.map((l) => l.toNodeId)).toContain(
      'bermuda'
    );

    const unknownVia = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        viaNodeIds: ['atlantis-reef'],
        startDateIso: '2028-05-18',
        mode: 'compare-all',
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(unknownVia.candidates).toHaveLength(0);
    expect(unknownVia.diagnostics.some((d) => /atlantis-reef/i.test(d))).toBe(true);

    // Empty viaNodeIds matches baseline
    const baseline = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        startDateIso: '2028-05-18',
        mode: 'mast-up-only',
        maxCandidates: 2,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    const emptyVia = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        viaNodeIds: [],
        startDateIso: '2028-05-18',
        mode: 'mast-up-only',
        maxCandidates: 2,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(emptyVia.candidates.map((c) => c.totalDistanceNM)).toEqual(
      baseline.candidates.map((c) => c.totalDistanceNM)
    );
  });

  it('adapts all 9 curated presets and 5 variants to joinable legs with layover annotations', () => {
    for (const scenario of [...CURATED_VOYAGE_PRESETS, ...ALL_VARIANT_SCENARIOS]) {
      const { legs, timeline } = adaptVoyageToJoinableLegs(scenario);
      expect(legs).toHaveLength(scenario.corridorRefs.length);
      expect(timeline.legs).toHaveLength(legs.length);
      for (const leg of legs) {
        expect(leg.shortTitle.length).toBeGreaterThan(3);
        expect(leg.departDateLabel.length).toBeGreaterThan(4);
        expect(leg.arriveDateLabel.length).toBeGreaterThan(4);
        expect(leg.distanceNM).toBeGreaterThan(0);
      }
    }

    const a2 = adaptVoyageToJoinableLegs(
      resolveKnownVoyageById('sb-to-lake-america-seaway')!
    );
    expect(a2.legs.some((l) => Boolean(l.layoverAfter))).toBe(true);

    const c1 = adaptVoyageToJoinableLegs(
      resolveKnownVoyageById('gibraltar-to-toronto-trades')!
    );
    expect(c1.legs.some((l) => l.layoverAfter?.nodeName.includes('St. Martin'))).toBe(
      true
    );
  });

  it('verifies every curated & variant route story uses an existing public image and zero raw emojis', () => {
    expect(Object.keys(ALTERNATE_ROUTE_STORIES)).toHaveLength(9);
    for (const scenario of [...CURATED_VOYAGE_PRESETS, ...ALL_VARIANT_SCENARIOS]) {
      const story = getAlternateRouteStory(scenario, 'dual');
      expect(story.heroImage.startsWith('/images/')).toBe(true);
      const diskPath = path.join(process.cwd(), 'public', story.heroImage);
      expect(
        fs.existsSync(diskPath),
        `Missing hero image ${diskPath} for ${scenario.id}`
      ).toBe(true);
      expect(RAW_EMOJI_REGEX.test(JSON.stringify(story))).toBe(false);
    }
  });
});
