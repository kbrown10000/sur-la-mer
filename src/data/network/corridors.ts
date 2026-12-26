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

const CENTRAL_PACIFIC_TRADES_MONTHLY = buildMonthly([
  [65, 'ENE', 13, 22, '6–9 ft', 18, 'shoulder', 'Winter North Pacific lows send large NW groundswell across the California–Hawaii track.'],
  [65, 'ENE', 13, 22, '5–9 ft', 16, 'shoulder', 'Active winter Kona lows can interrupt Hawaii trades; watch North Pacific frontal dips.'],
  [60, 'ENE', 14, 22, '5–8 ft', 10, 'shoulder', 'Pacific High begins rebuilding north; improving downwind reaching conditions.'],
  [55, 'NE', 14, 22, '4–7 ft', 6, 'optimal', 'Prime spring California–Hawaii launch window: steady NE trades and moderating swell.'],
  [55, 'NE', 15, 22, '4–7 ft', 5, 'optimal', 'Textbook Pacific High NE trade winds; fast broad-reaching sleigh ride to Oahu.'],
  [60, 'ENE', 15, 23, '4–7 ft', 6, 'optimal', 'Classic Transpac trade-wind corridor with warm air and reliable 16–22 kt breeze.'],
  [65, 'ENE', 15, 24, '4–7 ft', 12, 'optimal', 'Strong summer NE trades; watch occasional Eastern Pacific tropical remnants drifting west.'],
  [65, 'ENE', 14, 22, '4–7 ft', 22, 'caution', 'Central Pacific hurricane season peak; track westbound tropical cyclones closely.'],
  [70, 'ENE', 13, 20, '4–6 ft', 24, 'caution', 'Late-season tropical wave activity between 15°N and 22°N; check NHC/CPHC outlooks.'],
  [65, 'ENE', 12, 20, '4–7 ft', 14, 'shoulder', 'Transitioning autumn trades with early North Pacific swells returning late month.'],
  [60, 'ENE', 13, 22, '5–8 ft', 16, 'shoulder', 'Early winter frontal passages north of 28°N; choppy seas leaving Southern California.'],
  [60, 'ENE', 14, 24, '6–10 ft', 20, 'caution', 'Winter North Pacific storm track pushes steep swells across the eastern half of the leg.'],
]);

const SOUTH_PACIFIC_TRADES_MONTHLY = buildMonthly([
  [95, 'E', 10, 20, '5–8 ft', 68, 'avoid', 'Peak South Pacific tropical cyclone season across Society Islands, Tonga, and Fiji.'],
  [95, 'E', 10, 22, '5–9 ft', 74, 'avoid', 'Highest statistical cyclone frequency in Fiji and Western South Pacific.'],
  [105, 'ESE', 11, 20, '5–8 ft', 58, 'avoid', 'Late-season South Pacific cyclones remain active through March; stay clear.'],
  [115, 'ESE', 12, 20, '4–7 ft', 26, 'caution', 'End of South Pacific cyclone season; Marquesas & eastern Polynesia begin settling.'],
  [120, 'ESE', 13, 21, '4–7 ft', 6, 'optimal', 'Prime South Pacific trade-wind season opens cleanly across Polynesia and Fiji.'],
  [125, 'SE', 14, 22, '4–7 ft', 4, 'optimal', 'Steady SE trades and dry austral winter weather; ideal Tuamotu and Fiji passages.'],
  [125, 'SE', 15, 24, '5–8 ft', 4, 'optimal', 'Peak steady SE trade winds; brisk downwind runs from Tahiti past Tonga to Fiji.'],
  [120, 'ESE', 15, 23, '5–8 ft', 5, 'optimal', 'Reliable SE trades with occasional strong Maraamu surges from Southern Ocean lows.'],
  [115, 'ESE', 14, 21, '4–7 ft', 6, 'optimal', 'Warm settled SE trades; prime final month before November cyclone haul-out deadlines.'],
  [105, 'ESE', 12, 20, '4–7 ft', 14, 'shoulder', 'Late cruising season; complete Fiji/NZ positioning ahead of November 1 cyclone cutoff.'],
  [100, 'E', 11, 19, '4–7 ft', 42, 'avoid', 'Official South Pacific tropical cyclone season opens Nov 1; haul out or depart south.'],
  [95, 'E', 10, 20, '5–8 ft', 60, 'avoid', 'Active South Pacific monsoon trough and cyclone formation across Fiji & French Polynesia.'],
]);

const EASTERN_MED_ADRIATIC_MONTHLY = buildMonthly([
  [35, 'NE', 16, 30, '5–10 ft', 42, 'caution', 'Winter Adriatic Bora & Ionian cyclonic lows bring sharp cold-air gusts and steep seas.'],
  [35, 'NE', 16, 30, '5–10 ft', 40, 'caution', 'Frequent winter depressions across Sicily, Ionian, and Dalmatian channels.'],
  [315, 'NW', 13, 24, '4–8 ft', 26, 'shoulder', 'Transitioning spring pattern; alternating Scirocco southerlies and crisp NW clearings.'],
  [310, 'NW', 11, 20, '3–6 ft', 12, 'optimal', 'Mild spring cruising across Sicily, Corfu, and Croatia before summer crowds or Meltemi.'],
  [320, 'NW', 10, 18, '2–5 ft', 6, 'optimal', 'Prime Eastern Med & Adriatic window: warm days, gentle Maestral sea breeze, calm nights.'],
  [330, 'NNW', 11, 20, '2–5 ft', 6, 'optimal', 'Ideal Ionian, Adriatic, and early Aegean sailing before peak July–August Meltemi.'],
  [350, 'N', 14, 26, '3–7 ft', 14, 'optimal', 'Clear skies; Ionian/Adriatic Maestral stays gentle while Aegean Meltemi builds 20–30 kts.'],
  [355, 'N', 15, 28, '4–7 ft', 18, 'shoulder', 'Peak Aegean Meltemi winds in the Cyclades; Ionian and sheltered Dalmatian islands stay prime.'],
  [335, 'NNW', 11, 22, '3–6 ft', 10, 'optimal', 'Warmest seawater of the year as Meltemi eases; outstanding late-summer Greece & Croatia window.'],
  [305, 'NW', 11, 20, '3–6 ft', 18, 'optimal', 'Pleasant autumn cruising; watch for occasional Medicane or early autumn Scirocco fronts.'],
  [145, 'SE', 14, 26, '4–8 ft', 34, 'caution', 'Autumn Scirocco/Jugo gales and heavy rain fronts; time wintering haul-out in Gouvia or Split.'],
  [30, 'NNE', 16, 30, '5–10 ft', 42, 'caution', 'Winter Bora gales in the Adriatic and brisk northerly troughs across the Aegean.'],
]);

const SOUTHERN_CARIBBEAN_MONTHLY = buildMonthly([
  [70, 'ENE', 15, 24, '5–8 ft', 3, 'optimal', 'Peak Christmas Winds across BVI, Windwards, and ABCs; dry, crystal-clear trade sailing.'],
  [75, 'ENE', 14, 22, '4–7 ft', 3, 'optimal', 'Steady ENE trades across the Lesser Antilles and downwind reach from Grenada to Curaçao.'],
  [80, 'E', 13, 21, '4–7 ft', 3, 'optimal', 'Reliable easterlies with warm water and virtually zero tropical cyclone probability.'],
  [85, 'E', 12, 20, '4–6 ft', 4, 'optimal', 'Settled spring trades; excellent inter-island visibility across Grenadines and BVI.'],
  [90, 'E', 12, 19, '3–6 ft', 6, 'optimal', 'Warm settled easterlies; ideal transition south toward Grenada & Curaçao before June 1.'],
  [90, 'E', 13, 20, '4–6 ft', 14, 'shoulder', 'Early Atlantic hurricane season; Grenada & Curaçao sit near/below the primary storm belt.'],
  [90, 'E', 13, 21, '4–6 ft', 18, 'shoulder', 'Fresh summer trades punctuated by occasional westbound tropical waves.'],
  [95, 'E', 11, 19, '4–6 ft', 32, 'caution', 'Peak northern Caribbean hurricane season; below-belt Grenada & ABCs remain preferred refuges.'],
  [100, 'ESE', 10, 18, '4–7 ft', 38, 'caution', 'Statistical hurricane peak north of 13°N; stay south near 12°N and monitor NHC closely.'],
  [95, 'E', 10, 18, '3–6 ft', 28, 'caution', 'Late-season tropical waves; lighter winds and squalls across the Southern Caribbean.'],
  [80, 'E', 12, 20, '4–6 ft', 12, 'shoulder', 'Hurricane season winding down; fresh trades return cleanly across the island chain.'],
  [70, 'ENE', 15, 24, '5–8 ft', 4, 'optimal', 'Winter NE trades lock in across the entire Eastern and Southern Caribbean.'],
]);

const SUBARCTIC_LABRADOR_GREENLAND_MONTHLY = buildMonthly([
  [310, 'NW', 24, 42, 'Ice', 92, 'avoid', 'Heavy sea ice, freezing spray, and severe Labrador Sea winter lows.'],
  [310, 'NW', 24, 42, 'Ice', 95, 'avoid', 'Maximum winter pack ice across Newfoundland, Labrador Sea, and Davis Strait.'],
  [305, 'NW', 22, 38, 'Ice', 90, 'avoid', 'Dense pack ice and fierce subarctic lows; completely closed to yachts.'],
  [295, 'WNW', 18, 34, 'Ice', 82, 'avoid', 'Peak Iceberg Alley drift off St. John\'s and heavy Storisen pack ice off Cape Farewell.'],
  [275, 'W', 15, 28, 'Ice / 6–10 ft', 65, 'avoid', 'Heavy Grand Banks bergs and unbroken Storisen ice stream wrapping South Greenland.'],
  [245, 'WSW', 12, 22, '4–8 ft', 32, 'caution', 'Late June opens Newfoundland approaches; Storisen pack ice still lingers off Qaqortoq until Jul 1.'],
  [230, 'SW', 10, 20, '3–6 ft', 14, 'optimal', 'Prime high-latitude summer window: long midnight daylight, retreating pack ice, settled highs.'],
  [235, 'SW', 11, 21, '3–7 ft', 14, 'optimal', 'Peak Greenland fjord season: warmest coastal waters and clearest Storisen ice charts.'],
  [265, 'W', 15, 28, '5–9 ft', 38, 'caution', 'Rapidly shortening days and strengthening autumn Labrador Sea depressions; exit south early Sep.'],
  [290, 'WNW', 18, 34, '7–12 ft', 72, 'avoid', 'Early winter gales, freezing spray, and returning sea ice across Davis Strait.'],
  [305, 'NW', 22, 38, 'Ice', 88, 'avoid', 'Full winter North Atlantic / Icelandic Low storm track; closed to pleasure craft.'],
  [310, 'NW', 24, 42, 'Ice', 92, 'avoid', 'Subarctic winter freeze-up, polar darkness, and storm-force gales.'],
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
 * 59 water-following CorridorEdges covering:
 * - 5 Gulf & Florida connectors
 * - 7 Offshore Atlantic + St. Lawrence / Seaway edges (Halifax -> Toronto = 1,260 NM)
 * - 4 Offshore NYC + Hudson / Eastern Erie–Oswego mast-down edges (sum = 1,468 NM)
 * - 6 Blocked & Impractical diagnostic corridors (ICW, Okeechobee w/ USACE 2026-020, Chambly, Trent-Severn, Great Loop, Norfolk-NYC)
 * - 2 Stretch Upper Lakes corridors (Welland Canal & Chicago)
 * - 11 Westbound Atlantic corridors (Canaries Trades, Caribbean, Bermuda, Azores, Halifax)
 * - 5 Central & South Pacific corridors (incl. ±180° Tahiti -> Fiji antimeridian crossing)
 * - 6 Eastern Mediterranean & Adriatic corridors (Sicily, Ionian, Croatia, Aegean/Cyclades)
 * - 7 Full Caribbean corridors (BVI, Grenadines, Grenada, Curaçao & Grand Caribbean Loop)
 * - 6 High-Latitude North Atlantic corridors (Maine, Halifax, Newfoundland, South & West Greenland)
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

  // ── 5 Central & South Pacific Corridors (incl. ±180° Fiji Antimeridian) ──────
  {
    id: 'sb-to-hawaii',
    name: 'Santa Barbara → Honolulu (Transpac Trade-Wind Run)',
    fromNodeId: 'santa-barbara',
    toNodeId: 'honolulu-hawaii',
    reversible: true,
    sector: 'central-south-pacific',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'santa-barbara',
      [
        [-126.5, 31.8],
        [-136.0, 28.4],
        [-146.5, 25.0],
        [-154.0, 22.4],
      ],
      'honolulu-hawaii'
    ),
    distanceNM: 2220,
    currentVector: {
      uKts: -0.5,
      vKts: -0.2,
      label: 'California & North Equatorial Current (+0.5 kts WSW)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Central Pacific Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '09-30',
              severity: 'CAUTION',
              note: 'Peak Central Pacific tropical cyclone corridor south of 25°N.',
            },
          ],
          authority: 'NOAA Central Pacific Hurricane Center (CPHC)',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: CENTRAL_PACIFIC_TRADES_MONTHLY,
    fees: [],
  },
  {
    id: 'hawaii-to-marquesas',
    name: 'Honolulu → Nuku Hiva, Marquesas (Across the ITCZ)',
    fromNodeId: 'honolulu-hawaii',
    toNodeId: 'nuku-hiva-marquesas',
    reversible: true,
    sector: 'central-south-pacific',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'honolulu-hawaii',
      [
        [-153.5, 14.5],
        [-148.5, 6.5],
        [-144.0, -1.5],
      ],
      'nuku-hiva-marquesas'
    ),
    distanceNM: 2140,
    currentVector: {
      uKts: -0.6,
      vKts: 0.0,
      label: 'Equatorial Countercurrent & South Equatorial Set',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'South Pacific Cyclone Season Gate',
          windows: [
            {
              startMmDd: '11-01',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'South Pacific tropical cyclone season across French Polynesia; cross May–Oct.',
            },
          ],
          authority: 'Météo-France Polynésie / NOAA CPHC',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['itcz-squalls'],
    },
    monthly: SOUTH_PACIFIC_TRADES_MONTHLY,
    fees: [],
  },
  {
    id: 'cabo-to-marquesas',
    name: 'Cabo San Lucas → Nuku Hiva (Pacific Puddle Jump Trunk)',
    fromNodeId: 'cabo-san-lucas',
    toNodeId: 'nuku-hiva-marquesas',
    reversible: true,
    sector: 'central-south-pacific',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'cabo-san-lucas',
      [
        [-116.5, 16.5],
        [-124.0, 9.5],
        [-131.5, 2.0],
        [-136.5, -4.0],
      ],
      'nuku-hiva-marquesas'
    ),
    distanceNM: 2660,
    currentVector: {
      uKts: -0.7,
      vKts: -0.1,
      label: 'North & South Equatorial Westbound Drift (+0.7 kts W)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'East & South Pacific Cyclone Gate',
          windows: [
            {
              startMmDd: '11-01',
              endMmDd: '03-31',
              severity: 'BLOCKED',
              note: 'South Pacific cyclone season in French Polynesia; Puddle Jump launches late March–May.',
            },
            {
              startMmDd: '07-01',
              endMmDd: '10-15',
              severity: 'BLOCKED',
              note: 'Peak Eastern Pacific hurricane formation south of Baja California.',
            },
          ],
          authority: 'NOAA NHC / Météo-France Polynésie',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['itcz-squalls', 'hurricane-belt'],
    },
    monthly: SOUTH_PACIFIC_TRADES_MONTHLY,
    fees: [],
  },
  {
    id: 'marquesas-to-tahiti',
    name: 'Nuku Hiva → Tahiti via Tuamotu Atoll Passes',
    fromNodeId: 'nuku-hiva-marquesas',
    toNodeId: 'tahiti-papeete',
    reversible: true,
    sector: 'central-south-pacific',
    style: 'reef-and-trade-reach',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'nuku-hiva-marquesas',
      [
        [-142.8, -11.8],
        [-145.5, -14.6],
        [-148.0, -16.4],
      ],
      'tahiti-papeete'
    ),
    distanceNM: 780,
    currentVector: {
      uKts: -0.5,
      vKts: -0.1,
      label: 'South Equatorial Current through Tuamotu Archipelago',
    },
    intermediateFuelStops: ['Fakarava / Rotoava', 'Rangiroa / Tiputa'],
    constraints: {
      tidalGateRequired: true,
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'French Polynesia Tropical Cyclone Window',
          windows: [
            {
              startMmDd: '11-01',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'South Pacific cyclone season across the Tuamotus and Society Islands.',
            },
          ],
          authority: 'Météo-France Polynésie / SHOM',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['atoll-passes'],
    },
    monthly: SOUTH_PACIFIC_TRADES_MONTHLY,
    fees: [],
  },
  {
    id: 'tahiti-to-fiji',
    name: 'Tahiti → Port Denarau, Fiji (Bora Bora · Niue · Tonga · ±180° Dateline)',
    fromNodeId: 'tahiti-papeete',
    toNodeId: 'denarau-fiji',
    reversible: true,
    sector: 'central-south-pacific',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'tahiti-papeete',
      [
        [-151.75, -16.5], // Bora Bora / Leeward Societies
        [-161.0, -17.6], // Southern Cook Islands approach
        [-169.92, -19.05], // Niue
        [-174.0, -18.65], // Vava'u, Tonga
        [-179.0, -18.1], // East of ±180° Antimeridian
        [179.0, -18.0], // West of ±180° Dateline (Lau Group / Koro Sea approach)
      ],
      'denarau-fiji'
    ),
    distanceNM: 1920,
    currentVector: {
      uKts: -0.6,
      vKts: 0.0,
      label: 'South Equatorial Westbound Drift (+0.6 kts W)',
    },
    intermediateFuelStops: ['Bora Bora', 'Neiafu (Vava\'u, Tonga)', 'Savusavu (Fiji)'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'South Pacific & Fiji Tropical Cyclone Season',
          windows: [
            {
              startMmDd: '11-01',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'Official Fiji & Western South Pacific cyclone season; arrive before Nov 1.',
            },
          ],
          authority: 'Fiji Meteorological Service / MetService NZ',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['atoll-passes', 'hurricane-belt'],
    },
    monthly: SOUTH_PACIFIC_TRADES_MONTHLY,
    fees: [],
  },

  // ── 6 Eastern Mediterranean & Adriatic Corridors ─────────────────────────────
  {
    id: 'amalfi-to-sicily',
    name: 'Amalfi Coast → Syracuse, Sicily (Strait of Messina)',
    fromNodeId: 'amalfi-italy',
    toNodeId: 'syracuse-sicily',
    reversible: true,
    sector: 'eastern-mediterranean',
    style: 'med-island-hop',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'amalfi-italy',
      [
        [14.32, 39.65],
        [14.95, 38.72], // Aeolian Islands / Stromboli
        [15.63, 38.24], // Messina Strait north entrance
        [15.58, 37.9], // Messina Strait south exit
        [15.42, 37.4],
      ],
      'syracuse-sicily'
    ),
    distanceNM: 240,
    currentVector: {
      uKts: 0.0,
      vKts: -0.4,
      peakOpposingKts: 4.5,
      label: 'Messina Strait Alternating Tidal Stream (up to 4.5 kts)',
    },
    intermediateFuelStops: ['Tropea', 'Reggio Calabria / Riposto'],
    constraints: {
      tidalGateRequired: true,
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Tyrrhenian & Messina Winter Gale Shoulder',
          windows: [
            {
              startMmDd: '12-01',
              endMmDd: '03-15',
              severity: 'CAUTION',
              note: 'Steep winter wind-against-tide chop in the Strait of Messina.',
            },
          ],
          authority: 'Capitaneria di Porto / MeteoAM',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: EASTERN_MED_ADRIATIC_MONTHLY,
    fees: [],
  },
  {
    id: 'mallorca-to-sicily',
    name: 'Palma de Mallorca → Syracuse, Sicily (South Sardinia Direct)',
    fromNodeId: 'mallorca',
    toNodeId: 'syracuse-sicily',
    reversible: true,
    sector: 'mediterranean',
    style: 'med-island-hop',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'mallorca',
      [
        [5.8, 39.2],
        [8.8, 38.7], // South of Sardinia (Cagliari approach)
        [11.9, 37.95], // Egadi Islands / Sicily Channel
        [13.9, 37.0],
        [15.18, 36.62], // Capo Passero rounding
      ],
      'syracuse-sicily'
    ),
    distanceNM: 635,
    currentVector: {
      uKts: 0.4,
      vKts: -0.1,
      label: 'Algerian & Sicily Channel Eastbound Set (+0.4 kts E)',
    },
    intermediateFuelStops: ['Cagliari (Sardinia)', 'Trapani / Licata (Sicily)'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Western Med & Sicily Channel Winter Mistral Window',
          windows: [
            {
              startMmDd: '12-01',
              endMmDd: '03-15',
              severity: 'CAUTION',
              note: 'Frequent winter Mistral & NW gales sweeping across Sardinia into the Sicily Channel.',
            },
          ],
          authority: 'AEMET / MeteoAM Mediterranean Pilot',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: EASTERN_MED_ADRIATIC_MONTHLY,
    fees: [],
  },
  {
    id: 'syracuse-to-corfu',
    name: 'Syracuse, Sicily → Corfu, Greece (Ionian Crossing)',
    fromNodeId: 'syracuse-sicily',
    toNodeId: 'corfu-ionian',
    reversible: true,
    sector: 'eastern-mediterranean',
    style: 'med-island-hop',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'syracuse-sicily',
      [
        [16.9, 37.7],
        [18.5, 38.7],
        [19.45, 39.35],
      ],
      'corfu-ionian'
    ),
    distanceNM: 275,
    currentVector: {
      uKts: 0.2,
      vKts: 0.2,
      label: 'Ionian Northbound Gyre (+0.3 kts NE)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Ionian Winter & Autumn Medicane Shoulder',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '03-15',
              severity: 'CAUTION',
              note: 'Winter cyclonic depressions and steep SE Scirocco swells across the open Ionian.',
            },
          ],
          authority: 'HNMS (Hellenic National Meteorological Service)',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['commercial-shipping'],
    },
    monthly: EASTERN_MED_ADRIATIC_MONTHLY,
    fees: [],
  },
  {
    id: 'corfu-to-split',
    name: 'Corfu → Split, Croatia (Strait of Otranto & Dalmatian Coast)',
    fromNodeId: 'corfu-ionian',
    toNodeId: 'split-croatia',
    reversible: true,
    sector: 'eastern-mediterranean',
    style: 'med-island-hop',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'corfu-ionian',
      [
        [19.15, 40.15], // Strait of Otranto
        [17.9, 41.25], // Southern Adriatic basin
        [16.85, 42.35], // Off Cavtat / Mljet
        [16.1, 42.95], // Vis / Korcula outer channel
        [16.25, 43.35], // Splitska Vrata approach
      ],
      'split-croatia'
    ),
    distanceNM: 305,
    currentVector: {
      uKts: -0.2,
      vKts: 0.4,
      label: 'Eastern Adriatic Northbound Current (+0.4 kts NW)',
    },
    intermediateFuelStops: ['Dubrovnik (ACI Komolac)', 'Korcula / Hvar'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Adriatic Winter Bora & Jugo Gale Window',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '03-15',
              severity: 'CAUTION',
              note: 'Severe katabatic NE Bora blasts off the Dinaric Alps and opposing SE Jugo seas.',
            },
          ],
          authority: 'DHMZ Croatia / HHI Adriatic Pilot',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['meltemi-bora', 'commercial-shipping'],
    },
    monthly: EASTERN_MED_ADRIATIC_MONTHLY,
    fees: [
      {
        id: 'croatia-enautika-vignette',
        label: 'Croatia eNautika Navigation Safety Vignette & Sojourn Tax (15m yacht)',
        currency: 'EUR',
        amount: 215,
        unit: 'flat',
        quantity: 1,
        tariffVersion: 'Croatia MMPI eNautika 2026',
        notes: 'Annual navigation safety fee + monthly nautical tourism sojourn tax via eNautika portal.',
      },
    ],
  },
  {
    id: 'corfu-to-athens',
    name: 'Corfu → Athens (Peloponnese Rounding · Cape Maleas)',
    fromNodeId: 'corfu-ionian',
    toNodeId: 'athens-cyclades',
    reversible: true,
    sector: 'eastern-mediterranean',
    style: 'med-island-hop',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'corfu-ionian',
      [
        [20.42, 38.45], // Kefalonia / Lefkada outer channel
        [21.3, 37.18], // Pylos / SW Peloponnese
        [22.48, 36.34], // Cape Matapan (Tainaron)
        [23.22, 36.42], // Cape Maleas
        [23.58, 37.25], // Hydra / Saronic Gulf
      ],
      'athens-cyclades'
    ),
    distanceNM: 355,
    currentVector: {
      uKts: 0.2,
      vKts: -0.2,
      label: 'Aegean Outflow past Cape Maleas',
    },
    intermediateFuelStops: ['Lefkas Marina', 'Kalamata', 'Monemvasia / Poros'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Aegean Peak Meltemi & Cape Maleas Gale Advisory',
          windows: [
            {
              startMmDd: '07-15',
              endMmDd: '08-31',
              severity: 'CAUTION',
              note: 'Strong N/NE Meltemi gusts (25–35+ kts) accelerate around Cape Maleas and the Saronic approaches.',
            },
          ],
          authority: 'HNMS / Hellenic Coast Guard',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['meltemi-bora', 'commercial-shipping'],
    },
    monthly: EASTERN_MED_ADRIATIC_MONTHLY,
    fees: [
      {
        id: 'greece-etepai-monthly',
        label: 'Greece e-TEPAI Cruising Tax (Monthly, >12m yacht)',
        currency: 'EUR',
        amount: 120,
        unit: 'flat',
        quantity: 1,
        tariffVersion: 'Greece AADE e-TEPAI 2026 (€8/m)',
        notes: 'Mandatory monthly Hellenic recreational vessel cruising tax (~€8 per meter LOA for 15m yacht).',
      },
    ],
  },
  {
    id: 'syracuse-to-athens',
    name: 'Syracuse → Athens (Gulf of Patras & Corinth Canal Direct)',
    fromNodeId: 'syracuse-sicily',
    toNodeId: 'athens-cyclades',
    reversible: true,
    sector: 'eastern-mediterranean',
    style: 'med-island-hop',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'syracuse-sicily',
      [
        [17.8, 36.85], // Central Ionian Basin
        [20.55, 37.95], // Zakynthos / Kefalonia pass
        [21.15, 38.18], // Gulf of Patras entry
        [21.78, 38.32], // Rio–Antirrio Bridge (170 ft clearance)
        [22.96, 37.95], // Corinth Canal West (Poseidonia)
        [23.02, 37.91], // Corinth Canal East (Isthmia)
        [23.45, 37.82], // Saronic Gulf
      ],
      'athens-cyclades'
    ),
    distanceNM: 445,
    currentVector: {
      uKts: 0.2,
      vKts: 0.0,
      label: 'Ionian-to-Gulf of Corinth Eastbound Flow',
    },
    intermediateFuelStops: ['Messolonghi / Patras', 'Galaxidi', 'Corinth (Isthmia)'],
    constraints: {
      minControllingDepthFt: 26,
      maxFixedAirDraftFt: 170,
      limitingStructureName: 'Rio–Antirrio Bridge & Corinth Canal Bridges (170 ft)',
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Corinth Canal Maintenance & Aegean Meltemi Advisory',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '03-15',
              severity: 'CAUTION',
              note: 'Verify AEDIK Corinth Canal seasonal winter maintenance closures before committing to the Gulf of Corinth.',
            },
          ],
          authority: 'AEDIK Corinth Canal Authority / HNMS',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['meltemi-bora', 'commercial-shipping'],
    },
    monthly: EASTERN_MED_ADRIATIC_MONTHLY,
    fees: [
      {
        id: 'corinth-canal-transit-fee',
        label: 'Corinth Canal Pleasure Craft Transit Toll (15m yacht)',
        currency: 'EUR',
        amount: 290,
        unit: 'flat',
        quantity: 1,
        tariffVersion: 'AEDIK Corinth Canal 2026',
        notes: 'One-way daylight transit toll through the 3.4 NM Corinth Canal (confirm open status on VHF 11).',
      },
      {
        id: 'greece-etepai-syracuse-athens',
        label: 'Greece e-TEPAI Cruising Tax (Monthly, >12m yacht)',
        currency: 'EUR',
        amount: 120,
        unit: 'flat',
        quantity: 1,
        tariffVersion: 'Greece AADE e-TEPAI 2026 (€8/m)',
        notes: 'Mandatory monthly Hellenic recreational vessel cruising tax (~€8/m LOA).',
      },
    ],
  },

  // ── 7 Full Caribbean Corridors (BVI, Grenadines, Grenada, Curaçao & Loop) ────
  {
    id: 'st-martin-to-bvi',
    name: 'St. Martin → Tortola, BVI (Anegada Passage Reach)',
    fromNodeId: 'st-martin',
    toNodeId: 'tortola-bvi',
    reversible: true,
    sector: 'caribbean',
    style: 'reef-and-trade-reach',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'st-martin',
      [[-63.85, 18.25]],
      'tortola-bvi'
    ),
    distanceNM: 95,
    currentVector: {
      uKts: -0.5,
      vKts: 0.1,
      label: 'Caribbean Westbound Drift through Anegada Passage',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Northern Leeward Islands Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Atlantic hurricane corridor across St. Martin and the Virgin Islands.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt'],
    },
    monthly: SOUTHERN_CARIBBEAN_MONTHLY,
    fees: [],
  },
  {
    id: 'bvi-to-nassau',
    name: 'Tortola (BVI) → Nassau, Bahamas (Silver Bank & Turks Passage)',
    fromNodeId: 'tortola-bvi',
    toNodeId: 'nassau-bahamas',
    reversible: true,
    sector: 'caribbean',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'tortola-bvi',
      [
        [-65.8, 19.6], // North of Puerto Rico
        [-68.8, 20.6], // North of Silver Bank
        [-71.8, 21.8], // Turks & Caicos north pass
        [-74.6, 22.8], // Crooked Island Passage
        [-76.0, 23.85], // Exuma Sound outer approach
        [-76.75, 24.45], // South of Eleuthera
      ],
      'nassau-bahamas'
    ),
    distanceNM: 860,
    currentVector: {
      uKts: -0.4,
      vKts: 0.3,
      label: 'Antilles Current (+0.5 kts WNW)',
    },
    intermediateFuelStops: ['Providenciales (Turks & Caicos)', 'George Town (Exumas)'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Bahamas & Turks Hurricane Corridor',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak Atlantic hurricane track north of Hispaniola and across the Bahamas.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'shoaling'],
    },
    monthly: SOUTHERN_CARIBBEAN_MONTHLY,
    fees: [],
  },
  {
    id: 'st-lucia-to-grenadines',
    name: 'St. Lucia → Bequia, Grenadines (St. Vincent Passage)',
    fromNodeId: 'st-lucia',
    toNodeId: 'bequia-grenadines',
    reversible: true,
    sector: 'caribbean',
    style: 'reef-and-trade-reach',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'st-lucia',
      [
        [-61.08, 13.85], // Pitons / St. Lucia lee
        [-61.28, 13.4], // St. Vincent west coast lee
      ],
      'bequia-grenadines'
    ),
    distanceNM: 70,
    currentVector: {
      uKts: -0.6,
      vKts: 0.0,
      label: 'Windward Channel Westbound Set (0.6 kts W)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Windward Islands Hurricane Season',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak tropical cyclone risk across St. Lucia and St. Vincent.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'gap-winds'],
    },
    monthly: SOUTHERN_CARIBBEAN_MONTHLY,
    fees: [],
  },
  {
    id: 'grenadines-to-grenada',
    name: 'Bequia → Grenada (Tobago Cays · Carriacou · Kick \'em Jenny)',
    fromNodeId: 'bequia-grenadines',
    toNodeId: 'grenada',
    reversible: true,
    sector: 'caribbean',
    style: 'reef-and-trade-reach',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'bequia-grenadines',
      [
        [-61.48, 12.5], // Union Island / Carriacou west side
        [-61.82, 12.14], // West of Kick 'em Jenny exclusion zone
      ],
      'grenada'
    ),
    distanceNM: 70,
    currentVector: {
      uKts: -0.7,
      vKts: 0.0,
      label: 'Southern Windward Westbound Current (0.7 kts W)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Southern Windward Hurricane Shoulder',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'CAUTION',
              note: 'Grenada sits near the southern edge of the hurricane belt (~12°N); track low-latitude systems closely.',
            },
          ],
          authority: 'NOAA NHC / Grenada Met Service',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'shoaling'],
    },
    monthly: SOUTHERN_CARIBBEAN_MONTHLY,
    fees: [],
  },
  {
    id: 'grenada-to-curacao',
    name: 'Grenada → Curaçao (Below-Belt ABC Trade-Wind Run)',
    fromNodeId: 'grenada',
    toNodeId: 'curacao-abc',
    reversible: true,
    sector: 'caribbean',
    style: 'reef-and-trade-reach',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'grenada',
      [
        [-63.6, 12.15], // North of Los Testigos
        [-65.8, 12.25], // North of La Blanquilla / Los Roques
        [-67.6, 12.2], // Bonaire offshore pass
      ],
      'curacao-abc'
    ),
    distanceNM: 430,
    currentVector: {
      uKts: -0.8,
      vKts: 0.0,
      label: 'Caribbean Equatorial Westbound Current (+0.8 kts W)',
    },
    intermediateFuelStops: ['Bonaire (Kralendijk)'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Below-Belt Southern Caribbean Tropical Wave Window',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'CAUTION',
              note: 'Below primary hurricane belt (~12°N), but strong tropical waves can generate squalls and reverse west swells.',
            },
          ],
          authority: 'NOAA NHC / Meteorological Dept. Curaçao',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt'],
    },
    monthly: SOUTHERN_CARIBBEAN_MONTHLY,
    fees: [],
  },
  {
    id: 'curacao-to-panama',
    name: 'Curaçao → Panama & San Blas (Colombian Basin Downwind)',
    fromNodeId: 'curacao-abc',
    toNodeId: 'panama-san-blas',
    reversible: true,
    sector: 'caribbean',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'curacao-abc',
      [
        [-71.3, 12.55], // Well north of Punta Gallinas
        [-74.2, 11.75], // Offshore Cabo de la Vela / Santa Marta
        [-76.8, 10.65], // Offshore Cartagena / Gulf of Darien approach
      ],
      'panama-san-blas'
    ),
    distanceNM: 650,
    currentVector: {
      uKts: -0.7,
      vKts: -0.2,
      label: 'Caribbean Current & Colombia Basin Drift',
    },
    intermediateFuelStops: ['Santa Marta (Marina Santa Marta)', 'Cartagena (Club Náutico)'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Southwestern Caribbean Hurricane & Trade-Wind Gate',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'CAUTION',
              note: 'Active tropical wave corridor and late-season SW Caribbean cyclone development.',
            },
          ],
          authority: 'NOAA NHC / DIMAR Colombia',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['gap-winds', 'hurricane-belt'],
    },
    monthly: SOUTHERN_CARIBBEAN_MONTHLY,
    fees: [],
  },
  {
    id: 'curacao-to-grand-cayman',
    name: 'Curaçao → Grand Cayman (Central Caribbean Diagonal)',
    fromNodeId: 'curacao-abc',
    toNodeId: 'grand-cayman',
    reversible: true,
    sector: 'caribbean',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'curacao-abc',
      [
        [-71.8, 13.8],
        [-75.2, 15.8], // South of Pedro Bank / Jamaica
        [-78.5, 17.6],
      ],
      'grand-cayman'
    ),
    distanceNM: 860,
    currentVector: {
      uKts: -0.6,
      vKts: 0.3,
      label: 'Central Caribbean Current (+0.7 kts WNW)',
    },
    intermediateFuelStops: ['Port Antonio / Montego Bay (Jamaica)'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'tropical-cyclone',
          label: 'Central Caribbean Hurricane Corridor',
          windows: [
            {
              startMmDd: '08-01',
              endMmDd: '10-31',
              severity: 'BLOCKED',
              note: 'Peak hurricane track across Jamaica and the Cayman Islands.',
            },
          ],
          authority: 'NOAA National Hurricane Center',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['hurricane-belt', 'shoaling'],
    },
    monthly: SOUTHERN_CARIBBEAN_MONTHLY,
    fees: [],
  },

  // ── 6 High-Latitude North Atlantic Corridors (Maine → Newfoundland → Greenland)
  {
    id: 'nyc-to-maine',
    name: 'New York Harbor → Bar Harbor, Maine (Long Island Sound & Cape Cod Canal)',
    fromNodeId: 'new-york-harbor',
    toNodeId: 'bar-harbor-maine',
    reversible: true,
    sector: 'us-east-coast',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'new-york-harbor',
      [
        [-73.75, 40.82], // East River / Western Long Island Sound
        [-72.65, 41.15], // Central Long Island Sound
        [-71.4, 41.32], // Block Island Sound / Newport approach
        [-70.64, 41.73], // Cape Cod Canal West Entrance
        [-70.49, 41.78], // Cape Cod Canal East Entrance
        [-69.75, 42.9], // Gulf of Maine
        [-68.85, 43.8], // Penobscot Bay outer approach
      ],
      'bar-harbor-maine'
    ),
    distanceNM: 365,
    currentVector: {
      uKts: 0.1,
      vKts: 0.1,
      peakOpposingKts: 4.5,
      label: 'Hell Gate & Cape Cod Canal Tidal Gates (up to 4.5 kts)',
    },
    intermediateFuelStops: ['Newport, RI', 'Gloucester / Portland, ME', 'Rockland, ME'],
    constraints: {
      maxFixedAirDraftFt: 135,
      limitingStructureName: 'Cape Cod Canal Railroad & Highway Bridges (135 ft MHW)',
      tidalGateRequired: true,
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'New England & Gulf of Maine Winter Gale Window',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '04-15',
              severity: 'BLOCKED',
              note: 'Winter nor\'easters, freezing spray, and closed seasonal Downeast marinas.',
            },
          ],
          authority: 'USACE Cape Cod Canal / NOAA Coast Pilot 1',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['icebergs-fog', 'commercial-shipping'],
    },
    monthly: US_EAST_OFFSHORE_MONTHLY,
    fees: [],
  },
  {
    id: 'maine-to-halifax',
    name: 'Bar Harbor, Maine → Halifax, NS (Bay of Fundy Mouth & Cape Sable)',
    fromNodeId: 'bar-harbor-maine',
    toNodeId: 'halifax',
    reversible: true,
    sector: 'subarctic-north-atlantic',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'bar-harbor-maine',
      [
        [-67.2, 43.95], // Grand Manan Channel outer approach
        [-66.2, 43.4], // Off Yarmouth / Cape Sable
        [-64.8, 43.75], // Off Shelburne / South Shore NS
        [-63.95, 44.32], // Lunenburg / Chebucto Head approach
      ],
      'halifax'
    ),
    distanceNM: 235,
    currentVector: {
      uKts: -0.3,
      vKts: -0.2,
      peakOpposingKts: 2.5,
      label: 'Nova Scotia Coastal Current & Fundy Tidal Set',
    },
    intermediateFuelStops: ['Yarmouth, NS', 'Shelburne, NS', 'Lunenburg, NS'],
    constraints: {
      tidalGateRequired: true,
      seasonalGates: [
        {
          gateType: 'scheduled-closure',
          label: 'Scotian Shelf Winter Gale & Fog Window',
          windows: [
            {
              startMmDd: '11-01',
              endMmDd: '04-30',
              severity: 'BLOCKED',
              note: 'Severe winter North Atlantic lows across the Gulf of Maine and Cape Sable.',
            },
          ],
          authority: 'Environment Canada Marine / NOAA Coast Pilot 1',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['icebergs-fog', 'commercial-shipping'],
    },
    monthly: ST_LAWRENCE_GREAT_LAKES_MONTHLY,
    fees: [],
  },
  {
    id: 'halifax-to-st-johns',
    name: "Halifax → St. John's, Newfoundland (Scotian Shelf & Grand Banks)",
    fromNodeId: 'halifax',
    toNodeId: 'st-johns-newfoundland',
    reversible: true,
    sector: 'subarctic-north-atlantic',
    style: 'coastal-with-3day-hops',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'halifax',
      [
        [-61.4, 44.5],
        [-58.5, 45.2], // South of Cape Breton
        [-55.4, 46.05], // South of St. Pierre & Miquelon
        [-53.1, 46.52], // Cape Race rounding
        [-52.62, 47.08], // Avalon East Coast
      ],
      'st-johns-newfoundland'
    ),
    distanceNM: 515,
    currentVector: {
      uKts: -0.4,
      vKts: -0.3,
      label: 'Labrador Current Coastal Branch (-0.5 kts SW)',
    },
    intermediateFuelStops: ['Louisbourg, NS', 'Saint-Pierre (FR)', 'Trepassey / Ferryland, NL'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Grand Banks & Avalon Iceberg / Sea-Ice Gate',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '05-31',
              severity: 'BLOCKED',
              note: 'Winter gales, pack ice, and peak spring Iceberg Alley drift off Cape Race.',
            },
            {
              startMmDd: '06-01',
              endMmDd: '06-25',
              severity: 'CAUTION',
              note: 'Dense Grand Banks advection fog and stray bergs off eastern Avalon.',
            },
          ],
          authority: 'Canadian Ice Service / International Ice Patrol',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['icebergs-fog', 'sea-ice', 'commercial-shipping'],
    },
    monthly: SUBARCTIC_LABRADOR_GREENLAND_MONTHLY,
    fees: [],
  },
  {
    id: 'cabot-to-st-johns',
    name: "Cabot Strait → St. John's, Newfoundland (South Coast & Cape Race)",
    fromNodeId: 'cabot-strait',
    toNodeId: 'st-johns-newfoundland',
    reversible: true,
    sector: 'subarctic-north-atlantic',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'cabot-strait',
      [
        [-57.5, 46.9], // Burgeo / South Coast NL
        [-55.1, 46.5], // Burin Peninsula / St. Pierre
        [-53.15, 46.55], // Cape Race
        [-52.62, 47.08],
      ],
      'st-johns-newfoundland'
    ),
    distanceNM: 335,
    currentVector: {
      uKts: -0.3,
      vKts: -0.2,
      label: 'Avalon Labrador Current Branch',
    },
    intermediateFuelStops: ['Port aux Basques, NL', 'Saint-Pierre (FR)'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Cabot Strait & Cape Race Sea-Ice Gate',
          windows: [
            {
              startMmDd: '11-15',
              endMmDd: '05-31',
              severity: 'BLOCKED',
              note: 'Cabot Strait outflow pack ice and winter North Atlantic storms.',
            },
          ],
          authority: 'Canadian Ice Service / CCG',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['icebergs-fog', 'sea-ice'],
    },
    monthly: SUBARCTIC_LABRADOR_GREENLAND_MONTHLY,
    fees: [],
  },
  {
    id: 'st-johns-to-qaqortoq',
    name: "St. John's → Qaqortoq, Greenland (Labrador Sea Crossing)",
    fromNodeId: 'st-johns-newfoundland',
    toNodeId: 'qaqortoq-greenland',
    reversible: true,
    sector: 'subarctic-north-atlantic',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: buildWaypoints(
      'st-johns-newfoundland',
      [
        [-51.2, 51.0], // North of Funk Island / Iceberg Alley
        [-49.5, 54.8], // Central Labrador Sea
        [-47.8, 58.2], // West of Cape Farewell Storisen belt
        [-46.5, 60.1], // Julianehaab Bight outer lead
      ],
      'qaqortoq-greenland'
    ),
    distanceNM: 845,
    currentVector: {
      uKts: -0.2,
      vKts: 0.4,
      label: 'West Greenland Current (+0.5 kts NNW on eastern half)',
    },
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'Labrador Sea & Cape Farewell Storisen Ice Gate',
          windows: [
            {
              startMmDd: '10-01',
              endMmDd: '06-25',
              severity: 'BLOCKED',
              note: 'Labrador Sea winter gales, freezing spray, and unbroken Storisen pack ice off South Greenland.',
            },
          ],
          authority: 'Danish Meteorological Institute (DMI Ice Service) / CIS',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['icebergs-fog', 'sea-ice', 'storisen-pack-ice'],
    },
    monthly: SUBARCTIC_LABRADOR_GREENLAND_MONTHLY,
    fees: [],
  },
  {
    id: 'qaqortoq-to-nuuk',
    name: 'Qaqortoq → Nuuk, Greenland (West Greenland Inside & Offshore Leads)',
    fromNodeId: 'qaqortoq-greenland',
    toNodeId: 'nuuk-greenland',
    reversible: true,
    sector: 'subarctic-north-atlantic',
    style: 'coastal-with-3day-hops',
    waterType: 'coastal',
    waypoints: buildWaypoints(
      'qaqortoq-greenland',
      [
        [-47.6, 60.65], // Clearing Julianehaab Bight
        [-49.4, 61.55], // Off Arsuk / Paamiut approach
        [-50.8, 62.8], // Off Fiskenaesset
        [-51.95, 63.8], // Nuup Kangerlua outer islands
      ],
      'nuuk-greenland'
    ),
    distanceNM: 285,
    currentVector: {
      uKts: -0.2,
      vKts: 0.6,
      label: 'West Greenland Coastal Current (+0.6 kts NNW)',
    },
    intermediateFuelStops: ['Arsuk', 'Paamiut (Frederikshaab)'],
    constraints: {
      seasonalGates: [
        {
          gateType: 'sea-ice-icebergs',
          label: 'South & West Greenland Storisen Pack-Ice Gate',
          windows: [
            {
              startMmDd: '10-01',
              endMmDd: '06-30',
              severity: 'BLOCKED',
              note: 'Storisen multi-year pack ice rounds Cape Farewell into Julianehaab Bight through late June; transit Jul–Sep.',
            },
          ],
          authority: 'DMI Greenland Ice Charts / Joint Arctic Command',
          lastVerifiedYear: 2026,
        },
      ],
      hazardTags: ['icebergs-fog', 'sea-ice', 'storisen-pack-ice'],
    },
    monthly: SUBARCTIC_LABRADOR_GREENLAND_MONTHLY,
    fees: [],
  },
];

/** All 70 maritime corridor edges (11 Flagship Adapter + 59 Network corridors) */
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
