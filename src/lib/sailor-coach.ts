import {
  BUFFETT_VOYAGE_TRACKS,
  SAILOR_COACH_CARDS,
  SAILOR_COACH_QA_TOPICS,
  type CoachModeId,
  type CockpitTrack,
  type SailorCoachCard,
} from '@/data/cockpit-companion';

export interface CoachAnswer {
  headline: string;
  answer: string;
  practicalTip: string;
  suggestedHref: string;
  suggestedLabel: string;
  matchedTopicId: string;
}

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const FALLBACK_COACH_ANSWERS: readonly Omit<CoachAnswer, 'matchedTopicId'>[] = [
  {
    headline: 'That is a classic offshore question—here is the honest skipper answer.',
    answer:
      'Out here on S/V Sur La Mer, 90% of good seamanship is checking the weather twice, securing the coffee mugs once, and keeping your sense of humor when the wind changes its mind.',
    practicalTip:
      'Try asking me about seasickness, packing, the marine toilet, Jimmy Buffett, night watches, or the 12 milestone ports.',
    suggestedHref: '/playbook',
    suggestedLabel: 'Open Crew Playbooks',
  },
  {
    headline: 'Coach Salty’s golden rule: reef early, hydrate often, laugh loudly.',
    answer:
      'I have logged enough sea miles to know two things for sure: no passage plan survives first contact with a trade wind, and every great story starts the moment you leave the dock.',
    practicalTip:
      'Curious about hopping aboard for a week? Peek at the 12 Milestones to match your favorite bay and fly-in airport.',
    suggestedHref: '/ports',
    suggestedLabel: 'Explore 12 Milestones',
  },
];

export function getCoachCardsByMode(mode: CoachModeId): SailorCoachCard[] {
  return SAILOR_COACH_CARDS.filter((card) => card.mode === mode);
}

export function getNextWrappedIndex(currentIndex: number, total: number, step = 1): number {
  if (!Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const safeCurrent = Number.isFinite(currentIndex) ? Math.trunc(currentIndex) : 0;
  const safeStep = Number.isFinite(step) ? Math.trunc(step) : 1;
  return (((safeCurrent + safeStep) % total) + total) % total;
}

export function answerSailorQuestion(rawQuestion: string): CoachAnswer {
  const normalized = (rawQuestion ?? '').toLowerCase().trim();

  if (!normalized) {
    return {
      ...FALLBACK_COACH_ANSWERS[0],
      matchedTopicId: 'fallback-empty',
    };
  }

  let bestTopic: (typeof SAILOR_COACH_QA_TOPICS)[number] | null = null;
  let bestScore = 0;

  for (const topic of SAILOR_COACH_QA_TOPICS) {
    let score = 0;
    for (const keyword of topic.keywords) {
      if (normalized.includes(keyword)) {
        // Multi-word or longer exact keywords get slightly higher specificity weight.
        score += keyword.includes(' ') ? 3 : keyword.length >= 6 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore > 0) {
    return {
      headline: bestTopic.headline,
      answer: bestTopic.answer,
      practicalTip: bestTopic.practicalTip,
      suggestedHref: bestTopic.suggestedHref,
      suggestedLabel: bestTopic.suggestedLabel,
      matchedTopicId: bestTopic.id,
    };
  }

  const hash = Array.from(normalized).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const fallback = FALLBACK_COACH_ANSWERS[hash % FALLBACK_COACH_ANSWERS.length];
  return {
    ...fallback,
    matchedTopicId: 'fallback-general',
  };
}

export function isValidYoutubeId(videoId: string): boolean {
  return YOUTUBE_ID_PATTERN.test(videoId);
}

export function buildYoutubeEmbedUrl(videoId: string, autoplay = true): string {
  if (!isValidYoutubeId(videoId)) {
    throw new Error(`Invalid YouTube video ID: ${videoId}`);
  }
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    autoplay: autoplay ? '1' : '0',
  });
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

export function buildYoutubeWatchUrl(videoId: string): string {
  if (!isValidYoutubeId(videoId)) {
    throw new Error(`Invalid YouTube video ID: ${videoId}`);
  }
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function getTrackById(trackId: string): CockpitTrack {
  return (
    BUFFETT_VOYAGE_TRACKS.find((track) => track.id === trackId) ?? BUFFETT_VOYAGE_TRACKS[0]
  );
}
