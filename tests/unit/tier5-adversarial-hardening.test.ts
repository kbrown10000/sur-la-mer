import { execFileSync } from 'child_process';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as marineWeatherGET } from '@/app/api/marine-weather/route';
import { GET as rosterGET } from '@/app/api/roster/route';
import {
  GET as scenariosGET,
  POST as scenariosPOST,
} from '@/app/api/voyages/scenarios/route';
import {
  DELETE as scenarioDELETE,
  GET as scenarioGET,
  PATCH as scenarioPATCH,
} from '@/app/api/voyages/scenarios/[id]/route';
import { computeStLawrenceFuelAdvisory } from '@/components/voyages/MultiSeasonTimeline';
import { buildScenarioForGpxExport } from '@/components/voyages/ScenarioComparatorDrawer';
import {
  getVesselProfileByKey,
  SHOAL_CRUISER_ENVELOPE,
} from '@/components/voyages/VesselCompatibilityRibbon';
import {
  buildVoyageScenarioFromSaved,
  resolveInitialVoyageHydration,
  type SavedScenarioSummary,
} from '@/components/voyages/VoyageModelerClient';
import { BASIN_REGISTRY } from '@/data/network/basins-and-aliases';
import { CORRIDOR_EDGE_MAP, getRouteGraph } from '@/data/network/corridors';
import { NAV_NODE_MAP, NAV_NODES } from '@/data/network/nodes';
import { VOYAGE_B1_SCENARIO, VOYAGE_C1_SCENARIO } from '@/data/network/voyage-presets';
import { getPortPilotage } from '@/data/port-pilotage';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { resolveDestinationQuery } from '@/lib/alias-resolver';
import { findNavigableRoutes } from '@/lib/corridor-router';
import { createSessionTokenForCrew, CREW_COOKIE_NAME } from '@/lib/crew-auth';
import { buildSailedTrackGeoJSON } from '@/lib/globe-geojson';
import {
  computeVoyageTimeline,
  proposeLayoverBlocks,
} from '@/lib/layover-engine';
import { normalizeOpenMeteoResponses } from '@/lib/marine-weather';
import {
  generateApproachGpx,
  generateMultiLegFloatPlanText,
  generateMultiLegVoyageGpx,
} from '@/lib/nautical-gpx';
import { resetFallbackPlannerStore } from '@/lib/planner-store';
import { calculateProvisioningPlan } from '@/lib/provisioning-math';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import { computeCustomRoute } from '@/lib/route-builder';
import * as supabaseServer from '@/lib/supabase/server';
import type {
  CorridorEdge,
  CorridorRef,
  NavNode,
  VoyageScenario,
} from '@/types/routing';
import type { EvaluatedPassageConditions } from '@/types/passages';
import type { PlannerAnchorage } from '@/types/planner';
import type { RouteTrackPoint } from '@/types/voyage';
import type { VesselEnvelope } from '@/types/yacht';

function makeReq(
  url: string,
  method: string,
  body?: unknown,
  opts?: { cookie?: string; ip?: string }
): NextRequest {
  const headers: Record<string, string> = {
    'x-real-ip': opts?.ip || '10.55.0.1',
  };
  if (opts?.cookie) {
    headers.cookie = opts.cookie;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function makeCrewCookie(crewId: string, handle: string): string {
  const token = createSessionTokenForCrew({ id: crewId, handle });
  return `${CREW_COOKIE_NAME}=${token}`;
}

interface MockScenarioRow {
  id: string;
  slug: string;
  crew_id: string;
  title: string;
  description: string | null;
  vessel_profile_id: string;
  origin_node_id: string;
  destination_node_id: string;
  corridor_refs: CorridorRef[];
  layovers: unknown[];
  start_date: string;
  naming_mode: string;
  is_official: boolean;
  created_at: string;
  updated_at: string;
}

interface MockCrewRow {
  id: string;
  handle: string;
  display_name: string;
  is_skipper: boolean;
  avatar_color: string;
  created_at: string;
  password_hash: string;
  email: string;
}

interface MockLegRegRow {
  crew_id: string;
  voyage_id: string;
  leg_number: number;
  status: 'interested' | 'confirmed' | 'waitlist';
  participation_role: 'sail_crew' | 'meet_at_anchor' | 'both';
  party_size: number;
  note: string | null;
  updated_at: string;
}

/**
 * Stateful in-memory Supabase client mock exercising live query, insert, update,
 * delete, RBAC, and Postgres error code (23505 / 22P02) branches without hitting network.
 */
function createStatefulSupabaseMock(seed?: {
  crewAccounts?: MockCrewRow[];
  scenarios?: MockScenarioRow[];
  legRegistrations?: MockLegRegRow[];
  forceScenarioLookupErrorCode?: string | null;
}) {
  const crewAccounts: MockCrewRow[] = [...(seed?.crewAccounts ?? [])];
  const scenarios: MockScenarioRow[] = [...(seed?.scenarios ?? [])];
  const legRegistrations: MockLegRegRow[] = [...(seed?.legRegistrations ?? [])];
  let uuidCounter = 1;
  let forceLookupErrorCode: string | null = seed?.forceScenarioLookupErrorCode ?? null;

  const projectRow = <T extends Record<string, unknown>>(
    row: T,
    selectCols?: string
  ): Record<string, unknown> => {
    if (!selectCols || selectCols === '*') return { ...row };
    const cols = selectCols
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const out: Record<string, unknown> = {};
    for (const col of cols) {
      if (col in row) {
        out[col] = row[col];
      }
    }
    return out;
  };

  const client = {
    from: (table: string) => {
      if (table === 'crew_accounts') {
        return {
          select: (cols: string) => ({
            eq: (col: string, val: unknown) => ({
              maybeSingle: async () => {
                const found = crewAccounts.find(
                  (c) => (c as unknown as Record<string, unknown>)[col] === val
                );
                return {
                  data: found
                    ? projectRow(found as unknown as Record<string, unknown>, cols)
                    : null,
                  error: null,
                };
              },
            }),
            in: async (col: string, vals: unknown[]) => {
              const matched = crewAccounts
                .filter((c) =>
                  vals.includes((c as unknown as Record<string, unknown>)[col])
                )
                .map((c) =>
                  projectRow(c as unknown as Record<string, unknown>, cols)
                );
              return { data: matched, error: null };
            },
          }),
        };
      }

      if (table === 'leg_registration_private_notes') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        };
      }

      if (table === 'leg_registrations') {
        return {
          select: (cols: string) => ({
            eq: (col: string, val: unknown) => ({
              order: async () => {
                const matched = legRegistrations
                  .filter(
                    (r) => (r as unknown as Record<string, unknown>)[col] === val
                  )
                  .map((r) =>
                    projectRow(r as unknown as Record<string, unknown>, cols)
                  );
                return { data: matched, error: null };
              },
            }),
          }),
        };
      }

      if (table === 'voyage_scenarios') {
        return {
          select: (cols: string) => ({
            order: async () => {
              const sorted = [...scenarios].sort((a, b) =>
                b.updated_at.localeCompare(a.updated_at)
              );
              return {
                data: sorted.map((s) =>
                  projectRow(s as unknown as Record<string, unknown>, cols)
                ),
                error: null,
              };
            },
            eq: (col: string, val: unknown) => ({
              maybeSingle: async () => {
                if (forceLookupErrorCode) {
                  return {
                    data: null,
                    error: {
                      code: forceLookupErrorCode,
                      message: `Simulated Postgres error ${forceLookupErrorCode}`,
                    },
                  };
                }
                const found = scenarios.find(
                  (s) => (s as unknown as Record<string, unknown>)[col] === val
                );
                return {
                  data: found
                    ? projectRow(found as unknown as Record<string, unknown>, cols)
                    : null,
                  error: null,
                };
              },
            }),
          }),
          insert: (payload: Record<string, unknown>) => ({
            select: (cols: string) => ({
              single: async () => {
                const dup = scenarios.some((s) => s.slug === payload.slug);
                if (dup) {
                  return {
                    data: null,
                    error: {
                      code: '23505',
                      message: 'duplicate key value violates unique constraint "voyage_scenarios_slug_key"',
                    },
                  };
                }
                const newId = `a0000000-0000-4000-8000-${String(uuidCounter++).padStart(12, '0')}`;
                const row: MockScenarioRow = {
                  id: newId,
                  slug: String(payload.slug),
                  crew_id: String(payload.crew_id),
                  title: String(payload.title),
                  description:
                    payload.description === null || payload.description === undefined
                      ? null
                      : String(payload.description),
                  vessel_profile_id: String(payload.vessel_profile_id || 'jeanneau-so-49'),
                  origin_node_id: String(payload.origin_node_id),
                  destination_node_id: String(payload.destination_node_id),
                  corridor_refs: (payload.corridor_refs as CorridorRef[]) || [],
                  layovers: (payload.layovers as unknown[]) || [],
                  start_date: String(payload.start_date),
                  naming_mode: String(payload.naming_mode || 'dual'),
                  is_official: Boolean(payload.is_official),
                  created_at: String(payload.created_at),
                  updated_at: String(payload.updated_at),
                };
                scenarios.push(row);
                return {
                  data: projectRow(row as unknown as Record<string, unknown>, cols),
                  error: null,
                };
              },
            }),
          }),
          update: (patch: Record<string, unknown>) => ({
            eq: (col: string, val: unknown) => ({
              select: (cols: string) => ({
                single: async () => {
                  const idx = scenarios.findIndex(
                    (s) => (s as unknown as Record<string, unknown>)[col] === val
                  );
                  if (idx < 0) {
                    return { data: null, error: null };
                  }
                  if (
                    typeof patch.slug === 'string' &&
                    scenarios.some((s, i) => i !== idx && s.slug === patch.slug)
                  ) {
                    return {
                      data: null,
                      error: {
                        code: '23505',
                        message: 'duplicate key value violates unique constraint "voyage_scenarios_slug_key"',
                      },
                    };
                  }
                  const updated: MockScenarioRow = {
                    ...scenarios[idx],
                    ...(patch as Partial<MockScenarioRow>),
                  };
                  scenarios[idx] = updated;
                  return {
                    data: projectRow(
                      updated as unknown as Record<string, unknown>,
                      cols
                    ),
                    error: null,
                  };
                },
              }),
            }),
          }),
          delete: () => ({
            eq: async (col: string, val: unknown) => {
              const idx = scenarios.findIndex(
                (s) => (s as unknown as Record<string, unknown>)[col] === val
              );
              if (idx >= 0) {
                scenarios.splice(idx, 1);
              }
              return { error: null };
            },
          }),
        };
      }

      return {
        select: () => ({
          order: async () => ({ data: [], error: null }),
        }),
      };
    },
  };

  return {
    client,
    scenarios,
    setForceLookupErrorCode: (code: string | null) => {
      forceLookupErrorCode = code;
    },
  };
}

describe('Tier 5 Adversarial Hardening Regression Suite (GAP-A1..A7, Bonus Alias, GAP-B1..B6)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetFallbackPlannerStore();
    if (globalThis.__surLaMerRateLimits) {
      globalThis.__surLaMerRateLimits.clear();
    }
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('GAP-A1: Multi-Layover Synthesis for Incompatible Two-Season Gates', () => {
    it('synthesizes 2 sequential layovers across H1 and H2 to clear mutually exclusive seasonal blocks', () => {
      const makeTestNode = (
        id: string,
        name: string,
        lon: number,
        lat: number,
        isWinterLayoverHub: boolean
      ): NavNode => ({
        id,
        name,
        shortName: name,
        kind: 'port',
        country: 'Test',
        customsZone: 'US',
        basinId: 'north-atlantic',
        basin: 'north_atlantic',
        waterType: 'ocean',
        lat,
        lon,
        minApproachDepthFt: 20,
        hasFuelDock: true,
        isWinterLayoverHub,
        aliases: [],
        weatherTarget: {
          lat,
          lon,
          label: name,
          isInland: false,
        },
      });

      const nodeMap = new Map<string, NavNode>([
        ['h1', makeTestNode('h1', 'Hub One', -70, 25, true)],
        ['n2', makeTestNode('n2', 'Waypoint Two', -68, 28, false)],
        ['h2', makeTestNode('h2', 'Hub Two', -66, 31, true)],
        ['n4', makeTestNode('n4', 'Waypoint Four', -64, 34, false)],
        ['n5', makeTestNode('n5', 'Final Port', -62, 37, false)],
      ]);

      const makeTestEdge = (
        id: string,
        fromNodeId: string,
        toNodeId: string,
        seasonalGates: CorridorEdge['constraints']['seasonalGates']
      ): CorridorEdge => ({
        id,
        name: `${fromNodeId} to ${toNodeId}`,
        fromNodeId,
        toNodeId,
        reversible: true,
        sector: 'us-east-coast',
        style: 'coastal-with-3day-hops',
        waterType: 'ocean',
        distanceNM: 120,
        waypoints: [
          [nodeMap.get(fromNodeId)!.lon, nodeMap.get(fromNodeId)!.lat],
          [nodeMap.get(toNodeId)!.lon, nodeMap.get(toNodeId)!.lat],
        ],
        constraints: {
          minControllingDepthFt: 25,
          seasonalGates,
          hazardTags: [],
        },
        monthly: [],
        fees: [],
      });

      const edgeMap = new Map<string, CorridorEdge>([
        ['e1', makeTestEdge('e1', 'h1', 'n2', [])],
        [
          'e2',
          makeTestEdge('e2', 'n2', 'h2', [
            {
              gateType: 'sea-ice-icebergs',
              label: 'Summer-Only Window (Closed Sep 1–Jun 30)',
              windows: [
                {
                  startMmDd: '09-01',
                  endMmDd: '06-30',
                  severity: 'BLOCKED',
                  note: 'Closed Sep 1 through Jun 30; open Jul–Aug only.',
                },
              ],
              authority: 'Synthetic Test Authority',
              lastVerifiedYear: 2026,
            },
          ]),
        ],
        ['e3', makeTestEdge('e3', 'h2', 'n4', [])],
        [
          'e4',
          makeTestEdge('e4', 'n4', 'n5', [
            {
              gateType: 'pleasure-craft-locks',
              label: 'Winter-Only Window (Closed Mar 1–Dec 31)',
              windows: [
                {
                  startMmDd: '03-01',
                  endMmDd: '12-31',
                  severity: 'BLOCKED',
                  note: 'Closed Mar 1 through Dec 31; open Jan–Feb only.',
                },
              ],
              authority: 'Synthetic Test Authority',
              lastVerifiedYear: 2026,
            },
          ]),
        ],
      ]);

      const refs: CorridorRef[] = [
        { edgeId: 'e1', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'e2', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'e3', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'e4', direction: 'forward', anchorNightsAtDest: 0 },
      ];

      const layovers = proposeLayoverBlocks(
        refs,
        edgeMap,
        nodeMap,
        SUR_LA_MER_ENVELOPE,
        '2027-02-01'
      );

      expect(layovers).toHaveLength(2);
      expect(layovers[0].nodeId).toBe('h1');
      expect(layovers[1].nodeId).toBe('h2');

      const scenario: VoyageScenario = {
        id: 'two-season-synthetic',
        slug: 'two-season-synthetic',
        title: 'Two-Season Synthetic',
        tagline: 'Mutually exclusive gates test',
        vesselProfileId: SUR_LA_MER_ENVELOPE.id,
        originNodeId: 'h1',
        destinationNodeId: 'n5',
        defaultStartDateIso: '2027-02-01',
        corridorRefs: refs,
        layovers,
        bounds: { lonMin: -72, lonMax: -60, latMin: 24, latMax: 38 },
      };

      const timeline = computeVoyageTimeline(
        scenario,
        edgeMap,
        nodeMap,
        SUR_LA_MER_ENVELOPE,
        '2027-02-01'
      );

      expect(timeline.overallVerdict).toBe('PASS');
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.layovers).toHaveLength(2);
      expect(timeline.spansCalendarYears).toEqual([2027, 2028]);
    });
  });

  describe('GAP-A2: Approach GPX Namespace Binding & Exact Fuel-Stop Matching', () => {
    it('declares xmlns:surLaMer on generateApproachGpx root element and parses cleanly under strict XML 1.0 + Namespaces', () => {
      const pilotage = getPortPilotage('santa-barbara');
      expect(pilotage).toBeDefined();
      const approach = pilotage!.approaches[0];
      const xml = generateApproachGpx({
        portName: 'Santa Barbara, California',
        portSlug: 'santa-barbara',
        approach,
        localAnchorages: [],
        generatedAt: new Date('2027-10-28T12:00:00Z'),
      });

      expect(xml).toContain('xmlns:surLaMer="https://surlamer.voyage/ns/gpx/1"');
      expect(xml).toContain('<surLaMer:portSlug>santa-barbara</surLaMer:portSlug>');

      // Verify strict XML 1.0 + Namespaces parsing via Python stdlib ElementTree (-B prevents __pycache__)
      const rootTag = execFileSync(
        'python3',
        [
          '-B',
          '-c',
          'import sys, xml.etree.ElementTree as ET; root = ET.fromstring(sys.stdin.read()); print(root.tag)',
        ],
        { input: xml, encoding: 'utf-8' }
      ).trim();
      expect(rootTag).toBe('{http://www.topografix.com/GPX/1/1}gpx');
    });

    it('prevents generic fuel stop labels ("Bay", "Port") from hijacking distant NavNodes while still matching "Tadoussac"', () => {
      const baseEdge = CORRIDOR_EDGE_MAP.get('miami-to-halifax-offshore');
      expect(baseEdge).toBeDefined();
      const syntheticEdge: CorridorEdge = {
        ...baseEdge!,
        id: 'miami-to-halifax-fuel-test',
        intermediateFuelStops: ['Bay', 'Port'],
      };
      const customEdges = new Map(CORRIDOR_EDGE_MAP);
      customEdges.set(syntheticEdge.id, syntheticEdge);

      const scenario: VoyageScenario = {
        id: 'fuel-hijack-probe',
        slug: 'fuel-hijack-probe',
        title: 'Miami to Halifax Fuel Probe',
        tagline: 'Ensures generic fuel stop names do not hijack global NavNodes',
        vesselProfileId: SUR_LA_MER_ENVELOPE.id,
        originNodeId: 'miami',
        destinationNodeId: 'halifax',
        defaultStartDateIso: '2028-05-18',
        corridorRefs: [{ edgeId: syntheticEdge.id, direction: 'forward' }],
        layovers: [],
        bounds: { lonMin: -82, lonMax: -62, latMin: 24, latMax: 46 },
      };

      const xml = generateMultiLegVoyageGpx(
        scenario,
        customEdges,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE
      );

      expect(xml).toContain('<name>Fuel Stop: Bay</name>');
      expect(xml).toContain('<name>Fuel Stop: Port</name>');
      expect(xml).not.toContain('Tampa Bay');
      expect(xml).not.toContain('Welland Canal');

      // Confirm real 'Tadoussac' still matches the tadoussac NavNode in Voyage B1
      const b1Xml = generateMultiLegVoyageGpx(
        VOYAGE_B1_SCENARIO,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE
      );
      expect(b1Xml).toContain('Tadoussac, QC');
      expect(b1Xml).toContain('Mandatory/Recommended Fuel Stop');
    });
  });

  describe('GAP-A3: Blocked Mast-Down Pareto Tags & Current-Blocked Diagnostics', () => {
    it('emits both Seasonally Blocked and Mast-Down Conditional on blocked mast-down candidates', () => {
      const graph = getRouteGraph();
      const result = findNavigableRoutes(
        {
          originNodeId: 'santa-barbara',
          destinationNodeId: 'chicago-monroe',
          startDateIso: '2027-10-28',
          mode: 'compare-all',
          allowMultiSeasonLayovers: false,
        },
        graph,
        SUR_LA_MER_ENVELOPE
      );

      const blockedMastDown = result.candidates.filter(
        (c) => c.mastUnstepRequired && c.overallVerdict === 'BLOCKED'
      );
      expect(blockedMastDown.length).toBeGreaterThan(0);
      for (const cand of blockedMastDown) {
        expect(cand.paretoTags).toContain('Mast-Down Conditional');
        expect(cand.paretoTags).toContain('Seasonally Blocked');
      }
    });

    it('tags current-blocked routes as Current Blocked with current-specific diagnostics (never seasonal blocks)', () => {
      const graph = getRouteGraph();
      const slowVessel: VesselEnvelope = {
        ...SUR_LA_MER_ENVELOPE,
        id: 'slow-3kt-vessel',
        name: 'Slow 3.0 kt Coastal Boat',
        cruisingMotorSpeedKts: 3.0,
        maxSustainedMotorSpeedKts: 3.2,
      };

      // Use mast-up-only so the expanded 70-edge graph's coastal Halifax -> Maine -> NYC -> Erie
      // mast-down detour does not bypass the upriver St. Lawrence opposing-current test case.
      const result = findNavigableRoutes(
        {
          originNodeId: 'quebec-city',
          destinationNodeId: 'montreal',
          startDateIso: '2028-07-01',
          mode: 'mast-up-only',
          allowMultiSeasonLayovers: true,
        },
        graph,
        slowVessel
      );

      expect(result.candidates.length).toBeGreaterThan(0);
      const primary = result.candidates[0];
      expect(primary.overallVerdict).toBe('BLOCKED');
      expect(primary.timeline.hasTemporalBlock).toBe(false);
      expect(primary.paretoTags).toContain('Current Blocked');
      expect(primary.paretoTags).not.toContain('Seasonally Blocked');

      expect(result.diagnostics.length).toBeGreaterThan(0);
      const diagJoined = result.diagnostics.join(' ').toLowerCase();
      expect(diagJoined).toContain('opposing current');
      expect(diagJoined).not.toContain('seasonal blocks');
    });
  });

  describe('GAP-A4: Antimeridian Splitting in buildSailedTrackGeoJSON()', () => {
    it('splits antimeridian-crossing sailed tracks into MultiLineString with zero >180° jumps while keeping non-crossing tracks LineString', () => {
      const antiTrack: RouteTrackPoint[] = [
        { lon: 170, lat: 20 },
        { lon: 176, lat: 21 },
        { lon: -176, lat: 22 },
        { lon: -170, lat: 23 },
      ];

      const sailedAnti = buildSailedTrackGeoJSON(80, antiTrack, [0, 3]);
      expect(sailedAnti.geometry.type).toBe('MultiLineString');
      if (sailedAnti.geometry.type !== 'MultiLineString') {
        throw new Error('Expected MultiLineString');
      }
      expect(sailedAnti.geometry.coordinates).toHaveLength(2);
      for (const segment of sailedAnti.geometry.coordinates) {
        expect(segment.length).toBeGreaterThanOrEqual(2);
        for (let i = 1; i < segment.length; i += 1) {
          expect(Math.abs(segment[i][0] - segment[i - 1][0])).toBeLessThanOrEqual(180);
        }
      }

      const atlanticTrack: RouteTrackPoint[] = [
        { lon: -80, lat: 25 },
        { lon: -70, lat: 35 },
      ];
      const sailedNormal = buildSailedTrackGeoJSON(60, atlanticTrack, [0, 1]);
      expect(sailedNormal.geometry.type).toBe('LineString');
    });
  });

  describe('GAP-A5: avgSogKts Accuracy on Mixed Impassable + Passable Hops', () => {
    it('computes avgSogKts from passable hops only and returns 0 when all hops are impassable', () => {
      const basePassage = {
        ...SAILOR_PASSAGES[0],
        currentAssistKts: 0,
      };
      const catalog: PlannerAnchorage[] = [
        {
          id: 'start',
          legNumber: 1,
          tier: 'featured',
          kind: 'harbor',
          isDeparturePort: true,
          name: 'Start',
          shortName: 'Start',
          lat: 30.0,
          lon: -70.0,
          formattedCoords: '30°00′N, 70°00′W',
          milepostNM: 0,
          zoneLabel: 'Test Zone',
          country: 'US',
        },
        {
          id: 'mid',
          legNumber: 1,
          tier: 'featured',
          kind: 'anchorage',
          name: 'Mid',
          shortName: 'Mid',
          lat: 29.0,
          lon: -70.0, // ~60.0 NM due south (bearing 180°)
          formattedCoords: '29°00′N, 70°00′W',
          milepostNM: 60,
          zoneLabel: 'Test Zone',
          country: 'US',
        },
        {
          id: 'end',
          legNumber: 1,
          tier: 'featured',
          kind: 'harbor',
          name: 'End',
          shortName: 'End',
          lat: 29.0,
          lon: -69.04, // ~50.4 NM due east (bearing 90°)
          formattedCoords: '29°00′N, 69°02′W',
          milepostNM: 110,
          zoneLabel: 'Test Zone',
          country: 'US',
        },
      ];
      const calmConditions: EvaluatedPassageConditions = {
        monthIndex: 5,
        monthShort: 'Jun',
        monthFull: 'June',
        windDirDeg: 0,
        windDirLabel: 'N',
        windMinKts: 0,
        windMaxKts: 0,
        avgWindKts: 0,
        twa: 90,
        tack: 'Starboard',
        pointOfSail: 'Calm / Motoring',
        polarSpeedKts: 0,
        sogKts: 6.8,
        dailyRunNM: 163,
        estimatedDays: 1,
        sailPlan: 'Yanmar 75HP Motor-Cruise',
        heelAngleDeg: 0,
        swellFt: '1–2 ft',
        stormRiskPct: 0,
        verdict: 'optimal',
        seasonalNote: 'Calm motoring test conditions',
        isOptimalMonth: true,
      };

      // +6.5 kt due North current opposes Hop 1 (southbound -> rawSog = 0.3 kt <= 0.5 -> impassable),
      // and is perpendicular (0 kt projection) to Hop 2 (eastbound -> 6.8 kt motoring).
      const mixed = computeCustomRoute(
        basePassage,
        catalog,
        ['start', 'mid', 'end'],
        {},
        calmConditions,
        new Date('2028-06-01T14:00:00Z'),
        {
          vessel: SUR_LA_MER_ENVELOPE,
          currentVector: { uKts: 0, vKts: 6.5 },
        }
      );

      expect(mixed.hops).toHaveLength(2);
      expect(mixed.hops[0].impassableAgainstCurrent).toBe(true);
      expect(mixed.hops[0].sailHours).toBe(0);
      expect(mixed.hops[1].impassableAgainstCurrent).toBe(false);
      expect(mixed.hops[1].sogKts).toBe(6.8);
      expect(mixed.totalNM).toBeGreaterThan(100);
      expect(mixed.avgSogKts).toBe(6.8);

      // Single impassable hop -> avgSogKts must be 0
      const allImpassable = computeCustomRoute(
        basePassage,
        catalog,
        ['start', 'mid'],
        {},
        calmConditions,
        new Date('2028-06-01T14:00:00Z'),
        {
          vessel: SUR_LA_MER_ENVELOPE,
          currentVector: { uKts: 0, vKts: 6.5 },
        }
      );
      expect(allImpassable.totalSailHours).toBe(0);
      expect(allImpassable.avgSogKts).toBe(0);
    });
  });

  describe('GAP-A6: Open-Meteo Empty {} / Array [] Payload Fallback', () => {
    it('returns status: fallback for {} and [] in normalizeOpenMeteoResponses and GET /api/marine-weather', async () => {
      const emptyNorm = normalizeOpenMeteoResponses({
        slug: 'santa-barbara',
        approachId: 'default',
        pointLabel: 'Santa Barbara',
        lat: 34.4,
        lon: -119.69,
        marineJson: {},
        forecastJson: {},
      });
      expect(emptyNorm.status).toBe('fallback');

      const arrayNorm = normalizeOpenMeteoResponses({
        slug: 'santa-barbara',
        approachId: 'default',
        pointLabel: 'Santa Barbara',
        lat: 34.4,
        lon: -119.69,
        marineJson: [] as unknown as Record<string, unknown>,
        forecastJson: [] as unknown as Record<string, unknown>,
      });
      expect(arrayNorm.status).toBe('fallback');

      // Inland Toronto with Open-Meteo {} and buoy 404
      global.fetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('ndbc.noaa.gov')) {
          return new Response('Not Found', { status: 404 });
        }
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as unknown as typeof fetch;

      const inlandRes = await marineWeatherGET(
        new NextRequest('http://localhost:3000/api/marine-weather?nodeId=toronto')
      );
      expect(inlandRes.status).toBe(200);
      const inlandJson = await inlandRes.json();
      expect(inlandJson.status).toBe('fallback');

      // Coastal Santa Barbara with Open-Meteo []
      global.fetch = vi.fn(async () => {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as unknown as typeof fetch;

      const coastalRes = await marineWeatherGET(
        new NextRequest('http://localhost:3000/api/marine-weather?slug=santa-barbara')
      );
      expect(coastalRes.status).toBe(200);
      const coastalJson = await coastalRes.json();
      expect(coastalJson.status).toBe('fallback');
    });
  });

  describe('GAP-A7: Non-Finite Input & Vessel Override Guards in calculateProvisioningPlan()', () => {
    it('replaces NaN and ±Infinity inputs/overrides with safe finite defaults across all fields', () => {
      const plan = calculateProvisioningPlan(
        {
          crewCount: Number.NaN,
          passageDays: Number.POSITIVE_INFINITY,
          safetyMarginDays: Number.NEGATIVE_INFINITY,
          dailyWaterPerPersonLiters: Number.NaN,
          watermakerHoursPerDay: Number.POSITIVE_INFINITY,
          motoringPercentage: Number.NaN,
          dailyCaloriesPerPerson: Number.NEGATIVE_INFINITY,
        },
        {
          freshWaterCapacityLiters: Number.NaN,
          watermakerRateLph: Number.POSITIVE_INFINITY,
          fuelCapacityTotalLiters: Number.NaN,
          fuelUsableLiters: Number.POSITIVE_INFINITY,
          fuelBurnLph: Number.NaN,
          cruisingMotorSpeedKts: Number.NEGATIVE_INFINITY,
        }
      );

      const numericValues = [
        plan.crewCount,
        plan.passageDays,
        plan.totalDaysWithReserve,
        ...Object.values(plan.water),
        ...Object.values(plan.fuel),
        ...Object.values(plan.nutrition),
      ];
      for (const val of numericValues) {
        expect(Number.isFinite(val)).toBe(true);
      }
      expect(plan.crewCount).toBe(4);
      expect(plan.fuel.burnRateLitersPerHour).toBe(3.8);
      expect(plan.fuel.cruisingSpeedKts).toBe(6.8);
    });
  });

  describe('Bonus Alias: Saint Martin Resolution', () => {
    it('resolves "Saint Martin" cleanly to st-martin NavNode', () => {
      const res = resolveDestinationQuery('Saint Martin', NAV_NODES, BASIN_REGISTRY);
      expect(res).not.toBeNull();
      expect(res?.nodeId).toBe('st-martin');
    });
  });

  describe('GAP-B1: Live Supabase GET /api/roster Custom Scenario Port Slug Parity', () => {
    it('resolves actual destination NavNode IDs ("halifax") for custom scenarios by slug and UUID in live Supabase mode', async () => {
      const customUuid = '11111111-2222-4333-8444-555555555555';
      const crewUuid = 'bbbbbbbb-2222-4222-8222-222222222222';
      const mockDb = createStatefulSupabaseMock({
        crewAccounts: [
          {
            id: crewUuid,
            handle: 'maya',
            display_name: 'Maya Lin',
            is_skipper: false,
            avatar_color: '#1B576E',
            created_at: '2026-12-20T00:00:00Z',
            password_hash: 'scrypt$secret$hash',
            email: 'maya@example.com',
          },
        ],
        scenarios: [
          {
            id: customUuid,
            slug: 'miami-halifax-custom',
            crew_id: crewUuid,
            title: 'Miami to Halifax Custom',
            description: 'Gulf Stream sprint',
            vessel_profile_id: 'jeanneau-so-49',
            origin_node_id: 'miami',
            destination_node_id: 'halifax',
            corridor_refs: [
              { edgeId: 'miami-to-halifax-offshore', direction: 'forward' },
            ],
            layovers: [],
            start_date: '2028-05-18',
            naming_mode: 'dual',
            is_official: false,
            created_at: '2026-12-20T00:00:00Z',
            updated_at: '2026-12-20T00:00:00Z',
          },
        ],
        legRegistrations: [
          {
            crew_id: crewUuid,
            voyage_id: 'miami-halifax-custom',
            leg_number: 1,
            status: 'interested',
            participation_role: 'sail_crew',
            party_size: 2,
            note: 'Ready for Gulf Stream!',
            updated_at: '2026-12-21T00:00:00Z',
          },
          {
            crew_id: crewUuid,
            voyage_id: customUuid,
            leg_number: 1,
            status: 'confirmed',
            participation_role: 'sail_crew',
            party_size: 2,
            note: 'Confirmed via UUID!',
            updated_at: '2026-12-21T01:00:00Z',
          },
        ],
      });

      vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
        mockDb.client as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>
      );

      const bySlugRes = await rosterGET(
        makeReq('http://localhost:3000/api/roster?voyageId=miami-halifax-custom', 'GET')
      );
      expect(bySlugRes.status).toBe(200);
      const bySlugJson = await bySlugRes.json();
      expect(bySlugJson.fallback).toBe(false);
      expect(bySlugJson.count).toBe(1);
      expect(bySlugJson.entries[0].port_slugs).toEqual(['halifax']);

      const byUuidRes = await rosterGET(
        makeReq(`http://localhost:3000/api/roster?voyageId=${customUuid}`, 'GET')
      );
      expect(byUuidRes.status).toBe(200);
      const byUuidJson = await byUuidRes.json();
      expect(byUuidJson.fallback).toBe(false);
      expect(byUuidJson.count).toBe(1);
      expect(byUuidJson.entries[0].port_slugs).toEqual(['halifax']);
    });
  });

  describe('GAP-B2 & GAP-B3: URL Hydration Default Start Dates & Saved Scenario Restoration', () => {
    it('hydrates /voyages?origin=miami&dest=toronto to 2028-05-18 (PASS) and gibraltar->toronto to 2027-11-15', () => {
      const miamiToronto = resolveInitialVoyageHydration({
        origin: 'miami',
        dest: 'toronto',
      });
      expect(miamiToronto.originNodeId).toBe('miami');
      expect(miamiToronto.destinationNodeId).toBe('toronto');
      expect(miamiToronto.startDateIso).toBe('2028-05-18');
      expect(miamiToronto.activePresetId).toBe('fl-to-toronto-seaway');
      expect(miamiToronto.pendingSavedScenarioParam).toBeNull();

      const tl = computeVoyageTimeline(
        miamiToronto.initialPreset,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        miamiToronto.startDateIso
      );
      expect(tl.overallVerdict).toBe('PASS');

      const gibraltarToronto = resolveInitialVoyageHydration({
        origin: 'gibraltar',
        dest: 'toronto',
      });
      expect(gibraltarToronto.originNodeId).toBe('gibraltar');
      expect(gibraltarToronto.destinationNodeId).toBe('toronto');
      expect(gibraltarToronto.startDateIso).toBe(
        VOYAGE_C1_SCENARIO.defaultStartDateIso
      );
      expect(gibraltarToronto.activePresetId).toBe('gibraltar-to-toronto-trades');
    });

    it('preserves pending saved UUID in URL hydration and restores shoal-cruiser-32 vessel profile (CAUTION vs Sur La Mer BLOCKED)', () => {
      const savedUuid = '99999999-8888-4777-8666-555555555555';
      const hydrated = resolveInitialVoyageHydration({
        scenario: savedUuid,
        origin: 'miami',
        dest: 'norfolk-va',
        start: '2028-05-20',
      });
      expect(hydrated.pendingSavedScenarioParam).toBe(savedUuid);
      expect(hydrated.activePresetId).toBeNull();

      const savedSummary: SavedScenarioSummary = {
        id: savedUuid,
        slug: 'shoal-icw-delivery',
        title: 'Shoal Cruiser ICW Delivery',
        description: 'Miami to Norfolk inside the ICW',
        vesselProfileId: 'shoal-cruiser-32',
        authorHandle: 'maya',
        authorDisplayName: 'Maya Lin',
        originNodeId: 'miami',
        destinationNodeId: 'norfolk-va',
        corridorRefs: [{ edgeId: 'miami-to-norfolk-icw', direction: 'forward' }],
        layovers: [],
        startDate: '2028-05-20',
        namingMode: 'us-federal',
        isOfficial: false,
      };

      const restored = buildVoyageScenarioFromSaved(savedSummary);
      expect(restored.vesselKey).toBe('shoal-cruiser');
      expect(restored.scenario.vesselProfileId).toBe('shoal-cruiser-32');

      const shoalVessel = getVesselProfileByKey(restored.vesselKey);
      expect(shoalVessel.id).toBe(SHOAL_CRUISER_ENVELOPE.id);

      const shoalTl = computeVoyageTimeline(
        restored.scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        shoalVessel,
        restored.safeStartDate
      );
      expect(shoalTl.overallVerdict).toBe('CAUTION');

      const slmTl = computeVoyageTimeline(
        restored.scenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        restored.safeStartDate
      );
      expect(slmTl.overallVerdict).toBe('BLOCKED');
    });
  });

  describe('GAP-B4: Multi-Leg GPX 1.1 & Float Plan Departure Date Synchronization', () => {
    it('syncs <surLaMer:startDate> in GPX 1.1 export to activeTimeline start date matching Float Plan', () => {
      const selectedDate = '2029-06-10';
      const timeline = computeVoyageTimeline(
        VOYAGE_B1_SCENARIO,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        selectedDate
      );
      const ledger = computeVoyageRegulatoryLedger(
        VOYAGE_B1_SCENARIO,
        NAV_NODE_MAP,
        CORRIDOR_EDGE_MAP,
        SUR_LA_MER_ENVELOPE
      );

      const syncedScenario = buildScenarioForGpxExport(VOYAGE_B1_SCENARIO, timeline);
      const gpxXml = generateMultiLegVoyageGpx(
        syncedScenario,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE
      );
      const floatPlanText = generateMultiLegFloatPlanText(
        VOYAGE_B1_SCENARIO,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        timeline,
        ledger
      );

      expect(gpxXml).toContain(`<surLaMer:startDate>${selectedDate}</surLaMer:startDate>`);
      expect(gpxXml).not.toContain('<surLaMer:startDate>2028-05-18</surLaMer:startDate>');
      expect(floatPlanText).toMatch(new RegExp(`Departure Date:\\s+${selectedDate}`));
    });
  });

  describe('GAP-B5: St. Lawrence Fuel Advisory Copy on Sub-Routes vs. Full 415 NM Seaway', () => {
    it('uses accurate endpoints and "covering" copy for 140 NM Quebec City -> Montreal sub-route while warning on full 415 NM stretch', () => {
      const subRouteScenario: VoyageScenario = {
        id: 'qc-to-mtl-subroute',
        slug: 'qc-to-mtl-subroute',
        title: 'Quebec City to Montreal',
        tagline: 'Single St. Lawrence river hop',
        vesselProfileId: SUR_LA_MER_ENVELOPE.id,
        originNodeId: 'quebec-city',
        destinationNodeId: 'montreal',
        defaultStartDateIso: '2028-06-15',
        corridorRefs: [{ edgeId: 'quebec-city-to-montreal', direction: 'forward' }],
        layovers: [],
        bounds: { lonMin: -74, lonMax: -70, latMin: 45, latMax: 47 },
      };

      const subAdvisory = computeStLawrenceFuelAdvisory(
        subRouteScenario,
        SUR_LA_MER_ENVELOPE
      );
      expect(subAdvisory).not.toBeNull();
      expect(subAdvisory!.totalChannelNM).toBe(140);
      expect(subAdvisory!.fuelRange.exceedsRange).toBe(false);
      expect(subAdvisory!.stretchStartName).toBe('Québec City');
      expect(subAdvisory!.stretchEndName).toBe('Montréal');
      expect(subAdvisory!.rangeComparisonText).toContain('covering the 140 NM');
      expect(subAdvisory!.rangeComparisonText).not.toContain('shorter than');
      expect(subAdvisory!.rangeComparisonText).not.toContain('Tadoussac → Kingston');

      const fullAdvisory = computeStLawrenceFuelAdvisory(
        VOYAGE_B1_SCENARIO,
        SUR_LA_MER_ENVELOPE
      );
      expect(fullAdvisory).not.toBeNull();
      expect(fullAdvisory!.totalChannelNM).toBe(415);
      expect(fullAdvisory!.fuelRange.exceedsRange).toBe(true);
      expect(fullAdvisory!.stretchStartName).toBe('Tadoussac');
      expect(fullAdvisory!.stretchEndName).toBe('Kingston');
      expect(fullAdvisory!.rangeComparisonText).toContain(
        'shorter than the 415 NM Tadoussac → Kingston stretch'
      );
    });
  });

  describe('GAP-B6: Live Supabase CRUD, RBAC & Postgres Error Branches for /api/voyages/scenarios{,/[id]}', () => {
    const ownerId = 'c1111111-1111-4111-8111-111111111111';
    const otherCrewId = 'c2222222-2222-4222-8222-222222222222';
    const skipperId = 'c3333333-3333-4333-8333-333333333333';

    const validTorontoPayload = {
      title: 'Live Supabase Miami to Lake America',
      slug: 'live-sb-miami-toronto-2028',
      description: 'Live Supabase path verification',
      vesselProfileId: 'jeanneau-so-49',
      originNodeId: 'miami',
      destinationNodeId: 'toronto',
      corridorRefs: [
        { edgeId: 'miami-to-halifax-offshore', direction: 'forward' as const },
        { edgeId: 'halifax-to-cabot-strait', direction: 'forward' as const },
        { edgeId: 'cabot-to-tadoussac', direction: 'forward' as const },
        { edgeId: 'tadoussac-to-quebec-city', direction: 'forward' as const },
        { edgeId: 'quebec-city-to-montreal', direction: 'forward' as const },
        { edgeId: 'montreal-to-kingston-seaway', direction: 'forward' as const },
        { edgeId: 'kingston-to-toronto', direction: 'forward' as const },
      ],
      layovers: [],
      startDate: '2028-05-18',
      namingMode: 'dual' as const,
    };

    it('exercises full live Supabase POST/GET/GET[id]/PATCH/DELETE lifecycle with RBAC, alias filter, PII redaction, and 23505/22P02 error codes', async () => {
      const mockDb = createStatefulSupabaseMock({
        crewAccounts: [
          {
            id: ownerId,
            handle: 'elena',
            display_name: 'Elena Vance',
            is_skipper: false,
            avatar_color: '#1B576E',
            created_at: '2026-12-20T00:00:00Z',
            password_hash: 'scrypt$owner-salt$supersecret',
            email: 'elena@private.local',
          },
          {
            id: otherCrewId,
            handle: 'marco',
            display_name: 'Marco Polo',
            is_skipper: false,
            avatar_color: '#D84F29',
            created_at: '2026-12-20T00:00:00Z',
            password_hash: 'scrypt$other-salt$supersecret',
            email: 'marco@private.local',
          },
          {
            id: skipperId,
            handle: 'kevin',
            display_name: 'Skipper Kevin',
            is_skipper: true,
            avatar_color: '#8C6B2C',
            created_at: '2026-12-20T00:00:00Z',
            password_hash: 'scrypt$skipper-salt$supersecret',
            email: 'kevin@private.local',
          },
        ],
      });

      vi.spyOn(supabaseServer, 'getSupabaseServerClient').mockReturnValue(
        mockDb.client as unknown as ReturnType<typeof supabaseServer.getSupabaseServerClient>
      );

      const ownerCookie = makeCrewCookie(ownerId, 'elena');
      const otherCookie = makeCrewCookie(otherCrewId, 'marco');
      const skipperCookie = makeCrewCookie(skipperId, 'kevin');

      // 1. Non-skipper attempting isOfficial: true -> 403
      const officialForbid = await scenariosPOST(
        makeReq(
          'http://localhost:3000/api/voyages/scenarios',
          'POST',
          { ...validTorontoPayload, isOfficial: true },
          { cookie: ownerCookie, ip: '10.60.0.1' }
        )
      );
      expect(officialForbid.status).toBe(403);

      // 2. Owner creates scenario -> 201, fallback: false
      const createRes = await scenariosPOST(
        makeReq(
          'http://localhost:3000/api/voyages/scenarios',
          'POST',
          validTorontoPayload,
          { cookie: ownerCookie, ip: '10.60.0.2' }
        )
      );
      expect(createRes.status).toBe(201);
      const createJson = await createRes.json();
      expect(createJson.fallback).toBe(false);
      expect(createJson.scenario.slug).toBe(validTorontoPayload.slug);
      const createdId = createJson.scenario.id as string;

      // 3. Duplicate slug -> Postgres 23505 mapped to 409
      const dupRes = await scenariosPOST(
        makeReq(
          'http://localhost:3000/api/voyages/scenarios',
          'POST',
          validTorontoPayload,
          { cookie: ownerCookie, ip: '10.60.0.3' }
        )
      );
      expect(dupRes.status).toBe(409);

      // Create a second scenario for duplicate-slug PATCH test
      const secondRes = await scenariosPOST(
        makeReq(
          'http://localhost:3000/api/voyages/scenarios',
          'POST',
          {
            ...validTorontoPayload,
            title: 'Second Custom Route',
            slug: 'second-custom-slug',
          },
          { cookie: ownerCookie, ip: '10.60.0.4' }
        )
      );
      expect(secondRes.status).toBe(201);
      const secondId = (await secondRes.json()).scenario.id as string;

      // 4. GET /api/voyages/scenarios?dest=Lake America -> alias-aware filter, fallback: false, zero PII
      const listRes = await scenariosGET(
        makeReq(
          'http://localhost:3000/api/voyages/scenarios?dest=Lake%20America',
          'GET'
        )
      );
      expect(listRes.status).toBe(200);
      const listRaw = await listRes.text();
      expect(listRaw).not.toContain('password_hash');
      expect(listRaw).not.toContain('scrypt$');
      expect(listRaw).not.toContain('elena@private.local');
      const listJson = JSON.parse(listRaw);
      expect(listJson.fallback).toBe(false);
      expect(listJson.scenarios.some((s: { id: string }) => s.id === createdId)).toBe(true);

      // 5. GET /api/voyages/scenarios/[id] -> 200 found, 404 missing, 22P02 -> 400
      const getFound = await scenarioGET(
        makeReq(`http://localhost:3000/api/voyages/scenarios/${createdId}`, 'GET'),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(getFound.status).toBe(200);
      const getFoundJson = await getFound.json();
      expect(getFoundJson.fallback).toBe(false);
      expect(getFoundJson.scenario.id).toBe(createdId);

      const missingUuid = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
      const getMissing = await scenarioGET(
        makeReq(`http://localhost:3000/api/voyages/scenarios/${missingUuid}`, 'GET'),
        { params: Promise.resolve({ id: missingUuid }) }
      );
      expect(getMissing.status).toBe(404);

      mockDb.setForceLookupErrorCode('22P02');
      const getBadSyntax = await scenarioGET(
        makeReq(`http://localhost:3000/api/voyages/scenarios/${createdId}`, 'GET'),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(getBadSyntax.status).toBe(400);
      mockDb.setForceLookupErrorCode(null);

      // 6. PATCH /api/voyages/scenarios/[id]
      // 6a. Non-owner -> 403
      const patchNonOwner = await scenarioPATCH(
        makeReq(
          `http://localhost:3000/api/voyages/scenarios/${createdId}`,
          'PATCH',
          { title: 'Hijacked Title' },
          { cookie: otherCookie, ip: '10.60.0.5' }
        ),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(patchNonOwner.status).toBe(403);

      // 6b. Non-skipper setting isOfficial: false -> 403
      const patchNonSkipperOfficial = await scenarioPATCH(
        makeReq(
          `http://localhost:3000/api/voyages/scenarios/${createdId}`,
          'PATCH',
          { isOfficial: false },
          { cookie: ownerCookie, ip: '10.60.0.6' }
        ),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(patchNonSkipperOfficial.status).toBe(403);

      // 6c. Disconnected merged chain -> 400
      const patchDisconnected = await scenarioPATCH(
        makeReq(
          `http://localhost:3000/api/voyages/scenarios/${createdId}`,
          'PATCH',
          { destinationNodeId: 'gibraltar' },
          { cookie: ownerCookie, ip: '10.60.0.7' }
        ),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(patchDisconnected.status).toBe(400);

      // 6d. Duplicate slug 23505 -> 409
      const patchDupSlug = await scenarioPATCH(
        makeReq(
          `http://localhost:3000/api/voyages/scenarios/${secondId}`,
          'PATCH',
          { slug: validTorontoPayload.slug },
          { cookie: ownerCookie, ip: '10.60.0.8' }
        ),
        { params: Promise.resolve({ id: secondId }) }
      );
      expect(patchDupSlug.status).toBe(409);

      // 6e. Skipper setting isOfficial: true -> 200, fallback: false
      const patchSkipperOfficial = await scenarioPATCH(
        makeReq(
          `http://localhost:3000/api/voyages/scenarios/${createdId}`,
          'PATCH',
          { isOfficial: true, title: 'Official Miami to Lake America' },
          { cookie: skipperCookie, ip: '10.60.0.9' }
        ),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(patchSkipperOfficial.status).toBe(200);
      const patchSkipperJson = await patchSkipperOfficial.json();
      expect(patchSkipperJson.fallback).toBe(false);
      expect(patchSkipperJson.scenario.isOfficial).toBe(true);
      expect(patchSkipperJson.scenario.title).toBe('Official Miami to Lake America');

      // 7. DELETE /api/voyages/scenarios/[id]
      // 7a. Non-owner -> 403
      const delNonOwner = await scenarioDELETE(
        makeReq(
          `http://localhost:3000/api/voyages/scenarios/${createdId}`,
          'DELETE',
          undefined,
          { cookie: otherCookie, ip: '10.60.0.10' }
        ),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(delNonOwner.status).toBe(403);

      // 7b. Owner -> 200, fallback: false, removed: true
      const delOwner = await scenarioDELETE(
        makeReq(
          `http://localhost:3000/api/voyages/scenarios/${createdId}`,
          'DELETE',
          undefined,
          { cookie: ownerCookie, ip: '10.60.0.11' }
        ),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(delOwner.status).toBe(200);
      const delOwnerJson = await delOwner.json();
      expect(delOwnerJson.fallback).toBe(false);
      expect(delOwnerJson.removed).toBe(true);
      expect(delOwnerJson.deletedId).toBe(createdId);

      // 7c. Subsequent GET -> 404
      const getAfterDelete = await scenarioGET(
        makeReq(`http://localhost:3000/api/voyages/scenarios/${createdId}`, 'GET'),
        { params: Promise.resolve({ id: createdId }) }
      );
      expect(getAfterDelete.status).toBe(404);
    });
  });
});
