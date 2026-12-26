import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NextRequest } from 'next/server';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '../../..');

const ORIGINAL_FETCH = global.fetch;

/**
 * Dynamically imports an application module inside a test or hook so `vitest list`
 * cleanly discovers all 4 tiers even while M2-M5 modules are still being built in parallel.
 * Never uses `@vite-ignore` so ViteNodeRunner resolves `@/` aliases and `.ts`/`.tsx` transforms.
 */
export async function loadModule(specifier) {
  try {
    return await import(specifier);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    const wrapped = new Error(
      `[E2E loadModule] Failed to load "${specifier}": ${detail}`
    );
    wrapped.cause = err;
    throw wrapped;
  }
}

/**
 * Resets all offline fallback global stores, rate-limit buckets, and restores global.fetch.
 */
export async function resetAllFallbackStores() {
  const plannerStore = await loadModule('@/lib/planner-store');
  if (typeof plannerStore.resetFallbackPlannerStore === 'function') {
    plannerStore.resetFallbackPlannerStore();
  }
  const legHostsStore = await loadModule('@/lib/leg-hosts-store');
  if (typeof legHostsStore.resetFallbackLegHostsForTests === 'function') {
    legHostsStore.resetFallbackLegHostsForTests();
  }
  const trackerStore = await loadModule('@/lib/tracker-store');
  if (typeof trackerStore.resetFallbackTrackerStoreForTests === 'function') {
    trackerStore.resetFallbackTrackerStoreForTests();
  }
  globalThis.__surLaMerRosterStore = [];
  globalThis.__surLaMerLogbookStore = [];
  if (globalThis.__surLaMerRateLimits instanceof Map) {
    globalThis.__surLaMerRateLimits.clear();
  }
  global.fetch = ORIGINAL_FETCH;
}

export function restoreOriginalFetch() {
  global.fetch = ORIGINAL_FETCH;
}

/**
 * Builds a NextRequest carrying a JSON-serialized payload with optional session cookie & IP.
 */
export function makeJsonRequest(
  url,
  { method = 'GET', body, cookie, ip = '10.24.0.1', headers = {} } = {}
) {
  const fullUrl = url.startsWith('http') ? url : `http://localhost:3000${url}`;
  const reqHeaders = new Headers(headers);
  if (ip) {
    reqHeaders.set('x-forwarded-for', ip);
  }
  if (cookie) {
    reqHeaders.set('cookie', cookie);
  }
  const init = {
    method,
    headers: reqHeaders,
  };
  if (body !== undefined) {
    reqHeaders.set('content-type', 'application/json');
    init.body = JSON.stringify(body);
  }
  return new NextRequest(fullUrl, init);
}

/**
 * Builds a NextRequest with an exact raw JSON string (critical for prototype-pollution keys
 * such as `{"nightsByStop":{"__proto__":2}}` which JS `JSON.stringify` would silently strip).
 */
export function makeRawJsonRequest(
  url,
  rawBody,
  { method = 'POST', cookie, ip = '10.24.0.1', headers = {} } = {}
) {
  const fullUrl = url.startsWith('http') ? url : `http://localhost:3000${url}`;
  const reqHeaders = new Headers(headers);
  reqHeaders.set('content-type', 'application/json');
  if (ip) {
    reqHeaders.set('x-forwarded-for', ip);
  }
  if (cookie) {
    reqHeaders.set('cookie', cookie);
  }
  return new NextRequest(fullUrl, {
    method,
    headers: reqHeaders,
    body: rawBody,
  });
}

/**
 * Extracts `slm_crew_session=<token>` from a Response's Set-Cookie header.
 */
export function extractSessionCookie(res, cookieName = 'slm_crew_session') {
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? `${cookieName}=${match[1]}` : '';
}

/**
 * Signs up a crew account directly via POST /api/crew/signup and returns `{ res, json, cookie }`.
 * Handles `'kevin'` and `'jeff'` automatically receive `isSkipper: true` in offline dev/test mode.
 */
export async function signupAndGetCookie({
  handle,
  displayName,
  password = 'BlueDot2027!Secure',
  inviteCode = 'bluedot27',
  ip = '10.24.0.2',
}) {
  const { POST } = await loadModule('@/app/api/crew/signup/route');
  const req = makeJsonRequest('/api/crew/signup', {
    method: 'POST',
    ip,
    body: {
      handle,
      displayName: displayName || handle,
      password,
      inviteCode,
    },
  });
  const res = await POST(req);
  const json = await res.json();
  const cookie = extractSessionCookie(res);
  return { res, json, cookie };
}

/**
 * Merges and deduplicates scenario lists across `curatedPresets`, `presets`, and `scenarios`
 * so responses like `{ presets: [...5...], scenarios: [] }` never evaluate to `[]`.
 */
export function extractScenarioList(json) {
  if (!json || typeof json !== 'object') {
    return [];
  }
  const byId = new Map();
  for (const key of ['curatedPresets', 'presets', 'scenarios']) {
    const arr = json[key];
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (item && typeof item === 'object') {
        const dedupeKey = item.id ?? item.slug ?? JSON.stringify(item);
        byId.set(dedupeKey, item);
      }
    }
  }
  return [...byId.values()];
}

/**
 * Full connected 7-edge Miami -> Toronto St. Lawrence Seaway corridor chain matching `fl-to-toronto-seaway`.
 */
export const MIAMI_TO_TORONTO_SEAWAY_REFS = [
  { edgeId: 'miami-to-halifax-offshore', direction: 'forward', anchorNightsAtDest: 2 },
  { edgeId: 'halifax-to-cabot-strait', direction: 'forward', anchorNightsAtDest: 1 },
  { edgeId: 'cabot-to-tadoussac', direction: 'forward', anchorNightsAtDest: 2 },
  { edgeId: 'tadoussac-to-quebec-city', direction: 'forward', anchorNightsAtDest: 2 },
  { edgeId: 'quebec-city-to-montreal', direction: 'forward', anchorNightsAtDest: 2 },
  { edgeId: 'montreal-to-kingston-seaway', direction: 'forward', anchorNightsAtDest: 2 },
  { edgeId: 'kingston-to-toronto', direction: 'forward', anchorNightsAtDest: 0 },
];


/**
 * Deterministic zero-network fetch mock for Open-Meteo marine, Open-Meteo forecast,
 * and optional NOAA NDBC / Environment Canada buoy endpoints.
 * Records every requested URL in `calls` so tests can verify `/v1/marine` is NOT called for inland nodes.
 */
export function buildMockOpenMeteoFetch({
  marineOk = true,
  forecastOk = true,
  buoyOk = true,
  windSpeedKts = 14.5,
  windGustsKts = 19.2,
  windDirDeg = 245,
  pressureHpa = 1015.4,
  waveHeightM = 1.4,
  swellHeightM = 1.1,
  sstC = 19.5,
} = {}) {
  const calls = [];
  const hourlyTimes = Array.from({ length: 72 }, (_, idx) => {
    const day = 22 + Math.floor(idx / 24);
    const hour = String(idx % 24).padStart(2, '0');
    return `2027-06-${String(day).padStart(2, '0')}T${hour}:00`;
  });

  const fetchFn = async (input) => {
    const url = typeof input === 'string' ? input : input?.url || String(input);
    calls.push(url);

    if (url.includes('marine-api.open-meteo.com') || url.includes('/v1/marine')) {
      if (!marineOk) {
        return new Response(JSON.stringify({ error: true, reason: 'Mock marine outage' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          current: {
            wave_height: waveHeightM,
            wave_direction: 230,
            wave_period: 8.5,
            swell_wave_height: swellHeightM,
            swell_wave_direction: 225,
            swell_wave_period: 9.2,
            sea_surface_temperature: sstC,
          },
          hourly: {
            time: hourlyTimes,
            wave_height: Array(72).fill(waveHeightM),
            wave_direction: Array(72).fill(230),
            wave_period: Array(72).fill(8.5),
            swell_wave_height: Array(72).fill(swellHeightM),
            swell_wave_direction: Array(72).fill(225),
            swell_wave_period: Array(72).fill(9.2),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('api.open-meteo.com') || url.includes('/v1/forecast')) {
      if (!forecastOk) {
        return new Response(JSON.stringify({ error: true, reason: 'Mock forecast outage' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          current: {
            wind_speed_10m: windSpeedKts,
            wind_direction_10m: windDirDeg,
            wind_gusts_10m: windGustsKts,
            pressure_msl: pressureHpa,
          },
          hourly: {
            time: hourlyTimes,
            wind_speed_10m: Array(72).fill(windSpeedKts),
            wind_direction_10m: Array(72).fill(windDirDeg),
            wind_gusts_10m: Array(72).fill(windGustsKts),
            pressure_msl: Array(72).fill(pressureHpa),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('ndbc.noaa.gov') || url.includes('api.weather.gc.ca')) {
      if (!buoyOk) {
        return new Response('Service Unavailable', { status: 503 });
      }
      if (url.includes('ndbc.noaa.gov')) {
        const ndbcTxt = [
          '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP  DEWP  VIS PTDY  TIDE',
          '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC  degC  nmi  hPa    ft',
          '2027 06 22 12 00 240  7.2  9.5  0.60   4.0   3.2 235 1015.4  18.5  15.2  12.0   MM   MM    MM',
        ].join('\n');
        return new Response(ndbcTxt, {
          status: 200,
          headers: { 'Content-Type': 'text/plain' },
        });
      }
      return new Response(
        JSON.stringify({
          features: [
            {
              properties: {
                wind_speed: 14,
                wave_height: 0.6,
                water_temperature: 15.2,
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: 'Unexpected host in mock fetch', url }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  return { fetchFn, calls };
}

/**
 * Generates a valid 12-month MonthlyClimatology array for synthetic opaque-box CorridorEdges.
 */
export function buildSyntheticMonthly(overrides = {}) {
  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  return monthNames.map((month, monthIndex) => ({
    monthIndex,
    monthName: month,
    windSpeedKts: 14,
    windFromDeg: 220,
    waveHeightFt: 3.5,
    seaTempF: 68,
    cycloneRiskPct: 0,
    rating: 'GO',
    verdict: 'Favorable synthetic passage window.',
    ...overrides,
  }));
}

/**
 * Public opaque-box NavNode fixture builder matching `src/types/routing.ts:NavNode`.
 */
export function buildSyntheticNavNode(overrides = {}) {
  const id = overrides.id || 'synthetic-port';
  return {
    id,
    name: overrides.name || `Port ${id}`,
    shortName: overrides.shortName || id,
    kind: 'port',
    country: 'United States',
    customsZone: 'US',
    basinId: 'us-east-coast',
    basin: 'us_east_coast',
    waterType: 'coastal',
    lat: 35.0,
    lon: -75.0,
    hasFuelDock: true,
    hasMastCrane: false,
    isWinterLayoverHub: false,
    weatherTarget: {
      lat: overrides.lat ?? 35.0,
      lon: overrides.lon ?? -75.0,
      label: overrides.name || `Port ${id}`,
      isInland: false,
    },
    ...overrides,
  };
}

/**
 * Public opaque-box CorridorEdge fixture builder matching `src/types/routing.ts:CorridorEdge`.
 */
export function buildSyntheticCorridorEdge(overrides = {}) {
  const id = overrides.id || 'synthetic-edge';
  const baseConstraints = {
    seasonalGates: [],
    hazardTags: [],
    ...(overrides.constraints || {}),
  };
  return {
    id,
    name: overrides.name || `Corridor ${id}`,
    fromNodeId: overrides.fromNodeId || 'node-a',
    toNodeId: overrides.toNodeId || 'node-b',
    reversible: overrides.reversible ?? true,
    sector: overrides.sector || 'us-east-coast',
    style: overrides.style || 'coastal-hops',
    waterType: overrides.waterType || 'coastal',
    waypoints: overrides.waypoints || [
      [-75.0, 35.0],
      [-74.0, 36.0],
    ],
    distanceNM: overrides.distanceNM ?? 120,
    monthly: overrides.monthly || buildSyntheticMonthly(),
    fees: overrides.fees || [],
    ...overrides,
    constraints: baseConstraints,
  };
}

/**
 * Public opaque-box VoyageScenario fixture builder matching `src/types/routing.ts:VoyageScenario`.
 */
export function buildSyntheticScenario(overrides = {}) {
  return {
    id: overrides.id || 'synthetic-scenario',
    slug: overrides.slug || 'synthetic-scenario',
    title: overrides.title || 'Synthetic Test Voyage',
    tagline: overrides.tagline || 'Opaque-box test scenario',
    vesselProfileId: overrides.vesselProfileId || 'jeanneau-so-49',
    originNodeId: overrides.originNodeId || 'node-a',
    destinationNodeId: overrides.destinationNodeId || 'node-b',
    defaultStartDateIso: overrides.defaultStartDateIso || '2028-06-15',
    corridorRefs: overrides.corridorRefs || [],
    layovers: overrides.layovers || [],
    bounds: overrides.bounds || {
      lonMin: -82,
      lonMax: -60,
      latMin: 24,
      latMax: 50,
    },
    ...overrides,
  };
}

/**
 * 32-ft shoal-draft sailing cruiser (`4.5'` draft, `42'` mast, unsteppable to `11.5'`).
 */
export function buildShoalDraftVessel(overrides = {}) {
  return {
    id: 'shoal-cruiser-32',
    name: 'S/V Shoal Cruiser 32',
    loaMeters: 9.75,
    loaFt: 32.0,
    beamMeters: 3.35,
    beamFt: 11.0,
    draftMeters: 1.37,
    draftFt: 4.5,
    airDraftMeters: 12.8,
    airDraftFt: 42.0,
    mastheadMarginFt: 2.0,
    operationalAirDraftFt: 44.0,
    mastType: 'slab-reef',
    mastUnsteppable: true,
    unsteppedAirDraftFt: 11.5,
    unsteppedDeckOverhangFt: 4.0,
    cruisingMotorSpeedKts: 6.0,
    maxSustainedMotorSpeedKts: 7.0,
    fuelCapacityTotalLiters: 180,
    fuelUsableLiters: 144,
    fuelBurnLph: 2.5,
    freshWaterCapacityLiters: 300,
    watermakerRateLph: 30,
    freshwaterWatermakerAllowed: false,
    ...overrides,
  };
}

/**
 * 36-ft shoal-draft motor trawler (`4.0'` draft, `16.5'` air draft + `1.5'` margin = `18.0'` op).
 */
export function buildTrawlerVessel(overrides = {}) {
  return {
    id: 'coastal-trawler-36',
    name: 'M/V Great Loop Trawler 36',
    loaMeters: 10.97,
    loaFt: 36.0,
    beamMeters: 3.96,
    beamFt: 13.0,
    draftMeters: 1.22,
    draftFt: 4.0,
    airDraftMeters: 5.03,
    airDraftFt: 16.5,
    mastheadMarginFt: 1.5,
    operationalAirDraftFt: 18.0,
    mastType: 'hinged-tabernacle',
    mastUnsteppable: true,
    unsteppedAirDraftFt: 12.5,
    unsteppedDeckOverhangFt: 0,
    cruisingMotorSpeedKts: 8.5,
    maxSustainedMotorSpeedKts: 10.0,
    fuelCapacityTotalLiters: 900,
    fuelUsableLiters: 720,
    fuelBurnLph: 10.0,
    freshWaterCapacityLiters: 450,
    watermakerRateLph: 0,
    freshwaterWatermakerAllowed: false,
    ...overrides,
  };
}

/**
 * Authoritative 2026-2027 maritime seasonal gates derived directly from Design Spec & PROJECT.md.
 */
export const SLSMC_2026_LOCK_GATE = {
  gateType: 'pleasure-craft-locks',
  label: 'SLSMC MLO Pleasure Craft Lock Season (2026)',
  windows: [
    {
      startMmDd: '10-19',
      endMmDd: '05-07',
      severity: 'BLOCKED',
      note: 'SLSMC pleasure craft locks closed Oct 19–May 7.',
    },
    {
      startMmDd: '05-08',
      endMmDd: '05-10',
      severity: 'CAUTION',
      note: 'SLSMC pre-open weekend May 8–10.',
    },
    {
      startMmDd: '05-11',
      endMmDd: '05-14',
      severity: 'BLOCKED',
      note: 'SLSMC closed gap May 11–14 before official May 15 opening.',
    },
    {
      startMmDd: '09-08',
      endMmDd: '10-18',
      severity: 'CAUTION',
      note: 'SLSMC late-season directional schedule (Upbound Mon/Wed/Fri/Sun).',
    },
  ],
  authority: 'SLSMC Pleasure Craft Guide 2026',
  lastVerifiedYear: 2026,
};

export const WELLAND_2026_LOCK_GATE = {
  gateType: 'pleasure-craft-locks',
  label: 'Welland Canal Pleasure Craft Schedule (2026)',
  windows: [
    {
      startMmDd: '10-26',
      endMmDd: '04-30',
      severity: 'BLOCKED',
      note: 'Welland pleasure craft closed Oct 26–Apr 30.',
    },
    {
      startMmDd: '09-28',
      endMmDd: '10-02',
      severity: 'BLOCKED',
      note: 'Welland closed gap Sep 28–Oct 2 before weekend late season.',
    },
    {
      startMmDd: '10-03',
      endMmDd: '10-25',
      severity: 'CAUTION',
      note: 'Welland late season weekends only (Upbound Sat, Downbound Sun).',
    },
  ],
  authority: 'SLSMC Pleasure Craft Guide 2026',
  lastVerifiedYear: 2026,
};

export const NYS_2026_LOCK_GATE = {
  gateType: 'pleasure-craft-locks',
  label: 'NYS Canal System Navigation Season (2026)',
  windows: [
    {
      startMmDd: '10-15',
      endMmDd: '05-14',
      severity: 'BLOCKED',
      note: 'NYS Canal locks closed Oct 15–May 14.',
    },
  ],
  authority: 'NYS Canal Corporation 2026',
  lastVerifiedYear: 2026,
};

export const ST_LAWRENCE_ICE_GATE = {
  gateType: 'sea-ice-icebergs',
  label: 'Gulf of St. Lawrence Sea Ice & Cabot Strait Icebergs',
  windows: [
    {
      startMmDd: '12-01',
      endMmDd: '05-15',
      severity: 'BLOCKED',
      note: 'Gulf sea ice & unlit winter spar buoys Dec 1–May 15.',
    },
    {
      startMmDd: '05-16',
      endMmDd: '06-15',
      severity: 'CAUTION',
      note: 'Residual Anticosti ice & Grand Banks iceberg/fog shoulder May 16–Jun 15.',
    },
  ],
  authority: 'Canadian Coast Guard Ice Navigation 2026',
  lastVerifiedYear: 2026,
};

export const OKEECHOBEE_2027_USACE_GATE = {
  gateType: 'scheduled-closure',
  label: 'Okeechobee Waterway USACE Maintenance Closure (Notice 2026-020)',
  windows: [],
  specificClosureIso: {
    start: '2027-03-01',
    end: '2027-06-30',
    severity: 'BLOCKED',
    note: 'USACE Notice 2026-020: Ortona Lock Mar 1–Apr 30 & W.P. Franklin Lock May 3–Jun 30, 2027.',
  },
  authority: 'USACE Jacksonville District Notice 2026-020',
  lastVerifiedYear: 2026,
};

export const ATLANTIC_HURRICANE_GATE = {
  gateType: 'tropical-cyclone',
  label: 'Atlantic & Caribbean Hurricane Season',
  windows: [
    {
      startMmDd: '06-01',
      endMmDd: '07-31',
      severity: 'CAUTION',
      note: 'Early Atlantic tropical cyclone season Jun 1–Jul 31.',
    },
    {
      startMmDd: '08-01',
      endMmDd: '10-31',
      severity: 'BLOCKED',
      note: 'Peak Atlantic hurricane season Aug 1–Oct 31.',
    },
    {
      startMmDd: '11-01',
      endMmDd: '11-30',
      severity: 'CAUTION',
      note: 'Late Atlantic tropical cyclone shoulder Nov 1–Nov 30.',
    },
  ],
  authority: 'NHC / NOAA',
  lastVerifiedYear: 2026,
};
