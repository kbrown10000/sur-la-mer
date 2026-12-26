import { describe, expect, it } from 'vitest';
import {
  CORRIDOR_TACTICAL_BRIEFINGS,
  getCorridorTacticalBriefing,
} from '@/data/network/corridor-briefings';
import {
  CORRIDOR_PLAYBOOKS,
  pickDefaultCorridorPlaybookId,
} from '@/data/network/corridor-playbooks';
import {
  CORRIDOR_EDGES,
  CORRIDOR_EDGE_MAP,
  NETWORK_CORRIDOR_EDGES,
} from '@/data/network/corridors';
import { NAV_NODES, NAV_NODE_MAP } from '@/data/network/nodes';
import {
  NETWORK_DOSSIER_NODE_IDS,
  NETWORK_PORT_DOSSIERS,
  NETWORK_PORT_DOSSIER_MAP,
  getNetworkPortDossier,
  isNetworkDossierNodeId,
} from '@/data/network/port-dossiers';
import {
  CURATED_VOYAGE_PRESETS,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
  buildGibraltarVariantWithLayoverHub,
  buildScenarioFromVariant,
  buildScenarioWithAdjustedLayover,
  type ExtendedVariantCode,
  type VoyageCLayoverHubId,
} from '@/data/network/voyage-presets';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import { CANONICAL_PORTS } from '@/data/ports';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import {
  generateMetadata,
  generateStaticParams,
} from '@/app/voyages/ports/[id]/page';
import type { VoyageScenario } from '@/types/routing';

function assertContiguousScenario(scenario: VoyageScenario) {
  expect(scenario.corridorRefs.length).toBeGreaterThanOrEqual(1);
  let cursorNodeId = scenario.originNodeId;
  let summedNM = 0;

  for (const ref of scenario.corridorRefs) {
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    expect(edge, `Missing edge '${ref.edgeId}' in ${scenario.id}`).toBeDefined();
    const fromId = ref.direction === 'reverse' ? edge!.toNodeId : edge!.fromNodeId;
    const toId = ref.direction === 'reverse' ? edge!.fromNodeId : edge!.toNodeId;
    expect(
      fromId,
      `Discontinuity in ${scenario.id} at '${ref.edgeId}' (${ref.direction}): expected start '${cursorNodeId}', got '${fromId}'`
    ).toBe(cursorNodeId);
    cursorNodeId = toId;
    summedNM += edge!.distanceNM;
  }

  expect(
    cursorNodeId,
    `Final node mismatch in ${scenario.id}: expected '${scenario.destinationNodeId}', got '${cursorNodeId}'`
  ).toBe(scenario.destinationNodeId);

  return summedNM;
}

describe('Deep Network Port Dossiers (38 Non-Flagship Hubs)', () => {
  it('covers all 38 non-flagship NAV_NODES with complete marina, anchorage, airport, and approach data', () => {
    const nonFlagshipNodes = NAV_NODES.filter((n) => !n.portSlug);
    expect(nonFlagshipNodes).toHaveLength(38);
    expect(NETWORK_PORT_DOSSIERS).toHaveLength(38);
    expect(NETWORK_DOSSIER_NODE_IDS).toHaveLength(38);
    expect(NETWORK_PORT_DOSSIER_MAP.size).toBe(38);

    for (const node of nonFlagshipNodes) {
      expect(isNetworkDossierNodeId(node.id)).toBe(true);
      const dossier = getNetworkPortDossier(node.id);
      expect(dossier, `Missing dossier for '${node.id}'`).toBeDefined();
      expect(dossier!.regionLabel.length).toBeGreaterThan(3);
      expect(dossier!.tagline.length).toBeGreaterThan(10);
      expect(dossier!.overview.length).toBeGreaterThan(30);
      expect(dossier!.approachBrief.chartRef.length).toBeGreaterThan(5);
      expect(dossier!.approachBrief.vhfWorking.length).toBeGreaterThan(5);
      expect(dossier!.approachBrief.approachHazards.length).toBeGreaterThanOrEqual(2);

      // Marinas validation
      expect(dossier!.marinas.length).toBeGreaterThanOrEqual(2);
      for (const marina of dossier!.marinas) {
        expect(marina.name.length).toBeGreaterThan(2);
        expect(marina.maxDraftFt).toBeGreaterThan(0);
        expect(marina.maxLoaFt).toBeGreaterThan(0);
        expect(marina.vhfChannel.length).toBeGreaterThan(2);
      }

      // Anchorages validation
      expect(dossier!.anchorages.length).toBeGreaterThanOrEqual(2);
      for (const spot of dossier!.anchorages) {
        expect(spot.name.length).toBeGreaterThan(2);
        expect(Number.isFinite(spot.lat)).toBe(true);
        expect(Number.isFinite(spot.lon)).toBe(true);
        expect(spot.lat).toBeGreaterThan(-90);
        expect(spot.lat).toBeLessThan(90);
        expect(spot.lon).toBeGreaterThan(-180);
        expect(spot.lon).toBeLessThan(180);
        expect(spot.depthFt).toBeGreaterThan(0);
      }

      // Airport IATA 3-letter validation
      expect(dossier!.airport.iataCode).toMatch(/^[A-Z]{3}$/);
      expect(dossier!.airport.airportName.length).toBeGreaterThan(3);
    }
  });

  it('generates static params and valid metadata for all 38 /voyages/ports/[id] routes plus fallback', async () => {
    const params = generateStaticParams();
    expect(params).toHaveLength(38);
    expect(new Set(params.map((p) => p.id))).toEqual(
      new Set(NETWORK_DOSSIER_NODE_IDS)
    );

    for (const { id } of params) {
      const meta = await generateMetadata({ params: Promise.resolve({ id }) });
      const node = NAV_NODE_MAP.get(id)!;
      expect(String(meta.title)).toContain(node.name);
      expect(String(meta.title)).toContain('S/V Sur La Mer');
      expect(String(meta.description).length).toBeGreaterThan(20);
    }

    const fallbackMeta = await generateMetadata({
      params: Promise.resolve({ id: 'atlantis-nonexistent' }),
    });
    expect(String(fallbackMeta.title)).toContain('Not Found');
  });
});

describe('Corridor Tactical Briefings (59 Network Edges + Flagship Fallback)', () => {
  it('provides tactical briefings for all 59 network edges and handles forward/reverse lookup', () => {
    expect(NETWORK_CORRIDOR_EDGES).toHaveLength(59);
    expect(CORRIDOR_TACTICAL_BRIEFINGS.size).toBe(59);

    for (const edge of NETWORK_CORRIDOR_EDGES) {
      const forward = getCorridorTacticalBriefing(edge.id, 'forward');
      const reverse = getCorridorTacticalBriefing(edge.id, 'reverse');
      expect(forward.edgeId).toBe(edge.id);
      expect(forward.tacticalSummary.length).toBeGreaterThan(20);
      expect(forward.watchoutHazards.length).toBeGreaterThanOrEqual(2);
      expect(forward.bailoutHarbors.length).toBeGreaterThanOrEqual(1);
      expect(forward.vhfChannels.length).toBeGreaterThan(3);
      expect(forward.fuelStrategy.length).toBeGreaterThan(10);
      expect(reverse.tacticalSummary.length).toBeGreaterThan(20);
    }

    // Also verifies clean synthesis fallback for flagship edges
    const flagshipBrief = getCorridorTacticalBriefing('sb-to-cabo', 'forward');
    expect(flagshipBrief.tacticalSummary.length).toBeGreaterThan(20);
    const flagshipRev = getCorridorTacticalBriefing('sb-to-cabo', 'reverse');
    expect(flagshipRev.tacticalSummary).toContain('Reverse');
  });
});

describe('Corridor Operational Playbooks (7 Field Manuals)', () => {
  it('defines St. Lawrence Seaway (7 locks, 224 ft lift), Erie-Oswego, Gibraltar layover, and 4 global cruising-ground playbooks', () => {
    expect(CORRIDOR_PLAYBOOKS).toHaveLength(7);

    const seaway = CORRIDOR_PLAYBOOKS.find((p) => p.id === 'st-lawrence-seaway')!;
    expect(seaway).toBeDefined();
    expect(seaway.locks).toHaveLength(7);
    const totalLift = seaway.locks!.reduce((sum, lk) => sum + lk.liftFt, 0);
    expect(totalLift).toBe(224);

    const erie = CORRIDOR_PLAYBOOKS.find((p) => p.id === 'erie-oswego-mast-down')!;
    expect(erie).toBeDefined();
    expect(erie.locks!.length).toBeGreaterThanOrEqual(4);
    expect(erie.summary).toContain('1,152 NM');

    const gibraltar = CORRIDOR_PLAYBOOKS.find(
      (p) => p.id === 'gibraltar-atlantic-layover'
    )!;
    expect(gibraltar).toBeDefined();
    expect(gibraltar.phases).toHaveLength(4);

    for (const newId of [
      'pacific-puddle-jump-south-pacific',
      'eastern-med-meltemi-adriatic',
      'caribbean-hurricane-hole-arc',
      'high-latitude-greenland-ice',
    ] as const) {
      const pb = CORRIDOR_PLAYBOOKS.find((p) => p.id === newId);
      expect(pb, `Missing playbook '${newId}'`).toBeDefined();
      expect(pb!.phases).toHaveLength(4);
    }

    expect(pickDefaultCorridorPlaybookId(VOYAGE_A2_SCENARIO)).toBe(
      'st-lawrence-seaway'
    );
    expect(pickDefaultCorridorPlaybookId(VOYAGE_B2_SCENARIO)).toBe(
      'erie-oswego-mast-down'
    );
    expect(pickDefaultCorridorPlaybookId(VOYAGE_C1_SCENARIO)).toBe(
      'gibraltar-atlantic-layover'
    );
  });
});

describe('1-Click Secondary Variant & Layover Hub Builders', () => {
  it('builds contiguous valid scenarios for all 6 variants with exact distances and clean timelines', () => {
    const expectedDistances: Record<ExtendedVariantCode, number> = {
      A1: 4320,
      A3: 5930,
      A4: 6919,
      C2: 5190,
      C3: 3976,
      B3_CHICAGO: 3406,
    };

    for (const [code, expectedNM] of Object.entries(expectedDistances) as Array<
      [ExtendedVariantCode, number]
    >) {
      const scenario = buildScenarioFromVariant(code);
      const summedNM = assertContiguousScenario(scenario);
      expect(summedNM, `${code} summed NM mismatch`).toBe(expectedNM);

      const timeline = computeVoyageTimeline(
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        scenario.defaultStartDateIso
      );
      expect(timeline.totalDistanceNM).toBe(expectedNM);
      expect(timeline.legs.length).toBe(scenario.corridorRefs.length);
    }
  });

  it('dynamically rebuilds Voyage C around all 4 recommended winter layover hubs and adjusted resume dates', () => {
    const expectedByHub: Record<VoyageCLayoverHubId, number> = {
      'st-martin': 6600,
      antigua: 6600,
      'nassau-bahamas': 7345,
      miami: 7345,
    };

    for (const [hubId, expectedNM] of Object.entries(expectedByHub) as Array<
      [VoyageCLayoverHubId, number]
    >) {
      const scenario = buildGibraltarVariantWithLayoverHub(hubId, 5, 5);
      const summedNM = assertContiguousScenario(scenario);
      expect(summedNM, `Gibraltar layover ${hubId} NM`).toBe(expectedNM);
      expect(scenario.layovers[0]?.nodeId).toBe(hubId);
      expect(scenario.layovers[0]?.targetResumeMonthIndex).toBe(5);
      expect(scenario.layovers[0]?.targetResumeDay).toBe(5);

      const timeline = computeVoyageTimeline(
        scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        scenario.defaultStartDateIso
      );
      expect(timeline.totalDistanceNM).toBe(expectedNM);
      expect(timeline.layovers.length).toBe(1);
    }

    const adjusted = buildScenarioWithAdjustedLayover(VOYAGE_A2_SCENARIO, 5, 15);
    expect(adjusted.layovers[0]?.targetResumeMonthIndex).toBe(5);
    expect(adjusted.layovers[0]?.targetResumeDay).toBe(15);
    // Does not mutate original preset
    expect(VOYAGE_A2_SCENARIO.layovers[0]?.targetResumeMonthIndex).toBe(4);
    expect(VOYAGE_A2_SCENARIO.layovers[0]?.targetResumeDay).toBe(18);
  });

  it('preserves every locked flagship and post-Phase 4B graph count invariant', () => {
    expect(NAV_NODES).toHaveLength(50);
    expect(CORRIDOR_EDGES).toHaveLength(70);
    expect(CURATED_VOYAGE_PRESETS).toHaveLength(9);
    expect(CANONICAL_PORTS).toHaveLength(12);
    expect(BLUEWATER_PLAYBOOKS).toHaveLength(5);
  });
});
