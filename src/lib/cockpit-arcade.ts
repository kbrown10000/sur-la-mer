import { CANONICAL_PORTS } from '@/data/ports';
import { PORT_SUNDOWNER_PAIRINGS } from '@/data/sundowners';
import {
  BOTTLE_CATEGORIES,
  CREW_RANK_PROFILES,
  PORT_BUFFETT_TRACK_MAP,
  PORT_ROULETTE_PITCHES,
  PORT_TIMEZONE_MAP,
  type BottleCategory,
  type CrewRankId,
  type CrewRankProfile,
  type MessageBottle,
} from '@/data/cockpit-arcade';
import { getTrackById } from '@/lib/sailor-coach';
import type { CanonicalPortSlug } from '@/types/ports';

export interface PortYardarmClock {
  slug: CanonicalPortSlug;
  name: string;
  region: string;
  tzLabel: string;
  timeZone: string;
  localTimeFormatted: string;
  localMinutesFromMidnight: number;
  minutesDeltaFromSundowner: number;
  absoluteMinutesFromSundowner: number;
  isGoldenWindow: boolean;
  signatureDrink: string;
  zeroProofAlt: string;
  buffettTrackId: string;
  buffettTrackTitle: string;
}

export interface YardarmClockSnapshot {
  winner: PortYardarmClock;
  allPorts: PortYardarmClock[];
  isGoldenHourSomewhere: boolean;
}

const TARGET_SUNDOWNER_MINUTES = 17 * 60 + 30; // 17:30 local
const MINUTES_IN_DAY = 24 * 60;

function getLocalClockParts(now: Date, timeZone: string): {
  hour: number;
  minute: number;
  formatted: string;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(now);

    return { hour, minute, formatted };
  } catch {
    const hour = now.getUTCHours();
    const minute = now.getUTCMinutes();
    return {
      hour,
      minute,
      formatted: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} UTC`,
    };
  }
}

/**
 * Signed shortest circular minute delta from 17:30 local time in [-720, +720].
 * Negative = before 17:30 (minutes until sundowners), Positive = past 17:30.
 */
export function computeCircularMinutesFromSundowner(localMinutes: number): number {
  let delta = localMinutes - TARGET_SUNDOWNER_MINUTES;
  if (delta > MINUTES_IN_DAY / 2) delta -= MINUTES_IN_DAY;
  if (delta < -MINUTES_IN_DAY / 2) delta += MINUTES_IN_DAY;
  return delta;
}

export function computeYardarmStatus(now: Date = new Date()): YardarmClockSnapshot {
  const allPorts: PortYardarmClock[] = CANONICAL_PORTS.map((port) => {
    const tz = PORT_TIMEZONE_MAP[port.slug];
    const { hour, minute, formatted } = getLocalClockParts(now, tz.timeZone);
    const localMinutes = hour * 60 + minute;
    const delta = computeCircularMinutesFromSundowner(localMinutes);
    const absDelta = Math.abs(delta);
    const pairing = PORT_SUNDOWNER_PAIRINGS[port.slug];
    const trackId = PORT_BUFFETT_TRACK_MAP[port.slug];
    const track = getTrackById(trackId);

    return {
      slug: port.slug,
      name: port.name,
      region: port.region,
      tzLabel: tz.tzLabel,
      timeZone: tz.timeZone,
      localTimeFormatted: formatted,
      localMinutesFromMidnight: localMinutes,
      minutesDeltaFromSundowner: delta,
      absoluteMinutesFromSundowner: absDelta,
      // 16:30 through 19:30 local counts as active golden sundowner window
      isGoldenWindow: delta >= -60 && delta <= 120,
      signatureDrink: port.signatureDrink,
      zeroProofAlt: pairing.zeroProofAlt,
      buffettTrackId: track.id,
      buffettTrackTitle: track.title,
    };
  });

  const sorted = [...allPorts].sort((a, b) => {
    if (a.isGoldenWindow !== b.isGoldenWindow) {
      return a.isGoldenWindow ? -1 : 1;
    }
    return a.absoluteMinutesFromSundowner - b.absoluteMinutesFromSundowner;
  });

  const winner = sorted[0];
  return {
    winner,
    allPorts,
    isGoldenHourSomewhere: winner.isGoldenWindow,
  };
}

export function formatSundownerDelta(deltaMinutes: number): string {
  const abs = Math.abs(deltaMinutes);
  if (abs <= 10) {
    return 'RIGHT AT 17:30 SUNDOWNERS';
  }
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  const span = hours > 0 ? (mins > 0 ? `${hours}h ${mins}m` : `${hours}h`) : `${mins}m`;
  return deltaMinutes < 0 ? `${span} until 17:30` : `${span} past 17:30`;
}

export interface CompassSpinResult {
  portSlug: CanonicalPortSlug;
  portName: string;
  region: string;
  coordsFormatted: string;
  signatureDrink: string;
  zeroProofAlt: string;
  galleyNibble: string;
  coachPitch: string;
  buffettTrackId: string;
  buffettTrackTitle: string;
  bearingDegrees: number;
  portIndex: number;
}

export function spinCompassPort(
  previousSlug?: CanonicalPortSlug,
  randomValue: number = Math.random()
): CompassSpinResult {
  const clamped = Number.isFinite(randomValue) ? Math.min(0.999999, Math.max(0, randomValue)) : 0;
  const candidates = previousSlug
    ? CANONICAL_PORTS.filter((p) => p.slug !== previousSlug)
    : CANONICAL_PORTS;

  const picked = candidates[Math.floor(clamped * candidates.length)] ?? CANONICAL_PORTS[0];
  const portIndex = CANONICAL_PORTS.findIndex((p) => p.slug === picked.slug);
  const pairing = PORT_SUNDOWNER_PAIRINGS[picked.slug];
  const track = getTrackById(PORT_BUFFETT_TRACK_MAP[picked.slug]);

  return {
    portSlug: picked.slug,
    portName: picked.name,
    region: picked.region,
    coordsFormatted: picked.coordinates.formatted,
    signatureDrink: picked.signatureDrink,
    zeroProofAlt: pairing.zeroProofAlt,
    galleyNibble: pairing.galleyNibble,
    coachPitch: PORT_ROULETTE_PITCHES[picked.slug],
    buffettTrackId: track.id,
    buffettTrackTitle: track.title,
    bearingDegrees: (portIndex >= 0 ? portIndex : 0) * 30,
    portIndex: portIndex >= 0 ? portIndex : 0,
  };
}

export function evaluateCrewRankQuiz(answers: Record<string, CrewRankId>): CrewRankProfile {
  const scores: Record<CrewRankId, number> = {
    'green-flash-spotter': 0,
    'ice-locker-admiral': 0,
    'lazarette-lord': 0,
    'bowline-baron': 0,
    'blender-commander': 0,
    'night-watch-navigator': 0,
  };

  for (const rankId of Object.values(answers)) {
    if (rankId in scores) {
      scores[rankId] += 1;
    }
  }

  let bestId: CrewRankId = 'blender-commander';
  let bestScore = -1;
  (Object.keys(scores) as CrewRankId[]).forEach((id) => {
    if (scores[id] > bestScore) {
      bestScore = scores[id];
      bestId = id;
    }
  });

  return CREW_RANK_PROFILES[bestId];
}

export function formatBoardingPassText(guestName: string, rank: CrewRankProfile): string {
  const cleanName = guestName.trim() || 'Honorary Bluewater Guest';
  const port = CANONICAL_PORTS.find((p) => p.slug === rank.recommendedPort);
  const track = getTrackById(rank.themeTrackId);
  return [
    '========================================',
    'S/V SUR LA MER — OFFICIAL BOARDING PASS',
    '========================================',
    `CREW MEMBER: ${cleanName}`,
    `ASSIGNED RANK: ${rank.title} (${rank.callsign})`,
    `MOTTO: "${rank.motto}"`,
    `RECOMMENDED MILESTONE: ${port ? port.name : rank.recommendedPort}`,
    `BUFFETT ANTHEM: ${track.title}`,
    'SOFT DUFFEL ONLY • GIN PENNANT AT 17:30',
  ].join('\n');
}

export function evaluateDeckSurvivalScore(
  correctCount: number,
  total: number
): { rank: string; verdict: string } {
  const safeTotal = Math.max(1, total);
  const ratio = Math.max(0, Math.min(1, correctCount / safeTotal));
  if (ratio >= 1) {
    return {
      rank: 'Certified Bluewater Bosun',
      verdict: 'Flawless deck instincts! You get first pick of bunks and a double lime wedge.',
    };
  }
  if (ratio >= 0.8) {
    return {
      rank: 'Watch-Ready Deckhand',
      verdict: 'Coach Salty is impressed—you ducked the boom and spared the marine head.',
    };
  }
  if (ratio >= 0.6) {
    return {
      rank: 'Promising Cockpit Cadet',
      verdict: 'Solid start! Keep one hand for the boat and stay close to the bowline diagram.',
    };
  }
  return {
    rank: 'Cheerful Dockside Landlubber',
    verdict: 'No worries—we will put you in charge of the Jimmy Buffett stereo until you find your sea legs.',
  };
}

export function sanitizeBottleField(raw: string, maxLength: number): string {
  return (raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function isValidBottleCategory(value: string): value is BottleCategory {
  return (BOTTLE_CATEGORIES as readonly string[]).includes(value);
}

export function createClientBottle(input: {
  author: string;
  homePort: string;
  category: string;
  message: string;
}): { ok: true; bottle: MessageBottle } | { ok: false; error: string } {
  const author = sanitizeBottleField(input.author, 50);
  const homePort = sanitizeBottleField(input.homePort, 50) || 'At Sea';
  const message = sanitizeBottleField(input.message, 280);
  const category: BottleCategory = isValidBottleCategory(input.category)
    ? input.category
    : 'Cockpit Toast';

  if (author.length < 2) {
    return { ok: false, error: 'Add your name (at least 2 characters) before corking the bottle.' };
  }
  if (message.length < 6) {
    return { ok: false, error: 'Write a quick toast, dare, or song request (at least 6 characters).' };
  }

  const id = `bottle-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    ok: true,
    bottle: {
      id,
      author,
      homePort,
      category,
      message,
      createdAt: new Date().toISOString(),
    },
  };
}
