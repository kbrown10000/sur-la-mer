import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  classifyScenarioRegion,
  VOYAGE_REGION_FILTERS,
} from '@/components/voyages/AlternateRouteBallot';
import CorridorPlaybookPanel from '@/components/voyages/CorridorPlaybookPanel';
import { groupNavNodesByRegion } from '@/components/voyages/OriginDestSearchBar';
import { CORRIDOR_TACTICAL_BRIEFINGS } from '@/data/network/corridor-briefings';
import {
  CORRIDOR_PLAYBOOKS,
  type CorridorPlaybook,
} from '@/data/network/corridor-playbooks';
import { CORRIDOR_EDGES, getRouteGraph } from '@/data/network/corridors';
import { FLAGSHIP_CORRIDOR_EDGES } from '@/data/network/flagship-adapter';
import { NAV_NODES } from '@/data/network/nodes';
import { NETWORK_PORT_DOSSIERS } from '@/data/network/port-dossiers';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import { CANONICAL_PORTS } from '@/data/ports';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  getBasinHazardHeat,
  getBasinWindVector,
  getHazardStatusLabel,
  MULTI_BASIN_CURRENTS,
  MULTI_BASIN_HAZARD_ZONES,
} from '@/lib/climatology-field';
import { findNavigableRoutes } from '@/lib/corridor-router';
import {
  computeAntimeridianSafeBounds,
  normalizeLon180,
  unwrapLonForBounds,
} from '@/lib/geo-antimeridian';
import {
  buildCurrentsGeoJSON,
  buildStormZonesGeoJSON,
  computeAntimeridianSafeBounds as reexportedComputeBounds,
} from '@/lib/globe-geojson';
import {
  computeVoyageRegulatoryLedger,
  EU_SCHENGEN_COUNTRIES,
} from '@/lib/regulatory-ledger';
import {
  buildWindVectorGridGeoJSON,
  stripEmojiPrefix,
} from '@/lib/voyage-chart-overlays';
import type {
  CorridorEdge,
  NavNode,
  RouteGraph,
  VoyageScenario,
} from '@/types/routing';
import type { ClimatologyBasinId } from '@/types/voyage';

const RAW_EMOJI_REGEX =
  /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

function makeNode(
  id: string,
  name: string,
  lat: number,
  lon: number,
  customsZone: string,
  isWinterLayoverHub = false
): NavNode {
  return {
    id,
    name,
    shortName: name,
    kind: 'port',
    country: name,
    customsZone,
    basinId: 'north-atlantic',
    basin: 'north_atlantic',
    waterType: 'ocean',
    lat,
    lon,
    isWinterLayoverHub,
    weatherTarget: { lat, lon, label: name, isInland: false },
  };
}

function makeEdge(
  id: string,
  fromNodeId: string,
  toNodeId: string,
  distanceNM: number,
  waypoints: [number, number][],
  overrides?: Partial<CorridorEdge>
): CorridorEdge {
  return {
    id,
    name: id,
    fromNodeId,
    toNodeId,
    reversible: true,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints,
    distanceNM,
    constraints: {
      seasonalGates: [],
      hazardTags: [],
    },
    monthly: [],
    fees: [],
    ...overrides,
  };
}

describe('Phase 4A: Global Engine, Antimeridian Bounds, Climatology, Sovereign Ledger & UI Scaling', () => {
  describe('1. Antimeridian Bounds & Wind Vector Grid Framing', () => {
    it('frames Santa Barbara -> Honolulu -> Tahiti -> Fiji cleanly across the antimeridian (~63° Pacific span)', () => {
      const pacificCoords: [number, number][] = [
        [-119.7, 34.4], // Santa Barbara
        [-157.8, 21.3], // Honolulu
        [-149.57, -17.53], // Tahiti
        [177.38, -17.77], // Port Denarau, Fiji
      ];
      const bounds = computeAntimeridianSafeBounds(pacificCoords);

      expect(reexportedComputeBounds).toBe(computeAntimeridianSafeBounds);
      expect(bounds.crossesAntimeridian).toBe(true);
      expect(bounds.sw[0]).toBeCloseTo(177.38, 2);
      expect(bounds.ne[0]).toBeCloseTo(240.3, 2);
      expect(bounds.sw[0]).toBeLessThan(bounds.ne[0]);
      expect(bounds.lonMax - bounds.lonMin).toBeCloseTo(62.92, 1);
      expect(bounds.sw[1]).toBeCloseTo(-17.77, 2);
      expect(bounds.ne[1]).toBeCloseTo(34.4, 2);

      // Unwrapping western longitudes for SVG projection keeps tracks continuous inside [lonMin, lonMax]
      const sbUnwrapped = unwrapLonForBounds(-119.7, bounds);
      const fijiUnwrapped = unwrapLonForBounds(177.38, bounds);
      expect(sbUnwrapped).toBeCloseTo(240.3, 2);
      expect(fijiUnwrapped).toBeCloseTo(177.38, 2);
      expect(normalizeLon180((bounds.lonMin + bounds.lonMax) / 2)).toBeCloseTo(-151.16, 1);
    });

    it('guards equal-span [-90, +90] routes and Western-Hemisphere / Atlantic routes against IEEE-754 false antimeridian flips', () => {
      const equalSpan = computeAntimeridianSafeBounds([
        [-90, 20],
        [90, 20],
      ]);
      expect(equalSpan.crossesAntimeridian).toBe(false);
      expect(equalSpan.sw).toEqual([-90, 20]);
      expect(equalSpan.ne).toEqual([90, 20]);

      // Western Hemisphere routes (Gibraltar -> Toronto, Maine -> Greenland, Caribbean)
      const gibToToronto = computeAntimeridianSafeBounds([
        [-5.35, 36.14],
        [-28.62, 38.53],
        [-63.57, 44.65],
        [-79.39, 43.64],
      ]);
      expect(gibToToronto.crossesAntimeridian).toBe(false);
      expect(gibToToronto.sw[0]).toBeCloseTo(-79.39, 2);
      expect(gibToToronto.ne[0]).toBeCloseTo(-5.35, 2);

      const maineToGreenland = computeAntimeridianSafeBounds([
        [-70.25, 43.66],
        [-52.71, 47.56],
        [-46.03, 60.72],
        [-51.72, 64.18],
      ]);
      expect(maineToGreenland.crossesAntimeridian).toBe(false);

      // Standard Atlantic crossing (Santa Barbara -> Amalfi)
      const flagship = computeAntimeridianSafeBounds([
        [-119.69, 34.4],
        [-79.5, 8.95],
        [-28.62, 38.53],
        [14.6, 40.63],
      ]);
      expect(flagship.crossesAntimeridian).toBe(false);
      expect(flagship.sw[0]).toBeCloseTo(-119.69, 2);
      expect(flagship.ne[0]).toBeCloseTo(14.6, 2);
    });

    it('handles empty, non-finite, and out-of-range coordinates safely without throwing', () => {
      const empty = computeAntimeridianSafeBounds([]);
      expect(empty.crossesAntimeridian).toBe(false);
      expect(Number.isFinite(empty.lonMin)).toBe(true);
      expect(Number.isFinite(empty.lonMax)).toBe(true);

      const invalid = computeAntimeridianSafeBounds([
        [Number.NaN, 20],
        [Infinity, -10],
        [200, 10],
        [-120, 95],
      ]);
      expect(invalid.crossesAntimeridian).toBe(false);
      expect(Number.isFinite(invalid.sw[0])).toBe(true);
      expect(Number.isFinite(invalid.ne[1])).toBe(true);
    });

    it('builds valid wrapped wind vector grids across unwrapped and inverted antimeridian bounds', () => {
      const unwrappedBounds = {
        lonMin: 168,
        lonMax: 244,
        latMin: -22,
        latMax: 34,
      };
      const unwrappedGrid = buildWindVectorGridGeoJSON(unwrappedBounds, 7, 7);
      const shafts = unwrappedGrid.features.filter((f) => f.properties.kind === 'shaft');
      expect(shafts.length).toBeGreaterThanOrEqual(20);

      // Should sample BOTH western hemisphere (lon < -120) AND eastern hemisphere near Fiji (lon > 170)
      const hasWestPacSample = shafts.some(
        (f) => f.geometry.coordinates[0][0] < -120
      );
      const hasFijiSideSample = shafts.some(
        (f) => f.geometry.coordinates[0][0] > 170
      );
      expect(hasWestPacSample).toBe(true);
      expect(hasFijiSideSample).toBe(true);

      for (const feat of unwrappedGrid.features) {
        for (const [lon, lat] of feat.geometry.coordinates) {
          expect(Number.isFinite(lon)).toBe(true);
          expect(Number.isFinite(lat)).toBe(true);
          expect(lon).toBeGreaterThanOrEqual(-180);
          expect(lon).toBeLessThanOrEqual(180);
          expect(lat).toBeGreaterThanOrEqual(-90);
          expect(lat).toBeLessThanOrEqual(90);
        }
      }

      // Also handles inverted bounds (lonMin: 170, lonMax: -115)
      const invertedGrid = buildWindVectorGridGeoJSON(
        { lonMin: 170, lonMax: -115, latMin: -22, latMax: 24 },
        7,
        6
      );
      expect(invertedGrid.features.length).toBeGreaterThan(20);
      for (const feat of invertedGrid.features) {
        for (const [lon, lat] of feat.geometry.coordinates) {
          expect(lon).toBeGreaterThanOrEqual(-180);
          expect(lon).toBeLessThanOrEqual(180);
          expect(lat).toBeGreaterThanOrEqual(-90);
          expect(lat).toBeLessThanOrEqual(90);
        }
      }
    });
  });

  describe('2. Global 16+ Basin Climatology, Hazard Labels & Currents', () => {
    it('routes Fiji, Honolulu (including unwrapped 202.2°), Amalfi, Athens, Split, Bergen, Grand Banks, Nuuk, and Ushuaia to their exact wind regimes', () => {
      // Honolulu (-157.8°W, 21.3°N) and unwrapped 202.2° -> identical Central Pacific NE trades (-uEast, -vNorth)
      const hnlStd = getBasinWindVector(-157.8, 21.3, 7);
      const hnlUnwrapped = getBasinWindVector(202.2, 21.3, 7);
      expect(hnlUnwrapped.uEast).toBeCloseTo(hnlStd.uEast, 6);
      expect(hnlUnwrapped.vNorth).toBeCloseTo(hnlStd.vNorth, 6);
      expect(hnlStd.uEast).toBeLessThan(0);
      expect(hnlStd.vNorth).toBeLessThan(0);

      // Santa Barbara (-119.7°W, 34.4°N) remains in Eastern Pacific NW trades (+uEast, -vNorth)
      const sb = getBasinWindVector(-119.7, 34.4, 7);
      expect(sb.uEast).toBeGreaterThan(0);
      expect(sb.vNorth).toBeLessThan(0);

      // Fiji (+177.38°E, -17.77°S) and Tahiti (-149.57°W, -17.53°S) -> South Pacific SE trades (-uEast, +vNorth), NEVER Med Mistral
      const fijiJul = getBasinWindVector(177.38, -17.77, 7);
      const fijiFeb = getBasinWindVector(177.38, -17.77, 2);
      const tahitiJul = getBasinWindVector(-149.57, -17.53, 7);
      expect(fijiJul.uEast).toBeLessThan(0);
      expect(fijiJul.vNorth).toBeGreaterThan(0);
      expect(Math.hypot(fijiJul.uEast, fijiJul.vNorth)).toBeGreaterThan(
        Math.hypot(fijiFeb.uEast, fijiFeb.vNorth)
      );
      expect(tahitiJul).toEqual(fijiJul);

      // Amalfi (14.6029°E, 40.6333°N) remains strictly in Western Med (+uEast, -vNorth)
      const amalfiJul = getBasinWindVector(14.6029, 40.6333, 7);
      expect(amalfiJul.uEast).toBeGreaterThan(0);
      expect(amalfiJul.vNorth).toBeLessThan(0);

      // Athens (23.73°E, 37.98°N) in Jul -> Eastern Med Aegean Meltemi (-uEast, strong -vNorth)
      const athensJul = getBasinWindVector(23.73, 37.98, 7.5);
      expect(athensJul.uEast).toBeLessThan(0);
      expect(athensJul.vNorth).toBeLessThan(-0.6);

      // Split (16.44°E, 43.51°N) in Jan -> Adriatic Bora NE blowing SW (-uEast, -vNorth)
      const splitJan = getBasinWindVector(16.44, 43.51, 1.5);
      expect(splitJan.uEast).toBeLessThan(-0.4);
      expect(splitJan.vNorth).toBeLessThan(-0.3);

      // Bergen (5.32°E, 60.39°N) -> North Sea / Baltic (+uEast, +vNorth), stronger in Jan than Jul
      const bergenJan = getBasinWindVector(5.32, 60.39, 1.5);
      const bergenJul = getBasinWindVector(5.32, 60.39, 7);
      expect(bergenJan.uEast).toBeGreaterThan(0.6);
      expect(bergenJan.vNorth).toBeGreaterThan(0);
      expect(bergenJan.uEast).toBeGreaterThan(bergenJul.uEast);

      // Grand Banks (-50°W, 47°N) stays strictly in North Atlantic / Grand Banks
      const grandBanksJan = getBasinWindVector(-50, 47, 1.5);
      expect(grandBanksJan.uEast).toBeGreaterThan(0.65);
      expect(grandBanksJan.vNorth).toBeLessThan(0);

      // Nuuk (-51.72°W, 64.18°N) -> Subarctic Greenland winter NE polar-easterly (NOT Azores High)
      const nuukJan = getBasinWindVector(-51.72, 64.18, 1.5);
      expect(nuukJan.uEast).toBeLessThan(0);
      expect(nuukJan.vNorth).toBeLessThan(0);

      // Ushuaia (-68.3°W, -54.8°S) -> Patagonia Roaring Forties/Furious Fifties strong WNW (+uEast, -vNorth)
      const ushuaiaJul = getBasinWindVector(-68.3, -54.8, 7);
      expect(ushuaiaJul.uEast).toBeGreaterThan(0.75);
      expect(ushuaiaJul.vNorth).toBeLessThan(-0.2);
    });

    it('computes bounded [0, 1] seasonal hazard heat and emoji-free labels across all global basins', () => {
      const allBasins: ClimatologyBasinId[] = [
        'east_pacific',
        'atlantic',
        'gulf_of_mexico',
        'caribbean',
        'north_atlantic',
        'st_lawrence_estuary',
        'st_lawrence_seaway',
        'us_east_coast',
        'great_lakes',
        'mediterranean',
        'central_pacific',
        'south_pacific',
        'eastern_mediterranean',
        'eastern_med',
        'adriatic',
        'subarctic_atlantic',
        'patagonia_high_lat',
        'north_sea_baltic',
      ];

      for (const basin of allBasins) {
        for (let m = 1; m <= 12; m += 1) {
          const heat = getBasinHazardHeat(m, basin);
          expect(heat).toBeGreaterThanOrEqual(0);
          expect(heat).toBeLessThanOrEqual(1);
          const status = getHazardStatusLabel(basin, heat, m);
          expect(RAW_EMOJI_REGEX.test(status.statusLabel)).toBe(false);
          expect(status.statusLabel.length).toBeGreaterThan(0);
        }
      }

      // Specific seasonal signatures
      expect(getBasinHazardHeat(2, 'south_pacific')).toBeGreaterThan(0.7);
      expect(getBasinHazardHeat(7, 'south_pacific')).toBeLessThan(0.15);
      expect(
        getHazardStatusLabel('south_pacific', getBasinHazardHeat(2, 'south_pacific')).statusLabel
      ).toBe('South Pacific Cyclone Belt');

      expect(getBasinHazardHeat(7.5, 'eastern_med')).toBeGreaterThan(0.65);
      expect(
        getHazardStatusLabel('eastern_med', getBasinHazardHeat(7.5, 'eastern_med')).statusLabel
      ).toBe('Aegean Meltemi Gales');

      expect(getBasinHazardHeat(1, 'adriatic')).toBeGreaterThan(0.65);
      expect(
        getHazardStatusLabel('adriatic', getBasinHazardHeat(1, 'adriatic')).statusLabel
      ).toBe('Adriatic Bora Gales');

      expect(getBasinHazardHeat(2, 'subarctic_atlantic')).toBeGreaterThan(0.85);
      expect(getBasinHazardHeat(8, 'subarctic_atlantic')).toBeLessThan(0.2);
      expect(
        getHazardStatusLabel('subarctic_atlantic', getBasinHazardHeat(2, 'subarctic_atlantic')).statusLabel
      ).toBe('Storisen Pack Ice & Icebergs');

      expect(getBasinHazardHeat(1, 'north_sea_baltic')).toBeGreaterThan(0.7);
      expect(getBasinHazardHeat(7, 'north_sea_baltic')).toBeLessThan(0.2);
      expect(getBasinHazardHeat(7, 'patagonia_high_lat')).toBeGreaterThan(0.7);
    });

    it('keeps new global currents & hazard zones emoji-free, splits dateline currents cleanly, and preserves 2-feature flagship default', () => {
      expect(buildStormZonesGeoJSON(9).features).toHaveLength(2);

      // Verify zero raw Unicode emojis on all new global hazard zones and currents
      const newZoneBasins = new Set([
        'south_pacific',
        'central_pacific',
        'eastern_mediterranean',
        'adriatic',
        'subarctic_atlantic',
        'patagonia_high_lat',
        'north_sea_baltic',
      ]);
      const globalZones = MULTI_BASIN_HAZARD_ZONES.filter((z) =>
        newZoneBasins.has(z.basin)
      );
      expect(globalZones.length).toBe(7);
      for (const z of globalZones) {
        expect(RAW_EMOJI_REGEX.test(z.name)).toBe(false);
        expect(RAW_EMOJI_REGEX.test(z.label)).toBe(false);
        expect(Math.abs(z.lon) + z.radiusLon).toBeLessThanOrEqual(180);
      }

      for (const curr of MULTI_BASIN_CURRENTS) {
        expect(RAW_EMOJI_REGEX.test(curr.name)).toBe(false);
      }

      const currentsGeo = buildCurrentsGeoJSON(MULTI_BASIN_CURRENTS);
      const southEq = currentsGeo.features.find((f) =>
        /South Equatorial Pacific/i.test(f.properties.name)
      );
      expect(southEq).toBeDefined();
      expect(southEq?.geometry.type).toBe('MultiLineString');
    });
  });

  describe('3. Global Sovereign & Schengen Regulatory Ledger', () => {
    it('includes all expanded Schengen states and emits accurate sovereign, Schengen, and Norway non-EU customs rules', () => {
      for (const code of ['ES', 'PT', 'FR', 'IT', 'GR', 'HR', 'NO', 'SE', 'DK', 'FI', 'DE', 'NL']) {
        expect(EU_SCHENGEN_COUNTRIES.has(code), `Missing Schengen code ${code}`).toBe(true);
      }

      const runSingleHop = (fromZone: string, toZone: string) => {
        const nodes = new Map<string, NavNode>([
          ['from', makeNode('from', 'Origin', 20, -40, fromZone)],
          ['to', makeNode('to', 'Dest', 22, -38, toZone)],
        ]);
        const edges = new Map<string, CorridorEdge>([
          [
            'hop',
            makeEdge('hop', 'from', 'to', 250, [
              [-40, 20],
              [-38, 22],
            ]),
          ],
        ]);
        const scenario: VoyageScenario = {
          id: `test-${fromZone}-${toZone}`,
          slug: `test-${fromZone}-${toZone}`,
          title: `${fromZone} -> ${toZone}`,
          tagline: 'test',
          vesselProfileId: SUR_LA_MER_ENVELOPE.id,
          originNodeId: 'from',
          destinationNodeId: 'to',
          defaultStartDateIso: '2028-06-01',
          corridorRefs: [{ edgeId: 'hop', direction: 'forward' }],
          layovers: [],
          bounds: { lonMin: -45, lonMax: -35, latMin: 15, latMax: 25 },
        };
        return computeVoyageRegulatoryLedger(
          scenario,
          nodes,
          edges,
          SUR_LA_MER_ENVELOPE
        );
      };

      expect(runSingleHop('US', 'PF').clearances[0]?.rule.id).toBe('french-polynesia-douanes');
      expect(runSingleHop('PF', 'FJ').clearances[0]?.rule.id).toBe('fiji-frcs-biosecurity');
      expect(runSingleHop('PF', 'TO').clearances[0]?.rule.id).toBe('tonga-customs-quarantine');
      expect(runSingleHop('PA', 'EC').clearances[0]?.rule.id).toBe('ecuador-galapagos-autographo');
      expect(runSingleHop('EC', 'CL').clearances[0]?.rule.id).toBe('chile-directemar-zarpe');
      expect(runSingleHop('FR', 'GB').clearances[0]?.rule.id).toBe('uk-border-force-spcr');
      expect(runSingleHop('CA', 'GL').clearances[0]?.rule.id).toBe('greenland-arctic-command');
      expect(runSingleHop('US', 'VG').clearances[0]?.rule.id).toBe('bvi-sailclear');
      expect(runSingleHop('LC', 'VC').clearances[0]?.rule.id).toBe('svg-sailclear');
      expect(runSingleHop('VC', 'GD').clearances[0]?.rule.id).toBe('grenada-sailclear');
      expect(runSingleHop('GD', 'CW').clearances[0]?.rule.id).toBe('curacao-port-clearance');

      // Non-Schengen -> GR / HR / NO emit Schengen entry rules with national requirements
      const ukToGr = runSingleHop('GB', 'GR');
      expect(ukToGr.clearances[0]?.rule.id).toBe('schengen-entry-gr');
      expect(ukToGr.clearances[0]?.rule.procedure).toMatch(/TEPAI/i);

      const ukToHr = runSingleHop('GB', 'HR');
      expect(ukToHr.clearances[0]?.rule.id).toBe('schengen-entry-hr');
      expect(ukToHr.clearances[0]?.rule.procedure).toMatch(/eNautika/i);

      const ukToNo = runSingleHop('GB', 'NO');
      expect(ukToNo.clearances[0]?.rule.id).toBe('schengen-entry-no');
      expect(ukToNo.clearances[0]?.rule.procedure).toMatch(/Tolletaten/i);

      // Intra-Schengen EU -> Norway still requires non-EU Tolletaten customs clearance
      const dkToNo = runSingleHop('DK', 'NO');
      expect(dkToNo.clearances[0]?.rule.id).toBe('norway-tolletaten-customs');
      expect(dkToNo.clearances[0]?.rule.procedure).toMatch(/outside the EU Customs Union/i);

      // Intra-Schengen EU -> EU (IT -> GR) does NOT emit duplicate Schengen entry
      expect(runSingleHop('IT', 'GR').clearances).toHaveLength(0);
    });
  });

  describe('4. Pathfinder Layover-Laundering Guard & Antimeridian Bounds in Router', () => {
    it('prevents a blocked-gate detour from laundering its block into a synthesized layover to outrank a direct open route', () => {
      const cautionGate = {
        gateType: 'sea-ice-icebergs' as const,
        label: 'May Residual Fog/Ice',
        windows: [
          {
            startMmDd: '05-15',
            endMmDd: '06-10',
            severity: 'CAUTION' as const,
            note: 'Spring fog/ice shoulder',
          },
        ],
        authority: 'CCG',
        lastVerifiedYear: 2026,
      };

      const blockedDetourGate = {
        gateType: 'sea-ice-icebergs' as const,
        label: 'Northern Detour Pack Ice',
        windows: [
          {
            startMmDd: '12-01',
            endMmDd: '06-12',
            severity: 'BLOCKED' as const,
            note: 'Pack ice closed until mid-June',
          },
        ],
        authority: 'CCG',
        lastVerifiedYear: 2026,
      };

      const graph: RouteGraph = {
        nodes: new Map<string, NavNode>([
          ['miami', makeNode('miami', 'Miami', 25.77, -80.19, 'US', true)],
          ['halifax', makeNode('halifax', 'Halifax', 44.65, -63.57, 'CA', false)],
          ['nfld', makeNode('nfld', 'Newfoundland', 47.56, -52.71, 'CA', false)],
          ['toronto', makeNode('toronto', 'Toronto', 43.64, -79.39, 'CA', false)],
        ]),
        edges: new Map<string, CorridorEdge>([
          // Direct open route (2,620 NM): CAUTION in May, zero blocks, zero layovers
          [
            'miami-halifax-direct',
            makeEdge(
              'miami-halifax-direct',
              'miami',
              'halifax',
              1360,
              [
                [-80.19, 25.77],
                [-63.57, 44.65],
              ],
              { constraints: { seasonalGates: [cautionGate], hazardTags: [] } }
            ),
          ],
          [
            'halifax-toronto-seaway',
            makeEdge('halifax-toronto-seaway', 'halifax', 'toronto', 1260, [
              [-63.57, 44.65],
              [-79.39, 43.64],
            ]),
          ],
          // Longer detour (3,200 NM) hitting a BLOCKED gate in May -> Stage 2 synthesizes layover in Miami -> washes to PASS!
          [
            'miami-nfld-detour',
            makeEdge(
              'miami-nfld-detour',
              'miami',
              'nfld',
              1700,
              [
                [-80.19, 25.77],
                [-52.71, 47.56],
              ],
              {
                constraints: {
                  seasonalGates: [blockedDetourGate],
                  hazardTags: ['sea-ice'],
                },
              }
            ),
          ],
          [
            'nfld-toronto-detour',
            makeEdge('nfld-toronto-detour', 'nfld', 'toronto', 1500, [
              [-52.71, 47.56],
              [-79.39, 43.64],
            ]),
          ],
        ]),
      };

      for (const mode of ['compare-all', 'mast-up-only', 'lowest-risk'] as const) {
        const res = findNavigableRoutes(
          {
            originNodeId: 'miami',
            destinationNodeId: 'toronto',
            startDateIso: '2028-05-15',
            mode,
            allowMultiSeasonLayovers: true,
            maxCandidates: 3,
          },
          graph,
          SUR_LA_MER_ENVELOPE
        );

        expect(res.candidates.length).toBeGreaterThanOrEqual(2);
        // Direct zero-layover route MUST rank #1 — laundered detour MUST NOT outrank it
        expect(res.candidates[0].totalDistanceNM).toBe(2620);
        expect(res.candidates[0].timeline.layovers).toHaveLength(0);

        const laundered = res.candidates.find((c) => c.totalDistanceNM === 3200);
        expect(laundered).toBeDefined();
        expect(laundered?.timeline.layovers.length).toBeGreaterThan(0);
      }
    });

    it('computes unwrapped antimeridian bounds and global label hints in findNavigableRoutes for Pacific dateline crossings', () => {
      const pacificGraph: RouteGraph = {
        nodes: new Map<string, NavNode>([
          ['santa-barbara', makeNode('santa-barbara', 'Santa Barbara', 34.4, -119.7, 'US')],
          ['tahiti', makeNode('tahiti', 'Tahiti', -17.53, -149.57, 'PF')],
          ['denarau-fiji', makeNode('denarau-fiji', 'Fiji', -17.77, 177.38, 'FJ')],
        ]),
        edges: new Map<string, CorridorEdge>([
          [
            'sb-to-tahiti',
            makeEdge('sb-to-tahiti', 'santa-barbara', 'tahiti', 3600, [
              [-119.7, 34.4],
              [-149.57, -17.53],
            ]),
          ],
          [
            'tahiti-to-fiji',
            makeEdge('tahiti-to-fiji', 'tahiti', 'denarau-fiji', 1900, [
              [-149.57, -17.53],
              [177.38, -17.77],
            ]),
          ],
        ]),
      };

      const res = findNavigableRoutes(
        {
          originNodeId: 'santa-barbara',
          destinationNodeId: 'denarau-fiji',
          startDateIso: '2028-05-01',
          mode: 'compare-all',
          maxCandidates: 2,
        },
        pacificGraph,
        SUR_LA_MER_ENVELOPE
      );

      expect(res.candidates).toHaveLength(1);
      const cand = res.candidates[0];
      expect(cand.scenario.bounds.lonMin).toBeGreaterThan(165);
      expect(cand.scenario.bounds.lonMax).toBeGreaterThan(235);
      expect(cand.label).toContain('Tahiti');
    });
  });

  describe('5. Dynamic UI Scaling Helpers, Guardrails & Phase 4A Zero-Count-Change Invariants', () => {
    it('classifies presets into cruising regions and groups all 34 NavNodes without dropping any node', () => {
      expect(VOYAGE_REGION_FILTERS[0]).toEqual({ id: 'all', label: 'All' });
      expect(VOYAGE_REGION_FILTERS.map((r) => r.id)).toEqual([
        'all',
        'americas-lakes',
        'atlantic-caribbean',
        'pacific',
        'mediterranean',
        'northern-europe',
      ]);

      const regions = CURATED_VOYAGE_PRESETS.map((p) => classifyScenarioRegion(p));
      expect(regions).toContain('americas-lakes');
      expect(regions).toContain('atlantic-caribbean');
      expect(regions).toContain('mediterranean');

      // Explicit regionGroup overrides work cleanly for Phase 4B presets
      expect(
        classifyScenarioRegion({
          ...CURATED_VOYAGE_PRESETS[0],
          regionGroup: 'pacific',
        })
      ).toBe('pacific');
      expect(
        classifyScenarioRegion({
          ...CURATED_VOYAGE_PRESETS[0],
          regionGroup: 'northern-europe',
        })
      ).toBe('northern-europe');

      const grouped = groupNavNodesByRegion(NAV_NODES);
      const totalGrouped = grouped.reduce((acc, g) => acc + g.nodes.length, 0);
      expect(totalGrouped).toBe(NAV_NODES.length);
      expect(grouped.length).toBeGreaterThanOrEqual(3);
    });

    it('enforces Sunlit Chartroom guardrails on all modified/created UI components', () => {
      const files = [
        'src/components/voyages/OriginDestSearchBar.tsx',
        'src/components/voyages/AlternateRouteBallot.tsx',
        'src/components/voyages/CorridorPlaybookPanel.tsx',
        'src/components/voyages/VoyageModelerClient.tsx',
        'src/components/voyages/VoyageCorridorMap.tsx',
      ];
      for (const rel of files) {
        const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
        expect(/<main\b/.test(src), `${rel} must not render <main>`).toBe(false);
        expect(src, `${rel} must not use border-l-4`).not.toContain('border-l-4');
        expect(src, `${rel} must not use #79F0FA`).not.toContain('#79F0FA');
        expect(src, `${rel} must not use #7BE4C4`).not.toContain('#7BE4C4');
        expect(RAW_EMOJI_REGEX.test(src), `${rel} must not contain raw Unicode emojis`).toBe(
          false
        );
      }
    });

    it('strictly preserves locked flagship invariants and verifies post-Phase 4B global network totals & routing across all 4 new cruising grounds', () => {
      expect(FLAGSHIP_CORRIDOR_EDGES).toHaveLength(11);
      expect(CANONICAL_PORTS).toHaveLength(12);
      expect(NAV_NODES).toHaveLength(50);
      expect(CORRIDOR_EDGES).toHaveLength(70);
      expect(CURATED_VOYAGE_PRESETS).toHaveLength(9);
      expect(Object.keys(NETWORK_PORT_DOSSIERS)).toHaveLength(38);
      expect(CORRIDOR_TACTICAL_BRIEFINGS.size).toBe(59);
      expect(CORRIDOR_PLAYBOOKS).toHaveLength(7);
      expect(buildStormZonesGeoJSON(9).features).toHaveLength(2);

      // Verify all 4 new cruising grounds route cleanly on the live 50-node / 70-edge graph
      const liveGraph = getRouteGraph();
      const queries = [
        {
          originNodeId: 'santa-barbara',
          destinationNodeId: 'denarau-fiji',
          startDateIso: '2028-04-20',
          expectAntimeridian: true,
        },
        {
          originNodeId: 'gibraltar',
          destinationNodeId: 'split-croatia',
          startDateIso: '2028-05-15',
          expectAntimeridian: false,
        },
        {
          originNodeId: 'tortola-bvi',
          destinationNodeId: 'curacao-abc',
          startDateIso: '2028-01-15',
          expectAntimeridian: false,
        },
        {
          originNodeId: 'bar-harbor-maine',
          destinationNodeId: 'nuuk-greenland',
          startDateIso: '2028-06-28',
          expectAntimeridian: false,
        },
      ] as const;

      for (const q of queries) {
        const result = findNavigableRoutes(
          {
            originNodeId: q.originNodeId,
            destinationNodeId: q.destinationNodeId,
            startDateIso: q.startDateIso,
            mode: 'mast-up-only',
            maxCandidates: 2,
          },
          liveGraph,
          SUR_LA_MER_ENVELOPE
        );
        expect(
          result.candidates.length,
          `No candidates for ${q.originNodeId} -> ${q.destinationNodeId}`
        ).toBeGreaterThanOrEqual(1);
        const top = result.candidates[0];
        expect(top.overallVerdict).not.toBe('BLOCKED');
        expect(top.mastUnstepRequired).toBe(false);
        if (q.expectAntimeridian) {
          expect(top.scenario.bounds.lonMin).toBeGreaterThan(165);
          expect(top.scenario.bounds.lonMax).toBeGreaterThan(235);
        }
      }
    });
  });

  describe('6. Iteration 2 Hardening Regressions', () => {
    it('ranks open zero-layover multi-caution routes (4 cautions vs 36d layover AND 10 cautions vs 164d layover) #1 in lowest-risk mode while preserving Gibraltar -> Toronto Nov 15 winter layover', () => {
      const buildMultiCautionGraph = (
        cautionLegCount: number,
        detourBlockStartMmDd: string,
        detourBlockEndMmDd: string
      ): RouteGraph => {
        const nodes = new Map<string, NavNode>();
        const edges = new Map<string, CorridorEdge>();
        nodes.set('origin', makeNode('origin', 'Origin Hub', 25.77, -80.19, 'US', true));
        nodes.set('dest', makeNode('dest', 'Destination', 43.64, -79.39, 'CA', false));
        nodes.set('detour-mid', makeNode('detour-mid', 'Northern Detour', 47.56, -52.71, 'CA', false));

        const legDist = Math.round(2400 / cautionLegCount);
        let prevId = 'origin';
        for (let i = 1; i <= cautionLegCount; i += 1) {
          const nextId = i === cautionLegCount ? 'dest' : `wp-${i}`;
          if (nextId !== 'dest') {
            nodes.set(
              nextId,
              makeNode(nextId, `Waypoint ${i}`, 26 + i * 1.5, -79 + i * 0.5, 'US', false)
            );
          }
          edges.set(
            `direct-leg-${i}`,
            makeEdge(
              `direct-leg-${i}`,
              prevId,
              nextId,
              legDist,
              [
                [-80, 26 + (i - 1) * 1.5],
                [-79, 26 + i * 1.5],
              ],
              {
                constraints: {
                  seasonalGates: [
                    {
                      gateType: 'sea-ice-icebergs',
                      label: `Caution Gate ${i}`,
                      windows: [
                        {
                          startMmDd: '01-01',
                          endMmDd: '12-31',
                          severity: 'CAUTION',
                          note: `Persistent shoulder caution ${i}`,
                        },
                      ],
                      authority: 'USCG/CCG',
                      lastVerifiedYear: 2026,
                    },
                  ],
                  hazardTags: [],
                },
              }
            )
          );
          prevId = nextId;
        }

        // Longer 3,200 NM detour hitting a BLOCKED gate -> Stage 2 synthesizes layover -> washes to PASS
        edges.set(
          'detour-leg-1',
          makeEdge(
            'detour-leg-1',
            'origin',
            'detour-mid',
            1700,
            [
              [-80.19, 25.77],
              [-52.71, 47.56],
            ],
            {
              constraints: {
                seasonalGates: [
                  {
                    gateType: 'sea-ice-icebergs',
                    label: 'Detour Pack Ice Closure',
                    windows: [
                      {
                        startMmDd: detourBlockStartMmDd,
                        endMmDd: detourBlockEndMmDd,
                        severity: 'BLOCKED',
                        note: 'Blocked until spring melt',
                      },
                    ],
                    authority: 'CCG',
                    lastVerifiedYear: 2026,
                  },
                ],
                hazardTags: ['sea-ice'],
              },
            }
          )
        );
        edges.set(
          'detour-leg-2',
          makeEdge('detour-leg-2', 'detour-mid', 'dest', 1500, [
            [-52.71, 47.56],
            [-79.39, 43.64],
          ])
        );

        return { nodes, edges };
      };

      // Case A: 4 cautions (risk 240) vs 36-day layover-laundered PASS detour (risk 234)
      const fourCautionGraph = buildMultiCautionGraph(4, '12-01', '06-05');
      const res4 = findNavigableRoutes(
        {
          originNodeId: 'origin',
          destinationNodeId: 'dest',
          startDateIso: '2028-05-01',
          mode: 'lowest-risk',
          allowMultiSeasonLayovers: true,
          maxCandidates: 4,
        },
        fourCautionGraph,
        SUR_LA_MER_ENVELOPE
      );
      expect(res4.candidates.length).toBeGreaterThanOrEqual(2);
      expect(res4.candidates[0].totalDistanceNM).toBe(2400);
      expect(res4.candidates[0].timeline.layovers).toHaveLength(0);
      expect(res4.candidates[0].overallVerdict).toBe('CAUTION');
      const laundered36 = res4.candidates.find((c) => c.totalDistanceNM === 3200);
      expect(laundered36).toBeDefined();
      expect(laundered36?.timeline.layovers.length).toBeGreaterThan(0);
      expect(laundered36?.totalLayoverDays).toBeGreaterThanOrEqual(30);

      // Case B: 10 cautions (risk 600) vs 164-day winter layover-laundered PASS detour (risk 540)
      const tenCautionGraph = buildMultiCautionGraph(10, '11-15', '06-12');
      const res10 = findNavigableRoutes(
        {
          originNodeId: 'origin',
          destinationNodeId: 'dest',
          startDateIso: '2028-01-01',
          mode: 'lowest-risk',
          allowMultiSeasonLayovers: true,
          maxCandidates: 4,
        },
        tenCautionGraph,
        SUR_LA_MER_ENVELOPE
      );
      expect(res10.candidates.length).toBeGreaterThanOrEqual(2);
      expect(res10.candidates[0].totalDistanceNM).toBe(2400);
      expect(res10.candidates[0].timeline.layovers).toHaveLength(0);
      expect(res10.candidates[0].overallVerdict).toBe('CAUTION');
      const laundered164 = res10.candidates.find((c) => c.totalDistanceNM === 3200);
      expect(laundered164).toBeDefined();
      expect(laundered164?.timeline.layovers.length).toBeGreaterThan(0);
      expect(laundered164?.totalLayoverDays).toBeGreaterThanOrEqual(150);

      // Case C: Real 34-node graph Gibraltar -> Toronto departing 2027-11-15 still resolves via winter layover across all 5 modes
      const realGraph = getRouteGraph();
      for (const mode of [
        'compare-all',
        'mast-up-only',
        'lowest-risk',
        'shortest',
        'fastest',
      ] as const) {
        const gibRes = findNavigableRoutes(
          {
            originNodeId: 'gibraltar',
            destinationNodeId: 'toronto',
            startDateIso: '2027-11-15',
            mode,
            allowMultiSeasonLayovers: true,
            maxCandidates: 3,
          },
          realGraph,
          SUR_LA_MER_ENVELOPE
        );
        expect(gibRes.candidates.length, `Mode ${mode} should find candidates`).toBeGreaterThan(0);
        expect(gibRes.candidates[0].overallVerdict, `Mode ${mode} must not be BLOCKED`).not.toBe(
          'BLOCKED'
        );
        expect(gibRes.candidates[0].timeline.layovers.length).toBeGreaterThan(0);
      }
    });

    it('double-clamps extreme polar bounds (|lat| >= 89) so latMin <= latMax always holds', () => {
      const northPole = computeAntimeridianSafeBounds([[0, 89]], 1);
      expect(northPole.latMin).toBeLessThanOrEqual(northPole.latMax);
      expect(northPole.sw[1]).toBeLessThanOrEqual(northPole.ne[1]);
      expect(northPole.latMin).toBe(85);
      expect(northPole.latMax).toBe(85);

      const southPole = computeAntimeridianSafeBounds([[0, -89]], 1);
      expect(southPole.latMin).toBeLessThanOrEqual(southPole.latMax);
      expect(southPole.sw[1]).toBeLessThanOrEqual(southPole.ne[1]);
      expect(southPole.latMin).toBe(-85);
      expect(southPole.latMax).toBe(-85);
    });

    it('strips Regional Indicator flag emojis and prevents antimeridian wind-shaft direction inversion at lon === -180', () => {
      expect(stripEmojiPrefix('🇫🇯 Fiji Cyclone Belt')).toBe('Fiji Cyclone Belt');
      expect(stripEmojiPrefix('🇳🇴 North Sea Gale')).toBe('North Sea Gale');

      // Bounds centered directly on 180° (170..190) with odd cols so a sample lands squarely on lon === -180
      const datelineGrid = buildWindVectorGridGeoJSON(
        { lonMin: 170, lonMax: 190, latMin: -25, latMax: 25 },
        7,
        5
      );
      const shafts = datelineGrid.features.filter((f) => f.properties.kind === 'shaft');
      expect(shafts.length).toBeGreaterThan(0);
      for (const shaft of shafts) {
        const [[startLon], [endLon]] = shaft.geometry.coordinates;
        const { uEast } = shaft.properties;
        if (uEast < -0.02) {
          expect(endLon).toBeLessThan(startLon);
        } else if (uEast > 0.02) {
          expect(endLon).toBeGreaterThan(startLon);
        }
      }
    });

    it('emits symmetric EU Customs Union arrival clearance on reverse NO -> ES crossing without duplicate Schengen immigration stamp', () => {
      const nodes = new Map<string, NavNode>([
        ['bergen', makeNode('bergen', 'Bergen', 60.39, 5.32, 'NO')],
        ['vigo', makeNode('vigo', 'Vigo', 42.24, -8.72, 'ES')],
      ]);
      const edges = new Map<string, CorridorEdge>([
        [
          'bergen-to-vigo',
          makeEdge('bergen-to-vigo', 'bergen', 'vigo', 1100, [
            [5.32, 60.39],
            [-8.72, 42.24],
          ]),
        ],
      ]);
      const scenario: VoyageScenario = {
        id: 'test-no-to-es',
        slug: 'test-no-to-es',
        title: 'Bergen -> Vigo',
        tagline: 'Reverse non-EU Schengen to EU Customs Union crossing',
        vesselProfileId: SUR_LA_MER_ENVELOPE.id,
        originNodeId: 'bergen',
        destinationNodeId: 'vigo',
        defaultStartDateIso: '2028-07-01',
        corridorRefs: [{ edgeId: 'bergen-to-vigo', direction: 'forward' }],
        layovers: [],
        bounds: { lonMin: -12, lonMax: 8, latMin: 40, latMax: 62 },
      };

      const ledger = computeVoyageRegulatoryLedger(
        scenario,
        nodes,
        edges,
        SUR_LA_MER_ENVELOPE
      );
      expect(ledger.clearances).toHaveLength(1);
      const clearance = ledger.clearances[0];
      expect(clearance.rule.id).toBe('eu-customs-union-arrival-es');
      expect(clearance.rule.id).not.toMatch(/^schengen-entry-/);
      expect(clearance.rule.jurisdiction).toMatch(/EU Customs Union/i);
      expect(clearance.rule.procedure).toMatch(/without a new Schengen passport immigration stamp/i);
      expect(RAW_EMOJI_REGEX.test(clearance.rule.procedure)).toBe(false);
    });

    it('renders CorridorPlaybookPanel with 7 playbooks using role="group" and aria-pressed (zero role="tablist" wrapping scroll arrows)', () => {
      const sevenPlaybooks: CorridorPlaybook[] = [
        ...CORRIDOR_PLAYBOOKS,
        ...(['pacific-trades', 'med-meltemi', 'caribbean-island-hop', 'north-atlantic-greenland'] as const).map(
          (suffix, idx) => ({
            ...CORRIDOR_PLAYBOOKS[0],
            id: suffix as unknown as CorridorPlaybook['id'],
            shortLabel: `Synthetic Field Manual ${idx + 4}`,
            title: `Synthetic Playbook ${idx + 4}`,
          })
        ),
      ];

      const html = renderToStaticMarkup(
        React.createElement(CorridorPlaybookPanel, {
          scenario: CURATED_VOYAGE_PRESETS[0],
          playbooks: sevenPlaybooks,
        })
      );

      expect(html).not.toContain('role="tablist"');
      expect(html).not.toContain('role="tab"');
      expect(html).toContain('role="group"');
      expect(html).toContain('aria-label="Corridor Operational Playbooks"');
      expect(html).toContain('aria-pressed="true"');
      expect(html).toContain('aria-pressed="false"');
      // Confirms scalable HorizontalScrollRail activated for 7 playbooks
      expect(html).toContain('Scroll playbooks left');
      expect(html).toContain('Scroll playbooks right');
      expect(RAW_EMOJI_REGEX.test(html)).toBe(false);
      expect(html).not.toContain('NaN');

      // Custom playbook subset omitting suggestedId must still highlight its first rendered button
      const customSubset: CorridorPlaybook[] = [
        {
          ...CORRIDOR_PLAYBOOKS[0],
          id: 'custom-pacific-subset' as unknown as CorridorPlaybook['id'],
          shortLabel: 'Custom Pacific Subset',
          title: 'Custom Pacific Field Manual',
        },
        {
          ...CORRIDOR_PLAYBOOKS[0],
          id: 'custom-med-subset' as unknown as CorridorPlaybook['id'],
          shortLabel: 'Custom Med Subset',
          title: 'Custom Med Field Manual',
        },
      ];
      const subsetHtml = renderToStaticMarkup(
        React.createElement(CorridorPlaybookPanel, {
          scenario: CURATED_VOYAGE_PRESETS[0],
          playbooks: customSubset,
        })
      );
      expect(subsetHtml).toContain('Custom Pacific Field Manual');
      expect((subsetHtml.match(/aria-pressed="true"/g) ?? []).length).toBe(1);
      expect((subsetHtml.match(/aria-pressed="false"/g) ?? []).length).toBe(1);
    });

    it('enforces transitive scalar-tier ordering in lowest-risk mode across 3-candidate (OpenDirect + DirectMastDown + 36d Layover PASS) permutations', () => {
      const buildThreeCandidateGraph = (
        openDirectDist: number,
        mastDownDist: number,
        layoverDist: number,
        cautionCount: number
      ): RouteGraph => {
        const nodes = new Map<string, NavNode>();
        const edges = new Map<string, CorridorEdge>();
        nodes.set('origin', makeNode('origin', 'Origin Hub', 25.77, -80.19, 'US', true));
        nodes.set('dest', makeNode('dest', 'Destination', 43.64, -79.39, 'CA', false));
        nodes.set('mast-mid', makeNode('mast-mid', 'Canal Lock Hub', 42.65, -73.75, 'US', false));
        nodes.set('layover-mid', makeNode('layover-mid', 'Northern Detour', 47.56, -52.71, 'CA', false));

        // Route A: OpenDirect (zero layover, CAUTION across cautionCount legs -> risk = cautionCount * 60 >= 300)
        const baseLegDist = Math.floor(openDirectDist / cautionCount);
        const remainderDist = openDirectDist - baseLegDist * cautionCount;
        let prevId = 'origin';
        for (let i = 1; i <= cautionCount; i += 1) {
          const nextId = i === cautionCount ? 'dest' : `open-wp-${i}`;
          if (nextId !== 'dest') {
            nodes.set(
              nextId,
              makeNode(nextId, `Open Waypoint ${i}`, 26 + i * 1.5, -79 + i * 0.4, 'US', false)
            );
          }
          edges.set(
            `open-leg-${i}`,
            makeEdge(
              `open-leg-${i}`,
              prevId,
              nextId,
              baseLegDist + (i === cautionCount ? remainderDist : 0),
              [
                [-80, 26 + (i - 1) * 1.5],
                [-79, 26 + i * 1.5],
              ],
              {
                constraints: {
                  seasonalGates: [
                    {
                      gateType: 'sea-ice-icebergs',
                      label: `Open Caution ${i}`,
                      windows: [
                        {
                          startMmDd: '01-01',
                          endMmDd: '12-31',
                          severity: 'CAUTION',
                          note: `Persistent shoulder caution ${i}`,
                        },
                      ],
                      authority: 'USCG/CCG',
                      lastVerifiedYear: 2026,
                    },
                  ],
                  hazardTags: [],
                },
              }
            )
          );
          prevId = nextId;
        }

        // Route B: DirectMastDown (zero layover, CONDITIONAL_MAST_DOWN + overhang + 1 caution -> risk = 240)
        const mastLeg1 = Math.floor(mastDownDist / 2);
        const mastLeg2 = mastDownDist - mastLeg1;
        edges.set(
          'mast-leg-1',
          makeEdge(
            'mast-leg-1',
            'origin',
            'mast-mid',
            mastLeg1,
            [
              [-80.19, 25.77],
              [-73.75, 42.65],
            ],
            {
              constraints: {
                maxFixedAirDraftFt: 20,
                mastUnstepPermitted: true,
                seasonalGates: [
                  {
                    gateType: 'pleasure-craft-locks',
                    label: 'Canal Lock Caution',
                    windows: [
                      {
                        startMmDd: '01-01',
                        endMmDd: '12-31',
                        severity: 'CAUTION',
                        note: 'Lock scheduling window',
                      },
                    ],
                    authority: 'NYSCC',
                    lastVerifiedYear: 2026,
                  },
                ],
                hazardTags: [],
              },
            }
          )
        );
        edges.set(
          'mast-leg-2',
          makeEdge('mast-leg-2', 'mast-mid', 'dest', mastLeg2, [
            [-73.75, 42.65],
            [-79.39, 43.64],
          ])
        );

        // Route C: 36d Layover PASS (blocked gate -> Stage 2 layover synthesis washes to PASS -> risk = 234)
        const layoverLeg1 = Math.floor(layoverDist / 2);
        const layoverLeg2 = layoverDist - layoverLeg1;
        edges.set(
          'layover-leg-1',
          makeEdge(
            'layover-leg-1',
            'origin',
            'layover-mid',
            layoverLeg1,
            [
              [-80.19, 25.77],
              [-52.71, 47.56],
            ],
            {
              constraints: {
                seasonalGates: [
                  {
                    gateType: 'sea-ice-icebergs',
                    label: 'Pack Ice Block',
                    windows: [
                      {
                        startMmDd: '12-01',
                        endMmDd: '06-05',
                        severity: 'BLOCKED',
                        note: 'Blocked until June thaw',
                      },
                    ],
                    authority: 'CCG',
                    lastVerifiedYear: 2026,
                  },
                ],
                hazardTags: ['sea-ice'],
              },
            }
          )
        );
        edges.set(
          'layover-leg-2',
          makeEdge('layover-leg-2', 'layover-mid', 'dest', layoverLeg2, [
            [-52.71, 47.56],
            [-79.39, 43.64],
          ])
        );

        return { nodes, edges };
      };

      const permutations: Array<{
        label: string;
        openDist: number;
        mastDist: number;
        layoverDist: number;
        cautions: number;
      }> = [
        // [A, B, C]: OpenDirect shortest (2000), DirectMastDown middle (2200), 36d Layover longest (2400)
        { label: '[A, B, C] 5-caution', openDist: 2000, mastDist: 2200, layoverDist: 2400, cautions: 5 },
        // [C, B, A]: 36d Layover shortest (2000), DirectMastDown middle (2200), OpenDirect longest (2400)
        { label: '[C, B, A] 5-caution', openDist: 2400, mastDist: 2200, layoverDist: 2000, cautions: 5 },
        // [A, B, C] & [C, B, A] with 10 cautions (risk = 600 >> 240 > 234)
        { label: '[A, B, C] 10-caution', openDist: 2000, mastDist: 2200, layoverDist: 2400, cautions: 10 },
        { label: '[C, B, A] 10-caution', openDist: 2400, mastDist: 2200, layoverDist: 2000, cautions: 10 },
      ];

      for (const perm of permutations) {
        const graph = buildThreeCandidateGraph(
          perm.openDist,
          perm.mastDist,
          perm.layoverDist,
          perm.cautions
        );
        const res = findNavigableRoutes(
          {
            originNodeId: 'origin',
            destinationNodeId: 'dest',
            startDateIso: '2028-05-01',
            mode: 'lowest-risk',
            allowMultiSeasonLayovers: true,
            maxCandidates: 4,
          },
          graph,
          SUR_LA_MER_ENVELOPE
        );

        expect(res.candidates.length, `${perm.label}: should return all 3 candidates`).toBe(3);
        expect(res.candidates[0].totalDistanceNM, `${perm.label}: OpenDirect must rank #1`).toBe(
          perm.openDist
        );
        expect(res.candidates[0].overallVerdict, `${perm.label}: #1 must be CAUTION`).toBe(
          'CAUTION'
        );
        expect(
          res.candidates[0].timeline.layovers,
          `${perm.label}: #1 must have 0 layovers`
        ).toHaveLength(0);
        expect(res.candidates[0].mastUnstepRequired, `${perm.label}: #1 must be mast-up`).toBe(
          false
        );

        // Confirm all 3 archetypes actually competed in the pool
        expect(
          res.candidates.some(
            (c) =>
              c.totalDistanceNM === perm.mastDist &&
              c.overallVerdict === 'CONDITIONAL_MAST_DOWN' &&
              c.timeline.layovers.length === 0
          ),
          `${perm.label}: DirectMastDown candidate present`
        ).toBe(true);
        expect(
          res.candidates.some(
            (c) =>
              c.totalDistanceNM === perm.layoverDist &&
              c.overallVerdict === 'PASS' &&
              c.timeline.layovers.length > 0 &&
              c.totalLayoverDays >= 30
          ),
          `${perm.label}: 36d Layover PASS candidate present`
        ).toBe(true);
      }

      // Real 34-node graph: Gibraltar -> Toronto (2027-11-15) still resolves cleanly via winter layover in all 5 modes
      const realGraph = getRouteGraph();
      for (const mode of [
        'compare-all',
        'mast-up-only',
        'lowest-risk',
        'shortest',
        'fastest',
      ] as const) {
        const gibRes = findNavigableRoutes(
          {
            originNodeId: 'gibraltar',
            destinationNodeId: 'toronto',
            startDateIso: '2027-11-15',
            mode,
            allowMultiSeasonLayovers: true,
            maxCandidates: 3,
          },
          realGraph,
          SUR_LA_MER_ENVELOPE
        );
        expect(gibRes.candidates.length, `Gibraltar->Toronto ${mode}`).toBeGreaterThan(0);
        expect(gibRes.candidates[0].overallVerdict, `Gibraltar->Toronto ${mode} unblocked`).not.toBe(
          'BLOCKED'
        );
        expect(gibRes.candidates[0].timeline.layovers.length).toBeGreaterThan(0);
      }
    });
  });
});
