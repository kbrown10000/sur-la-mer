import { CoastalLegGuide, LegAnchorageStop } from '@/types/ports';

export const LEG_4_METADATA = {
  legNumber: 4,
  routeLabel: 'LEG 04 • COSTA RICA TO PANAMA CANAL & SAN BLAS',
  heading: 'TWO OCEANS, ONE CANAL & 365 PALM CAYS',
  totalNM: 510,
  window: 'Feb 2028',
  prevailingWind: 'NE 15–22 kts (Caribbean trades)',
  windBadge: '2 OCEANS',
  windSubtitle: 'Pacific → Caribbean',
  currentAssist: '+0.5 kt W Caribbean counter-current',
  summary:
    'The ultimate ocean crossover: slip out of Costa Rica into Panama’s wild Gulf of Chiriquí and UNESCO Isla Coiba, anchor among the white-sand coves of Las Perlas, lift 85 feet through the Panama Canal locks across Gatun Lake into the Atlantic basin, explore Spanish forts at San Lorenzo and Portobelo, and step ashore onto the uninhabited coral sandbars of Guna Yala.',
};

export const LEG_4_ANCHORAGES: LegAnchorageStop[] = [
  {
    id: 'gulf-of-chiriqui',
    order: '01',
    milepostNM: 75,
    milepostLabel: '75 NM from Golfo Dulce',
    zone: 'pacific-panama',
    zoneLabel: 'Pacific Panama',
    country: 'Chiriquí, Panama',
    name: 'Islas Secas & Boca Chica, Gulf of Chiriquí',
    shortName: 'Gulf of Chiriquí',
    subtitle: 'Volcanic Emerald Islets, Howler Monkeys & Quiet Panama Landfall',
    formattedCoords: '07°58.4′N, 082°02.1′W',
    depthFt: 28,
    holding: 'Firm dark volcanic sand behind Isla Parida, Islas Secas, or Boca Chica estuary',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Well-sheltered lee coves tucked behind dozens of forested volcanic islands',
    vibeBadge: 'Volcanic Archipelago',
    recommendedStay: '2 nights',
    imageUrl: '/images/leg-4/gulf-of-chiriqui.jpg',
    imageAlt:
      'Lush green jungle hills meeting calm coastal shallows and dark volcanic sand at Boca Chica in Panama’s Gulf of Chiriquí',
    imageCredit: 'Mónica Mora (Wikimedia Commons, CC BY-SA 2.0)',
    experienceStory:
      'Barely an overnight sail east of Golfo Dulce, the Gulf of Chiriquí feels like a private Polynesian archipelago dropped off the coast of Panama. Volcanic islets draped in primary rainforest rise straight out of glassy morning water while howler monkeys echo across the bay, manta rays breach off the bow, and tiny Boca Chica village offers an unhurried landing for fresh papayas and cold Balboa beers.',
    thingsToDo: [
      'Snorkel the outer volcanic arches of Islas Secas and Isla Parida surrounded by schooling snapper, spotted eagle rays, and sea turtles.',
      'Dinghy into tiny Boca Chica harbor to provision fresh mountain fruit and dine at a hillside eco-lodge overlooking the islands.',
      'Kayak along the quiet mangrove channels of Isla Palenque at dawn to spot white-faced capuchin monkeys and ospreys.',
      'Troll a cedar plug across the Hannibal Bank drop-off en route south for yellowfin tuna, wahoo, or dorado.',
    ],
    localFoodDrink:
      'Fresh-caught yellowfin tuna tiradito with passionfruit lime glaze, crispy patacones (smashed green plantains), and cold Balboa lagers.',
    dinghyAndLanding:
      'Land at the floating timber pier in Boca Chica or ease straight onto calm pocket beaches at Isla Parida and Islas Secas.',
    skipperTip:
      'Watch the 10–12 foot Pacific tidal swing and uncharted coral heads around Isla Parida — enter coves with the sun high behind you and post a bow lookout.',
  },
  {
    id: 'isla-coiba',
    order: '02',
    milepostNM: 135,
    milepostLabel: '135 NM from Golfo Dulce',
    zone: 'pacific-panama',
    zoneLabel: 'Pacific Panama',
    country: 'Veraguas, Panama',
    name: 'Isla Coiba Marine National Park',
    shortName: 'Isla Coiba',
    subtitle: 'UNESCO "Galápagos of Central America", Giant Reefs & Penal Colony Ruins',
    formattedCoords: '07°27.0′N, 081°45.0′W',
    depthFt: 25,
    holding: 'Clean coral sand off Granito de Oro, Isla del Canal de Afuera, or Gambute Ranger Station',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Calm eastern lee protected from prevailing NW/SW ocean swell',
    vibeBadge: 'UNESCO Marine Park',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-4/isla-coiba.jpg',
    imageAlt:
      'Turquoise coral bay, white-sand shore, and emerald rainforest islets of UNESCO Isla Coiba National Park in Panama',
    imageCredit: 'Dronepicr (Wikimedia Commons, CC BY 2.0)',
    experienceStory:
      'Because Isla Coiba operated as Panama’s isolated island penal colony until 2004, development never touched it — preserving 80% virgin tropical rainforest and the largest coral reef on the Pacific coast of the Americas. Drop anchor off tiny sandbar islet Granito de Oro and slip straight off the swim ladder into gin-clear water pulsing with hawksbill turtles, white-tip reef sharks, and towering scarlet macaws overhead.',
    thingsToDo: [
      'Snorkel or dive Granito de Oro and Isla Ranchería — legendary underwater wildlife corridors teeming with reef sharks, rays, and giant schools of jacks.',
      'Check in at the ANAM Gambute Ranger Station and hike the Monkey Trail overlook for sweeping views over turquoise reefs.',
      'Walk the haunting jungle-overgrown ruins of the abandoned 1919 Coiba Penal Colony with a local park naturalist.',
      'Spot endemic Coiba howler monkeys and giant American saltwater crocodiles basking near river mouths (stay well clear of estuaries!).',
    ],
    localFoodDrink:
      'Completely wild and uninhabited — grill your own Pacific wahoo on the stern BBQ paired with fresh mango salsa and cold rum punch.',
    dinghyAndLanding:
      'Easy beach landing right in front of the Gambute Ranger Station to register your cruising permit and pay the modest national-park fee.',
    skipperTip:
      'Keep well clear of river mouths when swimming (saltwater crocodiles live in the estuaries) and navigate by eyeball — electronic charts around Coiba can be offset by 0.2 NM.',
    portSlug: 'panama-san-blas',
  },
  {
    id: 'isla-iguana',
    order: '03',
    milepostNM: 245,
    milepostLabel: '245 NM from Golfo Dulce',
    zone: 'pacific-panama',
    zoneLabel: 'Pacific Panama',
    country: 'Los Santos, Panama',
    name: 'Isla Iguana & Azuero Peninsula',
    shortName: 'Isla Iguana',
    subtitle: 'White Coral Sand Wildlife Refuge & Frigatebird Rookery Before Punta Mala',
    formattedCoords: '07°37.7′N, 080°00.1′W',
    depthFt: 24,
    holding: 'Bright coral sand off Playa El Cirial (stay outside the shallow inner reef shelf)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Good dry-season day/overnight stop in settled weather before turning north up the Bay of Panama',
    vibeBadge: 'Coral Refuge',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-4/isla-iguana.jpg',
    imageAlt:
      'White-sand beach, turquoise shallows, local pangas, and soaring magnificent frigatebirds over Isla Iguana Wildlife Refuge in Panama',
    imageCredit: 'RandyNavarroB (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Just after rounding notorious Punta Mala — where Pacific currents collide as you turn north toward the Panama Canal — Isla Iguana bursts into view like a Caribbean postcard in the middle of the Pacific. Five thousand magnificent frigatebirds wheel overhead in thermal spirals while brilliant white coral sand slopes into a 40-acre living reef filled with bright blue parrotfish and moray eels.',
    thingsToDo: [
      'Snorkel the 16-hectare coral reef off Playa El Cirial and El Faro — one of the healthiest stony coral beds in the Gulf of Panama.',
      'Walk the shaded island nature loop past hundreds of bright green-and-black iguanas and Panama’s largest frigatebird nesting colony.',
      'Spot migrating humpback whales and bottlenose dolphins in the deep channel between the island and Pedasí.',
      'Take a quick panga hop ashore to Pedasí village for artisan bakeries, surf vibes, and colorful Azuero folkloric pollera crafts.',
    ],
    localFoodDrink:
      'Chilled corvina ceviche served with crisp crackers and hot ají chombo sauce in Pedasí, or sunset iced Ron Abuelo mojitos in the cockpit.',
    dinghyAndLanding:
      'Land gently on the middle of white-sand Playa El Cirial between coral patches; register briefly with the MiAmbiente island rangers ashore.',
    skipperTip:
      'Round Punta Mala (12 miles south) with favorable tide — wind-against-current off the cape kicks up steep, confused chop even in moderate trade winds.',
  },
  {
    id: 'las-perlas',
    order: '04',
    milepostNM: 320,
    milepostLabel: '320 NM from Golfo Dulce',
    zone: 'pacific-panama',
    zoneLabel: 'Pacific Panama',
    country: 'Bay of Panama',
    name: 'Las Perlas Archipelago & Isla Contadora',
    shortName: 'Las Perlas',
    subtitle: 'Pirate Pearl-Diver Coves, 15-Foot Tides & Deserted Turquoise Islets',
    formattedCoords: '08°37.8′N, 079°01.8′W',
    depthFt: 20,
    holding: 'Clean white sand in Playa Cacique, Isla Chapera, or Isla Bartolomé (account for 15 ft tide!)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Dozens of 360° island-lee anchorages depending on trade-wind angle',
    vibeBadge: 'Pearl Islands',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-4/las-perlas.jpg',
    imageAlt:
      'Aerial drone photograph of Isla Contadora in Panama’s Las Perlas Archipelago showing turquoise coves, white beaches, and anchored yachts',
    imageCredit: 'Dronepicr (Wikimedia Commons, CC BY 3.0)',
    experienceStory:
      'Thirty-five miles short of Panama City’s skyscrapers, the 200+ islands of Las Perlas feel worlds away from shipping lanes. Named by Spanish conquistadors for giant oyster pearls — including Elizabeth Taylor’s famous La Peregrina — Contadora, Chapera, and Mogo Mogo serve up powdery white beaches, emerald coves, and your last serene Pacific sunset before entering the bustle of the Panama Canal.',
    thingsToDo: [
      'Anchor off uninhabited Isla Chapera and Mogo Mogo for turquoise beach picnics and crystal-clear rock-reef snorkeling.',
      'Rent a golf cart on Isla Contadora to loop all 13 beaches — including secluded Playa Ejecutiva and historic Suecas.',
      'Explore abandoned beachside resorts and coral tide pools exposed during the dramatic 15-foot low tide.',
      'Swim off the stern and scrub waterline growth before the 5-hour motor-sail northwest to the Panama Canal approach.',
    ],
    localFoodDrink:
      'Grilled garlic-butter local lobster tail, coconut rice with pigeon peas (arroz con guandú), and chilled Seco Herrerano chichitas.',
    dinghyAndLanding:
      'Beach-land on calm Playa Cacique on Contadora; remember to tie a long painter or carry the dinghy well up the sand because the tide climbs 15 feet in 6 hours!',
    skipperTip:
      'Calculate anchor depth at LOW TIDE plus 15 feet of rise so you neither run aground at low water nor drag out of chain scope at high water.',
    portSlug: 'panama-san-blas',
  },
  {
    id: 'amador-panama-city',
    order: '05',
    milepostNM: 355,
    milepostLabel: '355 NM from Golfo Dulce',
    zone: 'panama-canal',
    zoneLabel: 'Panama Canal',
    country: 'Panama City, Panama',
    name: 'La Playita, Flamenco & Casco Viejo',
    shortName: 'Panama City',
    subtitle: 'Manhattan-Like Skyline Anchorage, Canal Admeasurement & Rooftop Carnival',
    formattedCoords: '08°54.8′N, 079°31.3′W',
    depthFt: 24,
    holding: 'Thick sticky Bay of Panama mud off La Playita (or floating slips at Flamenco Marina)',
    vhfChannel: 'VHF 16 / 12 (Flamenco Signal)',
    shelterQuality: 'Calm inside Amador Causeway lee; watch wake from passing pilot launches',
    vibeBadge: 'Skyline & Canal Prep',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-4/amador-panama-city.jpg',
    imageAlt:
      'Illuminated modern skyscraper skyline of Panama City reflecting across the calm Bay of Panama at twilight',
    imageCredit: 'Elemaki (Wikimedia Commons, CC BY 3.0)',
    experienceStory:
      'Swinging on the hook at La Playita while dozens of 1,000-foot Neopanamax container ships queue beneath the Bridge of the Americas and Panama City’s glittering glass towers light up the dusk is pure maritime theatre. Days buzz with energy: meeting your Panama Canal admeasurer on deck, renting four 125-foot lock lines and heavy tire fenders, and celebrating pre-transit night over rooftop cocktails in UNESCO colonial Casco Viejo.',
    thingsToDo: [
      'Stroll the cobblestone plazas, restored colonial cathedrals, and sunset rooftop bars of UNESCO-listed Casco Viejo (especially electric during mid-February Carnival!).',
      'Visit Frank Gehry’s kaleidoscopic Biomuseo right along the Amador Causeway to learn how Panama’s rise changed Earth’s oceans.',
      'Complete official ACP Canal measurement, fuel up at Flamenco Marina, and provision mega-supermarket groceries for the remote San Blas islands.',
      'Walk the Miraflores Visitor Center deck to watch mega-ships lock through before S/V Sur La Mer does it herself the very next afternoon.',
    ],
    localFoodDrink:
      'Mercado de Mariscos fresh octopus & corvina ceviche cups ($3!), artisanal Geisha pour-over coffee from Boquete, and Ron Abuelo 12-Year Old Fashioneds in Casco Viejo.',
    dinghyAndLanding:
      'Use the convenient panga water-taxi from La Playita anchorage straight to Balboa Yacht Club or Flamenco Marina pier — fast, dry, and secure.',
    skipperTip:
      'Book your Canal agent and line-handlers at least 2 weeks ahead; every yacht MUST carry 4 line-handlers plus skipper, four 125-ft lines (7/8" minimum), and heavy fenders.',
  },
  {
    id: 'panama-canal',
    order: '06',
    milepostNM: 395,
    milepostLabel: '395 NM • Pacific → Atlantic Crossover',
    zone: 'panama-canal',
    zoneLabel: 'Panama Canal',
    country: 'Panama Canal Zone',
    name: 'Miraflores Locks & Gatun Lake Transit',
    shortName: 'Panama Canal',
    subtitle: 'Lifting 85 Feet Over the Continental Divide Into the Caribbean Sea',
    formattedCoords: '09°00.0′N, 079°35.5′W',
    depthFt: 45,
    holding: 'Overnight center-raft mooring on giant ACP steel buoys in freshwater Gatun Lake',
    vhfChannel: 'VHF 12 / 16 (Canal Advisor)',
    shelterQuality: '100% protected freshwater jungle lake overnight between Pacific and Atlantic locks',
    vibeBadge: 'Ocean Crossover',
    recommendedStay: '1–2 days (transit)',
    imageUrl: '/images/leg-4/panama-canal.jpg',
    imageAlt:
      'Wide sunlit panorama of the Miraflores Locks on the Panama Canal with an ocean-going ship transiting between emerald jungle hills',
    imageCredit: 'Jaime Massot Hernández (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Nothing in ocean voyaging matches the surreal thrill of motoring S/V Sur La Mer between towering 65-foot steel lock gates at Miraflores as 26 million gallons of freshwater surge beneath your keel, lifting your 49-foot sailboat 85 feet into the rainforest canopy. You tie up overnight to a giant mooring buoy in Gatun Lake with toucans and howler monkeys calling from Barro Colorado Island — then drop down the triple Gatun Locks the next morning straight into the Atlantic Ocean.',
    thingsToDo: [
      'Stand on the foredeck handling monkey’s-fist heaving lines from the lock walls as Miraflores and Pedro Miguel lift you 85 feet above the Pacific.',
      'Raft up with two other world-cruising sailboats in center-chamber formation — instant lifelong friendships forged over cold drinks in Gatun Lake.',
      'Motor through the dramatic rock cliffs of Culebra Cut (Gaillard Cut) beneath the Centennial Bridge as Neopanamax freighters glide past.',
      'Pop champagne on the bow the exact moment Gatun’s final sea-level lock gates swing open to reveal the turquoise Caribbean Sea.',
    ],
    localFoodDrink:
      'Traditional Canal-transit crew feast: hot empanadas, chilled tropical fruit platters, plenty of cold water for your ACP Advisor, and victory champagne entering the Atlantic.',
    dinghyAndLanding:
      'No dinghy launch permitted inside the Canal Zone — your crew stays aboard through Gatun Lake until dropping lines at Shelter Bay Marina.',
    skipperTip:
      'Brief every line-handler before Miraflores: keep constant steady tension on all four bow/stern lines during the up-lock turbulent inflow, and feed a great hot meal to your ACP Canal Advisor!',
    portSlug: 'panama-san-blas',
  },
  {
    id: 'shelter-bay-san-lorenzo',
    order: '07',
    milepostNM: 415,
    milepostLabel: '415 NM from Golfo Dulce',
    zone: 'caribbean-panama',
    zoneLabel: 'Caribbean Panama',
    country: 'Colón, Panama',
    name: 'Shelter Bay Marina & Fort San Lorenzo',
    shortName: 'Fort San Lorenzo',
    subtitle: 'Rainforest Marina Sanctuary & 16th-Century Cliffside Spanish Fortress',
    formattedCoords: '09°22.1′N, 079°57.1′W',
    depthFt: 26,
    holding: 'Full-service floating slips inside Fort Sherman breakwater (or "The Flats" anchorage in 28 ft mud)',
    vhfChannel: 'VHF 74 / 16',
    shelterQuality: '100% protected all-weather Caribbean sanctuary tucked behind the massive Colón breakwater',
    vibeBadge: 'Rainforest & Fort',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-4/shelter-bay-san-lorenzo.jpg',
    imageAlt:
      'Dramatic aerial view of historic cliffside stone fortress Fort San Lorenzo overlooking a turquoise Caribbean bay and emerald rainforest in Panama',
    imageCredit: 'Garcia.dennis (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Ten minutes after exiting the Panama Canal into the Atlantic basin, you slip inside the green headland of former U.S. Fort Sherman to Shelter Bay Marina — a lush jungle yacht club where sloths snooze in cecropia trees beside the pool and toucans swoop over your masthead. A 20-minute ride through unbroken primary rainforest brings you to cliff-perched UNESCO Fort San Lorenzo, its weathered cannons still aiming across the Chagres River mouth where pirate Henry Morgan once raided.',
    thingsToDo: [
      'Explore UNESCO-listed Fort San Lorenzo (built 1598) perched dramatically on a sheer headland above the Chagres River and Caribbean surf.',
      'Walk the San Lorenzo Protected Area jungle trails straight from the marina gate to spot three-toed sloths, keel-billed toucans, and agoutis.',
      'Return rented Canal lines and tires, top off diesel/water, and grab a final big grocery run on the marina’s complimentary shuttle into Colón.',
      'Swim in Shelter Bay’s palm-ringed pool and trade trade-wind routing notes with boats bound for San Blas, Colombia, and the Cayman Islands.',
    ],
    localFoodDrink:
      'Afro-Caribbean Colón-style rondón seafood coconut stew, crispy fried yuca, and celebratory rum punches at The Dock restaurant.',
    dinghyAndLanding:
      'Berth directly in Shelter Bay Marina’s secure slips (or dinghy in from "The Flats" anchorage outside the marina channel).',
    skipperTip:
      'Time your departure east toward Portobelo and San Blas for an early-morning lull before the afternoon NE Caribbean trades build to 20+ knots right on the nose.',
  },
  {
    id: 'portobelo-bay',
    order: '08',
    milepostNM: 440,
    milepostLabel: '440 NM from Golfo Dulce',
    zone: 'caribbean-panama',
    zoneLabel: 'Caribbean Panama',
    country: 'Costa Arriba, Panama',
    name: 'Bahía de Portobelo & Linton Bay',
    shortName: 'Portobelo Bay',
    subtitle: 'Spanish Treasure-Fleet Forts, Sir Francis Drake’s Bay & Spider-Monkey Coves',
    formattedCoords: '09°33.2′N, 079°39.4′W',
    depthFt: 28,
    holding: 'Deep protective mud in Portobelo Bay or crystal-clear sand 12 NM east at Isla Linton & Isla Grande',
    vhfChannel: 'VHF 16 / 68',
    shelterQuality: 'Completely landlocked deep harbor; Linton Bay offers an ultra-calm coral-reef lagoon',
    vibeBadge: 'Pirate History',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-4/portobelo-bay.jpg',
    imageAlt:
      'Sailboats anchored peacefully in deep blue Bahía de Portobelo framed by a weathered 17th-century Spanish stone fortress turret',
    imageCredit: 'LBM1948 (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Columbus named this deep mountain-ringed cove "Beautiful Port" in 1502, and for two centuries nearly every bar of Incan silver bound for Spain passed beneath its stone forts. Today, sailboats swing peacefully right off the moss-draped ramparts of Fuerte San Jerónimo — and just 12 miles east, Linton Bay and Isla Grande wrap your hull in turquoise coral lagoons where black-handed spider monkeys swing down to greet visiting dinghies.',
    thingsToDo: [
      'Walk the UNESCO-listed stone bastions and rusty iron cannons of Fuerte San Jerónimo and Fuerte Santiago right on the water’s edge.',
      'Visit Iglesia de San Felipe to see the revered 17th-century Black Christ statue and the restored Royal Customs House (Aduana).',
      'Sail 12 miles east to Linton Bay Marina & Monkey Island to kayak glassy mangrove tunnels and snorkel vibrant coral patches off Isla Grande.',
      'Grab fresh local produce, bakery bread, and ice at Panamarina / Linton Bay before entering the remote San Blas islands.',
    ],
    localFoodDrink:
      'Caribbean-spiced coconut rice with fried red snapper, fresh ginger-lime lemonade, and crispy carimañolas (yuca fritters).',
    dinghyAndLanding:
      'Lock your dinghy firmly at the small town waterfront pier near Captain Jack’s in Portobelo (or tie securely at Linton Bay Marina’s guarded floating dock).',
    skipperTip:
      'Check the latest Caribbean Safety and Security Net (CSSN) updates before anchoring overnight in Portobelo town — many cruisers tour the forts by day and sleep 12 NM east at secure Linton Bay.',
  },
  {
    id: 'chichime-san-blas',
    order: '09',
    milepostNM: 480,
    milepostLabel: '480 NM from Golfo Dulce',
    zone: 'san-blas',
    zoneLabel: 'San Blas (Guna Yala)',
    country: 'Guna Yala, Panama',
    name: 'Isla Porvenir & Cayos Chichime',
    shortName: 'Isla Chichime',
    subtitle: 'Gateway to Guna Yala, Hand-Sewn Molas & Dugout Canoe Lobster Deliveries',
    formattedCoords: '09°34.9′N, 078°53.2′W',
    depthFt: 16,
    holding: 'Pure bright white coral sand with instant visibility straight to your anchor chain',
    vhfChannel: 'VHF 16 / 72 (San Blas Net)',
    shelterQuality: 'Sheltered behind coral barrier reefs from NE Caribbean trade swell',
    vibeBadge: 'Guna Culture & Molas',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-4/chichime-san-blas.jpg',
    imageAlt:
      'Three traditional hand-carved wooden Guna ulu dugout canoes resting along the calm tropical shoreline of San Blas, Panama',
    imageCredit: 'Ben Kucinski (Wikimedia Commons, CC BY 2.0)',
    experienceStory:
      'Rounding Punta San Blas into the autonomous indigenous comarca of Guna Yala is the moment your crew goes completely silent in awe. Suddenly the sea shifts into electric turquoise stripes over white coral sand, and tiny islands sprouting seven leaning coconut palms dot the horizon in every direction. Before your anchor chain even settles at Chichime, a smiling Guna family paddles a carved mahogany ulu canoe alongside your hull offering live spiny lobsters, warm coconut bread, and museum-quality hand-stitched molas.',
    thingsToDo: [
      'Clear into Guna Yala at tiny Isla Porvenir (nominal cruising permit & crew fee) and tune into the friendly 0800 VHF 72 San Blas Cruisers Net.',
      'Buy intricate reverse-appliqué hand-sewn molas directly from Guna women paddling up to your cockpit in traditional dugout ulus.',
      'Snorkel the famous sunken coastal freighter wreck right off Perro Island (Isla Perro) — encrusted in purple sea fans and swarming with sergeant majors.',
      'Walk barefoot around tiny Isla Chichime in 6 minutes flat and gather around a beach bonfire with fellow cruising crews at dusk.',
    ],
    localFoodDrink:
      'Live spiny lobster bought straight from a Guna canoe (~$8 each!), grilled on deck with garlic-lime butter alongside fresh coconut water spiked with Ron Abuelo.',
    dinghyAndLanding:
      'Easy calm-water beach landings onto talcum-soft sand; always ask permission before photographing Guna families and carry crisp small U.S. dollar bills (no ATMs anywhere in San Blas!).',
    skipperTip:
      'Navigate ONLY between 0900 and 1500 with polarized sunglasses and a bow lookout — electronic charts in San Blas are notoriously inaccurate, while eyeballs spot turquoise coral heads effortlessly.',
  },
  {
    id: 'cayos-holandeses',
    order: '10',
    milepostNM: 510,
    milepostLabel: '510 NM • Milestone 05 Finale',
    zone: 'san-blas',
    zoneLabel: 'San Blas (Guna Yala)',
    country: 'Guna Yala, Panama',
    name: 'Cayos Holandeses ("The Swimming Pool") & Coco Bandero',
    shortName: 'Cayos Holandeses',
    subtitle: 'Outer Barrier Reef Crown Jewel, 60-Foot Visibility & Castaway Palm Sandbars',
    formattedCoords: '09°35.1′N, 078°42.6′W',
    depthFt: 12,
    holding: 'Gleaming white coral sand in 12–18 ft with crystal 60-foot underwater visibility',
    vhfChannel: 'VHF 16 / 72',
    shelterQuality: 'Massive 7-mile outer barrier reef knocks 8-ft Caribbean trade swell down to a swimming-pool ripple',
    vibeBadge: 'Milestone 05 Finale',
    recommendedStay: '5–7 nights',
    imageUrl: '/images/leg-4/cayos-holandeses.jpg',
    imageAlt:
      'Wind-sculpted coconut palms rising off an uninhabited white-sand coral cay surrounded by luminous turquoise water in Panama’s San Blas Islands',
    imageCredit: 'Diego Baravelli (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Twelve miles offshore at the outer edge of Guna Yala, the Holandés Cays ("The Swimming Pool") and Coco Bandero represent pure castaway perfection. A seven-mile wall of living barrier reef absorbs the entire Caribbean Sea in a line of dazzling white surf half a mile off your bow — leaving S/V Sur La Mer floating over an aquarium of 82°F turquoise sand so clear your shadow hovers like a spaceship on the bottom. Zero roads, zero hotels, zero light pollution — just trade winds rustling palm fronds under the Milky Way.',
    thingsToDo: [
      'Drift-snorkel the pristine outer reef wall of Cayos Holandeses alongside spotted eagle rays, nurse sharks, lobsters, and towering brain coral.',
      'String hammocks between leaning coconut palms on uninhabited BBQ Island (Banedup) and watch the sunset paint the trade-wind clouds gold.',
      'Sail 8 miles south to Coco Bandero Cays to kitesurf, paddleboard over shallow sandbars, and experience Guna Yala Revolution Day music (Feb 25).',
      'Watch bioluminescent trails under a blazing southern-hemisphere starscape while staging for the exhilarating 650 NM trade-wind reach north to Grand Cayman.',
    ],
    localFoodDrink:
      'Fresh coconut hacked open with a machete on the beach, spiked with Ron Abuelo 12-Year, plus grilled red snapper and lobster straight off the reef.',
    dinghyAndLanding:
      'Motor gently over sandy coral flats right up to uninhabited white-sand islets; respect local Guna coconut-harvest boundaries (never pick fallen coconuts without asking the island caretaker).',
    skipperTip:
      'Enter the West or East Channel of Holandés Cays strictly in overhead sunlight using Eric Bauhaus’s "Panama Cruising Guide" waypoints — once inside The Swimming Pool, the holding and clarity are unmatched on Earth.',
    portSlug: 'panama-san-blas',
  },
];

export const LEG_4_ZONE_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'All 10 Stops (510 NM)' },
  { id: 'pacific-panama', label: 'Pacific Panama (4)' },
  { id: 'panama-canal', label: 'Panama Canal (2)' },
  { id: 'caribbean-panama', label: 'Caribbean Panama (2)' },
  { id: 'san-blas', label: 'San Blas / Guna Yala (2)' },
];

export const LEG_4_GUIDE: CoastalLegGuide = {
  id: 'leg-4',
  legNumber: LEG_4_METADATA.legNumber,
  shortTabLabel: 'Leg 4 · Costa Rica → San Blas',
  routeLabel: LEG_4_METADATA.routeLabel,
  heading: LEG_4_METADATA.heading,
  totalNM: LEG_4_METADATA.totalNM,
  window: LEG_4_METADATA.window,
  prevailingWind: LEG_4_METADATA.prevailingWind,
  windBadge: LEG_4_METADATA.windBadge,
  windSubtitle: LEG_4_METADATA.windSubtitle,
  currentAssist: LEG_4_METADATA.currentAssist,
  summary: LEG_4_METADATA.summary,
  defaultJoinPort: 'panama-san-blas',
  ctaLabel: 'Join Leg 4 Crew',
  zoneFilters: LEG_4_ZONE_FILTERS,
  stops: LEG_4_ANCHORAGES,
};
