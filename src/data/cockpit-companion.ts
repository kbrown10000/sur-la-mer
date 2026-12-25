import type { CanonicalPortSlug } from '@/types/ports';

export type CoachModeId = 'first-timer' | 'slang' | 'watch-wisdom' | 'sundowner';

export interface CoachModeMeta {
  id: CoachModeId;
  label: string;
  shortLabel: string;
  kicker: string;
  tagline: string;
}

export interface SailorCoachCard {
  id: string;
  mode: CoachModeId;
  kicker: string;
  headline: string;
  body: string;
  saltyTranslation?: string;
  practicalTip: string;
  ctaHref?: string;
  ctaLabel?: string;
}

export interface SailorCoachQaTopic {
  id: string;
  keywords: string[];
  headline: string;
  answer: string;
  practicalTip: string;
  suggestedHref: string;
  suggestedLabel: string;
}

export interface CockpitTrack {
  id: string;
  trackNumber: number;
  title: string;
  artist: string;
  year: number;
  duration: string;
  voyageLeg: string;
  portSlug: CanonicalPortSlug;
  youtubeId: string;
  coachLinerNote: string;
  spotifySearchUrl: string;
  appleMusicSearchUrl: string;
}

export const COACH_MODES: readonly CoachModeMeta[] = [
  {
    id: 'first-timer',
    label: 'First-Timer Courage',
    shortLabel: 'First-Timer',
    kicker: 'ROOKIE BRIEFING',
    tagline: 'Calming words for folks who think "port" is only a dessert wine.',
  },
  {
    id: 'slang',
    label: 'Sailing Slang Decoder',
    shortLabel: 'Slang',
    kicker: 'DOCKSIDE TRANSLATOR',
    tagline: 'What sailors yell vs. what they actually want you to grab.',
  },
  {
    id: 'watch-wisdom',
    label: 'Skipper Roast & Watch',
    shortLabel: 'Watch',
    kicker: '02:00 HELM PHILOSOPHY',
    tagline: 'Hard-won offshore truth about Jeff, Kevin, night watches, and wind.',
  },
  {
    id: 'sundowner',
    label: 'Sundowner Doctrine',
    shortLabel: 'Sundowner',
    kicker: '17:30 ANCHORAGE LAW',
    tagline: 'Yardarm math, conch shell protocol, and Jimmy Buffett compliance.',
  },
] as const;

export const SAILOR_COACH_CARDS: readonly SailorCoachCard[] = [
  // First-Timer Courage
  {
    id: 'ft-heeling',
    mode: 'first-timer',
    kicker: 'PHYSICS REASSURANCE • 18° HEEL',
    headline: 'No, we are not tipping over.',
    body: 'When Sur La Mer leans twenty degrees, landlubbers grab the nearest bulkhead and draft a will. Relax—there is 9,500 pounds of lead bolted to the bottom specifically so the keel wins every argument with gravity.',
    practicalTip: 'Sit on the high side, keep one hand for the boat, and let the gimbaled cupholder protect your beverage.',
    ctaHref: '/yacht',
    ctaLabel: 'Inspect the Yacht Specs',
  },
  {
    id: 'ft-head',
    mode: 'first-timer',
    kicker: 'GALLEY-TO-HEAD RULE #1',
    headline: 'Respect the marine toilet, or meet the impeller.',
    body: 'A yacht head has more valves than a submarine and the emotional fragility of a vintage Italian sports car. The golden offshore law is simple: never put anything in it that you did not eat first.',
    practicalTip: 'Wait for the two-minute cabin walkthrough before flushing—nobody wants to be famous on the morning VHF net.',
    ctaHref: '/playbook',
    ctaLabel: 'Read Crew Playbooks',
  },
  {
    id: 'ft-packing',
    mode: 'first-timer',
    kicker: 'DUFFEL DISCIPLINE',
    headline: 'Leave the hard-shell roller suitcase on the dock.',
    body: 'Hard suitcases do not bend, stow, or forgive. Bring a squishy duffel bag, non-marking shoes, and half the outfits you think you need—nobody in the Exumas is grading your Tuesday linen.',
    practicalTip: 'Pack a light windbreaker even in the tropics; midnight breezes on deck feel ten degrees cooler than lunch.',
    ctaHref: '/playbook',
    ctaLabel: 'Open Packing Playbook',
  },
  {
    id: 'ft-seasick',
    mode: 'first-timer',
    kicker: 'HORIZON THERAPY',
    headline: 'Do not read your phone down below in a swell.',
    body: 'Your inner ear thinks you are on a trampoline while your eyes insist the cabin table is bolted to Kansas. Stay in the cockpit, watch the horizon, take the helm, and nibble ginger before you feel green.',
    practicalTip: 'Ask for the wheel—steering fixes queasiness faster than any pep talk ever written.',
    ctaHref: '/join',
    ctaLabel: 'Pick a Calm-Water Leg',
  },

  // Sailing Slang Decoder
  {
    id: 'slang-sheets',
    mode: 'slang',
    kicker: 'ROPE IDENTITY CRISIS',
    headline: 'There are no "ropes" on a sailboat.',
    body: 'Once a rope steps aboard Sur La Mer, it changes its name like it entered witness protection: halyards pull sails up, sheets pull sails in, and painters tie the dinghy so it does not elope to Cuba.',
    saltyTranslation: '"Trim the jib sheet!" = "Crank the front-sail rope tighter until the flapping stops."',
    practicalTip: 'If you forget the word, just say "the blue line" and point with confidence.',
  },
  {
    id: 'slang-tack-gybe',
    mode: 'slang',
    kicker: 'FOREHEAD PRESERVATION',
    headline: 'Duck when someone yells "Gybe-ho!"',
    body: 'A tack turns the bow gently through the wind. A gybe swings the heavy aluminum boom across the cockpit with the enthusiasm of a golden retriever chasing a tennis ball.',
    saltyTranslation: '"Ready about!" = "Put your drink down and prepare to duck."',
    practicalTip: 'Keep your head below boom height whenever the skipper suddenly gets very polite.',
  },
  {
    id: 'slang-port-starboard',
    mode: 'slang',
    kicker: 'DIRECTIONAL SURVIVAL',
    headline: 'Port, Left, and Red all have four letters.',
    body: 'Wait—"red" has three letters, which proves sailors invented mnemonics after their second rum punch. Just remember: there is no red Port wine LEFT in the bottle. Starboard is the other side.',
    saltyTranslation: '"Hard to starboard!" = "Turn right like your margarita depends on it."',
    practicalTip: 'Bonus trick: when facing forward, port is left—even if you are walking backward.',
  },
  {
    id: 'slang-vang',
    mode: 'slang',
    kicker: 'ADVANCED VOCABULARY',
    headline: '"Ease the boom vang and crack the main!"',
    body: 'Sounds like a medieval curse, right? In reality, nobody is cracking anything expensive—we are just loosening a line so the sail breathes nicely downwind.',
    saltyTranslation: '"Crack off five degrees" = "Steer slightly away from the wind so everyone stops bouncing."',
    practicalTip: 'Nod solemnly and repeat "Aye, cracking off five" to gain instant veteran credibility.',
  },

  // Skipper Roast & Watch Wisdom
  {
    id: 'watch-light-reach',
    mode: 'watch-wisdom',
    kicker: 'TRANSLATING THE SKIPPERS',
    headline: 'Beware the phrase "just a sporty little reach."',
    body: 'When Jeff or Kevin calls the forecast "sporty" while quietly clipping into a harness and putting away the good mugs, translate that as 22 knots of wind and a free saltwater facial.',
    practicalTip: 'Reef early: the right time to shorten sail is the very first moment you wonder if you should.',
    ctaHref: '/passages',
    ctaLabel: 'Inspect Passage Weather',
  },
  {
    id: 'watch-0200',
    mode: 'watch-wisdom',
    kicker: 'GRAVEYARD SHIFT MORALE',
    headline: 'The 02:00 watch is where the magic lives.',
    body: 'Yes, waking up at 01:45 feels like a personal betrayal. Then you step into the cockpit under a Milky Way so bright it casts shadows on the deck, dolphins light up the bow wave in bioluminescence, and you forgive everything.',
    practicalTip: 'Hand off the watch with hot tea in a mug and a clean logbook entry—karma works twice as fast offshore.',
    ctaHref: '/logbook',
    ctaLabel: 'Read the Captain’s Logbook',
  },
  {
    id: 'watch-mid-fifties',
    mode: 'watch-wisdom',
    kicker: 'MOVE THE BLUE DOT',
    headline: 'Mid-fifties beats "someday."',
    body: 'Most people keep a dream voyage parked in a folder called "After Retirement." Jeff and Kevin moved the blue dot off the home screen while their knees still like climbing onto a dinghy.',
    practicalTip: 'You do not need ten months off work—fly in for a single week in Baja, the Exumas, the Azores, or Amalfi.',
    ctaHref: '/ports',
    ctaLabel: 'Browse 12 Milestones',
  },
  {
    id: 'watch-panama',
    mode: 'watch-wisdom',
    kicker: 'CANAL LOCK WISDOM',
    headline: 'Panama Canal line-handling is CrossFit with monkeys.',
    body: 'You toss monkey-fist heaving lines to lockmasters while a Panamax container ship hovers behind your stern like a polite skyscraper, all while howler monkeys critique your knot work from the rainforest.',
    practicalTip: 'Wear sailing gloves, hydrate constantly, and never wrap a lock line around your wrist.',
    ctaHref: '/ports/panama-san-blas',
    ctaLabel: 'Open Panama Canal Dossier',
  },

  // Sundowner Doctrine
  {
    id: 'sun-yardarm',
    mode: 'sundowner',
    kicker: 'NAUTICAL TIMEKEEPING',
    headline: 'The sun is always over the yardarm somewhere.',
    body: 'Technically, "sun over the yardarm" starts around 11:00 in the northern latitudes, though aboard Sur La Mer we uphold strict 17:30 sunset discipline—unless the anchor sets cleanly on the first try.',
    practicalTip: 'First-try anchor set earns immediate applause and a legal 15-minute head start on the Gin Pennant.',
    ctaHref: '/sundowners',
    ctaLabel: 'Open Sundowners Guide',
  },
  {
    id: 'sun-buffett',
    mode: 'sundowner',
    kicker: 'COCKPIT SOUNDTRACK LAW',
    headline: 'Acoustic Jimmy Buffett travels well; booming bass does not.',
    body: 'Calm evening water carries sound half a mile across an anchorage. Keep the Cockpit Radio warm, breezy, and acoustic so the boat next door sings along to "A Pirate Looks at Forty" instead of plotting mutiny.',
    practicalTip: 'Hit the Buffett Radio tab right next door and test the Sunset Conch when the horizon turns gold.',
    ctaHref: '/sundowners#cockpit-jukebox',
    ctaLabel: 'Jump to Cockpit Jukebox',
  },
  {
    id: 'sun-conch',
    mode: 'sundowner',
    kicker: 'HORIZON PROTOCOL',
    headline: 'Sound the conch, hunt the Green Flash.',
    body: 'The exact second the sun kisses a clean ocean horizon, blow the conch shell and hush the cockpit for two seconds. Ninety-nine times you get orange twilight; the hundredth time you get an emerald flash and bragging rights for life.',
    practicalTip: 'Press "Sound Conch" below to practice your sunset salute without annoying the neighbors.',
    ctaHref: '/sundowners',
    ctaLabel: 'See Sundowner Timeline',
  },
  {
    id: 'sun-dinghy',
    mode: 'sundowner',
    kicker: 'CRUISER ETIQUETTE',
    headline: 'Tie your dinghy with room to breathe.',
    body: 'Tie up with a bowline and leave enough painter so the next dinghy can nose in too. Bring your own insulated tumbler, kick off your flip-flops on deck, and never show up empty-handed when the Gin Pennant flies.',
    practicalTip: 'Zero-proof lime & ginger coolers earn the exact same cockpit respect as dark rum.',
    ctaHref: '/sundowners#drink-locker',
    ctaLabel: 'Browse the Drink Locker',
  },
] as const;

export const SAILOR_COACH_QUICK_PROMPTS: readonly string[] = [
  'Will I get seasick?',
  'How does the bathroom work?',
  'What should I pack?',
  'Play Jimmy Buffett!',
  'Who are Jeff and Kevin?',
  'Is this safe for beginners?',
] as const;

export const SAILOR_COACH_QA_TOPICS: readonly SailorCoachQaTopic[] = [
  {
    id: 'buffett-music',
    keywords: ['buffett', 'jimmy', 'music', 'song', 'songs', 'playlist', 'radio', 'margaritaville', 'tune', 'tunes', 'stereo', 'sing'],
    headline: 'Changes in latitudes, changes in attitudes.',
    answer:
      'Now you are speaking my native language. Switch over to the Buffett Radio tab right here in the dock—we loaded nine official Jimmy Buffett tracks mapped leg-for-leg from Santa Barbara to the Amalfi Coast, plus a Sunset Conch horn for 17:30.',
    practicalTip: 'Start with "Son Of A Son Of A Sailor" for departure, or "Volcano" when you plot the Azores leg.',
    suggestedHref: '/sundowners#cockpit-jukebox',
    suggestedLabel: 'Open Cockpit Jukebox',
  },
  {
    id: 'conch',
    keywords: ['conch', 'horn', 'shell', 'green flash', 'sunset', 'blow'],
    headline: 'Puff out your cheeks—it is almost 17:30.',
    answer:
      'Every proper tropical anchorage salutes sunset with a conch shell blast right as the upper rim hits the sea. Tap the "Sound Conch" button right here to fire a brass-and-shell salute on demand.',
    practicalTip: 'Watch the last sliver of sun on a cloud-free horizon for the emerald Green Flash.',
    suggestedHref: '/sundowners',
    suggestedLabel: 'See Sundowner Timeline',
  },
  {
    id: 'seasickness',
    keywords: ['seasick', 'sick', 'nausea', 'vomit', 'puke', 'queasy', 'dizzy', 'waves', 'swell', 'motion'],
    headline: 'Keep your eyes on the horizon and your hand on the wheel.',
    answer:
      'Even salty veterans get green on day one if they stare at a phone down below. Stay topside in fresh air, nibble ginger or dry crackers early, skip heavy grease before departure, and take a turn steering—your brain calms right down when it drives.',
    practicalTip: 'If you want glassy turquoise bays over big ocean swells, pick the Sea of Cortez, Exumas, or Amalfi legs.',
    suggestedHref: '/join',
    suggestedLabel: 'Match Your Ideal Leg',
  },
  {
    id: 'head-bathroom',
    keywords: ['bathroom', 'toilet', 'head', 'shower', 'poop', 'pee', 'plumbing', 'flush'],
    headline: 'Rule #1: nothing enters the head unless you ate it first.',
    answer:
      'Marine heads are wonderful mechanical creatures that immediately go on strike if fed wipes, paper towels, or optimism. Sur La Mer has comfortable cabins and showers, plus a 90-second onboarding briefing so you never lose a duel with a joker valve.',
    practicalTip: 'Fresh water is liquid gold offshore—navy showers (wet, soap, rinse) keep everyone smiling.',
    suggestedHref: '/yacht',
    suggestedLabel: 'Tour the Jeanneau 49 Layout',
  },
  {
    id: 'packing',
    keywords: ['pack', 'packing', 'luggage', 'bag', 'suitcase', 'clothes', 'shoes', 'gear', 'bring'],
    headline: 'Soft duffel, non-marking soles, polarized shades.',
    answer:
      'Leave hard-shell rollers at home—cabins love collapsible duffels. Bring reef-safe sunscreen, light layers, a windproof shell for evening watches, boat-friendly non-marking shoes, and an insulated tumbler for cockpit sundowners.',
    practicalTip: 'Less luggage = more room in your berth and zero bruised shins.',
    suggestedHref: '/playbook',
    suggestedLabel: 'Open Packing & Watch Playbook',
  },
  {
    id: 'beginners-safety',
    keywords: ['beginner', 'rookie', 'experience', 'scared', 'safe', 'safety', 'swim', 'capsize', 'sink', 'first time', 'never sailed'],
    headline: 'Zero sailing resume required—curiosity is enough.',
    answer:
      'Plenty of guests step aboard Sur La Mer for their very first sail. Our Jeanneau Sun Odyssey 49 is a proven 49-foot bluewater cruiser equipped with offshore safety gear, radar, AIS, weather routing, and patient skippers who love teaching.',
    practicalTip: 'Start with a coastal or island-hopping milestone like Cabo, the Exumas, or Amalfi if you want gentle hops.',
    suggestedHref: '/join',
    suggestedLabel: 'Explore Crew Berths',
  },
  {
    id: 'drinks-sundowners',
    keywords: ['drink', 'drinks', 'rum', 'margarita', 'cocktail', 'beer', 'wine', 'gin', 'bar', 'alcohol', 'booze', 'food', 'eat', 'galley'],
    headline: 'Hoist the Gin Pennant—17:30 is sacred.',
    answer:
      'We have an entire 9,350 NM Drink Locker pairing every milestone port with its signature cocktail, zero-proof refresher, and galley nibble—from Baja mezcal palomas to Azores gin & tonics and Amalfi limoncello spritzes.',
    practicalTip: 'Underway, the helm stays crisp and clear; once the hook is set, the blender gets its moment.',
    suggestedHref: '/sundowners#drink-locker',
    suggestedLabel: 'Browse the Drink Locker',
  },
  {
    id: 'skippers',
    keywords: ['jeff', 'kevin', 'captain', 'skipper', 'crew', 'who', 'owners', 'story'],
    headline: 'Two friends in their mid-fifties refusing to wait for "someday."',
    answer:
      'Jeff Burton and Kevin Brown decided to move the blue dot off the home screen and sail 9,350 nautical miles from Santa Barbara to Italy’s Amalfi Coast across 12 milestones—inviting friends, family, and fellow adventurers to hop aboard along the way.',
    practicalTip: 'Check the Captain’s Logbook for the latest crew dispatches and shakedown stories.',
    suggestedHref: '/logbook',
    suggestedLabel: 'Read Captain’s Logbook',
  },
  {
    id: 'whales-sharks',
    keywords: ['whale', 'whales', 'shark', 'sharks', 'dolphin', 'dolphins', 'orca', 'wildlife', 'fish'],
    headline: 'Gray whales in Baja, sperm whales in the Azores, zero drama.',
    answer:
      'Wildlife is half the magic of moving at seven knots. We even built a dedicated Whales & Marine Life field guide tracking migration calendars along our exact track—and respecting safe approach distances everywhere.',
    practicalTip: 'Keep binoculars by the companionway—dolphins love racing the bow wave at sunrise.',
    suggestedHref: '/whales',
    suggestedLabel: 'Open Whales Field Guide',
  },
  {
    id: 'wifi-work',
    keywords: ['wifi', 'wi-fi', 'internet', 'starlink', 'work', 'remote', 'phone', 'cell', 'signal'],
    headline: 'Connected enough to check in, unplugged enough to breathe.',
    answer:
      'Between coastal LTE near harbors and offshore satellite connectivity, you can send sunset proof-of-life photos home—though Coach Salty officially recommends putting Slack on "Out at Sea" mode.',
    practicalTip: 'Download offline charts, books, and your Jimmy Buffett playlist before slipping lines.',
    suggestedHref: '/yacht',
    suggestedLabel: 'See Vessel Systems',
  },
  {
    id: 'route-ports',
    keywords: ['route', 'port', 'ports', 'panama', 'canal', 'italy', 'amalfi', 'azores', 'cabo', 'baja', 'exumas', 'miami', 'caribbean', 'airport', 'fly'],
    headline: '12 major milestones, 110 anchorages, and easy fly-in airports.',
    answer:
      'Every milestone dossier lists the nearest fly-in airport, secure leave-the-boat marinas, seasonal weather windows, harbor stays, and local anchorages—so joining for a week is surprisingly easy to plan.',
    practicalTip: 'Open the 12 Milestones page to compare fly-in logistics and pick your favorite harbor.',
    suggestedHref: '/ports',
    suggestedLabel: 'Browse 12 Milestones',
  },
] as const;

export const BUFFETT_VOYAGE_TRACKS: readonly CockpitTrack[] = [
  {
    id: 'son-of-a-son-of-a-sailor',
    trackNumber: 1,
    title: 'Son Of A Son Of A Sailor',
    artist: 'Jimmy Buffett',
    year: 1978,
    duration: '3:24',
    voyageLeg: 'Santa Barbara Departure & Pacific Push',
    portSlug: 'santa-barbara',
    youtubeId: '74Y4OFIx0J0',
    coachLinerNote: 'Mandatory departure anthem the second the dock lines clear Santa Barbara Harbor.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20Son%20Of%20A%20Son%20Of%20A%20Sailor',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20Son%20Of%20A%20Son%20Of%20A%20Sailor',
  },
  {
    id: 'come-monday',
    trackNumber: 2,
    title: 'Come Monday',
    artist: 'Jimmy Buffett',
    year: 1974,
    duration: '3:09',
    voyageLeg: 'Leaving the L.A. Haze Behind',
    portSlug: 'santa-barbara',
    youtubeId: 'CKF-_FEay60',
    coachLinerNote: 'Nothing beats waving goodbye to a brown L.A. haze from the cockpit of a 49-foot sailboat.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20Come%20Monday',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20Come%20Monday',
  },
  {
    id: 'changes-in-latitudes',
    trackNumber: 3,
    title: 'Changes In Latitudes, Changes In Attitudes',
    artist: 'Jimmy Buffett',
    year: 1977,
    duration: '3:15',
    voyageLeg: 'Baja Coast & Sea of Cortez',
    portSlug: 'cabo-san-lucas',
    youtubeId: 'cmnLLkJfurg',
    coachLinerNote: 'The literal scientific formula for what happens south of 24° North.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20Changes%20In%20Latitudes%20Changes%20In%20Attitudes',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20Changes%20In%20Latitudes',
  },
  {
    id: 'margaritaville',
    trackNumber: 4,
    title: 'Margaritaville',
    artist: 'Jimmy Buffett',
    year: 1977,
    duration: '4:10',
    voyageLeg: 'Cabo San Lucas & Sunset Hook',
    portSlug: 'cabo-san-lucas',
    youtubeId: 'mrF4nF8VUb4',
    coachLinerNote: 'Check your flip-flops before stepping onto the foredeck; salt rim optional, good humor mandatory.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20Margaritaville',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20Margaritaville',
  },
  {
    id: 'boat-drinks',
    trackNumber: 5,
    title: 'Boat Drinks',
    artist: 'Jimmy Buffett',
    year: 1979,
    duration: '2:38',
    voyageLeg: 'Panama Canal Transit Celebration',
    portSlug: 'panama-san-blas',
    youtubeId: 'qEAQGUDpg2U',
    coachLinerNote: 'Prescribed immediately after clearing Gatun Locks into the Caribbean Sea.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20Boat%20Drinks',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20Boat%20Drinks',
  },
  {
    id: 'a-pirate-looks-at-forty',
    trackNumber: 6,
    title: 'A Pirate Looks At Forty',
    artist: 'Jimmy Buffett',
    year: 1974,
    duration: '3:52',
    voyageLeg: 'Mid-Fifties Bluewater Manifesto',
    portSlug: 'exuma-cays',
    youtubeId: '1o0Oft05oFE',
    coachLinerNote: 'Jeff & Kevin’s unofficial hymn: Mother Ocean called, and they actually picked up.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20A%20Pirate%20Looks%20At%20Forty',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20A%20Pirate%20Looks%20At%20Forty',
  },
  {
    id: 'fins',
    trackNumber: 7,
    title: 'Fins',
    artist: 'Jimmy Buffett',
    year: 1979,
    duration: '3:25',
    voyageLeg: 'Exumas Reefs & Sandbars',
    portSlug: 'exuma-cays',
    youtubeId: 'kxh8YQKruAQ',
    coachLinerNote: 'Fins to the left, fins to the right—and nurse sharks politely ignoring everyone in Staniel Cay.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20Fins',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20Fins',
  },
  {
    id: 'volcano',
    trackNumber: 8,
    title: 'Volcano',
    artist: 'Jimmy Buffett',
    year: 1979,
    duration: '3:38',
    voyageLeg: 'Azores Mid-Atlantic Landfall',
    portSlug: 'horta-azores',
    youtubeId: 'gPC-xbMoRx8',
    coachLinerNote: 'Spin this as Mount Pico rises out of the Atlantic mist across the channel from Horta.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20Volcano',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20Volcano',
  },
  {
    id: 'cheeseburger-in-paradise',
    trackNumber: 9,
    title: 'Cheeseburger In Paradise',
    artist: 'Jimmy Buffett',
    year: 1978,
    duration: '2:52',
    voyageLeg: 'Mediterranean & Amalfi Galley Finale',
    portSlug: 'amalfi-italy',
    youtubeId: 'dmDBBu3CTOA',
    coachLinerNote: 'After 9,350 NM of galley ingenuity, shore food tastes like pure poetry—even beside Amalfi pasta.',
    spotifySearchUrl: 'https://open.spotify.com/search/Jimmy%20Buffett%20Cheeseburger%20In%20Paradise',
    appleMusicSearchUrl: 'https://music.apple.com/us/search?term=Jimmy%20Buffett%20Cheeseburger%20In%20Paradise',
  },
] as const;

export const BUFFETT_ALBUM_LINKS = {
  appleMusic:
    'https://music.apple.com/us/album/songs-you-know-by-heart-jimmy-buffetts-greatest-hit-s/1440673653',
  spotify: 'https://open.spotify.com/search/Jimmy%20Buffett%20Songs%20You%20Know%20By%20Heart',
  youtubeChannel: 'https://www.youtube.com/@jimmybuffett',
} as const;
