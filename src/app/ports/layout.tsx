import type { Metadata } from 'next';
import { buildSocialMetadata } from '@/lib/social-metadata';

export const metadata: Metadata = buildSocialMetadata({
  title: '12 Major Voyage Milestones & 36+ Anchorages | S/V Sur La Mer',
  ogTitle: '12 Voyage Milestones — S/V Sur La Mer',
  description:
    'Explore all 12 canonical ports and 36+ verified anchorages along S/V Sur La Mer’s 9,350 NM voyage from Santa Barbara to Italy’s Amalfi Coast—with passport stamps, sailor pilotage, festivals, and harborfront stays.',
  ogDescription:
    'Santa Barbara, Cabo, Zihuatanejo, Costa Rica, Panama, Exumas, Bermuda, Azores, Gibraltar, Mallorca & Amalfi.',
  path: '/ports',
  imagePath: '/og/ports.jpg',
  imageAlt: '12 Major Voyage Milestones & 36+ Anchorages — S/V Sur La Mer',
});

export default function PortsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
