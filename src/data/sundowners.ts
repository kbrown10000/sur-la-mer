import { CANONICAL_PORTS } from '@/data/ports';
import type { CanonicalPortSlug } from '@/types/ports';

export type SundownerRegion =
  | 'Pacific & Mexico'
  | 'Caribbean & Atlantic'
  | 'Mediterranean';

export type EtiquetteIconKey =
  | 'cup'
  | 'footprints'
  | 'waves'
  | 'utensils'
  | 'snowflake'
  | 'volume';

export interface SundownerTimelineStep {
  id: string;
  time: string;
  phaseLabel: string;
  title: string;
  shortHook: string;
  whatsHappening: string;
  guestTip: string;
  aboardNote: string;
}

export interface CockpitRule {
  id: string;
  number: string;
  icon: EtiquetteIconKey;
  title: string;
  tagline: string;
  whyItMatters: string;
  howToNailIt: string;
}

export interface ReadinessCheckItem {
  id: string;
  label: string;
  detail: string;
}

export interface ReadinessRankResult {
  checked: number;
  total: number;
  percent: number;
  rank: 'Shore Lubber' | 'Dinghy Rookie' | 'Cockpit Regular' | 'Certified Sundowner Pro';
  summary: string;
}

export interface OffshoreClassicDrink {
  id: string;
  name: string;
  origin: string;
  ingredients: string;
  story: string;
  zeroProofTwist: string;
}

export interface PortSundownerPairing {
  regionGroup: SundownerRegion;
  galleyNibble: string;
  zeroProofAlt: string;
  cockpitVibe: string;
}

export interface GuestBoatCardInput {
  guestName: string;
  homePort: string;
  milestoneSlug: CanonicalPortSlug;
  favoritePour: string;
  nibble: string;
}

export const SUNDOWNER_TIMELINE: SundownerTimelineStep[] = [
  {
    id: 'morning-vhf-net',
    time: '08:30',
    phaseLabel: 'MORNING SOCIAL BOARD',
    title: 'The Morning VHF Net',
    shortHook: 'Weather, reef tips, spare-parts barter—and tonight’s cockpit invite.',
    whatsHappening:
      'Across cruising hubs from Baja to the Exumas to Horta, boats flip their VHF radios to the local morning net channel. Someone reads the wind forecast, someone asks if anyone has a spare Jabsco impeller, and then the net controller opens the floor for social announcements.',
    guestTip:
      'Listen in with your morning coffee in the cockpit—it is the quickest way to feel the heartbeat of a floating village where strangers become passage buddies in ten minutes.',
    aboardNote:
      'When S/V Sur La Mer is hosting, Jeff or Kevin puts out the casual hail on Ch. 68: "Gin pennant goes up at 17:30—bring your own cup, your favorite pour, and a nibble."',
  },
  {
    id: 'pennant-up',
    time: '16:30',
    phaseLabel: 'SUN OVER THE YARDARM',
    title: 'Gin Pennant Up & Cockpit Reset',
    shortHook: 'Starboard spreader cocktail burgee hoisted; varnished teak table cleared.',
    whatsHappening:
      'Borrowed from an old Royal Navy wardroom signal, hoisting the triangular Gin Pennant (martini burgee) from the starboard spreader tells the whole anchorage that boat chores are over and the cockpit is officially open.',
    guestTip:
      'Pennant down means the crew is resting, fixing an alternator, or getting ready to weigh anchor. Pennant up means come on over.',
    aboardNote:
      'The bimini shades the aft deck, cockpit cushions go out, the transom shoe basket appears on the swim step, and the galley crew checks the solar-powered ice supply.',
  },
  {
    id: 'dinghy-approach',
    time: '17:15',
    phaseLabel: 'NO-WAKE ARRIVAL',
    title: 'Dinghy Approach & Shoes-Off Boarding',
    shortHook: 'Idle slow past anchored neighbors, hail "Coming aboard!", and leave sand in the tender.',
    whatsHappening:
      'Inflatable dinghies putt-putt quietly across the anchorage—strictly at idle speed so nobody’s sundowner slides off a cockpit table. Guests tie their bow painter cleanly to the stern cleat with room to swing.',
    guestTip:
      'Always call out "Permission to come aboard?" or "Coming aboard!" before stepping off the dinghy tubes, and leave street or sandy shore shoes in the tender.',
    aboardNote:
      'S/V Sur La Mer’s fold-down swim platform makes boarding effortless—pass your tumbler and snack up first, then step barefoot onto clean teak.',
  },
  {
    id: 'three-questions',
    time: '17:45',
    phaseLabel: 'COCKPIT STORIES',
    title: 'Boat Cards & The Three Cruiser Questions',
    shortHook: 'Where are you from? Where are you headed? How long have you been out?',
    whatsHappening:
      'Within five minutes, cruisers are trading business-card-sized "boat cards" (with a photo of the vessel, since everyone remembers the boat before the crew) and swapping anchorage tips, sail repairs, and tall tales.',
    guestTip:
      'Never worry if it is your very first time on a sailboat—cruisers love fresh land-side stories, and "I flew in to join Jeff & Kevin for this leg" is an instant conversation starter.',
    aboardNote:
      'Expect the unofficial fourth question right around drink two: "Okay, honestly—what broke on your boat this week?"',
  },
  {
    id: 'conch-green-flash',
    time: '18:12',
    phaseLabel: 'HORIZON CLIMAX',
    title: 'Conch Shell & Green Flash Watch',
    shortHook: 'A conch shell salutes the sinking sun while eyes lock onto the western rim.',
    whatsHappening:
      'The exact second the sun’s upper edge kisses a clean sea horizon, someone across the bay sounds a conch shell (pū) or brass horn. Everyone falls quiet for two seconds hoping to catch the elusive emerald Green Flash—real atmospheric refraction, endlessly debated over rum.',
    guestTip:
      'Keep your phone down for sixty seconds as the last sliver drops; even when the Green Flash stays shy, the bronze reflection across a quiet bay beats any rooftop bar on Earth.',
    aboardNote:
      'We keep a dedicated sunset horn ready by the helm—and if you are celebrating your first night on the hook, you get the honor of sounding it.',
  },
  {
    id: 'cruisers-midnight',
    time: '21:00',
    phaseLabel: 'ANCHORAGE QUIET',
    title: "Cruiser's Midnight",
    shortHook: '9:00 PM is officially midnight at anchor—stern lights on for the ride home.',
    whatsHappening:
      'Early sunrises, trade-wind departures, and daytime reef dives mean cruising bays wind down remarkably early. Guests wrap up before dinner unless invited to stay, click on their dinghy stern light or headlamp, and idle quietly home.',
    guestTip:
      'Remember that voices and speakers carry startlingly far across glassy evening water—soft acoustic tunes and warm laughter travel beautifully; booming bass does not.',
    aboardNote:
      'Anchor light glowing at the masthead, gentle swell under the hull, and zero calendar invites waiting tomorrow morning.',
  },
];

export const COCKPIT_ETIQUETTE_RULES: CockpitRule[] = [
  {
    id: 'byob-tumbler',
    number: '01',
    icon: 'cup',
    title: 'BYOB — And Bring Your Own Cup',
    tagline: 'Boat lockers are tiny and tastes run wild, from mezcal to sparkling lime.',
    whyItMatters:
      'Cruising yachts carry months of stores in tight lockers and run on finite fresh water from the watermaker. Expecting one host boat to stock a full bar (and wash twenty glasses) would end the sundowner tradition overnight.',
    howToNailIt:
      'Bring whatever you love to drink—alcoholic or zero-proof—in an unbreakable insulated tumbler. Glass + wet teak + gentle boat wake never ends well.',
  },
  {
    id: 'shoes-off',
    number: '02',
    icon: 'footprints',
    title: 'Shoes Off at the Transom',
    tagline: 'Bare feet or clean non-marking boat shoes are the official dress code.',
    whyItMatters:
      'Beach sand acts like sandpaper on gelcoat and varnished teak, and dark street soles leave scuff marks that take an afternoon of scrubbing to lift.',
    howToNailIt:
      'Slip off flip-flops or shore shoes in the dinghy or drop them into the transom shoe basket before stepping aboard. Bonus: zero dress-code stress.',
  },
  {
    id: 'no-wake',
    number: '03',
    icon: 'waves',
    title: 'Idle Slow Through the Bay',
    tagline: 'A wake in a calm anchorage is the fastest way to spill six cockpit tables.',
    whyItMatters:
      'Even a small dinghy throwing a steep chop sends anchored sailboats rolling side-to-side right while neighbors are pouring drinks or flipping mahi on the rail grill.',
    howToNailIt:
      'Throttle down to a whisper-quiet idle as soon as you enter the moored fleet—and stay clear of anchor chains and swim ladders.',
  },
  {
    id: 'shareable-nibble',
    number: '04',
    icon: 'utensils',
    title: 'Bring a Simple Galley Nibble',
    tagline: 'Zero culinary pressure—finger food beats fancy plating every time.',
    whyItMatters:
      'Sundowners are potluck alchemy: six boats dropping small snacks onto a teak table somehow turns into the best tapas spread of the week.',
    howToNailIt:
      'Think castelvetrano olives, tortilla chips and salsa, sliced mango with Tajín, spiced nuts, or freshly caught ceviche in a snap-lid tub.',
  },
  {
    id: 'ice-economy',
    number: '05',
    icon: 'snowflake',
    title: 'Respect the Ice Economy',
    tagline: 'On solar and lithium banks, cold cubes are liquid gold.',
    whyItMatters:
      'Making ice off the grid burns precious battery amp-hours and fridge capacity. Cruisers talk about reliable ice sources the way city folks talk about real estate.',
    howToNailIt:
      'If you stopped ashore before cocktail hour and show up clutching a fresh bag of ice, expect a standing ovation from the entire cockpit.',
  },
  {
    id: 'sound-and-curfew',
    number: '06',
    icon: 'volume',
    title: 'Water Carries Sound — Honor 9 PM',
    tagline: 'Arrive on time, leave before dinner unless invited, and light up your dinghy.',
    whyItMatters:
      'Flat evening water works like an amphitheater—conversations and playlists carry half a mile across the cove, and neighboring boats may have a 04:00 departure.',
    howToNailIt:
      'Keep the vibe relaxed, wrap naturally before dinner unless your host insists you stay, and snap on a headlamp or all-round white light for the dark dinghy ride home.',
  },
];

export const READINESS_CHECKLIST: ReadinessCheckItem[] = [
  {
    id: 'tumbler',
    label: 'Insulated unbreakable tumbler + my own drink (cocktail or zero-proof)',
    detail: 'Zero glass on teak, zero strain on the host galley.',
  },
  {
    id: 'nibble',
    label: 'One easy, shareable finger-food nibble in a lidded container',
    detail: 'Olives, nuts, fruit, chips, or fresh local catch.',
  },
  {
    id: 'shoes',
    label: 'Ready to go barefoot (or clean non-marking deck shoes)',
    detail: 'Street shoes stay neatly in the dinghy or transom basket.',
  },
  {
    id: 'light',
    label: 'Headlamp or clip-on white stern light packed for the ride back',
    detail: 'Cruiser safety essential once dusk settles over the anchorage.',
  },
  {
    id: 'stories',
    label: 'Good stories ready—and prepared to wrap gracefully by Cruiser’s Midnight (21:00)',
    detail: 'Show up warm, curious, and ready to trade boat cards.',
  },
];

export const THREE_CRUISER_QUESTIONS: { question: string; whyWeAsk: string }[] = [
  {
    question: '“Where are you coming from?”',
    whyWeAsk: 'Every boat carries fresh intel on winds, swell, customs officers, and where the best tacos or provisioning market hides.',
  },
  {
    question: '“Where are you headed next?”',
    whyWeAsk: 'Cruising routes braid together across oceans—boats you meet in Cabo often turn up again in Panama, the Exumas, and the Azores.',
  },
  {
    question: '“How long have you been out?”',
    whyWeAsk: 'Opens the door to the real story: why they left the dock, what surprised them, and how they chose to move their blue dot.',
  },
  {
    question: 'Bonus #4: “So… what broke this week?”',
    whyWeAsk: 'Cruising is fixing your boat in exotic places. Admitting your watermaker threw a tantrum bonds two crews faster than anything else.',
  },
];

export const OFFSHORE_CLASSIC_DRINKS: OffshoreClassicDrink[] = [
  {
    id: 'painkiller',
    name: 'The Classic Painkiller',
    origin: 'British Virgin Islands · Soggy Dollar Legend',
    ingredients: 'Dark rum, pineapple juice, orange juice, cream of coconut, freshly grated nutmeg on top.',
    story: 'The undisputed monarch of Caribbean sundowners—built for barefoot beach bars and rolling anchorage cockpits alike.',
    zeroProofTwist: 'Skip the rum, add a splash of chilled ginger beer, and still grate fresh nutmeg over the foam.',
  },
  {
    id: 'dark-n-stormy',
    name: "Bermuda Dark 'n' Stormy",
    origin: 'St. George’s, Bermuda · Milestone 08 Staple',
    ingredients: 'Goslings Black Seal rum floated over spicy ginger beer with a generous squeeze of fresh lime.',
    story: 'Born in Bermuda’s Royal Naval Dockyard after WWI and still the official first-night toast after an Atlantic passage.',
    zeroProofTwist: 'Fiery craft ginger beer over crushed ice with muddled lime, mint, and two dashes of aromatic bitters.',
  },
  {
    id: 'ti-punch',
    name: "Ti' Punch",
    origin: 'Martinique & French Antilles · No Ice Required',
    ingredients: 'White rhum agricole, a coin of fresh lime squeezed and dropped in, and a touch of cane syrup.',
    story: 'The ultimate no-freezer cruiser pour: traditionally served neat so nobody has to fight over the last ice tray.',
    zeroProofTwist: 'Fresh-pressed sugarcane juice (or chilled white grape + lime) muddled with lime peel and club soda.',
  },
  {
    id: 'yardarm-spritz',
    name: 'Yardarm Zero-Proof Citrus Fizz',
    origin: 'S/V Sur La Mer Galley House Pour',
    ingredients: 'Chilled sparkling water, local citrus (blood orange, calamansi, or Amalfi lemon), rosemary sprig, sea-salt rim.',
    story: 'Proof that sundowners are about the company and the horizon—crisp, hydrating after a hot passage day, and loved by night-watch crew.',
    zeroProofTwist: 'Already 100% zero-proof—swap rosemary for crushed basil or fresh cucumber in tropical anchorages.',
  },
];

export const PORT_SUNDOWNER_PAIRINGS: Record<CanonicalPortSlug, PortSundownerPairing> = {
  'santa-barbara': {
    regionGroup: 'Pacific & Mexico',
    galleyNibble: 'Local sourdough, burrata, and Channel Islands sea-salt olives',
    zeroProofAlt: 'Sparkling blood-orange shrub with Santa Ynez rosemary',
    cockpitVibe: 'Golden-hour send-off beneath pink Santa Ynez peaks before turning the bow south.',
  },
  'cabo-san-lucas': {
    regionGroup: 'Pacific & Mexico',
    galleyNibble: 'Baja yellowtail sashimi, charred lime, and crispy corn totopos',
    zeroProofAlt: 'Agua fresca de jamaica (hibiscus) with fresh lime and Tajín rim',
    cockpitVibe: 'Warm Baja breeze off Land’s End with the first tropical shirts coming out of the duffels.',
  },
  zihuatanejo: {
    regionGroup: 'Pacific & Mexico',
    galleyNibble: 'Fresh-caught dorado ceviche with mango, serrano, and avocado',
    zeroProofAlt: 'Chilled coconut water cracked straight off the beach with muddled passion fruit',
    cockpitVibe: 'Glassy palm-ringed bay where the morning VHF net feels like a neighborhood block party.',
  },
  'costa-rica': {
    regionGroup: 'Pacific & Mexico',
    galleyNibble: 'Patacones (crispy smashed plantains) with black-bean dip and pico de gallo',
    zeroProofAlt: 'Iced guanábana (soursop) and fresh ginger-lime cooler',
    cockpitVibe: 'Howler monkeys echoing off the emerald rainforest hillside as the anchor light flicks on.',
  },
  'panama-san-blas': {
    regionGroup: 'Caribbean & Atlantic',
    galleyNibble: 'Grilled spiny lobster tails traded straight from a Guna ulu canoe',
    zeroProofAlt: 'Fresh green coconut water over crushed ice with pineapple spear',
    cockpitVibe: 'Sandbar anchorage ringed by 365 coral cays—barefoot bliss after clearing the Panama Canal locks.',
  },
  'grand-cayman': {
    regionGroup: 'Caribbean & Atlantic',
    galleyNibble: 'Cayman-style conch fritters with scotch-bonnet citrus remoulade',
    zeroProofAlt: 'Creamy iced cold-brew coconut shaker dusted with fresh nutmeg',
    cockpitVibe: 'Gin-clear turquoise anchor water where you can count every link of chain forty feet below.',
  },
  'exuma-cays': {
    regionGroup: 'Caribbean & Atlantic',
    galleyNibble: 'Bahamian scorched conch salad with sweet bell pepper and bird pepper',
    zeroProofAlt: 'Pineapple-orange island punch with toasted coconut rim and soda splash',
    cockpitVibe: 'Classic Bahamian cruiser hangout—dinghies rafted three deep and electric-blue sandbars at low tide.',
  },
  bermuda: {
    regionGroup: 'Caribbean & Atlantic',
    galleyNibble: 'Warm Bermudian fish chowder cups and spiced pepper-sherry crackers',
    zeroProofAlt: 'Spicy Barritt’s-style ginger beer with double lime and fresh mint',
    cockpitVibe: 'Deep-ocean passage reunion in historic St. George’s after logging a thousand bluewater miles.',
  },
  'horta-azores': {
    regionGroup: 'Caribbean & Atlantic',
    galleyNibble: 'São Jorge aged island cheese, volcanic honey, and crusty Azorean bread',
    zeroProofAlt: 'Azorean Gorreana iced green tea with passion-fruit puree and tonic',
    cockpitVibe: 'Mid-Atlantic rite of passage beside Peter Café Sport after painting S/V Sur La Mer’s mural on the breakwater.',
  },
  gibraltar: {
    regionGroup: 'Mediterranean',
    galleyNibble: 'Marcona almonds, jamón ibérico, and chilled Andalusian gazpacho shooters',
    zeroProofAlt: 'Mediterranean rosemary-grapefruit tonic over ice',
    cockpitVibe: 'Two continents on the horizon as the Atlantic swells give way to warm Mediterranean evenings.',
  },
  mallorca: {
    regionGroup: 'Mediterranean',
    galleyNibble: 'Pa amb oli with ramallet tomatoes, Sobrassada, and Tramuntana olive oil',
    zeroProofAlt: 'Fresh-squeezed Sóller valley orange spritz with sparkling water and thyme',
    cockpitVibe: 'Limestone calas glowing ochre at sunset with pine scent drifting across the cockpit.',
  },
  'amalfi-italy': {
    regionGroup: 'Mediterranean',
    galleyNibble: 'Castelvetrano olives, Parmigiano chunks, taralli, and blistered lemon bruschetta',
    zeroProofAlt: 'Chilled Amalfi sfusato lemonade with sparkling water and fresh basil leaf',
    cockpitVibe: 'The 9,350 NM grand-finale toast beneath cliffside lanterns and Capri silhouettes.',
  },
};

export function evaluateReadinessRank(
  checkedCount: number,
  totalCount: number = READINESS_CHECKLIST.length
): ReadinessRankResult {
  const safeTotal = Math.max(0, Math.floor(totalCount));
  const safeChecked =
    safeTotal === 0 ? 0 : Math.min(safeTotal, Math.max(0, Math.floor(checkedCount)));
  const percent = safeTotal === 0 ? 0 : Math.round((safeChecked / safeTotal) * 100);

  if (safeChecked === 0) {
    return {
      checked: safeChecked,
      total: safeTotal,
      percent,
      rank: 'Shore Lubber',
      summary: 'Grab an insulated cup and kick off your shore shoes—you are two minutes away from cruising fluency.',
    };
  }
  if (percent < 60) {
    return {
      checked: safeChecked,
      total: safeTotal,
      percent,
      rank: 'Dinghy Rookie',
      summary: 'Off to a strong start. Tuck a headlamp in your drybag and you will look like you crossed an ocean to get here.',
    };
  }
  if (percent < 100) {
    return {
      checked: safeChecked,
      total: safeTotal,
      percent,
      rank: 'Cockpit Regular',
      summary: 'Almost dialed in—one more check and you are officially ready to hail "Coming aboard!" at 17:30.',
    };
  }
  return {
    checked: safeChecked,
    total: safeTotal,
    percent,
    rank: 'Certified Sundowner Pro',
    summary: 'Gin pennant is up and your spot on the teak bench is saved. Welcome to the anchorage fleet.',
  };
}

export function resolveValidPortSlug(
  rawSlug: string | null | undefined
): CanonicalPortSlug | null {
  if (!rawSlug) return null;
  const trimmed = rawSlug.trim();
  const match = CANONICAL_PORTS.find((port) => port.slug === trimmed);
  return match ? match.slug : null;
}

export function formatGuestBoatCardText(input: GuestBoatCardInput): string {
  const name = input.guestName.trim() || 'Visiting Crew';
  const home = input.homePort.trim() || 'Home Port TBD';
  const pour = input.favoritePour.trim() || 'Sundowner of the Day';
  const nibble = input.nibble.trim() || 'Galley Surprise';
  const port =
    CANONICAL_PORTS.find((p) => p.slug === input.milestoneSlug) ?? CANONICAL_PORTS[0];

  return [
    `Cruiser Boat Card — Guest Aboard S/V Sur La Mer`,
    `Crew: ${name} (${home})`,
    `Dream Rendezvous: Milestone ${port.orderNumber} — ${port.shortName} (${port.arrivalWindow})`,
    `Cockpit Pour: ${pour}`,
    `Bringing to Share: ${nibble}`,
    `VHF Watch: Ch. 16 / 68 · Move the Blue Dot (9,350 NM)`,
  ].join('\n');
}
