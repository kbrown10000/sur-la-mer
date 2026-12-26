import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  evaluateAnchorageSuitability,
  type AnchorageFitVerdict,
} from '@/lib/anchorage-suitability';
import type { AnchorageProfile, BottomType } from '@/types/anchorage-profile';
import { normalizeImageCredit } from '../../scripts/ingest-anchorage-photos.mjs';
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

describe('Network Staging Anchorages Enrichment, Primary Berthing Modes & Verified Media (Phase 4 Task 4.1)', () => {
  interface PhotoManifestEntry {
    stopId: string;
    bucket: string;
    routeOrLeg: string;
    photoStatus:
      | 'VERIFIED_EXACT'
      | 'VERIFIED_REGIONAL'
      | '3D_COVE_FALLBACK'
      | 'CHART_ONLY_WAYPOINT';
    imageCredit?: string;
    proposedLocalPath?: string | null;
  }

  const MANIFEST_PATH = path.resolve(
    process.cwd(),
    'scripts/data/anchorage-photo-manifest.json'
  );
  const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
  const NETWORK_IMG_DIR = path.resolve(PUBLIC_DIR, 'images/anchorages/network');

  const manifestEntries: PhotoManifestEntry[] = JSON.parse(
    fs.readFileSync(MANIFEST_PATH, 'utf8')
  ).entries.filter((e: PhotoManifestEntry) => e.bucket === 'network-staging');

  const VALID_PHYSICAL_PROFILES = new Set<AnchorageProfile>([
    'wild-cove',
    'village-anchorage',
    'mooring-field',
    'small-harbor',
    'marina-hub',
  ]);

  const VALID_BOTTOM_TYPES = new Set<BottomType>([
    'sand',
    'mud',
    'sand-mud',
    'coral-sand',
    'rock-kelp',
    'clay',
    'mooring',
    'slips-or-wall',
  ]);

  const UNICODE_EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

  it('sets exact primaryBerthingMode across all 38 hubs (6 anchorage-first, 3 canal-lock, 29 marina-hub) while preserving marinas.length >= 2', () => {
    expect(NETWORK_PORT_DOSSIERS).toHaveLength(38);

    const anchorageFirstIds = NETWORK_PORT_DOSSIERS.filter(
      (d) => d.primaryBerthingMode === 'anchorage-first'
    ).map((d) => d.nodeId);
    const canalLockIds = NETWORK_PORT_DOSSIERS.filter(
      (d) => d.primaryBerthingMode === 'canal-lock'
    ).map((d) => d.nodeId);
    const marinaHubIds = NETWORK_PORT_DOSSIERS.filter(
      (d) => (d.primaryBerthingMode ?? 'marina-hub') === 'marina-hub'
    ).map((d) => d.nodeId);

    expect(new Set(anchorageFirstIds)).toEqual(
      new Set([
        'nuku-hiva-marquesas',
        'bequia-grenadines',
        'qaqortoq-greenland',
        'nuuk-greenland',
        'cabot-strait',
        'bar-harbor-maine',
      ])
    );
    expect(anchorageFirstIds).toHaveLength(6);

    expect(new Set(canalLockIds)).toEqual(
      new Set(['welland-canal', 'catskill-albany', 'oswego-ny'])
    );
    expect(canalLockIds).toHaveLength(3);

    expect(marinaHubIds).toHaveLength(29);
    expect(getNetworkPortDossier('st-lucia')?.primaryBerthingMode).toBe('marina-hub');

    for (const dossier of NETWORK_PORT_DOSSIERS) {
      expect(
        dossier.marinas.length,
        `Hub "${dossier.nodeId}" must preserve marinas.length >= 2`
      ).toBeGreaterThanOrEqual(2);
    }
  });

  it('enriches all 76 staging anchorages with valid profiles, bottomType, pilotage, and 74/74 disk-verified photos + 2 3D_COVE_FALLBACKs (zero duplicates, zero orphans)', () => {
    const allSpots = NETWORK_PORT_DOSSIERS.flatMap((dossier) =>
      dossier.anchorages.map((spot) => ({ hubId: dossier.nodeId, spot }))
    );
    expect(allSpots).toHaveLength(76);
    expect(manifestEntries).toHaveLength(76);

    // Group manifest entries strictly by entry.routeOrLeg (NOT stopId.split('::')[0])
    const manifestByHub = new Map<string, PhotoManifestEntry[]>();
    for (const entry of manifestEntries) {
      const list = manifestByHub.get(entry.routeOrLeg) ?? [];
      list.push(entry);
      manifestByHub.set(entry.routeOrLeg, list);
    }
    expect(manifestByHub.size).toBe(38);

    const seenIds = new Set<string>();
    const seenImageUrls = new Set<string>();
    const fallbackIds: string[] = [];

    for (const { hubId, spot } of allSpots) {
      expect(
        typeof spot.id === 'string' && /^[a-z0-9-]+$/.test(spot.id),
        `Spot "${spot.name}" in "${hubId}" needs a clean slug id`
      ).toBe(true);
      expect(seenIds.has(spot.id!), `Duplicate staging anchorage id: ${spot.id}`).toBe(false);
      seenIds.add(spot.id!);

      expect(
        spot.anchorageProfile && VALID_PHYSICAL_PROFILES.has(spot.anchorageProfile),
        `Spot "${spot.id}" has missing/invalid anchorageProfile: ${String(spot.anchorageProfile)}`
      ).toBe(true);

      expect(
        spot.bottomType && VALID_BOTTOM_TYPES.has(spot.bottomType),
        `Spot "${spot.id}" has missing/invalid bottomType: ${String(spot.bottomType)}`
      ).toBe(true);

      expect(
        typeof spot.skipperTip === 'string' && spot.skipperTip.trim().length > 20,
        `Spot "${spot.id}" requires substantive skipperTip (>20 chars)`
      ).toBe(true);

      expect(
        typeof spot.dinghyAndLanding === 'string' && spot.dinghyAndLanding.trim().length > 10,
        `Spot "${spot.id}" requires substantive dinghyAndLanding (>10 chars)`
      ).toBe(true);

      expect(
        typeof spot.vhfChannel === 'string' && spot.vhfChannel.trim().length > 2,
        `Spot "${spot.id}" requires vhfChannel`
      ).toBe(true);

      expect(
        typeof spot.recommendedStay === 'string' && spot.recommendedStay.trim().length > 2,
        `Spot "${spot.id}" requires recommendedStay`
      ).toBe(true);

      expect(spot.shoreServices, `Spot "${spot.id}" requires structured shoreServices`).toBeDefined();

      // Match exact manifest entry under this hub by normalized stopId slug
      const hubManifestEntries = manifestByHub.get(hubId) ?? [];
      const manifestEntry = hubManifestEntries.find(
        (e) => e.stopId.replace(/::/g, '--') === spot.id
      );
      expect(
        manifestEntry,
        `Spot "${spot.id}" in hub "${hubId}" must match a network-staging manifest entry`
      ).toBeDefined();

      const hasPhoto = Boolean(spot.imageUrl);
      const hasFallback = spot.photoFallback === '3D_COVE_FALLBACK';
      expect(
        hasPhoto !== hasFallback,
        `Spot "${spot.id}" must set exclusively imageUrl OR photoFallback: '3D_COVE_FALLBACK'`
      ).toBe(true);

      if (hasPhoto) {
        expect(manifestEntry!.photoStatus.startsWith('VERIFIED_')).toBe(true);
        expect(spot.imageUrl).toBe(manifestEntry!.proposedLocalPath);
        expect(
          spot.imageUrl!.startsWith('/images/anchorages/network/') &&
            spot.imageUrl!.endsWith('.jpg'),
          `Spot "${spot.id}" imageUrl must live under /images/anchorages/network/*.jpg`
        ).toBe(true);
        expect(seenImageUrls.has(spot.imageUrl!), `Duplicate imageUrl: ${spot.imageUrl}`).toBe(
          false
        );
        seenImageUrls.add(spot.imageUrl!);

        const diskPath = path.resolve(PUBLIC_DIR, spot.imageUrl!.replace(/^\/+/, ''));
        expect(fs.existsSync(diskPath), `Missing image on disk: ${diskPath}`).toBe(true);
        const bytes = fs.statSync(diskPath).size;
        expect(bytes, `Image too small (${bytes} <= 10_000): ${spot.imageUrl}`).toBeGreaterThan(
          10_000
        );
        expect(bytes, `Image exceeds 160 KB (${bytes}): ${spot.imageUrl}`).toBeLessThanOrEqual(
          160_000
        );

        expect(
          typeof spot.imageAlt === 'string' && spot.imageAlt.trim().length > 15,
          `Spot "${spot.id}" needs descriptive imageAlt (>15 chars)`
        ).toBe(true);

        expect(
          typeof spot.imageCredit === 'string' && spot.imageCredit.trim().length > 0,
          `Spot "${spot.id}" missing imageCredit`
        ).toBe(true);
        expect(
          /^photo\s*:/i.test(spot.imageCredit ?? ''),
          `Spot "${spot.id}" imageCredit must not start with "Photo:" ("${spot.imageCredit}")`
        ).toBe(false);
        expect(spot.imageCredit).toBe(normalizeImageCredit(manifestEntry!.imageCredit));
      } else {
        expect(manifestEntry!.photoStatus).toBe('3D_COVE_FALLBACK');
        expect(spot.imageUrl).toBeUndefined();
        fallbackIds.push(spot.id!);
      }

      // Zero Unicode emojis across all authored prose fields
      const proseFields = [
        spot.name,
        spot.holding,
        spot.shelter,
        spot.note,
        spot.vhfChannel,
        spot.recommendedStay,
        spot.imageAlt,
        spot.imageCredit,
        spot.dinghyAndLanding,
        spot.skipperTip,
        spot.protectedFrom,
        spot.exposedTo,
        spot.swingRoomNote,
        spot.permitOrRestriction,
        spot.alternateApproachNote,
        spot.innerBasinNoGoReason,
        spot.shoreServices?.summary,
        typeof spot.shoreServices?.water === 'string' ? spot.shoreServices.water : undefined,
        typeof spot.shoreServices?.fuel === 'string' ? spot.shoreServices.fuel : undefined,
        typeof spot.shoreServices?.groceries === 'string'
          ? spot.shoreServices.groceries
          : undefined,
      ];
      for (const text of proseFields) {
        if (typeof text === 'string') {
          expect(
            UNICODE_EMOJI_PATTERN.test(text),
            `Unicode emoji detected in "${spot.id}": ${text}`
          ).toBe(false);
        }
      }
    }

    expect(seenImageUrls.size).toBe(74);
    expect(new Set(fallbackIds)).toEqual(
      new Set(['norfolk-little-creek', 'nuku-hiva-daniels-bay-hakatea'])
    );

    // Exact parity against all 74 files in public/images/anchorages/network (0 orphans)
    const diskFiles = fs
      .readdirSync(NETWORK_IMG_DIR)
      .filter((f) => !f.startsWith('.') && f.endsWith('.jpg'))
      .map((f) => `/images/anchorages/network/${f}`);
    expect(diskFiles).toHaveLength(74);
    expect(new Set(diskFiles)).toEqual(seenImageUrls);
  });

  it('evaluates Sur La Mer vessel-fit cleanly with zero NaN across all 76 staging anchorages and flags key hazards', () => {
    const verdicts = new Map<string, AnchorageFitVerdict>();

    for (const dossier of NETWORK_PORT_DOSSIERS) {
      for (const spot of dossier.anchorages) {
        const fit = evaluateAnchorageSuitability(spot);
        verdicts.set(spot.id!, fit.verdict);

        const numericFields = [
          fit.effectiveDraftFloorFt,
          fit.keelMarginMlwFt,
          fit.effectiveFloorMarginFt,
          fit.highWaterDepthFt,
          fit.requiredChain5to1Ft,
          fit.requiredChain7to1Ft,
          fit.chainCapacityFt,
          fit.chainScopePctOf80m,
        ];
        for (const val of numericFields) {
          if (val !== null) {
            expect(Number.isFinite(val), `Non-finite metric on "${spot.id}"`).toBe(true);
          }
        }
        expect(fit.label.length).toBeGreaterThan(3);
      }
    }

    expect(verdicts.size).toBe(76);
    expect(verdicts.get('key-west-fleming-key-garrison-bight')).toBe('OUTER_ONLY_OR_DINGHY');
    expect(verdicts.get('mobile-weeks-bay')).toBe('OUTER_ONLY_OR_DINGHY');
    expect(verdicts.get('cabot-aspy-bay-dingwall')).toBe('OUTER_ONLY_OR_DINGHY');
    expect(verdicts.get('nassau-bahamas--nassau-harbour-east')).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(verdicts.get('maine-somes-sound-valley-cove')).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(verdicts.get('gl-qoornoq-abandoned-settlement')).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(verdicts.get('st-lucia--pitons-bay-soufriere')).toBe('MOORING_OR_STERN_TIE');
    expect(verdicts.get('welland-port-weller')).toBe('CAUTION_TIDE_OR_SCOPE');

    // Freshwater RO lockout confirmed on Great Lakes & canal hubs
    const torontoHanlan = getNetworkPortDossier('toronto')!.anchorages[0]!;
    const torontoFit = evaluateAnchorageSuitability(torontoHanlan);
    expect(torontoFit.watermakerAllowed).toBe(false);
    expect(torontoFit.effectiveDraftFloorFt).toBeCloseTo(7.83, 2);
  });
});

