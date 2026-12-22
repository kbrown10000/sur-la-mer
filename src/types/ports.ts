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

export interface Anchorage {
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
  id: 'leg-1' | 'leg-2' | 'leg-3' | 'leg-4' | 'leg-5';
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
}

export interface PortAdventure {
  tag: string;
  icon: string;
  title: string;
  desc: string;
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
