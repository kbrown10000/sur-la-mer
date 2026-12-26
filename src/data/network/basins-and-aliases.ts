import type { BasinRecord } from '@/types/routing';

/**
 * Canonical multi-jurisdiction hydrographic basin registry.
 * Immutable canonical IDs ('lake-ontario', 'gulf-of-mexico', etc.) insulate
 * routes, database foreign keys, and saved URLs from shifting executive orders
 * or cross-border hydrographic naming splits (NOAA vs. Canadian CHS).
 */
export const BASIN_REGISTRY: BasinRecord[] = [
  {
    id: 'east-pacific',
    canonicalName: 'Eastern Pacific Ocean',
    waterType: 'ocean',
    aliases: [
      {
        label: 'Eastern Pacific Ocean',
        jurisdiction: 'international',
        authorityNote: 'IHO / NOAA / Mexican Hydrographic charts',
      },
      {
        label: 'East Pacific',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Pacific Coast',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'panama-canal',
    canonicalName: 'Panama Canal & Approaches',
    waterType: 'inland-canal',
    aliases: [
      {
        label: 'Panama Canal',
        jurisdiction: 'international',
        authorityNote: 'Autoridad del Canal de Panamá (ACP)',
      },
      {
        label: 'Gatun Lake',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'caribbean',
    canonicalName: 'Caribbean Sea',
    waterType: 'ocean',
    aliases: [
      {
        label: 'Caribbean Sea',
        jurisdiction: 'international',
      },
      {
        label: 'Caribbean',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Lesser Antilles',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'gulf-of-mexico',
    canonicalName: 'Gulf of Mexico',
    waterType: 'ocean',
    aliases: [
      {
        label: 'Gulf of Mexico',
        jurisdiction: 'international',
        authorityNote:
          'IHO, Mexican, Canadian, and international hydrographic authorities retain "Gulf of Mexico".',
      },
      {
        label: 'Gulf of America',
        jurisdiction: 'us-federal',
        authorityNote:
          'US Jan 2025 Executive Order / NOAA / USCG / GNIS federal naming.',
      },
    ],
  },
  {
    id: 'us-east-coast',
    canonicalName: 'U.S. East Coast & Western Atlantic',
    waterType: 'coastal',
    aliases: [
      {
        label: 'U.S. East Coast',
        jurisdiction: 'international',
      },
      {
        label: 'Atlantic Seaboard',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Florida Straits',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'north-atlantic',
    canonicalName: 'North Atlantic Ocean',
    waterType: 'ocean',
    aliases: [
      {
        label: 'North Atlantic Ocean',
        jurisdiction: 'international',
      },
      {
        label: 'North Atlantic',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Atlantic Ocean',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'st-lawrence-seaway',
    canonicalName: 'St. Lawrence River & Seaway',
    waterType: 'inland-canal',
    aliases: [
      {
        label: 'St. Lawrence Seaway',
        jurisdiction: 'international',
        authorityNote:
          'St. Lawrence Seaway Management Corporation (SLSMC) & Great Lakes St. Lawrence Seaway Development Corporation (GLS)',
      },
      {
        label: 'St. Lawrence River',
        jurisdiction: 'canadian-chs',
        authorityNote: 'CHS Sailing Directions ATL 111 / ATL 112 & CEN 301',
      },
      {
        label: 'Gulf of St. Lawrence',
        jurisdiction: 'canadian-chs',
      },
      {
        label: 'Fleuve Saint-Laurent',
        jurisdiction: 'canadian-chs',
      },
    ],
  },
  {
    id: 'erie-oswego-canal',
    canonicalName: 'Hudson River & Erie–Oswego Canal System',
    waterType: 'inland-canal',
    aliases: [
      {
        label: 'Erie–Oswego Canal',
        jurisdiction: 'us-federal',
        authorityNote: 'New York State Canal Corporation / NOAA Coast Pilot 2 & 6',
      },
      {
        label: 'Erie Canal',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Oswego Canal',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Hudson River',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'lake-ontario',
    canonicalName: 'Lake Ontario',
    waterType: 'freshwater-lake',
    aliases: [
      {
        label: 'Lake Ontario',
        jurisdiction: 'international',
        authorityNote:
          'Canadian Hydrographic Service (CHS CEN 301 / Chart #2085), SLSMC, CBSA, and international charts retain "Lake Ontario".',
      },
      {
        label: 'Lake Ontario',
        jurisdiction: 'canadian-chs',
        authorityNote:
          'CHS CEN 301 / Chart #2085, SLSMC, and CBSA official hydrographic name.',
      },
      {
        label: 'Lake America',
        jurisdiction: 'us-federal',
        authorityNote:
          'US EO 14422 / NOAA Coast Pilot 6 (Aug 27, 2026); active Dec 2026 NY federal litigation (Monroe County & City of Rochester).',
      },
    ],
  },
  {
    id: 'upper-great-lakes',
    canonicalName: 'Upper Great Lakes (Erie, Huron & Michigan)',
    waterType: 'freshwater-lake',
    aliases: [
      {
        label: 'Upper Great Lakes',
        jurisdiction: 'international',
      },
      {
        label: 'Great Lakes',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Lake Erie',
        jurisdiction: 'international',
      },
      {
        label: 'Lake Michigan',
        jurisdiction: 'international',
      },
    ],
  },
  {
    id: 'mediterranean',
    canonicalName: 'Mediterranean Sea',
    waterType: 'ocean',
    aliases: [
      {
        label: 'Mediterranean Sea',
        jurisdiction: 'international',
      },
      {
        label: 'Western Mediterranean',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Tyrrhenian Sea',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'central-pacific',
    canonicalName: 'Central Pacific Ocean',
    waterType: 'ocean',
    aliases: [
      {
        label: 'Central Pacific Ocean',
        jurisdiction: 'international',
        authorityNote: 'IHO / NOAA Pacific Ocean Sailing Directions',
      },
      {
        label: 'Central Pacific',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Hawaii',
        jurisdiction: 'us-federal',
        authorityNote: 'NOAA Coast Pilot 10 — Hawaiian Islands',
      },
      {
        label: 'Hawaiian Islands',
        jurisdiction: 'international',
      },
      {
        label: 'Oahu',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'south-pacific',
    canonicalName: 'South Pacific Ocean',
    waterType: 'ocean',
    aliases: [
      {
        label: 'South Pacific Ocean',
        jurisdiction: 'international',
        authorityNote: 'IHO / SHOM French Polynesia & Fiji Hydrographic Office',
      },
      {
        label: 'South Pacific',
        jurisdiction: 'colloquial',
      },
      {
        label: 'French Polynesia',
        jurisdiction: 'international',
      },
      {
        label: 'Polynesia',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Pacific Puddle Jump',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'eastern-mediterranean',
    canonicalName: 'Eastern Mediterranean (Ionian & Aegean Seas)',
    waterType: 'ocean',
    aliases: [
      {
        label: 'Eastern Mediterranean',
        jurisdiction: 'international',
      },
      {
        label: 'Eastern Med',
        jurisdiction: 'colloquial',
      },
      {
        label: 'Greece',
        jurisdiction: 'international',
      },
      {
        label: 'Aegean Sea',
        jurisdiction: 'international',
      },
      {
        label: 'Ionian Sea',
        jurisdiction: 'international',
      },
      {
        label: 'Cyclades',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'adriatic',
    canonicalName: 'Adriatic Sea',
    waterType: 'coastal',
    aliases: [
      {
        label: 'Adriatic Sea',
        jurisdiction: 'international',
        authorityNote: 'Hydrographic Institute of the Republic of Croatia (HHI)',
      },
      {
        label: 'Croatia',
        jurisdiction: 'international',
      },
      {
        label: 'Dalmatian Coast',
        jurisdiction: 'colloquial',
      },
    ],
  },
  {
    id: 'subarctic-atlantic',
    canonicalName: 'Subarctic North Atlantic (Labrador Sea & Davis Strait)',
    waterType: 'ocean',
    aliases: [
      {
        label: 'Subarctic North Atlantic',
        jurisdiction: 'international',
        authorityNote: 'Danish Geodata Agency (GST) / CHS Sailing Directions ATL 120',
      },
      {
        label: 'Greenland',
        jurisdiction: 'international',
      },
      {
        label: 'Labrador Sea',
        jurisdiction: 'international',
      },
      {
        label: 'Davis Strait',
        jurisdiction: 'international',
      },
    ],
  },
];

export const BASIN_BY_ID: ReadonlyMap<string, BasinRecord> = new Map(
  BASIN_REGISTRY.map((basin) => [basin.id, basin])
);

export function getBasinById(id: string): BasinRecord | undefined {
  if (typeof id !== 'string' || id.length === 0) {
    return undefined;
  }
  return BASIN_BY_ID.get(id);
}
