import {
  WHALE_MIGRATION_CORRIDORS,
  WHALE_SPECIES,
  WHALE_ZONES,
} from '@/data/whales';

export type MarineAdvisoryZoneKind = 'narw-slow-zone' | 'iberian-orca';
export type MarineAdvisoryActiveState = 'active' | 'shoulder' | 'inactive';

export interface NarwSlowZoneDefinition {
  id: string;
  name: string;
  shortName: string;
  region: string;
  zoneKind: 'narw-slow-zone';
  activeMonths: readonly number[];
  activeWindowLabel: string;
  speedLimitKts: number;
  minMandatoryLoaFt: number;
  minMandatoryLoaMeters: number;
  authority: string;
  applicabilityNote: string;
  guidance: string;
  playbookHref: string | null;
  whalesHref: string;
  polygon: readonly [number, number][];
}

export interface IberianOrcaZoneDefinition {
  id: string;
  name: string;
  shortName: string;
  region: string;
  zoneKind: 'iberian-orca';
  sourceWhaleZoneId?: string;
  peakMonths: readonly number[];
  shoulderMonths: readonly number[];
  activeWindowLabel: string;
  speedLimitKts: null;
  minMandatoryLoaFt: null;
  authority: string;
  applicabilityNote: string;
  guidance: string;
  vhfChannel: string;
  playbookHref: string;
  whalesHref: string;
  polygon: readonly [number, number][];
}

export type MarineAdvisoryZoneDefinition =
  | NarwSlowZoneDefinition
  | IberianOrcaZoneDefinition;

/**
 * Seasonal active-month mapping for the 4 canonical WHALE_MIGRATION_CORRIDORS
 * imported read-only from src/data/whales.ts (zero coordinate duplication).
 */
export const WHALE_CORRIDOR_ACTIVE_MONTHS: Readonly<
  Record<string, readonly number[]>
> = {
  'eastern-pacific-highway': [10, 11, 12, 1, 2],
  'western-atlantic-highway': [4, 5, 6],
  'mid-atlantic-highway': [5, 6, 7],
  'gibraltar-med-corridor': [6, 7, 8],
};

/**
 * Legal North Atlantic Right Whale (NARW) 10-kt Slow Zones across the US East Coast
 * (NOAA 50 CFR 224.105 Seasonal Management Areas) and Gulf of St. Lawrence / Cabot Strait
 * (Transport Canada Interim Order for vessels >= 13.0 m / 42.65 ft).
 */
export const NARW_SLOW_ZONES: readonly NarwSlowZoneDefinition[] = [
  {
    id: 'narw-southeast-calving-sma',
    name: 'Southeast U.S. Calving SMA (GA / NE FL)',
    shortName: 'SE U.S. Calving SMA',
    region: 'Georgia & Northeast Florida',
    zoneKind: 'narw-slow-zone',
    activeMonths: [11, 12, 1, 2, 3, 4],
    activeWindowLabel: 'Nov 15 – Apr 15',
    speedLimitKts: 10,
    minMandatoryLoaFt: 65,
    minMandatoryLoaMeters: 19.8,
    authority: 'NOAA Fisheries (50 CFR 224.105)',
    applicabilityNote:
      'NOAA recommends <= 10 kt and 500 yd separation for vessels < 65 ft transiting calving grounds.',
    guidance:
      'Maintain <= 10 kt speed over ground, post a dedicated bow watch during daylight, and keep at least 500 yards from any right whale sighting or mother-calf pair.',
    playbookHref: null,
    whalesHref: '/whales',
    polygon: [
      [-81.55, 29.75],
      [-78.95, 29.75],
      [-78.95, 31.95],
      [-81.55, 31.95],
      [-81.55, 29.75],
    ],
  },
  {
    id: 'narw-mid-atlantic-sma',
    name: 'Mid-Atlantic Coastal SMAs (Morehead City to Block Island)',
    shortName: 'Mid-Atlantic SMAs',
    region: 'Hatteras, Chesapeake, Delaware Bay & NY/NJ Bight',
    zoneKind: 'narw-slow-zone',
    activeMonths: [11, 12, 1, 2, 3, 4],
    activeWindowLabel: 'Nov 1 – Apr 30',
    speedLimitKts: 10,
    minMandatoryLoaFt: 65,
    minMandatoryLoaMeters: 19.8,
    authority: 'NOAA Fisheries (50 CFR 224.105)',
    applicabilityNote:
      'Voluntary <= 10 kt recommended across Hatteras, Chesapeake, Delaware Bay, NY/NJ Bight, and Block Island approaches.',
    guidance:
      'Check Whale Alert and USCG Broadcast Notice to Mariners for active Dynamic Management Areas (DMAs) before departing Norfolk, New York Harbor, or Narragansett Bay.',
    playbookHref: null,
    whalesHref: '/whales',
    polygon: [
      [-76.8, 34.4],
      [-74.3, 34.4],
      [-73.4, 38.2],
      [-70.95, 41.0],
      [-70.95, 41.55],
      [-74.15, 40.95],
      [-75.4, 38.8],
      [-76.8, 36.85],
      [-76.8, 34.4],
    ],
  },
  {
    id: 'narw-cape-cod-bay-sma',
    name: 'Cape Cod Bay & Off Race Point SMA',
    shortName: 'Cape Cod Bay SMA',
    region: 'Massachusetts & Cape Cod Approaches',
    zoneKind: 'narw-slow-zone',
    activeMonths: [1, 2, 3, 4, 5],
    activeWindowLabel: 'Jan 1 – May 15',
    speedLimitKts: 10,
    minMandatoryLoaFt: 65,
    minMandatoryLoaMeters: 19.8,
    authority: 'NOAA Fisheries (50 CFR 224.105)',
    applicabilityNote:
      'Massachusetts state seasonal speed restrictions (322 CMR 12.05) also apply to vessels < 65 ft in Cape Cod Bay during peak skim-feeding aggregations.',
    guidance:
      'Transit Cape Cod Bay east of the Cape Cod Canal at <= 10 kt and watch for surface-feeding whales near Race Point and Stellwagen Bank.',
    playbookHref: null,
    whalesHref: '/whales',
    polygon: [
      [-70.75, 41.65],
      [-69.55, 41.65],
      [-69.55, 42.45],
      [-70.75, 42.45],
      [-70.75, 41.65],
    ],
  },
  {
    id: 'narw-great-south-channel-sma',
    name: 'Great South Channel & Outer Gulf of Maine SMA',
    shortName: 'Great South Channel SMA',
    region: 'Nantucket Shoals to Gulf of Maine',
    zoneKind: 'narw-slow-zone',
    activeMonths: [4, 5, 6, 7],
    activeWindowLabel: 'Apr 1 – Jul 31',
    speedLimitKts: 10,
    minMandatoryLoaFt: 65,
    minMandatoryLoaMeters: 19.8,
    authority: 'NOAA Fisheries (50 CFR 224.105)',
    applicabilityNote:
      'Strongly recommended <= 10 kt for yachts < 65 ft transiting offshore toward Maine or Nova Scotia.',
    guidance:
      'Dense spring zooplankton blooms concentrate right whales across the Great South Channel and Georges Bank edge; throttle below 10 kt and report sightings on VHF 16.',
    playbookHref: null,
    whalesHref: '/whales',
    polygon: [
      [-69.85, 41.0],
      [-65.6, 41.0],
      [-65.6, 44.15],
      [-69.85, 44.15],
      [-69.85, 41.0],
    ],
  },
  {
    id: 'narw-gulf-st-lawrence-tc',
    name: 'Gulf of St. Lawrence & Cabot Strait Shipping Lanes',
    shortName: 'Gulf of St. Lawrence (TC)',
    region: 'Cabot Strait, Gaspe & Laurentian Channel',
    zoneKind: 'narw-slow-zone',
    activeMonths: [4, 5, 6, 7, 8, 9, 10, 11],
    activeWindowLabel: 'Apr 15 – Nov 15',
    speedLimitKts: 10,
    minMandatoryLoaFt: 42.65,
    minMandatoryLoaMeters: 13.0,
    authority: 'Transport Canada (Interim Order)',
    applicabilityNote:
      'Transport Canada Interim Order enforces static, dynamic, and seasonal Cabot Strait speed sectors for vessels >= 13.0 m (42.65 ft).',
    guidance:
      'Monitor NAVWARN and MCTS Escoumins / Sydney VHF broadcasts for active static, dynamic, and seasonal Cabot Strait speed restriction sectors; violations carry statutory fines.',
    playbookHref: null,
    whalesHref: '/whales',
    polygon: [
      [-67.2, 46.2],
      [-59.1, 46.2],
      [-59.1, 49.7],
      [-67.2, 49.7],
      [-67.2, 46.2],
    ],
  },
];

const GIBRALTAR_WHALE_ZONE = WHALE_ZONES.find(
  (zone) => zone.id === 'gibraltar-strait-deep'
);
const CADIZ_WHALE_ZONE = WHALE_ZONES.find(
  (zone) => zone.id === 'cape-st-vincent-cadiz'
);

function ensureCcwClosedRing(
  ring: readonly [number, number][]
): readonly [number, number][] {
  const pts: [number, number][] = ring.map(([lon, lat]) => [lon, lat]);
  if (pts.length < 3) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    pts.push([first[0], first[1]]);
  }
  let twiceArea = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    twiceArea += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
  }
  if (twiceArea < 0) {
    pts.reverse();
  }
  return pts;
}

function buildTarifaGibraltarRing(): readonly [number, number][] {
  const base = GIBRALTAR_WHALE_ZONE?.polygon;
  if (!base || base.length < 4) {
    return [
      [-6.15, 35.8],
      [-5.2, 35.8],
      [-5.2, 36.25],
      [-6.15, 36.25],
      [-6.15, 35.8],
    ];
  }
  const lons = base.map(([lon]) => lon);
  const lats = base.map(([, lat]) => lat);
  const west = Math.min(...lons, -6.15);
  const east = Math.max(...lons, -5.2);
  const south = Math.min(...lats, 35.8);
  const north = Math.max(...lats, 36.25);
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];
}

function buildCadizTrafalgarRing(): readonly [number, number][] {
  const base = CADIZ_WHALE_ZONE?.polygon;
  if (!base || base.length < 4) {
    return [
      [-8.8, 36.1],
      [-6.15, 35.8],
      [-6.15, 36.5],
      [-8.8, 36.9],
      [-8.8, 36.1],
    ];
  }
  // Reuse WHALE_ZONES cape-st-vincent-cadiz vertices while extending the east edge
  // to -6.15 so there is zero gap between Cape Trafalgar and Tarifa Strait.
  const adjusted: [number, number][] = base.map(([lon, lat]) => [
    lon > -6.5 ? -6.15 : lon,
    lat,
  ]);
  return ensureCcwClosedRing(adjusted);
}

/**
 * Strait of Gibraltar & Iberian Peninsula Orca Interaction Advisory Zones
 * grounded in GTOA (Grupo de Trabajo Orca Atlantica) seasonal distributions
 * and linked directly to WHALE_ZONES and /playbook?tab=iberian-orca.
 */
export const IBERIAN_ORCA_ZONES: readonly IberianOrcaZoneDefinition[] = [
  {
    id: 'orca-strait-gibraltar-tarifa',
    name: 'Strait of Gibraltar, Tarifa & Barbate Orca Advisory',
    shortName: 'Gibraltar / Tarifa Orca Zone',
    region: 'Strait of Gibraltar & Barbate Almadraba',
    zoneKind: 'iberian-orca',
    sourceWhaleZoneId: 'gibraltar-strait-deep',
    peakMonths: [4, 5, 6, 7, 8],
    shoulderMonths: [3, 9, 10, 11],
    activeWindowLabel: 'Peak Apr–Aug · Shoulder Mar, Sep–Nov',
    speedLimitKts: null,
    minMandatoryLoaFt: null,
    authority: 'GTOA (GT Orca Atlantica) & Tarifa Traffic',
    applicabilityNote:
      'High-priority sailing yacht advisory for spade-rudder vessels transiting Gibraltar, Tarifa, and Barbate.',
    guidance:
      'GTOA <20 m depth contour protocol: hug coastal depths inside 20 m where safe. If approached, disengage autopilot, free the helm, drop sails, silence depth sounder, and notify Tarifa Traffic on VHF 10/16.',
    vhfChannel: 'VHF 10 / 16 (Tarifa Traffic)',
    playbookHref: '/playbook?tab=iberian-orca',
    whalesHref: '/whales',
    polygon: buildTarifaGibraltarRing(),
  },
  {
    id: 'orca-gulf-of-cadiz-trafalgar',
    name: 'Gulf of Cadiz & Cape Trafalgar Shelf Advisory',
    shortName: 'Gulf of Cadiz Orca Zone',
    region: 'Cape Trafalgar to Algarve Shelf',
    zoneKind: 'iberian-orca',
    sourceWhaleZoneId: 'cape-st-vincent-cadiz',
    peakMonths: [4, 5, 6, 7, 8, 9],
    shoulderMonths: [3, 10],
    activeWindowLabel: 'Peak Apr–Sep · Shoulder Mar, Oct',
    speedLimitKts: null,
    minMandatoryLoaFt: null,
    authority: 'GTOA (GT Orca Atlantica) & Salvamento Maritimo',
    applicabilityNote:
      'Active Gladis subpopulation foraging zone along bluefin tuna migration shelf between Cadiz and Cape St. Vincent.',
    guidance:
      'Check daily GTOA sighting plots before departure. Prefer daylight coastal legs inside the 20 m contour where sea state permits and keep emergency tiller ready.',
    vhfChannel: 'VHF 16 (Tarifa / Cadiz Rescue)',
    playbookHref: '/playbook?tab=iberian-orca',
    whalesHref: '/whales',
    polygon: buildCadizTrafalgarRing(),
  },
  {
    id: 'orca-cape-st-vincent-portugal',
    name: 'Cape St. Vincent to Lisbon Shelf Advisory',
    shortName: 'SW Portugal Orca Zone',
    region: 'Sagres, Sines & Lisbon Coast',
    zoneKind: 'iberian-orca',
    peakMonths: [5, 6, 7, 8, 9, 10],
    shoulderMonths: [4, 11],
    activeWindowLabel: 'Peak May–Oct · Shoulder Apr, Nov',
    speedLimitKts: null,
    minMandatoryLoaFt: null,
    authority: 'GTOA & MRCC Lisboa',
    applicabilityNote:
      'Seasonal northward shift of Iberian orca pods along the Portuguese continental shelf between Cape St. Vincent and Cascais.',
    guidance:
      'Follow GTOA <20 m nearshore routing when Atlantic swell allows safe pilotage; avoid crossing deep tuna canyons at night without fresh interaction reports.',
    vhfChannel: 'VHF 16 (MRCC Lisboa)',
    playbookHref: '/playbook?tab=iberian-orca',
    whalesHref: '/whales',
    polygon: [
      [-9.65, 36.8],
      [-8.65, 36.8],
      [-8.65, 38.8],
      [-9.65, 38.8],
      [-9.65, 36.8],
    ],
  },
  {
    id: 'orca-galicia-finisterre',
    name: 'Galician Coast & Cape Finisterre Advisory',
    shortName: 'Galicia / Finisterre Orca Zone',
    region: 'Vigo, Rias Baixas & Finisterre',
    zoneKind: 'iberian-orca',
    peakMonths: [7, 8, 9, 10],
    shoulderMonths: [6, 11],
    activeWindowLabel: 'Peak Jul–Oct · Shoulder Jun, Nov',
    speedLimitKts: null,
    minMandatoryLoaFt: null,
    authority: 'GTOA & Finisterre Traffic',
    applicabilityNote:
      'Late-summer and autumn northward extension of Iberian orca interactions off Finisterre and the Galician Rias.',
    guidance:
      'Check Finisterre Traffic VHF broadcasts and GTOA risk maps before rounding Cape Finisterre; route inside coastal contours where chart depth and weather permit.',
    vhfChannel: 'VHF 11 / 16 (Finisterre Traffic)',
    playbookHref: '/playbook?tab=iberian-orca',
    whalesHref: '/whales',
    polygon: [
      [-9.8, 41.8],
      [-8.7, 41.8],
      [-8.7, 43.6],
      [-9.8, 43.6],
      [-9.8, 41.8],
    ],
  },
];

export const ALL_MARINE_ADVISORY_ZONES: readonly MarineAdvisoryZoneDefinition[] =
  [...NARW_SLOW_ZONES, ...IBERIAN_ORCA_ZONES];

export { WHALE_MIGRATION_CORRIDORS, WHALE_SPECIES, WHALE_ZONES };
