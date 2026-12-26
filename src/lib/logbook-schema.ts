import { z } from 'zod';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import {
  ExpeditionMonthWindow,
  GuestSweetSpotFilter,
  OceanBasinFilter,
} from '@/types/logbook';

const CANONICAL_PORT_SLUG_SET = new Set<string>(CANONICAL_PORT_SLUGS);

function preprocessRequiredNumber(val: unknown): unknown {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '') return undefined;
    return Number(trimmed);
  }
  return val;
}

function preprocessOptionalNumber(val: unknown): unknown {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '') return undefined;
    return Number(trimmed);
  }
  return val;
}

export const DISPATCH_CATEGORIES = [
  'refit-prep',
  'route-weather',
  'harbor-dispatch',
  'passage-log',
  'crew-sundowners',
] as const;

export const DISPATCH_SOURCES = [
  'Captain Desk',
  'Starlink Maritime',
  'Garmin inReach',
  'PredictWind GPS',
] as const;

export const LogbookSubmissionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Headline must be at least 5 characters')
    .max(120, 'Headline must be 120 characters or fewer'),
  author: z
    .string()
    .trim()
    .min(2, 'Skipper or crew author name is required')
    .max(60, 'Author name must be 60 characters or fewer'),
  role: z.string().trim().min(2).max(60).optional().default('Skipper • S/V Sur La Mer'),
  category: z.enum(DISPATCH_CATEGORIES),
  locationLabel: z
    .string()
    .trim()
    .min(3, 'Harbor or ocean position label is required')
    .max(80, 'Location label must be 80 characters or fewer'),
  formattedCoords: z
    .string()
    .trim()
    .min(5, 'Coordinates are required (e.g. 34°24.4′N, 119°41.3′W)')
    .max(40, 'Coordinates must be 40 characters or fewer'),
  cumulativeNM: z.preprocess(
    preprocessRequiredNumber,
    z
      .number()
      .finite()
      .min(0, 'Cumulative NM cannot be negative')
      .max(50000, 'Cumulative NM must be 50,000 or less')
  ),
  windTelemetry: z
    .string()
    .trim()
    .min(2, 'Wind telemetry is required (e.g. NW 15 kts)')
    .max(40),
  seaState: z
    .string()
    .trim()
    .min(2, 'Sea state is required (e.g. 3 ft swell)')
    .max(50),
  barometerHpa: z.preprocess(
    preprocessOptionalNumber,
    z.number().finite().min(940).max(1060).default(1016)
  ),
  source: z.enum(DISPATCH_SOURCES).optional().default('Captain Desk'),
  summary: z
    .string()
    .trim()
    .min(12, 'Short log summary must be at least 12 characters')
    .max(260, 'Summary must be 260 characters or fewer'),
  body: z
    .string()
    .trim()
    .min(20, 'Dispatch log entry must be at least 20 characters')
    .max(2000, 'Dispatch log entry must be 2,000 characters or fewer'),
  portSlug: z
    .string()
    .trim()
    .refine(
      (val) => CANONICAL_PORT_SLUG_SET.has(val) || NAV_NODE_MAP.has(val),
      {
        message: 'Port slug must be a canonical port slug or registered navigation node ID',
      }
    )
    .optional(),
  lat: z.preprocess(
    preprocessOptionalNumber,
    z.number().finite().min(-90).max(90).optional()
  ),
  lon: z.preprocess(
    preprocessOptionalNumber,
    z.number().finite().min(-180).max(180).optional()
  ),
  voyageId: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9][a-z0-9_-]{0,119}$/i, 'Invalid voyageId format')
    .optional(),
  corridorId: z.string().trim().min(1).max(120).optional(),
  website: z.string().optional(), // honeypot
});

export type LogbookSubmissionInput = z.infer<typeof LogbookSubmissionSchema>;

export interface DepartureCountdown {
  isUnderway: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalHoursRemaining: number;
}

/**
 * Pure countdown computation between `nowMs` and `departureIso`.
 */
export function computeDepartureCountdown(
  nowMs: number,
  departureIso: string
): DepartureCountdown {
  const targetMs = Date.parse(departureIso);
  if (Number.isNaN(targetMs)) {
    return {
      isUnderway: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalHoursRemaining: 0,
    };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    const elapsedMs = Math.abs(diffMs);
    const days = Math.floor(elapsedMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((elapsedMs / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((elapsedMs / (1000 * 60)) % 60);
    const seconds = Math.floor((elapsedMs / 1000) % 60);
    return {
      isUnderway: true,
      days,
      hours,
      minutes,
      seconds,
      totalHoursRemaining: 0,
    };
  }

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
  const seconds = Math.floor((diffMs / 1000) % 60);

  return {
    isUnderway: false,
    days,
    hours,
    minutes,
    seconds,
    totalHoursRemaining: Math.floor(diffMs / (1000 * 60 * 60)),
  };
}

/**
 * Pure filter for the 11-month expedition calendar matrix.
 */
export function filterExpeditionMonths(
  months: ExpeditionMonthWindow[],
  basin: OceanBasinFilter,
  sweetSpot: GuestSweetSpotFilter
): ExpeditionMonthWindow[] {
  return months.filter((m) => {
    if (basin !== 'all' && m.basin !== basin) return false;
    if (sweetSpot === 'family-prime' && !m.isFamilyPrime) return false;
    if (sweetSpot === 'zero-hurricane' && m.hurricaneRiskPct > 0) return false;
    if (sweetSpot === 'bluewater-passage' && !m.isBluewaterPassage) return false;
    if (sweetSpot === 'festivals' && !m.festivalHighlight?.name) return false;
    return true;
  });
}
