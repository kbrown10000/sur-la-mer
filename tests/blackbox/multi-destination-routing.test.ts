import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { BASIN_BY_ID, BASIN_REGISTRY } from '@/data/network/basins-and-aliases';
import {
  CORRIDOR_EDGES,
  CORRIDOR_EDGE_MAP,
  getRouteGraph,
} from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { NAV_NODES, NAV_NODE_MAP } from '@/data/network/nodes';
import {
  CURATED_VOYAGE_PRESETS,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  formatJurisdictionalName,
  resolveDestinationQuery,
} from '@/lib/alias-resolver';
import { findNavigableRoutes } from '@/lib/corridor-router';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import {
  MANDATORY_GPX_DISCLAIMER,
  generateMultiLegFloatPlanText,
  generateMultiLegVoyageGpx,
  getVoyageGpxFilename,
} from '@/lib/nautical-gpx';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import { evaluateCorridorFeasibility } from '@/lib/transit-constraints';
import { SHOAL_CRUISER_ENVELOPE } from '@/components/voyages/VesselCompatibilityRibbon';

const rootDir = process.cwd();
const VOYAGES_COMPONENT_FILES = [
  'src/app/voyages/page.tsx',
  'src/app/voyages/dossier/page.tsx',
  'src/components/voyages/AlternateRouteBallot.tsx',
  'src/components/voyages/CorridorLegInspector.tsx',
  'src/components/voyages/CorridorPlaybookPanel.tsx',
  'src/components/voyages/CrewScenarioLibraryCard.tsx',
  'src/components/voyages/GalleyPackagerSection.tsx',
  'src/components/home/AlternateRoutesShowcase.tsx',
  'src/components/voyages/LiveDepartureWindowPanel.tsx',
  'src/components/voyages/OriginDestSearchBar.tsx',
  'src/components/voyages/VesselCompatibilityRibbon.tsx',
  'src/components/voyages/MultiSeasonTimeline.tsx',
  'src/components/voyages/OfflineFieldPackDrawer.tsx',
  'src/components/voyages/RoutePortDossiersPanel.tsx',
  'src/components/voyages/ScenarioComparatorDrawer.tsx',
  'src/components/voyages/StopCustomizerPanel.tsx',
  'src/components/voyages/VoyageBudgetPanel.tsx',
  'src/components/voyages/VoyageCorridorMap.tsx',
  'src/components/voyages/VoyageCorridorNotesPanel.tsx',
  'src/components/voyages/VoyageCrewInterestPanel.tsx',
  'src/components/voyages/VoyageDossierPrintClient.tsx',
  'src/components/voyages/VoyageModelerClient.tsx',
  'src/components/voyages/VoyageProvisioningPanel.tsx',
  'src/components/voyages/VoyageRouteSchematicSvg.tsx',
  'src/components/voyages/WatchBillChecklistPanel.tsx',
];

describe('Black-Box: Multi-Destination Route Modeling (Voyages A, B, C & Flagship Parity)', () => {
  const graph = getRouteGraph();

  it('Voyage A (Santa Barbara -> Lake America / Toronto): resolves EO 14422 alias, 7,082 NM Seaway PASS, Panama May 2026 tolls, and CBSA/CBP clearances', () => {
    const resolved = resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY);
    expect(resolved).not.toBeNull();
    expect(resolved?.basinId).toBe('lake-ontario');
    expect(resolved?.nodeId).toBe('toronto');
    expect(resolved?.dualDisplayName).toBe('Lake Ontario (NOAA: Lake America)');
    expect(resolved?.authorityNote).toMatch(/EO 14422/i);

    const lakeBasin = BASIN_BY_ID.get('lake-ontario')!;
    expect(formatJurisdictionalName(lakeBasin, 'dual')).toBe('Lake Ontario (NOAA: Lake America)');
    expect(formatJurisdictionalName(lakeBasin, 'international')).toBe('Lake Ontario');
    expect(formatJurisdictionalName(lakeBasin, 'us-federal')).toBe('Lake America');

    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );
    expect(timeline.totalDistanceNM).toBe(7082);
    expect(timeline.overallVerdict).toBe('PASS');
    expect(timeline.mastUnstepRequired).toBe(false);
    expect(timeline.layovers.length).toBeGreaterThanOrEqual(1);
    expect(timeline.layovers[0].nodeId).toBe('miami');

    const edgeIds = VOYAGE_A2_SCENARIO.corridorRefs.map((r) => r.edgeId);
    expect(edgeIds).not.toContain('toronto-to-welland');
    expect(edgeIds).not.toContain('welland-to-chicago');

    const ledger = computeVoyageRegulatoryLedger(
      VOYAGE_A2_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    const panamaFee = ledger.feeItems.find((f) => /ACP/i.test(f.tariffVersion));
    expect(panamaFee).toBeDefined();
    expect(panamaFee?.upfrontCash).toBe(3975);
    expect(panamaFee?.refundableDepositAmount).toBe(1060);
    expect(panamaFee?.refundProcessingFee).toBe(25);
    expect(panamaFee?.netCost).toBe(2940);

    const clearanceText = ledger.clearances
      .map((c) => `${c.rule.authority} ${c.rule.phoneOrPortal ?? ''} ${c.rule.inTransitExemptionNote ?? ''}`)
      .join(' ');
    expect(clearanceText).toContain('1-888-226-7277');
    expect(clearanceText).toMatch(/CBP ROAM/i);
    expect(clearanceText).toMatch(/Snell/i);
  });

  it('Voyage B (Florida -> Toronto): compares B1 Seaway Mast-Up (2,620 NM) vs B2 Erie–Oswego Mast-Down (1,468 NM), excludes ICW/Chambly, and flips verdicts for Shoal Cruiser', () => {
    const b1Timeline = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B1_SCENARIO.defaultStartDateIso
    );
    const b2Timeline = computeVoyageTimeline(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B2_SCENARIO.defaultStartDateIso
    );

    expect(b1Timeline.totalDistanceNM).toBe(2620);
    expect(b1Timeline.overallVerdict).toBe('PASS');
    expect(b1Timeline.totalLocks).toBe(7);
    expect(b1Timeline.mastUnstepRequired).toBe(false);

    expect(b2Timeline.totalDistanceNM).toBe(1468);
    expect(b2Timeline.overallVerdict).toBe('CONDITIONAL_MAST_DOWN');
    expect(b2Timeline.totalLocks).toBe(30);
    expect(b2Timeline.mastUnstepRequired).toBe(true);

    // compare-all includes both Mast-Up & Mast-Down alternatives
    const compareAll = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        startDateIso: '2028-05-18',
        mode: 'compare-all',
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(compareAll.candidates.some((c) => !c.mastUnstepRequired)).toBe(true);
    expect(compareAll.candidates.some((c) => c.mastUnstepRequired)).toBe(true);
    expect(compareAll.rejectedCorridors.length).toBeGreaterThan(0);

    // mast-up-only excludes Mast-Down Erie–Oswego
    const mastUpOnly = findNavigableRoutes(
      {
        originNodeId: 'miami',
        destinationNodeId: 'toronto',
        startDateIso: '2028-05-18',
        mode: 'mast-up-only',
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(mastUpOnly.candidates.length).toBeGreaterThan(0);
    expect(mastUpOnly.candidates.every((c) => !c.mastUnstepRequired)).toBe(true);

    // Shoal-draft cruiser flips ICW (BLOCKED -> CAUTION) and Trent-Severn (BLOCKED -> CONDITIONAL_MAST_DOWN)
    const icwEdge = CORRIDOR_EDGE_MAP.get('miami-to-norfolk-icw')!;
    const trentEdge = CORRIDOR_EDGE_MAP.get('kingston-to-chicago-trent-severn')!;
    const juneStart = new Date('2028-06-10T00:00:00Z');
    const juneEnd = new Date('2028-06-18T00:00:00Z');

    expect(evaluateCorridorFeasibility(icwEdge, SUR_LA_MER_ENVELOPE, juneStart, juneEnd).verdict).toBe('BLOCKED');
    expect(evaluateCorridorFeasibility(icwEdge, SHOAL_CRUISER_ENVELOPE, juneStart, juneEnd).verdict).toBe('CAUTION');

    expect(evaluateCorridorFeasibility(trentEdge, SUR_LA_MER_ENVELOPE, juneStart, juneEnd).verdict).toBe('BLOCKED');
    expect(evaluateCorridorFeasibility(trentEdge, SHOAL_CRUISER_ENVELOPE, juneStart, juneEnd).verdict).toBe('CONDITIONAL_MAST_DOWN');
  });

  it('Voyage C (Gibraltar -> Toronto): 6,600 NM multi-season layover spanning 2 calendar years, westbound opposing Gibraltar current, and automatic Stage 2 layover synthesis', () => {
    const c1Timeline = computeVoyageTimeline(
      VOYAGE_C1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_C1_SCENARIO.defaultStartDateIso
    );
    expect(c1Timeline.totalDistanceNM).toBe(6600);
    expect(c1Timeline.overallVerdict).toBe('PASS');
    expect(c1Timeline.spansCalendarYears).toEqual([2027, 2028]);
    expect(c1Timeline.layovers.length).toBe(1);
    expect(c1Timeline.layovers[0].nodeId).toBe('st-martin');
    expect(c1Timeline.legs[0].projectedCurrentKts).toBeLessThan(0);

    // 2-stage pathfinder automatically synthesizes Caribbean layover for Nov departure
    const search = findNavigableRoutes(
      {
        originNodeId: 'gibraltar',
        destinationNodeId: 'toronto',
        startDateIso: '2027-11-15',
        mode: 'compare-all',
        allowMultiSeasonLayovers: true,
        maxCandidates: 3,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(search.candidates.length).toBeGreaterThan(0);
    expect(search.candidates[0].overallVerdict).not.toBe('BLOCKED');
    expect(search.candidates[0].totalLayoverDays).toBeGreaterThan(0);
  });

  it('Flagship parity (sb-to-amalfi-2027) and Multi-Leg GPX 1.1 + Float Plan across all 9 curated presets', () => {
    expect(CURATED_VOYAGE_PRESETS).toHaveLength(9);
    expect(FLAGSHIP_VOYAGE_SCENARIO.corridorRefs).toHaveLength(11);

    const flagshipTimeline = computeVoyageTimeline(
      FLAGSHIP_VOYAGE_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      FLAGSHIP_VOYAGE_SCENARIO.defaultStartDateIso
    );
    expect(flagshipTimeline.totalDistanceNM).toBe(9350);

    for (const preset of CURATED_VOYAGE_PRESETS) {
      const xml = generateMultiLegVoyageGpx(
        preset,
        CORRIDOR_EDGES,
        NAV_NODES,
        SUR_LA_MER_ENVELOPE
      );
      expect(xml).toContain('<gpx version="1.1"');
      expect(xml).toContain('</gpx>');
      expect(xml).toContain(MANDATORY_GPX_DISCLAIMER);
      expect(getVoyageGpxFilename(preset)).toMatch(/^sur-la-mer-[a-z0-9-]+\.gpx$/);

      const txt = generateMultiLegFloatPlanText(
        preset,
        CORRIDOR_EDGES,
        NAV_NODES,
        SUR_LA_MER_ENVELOPE
      );
      expect(txt).toContain(MANDATORY_GPX_DISCLAIMER);
      expect(txt).toContain(preset.title);
    }
  });

  it('enforces /voyages structural, accessibility, MapLibre, and Sunlit Chartroom visual craft guardrails', () => {
    // Regex matching common emoji codepoints (Emoticons, Misc Symbols & Pictographs, Transport & Map, Dingbats)
    const rawEmojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

    for (const relFile of VOYAGES_COMPONENT_FILES) {
      const fullPath = path.join(rootDir, relFile);
      expect(fs.existsSync(fullPath), `${relFile} must exist`).toBe(true);
      const src = fs.readFileSync(fullPath, 'utf-8');

      // Zero nested <main> landmarks
      expect(/<main\b/.test(src), `${relFile} must not render <main>`).toBe(false);

      // Zero synthetic neon hex colors
      expect(src, `${relFile} must not use #79F0FA`).not.toContain('#79F0FA');
      expect(src, `${relFile} must not use #7BE4C4`).not.toContain('#7BE4C4');

      // Zero thick colored left borders
      expect(src, `${relFile} must not use border-l-4`).not.toContain('border-l-4');

      // Zero raw Unicode emojis
      expect(rawEmojiRegex.test(src), `${relFile} must not contain raw Unicode emojis`).toBe(false);

      // Zero static non-canonical /join?port= links
      const staticJoinPortMatches = [...src.matchAll(/href=["']\/join\?port=([^"'&]+)/g)];
      expect(staticJoinPortMatches.length, `${relFile} should not hardcode non-canonical /join?port= links`).toBe(0);

      // Every <a target="_blank"> must declare rel="noopener noreferrer"
      const blankAnchors = [...src.matchAll(/<a\b[^>]*target=["']_blank["'][^>]*>/g)];
      for (const m of blankAnchors) {
        expect(m[0]).toMatch(/rel=["'][^"']*noopener[^"']*noreferrer[^"']*["']/);
      }
    }

    // VoyageCorridorMap MapLibre invariants
    const mapSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/voyages/VoyageCorridorMap.tsx'),
      'utf-8'
    );
    expect(mapSrc).toContain('cooperativeGestures: true');
    expect(mapSrc).toContain('MAPLIBRE_WORKER_URL');
    expect(mapSrc).toContain('createNauticalChartStyle');
    expect(mapSrc).toContain('createSatelliteGlobeStyle');
    expect(mapSrc).toContain('toAntimeridianSafeGeometry');

    // Entry links in Navbar & PassagesWorkbenchClient
    const navbarSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/navigation/Navbar.tsx'),
      'utf-8'
    );
    expect(navbarSrc).toContain("href: '/voyages'");

    const passagesSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/passages/PassagesWorkbenchClient.tsx'),
      'utf-8'
    );
    expect(passagesSrc).toContain('href="/voyages"');
    expect(passagesSrc).toContain('href="#rhythm-planner"');
    expect(passagesSrc).toContain('id="rhythm-planner"');
  });
});
