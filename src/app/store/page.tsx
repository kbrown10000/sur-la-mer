import type { Metadata } from 'next';
import { buildSocialMetadata } from '@/lib/social-metadata';
import BlueDotStoreClient from '@/components/store/BlueDotStoreClient';

export const metadata: Metadata = buildSocialMetadata({
  title: 'The Blue Dot Store • Live Your Best Life Now • S/V Sur La Mer',
  ogTitle: 'The Blue Dot Store — Live Your Best Life Now',
  description:
    'Small-batch voyage apparel & sailor gear for S/V Sur La Mer: the flagship "Tethered by Starlink" Jeff, Kevin & AI Agents tee, hand-woven "Baja Sol" Mexican straw hats, UPF sun hoodies, soft dry bags, and our Custom Crew Tee Studio.',
  ogDescription:
    'Tethered by Starlink tees, hand-woven Baja Sol Mexican straw hats & sailor gear for 9,350 NM aboard S/V Sur La Mer. Pack your Sea Bag for Batch 01.',
  path: '/store',
  imagePath: '/og/store.jpg',
  imageAlt: 'The Blue Dot Store — Live Your Best Life Now aboard S/V Sur La Mer',
});

export default function BlueDotStorePage() {
  return <BlueDotStoreClient />;
}
