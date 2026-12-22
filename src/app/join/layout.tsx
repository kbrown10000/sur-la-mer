import type { Metadata } from 'next';
import { buildSocialMetadata } from '@/lib/social-metadata';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Claim a Berth or Harbor Rendezvous | S/V Sur La Mer RSVP',
  ogTitle: 'Claim a Berth — S/V Sur La Mer',
  description:
    'Join Jeff Burton and Kevin Brown aboard S/V Sur La Mer—sign up for an offshore sailing leg or fly in to meet the yacht at one of 12 iconic harbors between Santa Barbara and Italy.',
  ogDescription:
    'Sail an offshore passage or fly in for harbor days & sundowners across 12 milestones. Berths open!',
  path: '/join',
  imagePath: '/og/join.jpg',
  imageAlt: 'Claim a Berth or Harbor Visit — S/V Sur La Mer RSVP',
});

export default function JoinLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
