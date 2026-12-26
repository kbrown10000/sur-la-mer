import { OCEAN_CURRENTS, STORM_ZONES } from '@/data/route-track';
import type { OceanCurrentRibbon, StormZoneDefinition } from '@/types/voyage';

/**
 * Geographic wind vector convention:
 * - +uEast = blowing toward the East (westerly wind)
 * - +vNorth = blowing toward the North (southerly wind)
 *
 * Consumers using screen-space Y-down coordinates (such as `voyage-math.ts:getWindVector`)
 * MUST explicitly negate `vNorth` (`v = -vNorth`).
 */
export interface BasinWindVector {
  uEast: number;
  vNorth: number;
}

/**
 * Normalizes a continuous multi-year month value (e.g. 10.8 .. 19.6) to [1, 13).
 */
function normalizeMonth(monthNum: number): number {
  if (!Number.isFinite(monthNum)) return 1;
  return ((((monthNum - 1) % 12) + 12) % 12) + 1;
}

/**
 * Unified multi-basin seasonal wind vector field returning geographic { uEast, vNorth }.
 * Covers:
 * - East Pacific / California / Baja / Central America gap winds
 * - Gulf of Mexico / Gulf of America (winter northers & warm-season ESE trades)
 * - Caribbean & Tropical Atlantic / Canary Trade-Wind Belt (14°–28°N)
 * - U.S. East Coast & Gulf Stream (Cape Hatteras winter gales & summer SW flow)
 * - North Atlantic westerlies & seasonal Azores High migration
 * - Grand Banks, Labrador & Gulf of St. Lawrence
 * - St. Lawrence River & Great Lakes
 * - Western Mediterranean (Mistral / Tramontana & seasonal westerlies)
 */
export function getBasinWindVector(
  lon: number,
  lat: number,
  monthNum: number
): BasinWindVector {
  const rawLon = Number.isFinite(lon) ? lon : 0;
  let safeLon =
    rawLon === 180
      ? 180
      : rawLon === -180
        ? -180
        : ((((rawLon + 180) % 360) + 360) % 360) - 180;
  if (Object.is(safeLon, -0)) safeLon = 0;
  const safeLat = Number.isFinite(lat) ? lat : 0;
  const m = normalizeMonth(monthNum);
  const summerFactor = Math.max(0, Math.sin(((m - 3) / 12) * Math.PI * 2)); // peaks Jun/Jul
  const seasonPulse = 1 + 0.1 * Math.sin((m / 12) * Math.PI * 2);

  // 1. Great Lakes (41°–50°N, -93°..-74°)
  if (safeLon >= -93 && safeLon < -74 && safeLat >= 41 && safeLat <= 50) {
    if (m >= 10 && m < 12) {
      // Autumn Great Lakes gales: strong W/WNW
      return { uEast: 0.64, vNorth: -0.22 };
    }
    if (m >= 12 || m <= 4) {
      // Winter freeze-up NW flow
      return { uEast: 0.56, vNorth: -0.28 };
    }
    // Prevailing SW/W summer lake breezes
    return { uEast: 0.42, vNorth: 0.24 };
  }

  // 2. St. Lawrence River & Estuary (44°–52°N, -74°..-64°)
  if (safeLon >= -74 && safeLon < -64 && safeLat >= 44 && safeLat <= 52) {
    if (m >= 10.5 || m <= 4.5) {
      // Autumn/winter WNW gales
      return { uEast: 0.62, vNorth: -0.24 };
    }
    // Summer prevailing SW channeling up the St. Lawrence valley
    return { uEast: 0.44, vNorth: 0.26 };
  }

  // 3. Grand Banks, Nova Scotia, Labrador & Gulf of St. Lawrence (43°–58°N, -66°..-44°)
  if (safeLon >= -66 && safeLon < -44 && safeLat >= 43 && safeLat <= 58) {
    if (m >= 10.5 || m <= 4.5) {
      // Extratropical winter/autumn North Atlantic gales (W/NW)
      return { uEast: 0.72, vNorth: -0.22 };
    }
    // Spring advection fog & summer W/SW flow
    return { uEast: 0.48, vNorth: 0.20 };
  }

  // 3b. Subarctic North Atlantic / Labrador Sea & Greenland (strictly after Grand Banks, BEFORE Azores High)
  if (
    (safeLat > 58 || (safeLat > 52 && safeLon >= -44)) &&
    safeLat <= 72 &&
    safeLon >= -66 &&
    safeLon <= -30
  ) {
    if (m >= 10.5 || m <= 4.5) {
      // Icelandic Low & coastal Greenland polar-easterly / NE gale regime
      return { uEast: -0.58, vNorth: -0.36 };
    }
    // Narrow summer coastal SW/S katabatic-moderated flow
    return { uEast: 0.36, vNorth: 0.24 };
  }

  // 3c. North Sea, Scotland, Norway & Baltic (lon >= -10 keeps Grand Banks & North Atlantic untouched)
  if (safeLat > 52 && safeLon >= -10 && safeLon <= 30) {
    if (m >= 10 || m <= 3.5) {
      // North Sea & Norwegian winter WSW/W gales
      return { uEast: 0.68, vNorth: 0.22 };
    }
    // Summer moderate W/SW North Sea & Baltic flow
    return { uEast: 0.44, vNorth: 0.16 };
  }

  // 3d. Patagonia & Southern Ocean High Latitudes (Roaring Forties / Furious Fifties WNW 22-32 kt)
  if (safeLat < -35 && safeLon >= -85 && safeLon <= -50) {
    const australWinter = m >= 5 && m <= 9 ? 1.12 : 0.96;
    return { uEast: 0.78 * australWinter, vNorth: -0.26 * australWinter };
  }

  // 4. Gulf of Mexico / Gulf of America (18°–31°N, -98°..-80.5°)
  if (safeLon >= -98 && safeLon <= -80.5 && safeLat >= 18 && safeLat <= 31) {
    if (m >= 11 || m <= 3) {
      // Winter northers (cold fronts pushing S/SW across Gulf)
      return { uEast: -0.34, vNorth: -0.52 };
    }
    // Spring/summer ESE/SE maritime trades
    return { uEast: -0.44 * seasonPulse, vNorth: 0.22 };
  }

  // 5. U.S. East Coast & Gulf Stream Corridor (25°–43°N, -81.5°..-65°)
  if (safeLon >= -81.5 && safeLon < -65 && safeLat >= 25 && safeLat < 43) {
    if (m >= 11 || m <= 4) {
      // Cape Hatteras winter gales & north-wall NW blasts
      return { uEast: 0.64, vNorth: -0.40 };
    }
    // Warm-season SSW/SW Bermuda High return flow
    return { uEast: 0.34, vNorth: 0.46 };
  }

  // 5b. South Pacific — Marquesas, Tahiti, Tonga, Fiji (STRICTLY BEFORE East Pacific & Western Med)
  if (safeLat < 5 && safeLat >= -35 && (safeLon <= -100 || safeLon >= 140)) {
    // Southern Hemisphere SE Trade Winds blowing NW (-uEast, +vNorth), strongest May–Oct
    const tradeScale = m >= 5 && m <= 10 ? 1.08 : 0.78;
    return { uEast: -0.56 * tradeScale, vNorth: 0.30 * tradeScale };
  }

  // 5c. Central Pacific — Hawaii & Mid-Pacific Trades (STRICTLY BEFORE East Pacific; preserves SB -119.7°W & Cabo)
  if (safeLat >= 5 && safeLat <= 35 && (safeLon <= -128 || safeLon >= 150)) {
    // Reliable ENE/NE Trade Winds blowing WSW (-uEast, -vNorth)
    const tradeScale = m >= 4 && m <= 10 ? 1.06 : 0.88;
    return { uEast: -0.58 * tradeScale, vNorth: -0.22 * tradeScale };
  }

  // 6. Eastern Pacific (California, Baja, Mexican Riviera, Central America)
  if (safeLon < -80 && safeLat > 4) {
    if (safeLat > 20) {
      // California & Baja NW trades blowing SE (+uEast, -vNorth)
      return { uEast: 0.42, vNorth: -0.66 };
    }
    if (safeLat > 11 && safeLon > -98 && safeLon < -83 && (m >= 11 || m <= 3)) {
      // Winter Tehuantepec & Papagayo offshore NE katabatic gap jets blowing SW
      return { uEast: -0.58, vNorth: -0.54 };
    }
    return { uEast: 0.34, vNorth: -0.34 };
  }

  // 7. Canary Trade-Wind Belt (14°–28°N, -30°..-10°)
  if (safeLon >= -30 && safeLon <= -10 && safeLat >= 14 && safeLat <= 28) {
    // Reliable NE trades blowing SW (-uEast, -vNorth), strongest Nov–Apr
    const tradeScale = m >= 11 || m <= 4 ? 1.08 : 0.92;
    return { uEast: -0.52 * tradeScale, vNorth: -0.30 * tradeScale };
  }

  // 8. Caribbean & Tropical Atlantic Trade-Wind Belt (below 27°–30°N, -88°..-15°)
  if (safeLon >= -88 && safeLon < -15 && safeLat < 27 + summerFactor * 3) {
    // ENE / E trade winds blowing WSW (-uEast, -vNorth)
    return {
      uEast: -0.62,
      vNorth: -(0.22 - summerFactor * 0.10),
    };
  }

  // 9. North Atlantic Westerlies & Seasonal Azores High Anticyclonic Swirl (25°–52°N, -76°..-8°)
  if (safeLon >= -76 && safeLon <= -8 && safeLat >= 25) {
    const highLon = -35 + summerFactor * 6;
    const highLat = 31 + summerFactor * 4.5;
    const dx = safeLon - highLon;
    const dy = safeLat - highLat;
    const dist = Math.hypot(dx, dy) + 3;
    // Clockwise anticyclonic swirl around Azores High in geographic (uEast, vNorth):
    // - North of high (dy > 0) -> eastward blow (+uEast)
    // - West of high (dx < 0)  -> northward blow (+vNorth)
    // - East of high (dx > 0)  -> southward blow (-vNorth)
    const zonalBias = safeLat >= 36 ? 0.14 : 0;
    const rawUEast = (dy / dist) * 0.78 + zonalBias;
    const rawVNorth = (-dx / dist) * 0.54;
    return {
      uEast: rawUEast === 0 ? 0 : rawUEast,
      vNorth: rawVNorth === 0 ? 0 : rawVNorth,
    };
  }

  // 9b. Eastern Mediterranean — Aegean Meltemi & Adriatic Bora (lon >= 15.5 protects Amalfi 14.6029°E)
  if (safeLat >= 34 && safeLat <= 46 && safeLon >= 15.5 && safeLon <= 30) {
    if (m >= 6 && m <= 9.5) {
      // Summer Aegean Meltemi: strong N/NNE blowing SSW (-uEast, -vNorth), peaking Jul–Aug
      return m >= 7 && m <= 8.8
        ? { uEast: -0.26, vNorth: -0.72 }
        : { uEast: -0.20, vNorth: -0.52 };
    }
    if (m >= 11 || m <= 3.5) {
      // Winter Adriatic Bora (NE katabatic gusts blowing SW) vs Aegean winter fronts
      return safeLat >= 40 && safeLon <= 20
        ? { uEast: -0.52, vNorth: -0.46 }
        : { uEast: 0.38, vNorth: -0.42 };
    }
    return { uEast: 0.18, vNorth: -0.32 };
  }

  // 10. Western Mediterranean (Mistral / Tramontana NW & Summer W-NW; guarded so +177°E never enters)
  if (safeLon > -8 && safeLon <= 36 && safeLat >= 30 && safeLat <= 46) {
    if (safeLat > 38) {
      // NW Mistral / Maestrale blowing SE (+uEast, -vNorth)
      return { uEast: 0.48 * seasonPulse, vNorth: -0.34 * seasonPulse };
    }
    return { uEast: 0.42 * seasonPulse, vNorth: -0.10 };
  }

  return { uEast: 0.34, vNorth: -0.12 };
}

/**
 * Unified seasonal hazard heat index in [0, 1] across all modeled maritime basins.
 * Covers tropical cyclones, winter extratropical gales, Gulf of St. Lawrence sea ice,
 * Grand Banks icebergs/fog, Seaway lock closures, and Great Lakes autumn gales.
 *
 * Preserves exact baseline tropical-cyclone curves for 'east_pacific' and 'atlantic'.
 */
export function getBasinHazardHeat(monthNum: number, basin: string): number {
  const m = normalizeMonth(monthNum);

  switch (basin) {
    case 'east_pacific':
      // Eastern Pacific hurricane season: May 15 – Nov 30, peak Aug–Sep
      if (m >= 6 && m <= 10.5) {
        return Math.max(0, Math.min(1, Math.sin(((m - 5) / 6) * Math.PI)));
      }
      return 0.08;

    case 'atlantic':
    case 'caribbean':
      // Atlantic & Caribbean hurricane season: Jun 1 – Nov 30, peak Aug–Oct
      if (m >= 6.5 && m <= 11) {
        return Math.max(0, Math.min(1, Math.sin(((m - 6) / 5.5) * Math.PI)));
      }
      return 0.06;

    case 'gulf_of_mexico':
      // Gulf of Mexico / America: hurricane peak Aug–Oct, winter northers Dec–Feb
      if (m >= 6.5 && m <= 11) {
        return Math.max(0, Math.min(1, Math.sin(((m - 6) / 5.5) * Math.PI) * 0.98));
      }
      if (m >= 12 || m <= 2.5) {
        return 0.28;
      }
      return 0.08;

    case 'us_east_coast':
      // Cape Hatteras & Gulf Stream north wall: winter gales (Nov–Mar) & tropical cyclones (Aug–Oct)
      if (m >= 8 && m <= 10.5) {
        return Math.max(0, Math.min(1, 0.72 * Math.sin(((m - 7) / 4.5) * Math.PI) + 0.15));
      }
      if (m >= 11.5 || m <= 3.5) {
        return 0.78;
      }
      if (m >= 4.5 && m <= 6.5) {
        return 0.12;
      }
      return 0.25;

    case 'st_lawrence_estuary':
    case 'north_atlantic':
      // Grand Banks / Cabot Strait / Gulf of St. Lawrence: sea ice Dec–May, icebergs/fog Apr–Jun
      if (m >= 12 || m <= 4.5) {
        return 0.92;
      }
      if (m > 4.5 && m <= 6.2) {
        return 0.58;
      }
      if (m >= 6.5 && m <= 9.5) {
        return 0.10;
      }
      return 0.52;

    case 'st_lawrence_seaway':
      // MLO Seaway locks: closed Oct 19–May 7 & May 11–14 gap, frozen Dec–Apr
      if (m >= 11 || m <= 4.8) {
        return 0.95;
      }
      if (m > 4.8 && m < 5.5) {
        return 0.55;
      }
      if (m >= 5.5 && m <= 9.5) {
        return 0.08;
      }
      return 0.45;

    case 'great_lakes':
      // Great Lakes: winter freeze Dec–Apr, autumn gales Oct–Nov, prime Jun–Sep
      if (m >= 12 || m <= 4.5) {
        return 0.88;
      }
      if (m >= 10 && m < 12) {
        return 0.68;
      }
      if (m >= 6 && m <= 9.2) {
        return 0.10;
      }
      return 0.26;

    case 'mediterranean':
      // Western Mediterranean: winter Mistral/gales Nov–Mar, settled summer Jun–Sep
      if (m >= 11.5 || m <= 3.0) {
        return 0.48;
      }
      if (m >= 5.5 && m <= 9.5) {
        return 0.10;
      }
      return 0.22;

    case 'south_pacific':
      // Southern Hemisphere Tropical Cyclone Season: Nov–Apr (peak Jan–Mar), safe tradewind window May–Oct
      if (m >= 1 && m <= 3.5) {
        return Math.max(
          0,
          Math.min(1, 0.78 + 0.14 * Math.sin(((m - 1) / 2.5) * Math.PI))
        );
      }
      if (m >= 11 || (m > 3.5 && m <= 4.5)) {
        return 0.52;
      }
      if (m >= 5 && m <= 10.5) {
        return 0.08;
      }
      return 0.22;

    case 'central_pacific':
      // Central Pacific / Hawaii: tropical storm shoulder Aug–Sep, winter Kona swells Dec–Feb
      if (m >= 7.5 && m <= 10.0) {
        return 0.48;
      }
      if (m >= 12 || m <= 2.5) {
        return 0.28;
      }
      return 0.10;

    case 'eastern_mediterranean':
    case 'eastern_med':
      // Aegean Meltemi summer peak (Jul–Aug) + winter fronts (Nov–Mar); prime May & Oct
      if (m >= 7 && m <= 8.8) {
        return 0.74;
      }
      if (m >= 6 && m <= 9.5) {
        return 0.45;
      }
      if (m >= 11.5 || m <= 3.0) {
        return 0.52;
      }
      return 0.14;

    case 'adriatic':
      // Winter Adriatic Bora gales (Nov–Mar), prime summer cruising (May–Sep)
      if (m >= 11 || m <= 3.5) {
        return 0.72;
      }
      if (m >= 5 && m <= 9.5) {
        return 0.12;
      }
      return 0.38;

    case 'subarctic_atlantic':
      // Greenland / Labrador Sea Storisen pack ice & icebergs (Oct–Jun); narrow Jul–Sep window
      if (m >= 11 || m <= 5.5) {
        return 0.94;
      }
      if ((m >= 10 && m < 11) || (m > 5.5 && m <= 6.5)) {
        return 0.56;
      }
      if (m >= 7 && m <= 9.2) {
        return 0.14;
      }
      return 0.42;

    case 'patagonia_high_lat':
      // Roaring Forties / Furious Fifties Southern Ocean gales (peak austral winter Apr–Oct)
      if (m >= 4.5 && m <= 10.0) {
        return 0.86;
      }
      if (m >= 1 && m <= 2.8) {
        return 0.42;
      }
      return 0.56;

    case 'north_sea_baltic':
      // North Sea winter gales & Baltic sea ice (Nov–Mar); prime summer (May–Sep)
      if (m >= 11 || m <= 3.5) {
        return 0.82;
      }
      if ((m >= 10 && m < 11) || (m > 3.5 && m <= 4.8)) {
        return 0.48;
      }
      if (m >= 5.5 && m <= 9.2) {
        return 0.12;
      }
      return 0.28;

    default:
      if (m >= 6.5 && m <= 11) {
        return Math.max(0, Math.min(1, Math.sin(((m - 6) / 5.5) * Math.PI)));
      }
      return 0.06;
  }
}

/**
 * Extended multi-basin ocean & river current conveyor ribbons covering flagship oceans
 * plus Gulf of Mexico/America Loop Current, Labrador Current, St. Lawrence outflow,
 * Canary Current, Caribbean/Yucatán Current, Pacific Equatorial currents, Humboldt/Cape Horn,
 * Irminger/West Greenland, and Norwegian Atlantic Current.
 */
export const MULTI_BASIN_CURRENTS: OceanCurrentRibbon[] = [
  ...OCEAN_CURRENTS,
  {
    name: 'Gulf Loop Current (Gulf of Mexico / America)',
    speedKts: 2.4,
    points: [
      [-85.8, 21.6],
      [-87.2, 24.5],
      [-86.4, 26.8],
      [-84.4, 25.8],
      [-82.4, 24.1],
      [-80.2, 24.9],
    ],
  },
  {
    name: 'Labrador Coastal Current',
    speedKts: 1.1,
    points: [
      [-55.0, 53.5],
      [-52.2, 49.0],
      [-51.8, 45.8],
      [-57.5, 44.8],
      [-62.8, 43.8],
    ],
  },
  {
    name: 'St. Lawrence River Outflow & Gaspé Current',
    speedKts: 2.8,
    points: [
      [-76.48, 44.23],
      [-73.55, 45.50],
      [-71.21, 46.81],
      [-69.72, 48.14],
      [-65.5, 49.2],
      [-60.2, 47.4],
    ],
  },
  {
    name: 'Canary Current & Trade-Wind Conveyor',
    speedKts: 1.0,
    points: [
      [-9.8, 36.2],
      [-14.5, 31.8],
      [-16.4, 27.5],
      [-21.5, 22.0],
      [-32.0, 17.8],
    ],
  },
  {
    name: 'Caribbean & Yucatán Current',
    speedKts: 1.8,
    points: [
      [-61.5, 14.2],
      [-69.0, 15.2],
      [-77.5, 17.0],
      [-83.2, 19.4],
      [-85.8, 21.6],
    ],
  },
  {
    name: 'North Equatorial Pacific Current',
    speedKts: 1.2,
    points: [
      [-125.0, 16.0],
      [-140.0, 16.5],
      [-156.0, 17.5],
      [-172.0, 16.5],
    ],
  },
  {
    name: 'South Equatorial Pacific Current',
    speedKts: 1.4,
    points: [
      [-132.0, -8.0],
      [-148.0, -11.0],
      [-164.0, -13.5],
      [-178.0, -15.5],
      [176.0, -16.8],
    ],
  },
  {
    name: 'Humboldt & Cape Horn Current',
    speedKts: 1.6,
    points: [
      [-75.5, -36.0],
      [-76.8, -45.5],
      [-74.0, -53.5],
      [-67.5, -56.2],
      [-61.0, -54.8],
    ],
  },
  {
    name: 'Irminger & West Greenland Current',
    speedKts: 1.3,
    points: [
      [-26.0, 63.5],
      [-36.0, 62.0],
      [-43.5, 59.5],
      [-49.5, 61.5],
      [-53.5, 64.5],
    ],
  },
  {
    name: 'Norwegian Atlantic Current',
    speedKts: 1.1,
    points: [
      [-5.5, 58.0],
      [1.5, 60.2],
      [4.5, 62.0],
      [8.5, 64.5],
      [13.0, 67.5],
    ],
  },
];

export interface HazardStatusInfo {
  severity: 'high' | 'moderate' | 'clear';
  statusLabel: string;
  category: 'hurricane' | 'ice' | 'locks' | 'gale';
}

/**
 * Classifies a basin's seasonal hazard heat index into an emoji-free severity tier,
 * tactical category, and accurate basin-specific operational status label.
 */
export function getHazardStatusLabel(
  basin: string,
  heat: number,
  monthNum?: number
): HazardStatusInfo {
  const safeHeat = Number.isFinite(heat) ? Math.max(0, Math.min(1, heat)) : 0;
  const severity: HazardStatusInfo['severity'] =
    safeHeat >= 0.65 ? 'high' : safeHeat >= 0.35 ? 'moderate' : 'clear';

  const normalizedMonth =
    monthNum !== undefined && Number.isFinite(monthNum)
      ? normalizeMonth(monthNum)
      : undefined;

  const isUsEastCoastHurricanePeak =
    basin === 'us_east_coast' &&
    severity === 'high' &&
    normalizedMonth !== undefined &&
    normalizedMonth >= 8 &&
    normalizedMonth <= 10.5;

  let category: HazardStatusInfo['category'];
  switch (basin) {
    case 'st_lawrence_seaway':
      category = 'locks';
      break;
    case 'st_lawrence_estuary':
    case 'north_atlantic':
    case 'subarctic_atlantic':
      category = 'ice';
      break;
    case 'us_east_coast':
      category = isUsEastCoastHurricanePeak ? 'hurricane' : 'gale';
      break;
    case 'great_lakes':
    case 'mediterranean':
    case 'eastern_mediterranean':
    case 'eastern_med':
    case 'adriatic':
    case 'patagonia_high_lat':
    case 'north_sea_baltic':
      category = 'gale';
      break;
    case 'east_pacific':
    case 'atlantic':
    case 'caribbean':
    case 'gulf_of_mexico':
    case 'central_pacific':
    case 'south_pacific':
    default:
      category = 'hurricane';
      break;
  }

  if (severity === 'clear') {
    return {
      severity,
      category,
      statusLabel: 'Seasonal Clear Window',
    };
  }

  if (isUsEastCoastHurricanePeak) {
    return {
      severity: 'high',
      category: 'hurricane',
      statusLabel: 'Hurricane & Coastal Storm Belt',
    };
  }

  // Basin-specific tactical labels for global cruising regions
  if (basin === 'south_pacific') {
    return {
      severity,
      category: 'hurricane',
      statusLabel:
        severity === 'high'
          ? 'South Pacific Cyclone Belt'
          : 'South Pacific Cyclone Shoulder',
    };
  }
  if (basin === 'central_pacific') {
    return {
      severity,
      category: 'hurricane',
      statusLabel:
        severity === 'high'
          ? 'Central Pacific Tropical Storm Belt'
          : 'Central Pacific Tropical & Tradewind Shoulder',
    };
  }
  if (basin === 'eastern_mediterranean' || basin === 'eastern_med') {
    return {
      severity,
      category: 'gale',
      statusLabel:
        severity === 'high'
          ? 'Aegean Meltemi Gales'
          : 'Aegean Meltemi & Winter Fronts',
    };
  }
  if (basin === 'adriatic') {
    return {
      severity,
      category: 'gale',
      statusLabel:
        severity === 'high' ? 'Adriatic Bora Gales' : 'Adriatic Bora Shoulder',
    };
  }
  if (basin === 'subarctic_atlantic') {
    return {
      severity,
      category: 'ice',
      statusLabel:
        severity === 'high'
          ? 'Storisen Pack Ice & Icebergs'
          : 'Drift Ice & Subarctic Fog',
    };
  }
  if (basin === 'patagonia_high_lat') {
    return {
      severity,
      category: 'gale',
      statusLabel:
        severity === 'high'
          ? 'Southern Ocean Storm Gales'
          : 'Roaring Forties Gale Belt',
    };
  }
  if (basin === 'north_sea_baltic') {
    return {
      severity,
      category: 'gale',
      statusLabel:
        severity === 'high'
          ? 'North Sea Gales & Baltic Ice'
          : 'North Sea Autumn & Spring Fronts',
    };
  }

  switch (category) {
    case 'locks':
      return {
        severity,
        category,
        statusLabel:
          severity === 'high'
            ? 'Locks Closed / Winter Freeze'
            : 'Shoulder Lock Schedule',
      };
    case 'ice':
      return {
        severity,
        category,
        statusLabel:
          severity === 'high'
            ? 'Sea Ice & Icebergs'
            : 'Drift Ice & Advection Fog',
      };
    case 'gale':
      return {
        severity,
        category,
        statusLabel:
          severity === 'high' ? 'Winter Gale Belt' : 'Seasonal Gale & Fronts',
      };
    case 'hurricane':
    default:
      return {
        severity,
        category,
        statusLabel:
          severity === 'high'
            ? 'Peak Hurricane Corridor'
            : 'Tropical Wave Shoulder',
      };
  }
}

/**
 * Multi-basin seasonal hazard polygons covering tropical cyclones, Gulf of Mexico/America,
 * Grand Banks icebergs & fog, St. Lawrence winter sea ice, Seaway & Erie–Oswego lock closures,
 * Cape Hatteras & Gulf Stream winter gales, Great Lakes autumn gales, Western/Eastern Med &
 * Adriatic wind regimes, South/Central Pacific cyclones, Subarctic Greenland ice, Patagonia,
 * and North Sea/Baltic corridors.
 */
export const MULTI_BASIN_HAZARD_ZONES: StormZoneDefinition[] = [
  ...STORM_ZONES,
  {
    name: 'Gulf of Mexico / America Tropical & Norther Belt',
    lon: -89.5,
    lat: 24.8,
    radiusLon: 7.5,
    label: '🌀 Gulf of Mexico / America Belt',
    basin: 'gulf_of_mexico',
    hazardKind: 'tropical-cyclone',
  },
  {
    name: 'Eastern Caribbean Trade & Tropical Wave Corridor',
    lon: -66.0,
    lat: 16.0,
    radiusLon: 8.5,
    label: '🌀 Caribbean Hurricane Belt',
    basin: 'caribbean',
    hazardKind: 'tropical-cyclone',
  },
  {
    name: 'Grand Banks & Cabot Strait Icebergs & Fog',
    lon: -53.5,
    lat: 46.5,
    radiusLon: 7.5,
    label: '🧊 Grand Banks Icebergs & Fog',
    basin: 'north_atlantic',
    hazardKind: 'sea-ice',
  },
  {
    name: 'Gulf of St. Lawrence & Seaway Winter Sea Ice',
    lon: -63.5,
    lat: 48.4,
    radiusLon: 5.8,
    label: '🧊 St. Lawrence Sea Ice Zone',
    basin: 'st_lawrence_estuary',
    hazardKind: 'sea-ice',
  },
  {
    name: 'St. Lawrence Seaway & Erie–Oswego Lock Closure',
    lon: -75.2,
    lat: 44.3,
    radiusLon: 3.6,
    label: 'St. Lawrence Seaway & Erie–Oswego Lock Closure',
    basin: 'st_lawrence_seaway',
    hazardKind: 'lock-closure',
  },
  {
    name: 'Cape Hatteras & Gulf Stream Winter Gale Corridor',
    lon: -74.0,
    lat: 35.5,
    radiusLon: 4.5,
    label: 'Cape Hatteras & Gulf Stream Winter Gale Corridor',
    basin: 'us_east_coast',
    hazardKind: 'gale',
  },
  {
    name: 'Great Lakes Autumn Gales & Winter Freeze-Up',
    lon: -79.0,
    lat: 43.8,
    radiusLon: 4.8,
    label: '💨 Great Lakes Gales & Ice',
    basin: 'great_lakes',
    hazardKind: 'gale',
  },
  {
    name: 'Gulf of Lion & Western Med Mistral Corridor',
    lon: 4.5,
    lat: 41.5,
    radiusLon: 4.5,
    label: '💨 Western Med Mistral Zone',
    basin: 'mediterranean',
    hazardKind: 'gale',
  },
  {
    name: 'South Pacific Cyclone Belt (Tahiti to Fiji)',
    lon: -162.0,
    lat: -17.5,
    radiusLon: 14.0,
    label: 'South Pacific Cyclone Belt',
    basin: 'south_pacific',
    hazardKind: 'tropical-cyclone',
  },
  {
    name: 'Central Pacific Tropical & Kona Swell Corridor',
    lon: -156.0,
    lat: 20.5,
    radiusLon: 10.0,
    label: 'Central Pacific Trade & Tropical Belt',
    basin: 'central_pacific',
    hazardKind: 'tropical-cyclone',
  },
  {
    name: 'Aegean Meltemi & Eastern Med Gale Corridor',
    lon: 24.5,
    lat: 37.5,
    radiusLon: 4.5,
    label: 'Aegean Meltemi Gale Zone',
    basin: 'eastern_mediterranean',
    hazardKind: 'gale',
  },
  {
    name: 'Adriatic Bora Winter Gale Corridor',
    lon: 15.8,
    lat: 43.2,
    radiusLon: 3.0,
    label: 'Adriatic Bora Gale Zone',
    basin: 'adriatic',
    hazardKind: 'gale',
  },
  {
    name: 'Greenland & Labrador Storisen Pack Ice Zone',
    lon: -48.0,
    lat: 60.5,
    radiusLon: 9.0,
    label: 'Greenland Storisen Pack Ice Zone',
    basin: 'subarctic_atlantic',
    hazardKind: 'sea-ice',
  },
  {
    name: 'Patagonia & Cape Horn Southern Ocean Gale Belt',
    lon: -70.0,
    lat: -53.5,
    radiusLon: 9.0,
    label: 'Patagonia Southern Ocean Gale Belt',
    basin: 'patagonia_high_lat',
    hazardKind: 'gale',
  },
  {
    name: 'North Sea Winter Gales & Baltic Ice Corridor',
    lon: 4.5,
    lat: 57.5,
    radiusLon: 7.5,
    label: 'North Sea Gales & Baltic Ice Zone',
    basin: 'north_sea_baltic',
    hazardKind: 'gale',
  },
];
