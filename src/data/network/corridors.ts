import { FLAGSHIP_CORRIDOR_EDGES } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import type { MonthlyClimatology, WindowVerdict } from '@/types/passages';
import type {
  BorderClearanceRule,
  CorridorEdge,
  RouteGraph,
} from '@/types/routing';

function nodePt(nodeId: string): [number, number] {
  const node = NAV_NODE_MAP.get(nodeId);
  if (!node) {
    throw new Error(`Unknown NavNode '${nodeId}' referenced by CorridorEdge`);
  }
  return [node.lon, node.lat];
}

function buildWaypoints(
  fromNodeId: string,
  intermediate: [number, number][],
  toNodeId: string
): [number, number][] {
  return [nodePt(fromNodeId), ...intermediate, nodePt(toNodeId)];
}

type MonthlyRow = [
  dirDeg: number,
  dirLabel: string,
  minKts: number,
  maxKts: number,
  swellFt: string,
  stormRiskPct: number,
  verdict: WindowVerdict,
  note: string,
];

function buildMonthly(rows: MonthlyRow[]): MonthlyClimatology[] {
  return rows.map(
    (
      [
        windDirDeg,
        windDirLabel,
        windMinKts,
        windMaxKts,
        swellFt,
        stormRiskPct,
        verdict,
        seasonalNote,
      ],
      monthIndex
    ) => ({
      monthIndex,
      windDirDeg,
      windDirLabel,
      windMinKts,
      windMaxKts,
      swellFt,
      stormRiskPct,
      verdict,
      seasonalNote,
    })
  );
}

// Reusable regional 12-month climatology profiles (all 12 months 0..11)
const GULF_FLORIDA_MONTHLY = buildMonthly([
  [45, 'NE', 12, 22, '4–7 ft', 5, 'shoulder', 'Passage of winter cold fronts brings periodic northerly blasts against the Gulf Stream.'],
  [65, 'ENE', 12, 20, '4–6 ft', 5, 'optimal', 'Reliable easterly trade pattern between cold fronts; prime pre-spring Gulf staging.'],
  [85, 'E', 12, 20, '3–6 ft', 4, 'optimal', 'Warm spring easterlies with diminishing cold-front frequency.'],
  [100, 'ESE', 11, 18, '3–5 ft', 4, 'optimal', 'Prime Florida Straits & Yucatán Channel weather before summer convection.'],
  [115, 'ESE', 10, 17, '2–5 ft', 8, 'optimal', 'Warm settled easterlies; ideal May departure window prior to June 1 hurricane season.'],
  [130, 'SE', 8, 16, '2–4 ft', 22, 'caution', 'Opening month of Atlantic hurricane season; squally afternoon thunderstorms.'],
  [125, 'SE', 8, 15, '2–4 ft', 32, 'caution', 'Light trades punctuated by tropical waves across the Caribbean & Gulf.'],
  [115, 'ESE', 8, 16, '3–6 ft', 62, 'avoid', 'Peak Atlantic/Gulf hurricane season; avoid offshore transit.'],
  [105, 'ESE', 9, 18, '3–7 ft', 78, 'avoid', 'Statistical hurricane peak in the Gulf of Mexico / Gulf of America.'],
  [75, 'ENE', 11, 20, '4–7 ft', 55, 'avoid', 'Late-season Western Caribbean & Gulf hurricanes remain active through October.'],
  [60, 'ENE', 12, 22, '4–7 ft', 16, 'shoulder', 'Season winding down; watch early northerlies opposing the Florida Current.'],
  [50, 'NE', 12, 22, '4–8 ft', 6, 'shoulder', 'Fresh winter trades and occasional cold fronts; time Gulf Stream crossings carefully.'],
]);

const US_EAST_OFFSHORE_MONTHLY = buildMonthly([
  [305, 'NW', 18, 34, '8–14 ft', 60, 'avoid', 'Severe Cape Hatteras winter gales and Gulf Stream north-wall lows.'],
  [300, 'WNW', 18, 32, '8–13 ft', 55, 'avoid', 'Frequent nor\'easters and steep Gulf Stream breaking seas.'],
  [280, 'W', 15, 28, '6–11 ft', 42, 'avoid', 'Volatile March gales off Hatteras and the Mid-Atlantic Bight.'],
  [250, 'WSW', 12, 24, '5–8 ft', 22, 'caution', 'Transition month; lingering spring lows still cross Hatteras.'],
  [210, 'SSW', 11, 20, '3–6 ft', 8, 'optimal', 'Prime May 5–20 northbound Gulf Stream launch window: post-gales, pre-hurricanes.'],
  [200, 'SSW', 10, 18, '3–5 ft', 18, 'caution', 'Early hurricane season begins June 1; monitor tropical disturbances carefully.'],
  [210, 'SSW', 10, 17, '3–5 ft', 26, 'caution', 'Warm SW summer flow with tropical wave watch along the coast.'],
  [195, 'SSW', 10, 18, '4–7 ft', 58, 'avoid', 'Peak Atlantic hurricane corridor off the Southeast U.S.'],
  [165, 'SSE', 12, 22, '5–9 ft', 72, 'avoid', 'Peak Cape Hatteras & Western Atlantic hurricane exposure.'],
  [335, 'NNW', 14, 26, '6–10 ft', 48, 'avoid', 'Late hurricanes transitioning into early autumn nor\'easters.'],
  [310, 'NW', 16, 30, '7–12 ft', 52, 'avoid', 'Winter gale regime returns over the warm Gulf Stream wall.'],
  [305, 'NW', 18, 34, '8–14 ft', 62, 'avoid', 'Full winter extratropical storm track across Hatteras and Georges Bank.'],
]);

const ST_LAWRENCE_GREAT_LAKES_MONTHLY = buildMonthly([
  [295, 'WNW', 16, 30, 'Ice', 85, 'avoid', 'Gulf of St. Lawrence sea ice & frozen inland canals; winter unlit buoys.'],
  [295, 'WNW', 16, 30, 'Ice', 90, 'avoid', 'Peak sea ice coverage; Seaway and NYS canals closed.'],
  [290, 'WNW', 15, 28, 'Ice', 80, 'avoid', 'Heavy pack ice moving through Cabot Strait; pleasure craft locks closed.'],
  [280, 'W', 13, 24, 'Ice / 4–7 ft', 55, 'avoid', 'Spring ice melt, bergs in Cabot Strait; SLSMC pleasure craft locks closed until May.'],
  [230, 'SW', 10, 20, '3–6 ft', 24, 'caution', 'Residual Anticosti ice & dense fog early May; SLSMC opens May 15 (closed May 11–14 gap).'],
  [225, 'SW', 10, 18, '2–5 ft', 10, 'optimal', 'Mid-June onward delivers ice-clear Gulf transit and prime SLSMC Official lock schedule.'],
  [225, 'SW', 9, 17, '2–4 ft', 6, 'optimal', 'Peak summer sailing across St. Lawrence Seaway and Lake Ontario / Lake America.'],
  [235, 'SW', 10, 18, '2–5 ft', 8, 'optimal', 'Warm water, settled summer southwest breeze, full pleasure-craft lock operations.'],
  [255, 'WSW', 12, 22, '3–6 ft', 18, 'shoulder', 'Crisp early autumn; SLSMC Late Season directional days begin Sep 8.'],
  [275, 'W', 14, 26, '4–8 ft', 40, 'caution', 'Autumn Great Lakes gales; SLSMC pleasure craft closes Oct 18, NYS Canals Oct 14.'],
  [290, 'WNW', 16, 30, '5–9 ft', 72, 'avoid', 'November gales and lock shutdown across St. Lawrence and Great Lakes.'],
  [295, 'WNW', 16, 30, 'Ice', 85, 'avoid', 'Winter freeze-up and sea ice formation across the Gulf and Seaway.'],
]);

const INLAND_US_CANAL_MONTHLY = buildMonthly([
  [300, 'WNW', 12, 22, 'Ice', 85, 'avoid', 'NYS Canal pools drained/frozen for winter maintenance.'],
  [300, 'WNW', 12, 22, 'Ice', 85, 'avoid', 'Canals closed for winter.'],
  [290, 'WNW', 12, 22, 'Ice / Flood', 75, 'avoid', 'Spring snowmelt high water; NYS Canals closed.'],
  [270, 'W', 10, 20, 'High Water', 50, 'avoid', 'Pre-season lock maintenance; NYS Canals closed until May 15.'],
  [215, 'SW', 8, 16, 'Calm', 10, 'optimal', 'NYS Canals open May 15 (free recreational lockage in 2026); watch spring high water.'],
  [215, 'SW', 8, 15, 'Calm', 6, 'optimal', 'Long daylight hours, normal pool elevation, smooth Erie–Oswego lock progression.'],
  [220, 'SW', 7, 14, 'Calm', 6, 'optimal', 'Prime summer canal transit; sheltered waters, watch afternoon thunderstorms.'],
  [225, 'SW', 7, 14, 'Calm', 6, 'optimal', 'Steady low-flow summer canal levels; generous clearance beneath 21 ft Eastern Erie bridges.'],
  [245, 'WSW', 9, 16, 'Calm', 10, 'optimal', 'Crisp autumn foliage transit across the Mohawk Valley and Oswego River.'],
  [265, 'W', 11, 20, 'Calm', 32, 'caution', 'NYS Canal season closes Oct 14; complete Lake Ontario transit before late-Oct gales.'],
  [285, 'WNW', 12, 22, 'Closed', 75, 'avoid', 'Canals drained and closed for winter.'],
  [295, 'WNW', 12, 22, 'Ice', 85, 'avoid', 'Canals closed for winter.'],
]);

const ATLANTIC_TRADES_WESTBOUND_MONTHLY = buildMonthly([
  [55, 'NE', 15, 24, '5–8 ft', 4, 'optimal', 'Classic steady NE Trade Winds across the Atlantic; clean downwind sleigh ride.'],
  [60, 'ENE', 14, 22, '5–8 ft', 4, 'optimal', 'Reliable NE trades with minimal squall activity and zero tropical cyclones.'],
  [65, 'ENE', 13, 21, '4–7 ft', 4, 'optimal', 'Pleasant late-winter trade winds across the subtropical Atlantic.'],
  [70, 'ENE', 12, 20, '4–7 ft', 6, 'shoulder', 'Trades still solid, though arriving late leaves a short spring staging window for north.'],
  [75, 'ENE', 11, 18, '4–6 ft', 12, 'shoulder', 'Transition toward summer regime; tropical wave season approaching.'],
  [80, 'E', 10, 18, '4–6 ft', 26, 'caution', 'Early Atlantic hurricane season opens June 1.'],
  [85, 'E', 11, 19, '4–7 ft', 45, 'avoid', 'Active Cape Verde tropical waves building across the main development region.'],
  [85, 'E', 12, 20, '5–8 ft', 72, 'avoid', 'Peak Cape Verde hurricane track — do not cross westbound.'],
  [90, 'E', 12, 22, '5–9 ft', 84, 'avoid', 'Highest statistical hurricane risk in the tropical North Atlantic.'],
  [80, 'E', 11, 20, '5–8 ft', 58, 'avoid', 'Late-season tropical cyclones remain active into late October.'],
  [60, 'ENE', 14, 22, '5–8 ft', 14, 'optimal', 'Post-Nov 15 ARC launch window opens as NE trades lock in cleanly.'],
  [55, 'NE', 15, 24, '5–8 ft', 5, 'optimal', 'Prime downwind NE Trade-Wind westbound transatlantic crossing.'],
]);

const NORTH_ATLANTIC_WESTBOUND_MONTHLY = buildMonthly([
  [265, 'W', 22, 38, '10–18 ft', 80, 'avoid', 'Severe winter North Atlantic lows and punishing headwinds westbound.'],
  [265, 'W', 22, 38, '10–18 ft', 78, 'avoid', 'Relentless winter gale train across 35°–45°N.'],
  [260, 'W', 18, 34, '8–14 ft', 65, 'avoid', 'Frequent deep spring lows and steep opposing swells.'],
  [255, 'WSW', 15, 28, '6–11 ft', 45, 'caution', 'Transitioning spring gales; Grand Banks icebergs drifting south.'],
  [245, 'WSW', 12, 22, '4–8 ft', 22, 'shoulder', 'Late May opens southern-arc Azores–Bermuda transit; northern track remains foggy/icy.'],
  [235, 'SW', 10, 20, '4–7 ft', 12, 'optimal', 'Best narrow window for mid-latitude & Bermuda–Halifax crossings (watch Grand Banks fog).'],
  [230, 'SW', 10, 18, '3–6 ft', 16, 'optimal', 'Lightest winds around Azores High; monitor early tropical waves south of 35°N.'],
  [225, 'SW', 11, 20, '4–7 ft', 52, 'avoid', 'Active Atlantic hurricane recurvature belt through Bermuda and Nova Scotia.'],
  [235, 'SW', 13, 24, '5–9 ft', 68, 'avoid', 'Peak hurricane recurvature and early autumn extratropical transitions.'],
  [255, 'WSW', 16, 28, '6–11 ft', 54, 'avoid', 'Late hurricanes and strengthening autumn North Atlantic gales.'],
  [265, 'W', 20, 34, '8–15 ft', 72, 'avoid', 'Winter North Atlantic storm track firmly established.'],
  [265, 'W', 22, 38, '10–18 ft', 80, 'avoid', 'Deep winter gales; impassable for comfortable westbound yachting.'],
]);

const SNELL_EISENHOWER_CLEARANCE: BorderClearanceRule = {
  id: 'us-snell-eisenhower-in-transit',
  jurisdiction: 'United States (CBP — Massena, NY Locks)',
  appliesOnCorridorIds: ['montreal-to-kingston-seaway'],
  authority: 'U.S. Customs and Border Protection (CBP) & Great Lakes St. Lawrence Seaway Development Corp (GLS)',
  procedure:
    'Snell and Eisenhower Locks lie in Massena, NY (U.S. waters). Vessels proceeding continuously between Montreal and Canadian Lake Ontario ports without anchoring or landing in the U.S. generally operate under continuous-transit rules, but must confirm current-season CBP ROAM notification requirements before departing Montreal.',
  phoneOrPortal: 'https://roam.cbp.dhs.gov (CBP ROAM) / VHF 12 Seaway Eisenhower',
  skipperOnlyShoreRule: true,
  inTransitExemptionNote:
    'Continuous-transit exemption applies ONLY when transiting Snell & Eisenhower Locks without touching U.S. shore, anchoring in U.S. waters, or transferring crew/goods; if stopping at Massena/Waddington/Ogdensburg/Oswego, formal CBP ROAM entry is mandatory.',
  lastVerifiedYear: 2026,
};

/**
 * 35 new water-following CorridorEdges covering:
 * - 5 Gulf & Florida connectors
 * - 7 Offshore Atlantic + St. Lawrence / Seaway edges (Halifax -> Toronto = 1,260 NM)
 * - 4 Offshore NYC + Hudson / Eastern Erie–Oswego mast-down edges (sum = 1,468 NM)
 * - 6 Blocked & Impractical diagnostic corridors (ICW, Okeechobee w/ USACE 2026-020, Chambly, Trent-Severn, Great Loop, Norfolk-NYC)
 * - 2 Stretch Upper Lakes corridors (Welland Canal & Chicago)
 * - 11 Westbound Atlantic corridors (Canaries Trades, Caribbean, Bermuda, Azores, Halifax)
 */
export const NETWORK_CORRIDOR_EDGES: CorridorEdge[] = [
  // ── 5 Gulf & Florida Connectors ──────────────────────────────────────────────
  {
    id: 'panama-to-key-west',
    name: 'Panama Canal → Key West (Yucatán Channel)',
    fromNodeId: 'panama-san-blas',
    toNodeId: 'key-west',
    reversible: true,
    sector: 'gulf-of-mexico',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'panama-san-blas',
      [
        [-80.2, 12.2],
        [-81.8, 15.6],
        [-84.4, 18.8],
        [-85.1, 21.7],
        [-84.0, 23.6],
      ],
      'key-west'
    ),
    distanceNM: 1080,
    currentVector: {
      uKts: 0.3,
      vKts: 1.1,
      label: 'Caribbean / Yucatán Loop Current (+1.1 kts N)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Western Caribbean & Gulf Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak hurricane track across Yucatán Channel and Gulf of Mexico / America.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early hurricane season shoulder across Western Caribbean.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'commercial-shipping'],
    },
    monthly: GULF_FLORIDA_MONTHLY,
    fees: [],
  },
  {
    id: 'key-west-to-miami',
    name: 'Key West → Miami (Straits of Florida)',
    fromNodeId: 'key-west',
    toNodeId: 'miami',
    reversible: true,
    sector: 'us-east-coast',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'key-west',
      [
        [-81.55, 24.42],
        [-80.85, 24.62],
        [-80.28, 24.98],
        [-80.08, 25.42],
      ],
      'miami'
    ),
    distanceNM: 142,
    currentVector: {
      uKts: 1.4,
      vKts: 1.4,
      label: 'Florida Current / Gulf Stream (+2.0 kts NE)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Florida Straits Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Florida Straits hurricane exposure.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early hurricane season shoulder along the Florida Keys.',
            },
          ],
          authority: 'NOAA NHC / Coast Pilot 4',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'commercial-shipping'],
    },
    monthly: GULF_FLORIDA_MONTHLY,
    fees: [],
  },
  {
    id: 'key-west-to-tampa',
    name: 'Key West → Tampa Bay (West Florida Shelf)',
    fromNodeId: 'key-west',
    toNodeId: 'tampa-bay',
    reversible: true,
    sector: 'gulf-of-mexico',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'key-west',
      [
        [-82.15, 24.65],
        [-82.65, 25.65],
        [-82.85, 26.75],
        [-82.82, 27.55],
      ],
      'tampa-bay'
    ),
    distanceNM: 220,
    currentVector: {
      uKts: -0.1,
      vKts: 0.4,
      label: 'West Florida Shelf Drift (+0.4 kts N)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Eastern Gulf Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Gulf hurricane exposure along the West Florida Shelf.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early Gulf tropical season.',
            },
          ],
          authority: 'NOAA NHC / Coast Pilot 5',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'shoaling'],
    },
    monthly: GULF_FLORIDA_MONTHLY,
    fees: [],
  },
  {
    id: 'tampa-to-mobile',
    name: 'Tampa Bay → Mobile, AL (Offshore Gulf)',
    fromNodeId: 'tampa-bay',
    toNodeId: 'mobile-al',
    reversible: true,
    sector: 'gulf-of-mexico',
    style: 'coastal-with-3day-hops',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'tampa-bay',
      [
        [-82.95, 27.62],
        [-84.6, 28.55],
        [-86.45, 29.45],
        [-87.95, 30.15],
      ],
      'mobile-al'
    ),
    distanceNM: 355,
    currentVector: {
      uKts: -0.3,
      vKts: 0.2,
      label: 'Northern Gulf Loop Eddy (0.4 kts WNW)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Northern Gulf Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Northern Gulf hurricane exposure (offshore avoids 50 ft GIWW Panhandle bridges).',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early Gulf hurricane season.',
            },
          ],
          authority: 'NOAA NHC / Coast Pilot 5',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'commercial-shipping'],
    },
    monthly: GULF_FLORIDA_MONTHLY,
    fees: [],
  },
  {
    id: 'panama-to-mobile',
    name: 'Panama Canal → Mobile, AL (Direct Gulf)',
    fromNodeId: 'panama-san-blas',
    toNodeId: 'mobile-al',
    reversible: true,
    sector: 'gulf-of-mexico',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'panama-san-blas',
      [
        [-80.3, 12.6],
        [-82.4, 16.4],
        [-85.2, 21.5],
        [-86.7, 25.8],
        [-87.95, 29.95],
      ],
      'mobile-al'
    ),
    distanceNM: 1343,
    currentVector: {
      uKts: -0.3,
      vKts: 1.0,
      label: 'Yucatán / Gulf Loop Current (+1.0 kts NNW)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Central Gulf Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak hurricane track across central Gulf of Mexico / Gulf of America.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early Gulf tropical wave season.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'commercial-shipping'],
    },
    monthly: GULF_FLORIDA_MONTHLY,
    fees: [],
  },

  // ── 7 Offshore Atlantic + St. Lawrence / Seaway Edges ────────────────────────
  {
    id: 'miami-to-halifax-offshore',
    name: 'Miami → Halifax (Offshore Gulf Stream)',
    fromNodeId: 'miami',
    toNodeId: 'halifax',
    reversible: true,
    sector: 'us-east-coast',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'miami',
      [
        [-79.6, 27.5],
        [-79.1, 30.8],
        [-74.6, 35.2],
        [-70.2, 38.6],
        [-66.2, 41.8],
      ],
      'halifax'
    ),
    distanceNM: 1360,
    currentVector: {
      uKts: 1.5,
      vKts: 1.8,
      label: 'Gulf Stream Axis (+2.0–3.5 kts NE)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Cape Hatteras & NW Atlantic Winter Gale Window',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Severe winter Gulf Stream north-wall gales and breaking seas off Cape Hatteras.',
            },
            {
              startMmDd: '04-16',
              endMmDd: '05-04',
              severity: 'CAUTION',
              note: 'Late-spring Hatteras cold-front transitions prior to May 5 optimal window.',
            },
          ],
          authority: 'NOAA Ocean Prediction Center / Coast Pilot 4',
          lastVerifiedYear: 2026,
        },
        {
          gateType: 'tropical-cyclone',
          label: 'U.S. East Coast Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Atlantic hurricane corridor along the Gulf Stream.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early Atlantic hurricane season — depart Florida May 5–20 to clear before June 1.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: [
        'gulf-stream-north-wall',
        'hurricane-belt',
        'commercial-shipping',
      ],
    },
    monthly: US_EAST_OFFSHORE_MONTHLY,
    fees: [],
  },
  {
    id: 'halifax-to-cabot-strait',
    name: 'Halifax → Cabot Strait (Eastern Shore NS)',
    fromNodeId: 'halifax',
    toNodeId: 'cabot-strait',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'halifax',
      [
        [-63.35, 44.45],
        [-61.1, 45.1],
        [-59.5, 45.9],
        [-59.55, 46.65],
      ],
      'cabot-strait'
    ),
    distanceNM: 270,
    currentVector: {
      uKts: -0.4,
      vKts: -0.3,
      label: 'Nova Scotia Coastal Current (-0.5 kts SW)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Cape Breton & Cabot Strait Sea Ice / Fog Gate',
          windows: [
            {
              startMmDd: '12-15',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'Winter pack ice pouring out of Cabot Strait along Cape Breton.',
            },
            {
              startMmDd: '05-01',
              endMmDd: '05-31',
              severity: 'CAUTION',
              note: 'Spring advection fog and late drift ice off Cape Breton.',
            },
          ],
          authority: 'Canadian Coast Guard Ice Navigation / CHS ATL 104',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['icebergs-fog', 'commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },
  {
    id: 'cabot-to-tadoussac',
    name: 'Cabot Strait → Tadoussac (Gulf of St. Lawrence)',
    fromNodeId: 'cabot-strait',
    toNodeId: 'tadoussac',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'cabot-strait',
      [
        [-61.5, 48.0],
        [-63.8, 49.0],
        [-65.4, 49.38],
        [-66.5, 49.26],
        [-67.6, 48.95],
      ],
      'tadoussac'
    ),
    distanceNM: 430,
    currentVector: {
      uKts: 0.8,
      vKts: -0.3,
      label: 'Gaspé Outflow Current (-0.8 kts E/SE)',
    },
    intermediateFuelStops: ['Gaspé', 'Rimouski'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Gulf of St. Lawrence Sea Ice & Winter Buoy Closure',
          windows: [
            {
              startMmDd: '12-01',
              endMmDd: '05-15',
              severity: 'BLOCKED',
              note: 'Gulf of St. Lawrence sea ice pack and unlit winter spar buoys (CHS ATL 111).',
            },
            {
              startMmDd: '05-16',
              endMmDd: '06-15',
              severity: 'CAUTION',
              note: 'Residual sea ice north of Anticosti Island and dense Cabot Strait advection fog.',
            },
          ],
          authority: 'Canadian Coast Guard Ice Navigation / CHS ATL 111',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['sea-ice', 'icebergs-fog', 'commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },
  {
    id: 'tadoussac-to-quebec-city',
    name: 'Tadoussac → Québec City (St. Lawrence Tidal Estuary)',
    fromNodeId: 'tadoussac',
    toNodeId: 'quebec-city',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'tidal-estuary',
    waterType: 'tidal-estuary',
    waypoints: buildWaypoints(
      'tadoussac',
      [
        [-69.85, 47.92],
        [-70.12, 47.62],
        [-70.48, 47.34],
        [-70.72, 47.05],
        [-70.98, 46.84],
      ],
      'quebec-city'
    ),
    distanceNM: 110,
    currentVector: {
      uKts: 1.5,
      vKts: 1.5,
      peakOpposingKts: 8.0,
      label: 'St. Lawrence Tidal Estuary (flood-timed mean -2.1 kts; peak ebb -6.3 to -9.0 kts)',
    },
    intermediateFuelStops: ['Tadoussac', "Cap-à-l'Aigle"],
    constraints: {
      minControllingDepthFt: 35,
      maxFixedAirDraftFt: 150,
      limitingStructureName: 'Île d\'Orléans & Québec Bridges (>150 ft ship channel)',
      tidalGateRequired: true,
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'St. Lawrence Estuary River Ice',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'Winter river ice and seasonal buoy withdrawal between Tadoussac and Québec City.',
            },
          ],
          authority: 'CHS Sailing Directions ATL 111 / Canadian Coast Guard',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['strong-river-current', 'commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },
  {
    id: 'quebec-city-to-montreal',
    name: 'Québec City → Montréal (St. Lawrence Ship Channel)',
    fromNodeId: 'quebec-city',
    toNodeId: 'montreal',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'inland-river',
    waterType: 'inland-river',
    waypoints: buildWaypoints(
      'quebec-city',
      [
        [-71.55, 46.68],
        [-72.02, 46.55],
        [-72.54, 46.34],
        [-72.92, 46.18],
        [-73.12, 46.04],
        [-73.36, 45.75],
      ],
      'montreal'
    ),
    distanceNM: 140,
    currentVector: {
      uKts: 2.3,
      vKts: 1.8,
      peakOpposingKts: 4.2,
      label: "St. Lawrence River Outflow (-2.9 kts avg; up to 4+ kts St. Mary's Current)",
    },
    intermediateFuelStops: ['Trois-Rivières', 'Sorel-Tracy'],
    constraints: {
      minControllingDepthFt: 35,
      maxFixedAirDraftFt: 150,
      limitingStructureName: 'Pont Laviolette & Jacques Cartier Ship Channel (>150 ft)',
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'St. Lawrence River Winter Freeze',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'Winter river ice and marina closures between Québec City and Montréal.',
            },
          ],
          authority: 'CHS ATL 112 / Canadian Coast Guard',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['strong-river-current', 'commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },
  {
    id: 'montreal-to-kingston-seaway',
    name: 'Montréal → Kingston (St. Lawrence Seaway — 7 MLO Locks)',
    fromNodeId: 'montreal',
    toNodeId: 'kingston',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'canal-lock-transit',
    waterType: 'inland-canal',
    waypoints: buildWaypoints(
      'montreal',
      [
        [-73.53, 45.48],
        [-73.72, 45.4],
        [-73.92, 45.31],
        [-74.16, 45.24],
        [-74.45, 45.1],
        [-74.76, 44.99],
        [-75.32, 44.83],
        [-75.68, 44.59],
        [-76.08, 44.36],
      ],
      'kingston'
    ),
    distanceNM: 165,
    currentVector: {
      uKts: 2.0,
      vKts: 1.1,
      peakOpposingKts: 3.4,
      label: 'MLO Seaway Channel Outflow (-2.3 kts avg; up to 3.4 kts near Cornwall)',
    },
    intermediateFuelStops: ['Salaberry-de-Valleyfield', 'Cornwall', 'Prescott'],
    constraints: {
      minControllingDepthFt: 26.5,
      maxFixedAirDraftFt: 116.5,
      limitingStructureName:
        'St. Lawrence Seaway MLO Section (33 CFR § 401.3: 116.5 ft max / 26.5 ft draft)',
      maxBeamFt: 78,
      maxLoaFt: 740,
      lockCount: 7,
      lockTransitHoursEst: 18,
      mastUnstepPermitted: false,
      seasonalGates: [
        {
          gateType: 'pleasure-craft-locks',
          label: 'SLSMC 2026 Pleasure Craft Schedule (MLO 7 Locks)',
          windows: [
            {
              startMmDd: '10-19',
              endMmDd: '05-07',
              severity: 'BLOCKED',
              note: 'SLSMC pleasure craft locks closed Oct 19 – May 7 (commercial traffic only during shoulder).',
            },
            {
              startMmDd: '05-08',
              endMmDd: '05-10',
              severity: 'CAUTION',
              note: 'SLSMC Pre-Open pleasure craft weekend (May 8–10); limited lockages.',
            },
            {
              startMmDd: '05-11',
              endMmDd: '05-14',
              severity: 'BLOCKED',
              note: 'SLSMC closed gap (May 11–14) between Pre-Open (May 8–10) and Official Opening (May 15).',
            },
            {
              startMmDd: '09-08',
              endMmDd: '10-18',
              severity: 'CAUTION',
              note: 'SLSMC Late Season (Sep 8 – Oct 18): directional day-of-week limits (Upbound Mon/Wed/Fri/Sun, Downbound Tue/Thu/Sat).',
            },
          ],
          authority: 'St. Lawrence Seaway Management Corporation (SLSMC) / GLS',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['strong-river-current', 'commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [
      {
        id: 'slsmc-ca-locks',
        label: 'SLSMC Canadian MLO Locks (5 locks: St-Lambert, Côte Ste-Catherine, Lower/Upper Beauharnois, Iroquois)',
        currency: 'CAD',
        amount: 25,
        unit: 'per-lock',
        quantity: 5,
        tariffVersion: 'SLSMC 2026 Pleasure Craft Tariff',
        notes:
          'Online-prepaid pleasure craft rate (~$25 CAD/lock × 5 Canadian locks). St-Lambert Up 09:00 / Down 18:00; Upper Beauharnois Up 16:00 / Down 11:00; Iroquois 3 daily lockages.',
      },
      {
        id: 'gls-us-locks',
        label: 'U.S. Seaway Locks (2 locks: Snell & Eisenhower, Massena NY)',
        currency: 'USD',
        amount: 30,
        unit: 'per-lock',
        quantity: 2,
        tariffVersion: 'GLS 2026 Pleasure Craft Tariff',
        notes:
          '$30 USD/lock × 2 U.S. locks (Snell & Eisenhower). Continuous-transit CBP rules apply when not stopping on U.S. shore.',
      },
    ],
    clearanceRequirements: [SNELL_EISENHOWER_CLEARANCE],
  },
  {
    id: 'kingston-to-toronto',
    name: 'Kingston → Toronto (Lake Ontario / NOAA: Lake America)',
    fromNodeId: 'kingston',
    toNodeId: 'toronto',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'freshwater-lake',
    waterType: 'freshwater-lake',
    waypoints: buildWaypoints(
      'kingston',
      [
        [-76.72, 44.08],
        [-77.15, 43.88],
        [-77.85, 43.82],
        [-78.55, 43.82],
        [-79.12, 43.71],
      ],
      'toronto'
    ),
    distanceNM: 145,
    currentVector: {
      uKts: 0.4,
      vKts: 0.1,
      label: 'Lake Ontario Surface Drift (<0.6 kts E)',
    },
    intermediateFuelStops: ['Cobourg', 'Port Whitby'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Lake Ontario Winter Gale & Ice Season',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Winter ice, pulled navigational aids, and severe gales across Lake Ontario / Lake America.',
            },
          ],
          authority: 'CHS CEN 301 / NOAA Coast Pilot 6',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },

  // ── 4 Offshore NYC + Hudson / Erie–Oswego Mast-Down Edges (sum = 1,468 NM) ───
  {
    id: 'miami-to-nyc-offshore',
    name: 'Miami → New York Harbor (Offshore Atlantic)',
    fromNodeId: 'miami',
    toNodeId: 'new-york-harbor',
    reversible: true,
    sector: 'us-east-coast',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'miami',
      [
        [-79.65, 27.6],
        [-79.2, 31.0],
        [-75.1, 35.15],
        [-74.5, 38.2],
        [-73.92, 40.38],
      ],
      'new-york-harbor'
    ),
    distanceNM: 1050,
    currentVector: {
      uKts: 0.8,
      vKts: 1.7,
      label: 'Gulf Stream Axis (+1.8 kts NNE)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Cape Hatteras & Mid-Atlantic Winter Gales',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Severe winter gales along the Gulf Stream and Cape Hatteras.',
            },
            {
              startMmDd: '04-16',
              endMmDd: '05-04',
              severity: 'CAUTION',
              note: 'Late-spring cold fronts prior to May 5 optimal departure window.',
            },
          ],
          authority: 'NOAA OPC / Coast Pilot 2 & 4',
          lastVerifiedYear: 2026,
        },
        {
          gateType: 'tropical-cyclone',
          label: 'U.S. East Coast Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Atlantic hurricane corridor.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early hurricane season shoulder.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: [
        'gulf-stream-north-wall',
        'hurricane-belt',
        'commercial-shipping',
      ],
    },
    monthly: US_EAST_OFFSHORE_MONTHLY,
    fees: [],
  },
  {
    id: 'nyc-to-catskill-hudson',
    name: 'New York Harbor → Catskill / Albany (Hudson River)',
    fromNodeId: 'new-york-harbor',
    toNodeId: 'catskill-albany',
    reversible: true,
    sector: 'inland-waterways',
    style: 'inland-river',
    waterType: 'inland-river',
    waypoints: buildWaypoints(
      'new-york-harbor',
      [
        [-73.96, 40.85],
        [-73.88, 41.08],
        [-73.98, 41.32],
        [-73.93, 41.55],
        [-73.96, 41.82],
        [-73.86, 42.15],
        [-73.79, 42.42],
      ],
      'catskill-albany'
    ),
    distanceNM: 135,
    currentVector: {
      uKts: 0.0,
      vKts: -0.6,
      peakOpposingKts: 2.5,
      label: 'Hudson River Tidal / Outflow (-0.6 kts mean S)',
    },
    intermediateFuelStops: ['Haverstraw', 'Kingston NY'],
    constraints: {
      minControllingDepthFt: 32,
      maxFixedAirDraftFt: 135,
      limitingStructureName:
        'Hudson River Bridges (135 ft Rip Van Winkle / Mid-Hudson; GW Bridge 195 ft)',
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Upper Hudson Winter River Ice',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Winter ice floes and closed marinas on the Upper Hudson River.',
            },
          ],
          authority: 'NOAA Coast Pilot 2 Ch. 12',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping', 'strong-river-current'],
    },
    monthly: INLAND_US_CANAL_MONTHLY,
    fees: [],
  },
  {
    id: 'catskill-to-oswego-erie-oswego',
    name: 'Catskill / Albany → Oswego (Eastern Erie & Oswego Canals — 30 Locks)',
    fromNodeId: 'catskill-albany',
    toNodeId: 'oswego-ny',
    reversible: true,
    sector: 'inland-waterways',
    style: 'canal-lock-transit',
    waterType: 'inland-canal',
    waypoints: buildWaypoints(
      'catskill-albany',
      [
        [-73.68, 42.79],
        [-74.05, 42.84],
        [-74.55, 42.95],
        [-75.23, 43.1],
        [-75.73, 43.2],
        [-76.27, 43.2],
        [-76.42, 43.33],
      ],
      'oswego-ny'
    ),
    distanceNM: 163,
    currentVector: {
      uKts: 0.5,
      vKts: -0.2,
      label: 'Mohawk / Erie Pool Flow (-0.5 kts)',
    },
    intermediateFuelStops: ['Waterford', 'Little Falls', 'Sylvan Beach'],
    constraints: {
      minControllingDepthFt: 14,
      maxFixedAirDraftFt: 21,
      limitingStructureName:
        'Eastern Erie & Oswego Canal Fixed Bridges (21 ft / 20.5 ft practical)',
      maxBeamFt: 43.5,
      maxLoaFt: 300,
      lockCount: 30,
      lockTransitHoursEst: 26,
      mastUnstepPermitted: true,
      unstepHubNodeIds: ['catskill-albany'],
      restepHubNodeIds: ['oswego-ny'],
      seasonalGates: [
        {
          gateType: 'pleasure-craft-locks',
          label: 'NYS Canal Corporation 2026 Navigation Season',
          windows: [
            {
              startMmDd: '10-15',
              endMmDd: '05-14',
              severity: 'BLOCKED',
              note: 'NYS Eastern Erie & Oswego Canals closed Oct 15 – May 14 (2026 navigation season runs May 15 – Oct 14).',
            },
          ],
          authority: 'New York State Canal Corporation',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['lock-overhang-risk'],
    },
    monthly: INLAND_US_CANAL_MONTHLY,
    fees: [
      {
        id: 'nys-canals-free-2026',
        label: 'NYS Erie & Oswego Canal Recreational Lock Tolls (30 locks)',
        currency: 'USD',
        amount: 0,
        unit: 'flat',
        quantity: 1,
        tariffVersion: 'NYS Canal Corp 2026 (Free Recreational Tolls)',
        notes:
          '$0 lock tolls for recreational vessels in 2026. Budget separately for commercial crane mast unstepping/restepping (~$800–$1,400 each end) or overland spar trucking.',
      },
    ],
  },
  {
    id: 'oswego-to-toronto',
    name: 'Oswego, NY → Toronto (Lake Ontario / NOAA: Lake America)',
    fromNodeId: 'oswego-ny',
    toNodeId: 'toronto',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'freshwater-lake',
    waterType: 'freshwater-lake',
    waypoints: buildWaypoints(
      'oswego-ny',
      [
        [-77.2, 43.52],
        [-78.05, 43.58],
        [-78.85, 43.62],
      ],
      'toronto'
    ),
    distanceNM: 120,
    currentVector: {
      uKts: 0.3,
      vKts: -0.1,
      label: 'Lake Ontario Surface Drift (<0.5 kts E)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Lake Ontario Winter Gale & Ice Season',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Winter ice and gales across Lake Ontario / Lake America.',
            },
          ],
          authority: 'NOAA Coast Pilot 6 / CHS CEN 301',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },

  // ── 6 Blocked & Impractical Diagnostic Corridors ─────────────────────────────
  {
    id: 'miami-to-norfolk-icw',
    name: 'Miami → Norfolk (Atlantic ICW — Blocked for J49)',
    fromNodeId: 'miami',
    toNodeId: 'norfolk-va',
    reversible: true,
    sector: 'inland-waterways',
    style: 'icw-coastal',
    waterType: 'inland-canal',
    waypoints: buildWaypoints(
      'miami',
      [
        [-80.06, 26.8],
        [-80.32, 27.55],
        [-80.75, 28.65],
        [-81.32, 29.9],
        [-81.48, 30.65],
        [-81.05, 31.45],
        [-81.1, 32.08],
        [-79.92, 32.78],
        [-79.28, 33.35],
        [-78.58, 33.88],
        [-77.94, 34.23],
        [-77.12, 34.65],
        [-76.67, 34.72],
        [-76.42, 35.42],
        [-75.85, 36.12],
      ],
      'norfolk-va'
    ),
    distanceNM: 1090,
    intermediateFuelStops: ['St. Augustine', 'Charleston', 'Beaufort NC'],
    constraints: {
      minControllingDepthFt: 7.0,
      shoalingAdvisoryFt: 5.5,
      maxFixedAirDraftFt: 56,
      limitingStructureName: 'Julia Tuttle Causeway (56 ft) & Wilkerson Bridge (64 ft)',
      mastUnstepPermitted: false,
      lockCount: 2,
      seasonalGates: [],
      hazardTags: ['shoaling', 'commercial-shipping'],
    },
    monthly: US_EAST_OFFSHORE_MONTHLY,
    fees: [],
  },
  {
    id: 'norfolk-to-nyc-coastal',
    name: 'Norfolk → New York Harbor (Mid-Atlantic Coastal)',
    fromNodeId: 'norfolk-va',
    toNodeId: 'new-york-harbor',
    reversible: true,
    sector: 'us-east-coast',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'norfolk-va',
      [
        [-75.95, 36.98],
        [-75.3, 37.85],
        [-74.82, 38.9],
        [-74.12, 39.8],
        [-73.95, 40.46],
      ],
      'new-york-harbor'
    ),
    distanceNM: 260,
    currentVector: {
      uKts: -0.2,
      vKts: -0.4,
      label: 'Mid-Atlantic Bight Coastal Drift (-0.4 kts S)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Mid-Atlantic Winter Gale Season',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Winter nor\'easters along the Delmarva and New Jersey coast.',
            },
          ],
          authority: 'NOAA Coast Pilot 3',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: US_EAST_OFFSHORE_MONTHLY,
    fees: [],
  },
  {
    id: 'okeechobee-waterway',
    name: 'Miami → Tampa Bay (Okeechobee Waterway — Blocked)',
    fromNodeId: 'miami',
    toNodeId: 'tampa-bay',
    reversible: true,
    sector: 'inland-waterways',
    style: 'canal-lock-transit',
    waterType: 'inland-canal',
    waypoints: buildWaypoints(
      'miami',
      [
        [-80.12, 26.55],
        [-80.18, 27.18],
        [-80.62, 26.98],
        [-81.1, 26.83],
        [-81.55, 26.78],
        [-81.95, 26.55],
        [-82.45, 27.05],
      ],
      'tampa-bay'
    ),
    distanceNM: 295,
    constraints: {
      minControllingDepthFt: 6.0,
      maxFixedAirDraftFt: 49,
      limitingStructureName: 'Port Mayaca Railroad Lift Bridge (49 ft)',
      lockCount: 5,
      lockTransitHoursEst: 10,
      mastUnstepPermitted: false,
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'USACE Notice 2026-020 Okeechobee Lock Closures',
          windows: [],
          specificClosureIso: {
            start: '2027-03-01',
            end: '2027-06-30',
            severity: 'BLOCKED',
            note: 'USACE Notice 2026-020 scheduled lock closures: Ortona Lock closed Mar 1 – Apr 30, 2027 & W.P. Franklin Lock closed May 3 – Jun 30, 2027.',
          },
          authority: 'USACE Jacksonville District (Notice 2026-020, Nov 20, 2026)',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['shoaling'],
    },
    monthly: GULF_FLORIDA_MONTHLY,
    fees: [],
  },
  {
    id: 'catskill-to-montreal-champlain-chambly',
    name: 'Catskill → Montréal (Champlain & Chambly Canals — Draft Blocked)',
    fromNodeId: 'catskill-albany',
    toNodeId: 'montreal',
    reversible: true,
    sector: 'inland-waterways',
    style: 'canal-lock-transit',
    waterType: 'inland-canal',
    waypoints: buildWaypoints(
      'catskill-albany',
      [
        [-73.68, 42.79],
        [-73.58, 43.25],
        [-73.4, 43.55],
        [-73.32, 44.3],
        [-73.32, 45.05],
        [-73.26, 45.45],
        [-73.2, 45.82],
      ],
      'montreal'
    ),
    distanceNM: 220,
    constraints: {
      minControllingDepthFt: 6.5,
      maxFixedAirDraftFt: 17,
      limitingStructureName: 'Chambly Canal (6.5 ft depth) & Champlain Canal (17 ft)',
      maxBeamFt: 22,
      maxLoaFt: 112,
      lockCount: 21,
      lockTransitHoursEst: 24,
      mastUnstepPermitted: true,
      unstepHubNodeIds: ['catskill-albany'],
      restepHubNodeIds: ['montreal'],
      seasonalGates: [
        {
          gateType: 'pleasure-craft-locks',
          label: 'Champlain & Chambly Canal Pleasure Craft Season',
          windows: [
            {
              startMmDd: '10-15',
              endMmDd: '05-14',
              severity: 'BLOCKED',
              note: 'NYS Champlain & Parks Canada Chambly locks closed mid-Oct through mid-May.',
            },
          ],
          authority: 'Parks Canada / NYS Canal Corp',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['shoaling', 'lock-overhang-risk'],
    },
    monthly: INLAND_US_CANAL_MONTHLY,
    fees: [],
  },
  {
    id: 'kingston-to-chicago-trent-severn',
    name: 'Kingston → Chicago (Trent-Severn Waterway — Draft Blocked)',
    fromNodeId: 'kingston',
    toNodeId: 'chicago-monroe',
    reversible: true,
    sector: 'inland-waterways',
    style: 'canal-lock-transit',
    waterType: 'inland-canal',
    waypoints: buildWaypoints(
      'kingston',
      [
        [-77.58, 44.1],
        [-78.32, 44.3],
        [-79.35, 44.6],
        [-79.85, 44.8],
        [-81.35, 45.36], // North of Cabot Head entering Main Channel
        [-81.75, 45.4], // Mid Main Channel between Cove Island (45.33°N) and Manitoulin (45.56°N)
        [-84.05, 45.68], // Lake Huron approach south of Bois Blanc
        [-84.45, 45.7], // South Channel (clears Bois Blanc Island)
        [-84.72, 45.82], // Mackinac Bridge channel
        [-85.2, 45.8], // Grays Reef North
        [-85.32, 45.52], // Beaver Island Passage
        [-85.75, 45.28], // South of South Fox / North of Leelanau
        [-86.32, 45.12], // West of North & South Manitou Islands
        [-86.75, 43.8],
      ],
      'chicago-monroe'
    ),
    distanceNM: 610,
    intermediateFuelStops: ['Peterborough', 'Midland', 'Mackinac Island'],
    constraints: {
      minControllingDepthFt: 6.0,
      maxFixedAirDraftFt: 22,
      limitingStructureName: 'Trent-Severn Waterway (6.0 ft depth)',
      lockCount: 44,
      lockTransitHoursEst: 48,
      mastUnstepPermitted: true,
      seasonalGates: [
        {
          gateType: 'pleasure-craft-locks',
          label: 'Parks Canada Trent-Severn Season',
          windows: [
            {
              startMmDd: '10-15',
              endMmDd: '05-14',
              severity: 'BLOCKED',
              note: 'Trent-Severn Waterway closed mid-Oct through mid-May.',
            },
          ],
          authority: 'Parks Canada / CHS CEN 309',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['shoaling', 'lock-overhang-risk'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },
  {
    id: 'mobile-to-chicago-great-loop',
    name: 'Mobile, AL → Chicago (Great Loop Inland Rivers — Mast-Down)',
    fromNodeId: 'mobile-al',
    toNodeId: 'chicago-monroe',
    reversible: true,
    sector: 'inland-waterways',
    style: 'inland-river',
    waterType: 'inland-river',
    waypoints: buildWaypoints(
      'mobile-al',
      [
        [-87.95, 31.35],
        [-88.08, 32.1],
        [-87.84, 32.51], // Demopolis AL (Tombigbee)
        [-88.42, 33.48], // Columbus MS (Tenn-Tom)
        [-88.24, 34.48], // Bay Springs Lock
        [-88.22, 35.06], // Pickwick Lake (Tennessee River)
        [-88.05, 36.2], // Kentucky Lake
        [-88.6, 37.08], // Paducah KY (Ohio River)
        [-89.18, 36.99], // Cairo IL (Mississippi confluence)
        [-89.52, 37.3], // Cape Girardeau MO
        [-90.18, 38.63], // St. Louis MO
        [-90.43, 38.97], // Grafton IL (Illinois River)
        [-90.45, 40.02], // Beardstown IL
        [-89.58, 40.68], // Peoria IL
        [-88.85, 41.33], // Ottawa / Starved Rock
        [-88.08, 41.52], // Joliet / Lemont RR Bridge
      ],
      'chicago-monroe'
    ),
    distanceNM: 1550,
    currentVector: {
      uKts: 0.0,
      vKts: -1.4,
      peakOpposingKts: 3.5,
      label: 'Inland River Outflow (-1.4 kts avg S)',
    },
    intermediateFuelStops: ['Demopolis', 'Paducah', 'Peoria', 'Joliet'],
    constraints: {
      minControllingDepthFt: 9.0,
      maxFixedAirDraftFt: 19.1,
      limitingStructureName:
        'Chicago Sanitary & Ship Canal — Lemont RR Bridge (19.1 ft)',
      lockCount: 150,
      lockTransitHoursEst: 90,
      mastUnstepPermitted: true,
      unstepHubNodeIds: ['mobile-al'],
      restepHubNodeIds: ['chicago-monroe'],
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Northern Illinois Waterway & Lake Michigan Winter Ice',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Winter river ice and Lake Michigan gales.',
            },
          ],
          authority: 'USACE / AGLCA',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: [
        'strong-river-current',
        'commercial-shipping',
        'lock-overhang-risk',
      ],
    },
    monthly: INLAND_US_CANAL_MONTHLY,
    fees: [],
  },

  // ── 2 Stretch Upper Lakes Corridors ──────────────────────────────────────────
  {
    id: 'toronto-to-welland',
    name: 'Toronto → Welland Canal (Port Weller)',
    fromNodeId: 'toronto',
    toNodeId: 'welland-canal',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'freshwater-lake',
    waterType: 'freshwater-lake',
    waypoints: buildWaypoints('toronto', [[-79.3, 43.42]], 'welland-canal'),
    distanceNM: 26,
    currentVector: {
      uKts: 0.2,
      vKts: 0.0,
      label: 'Western Lake Ontario Drift (<0.4 kts)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Lake Ontario Winter Ice',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Winter freeze across western Lake Ontario.',
            },
          ],
          authority: 'CHS CEN 301',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },
  {
    id: 'welland-to-chicago',
    name: 'Welland Canal → Chicago (8 Locks + Lakes Erie, Huron & Michigan)',
    fromNodeId: 'welland-canal',
    toNodeId: 'chicago-monroe',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'canal-lock-transit',
    waterType: 'inland-canal',
    waypoints: buildWaypoints(
      'welland-canal',
      [
        [-79.25, 42.88],
        [-80.1, 42.35],
        [-81.65, 41.88],
        [-82.55, 41.8],
        [-83.12, 42.08],
        [-82.88, 42.45],
        [-82.42, 43.02],
        [-82.55, 44.3],
        [-83.2, 45.3],
        [-84.05, 45.68], // Lake Huron approach south of Bois Blanc
        [-84.45, 45.7], // South Channel (between Bois Blanc 45.73°N and Cheboygan 45.65°N)
        [-84.72, 45.82], // Mackinac Bridge channel
        [-85.2, 45.8], // Grays Reef North (clears Waugoshance Pt 45.76°N & east of Hog/Garden/Beaver)
        [-85.32, 45.52], // Beaver Island Passage (9.2 NM E of Beaver Island, 10.7 NM N of Charlevoix)
        [-85.75, 45.28], // Open channel (7.0 NM S of South Fox Island, 6.4 NM N of Leelanau)
        [-86.32, 45.12], // Open Lake Michigan west of North & South Manitou Islands
        [-86.75, 44.1], // Mid-Lake Michigan
        [-87.1, 43.1],
      ],
      'chicago-monroe'
    ),
    distanceNM: 760,
    currentVector: {
      uKts: 0.2,
      vKts: -0.3,
      label: 'Upper Lakes Connecting Channels (-0.5 kts avg)',
    },
    intermediateFuelStops: ['Port Colborne', 'Erie PA', 'Detroit', 'Mackinac Island'],
    constraints: {
      minControllingDepthFt: 26.5,
      maxFixedAirDraftFt: 116.5,
      limitingStructureName: 'Welland Canal (8 Canadian Locks: 116.5 ft max / 26.5 ft draft)',
      maxBeamFt: 78,
      maxLoaFt: 740,
      lockCount: 8,
      lockTransitHoursEst: 12,
      mastUnstepPermitted: false,
      seasonalGates: [
        {
          gateType: 'pleasure-craft-locks',
          label: 'SLSMC 2026 Welland Canal Pleasure Craft Schedule',
          windows: [
            {
              startMmDd: '10-26',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'Welland Canal pleasure craft closed Oct 26 – Apr 30.',
            },
            {
              startMmDd: '09-28',
              endMmDd: '10-02',
              severity: 'BLOCKED',
              note: 'Welland Canal closed gap between Regular (May 1 – Sep 27) and Late Season (Oct 3 – Oct 25).',
            },
            {
              startMmDd: '10-03',
              endMmDd: '10-25',
              severity: 'CAUTION',
              note: 'Welland Late Season (Oct 3–25): weekends only — Upbound Saturday, Downbound Sunday.',
            },
          ],
          authority: 'St. Lawrence Seaway Management Corporation (SLSMC)',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [
      {
        id: 'welland-ca-locks',
        label: 'Welland Canal Canadian Locks (8 locks: Port Weller → Port Colborne)',
        currency: 'CAD',
        amount: 25,
        unit: 'per-lock',
        quantity: 8,
        tariffVersion: 'SLSMC Welland 2026 Pleasure Craft Tariff',
        notes:
          'Online prepaid rate (~$25 CAD/lock × 8 Canadian locks). NOT required for Atlantic → Toronto voyages.',
      },
    ],
  },

  // ── 11 Westbound Atlantic Corridors ──────────────────────────────────────────
  {
    id: 'gibraltar-to-canaries',
    name: 'Gibraltar → Las Palmas, Canaries (Westbound Strait Exit)',
    fromNodeId: 'gibraltar',
    toNodeId: 'las-palmas-canaries',
    reversible: true,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'gibraltar',
      [
        [-5.65, 35.98],
        [-6.35, 35.9],
        [-9.2, 33.8],
        [-12.5, 31.1],
      ],
      'las-palmas-canaries'
    ),
    distanceNM: 700,
    currentVector: {
      uKts: 2.2,
      vKts: 0.0,
      peakOpposingKts: 3.5,
      label: 'Gibraltar Strait Eastbound Inflow (-2.2 kts WB; coastal tidal margin & Canary Current south)',
    },
    constraints: {
      tidalGateRequired: true,
      seasonalGates: [],
      hazardTags: ['orca-contour', 'commercial-shipping'],
    },
    monthly: ATLANTIC_TRADES_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'canaries-to-st-lucia-trades',
    name: 'Las Palmas, Canaries → St. Lucia (NE Trade-Wind Transatlantic)',
    fromNodeId: 'las-palmas-canaries',
    toNodeId: 'st-lucia',
    reversible: false,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'las-palmas-canaries',
      [
        [-18.8, 24.5],
        [-24.2, 20.4],
        [-34.0, 17.6],
        [-45.5, 16.0],
        [-54.5, 14.9],
      ],
      'st-lucia'
    ),
    distanceNM: 2750,
    currentVector: {
      uKts: -0.9,
      vKts: -0.2,
      label: 'North Equatorial Current (+0.9 kts W)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Tropical North Atlantic Hurricane Season',
          windows: [
            {
              startMmDd: '07-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Cape Verde hurricane track across the NE Trade-Wind belt.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '06-30',
              severity: 'CAUTION',
              note: 'Early tropical wave season in the Eastern Atlantic.',
            },
            {
              startMmDd: '11-01',
              endMmDd: '11-15',
              severity: 'CAUTION',
              note: 'Late-season Atlantic hurricane tail — classic ARC window opens mid-November.',
            },
          ],
          authority: 'NOAA NHC / UK Met Office',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt'],
    },
    monthly: ATLANTIC_TRADES_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'st-lucia-to-antigua',
    name: 'St. Lucia → Antigua (Lesser Antilles Reach)',
    fromNodeId: 'st-lucia',
    toNodeId: 'antigua',
    reversible: true,
    sector: 'caribbean',
    style: 'reef-and-trade-reach',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'st-lucia',
      [
        [-61.25, 14.75],
        [-61.52, 15.45],
        [-61.82, 16.22],
      ],
      'antigua'
    ),
    distanceNM: 185,
    currentVector: {
      uKts: -0.5,
      vKts: 0.2,
      label: 'Lesser Antilles Current (0.5 kts WNW)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Lesser Antilles Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Eastern Caribbean hurricane season.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early Caribbean hurricane season shoulder.',
            },
            {
              startMmDd: '11-01',
              endMmDd: '11-15',
              severity: 'CAUTION',
              note: 'Late Caribbean hurricane tail.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt'],
    },
    monthly: ATLANTIC_TRADES_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'antigua-to-st-martin',
    name: 'Antigua → St. Martin (Leeward Islands)',
    fromNodeId: 'antigua',
    toNodeId: 'st-martin',
    reversible: true,
    sector: 'caribbean',
    style: 'reef-and-trade-reach',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'antigua',
      [
        [-62.18, 17.32],
        [-62.72, 17.74],
      ],
      'st-martin'
    ),
    distanceNM: 90,
    currentVector: {
      uKts: -0.5,
      vKts: 0.2,
      label: 'Lesser Antilles Trade Drift (0.5 kts WNW)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Leeward Islands Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Leeward Islands hurricane season.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early hurricane season shoulder.',
            },
            {
              startMmDd: '11-01',
              endMmDd: '11-15',
              severity: 'CAUTION',
              note: 'Late hurricane season shoulder.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt'],
    },
    monthly: ATLANTIC_TRADES_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'st-martin-to-bermuda',
    name: 'St. Martin → Bermuda (Northbound Sargasso Sea)',
    fromNodeId: 'st-martin',
    toNodeId: 'bermuda',
    reversible: true,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'st-martin',
      [
        [-63.55, 22.8],
        [-64.15, 27.6],
      ],
      'bermuda'
    ),
    distanceNM: 865,
    currentVector: {
      uKts: -0.2,
      vKts: 0.3,
      label: 'Sargasso Sea Drift (+0.3 kts NNW)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Sargasso Sea & Bermuda Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Atlantic hurricane recurvature between the Leewards and Bermuda.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early Atlantic hurricane season — depart St. Martin mid-to-late May to clear before June 1.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt'],
    },
    monthly: ATLANTIC_TRADES_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'st-martin-to-nassau',
    name: 'St. Martin → Nassau, Bahamas (Turks & Caicos Outer Arc)',
    fromNodeId: 'st-martin',
    toNodeId: 'nassau-bahamas',
    reversible: true,
    sector: 'caribbean',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'st-martin',
      [
        [-66.4, 19.8],
        [-70.2, 21.7],
        [-73.9, 23.4],
        [-75.5, 24.0],
        [-76.25, 24.45],
      ],
      'nassau-bahamas'
    ),
    distanceNM: 840,
    currentVector: {
      uKts: -0.6,
      vKts: 0.3,
      label: 'Antilles Current (+0.7 kts WNW)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Antilles & Bahamas Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak hurricane corridor north of Puerto Rico and across the Bahamas.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early hurricane season shoulder.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt'],
    },
    monthly: ATLANTIC_TRADES_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'nassau-to-miami',
    name: 'Nassau, Bahamas → Miami (Gulf Stream Crossing)',
    fromNodeId: 'nassau-bahamas',
    toNodeId: 'miami',
    reversible: true,
    sector: 'caribbean',
    style: 'coastal-with-3day-hops',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'nassau-bahamas',
      [
        [-78.1, 25.55],
        [-79.15, 25.88],
        [-79.75, 25.78],
      ],
      'miami'
    ),
    distanceNM: 160,
    currentVector: {
      uKts: 0.2,
      vKts: 2.2,
      label: 'Gulf Stream Cross-Current (2.2 kts N)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Bahamas & Straits of Florida Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak hurricane exposure across the Northwest Providence Channel and Florida Straits.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Early hurricane season shoulder.',
            },
          ],
          authority: 'NOAA NHC / Coast Pilot 4',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'commercial-shipping'],
    },
    monthly: GULF_FLORIDA_MONTHLY,
    fees: [],
  },
  {
    id: 'gibraltar-to-azores-westbound',
    name: 'Gibraltar → Horta, Azores (Westbound)',
    fromNodeId: 'gibraltar',
    toNodeId: 'horta-azores',
    reversible: false,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'gibraltar',
      [
        [-6.3, 36.05],
        [-10.2, 36.7],
        [-19.0, 38.0],
      ],
      'horta-azores'
    ),
    distanceNM: 1030,
    currentVector: {
      uKts: 0.8,
      vKts: -0.2,
      label: 'Opposing Azores / North Atlantic Drift (-0.8 kts E)',
    },
    constraints: {
      tidalGateRequired: true,
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Eastern North Atlantic Winter Gale Belt',
          windows: [
            {
              startMmDd: '11-01',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Winter North Atlantic gales and opposing westerly storm tracks between Iberia and the Azores.',
            },
            {
              startMmDd: '10-01',
              endMmDd: '10-31',
              severity: 'CAUTION',
              note: 'Autumn transition lows across the Azores–Iberia corridor.',
            },
            {
              startMmDd: '04-16',
              endMmDd: '05-15',
              severity: 'CAUTION',
              note: 'Late-spring passing frontal troughs west of Cape St. Vincent.',
            },
          ],
          authority: 'UK Met Office / IPMA Azores Pilot',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['orca-contour', 'commercial-shipping'],
    },
    monthly: NORTH_ATLANTIC_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'azores-to-bermuda-westbound',
    name: 'Horta, Azores → Bermuda (South-Arc Around Azores High)',
    fromNodeId: 'horta-azores',
    toNodeId: 'bermuda',
    reversible: false,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'horta-azores',
      [
        [-34.5, 33.2],
        [-43.5, 29.2],
        [-51.0, 28.4],
        [-58.5, 29.6],
      ],
      'bermuda'
    ),
    distanceNM: 2150,
    currentVector: {
      uKts: -0.3,
      vKts: 0.1,
      label: 'Subtropical Gyre South-Arc Drift (+0.3 kts W)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Central North Atlantic Winter Gale Season',
          windows: [
            {
              startMmDd: '11-01',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'Winter North Atlantic storm tracks render westbound Azores → Bermuda passage hazardous.',
            },
          ],
          authority: 'NOAA OPC / Admiralty Ocean Passages',
          lastVerifiedYear: 2026,
        },
        {
          gateType: 'tropical-cyclone',
          label: 'Central Atlantic Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak hurricane recurvature track approaching Bermuda.',
            },
            {
              startMmDd: '07-01',
              endMmDd: '07-31',
              severity: 'CAUTION',
              note: 'Mid-summer tropical wave watch south of 32°N.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt'],
    },
    monthly: NORTH_ATLANTIC_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'azores-to-halifax-direct',
    name: 'Horta, Azores → Halifax (Northern Direct Westbound)',
    fromNodeId: 'horta-azores',
    toNodeId: 'halifax',
    reversible: false,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'horta-azores',
      [
        [-37.5, 40.4],
        [-47.0, 42.1],
        [-55.5, 43.5],
      ],
      'halifax'
    ),
    distanceNM: 1686,
    currentVector: {
      uKts: 1.0,
      vKts: 0.2,
      label: 'Opposing North Atlantic Drift (-1.0 kts E)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Grand Banks Winter Gales & Spring Iceberg Corridor',
          windows: [
            {
              startMmDd: '10-15',
              endMmDd: '05-31',
              severity: 'BLOCKED',
              note: 'Severe North Atlantic winter gales and spring Grand Banks iceberg drift.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '06-30',
              severity: 'CAUTION',
              note: 'Dense Grand Banks advection fog, opposing westerlies, and late spring icebergs.',
            },
          ],
          authority: 'International Ice Patrol / NOAA OPC',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['icebergs-fog', 'gulf-stream-north-wall'],
    },
    monthly: NORTH_ATLANTIC_WESTBOUND_MONTHLY,
    fees: [],
  },
  {
    id: 'bermuda-to-halifax',
    name: 'Bermuda → Halifax (Across Gulf Stream North Wall)',
    fromNodeId: 'bermuda',
    toNodeId: 'halifax',
    reversible: true,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'bermuda',
      [
        [-64.35, 36.2],
        [-64.05, 39.4],
        [-63.8, 42.2],
      ],
      'halifax'
    ),
    distanceNM: 750,
    currentVector: {
      uKts: 0.9,
      vKts: 0.2,
      label: 'Gulf Stream Cross-Current (0.9 kts E)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Gulf Stream North Wall Winter & Spring Gale Gate',
          windows: [
            {
              startMmDd: '11-01',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'Severe winter lows across the Gulf Stream north wall.',
            },
            {
              startMmDd: '05-01',
              endMmDd: '05-31',
              severity: 'CAUTION',
              note: 'Late-spring north-wall frontal lows and Nova Scotia advection fog.',
            },
          ],
          authority: 'NOAA OPC / Environment Canada Marine',
          lastVerifiedYear: 2026,
        },
        {
          gateType: 'tropical-cyclone',
          label: 'Bermuda–Nova Scotia Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak hurricane recurvature corridor between Bermuda and Halifax.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['gulf-stream-north-wall', 'icebergs-fog'],
    },
    monthly: NORTH_ATLANTIC_WESTBOUND_MONTHLY,
    fees: [],
  },
];

/** All 46 maritime corridor edges (11 Flagship Adapter + 35 Network corridors) */
export const CORRIDOR_EDGES: CorridorEdge[] = [
  ...FLAGSHIP_CORRIDOR_EDGES,
  ...NETWORK_CORRIDOR_EDGES,
];

export const CORRIDOR_EDGE_MAP: ReadonlyMap<string, CorridorEdge> = new Map(
  CORRIDOR_EDGES.map((edge) => [edge.id, edge])
);

export function getCorridorById(id: string): CorridorEdge | undefined {
  if (typeof id !== 'string' || id.length === 0) {
    return undefined;
  }
  return CORRIDOR_EDGE_MAP.get(id);
}

export function getRouteGraph(): RouteGraph {
  return {
    nodes: NAV_NODE_MAP,
    edges: CORRIDOR_EDGE_MAP,
  };
}
