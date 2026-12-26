import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import VoyageModelerClient from '@/components/voyages/VoyageModelerClient';
import { buildSocialMetadata } from '@/lib/social-metadata';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Route Modeler | Multi-Destination Voyages & Corridors — S/V Sur La Mer',
  ogTitle: 'Multi-Destination Route Modeler — S/V Sur La Mer',
  description:
    'Model and compare multi-destination sailing routes for S/V Sur La Mer across 50 ports and 70 maritime corridors: Santa Barbara to Hawaii, Tahiti & Fiji, Gibraltar to Sicily, Greece & Croatia, Full Caribbean island-hopping, Maine to Greenland, and Lake Ontario (NOAA: Lake America) via Seaway or Erie–Oswego.',
  ogDescription:
    'Interactive multi-destination route modeler with bridge/depth/lock feasibility, multi-season layovers, 2026 tolls, and Multi-Leg GPX 1.1 export.',
  path: '/voyages',
  imagePath: '/og/passages.jpg',
  imageAlt: 'Multi-Destination Route Modeler & Scenario Comparator for S/V Sur La Mer',
});

export default function VoyagesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] flex items-center justify-center p-8">
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] px-6 py-4 font-mono text-xs uppercase tracking-[0.18em] text-[#8C6B2C]">
            Loading Multi-Destination Route Modeler...
          </div>
        </div>
      }
    >
      <VoyageModelerClient />
    </Suspense>
  );
}
