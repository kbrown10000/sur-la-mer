import type { Metadata } from 'next';
import PassagesWorkbenchClient from '@/components/passages/PassagesWorkbenchClient';
import { buildSocialMetadata } from '@/lib/social-metadata';

export const metadata: Metadata = buildSocialMetadata({
  title: 'The Passages | Sailor’s Seasonal Workbench — S/V Sur La Mer',
  ogTitle: 'The Passages — S/V Sur La Mer',
  description:
    'Interactive sailor’s passage workbench for S/V Sur La Mer: seasonal wind sliders, live point-of-sail trim, best departure dates, Pacific coastal cruising with 3-day stretches vs. Atlantic bluewater crossings, landfall options, and loose anchorage rhythm planner.',
  ogDescription:
    'Seasonal wind sliders, point-of-sail trim, weather windows & GPX exports across 11 legs (9,350 NM).',
  path: '/passages',
  imagePath: '/og/passages.jpg',
  imageAlt: "The Passages — Sailor's Seasonal Wind & Routing Workbench for S/V Sur La Mer",
});

export default function PassagesPage() {
  return <PassagesWorkbenchClient />;
}
