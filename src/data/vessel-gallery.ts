export type VesselPhotoCategory = 'below-deck' | 'under-sail' | 'at-anchor';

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
  category: VesselPhotoCategory;
}

export const VESSEL_GALLERY_PHOTOS: VesselPhoto[] = [
  {
    id: 'saloon-below-deck',
    src: '/images/vessel/saloon-below-deck.jpg',
    alt: 'Kevin standing inside S/V Sur La Mer’s sunlit teak main saloon beside the full-length starboard galley, cream U-shaped leather settee, folding teak dining table, and open doorway to the forward owner’s stateroom',
    kicker: 'BELOW DECK · MAIN SALOON & GALLEY',
    title: 'Sunlit Teak Saloon & Starboard Galley',
    caption:
      'Step down the companionway into warm varnished teak, a full-length longitudinal sea galley running the entire starboard side of the saloon, U-shaped cream leather dinette opposite, and the forward owner’s island stateroom just beyond the bulkhead.',
    location: 'Aboard S/V Sur La Mer · Main Saloon',
    orientation: 'wide',
    objectPosition: '46% 36%',
    category: 'below-deck',
  },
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
    category: 'at-anchor',
  },
  {
    id: 'spinnaker-sleigh-ride',
    src: '/images/vessel/spinnaker-sleigh-ride.jpg',
    alt: 'View from S/V Sur La Mer’s helm flying her blue-and-white asymmetrical cruising spinnaker over sparkling blue swells with teak deck, red sheet on electric winch, and Raymarine instruments',
    kicker: 'FULL PRESS · ASYMMETRICAL SPINNAKER',
    title: 'Downwind Sleigh Ride Under Spinnaker',
    caption:
      'Blue-and-white cruising spinnaker pulling hard off the bow, red sheet loaded on the primary winch, paddleboards lashed to the lifelines, and teak rails skimming blue water.',
    location: 'Santa Barbara Channel · Under Sail',
    orientation: 'portrait',
    objectPosition: '50% 42%',
    category: 'under-sail',
  },
  {
    id: 'helm-santa-barbara-channel',
    src: '/images/vessel/helm-santa-barbara-channel.jpg',
    alt: 'Helmsman steering S/V Sur La Mer underway across crisp blue Pacific swells with the Santa Ynez Mountains behind',
    kicker: 'UNDERWAY · OFFSHORE HELM',
    title: 'At the Wheel Off Santa Barbara',
    caption:
      'Crossing the Santa Barbara Channel with the Santa Ynez range astern—the view that replaces glowing dual monitors.',
    location: "Santa Barbara Channel · 34°20'N",
    orientation: 'landscape',
    objectPosition: '54% 24%',
    category: 'under-sail',
  },
  {
    id: 'turquoise-cove-bluff',
    src: '/images/vessel/turquoise-cove-bluff.jpg',
    alt: 'S/V Sur La Mer anchored in crystal-clear turquoise water over kelp beds beneath dramatic cliffs, viewed from a wildflower bluff with a young crew member and Lewy the pug looking down at the boat',
    kicker: 'ANCHORED IN TURQUOISE · CHANNEL ISLANDS',
    title: 'Emerald Kelp & Crystal Water',
    caption:
      'Looking down from the wildflower bluff onto S/V Sur La Mer floating in luminous turquoise water—with the whole cove, trail, and shoreline to ourselves.',
    location: 'Channel Islands National Park',
    orientation: 'portrait',
    objectPosition: '50% 44%',
    category: 'at-anchor',
  },
  {
    id: 'dinghy-beach-cove',
    src: '/images/vessel/dinghy-beach-cove.jpg',
    alt: 'Inflatable dinghy pulled onto an empty sandy cove beach framed by dramatic coastal headlands with S/V Sur La Mer anchored peacefully out in the bay',
    kicker: 'DINGHY ASHORE · PRIVATE COVE',
    title: 'Empty Beach, Boat Out on the Hook',
    caption:
      'Five-minute dinghy ride from the stern davits onto an untouched crescent of sand—no roads, no crowds, just warm sun and S/V Sur La Mer waiting in the bay.',
    location: 'Channel Islands · Beach Landing',
    orientation: 'wide',
    objectPosition: '50% 56%',
    category: 'at-anchor',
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
    category: 'under-sail',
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
    category: 'at-anchor',
  },
  {
    id: 'aft-deck-davits-watch',
    src: '/images/vessel/aft-deck-davits-watch.jpg',
    alt: 'View looking aft under S/V Sur La Mer’s navy bimini past the West Marine inflatable dinghy suspended in stainless stern davits with crew in a red Gill jacket',
    kicker: 'STERN DAVITS & TENDER · READY TO EXPLORE',
    title: 'Bimini Shade, Davits & Tender',
    caption:
      'West Marine inflatable tender hoisted cleanly in stainless stern davits, rail grill ready, and an entire bay to ourselves.',
    location: 'Channel Islands Anchorage',
    orientation: 'wide',
    objectPosition: '42% 45%',
    category: 'at-anchor',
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
    category: 'at-anchor',
  },
];

export const VESSEL_PHOTO_MAP = Object.fromEntries(
  VESSEL_GALLERY_PHOTOS.map((photo) => [photo.id, photo])
) as Record<string, VesselPhoto>;
