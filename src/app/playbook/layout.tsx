import type { Metadata } from 'next';
import { buildSocialMetadata } from '@/lib/social-metadata';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Bluewater Voyage Playbooks | S/V Sur La Mer',
  ogTitle: 'Bluewater Playbooks — S/V Sur La Mer',
  description:
    'Five honest offshore playbooks for S/V Sur La Mer: Dual-Hurricane Avoidance, Panama Canal Transit, Iberian Orca Advisory, Schengen 90/180 Clock, and Soft-Duffel Family Packing.',
  ogDescription:
    'Hurricane windows, Panama Canal transit, Iberian orca routing, Schengen 90/180 clock & packing checklists.',
  path: '/playbook',
  imagePath: '/og/playbook.jpg',
  imageAlt: 'Bluewater Voyage Playbooks — Hurricanes, Panama Canal & Schengen',
});

export default function PlaybookLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
