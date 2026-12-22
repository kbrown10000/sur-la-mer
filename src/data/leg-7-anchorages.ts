import { CoastalLegGuide, LegAnchorageStop } from '@/types/ports';

export const LEG_7_METADATA = {
  legNumber: 7,
  routeLabel: 'LEG 07 • EXUMA CAYS TO ST. GEORGE’S, BERMUDA',
  heading: 'ELEUTHERA PINK SANDS, ABACO LIGHTHOUSES & NORTH ATLANTIC LANDFALL',
  totalNM: 830,
  window: 'Late Apr–May 10, 2028',
  prevailingWind: 'SW 14–22 kts spring fronts',
  windBadge: 'ATLANTIC REACH',
  windSubtitle: 'SW 14–22 kts',
  currentAssist: '+1.0 kt Gulf Stream Meander',
  summary:
    'Hop north along Eleuthera’s blush-pink beaches and Harbour Island, top off tanks in Spanish Wells, stage beneath Hope Town’s candy-striped kerosene lighthouse in the Abacos, then ride a crisp spring southwest cold-front reach 600 miles across the indigo Sargasso Sea through Bermuda’s dramatic limestone Town Cut into 400-year-old St. George’s Harbour, Hamilton Front Street, Horseshoe Bay, and Royal Naval Dockyard.',
};

export const LEG_7_ANCHORAGES: LegAnchorageStop[] = [
  {
    id: 'rock-sound-eleuthera',
    order: '01',
    milepostNM: 60,
    milepostLabel: '60 NM from Exuma Cays',
    zone: 'eleuthera-staging',
    zoneLabel: 'Eleuthera & Harbour Island',
    country: 'Eleuthera, Bahamas',
    name: 'Rock Sound & Cape Eleuthera',
    shortName: 'Rock Sound',
    subtitle: 'Tranquil Inland Blue Hole, Casuarina Beaches & Quiet Out-Island Provisioning',
    formattedCoords: '24°53.5′N, 076°12.4′W',
    depthFt: 12,
    holding: 'Thick sticky sand-and-marl basin inside vast shallow Rock Sound behind Poison Point',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Wide, exceptionally calm turquoise anchorage shielded on three sides by Southern Eleuthera’s limestone arms',
    vibeBadge: 'Out-Island Gem',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-7/eleuthera-rock-sound.jpg',
    imageAlt:
      'Translucent neon-turquoise Eleuthera beach framed by leaning casuarina pines and bright coral sand under cobalt sky',
    imageCredit: 'Trish Hartmann (Wikimedia Commons, CC BY 2.0)',
    experienceStory:
      'Crossing Exuma Sound on a sparkling 60-mile reach delivers S/V Sur La Mer to Eleuthera — the slender, 110-mile-long "Freedom Island" where Bahamas cruising slows down by another gear. Rock Sound feels worlds apart from the busier Exuma parade: drop the hook off the quiet waterfront town, walk five minutes inland to swim inside the bottomless saltwater Ocean Hole teeming with tropical snapper, and restock at one of the largest, best-stocked supermarkets in all the Out Islands.',
    thingsToDo: [
      'Swim in the mysterious, bottomless saltwater Ocean Hole right inside Rock Sound — connected by subterranean tunnels to the Atlantic and packed with fearless reef fish.',
      'Rent a car for a day to explore Lighthouse Beach at the wild southern tip of Eleuthera, where cobalt Atlantic rollers meet glassy turquoise Bahama Bank.',
      'Walk the historic Cathedrals Cave limestone caverns draped in hanging banyan roots just north of town.',
      'Restock fresh produce, Bahamian baked bread, and chilled provisions at the large Rock Sound Market right off the town dinghy dock.',
    ],
    localFoodDrink:
      'Crispy fried snapper, macaroni pie, and cold Kaliks at Frigates Bar & Grill or Wild Orchids right along the quiet Rock Sound waterfront.',
    dinghyAndLanding:
      'Tie cleanly to the sturdy concrete government dock right in downtown Rock Sound (steps from the market, hardware store, and laundry).',
    skipperTip:
      'Watch the charted shallow sand tongue extending off Poison Point when entering Rock Sound from the west — stay in the wide 11–13-foot middle track until town roofs bear due east.',
  },
  {
    id: 'governors-harbour-hatchet-bay',
    order: '02',
    milepostNM: 115,
    milepostLabel: '115 NM from Exuma Cays',
    zone: 'eleuthera-staging',
    zoneLabel: 'Eleuthera & Harbour Island',
    country: 'Eleuthera, Bahamas',
    name: 'Governor’s Harbour, Hatchet Bay & Pink Sands',
    shortName: 'Governor’s Harbour',
    subtitle: 'Blush-Pink Atlantic Sands, Pastel Loyalist Village & Carved Rock-Cut Hurricane Hole',
    formattedCoords: '25°11.7′N, 076°14.9′W',
    depthFt: 15,
    holding: 'Clean white sand off Cupid’s Cay or 18-foot mud inside Hatchet Bay’s rock-cut lagoon',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Calm leeward roadstead off Cupid’s Cay in easterlies; 360-degree inland lake shelter 16 miles north inside Hatchet Bay’s dramatic blasted cliff cut',
    vibeBadge: 'Pink Sand Coast',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-7/governors-harbour-eleuthera.jpg',
    imageAlt:
      'Sweeping blush-pink coral sand beach stretching along luminous turquoise Atlantic waters on Eleuthera and Harbour Island',
    imageCredit: 'Rüdiger Stehn (Wikimedia Commons, CC BY-SA 2.0)',
    experienceStory:
      'Founded in 1648 by the Eleutheran Adventurers, Governor’s Harbour rises above its harbor in tiers of bougainvillea-draped 19th-century Loyalist clapboard homes. Anchor off Cupid’s Cay, stroll over the narrow neck of land to French Leave Beach — a sweeping blush-pink Atlantic crescent tinted by microscopic crushed red coral shells — and time Friday night for the legendary Fish Fry right along the causeway where the entire town dances under strings of bare bulbs.',
    thingsToDo: [
      'Walk the mile-long rosy-pink coral sand arc of French Leave Beach on the Atlantic shore, then cool off with sunset cocktails at Tippy’s beachfront shack.',
      'Join the whole village at Governor’s Harbour’s famous Friday Night Fish Fry on the Cupid’s Cay causeway for grilled lobster, goombay drums, and street dancing.',
      'Sail 16 miles north into Hatchet Bay — threading a sheer 90-foot-wide blasted limestone cliff passage into a surreal, dead-flat mile-long inland pond.',
      'Drive north to stand on Glass Window Bridge, where dark indigo 6,000-foot Atlantic surf crashes just yards from luminous emerald Bight of Eleuthera.',
    ],
    localFoodDrink:
      'Wood-fired Bahamian snapper and island lobster at Tippy’s, fresh-baked cinnamon rolls at Eleuthera Supply, and street-grilled mahi-mahi at Friday Night Fish Fry.',
    dinghyAndLanding:
      'Land cleanly inside the small protected concrete boat basin on the south side of Cupid’s Cay causeway; inside Hatchet Bay, tie at the rustic Alice Town dock.',
    skipperTip:
      'Governor’s Harbour is completely open to west/northwest cold-front swell — if a spring frontal passage approaches, duck 16 miles north through the rock cut into Hatchet Bay’s bombproof inner lagoon.',
  },
  {
    id: 'spanish-wells-harbour-island',
    order: '03',
    milepostNM: 155,
    milepostLabel: '155 NM from Exuma Cays',
    zone: 'eleuthera-staging',
    zoneLabel: 'Eleuthera & Harbour Island',
    country: 'North Eleuthera, Bahamas',
    name: 'Spanish Wells & Harbour Island Staging Roadstead',
    shortName: 'Spanish Wells',
    subtitle: 'Immaculate Lobster-Fleet Channel, Dunmore Town Golf Carts & Bermuda Staging Hub',
    formattedCoords: '25°32.8′N, 076°45.2′W',
    depthFt: 15,
    holding: 'Firm white sand along the leeward channel or full-service moorings & slips at Spanish Wells Yacht Haven',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Snug protected harbor channel between St. George’s Cay and Russell Island — premier offshore departure staging port',
    vibeBadge: 'Springboard',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-7/spanish-wells-eleuthera.jpg',
    imageAlt:
      'Sunlit turquoise channel at Spanish Wells on St. George’s Cay lined with neat pastel Bahamian cottages and moored sailboats',
    imageCredit: 'Rüdiger Stehn (Wikimedia Commons, CC BY-SA 2.0)',
    experienceStory:
      'Spanish Wells is the neatest, most industrious maritime village in the Bahamas — home to the nation’s wealthiest spiny-lobster fleet, manicured pastel cottages, spotless streets buzzing with golf carts, and a huge supermarket built specifically for serious reprovisioning. Take the fast water taxi over to glamorous Harbour Island (Dunmore Town) to walk three miles of postcard-famous Pink Sands Beach, then return to S/V Sur La Mer to top off diesel, reverse-osmosis water, and offshore spares before the jump north.',
    thingsToDo: [
      'Take the short water taxi across to Dunmore Town on Harbour Island to explore candy-colored Loyalist cottages and stroll three miles of legendary Pink Sands Beach.',
      'Rent a golf cart in Spanish Wells to cruise out to the tranquil turquoise sandbar at Russell Island Bridge and swim off empty north-shore beaches.',
      'Complete a major offshore grocery, diesel, propane, and marine-hardware reprovision at Food Fair and Spanish Wells Yacht Haven.',
      'Hire a certified local pilot if transiting the notoriously reef-strewn Devil’s Backbone into Harbour Island by sailboat — or keep the boat snug in Spanish Wells and ferry over.',
    ],
    localFoodDrink:
      'Fresh spiny lobster tail and conch burgers at Wreckers Waterfront Bar in Spanish Wells, or crisp rose and tropical ceviche overlooking the pink surf at Sip Sip on Harbour Island.',
    dinghyAndLanding:
      'Tie at Spanish Wells Yacht Haven or the neat public town docks along the main harbor channel; strong tidal current flows cleanly down the channel.',
    skipperTip:
      'Never attempt Devil’s Backbone reef without a local pilot on board — approaching Spanish Wells cleanly from the west keeps deep, clear water all the way to the harbor buoys.',
    portSlug: 'bermuda',
  },
  {
    id: 'hope-town-elbow-cay',
    order: '04',
    milepostNM: 215,
    milepostLabel: '215 NM from Exuma Cays',
    zone: 'abacos-springboard',
    zoneLabel: 'Abacos Springboard',
    country: 'Abaco Islands, Bahamas',
    name: 'Hope Town, Elbow Cay',
    shortName: 'Hope Town',
    subtitle: 'Candy-Striped Hand-Wound Kerosene Lighthouse, Snug Mooring Harbour & Tahiti Beach',
    formattedCoords: '26°32.4′N, 076°57.8′W',
    depthFt: 11,
    holding: 'Secure harbor mooring balls inside landlocked Hope Town Harbour or white sand off Tahiti Beach',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: 'Virtually 360-degree hurricane-hole shelter inside the narrow reef-guarded harbor entrance — postcard sailor paradise',
    vibeBadge: 'Iconic Lighthouse',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-7/hope-town-elbow-cay.jpg',
    imageAlt:
      'Iconic red-and-white candy-striped Elbow Reef Lighthouse rising above pastel pink keeper cottages and calm Hope Town Harbour',
    imageCredit: 'Dmadeo (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Sailing across the 55-mile Northeast Providence Channel brings you into the Sea of Abaco — and straight to the most photographed harbor in the Bahamas. As S/V Sur La Mer glides through the narrow entrance cut, the 1864 red-and-white striped Elbow Reef Lighthouse — the last hand-wound, kerosene-burning Fresnel lighthouse on Earth — towers right over your masthead. Golf-cart lanes wind past white picket fences, hibiscus hedges, and cozy harbor pubs buzzing with cruising crews comparing Bermuda weather windows.',
    thingsToDo: [
      'Climb the 101 spiral stairs of the 1864 Elbow Reef Lighthouse just before dusk to watch the keeper hand-crank the brass weights and light the kerosene mantle.',
      'Dinghy south at low tide to Tahiti Beach — a dazzling white-sand spit ringed by swaying coconut palms and a floating tiki barge serving cold rum punches.',
      'Stroll car-free Hope Town village lanes to visit the Wyannie Malone Historical Museum and grab fresh morning pastries at Vernon’s Grocery.',
      'Listen to the daily 0815 Cruiser’s Net on VHF 68 for Sea of Abaco weather updates, local events, and northbound Bermuda departure buddies.',
    ],
    localFoodDrink:
      'Key lime pie and fresh-baked coconut bread from Vernon’s Grocery, crispy cracked conch at Captain Jack’s, and sunset Rum Thangs on the wraparound deck of Firefly Sunset Resort.',
    dinghyAndLanding:
      'Multiple free wooden public dinghy docks line both the village shore and Lighthouse Marina side; carry a headlamp for the short dinghy ride back after dark.',
    skipperTip:
      'Enter Hope Town Harbour’s narrow entrance channel at mid-to-high tide (controlling depth ~7.5 ft at low water) and reserve a harbor mooring ball ahead on VHF 16 with Hope Town Marina.',
  },
  {
    id: 'man-o-war-marsh-harbour',
    order: '05',
    milepostNM: 230,
    milepostLabel: '230 NM • Sargasso Sea Departure',
    zone: 'abacos-springboard',
    zoneLabel: 'Abacos Springboard',
    country: 'Abaco Islands, Bahamas',
    name: 'Man-O-War Cay & Marsh Harbour Departure',
    shortName: 'Man-O-War Cay',
    subtitle: 'Handcrafted Albury Wooden Boatyards, Canvas Sail Loft & 600 NM Atlantic Jump-Off',
    formattedCoords: '26°35.9′N, 077°00.4′W',
    depthFt: 10,
    holding: 'Snug moorings inside twin sheltered Man-O-War harbours or deeper mud in Marsh Harbour',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: 'Protected calm inner harbors inside the barrier cays; 3 miles from Man-O-War Cut straight into the open Atlantic',
    vibeBadge: 'Boatbuilder Haven',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-7/man-o-war-abacos.jpg',
    imageAlt:
      'Gleaming handcrafted traditional wooden Abaco sailing dinghy floating in clear emerald water at Man-O-War Cay',
    imageCredit: 'Mike Niemi (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Just four miles north of Hope Town sits Man-O-War Cay, the traditional wooden boatbuilding capital of the Bahamas. Generations of Albury craftsmen still shape silky Abaco skiffs and bright-varnished sailing dinghies inside open-air timber sheds smelling of cedar shavings and marine varnish. Across the sound, Marsh Harbour supplies final supermarket provisioning, rigging checks, and crew flights — then, when a spring southwest cold front lines up across the Sargasso Sea, S/V Sur La Mer slips out Man-O-War Cut onto a 600-mile open-ocean reach for Bermuda.',
    thingsToDo: [
      'Walk the historic open-air Albury wooden boatbuilding yards along Queen’s Highway and pick up a hand-stitched duck-canvas duffle bag from Albury’s Sail Shop.',
      'Complete a thorough pre-Atlantic rig inspection, storm-sail check, and Maxwell’s Supermarket offshore food haul across the sound in Marsh Harbour.',
      'Check out of Bahamian Customs officially at Marsh Harbour and file your Bermuda SailClear pre-arrival declaration before leaving cell coverage.',
      'Wait patiently for a crisp post-frontal SW breeze (15–20 kts) and launch cleanly out Man-O-War Cut on an outgoing slack tide straight into deep Atlantic blue.',
    ],
    localFoodDrink:
      'Note that Man-O-War Cay is traditionally a dry island — enjoy fresh baked cinnamon rolls and island lunch at Dock ’N’ Dine, then toast offshore departure with Kaliks across the sound in Marsh Harbour.',
    dinghyAndLanding:
      'Man-O-War Marina’s spotless docks welcome visiting cruisers right along the main boatbuilding waterfront; Marsh Harbour’s Union Jack Dock puts groceries 10 minutes away.',
    skipperTip:
      'Watch the Atlantic swell in Man-O-War Cut — NEVER exit any Abaco reef cut during a strong northeast swell ("rage") when breaking surf stacks across the entrance bar.',
  },
  {
    id: 'st-georges-harbour-town-cut',
    order: '06',
    milepostNM: 800,
    milepostLabel: '800 NM • Bermuda Landfall',
    zone: 'st-georges-east-end',
    zoneLabel: 'St. George’s & East End',
    country: 'St. George’s, Bermuda',
    name: 'St. George’s Harbour & Town Cut',
    shortName: 'St. George’s Harbour',
    subtitle: 'Dramatic Limestone Town Cut Entry, UNESCO 1612 Port & Atlantic Customs Clearance',
    formattedCoords: '32°22.7′N, 064°40.6′W',
    depthFt: 20,
    holding: 'Deep sticky harbor mud in Powder Hole & Convict Bay, or slips at St. George’s Dinghy & Sports Club',
    vhfChannel: 'VHF 16 / 27 (Bermuda Radio)',
    shelterQuality: '360-degree landlocked hurricane hole ringed by pastel whitewashed limestone roofs and 17th-century British forts',
    vibeBadge: 'Atlantic Staging',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-7/st-georges-harbour.jpg',
    imageAlt:
      'Iconic coral-pink UNESCO St. George’s Town Hall framed by twin historic naval cannons and palms in King’s Square, Bermuda',
    imageCredit: 'HellcatSRT (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'After four to five exhilarating days crossing the cobalt Sargasso Sea — dodging floating golden sargassum weed lines and surfing long North Atlantic swells — the whitewashed limestone roofs of St. George’s rise like a jewel out of the ocean. Checking in on VHF 27 with friendly Bermuda Radio, you thread the sheer 40-foot limestone cliffs of Town Cut with waves breaking just yards off the rocks, then glide into glassy 400-year-old St. George’s Harbour. Tie up on Ordnance Island to clear Customs, then step ashore into cobblestone alleys straight to a frosty Dark ’n’ Stormy.',
    thingsToDo: [
      'Clear Bermuda Customs & Immigration right alongside the replica 1609 ship Deliverance on Ordnance Island, then celebrate in cobblestone King’s Square.',
      'Wander St. George’s UNESCO lanes — touring St. Peter’s Church (1612, oldest continuously used Anglican church outside Britain), the Unfinished Church, and Fort St. Catherine.',
      'Join fellow transatlantic sailors at the White Horse Pub & St. George’s Dinghy & Sports Club to compare Azores High weather charts and Gulf Stream tactics.',
      'Ride the pink Bermuda bus or e-scooter over to the original 1932 Swizzle Inn near Bailey’s Bay for a pitcher of rum swizzle and fish chowder laced with sherry peppers.',
    ],
    localFoodDrink:
      'Goslings Black Seal Dark ’n’ Stormys, spicy Bermuda fish chowder with black rum and Outerbridge’s Sherry Peppers, and wahoo nuggets at Wahoo’s Bistro right over the water.',
    dinghyAndLanding:
      'Ordnance Island hosts the official Customs Clearance dock (fly Q-flag until cleared); afterward, use the friendly St. George’s Dinghy & Sports Club or Ordnance Island public dinghy wharf.',
    skipperTip:
      'Hail Bermuda Radio (ZBM) on VHF 16/27 when 30 miles offshore — their radar operators track every yacht right around the notorious northern coral reefs and guide you cleanly into Town Cut.',
    portSlug: 'bermuda',
  },
  {
    id: 'castle-harbour-tobacco-bay',
    order: '07',
    milepostNM: 808,
    milepostLabel: '808 NM from Exuma Cays',
    zone: 'st-georges-east-end',
    zoneLabel: 'St. George’s & East End',
    country: 'East End, Bermuda',
    name: 'Castle Harbour, Nonsuch Island & Tobacco Bay',
    shortName: 'Castle Harbour & Tobacco Bay',
    subtitle: 'Sculpted Limestone Reef Spires, 1612 King’s Castle Ruins & Crystal Cave Pools',
    formattedCoords: '32°21.0′N, 064°41.4′W',
    depthFt: 16,
    holding: 'Clean sandy patches among charted coral heads in Castle Harbour (enter strictly in high sun)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Broad azure lagoon sheltered from northern swells by St. David’s Island, Cooper’s Island, and Castle Island forts',
    vibeBadge: 'Historic Lagoon',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-7/castle-harbour-tobacco-bay.jpg',
    imageAlt:
      'Sculpted weathered limestone sea stacks and calm translucent turquoise snorkeling lagoon at Tobacco Bay in St. George’s, Bermuda',
    imageCredit: 'Captain-tucker (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Just around the headland from St. George’s lies a dreamscape of sculpted karst limestone arches, centuries-old stone forts, and living turquoise coral lagoons. Snorkel among parrotfish and dramatic eroded limestone spires at Tobacco Bay, then cruise into expansive Castle Harbour — where the stone ramparts of 1612 King’s Castle guard the historic Castle Roads pass and lush Tom Moore’s Jungle hides secret crystal-blue limestone cave swimming holes.',
    thingsToDo: [
      'Snorkel between the surreal eroded limestone sea stacks of Tobacco Bay — waist-deep emerald water packed with friendly sergeant majors, blue tangs, and parrotfish.',
      'Explore the 1612 stone ruins of King’s Castle and Sea Venture era fortifications guarding the Castle Roads reef pass on Castle Island.',
      'Hike the shaded cedar trails of Walsingham Nature Reserve (Tom Moore’s Jungle) to cliff-jump into Blue Hole’s luminous turquoise grotto and tour the underground Crystal Caves.',
      'Stroll the completely unspoiled beaches and wildlife observation towers of Cooper’s Island Nature Reserve on the eastern rim of Castle Harbour.',
    ],
    localFoodDrink:
      'Chilled Rum Swizzles and grilled Bermuda fish sandwiches at Tobacco Bay Beach Bar, or historic Bermudian fine dining at Tom Moore’s Tavern (established 1652).',
    dinghyAndLanding:
      'Calm sandy dinghy landing near Cooper’s Island coves or walk/scooter 15 minutes straight over the hill from St. George’s Harbour directly to Tobacco Bay.',
    skipperTip:
      'Castle Harbour is peppered with shallow coral boiler heads and guarded by the narrow Swing Bridge — navigate visually in bright overhead sun (1000–1500) or keep S/V Sur La Mer moored in St. George’s and explore by tender & scooter.',
    portSlug: 'bermuda',
  },
  {
    id: 'hamilton-harbour-front-street',
    order: '08',
    milepostNM: 818,
    milepostLabel: '818 NM from Exuma Cays',
    zone: 'great-sound-west-end',
    zoneLabel: 'Hamilton, South Shore & Dockyard',
    country: 'Pembroke Parish, Bermuda',
    name: 'Hamilton Harbour & Royal Bermuda Yacht Club',
    shortName: 'Hamilton Harbour',
    subtitle: 'Pastel Front Street Promenade, Newport–Bermuda Race HQ & Island Provisioning',
    formattedCoords: '32°17.4′N, 064°47.1′W',
    depthFt: 22,
    holding: 'Firm harbor mud inside protected Paradise Lakes or Granaway Deep, or slips at RBYC / Hamilton Princess',
    vhfChannel: 'VHF 16 / 27',
    shelterQuality: 'Completely protected deep-water harbor tucked inside Great Sound behind Two Rock Passage',
    vibeBadge: 'Yacht Club Capital',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-7/hamilton-harbour-bermuda.jpg',
    imageAlt:
      'Sunlit view across deep blue Hamilton Harbour toward pastel Front Street buildings, Royal Bermuda Yacht Club docks, and Bermuda Cathedral',
    imageCredit: 'R Danny A (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Motor westward along Bermuda’s crystal-clear North Channel and slip through Two Rock Passage into Hamilton Harbour — where pastel pink, lemon, and mint-green colonial facades line Front Street like a sunlit postcard. This is the revered home of the Royal Bermuda Yacht Club (finish-line shrine of the iconic Newport–Bermuda Race) and Bermuda’s cosmopolitan heart for gourmet transatlantic provisioning, marine rigging shops, and lively harborfront evenings.',
    thingsToDo: [
      'Walk the yacht-lined docks of the Royal Bermuda Yacht Club (founded 1844) and raise a Dark ’n’ Stormy in honor of centuries of ocean racers.',
      'Stroll vibrant pastel Front Street, browse bespoke island shops along Reid Street, and climb the 155-step tower of the neo-Gothic Bermuda Cathedral for sweeping island views.',
      'Stock up on gourmet cheeses, European meats, fresh local produce, and Atlantic crossing staples at Miles Market right beside Hamilton Princess Marina.',
      'Catch Wednesday evening’s Harbour Nights street festival (May–Aug) featuring Gombey dancers in towering feathered headdresses, drumlines, and local artisan stalls.',
    ],
    localFoodDrink:
      'Spiny lobster pasta and harbour views at Harry’s at the Waterfront, traditional British-Bermudian pub fare at Hog Penny, and fresh baked goods from Miles Market.',
    dinghyAndLanding:
      'Anchor in scenic Granaway Deep or Paradise Lakes (a tranquil 5-minute dinghy ride across the harbor) and tie cleanly at Albuoy’s Point public dinghy dock right on Front Street.',
    skipperTip:
      'Keep a vigilant lookout for fast commuter ferries sweeping through narrow Two Rock Passage into Hamilton Harbour — give commercial vessels wide berth and monitor Bermuda Radio on VHF 27.',
  },
  {
    id: 'great-sound-horseshoe-bay',
    order: '09',
    milepostNM: 824,
    milepostLabel: '824 NM from Exuma Cays',
    zone: 'great-sound-west-end',
    zoneLabel: 'Hamilton, South Shore & Dockyard',
    country: 'Southampton & Sandys, Bermuda',
    name: 'Great Sound, Gibbs Hill & Horseshoe Bay',
    shortName: 'Great Sound & Pink Sands',
    subtitle: 'America’s Cup Sailing Amphitheater, World-Famous Pink Sand Cove & Cast-Iron Lighthouse',
    formattedCoords: '32°16.3′N, 064°50.4′W',
    depthFt: 18,
    holding: 'Clean calcareous sand inside tranquil Riddell’s Bay, Jew’s Bay, or Mangrove Bay on Great Sound',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Vast protected inland turquoise sound ringed by outer barrier reefs — flat water with brisk, clean sailing breeze',
    vibeBadge: 'Pink Sand Icon',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-7/great-sound-horseshoe-bay.jpg',
    imageAlt:
      'Blush-pink coral sand crescent, turquoise Atlantic surf, and dramatic limestone rock coves at Horseshoe Bay on Bermuda’s South Shore',
    imageCredit: 'Ekem (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Great Sound is one of the finest flat-water sailing arenas on the planet — which is precisely why the 35th America’s Cup chose its luminous turquoise expanse. Drop the hook off Jew’s Bay right below the soaring 1846 cast-iron tower of Gibbs Hill Lighthouse, then hike ten minutes south over the ridge to the South Shore’s crowning jewel: Horseshoe Bay, where blush-pink coral sand curves into secret turquoise tide pools framed by limestone sea arches.',
    thingsToDo: [
      'Walk the blush-pink crescent of Horseshoe Bay early in the morning, then follow the scenic South Shore coastal dune trail eastward across hidden Jobson’s Cove and Warwick Long Bay.',
      'Climb all 185 spiral iron stairs to the outdoor gallery of 1846 Gibbs Hill Lighthouse — one of the oldest cast-iron lighthouses in the world — for 360-degree reef panoramas.',
      'Sail an exhilarating afternoon tacking triangle across Great Sound past Somerset Bridge (the world’s smallest working drawbridge, opening just 32 inches for a sailboat mast!).',
      'Watch glowing golden sunset from the waterfront terrace of The Dock at the Waterlot overlooking your anchored mast in Jew’s Bay.',
    ],
    localFoodDrink:
      'Wood-fired pizza and cold Bermuda craft ales at The Dining Room at Gibbs Hill Lighthouse, or fresh rockfish and rum cocktails at Woody’s Drive-In near Somerset Bridge.',
    dinghyAndLanding:
      'Tie neatly at Jew’s Bay public landing right below Gibbs Hill Lighthouse (10-minute ride or walk to Horseshoe Bay), or at Somerset Bridge Watersports dock in Mangrove Bay.',
    skipperTip:
      'Never try to anchor on Bermuda’s exposed South Shore off Horseshoe Bay — keep S/V Sur La Mer safely tucked inside protected Great Sound and enjoy the 10-minute hike across the narrow peninsula.',
  },
  {
    id: 'royal-naval-dockyard-vixen',
    order: '10',
    milepostNM: 830,
    milepostLabel: '830 NM • Milestone 08 Finale',
    zone: 'great-sound-west-end',
    zoneLabel: 'Hamilton, South Shore & Dockyard',
    country: 'Ireland Island, Bermuda',
    name: 'Royal Naval Dockyard & HMS Vixen Wreck',
    shortName: 'Royal Naval Dockyard',
    subtitle: '19th-Century British Sea Fortress, Ironclad Shipwreck & Transatlantic Rig-Check Base',
    formattedCoords: '32°19.6′N, 064°50.1′W',
    depthFt: 24,
    holding: 'Protected moorings & deep-water slips inside Camber Basin or sandy holding off Mangrove Bay',
    vhfChannel: 'VHF 16 / 27',
    shelterQuality: 'Massive stone breakwater basin built for the 19th-century Royal Navy fleet — rock-solid pre-Atlantic staging',
    vibeBadge: 'Milestone 08 Finale',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-7/royal-naval-dockyard.jpg',
    imageAlt:
      'Sunlit 19th-century cut-limestone bastion walls, historic naval cannons, and Commissioner’s House overlooking azure water at Royal Naval Dockyard, Bermuda',
    imageCredit: 'SeanMD80 (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Standing atop the massive hand-cut limestone bastions of the Royal Naval Dockyard — built in 1809 as Britain’s "Gibraltar of the West" — feels like stepping into the launching pad for the entire Atlantic crossing. Explore 500 years of shipwreck treasure and maritime history inside the National Museum of Bermuda, snorkel around the rusted iron bow of 1865 gunboat HMS Vixen jutting out of neon flats just off Daniel’s Head, stock warm Goslings rum cakes for night watches, and perform final masthead checks before setting sail 1,850 nautical miles east to the Azores.',
    thingsToDo: [
      'Explore the National Museum of Bermuda inside the 16-acre Keep Fortress — packed with 17th-century Spanish galleon gold, massive naval cannons, and Commissioner’s House panoramas.',
      'Kayak or dinghy out from Daniel’s Head to snorkel the dramatic bow-up 1865 ironclad shipwreck HMS Vixen surrounded by clouds of friendly bream and blue tangs.',
      'Sample warm rum-soaked cakes straight from the oven at the Bermuda Rum Cake Company and browse local glassblowers inside the historic Clocktower Mall.',
      'Complete final Atlantic passage rig checks, fuel & water top-off, and crew departure briefing at Dockyard / St. George’s before casting off for Horta in the Azores.',
    ],
    localFoodDrink:
      'Fresh-baked Goslings Black Seal rum cakes, house-brewed Dockyard IPA at the Frog & Onion Pub inside the 1853 stone cooperage, and crispy wahoo sandwiches.',
    dinghyAndLanding:
      'Clean cruiser dinghy access inside Dockyard’s protected Camber Basin (Pier 41 Marina offers diesel, water, showers, and haul-out marine services right beside the fortress).',
    skipperTip:
      'Before departing Bermuda for Leg 8’s 1,850 NM transatlantic crossing to Horta, clear out officially at St. George’s Ordnance Island and download fresh GRIBs of the Azores High ridge position.',
    portSlug: 'bermuda',
  },
];

export const LEG_7_ZONE_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'All 10 Stops' },
  { id: 'eleuthera-staging', label: 'Eleuthera & Pink Sands (3)' },
  { id: 'abacos-springboard', label: 'Abacos Springboard (2)' },
  { id: 'st-georges-east-end', label: 'St. George’s & East End (2)' },
  { id: 'great-sound-west-end', label: 'Hamilton & Dockyard (3)' },
];

export const LEG_7_GUIDE: CoastalLegGuide = {
  id: 'leg-7',
  legNumber: 7,
  shortTabLabel: 'Leg 7 · Exumas → Bermuda',
  routeLabel: LEG_7_METADATA.routeLabel,
  heading: LEG_7_METADATA.heading,
  totalNM: LEG_7_METADATA.totalNM,
  window: LEG_7_METADATA.window,
  prevailingWind: LEG_7_METADATA.prevailingWind,
  windBadge: LEG_7_METADATA.windBadge,
  windSubtitle: LEG_7_METADATA.windSubtitle,
  currentAssist: LEG_7_METADATA.currentAssist,
  summary: LEG_7_METADATA.summary,
  defaultJoinPort: 'bermuda',
  ctaLabel: 'Claim Leg 7 Crew Berth',
  zoneFilters: LEG_7_ZONE_FILTERS,
  stops: LEG_7_ANCHORAGES,
};
