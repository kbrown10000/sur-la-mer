import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'S/V Sur La Mer — Move the Blue Dot',
    short_name: 'Blue Dot',
    description:
      'Move the Blue Dot Around the Blue Dot: a 9,350 NM bluewater voyage aboard S/V Sur La Mer from Santa Barbara to the Amalfi Coast across 12 milestones.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F2F4E7',
    theme_color: '#09384E',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
