/**
 * Home Port: The Family — Kevin's crew ashore & aboard.
 * First names only (family privacy preference). Set `name` on a son to show it;
 * when `name` is null the card falls back to its `label`.
 */
export interface HomePortMember {
  id: string;
  name: string | null;
  label: string;
  role: string;
  aboard: string;
}

export const HOME_PORT_PHOTO = {
  src: '/images/family/home-port-family.jpg',
  alt: 'Kevin, Sharla, Liam and Ashton taking a lakeside selfie at golden-hour sunset, pine forest and calm water behind them',
  caption: 'Golden hour on the lake, July 2026. The whole home-port watch, all present and accounted for.',
} as const;

export const SHARLA_UNDERWAY_PHOTO = {
  src: '/images/family/sharla-underway.jpg',
  alt: 'Sharla smiling under the dodger aboard S/V Sur La Mer in her foul-weather jacket and cap, holding the ship pug in a life vest',
  caption: 'Sharla & the ship’s pug on cockpit watch aboard S/V Sur La Mer — foulies zipped, PFD buckled.',
} as const;

export const HOME_PORT_MEMBERS: readonly HomePortMember[] = [
  {
    id: 'kevin',
    name: 'Kevin',
    label: 'Skipper',
    role: 'Skipper & Navigator',
    aboard: 'Plots the 9,350 NM, runs the Starlink weather routing, and owns every dad joke on the VHF.',
  },
  {
    id: 'sharla',
    name: 'Sharla',
    label: 'First Mate',
    role: 'First Mate & Harbor Commander',
    aboard: 'Rules the galley and the shore-side logistics, spots the best anchorage beach bars, and sets the official sunset-toast schedule.',
  },
  {
    id: 'liam',
    name: 'Liam',
    label: 'The Elder Deckhand',
    role: 'Foredeck & Heavy Lifting',
    aboard: 'Hauls the spinnaker, grinds winches on demand, and leads every dinghy-run expedition for provisions.',
  },
  {
    id: 'ashton',
    name: 'Ashton',
    label: 'The Junior Deckhand',
    role: 'Lookout & Line Handler',
    aboard: 'Sharpest eyes on watch, chief line-handler in the Panama locks, and first one off the swim ladder.',
  },
] as const;

export function displayName(member: HomePortMember): string {
  return member.name ?? member.label;
}
