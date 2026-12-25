import type {
  CustomTeeConfig,
  CustomTeeMotif,
  PublicStoreReservation,
  SeaBagItem,
  StoreCategoryMeta,
  StoreProduct,
  StoreSize,
} from '@/types/store';
import { CANONICAL_PORT_SLUGS, type CanonicalPortSlug } from '@/types/ports';

export const BATCH_01_TARGET_PIECES = 24;
export const SEA_BAG_STORAGE_KEY = 'slm_store_seabag_v1';
export const STORE_VOTER_STORAGE_KEY = 'slm_store_voter_v1';
export const STORE_VOTED_SLUGS_KEY = 'slm_store_voted_slugs_v1';

export const APPAREL_SIZES: StoreSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export const ONE_SIZE_ONLY: StoreSize[] = ['ONE_SIZE'];

export const STORE_CATEGORIES: StoreCategoryMeta[] = [
  {
    id: 'tees-layers',
    label: 'Tees & Layers',
    shortLabel: 'Tees & Layers',
    kicker: 'HEAVYWEIGHT COTTON • UPF SUN LAYERS',
  },
  {
    id: 'hats-sun',
    label: 'Hats & Sun Gear',
    shortLabel: 'Hats & Sun',
    kicker: 'MEXICAN STRAW • WATCH CAPS',
  },
  {
    id: 'cockpit-deck',
    label: 'Cockpit & Deck',
    shortLabel: 'Cockpit & Deck',
    kicker: 'DRY BAGS • SUNDOWNER HARDWARE',
  },
  {
    id: 'crew-extras',
    label: 'Crew Patches & Fun',
    shortLabel: 'Patches & Fun',
    kicker: 'EMBROIDERED BURGEES • HAT PATCHES',
  },
];

export const STORE_PRODUCTS: StoreProduct[] = [
  {
    slug: 'tethered-by-starlink-tee',
    sku: 'BD-001',
    name: '"Tethered by Starlink" Flagship Crew Tee',
    shortTitle: 'Tethered by Starlink Tee',
    tagline:
      'Jeff, Kevin & the AI agent deckhands sailing S/V Sur La Mer under spinnaker—beamed straight to orbit.',
    category: 'tees-layers',
    estimatedPriceUsd: 34,
    badge: 'Flagship Drop',
    flagship: true,
    imageSrc: '/images/store/tethered-by-starlink-tee.jpg',
    altImageSrc: '/images/store/tethered-by-starlink-art.jpg',
    altImageLabel: 'Full Back Screenprint Art',
    imageAlt:
      'Heavyweight cream cotton t-shirt showing vintage nautical screenprint of Jeff, Kevin, and AI agent robots sailing S/V Sur La Mer tethered by Starlink with text Live Your Best Life Now',
    colorways: [
      {
        id: 'sailcloth-cream',
        name: 'Sailcloth Cream',
        hex: '#F2F0E2',
        inkHex: '#09384E',
        ringHex: '#C39F58',
      },
      {
        id: 'pelagic-navy',
        name: 'Pelagic Navy',
        hex: '#09384E',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
      {
        id: 'washed-seafoam',
        name: 'Washed Seafoam',
        hex: '#B8D4D7',
        inkHex: '#09384E',
        ringHex: '#1B576E',
      },
    ],
    sizes: APPAREL_SIZES,
    sailorSpec: '6.5 OZ GARMENT-DYED • 120 MBPS OFFSHORE VIBE',
    description:
      'The shirt that started the whole Blue Dot Store. Back-printed with a bespoke four-color vintage maritime screenprint showing Jeff Burton & Kevin Brown at the twin helms of S/V Sur La Mer flying her coral-striped spinnaker, joined on deck by two coffee-fueled AI agent deckhands shipping code while the stern-arch Starlink dish locks onto orbit. Front left chest carries a crisp minimalist Blue Dot compass mark.',
    highlights: [
      'Heavyweight 6.5 oz ring-spun garment-dyed cotton that softens with every saltwater rinse',
      'Four-color water-based screenprint in Pelagic Navy, Coastal Teal, Brass Gold, and Signal Coral',
      'Front left chest Blue Dot compass crest + full-back "Live Your Best Life Now • Tethered by Starlink" art',
      'Pre-shrunk relaxed cockpit fit built for warm tradewinds and evening sundowners',
    ],
    fabricOrMaterial: '100% Ring-Spun Combed Cotton (6.5 oz / 220 GSM), Water-Based Soft-Hand Ink',
    linkedPortSlug: 'santa-barbara',
  },
  {
    slug: 'baja-sol-straw-hat',
    sku: 'BD-002',
    name: '"Baja Sol" Mexican Straw Sailor Hat',
    shortTitle: 'Baja Sol Straw Hat',
    tagline:
      'Hand-woven Mexican palm-leaf lifeguard hat with vintage nautical chart under-brim & brass chin toggle.',
    category: 'hats-sun',
    estimatedPriceUsd: 38,
    badge: 'Crew Favorite',
    flagship: true,
    imageSrc: '/images/store/baja-sol-straw-hat.jpg',
    imageAlt:
      'Hand-woven Mexican palm-leaf straw sailor hat resting on sailcloth and teak deck with nautical chart printed under-brim, navy chin cord, brass toggle, and Sur La Mer compass patch',
    colorways: [
      {
        id: 'natural-palm',
        name: 'Natural Palm + Chart Brim',
        hex: '#D9C093',
        inkHex: '#09384E',
        ringHex: '#8C6B2C',
      },
      {
        id: 'toasted-baja',
        name: 'Toasted Baja Straw',
        hex: '#B8955A',
        inkHex: '#FAFBF4',
        ringHex: '#09384E',
      },
    ],
    sizes: ONE_SIZE_ONLY,
    sailorSpec: 'RATED TO 28 KTS TRADEWIND GUSTS • WIDE BRIM UPF 50+',
    description:
      'Nothing says Baja mornings, Zihuatanejo beach landings, and Exuma sandbars like an authentic Mexican palm-leaf straw hat. Built with an extra-wide shade brim lined underneath in a vintage seafoam bathymetric chart print, a deep Pelagic Navy woven chin cord with a solid brushed-brass locking toggle so it survives 25-knot gusts at the helm, and a stitched Blue Dot compass patch up front.',
    highlights: [
      'Hand-woven natural Mexican palm leaf with breathable pinch-crown weave',
      'Custom seafoam-and-navy nautical chart fabric sewn under the brim to cut water glare',
      'Heavy-gauge Pelagic Navy chin cord with brushed-brass toggle lock for windy passages',
      'Interior moisture-wicking cotton sweatband (fits 56–60 cm comfortably)',
    ],
    fabricOrMaterial: '100% Hand-Woven Mexican Palm Straw, Printed Cotton Under-Brim, Solid Brass Hardware',
    linkedPortSlug: 'cabo-san-lucas',
  },
  {
    slug: 'live-best-life-pocket-tee',
    sku: 'BD-003',
    name: '"Live Your Best Life Now" Voyage Chart Tee',
    shortTitle: 'Live Your Best Life Tee',
    tagline:
      'Sun-washed coastal cotton tee stamped with the 9,350 NM Santa Barbara-to-Amalfi ocean track.',
    category: 'tees-layers',
    estimatedPriceUsd: 32,
    badge: 'Theme Edition',
    imageSrc: '/images/store/live-best-life-pocket-tee.jpg',
    imageAlt:
      'Sun-washed cream cotton t-shirt laid on sailcloth showing Santa Barbara to Amalfi Coast ocean chart track and Live Your Best Life Now lettering',
    colorways: [
      {
        id: 'sailcloth-cream',
        name: 'Sailcloth Cream',
        hex: '#F2F0E2',
        inkHex: '#09384E',
        ringHex: '#C39F58',
      },
      {
        id: 'harbor-slate',
        name: 'Harbor Slate',
        hex: '#367684',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
      {
        id: 'pelagic-navy',
        name: 'Pelagic Navy',
        hex: '#09384E',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
    ],
    sizes: APPAREL_SIZES,
    sailorSpec: '9,350 NM TRACK PRINT • LIVE NOW MANIFESTO',
    description:
      'The rallying cry of the entire voyage in wearable form. Features a crisp Admiralty-inspired back chart tracing the dashed ocean line from Santa Barbara through Panama, the Exumas, Bermuda, and the Azores to the Amalfi Coast, with one unmistakable electric-blue location dot finally loose across Planet Earth.',
    highlights: [
      'Garment-dyed 6.5 oz heavyweight cotton with vintage sun-washed finish',
      'Detailed Santa Barbara -> Amalfi Coast ocean chart & brass compass back print',
      'Reads "LIVE YOUR BEST LIFE NOW • MOVE THE BLUE DOT • 9,350 NM"',
      'Zero-itch printed neck label with vessel hail and departure season',
    ],
    fabricOrMaterial: '100% Combed Ring-Spun Cotton (6.5 oz), Vintage Pigment Dye',
    linkedPortSlug: 'amalfi-italy',
  },
  {
    slug: 'zero-to-9350-sun-hoodie',
    sku: 'BD-004',
    name: '"0.0 -> 9,350 NM" UPF 50+ Passage Sun Hoodie',
    shortTitle: 'UPF 50+ Sun Hoodie',
    tagline:
      'Featherweight saltwater sun armor with the voyage mileage arc and milestone coordinates down the sleeve.',
    category: 'tees-layers',
    estimatedPriceUsd: 54,
    badge: 'Offshore Essential',
    imageSrc: '/images/store/zero-to-9350-sun-hoodie.jpg',
    imageAlt:
      'Coastal seafoam UPF 50+ sailing sun hoodie laid flat with 0.0 to 9,350 NM chest emblem and latitude coordinates printed down the sleeve',
    colorways: [
      {
        id: 'bathymetric-seafoam',
        name: 'Bathymetric Seafoam',
        hex: '#B8D4D7',
        inkHex: '#09384E',
        ringHex: '#1B576E',
      },
      {
        id: 'salt-mist',
        name: 'Salt Mist White',
        hex: '#F6F7F0',
        inkHex: '#09384E',
        ringHex: '#8C6B2C',
      },
      {
        id: 'coastal-teal',
        name: 'Coastal Teal',
        hex: '#1B576E',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
    ],
    sizes: APPAREL_SIZES,
    sailorSpec: 'UPF 50+ • QUICK-DRY SALT RESISTANT • HELM HOOD',
    description:
      'Built for eight-hour tropical helm watches between Cabo, Costa Rica, and the Exumas when sunscreen alone cannot keep up. Silky, breathable recycled performance knit dries in ten minutes on a lifeline, wears comfortably under a Mexican straw hat, and prints our departure-to-arrival coordinates cleanly down the sleeve.',
    highlights: [
      'Certified UPF 50+ UV protection for equatorial Pacific and Caribbean glare',
      'Minimalist Blue Dot pin-to-horizon chest mark: "0.0 -> 9,350 NM"',
      'Tabular monospace latitude & longitude sleeve print',
      'Anti-odor saltwater finish and scuba-shaped hood that stays put at 18 knots apparent',
    ],
    fabricOrMaterial: '88% Recycled Marine Polyester / 12% Elastane, UPF 50+ Breathable Knit',
    linkedPortSlug: 'exuma-cays',
  },
  {
    slug: 'mid-fifties-mutiny-crewneck',
    sku: 'BD-005',
    name: '"Mid-Fifties Mutiny" Yacht-Club Crewneck',
    shortTitle: 'Mid-Fifties Mutiny Crewneck',
    tagline:
      'Heavyweight vintage pelagic fleece celebrating trading the porch blue dot for two oceans.',
    category: 'tees-layers',
    estimatedPriceUsd: 62,
    imageSrc: '/images/store/mid-fifties-mutiny-crewneck.jpg',
    imageAlt:
      'Heavyweight deep pelagic navy crewneck sweatshirt with golden brass and signal coral embroidered yacht club burgee crest reading Mid-Fifties Mutiny S/V Sur La Mer Est. 2027',
    colorways: [
      {
        id: 'pelagic-navy',
        name: 'Pelagic Navy',
        hex: '#09384E',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
      {
        id: 'sailcloth-oat',
        name: 'Sailcloth Oat',
        hex: '#E8E6D6',
        inkHex: '#09384E',
        ringHex: '#8C6B2C',
      },
    ],
    sizes: APPAREL_SIZES,
    sailorSpec: '12 OZ CROSS-GRAIN FLEECE • EMBROIDERED BURGEE',
    description:
      'For cool Santa Barbara mornings, Azores harbor walks, and telling everyone at the marina why you did not wait until retirement. Thick 12-ounce vintage yacht-club crewneck with a dense gold-and-coral embroidered swallowtail burgee on the left chest.',
    highlights: [
      'Substantial 12 oz ring-spun brushed fleece with ribbed side gussets',
      'High-stitch-count embroidered burgee crest: "MID-FIFTIES MUTINY • S/V SUR LA MER • EST. 2027"',
      'Built for evening cocktail watches and misty Atlantic crossings',
      'Zero peeling decals—100% heirloom embroidery',
    ],
    fabricOrMaterial: '80% Heavyweight Ring-Spun Cotton / 20% Polyester Fleece (400 GSM)',
    linkedPortSlug: 'horta-azores',
  },
  {
    slug: 'starlink-tradewinds-cap',
    sku: 'BD-006',
    name: '"Starlink & Tradewinds" Salt-Washed Cap',
    shortTitle: 'Starlink & Tradewinds Cap',
    tagline:
      'Broken-in navy cotton twill dad cap embroidered with S/V Sur La Mer and her orbital signal arc.',
    category: 'hats-sun',
    estimatedPriceUsd: 28,
    imageSrc: '/images/store/starlink-tradewinds-cap.jpg',
    imageAlt:
      'Salt-washed deep pelagic navy unstructured dad cap resting on nautical chart with embroidered sailboat silhouette, dotted satellite arc, and Starlink and Tradewinds lettering',
    colorways: [
      {
        id: 'salt-washed-navy',
        name: 'Salt-Washed Navy',
        hex: '#193C52',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
      {
        id: 'coastal-khaki',
        name: 'Coastal Khaki',
        hex: '#C9BEA4',
        inkHex: '#09384E',
        ringHex: '#8C6B2C',
      },
      {
        id: 'faded-coral',
        name: 'Signal Coral Wash',
        hex: '#C45A3B',
        inkHex: '#FAFBF4',
        ringHex: '#FAFBF4',
      },
    ],
    sizes: ONE_SIZE_ONLY,
    sailorSpec: 'LOW-PROFILE 6-PANEL • SOLID BRASS BUCKLE',
    description:
      'Already feels like it has crossed the Gulf Stream twice. Unstructured salt-washed cotton twill cap with cream-and-brass embroidery of a sloop flying under a tiny dotted orbital Starlink arc—subtle enough for waterfront cafes in Mallorca, unmistakable to anyone on the trip.',
    highlights: [
      'Pigment-dyed unstructured 6-panel twill that crushes flat into a soft duffel',
      'Cream and burnished-brass embroidery: sailboat + satellite arc + "STARLINK & TRADEWINDS"',
      'Corrosion-resistant brushed brass rear buckle strap',
      'Under-visor stitched in dark navy to reduce glare off white fiberglass decks',
    ],
    fabricOrMaterial: '100% Pigment-Dyed Cotton Twill, Brass Tri-Glide Buckle',
    linkedPortSlug: 'mallorca',
  },
  {
    slug: 'night-watch-beanie',
    sku: 'BD-007',
    name: '"0200 Watch" Fisherman Merino Beanie',
    shortTitle: '0200 Watch Beanie',
    tagline:
      'Chunky ribbed Pelagic Navy merino wool watch cap for starry offshore shifts and cool channel beats.',
    category: 'hats-sun',
    estimatedPriceUsd: 30,
    imageSrc: '/images/store/night-watch-beanie.jpg',
    imageAlt:
      'Chunky ribbed deep pelagic navy merino wool fisherman beanie on sailcloth beside brass cleat with woven cream and coral compass patch reading 0200 Watch Sur La Mer',
    colorways: [
      {
        id: 'pelagic-navy',
        name: 'Pelagic Navy',
        hex: '#09384E',
        inkHex: '#FAFBF4',
        ringHex: '#D84F29',
      },
      {
        id: 'signal-coral',
        name: 'Signal-Buoy Coral',
        hex: '#D84F29',
        inkHex: '#FAFBF4',
        ringHex: '#FAFBF4',
      },
    ],
    sizes: ONE_SIZE_ONLY,
    sailorSpec: '100% NON-ITCH MERINO • STAYS WARM WHEN DAMP',
    description:
      'Even tropical voyages have 02:00 cockpit watches where the sea breeze bites. Knit from warm, breathable merino wool that insulates even when soaked with spray, finished with a crisp woven Sailcloth-and-Coral compass cuff patch.',
    highlights: [
      '100% fine Australian merino wool—zero forehead itch on 4-hour watches',
      'Classic fisherman rib-knit cuff with woven "0200 WATCH • SUR LA MER" compass patch',
      'Naturally odor-resistant across multi-week ocean legs',
      'Available in Pelagic Navy or high-visibility Signal-Buoy Coral',
    ],
    fabricOrMaterial: '100% Fine Merino Wool, Woven Polyester-Cotton Cuff Patch',
    linkedPortSlug: 'bermuda',
  },
  {
    slug: 'soft-duffel-dry-bag',
    sku: 'BD-008',
    name: '"Soft Duffel Only" 40L Roll-Top Dry Bag',
    shortTitle: 'Soft Duffel Dry Bag',
    tagline:
      'Our #1 packing rule stenciled onto a 40L waterproof dinghy-proof duffel that stows flat under any bunk.',
    category: 'cockpit-deck',
    estimatedPriceUsd: 48,
    badge: 'Rule #1 Gear',
    imageSrc: '/images/store/soft-duffel-dry-bag.jpg',
    imageAlt:
      '40L cream and deep navy waterproof roll-top sailing dry bag duffel on yacht teak deck stenciled Soft Duffel Only S/V Sur La Mer No Hard Suitcases',
    colorways: [
      {
        id: 'sailcloth-navy',
        name: 'Sailcloth & Pelagic Navy',
        hex: '#EAE6D5',
        inkHex: '#09384E',
        ringHex: '#09384E',
      },
      {
        id: 'pelagic-brass',
        name: 'Pelagic Navy & Brass',
        hex: '#09384E',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
    ],
    sizes: ONE_SIZE_ONLY,
    sailorSpec: '40L CARRY-ON LEGAL • IPX6 DINGHY SPLASH-PROOF',
    description:
      'Show up at the dinghy dock with a hard rolling suitcase and you will get teased all the way to Gibraltar. This 40-liter waterproof roll-top duffel fits every overhead airplane bin, shrugs off choppy beach landings in San Blas, and folds completely flat under your Jeanneau 49 berth in ten seconds.',
    highlights: [
      'Welded waterproof marine tarpaulin bottom + heavy sailcloth-look coated upper',
      'Bold deck stencil: "SOFT DUFFEL ONLY • S/V SUR LA MER • NO HARD SUITCASES"',
      'Brushed brass D-rings and removable padded shoulder strap',
      'Carry-on compliant 40L capacity—holds a full 10-day cruising kit',
    ],
    fabricOrMaterial: '500D Welded Marine TPU Canvas, Solid Brass Hardware, Heavy Webbing',
    linkedPortSlug: 'panama-san-blas',
  },
  {
    slug: 'gin-pennant-tumbler',
    sku: 'BD-009',
    name: '"Hoist the Gin Pennant" Insulated Tumbler',
    shortTitle: 'Gin Pennant Tumbler',
    tagline:
      '16oz copper-lined cockpit tumbler with non-slip cork base & laser-etched 17:30 Gin Pennant.',
    category: 'cockpit-deck',
    estimatedPriceUsd: 26,
    badge: 'Sundowner Ready',
    imageSrc: '/images/store/gin-pennant-tumbler.jpg',
    imageAlt:
      'Matte deep pelagic navy 16oz insulated stainless steel tumbler with brass rim and cork base on teak cockpit table beside fresh lime wedges, laser-etched Hoist the Gin Pennant 17:30 at Anchor Sur La Mer',
    colorways: [
      {
        id: 'pelagic-navy',
        name: 'Matte Pelagic Navy',
        hex: '#09384E',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
      {
        id: 'seafoam-matte',
        name: 'Matte Seafoam',
        hex: '#7BA8B0',
        inkHex: '#09384E',
        ringHex: '#09384E',
      },
    ],
    sizes: ONE_SIZE_ONLY,
    sailorSpec: 'NON-SLIP CORK BASE • 12-HR ICE RETENTION',
    description:
      'Cruising etiquette rule #1: bring your own tumbler when the Gin Pennant goes up on the starboard spreader. Built with a grippy Portuguese cork base that stays planted on varnished teak in a harbor wake, a warm brass-toned rim, and deep laser etching that never washes off.',
    highlights: [
      'Double-wall vacuum-insulated 18/8 marine-grade stainless steel',
      'Laser-etched Gin Pennant flag + "17:30 AT ANCHOR • SUR LA MER"',
      'Non-slip cork base protects teak cockpit tables and absorbs roll',
      'Splash-resistant sliding lid included for underway iced coffee or dark & stormys',
    ],
    fabricOrMaterial: '18/8 Stainless Steel, Powder-Coat Finish, Natural Cork Base',
    linkedPortSlug: 'grand-cayman',
  },
  {
    slug: 'coffee-first-enamel-mug',
    sku: 'BD-010',
    name: '"9,350 NM" Dawn-Watch Enamel Mug',
    shortTitle: 'Dawn-Watch Enamel Mug',
    tagline:
      'Speckled Pelagic Navy galley enamel mug stamped with the Beaufort wind scale & dawn-watch wisdom.',
    category: 'cockpit-deck',
    estimatedPriceUsd: 20,
    imageSrc: '/images/store/coffee-first-enamel-mug.jpg',
    imageAlt:
      'Speckled deep pelagic navy enamel camping mug with brass rim on sailcloth beside brass compass printed with Beaufort wind scale and text 9,350 NM Coffee First Reef Second',
    colorways: [
      {
        id: 'speckled-navy',
        name: 'Speckled Pelagic Navy',
        hex: '#0D3B55',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
      {
        id: 'sailcloth-speckle',
        name: 'Speckled Sailcloth',
        hex: '#F2F0E2',
        inkHex: '#09384E',
        ringHex: '#8C6B2C',
      },
    ],
    sizes: ONE_SIZE_ONLY,
    sailorSpec: '12 OZ KILN-FIRED ENAMEL • SHATTERPROOF AT SEA',
    description:
      'Ceramic mugs shatter the first time a swell rolls into an anchorage. This heirloom-weight speckled enamel mug with a warm brass-toned rim survives every tack, displays a quick-reference Beaufort wind scale on the side, and lays down galley law: "COFFEE FIRST, REEF SECOND."',
    highlights: [
      'Heavy-gauge steel core coated in kiln-fired speckled maritime enamel',
      'Printed Beaufort wind-barb strip + "9,350 NM • COFFEE FIRST, REEF SECOND"',
      'Burnished brass-toned lip that feels smooth and resists chipping',
      'Clips cleanly to galley hooks or ditty bags when underway',
    ],
    fabricOrMaterial: 'Kiln-Fired Enamel over Heavy Steel, Brass-Toned Rim (12 oz)',
    linkedPortSlug: 'gibraltar',
  },
  {
    slug: 'dont-feed-neptune-keychain',
    sku: 'BD-011',
    name: '"Don\'t Feed Neptune" Floating Brass Keychain',
    shortTitle: 'Floating Brass Keychain',
    tagline:
      'Buoyant Portuguese cork float + signal-coral lanyard + solid brass shackle so your keys never sink.',
    category: 'cockpit-deck',
    estimatedPriceUsd: 16,
    imageSrc: '/images/store/dont-feed-neptune-keychain.jpg',
    imageAlt:
      'Floating Portuguese cork ball keychain stamped Dont Feed Neptune on signal coral lanyard with solid brass marine snap shackle and engraved S/V Sur La Mer tag',
    colorways: [
      {
        id: 'coral-cork-brass',
        name: 'Signal Coral & Brass',
        hex: '#D84F29',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
      {
        id: 'navy-cork-brass',
        name: 'Pelagic Navy & Brass',
        hex: '#09384E',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
    ],
    sizes: ONE_SIZE_ONLY,
    sailorSpec: 'FLOATS UP TO 4 KEYS • SOLID BRASS SHACKLE',
    description:
      'Every sailor eventually fumbles dinghy keys between the pontoon and the transom. Our high-buoyancy natural cork float pops straight back to the surface in high-visibility Signal-Buoy Coral paracord, anchored by a real solid-brass marine snap shackle stamped "S/V SUR LA MER."',
    highlights: [
      'Natural Portuguese cork float stamped "DON\'T FEED NEPTUNE" in pelagic ink',
      'Solid cast-brass marine snap shackle clips directly to belt loops or lifejackets',
      'Engraved brushed-brass vessel tag ("S/V SUR LA MER")',
      'Hand-whipped Signal-Buoy Coral marine paracord lanyard',
    ],
    fabricOrMaterial: 'Natural Portuguese Cork, Solid Brass Snap Shackle, 550 Marine Paracord',
    linkedPortSlug: 'zihuatanejo',
  },
  {
    slug: 'milestone-burgee-patch-pack',
    sku: 'BD-012',
    name: '"12-Milestone" Embroidered Patch Pack (Set of 6)',
    shortTitle: '6-Piece Patch Pack',
    tagline:
      'Six merrowed-edge voyage patches—Starlink Dish, Baja Straw Hat, Blue Dot, Gin Pennant, Whale & Amalfi.',
    category: 'crew-extras',
    estimatedPriceUsd: 24,
    badge: 'Collector Set',
    imageSrc: '/images/store/milestone-burgee-patch-pack.jpg',
    imageAlt:
      'Overhead flatlay of 6 embroidered nautical patches on sailcloth paper: Move the Blue Dot compass, Tethered Starlink dish, Baja Sol straw hat, 17:30 Gin Pennant, Pacific to Med whale fluke, and Amalfi 2028 anchor',
    colorways: [
      {
        id: 'voyage-set-6',
        name: 'Full 6-Patch Voyage Set',
        hex: '#C39F58',
        inkHex: '#09384E',
        ringHex: '#09384E',
      },
    ],
    sizes: ONE_SIZE_ONLY,
    sailorSpec: 'IRON-ON OR SEW-ON • STRAW HAT & DUFFEL READY',
    description:
      'Upgrade your Mexican straw hat band, dry bag, denim jacket, or foul-weather gear with all six official icons of the 2027–28 crossing: Move the Blue Dot Compass, Tethered Starlink Dish, Baja Sol Straw Hat, 17:30 Gin Pennant, Pacific -> Med Humpback Fluke, and Amalfi 2028 Anchor.',
    highlights: [
      'Includes all 6 heavy-stitch merrowed-edge embroidered patches in one collector envelope',
      'Heat-activated iron-on backing plus clean stitched border for permanent sewing',
      'Sized 2.5" to 3.2" to fit hats, soft duffels, laptop sleeves, and sail bags',
      'Color-matched to S/V Sur La Mer\'s official Pelagic Navy, Brass, and Signal Coral palette',
    ],
    fabricOrMaterial: '100% Twill Backing, Dense Rayon Embroidery Thread, Dual Iron-On / Sew-On',
    linkedPortSlug: 'costa-rica',
  },
  {
    slug: 'bots-at-work-tee',
    sku: 'BD-013',
    name: '"Bots at Work — Humans on Watch" Colleague Tee',
    shortTitle: 'Bots at Work Tee',
    tagline:
      'Official uniform of the Leg 10 Colleague Sprint: AI bots grinding laptops below while humans toast sundowners on deck.',
    category: 'tees-layers',
    estimatedPriceUsd: 34,
    badge: 'Colleague Leg',
    imageSrc: '/images/store/bots-at-work-tee.jpg',
    imageAlt:
      'Heavyweight deep pelagic navy t-shirt laid on sailcloth beside a brass compass showing vintage screenprint of two AI robots working on laptops below deck while two sailors toast sundowners above under Starlink reading Bots at Work Humans on Watch S/V Sur La Mer',
    colorways: [
      {
        id: 'pelagic-navy',
        name: 'Pelagic Navy',
        hex: '#09384E',
        inkHex: '#FAFBF4',
        ringHex: '#C39F58',
      },
      {
        id: 'sailcloth-cream',
        name: 'Sailcloth Cream',
        hex: '#F2F0E2',
        inkHex: '#09384E',
        ringHex: '#C39F58',
      },
    ],
    sizes: APPAREL_SIZES,
    sailorSpec: 'LEG 10 COLLEAGUE DROP • 100% AGENT-APPROVED',
    description:
      'Designed for colleagues, builders, and anyone who figured out that AI agents can keep shipping while you sail from Gibraltar to Mallorca. Heavyweight deep Pelagic Navy cotton with a crisp cream, brass, and coral back print of two cheerful bots manning the chart table laptops while humans handle sundowner watch above.',
    highlights: [
      'Official shirt of the Leg 10 "Bots at Work" Med Colleague Sprint (Gibraltar -> Mallorca)',
      'Heavyweight 6.5 oz garment-dyed cotton in Pelagic Navy or Sailcloth Cream',
      'Back print reads "BOTS AT WORK • HUMANS ON WATCH • S/V SUR LA MER"',
      'Zero-friction conversation starter at every marina, airport lounge, and standup call',
    ],
    fabricOrMaterial: '100% Ring-Spun Combed Cotton (6.5 oz / 220 GSM), Soft-Hand Discharge Ink',
    linkedPortSlug: 'mallorca',
  },
];

export const CUSTOM_TEE_MOTIFS: CustomTeeMotif[] = [
  {
    id: 'tethered-starlink',
    label: 'Tethered by Starlink',
    headline: 'TETHERED BY STARLINK',
    subline: 'JEFF, KEVIN & AGENTS • S/V SUR LA MER',
    accentNote: 'Orbital satellite arc + spinnaker sloop emblem',
  },
  {
    id: 'live-best-life',
    label: 'Live Your Best Life Now',
    headline: 'LIVE YOUR BEST LIFE NOW',
    subline: '9,350 NM • SANTA BARBARA TO AMALFI',
    accentNote: 'Bold voyage rallying cry + brass compass rose',
  },
  {
    id: 'move-blue-dot',
    label: 'Move the Blue Dot',
    headline: 'MOVE THE BLUE DOT',
    subline: 'AROUND THE BLUE DOT • OCT 2027–2028',
    accentNote: 'Dual-meaning GPS pin + ocean meridian arc',
  },
  {
    id: 'baja-sol',
    label: 'Baja Sol Cruiser',
    headline: 'BAJA SOL & TRADEWINDS',
    subline: 'MEXICAN STRAW HATS & 17:30 SUNDOWNERS',
    accentNote: 'Sunlit coastal palm-hat + Gin Pennant crest',
  },
];

export const SEEDED_STORE_VOTES: Record<string, number> = {
  'tethered-by-starlink-tee': 24,
  'baja-sol-straw-hat': 19,
  'bots-at-work-tee': 17,
  'live-best-life-pocket-tee': 15,
  'soft-duffel-dry-bag': 14,
  'gin-pennant-tumbler': 12,
  'zero-to-9350-sun-hoodie': 11,
  'milestone-burgee-patch-pack': 10,
  'mid-fifties-mutiny-crewneck': 9,
  'starlink-tradewinds-cap': 8,
  'coffee-first-enamel-mug': 7,
  'dont-feed-neptune-keychain': 6,
  'night-watch-beanie': 5,
};

export const SEEDED_STORE_RESERVATIONS: PublicStoreReservation[] = [
  {
    id: 'seed-res-jeff-burton',
    reservationCode: 'SLM-B01-0001',
    displayName: 'Jeff Burton (Skipper)',
    handoffMethod: 'santa_barbara',
    handoffPortSlug: 'santa-barbara',
    crewNote: 'Need two Starlink tees and the Baja Sol hat before we drop lines in October!',
    items: [
      {
        itemSlug: 'tethered-by-starlink-tee',
        itemName: '"Tethered by Starlink" Flagship Crew Tee',
        size: 'L',
        colorwayId: 'sailcloth-cream',
        colorwayName: 'Sailcloth Cream',
        quantity: 2,
        unitPriceUsd: 34,
      },
      {
        itemSlug: 'baja-sol-straw-hat',
        itemName: '"Baja Sol" Mexican Straw Sailor Hat',
        size: 'ONE_SIZE',
        colorwayId: 'natural-palm',
        colorwayName: 'Natural Palm + Chart Brim',
        quantity: 1,
        unitPriceUsd: 38,
      },
    ],
    totalItems: 3,
    estimatedTotalUsd: 106,
    createdAt: '2026-12-20T18:15:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-res-kevin-brown',
    reservationCode: 'SLM-B01-0002',
    displayName: 'Kevin Brown (Co-Skipper)',
    handoffMethod: 'santa_barbara',
    handoffPortSlug: 'santa-barbara',
    crewNote: 'Agents are shipping code on deck—putting a patch on my dry bag day one.',
    items: [
      {
        itemSlug: 'tethered-by-starlink-tee',
        itemName: '"Tethered by Starlink" Flagship Crew Tee',
        size: 'L',
        colorwayId: 'pelagic-navy',
        colorwayName: 'Pelagic Navy',
        quantity: 2,
        unitPriceUsd: 34,
      },
      {
        itemSlug: 'baja-sol-straw-hat',
        itemName: '"Baja Sol" Mexican Straw Sailor Hat',
        size: 'ONE_SIZE',
        colorwayId: 'natural-palm',
        colorwayName: 'Natural Palm + Chart Brim',
        quantity: 1,
        unitPriceUsd: 38,
      },
      {
        itemSlug: 'soft-duffel-dry-bag',
        itemName: '"Soft Duffel Only" 40L Roll-Top Dry Bag',
        size: 'ONE_SIZE',
        colorwayId: 'sailcloth-navy',
        colorwayName: 'Sailcloth & Pelagic Navy',
        quantity: 1,
        unitPriceUsd: 48,
      },
      {
        itemSlug: 'milestone-burgee-patch-pack',
        itemName: '"12-Milestone" Embroidered Patch Pack (Set of 6)',
        size: 'ONE_SIZE',
        colorwayId: 'voyage-set-6',
        colorwayName: 'Full 6-Patch Voyage Set',
        quantity: 1,
        unitPriceUsd: 24,
      },
    ],
    totalItems: 5,
    estimatedTotalUsd: 178,
    createdAt: '2026-12-21T02:40:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-res-liam-felicity',
    reservationCode: 'SLM-B01-0003',
    displayName: 'Liam & Felicity (Miami Crew)',
    handoffMethod: 'milestone_port',
    handoffPortSlug: 'exuma-cays',
    crewNote: 'Bringing these straight onto the Brickell & Exumas leg—live your best life now!',
    items: [
      {
        itemSlug: 'live-best-life-pocket-tee',
        itemName: '"Live Your Best Life Now" Voyage Chart Tee',
        size: 'M',
        colorwayId: 'sailcloth-cream',
        colorwayName: 'Sailcloth Cream',
        quantity: 2,
        unitPriceUsd: 32,
      },
      {
        itemSlug: 'gin-pennant-tumbler',
        itemName: '"Hoist the Gin Pennant" Insulated Tumbler',
        size: 'ONE_SIZE',
        colorwayId: 'pelagic-navy',
        colorwayName: 'Matte Pelagic Navy',
        quantity: 2,
        unitPriceUsd: 26,
      },
    ],
    totalItems: 4,
    estimatedTotalUsd: 116,
    createdAt: '2026-12-22T15:10:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-res-zihua-crew',
    reservationCode: 'SLM-B01-0004',
    displayName: 'Maya & Carlos (Baja Leg)',
    handoffMethod: 'milestone_port',
    handoffPortSlug: 'zihuatanejo',
    crewNote: 'Two Baja Sol straw hats + sun hoodies ready for Playa La Ropa!',
    items: [
      {
        itemSlug: 'baja-sol-straw-hat',
        itemName: '"Baja Sol" Mexican Straw Sailor Hat',
        size: 'ONE_SIZE',
        colorwayId: 'natural-palm',
        colorwayName: 'Natural Palm + Chart Brim',
        quantity: 2,
        unitPriceUsd: 38,
      },
      {
        itemSlug: 'zero-to-9350-sun-hoodie',
        itemName: '"0.0 -> 9,350 NM" UPF 50+ Passage Sun Hoodie',
        size: 'M',
        colorwayId: 'bathymetric-seafoam',
        colorwayName: 'Bathymetric Seafoam',
        quantity: 1,
        unitPriceUsd: 54,
      },
      {
        itemSlug: 'dont-feed-neptune-keychain',
        itemName: '"Don\'t Feed Neptune" Floating Brass Keychain',
        size: 'ONE_SIZE',
        colorwayId: 'coral-cork-brass',
        colorwayName: 'Signal Coral & Brass',
        quantity: 1,
        unitPriceUsd: 16,
      },
    ],
    totalItems: 4,
    estimatedTotalUsd: 146,
    createdAt: '2026-12-23T09:20:00.000Z',
    isSeeded: true,
  },
];

export function getStoreProductBySlug(slug: string): StoreProduct | undefined {
  return STORE_PRODUCTS.find((product) => product.slug === slug);
}

export function getProductColorway(product: StoreProduct, colorwayId: string) {
  return product.colorways.find((c) => c.id === colorwayId) ?? product.colorways[0];
}

export function formatSizeLabel(size: StoreSize): string {
  return size === 'ONE_SIZE' ? 'One Size' : size;
}

export function sanitizePlainText(input: string, maxLength: number): string {
  return input
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function buildSeaBagLineId(
  itemSlug: string,
  size: StoreSize,
  colorwayId: string,
  customTee?: CustomTeeConfig
): string {
  if (!customTee) {
    return `${itemSlug}::${size}::${colorwayId}`;
  }
  const handlePart = sanitizePlainText(customTee.crewHandle, 28).toLowerCase();
  const linePart = sanitizePlainText(customTee.customLine, 36).toLowerCase();
  return `${itemSlug}::${size}::${colorwayId}::custom::${customTee.motifId}::${customTee.milestoneSlug}::${handlePart}::${linePart}`;
}

export function calculateSeaBagTotals(items: SeaBagItem[]): {
  totalItems: number;
  estimatedTotalUsd: number;
} {
  let totalItems = 0;
  let estimatedTotalUsd = 0;

  for (const item of items) {
    const product = getStoreProductBySlug(item.itemSlug);
    if (!product) continue;
    const qty = Math.max(0, Math.min(20, Math.floor(item.quantity)));
    if (qty <= 0) continue;
    totalItems += qty;
    estimatedTotalUsd += product.estimatedPriceUsd * qty;
  }

  return { totalItems, estimatedTotalUsd };
}

/**
 * Safely hydrates Sea Bag items from untrusted JSON (e.g. localStorage).
 * Drops corrupt entries, unknown slugs, invalid sizes/colorways, or invalid quantities.
 */
export function hydrateSeaBag(rawJson: string | null | undefined): SeaBagItem[] {
  if (!rawJson || typeof rawJson !== 'string') {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  const validPortSet = new Set<string>(CANONICAL_PORT_SLUGS);
  const validMotifSet = new Set<string>(CUSTOM_TEE_MOTIFS.map((m) => m.id));
  const merged = new Map<string, SeaBagItem>();

  for (const raw of parsed) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    if (typeof rec.itemSlug !== 'string') continue;

    const product = getStoreProductBySlug(rec.itemSlug);
    if (!product) continue;

    const size = typeof rec.size === 'string' && product.sizes.includes(rec.size as StoreSize)
      ? (rec.size as StoreSize)
      : product.sizes[0];

    const colorwayId =
      typeof rec.colorwayId === 'string' &&
      product.colorways.some((c) => c.id === rec.colorwayId)
        ? rec.colorwayId
        : product.colorways[0].id;

    const rawQty = typeof rec.quantity === 'number' ? Math.floor(rec.quantity) : 1;
    if (!Number.isFinite(rawQty) || rawQty < 1) continue;
    const quantity = Math.min(20, rawQty);

    let customTee: CustomTeeConfig | undefined;
    if (rec.customTee && typeof rec.customTee === 'object') {
      const ct = rec.customTee as Record<string, unknown>;
      const motifId =
        typeof ct.motifId === 'string' && validMotifSet.has(ct.motifId)
          ? (ct.motifId as CustomTeeConfig['motifId'])
          : 'tethered-starlink';
      const milestoneSlug =
        typeof ct.milestoneSlug === 'string' && validPortSet.has(ct.milestoneSlug)
          ? (ct.milestoneSlug as CanonicalPortSlug)
          : 'santa-barbara';
      customTee = {
        colorwayId,
        motifId,
        crewHandle: sanitizePlainText(typeof ct.crewHandle === 'string' ? ct.crewHandle : '', 28),
        milestoneSlug,
        customLine: sanitizePlainText(typeof ct.customLine === 'string' ? ct.customLine : '', 36),
      };
    }

    const lineId = buildSeaBagLineId(product.slug, size, colorwayId, customTee);
    const existing = merged.get(lineId);
    if (existing) {
      existing.quantity = Math.min(20, existing.quantity + quantity);
    } else {
      merged.set(lineId, {
        lineId,
        itemSlug: product.slug,
        size,
        colorwayId,
        quantity,
        ...(customTee ? { customTee } : {}),
      });
    }
  }

  return Array.from(merged.values()).slice(0, 20);
}

export function formatReservationCode(seedNumber?: number): string {
  const randomPart =
    typeof seedNumber === 'number'
      ? String(Math.abs(Math.floor(seedNumber))).padStart(4, '0').slice(-4)
      : String(Math.floor(1000 + Math.random() * 9000));
  return `SLM-B01-${randomPart}`;
}
