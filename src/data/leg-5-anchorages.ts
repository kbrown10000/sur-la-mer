import { CoastalLegGuide, LegAnchorageStop } from '@/types/ports';

export const LEG_5_METADATA = {
  legNumber: 5,
  routeLabel: 'LEG 05 • SAN BLAS TO GRAND CAYMAN',
  heading: 'SEA OF SEVEN COLORS, CORAL WALLS & STINGRAYS',
  totalNM: 610,
  window: 'Early Mar 2028',
  prevailingWind: 'ENE 14–21 kts trades',
  windBadge: 'BEAM REACH',
  windSubtitle: 'ENE 14–21 kts',
  currentAssist: '+1.2 kt NW Caribbean Current',
  summary:
    'Crack sheets onto an exhilarating 7.5-knot trade-wind beam reach north across the Western Caribbean: check out of San Blas past Isla Perro’s sunken freighter, sail through Colombia’s UNESCO Seaflower Biosphere Reserve at San Andrés and Henry Morgan’s Isla de Providencia, skirt remote coral atolls, dive Little Cayman’s 6,000-foot Bloody Bay Wall, and wade waist-deep with stingrays in Grand Cayman.',
};

export const LEG_5_ANCHORAGES: LegAnchorageStop[] = [
  {
    id: 'isla-perro-san-blas',
    order: '01',
    milepostNM: 25,
    milepostLabel: '25 NM from Cayos Holandeses',
    zone: 'san-blas-seaflower',
    zoneLabel: 'San Blas & Seaflower',
    country: 'Guna Yala, Panama',
    name: 'Isla Perro & Cayos Limones',
    shortName: 'Isla Perro',
    subtitle: 'Sunken Gunboat Snorkel Reef & Final San Blas Departure Staging',
    formattedCoords: '09°34.0′N, 078°51.3′W',
    depthFt: 18,
    holding: 'Pure bright white coral sand tucked inside the Cayos Limones barrier reef',
    vhfChannel: 'VHF 16 / 72',
    shelterQuality: 'Calm turquoise lee behind reef flats; easy exit straight into deep Caribbean water',
    vibeBadge: 'Reef Wreck Staging',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-5/isla-perro-san-blas.jpg',
    imageAlt:
      'Gleaming white coral sand, leaning coconut palms, and translucent turquoise water at Isla Perro in Panama’s San Blas Islands',
    imageCredit: 'Panama Tours and Scuba SA (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Before pointing S/V Sur La Mer’s bow north into 600 miles of open Caribbean Sea, tuck behind tiny Isla Perro (Dog Island) in the Cayos Limones. A rusting 1950s coastal freighter lies half-submerged in just 10 feet of gin-clear water right off the palm beach — transformed into a Technicolor coral garden swirling with blue tangs, yellowtail snapper, and spotted morays. Complete your international Panama Zarpe at nearby El Porvenir, stow the dinghy on deck, and await a crisp ENE trade window.',
    thingsToDo: [
      'Snorkel straight from the white-sand beach around the sunken Isla Perro freighter wreck encrusted in brain coral and purple sea fans.',
      'Obtain your official Panama international exit Zarpe from Immigration & Port Captain at Isla Porvenir (4 miles west).',
      'Wade across the shallow turquoise sandbar connecting tiny islets at low tide for one last sunset barefoot stroll in Guna Yala.',
      'Check the 0800 VHF 72 San Blas Net for north-bound weather routing and buddy-boat check-ins bound for Providencia and Grand Cayman.',
    ],
    localFoodDrink:
      'Final Guna-grilled spiny lobster tail with coconut rice and fresh lime, plus chilled green coconut water on the sand.',
    dinghyAndLanding:
      'Gentle calm-water landing on the leeward western sandbar of Isla Perro; pay the small $3/person island caretaker fee ashore.',
    skipperTip:
      'Depart Porvenir mid-morning with the sun overhead so you thread the outer San Blas reef pass visually, then set a reefed main + 110% genoa for a fast, dry beam reach north.',
  },
  {
    id: 'san-andres-johnny-cay',
    order: '02',
    milepostNM: 210,
    milepostLabel: '210 NM from San Blas',
    zone: 'san-blas-seaflower',
    zoneLabel: 'San Blas & Seaflower',
    country: 'San Andrés, Colombia',
    name: 'San Andrés Island & El Acuario Sandbar',
    shortName: 'San Andrés',
    subtitle: 'Sea of Seven Colors, Johnny Cay Palms & Reggae Island Provisioning',
    formattedCoords: '12°34.8′N, 081°41.6′W',
    depthFt: 24,
    holding: 'Firm white sand inside the main harbor basin or calm leeward mooring at El Cove on the west shore',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Protected harbor anchorage behind the eastern barrier reef; calm leeward wall at El Cove',
    vibeBadge: 'Sea of Seven Colors',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-5/san-andres-johnny-cay.jpg',
    imageAlt:
      'Luminous electric-turquoise sandbar and thatch palapa at El Acuario off San Andrés Island in Colombia’s Sea of Seven Colors',
    imageCredit: 'Mr.Jhosimar (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Thirty-six hours of champagne reaching north of Panama brings you into Colombia’s UNESCO Seaflower Biosphere Reserve — famously dubbed the "Sea of Seven Colors." As S/V Sur La Mer threads the reef pass into San Andrés, the water shifts through seven dazzling bands of cobalt, sapphire, emerald, and neon aquamarine. Ashore, English-Creole Raizal culture blends reggae rhythms with duty-free provisioning, waterfront seafood shacks, and knee-deep turquoise sandbars at El Acuario.',
    thingsToDo: [
      'Wade across the crystal-clear sandbar linking Haynes Cay and El Acuario surrounded by tame spotted eagle rays and schools of sergeant majors.',
      'Rent a golf cart ("mulita") to circle the entire island in an afternoon — stopping at La Piscinita natural rock dive pool and West View cliffs.',
      'Spend a sunlit morning on palm-fringed Johnny Cay Regional Park sipping fresh coco locos to live Raizal reggae bands.',
      'Restock fresh tropical produce, fuel, and duty-free rum in North End before the crisp 48-mile day-sail north to Providencia.',
    ],
    localFoodDrink:
      'Traditional Raizal rondón (slow-simmered snapper, conch, yuca, plantain, and dumplings in spiced coconut milk) and icy coco locos.',
    dinghyAndLanding:
      'Tie up at Club Náutico’s friendly cruiser dock inside the harbor (easy clearance with a local agent and immediate access to groceries and laundry).',
    skipperTip:
      'Enter San Andrés’s buoyed southern shipping channel ONLY in daylight — the barrier reef hugs close on both sides and unlit local fish traps dot the approach.',
  },
  {
    id: 'providencia-island',
    order: '03',
    milepostNM: 265,
    milepostLabel: '265 NM from San Blas',
    zone: 'san-blas-seaflower',
    zoneLabel: 'San Blas & Seaflower',
    country: 'Providencia, Colombia',
    name: 'Isla de Providencia & Cayo Cangrejo',
    shortName: 'Providencia',
    subtitle: 'Henry Morgan’s Pirate Lair, Third-Largest Barrier Reef & Cruiser’s Favorite Island',
    formattedCoords: '13°22.4′N, 081°22.5′W',
    depthFt: 22,
    holding: 'Clean sand inside Catalina Harbor off Santa Isabel village (watch shallow coral patches on edges)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Well-sheltered volcanic harbor protected by the 20-mile Old Providence barrier reef',
    vibeBadge: 'Cruiser Crown Jewel',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-5/providencia-island.jpg',
    imageAlt:
      'View through lush coastal trees across electric-turquoise coral shallows of Old Providence McBean Lagoon toward Providencia’s green volcanic peaks',
    imageCredit: 'Felviper (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Ask ten veteran Caribbean circumnavigators to name the single best untouched island in the entire basin, and nine will whisper: "Providencia." Just 48 miles north of busy San Andrés yet feeling half a century slower, this lush volcanic gem was pirate Henry Morgan’s 17th-century stronghold. No high-rise hotels exist — only brightly painted wooden cottages, footbridges over turquoise channels, horses racing along Southwest Bay beach, and a 20-mile barrier reef teeming with Caribbean reef sharks.',
    thingsToDo: [
      'Kayak or dinghy out to emerald Cayo Cangrejo (Crab Cay) inside McBean Lagoon National Park and climb its summit for the most unreal turquoise panorama in the Caribbean.',
      'Walk the colorful floating Lover’s Bridge across to tiny Santa Catalina Island to hike coastal trails past Fort Warwick’s rusted pirate cannons and Morgan’s Head rock.',
      'Hike up to 1,190-foot El Pico — Providencia’s forested volcanic summit — for 360° views across the entire 20-mile barrier reef.',
      'Catch live reggae and barefoot sunset barbecue at Roland’s Roots Bar right on the white sand of Manzanillo Beach.',
    ],
    localFoodDrink:
      'Spicy black-crab empanadas, crispy breadfruit chips, grilled lobster with garlic butter, and ice-cold Aguila beer at Roland’s Roots Bar.',
    dinghyAndLanding:
      'Tie cleanly to the town dinghy dock in Santa Isabel (right beside the Port Captain and local bakeries) or land softly on Southwest Bay.',
    skipperTip:
      'Follow the red-and-green channel buoys carefully into Catalina Harbor in good midday light — Providencia’s outer barrier reef extends miles offshore to the north and east.',
    portSlug: 'grand-cayman',
  },
  {
    id: 'corn-islands',
    order: '04',
    milepostNM: 305,
    milepostLabel: '+95 NM Optional Leeward Side Trip',
    zone: 'western-caribbean',
    zoneLabel: 'Western Caribbean',
    country: 'Caribbean Nicaragua',
    name: 'Little Corn Island & Big Corn Reefs',
    shortName: 'Corn Islands',
    subtitle: 'Car-Free Coconut Island, Lobster Villages & Turquoise Drift Snorkeling',
    formattedCoords: '12°17.7′N, 082°59.0′W',
    depthFt: 20,
    holding: 'Clean sand on the protected western lee off Pelican Beach (Big Corn) or Otto Beach (Little Corn)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Calm western lee anchorages in prevailing ENE Caribbean trades',
    vibeBadge: 'Car-Free Hideaway',
    recommendedStay: '2 nights (optional)',
    imageUrl: '/images/leg-5/corn-islands.jpg',
    imageAlt:
      'Aerial view of emerald forest-covered Corn Island encircled by bright white surf and luminous turquoise Caribbean coral reefs',
    imageCredit: 'Oliverhenriquez (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'For crews with an extra three days and a taste for off-the-beaten-chart adventures, a brisk beam reach west of Providencia lands you off car-free Little Corn Island — barely one square mile of sandy footpaths, leaning palms, and Afro-Caribbean Creole charm. There isn’t a single automobile or paved road on the island; days revolve around dawn reef dives with hammerheads, barefoot hammock naps at Otto Beach, and freshly baked coconut bread right off the wood-fired oven.',
    thingsToDo: [
      'Walk the shaded jungle footpaths across car-free Little Corn Island from village wooden piers to secluded turquoise Otto Beach.',
      'Dive or snorkel the northern reef walls for nurse sharks, spotted eagle rays, green morays, and giant barrel sponges.',
      'Climb the lookout tower at the center of the island at sunset for sweeping views across the Caribbean toward Big Corn.',
      'Enjoy barefoot beachfront dining at Tranquilo Café as fishermen offload the day’s snapper and spiny lobster catch.',
    ],
    localFoodDrink:
      'Creamy Caribbean rundown seafood stew, warm spiced coconut bread, grilled lobster tail, and chilled Flor de Caña rum punch.',
    dinghyAndLanding:
      'Tie up to the small wooden village pier on the sheltered southwest shore of Little Corn (watch out for shallow coral heads close to shore).',
    skipperTip:
      'Treat Corn Islands as a fair-weather optional detour — when sailing directly north from Providencia to Grand Cayman, stay well east of the Nicaraguan Rise coastal shoals.',
    isBonusSideTrip: true,
  },
  {
    id: 'serrana-bank',
    order: '05',
    milepostNM: 355,
    milepostLabel: '355 NM from San Blas',
    zone: 'western-caribbean',
    zoneLabel: 'Western Caribbean',
    country: 'Seaflower Outer Atolls',
    name: 'Serrana Bank & Roncador Outer Atolls',
    shortName: 'Serrana Bank',
    subtitle: 'Mid-Ocean Coral Atoll Rising From 6,000 Feet of Cobalt Caribbean Trench',
    formattedCoords: '14°16.5′N, 080°21.8′W',
    depthFt: 24,
    holding: 'Pure bright coral sand inside Southwest Cay leeward lagoon (strict daylight fair-weather stop only)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Fair-weather daylight refuge behind the 20-mile crescent barrier reef; open to west',
    vibeBadge: 'Mid-Ocean Atoll',
    recommendedStay: 'Day stop / offshore waypoint',
    imageUrl: '/images/leg-5/serrana-bank.jpg',
    imageAlt:
      'Orbital photograph of the glowing turquoise crescent coral atoll of Serrana Bank rising from deep cobalt Caribbean waters',
    imageCredit: 'NASA (Wikimedia Commons, Public Domain)',
    experienceStory:
      'A hundred miles from the nearest town, Serrana Bank erupts straight out of 6,000 feet of cobalt abyss like a mirage from a maritime adventure novel. Named after Spanish castaway Pedro Serrano — who survived shipwrecked on its tiny white sandbar for seven years in the 1520s — its 20-mile crescent of neon-turquoise reef is a breathtaking bluewater landmark and fair-weather snorkel pause before your final 250-mile sprint across the Cayman Trench.',
    thingsToDo: [
      'Spot the dramatic shift from 6,000-foot ink-blue ocean to luminous 20-foot coral sandbars on approach (keep a sharp visual & radar watch!).',
      'In settled light-wind conditions (<12 kts), drop the hook off Southwest Cay for an unforgettable mid-ocean swim over untouched staghorn coral.',
      'Troll heavy offshore lures along the steep 100-fathom drop-off surrounding the bank — prime territory for trophy wahoo, mahi-mahi, and blackfin tuna.',
      'Stand a magical midnight star-watch sailing past the automated lighthouse beacon with zero artificial light for 100 miles in every direction.',
    ],
    localFoodDrink:
      'Fresh sashimi-grade wahoo or blackfin tuna seared in sesame oil right in S/V Sur La Mer’s galley underway.',
    dinghyAndLanding:
      'Southwest Cay hosts a small Colombian Navy outpost and seabird sanctuary — remain aboard or ask permission before stepping ashore.',
    skipperTip:
      'Give Serrana, Quita Sueño, and Roncador banks a minimum 5-NM wide berth at night — strong NW Caribbean currents (+1.2 kts) can set vessels onto unlit outer reef shelves rapidly.',
  },
  {
    id: 'cayman-brac',
    order: '06',
    milepostNM: 515,
    milepostLabel: '515 NM from San Blas',
    zone: 'sister-islands',
    zoneLabel: 'Cayman Sister Islands',
    country: 'Cayman Islands',
    name: 'Cayman Brac & The Bluff',
    shortName: 'Cayman Brac',
    subtitle: '140-Foot Limestone Cliffs, Pirate Caves & Sunken Russian Frigate Wreck',
    formattedCoords: '19°42.2′N, 079°52.6′W',
    depthFt: 28,
    holding: 'Free government marine-park mooring balls off the calm leeward northwest coast (no anchoring on coral!)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Calm northwest lee in prevailing ENE trades; crystal 100-ft visibility right off the stern',
    vibeBadge: 'Limestone Cliffs & Wreck',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-5/cayman-brac.jpg',
    imageAlt:
      'Dramatic towering 140-foot limestone cliffs of The Bluff rising above crashing turquoise Caribbean surf on Cayman Brac',
    imageCredit: 'Jharp (Wikimedia Commons, CC BY 2.5)',
    experienceStory:
      'After 250 miles across the deep Cayman Trench, the sheer 140-foot limestone escarpment of Cayman Brac ("The Bluff") rises straight off your starboard bow like a medieval fortress in the sea. Named "Brac" from the Gaelic word for bluff by Scottish settlers, this quiet sister island offers dramatic cliff-top lighthouse trails, stalactite caves where locals sheltered during 1932 hurricanes, and the only diveable Russian warship in the Western Hemisphere.',
    thingsToDo: [
      'Scuba dive or freedive the MV Captain Keith Tibbetts — a 330-foot Soviet-built Koni-class frigate resting upright in 60–90 ft of crystalline blue water.',
      'Hike the Bluff Lighthouse Trail along dramatic limestone sea cliffs watching brown boobies and white-tailed tropicbirds soar below.',
      'Explore Rebecca’s Cave and Peter’s Cave carved straight into the honeycomb karst cliffs of the island.',
      'Search for rare banded "Caymanite" semiprecious stone jewelry crafted by local Brackers and enjoy a sunset fish fry at Stake Bay.',
    ],
    localFoodDrink:
      'Cayman-style stewed conch or crispy cracked snapper with johnnycakes, cassava cake, and ice-cold Caybrew local craft beer.',
    dinghyAndLanding:
      'Land gently at the sheltered small-boat ramp at Scott’s Dock or West End harbor; clear Cayman Customs immediately on arrival if Brac is your first landfall.',
    skipperTip:
      'Anchoring on coral is strictly illegal across all three Cayman Islands — pick up a white-and-blue public yacht mooring ball and snorkel down to inspect the pendant line.',
  },
  {
    id: 'little-cayman',
    order: '07',
    milepostNM: 530,
    milepostLabel: '530 NM from San Blas',
    zone: 'sister-islands',
    zoneLabel: 'Cayman Sister Islands',
    country: 'Cayman Islands',
    name: 'Little Cayman & Bloody Bay Wall',
    shortName: 'Little Cayman',
    subtitle: 'Vertical 6,000-Foot Coral Wall, 150 Residents & Uninhabited Owen Island',
    formattedCoords: '19°41.1′N, 080°04.9′W',
    depthFt: 22,
    holding: 'Free public marine-park moorings along Bloody Bay Marine Park or shallow sand in South Hole Sound (draft <6.5 ft)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Glass-calm along Bloody Bay in SE–ENE winds; idyllic turquoise water clarity',
    vibeBadge: 'Bloody Bay Wall',
    recommendedStay: '2 nights',
    imageUrl: '/images/leg-5/little-cayman.jpg',
    imageAlt:
      'Giant crimson barrel sponge, purple sea fans, and luminous coral shelves along the vertical underwater cliffs of Little Cayman’s Bloody Bay Wall',
    imageCredit: 'NOAA Twilight Zone Expedition (Wikimedia Commons, Public Domain)',
    experienceStory:
      'Barely five miles across the channel from Cayman Brac lies Little Cayman — home to only 150 full-time residents, thousands of endangered Rock Iguanas (who officially have right-of-way on the road!), and what Jacques Cousteau ranked among the greatest wall dives on Earth. Pick up a mooring right on the lip of Bloody Bay Wall: beneath your bow the sand sits in 18 feet, and twenty feet past your stern the coral cliff plunges vertically 6,000 feet straight into indigo space.',
    thingsToDo: [
      'Dive or snorkel Bloody Bay Marine Park — drifting along sheer coral overhangs draped in giant orange barrel sponges, hawksbill turtles, and Nassau groupers.',
      'Kayak or dinghy across South Hole Sound to uninhabited, white-sand Owen Island for a completely private castaway beach afternoon.',
      'Cycle past the Booby Pond Nature Reserve (home to the Caribbean’s largest nesting colony of red-footed boobies) and friendly basking Rock Iguanas.',
      'Sip sunset rum punches on the wooden veranda at Hungry Iguana right beside the tiny grass-edged Edward Bodden airstrip.',
    ],
    localFoodDrink:
      'Fresh grilled wahoo sandwich with spicy scotch-bonnet mango chutney and cold Tortuga rum punch at Hungry Iguana.',
    dinghyAndLanding:
      'Use the protected boat channel into South Hole Sound to tie up at the Southern Cross / Hungry Iguana dock (check soundings carefully at the reef cut).',
    skipperTip:
      'Respect the Bloody Bay Marine Park rules strictly: zero anchoring, zero fishing, zero shell collecting, and yield dive-site moorings politely during peak morning dive hours.',
  },
  {
    id: 'north-sound-camana-bay',
    order: '08',
    milepostNM: 585,
    milepostLabel: '585 NM from San Blas',
    zone: 'grand-cayman',
    zoneLabel: 'Grand Cayman',
    country: 'Grand Cayman',
    name: 'North Sound, Rum Point & Camana Bay',
    shortName: 'North Sound',
    subtitle: 'Protected Coral Lagoon, Original Cayman Mudslides & Glowing Bio Bay',
    formattedCoords: '19°22.2′N, 081°15.8′W',
    depthFt: 10,
    holding: 'Clean white coral sand inside Rum Point / Kaibo (or full-service slips at Camana Bay Harbour & Barcadere Marina)',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: '360° reef-protected shallow lagoon — safest hurricane-hole refuge on Grand Cayman during a Northwester',
    vibeBadge: 'Lagoon & Mudslides',
    recommendedStay: '2 nights',
    imageUrl: '/images/leg-5/north-sound-camana-bay.jpg',
    imageAlt:
      'Golden twilight panorama over Camana Bay’s waterfront harbor canal opening out onto Grand Cayman’s protected North Sound lagoon',
    imageCredit: 'Anang M (Wikimedia Commons, CC BY 3.0)',
    experienceStory:
      'Sliding through the marked Main Channel into Grand Cayman’s giant 35-square-mile North Sound swaps open Caribbean trade chop for luminous turquoise glass. On the eastern point, casuarina pines shade hammocks at Rum Point — birthplace of the original frozen Mudslide — while on the western shore, Camana Bay offers sleek waterfront yacht slips, farm-to-table dining, and a 75-foot mosaic observation tower looking across both the Sound and Seven Mile Beach.',
    thingsToDo: [
      'Sip an original frozen Cayman Mudslide (vodka, Kahlúa, Irish cream & Tortuga 151 floater) in a shaded hammock under the pines at Rum Point.',
      'Join a twilight clear-bottom kayak tour into Cayman Kai’s Bioluminescent Bay to watch millions of glowing dinoflagellates swirl off your paddle.',
      'Berth at Camana Bay Harbour or Barcadere Marina for gourmet provisioning at Foster’s supermarket, laundry, and sunset views from the Observation Tower.',
      'Walk out to Starfish Point at dusk to spot bright orange cushion starfish resting in knee-deep crystalline shallows.',
    ],
    localFoodDrink:
      'Original Rum Point frozen Mudslide, wood-fired conch pizza at Kaibo Upstairs, and Caribbean-spiced lobster tacos at Camana Bay.',
    dinghyAndLanding:
      'Tie straight to the public timber docks at Rum Point, Kaibo Yacht Club, or Camana Bay’s sparkling waterfront promenade.',
    skipperTip:
      'Enter the North Sound Main Channel strictly on a rising tide with overhead sun — controlling depth is ~8–9 ft (perfect for S/V Sur La Mer’s 7 ft draft when staying dead-center between buoys!).',
  },
  {
    id: 'stingray-city',
    order: '09',
    milepostNM: 595,
    milepostLabel: '595 NM from San Blas',
    zone: 'grand-cayman',
    zoneLabel: 'Grand Cayman',
    country: 'Grand Cayman',
    name: 'Stingray City Sandbar & Coral Gardens',
    shortName: 'Stingray City',
    subtitle: 'Waist-Deep Turquoise Sandbar With Dozens of Wild Southern Stingrays',
    formattedCoords: '19°23.3′N, 081°18.2′W',
    depthFt: 8,
    holding: 'Bright powdery white sand in 8–10 ft just outside the 3-ft sandbar (stay clear of reef heads!)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Sheltered behind the North Sound barrier reef from open ocean waves',
    vibeBadge: 'Bucket-List Wildlife',
    recommendedStay: 'Morning / afternoon anchor',
    imageUrl: '/images/leg-5/stingray-city.jpg',
    imageAlt:
      'Wild Southern Stingrays gliding gracefully over bright white coral sand in the crystalline shallows of Stingray City, Grand Cayman',
    imageCredit: 'Lhb1239 (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'For decades, Cayman fishermen cleaned their daily catch inside the calm lee of North Sound’s barrier reef — teaching generations of wild Southern Stingrays to gather at the sound of boat engines. Today, anchoring S/V Sur La Mer just outside the sandbar at 0730 before the tour catamarans arrive lets your crew slip into waist-deep 82°F turquoise glass as velvety 4-foot-wide stingrays glide right around your ankles like underwater puppies.',
    thingsToDo: [
      'Arrive by 0730–0800 (or after 1530) to have the famous waist-deep Stingray City Sandbar practically to your own crew before cruise excursions arrive.',
      'Snorkel nearby Coral Gardens (half a mile inside the reef) packed with elkhorn coral, yellowtail snapper, green morays, and curious sergeant majors.',
      'Drift-snorkel the inner lip of the North Sound barrier reef watching tarpon and spotted eagle rays cruise the channel pass.',
      'Celebrate back in the cockpit with chilled watermelon and rum punch while watching the turquoise water shift colors with the midday sun.',
    ],
    localFoodDrink:
      'Galley-chilled Cayman conch ceviche with scotch-bonnet lime dressing and Tortuga Rum Cake slices straight from deck.',
    dinghyAndLanding:
      'Anchor S/V Sur La Mer carefully in 9–10 ft of clean sand outside the shallow bar and dinghy in to wade waist-deep (keep feet shuffling gently on the sand!).',
    skipperTip:
      'NEVER anchor on coral and always keep a dedicated bow lookout for tour-boat traffic and shallow 3-ft sandbars inside North Sound.',
    portSlug: 'grand-cayman',
  },
  {
    id: 'george-town-seven-mile',
    order: '10',
    milepostNM: 610,
    milepostLabel: '610 NM • Milestone 06 Finale',
    zone: 'grand-cayman',
    zoneLabel: 'Grand Cayman',
    country: 'Grand Cayman',
    name: 'George Town & Seven Mile Beach',
    shortName: 'George Town',
    subtitle: '120-Foot Wall Moorings, USS Kittiwake Wreck & Powdery Seven Mile Crescent',
    formattedCoords: '19°17.8′N, 081°23.1′W',
    depthFt: 30,
    holding: 'Free public yacht mooring balls installed straight over the sandy shelf off George Town & Seven Mile Beach',
    vhfChannel: 'VHF 16 (Port Security)',
    shelterQuality: 'Glass-calm leeward shore in prevailing easterlies; move to North Sound immediately if a winter "Northwester" approaches',
    vibeBadge: 'Milestone 06 Finale',
    recommendedStay: '4–5 nights',
    imageUrl: '/images/leg-5/george-town-seven-mile.jpg',
    imageAlt:
      'Powdery white coral sand of Seven Mile Beach curving beside brilliant turquoise Caribbean water on Grand Cayman',
    imageCredit: 'Coolcaesar (Wikimedia Commons, CC BY 4.0)',
    experienceStory:
      'Pick up a free government mooring ball off George Town or Seven Mile Beach and look straight over the rail: the water is so impossibly clear you can count every pebble 30 feet below while the deep Cayman Trench drops off into electric cobalt right behind your stern. Walk ashore for effortless crew flights via Owen Roberts International (GCM), world-class scuba diving on the USS Kittiwake wreck, vibrant Cayman Mardi Gras parades, and golden sunsets along one of Earth’s greatest beaches.',
    thingsToDo: [
      'Dive or snorkel the 251-foot ex-U.S. Navy submarine rescue ship USS Kittiwake sitting upright in 60 feet of crystal water off West Bay.',
      'Walk the powdery crescent of Seven Mile Beach at sunset and toast the 3,850 NM logged so far at a beachfront tiki bar.',
      'Enjoy easy crew changeovers and visiting family via nonstop U.S. flights into GCM (10 minutes from George Town’s dinghy landing).',
      'Catch early-March Cayman Mardi Gras street parades and Red Sail Regatta weekend races across North Sound before plotting your course north around Cuba to the Exuma Cays.',
    ],
    localFoodDrink:
      'Grilled Cayman lobster tail, spiced conch fritters, Tortuga Rum Cake, and sunset Cayman Mudslides along Seven Mile Beach.',
    dinghyAndLanding:
      'Tie cleanly to the Port Authority cruiser dinghy dock in George Town harbor (right beside Customs & Immigration clearance and waterfront cafés).',
    skipperTip:
      'Check Cayman Islands Port Authority on VHF 16 on approach to clear Customs at the harbor dock, and watch the 5-day forecast closely — if a winter cold front swings winds NW ("Northwester"), bail into protected North Sound 12 hours early.',
    portSlug: 'grand-cayman',
  },
];

export const LEG_5_ZONE_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'All 10 Stops (610 NM)' },
  { id: 'san-blas-seaflower', label: 'San Blas & Seaflower (3)' },
  { id: 'western-caribbean', label: 'Western Caribbean (2)' },
  { id: 'sister-islands', label: 'Cayman Sister Islands (2)' },
  { id: 'grand-cayman', label: 'Grand Cayman (3)' },
];

export const LEG_5_GUIDE: CoastalLegGuide = {
  id: 'leg-5',
  legNumber: LEG_5_METADATA.legNumber,
  shortTabLabel: 'Leg 5 · San Blas → Grand Cayman',
  routeLabel: LEG_5_METADATA.routeLabel,
  heading: LEG_5_METADATA.heading,
  totalNM: LEG_5_METADATA.totalNM,
  window: LEG_5_METADATA.window,
  prevailingWind: LEG_5_METADATA.prevailingWind,
  windBadge: LEG_5_METADATA.windBadge,
  windSubtitle: LEG_5_METADATA.windSubtitle,
  currentAssist: LEG_5_METADATA.currentAssist,
  summary: LEG_5_METADATA.summary,
  defaultJoinPort: 'grand-cayman',
  ctaLabel: 'Join Leg 5 Crew',
  zoneFilters: LEG_5_ZONE_FILTERS,
  stops: LEG_5_ANCHORAGES,
};
