import type { LegHostRecord, LegHostTheme } from '@/types/leg-hosts';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import { getSiteUrl } from '@/lib/site-url';

export const LEG_HOST_THEMES: Array<{
  id: LegHostTheme;
  label: string;
  badgeLabel: string;
  description: string;
}> = [
  {
    id: 'family',
    label: 'Family Hosted Leg',
    badgeLabel: 'FAMILY HOSTED',
    description: 'Anchor a harbor week or easy coastal hop so cousins, siblings, and partners rally together.',
  },
  {
    id: 'friends',
    label: 'Friends Reunion Leg',
    badgeLabel: 'FRIENDS HOSTED',
    description: 'Claim a leg for your hometown, college, or ski/surf crew so everyone books the same dates.',
  },
  {
    id: 'colleagues-bots',
    label: 'Bots at Work (Colleague Leg)',
    badgeLabel: 'BOTS AT WORK • COLLEAGUES',
    description: 'AI agents ship code over Starlink from the cockpit by day; turquoise anchorages & 17:30 sundowners by night.',
  },
  {
    id: 'celebration',
    label: 'Milestone Celebration Leg',
    badgeLabel: 'CELEBRATION HOST',
    description: 'Birthdays, anniversaries, or a mid-fifties "live now" send-off anchored in an unforgettable bay.',
  },
];

export const SEEDED_LEG_HOSTS: LegHostRecord[] = [
  {
    id: 'seed-host-leg-6-family',
    voyageId: 'sb-to-amalfi-2027',
    legNumber: 6,
    hostName: 'Liam & Felicity (Miami Home Port)',
    theme: 'family',
    title: 'Brickell to Exumas Family Week',
    tagline:
      'Anchored around Liam & Felicity’s home port in Miami Brickell before crossing the Gulf Stream to Exuma sandbars and turquoise coves—extended family & friends jump right in!',
    createdAt: '2026-12-23T12:00:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-host-leg-10-bots',
    voyageId: 'sb-to-amalfi-2027',
    legNumber: 10,
    hostName: 'Kevin, Jeff & The AI Agent Fleet',
    theme: 'colleagues-bots',
    title: 'Bots at Work — Med Colleague Sprint',
    tagline:
      'Our flagship colleague & builder leg: autonomous AI agents push code over Starlink Maritime while we sail from Gibraltar to Ibiza and Palma de Mallorca—then hoist the Gin Pennant at 17:30.',
    botsAtWorkSummary:
      'Morning standups over Starlink Maritime (120+ Mbps), bots grinding PRs in the background, and Balearic cala swims every afternoon.',
    createdAt: '2026-12-24T12:00:00.000Z',
    isSeeded: true,
  },
];

export function getLegHostThemeMeta(theme: LegHostTheme) {
  return LEG_HOST_THEMES.find((t) => t.id === theme) ?? LEG_HOST_THEMES[0];
}

export function buildHostedLegShareMessage(
  host: LegHostRecord,
  originOverride?: string,
  legLabel?: string
): string {
  const isFlagship = !host.voyageId || host.voyageId === 'sb-to-amalfi-2027';
  const passage = isFlagship
    ? SAILOR_PASSAGES.find((p) => p.legNumber === host.legNumber)
    : undefined;
  const legTitle = legLabel
    ? `Leg ${host.legNumber} (${legLabel})`
    : passage
      ? `Leg ${passage.legNumber} (${passage.shortTitle} · ${passage.plannedWindowLabel})`
      : `Leg ${host.legNumber}`;
  const baseUrl = (originOverride || getSiteUrl()).replace(/\/+$/, '');
  const shareUrl = isFlagship
    ? `${baseUrl}/join?leg=${host.legNumber}`
    : `${baseUrl}/join?voyage=${encodeURIComponent(host.voyageId)}&leg=${host.legNumber}`;

  if (host.theme === 'colleagues-bots') {
    const sailingPhrase = isFlagship
      ? 'while we sail the Med and trade sundowners at anchor'
      : 'while we sail offshore and trade sundowners at anchor';
    return `We're hosting "${host.title}" on ${legTitle} aboard S/V Sur La Mer! AI agents stay busy over Starlink ${sailingPhrase}. Claim a spot with our crew: ${shareUrl}`;
  }

  return `${host.hostName} is hosting "${host.title}" on ${legTitle} aboard S/V Sur La Mer! Come join our circle on the water or meet us at anchor: ${shareUrl}`;
}
