import { CoastalLegGuide, LegAnchorageStop } from '@/types/ports';

export const LEG_8_METADATA = {
  legNumber: 8,
  routeLabel: 'LEG 08 • BERMUDA TO HORTA & THE AZORES ARCHIPELAGO',
  heading: 'THE TRANSATLANTIC CROSSING, VOLCANIC CALDERAS & HORTA’S PAINTED SEAWALL',
  totalNM: 1850,
  window: 'May 12–Jun 1, 2028',
  prevailingWind: 'WSW 16–26 kts North Atlantic westerlies',
  windBadge: 'TRANSATLANTIC',
  windSubtitle: 'WSW 16–26 kts',
  currentAssist: '+0.8 kt E North Atlantic Drift',
  summary:
    'The bluewater crown jewel of the voyage: eleven unforgettable days sailing north of the Azores High across 1,850 nautical miles of open North Atlantic to Europe’s westernmost landfall at waterfall-draped Flores and tiny volcanic Corvo, then into Horta’s storied painted seawall and Peter Café Sport before cruising all nine volcanic islands of the Azores — Mount Pico, São Jorge’s emerald fajãs, Graciosa, UNESCO Angra do Heroísmo, Sete Cidades, and sunny Santa Maria.',
};

export const LEG_8_ANCHORAGES: LegAnchorageStop[] = [
  {
    id: 'lajes-das-flores',
    order: '01',
    milepostNM: 1670,
    milepostLabel: '1,670 NM • First European Landfall',
    zone: 'western-azores',
    zoneLabel: 'Western Azores Landfall',
    country: 'Flores Island, Azores',
    name: 'Lajes das Flores & Fajã Grande',
    shortName: 'Flores Island',
    subtitle: 'Westernmost Landfall of Europe, Hydrangea Cliffs & Plunging Atlantic Waterfalls',
    formattedCoords: '39°22.6′N, 031°10.1′W',
    depthFt: 25,
    holding: 'Volcanic black sand outside Lajes harbor breakwater or stern-to slips inside Lajes Marina',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Small concrete breakwater harbor tucked beneath dramatic basalt headlands; calm summer stop when Atlantic swell is low',
    vibeBadge: 'Waterfall Landfall',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-8/flores-azores.jpg',
    imageAlt:
      'Multiple towering silver waterfalls plunging down sheer emerald volcanic cliffs framed by blooming blue hydrangeas on Flores Island, Azores',
    imageCredit: 'Björn Ehrlich (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'After eleven days of rolling blue swells and star-packed mid-Atlantic night watches out of Bermuda, raising the emerald 3,000-foot cliffs of Flores — Europe’s westernmost island — brings an electric lump to every sailor’s throat. Dozens of silver waterfalls ribbon straight down mossy Jurassic canyon walls framed by exploding hedges of wild blue-and-pink hydrangeas. Step off S/V Sur La Mer onto solid volcanic stone, clear Portuguese Schengen Immigration, and inhale the intoxicating scent of cedar, wet earth, and warm Azorean bread.',
    thingsToDo: [
      'Hike the mossy cedar trail to Poço da Ribeira do Ferreiro — a serene emerald mountain pond fed by more than twenty towering waterfalls streaming down a sheer cliff face.',
      'Stand before the towering 300-foot vertical basalt organ pipes of Rocha dos Bordões and gaze down into the seven volcanic crater lakes (Sete Lagoas) of the interior plateau.',
      'Swim in the natural volcanic lava-rock tide pools right beside the sea at Santa Cruz das Flores and Fajã Grande.',
      'Celebrate first European landfall with fresh Azorean grilled limpets (lapas) and chilled white wine while watching the sunset from Fajã Grande.',
    ],
    localFoodDrink:
      'Sizzling garlic-butter lapas (limpets), tender grass-fed Azorean beef steak (bife à regional), warm bolo lêvedo sweet muffins, and crisp Verdelho white wine.',
    dinghyAndLanding:
      'Call Lajes das Flores Marina on VHF 16 before entering; harbor authorities and Immigration assist visiting transatlantic yachts right at the breakwater dock.',
    skipperTip:
      'Keep a careful eye on North Atlantic swell forecasts at Lajes das Flores — surge can bounce into the small harbor basin in strong SE winds, so set heavy snubbers on all lines.',
    portSlug: 'horta-azores',
  },
  {
    id: 'vila-do-corvo-caldeirao',
    order: '02',
    milepostNM: 1685,
    milepostLabel: '1,685 NM from Bermuda',
    zone: 'western-azores',
    zoneLabel: 'Western Azores Landfall',
    country: 'Corvo Island, Azores',
    name: 'Vila do Corvo & Caldeirão Crater',
    shortName: 'Corvo Island',
    subtitle: 'Europe’s Tiniest Volcanic Outpost, Steep Basalt Lanes & Emerald Twin-Lake Caldera',
    formattedCoords: '39°40.2′N, 031°06.8′W',
    depthFt: 28,
    holding: 'Coarse volcanic sand off Porto da Casa on the sheltered southern lee (settled summer weather only)',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Open roadstead anchored beneath sheer cloud-draped cliffs — day-stop or settled overnight in light northerly winds',
    vibeBadge: 'Volcanic Outpost',
    recommendedStay: '1 night',
    imageUrl: '/images/leg-8/corvo-caldeirao.jpg',
    imageAlt:
      'Crisp ocean wake looking back toward tiny cloud-crowned volcanic Corvo Island rising steeply out of deep cobalt North Atlantic waters',
    imageCredit: 'Dreizung (Wikimedia Commons, Public Domain)',
    experienceStory:
      'Just 14 miles north of Flores rises Corvo — the smallest island in the Azores, a single dramatic extinct volcano home to fewer than 400 residents tucked into one maze-like whitewashed village of black-basalt stone lanes. Anchor off Porto da Casa in settled weather (or hop over by fast RIB from Flores) and hike up to the rim of Caldeirão: a mile-wide sunken green crater holding twin sky-reflecting lakes dotted with miniature islands said to mirror the Azores archipelago itself.',
    thingsToDo: [
      'Hike or ride the local village van up the switchbacks to the 2,350-foot rim of Caldeirão Crater for jaw-dropping views over the emerald volcanic bowl and twin lakes.',
      'Wander the narrow car-free cobbled lanes of Vila do Corvo lined with black-lava stone cottages, traditional wooden latches, and coastal windmills.',
      'Spot Cory’s shearwaters gliding along the soaring sea cliffs and snorkel the crystal-clear submerged basalt arches below Porto da Casa.',
      'Chat with Corvo’s famously warm islanders at the cozy village café — one of the most remote, peaceful European communities in the Atlantic.',
    ],
    localFoodDrink:
      'Artisanal sharp Corvo cured island cheese, homemade linguica sausage, and hearty Azorean fish stew at Restaurante Caldeirão in the village.',
    dinghyAndLanding:
      'Use the tiny steep stone slipway inside Porto da Casa when Atlantic surge is flat; always leave a crew member or stern anchor on the tender if swell ticks up.',
    skipperTip:
      'Treat Corvo as a fair-weather jewel — the narrow coastal shelf drops rapidly to 100+ feet, so set a reliable anchor watch or leave S/V Sur La Mer safely berthed in Lajes das Flores for a day trip.',
  },
  {
    id: 'porto-pim-capelinhos',
    order: '03',
    milepostNM: 1785,
    milepostLabel: '1,785 NM from Bermuda',
    zone: 'faial-horta',
    zoneLabel: 'Faial Island & Horta',
    country: 'Faial Island, Azores',
    name: 'Baía de Porto Pim & Capelinhos Volcano',
    shortName: 'Porto Pim & Capelinhos',
    subtitle: 'Sheltered Black-Sand Whaling Cove Beneath Monte da Guia & 1957 Eruption Moonscape',
    formattedCoords: '38°31.3′N, 028°37.7′W',
    depthFt: 20,
    holding: 'Firm fine volcanic black sand tucked inside the natural crescent of Baía de Porto Pim',
    vhfChannel: 'VHF 16',
    shelterQuality: 'Calm natural protection from north and east behind the twin volcanic cones of Monte da Guia — historic staging bay right next door to Horta',
    vibeBadge: 'Black Sand',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-8/porto-pim-capelinhos.jpg',
    imageAlt:
      'Dramatic black volcanic ash cliffs and surging Atlantic surf at Capelinhos volcano on the western tip of Faial Island, Azores',
    imageCredit: 'The Cosmonaut (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Rounding the dramatic western headland of Faial brings S/V Sur La Mer straight past Capelinhos — a surreal, rust-and-ebony moonscape forged when a submarine volcano erupted out of the Atlantic in 1957, half-burying the coastal lighthouse in ash. Eight miles east, tuck behind the twin green cones of Monte da Guia into Baía de Porto Pim: an enchanting black-sand crescent where 19th-century Azorean whaling boats once launched and calm water laps right against whitewashed stone taverns.',
    thingsToDo: [
      'Walk the haunting volcanic ash ridges around Capelinhos Lighthouse and explore the award-winning subterranean Volcano Interpretation Center built directly into the lava field.',
      'Hike up Monte da Guia straight from Porto Pim’s black-sand beach for sweeping aerial views of Caldeira do Inferno (flooded twin sea craters) and Horta Marina.',
      'Visit the restored 1940s Fábrica da Baleia (Whaling Factory Museum) right on Porto Pim’s stone quay to learn Faial’s maritime heritage.',
      'Swim off Porto Pim’s calm sandy beach at golden hour as the towering silhouette of Mount Pico glows rose-gold across the channel.',
    ],
    localFoodDrink:
      'Fresh grilled triggerfish (peixe-porco) and Azorean octopus salad right on the historic waterfront at Genuíno — owned by legendary Portuguese singlehanded circumnavigator Genuíno Madruga.',
    dinghyAndLanding:
      'Easy calm-water landing on the sheltered northern slipway inside Porto Pim bay, just a ten-minute stroll over the narrow isthmus to Horta Marina.',
    skipperTip:
      'When Horta Marina fills to bursting during peak late-May transatlantic arrivals, Baía de Porto Pim offers a gorgeous, free, protected holding anchorage just around the breakwater while waiting for a berth.',
    portSlug: 'horta-azores',
  },
  {
    id: 'horta-marina-peter-cafe',
    order: '04',
    milepostNM: 1790,
    milepostLabel: '1,790 NM • Transatlantic Mecca',
    zone: 'faial-horta',
    zoneLabel: 'Faial Island & Horta',
    country: 'Faial Island, Azores',
    name: 'Marina da Horta & Peter Café Sport',
    shortName: 'Horta Marina',
    subtitle: 'The World’s Most Famous Painted Yacht Seawall & Legendary Mid-Atlantic Sailors’ Bar',
    formattedCoords: '38°32.0′N, 028°37.4′W',
    depthFt: 18,
    holding: 'Full-service marina berths and friendly multi-yacht rafting along the painted stone breakwater',
    vhfChannel: 'VHF 16 / 11 (Horta Marina)',
    shelterQuality: 'Rock-solid massive outer stone breakwater lined with thousands of vibrant yacht murals from every ocean on Earth',
    vibeBadge: 'Seawall Mecca',
    recommendedStay: '4–5 nights',
    imageUrl: '/images/leg-8/horta-marina-faial.jpg',
    imageAlt:
      'Sunlit waterfront panorama of Horta on Faial Island seen from Baía da Horta with whitewashed churches, basalt trim, and lush volcanic hills',
    imageCredit: 'José Luís Ávila Silveira & Pedro Noronha e Costa (Wikimedia Commons, Public Domain)',
    experienceStory:
      'There is no harbor on Earth quite like Horta. Every square inch of the massive stone breakwater, quay walls, and concrete walkways bursts with thousands of hand-painted murals left by crews who crossed the Atlantic — sailor superstition insists any yacht that leaves Horta without painting its emblem risks Neptune’s wrath on the way to Europe. Tie up alongside boats from twelve nations, walk fifty paces across the harbor street into Peter Café Sport (the living cathedral of bluewater sailing since 1918), and raise a frosty Gin do Mar while Mount Pico towers through the clouds across the bay.',
    thingsToDo: [
      'Buy marine enamel paints at the harbor chandlery and spend a joyful afternoon painting S/V Sur La Mer’s permanent voyage mural onto Horta’s legendary seawall.',
      'Claim a wooden booth inside iconic Peter Café Sport beneath hundreds of ocean-yacht burgees, tour the upstairs Scrimshaw Museum, and collect your official Peter Café Sport logbook stamp.',
      'Rent a car to circle Faial’s hydrangea-lined rim road up to the colossal 2-kilometer Caldeira crater rim (3,400 feet above the harbor).',
      'Join a marine-biologist-guided whale-watching excursion in the Faial–Pico Channel — one of the world’s premier feeding grounds for resident sperm whales, Risso’s dolphins, and migrating blue whales.',
    ],
    localFoodDrink:
      'Peter Café Sport’s legendary Gin do Mar & Tonic (infused with Azorean botanicals and passionfruit), fresh seared Azorean tuna steak with molho de vilão, and crisp Super Bock drafts.',
    dinghyAndLanding:
      'Hail Horta Marina on VHF 11 upon rounding the breakwater lighthouse — dockmasters assign reception berths for quick Maritime Police & Customs clearance right at the marina office.',
    skipperTip:
      'Horta is also the finest mid-Atlantic repair port — world-class sailmakers (Mid-Atlantic Yacht Services), stainless welders, riggers, and diesel mechanics stand ready right beside the marina.',
    portSlug: 'horta-azores',
  },
  {
    id: 'madalena-mount-pico',
    order: '05',
    milepostNM: 1796,
    milepostLabel: '1,796 NM from Bermuda',
    zone: 'faial-horta',
    zoneLabel: 'Faial Island & Horta',
    country: 'Pico Island, Azores',
    name: 'Madalena, Lajes do Pico & Mount Pico',
    shortName: 'Pico Island',
    subtitle: 'Portugal’s Highest Volcanic Peak, UNESCO Basalt Vineyards & Sperm Whale Channel',
    formattedCoords: '38°32.2′N, 028°31.8′W',
    depthFt: 16,
    holding: 'Protected slips inside Madalena or Lajes do Pico boat basins; calm day anchorage off Madalena islets',
    vhfChannel: 'VHF 16 / 09',
    shelterQuality: 'Snug basalt-breakwater harbors facing Faial across the 4-mile Canal do Faial',
    vibeBadge: 'Volcano & Wine',
    recommendedStay: '2 nights',
    imageUrl: '/images/leg-8/pico-madalena.jpg',
    imageAlt:
      'Soaring dark volcanic cone of 7,713-foot Mount Pico piercing a bright ring of North Atlantic clouds on Pico Island, Azores',
    imageCredit: 'Wo st 01 (Wikimedia Commons, CC BY-SA 3.0)',
    experienceStory:
      'Only four nautical miles across the sparkling Canal do Faial rises Portugal’s highest mountain — the 7,713-foot black volcanic cone of Mount Pico. Sail over for the weekend (or hop the 30-minute ferry straight from Horta Marina) to walk through Crição Velha’s labyrinth of UNESCO World Heritage currais: thousands of tiny hand-stacked black basalt lava walls trapping solar heat around twisted Verdelho grapevines growing straight out of fractured volcanic rock beside the Atlantic spray.',
    thingsToDo: [
      'Walk the UNESCO black-lava stone vineyard walls of Criação Velha and taste crisp mineral-rich Azorean Verdelho and Terrantez wines at Cooperativa Vitivinícola da Ilha do Pico.',
      'For adventurous crew: tackle the guided sunrise summit climb up 7,713-foot Mount Pico (Casa da Montanha trailhead) for views across five Azorean islands above the cloud deck.',
      'Descend by lantern into Gruta das Torres — Portugal’s longest subterranean volcanic lava tube stretching over five kilometers beneath the island.',
      'Visit Lajes do Pico’s historic Whalers’ Museum and dine at the dramatic basalt sea-cliff restaurant Cella Bar overlooking Faial.',
    ],
    localFoodDrink:
      'Chilled Pico Verdelho DOC white wine, slow-roasted Azorean octopus (polvo guisado em vinho de cheiro), and melted São João soft island cheese.',
    dinghyAndLanding:
      'Compact pleasure-boat slips inside Madalena Harbour (watch frequent inter-island ferries!) and Lajes do Pico Marina on the south shore; check depth carefully at low spring tide.',
    skipperTip:
      'Strong funnel winds and steep chop can accelerate up to 10 knots stronger inside the narrow Canal do Faial between Horta and Madalena — throw a reef in early before crossing.',
  },
  {
    id: 'velas-sao-jorge',
    order: '06',
    milepostNM: 1812,
    milepostLabel: '1,812 NM from Bermuda',
    zone: 'central-triangle',
    zoneLabel: 'Central Triangle',
    country: 'São Jorge Island, Azores',
    name: 'Velas & Fajã dos Cubres, São Jorge',
    shortName: 'São Jorge Island',
    subtitle: 'Sheer Volcanic Cliff Harbour, Emerald Coastal Fajã Lagoons & Famous Island Cheese',
    formattedCoords: '38°40.6′N, 028°12.4′W',
    depthFt: 16,
    holding: 'Modern sheltered floating pontoons inside Velas Marina carved directly beneath towering vertical cliffs',
    vhfChannel: 'VHF 16 / 09',
    shelterQuality: 'Rock-solid breakwater marina nestled beneath a sheer 800-foot green volcanic escarpment',
    vibeBadge: 'Emerald Fajãs',
    recommendedStay: '2 nights',
    imageUrl: '/images/leg-8/sao-jorge-velas.jpg',
    imageAlt:
      'Sweeping sunlit view down sheer emerald cliffs to the coastal volcanic lava plain and turquoise lagoon of Fajã dos Cubres on São Jorge Island',
    imageCredit: 'Jules Verne Times Two (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Sailing up to Velas on São Jorge feels like steering straight into a lost Jurassic cathedral. Vertical 800-foot green basalt cliffs rise directly behind the spotless floating marina docks, where Cory’s shearwaters call eerily at dusk. Rent a car to wind over the hydrangea-hedged central spine down to the island’s famous fajãs — dramatic flat coastal tongues formed by ancient lava flows and landslides, cradling translucent surf lagoons, organic coffee groves, and artisanal stone dairies aging tangy Queijo de São Jorge.',
    thingsToDo: [
      'Hike the legendary coastal cliff trail connecting Serra do Topo down to car-free Fajã da Caldeira de Santo Cristo and the translucent saltwater lagoon of Fajã dos Cubres.',
      'Tour the Uniqueijo cooperative cheese factory in Beira to taste 7-, 12-, and 24-month aged DOP Queijo de São Jorge straight from the curing racks.',
      'Sip Europe’s only true open-air island-grown Arabica coffee at Café Nunes down in lush subtropical Fajã dos Vimes.',
      'Swim in the spectacular natural basalt rock arch and emerald ocean pool of Poça Simão Dias on the sheltered northern coast.',
    ],
    localFoodDrink:
      'Rare lagoon clams (amêijoas da Caldeira de Santo Cristo — found nowhere else in the Azores!), aged DOP São Jorge cheese, and homegrown Fajã dos Vimes espresso.',
    dinghyAndLanding:
      'Step straight ashore onto clean floating pontoons at Marina das Velas (water, shore power, laundry, and cozy waterfront cafés right at the gate).',
    skipperTip:
      'Because sheer cliffs encircle Velas, gusts can swirl sharply down the valley onto the marina entrance — keep good steerageway entering the breakwater and call Velas Marina on VHF 09.',
  },
  {
    id: 'praia-da-graciosa',
    order: '07',
    milepostNM: 1824,
    milepostLabel: '1,824 NM from Bermuda',
    zone: 'central-triangle',
    zoneLabel: 'Central Triangle',
    country: 'Graciosa Island, Azores',
    name: 'Praia da Graciosa & Furna do Enxofre',
    shortName: 'Graciosa Island',
    subtitle: 'Whitewashed Windmill Island, Thermal Sea Springs & Colossal Volcanic Sulfur Cavern',
    formattedCoords: '39°03.1′N, 027°58.3′W',
    depthFt: 15,
    holding: 'Sheltered concrete marina basin inside Porto da Praia behind protective breakwater',
    vhfChannel: 'VHF 16 / 09',
    shelterQuality: 'Calm, uncrowded modern yacht marina protected from Atlantic swell with sandy beach right beside the docks',
    vibeBadge: 'Volcanic Cavern',
    recommendedStay: '1–2 nights',
    imageUrl: '/images/leg-8/graciosa-azores.jpg',
    imageAlt:
      'Deep cobalt North Atlantic channel seen from tranquil Graciosa Island looking across toward the cloud-ringed volcanic summit of Mount Pico',
    imageCredit: 'Dreamsdestroyer (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Nicknamed the "White Island" for its gleaming whitewashed villages and Flemish-style red-domed windmills, peaceful Graciosa is the UNESCO Biosphere gem that most hurried cruisers accidentally skip. Tie up in quiet Praia da Graciosa Marina — where the harbor beach sits yards from your stern — then descend 183 spiral stone steps inside a vertical volcanic chimney into Furna do Enxofre: a mind-bending 130-foot-high vaulted lava dome arching over a steaming subterranean thermal lake.',
    thingsToDo: [
      'Descend the 183-step spiral stone tower into Furna do Enxofre inside Graciosa’s Caldeira — one of Europe’s most awe-inspiring subterranean volcanic cavern lakes.',
      'Soak in the naturally heated 100°F mineral waters of Termas do Carapacho while Atlantic ocean surf breaks against the basalt rocks just outside the bathhouse.',
      'Walk the tranquil whitewashed harborfront of Santa Cruz da Graciosa and photograph iconic red-capped Azorean windmills overlooking green pastures.',
      'Enjoy a quiet, unhurried evening in Praia da Graciosa’s sandy harbor cove watching Mount Pico float on the southern horizon.',
    ],
    localFoodDrink:
      'Warm star-shaped Queijadas da Graciosa (sweet cinnamon-egg tarts baked fresh in Praia), grilled Azorean wreckfish (cherne), and crisp local white wine.',
    dinghyAndLanding:
      'Marina da Praia da Graciosa offers clean floating pontoons, showers, fuel, and friendly low-key check-in directly off the eastern breakwater.',
    skipperTip:
      'Keep clear of the rocky Ilhéu da Praia islet just half a mile offshore on approach to Praia Marina — enter cleanly through the deep buoyed southern gap.',
  },
  {
    id: 'angra-do-heroismo-terceira',
    order: '08',
    milepostNM: 1836,
    milepostLabel: '1,836 NM from Bermuda',
    zone: 'central-triangle',
    zoneLabel: 'Central Triangle',
    country: 'Terceira Island, Azores',
    name: 'Angra do Heroísmo & Monte Brasil',
    shortName: 'Angra do Heroísmo',
    subtitle: 'UNESCO Renaissance Galleon Port, 16th-Century Sea Fortress & Walk-In Volcano Chimney',
    formattedCoords: '38°39.2′N, 027°13.1′W',
    depthFt: 25,
    holding: 'Protected marina pontoons inside Angra Marina or sandy holding directly beneath São João Baptista fortress walls',
    vhfChannel: 'VHF 16 / 09',
    shelterQuality: 'Deep historic bay shielded on the west by the lush extinct volcanic peninsula of Monte Brasil',
    vibeBadge: 'UNESCO Fortress',
    recommendedStay: '2–3 nights',
    imageUrl: '/images/leg-8/terceira-angra.jpg',
    imageAlt:
      'Golden twilight panorama over UNESCO Angra do Heroísmo’s terracotta rooftops, harbor bay, twin cathedral towers, and volcanic Monte Brasil on Terceira',
    imageCredit: 'Jules Verne Times Two (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Four hundred years ago, Portuguese Indiamen and Spanish silver galleons returning from the New World anchored right where S/V Sur La Mer drops her lines inside Angra do Heroísmo. Towering over the marina stands the massive 16th-century Fortress of São João Baptista crowning the green volcanic crater of Monte Brasil. Step ashore into a UNESCO World Heritage masterpiece of pastel Renaissance facades, jewel-box painted Império street chapels, cobbled squares, and the unforgettable experience of walking straight down inside an empty volcanic magma chamber at Algar do Carvão.',
    thingsToDo: [
      'Walk straight up from the marina into 16th-century Fortaleza de São João Baptista and hike the forested crater rim of Monte Brasil overlooking your boat’s mast below.',
      'Descend into Algar do Carvão — one of the very few places on Earth where you can walk straight inside a hollow vertical volcanic chimney hung with silica stalactites and ferns.',
      'Stroll UNESCO Angra’s cobbled streets from Alto da Memória obelisk down through Duque da Terceira botanical gardens, spotting vibrantly painted Holy Ghost chapels (Impérios).',
      'Swim in the surreal black-lava natural ocean pools of Biscoitos on Terceira’s northern shore and sample rare Biscoitos Verdelho fortified wine.',
    ],
    localFoodDrink:
      'Terceira’s iconic Alcatra (slow-braised beef pot roast simmered for hours in a clay pot with red wine, bacon, cinnamon, and black peppercorns) and sweet Dona Amélia spice cakes.',
    dinghyAndLanding:
      'Marina de Angra do Heroísmo puts S/V Sur La Mer right at the foot of the historic old town — full amenities, diesel dock, and friendly 24/7 harbor staff on VHF 09.',
    skipperTip:
      'If strong southerly winds roll swell into Angra’s south-facing bay, Praia da Vitória Marina just 12 miles east on Terceira offers a completely enclosed all-weather harbor alternative.',
    portSlug: 'horta-azores',
  },
  {
    id: 'ponta-delgada-sete-cidades',
    order: '09',
    milepostNM: 1845,
    milepostLabel: '1,845 NM from Bermuda',
    zone: 'eastern-azores',
    zoneLabel: 'Eastern Azores',
    country: 'São Miguel Island, Azores',
    name: 'Ponta Delgada & Sete Cidades, São Miguel',
    shortName: 'Ponta Delgada',
    subtitle: 'Twin Emerald-Sapphire Caldera Lakes, Volcanic Hot-Spring Stews & European Tea Estates',
    formattedCoords: '37°44.2′N, 025°40.0′W',
    depthFt: 24,
    holding: 'Large full-service modern marina complex inside Ponta Delgada’s massive ocean breakwater',
    vhfChannel: 'VHF 16 / 09',
    shelterQuality: 'All-weather cosmopolitan capital harbor — premier Azorean crew airport (PDL), marine services, and major reprovisioning',
    vibeBadge: 'Green Island',
    recommendedStay: '3–4 nights',
    imageUrl: '/images/leg-8/sao-miguel-sete-cidades.jpg',
    imageAlt:
      'Breathtaking green caldera rim and twin azure-and-emerald volcanic crater lakes seen from Miradouro da Boca do Inferno at Sete Cidades, São Miguel',
    imageCredit: 'José Luís Ávila Silveira & Pedro Noronha e Costa (Wikimedia Commons, Public Domain)',
    experienceStory:
      'São Miguel — the lush "Green Island" — is the vibrant capital and culinary powerhouse of the Azores. Berth S/V Sur La Mer right in the heart of Ponta Delgada’s grand marble-arched waterfront, welcome fly-in family from direct North American & European flights into PDL airport, and head into the volcanic highlands: peer down into the twin blue-and-green crater lakes of Sete Cidades, soak in golden iron-rich thermal botanical pools at Furnas, and feast on Cozido stew slow-cooked underground solely by volcanic steam.',
    thingsToDo: [
      'Hike out to Miradouro da Boca do Inferno for the iconic panoramic ridge view over the twin sapphire and emerald lakes of Sete Cidades caldera.',
      'Watch local chefs haul steaming burlap sacks of Cozido das Furnas straight out of bubbling volcanic fumarole pits beside Lagoa das Furnas, then soak in Terra Nostra Park’s 102°F golden thermal pool.',
      'Walk the rolling emerald rows of Chá Gorreana — Europe’s oldest working tea plantation (since 1883) — and visit glass-house Azorean sweet pineapple farms outside Ponta Delgada.',
      'Complete major crew swap, European provisioning, laundry, and diesel/water top-off right alongside Ponta Delgada Marina’s bustling Portas do Mar promenade.',
    ],
    localFoodDrink:
      'Volcano-steamed Cozido das Furnas, sweet Azorean glasshouse pineapple (Ananás dos Açores), warm bolo lêvedo with São Jorge cheese, and grilled Atlantic swordfish at A Tasca.',
    dinghyAndLanding:
      'Step straight off floating marina pontoons onto Ponta Delgada’s lively Portas do Mar waterfront (call Marina de Ponta Delgada on VHF 09 upon approaching the eastern entrance).',
    skipperTip:
      'Ponta Delgada Marina fills quickly in June — book online ahead of arrival and watch for cruise ships maneuvering inside the main commercial turning basin.',
  },
  {
    id: 'vila-do-porto-santa-maria',
    order: '10',
    milepostNM: 1850,
    milepostLabel: '1,850 NM • Milestone 09 Finale',
    zone: 'eastern-azores',
    zoneLabel: 'Eastern Azores',
    country: 'Santa Maria Island, Azores',
    name: 'Vila do Porto & Praia Formosa, Santa Maria',
    shortName: 'Santa Maria Island',
    subtitle: 'Sunniest Island in the Azores, Golden-Sand Bays & Columbus’s 1493 Gibraltar Springboard',
    formattedCoords: '36°56.6′N, 025°08.9′W',
    depthFt: 18,
    holding: 'Modern sheltered marina inside Vila do Porto breakwater or golden sand anchorage in Baía de São Lourenço',
    vhfChannel: 'VHF 16 / 09',
    shelterQuality: 'Calm, welcoming stone-breakwater marina on the southern lee — ideal final Azorean jump-off toward Gibraltar',
    vibeBadge: 'Milestone 09 Finale',
    recommendedStay: '2 nights',
    imageUrl: '/images/leg-8/santa-maria-azores.jpg',
    imageAlt:
      'Dramatic sunlit terracotta-red volcanic quarry cliffs mirrored in the serene emerald pond of Poço da Pedreira on Santa Maria Island, Azores',
    imageCredit: 'Jules Verne Times Two (Wikimedia Commons, CC BY-SA 4.0)',
    experienceStory:
      'Just 50 miles southeast of São Miguel lies Santa Maria — the oldest, warmest, and sunniest island in the Azores, and the very spot where Christopher Columbus’s crew stepped ashore at Anjos in February 1493 returning from the New World. Unlike its younger black-sand neighbors, Santa Maria gleams with golden sandy coves at Praia Formosa, surreal ochre-red desert badlands at Barreiro da Faneca, terraced vineyard amphitheaters cascading into Baía de São Lourenço, and a peaceful final marina berth before casting off 900 miles east for the Rock of Gibraltar.',
    thingsToDo: [
      'Walk among the glowing ochre-red volcanic stone cliffs and tranquil reflection pool of Poço da Pedreira and the Martian red clay dunes of Barreiro da Faneca ("Red Desert of the Azores").',
      'Swim off the sweeping golden sand arc of Praia Formosa and gaze down over the vine-terraced emerald amphitheater of Baía de São Lourenço.',
      'Visit the tiny 15th-century chapel of Nossa Senhora dos Anjos where Christopher Columbus’s exhausted sailors gave thanks in 1493 after surviving an Atlantic hurricane.',
      'File final Azores High weather routing and top off fuel and fresh Santa Maria melons before launching onto Leg 9’s fast trade-wind passage to Gibraltar.',
    ],
    localFoodDrink:
      'Sweet locally grown Santa Maria cantaloupe melons, fresh island-cured chouriço, sizzling grilled octopus, and chilled Azorean white wine overlooking Vila do Porto Marina.',
    dinghyAndLanding:
      'Marina de Vila do Porto sits cleanly tucked behind the main commercial quay — call on VHF 09 for welcoming berth assignment, water, fuel, and quick Portugal/EU check-in.',
    skipperTip:
      'Santa Maria shaves 50–100 miles off the passage east to Gibraltar and lets you depart cleanly south of the Azores High core — watch for brisk katabatic gusts off the eastern headlands.',
    portSlug: 'horta-azores',
  },
];

export const LEG_8_ZONE_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'All 10 Stops' },
  { id: 'western-azores', label: 'Flores & Corvo (2)' },
  { id: 'faial-horta', label: 'Faial, Horta & Pico (3)' },
  { id: 'central-triangle', label: 'São Jorge, Graciosa & Terceira (3)' },
  { id: 'eastern-azores', label: 'São Miguel & Santa Maria (2)' },
];

export const LEG_8_GUIDE: CoastalLegGuide = {
  id: 'leg-8',
  legNumber: 8,
  shortTabLabel: 'Leg 8 · Bermuda → Azores',
  routeLabel: LEG_8_METADATA.routeLabel,
  heading: LEG_8_METADATA.heading,
  totalNM: LEG_8_METADATA.totalNM,
  window: LEG_8_METADATA.window,
  prevailingWind: LEG_8_METADATA.prevailingWind,
  windBadge: LEG_8_METADATA.windBadge,
  windSubtitle: LEG_8_METADATA.windSubtitle,
  currentAssist: LEG_8_METADATA.currentAssist,
  summary: LEG_8_METADATA.summary,
  defaultJoinPort: 'horta-azores',
  ctaLabel: 'Claim Leg 8 Transatlantic Berth',
  zoneFilters: LEG_8_ZONE_FILTERS,
  stops: LEG_8_ANCHORAGES,
};
