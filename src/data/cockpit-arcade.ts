import type { CanonicalPortSlug } from '@/types/ports';
import type { NauticalSoundId } from '@/lib/nautical-audio';

export const PORT_TIMEZONE_MAP: Record<CanonicalPortSlug, { timeZone: string; tzLabel: string }> = {
  'santa-barbara': { timeZone: 'America/Los_Angeles', tzLabel: 'Pacific' },
  'cabo-san-lucas': { timeZone: 'America/Mazatlan', tzLabel: 'Baja' },
  zihuatanejo: { timeZone: 'America/Mexico_City', tzLabel: 'Mexico Central' },
  'costa-rica': { timeZone: 'America/Costa_Rica', tzLabel: 'Central America' },
  'panama-san-blas': { timeZone: 'America/Panama', tzLabel: 'Panama' },
  'grand-cayman': { timeZone: 'America/Cayman', tzLabel: 'Western Caribbean' },
  'exuma-cays': { timeZone: 'America/Nassau', tzLabel: 'Bahamas' },
  bermuda: { timeZone: 'Atlantic/Bermuda', tzLabel: 'Atlantic' },
  'horta-azores': { timeZone: 'Atlantic/Azores', tzLabel: 'Azores' },
  gibraltar: { timeZone: 'Europe/Gibraltar', tzLabel: 'Strait of Gibraltar' },
  mallorca: { timeZone: 'Europe/Madrid', tzLabel: 'Balearics' },
  'amalfi-italy': { timeZone: 'Europe/Rome', tzLabel: 'Italy' },
};

export const PORT_BUFFETT_TRACK_MAP: Record<CanonicalPortSlug, string> = {
  'santa-barbara': 'son-of-a-son-of-a-sailor',
  'cabo-san-lucas': 'margaritaville',
  zihuatanejo: 'changes-in-latitudes',
  'costa-rica': 'changes-in-latitudes',
  'panama-san-blas': 'boat-drinks',
  'grand-cayman': 'fins',
  'exuma-cays': 'a-pirate-looks-at-forty',
  bermuda: 'boat-drinks',
  'horta-azores': 'volcano',
  gibraltar: 'son-of-a-son-of-a-sailor',
  mallorca: 'come-monday',
  'amalfi-italy': 'cheeseburger-in-paradise',
};

export const PORT_ROULETTE_PITCHES: Record<CanonicalPortSlug, string> = {
  'santa-barbara':
    'Start at Mile Zero: watch the dock lines drop, toast the Channel Islands, and tell your boss you are "working remotely."',
  'cabo-san-lucas':
    'Short nonstop flight, warm Baja sun, breaching humpbacks, and an anchor drop within sight of Land’s End.',
  zihuatanejo:
    'Barefoot fishing-village charm, glassy morning water, and zero high-rise resorts blocking the sunset.',
  'costa-rica':
    'Howler monkeys as your alarm clock, emerald jungle coves, and warm Pacific swims before breakfast.',
  'panama-san-blas':
    'Transit the Panama Canal locks, then reward your biceps with 365 powder-white San Blas islands.',
  'grand-cayman':
    'Crystal reef snorkels by lunch, dark rum swizzles by 17:30, and easy international flights right to the marina.',
  'exuma-cays':
    'Electric-turquoise sandbars so bright they look Photoshopped, swimming pigs, and the smoothest island-hopping on Earth.',
  bermuda:
    'Pink sand, Goslings Dark ’n Stormys, and the legendary launching pad before the big Atlantic push.',
  'horta-azores':
    'Paint our mural on the Horta seawall, raise a gin & tonic at Peter Café Sport, and stare straight up at Mount Pico.',
  gibraltar:
    'Sail between two continents, dodge Barbary macaques on the Rock, and toast entering the Mediterranean.',
  mallorca:
    'Limestone calas, Tramuntana peaks, and long Spanish tapas dinners that start well past Cruiser’s Midnight.',
  'amalfi-italy':
    'The 9,350 NM grand finale—cliffside pastel villages, chilled limoncello, and bragging rights for the next thirty years.',
};

export type CrewRankId =
  | 'green-flash-spotter'
  | 'ice-locker-admiral'
  | 'lazarette-lord'
  | 'bowline-baron'
  | 'blender-commander'
  | 'night-watch-navigator';

export interface CrewRankProfile {
  id: CrewRankId;
  title: string;
  callsign: string;
  motto: string;
  description: string;
  officialDuties: string[];
  recommendedPort: CanonicalPortSlug;
  themeTrackId: string;
}

export interface CrewQuizOption {
  id: string;
  label: string;
  rankId: CrewRankId;
}

export interface CrewQuizQuestion {
  id: string;
  prompt: string;
  options: CrewQuizOption[];
}

export const CREW_RANK_PROFILES: Record<CrewRankId, CrewRankProfile> = {
  'green-flash-spotter': {
    id: 'green-flash-spotter',
    title: 'Chief Green-Flash Spotter',
    callsign: 'EMERALD-01',
    motto: 'First on the foredeck, last to admit it was just lens flare.',
    description:
      'You live for golden hour, dramatic horizon photos, and rallying the entire cockpit to hush for two full seconds at 17:30 sharp.',
    officialDuties: [
      'Sound the 17:30 Sunset Conch with full theatrical commitment',
      'Declare whether a Green Flash officially occurred (your ruling is final)',
      'Claim the best beanbag spot on the bow before sunset',
    ],
    recommendedPort: 'cabo-san-lucas',
    themeTrackId: 'changes-in-latitudes',
  },
  'ice-locker-admiral': {
    id: 'ice-locker-admiral',
    title: 'Admiral of the Ice Locker',
    callsign: 'FROSTY-49',
    motto: 'Warm drinks are a maritime emergency.',
    description:
      'While others argue over sail trim, you safeguard the single most precious resource in the tropics: cold limes, chilled tumblers, and intact ice.',
    officialDuties: [
      'Enforce strict freezer-lid discipline under 10 seconds flat',
      'Guard the insulated tumblers during 20-degree tacking maneuvers',
      'Pair every harbor arrival with its regional Sundowner pour',
    ],
    recommendedPort: 'exuma-cays',
    themeTrackId: 'boat-drinks',
  },
  'lazarette-lord': {
    id: 'lazarette-lord',
    title: 'Lord of the Lazarette',
    callsign: 'ZIPTIE-7',
    motto: 'If it rattles, squeaks, or leaks, I have a spare in Locker B.',
    description:
      'Calm, practical, and mildly obsessed with headlamps and spare impellers. Skippers weep tears of joy when you step onto the dock.',
    officialDuties: [
      'Locate any mysterious brass fitting in under 90 seconds',
      'Politely confiscate hard-shell roller suitcases at the gangway',
      'Lead the Panama Canal line-handling warmups',
    ],
    recommendedPort: 'panama-san-blas',
    themeTrackId: 'son-of-a-son-of-a-sailor',
  },
  'bowline-baron': {
    id: 'bowline-baron',
    title: 'Baron of the Bowline',
    callsign: 'KNOT-PRO',
    motto: 'The rabbit comes out of the hole, around the tree, and drinks rum.',
    description:
      'You love learning the ropes—literally—and secretly enjoy tying a dinghy painter so cleanly that neighboring cruisers nod in respect.',
    officialDuties: [
      'Tie every dock line and dinghy painter with textbook flair',
      'Call out "Gybe-ho!" two seconds earlier than strictly necessary',
      'Coach nervous first-timers through their first helm turn',
    ],
    recommendedPort: 'horta-azores',
    themeTrackId: 'volcano',
  },
  'blender-commander': {
    id: 'blender-commander',
    title: 'Commander of the Cockpit Vibe',
    callsign: 'PARROT-5',
    motto: 'Set the anchor, queue the Buffett, hoist the Gin Pennant.',
    description:
      'Chief diplomat of every anchorage. Within fifteen minutes of splashing the dinghy, you have invited two neighboring boats over and started a sing-along.',
    officialDuties: [
      'Curate the sunset acoustic Jimmy Buffett volume (no booming bass)',
      'Hand out S/V Sur La Mer Cruiser Boat Cards on the beach',
      'Keep morale undefeated on calm motoring days',
    ],
    recommendedPort: 'amalfi-italy',
    themeTrackId: 'margaritaville',
  },
  'night-watch-navigator': {
    id: 'night-watch-navigator',
    title: 'Grand Navigator of the 02:00 Watch',
    callsign: 'STARLIGHT-2',
    motto: 'Bioluminescent dolphins beat sleep every single time.',
    description:
      'Quietly fearless, caffeinated, and enchanted by midnight stars and clean radar plots. You treat a 02:00 helm shift like front-row theater.',
    officialDuties: [
      'Log immaculate barometer readings and witty Captain’s Log notes',
      'Spot pods of whales and glowing bow-wave dolphins before sunrise',
      'Brew fresh coffee five minutes before the next watch wakes up',
    ],
    recommendedPort: 'bermuda',
    themeTrackId: 'a-pirate-looks-at-forty',
  },
};

export const CREW_RANK_QUESTIONS: readonly CrewQuizQuestion[] = [
  {
    id: 'q-suitcase',
    prompt: 'A friend arrives at the dock rolling a giant hard-shell suitcase. What is your move?',
    options: [
      {
        id: 'a',
        label: 'Hand them a soft duffel and store the suitcase in a dock locker with surgical precision.',
        rankId: 'lazarette-lord',
      },
      {
        id: 'b',
        label: 'Pour them a welcome drink first so the duffel-repack feels like a beach party.',
        rankId: 'blender-commander',
      },
      {
        id: 'c',
        label: 'Offer to lash it to the dinghy with a decorative double bowline just to show off.',
        rankId: 'bowline-baron',
      },
      {
        id: 'd',
        label: 'Ask immediately if they packed extra limes inside it.',
        rankId: 'ice-locker-admiral',
      },
    ],
  },
  {
    id: 'q-0200',
    prompt: 'It is 02:00 on night watch and something splashes near the bow. Your reaction?',
    options: [
      {
        id: 'a',
        label: 'Smile—bioluminescent dolphins racing the hull are why we sailed out here.',
        rankId: 'night-watch-navigator',
      },
      {
        id: 'b',
        label: 'Check the AIS screen, trim the jib two inches, and log the exact coordinates.',
        rankId: 'lazarette-lord',
      },
      {
        id: 'c',
        label: 'Whisper "Fins to the left, fins to the right" and queue Jimmy Buffett for sunrise.',
        rankId: 'blender-commander',
      },
      {
        id: 'd',
        label: 'Grab the binoculars immediately—sunset and wildlife watch never sleeps.',
        rankId: 'green-flash-spotter',
      },
    ],
  },
  {
    id: 'q-anchor',
    prompt: 'The anchor sets solidly on the very first try in turquoise Exumas water. Next step?',
    options: [
      {
        id: 'a',
        label: 'Hoist the Gin Pennant and check the ice supply immediately.',
        rankId: 'ice-locker-admiral',
      },
      {
        id: 'b',
        label: 'Cue "Margaritaville" at respectful acoustic volume and wave to the next boat.',
        rankId: 'blender-commander',
      },
      {
        id: 'c',
        label: 'Set the snubber line with a rolling hitch so the chain stays silent all night.',
        rankId: 'bowline-baron',
      },
      {
        id: 'd',
        label: 'Check the exact sunset azimuth so everyone has clear western sightlines.',
        rankId: 'green-flash-spotter',
      },
    ],
  },
  {
    id: 'q-job',
    prompt: 'Pick your dream unofficial title aboard S/V Sur La Mer:',
    options: [
      {
        id: 'a',
        label: 'Keeper of the Conch & Golden-Hour Photographer',
        rankId: 'green-flash-spotter',
      },
      {
        id: 'b',
        label: 'Chief Midnight Helmsman & Star Chart Reader',
        rankId: 'night-watch-navigator',
      },
      {
        id: 'c',
        label: 'Galley Mixologist & Cold-Drink Guardian',
        rankId: 'ice-locker-admiral',
      },
      {
        id: 'd',
        label: 'Knot Perfectionist & Foredeck Tactician',
        rankId: 'bowline-baron',
      },
    ],
  },
  {
    id: 'q-galley',
    prompt: 'The boat heels 18 degrees right as lunch hits the cockpit table. You:',
    options: [
      {
        id: 'a',
        label: 'Catch the bowl with one hand and calmly keep steering with the other.',
        rankId: 'night-watch-navigator',
      },
      {
        id: 'b',
        label: 'Save the drinks first—gravity can have the potato chips.',
        rankId: 'ice-locker-admiral',
      },
      {
        id: 'c',
        label: 'Already put non-slip mats under every plate ten minutes ago.',
        rankId: 'lazarette-lord',
      },
      {
        id: 'd',
        label: 'Laugh loudly and call it "sporty dining with a million-dollar ocean view."',
        rankId: 'blender-commander',
      },
    ],
  },
] as const;

export interface HornSignalMeta {
  id: NauticalSoundId;
  codeLabel: string;
  title: string;
  officialRule: string;
  coachTranslation: string;
  durationBadge: string;
}

export const HORN_SIGNALS: readonly HornSignalMeta[] = [
  {
    id: 'one-short',
    codeLabel: '1 SHORT BLAST',
    title: 'Altering Course to Starboard',
    officialRule: 'COLREGs Rule 34(a): "I am altering my course to starboard (right)."',
    coachTranslation: 'I am turning right—please stop steering directly at my bowsprit.',
    durationBadge: '1.0s',
  },
  {
    id: 'two-short',
    codeLabel: '2 SHORT BLASTS',
    title: 'Altering Course to Port',
    officialRule: 'COLREGs Rule 34(a): "I am altering my course to port (left)."',
    coachTranslation: 'Turning left! Hold your nachos and wave politely.',
    durationBadge: '1.1s',
  },
  {
    id: 'three-short',
    codeLabel: '3 SHORT BLASTS',
    title: 'Operating Astern Propulsion',
    officialRule: 'COLREGs Rule 34(a): "I am operating astern propulsion (reverse)."',
    coachTranslation: 'We are backing into a tight slip while forty strangers watch from the café.',
    durationBadge: '1.5s',
  },
  {
    id: 'five-short',
    codeLabel: '5 RAPID BLASTS',
    title: 'Danger / Doubt Signal',
    officialRule: 'COLREGs Rule 34(d): "Your intentions are unclear—danger of collision."',
    coachTranslation: 'Universal maritime translation: "Hey! What on Earth are you doing?!"',
    durationBadge: '1.7s',
  },
  {
    id: 'eight-bells',
    codeLabel: '8 SHIP’S BELLS',
    title: 'Watch Change Salute',
    officialRule: 'Four paired bell strikes marking the end of a 4-hour offshore watch.',
    coachTranslation: 'Sweet freedom! Hand over the helm, grab a mug, and hit your bunk.',
    durationBadge: '3.2s',
  },
  {
    id: 'foghorn',
    codeLabel: 'PROLONGED BLAST',
    title: 'Coastal Foghorn',
    officialRule: 'COLREGs Rule 35: Power-driven vessel making way in restricted visibility.',
    coachTranslation: 'Santa Barbara marine layer is thick as clam chowder—here we come.',
    durationBadge: '2.1s',
  },
  {
    id: 'sunset-conch',
    codeLabel: '17:30 CONCH',
    title: 'Sunset Green-Flash Salute',
    officialRule: 'Cruiser tradition: Sounded the moment the sun touches the horizon.',
    coachTranslation: 'Chores are officially canceled. Hoist the Gin Pennant and watch the rim.',
    durationBadge: '1.7s',
  },
] as const;

export interface DeckChallengeRound {
  id: string;
  situation: string;
  soundId?: NauticalSoundId;
  options: { id: string; label: string; isCorrect: boolean; coachReaction: string }[];
}

export const TEN_MINUTE_DECK_CHALLENGES: readonly DeckChallengeRound[] = [
  {
    id: 'dc-five-blasts',
    situation: 'A huge ferry in the harbor blasts FIVE rapid horn bursts while staring straight at your dinghy. What does that mean?',
    soundId: 'five-short',
    options: [
      {
        id: 'a',
        label: 'They love your straw hat and are cheering you on.',
        isCorrect: false,
        coachReaction: 'Flattering, but no—five blasts is maritime for "MOVE OUT OF MY WAY!"',
      },
      {
        id: 'b',
        label: 'Danger / doubt signal—clear their path immediately!',
        isCorrect: true,
        coachReaction: 'Spot on! Rule of Gross Tonnage: the 400-foot ferry always wins.',
      },
      {
        id: 'c',
        label: 'Happy hour just started on their lido deck.',
        isCorrect: false,
        coachReaction: 'Only if your definition of happy hour is dodging a steel bow.',
      },
    ],
  },
  {
    id: 'dc-gybe',
    situation: 'The skipper suddenly gets very polite and yells "GYBE-HO!" What do you do first?',
    options: [
      {
        id: 'a',
        label: 'Stand up tall on the cockpit bench to get a better view.',
        isCorrect: false,
        coachReaction: 'Ouch. The aluminum boom always wins a headbutt contest.',
      },
      {
        id: 'b',
        label: 'Keep your head well below boom height and hold onto a solid handhold.',
        isCorrect: true,
        coachReaction: 'Textbook! Forehead intact, beverage unspilled—welcome to the crew.',
      },
      {
        id: 'c',
        label: 'Untie the nearest shiny rope to see what happens.',
        isCorrect: false,
        coachReaction: 'Never pull a mystery line unless you want the sail in your lap.',
      },
    ],
  },
  {
    id: 'dc-one-blast',
    situation: 'Tap the horn to listen—an oncoming boat gives ONE short blast. Which way are they turning?',
    soundId: 'one-short',
    options: [
      {
        id: 'a',
        label: 'To starboard (their right).',
        isCorrect: true,
        coachReaction: 'Nailed it! One short = starboard (right). Two short = port (left).',
      },
      {
        id: 'b',
        label: 'Full reverse!',
        isCorrect: false,
        coachReaction: 'Reverse is THREE short blasts—usually heard outside busy marina restaurants.',
      },
      {
        id: 'c',
        label: 'Straight into Margaritaville.',
        isCorrect: false,
        coachReaction: 'Spiritually yes, legally that is one short blast for starboard.',
      },
    ],
  },
  {
    id: 'dc-head',
    situation: 'A guest asks if they can flush a facial wipe down the yacht toilet ("head"). Your verdict?',
    options: [
      {
        id: 'a',
        label: 'Sure, as long as the package says "flushable."',
        isCorrect: false,
        coachReaction: 'Trap! "Flushable" wipes have ruined more cruising weekends than hurricanes.',
      },
      {
        id: 'b',
        label: 'Hard no—nothing goes in the marine head unless you ate it first.',
        isCorrect: true,
        coachReaction: 'Give this sailor a gold star and a cold drink. The impeller thanks you.',
      },
      {
        id: 'c',
        label: 'Only if we are more than three miles offshore.',
        isCorrect: false,
        coachReaction: 'Distance offshore does not fix a jammed joker valve at midnight.',
      },
    ],
  },
  {
    id: 'dc-eight-bells',
    situation: 'You hear EIGHT paired strikes on the brass ship’s bell. What just happened?',
    soundId: 'eight-bells',
    options: [
      {
        id: 'a',
        label: 'The end of a 4-hour watch—time to hand over the helm!',
        isCorrect: true,
        coachReaction: 'Aye! Eight bells marks the watch change—brew coffee for your relief.',
      },
      {
        id: 'b',
        label: 'The galley burned the cheeseburgers.',
        isCorrect: false,
        coachReaction: 'Nobody burns a Cheeseburger in Paradise on my watch.',
      },
      {
        id: 'c',
        label: 'We just crossed the Equator.',
        isCorrect: false,
        coachReaction: 'No Neptune ceremony yet—just a crisp offshore watch handover.',
      },
    ],
  },
] as const;

export type BottleCategory = 'Cockpit Toast' | 'Song Request' | 'Voyage Dare' | 'Save Me a Bunk';

export const BOTTLE_CATEGORIES: readonly BottleCategory[] = [
  'Cockpit Toast',
  'Song Request',
  'Voyage Dare',
  'Save Me a Bunk',
] as const;

export interface MessageBottle {
  id: string;
  author: string;
  homePort: string;
  category: BottleCategory;
  message: string;
  createdAt: string;
}

export const SEEDED_BOTTLES: readonly MessageBottle[] = [
  {
    id: 'bottle-seed-1',
    author: 'Kevin Brown',
    homePort: 'Santa Barbara, CA',
    category: 'Cockpit Toast',
    message:
      'To moving the blue dot off the home screen while we can still laugh our way across two oceans. Save a seat—first round in Cabo is on us.',
    createdAt: '2026-11-15T18:30:00Z',
  },
  {
    id: 'bottle-seed-2',
    author: 'Jeff Burton',
    homePort: 'Santa Barbara, CA',
    category: 'Save Me a Bunk',
    message:
      'Fair winds, clean weather windows, and soft duffel bags only. Tell your friends the Exumas sandbars are waiting.',
    createdAt: '2026-11-18T17:45:00Z',
  },
  {
    id: 'bottle-seed-3',
    author: 'Coach Salty McGuffin',
    homePort: 'VHF Channel 68',
    category: 'Song Request',
    message:
      'Spin "A Pirate Looks At Forty" the moment you clear Santa Barbara breakwater and "Volcano" when Mount Pico appears off the bow in Horta.',
    createdAt: '2026-12-01T17:30:00Z',
  },
  {
    id: 'bottle-seed-4',
    author: 'Liam & Felicity',
    homePort: 'Miami — Brickell, FL',
    category: 'Voyage Dare',
    message:
      'We dare the crew to pull into Biscayne Bay with the Gin Pennant flying and a fresh batch of sunset limeade on deck!',
    createdAt: '2026-12-10T21:15:00Z',
  },
  {
    id: 'bottle-seed-5',
    author: 'Amalfi Welcoming Committee',
    homePort: 'Positano, Italy',
    category: 'Cockpit Toast',
    message:
      '9,350 nautical miles is a long way to sail for chilled limoncello and lemon pasta—and completely worth every single tack.',
    createdAt: '2026-12-18T19:00:00Z',
  },
] as const;
