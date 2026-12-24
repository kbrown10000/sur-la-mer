import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  REPO_ROOT,
  loadModule,
  resetAllFallbackStores,
  restoreOriginalFetch,
  makeJsonRequest,
  signupAndGetCookie,
  extractScenarioList,
  MIAMI_TO_TORONTO_SEAWAY_REFS,
  buildMockOpenMeteoFetch,
} from './helpers/e2e-harness.mjs';

describe('Tier 4 — Real-World End-to-End Expedition Scenarios', () => {
  beforeEach(async () => {
    await resetAllFallbackStores();
  });

  afterEach(() => {
    restoreOriginalFetch();
  });

  it('Scenario 1 — Flagship Expedition (sb-to-amalfi-2027): 9,350 NM, 12 ports, 11 legs, GeoJSON, weather, and collaborative workflow with zero regression', async () => {
    const { CANONICAL_PORTS } = await loadModule('@/data/ports');
    const { SAILOR_PASSAGES } = await loadModule('@/data/sailor-passages');
    const { FLAGSHIP_VOYAGE_SCENARIO } = await loadModule('@/data/network/flagship-adapter');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
    const { buildPlannedRouteGeoJSON, buildBoatFeatureGeoJSON } = await loadModule('@/lib/globe-geojson');
    const { GET: weatherGET } = await loadModule('@/app/api/marine-weather/route');
    const { GET: stateGET } = await loadModule('@/app/api/passages/state/route');
    const { POST: planPOST } = await loadModule('@/app/api/passages/plans/route');

    expect(CANONICAL_PORTS).toHaveLength(12);
    expect(SAILOR_PASSAGES).toHaveLength(11);

    const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
    const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));
    const timeline = computeVoyageTimeline(
      FLAGSHIP_VOYAGE_SCENARIO,
      edgeMap,
      nodeMap,
      SUR_LA_MER_ENVELOPE,
      FLAGSHIP_VOYAGE_SCENARIO.defaultStartDateIso
    );
    expect(timeline.totalDistanceNM).toBe(9350);
    expect(timeline.legs).toHaveLength(11);
    expect(timeline.hasPhysicalBlock).toBe(false);

    const routeGeo = buildPlannedRouteGeoJSON();
    expect(routeGeo.geometry.coordinates.length).toBeGreaterThan(20);
    const midBoat = buildBoatFeatureGeoJSON(550);
    expect(midBoat.properties.leg).toBe(5);

    const { fetchFn } = buildMockOpenMeteoFetch();
    global.fetch = fetchFn;
    const wxRes = await weatherGET(makeJsonRequest('/api/marine-weather?slug=santa-barbara'));
    expect(wxRes.status).toBe(200);
    expect((await wxRes.json()).status).toBe('live');

    const { cookie } = await signupAndGetCookie({ handle: 'flagshipcrew', displayName: 'Flagship Crew' });
    const createPlan = await planPOST(
      makeJsonRequest('/api/passages/plans', {
        method: 'POST',
        cookie,
        body: {
          legNumber: 1,
          title: 'Baja Cruiser Classic',
          startStopId: 'santa-barbara-harbor',
          endStopId: 'medano-bay-cabo',
          selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
          monthIndex: 9,
        },
      })
    );
    expect(createPlan.status).toBe(201);

    const state = await (await stateGET(makeJsonRequest('/api/passages/state?leg=1'))).json();
    expect(state.state.plans.some((p) => p.title === 'Baja Cruiser Classic')).toBe(true);
  });

  it('Scenario 2 — Voyage A (Santa Barbara -> Lake America / Toronto & Gulf of America): alias resolution, A2 7,082 NM PASS vs A3 Mast-Down, ACP 4352 + CBSA ledger & GPX', async () => {
    const { resolveDestinationQuery, formatJurisdictionalName } = await loadModule('@/lib/alias-resolver');
    const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
    const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
    const { generateMultiLegVoyageGpx, MANDATORY_GPX_DISCLAIMER } = await loadModule('@/lib/nautical-gpx');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const lakeMatch = resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY);
    expect(JSON.stringify(lakeMatch)).toContain('lake-ontario');
    const lakeBasin = BASIN_REGISTRY.find((b) => b.id === 'lake-ontario');
    expect(formatJurisdictionalName(lakeBasin, 'dual')).toBe('Lake Ontario (NOAA: Lake America)');

    const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
    const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));
    const a2 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'sb-to-lake-america-seaway');
    const timeline = computeVoyageTimeline(a2, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, a2.defaultStartDateIso);
    expect(timeline.totalDistanceNM).toBe(7082);
    expect(timeline.overallVerdict).toBe('PASS');
    expect(timeline.mastUnstepRequired).toBe(false);

    const search = findNavigableRoutes(
      { originNodeId: 'santa-barbara', destinationNodeId: 'toronto', startDateIso: '2027-10-28', mode: 'compare-all' },
      { nodes: nodeMap, edges: edgeMap },
      SUR_LA_MER_ENVELOPE
    );
    expect(search.candidates.some((c) => !c.mastUnstepRequired)).toBe(true);
    expect(search.candidates.some((c) => c.mastUnstepRequired)).toBe(true);
    expect(search.rejectedCorridors.some((r) => r.edgeId === 'miami-to-norfolk-icw')).toBe(true);
    expect(search.rejectedCorridors.some((r) => r.edgeId === 'catskill-to-montreal-champlain-chambly')).toBe(true);

    const ledger = computeVoyageRegulatoryLedger(a2, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
    expect(JSON.stringify(ledger)).toContain('3975');
    expect(JSON.stringify(ledger)).toContain('2940');
    expect(JSON.stringify(ledger)).toContain('1-888-226-7277');

    const resolvedEdges = a2.corridorRefs.map((r) => edgeMap.get(r.edgeId)).filter(Boolean);
    const gpx = generateMultiLegVoyageGpx(a2, resolvedEdges, NAV_NODES, SUR_LA_MER_ENVELOPE);
    expect(gpx).toContain(MANDATORY_GPX_DISCLAIMER);
    expect(gpx).toContain('<rte>');
  });

  it('Scenario 3 — Voyage B (Florida -> Toronto): B1 Seaway 2,620 NM PASS vs B2 Erie/Oswego 1,468 NM CONDITIONAL_MAST_DOWN vs B3 ICW/Chambly BLOCKED + Halifax & Toronto weather', async () => {
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
    const { GET: weatherGET } = await loadModule('@/app/api/marine-weather/route');

    const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
    const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

    const b1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
    const b2 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-erie');

    const tB1 = computeVoyageTimeline(b1, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, b1.defaultStartDateIso);
    const tB2 = computeVoyageTimeline(b2, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, b2.defaultStartDateIso);

    expect(tB1.totalDistanceNM).toBe(2620);
    expect(tB1.totalLocks).toBe(7);
    expect(tB1.overallVerdict).toBe('PASS');

    expect(tB2.totalDistanceNM).toBe(1468);
    expect(tB2.totalLocks).toBe(30);
    expect(tB2.overallVerdict).toBe('CONDITIONAL_MAST_DOWN');

    const search = findNavigableRoutes(
      { originNodeId: 'miami', destinationNodeId: 'toronto', startDateIso: '2028-05-15', mode: 'compare-all' },
      { nodes: nodeMap, edges: edgeMap },
      SUR_LA_MER_ENVELOPE
    );
    expect(search.rejectedCorridors.some((r) => r.edgeId === 'miami-to-norfolk-icw')).toBe(true);
    expect(search.rejectedCorridors.some((r) => r.edgeId === 'catskill-to-montreal-champlain-chambly')).toBe(true);

    const { fetchFn } = buildMockOpenMeteoFetch({ buoyOk: false });
    global.fetch = fetchFn;
    const halifaxWx = await (await weatherGET(makeJsonRequest('/api/marine-weather?nodeId=halifax'))).json();
    const torontoWx = await (await weatherGET(makeJsonRequest('/api/marine-weather?nodeId=toronto'))).json();
    expect(halifaxWx.marineMode).toBe('ocean-marine');
    expect(['inland-wind-only', 'inland-buoy']).toContain(torontoWx.marineMode);
  });

  it('Scenario 4 — Voyage C (Gibraltar -> Atlantic -> Toronto): C1 Trade-Wind + st-martin Winter Layover (6,600 NM, 2 years, PASS) + reverse Gibraltar tactics', async () => {
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
    const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
    const { projectCurrentAlongPolyline } = await loadModule('@/lib/corridor-physics');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
    const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

    const c1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'gibraltar-to-toronto-trades');
    const timeline = computeVoyageTimeline(c1, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, c1.defaultStartDateIso);

    expect(timeline.totalDistanceNM).toBe(6600);
    expect(timeline.overallVerdict).toBe('PASS');
    expect(timeline.spansCalendarYears.length).toBeGreaterThanOrEqual(2);
    expect(timeline.layovers.some((l) => l.nodeId === 'st-martin')).toBe(true);

    const gibEdge = edgeMap.get('gibraltar-to-canaries');
    expect(projectCurrentAlongPolyline(gibEdge.currentVector, gibEdge.waypoints, 'forward')).toBeLessThan(0);
    expect(gibEdge.constraints.tidalGateRequired).toBe(true);
    expect(gibEdge.constraints.hazardTags).toContain('orca-contour');

    // Pathfinder also discovers C1 dynamically without manual layover
    const search = findNavigableRoutes(
      { originNodeId: 'gibraltar', destinationNodeId: 'toronto', startDateIso: '2027-11-15', mode: 'compare-all' },
      { nodes: nodeMap, edges: edgeMap },
      SUR_LA_MER_ENVELOPE
    );
    expect(search.candidates[0].overallVerdict).not.toBe('BLOCKED');
  });

  it('Scenario 5 — Great Lakes Stretch (Toronto -> Welland Canal -> Chicago): 786 NM Mast-Up PASS, 8 Welland locks, Sep 28-Oct 2 gap block, Chicago inland weather', async () => {
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
    const { GET: weatherGET } = await loadModule('@/app/api/marine-weather/route');

    const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
    const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

    const search = findNavigableRoutes(
      { originNodeId: 'toronto', destinationNodeId: 'chicago-monroe', startDateIso: '2028-07-15', mode: 'mast-up-only' },
      { nodes: nodeMap, edges: edgeMap },
      SUR_LA_MER_ENVELOPE
    );
    expect(search.candidates.length).toBeGreaterThanOrEqual(1);
    const best = search.candidates[0];
    expect(best.totalDistanceNM).toBe(786); // 26 + 760
    expect(best.totalLocks).toBe(8);
    expect(best.overallVerdict).toBe('PASS');

    // Welland Sep 28-Oct 2 closed gap
    const wellandEdge = edgeMap.get('welland-to-chicago');
    const gapRes = evaluateCorridorFeasibility(
      wellandEdge,
      SUR_LA_MER_ENVELOPE,
      new Date('2028-09-29T00:00:00Z'),
      new Date('2028-09-30T00:00:00Z')
    );
    expect(gapRes.verdict).toBe('BLOCKED');
    expect(gapRes.findings.some((f) => f.code === 'LOCK_SEASON_CLOSED')).toBe(true);

    const { fetchFn, calls } = buildMockOpenMeteoFetch({ buoyOk: false });
    global.fetch = fetchFn;
    const chicagoWx = await (
      await weatherGET(makeJsonRequest('/api/marine-weather?nodeId=chicago-monroe'))
    ).json();
    expect(['inland-wind-only', 'inland-buoy']).toContain(chicagoWx.marineMode);
    expect(calls.some((u) => u.includes('/v1/marine'))).toBe(false);
  });

  it('Scenario 6 — Multi-Voyage Crew Collaboration Lifecycle: signup, scenario CRUD, official pinning, cross-voyage registration isolation, logbook, zero PII leaks', async () => {
    const { POST: scenarioPOST, GET: scenarioGET } = await loadModule('@/app/api/voyages/scenarios/route');
    const { PATCH: scenarioPATCH } = await loadModule('@/app/api/voyages/scenarios/[id]/route');
    const { PUT: regPUT } = await loadModule('@/app/api/legs/registrations/route');
    const { GET: rosterGET } = await loadModule('@/app/api/roster/route');
    const { POST: logPOST } = await loadModule('@/app/api/logbook/route');

    const { cookie: kevinCookie } = await signupAndGetCookie({ handle: 'kevin', displayName: 'Captain Kevin', ip: '10.70.0.1' });
    const { cookie: sarahCookie } = await signupAndGetCookie({ handle: 'sarah', displayName: 'Sarah', ip: '10.70.0.2' });

    const created = await scenarioPOST(
      makeJsonRequest('/api/voyages/scenarios', {
        method: 'POST',
        cookie: sarahCookie,
        body: {
          slug: 'summer-seaway-expedition',
          title: 'Summer Seaway Expedition',
          originNodeId: 'miami',
          destinationNodeId: 'toronto',
          startDate: '2028-05-15',
          namingMode: 'dual',
          corridorRefs: MIAMI_TO_TORONTO_SEAWAY_REFS,
          layovers: [],
        },
      })
    );
    expect(created.status).toBe(201);
    const id = (await created.json()).scenario.id;

    // Skipper pins Sarah's scenario official
    const pinned = await scenarioPATCH(
      makeJsonRequest(`/api/voyages/scenarios/${id}`, {
        method: 'PATCH',
        cookie: kevinCookie,
        body: { isOfficial: true },
      }),
      { params: Promise.resolve({ id }) }
    );
    expect(pinned.status).toBe(200);

    // Sarah registers on Toronto Seaway Leg 1 with privateNote
    const reg = await regPUT(
      makeJsonRequest('/api/legs/registrations', {
        method: 'PUT',
        cookie: sarahCookie,
        body: {
          voyageId: 'fl-to-toronto-seaway',
          legNumber: 1,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 1,
          privateNote: 'SECRET-EMERGENCY-CONTACT-555-9999',
        },
      })
    );
    expect(reg.status).toBe(200);

    // Logbook dispatch at Toronto > 12,000 NM
    const log = await logPOST(
      makeJsonRequest('/api/logbook', {
        method: 'POST',
        body: {
          title: 'John Quay Berthing Report',
          author: 'Captain Kevin',
          category: 'harbor-dispatch',
          locationLabel: 'Toronto Harbour',
          formattedCoords: "43°38.18'N, 079°23.49'W",
          cumulativeNM: 14200,
          windTelemetry: '10 kt W',
          seaState: 'Calm harbour',
          barometerHpa: 1017,
          summary: 'Secured along John Quay with 30A/50A shore power verified.',
          body: 'Marina Quay West north wall had shore power advisories so we berthed cleanly at John Quay.',
          portSlug: 'toronto',
        },
      })
    );
    expect(log.status).toBe(201);

    // Verify public outputs leak ZERO PII / hashes / privateNotes
    const scenarioText = await (await scenarioGET(makeJsonRequest('/api/voyages/scenarios'))).text();
    const rosterText = await (await rosterGET()).text();
    for (const payload of [scenarioText, rosterText]) {
      expect(payload).not.toContain('passwordHash');
      expect(payload).not.toContain('scrypt$');
      expect(payload).not.toContain('SECRET-EMERGENCY-CONTACT-555-9999');
    }
    expect(rosterText).not.toContain('Sarah'); // Toronto leg reg does not leak onto flagship roster
  });

  it('Scenario 7 — /voyages UI & Navigation Contract Integrity: page, 5 components, compare-all default, cooperativeGestures, zero nested <main>, and flagship regexes', async () => {
    const pageSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/app/voyages/page.tsx'), 'utf-8');
    expect(pageSrc).toMatch(/export\s+default\s+(async\s+)?function/);
    expect(pageSrc).not.toMatch(/<main[\s>]/i);

    const modelerSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/voyages/VoyageModelerClient.tsx'),
      'utf-8'
    );
    expect(modelerSrc).toContain('compare-all');

    const mapSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/voyages/VoyageCorridorMap.tsx'),
      'utf-8'
    );
    expect(mapSrc).toContain('cooperativeGestures: true');

    const navSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/navigation/Navbar.tsx'),
      'utf-8'
    );
    expect(navSrc).toContain('/voyages');

    const passagesSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/passages/PassagesWorkbenchClient.tsx'),
      'utf-8'
    );
    expect(passagesSrc).toContain('/voyages');

    const globeSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/home/SatelliteGlobeMap.tsx'),
      'utf-8'
    );
    expect(globeSrc).toContain('onWebGLErrorRef');
    expect(globeSrc).toContain('cooperativeGestures: true');
    expect(globeSrc).toContain('}, [activePortIndex, isMapLoaded]);');
  });

  it('Scenario 8 — Live HTTP / Chrome Playwright Runtime Journey (executes ui-runtime-check.py when E2E_BASE_URL is set, or syntax-verifies + runs live-equivalent Next.js route suite)', async () => {
    const scriptPath = path.join(REPO_ROOT, 'tests/e2e/ui-runtime-check.py');
    expect(fs.existsSync(scriptPath)).toBe(true);

    const baseUrl = process.env.E2E_BASE_URL;
    if (baseUrl) {
      const run = spawnSync('python3', ['-B', scriptPath], {
        cwd: REPO_ROOT,
        env: { ...process.env, E2E_BASE_URL: baseUrl },
        encoding: 'utf-8',
        timeout: 120000,
      });
      expect(run.status, `ui-runtime-check.py failed:\n${run.stdout}\n${run.stderr}`).toBe(0);
      const report = JSON.parse(run.stdout);
      expect(report.failures).toEqual([]);
      expect(report.consoleErrors).toEqual([]);
      expect(report.pageErrors).toEqual([]);
      return;
    }

    // When E2E_BASE_URL is unset, verify Python Playwright script AST cleanly (bytecode-free) AND run live-equivalent Next.js API handlers
    const pyCheck = spawnSync(
      'python3',
      [
        '-B',
        '-c',
        "import ast, pathlib, sys; ast.parse(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))",
        scriptPath,
      ],
      {
        cwd: REPO_ROOT,
        encoding: 'utf-8',
      }
    );
    expect(pyCheck.status, pyCheck.stderr).toBe(0);

    const { GET: scenariosGET } = await loadModule('@/app/api/voyages/scenarios/route');
    const { GET: weatherGET } = await loadModule('@/app/api/marine-weather/route');
    const { GET: stateGET } = await loadModule('@/app/api/passages/state/route');
    const { GET: rosterGET } = await loadModule('@/app/api/roster/route');

    const { fetchFn } = buildMockOpenMeteoFetch({ buoyOk: false });
    global.fetch = fetchFn;

    const [scenRes, torontoWxRes, sbWxRes, stateRes, rosterRes] = await Promise.all([
      scenariosGET(makeJsonRequest('/api/voyages/scenarios')),
      weatherGET(makeJsonRequest('/api/marine-weather?nodeId=toronto')),
      weatherGET(makeJsonRequest('/api/marine-weather?slug=santa-barbara')),
      stateGET(makeJsonRequest('/api/passages/state?leg=1')),
      rosterGET(),
    ]);

    expect(scenRes.status).toBe(200);
    expect(extractScenarioList(await scenRes.json()).length).toBeGreaterThanOrEqual(5);
    expect(torontoWxRes.status).toBe(200);
    expect(sbWxRes.status).toBe(200);
    expect(stateRes.status).toBe(200);
    expect(rosterRes.status).toBe(200);
  });
});
