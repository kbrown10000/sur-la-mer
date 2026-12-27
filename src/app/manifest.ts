import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'S/V Sur La Mer — Move the Blue Dot',
    short_name: 'Blue Dot',
    description:
      'Move the Blue Dot Around the Blue Dot: a 9,350 NM bluewater voyage aboard S/V Sur La Mer from Santa Barbara to the Amalfi Coast across 12 milestones.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    categories: ['navigation', 'travel', 'weather'],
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
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
    shortcuts: [
      {
        name: 'Route Studio',
        short_name: 'Voyages',
        description: 'Open the multi-destination Route Modeler and Offline Field Pack studio.',
        url: '/voyages',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Passage Dossier',
        short_name: 'Dossier',
        description: 'Open the printable cockpit passage briefing and offline dossier.',
        url: '/voyages/dossier',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: "Ship's Log",
        short_name: 'Logbook',
        description: 'Read dispatches and record offline-queued skipper check-ins.',
        url: '/logbook',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
