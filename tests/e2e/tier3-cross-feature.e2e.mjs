import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  loadModule,
  resetAllFallbackStores,
  restoreOriginalFetch,
  makeJsonRequest,
  signupAndGetCookie,
  MIAMI_TO_TORONTO_SEAWAY_REFS,
  buildMockOpenMeteoFetch,
  buildShoalDraftVessel,
  buildTrawlerVessel,
} from './helpers/e2e-harness.mjs';

describe('Tier 3 — Cross-Feature Pairwise Integration Combinations', () => {
  beforeEach(async () => {
    await resetAllFallbackStores();
  });

  afterEach(() => {
    restoreOriginalFetch();
  });

  it('Combo 1 (Vessel Profile + Feasibility + Pathfinder): 32 ft shoal cruiser flips ICW to CAUTION and Trent-Severn to CONDITIONAL_MAST_DOWN while Sur La Mer keeps both BLOCKED', async () => {
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const shoalCruiser = buildShoalDraftVessel();
    const icw = CORRIDOR_EDGES.find((e) => e.id === 'miami-to-norfolk-icw');
    const trent = CORRIDOR_EDGES.find((e) => e.id === 'kingston-to-chicago-trent-severn');
    expect(icw).toBeDefined();
    expect(trent).toBeDefined();

    const start = new Date('2028-07-01T00:00:00Z');
    const end = new Date('2028-07-10T00:00:00Z');

    // Sur La Mer (7.08' draft, 67' op. air draft) -> both BLOCKED
    expect(evaluateCorridorFeasibility(icw, SUR_LA_MER_ENVELOPE, start, end).verdict).toBe('BLOCKED');
    expect(evaluateCorridorFeasibility(trent, SUR_LA_MER_ENVELOPE, start, end).verdict).toBe('BLOCKED');

    // Shoal cruiser (4.5' draft, 44' op. air draft, 11.5' unstepped) -> ICW CAUTION (shoaling margin) & Trent CONDITIONAL_MAST_DOWN
    const shoalIcw = evaluateCorridorFeasibility(icw, shoalCruiser, start, end);
    expect(['CAUTION', 'PASS']).toContain(shoalIcw.verdict);
    expect(shoalIcw.hasPhysicalBlock).toBe(false);

    const shoalTrent = evaluateCorridorFeasibility(trent, shoalCruiser, start, end);
    expect(shoalTrent.verdict).toBe('CONDITIONAL_MAST_DOWN');
    expect(shoalTrent.mastUnstepRequired).toBe(true);
    expect(shoalTrent.hasPhysicalBlock).toBe(false);

    // Pathfinder integration over the seeded graph including ICW, Trent-Severn & Seaway
    const graph = {
      nodes: new Map(NAV_NODES.map((n) => [n.id, n])),
      edges: new Map(CORRIDOR_EDGES.map((e) => [e.id, e])),
    };
    const slmTrentSearch = findNavigableRoutes(
      { originNodeId: 'kingston', destinationNodeId: 'chicago-monroe', startDateIso: '2028-07-01', mode: 'compare-all' },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(
      slmTrentSearch.rejectedCorridors.some((r) => r.edgeId === 'kingston-to-chicago-trent-severn')
    ).toBe(true);

    const shoalTrentSearch = findNavigableRoutes(
      { originNodeId: 'kingston', destinationNodeId: 'chicago-monroe', startDateIso: '2028-07-01', mode: 'compare-all' },
      graph,
      shoalCruiser
    );
    const shoalTrentRoute = shoalTrentSearch.candidates.find((c) =>
      c.scenario.corridorRefs.some((r) => r.edgeId === 'kingston-to-chicago-trent-severn')
    );
    expect(shoalTrentRoute).toBeDefined();
    expect(shoalTrentRoute.overallVerdict).toBe('CONDITIONAL_MAST_DOWN');

    const shoalIcwSearch = findNavigableRoutes(
      { originNodeId: 'miami', destinationNodeId: 'toronto', startDateIso: '2028-05-15', mode: 'compare-all' },
      graph,
      shoalCruiser
    );
    expect(shoalIcwSearch.candidates.length).toBeGreaterThanOrEqual(1);
    expect(
      shoalIcwSearch.rejectedCorridors.some((r) => r.edgeId === 'miami-to-norfolk-icw')
    ).toBe(false);
  });

  it('Combo 2 (Trawler Profile + Feasibility): <= 18 ft air-draft shoal trawler flips Trent-Severn all the way to PASS', async () => {
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { evaluateCorridorFeasibility } = await loadModule('@/lib/transit-constraints');

    const trawler = buildTrawlerVessel();
    const trent = CORRIDOR_EDGES.find((e) => e.id === 'kingston-to-chicago-trent-severn');
    expect(trent).toBeDefined();

    const res = evaluateCorridorFeasibility(
      trent,
      trawler,
      new Date('2028-07-10T00:00:00Z'),
      new Date('2028-07-20T00:00:00Z')
    );
    expect(res.verdict).toBe('PASS');
    expect(res.mastUnstepRequired).toBe(false);
  });

  it('Combo 3 (Alias Resolver + Seeded Graph Pathfinder + VesselEnvelope): resolving "Lake America" from Santa Barbara produces Mast-Up Seaway route to Toronto', async () => {
    const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const resolved = resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY);
    expect(resolved).toBeTruthy();
    const destId = resolved.primaryNodeId ?? resolved.nodeId ?? resolved.node?.id;
    expect(destId).toBe('toronto');

    const graph = {
      nodes: new Map(NAV_NODES.map((n) => [n.id, n])),
      edges: new Map(CORRIDOR_EDGES.map((e) => [e.id, e])),
    };
    const search = findNavigableRoutes(
      {
        originNodeId: 'santa-barbara',
        destinationNodeId: destId,
        startDateIso: '2027-10-28',
        mode: 'compare-all',
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );

    expect(search.candidates.length).toBeGreaterThanOrEqual(2);
    const mastUp = search.candidates.find((c) => !c.mastUnstepRequired);
    expect(mastUp).toBeDefined();
    expect(mastUp.overallVerdict).not.toBe('BLOCKED');
    expect(mastUp.scenario.corridorRefs.map((r) => r.edgeId)).toContain('montreal-to-kingston-seaway');
  });

  it('Combo 4 (Alias Resolver + Seeded Graph + Feasibility): resolving "Gulf of America" connects Santa Barbara -> Panama -> Gulf hubs cleanly', async () => {
    const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const resolved = resolveDestinationQuery('Gulf of America', NAV_NODES, BASIN_REGISTRY);
    expect(JSON.stringify(resolved)).toContain('gulf-of-mexico');

    const graph = {
      nodes: new Map(NAV_NODES.map((n) => [n.id, n])),
      edges: new Map(CORRIDOR_EDGES.map((e) => [e.id, e])),
    };
    const search = findNavigableRoutes(
      {
        originNodeId: 'santa-barbara',
        destinationNodeId: 'tampa-bay',
        startDateIso: '2027-10-28',
        mode: 'mast-up-only',
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(search.candidates.length).toBeGreaterThanOrEqual(1);
    expect(search.candidates[0].overallVerdict).not.toBe('BLOCKED');
    expect(search.candidates[0].totalDistanceNM).toBeGreaterThanOrEqual(4300);
  });

  it('Combo 5 (Pathfinder + Layover Synthesizer + 4-Gate Calendar): Gibraltar -> Toronto Nov 15 synthesizes winter layover across 2 calendar years', async () => {
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const graph = {
      nodes: new Map(NAV_NODES.map((n) => [n.id, n])),
      edges: new Map(CORRIDOR_EDGES.map((e) => [e.id, e])),
    };
    const res = findNavigableRoutes(
      {
        originNodeId: 'gibraltar',
        destinationNodeId: 'toronto',
        startDateIso: '2027-11-15',
        mode: 'compare-all',
        allowMultiSeasonLayovers: true,
      },
      graph,
      SUR_LA_MER_ENVELOPE
    );

    const best = res.candidates[0];
    expect(best).toBeDefined();
    expect(best.overallVerdict).not.toBe('BLOCKED');
    expect(best.timeline.layovers.length).toBeGreaterThanOrEqual(1);
    expect(['st-martin', 'antigua', 'nassau-bahamas', 'miami']).toContain(best.timeline.layovers[0].nodeId);
    expect(best.timeline.spansCalendarYears).toEqual([2027, 2028]);
  });

  it('Combo 6 (Pathfinder Modes): compare-all vs mast-up-only on Miami -> Toronto toggles Erie/Oswego visibility cleanly', async () => {
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const graph = {
      nodes: new Map(NAV_NODES.map((n) => [n.id, n])),
      edges: new Map(CORRIDOR_EDGES.map((e) => [e.id, e])),
    };

    const compareAll = findNavigableRoutes(
      { originNodeId: 'miami', destinationNodeId: 'toronto', startDateIso: '2028-05-15', mode: 'compare-all' },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(compareAll.candidates.some((c) => !c.mastUnstepRequired)).toBe(true);
    expect(compareAll.candidates.some((c) => c.mastUnstepRequired)).toBe(true);

    const mastUpOnly = findNavigableRoutes(
      { originNodeId: 'miami', destinationNodeId: 'toronto', startDateIso: '2028-05-15', mode: 'mast-up-only' },
      graph,
      SUR_LA_MER_ENVELOPE
    );
    expect(mastUpOnly.candidates.every((c) => !c.mastUnstepRequired)).toBe(true);
    expect(
      mastUpOnly.rejectedCorridors.some((r) => r.edgeId === 'catskill-to-oswego-erie-oswego')
    ).toBe(true);
  });

  it('Combo 7 (Voyage A2 Preset + Layover Engine + Regulatory Ledger): spring staging timeline combines with Panama Form 4352 + CBSA + Snell/Eisenhower ledger', async () => {
    const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
    const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const a2 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'sb-to-lake-america-seaway');
    const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
    const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

    const timeline = computeVoyageTimeline(a2, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, a2.defaultStartDateIso);
    expect(timeline.overallVerdict).toBe('PASS');
    expect(timeline.totalDistanceNM).toBe(7082);
    expect(timeline.totalLayoverDays).toBeGreaterThanOrEqual(45);

    const ledger = computeVoyageRegulatoryLedger(a2, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
    const ledgerText = JSON.stringify(ledger);
    expect(ledgerText).toContain('3975');
    expect(ledgerText).toContain('2940');
    expect(ledgerText).toContain('1-888-226-7277');
    expect(ledgerText).toMatch(/Snell/i);
  });

  it('Combo 8 (6-Edge St. Lawrence Graph + Vector Currents + Fuel Range): homogeneous current vectors avoid Nova Scotia tailwind distortion while flagging upriver fuel limits', async () => {
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { projectCurrentAlongPolyline, evaluateOpposingCurrentFuelRange } = await loadModule(
      '@/lib/corridor-physics'
    );
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
    const qcm = edgeMap.get('quebec-city-to-montreal');
    const halCabot = edgeMap.get('halifax-to-cabot-strait');
    const tadQc = edgeMap.get('tadoussac-to-quebec-city');
    const mlo = edgeMap.get('montreal-to-kingston-seaway');

    const qcmCurrent = projectCurrentAlongPolyline(qcm.currentVector, qcm.waypoints, 'forward');
    expect(qcmCurrent).toBeLessThan(-1.5);

    const halCurrent = projectCurrentAlongPolyline(halCabot.currentVector, halCabot.waypoints, 'forward');
    // Coastal Nova Scotia should NOT suffer artificial river-outflow +2.5 kt distortion
    expect(Math.abs(halCurrent)).toBeLessThan(2.0);

    // Combined 415 NM Tadoussac -> Kingston river+Seaway stretch exceeds single-tank range against -2.8 kt
    const riverDistance = tadQc.distanceNM + qcm.distanceNM + mlo.distanceNM;
    expect(riverDistance).toBe(415);
    const fuel = evaluateOpposingCurrentFuelRange(riverDistance, SUR_LA_MER_ENVELOPE, -2.8);
    expect(fuel.effectiveRangeNM).toBeCloseTo(303.2, 1);
    expect(fuel.exceedsRange).toBe(true);
  });

  it('Combo 9 (Multi-Season Voyage C + Save Scenario API + Inland Weather + Multi-Leg GPX): end-to-end persistence, weather, and GPX 1.1', async () => {
    const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
    const { NAV_NODES } = await loadModule('@/data/network/nodes');
    const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');
    const { POST: scenarioPOST } = await loadModule('@/app/api/voyages/scenarios/route');
    const { GET: weatherGET } = await loadModule('@/app/api/marine-weather/route');
    const { generateMultiLegVoyageGpx, MANDATORY_GPX_DISCLAIMER } = await loadModule('@/lib/nautical-gpx');

    const { cookie } = await signupAndGetCookie({ handle: 'skipperc', displayName: 'Voyage C Crew' });
    const c1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'gibraltar-to-toronto-trades');

    const saveRes = await scenarioPOST(
      makeJsonRequest('/api/voyages/scenarios', {
        method: 'POST',
        cookie,
        body: {
          slug: 'custom-gib-antigua-toronto',
          title: 'Custom Gibraltar -> Antigua -> Toronto',
          originNodeId: c1.originNodeId,
          destinationNodeId: c1.destinationNodeId,
          startDate: c1.defaultStartDateIso,
          namingMode: 'dual',
          corridorRefs: c1.corridorRefs,
          layovers: c1.layovers,
        },
      })
    );
    expect(saveRes.status).toBe(201);

    const { fetchFn, calls } = buildMockOpenMeteoFetch({ buoyOk: false });
    global.fetch = fetchFn;
    const weatherRes = await weatherGET(makeJsonRequest('/api/marine-weather?nodeId=toronto'));
    expect(weatherRes.status).toBe(200);
    const weatherJson = await weatherRes.json();
    expect(['inland-wind-only', 'inland-buoy']).toContain(weatherJson.marineMode);
    expect(calls.some((u) => u.includes('/v1/marine'))).toBe(false);

    const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
    const edges = c1.corridorRefs.map((r) => edgeMap.get(r.edgeId)).filter(Boolean);
    const gpx = generateMultiLegVoyageGpx(c1, edges, NAV_NODES, SUR_LA_MER_ENVELOPE);
    expect(gpx).toContain('<gpx');
    expect(gpx).toContain(MANDATORY_GPX_DISCLAIMER);
  });

  it('Combo 10 (Skipper vs Crew RBAC across /api/voyages/scenarios): owner edits, non-owner 403, skipper pins isOfficial & moderates', async () => {
    const { POST } = await loadModule('@/app/api/voyages/scenarios/route');
    const { PATCH, DELETE } = await loadModule('@/app/api/voyages/scenarios/[id]/route');

    const { cookie: skipperCookie } = await signupAndGetCookie({
      handle: 'kevin',
      displayName: 'Captain Kevin',
      ip: '10.60.0.1',
    });
    const { cookie: crewACookie } = await signupAndGetCookie({
      handle: 'sarah',
      displayName: 'Sarah',
      ip: '10.60.0.2',
    });
    const { cookie: crewBCookie } = await signupAndGetCookie({
      handle: 'mike',
      displayName: 'Mike',
      ip: '10.60.0.3',
    });

    const createRes = await POST(
      makeJsonRequest('/api/voyages/scenarios', {
        method: 'POST',
        cookie: crewACookie,
        body: {
          slug: 'sarah-seaway-plan',
          title: 'Sarah Seaway Plan',
          originNodeId: 'miami',
          destinationNodeId: 'toronto',
          startDate: '2028-05-15',
          corridorRefs: MIAMI_TO_TORONTO_SEAWAY_REFS,
          layovers: [],
        },
      })
    );
    expect(createRes.status).toBe(201);
    const id = (await createRes.json()).scenario.id;

    // Non-owner crew gets 403 on PATCH and DELETE
    const bobPatch = await PATCH(
      makeJsonRequest(`/api/voyages/scenarios/${id}`, {
        method: 'PATCH',
        cookie: crewBCookie,
        body: { title: 'Hijacked' },
      }),
      { params: Promise.resolve({ id }) }
    );
    expect(bobPatch.status).toBe(403);

    // Skipper can pin isOfficial: true via PATCH
    const skipperPin = await PATCH(
      makeJsonRequest(`/api/voyages/scenarios/${id}`, {
        method: 'PATCH',
        cookie: skipperCookie,
        body: { isOfficial: true },
      }),
      { params: Promise.resolve({ id }) }
    );
    expect(skipperPin.status).toBe(200);
    expect((await skipperPin.json()).scenario.isOfficial).toBe(true);

    // Skipper can moderate/delete
    const skipperDel = await DELETE(
      makeJsonRequest(`/api/voyages/scenarios/${id}`, { method: 'DELETE', cookie: skipperCookie }),
      { params: Promise.resolve({ id }) }
    );
    expect(skipperDel.status).toBe(200);
  });

  it('Combo 11 (Cross-Voyage Official Plan Isolation): PATCH pinning Official Plan on Toronto Leg 1 leaves Flagship Italy Leg 1 Official Plan untouched', async () => {
    const { POST } = await loadModule('@/app/api/passages/plans/route');
    const { PATCH } = await loadModule('@/app/api/passages/plans/[id]/route');
    const { GET: stateGET } = await loadModule('@/app/api/passages/state/route');

    const { cookie: skipperCookie } = await signupAndGetCookie({
      handle: 'jeff',
      displayName: 'Captain Jeff',
    });

    const italyRes = await POST(
      makeJsonRequest('/api/passages/plans', {
        method: 'POST',
        cookie: skipperCookie,
        body: {
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          title: 'Italy Leg 1 Official',
          startStopId: 'santa-barbara-harbor',
          endStopId: 'medano-bay-cabo',
          selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
          monthIndex: 9,
          isOfficial: true,
        },
      })
    );
    expect(italyRes.status).toBe(201);

    const torontoDraftRes = await POST(
      makeJsonRequest('/api/passages/plans', {
        method: 'POST',
        cookie: skipperCookie,
        body: {
          voyageId: 'fl-to-toronto-seaway',
          legNumber: 1,
          title: 'Toronto Leg 1 Draft',
          startStopId: 'miami',
          endStopId: 'halifax',
          selectedStopIds: ['miami', 'halifax'],
          monthIndex: 4,
          isOfficial: false,
        },
      })
    );
    expect(torontoDraftRes.status).toBe(201);
    const torontoPlanId = (await torontoDraftRes.json()).plan.id;

    // Pin Toronto Leg 1 via PATCH -> must NOT unpin Italy Leg 1
    const patchRes = await PATCH(
      makeJsonRequest(`/api/passages/plans/${torontoPlanId}`, {
        method: 'PATCH',
        cookie: skipperCookie,
        body: { isOfficial: true },
      }),
      { params: Promise.resolve({ id: torontoPlanId }) }
    );
    expect(patchRes.status).toBe(200);

    const italyState = await (
      await stateGET(makeJsonRequest('/api/passages/state?leg=1&voyageId=sb-to-amalfi-2027'))
    ).json();
    const italyPlan = italyState.state.plans.find((p) => p.title === 'Italy Leg 1 Official');
    expect(italyPlan?.isOfficial).toBe(true);
  });

  it('Combo 12 (Cross-Voyage Registration & Roster Isolation): same crew can register Leg 1 on both Italy and Toronto without collision or cross-leak', async () => {
    const { PUT, GET: regsGET } = await loadModule('@/app/api/legs/registrations/route');
    const { GET: rosterGET } = await loadModule('@/app/api/roster/route');

    const { cookie } = await signupAndGetCookie({ handle: 'dualcrew', displayName: 'Dual Voyage Crew' });

    const italyPut = await PUT(
      makeJsonRequest('/api/legs/registrations', {
        method: 'PUT',
        cookie,
        body: {
          voyageId: 'sb-to-amalfi-2027',
          legNumber: 1,
          status: 'in',
          participationRole: 'sail_crew',
          partySize: 1,
        },
      })
    );
    expect(italyPut.status).toBe(200);

    const torontoPut = await PUT(
      makeJsonRequest('/api/legs/registrations', {
        method: 'PUT',
        cookie,
        body: {
          voyageId: 'fl-to-toronto-seaway',
          legNumber: 1,
          status: 'maybe',
          participationRole: 'both',
          partySize: 2,
        },
      })
    );
    expect(torontoPut.status).toBe(200);

    const italyRegs = await (
      await regsGET(makeJsonRequest('/api/legs/registrations?voyageId=sb-to-amalfi-2027&leg=1'))
    ).json();
    const torontoRegs = await (
      await regsGET(makeJsonRequest('/api/legs/registrations?voyageId=fl-to-toronto-seaway&leg=1'))
    ).json();

    expect(italyRegs.registrations).toHaveLength(1);
    expect(italyRegs.registrations[0].status).toBe('in');
    expect(torontoRegs.registrations).toHaveLength(1);
    expect(torontoRegs.registrations[0].status).toBe('maybe');

    const torontoRoster = await (
      await rosterGET(makeJsonRequest('/api/roster?voyageId=fl-to-toronto-seaway'))
    ).json();
    expect(torontoRoster.success).toBe(true);
  });

  it('Combo 13 (Option A Global Physical Anchorage Votes): voting on a shared physical anchorage persists across voyages', async () => {
    const { POST: votePOST } = await loadModule('@/app/api/passages/votes/route');
    const { POST: notePOST } = await loadModule('@/app/api/passages/notes/route');
    const { GET: stateGET } = await loadModule('@/app/api/passages/state/route');

    const { cookie } = await signupAndGetCookie({ handle: 'voter', displayName: 'Voter' });

    const voteRes = await votePOST(
      makeJsonRequest('/api/passages/votes', {
        method: 'POST',
        cookie,
        body: { anchorageId: 'santa-barbara-harbor', legNumber: 1 },
      })
    );
    expect(voteRes.status).toBe(200);
    expect((await voteRes.json()).voted).toBe(true);

    // Query BOTH flagship and Voyage A2 sharing Santa Barbara on Leg 1
    const flagshipRes = await stateGET(
      makeJsonRequest('/api/passages/state?leg=1&voyageId=sb-to-amalfi-2027')
    );
    expect(flagshipRes.status).toBe(200);
    const flagshipState = await flagshipRes.json();
    expect(flagshipState.state.votesByAnchorage['santa-barbara-harbor']?.count).toBeGreaterThanOrEqual(1);

    const lakeAmericaRes = await stateGET(
      makeJsonRequest('/api/passages/state?leg=1&voyageId=sb-to-lake-america-seaway')
    );
    expect(lakeAmericaRes.status).toBe(200);
    const lakeAmericaState = await lakeAmericaRes.json();
    expect(lakeAmericaState.state?.votesByAnchorage).toBeTruthy();
    expect(
      lakeAmericaState.state.votesByAnchorage['santa-barbara-harbor']?.count
    ).toBeGreaterThanOrEqual(1);

    // Posting a leg note scoped to Voyage A2 (leg 12 > flagship 11 ceiling) succeeds and never breaks flagship state
    const noteRes = await notePOST(
      makeJsonRequest('/api/passages/notes', {
        method: 'POST',
        cookie,
        body: {
          voyageId: 'sb-to-lake-america-seaway',
          anchorageId: 'montreal-old-port',
          legNumber: 12,
          body: 'Voyage A2 Seaway MLO staging check before lock transit.',
        },
      })
    );
    expect(noteRes.status).toBe(201);

    const flagshipAfterRes = await stateGET(
      makeJsonRequest('/api/passages/state?leg=1&voyageId=sb-to-amalfi-2027')
    );
    expect(flagshipAfterRes.status).toBe(200);
    const flagshipAfter = await flagshipAfterRes.json();
    expect(flagshipAfter.state.votesByAnchorage['santa-barbara-harbor']?.count).toBeGreaterThanOrEqual(1);
  });

  it('Combo 14 (Climatology + Antimeridian GeoJSON + voyage-math Y-Sign Parity): consistent wind vectors and seamless northern/dateline tracks', async () => {
    const { getBasinWindVector } = await loadModule('@/lib/climatology-field');
    const { getWindVector, projectMercator } = await loadModule('@/lib/voyage-math');
    const { getWindVectorAt, splitAntimeridianCoords } = await loadModule('@/lib/globe-geojson');

    for (const [lon, lat, month] of [
      [-112, 25, 11],
      [-65, 48, 7],
      [-35, 22, 12],
    ]) {
      const basin = getBasinWindVector(lon, lat, month);
      const geo = getWindVectorAt(lon, lat, month);
      const screen = getWindVector(lon, lat, month);
      expect(geo.dx).toBeCloseTo(basin.uEast, 3);
      expect(geo.dy).toBeCloseTo(basin.vNorth, 3);
      expect(screen.u).toBeCloseTo(basin.uEast, 3);
      expect(screen.v).toBeCloseTo(-basin.vNorth, 3);
    }

    const [x, y] = projectMercator(-66, 50, 1200, 600, { lonMin: -126, lonMax: 20, latMin: 4, latMax: 56 });
    expect(Number.isFinite(x)).toBe(true);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(600);

    const split = splitAntimeridianCoords([
      [178, 15],
      [-178, 15],
    ]);
    expect(split).toHaveLength(2);
  });

  it('Combo 15 (Logbook API + Widened NavNode Schema + 50,000 NM Cap): POST /api/logbook accepts Toronto dispatch above 12,000 NM', async () => {
    const { POST: logbookPOST, GET: logbookGET } = await loadModule('@/app/api/logbook/route');

    const postRes = await logbookPOST(
      makeJsonRequest('/api/logbook', {
        method: 'POST',
        body: {
          title: 'St. Lawrence Seaway Lock 7 Complete',
          author: 'Captain Kevin',
          category: 'passage-log',
          locationLabel: 'Toronto Harbour, Lake Ontario',
          formattedCoords: "43°38.18'N, 079°23.49'W",
          cumulativeNM: 18450,
          windTelemetry: '15 kt SW',
          seaState: '1.5 ft lake chop',
          barometerHpa: 1018,
          summary: 'Cleared Iroquois Lock and sailed into Lake Ontario (NOAA: Lake America).',
          body: 'Completed all seven MLO locks mast-up on Sur La Mer and arrived safely in Toronto Harbour.',
          portSlug: 'toronto',
        },
      })
    );
    expect(postRes.status).toBe(201);

    const listRes = await logbookGET();
    const listJson = await listRes.json();
    expect(listJson.dispatches.some((d) => d.portSlug === 'toronto' && d.cumulativeNM === 18450)).toBe(
      true
    );
  });

  it('Combo 16 (Bidirectional route-builder + corridor-physics + VesselEnvelope): reverse passage speed and current projection stay consistent', async () => {
    const { getLegAnchorageCatalog, computeCustomRoute } = await loadModule('@/lib/route-builder');
    const { evaluateDirectionalHop } = await loadModule('@/lib/corridor-physics');
    const { SAILOR_PASSAGES } = await loadModule('@/data/sailor-passages');
    const { evaluatePassageSeason } = await loadModule('@/lib/passage-planner');
    const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

    const leg9 = SAILOR_PASSAGES[8];
    const catalog = getLegAnchorageCatalog(9);
    const gibraltarStop = catalog[catalog.length - 1];
    const hortaStop = catalog[0];
    const conditions = { ...evaluatePassageSeason(leg9, 10), effectiveWindKts: 2 };
    const currentVector = { uKts: 2.2, vKts: 0 };

    const routeSummary = computeCustomRoute(
      leg9,
      catalog,
      [gibraltarStop.id, hortaStop.id],
      {},
      conditions,
      new Date('2027-11-15T00:00:00Z'),
      { preserveOrder: true, direction: 'reverse', currentVector, vessel: SUR_LA_MER_ENVELOPE }
    );
    const directHop = evaluateDirectionalHop({
      fromLat: gibraltarStop.lat,
      fromLon: gibraltarStop.lon,
      toLat: hortaStop.lat,
      toLon: hortaStop.lon,
      windDirDeg: conditions.effectiveWindFromDeg,
      avgWindKts: 2,
      currentVector,
      vessel: SUR_LA_MER_ENVELOPE,
    });

    expect(routeSummary.hops[0].projectedCurrentKts).toBeCloseTo(directHop.projectedCurrentKts, 1);
    expect(routeSummary.hops[0].sogKts).toBeCloseTo(directHop.sogKts, 1);
  });
});
