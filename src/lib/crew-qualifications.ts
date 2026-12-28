import type { CrewChangeWindow } from '@/lib/voyage-customizer';
import {
  SAILING_CERT_CATALOG,
  VALID_SAILING_CERT_CODES,
  type CrewQualificationRecord,
  type CrewTravelItineraryRecord,
  type SafetyBadgeLabel,
  type SailingCertCode,
  type TravelAlignmentStatus,
  type TravelWindowAlignment,
  type WatchBillOrderSuggestion,
  type WatchCaptainCandidate,
  type WatchCaptainTier,
} from '@/types/crew-logistics';

export const CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS: readonly string[] = [
  '__proto__',
  'prototype',
  'constructor',
  'toString',
  'valueOf',
  'hasOwnProperty',
  'isPrototypeOf',
  'propertyIsEnumerable',
  'toLocaleString',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
] as const;

const FORBIDDEN_PROTO_KEY_SET: ReadonlySet<string> = new Set(
  CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS.map((k) => k.toLowerCase())
);

export function isForbiddenCrewLogisticsProtoKey(key: string): boolean {
  return FORBIDDEN_PROTO_KEY_SET.has(key.trim().toLowerCase());
}

const CERT_SPEC_MAP = new Map(SAILING_CERT_CATALOG.map((c) => [c.code, c]));

const TIER_LABELS: Record<WatchCaptainTier, string> = {
  'watch-captain': 'Watch Captain',
  'qualified-helm': 'Qualified Helm',
  'competent-crew': 'Competent Crew',
  trainee: 'Trainee',
};

export interface ScoreCrewWatchProfileInput {
  crewId?: string;
  handle?: string;
  displayName: string;
  isSkipper?: boolean;
  certifications?: readonly string[] | null;
  offshoreNm?: number | null;
  nightWatchExperience?: boolean | null;
  canStandSoloWatch?: boolean | null;
  firstAidExpiry?: string | null;
}

export function sanitizeCertificationsList(
  raw?: readonly unknown[] | null
): SailingCertCode[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<SailingCertCode>();
  const out: SailingCertCode[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const normalized = item.trim().toLowerCase() as SailingCertCode;
    if (VALID_SAILING_CERT_CODES.has(normalized) && !seen.has(normalized)) {
      seen.add(normalized);
      out.push(normalized);
    }
  }
  return out;
}

/**
 * Pure, deterministic Watch Captain qualification scorer.
 * Computes score (0..100), tier, safety badges, and concise rationale reasons.
 */
export function scoreCrewMemberForWatch(
  profile: ScoreCrewWatchProfileInput
): WatchCaptainCandidate {
  const certifications = sanitizeCertificationsList(profile.certifications);
  const isSkipper = Boolean(profile.isSkipper);
  const offshoreNm =
    typeof profile.offshoreNm === 'number' && Number.isFinite(profile.offshoreNm)
      ? Math.max(0, Math.min(250_000, Math.round(profile.offshoreNm)))
      : 0;
  const nightWatchExperience = Boolean(profile.nightWatchExperience);
  const canStandSoloWatch = Boolean(profile.canStandSoloWatch);

  let rawScore = 0;
  const reasons: string[] = [];
  const safetyBadges: SafetyBadgeLabel[] = [];

  if (isSkipper) {
    rawScore += 30;
    reasons.push('Vessel co-skipper (+30)');
  }

  // Highest sailing certification contributes base sailing points
  let highestSailingCert: (typeof SAILING_CERT_CATALOG)[number] | null = null;
  for (const code of certifications) {
    const spec = CERT_SPEC_MAP.get(code);
    if (!spec) continue;
    if (spec.category === 'sailing') {
      if (!highestSailingCert || spec.points > highestSailingCert.points) {
        highestSailingCert = spec;
      }
    }
  }
  if (highestSailingCert) {
    rawScore += highestSailingCert.points;
    reasons.push(`${highestSailingCert.shortLabel} (+${highestSailingCert.points})`);
  }

  // Safety certifications stack cleanly and populate safetyBadges
  for (const code of certifications) {
    const spec = CERT_SPEC_MAP.get(code);
    if (!spec || spec.category !== 'safety') continue;
    rawScore += spec.points;
    reasons.push(`${spec.shortLabel} (+${spec.points})`);
    if (spec.safetyBadge && !safetyBadges.includes(spec.safetyBadge)) {
      safetyBadges.push(spec.safetyBadge);
    }
  }

  // Offshore mileage bonus
  if (offshoreNm >= 2000) {
    rawScore += 20;
    reasons.push(`${offshoreNm.toLocaleString('en-US')} NM offshore (+20)`);
  } else if (offshoreNm >= 500) {
    rawScore += 10;
    reasons.push(`${offshoreNm.toLocaleString('en-US')} NM offshore (+10)`);
  }

  if (nightWatchExperience) {
    rawScore += 10;
    reasons.push('Night watch experience (+10)');
  }

  if (canStandSoloWatch) {
    rawScore += 10;
    reasons.push('Solo watch qualified (+10)');
  }

  const score = Math.max(0, Math.min(100, rawScore));

  let tier: WatchCaptainTier;
  if (isSkipper || score >= 60) {
    tier = 'watch-captain';
  } else if (score >= 35) {
    tier = 'qualified-helm';
  } else if (score >= 15) {
    tier = 'competent-crew';
  } else {
    tier = 'trainee';
  }

  return {
    ...(profile.crewId ? { crewId: profile.crewId } : {}),
    ...(profile.handle ? { handle: profile.handle } : {}),
    displayName: profile.displayName.trim() || profile.handle?.trim() || 'Crew',
    isSkipper,
    score,
    tier,
    tierLabel: TIER_LABELS[tier],
    certifications,
    offshoreNm,
    nightWatchExperience,
    canStandSoloWatch,
    safetyBadges,
    reasons,
  };
}

export function scoreQualificationRecord(
  record: CrewQualificationRecord
): WatchCaptainCandidate {
  return scoreCrewMemberForWatch({
    crewId: record.crewId,
    handle: record.handle,
    displayName: record.displayName,
    isSkipper: record.isSkipper,
    certifications: record.certifications,
    offshoreNm: record.offshoreNm,
    nightWatchExperience: record.nightWatchExperience,
    canStandSoloWatch: record.canStandSoloWatch,
    firstAidExpiry: record.firstAidExpiry,
  });
}

function compareCandidatesStrongestFirst(
  a: WatchCaptainCandidate,
  b: WatchCaptainCandidate
): number {
  if (b.score !== a.score) return b.score - a.score;
  if (a.isSkipper !== b.isSkipper) return a.isSkipper ? -1 : 1;
  if (b.offshoreNm !== a.offshoreNm) return b.offshoreNm - a.offshoreNm;
  return a.displayName.localeCompare(b.displayName, 'en-US');
}

/**
 * Interleaves strongest Watch Captains across alternating watch slots so that:
 * - In `two-person-watch` paired slots `(0,1), (2,3), (4,5)...`, each pair has a
 *   strong Watch Captain paired with a developing/less-experienced crewmember.
 * - In solo watch systems, experienced watchstanders are evenly distributed across
 *   adjacent watches rather than clumped back-to-back.
 * Also reports offshore safety coverage advisories (VHF, First Aid, Sea Survival,
 * and Watch Captain headcount).
 */
export function suggestWatchBillOrder(
  inputs: ReadonlyArray<WatchCaptainCandidate | ScoreCrewWatchProfileInput>
): WatchBillOrderSuggestion {
  const deduped: WatchCaptainCandidate[] = [];
  const seenKeys = new Set<string>();

  for (const item of inputs) {
    const candidate: WatchCaptainCandidate =
      'score' in item && 'tier' in item && 'safetyBadges' in item
        ? item
        : scoreCrewMemberForWatch(item);
    const normalizedId = candidate.crewId?.trim().toLowerCase();
    const normalizedName = candidate.displayName.trim().toLowerCase();
    const key = normalizedId
      ? `id:${normalizedId}`
      : normalizedName
        ? `name:${normalizedName}`
        : '';
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(candidate);
  }

  const ranked = [...deduped].sort(compareCandidatesStrongestFirst);
  const suggestedWatchCaptains = ranked.filter((c) => c.tier === 'watch-captain');

  // Split into top half (strongest leaders) and bottom half (paired crew, weakest first
  // so the highest-scored Watch Captain pairs with the newest trainee in pair (0,1)).
  const ordered: WatchCaptainCandidate[] = [];
  if (ranked.length <= 2) {
    ordered.push(...ranked);
  } else {
    const leaderCount = Math.ceil(ranked.length / 2);
    const leaders = ranked.slice(0, leaderCount);
    const partners = ranked.slice(leaderCount).reverse();
    for (let i = 0; i < leaderCount; i += 1) {
      ordered.push(leaders[i]);
      if (partners[i]) {
        ordered.push(partners[i]);
      }
    }
  }

  const coverageAdvisories: string[] = [];
  const vhfCount = ranked.filter((c) => c.safetyBadges.includes('VHF')).length;
  const firstAidCount = ranked.filter((c) =>
    c.safetyBadges.includes('First Aid')
  ).length;
  const seaSurvivalCount = ranked.filter((c) =>
    c.safetyBadges.includes('Sea Survival')
  ).length;

  if (ranked.length > 0 && suggestedWatchCaptains.length < 2) {
    coverageAdvisories.push(
      `Only ${suggestedWatchCaptains.length} Watch Captain-tier watchstander on roster (recommend at least 2 for multi-day offshore rotation).`
    );
  }
  if (ranked.length > 0 && vhfCount < 2) {
    coverageAdvisories.push(
      `VHF SRC/DSC coverage is below target (${vhfCount}/2 certified watchstanders — verify DSC distress briefing before departure).`
    );
  }
  if (ranked.length > 0 && firstAidCount < 2) {
    coverageAdvisories.push(
      `Marine First Aid coverage is below target (${firstAidCount}/2 certified watchstanders — confirm ship's medical kit lead).`
    );
  }
  if (ranked.length >= 3 && seaSurvivalCount < 1) {
    coverageAdvisories.push(
      'No Safety at Sea / Sea Survival certified crew logged on this leg — run an onboard MOB & life raft drill prior to cast-off.'
    );
  }

  return {
    suggestedWatchCaptains,
    rankedCandidates: ranked,
    orderedNames: ordered.map((c) => c.displayName),
    coverageAdvisories,
  };
}

function parseWindowTimestampMs(iso: string | null | undefined, defaultHourUtc: number): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const trimmed = iso.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const hourStr = String(defaultHourUtc).padStart(2, '0');
    const ms = Date.parse(`${trimmed}T${hourStr}:00:00Z`);
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

const TIGHT_BUFFER_HOURS = 12;
const EARLY_ARRIVAL_TOLERANCE_HOURS = 72; // 3 days before vessel reaches staging port

/**
 * Evaluates a crew member's arrival & departure flight itinerary against the leg's
 * departure and arrival CrewChangeWindows (dates + IATA airport codes).
 */
export function evaluateTravelWindowAlignment(
  itinerary: Pick<
    CrewTravelItineraryRecord,
    'arrivalIata' | 'arrivalAt' | 'departureIata' | 'departureAt'
  > | null | undefined,
  departWindow: CrewChangeWindow | null | undefined,
  arriveWindow: CrewChangeWindow | null | undefined
): TravelWindowAlignment {
  const expectedArrivalIata = departWindow?.iataCode
    ? departWindow.iataCode.toUpperCase()
    : null;
  const expectedDepartureIata = arriveWindow?.iataCode
    ? arriveWindow.iataCode.toUpperCase()
    : null;

  if (!itinerary || (!itinerary.arrivalAt && !itinerary.departureAt)) {
    return {
      status: 'missing',
      statusLabel: 'No Flights Logged',
      arrivalStatus: 'missing',
      departureStatus: 'missing',
      arrivalBufferHours: null,
      departureBufferHours: null,
      arrivalIataMatch: null,
      departureIataMatch: null,
      expectedArrivalIata,
      expectedDepartureIata,
      summary: 'Add arrival and/or departure flight timestamps to verify crew-change window buffers.',
    };
  }

  // Evaluate arrival relative to departure port window
  let arrivalStatus: TravelAlignmentStatus = 'missing';
  let arrivalBufferHours: number | null = null;
  const arrivalMs = parseWindowTimestampMs(itinerary.arrivalAt, 12);
  const vesselDepartMs = parseWindowTimestampMs(departWindow?.departDateIso, 12);
  const vesselAtDepartPortMs = parseWindowTimestampMs(departWindow?.arriveDateIso, 0);

  if (arrivalMs !== null && vesselDepartMs !== null) {
    arrivalBufferHours = Number(((vesselDepartMs - arrivalMs) / 3_600_000).toFixed(1));
    if (arrivalBufferHours < 0) {
      arrivalStatus = 'outside-window';
    } else if (
      departWindow &&
      !departWindow.isOrigin &&
      vesselAtDepartPortMs !== null &&
      arrivalMs < vesselAtDepartPortMs - EARLY_ARRIVAL_TOLERANCE_HOURS * 3_600_000
    ) {
      arrivalStatus = 'outside-window';
    } else if (arrivalBufferHours < TIGHT_BUFFER_HOURS) {
      arrivalStatus = 'tight-buffer';
    } else {
      arrivalStatus = 'aligned';
    }
  } else if (arrivalMs !== null) {
    arrivalStatus = 'aligned';
  }

  // Evaluate departure relative to arrival port window
  let departureStatus: TravelAlignmentStatus = 'missing';
  let departureBufferHours: number | null = null;
  const departureMs = parseWindowTimestampMs(itinerary.departureAt, 12);
  const vesselArriveMs = parseWindowTimestampMs(arriveWindow?.arriveDateIso, 12);

  if (departureMs !== null && vesselArriveMs !== null) {
    departureBufferHours = Number(((departureMs - vesselArriveMs) / 3_600_000).toFixed(1));
    if (departureBufferHours < 0) {
      departureStatus = 'outside-window';
    } else if (departureBufferHours < TIGHT_BUFFER_HOURS) {
      departureStatus = 'tight-buffer';
    } else {
      departureStatus = 'aligned';
    }
  } else if (departureMs !== null) {
    departureStatus = 'aligned';
  }

  const arrivalIataClean = itinerary.arrivalIata?.trim().toUpperCase() || null;
  const departureIataClean = itinerary.departureIata?.trim().toUpperCase() || null;

  const arrivalIataMatch =
    arrivalIataClean && expectedArrivalIata
      ? arrivalIataClean === expectedArrivalIata
      : null;
  const departureIataMatch =
    departureIataClean && expectedDepartureIata
      ? departureIataClean === expectedDepartureIata
      : null;

  let status: TravelAlignmentStatus = 'missing';
  const statuses = [arrivalStatus, departureStatus].filter((s) => s !== 'missing');
  if (statuses.includes('outside-window')) {
    status = 'outside-window';
  } else if (statuses.includes('tight-buffer')) {
    status = 'tight-buffer';
  } else if (statuses.length > 0) {
    status = 'aligned';
  }

  const statusLabel =
    status === 'aligned'
      ? 'Aligned'
      : status === 'tight-buffer'
        ? 'Tight <12h'
        : status === 'outside-window'
          ? 'Outside Window'
          : 'No Flights Logged';

  const hasRawArrivalAt = Boolean(itinerary.arrivalAt?.trim());
  const hasRawDepartureAt = Boolean(itinerary.departureAt?.trim());
  const hasInvalidTimestamp =
    (hasRawArrivalAt && arrivalMs === null) ||
    (hasRawDepartureAt && departureMs === null);

  const summaryParts: string[] = [];
  if (hasInvalidTimestamp) {
    summaryParts.push('Invalid flight timestamp format.');
  }
  if (arrivalBufferHours !== null) {
    if (arrivalBufferHours < 0) {
      summaryParts.push(
        `Arrives ${Math.abs(arrivalBufferHours)}h after scheduled cast-off`
      );
    } else {
      summaryParts.push(`Arrives ${arrivalBufferHours}h before cast-off`);
    }
  }
  if (departureBufferHours !== null) {
    if (departureBufferHours < 0) {
      summaryParts.push(
        `Departs ${Math.abs(departureBufferHours)}h before vessel ETA`
      );
    } else {
      summaryParts.push(`Departs ${departureBufferHours}h after vessel ETA`);
    }
  }
  if (arrivalIataMatch === false && expectedArrivalIata && arrivalIataClean) {
    summaryParts.push(
      `Arrival airport ${arrivalIataClean} differs from leg hub ${expectedArrivalIata}`
    );
  }
  if (departureIataMatch === false && expectedDepartureIata && departureIataClean) {
    summaryParts.push(
      `Departure airport ${departureIataClean} differs from leg hub ${expectedDepartureIata}`
    );
  }

  return {
    status,
    statusLabel,
    arrivalStatus,
    departureStatus,
    arrivalBufferHours,
    departureBufferHours,
    arrivalIataMatch,
    departureIataMatch,
    expectedArrivalIata,
    expectedDepartureIata,
    summary:
      summaryParts.length > 0
        ? summaryParts.join(' · ')
        : 'Flight schedule recorded.',
  };
}
