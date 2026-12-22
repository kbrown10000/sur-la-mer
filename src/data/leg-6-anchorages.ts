import { CoastalLegGuide, LegAnchorageStop } from '@/types/ports';

export const LEG_6_METADATA = {
  legNumber: 6,
  routeLabel: 'LEG 06 • GRAND CAYMAN TO EXUMA CAYS, BAHAMAS',
  heading: 'GULF STREAM ELEVATOR, SUNKEN WRECKS & NEON TURQUOISE CAYS',
  totalNM: 790,
  window: 'Late Mar–Apr 2028',
  prevailingWind: 'ESE 12–19 kts trades',
  windBadge: '+2.5 KT',
  windSubtitle: 'Gulf Stream Lift',
  currentAssist: '+2.5 kt Gulf Stream Elevator!',
  summary:
    'Round western Cuba into the Dry Tortugas’ 19th-century ocean fortress, toast sunset behind Key West’s schooners, and launch across the cobalt Gulf Stream onto the shallow Great Bahama Bank — snorkeling Bimini’s concrete rum-runner wreck, meeting rock iguanas at Allen’s Cay, hiking Boo Boo Hill in Warderick Wells, swimming with nurse sharks at Compass Cay and pigs off Staniel Cay, and celebrating in George Town.',
};

export const LEG_6_ANCHORAGES: LegAnchorageStop[] = [
  {
    id: 'dry-tortugas-fort-jefferson',
    order: '01',
    milepostNM: 275,
    milepostLabel: '275 NM from Grand Cayman',
    zone: 'florida-keys-stream',
    zoneLabel: 'Florida Keys & Gulf Stream',
    country: 'Florida Keys, USA',
    name: 'Dry Tortugas & Fort Jefferson',
    shortName: 'Dry Tortugas',
    subtitle: 'Hexagonal 19th-Century Brick Ocean Fortress Ringed by Neon Coral Flats',
    formattedCoords: '24°37.7′N, 082°52.4′W',
    depthFt: 18,
    holding: 'Firm white coral sand inside the designated anchorage outside the brick moat wall',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Good northern reef shelter behind Garden Key & Bush Key; roll builds only in strong southwesterlies',
    vibeBadge: 'Ocean Fortress',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-6/dry-tortugas-fort-jefferson.jpg',
    imageAlt:
      'Aerial view of hexagonal brick Fort Jefferson rising from shallow electric-turquoise coral reefs at Dry Tortugas National Park',
    imageCredit: 'U.S. National Park Service (Wikimedia Commons, Public Domain)',
    experienceStory:
      'After riding the Yucatan Current around Cabo San Antonio and across the Florida Straits, seeing 16 million hand-laid bricks rise straight out of open ocean 70 miles west of Key West feels like stumbling onto a mirage. Once the afternoon seaplanes and Yankee Freedom ferry depart at 1500, only a handful of cruising sailboats remain in the anchorage. You have the entire Civil War fortress, moat wall, and star-drenched dark-sky horizon to yourselves — with loggerhead turtles surfacing beside the hull at dusk.',
    thingsToDo: [
      'Walk the sweeping brick casemate ramparts of Fort Jefferson at golden hour, including the cell of Dr. Samuel Mudd and panoramic views over the moat.',
      'Snorkel straight off the South Coaling Dock pilings — packed with massive goliath grouper, tarpon, purple sea fans, and neon schools of blue tangs.',
      'Kayak or dinghy across to Loggerhead Key (3 miles west, permit/check-in with rangers) to drift-snorkel the 1907 Windjammer shipwreck on Little Africa Reef.',
      'Watch thousands of nesting sooty terns wheel above Bush Key in spring while sipping sunset cocktails on the foredeck under Bortle-Class-1 stars.',
    ],
    localFoodDrink:
      'Zero restaurants or stores ashore — fully self-sufficient galley feast of freshly caught Florida Straits mahi-mahi and chilled Key lime pie aboard.',
    dinghyAndLanding:
      'Beach your dinghy cleanly on the designated white sand north of the ferry dock inside the swim-buoyed corner; register at the National Park kiosk ($15/person park pass or America the Beautiful Pass).',
    skipperTip:
      'Watch the strict National Park Research Natural Area no-anchoring boundary buoys around Loggerhead Key, and clear U.S. CBP ROAM on your phone as soon as Starlink or Key West cell signal picks up.',
    portSlug: 'exuma-cays',
  },
  {
    id: 'key-west-bight-sunset-key',
    order: '02',
    milepostNM: 345,
    milepostLabel: '345 NM from Grand Cayman',
    zone: 'florida-keys-stream',
    zoneLabel: 'Florida Keys & Gulf Stream',
    country: 'Florida Keys, USA',
    name: 'Key West Bight & Sunset Key Anchorage',
    shortName: 'Key West',
    subtitle: 'Historic Schooner Seaport, Mallory Square Sunsets & Gulf Stream Staging',
    formattedCoords: '24°33.7′N, 081°48.5′W',
    depthFt: 16,
    holding: 'Dense calcareous marl sand off Fleming Key or City Marina mooring field off Garrison Bight',
    vhfChannel: 'VHF 16 / 09',
    shelterQuality: 'Protected anchorage behind Wisteria Island & Sunset Key; strong tidal current runs through the main ship channel',
    vibeBadge: 'Conch Republic',
    recommendedStay: '2–4 nights',
    imageUrl: '/images/leg-6/key-west-harbor.jpg',
    imageAlt:
      'Classic two-masted schooner and sloop sailing past palm-fringed Sunset Key in turquoise Key West harbor under sunlit cumulus clouds',
    imageCredit: 'Julian Lupyan (Wikimedia Commons, CC0)',
    experienceStory:
      'Key West is pure sailor theater. As S/V Sur La Mer drops the hook just off Wisteria Island and palm-fringed Sunset Key, classic wooden topsail schooners ghost past with cannon salutes and jib-topsails glowing amber in the Mallory Square sunset. Ashore, roosters strut past gingerbread Conch houses, live acoustic guitars spill out of Schooner Wharf Bar, and every marine chandlery, rigging shop, and supermarket you could want stands ready before launching across the Gulf Stream to the Bahamas.',
    thingsToDo: [
      'Watch the daily fleet of historic wooden schooners tack past Sunset Key while grabbing waterfront happy hour at Schooner Wharf Bar in Key West Bight.',
      'Tour Ernest Hemingway’s coral-rock house (complete with six-toed descendants of Snow White) and climb the 88 iron steps of the Key West Lighthouse.',
      'Rent cruiser bikes to pedal the flat palm-shaded lanes of Old Town from the Southernmost Point buoy to Fort Zachary Taylor State Park’s reef beach.',
      'Top off water, diesel, propane, and fresh Publix provisions before monitoring the Gulf Stream north-wind forecast for a glassy crossing to Bimini.',
    ],
    localFoodDrink:
      'Peel-and-eat Key West pink shrimp, crispy yellowtail snapper sandwiches at BO’s Fish Wagon, frozen chocolate-dipped Key lime pie on a stick, and Hemingway daiquiris.',
    dinghyAndLanding:
      'Use the paid City Dinghy Dock right inside Key West Historic Seaport (Key West Bight) — steps from West Marine, ice, showers, and Schooner Wharf Bar.',
    skipperTip:
      'NEVER cross the Gulf Stream with any northerly wind component (NW, N, or NE) opposing the 3-knot northward current — wait patiently in Key West until winds clock E or SE for a fast, dry beam reach.',
  },
  {
    id: 'bimini-alice-town-sapona',
    order: '03',
    milepostNM: 490,
    milepostLabel: '490 NM from Grand Cayman',
    zone: 'bimini-nassau',
    zoneLabel: 'Bimini & New Providence',
    country: 'Bimini, Bahamas',
    name: 'Bimini, Alice Town & SS Sapona Wreck',
    shortName: 'Bimini & SS Sapona',
    subtitle: 'First Bahamian Bank Landfall, Hemingway Lore & Concrete Rum-Runner Shipwreck',
    formattedCoords: '25°39.0′N, 079°17.6′W',
    depthFt: 14,
    holding: 'Pure bright white Bahama Bank sand off South Bimini or protected marina slips inside Alice Town',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: 'Good lee off West Beach in prevailing easterlies; tuck inside Bimini Blue Water or Big Game Club if a cold front swings west',
    vibeBadge: 'Gulf Stream Landfall',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-6/bimini-sapona.jpg',
    imageAlt:
      'Weathered concrete hull and skeletal ribs of the 1920s shipwreck SS Sapona rising dramatically out of shallow turquoise water off South Bimini',
    imageCredit: 'Compsciscubadive (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Crossing the sapphire Gulf Stream wall and watching the depth sounder leap from 2,400 feet to 15 feet of glowing neon-aquamarine over the Great Bahama Bank is one of the defining thrills in cruising. Just three miles south of Alice Town, the ghostly concrete ribs of the SS Sapona — built by Henry Ford’s wartime fleet and later a Prohibition rum warehouse grounded in a 1926 hurricane — tower dramatically above the flats. Fly your yellow Q-flag, clear Bahamian Customs at Alice Town, and hoist the aquamarine-and-gold courtesy flag.',
    thingsToDo: [
      'Snorkel right through the open sunlit arches of the grounded concrete wreck SS Sapona in 15 feet of gin-clear water swarming with French grunts and barracuda.',
      'Walk King’s Highway in Alice Town to pick up warm cinnamon-sweet Bimini bread straight from Charlie’s Bakery and inspect Ernest Hemingway’s marlin photos at Big Game Club.',
      'Drift-snorkel the mysterious submerged limestone blocks of Bimini Road off North Bimini and watch wild Atlantic spotted dolphins bow-ride along the Bank drop-off.',
      'Time a high-tide morning departure across the Great Bahama Bank toward the Northwest Channel Light — 65 miles of flat, sunlit 10-foot turquoise sailing.',
    ],
    localFoodDrink:
      'Freshly chopped scorched conch salad made to order at Stuart’s Conch Stand, warm toasted Bimini bread with butter, and frosty Kalik Gold beers.',
    dinghyAndLanding:
      'Clear Bahamian Immigration & Customs via Click2Clear and dock briefly at Bimini Big Game Club or Browns Marina in Alice Town; dinghy straight out to the Sapona wreck in calm morning seas.',
    skipperTip:
      'Enter North Bimini’s shifting sandbar entrance ONLY on a rising tide with good overhead sun — a 6.5-foot draft Jeanneau 49 prefers mid-to-high tide through the cut and off South Bimini’s deeper west anchorage.',
  },
  {
    id: 'nassau-harbour-rose-island',
    order: '04',
    milepostNM: 610,
    milepostLabel: '610 NM from Grand Cayman',
    zone: 'bimini-nassau',
    zoneLabel: 'Bimini & New Providence',
    country: 'New Providence, Bahamas',
    name: 'Nassau Harbour & Rose Island',
    shortName: 'Nassau & Rose Island',
    subtitle: 'Tongue of the Ocean Crossing, Crew Airport Hub & Coral-Fringed Outer Cay',
    formattedCoords: '25°05.2′N, 077°15.8′W',
    depthFt: 15,
    holding: 'Clean white sand inside Rose Island’s protected Lower Harbour coves or full-service slips at Nassau Yacht Haven',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: 'Calm turquoise lee on Rose Island’s southern beaches in easterlies; hurricane-grade marina slips inside Nassau Harbour behind Paradise Island',
    vibeBadge: 'Crew Swap & Reefs',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-6/nassau-rose-island.jpg',
    imageAlt:
      'Sunlit aerial view of Nassau Harbour, pastel colonial waterfront, emerald channel, and Paradise Island in The Bahamas',
    imageCredit: 'Quintin Soloviev (Wikimedia Commons, CC BY 4.0)',
    experienceStory:
      'After skimming across the Great Bahama Bank and gliding over the abyssal 6,000-foot cobalt trench of the Tongue of the Ocean, New Providence rises on the horizon as the ultimate logistics and crew-exchange hub before the remote Exuma Cays. Stock the galley with fresh Bahamian produce, welcome fly-in family straight from Lynden Pindling International Airport (NAS), and slip just 4 miles east to uninhabited Rose Island — where powdery white beaches and coral gardens feel worlds away from the cruise piers.',
    thingsToDo: [
      'Pick up incoming family or crew at NAS airport (25 minutes from Yacht Haven / Palm Cay) and do a major supermarket & rum reprovision before heading south.',
      'Drop the hook off Rose Island’s First Beach or Green Cay to snorkel lively elkhorn coral heads and spot green sea turtles grazing the seagrass.',
      'Stroll historic pastel-pink Parliament Square, climb the hand-carved 66 limestone steps of Queen’s Staircase, and sample small-batch rum at John Watling’s Distillery.',
      'Stage overnight at Palm Cay Marina or Rose Island for an early sunrise launch across the 30-mile Yellow Bank straight to Allen’s Cay.',
    ],
    localFoodDrink:
      'Cracked conch, crispy snapper, peas ’n’ rice, and fresh guava duff at Arawak Cay’s lively Fish Fry, paired with a Bahama Mama or Sands Pink Radler.',
    dinghyAndLanding:
      'Use Palm Cay Marina (southeast shore, closest jump-off to the Exumas) or Nassau Yacht Haven / Harbour Central Marina inside the harbor; never leave dinghies unlocked downtown.',
    skipperTip:
      'When sailing east from Nassau across the Yellow Bank toward Allen’s Cay, keep a sharp bow lookout in high sun (1000–1500) — isolated dark coral heads ("bommies") rise abruptly to 4 feet out of 12-foot white sand.',
  },
  {
    id: 'allens-cay-highbourne',
    order: '05',
    milepostNM: 650,
    milepostLabel: '650 NM from Grand Cayman',
    zone: 'northern-exumas',
    zoneLabel: 'Northern Exumas',
    country: 'Exuma Cays, Bahamas',
    name: 'Allen’s Cay & Highbourne Cay',
    shortName: 'Allen’s Cay',
    subtitle: 'Prehistoric Endangered Rock Iguanas & Gateway to the Exuma Chain',
    formattedCoords: '24°45.1′N, 076°50.4′W',
    depthFt: 12,
    holding: 'Hard-packed oolitic sand inside the narrow crystal-clear basin between Leaf Cay and U Cay',
    vhfChannel: 'VHF 16 / 09',
    shelterQuality: 'Superb 360-degree protection inside the inner cay ring; watch tidal current swinging hulls cleanly on every ebb and flood',
    vibeBadge: 'Iguana Sanctuary',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-6/allens-cay-iguanas.jpg',
    imageAlt:
      'Endangered Northern Bahamian rock iguanas basking in golden afternoon light on the powdery white sand beach of Allen’s Cay in the Exumas',
    imageCredit: 'Jakob Owens (Wikimedia Commons, CC0)',
    experienceStory:
      'The moment your keel glides into the glowing pool between Leaf Cay and Southwest Allen’s Cay, the Exumas cast their spell. Before your dinghy bow even kisses the blindingly white beach, a prehistoric welcoming committee of two-foot-long pink-and-slate Northern Bahamian rock iguanas — an endangered species found almost nowhere else on Earth — waddles briskly out of the sea-grape scrub. Just 4 miles south, Highbourne Cay’s horseshoe beach and hilltop boutique marina offer fuel, fresh-baked bread, and jaw-dropping views down the entire Exuma spine.',
    thingsToDo: [
      'Walk the untouched white sand crescent of Leaf Cay and Southwest Allen’s Cay to observe endangered rock iguanas up close (look and photograph — never feed them human food or sand-coated fruit).',
      'Snorkel the shallow western coral ledge off Allen’s Cay where juvenile reef sharks, spotted eagle rays, and queen angelfish patrol clear 10-foot water.',
      'Hop 4 miles south to Highbourne Cay’s Atlantic-side Horseshoe Bay — a half-mile crescent of electric turquoise untouched by footprints.',
      'Grab fresh-baked sourdough, ice, and chilled cocktails at Xuma’s hilltop restaurant overlooking the entire Highbourne marina basin.',
    ],
    localFoodDrink:
      'Fresh-baked loaves from Highbourne Cay Marina’s little provisioning store, grilled blackened grouper tacos, and icy cold Goombay Smashes at Xuma’s.',
    dinghyAndLanding:
      'Anchor cleanly in 10–12 feet in the main basin west of Leaf Cay and motor slowly onto the northern beach of Leaf Cay; mind shallow sand shoals on the eastern side at low tide.',
    skipperTip:
      'Because tidal currents reverse 180 degrees twice daily through the Allen’s Cay channel, set your anchor firmly with a bridle or Bahamian moor so the chain never wraps the keel on the tide turn.',
  },
  {
    id: 'normans-cay-plane-wreck',
    order: '06',
    milepostNM: 665,
    milepostLabel: '665 NM from Grand Cayman',
    zone: 'northern-exumas',
    zoneLabel: 'Northern Exumas',
    country: 'Exuma Cays, Bahamas',
    name: 'Norman’s Cay & Sunken Smuggler Plane',
    shortName: 'Norman’s Cay',
    subtitle: 'Cartel-Era Submerged Curtiss C-46 Wreck, Shifting Sandbars & Barefoot Beach Bar',
    formattedCoords: '24°35.8′N, 076°49.4′W',
    depthFt: 11,
    holding: 'Thick clean white sand off the southwest airstrip beach or inside Norman’s Pond lagoon',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Calm turquoise anchorage on the protected western lee in normal ESE trades; deep-water Exuma Sound sits right outside the cut',
    vibeBadge: 'Sunken Plane Wreck',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-6/normans-cay-plane.jpg',
    imageAlt:
      'Small island prop plane descending over glowing neon-turquoise shallows toward the famous coastal airstrip at Norman’s Cay in the Exuma Cays',
    imageCredit: 'Craig Talbert (Wikimedia Commons, CC BY 2.0)',
    experienceStory:
      'Norman’s Cay wears one of the wildest backstories in the Bahamas. In the late 1970s, Medellín cartel kingpin Carlos Lehder turned this tranquil 4-mile island into a private smuggling fortress — and the twin-engine Curtiss C-46 Commando cargo plane that overshot the runway in 1980 still rests intact in 10 feet of crystal-clear water just off the southwest tip. Today the dark history has dissolved into pure Exuma magic: shifting neon sandbars at low tide, bonefish tailing in the pond, and a laid-back wood-deck beach bar overlooking the turquoise anchorage.',
    thingsToDo: [
      'Snorkel around and over the sunken twin-engine C-46 smuggler plane wreck at slack low tide — now an extraordinary artificial reef teeming with snappers, sergeant majors, and banded coral shrimp.',
      'Time a dead-low-tide walk out onto the mile-long dazzling white sandbar that emerges off the southern tip between Norman’s Cay and Saddle Cay.',
      'Paddleboard quietly into Norman’s Pond at high water to spot juvenile lemon sharks, bonefish, and snowy egrets gliding over glass-calm flats.',
      'Watch twin-engine bush planes touch down just yards above the turquoise shallows while enjoying cold drinks and sunset over the anchorage at MacDuff’s.',
    ],
    localFoodDrink:
      'Fresh Bahamian conch fritters, grilled mahi-mahi sandwiches, and cold Kalik beers on the breezy deck of MacDuff’s beach restaurant.',
    dinghyAndLanding:
      'Tie up to the floating dinghy buoy line right beside the sunken plane wreck (never anchor your dinghy on the coral!) or beach cleanly in front of MacDuff’s.',
    skipperTip:
      'Tidal current rips 3–4 knots across the sunken plane wreck on mid-tide — ALWAYS plan your snorkel for dead slack water (low slack gives the shallowest, brightest overhead light).',
  },
  {
    id: 'warderick-wells-exuma-park',
    order: '07',
    milepostNM: 690,
    milepostLabel: '690 NM from Grand Cayman',
    zone: 'northern-exumas',
    zoneLabel: 'Northern Exumas',
    country: 'Exuma Cays, Bahamas',
    name: 'Warderick Wells — Exuma Land & Sea Park',
    shortName: 'Warderick Wells',
    subtitle: 'Emerald Horseshoe Mooring Field, Boo Boo Hill Driftwood Shrine & No-Take Reefs',
    formattedCoords: '24°23.4′N, 076°37.5′W',
    depthFt: 12,
    holding: 'Heavy-duty Bahamas National Trust park mooring balls lining the deep emerald horseshoe channel',
    vhfChannel: 'VHF 09 / 16',
    shelterQuality: '360-degree natural sand-spit protection inside a winding tidal river channel — the most photogenic mooring field in the Bahamas',
    vibeBadge: 'Park Mecca',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-6/warderick-wells.jpg',
    imageAlt:
      'Translucent neon-turquoise lagoon, coastal limestone headlands, and untouched white coral sand inside the Exuma Cays Land and Sea Park at Warderick Wells',
    imageCredit: 'Craig Stanfill (Wikimedia Commons, CC BY-SA 2.0)',
    experienceStory:
      'Ask any veteran Caribbean cruiser for the single most unforgettable anchorage in the Bahamas, and nine out of ten name the North Mooring Field at Warderick Wells. S/V Sur La Mer threads a ribbon of impossibly bright emerald water winding between blinding white sandbars, tying onto a park mooring ball surrounded by untouched 176-square-mile marine sanctuary. Because fishing and shell collecting have been banned here since 1958, Nassau grouper grow as big as golden retrievers, spiny lobsters crowd every ledge, and the silence at night is broken only by the gentle hiss of the Atlantic surf across the limestone ridge.',
    thingsToDo: [
      'Hike the rocky limestone trail to the summit of Boo Boo Hill to add a hand-painted S/V Sur La Mer driftwood board to the famous cairn of cruising yachts from around the globe.',
      'Inspect the 53-foot bleached sperm whale skeleton outside Park Headquarters and take the ridge trail over to the thundering Atlantic blowholes on the windward shore.',
      'Drift-snorkel the Emerald Rock and Coral Gardens reef ledges along the southern cut — brimming with fearless Nassau grouper, eagle rays, and reef sharks.',
      'Take the dinghy at half-tide to explore the winding mangrove creeks and watch the sun set from the giant white sandbar right beside your bow.',
    ],
    localFoodDrink:
      'No commercial bars or stores inside the national park — fire up the transom grill for sunset sundowners aboard and attend the friendly cruiser potluck on Headquarters Beach.',
    dinghyAndLanding:
      'Park Headquarters beach offers a spotless soft-sand dinghy landing with trail maps, trash drop-off, park merchandise, and mooring fee check-in (VHF 09 on arrival).',
    skipperTip:
      'Reserve a North Mooring Field ball online via Dockwa/BNT well in advance for March–April, and enter the shallow western sandbar approach only at mid-to-high tide (deepest water hugs the green channel markers).',
    portSlug: 'exuma-cays',
  },
  {
    id: 'compass-cay-nurse-sharks',
    order: '08',
    milepostNM: 710,
    milepostLabel: '710 NM from Grand Cayman',
    zone: 'central-southern-exumas',
    zoneLabel: 'Central & Southern Exumas',
    country: 'Exuma Cays, Bahamas',
    name: 'Compass Cay & Rachel’s Bubble Bath',
    shortName: 'Compass Cay',
    subtitle: 'Friendly Marina Nurse Sharks, Natural Atlantic Foam Pool & Rocky Dundas Caves',
    formattedCoords: '24°15.8′N, 076°30.9′W',
    depthFt: 10,
    holding: 'Protected sandy pockets along the western bank or snug slips inside Compass Cay’s mangrove lagoon',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Well-sheltered natural inland harbor surrounded by low limestone hills, mangroves, and shallow sandbars',
    vibeBadge: 'Nurse Sharks',
    recommendedStay: '2 nights',
    imageUrl: '/images/leg-6/compass-cay-sharks.jpg',
    imageAlt:
      'Docile Caribbean nurse shark gliding peacefully over coral reef in sunlit blue Bahamian waters near Compass Cay',
    imageCredit: 'R Vasconcellos (Wikimedia Commons, CC BY 4.0)',
    experienceStory:
      'Compass Cay delivers two of the most surreal water experiences in the entire voyage within a single barefoot afternoon. Right beside the rustic wooden marina dock, a dozen silky, docile six-foot nurse sharks lounge like underwater puppies on the submerged cleaning platform — gliding calmly past your ankles as you wade down the wooden steps. Then hike ten minutes north along the palm-shaded sand track to Rachel’s Bubble Bath, where Atlantic rollers surge over a limestone wall into a calm crystal lagoon, whipping the pool into natural frothy seafoam.',
    thingsToDo: [
      'Wade down the submerged wooden dock steps at Compass Cay Marina to swim alongside the famous resident pod of gentle Caribbean nurse sharks (keep fingers tucked — no dangling jewelry!).',
      'Hike the short shaded island trail to Rachel’s Bubble Bath at mid-to-high tide to float in the naturally foaming turquoise rock pool fed by crashing Exuma Sound swells.',
      'Take the dinghy 2 miles north to Rocky Dundas at low slack tide to swim beneath the limestone arch into a cathedral sea cave lit by overhead sunbeams and hung with stalactites.',
      'Stroll the mile-long crescent of Crescent Beach on the eastern Atlantic shore — completely deserted powder sand with turquoise breakers rolling in.',
    ],
    localFoodDrink:
      'Cold Kalik beers, grilled island burgers, and fresh conch salad from Tucker’s casual open-air harbor bar overlooking the shark dock.',
    dinghyAndLanding:
      'Anchor cleanly on the deeper sandy crescent just west of Compass Cay Cut or reserve a slip inside the basin; small landing fee ($15/person) grants full access to the shark dock and trails.',
    skipperTip:
      'For a 6.5-foot draft Jeanneau 49, anchor outside in the deeper sandy flats west of the southern entrance or enter the marina channel ONLY right at high tide after hailing Tucker on VHF 16.',
    portSlug: 'exuma-cays',
  },
  {
    id: 'staniel-cay-thunderball-pigs',
    order: '09',
    milepostNM: 720,
    milepostLabel: '720 NM from Grand Cayman',
    zone: 'central-southern-exumas',
    zoneLabel: 'Central & Southern Exumas',
    country: 'Exuma Cays, Bahamas',
    name: 'Staniel Cay, Thunderball Grotto & Pig Beach',
    shortName: 'Staniel Cay & Pig Beach',
    subtitle: 'James Bond Underwater Cave, Big Major’s Swimming Pigs & Legendary Yacht Club',
    formattedCoords: '24°10.2′N, 076°26.6′W',
    depthFt: 14,
    holding: 'Flawless white coral sand off Big Major’s Spot with generous swinging room for deep-draft yachts',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Superb all-round lee inside Big Major’s deep bay (except strong westerlies); vibrant cruiser fleet hub',
    vibeBadge: 'Bond & Pigs',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-6/staniel-cay-pig-beach.jpg',
    imageAlt:
      'Two famous Exuma swimming pigs floating in crystal-clear turquoise water off the white coral sand shore of Big Major Cay near Staniel Cay',
    imageCredit: 'cdorobek (Wikimedia Commons, CC BY 2.0)',
    experienceStory:
      'Big Major’s Spot and Staniel Cay form the electric beating heart of the Exumas. Drop the hook in 14 feet of diamond-clear sand and you are a five-minute dinghy ride from three world-famous icons: paddle right into the hollow limestone cavern of Thunderball Grotto (where Sean Connery filmed James Bond’s underwater fight scene), greet the charismatic swimming pigs paddling eagerly out from Big Major’s white sand beach at sunrise, and tie the tender beneath the glowing colorful bungalows of Staniel Cay Yacht Club for ice-cold Goombay Smashes and cruiser stories.',
    thingsToDo: [
      'Snorkel inside Thunderball Grotto at dead low slack tide — swim beneath the rocky arch into a sunlit natural dome swarming with fluorescent yellowtail snapper and sergeant majors.',
      'Dinghy over to Big Major’s Pig Beach right at 0730 before the Nassau day-boats arrive to watch the resident swimming pigs paddle out into glassy turquoise shallows.',
      'Reserve a dinner table at the iconic Staniel Cay Yacht Club — or shoot pool with visiting yacht crews and bush pilots at the legendary waterfront bar.',
      'Restock fresh island produce at the Pink Pearl or Blue Store in Staniel Cay village and take a sunset dinghy cruise out to the shifting sandbars of Pipe Creek.',
    ],
    localFoodDrink:
      'Signature Goombay Smashes, chilled Kalik Gold, cracked conch, and three-course harborfront dinner (cracked lobster or Bahamian grouper) at Staniel Cay Yacht Club.',
    dinghyAndLanding:
      'Generous cruiser dinghy dock right inside Staniel Cay Yacht Club (fuel, water, ice, trash, and Wi-Fi) plus easy calm-water stern-anchor anchoring right off Pig Beach.',
    skipperTip:
      'NEVER swim into Thunderball Grotto during peak flood or ebb current — wait strictly for low slack tide when the entrance arch opens cleanly above water and current drops to zero.',
    portSlug: 'exuma-cays',
  },
  {
    id: 'george-town-stocking-island',
    order: '10',
    milepostNM: 790,
    milepostLabel: '790 NM • Milestone 07 Finale',
    zone: 'central-southern-exumas',
    zoneLabel: 'Central & Southern Exumas',
    country: 'Great Exuma, Bahamas',
    name: 'George Town, Elizabeth Harbour & Stocking Island',
    shortName: 'George Town & Stocking Island',
    subtitle: 'Cruiser Capital of the Bahamas, Chat ’N’ Chill Conch & Family Island Regatta',
    formattedCoords: '23°30.8′N, 075°45.8′W',
    depthFt: 16,
    holding: 'Deep firm white sand off Volleyball Beach, Monument Beach, or Sand Dollar Beach along Stocking Island',
    vhfChannel: 'VHF 16 / 68 / 72',
    shelterQuality: 'Vast six-mile turquoise lagoon shielded from Exuma Sound swells by Stocking Island — room for 300+ cruising yachts',
    vibeBadge: 'Milestone 07 Finale',
    recommendedStay: '5–7 nights',
    imageUrl: '/images/leg-6/george-town-exuma.jpg',
    imageAlt:
      'Turquoise Atlantic surf rolling onto powdery white coral sand along Stocking Island guarding Elizabeth Harbour at George Town, Great Exuma',
    imageCredit: 'Rüdiger Stehn (Wikimedia Commons, CC BY-SA 2.0)',
    experienceStory:
      'Seven hundred ninety nautical miles from Grand Cayman, S/V Sur La Mer rounds the northern beacon into Elizabeth Harbour and drops anchor off Stocking Island — the beloved cruiser capital of the Bahamas. Every morning at 0800, the famous Cruisers’ Net crackles to life on VHF 72 with weather routing, beach yoga, volleyball brackets, and swap meets. Spend sun-drenched days feeding wild stingrays at Chat ’N’ Chill, hiking to the hilltop Monument overlooking the Atlantic, and watching hand-built Bahamian wooden sloops thunder across the harbor in April’s National Family Island Regatta before staging north for Bermuda.',
    thingsToDo: [
      'Gather on Stocking Island’s Volleyball Beach for Sunday pig roast, fresh hand-chopped conch salad, and ankle-deep wild stingray encounters at the famous Chat ’N’ Chill beach bar.',
      'Hike the scenic ridge trail up to the white stone Monument on Stocking Island for sweeping 360-degree views of cobalt Exuma Sound on one side and neon Elizabeth Harbour on the other.',
      'Dinghy through the narrow cut into Lake Victoria right in downtown George Town for Exuma Market grocery runs, laundry, marine parts, and direct crew flights at GGT airport.',
      'Time late-April arrival for the National Family Island Regatta — where Bahamian native working sloops race with towering canvas mainsails and human-ballast pry boards.',
    ],
    localFoodDrink:
      'Made-to-order tropical conch salad and Sunday smoky beach pig roast at Chat ’N’ Chill, cracked grouper at Peace & Plenty, and cold Sands beers at Eddie’s Edgewater.',
    dinghyAndLanding:
      'Beach cleanly along Stocking Island’s Volleyball Beach or tie inside George Town’s protected Lake Victoria dinghy dock (watch the low bridge clearance at spring high tide).',
    skipperTip:
      'Elizabeth Harbour is your prime provisioning, water-making, and weather-routing base before Leg 7’s 880-mile offshore bluewater passage to Bermuda — wait for a clean post-frontal southeasterly ridge to leave through Conch Cay Cut.',
    portSlug: 'exuma-cays',
  },
];

export const LEG_6_ZONE_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'All 10 Stops' },
  { id: 'florida-keys-stream', label: 'Florida Keys & Stream (2)' },
  { id: 'bimini-nassau', label: 'Bimini & Nassau (2)' },
  { id: 'northern-exumas', label: 'Northern Exumas (3)' },
  { id: 'central-southern-exumas', label: 'Central & South Exumas (3)' },
];

export const LEG_6_GUIDE: CoastalLegGuide = {
  id: 'leg-6',
  legNumber: 6,
  shortTabLabel: 'Leg 6 · Grand Cayman → Exumas',
  routeLabel: LEG_6_METADATA.routeLabel,
  heading: LEG_6_METADATA.heading,
  totalNM: LEG_6_METADATA.totalNM,
  window: LEG_6_METADATA.window,
  prevailingWind: LEG_6_METADATA.prevailingWind,
  windBadge: LEG_6_METADATA.windBadge,
  windSubtitle: LEG_6_METADATA.windSubtitle,
  currentAssist: LEG_6_METADATA.currentAssist,
  summary: LEG_6_METADATA.summary,
  defaultJoinPort: 'exuma-cays',
  ctaLabel: 'Claim Leg 6 Crew Berth',
  zoneFilters: LEG_6_ZONE_FILTERS,
  stops: LEG_6_ANCHORAGES,
};
