import { getSiteUrl } from '@/lib/site-url';

export const KEVIN_INVITE_QUOTE_PARTS = {
  beforeWhy:
    'The longer life runs, the easier it is to drift—like a poorly prompted agentic session whose original ',
  why: 'why',
  afterWhy:
    ' gets buried under providing, climbing, and whatever addiction catches you: drugs, work, running, Facebook. This voyage is an invitation to old friends—my ocean people. The blue dot has gravity. Come sail a leg, and reconnect with each other, the ocean, and nature.',
} as const;

export const KEVIN_INVITE_QUOTE_TEXT = `${KEVIN_INVITE_QUOTE_PARTS.beforeWhy}${KEVIN_INVITE_QUOTE_PARTS.why}${KEVIN_INVITE_QUOTE_PARTS.afterWhy}`;

export const KEVIN_INVITE_ATTRIBUTION = 'Kevin Brown';

export const KEVIN_INVITE_VOYAGE_TAGLINE =
  'S/V Sur La Mer · 9,350 NM Santa Barbara to Italy (Oct 2027 – Aug 2028)';

export interface BuildInviteShareOptions {
  origin?: string;
  path?: string;
}

/**
 * Resolves a shareable live URL, falling back to the canonical production URL
 * when invoked on localhost or without an explicit https origin.
 */
export function resolveShareOrigin(origin?: string): string {
  const candidate = origin?.trim().replace(/\/+$/, '');
  if (candidate && candidate.startsWith('https://')) {
    return candidate;
  }
  return getSiteUrl();
}

/**
 * Builds a ready-to-paste text/email invitation pairing Kevin's quote with
 * the voyage tagline and canonical URL.
 */
export function buildInviteShareText(options: BuildInviteShareOptions = {}): string {
  const baseOrigin = resolveShareOrigin(options.origin);
  const rawPath = options.path?.trim() ?? '';
  const normalizedPath =
    rawPath && rawPath !== '/'
      ? rawPath.startsWith('/')
        ? rawPath
        : `/${rawPath}`
      : '';
  const shareUrl = `${baseOrigin}${normalizedPath}`;

  return [
    `“${KEVIN_INVITE_QUOTE_TEXT}”`,
    `— ${KEVIN_INVITE_ATTRIBUTION}`,
    '',
    KEVIN_INVITE_VOYAGE_TAGLINE,
    shareUrl,
  ].join('\n');
}
