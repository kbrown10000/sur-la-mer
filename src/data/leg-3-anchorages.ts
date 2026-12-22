import { CoastalLegGuide, LegAnchorageStop } from '@/types/ports';

export const LEG_3_METADATA = {
  legNumber: 3,
  routeLabel: 'LEG 03 • ZIHUATANEJO TO COSTA RICA',
  heading: 'TEHUANTEPEC, VOLCANOES & RAINFOREST FJORDS',
  totalNM: 1220,
  window: 'Jan 2028',
  prevailingWind: 'NE 12–24 kts (gap winds)',
  windBadge: 'NE GAP',
  windSubtitle: 'Tehuantepec / Papagayo',
  currentAssist: '±0.8 kt Costa Rica Coastal Eddy',
  summary:
    'Five countries, smoking Pacific volcanoes, and two legendary wind gaps: hug Oaxaca’s nine sheltered bays to stage for the Gulf of Tehuantepec, thread El Salvador’s panga-piloted sandbar into a mirror-flat estuary, board black ash slopes in Nicaragua, survive the Papagayo jet into Costa Rica, and drop the hook beneath Corcovado’s scarlet macaws and Golfo Dulce’s bioluminescent fjord.',
};

export const LEG_3_ANCHORAGES: LegAnchorageStop[] = [
  {
    id: 'acapulco-puerto-marques',
    order: '01',
    milepostNM: 115,
    milepostLabel: '115 NM from Zihuatanejo',
    zone: 'oaxaca-mexico',
    zoneLabel: 'Guerrero & Oaxaca',
    country: 'Guerrero, Mexico',
    name: 'Acapulco & Bahía de Puerto Marqués',
    shortName: 'Puerto Marqués',
    subtitle: 'Emerald Jungle Bowl, La Quebrada Cliff Divers & Classic Mexican Riviera',
    formattedCoords: '16°47.8′N, 099°50.2′W',
    depthFt: 26,
    holding: 'Clean sand in the southern pocket of Puerto Marqués away from weekend panga lanes',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: 'Calm, mountain-ringed cove far quieter than main Acapulco Bay',
    vibeBadge: 'Jungle Cove & Divers',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-3/acapulco-puerto-marques.jpg',
    imageAlt:
      'Sweeping elevated view of green jungle hills encircling the calm anchorage of Bahía de Puerto Marqués in Acapulco, Mexico',
    imageCredit: 'Keirn OConnor (Wikimedia Commons, CC BY-SA 2.0)',
    experienceStory:
      'Most cruisers bypass noisy downtown Acapulco and slip four miles south into Bahía de Puerto Marqués — a lush emerald horseshoe rimmed by forested hills and open-air seafood palapas. As dusk settles and the afternoon water-taxis fade, warm offshore breezes drift down from the Sierra Madre while a quick taxi over the headland puts you cliffside at La Quebrada right as torch-lit divers leap 115 feet into a surging Pacific chasm.',
    thingsToDo: [
      'Watch the sunset torch-lit cliff divers plunge into the narrow surge channel at La Quebrada (1830 show).',
      'Provision fresh produce, diesel, and rigging hardware near Club de Yates de Acapulco before the long Oaxaca coast.',
      'Paddleboard at dawn along the quiet eastern rock wall of Puerto Marqués before afternoon beachgoers arrive.',
      'Tour the 1616 star-shaped Spanish fortress Fuerte de San Diego, once guardian of the Manila Galleon treasure fleet.',
    ],
    localFoodDrink:
      'Pescado a la talla (char-grilled red snapper butterflied in guajillo-mayo chili rub) with ice-cold micheladas at a sand-floor palapa.',
    dinghyAndLanding:
      'Land gently on the southern corner of Puerto Marqués beach where swell is lowest; lock the dinghy or tip a beachfront palapa waiter to watch it.',
    skipperTip:
      'Use Puerto Marqués as your springboard for the 225-mile coastal hop to Huatulco; keep 2–3 miles offshore at night to stay clear of unlit artisanal fishing pangas.',
  },
  {
    id: 'huatulco-bays',
    order: '02',
    milepostNM: 340,
    milepostLabel: '340 NM from Zihuatanejo',
    zone: 'oaxaca-mexico',
    zoneLabel: 'Guerrero & Oaxaca',
    country: 'Oaxaca, Mexico',
    name: 'Bahías de Huatulco & Marina Chahué',
    shortName: 'Huatulco',
    subtitle: 'Nine Pristine National-Park Bays & Essential Gulf of Tehuantepec Staging',
    formattedCoords: '15°45.0′N, 096°07.8′W',
    depthFt: 25,
    holding: 'Firm clean white sand in Bahía Santa Cruz, Chahué Basin, or wild Bahía Jicaral',
    vhfChannel: 'VHF 16 / 11',
    shelterQuality: 'Complete 360° protection from Tehuantepec northerly gales inside Marina Chahué or outer lee bays',
    vibeBadge: 'Tehuantepec Staging',
    recommendedStay: '3–5 nights (weather wait)',
    imageUrl: '/images/leg-3/huatulco-bays.jpg',
    imageAlt:
      'Sunlit turquoise cove and palm-fringed beach of Bahías de Huatulco framed by rocky Oaxacan headlands',
    imageCredit: 'Kognos (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Huatulco is every southbound Pacific cruiser’s sacred staging post before tackling the Gulf of Tehuantepec ("The T-Pecker"). Nine granite-framed bays form a national park of warm turquoise water and dry tropical forest, giving your crew zero reason to rush a weather window. Days slip by snorkeling coral gardens in Bahía Maguey, sipping smoky artisanal Oaxacan mezcal in La Crucecita, and downloading GRIB files until the high-pressure ridge in the Gulf of Mexico relaxes.',
    thingsToDo: [
      'Snorkel the thriving coral shelves right off the stern in Bahía La Entrega, Bahía Maguey, or roadless Bahía Cacaluta.',
      'Ride a taxi up to La Crucecita’s shaded zócalo to sample artisanal Oaxacan chocolate, roasted coffee, and small-batch espadín mezcal.',
      'Clear Mexican international exit (Zarpe) with the Port Captain and Migración in Santa Cruz while topping off diesel at Marina Chahué.',
      'Hike the dry-forest trails of Parque Nacional Huatulco at sunrise to spot coatis, iguanas, and nesting sea birds.',
    ],
    localFoodDrink:
      'Crisp charcoal-toasted Oaxacan tlayudas layered with quesillo and tasajo beef, rich mole negro, and chilled agua de jamaica.',
    dinghyAndLanding:
      'Tie up to the concrete dinghy dock inside Marina Chahué or the calm eastern pier of Bahía Santa Cruz; easy walking access to provisioning and customs.',
    skipperTip:
      'Follow the classic Tehuantepec rule: "Keep one foot on the beach." Depart Huatulco at the start of a 48–72 hour calm window and hug the 20-fathom contour around the northern bight so if a northerly builds, the fetch is under 5 miles.',
    portSlug: 'costa-rica',
  },
  {
    id: 'guatemala-antigua',
    order: '03',
    milepostNM: 605,
    milepostLabel: '605 NM from Zihuatanejo',
    zone: 'guatemala-salvador',
    zoneLabel: 'Guatemala & El Salvador',
    country: 'Guatemala',
    name: 'Puerto Quetzal & Antigua Highlands',
    shortName: 'Guatemala',
    subtitle: 'First Landfall East of Tehuantepec & Colonial Volcano Excursion',
    formattedCoords: '13°55.6′N, 090°47.4′W',
    depthFt: 22,
    holding: 'Protected concrete slips at Marina Pez Vela inside the commercial breakwater basin',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: '100% calm all-weather basin inside Puerto Quetzal commercial jetties',
    vibeBadge: 'Volcano Highlands',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-3/guatemala-antigua.jpg',
    imageAlt:
      'Iconic yellow Santa Catalina Arch in Antigua Guatemala framing the towering volcanic cone of Volcán de Agua above cobblestone streets',
    imageCredit: 'Hermann Luyken (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Rounding the eastern corner of the Gulf of Tehuantepec brings a dramatic change of backdrop: towering 12,000-foot volcanic cones rising straight behind Guatemala’s black-sand plain. Tie S/V Sur La Mer safely into Marina Pez Vela inside Puerto Quetzal, clear customs effortlessly through the marina agent, and trade your deck shoes for a 90-minute mountain shuttle up to UNESCO-listed Antigua — where bougainvillea-draped colonial ruins sit beneath puffing Volcán de Fuego.',
    thingsToDo: [
      'Take a 2-day inland crew excursion up to Antigua Guatemala to stroll cobblestone streets beneath the Santa Catalina Arch and Volcán de Agua.',
      'Hike active Volcán Pacaya to roast marshmallows over glowing geothermal vents — or view Volcán de Fuego’s nighttime lava plumes from a rooftop terrace.',
      'Tour a highland single-estate finca in the Antigua Valley to taste freshly roasted Bourbon coffee right where it grows.',
      'Charter a morning offshore sportfishing run from Marina Pez Vela — Guatemala is the sailfish release capital of the world.',
    ],
    localFoodDrink:
      'Pepián de pollo (roasted pumpkin-seed & chili highland stew), fresh handmade corn tortillas, and Ron Zacapa Centenario 23 over a single ice cube.',
    dinghyAndLanding:
      'Berth stern-to or med-moor inside Marina Pez Vela; 24-hour guarded docks let your entire crew travel inland to Antigua with total peace of mind.',
    skipperTip:
      'Call Puerto Quetzal Port Control on VHF 16 two miles outside the entrance breakwater — big container ships and tugs have strict right of way in the dredged channel.',
  },
  {
    id: 'el-salvador-estuary',
    order: '04',
    milepostNM: 685,
    milepostLabel: '685 NM from Zihuatanejo',
    zone: 'guatemala-salvador',
    zoneLabel: 'Guatemala & El Salvador',
    country: 'El Salvador',
    name: 'Bahía del Sol, Estero de Jaltepeque',
    shortName: 'Bahía del Sol',
    subtitle: 'Iconic High-Tide Panga Sandbar Crossing & Mangrove Hurricane Hole',
    formattedCoords: '13°17.3′N, 088°57.5′W',
    depthFt: 24,
    holding: 'Thick estuarine mud & sand inside the mangrove lagoon (or secure marina moorings)',
    vhfChannel: 'VHF 16 / 69',
    shelterQuality: '100% glass-flat hurricane hole once across the outer Pacific surf bar',
    vibeBadge: 'Sandbar & Pupusas',
    recommendedStay: '4–5 nights',
    imageUrl: '/images/leg-3/el-salvador-estuary.jpg',
    imageAlt:
      'Sunlit volcanic black-sand Pacific coastline fringed with coconut palms and gentle surf along El Salvador’s coast',
    imageCredit: 'Martin Haeusler (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Crossing the breaking ocean sandbar into Estero de Jaltepeque behind a local Salvadoran panga pilot is a genuine Pacific cruising rite of passage. For three exhilarating minutes you thread rolling surf swells on a rising tide — and then suddenly the roar drops to absolute silence inside a 16-mile mangrove sanctuary. Bahía del Sol hosts the legendary El Salvador Cruisers Rally, with a swim-up pool bar, warm local hospitality, and effortless access to volcanic lakes and surf breaks.',
    thingsToDo: [
      'Cross the Estero de Jaltepeque sandbar at high slack water behind Marina Bahía del Sol’s expert local panga pilot.',
      'Take a day trip along the Ruta de las Flores highland loop: waterfall hikes, coffee fincas, and weekend pupusa food festivals.',
      'Ride classic Pacific right-hand point breaks at Playa El Tunco or Playa El Zonte just up the coast.',
      'Kayak or dinghy deep into the quiet red-mangrove channels at dawn to watch roseate spoonbills, ospreys, and howler monkeys.',
    ],
    localFoodDrink:
      'Griddle-blistered handmade pupusas revueltas (stuffed with loroco blossom, cheese, and chicharrón) topped with crunchy curtido slaw and cold Pilsener beer.',
    dinghyAndLanding:
      'Dinghy straight to Hotel & Marina Bahía del Sol’s floating timber dock; cruisers enjoy full access to the beachfront pool, showers, laundry, and restaurant.',
    skipperTip:
      'NEVER attempt the Jaltepeque bar solo or on an ebb tide — hail the Bahía del Sol pilot on VHF 69 at least 24 hours ahead (and confirm soundings for S/V Sur La Mer’s 7 ft draft).',
  },
  {
    id: 'nicaragua-volcano-coast',
    order: '05',
    milepostNM: 780,
    milepostLabel: '780 NM from Zihuatanejo',
    zone: 'nicaragua',
    zoneLabel: 'Nicaragua',
    country: 'Nicaragua',
    name: 'Marina Puesta del Sol, Estero Aserradores',
    shortName: 'Puesta del Sol',
    subtitle: 'Full-Service Estuary Sanctuary Beneath Towering San Cristóbal Volcano',
    formattedCoords: '12°36.4′N, 087°20.5′W',
    depthFt: 18,
    holding: 'Floating concrete slips inside the sheltered mangrove estuary (soft mud outside)',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: 'Completely enclosed mangrove sanctuary — prime staging before the Papagayo gap',
    vibeBadge: 'Volcano Boarding',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-3/nicaragua-volcano-coast.jpg',
    imageAlt:
      'Steaming volcanic cone of San Cristóbal Volcano towering above lush tropical greenery on Nicaragua’s northwest Pacific coast',
    imageCredit: 'Ryan Ballantyne (Wikimedia Commons, CC BY-SA 2.5)',
    experienceStory:
      'Tucked behind Isla Aserradores with the steaming 5,725-foot cone of Volcán San Cristóbal dominating the eastern horizon, Marina Puesta del Sol feels like a secret tropical yacht club carved straight out of the mangrove jungle. Cruisers pull in here to rinse salt off the decks, share Papagayo wind forecasts over Flor de Caña rum, and launch unforgettable inland adventures to colonial León and black-ash volcano boarding on Cerro Negro.',
    thingsToDo: [
      'Hike up active black-cinder Cerro Negro volcano near León and sled straight down its 41° volcanic ash slope ("volcano boarding").',
      'Walk the dazzling whitewashed rooftop domes of León’s UNESCO Catedral de la Asunción at golden hour.',
      'Surf uncrowded hollow beach breaks at The Boom — just a 10-minute panga ride from the marina dock.',
      'Enjoy the marina’s sunset palapa pool, full haul-out & rigging yard checkup, and fresh-caught snapper dinner with fellow southbound crews.',
    ],
    localFoodDrink:
      'Gallo pinto (savory red beans & rice), char-grilled churrasco steak with chimichurri, fried maduros, and aged Flor de Caña 12-Year rum.',
    dinghyAndLanding:
      'Take a slip directly at Marina Puesta del Sol (pilot escort provided across the shallow entrance bar on a mid-to-high tide).',
    skipperTip:
      'Monitor the Lake Nicaragua / Papagayo pressure gradient carefully before departing south — this is your last calm fuel and weather refuge before the 35-knot Papagayo wind chute.',
  },
  {
    id: 'san-juan-del-sur',
    order: '06',
    milepostNM: 875,
    milepostLabel: '875 NM from Zihuatanejo',
    zone: 'nicaragua',
    zoneLabel: 'Nicaragua',
    country: 'Nicaragua',
    name: 'Bahía de San Juan del Sur',
    shortName: 'San Juan del Sur',
    subtitle: 'Crescent Horseshoe Bay, Surf Shuttles & Cristo de la Misericordia',
    formattedCoords: '11°15.2′N, 085°52.5′W',
    depthFt: 28,
    holding: 'Firm sand and mud across the central horseshoe bay (set extra scope for Papagayo gusts)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Protected from Pacific ocean swell; expect brisk offshore katabatic gusts off the hills',
    vibeBadge: 'Surf & Horseshoe Bay',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-3/san-juan-del-sur.jpg',
    imageAlt:
      'Brilliant blue horseshoe bay of San Juan del Sur in Nicaragua crowned by the hilltop Cristo de la Misericordia statue',
    imageCredit: 'Lubi Nuñez (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Sailing between the towering twin headlands of San Juan del Sur feels like dropping into a living amphitheater. Fishing pangas painted electric blue bob near the town beach, offshore Papagayo gusts whistle through the rigging off the hillsides, and the hilltop statue of Cristo de la Misericordia watches over the whole fleet. Ashore, wooden boardwalk cafés hum with surfers returning from Playa Maderas and cruisers trading clearance tips for the 25-mile hop into Costa Rica.',
    thingsToDo: [
      'Climb the hilltop trail to Cristo de la Misericordia for a 360° sunset panorama stretching all the way south to Costa Rica.',
      'Hop a pickup-truck surf shuttle 20 minutes north to Playa Maderas for consistent A-frame Pacific reef & beach breaks.',
      'Visit Refugio de Vida Silvestre La Flor at night to witness endangered Olive Ridley sea turtles nesting on the sand.',
      'Take a day excursion to Lake Nicaragua to explore colorful colonial Granada and twin-volcano Isla de Ometepe.',
    ],
    localFoodDrink:
      'Whole fried pargo rojo (red snapper) with crispy tostones, lime-drenched ceviche mixto, and cold Toña lagers on the beach.',
    dinghyAndLanding:
      'Anchor a stern-line or use the protected southern harbor pier near the Port Captain’s office to keep the dinghy clear of the town shorebreak.',
    skipperTip:
      'Drop anchor in 25–30 ft on the northern half of the bay with at least 6:1 chain scope — Papagayo gusts funnel off the hills at 25–35 knots even when the water stays flat.',
  },
  {
    id: 'playas-del-coco',
    order: '07',
    milepostNM: 925,
    milepostLabel: '925 NM from Zihuatanejo',
    zone: 'costa-rica',
    zoneLabel: 'Costa Rica',
    country: 'Guanacaste, Costa Rica',
    name: 'Bahía Santa Elena & Playas del Coco',
    shortName: 'Playas del Coco',
    subtitle: 'Official Costa Rica Check-In, Post-Papagayo Toast & Guanacaste Culture',
    formattedCoords: '10°33.2′N, 085°42.1′W',
    depthFt: 20,
    holding: 'Dark volcanic sand and shell bottom with solid holding across the bay',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Broad, well-sheltered semicircular bay tucked just south of the Gulf of Papagayo',
    vibeBadge: 'Costa Rica Check-In',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-3/playas-del-coco.jpg',
    imageAlt:
      'Sunlit blue bay of Playas del Coco in Guanacaste, Costa Rica with sailboats anchored between rocky volcanic headlands',
    imageCredit: 'Lizahuana (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Crossing the invisible maritime border into Costa Rica after riding the roaring 30-knot Papagayo jet winds feels like stepping into warm sunshine after a rollercoaster. Drop into wild Bahía Santa Elena if the jet peaks, then slide around the corner into Playas del Coco — Guanacaste’s lively cruiser check-in bay. Once your yellow quarantine flag comes down and the green Pura Vida stamps hit your passports, the crew celebrates with icy Imperial beers on the sand.',
    thingsToDo: [
      'Complete official Costa Rica Immigration & Port Captain clearance right in town, then stock up at the modern Auto Mercado supermarket.',
      'Dive or snorkel the dramatic volcanic pinnacles of Islas Catalinas and Isla Pelona to swim alongside giant Pacific manta rays and white-tip sharks.',
      'Catch the mid-January Fiesta de Santa Cruz in nearby Guanacaste for marimba bands, Sabanero horse parades, and traditional folkloric dancing.',
      'Take an inland day trip to Rincón de la Vieja National Park to hike boiling volcanic mud pots and swim beneath rainforest waterfalls.',
    ],
    localFoodDrink:
      'Traditional casado platter (fresh sea bass, black beans, sweet plantains, cabbage slaw), fresh pipa fría (chilled green coconut), and cold Imperial beers.',
    dinghyAndLanding:
      'Land on the calm southern beach near the waterfront bars or pay a few dollars for the local panga water-taxi so your crew stays bone-dry.',
    skipperTip:
      'Leave San Juan del Sur at 0300 to catch the morning lull across the Gulf of Papagayo; hug within 3 miles of the Santa Elena peninsula cliffs to stay out of the worst offshore chop.',
    portSlug: 'costa-rica',
  },
  {
    id: 'isla-tortuga',
    order: '08',
    milepostNM: 1020,
    milepostLabel: '1020 NM from Zihuatanejo',
    zone: 'costa-rica',
    zoneLabel: 'Costa Rica',
    country: 'Puntarenas, Costa Rica',
    name: 'Isla Tortuga & Gulf of Nicoya',
    shortName: 'Isla Tortuga',
    subtitle: 'White-Sand Palm Paradise, Turquoise Snorkeling & Los Sueños Marina Access',
    formattedCoords: '09°46.3′N, 084°53.6′W',
    depthFt: 24,
    holding: 'Bright white coral sand in the protected saddle between Isla Tolinga and Isla Alcatraz',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: 'Calm crystal water sheltered from SW ocean swell; glassy overnight after day boats leave',
    vibeBadge: 'White-Sand Paradise',
    recommendedStay: '2 nights',
    imageUrl: '/images/leg-3/isla-tortuga.jpg',
    imageAlt:
      'Crystal-clear turquoise water, gleaming white sand beach, palm trees, and anchored boats at Isla Tortuga in Costa Rica’s Gulf of Nicoya',
    imageCredit: 'Johan Guatemala (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'If you ever pictured a storybook desert-island anchorage in Central America, Isla Tortuga is it. From 1030 to 1500 day-tripper catamarans bring lively beach energy, and then — like magic — every tour boat weighs anchor and vanishes back across the Gulf of Nicoya. Suddenly S/V Sur La Mer swings alone in luminous turquoise water off a snow-white palm beach, with constellations blazing overhead and nothing but lapping wavelets against the hull.',
    thingsToDo: [
      'Snorkel the volcanic rock reef off the northwest point for eagle rays, angelfish, pufferfish, and vibrant parrotfish.',
      'Kayak through the glassy channel between twin islands Tolinga and Alcatraz at sunrise before any day boats arrive.',
      'Hike the short shaded ridge trail to the island’s hilltop overlook for sweeping turquoise views across the Gulf of Nicoya.',
      'Cross 18 miles east to Los Sueños Marina (Bahía Herradura) if crew members need an easy 75-minute airport transfer to San José (SJO).',
    ],
    localFoodDrink:
      'Fresh lime-marinated corvina ceviche served straight from a beach shack, chilled watermelon smoothies, and sunset Centenario rum punches aboard.',
    dinghyAndLanding:
      'Easy calm-water beach landing right onto soft white sand; pull the dinghy above the high-tide line (9 ft tidal range in the Gulf of Nicoya).',
    skipperTip:
      'Anchor just outside the roped swim buoys in 22–28 ft at low tide so you stay clear of the 9-foot spring tidal drop and afternoon tour-catamaran lanes.',
  },
  {
    id: 'bahia-drake-corcovado',
    order: '09',
    milepostNM: 1165,
    milepostLabel: '1165 NM from Zihuatanejo',
    zone: 'costa-rica',
    zoneLabel: 'Costa Rica',
    country: 'Osa Peninsula, Costa Rica',
    name: 'Bahía Drake & Isla del Caño',
    shortName: 'Bahía Drake',
    subtitle: 'Where Rainforest Crashes Into the Ocean & Corcovado National Park Gateway',
    formattedCoords: '08°41.5′N, 083°40.2′W',
    depthFt: 25,
    holding: 'Dark volcanic sand with reliable grip off Agujitas village and San Josecito cove',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Calm in dry-season NE trades; watch for occasional long-period south swell',
    vibeBadge: 'Rainforest & Macaws',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-3/bahia-drake-corcovado.jpg',
    imageAlt:
      'Towering emerald rainforest canopy plunging directly into calm coastal waters along Costa Rica’s wild Osa Peninsula and Corcovado National Park',
    imageCredit: 'Rob Stoeltje (Wikimedia Commons, CC BY 2.0)',
    experienceStory:
      'Dropping anchor in Bahía Drake — the very cove where Sir Francis Drake careened the Golden Hind in 1579 — feels like sailing straight back into the Jurassic era. Primary rainforest tumbles down emerald ridges straight onto volcanic beaches, howler monkeys roar from the canopy at 0530, and pairs of crimson scarlet macaws wheel overhead right past your masthead while you pour morning coffee in the cockpit.',
    thingsToDo: [
      'Take a guided naturalist boat landing into Corcovado National Park (Sirena Station) — National Geographic’s "most biologically intense place on Earth" for tapirs, sloths, and four monkey species.',
      'Scuba dive or snorkel Isla del Caño Biological Reserve (10 miles offshore) with schooling barracuda, sea turtles, and white-tip reef sharks.',
      'Hike the lush coastal rainforest trail from Agujitas past suspension bridges to untouched Playa San Josecito.',
      'Go on a guided night-walk with a local Osa biologist to photograph luminous red-eyed tree frogs and poison-dart frogs.',
    ],
    localFoodDrink:
      'Fresh guanábana rum punch with Ron Centenario 12-Year, grilled mahi-mahi with mango salsa, and rich Costa Rican chorreador pour-over coffee.',
    dinghyAndLanding:
      'Land inside the calmer eastern mouth of Río Agujitas behind the rocky headland — time the small beach surf carefully and wear water sandals.',
    skipperTip:
      'Check the long-period south swell forecast before anchoring; if a big SSW groundswell rolls into Drake Bay, drop 30 miles south around Cabo Matapalo into mirror-flat Golfo Dulce.',
    portSlug: 'costa-rica',
  },
  {
    id: 'golfo-dulce-golfito',
    order: '10',
    milepostNM: 1220,
    milepostLabel: '1,220 NM • Milestone 04 Finale',
    zone: 'costa-rica',
    zoneLabel: 'Costa Rica',
    country: 'Osa & Golfito, Costa Rica',
    name: 'Golfo Dulce & Golfito Tropical Fjord',
    shortName: 'Golfo Dulce',
    subtitle: 'One of Four Tropical Fjords on Earth, Spinner Dolphins & Glowing Bioluminescence',
    formattedCoords: '08°38.0′N, 083°10.4′W',
    depthFt: 35,
    holding: 'Deep protective emerald mud inside Golfito Bay and Puerto Jiménez (plus modern slips at Marina Bahía Golfito)',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: '100% hurricane-grade enclosed fjord surrounded by steep rainforest mountains',
    vibeBadge: 'Milestone 04 Finale',
    recommendedStay: '5–7 nights',
    imageUrl: '/images/leg-3/golfo-dulce-golfito.jpg',
    imageAlt:
      'Golden sunset light shimmering across the calm mountain-rimmed fjord entrance of Golfito and Golfo Dulce in southern Costa Rica',
    imageCredit: 'David Broad (Wikimedia Commons, CC BY 3.0)',
    experienceStory:
      'Sailing around Cabo Matapalo into Golfo Dulce — one of only four tropical fjords on planet Earth — delivers the ultimate finale to Leg 3. A 600-foot-deep trench plunges right beneath the emerald surface, creating a sanctuary where super-pods of leaping spinner dolphins escort your bow and swimming off the transom at midnight trails electric-blue bioluminescence off every fingertip. Tuck inside Golfito Bay for world-class provisioning, crew flights, and Panama Canal prep.',
    thingsToDo: [
      'Dive off the stern swim platform on a moonless night to watch electric-blue bioluminescent dinoflagellates explode around you.',
      'Watch giant pods of acrobatic spinner and bottlenose dolphins leap in Golfo Dulce’s glassy morning waters (plus visiting humpback whales).',
      'Refuel, reprovision, and host flying-in family or crew via Golfito (GLF) / Puerto Jiménez (PJM) commuter flights from San José.',
      'Explore the duty-free Depósito Libre de Golfito and hike Piedras Blancas National Park’s jungle ridges straight behind the harbor.',
    ],
    localFoodDrink:
      'Whole Caribbean-spiced snapper in coconut-ginger sauce, cold pipa fría, and celebratory guanábana daiquiris overlooking the calm fjord at Marina Bahía Golfito.',
    dinghyAndLanding:
      'Tie up at Marina Bahía Golfito’s modern floating slips or Banana Bay Marina’s friendly dinghy dock — easy walk to customs, fuel, and waterfront dining.',
    skipperTip:
      'Complete your Costa Rica exit Zarpe in Golfito before jumping 270 NM down to Panama’s Las Perlas Islands and Panama Canal staging; note the dramatic 10-foot tidal swing when setting anchor scope.',
    portSlug: 'costa-rica',
  },
];

export const LEG_3_ZONE_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'All 10 Stops (1,220 NM)' },
  { id: 'oaxaca-mexico', label: 'Guerrero & Oaxaca (2)' },
  { id: 'guatemala-salvador', label: 'Guatemala & El Salvador (2)' },
  { id: 'nicaragua', label: 'Nicaragua (2)' },
  { id: 'costa-rica', label: 'Costa Rica (4)' },
];

export const LEG_3_GUIDE: CoastalLegGuide = {
  id: 'leg-3',
  legNumber: LEG_3_METADATA.legNumber,
  shortTabLabel: 'Leg 3 · Zihuatanejo → Costa Rica',
  routeLabel: LEG_3_METADATA.routeLabel,
  heading: LEG_3_METADATA.heading,
  totalNM: LEG_3_METADATA.totalNM,
  window: LEG_3_METADATA.window,
  prevailingWind: LEG_3_METADATA.prevailingWind,
  windBadge: LEG_3_METADATA.windBadge,
  windSubtitle: LEG_3_METADATA.windSubtitle,
  currentAssist: LEG_3_METADATA.currentAssist,
  summary: LEG_3_METADATA.summary,
  defaultJoinPort: 'costa-rica',
  ctaLabel: 'Join Leg 3 Crew',
  zoneFilters: LEG_3_ZONE_FILTERS,
  stops: LEG_3_ANCHORAGES,
};
