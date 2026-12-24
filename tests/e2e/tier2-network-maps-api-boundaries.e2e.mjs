import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  REPO_ROOT,
  loadModule,
  resetAllFallbackStores,
  restoreOriginalFetch,
  makeJsonRequest,
  makeRawJsonRequest,
  signupAndGetCookie,
  MIAMI_TO_TORONTO_SEAWAY_REFS,
  buildMockOpenMeteoFetch,
} from './helpers/e2e-harness.mjs';

describe('Tier 2 — Network, Maps, Weather, API & Preset Boundaries (M2–M5)', () => {
  beforeEach(async () => {
    await resetAllFallbackStores();
  });

  afterEach(() => {
    restoreOriginalFetch();
  });

  // =========================================================================
  // Feature 2 Boundaries — Maritime Edge Case #1 (5 tests)
  // =========================================================================
  describe('Feature 2 Boundaries — Alias Normalization & Safety (Edge Case #1)', () => {
    it('Edge Case #1: resolves whitespace-padded and mixed-case "  lAkE aMeRiCa  " cleanly to lake-ontario / toronto', async () => {
      const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      const res = resolveDestinationQuery('  lAkE aMeRiCa  ', NAV_NODES, BASIN_REGISTRY);
      expect(res).toBeTruthy();
      expect(JSON.stringify(res)).toContain('lake-ontario');
      expect(JSON.stringify(res)).toContain('toronto');
    });

    it('returns null or empty resolution cleanly for unknown destination queries without throwing', async () => {
      const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      const res = resolveDestinationQuery('Atlantis Sunken Harbor 9999', NAV_NODES, BASIN_REGISTRY);
      const isEmpty = res === null || res === undefined || (Array.isArray(res) && res.length === 0) || res?.matched === false;
      expect(isEmpty).toBe(true);
    });

    it('handles empty and whitespace-only destination queries safely without throwing', async () => {
      const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      for (const q of ['', '   ', '\t\n']) {
        const res = resolveDestinationQuery(q, NAV_NODES, BASIN_REGISTRY);
        const isEmpty = res === null || res === undefined || (Array.isArray(res) && res.length === 0) || res?.matched === false;
        expect(isEmpty).toBe(true);
      }
    });

    it('formats non-disputed basins cleanly without duplicated parentheses in dual mode', async () => {
      const { formatJurisdictionalName } = await loadModule('@/lib/alias-resolver');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      const med = BASIN_REGISTRY.find((b) => b.id === 'mediterranean');
      expect(med).toBeDefined();
      const formatted = formatJurisdictionalName(med, 'dual');
      expect(formatted).not.toContain('NOAA:');
      expect(formatted).toContain(med.canonicalName);
    });

    it('handles prototype-pollution strings (__proto__, constructor, toString) safely in resolveDestinationQuery', async () => {
      const { resolveDestinationQuery } = await loadModule('@/lib/alias-resolver');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { BASIN_REGISTRY } = await loadModule('@/data/network/basins-and-aliases');

      for (const bad of ['__proto__', 'constructor', 'prototype', 'toString']) {
        const res = resolveDestinationQuery(bad, NAV_NODES, BASIN_REGISTRY);
        const isEmpty = res === null || res === undefined || (Array.isArray(res) && res.length === 0) || res?.matched === false;
        expect(isEmpty).toBe(true);
      }
    });
  });

  // =========================================================================
  // Feature 8 Boundaries — Maritime Edge Cases #6 & #11 (5 tests)
  // =========================================================================
  describe('Feature 8 Boundaries — Fee Ledger & Sovereign Clearance Edge Cases (#6, #11)', () => {
    it('Edge Case #6: separates Panama ACP Form 4352 upfront ($3,975), refundable ($1,060), processing ($25), and net ($2,940)', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const a2 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'sb-to-lake-america-seaway');
      const ledger = computeVoyageRegulatoryLedger(a2, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      const fees = ledger.fees || ledger.feeItems || [];
      const panamaFee = fees.find((f) => /panama|acp/i.test(`${f.feeId || f.id} ${f.label}`));
      expect(panamaFee).toBeDefined();
      expect(panamaFee.upfrontCash).toBe(3975);
      expect(panamaFee.refundableDepositAmount).toBe(1060);
      expect(panamaFee.refundProcessingFee).toBe(25);
      expect(panamaFee.netCost).toBe(2940);
    });

    it('records $0 recreational lock tolls for 2026 NYS Eastern Erie & Oswego Canals on fl-to-toronto-erie', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const b2 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-erie');
      const ledger = computeVoyageRegulatoryLedger(b2, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      const fees = ledger.fees || ledger.feeItems || [];
      const nysFee = fees.find((f) => /erie|nys|oswego/i.test(`${f.feeId || f.id} ${f.label}`));
      expect(nysFee).toBeDefined();
      expect(nysFee.upfrontCash).toBe(0);
      expect(nysFee.netCost).toBe(0);
    });

    it('Edge Case #11: surfaces Snell & Eisenhower continuous-transit vs CBP ROAM reporting rules on MLO Seaway', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const b1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const ledger = computeVoyageRegulatoryLedger(b1, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      const serialized = JSON.stringify(ledger);
      expect(serialized).toMatch(/Snell/i);
      expect(serialized).toMatch(/Eisenhower/i);
      expect(serialized).toMatch(/in-transit|continuous|CBP|ROAM/i);
    });

    it('Edge Case #11: includes CBSA strict zero-tolerance firearms/restricted-items warning on Canadian entry', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const b1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const ledger = computeVoyageRegulatoryLedger(b1, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      expect(JSON.stringify(ledger)).toMatch(/firearm|weapon|flare|restricted/i);
    });

    it('produces zero international border crossings for a purely domestic U.S. scenario (miami -> new-york-harbor)', async () => {
      const { computeVoyageRegulatoryLedger } = await loadModule('@/lib/regulatory-ledger');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const domesticScenario = {
        id: 'domestic-us-test',
        slug: 'domestic-us-test',
        title: 'Miami to NYC Domestic',
        tagline: 'Domestic U.S. offshore leg',
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: 'miami',
        destinationNodeId: 'new-york-harbor',
        defaultStartDateIso: '2028-05-15',
        corridorRefs: [{ edgeId: 'miami-to-nyc-offshore', direction: 'forward' }],
        layovers: [],
        bounds: { lonMin: -82, lonMax: -70, latMin: 24, latMax: 42 },
      };

      const ledger = computeVoyageRegulatoryLedger(domesticScenario, NAV_NODES, CORRIDOR_EDGES, SUR_LA_MER_ENVELOPE);
      const clearances = ledger.clearances ?? ledger.borderClearances;
      expect(Array.isArray(clearances)).toBe(true);
      expect(clearances).toHaveLength(0);
    });
  });

  // =========================================================================
  // Feature 9 Boundaries — Poles, N=1 Track, Antimeridian & Short Voyages (6 tests)
  // =========================================================================
  describe('Feature 9 Boundaries — Mercator Poles, N=1 Track & Antimeridian Wrapping', () => {
    it('clamps Mercator projection at ±90° poles to finite coordinates without ±Infinity or NaN', async () => {
      const { mercatorY, projectMercator } = await loadModule('@/lib/voyage-math');

      expect(Number.isFinite(mercatorY(90))).toBe(true);
      expect(Number.isFinite(mercatorY(-90))).toBe(true);

      const [sx, sy] = projectMercator(0, -90, 1000, 500);
      const [nx, ny] = projectMercator(0, 90, 1000, 500);
      expect(Number.isFinite(sx)).toBe(true);
      expect(Number.isFinite(sy)).toBe(true);
      expect(Number.isFinite(nx)).toBe(true);
      expect(Number.isFinite(ny)).toBe(true);
    });

    it('handles N=1 single-point track cleanly in getBoatPosition without throwing or NaN', async () => {
      const { getBoatPosition } = await loadModule('@/lib/voyage-math');

      const pos = getBoatPosition(50, [{ lon: -79.39, lat: 43.64, portIdx: 0 }], [0]);
      expect(pos.lon).toBeCloseTo(-79.39, 2);
      expect(pos.lat).toBeCloseTo(43.64, 2);
      expect(Number.isFinite(pos.heading)).toBe(true);
    });

    it('interpolates antimeridian crossing (175° -> -175°) near ±180° with eastward heading ≈ 0 rad (NOT lon=0° or -π)', async () => {
      const { getBoatPosition } = await loadModule('@/lib/voyage-math');

      const pos = getBoatPosition(
        50,
        [
          { lon: 175, lat: 20, portIdx: 0 },
          { lon: -175, lat: 20, portIdx: 1 },
        ],
        [0, 1]
      );
      expect(Math.abs(pos.lon)).toBeGreaterThan(178);
      expect(Math.abs(pos.heading)).toBeLessThan(0.2); // East ≈ 0 rad, not ±π
    });

    it('computes accurate ~90° eastbound arrival heading at progress=100 on a 1-leg voyage in buildBoatFeatureGeoJSON', async () => {
      const { buildBoatFeatureGeoJSON } = await loadModule('@/lib/globe-geojson');

      const track = [
        { lon: -70, lat: 35, portIdx: 0 },
        { lon: -60, lat: 35, portIdx: 1 },
      ];
      const boat = buildBoatFeatureGeoJSON(100, track, [0, 1]);
      expect(boat.properties.headingDeg).toBeGreaterThanOrEqual(80);
      expect(boat.properties.headingDeg).toBeLessThanOrEqual(100);
    });

    it('inserts exact interpolated [±180, crossLat] boundary vertices in splitAntimeridianCoords for both E->W and W->E crossings', async () => {
      const { splitAntimeridianCoords } = await loadModule('@/lib/globe-geojson');

      const eastbound = splitAntimeridianCoords([
        [170, 10],
        [-170, 20],
      ]);
      expect(eastbound).toHaveLength(2);
      expect(eastbound[0][eastbound[0].length - 1][0]).toBe(180);
      expect(eastbound[1][0][0]).toBe(-180);
      expect(eastbound[0][eastbound[0].length - 1][1]).toBeCloseTo(15, 1);
      expect(eastbound[1][0][1]).toBeCloseTo(15, 1);

      const westbound = splitAntimeridianCoords([
        [-170, 20],
        [170, 10],
      ]);
      expect(westbound).toHaveLength(2);
      expect(westbound[0][westbound[0].length - 1][0]).toBe(-180);
      expect(westbound[1][0][0]).toBe(180);
    });

    it('keeps densifyGreatCircleCoords 1-point passthrough returning [number, number][] for backward compatibility', async () => {
      const { densifyGreatCircleCoords } = await loadModule('@/lib/globe-geojson');

      const single = densifyGreatCircleCoords([[-10, 20]]);
      expect(single).toEqual([[-10, 20]]);
    });
  });

  // =========================================================================
  // Feature 10 Boundaries — Weather SSRF, Empty Query & Graceful Fallback (5 tests)
  // =========================================================================
  describe('Feature 10 Boundaries — Weather SSRF Hardening & Fallback Resilience', () => {
    it('rejects SSRF metadata URL (?nodeId=http://169.254.169.254) with HTTP 400 without issuing any outbound fetch', async () => {
      const { GET } = await loadModule('@/app/api/marine-weather/route');
      const { fetchFn, calls } = buildMockOpenMeteoFetch();
      global.fetch = fetchFn;

      const res = await GET(
        makeJsonRequest('/api/marine-weather?nodeId=http://169.254.169.254/latest/meta-data')
      );
      expect(res.status).toBe(400);
      expect(calls).toHaveLength(0);
    });

    it('rejects path-traversal and unknown nodeIds with HTTP 400 and zero outbound requests', async () => {
      const { GET } = await loadModule('@/app/api/marine-weather/route');
      const { fetchFn, calls } = buildMockOpenMeteoFetch();
      global.fetch = fetchFn;

      for (const bad of ['../../etc/passwd', 'unknown-port-xyz', '__proto__']) {
        const res = await GET(
          makeJsonRequest(`/api/marine-weather?nodeId=${encodeURIComponent(bad)}`)
        );
        expect(res.status).toBe(400);
      }
      expect(calls).toHaveLength(0);
    });

    it('preserves "slug" in HTTP 400 error message when query is empty (matching legacy /slug/i contract)', async () => {
      const { GET } = await loadModule('@/app/api/marine-weather/route');

      const res = await GET(makeJsonRequest('/api/marine-weather'));
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toMatch(/slug/i);
    });

    it('returns HTTP 200 status: "fallback" gracefully when upstream Open-Meteo fails on an inland node', async () => {
      const { GET } = await loadModule('@/app/api/marine-weather/route');
      const { fetchFn } = buildMockOpenMeteoFetch({ marineOk: false, forecastOk: false, buoyOk: false });
      global.fetch = fetchFn;

      const res = await GET(makeJsonRequest('/api/marine-weather?nodeId=toronto'));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.status).toBe('fallback');
      expect(json.nodeId).toBe('toronto');
      expect(json.forecast72h).toEqual([]);
    });

    it('rejects unlisted/arbitrary station IDs in buoy-adapter.ts with zero outbound requests', async () => {
      const buoyMod = await loadModule('@/lib/buoy-adapter');
      const { fetchFn, calls } = buildMockOpenMeteoFetch();
      global.fetch = fetchFn;

      const fetcher =
        buoyMod.fetchGreatLakesBuoy ||
        buoyMod.fetchInlandBuoyObservation ||
        buoyMod.fetchAllowlistedBuoy ||
        Object.entries(buoyMod).find(([k, v]) => typeof v === 'function' && /^fetch/i.test(k))?.[1];
      expect(typeof fetcher).toBe('function');

      const resUrl = await fetcher('http://169.254.169.254/latest/meta-data');
      const resUnknown = await fetcher('unknown-unlisted-station-99999');
      expect(calls).toHaveLength(0);
      expect(
        resUrl === null || resUrl === undefined || resUrl === false || (Array.isArray(resUrl) && resUrl.length === 0)
      ).toBe(true);
      expect(
        resUnknown === null ||
          resUnknown === undefined ||
          resUnknown === false ||
          (Array.isArray(resUnknown) && resUnknown.length === 0)
      ).toBe(true);
    });
  });

  // =========================================================================
  // Feature 11 Boundaries — Scenario API Auth, RBAC, Zod, UUID, Proto & Rate Limit (9 tests)
  // =========================================================================
  describe('Feature 11 Boundaries — /api/voyages/scenarios Security Hardening', () => {
    const validScenarioBody = {
      slug: 'security-test-voyage',
      title: 'Security Test Voyage',
      originNodeId: 'miami',
      destinationNodeId: 'toronto',
      startDate: '2028-06-01',
      corridorRefs: MIAMI_TO_TORONTO_SEAWAY_REFS,
      layovers: [],
    };

    it('returns HTTP 401 when unauthenticated caller POSTs to /api/voyages/scenarios', async () => {
      const { POST } = await loadModule('@/app/api/voyages/scenarios/route');

      const res = await POST(
        makeJsonRequest('/api/voyages/scenarios', { method: 'POST', body: validScenarioBody })
      );
      expect(res.status).toBe(401);
    });

    it('returns HTTP 403 when non-skipper crew passes isOfficial: true on POST /api/voyages/scenarios', async () => {
      const { POST } = await loadModule('@/app/api/voyages/scenarios/route');
      const { cookie } = await signupAndGetCookie({ handle: 'crew1', displayName: 'Crew One' });

      const res = await POST(
        makeJsonRequest('/api/voyages/scenarios', {
          method: 'POST',
          cookie,
          body: { ...validScenarioBody, isOfficial: true },
        })
      );
      expect(res.status).toBe(403);
    });

    it('returns HTTP 403 when non-skipper owner attempts to escalate isOfficial: true via PATCH /api/voyages/scenarios/[id]', async () => {
      const { POST } = await loadModule('@/app/api/voyages/scenarios/route');
      const { PATCH } = await loadModule('@/app/api/voyages/scenarios/[id]/route');
      const { cookie } = await signupAndGetCookie({ handle: 'crew2', displayName: 'Crew Two' });

      const created = await (
        await POST(makeJsonRequest('/api/voyages/scenarios', { method: 'POST', cookie, body: validScenarioBody }))
      ).json();
      const id = created.scenario.id;

      const patchRes = await PATCH(
        makeJsonRequest(`/api/voyages/scenarios/${id}`, {
          method: 'PATCH',
          cookie,
          body: { isOfficial: true },
        }),
        { params: Promise.resolve({ id }) }
      );
      expect(patchRes.status).toBe(403);
    });

    it('returns HTTP 400 on malformed non-UUID scenario ID (preventing Postgres 22P02)', async () => {
      const { GET, PATCH, DELETE } = await loadModule('@/app/api/voyages/scenarios/[id]/route');
      const { cookie } = await signupAndGetCookie({ handle: 'crew3', displayName: 'Crew Three' });

      const getRes = await GET(makeJsonRequest('/api/voyages/scenarios/not-a-uuid'), {
        params: Promise.resolve({ id: 'not-a-uuid' }),
      });
      expect(getRes.status).toBe(400);

      const patchRes = await PATCH(
        makeJsonRequest('/api/voyages/scenarios/not-a-uuid', {
          method: 'PATCH',
          cookie,
          body: { title: 'Updated' },
        }),
        { params: Promise.resolve({ id: 'not-a-uuid' }) }
      );
      expect(patchRes.status).toBe(400);

      const delRes = await DELETE(
        makeJsonRequest('/api/voyages/scenarios/not-a-uuid', { method: 'DELETE', cookie }),
        { params: Promise.resolve({ id: 'not-a-uuid' }) }
      );
      expect(delRes.status).toBe(400);
    });

    it('rejects reserved curated preset slug collisions (e.g. sb-to-amalfi-2027) with HTTP 400 or 409', async () => {
      const { POST } = await loadModule('@/app/api/voyages/scenarios/route');
      const { cookie } = await signupAndGetCookie({ handle: 'crew4', displayName: 'Crew Four' });

      const res = await POST(
        makeJsonRequest('/api/voyages/scenarios', {
          method: 'POST',
          cookie,
          body: { ...validScenarioBody, slug: 'sb-to-amalfi-2027' },
        })
      );
      expect([400, 409]).toContain(res.status);
    });

    it('rejects raw JSON prototype-pollution keys (__proto__, constructor) on POST /api/voyages/scenarios with HTTP 400', async () => {
      const { POST } = await loadModule('@/app/api/voyages/scenarios/route');
      const { cookie } = await signupAndGetCookie({ handle: 'crew5', displayName: 'Crew Five' });

      const rawProto =
        '{"slug":"proto-test-slug","title":"Proto Test","originNodeId":"miami","destinationNodeId":"toronto","startDate":"2028-06-01","corridorRefs":[],"layovers":[],"__proto__":{"isOfficial":true}}';
      const res1 = await POST(
        makeRawJsonRequest('/api/voyages/scenarios', rawProto, { method: 'POST', cookie })
      );
      expect(res1.status).toBe(400);

      const rawCtor =
        '{"slug":"ctor-test-slug","title":"Ctor Test","originNodeId":"miami","destinationNodeId":"toronto","startDate":"2028-06-01","corridorRefs":[],"layovers":[],"constructor":{"prototype":{"isOfficial":true}}}';
      const res2 = await POST(
        makeRawJsonRequest('/api/voyages/scenarios', rawCtor, { method: 'POST', cookie })
      );
      expect(res2.status).toBe(400);
    });

    it('rejects oversized Zod arrays (corridorRefs > 30 and layovers > 10) with HTTP 400', async () => {
      const { POST } = await loadModule('@/app/api/voyages/scenarios/route');
      const { cookie } = await signupAndGetCookie({ handle: 'crew6', displayName: 'Crew Six' });

      const tooManyRefs = Array.from({ length: 31 }, () => ({
        edgeId: 'miami-to-halifax-offshore',
        direction: 'forward',
      }));
      const resRefs = await POST(
        makeJsonRequest('/api/voyages/scenarios', {
          method: 'POST',
          cookie,
          body: { ...validScenarioBody, slug: 'too-many-refs', corridorRefs: tooManyRefs },
        })
      );
      expect(resRefs.status).toBe(400);

      const tooManyLayovers = Array.from({ length: 11 }, () => ({
        nodeId: 'st-martin',
        reason: 'winter-ice-closure',
        minStayDays: 30,
        targetResumeMonthIndex: 4,
        recommendedHarbors: ['Marigot'],
        note: 'Layover',
      }));
      const resLayovers = await POST(
        makeJsonRequest('/api/voyages/scenarios', {
          method: 'POST',
          cookie,
          body: { ...validScenarioBody, slug: 'too-many-layovers', layovers: tooManyLayovers },
        })
      );
      expect(resLayovers.status).toBe(400);
    });

    it('enforces sliding-window HTTP 429 rate limiting on repeated scenario writes from the same IP', async () => {
      const { POST } = await loadModule('@/app/api/voyages/scenarios/route');
      const { cookie } = await signupAndGetCookie({
        handle: 'crew7',
        displayName: 'Crew Seven',
        ip: '10.99.0.7',
      });

      const statuses = [];
      for (let i = 0; i < 65; i++) {
        const res = await POST(
          makeJsonRequest('/api/voyages/scenarios', {
            method: 'POST',
            cookie,
            ip: '10.99.0.77',
            body: { ...validScenarioBody, slug: `rate-limit-test-${i}` },
          })
        );
        statuses.push(res.status);
        if (res.status === 429) break;
      }
      expect(statuses).toContain(429);
    });

    it('returns HTTP 403 when a different non-skipper crew attempts to DELETE another crew scenario', async () => {
      const { POST } = await loadModule('@/app/api/voyages/scenarios/route');
      const { DELETE } = await loadModule('@/app/api/voyages/scenarios/[id]/route');

      const { cookie: aliceCookie } = await signupAndGetCookie({
        handle: 'alice',
        displayName: 'Alice',
        ip: '10.50.0.1',
      });
      const { cookie: bobCookie } = await signupAndGetCookie({
        handle: 'bob',
        displayName: 'Bob',
        ip: '10.50.0.2',
      });

      const created = await (
        await POST(
          makeJsonRequest('/api/voyages/scenarios', {
            method: 'POST',
            cookie: aliceCookie,
            body: { ...validScenarioBody, slug: 'alice-private-route' },
          })
        )
      ).json();
      const id = created.scenario.id;

      const delRes = await DELETE(
        makeJsonRequest(`/api/voyages/scenarios/${id}`, { method: 'DELETE', cookie: bobCookie }),
        { params: Promise.resolve({ id }) }
      );
      expect(delRes.status).toBe(403);
    });
  });

  // =========================================================================
  // Feature 12 Boundaries — GPX Escaping, Filename Sanitization & UI Guardrails (5 tests)
  // =========================================================================
  describe('Feature 12 Boundaries — Multi-Leg GPX Safety & UI Landmarks', () => {
    it('XML-escapes special characters (&, <, >, ", \') cleanly inside generateMultiLegVoyageGpx', async () => {
      const { generateMultiLegVoyageGpx } = await loadModule('@/lib/nautical-gpx');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const edge = CORRIDOR_EDGES.find((e) => e.id === 'miami-to-halifax-offshore');
      const xmlSpecialScenario = {
        id: 'xml-escape-test',
        slug: 'xml-escape-test',
        title: 'Miami & Halifax <Offshore> "Route" \'Test\'',
        tagline: 'Escaping & validation <check>',
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: 'miami',
        destinationNodeId: 'halifax',
        defaultStartDateIso: '2028-05-15',
        corridorRefs: [{ edgeId: edge.id, direction: 'forward' }],
        layovers: [],
        bounds: { lonMin: -82, lonMax: -60, latMin: 24, latMax: 46 },
      };

      const gpx = generateMultiLegVoyageGpx(xmlSpecialScenario, [edge], NAV_NODES, SUR_LA_MER_ENVELOPE);
      expect(gpx).toContain('&amp;');
      expect(gpx).toContain('&lt;Offshore&gt;');
      expect(gpx).not.toContain('<Offshore>');
    });

    it('generates valid GPX 1.1 cleanly when scenario has empty layovers', async () => {
      const { generateMultiLegVoyageGpx } = await loadModule('@/lib/nautical-gpx');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const b1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const edgeMap = new Map(CORRIDOR_EDGES.map((e) => [e.id, e]));
      const resolvedEdges = b1.corridorRefs.map((ref) => edgeMap.get(ref.edgeId)).filter(Boolean);

      const gpx = generateMultiLegVoyageGpx(
        { ...b1, layovers: [] },
        resolvedEdges,
        NAV_NODES,
        SUR_LA_MER_ENVELOPE
      );
      expect(gpx).toContain('<gpx');
      expect(gpx).toContain('</gpx>');
    });

    it('sanitizes unsafe path/special characters in getVoyageGpxFilename', async () => {
      const { getVoyageGpxFilename } = await loadModule('@/lib/nautical-gpx');

      const filename = getVoyageGpxFilename({
        id: '../evil/../../path',
        slug: '../evil/../../path',
        title: 'Miami / Toronto: <Test> *2028*',
      });
      expect(filename).not.toContain('..');
      expect(filename).not.toContain('/');
      expect(filename).not.toContain('\\');
      expect(filename).toMatch(/\.gpx$/i);
    });

    it('enforces cooperativeGestures: true inside VoyageCorridorMap.tsx (blackbox MapLibre invariant)', async () => {
      const mapSrc = fs.readFileSync(
        path.join(REPO_ROOT, 'src/components/voyages/VoyageCorridorMap.tsx'),
        'utf-8'
      );
      expect(mapSrc).toContain('cooperativeGestures: true');
    });

    it('enforces zero <main> tags across src/app/voyages/page.tsx and all /voyages components', async () => {
      const files = [
        path.join(REPO_ROOT, 'src/app/voyages/page.tsx'),
        ...fs
          .readdirSync(path.join(REPO_ROOT, 'src/components/voyages'))
          .filter((f) => f.endsWith('.tsx'))
          .map((f) => path.join(REPO_ROOT, 'src/components/voyages', f)),
      ];
      for (const file of files) {
        const src = fs.readFileSync(file, 'utf-8');
        expect(src, `Nested <main> detected in ${file}`).not.toMatch(/<main[\s>]/i);
      }
    });
  });

  // =========================================================================
  // Feature 13 Boundaries — Maritime Edge Cases #7, #9, #10, #12 + USACE 2026-020 (5 tests)
  // =========================================================================
  describe('Feature 13 Boundaries — Domain Edge Cases (#7, #9, #10, #12) & USACE 2026-020', () => {
    it('Edge Case #7: excludes Welland Canal from Miami -> Toronto pathfinder results and fl-to-toronto-seaway preset', async () => {
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { CURATED_VOYAGE_PRESETS } = await loadModule('@/data/network/voyage-presets');
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const b1 = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'fl-to-toronto-seaway');
      const b1EdgeIds = b1.corridorRefs.map((r) => r.edgeId);
      expect(b1EdgeIds).toContain('montreal-to-kingston-seaway');
      expect(b1EdgeIds).not.toContain('toronto-to-welland');
      expect(b1EdgeIds).not.toContain('welland-to-chicago');

      const graph = {
        nodes: new Map(NAV_NODES.map((n) => [n.id, n])),
        edges: new Map(CORRIDOR_EDGES.map((e) => [e.id, e])),
      };
      const search = findNavigableRoutes(
        { originNodeId: 'miami', destinationNodeId: 'toronto', startDateIso: '2028-05-15', mode: 'mast-up-only' },
        graph,
        SUR_LA_MER_ENVELOPE
      );
      const topEdges = search.candidates[0].scenario.corridorRefs.map((r) => r.edgeId);
      expect(topEdges).not.toContain('toronto-to-welland');
      expect(topEdges).not.toContain('welland-to-chicago');
    });

    it('Edge Case #10: seeds Toronto node with maxTransientLoaFt: 50 and Marina Quay West / John Quay berthing dossier', async () => {
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const toronto = NAV_NODES.find((n) => n.id === 'toronto');

      expect(toronto).toBeDefined();
      expect(toronto.maxTransientLoaFt).toBe(50);
      expect(toronto.berthingNotes).toMatch(/Marina Quay West/i);
      expect(toronto.berthingNotes).toMatch(/John Quay/i);
      expect(toronto.berthingNotes).toMatch(/shore.?power|flood/i);
    });

    it('seeds Okeechobee Waterway with resolved USACE Notice 2026-020 closure window (2027-03-01..2027-06-30)', async () => {
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const okee = CORRIDOR_EDGES.find((e) => e.id === 'okeechobee-waterway');

      expect(okee).toBeDefined();
      expect(okee.constraints.maxFixedAirDraftFt).toBe(49);
      const closureGate = okee.constraints.seasonalGates.find((g) => g.gateType === 'scheduled-closure');
      expect(closureGate).toBeDefined();
      expect(closureGate.specificClosureIso?.start).toBe('2027-03-01');
      expect(closureGate.specificClosureIso?.end).toBe('2027-06-30');
      expect(JSON.stringify(closureGate)).toContain('2026-020');
    });

    it('Edge Case #12: seeds gibraltar-to-canaries with negative westbound current, tidalGateRequired, and orca-contour hazard tag', async () => {
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { projectCurrentAlongPolyline } = await loadModule('@/lib/corridor-physics');

      const gibCanaries = CORRIDOR_EDGES.find((e) => e.id === 'gibraltar-to-canaries');
      expect(gibCanaries).toBeDefined();
      expect(gibCanaries.constraints.tidalGateRequired).toBe(true);
      expect(gibCanaries.constraints.hazardTags).toContain('orca-contour');

      const projected = projectCurrentAlongPolyline(gibCanaries.currentVector, gibCanaries.waypoints, 'forward');
      expect(projected).toBeLessThan(0);
    });

    it('Edge Case #9: synthetic Gibraltar -> Toronto search departing 2027-11-15 synthesizes winter layover and returns non-BLOCKED #1 candidate', async () => {
      const { NAV_NODES } = await loadModule('@/data/network/nodes');
      const { CORRIDOR_EDGES } = await loadModule('@/data/network/corridors');
      const { findNavigableRoutes } = await loadModule('@/lib/corridor-router');
      const { SUR_LA_MER_ENVELOPE } = await loadModule('@/data/yacht-specs');

      const graph = {
        nodes: new Map(NAV_NODES.map((n) => [n.id, n])),
        edges: new Map(CORRIDOR_EDGES.map((e) => [e.id, e])),
      };
      const search = findNavigableRoutes(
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

      expect(search.candidates.length).toBeGreaterThanOrEqual(1);
      expect(search.candidates[0].overallVerdict).not.toBe('BLOCKED');
      expect(search.candidates[0].timeline.spansCalendarYears).toEqual([2027, 2028]);
      expect(search.candidates[0].timeline.layovers.length).toBeGreaterThanOrEqual(1);
    });
  });
});
