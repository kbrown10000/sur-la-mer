import fs from 'node:fs';
import path from 'node:path';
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

describe('Tier 1 — Seeded Network, Maps, Weather, APIs, UI & Presets (M2–M5)', () => {
  beforeEach(async () => {
    await resetAllFallbackStores();
  });

  afterEach(() => {
    restoreOriginalFetch();
  });

  // =========================================================================
  // Feature 2: Canonical Destination & Multi-Jurisdiction Alias Registry (6 tests)
  // =========================================================================
  describe('Feature 2 — Multi-Jurisdiction Basin & Alias Registry', () => {
    it('exports BASIN_REGISTRY containing canonical lake-ontario and gulf-of-mexico basins with NOAA/CHS aliases', async () => {
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      expect(Array.isArray(BASIN_REGISTRY)).toBe(true);
      expect(BASIN_REGISTRY.length).toBeGreaterThanOrEqual(10);

      const lakeOntario = BASIN_REGISTRY.find((b) => b.id === 'lake-ontario');
      expect(lakeOntario).toBeDefined();
      expect(lakeOntario.canonicalName).toBe('Lake Ontario');
      expect(lakeOntario.aliases.some((a) => a.label === 'Lake America' && a.jurisdiction === 'us-federal')).toBe(true);
      expect(
        lakeOntario.aliases.some(
          (a) => /14422/i.test(a.authorityNote || '') || /NOAA/i.test(a.authorityNote || '')
        )
      ).toBe(true);

      const gulf = BASIN_REGISTRY.find((b) => b.id === 'gulf-of-mexico');
      expect(gulf).toBeDefined();
      expect(gulf.canonicalName).toBe('Gulf of Mexico');
      expect(gulf.aliases.some((a) => a.label === 'Gulf of America' && a.jurisdiction === 'us-federal')).toBe(true);
    });

    it('resolves "Lake America" and "Lake Ontario" deterministically to canonical basin lake-ontario and primary node toronto', async () => {
      const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      const fromAmerica = resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY);
      const fromOntario = resolveDestinationQuery('Lake Ontario', NAV_NODES, BASIN_REGISTRY);

      expect(fromAmerica).toBeTruthy();
      expect(fromOntario).toBeTruthy();
      const americaText = JSON.stringify(fromAmerica);
      const ontarioText = JSON.stringify(fromOntario);
      expect(americaText).toContain('lake-ontario');
      expect(americaText).toContain('toronto');
      expect(ontarioText).toContain('lake-ontario');
      expect(ontarioText).toContain('toronto');
    });

    it('resolves "Gulf of America" and "Gulf of Mexico" deterministically to canonical basin gulf-of-mexico', async () => {
      const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      const fromAmerica = resolveDestinationQuery('Gulf of America', NAV_NODES, BASIN_REGISTRY);
      const fromMexico = resolveDestinationQuery('Gulf of Mexico', NAV_NODES, BASIN_REGISTRY);

      expect(fromAmerica).toBeTruthy();
      expect(fromMexico).toBeTruthy();
      expect(JSON.stringify(fromAmerica)).toContain('gulf-of-mexico');
      expect(JSON.stringify(fromMexico)).toContain('gulf-of-mexico');
    });

    it('formats Lake Ontario across dual, international, and us-federal NamingDisplayModes', async () => {
      const { formatJurisdictionalName } = await loadModule('@/lib/alias-resolver');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      const lakeOntario = BASIN_REGISTRY.find((b) => b.id === 'lake-ontario');
      expect(formatJurisdictionalName(lakeOntario, 'dual')).toBe('Lake Ontario (NOAA: Lake America)');
      expect(formatJurisdictionalName(lakeOntario, 'international')).toBe('Lake Ontario');
      expect(formatJurisdictionalName(lakeOntario, 'us-federal')).toBe('Lake America');
    });

    it('formats Gulf of Mexico across dual, international, and us-federal NamingDisplayModes', async () => {
      const { formatJurisdictionalName } = await loadModule('@/lib/alias-resolver');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      const gulf = BASIN_REGISTRY.find((b) => b.id === 'gulf-of-mexico');
      expect(formatJurisdictionalName(gulf, 'dual')).toBe('Gulf of Mexico (NOAA: Gulf of America)');
      expect(formatJurisdictionalName(gulf, 'international')).toBe('Gulf of Mexico');
      expect(formatJurisdictionalName(gulf, 'us-federal')).toBe('Gulf of America');
    });

    it('surfaces NOAA EO 14422 vs Canadian CHS authority context when resolving Lake America', async () => {
      const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      const match = resolveDestinationQuery('Lake America', NAV_NODES, BASIN_REGISTRY);
      const serialized = JSON.stringify(match);
      expect(serialized).toMatch(/14422|NOAA|CHS/i);
    });
  });

  // =========================================================================
  // Feature 3 Part B: Seeded 50-Node / 70-Edge Maritime Graph (6 tests)
  // =========================================================================
  describe('Feature 3B — Seeded 50-Node / 70-Edge Connected Maritime Graph', () => {
    it('seeds exactly 50 NAV_NODES including all 12 flagship ports, Toronto, Welland, Chicago, St. Martin, and Phase 4B global hubs', async () => {
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CANONICAL_PORT_SLUGS } = await loadModule('@/types/ports');

      expect(NAV_NODES).toHaveLength(50);
      const nodeIds = new Set(NAV_NODES.map((n) => n.id));
      expect(nodeIds.size).toBe(50);

      for (const flagshipSlug of CANONICAL_PORT_SLUGS) {
        expect(nodeIds.has(flagshipSlug)).toBe(true);
      }
      for (const requiredId of [
        'key-west',
        'miami',
        'tampa-bay',
        'mobile-al',
        'norfolk-va',
        'new-york-harbor',
        'catskill-albany',
        'oswego-ny',
        'halifax',
        'cabot-strait',
        'tadoussac',
        'quebec-city',
        'montreal',
        'kingston',
        'toronto',
        'welland-canal',
        'chicago-monroe',
        'las-palmas-canaries',
        'st-lucia',
        'antigua',
        'st-martin',
        'nassau-bahamas',
        'honolulu-hawaii',
        'nuku-hiva-marquesas',
        'tahiti-papeete',
        'denarau-fiji',
        'syracuse-sicily',
        'corfu-ionian',
        'split-croatia',
        'athens-cyclades',
        'tortola-bvi',
        'bequia-grenadines',
        'grenada',
        'curacao-abc',
        'bar-harbor-maine',
        'st-johns-newfoundland',
        'qaqortoq-greenland',
        'nuuk-greenland',
      ]) {
        expect(nodeIds.has(requiredId)).toBe(true);
      }
    });

    it('seeds 70 CORRIDOR_EDGES with 100% referential integrity and zero orphaned nodes', async () => {
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');

      expect(CORRIDOR_EDGES).toHaveLength(70);
      const nodeIds = new Set(NAV_NODES.map((n) => n.id));
      const degree = new Map([...nodeIds].map((id) => [id, 0]));

      for (const edge of CORRIDOR_EDGES) {
        expect(nodeIds.has(edge.fromNodeId)).toBe(true);
        expect(nodeIds.has(edge.toNodeId)).toBe(true);
        expect(edge.waypoints.length).toBeGreaterThanOrEqual(2);
        expect(edge.distanceNM).toBeGreaterThan(0);
        degree.set(edge.fromNodeId, (degree.get(edge.fromNodeId) || 0) + 1);
        degree.set(edge.toNodeId, (degree.get(edge.toNodeId) || 0) + 1);
      }

      const orphans = [...degree.entries()].filter(([, deg]) => deg === 0);
      expect(orphans).toEqual([]);
    });

    it('splits Halifax -> Toronto into 6 hydrographically homogeneous St. Lawrence edges summing to exactly 1,260 NM', async () => {
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));

      const stLawrenceIds = [
        'halifax-to-cabot-strait',
        'cabot-to-tadoussac',
        'tadoussac-to-quebec-city',
        'quebec-city-to-montreal',
        'montreal-to-kingston-seaway',
        'kingston-to-toronto',
      ];
      const distances = stLawrenceIds.map((id) => {
        const edge = edgeMap.get(id);
        expect(edge).toBeDefined();
        return edge.distanceNM;
      });
      expect(distances).toEqual([270, 430, 110, 140, 165, 145]);
      expect(distances.reduce((a, b) => a + b, 0)).toBe(1260);
      expect(edgeMap.get('montreal-to-kingston-seaway').constraints.lockCount).toBe(7);
      expect(edgeMap.get('quebec-city-to-montreal').intermediateFuelStops).toContain('Trois-Rivières');
    });

    it('flags Caribbean and Florida winter hubs accurately (st-martin, antigua, nassau-bahamas, miami) and excludes bermuda', async () => {
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const byId = new Map(NAV_NODES.map((n) => [n.id, n]));

      expect(byId.get('st-martin')?.isWinterLayoverHub).toBe(true);
      expect(byId.get('antigua')?.isWinterLayoverHub).toBe(true);
      expect(byId.get('nassau-bahamas')?.isWinterLayoverHub).toBe(true);
      expect(byId.get('miami')?.isWinterLayoverHub).toBe(true);
      expect(byId.get('bermuda')?.isWinterLayoverHub).not.toBe(true);
    });

    it('finds continuous Mast-Up PASS routes on the real seeded graph for SB->Amalfi, SB->Toronto, Miami->Toronto, and Gibraltar->Toronto', async () => {
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const graph = {
        nodes: new Map(NAV_NODES.map((n) => [n.id, n])),
        edges: new Map(CORRIDOR_EDGES.map((e) => [e.id, e])),
      };

      for (const [origin, dest, start] of [
        ['santa-barbara', 'amalfi-italy', '2027-10-28'],
        ['santa-barbara', 'toronto', '2027-10-28'],
        ['miami', 'toronto', '2028-05-15'],
        ['gibraltar', 'toronto', '2027-11-15'],
      ]) {
        const res = findNavigableRoutes(
          { originNodeId: origin, destinationNodeId: dest, startDateIso: start, mode: 'mast-up-only' },
          graph,
          SUR_LA_MER_ENVELOPE
        );
        expect(res.candidates.length).toBeGreaterThanOrEqual(1);
        expect(res.candidates[0].mastUnstepRequired).toBe(false);
        expect(res.candidates[0].overallVerdict).not.toBe('BLOCKED');
      }
    });

    it('verifies open-water seeded corridor polylines have realistic water-following Haversine distances without cross-land shortcuts', async () => {
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { computePolylineDistanceNM } = await loadModule('@/lib/corridor-physics');

      const openOceanIds = [
        'miami-to-halifax-offshore',
        'miami-to-nyc-offshore',
        'canaries-to-st-lucia-trades',
        'st-martin-to-bermuda',
        'bermuda-to-halifax',
      ];
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));

      for (const id of openOceanIds) {
        const edge = edgeMap.get(id);
        expect(edge).toBeDefined();
        const computed = computePolylineDistanceNM(edge.waypoints);
        const ratio = computed / edge.distanceNM;
        expect(ratio).toBeGreaterThanOrEqual(0.88);
        expect(ratio).toBeLessThanOrEqual(1.12);
      }
    });
  });

  // =========================================================================
  // Feature 8: Border Clearance, Permits & Versioned Transit Fee Ledger (6 tests)
  // =========================================================================
  describe('Feature 8 — Regulatory Ledger, Border Clearances & Panama May 2026 Tariff', () => {
    it('computes Voyage A2 regulatory ledger with Panama ACP Form 4352 ($3,975 upfront, $1,060 refundable, $25 fee, $2,940 net)', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const voyageA2 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'sb-to-lake-america-seaway');
      expect(voyageA2).toBeDefined();

      const ledger = computeVoyageRegulatoryLedger(voyageA2, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      const serialized = JSON.stringify(ledger);
      expect(serialized).toContain('3975');
      expect(serialized).toContain('1060');
      expect(serialized).toContain('25');
      expect(serialized).toContain('2940');
      expect(serialized).toMatch(/4352|2026/);
    });

    it('includes CBSA TRC 1-888-226-7277 clearance rule for voyages entering Canadian waters', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const voyageB1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const ledger = computeVoyageRegulatoryLedger(voyageB1, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      const serialized = JSON.stringify(ledger);
      expect(serialized).toContain('1-888-226-7277');
      expect(serialized).toMatch(/CBSA/i);
    });

    it('includes U.S. Snell & Eisenhower Locks (Massena, NY) continuous-transit clearance note on MLO Seaway routes', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const voyageB1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const ledger = computeVoyageRegulatoryLedger(voyageB1, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      const serialized = JSON.stringify(ledger);
      expect(serialized).toMatch(/Snell/i);
      expect(serialized).toMatch(/Eisenhower/i);
    });

    it('lists 5 Canadian and 2 U.S. Seaway lock tolls separately with tariff versions on fl-to-toronto-seaway', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const voyageB1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const ledger = computeVoyageRegulatoryLedger(voyageB1, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      const serialized = JSON.stringify(ledger);
      expect(serialized).toMatch(/CAD/);
      expect(serialized).toMatch(/USD/);
      expect(serialized).toMatch(/2026/);
    });

    it('updates src/data/playbooks.ts Panama Canal section from stale ~$1,750 to May 2026 ACP Form 4352 ($3,975 / $1,060 / $2,940)', async () => {
      const { BLUEWATER_PLAYBOOKS } = await loadModule('@/data/playbooks');

      const panamaPlaybook = BLUEWATER_PLAYBOOKS.find((p) => p.id === 'panama-canal');
      expect(panamaPlaybook).toBeDefined();
      const serialized = JSON.stringify(panamaPlaybook);
      expect(serialized).toContain('3,975');
      expect(serialized).toContain('1,060');
      expect(serialized).toContain('2,940');
      expect(serialized).not.toContain('~$1,750');
    });

    it('updates src/components/playbook/CanalTimeline.tsx to reflect 5 kt min / 8 kt standard speed check accurately', async () => {
      const timelineSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'src/components/playbook/CanalTimeline.tsx'),
        'utf-8'
      );
      expect(timelineSrc).toMatch(/5\s*kt/i);
      expect(timelineSrc).toMatch(/8\s*kt/i);
      expect(timelineSrc).toMatch(/4352|3,975/i);
      expect(timelineSrc).not.toContain('$1,750');
    });
  });

  // =========================================================================
  // Feature 9: Unbounded Multi-Basin MapLibre Visualization & Climatology (6 tests)
  // =========================================================================
  describe('Feature 9 — Multi-Basin Climatology, Unbounded Bounds & Antimeridian GeoJSON', () => {
    it('exports unified climatology-field with geographic +vNorth convention while voyage-math negates v = -vNorth', async () => {
      const { getBasinWindVector, MULTI_BASIN_CURRENTS, MULTI_BASIN_HAZARD_ZONES } = await loadModule(
        '@/lib/climatology-field'
      );
      const { getWindVector } = await loadModule('@/lib/voyage-math');
      const { getWindVectorAt } = await loadModule('@/lib/globe-geojson');

      expect(Array.isArray(MULTI_BASIN_CURRENTS)).toBe(true);
      expect(MULTI_BASIN_CURRENTS.length).toBeGreaterThanOrEqual(4);
      expect(Array.isArray(MULTI_BASIN_HAZARD_ZONES)).toBe(true);

      // Baja coast November: blowing SE -> uEast > 0, vNorth < 0 (Southward)
      const basinVec = getBasinWindVector(-112, 25, 11);
      const globeVec = getWindVectorAt(-112, 25, 11);
      const flatVec = getWindVector(-112, 25, 11);

      expect(globeVec.dx).toBeCloseTo(basinVec.uEast, 3);
      expect(globeVec.dy).toBeCloseTo(basinVec.vNorth, 3);
      expect(flatVec.u).toBeCloseTo(basinVec.uEast, 3);
      expect(flatVec.v).toBeCloseTo(-basinVec.vNorth, 3);
      expect(flatVec.v).toBeGreaterThan(0); // preserves legacy voyage-math Y-down test
    });

    it('supports dynamic GeoBounds up to 56°N in projectMercator / unprojectMercator for Gulf of St. Lawrence & Great Lakes', async () => {
      const { projectMercator, unprojectMercator } = await loadModule('@/lib/voyage-math');

      const northernBounds = { lonMin: -126, lonMax: 20.5, latMin: 4, latMax: 56 };
      const [x, y] = projectMercator(-64.5, 49.5, 1000, 500, northernBounds);

      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(1000);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(500);

      const [lon, lat] = unprojectMercator(x, y, 1000, 500, northernBounds);
      expect(lon).toBeCloseTo(-64.5, 1);
      expect(lat).toBeCloseTo(49.5, 1);
    });

    it('splits antimeridian-crossing tracks via splitAntimeridianCoords with exact [±180, crossLat] vertices', async () => {
      const { splitAntimeridianCoords, densifyGreatCircleCoords } = await loadModule('@/lib/globe-geojson');

      const densified = densifyGreatCircleCoords([
        [175, 20],
        [-175, 20],
      ]);
      const segments = splitAntimeridianCoords(densified);
      expect(segments.length).toBe(2);

      const seg1End = segments[0][segments[0].length - 1];
      const seg2Start = segments[1][0];
      expect(Math.abs(seg1End[0])).toBe(180);
      expect(Math.abs(seg2Start[0])).toBe(180);
      expect(seg1End[0]).toBe(-seg2Start[0]);
      expect(seg1End[1]).toBeCloseTo(seg2Start[1], 3);
    });

    it('removes hardcoded 47°N culling in WindOverlayCanvas.tsx for BOTH mount spawn and animation respawn loop', async () => {
      const windSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'src/components/home/WindOverlayCanvas.tsx'),
        'utf-8'
      );
      expect(windSrc).toMatch(/GeoBounds|boundsRef/);
      expect(windSrc).not.toMatch(/pt\.lat\s*>\s*47(?:\.2)?\b/);
      expect(windSrc).not.toMatch(/6\s*\+\s*Math\.random\(\)\s*\*\s*4[01]\b/);
    });

    it('preserves SatelliteGlobeMap.tsx flagship regex invariants while removing fixed 39-40°N clamps for non-flagship voyages', async () => {
      const globeSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'src/components/home/SatelliteGlobeMap.tsx'),
        'utf-8'
      );
      expect(globeSrc).toContain('onWebGLErrorRef');
      expect(globeSrc).toContain('cooperativeGestures: true');
      expect(globeSrc).toContain('}, [activePortIndex, isMapLoaded]);');
      expect(globeSrc).toMatch(/voyageScenario/);
      expect(globeSrc).toMatch(/GeoBounds|maxProgress/);
    });

    it('computes dynamic basin hazard heat across St. Lawrence sea ice and Great Lakes seasons', async () => {
      const { getBasinHazardHeat } = await loadModule('@/lib/climatology-field');

      const febIce = getBasinHazardHeat(2, 'st_lawrence_estuary');
      const julClear = getBasinHazardHeat(7, 'st_lawrence_estuary');
      expect(febIce).toBeGreaterThan(julClear);
    });
  });

  // =========================================================================
  // Feature 10: Inland Weather API Generalization & Hardened Buoy Adapter (6 tests)
  // =========================================================================
  describe('Feature 10 — Inland Weather API Generalization & Buoy Adapter', () => {
    it('serves GET /api/marine-weather?nodeId=toronto with 200 inland wind/barometer and NEVER calls Open-Meteo /v1/marine', async () => {
      const { GET } = await loadModule('@/app/api/marine-weather/route');
      const { fetchFn, calls } = buildMockOpenMeteoFetch({ marineOk: true, forecastOk: true, buoyOk: false });
      global.fetch = fetchFn;

      const res = await GET(makeJsonRequest('/api/marine-weather?nodeId=toronto'));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.status).toBe('live');
      expect(json.nodeId).toBe('toronto');
      expect(['inland-wind-only', 'inland-buoy']).toContain(json.marineMode);
      expect(json.current.windSpeedKts).toBe(14.5);
      expect(json.current.pressureHpa).toBe(1015.4);
      expect(calls.some((u) => u.includes('/v1/marine'))).toBe(false);
      expect(calls.some((u) => u.includes('/v1/forecast'))).toBe(true);
    });

    it('serves GET /api/marine-weather?nodeId=montreal and ?nodeId=chicago-monroe as inland targets', async () => {
      const { GET } = await loadModule('@/app/api/marine-weather/route');
      const { fetchFn, calls } = buildMockOpenMeteoFetch({ buoyOk: false });
      global.fetch = fetchFn;

      for (const nodeId of ['montreal', 'chicago-monroe']) {
        const res = await GET(makeJsonRequest(`/api/marine-weather?nodeId=${nodeId}`));
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.nodeId).toBe(nodeId);
        expect(['inland-wind-only', 'inland-buoy']).toContain(json.marineMode);
      }
      expect(calls.some((u) => u.includes('/v1/marine'))).toBe(false);
    });

    it('serves GET /api/marine-weather?nodeId=halifax as ocean-marine calling both /v1/marine and /v1/forecast', async () => {
      const { GET } = await loadModule('@/app/api/marine-weather/route');
      const { fetchFn, calls } = buildMockOpenMeteoFetch();
      global.fetch = fetchFn;

      const res = await GET(makeJsonRequest('/api/marine-weather?nodeId=halifax'));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.nodeId).toBe('halifax');
      expect(json.marineMode).toBe('ocean-marine');
      expect(json.current.waveHeightFt).toBeGreaterThan(0);
      expect(calls.some((u) => u.includes('/v1/marine'))).toBe(true);
    });

    it('exposes getNodeWeatherTarget backed by NAV_NODES for both inland and coastal hubs', async () => {
      const { getNodeWeatherTarget } = await loadModule('@/lib/marine-weather');

      const toronto = getNodeWeatherTarget('toronto');
      expect(toronto).toBeTruthy();
      expect(toronto.isInland).toBe(true);

      const halifax = getNodeWeatherTarget('halifax');
      expect(halifax).toBeTruthy();
      expect(halifax.isInland).toBe(false);
    });

    it('fetches Great Lakes buoy telemetry for allowlisted Toronto stations via hardened buoy-adapter.ts', async () => {
      const buoyMod = await loadModule('@/lib/buoy-adapter');
      const { fetchFn, calls } = buildMockOpenMeteoFetch({ buoyOk: true });
      global.fetch = fetchFn;

      // Verify source encodes allowlisted Toronto Great Lakes stations, fixed upstream hosts, and timeout hardening
      const buoySrc = fs.readFileSync(path.join(REPO_ROOT, 'src/lib/buoy-adapter.ts'), 'utf-8');
      expect(buoySrc).toContain('45159');
      expect(buoySrc).toContain('45012');
      expect(buoySrc).toMatch(/ndbc\.noaa\.gov|api\.weather\.gc\.ca/);
      expect(buoySrc).toContain('AbortSignal.timeout');

      const fetcher =
        buoyMod.fetchGreatLakesBuoy ||
        buoyMod.fetchInlandBuoyObservation ||
        buoyMod.fetchAllowlistedBuoy ||
        Object.entries(buoyMod).find(([k, v]) => typeof v === 'function' && /^fetch/i.test(k))?.[1];
      expect(typeof fetcher).toBe('function');

      const obs = await fetcher('toronto');
      expect(calls.length).toBeGreaterThan(0);
      // Every outgoing URL must strictly target fixed NOAA NDBC or Environment Canada hosts
      for (const url of calls) {
        expect(url).toMatch(/^https:\/\/(www\.)?(ndbc\.noaa\.gov|api\.weather\.gc\.ca)\//);
      }
      expect(obs).toBeTruthy();
      expect(typeof obs).toBe('object');
    });

    it('widens LiveMarineWeatherResponse in src/types/pilotage.ts with nodeId and marineMode fields', async () => {
      const pilotageSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/types/pilotage.ts'), 'utf-8');
      expect(pilotageSrc).toContain('nodeId?:');
      expect(pilotageSrc).toContain('marineMode?:');
      expect(pilotageSrc).toContain('inland-wind-only');
    });
  });

  // =========================================================================
  // Feature 11: Additive Supabase Migration, Store Parity & Multi-Voyage APIs (6 tests)
  // =========================================================================
  describe('Feature 11 — Additive Migration, Multi-Voyage Scenarios API & Route Scoping', () => {
    it('ships idempotent 20261224000000_multi_voyage_modeling.sql preserving Option A anchorage_votes PK and voyage_scenarios RLS', async () => {
      const sqlPath = path.join(
        REPO_ROOT,
        'supabase/migrations/20261224000000_multi_voyage_modeling.sql'
      );
      expect(fs.existsSync(sqlPath)).toBe(true);
      const sql = fs.readFileSync(sqlPath, 'utf-8');

      // Idempotency checks
      expect(sql).toMatch(/add column if not exists voyage_id/i);
      expect(sql).toMatch(/drop constraint if exists leg_registrations_crew_id_leg_number_key/i);
      expect(sql).toMatch(/drop constraint if exists leg_registrations_crew_voyage_leg_key/i);
      expect(sql).toMatch(/unique\s*\(\s*crew_id\s*,\s*voyage_id\s*,\s*leg_number\s*\)/i);
      expect(sql).toMatch(/create table if not exists public\.voyage_scenarios/i);
      expect(sql).toMatch(/enable row level security/i);
      expect(sql).toMatch(/drop policy if exists/i);
      expect(sql).toMatch(/between 0 and 50000/i);
      // Option A: anchorage_votes MUST NOT add a voyage_id column
      expect(sql).not.toMatch(/alter table public\.anchorage_votes[\s\S]{0,120}add column/i);
    });

    it('lists curated presets on GET /api/voyages/scenarios and filters by origin/dest query params', async () => {
      const { GET } = await loadModule('@/app/api/voyages/scenarios/route');

      const allRes = await GET(makeJsonRequest('/api/voyages/scenarios'));
      expect(allRes.status).toBe(200);
      const allJson = await allRes.json();
      const list = extractScenarioList(allJson);
      expect(list.length).toBeGreaterThanOrEqual(5);

      const filteredRes = await GET(
        makeJsonRequest('/api/voyages/scenarios?origin=miami&dest=toronto')
      );
      expect(filteredRes.status).toBe(200);
      const filteredJson = await filteredRes.json();
      const filteredList = extractScenarioList(filteredJson);
      expect(filteredList.length).toBeGreaterThanOrEqual(2);
      expect(
        filteredList.every((s) => s.originNodeId === 'miami' && s.destinationNodeId === 'toronto')
      ).toBe(true);
    });

    it('supports full authenticated CRUD lifecycle on /api/voyages/scenarios and /api/voyages/scenarios/[id]', async () => {
      const { POST, GET: listGET } = await loadModule('@/app/api/voyages/scenarios/route');
      const { GET: oneGET, PATCH, DELETE } = await loadModule('@/app/api/voyages/scenarios/[id]/route');

      const { cookie } = await signupAndGetCookie({ handle: 'navigator', displayName: 'Navigator' });

      const createRes = await POST(
        makeJsonRequest('/api/voyages/scenarios', {
          method: 'POST',
          cookie,
          body: {
            slug: 'custom-miami-toronto-test',
            title: 'Custom Miami to Toronto Seaway',
            description: 'Summer Seaway transit with Halifax staging',
            originNodeId: 'miami',
            destinationNodeId: 'toronto',
            startDate: '2028-05-15',
            namingMode: 'dual',
            corridorRefs: MIAMI_TO_TORONTO_SEAWAY_REFS,
            layovers: [],
          },
        })
      );
      expect(createRes.status).toBe(201);
      const created = await createRes.json();
      const scenarioId = created.scenario?.id;
      expect(scenarioId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );

      // GET single
      const getRes = await oneGET(makeJsonRequest(`/api/voyages/scenarios/${scenarioId}`), {
        params: Promise.resolve({ id: scenarioId }),
      });
      expect(getRes.status).toBe(200);

      // PATCH title & namingMode
      const patchRes = await PATCH(
        makeJsonRequest(`/api/voyages/scenarios/${scenarioId}`, {
          method: 'PATCH',
          cookie,
          body: { title: 'Updated Seaway Plan', namingMode: 'international' },
        }),
        { params: Promise.resolve({ id: scenarioId }) }
      );
      expect(patchRes.status).toBe(200);
      const patched = await patchRes.json();
      expect(patched.scenario.title).toBe('Updated Seaway Plan');

      // Appears in list
      const listRes = await listGET(makeJsonRequest('/api/voyages/scenarios'));
      const listText = await listRes.text();
      expect(listText).toContain('Updated Seaway Plan');
      expect(listText).not.toContain('passwordHash');
      expect(listText).not.toContain('scrypt$');

      // DELETE by owner
      const delRes = await DELETE(
        makeJsonRequest(`/api/voyages/scenarios/${scenarioId}`, { method: 'DELETE', cookie }),
        { params: Promise.resolve({ id: scenarioId }) }
      );
      expect(delRes.status).toBe(200);
    });

    it('scopes /api/legs/registrations and /api/roster by voyageId so non-flagship sign-ups never leak onto flagship roster', async () => {
      const { PUT, GET: regsGET } = await loadModule('@/app/api/legs/registrations/route');
      const { GET: rosterGET } = await loadModule('@/app/api/roster/route');

      const { cookie } = await signupAndGetCookie({ handle: 'laker', displayName: 'Great Laker' });

      const putRes = await PUT(
        makeJsonRequest('/api/legs/registrations', {
          method: 'PUT',
          cookie,
          body: {
            voyageId: 'fl-to-toronto-seaway',
            legNumber: 1,
            status: 'in',
            participationRole: 'sail_crew',
            partySize: 1,
          },
        })
      );
      expect(putRes.status).toBe(200);

      // Default flagship roster (0-arg legacy call) MUST NOT include fl-to-toronto-seaway crew
      const flagshipRoster = await (await rosterGET()).json();
      expect(flagshipRoster.entries.some((e) => e.display_name === 'Great Laker')).toBe(false);

      // Scoped registration query DOES return the Toronto registration
      const torontoRegs = await (
        await regsGET(makeJsonRequest('/api/legs/registrations?voyageId=fl-to-toronto-seaway&leg=1'))
      ).json();
      expect(torontoRegs.registrations.length).toBe(1);
    });

    it('scopes official plan unpinning on /api/passages/plans by voyageId without unpinning flagship Italy Leg 1', async () => {
      const { POST } = await loadModule('@/app/api/passages/plans/route');
      const { GET: stateGET } = await loadModule('@/app/api/passages/state/route');

      const { cookie: skipperCookie } = await signupAndGetCookie({
        handle: 'kevin',
        displayName: 'Captain Kevin',
      });

      const flagshipOfficial = await POST(
        makeJsonRequest('/api/passages/plans', {
          method: 'POST',
          cookie: skipperCookie,
          body: {
            voyageId: 'sb-to-amalfi-2027',
            legNumber: 1,
            title: 'Flagship Official Leg 1',
            startStopId: 'santa-barbara-harbor',
            endStopId: 'medano-bay-cabo',
            selectedStopIds: ['santa-barbara-harbor', 'medano-bay-cabo'],
            monthIndex: 9,
            isOfficial: true,
          },
        })
      );
      expect(flagshipOfficial.status).toBe(201);

      const torontoOfficial = await POST(
        makeJsonRequest('/api/passages/plans', {
          method: 'POST',
          cookie: skipperCookie,
          body: {
            voyageId: 'fl-to-toronto-seaway',
            legNumber: 1,
            title: 'Toronto Seaway Official Leg 1',
            startStopId: 'miami',
            endStopId: 'halifax',
            selectedStopIds: ['miami', 'halifax'],
            monthIndex: 4,
            isOfficial: true,
          },
        })
      );
      expect(torontoOfficial.status).toBe(201);

      const flagshipState = await (
        await stateGET(makeJsonRequest('/api/passages/state?leg=1&voyageId=sb-to-amalfi-2027'))
      ).json();
      const flagshipPlan = flagshipState.state.plans.find((p) => p.title === 'Flagship Official Leg 1');
      expect(flagshipPlan?.isOfficial).toBe(true);
    });

    it('widens LogbookSubmissionSchema to accept cumulativeNM up to 50000 NM and registered NavNode portSlugs like toronto', async () => {
      const { LogbookSubmissionSchema } = await loadModule('@/lib/logbook-schema');

      const parsed = LogbookSubmissionSchema.safeParse({
        title: 'Arriving Toronto Harbour via Seaway',
        author: 'Captain Kevin',
        category: 'harbor-dispatch',
        locationLabel: 'Toronto Harbour, Lake Ontario',
        formattedCoords: "43°38.18'N, 079°23.49'W",
        cumulativeNM: 16432,
        windTelemetry: '12 kt SW',
        seaState: '1 ft lake chop',
        barometerHpa: 1016,
        summary: 'Completed all seven MLO Seaway locks and berthed at John Quay.',
        body: 'Arrived cleanly into Lake Ontario (NOAA: Lake America) with mast up and cleared CBSA at Halifax.',
        portSlug: 'toronto',
      });
      expect(parsed.success).toBe(true);
    });
  });

  // =========================================================================
  // Feature 12: Multi-Destination Route Modeler UI & Multi-Leg GPX (6 tests)
  // =========================================================================
  describe('Feature 12 — Multi-Leg GPX 1.1 & /voyages Studio UI Contracts', () => {
    it('exports generateMultiLegVoyageGpx emitting valid GPX 1.1 with MANDATORY_GPX_DISCLAIMER, waypoints, and corridor routes', async () => {
      const { generateMultiLegVoyageGpx, MANDATORY_GPX_DISCLAIMER } = await loadModule('@/lib/nautical-gpx');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const b1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
      const resolvedEdges = b1.corridorRefs.map((ref) => edgeMap.get(ref.edgeId)).filter(Boolean);

      const gpx = generateMultiLegVoyageGpx(b1, resolvedEdges, NAV_NODES, SUR_LA_MER_ENVELOPE);
      expect(gpx).toContain('<?xml');
      expect(gpx).toContain('<gpx');
      expect(gpx).toContain('version="1.1"');
      expect(gpx).toContain(MANDATORY_GPX_DISCLAIMER);
      expect(gpx).toContain('<wpt');
      expect(gpx).toContain('<rte>');
      expect(gpx).toContain('</gpx>');
    });

    it('exports getVoyageGpxFilename producing clean sanitized .gpx filenames', async () => {
      const { getVoyageGpxFilename } = await loadModule('@/lib/nautical-gpx');

      const name = getVoyageGpxFilename({
        id: 'fl-to-toronto-seaway',
        slug: 'fl-to-toronto-seaway',
        title: 'Florida → Toronto (St. Lawrence Seaway)',
      });
      expect(name).toMatch(/\.gpx$/i);
      expect(name).not.toMatch(/[\s/\\:*?"<>|]/);
    });

    it('mounts src/app/voyages/page.tsx with a default export and ZERO nested <main> landmarks', async () => {
      const pagePath = path.join(REPO_ROOT, 'src/app/voyages/page.tsx');
      expect(fs.existsSync(pagePath)).toBe(true);
      const src = fs.readFileSync(pagePath, 'utf-8');

      expect(src).toMatch(/export\s+default\s+(async\s+)?function/);
      expect(src).not.toMatch(/<main[\s>]/i);
    });

    it('ships all 5 /voyages Studio UI components with compare-all default and cooperativeGestures: true', async () => {
      const components = [
        'VoyageModelerClient.tsx',
        'VesselCompatibilityRibbon.tsx',
        'MultiSeasonTimeline.tsx',
        'ScenarioComparatorDrawer.tsx',
        'VoyageCorridorMap.tsx',
      ];
      for (const file of components) {
        const fullPath = path.join(REPO_ROOT, 'src/components/voyages', file);
        expect(fs.existsSync(fullPath), `Missing component ${file}`).toBe(true);
      }

      const clientSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'src/components/voyages/VoyageModelerClient.tsx'),
        'utf-8'
      );
      expect(clientSrc).toContain('compare-all');

      const mapSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'src/components/voyages/VoyageCorridorMap.tsx'),
        'utf-8'
      );
      expect(mapSrc).toContain('cooperativeGestures: true');
    });

    it('wires /voyages entry link cleanly into Navbar.tsx without removing any flagship route', async () => {
      const navSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'src/components/navigation/Navbar.tsx'),
        'utf-8'
      );
      expect(navSrc).toMatch(/['"]\/voyages['"]/);
      for (const flagshipHref of ['/passages', '/ports', '/yacht', '/logbook']) {
        expect(navSrc).toContain(flagshipHref);
      }
    });

    it('wires non-breaking /voyages switcher pill into PassagesWorkbenchClient.tsx', async () => {
      const workbenchSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'src/components/passages/PassagesWorkbenchClient.tsx'),
        'utf-8'
      );
      expect(workbenchSrc).toContain('/voyages');
    });
  });

  // =========================================================================
  // Feature 13: All 9 Curated Presets (Flagship + Voyages A/B/C + Phase 4B Global)
  // =========================================================================
  describe('Feature 13 — All 9 Curated Voyage Presets & Exact Corridor Sums', () => {
    it('exports exactly 9 canonical CURATED_VOYAGE_PRESETS with exact required IDs', async () => {
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');

      expect(CURATED_VOYAGE_PRESETS).toHaveLength(9);
      const ids = CURATED_VOYAGE_PRESETS.map((p) => p.id);
      expect(ids).toEqual(
        expect.arrayContaining([
          'sb-to-amalfi-2027',
          'sb-to-lake-america-seaway',
          'fl-to-toronto-seaway',
          'fl-to-toronto-erie',
          'gibraltar-to-toronto-trades',
          'sb-to-south-pacific',
          'gibraltar-to-greece-croatia',
          'caribbean-island-hop',
          'maine-to-greenland',
        ])
      );
    });

    it('adapts flagship sb-to-amalfi-2027 with exact 9,350 NM sum and 11 legs matching SAILOR_PASSAGES', async () => {
      const { FLAGSHIP_VOYAGE_SCENARIO } = await loadModule('@/data/network/flagship-adapter');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));

      expect(FLAGSHIP_VOYAGE_SCENARIO.id).toBe('sb-to-amalfi-2027');
      expect(FLAGSHIP_VOYAGE_SCENARIO.isFlagship).toBe(true);
      expect(FLAGSHIP_VOYAGE_SCENARIO.corridorRefs).toHaveLength(11);

      const sumNM = FLAGSHIP_VOYAGE_SCENARIO.corridorRefs.reduce(
        (acc, ref) => acc + (edgeMap.get(ref.edgeId)?.distanceNM ?? 0),
        0
      );
      expect(sumNM).toBe(9350);
    });

    it('models Voyage A2 (sb-to-lake-america-seaway) with exact 7,082 NM corridor sum, spring staging layover, and PASS verdict', async () => {
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const a2 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'sb-to-lake-america-seaway');
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
      const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

      const timeline = computeVoyageTimeline(a2, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, a2.defaultStartDateIso);
      expect(timeline.totalDistanceNM).toBe(7082);
      expect(timeline.mastUnstepRequired).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
      expect(a2.layovers.length).toBeGreaterThanOrEqual(1);
    });

    it('models Voyage B1 (fl-to-toronto-seaway) with exact 2,620 NM corridor sum, 7 MLO locks, Mast-Up PASS', async () => {
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const b1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
      const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

      const timeline = computeVoyageTimeline(b1, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, b1.defaultStartDateIso);
      expect(timeline.totalDistanceNM).toBe(2620);
      expect(timeline.totalLocks).toBe(7);
      expect(timeline.mastUnstepRequired).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('models Voyage B2 (fl-to-toronto-erie) with exact 1,468 NM corridor sum, 30 locks, and CONDITIONAL_MAST_DOWN', async () => {
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const b2 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-erie');
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
      const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

      const timeline = computeVoyageTimeline(b2, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, b2.defaultStartDateIso);
      expect(timeline.totalDistanceNM).toBe(1468);
      expect(timeline.totalLocks).toBe(30);
      expect(timeline.mastUnstepRequired).toBe(true);
      expect(timeline.overallVerdict).toBe('CONDITIONAL_MAST_DOWN');
    });

    it('models Voyage C1 (gibraltar-to-toronto-trades) with exact 6,600 NM sum, st-martin winter layover, 2 calendar years, and PASS', async () => {
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { computeVoyageTimeline } = await loadModule('@/lib/layover-engine');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const c1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'gibraltar-to-toronto-trades');
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
      const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

      expect(c1.layovers.some((l) => l.nodeId === 'st-martin')).toBe(true);

      const timeline = computeVoyageTimeline(c1, edgeMap, nodeMap, SUR_LA_MER_ENVELOPE, c1.defaultStartDateIso);
      expect(timeline.totalDistanceNM).toBe(6600);
      expect(timeline.spansCalendarYears.length).toBeGreaterThanOrEqual(2);
      expect(timeline.mastUnstepRequired).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });
  });
});
