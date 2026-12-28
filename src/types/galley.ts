export type DietaryTag =
  | 'vegetarian'
  | 'gluten-free'
  | 'dairy-free'
  | 'pescatarian'
  | 'nut-free';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'night-watch';

export type MealFreshnessPhase =
  | 'fresh-days'
  | 'transition'
  | 'offshore-one-pot';

export type ShoppingAisleCategory =
  | 'fresh-produce'
  | 'dry-staples'
  | 'proteins'
  | 'galley-cleaning'
  | 'hydration';

export type So49LockerId =
  | 'bilge'
  | 'port-settee'
  | 'starboard-settee'
  | 'fridge-freezer'
  | 'galley-dry-locker'
  | 'lazarette';

export type LockerAccessibility =
  | 'daily-underway'
  | 'watch-access'
  | 'deep-reserve'
  | 'cold-chain';

export interface GalleyPlanConfig {
  crewCount: number;
  passageDays: number;
  safetyReserveDays: number;
  dietaryTags: DietaryTag[];
  targetLegIndex?: number | null;
}

export interface GalleyMealItem {
  id: string;
  slot: MealSlot;
  title: string;
  description: string;
  prepStyle: 'zero-cook' | 'one-pot' | 'gimbaled-stove' | 'cold-prep';
  cookMinutes: number;
  keyIngredients: string[];
  dietaryAdaptation?: string;
}

export interface GalleyDayMealPlan {
  dayNumber: number;
  phase: MealFreshnessPhase;
  phaseLabel: string;
  breakfast: GalleyMealItem;
  lunch: GalleyMealItem;
  dinner: GalleyMealItem;
  nightWatchSnack: GalleyMealItem;
  galleyNote: string;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  category: ShoppingAisleCategory;
  quantity: number;
  unit: string;
  lockerId: So49LockerId;
  estimatedWeightKg: number;
  dietaryNotes?: string;
  isReserveItem?: boolean;
}

export interface LockerStowageZone {
  id: So49LockerId;
  label: string;
  vesselLocation: string;
  weightRule: string;
  accessibility: LockerAccessibility;
  accessibilityLabel: string;
  maxRecommendedKg: number;
  estimatedLoadKg: number;
  loadRatio: number;
  isOverloaded: boolean;
  items: ShoppingListItem[];
}

export interface GalleyResupplyHub {
  nodeId: string;
  name: string;
  groceryNote: string;
}

export interface GalleyPackagerResult {
  config: GalleyPlanConfig;
  scopeLabel: string;
  totalProvisionedDays: number;
  displayedMenuDays: number;
  reserveRotationCycleDays: number;
  departureHubNodeId: string;
  departureHubName: string;
  departureGroceryNote: string;
  resupplyHubs: GalleyResupplyHub[];
  dayPlans: GalleyDayMealPlan[];
  shoppingByCategory: Record<ShoppingAisleCategory, ShoppingListItem[]>;
  allShoppingItems: ShoppingListItem[];
  stowageZones: LockerStowageZone[];
  totalEstimatedWeightKg: number;
  propaneCylindersNeeded: number;
  dietarySubstitutionsApplied: string[];
  overloadedLockerIds: So49LockerId[];
}

export interface GalleyDraftSnapshot {
  voyageId: string;
  galleyConfig: GalleyPlanConfig;
  galleyCheckedIds: string[];
  hasCustomGalley: boolean;
}

export const DIETARY_TAGS: readonly DietaryTag[] = [
  'vegetarian',
  'gluten-free',
  'dairy-free',
  'pescatarian',
  'nut-free',
] as const;

export const DIETARY_TAG_META: Readonly<
  Record<DietaryTag, { label: string; shortSummary: string }>
> = {
  vegetarian: {
    label: 'Vegetarian',
    shortSummary: 'Zero meat or seafood; legumes, tofu, tempeh & eggs',
  },
  'gluten-free': {
    label: 'Gluten-Free',
    shortSummary: 'Rice, quinoa, corn tortillas, brown-rice noodles & tamari',
  },
  'dairy-free': {
    label: 'Dairy-Free',
    shortSummary: 'Olive oil, coconut/plant UHT milk, avocado & nutritional yeast',
  },
  pescatarian: {
    label: 'Pescatarian',
    shortSummary: 'Zero land meat; fresh/tinned fish & plant proteins',
  },
  'nut-free': {
    label: 'Nut-Free',
    shortSummary: 'Zero peanuts or tree nuts; pumpkin & sunflower seeds',
  },
};

export const SHOPPING_AISLE_CATEGORIES: readonly ShoppingAisleCategory[] = [
  'fresh-produce',
  'proteins',
  'dry-staples',
  'hydration',
  'galley-cleaning',
] as const;

export const SHOPPING_AISLE_META: Readonly<
  Record<ShoppingAisleCategory, { label: string; shortNote: string }>
> = {
  'fresh-produce': {
    label: 'Fresh Produce & Long-Keepers',
    shortNote: 'Eat greens Days 1–4; root veg, cabbage & citrus Days 5–10+',
  },
  proteins: {
    label: 'Proteins (Chilled, Frozen & Tinned)',
    shortNote: 'Layer vacuum packs bottom-up in 100L top freezer by eat-order',
  },
  'dry-staples': {
    label: 'Dry Staples, Grains & Galley Pantry',
    shortNote: 'Decant bulk grains into gasketed bins; strip all cardboard before boarding',
  },
  hydration: {
    label: 'Hydration, Electrolytes & Watch Drinks',
    shortNote: 'Centerline bilge & aft lazarette emergency jerry reserve',
  },
  'galley-cleaning': {
    label: 'Galley Consumables, LPG & Eco Cleaning',
    shortNote: 'Saltwater-compatible biodegradable soap, heavy trash bags & LPG spares',
  },
};

export const SO49_LOCKER_ORDER: readonly So49LockerId[] = [
  'fridge-freezer',
  'galley-dry-locker',
  'port-settee',
  'starboard-settee',
  'bilge',
  'lazarette',
] as const;

export const MAX_DISPLAYED_MENU_DAYS = 21;
export const DEFAULT_GALLEY_SAFETY_RESERVE_DAYS = 7;
