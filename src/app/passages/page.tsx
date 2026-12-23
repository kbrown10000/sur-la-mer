import React, { Suspense } from 'react';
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
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] flex items-center justify-center p-8">
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] px-6 py-4 font-mono text-xs uppercase tracking-[0.18em] text-[#8C6B2C]">
            Loading Passage Chartroom...
          </div>
        </div>
      }
    >
      <PassagesWorkbenchClient />
    </Suspense>
  );
}
