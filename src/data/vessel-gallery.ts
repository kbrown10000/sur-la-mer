export interface VesselPhoto {
  id: string;
  src: string;
  alt: string;
  kicker: string;
  title: string;
  caption: string;
  location: string;
  orientation: 'portrait' | 'landscape' | 'wide';
  objectPosition: string;
}

export const VESSEL_GALLERY_PHOTOS: VesselPhoto[] = [
  {
    id: 'sur-la-mer-slip',
    src: '/images/vessel/sur-la-mer-slip.jpg',
    alt: 'S/V Sur La Mer moored in Santa Barbara Harbor showing her deep navy hull, gold cove stripe, and bow rig against blue sky',
    kicker: 'THE VESSEL · FLAGSHIP',
    title: 'S/V Sur La Mer in Her Slip',
    caption:
      'Deep pelagic-navy hull, gold cove stripe, and offshore furling rig resting in Santa Barbara Harbor before the lines come off for good.',
    location: 'Santa Barbara Harbor, CA',
    orientation: 'portrait',
    objectPosition: '50% 52%',
  },
  {
    id: 'helm-santa-barbara-channel',
    src: '/images/vessel/helm-santa-barbara-channel.jpg',
    alt: 'Helmsman steering S/V Sur La Mer underway across crisp blue Pacific swells with the Santa Ynez Mountains behind',
    kicker: 'UNDERWAY · OFFSHORE HELM',
    title: 'At the Wheel Off Santa Barbara',
    caption:
      'Crossing the Santa Barbara Channel with the Santa Ynez range astern—the view that replaces glowing dual monitors.',
    location: 'Santa Barbara Channel · 34°20\'N',
    orientation: 'landscape',
    objectPosition: '54% 24%',
  },
  {
    id: 'cockpit-brunch-channel-islands',
    src: '/images/vessel/cockpit-brunch-channel-islands.jpg',
    alt: 'Crew relaxing around S/V Sur La Mer’s varnished teak cockpit table laden with fresh pineapple, berries, grapes, and bloody marys beneath rugged Channel Islands cliffs',
    kicker: 'HARBOR RENDEZVOUS · AT ANCHOR',
    title: 'Channel Islands Cockpit Brunch',
    caption:
      'Fresh pineapple, berries, and bloody marys on the varnished teak cockpit table beneath sheer volcanic island bluffs.',
    location: 'Channel Islands, California',
    orientation: 'landscape',
    objectPosition: '50% 38%',
  },
  {
    id: 'helm-joy-underway',
    src: '/images/vessel/helm-joy-underway.jpg',
    alt: 'Smiling crew member in a navy and red Helly Hansen offshore foul-weather jacket at the helm on open ocean water',
    kicker: 'WHY WE GO · LIVE NOW',
    title: 'Pure Saltwater Joy on Watch',
    caption:
      'Foul-weather gear on, open Pacific behind the transom, and zero calendar invites within twenty nautical miles.',
    location: 'Offshore California Coast',
    orientation: 'portrait',
    objectPosition: '50% 22%',
  },
  {
    id: 'aft-deck-davits-watch',
    src: '/images/vessel/aft-deck-davits-watch.jpg',
    alt: 'View looking aft under S/V Sur La Mer’s navy bimini past the West Marine inflatable dinghy suspended in stainless stern davits with crew in a red Gill jacket',
    kicker: 'STERN DAVITS & TENDER · READY TO EXPLORE',
    title: 'Bimini Shade, Davits & Tender',
    caption:
      'West Marine inflatable tender hoisted cleanly in stainless stern davits, magma rail grill ready, and an entire bay to ourselves.',
    location: 'Channel Islands Anchorage',
    orientation: 'wide',
    objectPosition: '42% 45%',
  },
  {
    id: 'sur-la-mer-anchored-cove',
    src: '/images/vessel/sur-la-mer-anchored-cove.jpg',
    alt: 'S/V Sur La Mer swinging peacefully on the hook alone in a glassy blue Pacific cove viewed from a coastal island bluff',
    kicker: 'ON THE HOOK · SOLITUDE',
    title: 'One Boat, Endless Horizon',
    caption:
      'Swinging quietly on the anchor in a glassy coastal cove—the exact moment the blue dot leaves the house behind.',
    location: 'California Coastal Anchorage',
    orientation: 'wide',
    objectPosition: '46% 48%',
  },
];

export const VESSEL_PHOTO_MAP = Object.fromEntries(
  VESSEL_GALLERY_PHOTOS.map((photo) => [photo.id, photo])
) as Record<string, VesselPhoto>;
