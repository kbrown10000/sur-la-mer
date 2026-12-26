import type { AnchorageVesselFitMetadata } from '@/types/anchorage-profile';

export const CANONICAL_PORT_SLUGS = [
  'santa-barbara',
  'cabo-san-lucas',
  'zihuatanejo',
  'costa-rica',
  'panama-san-blas',
  'grand-cayman',
  'exuma-cays',
  'bermuda',
  'horta-azores',
  'gibraltar',
  'mallorca',
  'amalfi-italy',
] as const;

export type CanonicalPortSlug = (typeof CANONICAL_PORT_SLUGS)[number];

export interface PortCoordinates {
  lat: number;
  lon: number;
  formatted: string;
}

export interface Anchorage
  extends Pick<
    AnchorageVesselFitMetadata,
    | 'anchorageProfile'
    | 'bottomType'
    | 'controllingDepthMlwFt'
    | 'tidalRangeFt'
    | 'mooringPolicy'
    | 'swingRoom'
    | 'approachDifficulty'
    | 'dinghyLandingType'
    | 'permitOrRestriction'
  > {
  name: string;
  lat: number;
  lon: number;
  formattedCoords: string;
  depthFt: number;
  holding: string;
  vhfChannel: string;
  shelterQuality: string;
  cruiserLore: string;
  vibeBadge: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  experienceSummary?: string;
  thingsToDo?: string[];
  localFoodDrink?: string;
  dinghyTip?: string;
}

export type Leg1Zone =
  | 'channel-islands'
  | 'northern-baja'
  | 'mid-baja'
  | 'mag-bay-cabo';

export type Leg2Zone =
  | 'sea-of-cortez'
  | 'banderas-bay'
  | 'costalegre'
  | 'gold-coast';

export type Leg3Zone =
  | 'oaxaca-mexico'
  | 'guatemala-salvador'
  | 'nicaragua'
  | 'costa-rica';

export type Leg4Zone =
  | 'pacific-panama'
  | 'panama-canal'
  | 'caribbean-panama'
  | 'san-blas';

export type Leg5Zone =
  | 'san-blas-seaflower'
  | 'western-caribbean'
  | 'sister-islands'
  | 'grand-cayman';

export type Leg6Zone =
  | 'florida-keys-stream'
  | 'bimini-nassau'
  | 'northern-exumas'
  | 'central-southern-exumas';

export type Leg7Zone =
  | 'eleuthera-staging'
  | 'abacos-springboard'
  | 'st-georges-east-end'
  | 'great-sound-west-end';

export type Leg8Zone =
  | 'western-azores'
  | 'faial-horta'
  | 'central-triangle'
  | 'eastern-azores';

export type Leg9Zone =
  | 'madeira-archipelago'
  | 'algarve-portugal'
  | 'costa-de-la-luz'
  | 'strait-of-gibraltar';

export type Leg10Zone =
  | 'spanish-med-coast'
  | 'pityusic-islands'
  | 'mallorca-cabrera'
  | 'menorca-balearics';

export type Leg11Zone =
  | 'sardinia-bonifacio'
  | 'pontine-flegrean'
  | 'capri-sorrento'
  | 'amalfi-grand-finale';

export interface LegAnchorageStop {
  id: string;
  order: string;
  milepostNM: number;
  milepostLabel: string;
  zone: string;
  zoneLabel: string;
  country: string;
  name: string;
  shortName: string;
  subtitle: string;
  formattedCoords: string;
  depthFt: number;
  holding: string;
  vhfChannel: string;
  shelterQuality: string;
  vibeBadge: string;
  recommendedStay: string;
  imageUrl: string;
  imageAlt: string;
  imageCredit: string;
  experienceStory: string;
  thingsToDo: string[];
  localFoodDrink: string;
  dinghyAndLanding: string;
  skipperTip: string;
  portSlug?: CanonicalPortSlug;
  isBonusSideTrip?: boolean;
}

export interface CoastalLegGuide {
  id:
    | 'leg-1'
    | 'leg-2'
    | 'leg-3'
    | 'leg-4'
    | 'leg-5'
    | 'leg-6'
    | 'leg-7'
    | 'leg-8'
    | 'leg-9'
    | 'leg-10'
    | 'leg-11';
  legNumber: number;
  shortTabLabel: string;
  routeLabel: string;
  heading: string;
  totalNM: number;
  window: string;
  prevailingWind: string;
  windBadge: string;
  windSubtitle: string;
  currentAssist: string;
  summary: string;
  defaultJoinPort: CanonicalPortSlug;
  ctaLabel: string;
  zoneFilters: { id: string; label: string }[];
  stops: LegAnchorageStop[];
}

export interface LodgingOption {
  name: string;
  distanceToBoat: string;
  description: string;
  priceTier: '$' | '$$' | '$$$' | '$$$$';
  bookingUrl?: string;
}

export interface SeasonalEvent {
  name: string;
  dateRange: string;
  description: string;
  category: string;
  url?: string;
  location?: string;
  insiderTip?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
}

export interface PortAdventure {
  tag: string;
  icon: string;
  title: string;
  desc: string;
  url?: string;
  bestTime?: string;
  proTip?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
}

export interface DestinationPhoto {
  imageUrl: string;
  caption: string;
  locationTag: string;
  credit?: string;
}

export type RestaurantCategory =
  | 'Sunset & Views'
  | 'Local Gem & Street Food'
  | 'Fine Dining & Farm-to-Table'
  | 'Beach Club & Cocktails';

export interface PortRestaurant {
  name: string;
  neighborhood: string;
  cuisine: string;
  category: RestaurantCategory;
  priceTier: '$' | '$$' | '$$$' | '$$$$';
  vibeTag: string;
  mustOrder: string;
  description: string;
  reservationTip: string;
  url: string;
  imageUrl: string;
  imageAlt: string;
  imageCredit?: string;
}

export type InsiderTipCategory =
  | 'Timing'
  | 'Booking'
  | 'Local Secret'
  | 'Getting Around'
  | 'Nightlife'
  | 'Boat-to-Shore';

export interface InsiderTip {
  category: InsiderTipCategory;
  title: string;
  tip: string;
}

export interface IdealDayStep {
  dayLabel: string;
  title: string;
  plan: string;
}

export interface EventEnrichment {
  url: string;
  location: string;
  insiderTip: string;
  imageUrl: string;
  imageAlt: string;
  imageCredit?: string;
}

export interface LodgingEnrichment {
  bookingUrl: string;
  vibeTag: string;
  highlight: string;
  imageUrl: string;
  imageAlt: string;
  imageCredit?: string;
}

export interface AdventureEnrichment {
  url: string;
  bestTime: string;
  proTip: string;
  imageUrl: string;
  imageAlt: string;
  imageCredit?: string;
}

export interface PortLifestyleGuide {
  slug: CanonicalPortSlug;
  heroHeadline: string;
  vibeTagline: string;
  eveningEnergy: string;
  gallery: DestinationPhoto[];
  restaurants: PortRestaurant[];
  extraEvents: SeasonalEvent[];
  eventEnrichments: Record<string, EventEnrichment>;
  lodgingEnrichments: Record<string, LodgingEnrichment>;
  adventureEnrichments: Record<string, AdventureEnrichment>;
  insiderTips: InsiderTip[];
  idealThreeDayFlow: IdealDayStep[];
}

export interface SailorDossier {
  polarTwa: number;
  sailRecommendation: string;
  prevailingWind: string;
  seaState: string;
  currentAssist: string;
  hazards: string[];
  customsClearance: string;
  fuelWaterChandlery: string;
  skipperProTip: string;
}

export interface FamilyVisitorGuide {
  nearestAirport: string;
  flightTimeFromCa: string;
  airportTransfer: string;
  lodging: LodgingOption[];
  adventures: PortAdventure[];
  signatureDrink: string;
  signatureDish: string;
  estDailyBudgetUsd: number;
  bestMeetDays: string;
}

export interface PortPalette {
  primary: string;
  secondary: string;
  accent: string;
  gradient: string;
}

export interface CanonicalPort {
  id: number;
  slug: CanonicalPortSlug;
  orderNumber: string; // e.g. "01"
  shortName: string;
  name: string;
  region: string;
  coordinates: PortCoordinates;
  arrivalWindow: string;
  legNM: number;
  cumNM: number;
  passageDays: number;
  prevailingWind: string;
  seaState: string;
  currentAssist: string;
  waterAirTemp: string;
  hurricaneRiskPct: number;
  peakDangerPct: number;
  funIndex: number;
  recommendedStay: string;
  tagline: string;
  whyRegretMissing: string;
  signatureDrink: string;
  palette: PortPalette;
  anchorages: Anchorage[];
  seasonalEvents: SeasonalEvent[];
  sailorDossier: SailorDossier;
  familyGuide: FamilyVisitorGuide;
}
