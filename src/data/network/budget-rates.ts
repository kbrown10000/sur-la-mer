export const BUDGET_TARIFF_YEAR = 2026 as const;

export const BUDGET_RATE_DISCLAIMER =
  '2026 planning baseline combining published official canal/vignette tariffs (ACP Form 4352 Rev. May 26, 2026, SLSMC/GLS, NYS Canals, eNautika, e-TEPAI, Bahamas Click2Clear, CBP DTOPS) with estimated regional marine fuel, transient slip, boatyard, and galley rates. Verify live fuel dock prices, marina tariffs, FX rates, and customs/bond rules before departure.';

export const DEFAULT_DIESEL_USD_PER_LITER = 1.45;

/**
 * 2026 reference marine diesel rates in USD per liter by network basinId.
 */
export const REGIONAL_DIESEL_USD_PER_LITER: Readonly<Record<string, number>> = {
  'east-pacific': 1.38,
  'panama-canal': 1.18,
  'gulf-of-mexico': 1.22,
  'us-east-coast': 1.35,
  'erie-oswego-canal': 1.42,
  'lake-ontario': 1.48,
  'st-lawrence-seaway': 1.52,
  'upper-great-lakes': 1.44,
  caribbean: 1.46,
  'north-atlantic': 1.68,
  mediterranean: 1.78,
  'eastern-mediterranean': 1.82,
  adriatic: 1.8,
  'central-pacific': 1.55,
  'south-pacific': 1.65,
  'subarctic-atlantic': 1.72,
};

/**
 * Node-specific marine diesel overrides (e.g., Gibraltar duty-free bunker).
 */
export const NODE_DIESEL_USD_PER_LITER_OVERRIDE: Readonly<Record<string, number>> = {
  gibraltar: 1.35,
  'panama-san-blas': 1.18,
  'st-martin': 1.34,
};

export function getRegionalDieselRateUsdPerLiter(
  basinId?: string | null,
  nodeId?: string | null
): number {
  if (nodeId && Object.hasOwn(NODE_DIESEL_USD_PER_LITER_OVERRIDE, nodeId)) {
    return NODE_DIESEL_USD_PER_LITER_OVERRIDE[nodeId];
  }
  if (basinId && Object.hasOwn(REGIONAL_DIESEL_USD_PER_LITER, basinId)) {
    return REGIONAL_DIESEL_USD_PER_LITER[basinId];
  }
  return DEFAULT_DIESEL_USD_PER_LITER;
}

export const DEFAULT_MARINA_SLIP_USD_PER_FT_NIGHT = 3.1;

/**
 * 2026 estimated transient marina slip rates in USD per foot LOA per night by basinId.
 */
export const REGIONAL_MARINA_SLIP_USD_PER_FT_NIGHT: Readonly<Record<string, number>> = {
  'east-pacific': 2.6,
  'panama-canal': 2.45,
  'gulf-of-mexico': 3.5,
  'us-east-coast': 3.85,
  'erie-oswego-canal': 1.85,
  'lake-ontario': 2.35,
  'st-lawrence-seaway': 2.25,
  'upper-great-lakes': 2.4,
  caribbean: 2.75,
  'north-atlantic': 2.95,
  mediterranean: 4.6,
  'eastern-mediterranean': 3.6,
  adriatic: 4.2,
  'central-pacific': 2.9,
  'south-pacific': 2.3,
  'subarctic-atlantic': 2.2,
};

export function getRegionalMarinaSlipRatePerFt(basinId?: string | null): number {
  if (basinId && Object.hasOwn(REGIONAL_MARINA_SLIP_USD_PER_FT_NIGHT, basinId)) {
    return REGIONAL_MARINA_SLIP_USD_PER_FT_NIGHT[basinId];
  }
  return DEFAULT_MARINA_SLIP_USD_PER_FT_NIGHT;
}

export const DEFAULT_LAYOVER_MONTHLY_USD_PER_FT = 38;

/**
 * 2026 estimated multi-month seasonal layover berth / hardstand storage rates (USD per ft LOA per month).
 */
export const LAYOVER_MONTHLY_USD_PER_FT: Readonly<Record<string, number>> = {
  'east-pacific': 38,
  'panama-canal': 34,
  'gulf-of-mexico': 46,
  'us-east-coast': 44,
  'erie-oswego-canal': 30,
  'lake-ontario': 34,
  'st-lawrence-seaway': 34,
  'upper-great-lakes': 34,
  caribbean: 36,
  'north-atlantic': 36,
  mediterranean: 48,
  'eastern-mediterranean': 38,
  adriatic: 42,
  'central-pacific': 42,
  'south-pacific': 32,
  'subarctic-atlantic': 34,
};

export function getLayoverMonthlyRatePerFt(basinId?: string | null): number {
  if (basinId && Object.hasOwn(LAYOVER_MONTHLY_USD_PER_FT, basinId)) {
    return LAYOVER_MONTHLY_USD_PER_FT[basinId];
  }
  return DEFAULT_LAYOVER_MONTHLY_USD_PER_FT;
}

export const DEFAULT_PROVISIONING_MULTIPLIER = 1.0;

/**
 * Regional galley provisioning cost index relative to US mainland baseline (1.00).
 */
export const REGIONAL_PROVISIONING_MULTIPLIER: Readonly<Record<string, number>> = {
  'east-pacific': 1.0,
  'panama-canal': 0.95,
  'gulf-of-mexico': 1.0,
  'us-east-coast': 1.05,
  'erie-oswego-canal': 1.0,
  'lake-ontario': 1.02,
  'st-lawrence-seaway': 1.05,
  'upper-great-lakes': 1.0,
  caribbean: 1.18,
  'north-atlantic': 1.22,
  mediterranean: 1.1,
  'eastern-mediterranean': 1.05,
  adriatic: 1.08,
  'central-pacific': 1.2,
  'south-pacific': 1.3,
  'subarctic-atlantic': 1.25,
};

export function getRegionalProvisioningMultiplier(basinId?: string | null): number {
  if (basinId && Object.hasOwn(REGIONAL_PROVISIONING_MULTIPLIER, basinId)) {
    return REGIONAL_PROVISIONING_MULTIPLIER[basinId];
  }
  return DEFAULT_PROVISIONING_MULTIPLIER;
}

export interface MastHandlingRateEntry {
  id: string;
  corridorIds: readonly string[];
  craneRoundTripUsd: number;
  flatbedTruckingUsd: number;
  label: string;
  truckingLabel: string;
  notes: string;
  truckingNotes: string;
}

export const MAST_HANDLING_YARD_RATES: Readonly<{
  erieOswego: MastHandlingRateEntry;
  greatLoopMobile: MastHandlingRateEntry;
  generic: MastHandlingRateEntry;
}> = {
  erieOswego: {
    id: 'erie-oswego-mast',
    corridorIds: ['catskill-to-oswego-erie-oswego'],
    craneRoundTripUsd: 2200,
    flatbedTruckingUsd: 2400,
    label: 'Hudson / Oswego Mast Unstep & Restep (Crane & Deck Cradle)',
    truckingLabel: 'Catskill to Oswego Overland Flatbed Spar Trucking',
    notes:
      'Unstep 64\'6" in-mast furling spar at Catskill / Hop-O-Nose on the Hudson River and restep at Oswego Marina to clear 21 ft Erie-Oswego fixed bridges.',
    truckingNotes:
      'Overland flatbed spar haul from Catskill to Oswego avoids ~10.5 ft bow/stern deck overhang through 30 NYS Canal locks.',
  },
  greatLoopMobile: {
    id: 'great-loop-mast',
    corridorIds: ['mobile-to-chicago-great-loop'],
    craneRoundTripUsd: 2400,
    flatbedTruckingUsd: 3200,
    label: 'Mobile Bay / Chicago Mast Unstep & Restep (Great Loop Yard)',
    truckingLabel: 'Mobile Bay to Lake Michigan Overland Spar Trucking',
    notes:
      'Unstep spar at Dog River / Mobile Bay for the 19\'1" Lemont RR fixed bridge on the Illinois Waterway and restep on Lake Michigan.',
    truckingNotes:
      'Overland flatbed spar transport removes deck overhang hazards across 1,550 NM of inland river locks.',
  },
  generic: {
    id: 'inland-mast-handling',
    corridorIds: [],
    craneRoundTripUsd: 2200,
    flatbedTruckingUsd: 2400,
    label: 'Mast Unstep & Restep (Crane & Rigging Yard)',
    truckingLabel: 'Overland Flatbed Spar Trucking',
    notes:
      'Round-trip crane unstepping, deck cradle prep, and restepping required for fixed bridge air-draft clearance.',
    truckingNotes:
      'Dedicated overland flatbed spar haul avoiding deck overhang through inland locks.',
  },
};

export interface CruisingPermitCatalogEntry {
  id: string;
  customsZone: string;
  label: string;
  /**
   * Optional exact or prefix match against `VoyageRegulatoryLedger.feeItems[].feeId`.
   * When matched, this catalog entry is skipped so official corridor fees are never double-counted.
   */
  dedupeFeeIdPrefix?: string;
  /** Only trigger when entering this customs zone from another sovereign customs zone. */
  requireBorderEntry?: boolean;
  /** Minimum LOA in feet for this permit to apply (e.g., 30 ft for US CBP DTOPS). */
  minLoaFt?: number;
  /** Base flat vessel fee in USD (or EUR when currency is 'EUR'). */
  vesselBaseAmount: number;
  /** Optional lower flat amount when LOA <= smallVesselLoaCutoffFt. */
  smallVesselAmount?: number;
  smallVesselLoaCutoffFt?: number;
  /** Optional per-crew fee in USD (or EUR when currency is 'EUR'). */
  perCrewAmount?: number;
  currency: 'USD' | 'EUR';
  /** True for refundable crew repatriation bonds (e.g., French Polynesia caution). */
  isRefundableDeposit?: boolean;
  /** True if waived when options.waivePfRepatriationBond is enabled. */
  waivableByPfOption?: boolean;
  source: 'published-tariff' | 'estimated-rate';
  notes: string;
}

export const CRUISING_PERMIT_AND_BOND_CATALOG: readonly CruisingPermitCatalogEntry[] = [
  {
    id: 'permit-us-dtops',
    customsZone: 'US',
    label: 'U.S. CBP DTOPS Annual Private Vessel User-Fee Decal',
    requireBorderEntry: true,
    minLoaFt: 30,
    vesselBaseAmount: 36,
    currency: 'USD',
    source: 'published-tariff',
    notes:
      'Mandatory annual CBP DTOPS user-fee decal for private vessels >= 30 ft entering U.S. waters from foreign ports.',
  },
  {
    id: 'permit-mexico-tip-fmm',
    customsZone: 'MX',
    label: 'Mexico Banjercito TIP & Crew FMM Tourist Cards',
    vesselBaseAmount: 65,
    perCrewAmount: 42,
    currency: 'USD',
    source: 'published-tariff',
    notes:
      'Temporary Import Permit (TIP, 10-year hull permit) plus INM FMM immigration cards per crew member upon Pacific Mexico entry.',
  },
  {
    id: 'permit-costa-rica-zarpe',
    customsZone: 'CR',
    label: 'Costa Rica Cruising Permit & Coastal Zarpe Clearance',
    vesselBaseAmount: 85,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'Migracion & Capitania de Puerto arrival/departure clearance and coastal Zarpe issuance (Golfito / Quepos).',
  },
  {
    id: 'permit-cayman-clearance',
    customsZone: 'KY',
    label: 'Cayman Islands Port Entry & Customs Overtime Buffer',
    vesselBaseAmount: 75,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'George Town Port Security / CBC vessel clearance and weekend/after-hours customs fee allowance.',
  },
  {
    id: 'permit-bahamas-click2clear',
    customsZone: 'BS',
    label: 'Bahamas Customs Click2Clear Cruising & Fishing Permit',
    vesselBaseAmount: 300,
    smallVesselAmount: 150,
    smallVesselLoaCutoffFt: 35,
    currency: 'USD',
    source: 'published-tariff',
    notes:
      'Published Bahamas Customs Click2Clear cruising permit ($300 for yachts >35 ft; $150 for yachts <=35 ft), includes up to 3 crew/fishing.',
  },
  {
    id: 'permit-bermuda-arrival',
    customsZone: 'BM',
    label: 'Bermuda Yacht Arrival & Passenger Customs Fee (SailClear)',
    vesselBaseAmount: 45,
    perCrewAmount: 35,
    currency: 'USD',
    source: 'published-tariff',
    notes:
      'Bermuda HM Customs Ordnance Island arrival fee plus per-crew immigration clearance via 48h SailClear pre-filing.',
  },
  {
    id: 'permit-bvi-cruising-parks',
    customsZone: 'VG',
    label: 'BVI Cruising Permit & National Parks Trust Mooring Permit',
    vesselBaseAmount: 145,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'BVI HM Customs cruising permit plus National Parks Trust mooring permit for The Baths, Norman Island, and Anegada.',
  },
  {
    id: 'permit-st-lucia-clearance',
    customsZone: 'LC',
    label: 'Saint Lucia SailClear Customs & Marine Park Fee',
    vesselBaseAmount: 65,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'Rodney Bay Customs & Immigration clearance plus Pitons/Soufriere Marine Management Area mooring buffer.',
  },
  {
    id: 'permit-antigua-clearance',
    customsZone: 'AG',
    label: 'Antigua & Barbuda eSeaClear & National Park Fee',
    vesselBaseAmount: 70,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'Nelson\'s Dockyard / Falmouth Harbour clearance and Antigua National Parks marine conservation fee.',
  },
  {
    id: 'permit-st-martin-clearance',
    customsZone: 'MF',
    label: 'St. Martin / Sint Maarten Clearance & Lagoon Bridge Fees',
    vesselBaseAmount: 60,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'Marigot / Simpson Bay port clearance and Simpson Bay drawbridge transit dues.',
  },
  {
    id: 'permit-svg-clearance',
    customsZone: 'VC',
    label: 'St. Vincent & Grenadines Clearance & Tobago Cays Park Fee',
    vesselBaseAmount: 85,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'SailClear arrival in Bequia / Clifton plus Tobago Cays Marine Park conservation fee.',
  },
  {
    id: 'permit-grenada-clearance',
    customsZone: 'GD',
    label: 'Grenada Customs & Carriacou Clearance Fee',
    vesselBaseAmount: 65,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'SailClear entry/exit fees at St. George\'s, Prickly Bay, or Hillsborough (Carriacou).',
  },
  {
    id: 'permit-curacao-anchoring',
    customsZone: 'CW',
    label: 'Curacao Port Clearance & Spanish Water Anchoring Permit',
    vesselBaseAmount: 75,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'Fort Nassau Port Control entry clearance and Spanish Water anchoring permit.',
  },
  {
    id: 'bond-pf-repatriation',
    customsZone: 'PF',
    label: 'French Polynesia Crew Repatriation Bond (Caution)',
    vesselBaseAmount: 0,
    perCrewAmount: 1800,
    currency: 'USD',
    isRefundableDeposit: true,
    waivableByPfOption: true,
    source: 'published-tariff',
    notes:
      'Refundable repatriation bond (caution, ~$1,800/crew) required for non-EU crew without a French VLS-TS long-stay visa; refunded upon outbound clearance.',
  },
  {
    id: 'permit-pf-clearance',
    customsZone: 'PF',
    label: 'French Polynesia Douanes / Biosecurity Agent & Clearance',
    vesselBaseAmount: 160,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'Marquesas (Nuku Hiva) / Papeete Gendarmerie, Douanes, and bond-filing yacht agent administrative fee.',
  },
  {
    id: 'permit-fiji-frcs-biosecurity',
    customsZone: 'FJ',
    label: 'Fiji FRCS Customs, BAF Biosecurity & Outer-Island Cruising Permit',
    vesselBaseAmount: 240,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'FRCS Form C2-C 48h advance notice clearance, Biosecurity Authority of Fiji (BAF) boarding fee, and Lau/Yasawa cruising permit.',
  },
  {
    id: 'permit-greenland-arctic',
    customsZone: 'GL',
    label: 'Greenland Joint Arctic Command / Police Clearance & Harbor Dues',
    vesselBaseAmount: 180,
    currency: 'USD',
    source: 'estimated-rate',
    notes:
      'Arctic Command / GREENPOS voyage registration, Greenland Police clearance at Qaqortoq/Nuuk, and municipal harbor dues.',
  },
  {
    id: 'permit-greece-etepai',
    customsZone: 'GR',
    label: 'Greece e-TEPAI Cruising Tax (Monthly)',
    dedupeFeeIdPrefix: 'greece-etepai',
    vesselBaseAmount: 120,
    smallVesselAmount: 33,
    smallVesselLoaCutoffFt: 39.4,
    currency: 'EUR',
    source: 'published-tariff',
    notes:
      'Published Hellenic AADE e-TEPAI monthly cruising tax (EUR 120/mo for yachts >12m; EUR 33/mo for 10-12m) — deduplicated automatically when already billed on a Greek corridor leg.',
  },
  {
    id: 'permit-croatia-enautika',
    customsZone: 'HR',
    label: 'Croatia eNautika Navigation Safety Vignette & Sojourn Tax',
    dedupeFeeIdPrefix: 'croatia-enautika',
    vesselBaseAmount: 215,
    smallVesselAmount: 115,
    smallVesselLoaCutoffFt: 39.4,
    currency: 'EUR',
    source: 'published-tariff',
    notes:
      'Published Croatian eNautika navigation safety fee & nautical tourism sojourn tax — deduplicated automatically when already billed on an Adriatic corridor leg.',
  },
];
