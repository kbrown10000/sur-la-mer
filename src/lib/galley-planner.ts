import { getNetworkPortDossier } from '@/data/network/port-dossiers';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { getPilotageDossier } from '@/data/port-pilotage';
import { CANONICAL_PORTS } from '@/data/ports';
import type { CanonicalPortSlug } from '@/types/ports';
import {
  DEFAULT_GALLEY_SAFETY_RESERVE_DAYS,
  DIETARY_TAGS,
  MAX_DISPLAYED_MENU_DAYS,
  SHOPPING_AISLE_CATEGORIES,
  SO49_LOCKER_ORDER,
  type DietaryTag,
  type GalleyDayMealPlan,
  type GalleyMealItem,
  type GalleyPackagerResult,
  type GalleyPlanConfig,
  type GalleyResupplyHub,
  type LockerAccessibility,
  type LockerStowageZone,
  type MealFreshnessPhase,
  type ShoppingAisleCategory,
  type ShoppingListItem,
  type So49LockerId,
} from '@/types/galley';
import type { NavNode, VoyageScenario, VoyageTimelineResult } from '@/types/routing';

// ---------------------------------------------------------------------------
// 1. Prototype-Pollution Defense & Strict Input Sanitizers
// ---------------------------------------------------------------------------

export const FORBIDDEN_GALLEY_PROTO_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'tolocalestring',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

const DIETARY_TAG_SET: ReadonlySet<string> = new Set(DIETARY_TAGS);
const SAFE_CHECKED_ID_REGEX = /^[a-z0-9][a-z0-9_-]{0,79}$/i;
const MAX_CHECKED_IDS = 200;

export function isForbiddenGalleyKey(key: string): boolean {
  return FORBIDDEN_GALLEY_PROTO_KEYS.has(key.toLowerCase());
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function hasOwnForbiddenGalleyProtoKey(value: unknown, depth = 0): boolean {
  if (depth > 6 || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (hasOwnForbiddenGalleyProtoKey(item, depth + 1)) return true;
    }
    return false;
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    if (isForbiddenGalleyKey(key)) return true;
    const nested = (value as Record<string, unknown>)[key];
    if (hasOwnForbiddenGalleyProtoKey(nested, depth + 1)) return true;
  }
  return false;
}

function clampInt(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(raw)));
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

export interface SanitizeGalleyConfigDefaults {
  crewCount?: number;
  passageDays?: number;
  safetyReserveDays?: number;
  maxLegIndex?: number;
}

export const DEFAULT_GALLEY_PLAN_CONFIG: Readonly<GalleyPlanConfig> =
  Object.freeze({
    crewCount: 4,
    passageDays: 14,
    safetyReserveDays: DEFAULT_GALLEY_SAFETY_RESERVE_DAYS,
    dietaryTags: [],
    targetLegIndex: null,
  });

/**
 * Strictly sanitizes untrusted galley config payloads (from sessionStorage,
 * localStorage, or JSON imports). Rejects all 13 prototype-pollution keys
 * case-insensitively and returns a freshly allocated, clamped GalleyPlanConfig.
 */
export function sanitizeGalleyPlanConfig(
  raw: unknown,
  defaults?: SanitizeGalleyConfigDefaults
): GalleyPlanConfig {
  const defaultCrew = clampInt(defaults?.crewCount, 1, 8, 4);
  const defaultPassageDays = clampInt(defaults?.passageDays, 1, 60, 14);
  const defaultReserveDays = clampInt(
    defaults?.safetyReserveDays,
    0,
    14,
    DEFAULT_GALLEY_SAFETY_RESERVE_DAYS
  );
  const maxLegIndex =
    typeof defaults?.maxLegIndex === 'number' &&
    Number.isFinite(defaults.maxLegIndex) &&
    defaults.maxLegIndex >= 0
      ? Math.floor(defaults.maxLegIndex)
      : 50;

  if (!isPlainRecord(raw) || hasOwnForbiddenGalleyProtoKey(raw)) {
    return {
      crewCount: defaultCrew,
      passageDays: defaultPassageDays,
      safetyReserveDays: defaultReserveDays,
      dietaryTags: [],
      targetLegIndex: null,
    };
  }

  const crewCount = clampInt(raw.crewCount, 1, 8, defaultCrew);
  const passageDays = clampInt(raw.passageDays, 1, 60, defaultPassageDays);
  const safetyReserveDays = clampInt(
    raw.safetyReserveDays,
    0,
    14,
    defaultReserveDays
  );

  const selectedTagSet = new Set<DietaryTag>();
  if (Array.isArray(raw.dietaryTags)) {
    for (const candidate of raw.dietaryTags) {
      if (
        typeof candidate === 'string' &&
        !isForbiddenGalleyKey(candidate) &&
        DIETARY_TAG_SET.has(candidate)
      ) {
        selectedTagSet.add(candidate as DietaryTag);
      }
    }
  }
  const dietaryTags: DietaryTag[] = DIETARY_TAGS.filter((tag) =>
    selectedTagSet.has(tag)
  );

  let targetLegIndex: number | null = null;
  if (
    typeof raw.targetLegIndex === 'number' &&
    Number.isInteger(raw.targetLegIndex) &&
    raw.targetLegIndex >= 0 &&
    raw.targetLegIndex <= maxLegIndex
  ) {
    targetLegIndex = raw.targetLegIndex === 0 ? 0 : raw.targetLegIndex;
  }

  return {
    crewCount,
    passageDays,
    safetyReserveDays,
    dietaryTags,
    targetLegIndex,
  };
}

/**
 * Strictly sanitizes persisted checked shopping item IDs.
 * Rejects non-arrays, non-strings, all 13 prototype-pollution keys, invalid IDs,
 * and caps the array deterministically.
 */
export function sanitizeGalleyCheckedIds(raw: unknown): string[] {
  if (!Array.isArray(raw) || hasOwnForbiddenGalleyProtoKey(raw)) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (
      !trimmed ||
      isForbiddenGalleyKey(trimmed) ||
      !SAFE_CHECKED_ID_REGEX.test(trimmed)
    ) {
      continue;
    }
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
      if (out.length >= MAX_CHECKED_IDS) break;
    }
  }
  return out;
}

export function isCustomGalleyDraft(
  config: GalleyPlanConfig,
  checkedIds: readonly string[]
): boolean {
  return (
    config.dietaryTags.length > 0 ||
    config.targetLegIndex !== null ||
    config.safetyReserveDays !== DEFAULT_GALLEY_SAFETY_RESERVE_DAYS ||
    checkedIds.length > 0
  );
}

// ---------------------------------------------------------------------------
// 2. SO 49 Locker Stowage Metadata (Jeanneau Sun Odyssey 49)
// ---------------------------------------------------------------------------

interface LockerZoneMeta {
  id: So49LockerId;
  label: string;
  vesselLocation: string;
  weightRule: string;
  accessibility: LockerAccessibility;
  accessibilityLabel: string;
  maxRecommendedKg: number;
}

const SO49_LOCKER_META: Readonly<Record<So49LockerId, LockerZoneMeta>> = {
  'fridge-freezer': {
    id: 'fridge-freezer',
    label: '140L Front Fridge + 100L Top Freezer',
    vesselLocation: 'Starboard longitudinal sea galley cold-chain unit',
    weightRule:
      'Days 1–4 greens & chilled proteins in 140L front fridge; layer vacuum-sealed frozen packs bottom-up in 100L top freezer in reverse eat-order.',
    accessibility: 'cold-chain',
    accessibilityLabel: 'Cold Chain (12V)',
    maxRecommendedKg: 55,
  },
  'galley-dry-locker': {
    id: 'galley-dry-locker',
    label: 'Starboard Galley Overhead & Pantry Lockers',
    vesselLocation:
      'Starboard sea galley fiddle-railed cabinets & under-counter bins',
    weightRule:
      'Lightweight, high-access items only: coffee/tea, spice rack, salt/vinegar, night-watch grab bin, eco dish soap & galley cloths.',
    accessibility: 'daily-underway',
    accessibilityLabel: 'Daily Underway',
    maxRecommendedKg: 35,
  },
  'port-settee': {
    id: 'port-settee',
    label: 'Port U-Settee Under-Bench Lockers',
    vesselLocation: 'Under port saloon U-shaped dinette cushions',
    weightRule:
      'Bulk dry grains, legumes & oils decanted into gasketed bins to balance starboard galley weight; zero cardboard cartons aboard.',
    accessibility: 'watch-access',
    accessibilityLabel: 'Watch Access',
    maxRecommendedKg: 65,
  },
  'starboard-settee': {
    id: 'starboard-settee',
    label: 'Centerline Bench & Aft Starboard Settee',
    vesselLocation: 'Saloon centerline bench locker & aft starboard bin',
    weightRule:
      'Medium-weight wraps, breakfast staples, dry snacks & watch grab-totes with positive latch locks for heeled tacks.',
    accessibility: 'watch-access',
    accessibilityLabel: 'Watch Access',
    maxRecommendedKg: 45,
  },
  bilge: {
    id: 'bilge',
    label: 'Deep Centerline Bilge Floorboards',
    vesselLocation: 'Saloon centerline sole compartments directly over keel',
    weightRule:
      'Heaviest tins, UHT cartons & reserve drinks lowest amidships for roll stability. Strip paper labels & mark lids with permanent marker.',
    accessibility: 'deep-reserve',
    accessibilityLabel: 'Deep Reserve',
    maxRecommendedKg: 95,
  },
  lazarette: {
    id: 'lazarette',
    label: 'Cockpit Aft Lazarette & Vented LPG Locker',
    vesselLocation: 'Aft cockpit deep lazarettes & dedicated propane locker',
    weightRule:
      'Emergency drinking-water jerry jugs, spare 10 lb LPG propane cylinders, compactor trash bags & bulk cleaning supplies.',
    accessibility: 'deep-reserve',
    accessibilityLabel: 'Exterior / Lazarette',
    maxRecommendedKg: 75,
  },
};

// ---------------------------------------------------------------------------
// 3. Combinatorial Dietary Engine Context
// ---------------------------------------------------------------------------

interface DietaryContext {
  isVegetarian: boolean;
  isGlutenFree: boolean;
  isDairyFree: boolean;
  isPescatarian: boolean;
  isNutFree: boolean;
  allowLandMeat: boolean;
  allowFish: boolean;
  substitutions: string[];
}

function buildDietaryContext(tags: readonly DietaryTag[]): DietaryContext {
  const set = new Set<DietaryTag>(tags);
  const isVegetarian = set.has('vegetarian');
  const isGlutenFree = set.has('gluten-free');
  const isDairyFree = set.has('dairy-free');
  const isPescatarian = set.has('pescatarian');
  const isNutFree = set.has('nut-free');

  const allowLandMeat = !isVegetarian && !isPescatarian;
  const allowFish = !isVegetarian;

  const substitutions: string[] = [];
  if (isVegetarian && isPescatarian) {
    substitutions.push(
      'Vegetarian + Pescatarian combined: applied stricter plant-forward Vegetarian rules (zero meat or seafood; tofu, tempeh, legumes & eggs).'
    );
  } else if (isVegetarian) {
    substitutions.push(
      'Vegetarian: replaced all meat & seafood with firm tofu, tempeh, chickpeas, black beans, red lentils & eggs.'
    );
  } else if (isPescatarian) {
    substitutions.push(
      'Pescatarian: removed all land meats; anchored protein plan on fresh/frozen fish fillets, tinned skipjack, sardines & legumes.'
    );
  }
  if (isGlutenFree) {
    substitutions.push(
      'Gluten-Free: swapped wheat noodles, flour wraps, sourdough & soy sauce to brown-rice fusilli, corn masa wraps, quinoa, rice cakes & tamari.'
    );
  }
  if (isDairyFree) {
    substitutions.push(
      isGlutenFree
        ? 'Dairy-Free (+GF): replaced dairy cheese, yogurt & milk with olive oil, UHT coconut drink, chia cups, avocado drizzle & nutritional yeast.'
        : 'Dairy-Free: replaced dairy cheese, yogurt & milk with olive oil, UHT oat drink, coconut-chia cups, avocado drizzle & nutritional yeast.'
    );
  }
  if (isNutFree) {
    substitutions.push(
      'Nut-Free: removed all peanuts & tree nuts; substituted roasted pumpkin seeds (pepitas), sunflower seed spread & basil-pepita herb oil.'
    );
  }

  return {
    isVegetarian,
    isGlutenFree,
    isDairyFree,
    isPescatarian,
    isNutFree,
    allowLandMeat,
    allowFish,
    substitutions,
  };
}

// Helper tokens that are 100% compliant across all 32 dietary tag combinations
function getDietaryTokens(ctx: DietaryContext) {
  const wrap = ctx.isGlutenFree ? 'warm corn masa wraps' : 'soft whole-grain wraps';
  const wrapTitle = ctx.isGlutenFree ? 'Corn Masa Wrap' : 'Galley Wrap';
  const noodle = ctx.isGlutenFree ? 'brown-rice noodles' : 'soba-style wheat noodles';
  const fusilli = ctx.isGlutenFree ? 'red-lentil fusilli' : 'bronze-die rigatoni';
  const crisp = ctx.isGlutenFree ? 'seeded rice crisps' : 'water biscuits & sourdough';
  const sauce = ctx.isGlutenFree ? 'tamari & lime' : 'soy-ginger glaze';
  const morningGrain = ctx.isGlutenFree
    ? 'Warm Quinoa & Chia Porridge'
    : 'Spiced Rolled-Oat Porridge';
  const morningGrainIng = ctx.isGlutenFree ? 'quinoa & chia' : 'rolled oats';
  const uhtDrink = ctx.isDairyFree
    ? ctx.isGlutenFree
      ? 'UHT coconut drink'
      : 'UHT oat drink'
    : 'UHT whole milk';
  const creamyTop = ctx.isDairyFree
    ? 'avocado-lime drizzle & nutritional yeast'
    : 'crumbled feta & Greek yogurt';
  const meltyTop = ctx.isDairyFree
    ? 'savory nutritional yeast & olive oil'
    : 'aged cheddar & parmesan';
  const yogurtBase = ctx.isDairyFree
    ? 'chilled coconut-chia fruit cup'
    : 'thick Greek yogurt bowl';
  const crunchSeed = ctx.isNutFree
    ? 'toasted pumpkin & sunflower seeds'
    : 'toasted almonds & pumpkin seeds';
  const spread = ctx.isNutFree
    ? 'roasted sunflower-seed spread'
    : 'crunchy peanut-sesame sauce';
  const herbOil = ctx.isNutFree
    ? 'basil-pepita herb oil'
    : 'basil-walnut herb oil';
  const freshProtein = ctx.allowLandMeat
    ? 'marinated herb chicken'
    : ctx.allowFish
      ? 'seared local reef fish'
      : 'lemon-herb seared tofu';
  const freshProteinShort = ctx.allowLandMeat
    ? 'Herb Chicken'
    : ctx.allowFish
      ? 'Seared Reef Fish'
      : 'Citrus-Herb Tofu';
  const frozenProtein = ctx.allowLandMeat
    ? 'vacuum-packed spiced beef strips'
    : ctx.allowFish
      ? 'vacuum-packed wild salmon fillets'
      : 'vacuum-packed smoky tempeh strips';
  const frozenProteinShort = ctx.allowLandMeat
    ? 'Spiced Beef'
    : ctx.allowFish
      ? 'Wild Salmon'
      : 'Smoky Tempeh';
  const tinnedProtein = ctx.allowFish
    ? 'olive-oil tinned skipjack tuna'
    : 'marinated tinned chickpeas';
  const tinnedProteinShort = ctx.allowFish ? 'Skipjack Tuna' : 'Spiced Chickpea';
  const smokyProtein = ctx.allowLandMeat
    ? 'cured Spanish chorizo'
    : ctx.allowFish
      ? 'smoked tinned mackerel'
      : 'smoked paprika black beans';
  const smokyProteinShort = ctx.allowLandMeat
    ? 'Chorizo & Bean'
    : ctx.allowFish
      ? 'Smoked Mackerel'
      : 'Smoky Black Bean';

  return {
    wrap,
    wrapTitle,
    noodle,
    fusilli,
    crisp,
    sauce,
    morningGrain,
    morningGrainIng,
    uhtDrink,
    creamyTop,
    meltyTop,
    yogurtBase,
    crunchSeed,
    spread,
    herbOil,
    freshProtein,
    freshProteinShort,
    frozenProtein,
    frozenProteinShort,
    tinnedProtein,
    tinnedProteinShort,
    smokyProtein,
    smokyProteinShort,
  };
}

// ---------------------------------------------------------------------------
// 4. Phase-Aware Curated Offshore Meal Catalog (Eno 2-Burner Gimbaled Galley)
// ---------------------------------------------------------------------------

function buildPhaseLabel(phase: MealFreshnessPhase): string {
  switch (phase) {
    case 'fresh-days':
      return 'Fresh Days (1–4) · Consume Leafy Produce & Fridge Proteins';
    case 'transition':
      return 'Transition Days (5–7) · Root Veg, Cabbage Slaws & Hearty Skillets';
    case 'offshore-one-pot':
      return 'Offshore One-Pot (Day 8+) · Gimbaled-Safe Pantry & Freezer Rotation';
  }
}

function buildGalleyNote(
  phase: MealFreshnessPhase,
  dayNumber: number,
  ctx: DietaryContext
): string {
  const stoveNote =
    phase === 'fresh-days'
      ? 'Use 140L front fridge first; keep hatches open while running Eno 2-burner gimbaled stove.'
      : phase === 'transition'
        ? 'Inspect onion/cabbage hammocks & move tomorrow’s vacuum pack from 100L top freezer to fridge to thaw.'
        : 'Lock pot fiddles on gimbaled Eno stove before boiling; pre-fill 1L insulated night-watch thermos before sunset.';

  if (ctx.substitutions.length > 0 && dayNumber === 1) {
    return `${stoveNote} Active dietary filters applied across every meal and locker tally.`;
  }
  return stoveNote;
}

function buildAdaptationBadge(ctx: DietaryContext): string | undefined {
  const labels: string[] = [];
  if (ctx.isVegetarian) labels.push('Veg');
  else if (ctx.isPescatarian) labels.push('Pesc');
  if (ctx.isGlutenFree) labels.push('GF');
  if (ctx.isDairyFree) labels.push('DF');
  if (ctx.isNutFree) labels.push('NF');
  return labels.length > 0 ? labels.join(' · ') : undefined;
}

function getFreshPhaseMeals(
  dayIdx: number,
  ctx: DietaryContext
): {
  breakfast: GalleyMealItem;
  lunch: GalleyMealItem;
  dinner: GalleyMealItem;
} {
  const t = getDietaryTokens(ctx);
  const adapt = buildAdaptationBadge(ctx);

  const breakfasts: GalleyMealItem[] = [
    {
      id: 'fresh-b-1',
      slot: 'breakfast',
      title: 'Avocado & Soft-Scramble Galley Skillet',
      description: `Farm eggs scrambled with ripe avocado, cherry tomatoes, and ${t.crisp} on the gimbaled burner.`,
      prepStyle: 'gimbaled-stove',
      cookMinutes: 12,
      keyIngredients: ['eggs', 'avocado', 'cherry tomatoes', t.crisp],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-b-2',
      slot: 'breakfast',
      title: 'Orchard Fruit & Chilled Morning Bowl',
      description: `Fresh berries, sliced mango, ${t.yogurtBase}, and ${t.crunchSeed} with a drizzle of local honey.`,
      prepStyle: 'cold-prep',
      cookMinutes: 5,
      keyIngredients: ['fresh berries', 'mango', t.yogurtBase, t.crunchSeed],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-b-3',
      slot: 'breakfast',
      title: 'Huevos Rancheros Galley Skillet',
      description: `Spiced black beans, fried eggs, salsa fresca, and ${t.wrap} topped with ${t.creamyTop}.`,
      prepStyle: 'gimbaled-stove',
      cookMinutes: 15,
      keyIngredients: ['eggs', 'black beans', 'tomato salsa', t.wrap, t.creamyTop],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-b-4',
      slot: 'breakfast',
      title: `${t.morningGrain} with Fresh Banana`,
      description: `Simmered in ${t.uhtDrink} with cinnamon, sliced bananas, and ${t.crunchSeed}.`,
      prepStyle: 'one-pot',
      cookMinutes: 10,
      keyIngredients: [t.morningGrainIng, t.uhtDrink, 'bananas', t.crunchSeed],
      dietaryAdaptation: adapt,
    },
  ];

  const lunches: GalleyMealItem[] = [
    {
      id: 'fresh-l-1',
      slot: 'lunch',
      title: `Mediterranean ${t.freshProteinShort} Crunch Salad`,
      description: `Baby greens, crisp cucumber, olives, and ${t.freshProtein} finished with lemon-olive vinaigrette and ${t.creamyTop}.`,
      prepStyle: 'cold-prep',
      cookMinutes: 10,
      keyIngredients: ['mixed greens', 'cucumber', 'olives', t.freshProtein, t.creamyTop],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-l-2',
      slot: 'lunch',
      title: `Cockpit ${t.freshProteinShort} ${t.wrapTitle}`,
      description: `Hand-held ${t.wrap} packed with ${t.freshProtein}, crisp lettuce, bell pepper strips, and herb dressing.`,
      prepStyle: 'cold-prep',
      cookMinutes: 8,
      keyIngredients: [t.wrap, t.freshProtein, 'romaine', 'bell peppers'],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-l-3',
      slot: 'lunch',
      title: `Harbor ${t.tinnedProteinShort} & Avocado Bowl`,
      description: `Chilled jasmine rice bowl with ${t.tinnedProtein}, diced avocado, cucumber, and ${t.sauce}.`,
      prepStyle: 'cold-prep',
      cookMinutes: 10,
      keyIngredients: ['jasmine rice', t.tinnedProtein, 'avocado', 'cucumber', t.sauce],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-l-4',
      slot: 'lunch',
      title: `Green Herb & White Bean ${t.wrapTitle}`,
      description: `Lemony cannellini mash with spinach, roasted peppers, and ${t.herbOil} rolled tight for cockpit eating.`,
      prepStyle: 'cold-prep',
      cookMinutes: 8,
      keyIngredients: ['cannellini beans', 'baby spinach', t.herbOil, t.wrap],
      dietaryAdaptation: adapt,
    },
  ];

  const dinners: GalleyMealItem[] = [
    {
      id: 'fresh-d-1',
      slot: 'dinner',
      title: `Departure Night ${t.freshProteinShort} & Herb Rice`,
      description: `Pan-seared ${t.freshProtein} with blistered green beans, garlic rice, and ${t.herbOil}.`,
      prepStyle: 'gimbaled-stove',
      cookMinutes: 25,
      keyIngredients: [t.freshProtein, 'green beans', 'basmati rice', t.herbOil],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-d-2',
      slot: 'dinner',
      title: `Ginger-Lime ${t.frozenProteinShort} & Crisp Greens`,
      description: `Quick skillet sear of ${t.frozenProtein} over steamed rice with bok choy and ${t.sauce}.`,
      prepStyle: 'gimbaled-stove',
      cookMinutes: 22,
      keyIngredients: [t.frozenProtein, 'bok choy', 'jasmine rice', t.sauce],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-d-3',
      slot: 'dinner',
      title: `Coastal ${t.smokyProteinShort} Tomato Skillet`,
      description: `Rich garlic-tomato skillet simmered with ${t.smokyProtein}, zucchini, and ${t.fusilli}, topped with ${t.meltyTop}.`,
      prepStyle: 'one-pot',
      cookMinutes: 25,
      keyIngredients: [t.smokyProtein, 'zucchini', 'crushed tomatoes', t.fusilli, t.meltyTop],
      dietaryAdaptation: adapt,
    },
    {
      id: 'fresh-d-4',
      slot: 'dinner',
      title: `One-Pot Coconut Lemongrass ${t.freshProteinShort}`,
      description: `Fragrant skillet curry using the last fresh peppers and herbs with ${t.freshProtein} over fragrant rice.`,
      prepStyle: 'one-pot',
      cookMinutes: 25,
      keyIngredients: [t.freshProtein, 'bell peppers', 'coconut broth', 'jasmine rice'],
      dietaryAdaptation: adapt,
    },
  ];

  const idx = dayIdx % 4;
  return {
    breakfast: breakfasts[idx],
    lunch: lunches[idx],
    dinner: dinners[idx],
  };
}

function getTransitionPhaseMeals(
  dayIdx: number,
  ctx: DietaryContext
): {
  breakfast: GalleyMealItem;
  lunch: GalleyMealItem;
  dinner: GalleyMealItem;
} {
  const t = getDietaryTokens(ctx);
  const adapt = buildAdaptationBadge(ctx);

  const breakfasts: GalleyMealItem[] = [
    {
      id: 'trans-b-1',
      slot: 'breakfast',
      title: 'Potato, Onion & Herb Galley Frittata',
      description: `Deep-skillet egg frittata packed with diced long-keeper potatoes, sweet onions, and ${t.meltyTop}.`,
      prepStyle: 'gimbaled-stove',
      cookMinutes: 18,
      keyIngredients: ['eggs', 'potatoes', 'onions', t.meltyTop],
      dietaryAdaptation: adapt,
    },
    {
      id: 'trans-b-2',
      slot: 'breakfast',
      title: `${t.morningGrain} with Caramelized Apple`,
      description: `Long-keeper apples sauteed in olive oil & cinnamon folded over warm ${t.morningGrainIng} and ${t.crunchSeed}.`,
      prepStyle: 'one-pot',
      cookMinutes: 14,
      keyIngredients: [t.morningGrainIng, 'apples', 'cinnamon', t.crunchSeed],
      dietaryAdaptation: adapt,
    },
    {
      id: 'trans-b-3',
      slot: 'breakfast',
      title: 'Savory Chickpea-Egg Shakshuka Skillet',
      description: `Spiced crushed tomatoes simmered with cumin, poached eggs, and ${t.crisp} for scooping.`,
      prepStyle: 'one-pot',
      cookMinutes: 16,
      keyIngredients: ['eggs', 'crushed tomatoes', 'cumin', t.crisp],
      dietaryAdaptation: adapt,
    },
  ];

  const lunches: GalleyMealItem[] = [
    {
      id: 'trans-l-1',
      slot: 'lunch',
      title: `Crunchy Cabbage-Carrot Slaw & ${t.tinnedProteinShort}`,
      description: `Shredded green cabbage, grated carrots, lime dressing, and ${t.tinnedProtein} tossed with ${t.crunchSeed}.`,
      prepStyle: 'cold-prep',
      cookMinutes: 10,
      keyIngredients: ['green cabbage', 'carrots', t.tinnedProtein, t.crunchSeed],
      dietaryAdaptation: adapt,
    },
    {
      id: 'trans-l-2',
      slot: 'lunch',
      title: `Skillet Black Bean & ${t.meltyTop.includes('cheddar') ? 'Cheddar' : 'Pickled Onion'} Foldovers`,
      description: `Crisped ${t.wrap} filled with cumin black beans, pickled red onion, and ${t.meltyTop}.`,
      prepStyle: 'gimbaled-stove',
      cookMinutes: 12,
      keyIngredients: [t.wrap, 'black beans', 'red onion', t.meltyTop],
      dietaryAdaptation: adapt,
    },
    {
      id: 'trans-l-3',
      slot: 'lunch',
      title: 'Citrus, Fennel & White Bean Maritime Salad',
      description: `Long-keeping oranges, crunchy cabbage ribbons, cannellini beans, olive oil, and ${t.herbOil}.`,
      prepStyle: 'cold-prep',
      cookMinutes: 8,
      keyIngredients: ['oranges', 'green cabbage', 'cannellini beans', t.herbOil],
      dietaryAdaptation: adapt,
    },
  ];

  const dinners: GalleyMealItem[] = [
    {
      id: 'trans-d-1',
      slot: 'dinner',
      title: `Pressure-Cooker ${t.smokyProteinShort} & Sweet Potato Chili`,
      description: `Single-pot offshore chili with ${t.smokyProtein}, cubed sweet potatoes, kidney beans, and smoky paprika.`,
      prepStyle: 'one-pot',
      cookMinutes: 25,
      keyIngredients: [t.smokyProtein, 'sweet potatoes', 'kidney beans', 'tomatoes'],
      dietaryAdaptation: adapt,
    },
    {
      id: 'trans-d-2',
      slot: 'dinner',
      title: 'Golden Red-Lentil Dal with Cabbage & Lime',
      description: `Warming turmeric-ginger red lentils simmered with carrots, shredded cabbage, and basmati rice.`,
      prepStyle: 'one-pot',
      cookMinutes: 24,
      keyIngredients: ['red lentils', 'carrots', 'green cabbage', 'basmati rice'],
      dietaryAdaptation: adapt,
    },
    {
      id: 'trans-d-3',
      slot: 'dinner',
      title: `Thawed Freezer ${t.frozenProteinShort} & Root Veg Stew`,
      description: `First freezer-layer pull: ${t.frozenProtein} braised in one pot with potatoes, carrots, garlic, and rosemary.`,
      prepStyle: 'one-pot',
      cookMinutes: 28,
      keyIngredients: [t.frozenProtein, 'potatoes', 'carrots', 'garlic'],
      dietaryAdaptation: adapt,
    },
  ];

  const idx = dayIdx % 3;
  return {
    breakfast: breakfasts[idx],
    lunch: lunches[idx],
    dinner: dinners[idx],
  };
}

function getOffshoreOnePotMeals(
  dayIdx: number,
  ctx: DietaryContext
): {
  breakfast: GalleyMealItem;
  lunch: GalleyMealItem;
  dinner: GalleyMealItem;
} {
  const t = getDietaryTokens(ctx);
  const adapt = buildAdaptationBadge(ctx);

  const breakfasts: GalleyMealItem[] = [
    {
      id: 'off-b-1',
      slot: 'breakfast',
      title: `${t.morningGrain} with Dried Apricots & Seeds`,
      description: `One-pot hot breakfast simmered in ${t.uhtDrink} with dried fruit and ${t.crunchSeed} — zero frying needed in swell.`,
      prepStyle: 'one-pot',
      cookMinutes: 10,
      keyIngredients: [t.morningGrainIng, t.uhtDrink, 'dried apricots', t.crunchSeed],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-b-2',
      slot: 'breakfast',
      title: `Galley ${t.wrapTitle} with Spiced Beans & Salsa`,
      description: `Quick heated black beans rolled in ${t.wrap} with shelf-stable salsa and ${t.meltyTop}.`,
      prepStyle: 'gimbaled-stove',
      cookMinutes: 10,
      keyIngredients: ['black beans', t.wrap, 'jarred salsa', t.meltyTop],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-b-3',
      slot: 'breakfast',
      title: 'Warm Cinnamon Rice Bowl & Seed Crunch',
      description: `Comforting offshore rice bowl warmed with ${t.uhtDrink}, raisins, honey, and ${t.crunchSeed}.`,
      prepStyle: 'one-pot',
      cookMinutes: 12,
      keyIngredients: ['jasmine rice', t.uhtDrink, 'raisins', t.crunchSeed],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-b-4',
      slot: 'breakfast',
      title: 'Crisp Galley Plank & Seed Spread Plate',
      description: `Zero-stove swell-day breakfast: ${t.crisp} with ${t.spread}, sliced apples, and hot coffee/tea.`,
      prepStyle: 'zero-cook',
      cookMinutes: 0,
      keyIngredients: [t.crisp, t.spread, 'apples', 'coffee'],
      dietaryAdaptation: adapt,
    },
  ];

  const lunches: GalleyMealItem[] = [
    {
      id: 'off-l-1',
      slot: 'lunch',
      title: `One-Bowl ${t.tinnedProteinShort} & Olive Tapenade`,
      description: `No-cook cockpit lunch: ${t.tinnedProtein}, Kalamata olives, capers, lemon juice, and ${t.crisp}.`,
      prepStyle: 'zero-cook',
      cookMinutes: 0,
      keyIngredients: [t.tinnedProtein, 'olives', 'capers', t.crisp],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-l-2',
      slot: 'lunch',
      title: `Sea-Going ${t.noodle.includes('brown-rice') ? 'Rice' : 'Soba'} Noodle & Seed Salad`,
      description: `Quick-soak ${t.noodle} tossed with ${t.spread}, shredded cabbage, and ${t.sauce}.`,
      prepStyle: 'one-pot',
      cookMinutes: 8,
      keyIngredients: [t.noodle, t.spread, 'green cabbage', t.sauce],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-l-3',
      slot: 'lunch',
      title: `Smoky Chickpea & Roasted Pepper ${t.wrapTitle}`,
      description: `Crushed tinned chickpeas, jarred roasted red peppers, olive oil, and ${t.herbOil} in ${t.wrap}.`,
      prepStyle: 'cold-prep',
      cookMinutes: 6,
      keyIngredients: ['chickpeas', 'roasted peppers', t.herbOil, t.wrap],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-l-4',
      slot: 'lunch',
      title: ctx.isGlutenFree
        ? 'Thermos Certified GF White-Rice Miso-Ginger Broth & Quinoa Cup'
        : 'Thermos Miso-Ginger Broth & Quinoa Cup',
      description: `Swell-friendly mug lunch: hot vegetable-ginger broth ladled over pre-cooked quinoa, nori strips, and ${t.sauce}.`,
      prepStyle: 'one-pot',
      cookMinutes: 8,
      keyIngredients: ['vegetable broth', 'quinoa', 'ginger', t.sauce],
      dietaryAdaptation: adapt,
    },
  ];

  const curryPasteLabel = ctx.isVegetarian
    ? 'plant-based curry paste'
    : 'curry paste';

  const dinners: GalleyMealItem[] = [
    {
      id: 'off-d-1',
      slot: 'dinner',
      title: `Gimbaled One-Pot ${t.tinnedProteinShort} Puttanesca`,
      description: `High-rimmed pot simmer of ${t.fusilli} directly in tomato-olive-caper sauce folded with ${t.tinnedProtein} and ${t.meltyTop}.`,
      prepStyle: 'one-pot',
      cookMinutes: 18,
      keyIngredients: [t.fusilli, 'crushed tomatoes', 'olives', t.tinnedProtein, t.meltyTop],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-d-2',
      slot: 'dinner',
      title: `Tradewind Coconut Chickpea & ${t.frozenProteinShort} Curry`,
      description: `Deep-pot curry with thawed ${t.frozenProtein}, chickpeas, ${curryPasteLabel}, coconut broth, and jasmine rice.`,
      prepStyle: 'one-pot',
      cookMinutes: 22,
      keyIngredients: [t.frozenProtein, 'chickpeas', curryPasteLabel, 'jasmine rice'],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-d-3',
      slot: 'dinner',
      title: 'Hearty Red-Lentil & Herb Bolognese',
      description: `Protein-rich red lentils simmered with garlic, oregano, and crushed tomatoes over ${t.fusilli} with ${t.meltyTop}.`,
      prepStyle: 'one-pot',
      cookMinutes: 22,
      keyIngredients: ['red lentils', 'crushed tomatoes', t.fusilli, t.meltyTop],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-d-4',
      slot: 'dinner',
      title: `One-Pot Tradewind ${t.noodle.includes('brown-rice') ? 'Rice' : 'Soba'} Noodles`,
      description: `Fast boil-and-toss ${t.noodle} with ${t.spread}, ginger, garlic, and ${t.sauce} topped with ${t.crunchSeed}.`,
      prepStyle: 'one-pot',
      cookMinutes: 14,
      keyIngredients: [t.noodle, t.spread, t.sauce, t.crunchSeed],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-d-5',
      slot: 'dinner',
      title: `Offshore ${t.smokyProteinShort} & Saffron-Style Rice Pot`,
      description: `Single-pot paella-style rice cooked with ${t.smokyProtein}, peas, smoked paprika, and vegetable broth.`,
      prepStyle: 'one-pot',
      cookMinutes: 24,
      keyIngredients: [t.smokyProtein, 'basmati rice', 'smoked paprika', 'vegetable broth'],
      dietaryAdaptation: adapt,
    },
    {
      id: 'off-d-6',
      slot: 'dinner',
      title: 'Pressure-Cooker Mushroom & Herb Risotto',
      description: `Velvety one-pot arborio-style rice with dried porcini, garlic, olive oil, and ${t.meltyTop} (no constant stirring required).`,
      prepStyle: 'one-pot',
      cookMinutes: 20,
      keyIngredients: ['arborio rice', 'dried mushrooms', 'vegetable broth', t.meltyTop],
      dietaryAdaptation: adapt,
    },
  ];

  return {
    breakfast: breakfasts[dayIdx % breakfasts.length],
    lunch: lunches[dayIdx % lunches.length],
    dinner: dinners[dayIdx % dinners.length],
  };
}

function getNightWatchSnack(
  dayNumber: number,
  ctx: DietaryContext
): GalleyMealItem {
  const t = getDietaryTokens(ctx);
  const adapt = buildAdaptationBadge(ctx);

  const snacks: GalleyMealItem[] = [
    {
      id: 'nw-1',
      slot: 'night-watch',
      title: ctx.isGlutenFree
        ? 'Thermos Ginger-Tamari Vegetable Broth & Seed Bites'
        : 'Thermos Ginger-Miso Broth & Seed Bites',
      description: `Pre-filled insulated thermos + hand-held date & ${t.crunchSeed} bites — zero stove use on 02:00 watch.`,
      prepStyle: 'zero-cook',
      cookMinutes: 0,
      keyIngredients: ['vegetable-ginger broth', 'dates', t.crunchSeed, 'electrolyte packet'],
      dietaryAdaptation: adapt,
    },
    {
      id: 'nw-2',
      slot: 'night-watch',
      title: `Pre-Rolled Cockpit ${t.wrapTitle} & Ginger Chews`,
      description: `Foil-wrapped ${t.wrap} with ${t.spread} & sliced apple from the companionway grab bin, plus seasickness ginger chews.`,
      prepStyle: 'zero-cook',
      cookMinutes: 0,
      keyIngredients: [t.wrap, t.spread, 'apples', 'ginger chews'],
      dietaryAdaptation: adapt,
    },
    {
      id: 'nw-3',
      slot: 'night-watch',
      title: ctx.isDairyFree
        ? 'Savory Seed Mix, Dairy-Free Dark Chocolate & Electrolytes'
        : 'Savory Seed Mix, Dark Chocolate & Electrolytes',
      description: `One-handed cockpit snack cup of ${t.crunchSeed}, dried mango, ${
        ctx.isDairyFree ? '70% dairy-free dark chocolate' : '70% dark chocolate'
      } squares, and citrus electrolytes.`,
      prepStyle: 'zero-cook',
      cookMinutes: 0,
      keyIngredients: [
        t.crunchSeed,
        'dried mango',
        ctx.isDairyFree ? 'dairy-free dark chocolate' : 'dark chocolate',
        'electrolyte packet',
      ],
      dietaryAdaptation: adapt,
    },
    {
      id: 'nw-4',
      slot: 'night-watch',
      title: 'Thermos Lentil Soup Mug & Crisp Planks',
      description: `Pre-warmed soup thermos staged at dusk with ${t.crisp} and crystallized ginger for chilly helm shifts.`,
      prepStyle: 'zero-cook',
      cookMinutes: 0,
      keyIngredients: ['thermos soup', t.crisp, 'crystallized ginger', 'herbal tea'],
      dietaryAdaptation: adapt,
    },
  ];

  return snacks[(dayNumber - 1) % snacks.length];
}

// ---------------------------------------------------------------------------
// 5. Scaled Hub Shopping List & 6-Zone SO 49 Locker Assignment
// ---------------------------------------------------------------------------

interface ShoppingBlueprintItem {
  id: string;
  name: string;
  category: ShoppingAisleCategory;
  unit: string;
  lockerId: So49LockerId;
  /** Quantity per crew-day (or per capped fresh-window crew-day) */
  qtyPerCrewDay: number;
  /** Weight in kg per single unit */
  kgPerUnit: number;
  /** Optional cap on days for perishable produce (e.g. 4 days for greens) */
  maxDaysWindow?: number;
  /** Minimum integer quantity if item is active */
  minQty?: number;
  dietaryNotes?: string;
  isReserveItem?: boolean;
}

function buildShoppingCatalog(
  ctx: DietaryContext,
  propaneCylindersNeeded: number
): ShoppingBlueprintItem[] {
  const items: ShoppingBlueprintItem[] = [
    // ── FRESH PRODUCE (fridge-freezer + port-settee) ───────────────────────
    {
      id: 'shop-leafy-greens',
      name: 'Baby spinach, mixed greens & romaine (Days 1–4)',
      category: 'fresh-produce',
      unit: 'bags',
      lockerId: 'fridge-freezer',
      qtyPerCrewDay: 0.25,
      kgPerUnit: 0.3,
      maxDaysWindow: 4,
      minQty: 1,
    },
    {
      id: 'shop-fresh-avocados-tomatoes',
      name: 'Avocados, cherry tomatoes, bell peppers & cucumbers',
      category: 'fresh-produce',
      unit: 'kg',
      lockerId: 'fridge-freezer',
      qtyPerCrewDay: 0.28,
      kgPerUnit: 1.0,
      maxDaysWindow: 4,
      minQty: 1,
    },
    {
      id: 'shop-fresh-berries-bananas',
      name: 'Fresh berries, bananas & mangoes (Days 1–4)',
      category: 'fresh-produce',
      unit: 'kg',
      lockerId: 'fridge-freezer',
      qtyPerCrewDay: 0.22,
      kgPerUnit: 1.0,
      maxDaysWindow: 4,
      minQty: 1,
    },
    {
      id: 'shop-long-keeper-veg',
      name: 'Green cabbage, carrots, potatoes, sweet potatoes & onions',
      category: 'fresh-produce',
      unit: 'kg',
      lockerId: 'port-settee',
      qtyPerCrewDay: 0.24,
      kgPerUnit: 1.0,
      minQty: 2,
    },
    {
      id: 'shop-citrus-apples',
      name: 'Long-keeper apples, oranges, limes & fresh ginger root',
      category: 'fresh-produce',
      unit: 'kg',
      lockerId: 'galley-dry-locker',
      qtyPerCrewDay: 0.16,
      kgPerUnit: 1.0,
      minQty: 1,
    },

    // ── PROTEINS (fridge-freezer + bilge + starboard-settee) ───────────────
    {
      id: 'shop-eggs',
      name: 'Unwashed farm eggs (rotate cartons every 3 days)',
      category: 'proteins',
      unit: 'dozens',
      lockerId: 'fridge-freezer',
      qtyPerCrewDay: 0.12,
      kgPerUnit: 0.72,
      maxDaysWindow: 12,
      minQty: 1,
    },
  ];

  // Primary chilled/frozen protein block (strictly dietary-compliant)
  if (ctx.allowLandMeat) {
    items.push(
      {
        id: 'shop-protein-fresh-meat',
        name: 'Vacuum-sealed herb chicken & lean beef packs (100L freezer)',
        category: 'proteins',
        unit: 'kg',
        lockerId: 'fridge-freezer',
        qtyPerCrewDay: 0.16,
        kgPerUnit: 1.0,
        minQty: 1,
      },
      {
        id: 'shop-protein-cured-chorizo',
        name: 'Cured Spanish chorizo & dry-cured trail links',
        category: 'proteins',
        unit: 'packs',
        lockerId: 'fridge-freezer',
        qtyPerCrewDay: 0.08,
        kgPerUnit: 0.35,
        minQty: 1,
      }
    );
  } else if (ctx.allowFish) {
    items.push({
      id: 'shop-protein-frozen-fish',
      name: 'Vacuum-sealed wild salmon & reef fish fillets (100L freezer)',
      category: 'proteins',
      unit: 'kg',
      lockerId: 'fridge-freezer',
      qtyPerCrewDay: 0.18,
      kgPerUnit: 1.0,
      minQty: 1,
      dietaryNotes: 'Pescatarian protein swap',
    });
  } else {
    items.push({
      id: 'shop-protein-tofu-tempeh',
      name: 'Vacuum-packed extra-firm tofu & smoky tempeh (fridge/freezer)',
      category: 'proteins',
      unit: 'packs',
      lockerId: 'fridge-freezer',
      qtyPerCrewDay: 0.32,
      kgPerUnit: 0.4,
      minQty: 2,
      dietaryNotes: 'Vegetarian plant protein',
    });
  }

  // Shelf-stable tinned protein (bilge)
  if (ctx.allowFish) {
    items.push({
      id: 'shop-tinned-fish',
      name: 'Tinned skipjack tuna & smoked mackerel in olive oil',
      category: 'proteins',
      unit: 'tins',
      lockerId: 'bilge',
      qtyPerCrewDay: 0.32,
      kgPerUnit: 0.2,
      minQty: 4,
      isReserveItem: true,
    });
  } else {
    items.push({
      id: 'shop-tinned-chickpeas',
      name: 'Tinned organic chickpeas & marinated white beans',
      category: 'proteins',
      unit: 'tins',
      lockerId: 'bilge',
      qtyPerCrewDay: 0.35,
      kgPerUnit: 0.42,
      minQty: 4,
      dietaryNotes: 'Vegetarian tinned protein',
      isReserveItem: true,
    });
  }

  // Legumes (universal offshore staple)
  items.push({
    id: 'shop-legumes-lentils',
    name: 'Red lentils, black beans & kidney beans (tinned & dry)',
    category: 'proteins',
    unit: 'kg',
    lockerId: 'bilge',
    qtyPerCrewDay: 0.11,
    kgPerUnit: 1.0,
    minQty: 1,
    isReserveItem: true,
  });

  // Dairy OR Dairy-Free equivalents
  if (ctx.isDairyFree) {
    items.push(
      {
        id: 'shop-uht-plant-drink',
        name: ctx.isGlutenFree
          ? 'UHT unsweetened coconut drink cartons (1L)'
          : 'UHT barista oat drink cartons (1L)',
        category: 'hydration',
        unit: 'cartons',
        lockerId: 'bilge',
        qtyPerCrewDay: 0.14,
        kgPerUnit: 1.05,
        minQty: 2,
        dietaryNotes: ctx.isGlutenFree
          ? 'Dairy-Free + Gluten-Free UHT swap'
          : 'Dairy-Free UHT swap',
      },
      {
        id: 'shop-df-savory-toppers',
        name: 'Nutritional yeast, coconut-chia cups & avocado-lime packs',
        category: 'dry-staples',
        unit: 'packs',
        lockerId: 'galley-dry-locker',
        qtyPerCrewDay: 0.12,
        kgPerUnit: 0.25,
        minQty: 2,
        dietaryNotes: 'Dairy-Free flavor swap',
      }
    );
  } else {
    items.push(
      {
        id: 'shop-hard-cheeses-yogurt',
        name: 'Waxed aged cheddar, feta block, parmesan & Greek yogurt',
        category: 'proteins',
        unit: 'kg',
        lockerId: 'fridge-freezer',
        qtyPerCrewDay: 0.08,
        kgPerUnit: 1.0,
        minQty: 1,
      },
      {
        id: 'shop-uht-dairy-milk',
        name: 'UHT whole milk cartons (1L)',
        category: 'hydration',
        unit: 'cartons',
        lockerId: 'bilge',
        qtyPerCrewDay: 0.14,
        kgPerUnit: 1.05,
        minQty: 2,
      }
    );
  }

  // ── DRY STAPLES & GRAINS (port-settee + starboard-settee + galley-dry-locker) ──
  items.push(
    {
      id: 'shop-rice-grains',
      name: ctx.isGlutenFree
        ? 'Basmati rice, jasmine rice, quinoa & chia seeds (gasketed bins)'
        : 'Basmati rice, jasmine rice & arborio rice (gasketed bins)',
      category: 'dry-staples',
      unit: 'kg',
      lockerId: 'port-settee',
      qtyPerCrewDay: 0.15,
      kgPerUnit: 1.0,
      minQty: 2,
      dietaryNotes: ctx.isGlutenFree ? 'Gluten-Free grain core' : undefined,
      isReserveItem: true,
    },
    {
      id: 'shop-noodles-fusilli',
      name: ctx.isGlutenFree
        ? 'Red-lentil fusilli & brown-rice noodles'
        : 'Bronze-die rigatoni & soba-style wheat noodles',
      category: 'dry-staples',
      unit: 'packs',
      lockerId: 'port-settee',
      qtyPerCrewDay: 0.16,
      kgPerUnit: 0.45,
      minQty: 2,
      dietaryNotes: ctx.isGlutenFree ? 'Gluten-Free noodle swap' : undefined,
      isReserveItem: true,
    },
    {
      id: 'shop-wraps-crisps',
      name: ctx.isGlutenFree
        ? 'Corn masa wraps & seeded rice crisps'
        : 'Whole-grain wraps, sourdough & water biscuits',
      category: 'dry-staples',
      unit: 'packs',
      lockerId: 'starboard-settee',
      qtyPerCrewDay: 0.2,
      kgPerUnit: 0.35,
      minQty: 2,
      dietaryNotes: ctx.isGlutenFree ? 'Gluten-Free wrap swap' : undefined,
    },
    {
      id: 'shop-breakfast-cereal',
      name: ctx.isGlutenFree
        ? 'Organic quinoa flakes & chia breakfast packs'
        : ctx.isNutFree
          ? 'Rolled oats & spiced seed-muesli dry packs'
          : 'Rolled oats & spiced muesli dry packs',
      category: 'dry-staples',
      unit: 'kg',
      lockerId: 'starboard-settee',
      qtyPerCrewDay: 0.08,
      kgPerUnit: 1.0,
      minQty: 1,
      dietaryNotes: ctx.isGlutenFree
        ? 'Gluten-Free breakfast swap'
        : ctx.isNutFree
          ? 'Nut-Free seed-muesli swap'
          : undefined,
    },
    {
      id: 'shop-tinned-tomatoes-broth',
      name: 'Crushed tomatoes, coconut broth, vegetable broth & olives',
      category: 'dry-staples',
      unit: 'tins',
      lockerId: 'bilge',
      qtyPerCrewDay: 0.3,
      kgPerUnit: 0.45,
      minQty: 4,
      isReserveItem: true,
    },
    {
      id: 'shop-oils-condiments',
      name: ctx.isGlutenFree
        ? `Extra-virgin olive oil, tamari (GF), ${
            ctx.isVegetarian ? 'plant-based curry paste' : 'curry paste'
          }, vinegar & spice kit`
        : `Extra-virgin olive oil, soy sauce, ${
            ctx.isVegetarian ? 'plant-based curry paste' : 'curry paste'
          }, vinegar & spice kit`,
      category: 'dry-staples',
      unit: 'bottles',
      lockerId: 'port-settee',
      qtyPerCrewDay: 0.06,
      kgPerUnit: 0.65,
      minQty: 2,
      dietaryNotes:
        [
          ctx.isGlutenFree ? 'Tamari Gluten-Free swap' : null,
          ctx.isVegetarian ? 'Plant-based curry paste' : null,
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
    },
    {
      id: 'shop-watch-snacks',
      name: ctx.isNutFree
        ? 'Roasted pumpkin/sunflower seeds, sunflower-seed spread, dates & ginger chews'
        : 'Toasted almonds, pumpkin seeds, peanut-sesame spread, dates & ginger chews',
      category: 'dry-staples',
      unit: 'packs',
      lockerId: 'starboard-settee',
      qtyPerCrewDay: 0.22,
      kgPerUnit: 0.32,
      minQty: 3,
      dietaryNotes: ctx.isNutFree ? 'Nut-Free seed swap' : undefined,
    },

    // ── HYDRATION (galley-dry-locker + bilge + lazarette) ──────────────────
    {
      id: 'shop-coffee-tea-electrolytes',
      name: ctx.isDairyFree
        ? 'Ground coffee, herbal watch tea, dairy-free dark chocolate & electrolyte sachets'
        : 'Ground coffee, herbal watch tea, dark chocolate & electrolyte sachets',
      category: 'hydration',
      unit: 'packs',
      lockerId: 'galley-dry-locker',
      qtyPerCrewDay: 0.14,
      kgPerUnit: 0.28,
      minQty: 2,
      dietaryNotes: ctx.isDairyFree ? 'Dairy-Free dark chocolate' : undefined,
    },
    {
      id: 'shop-emergency-water-jugs',
      name: 'Sealed 5L emergency drinking water reserve jugs (ditch/tank backup)',
      category: 'hydration',
      unit: 'jugs',
      lockerId: 'lazarette',
      qtyPerCrewDay: 0.09,
      kgPerUnit: 5.0,
      minQty: 2,
      isReserveItem: true,
    },

    // ── GALLEY CLEANING & LPG (galley-dry-locker + lazarette) ──────────────
    {
      id: 'shop-eco-dish-galley-kit',
      name: 'Saltwater-safe eco dish soap, sanitizing spray, cloths & paper rolls',
      category: 'galley-cleaning',
      unit: 'kits',
      lockerId: 'galley-dry-locker',
      qtyPerCrewDay: 0.05,
      kgPerUnit: 0.65,
      minQty: 1,
    },
    {
      id: 'shop-trash-bags-ziplocs',
      name: 'Heavy-duty compactor trash bags, silicone stash bags & foil rolls',
      category: 'galley-cleaning',
      unit: 'boxes',
      lockerId: 'lazarette',
      qtyPerCrewDay: 0.05,
      kgPerUnit: 0.75,
      minQty: 1,
    },
    {
      id: 'shop-lpg-propane',
      name: 'Filled 10 lb (4.5 kg) marine aluminum LPG propane cylinders (Eno stove)',
      category: 'galley-cleaning',
      unit: 'cylinders',
      lockerId: 'lazarette',
      // Handled with exact propaneCylindersNeeded override below
      qtyPerCrewDay: 0,
      kgPerUnit: 4.5,
      minQty: propaneCylindersNeeded,
      isReserveItem: true,
    }
  );

  return items;
}

// ---------------------------------------------------------------------------
// 6. Port Grocery Guidance Resolver (38 Network Dossiers + 12 Flagship Ports)
// ---------------------------------------------------------------------------

const EMOJI_STRIP_RE =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D]/gu;

function cleanText(raw: string): string {
  return raw.replace(EMOJI_STRIP_RE, '').replace(/\s{2,}/g, ' ').trim();
}

export function resolvePortGroceryNote(
  nodeId: string,
  nodeMap: ReadonlyMap<string, NavNode> = NAV_NODE_MAP
): { name: string; groceryNote: string } {
  const node = nodeMap.get(nodeId);
  const name = node?.shortName ?? node?.name ?? nodeId;

  const networkDossier = getNetworkPortDossier(nodeId);
  if (networkDossier?.provisioningAndShoreside?.groceries) {
    return {
      name,
      groceryNote: cleanText(networkDossier.provisioningAndShoreside.groceries),
    };
  }

  if (node?.portSlug) {
    const flagshipPort = CANONICAL_PORTS.find((p) => p.slug === node.portSlug);
    const pilotage = flagshipPort
      ? getPilotageDossier(flagshipPort.slug as CanonicalPortSlug)
      : undefined;
    if (pilotage?.portServices?.chandleryAndProvisioning) {
      return {
        name,
        groceryNote: cleanText(pilotage.portServices.chandleryAndProvisioning),
      };
    }
  }

  return {
    name,
    groceryNote:
      'Provision bulk dry staples, fresh produce, and LPG refills at primary marina supermarkets before departure.',
  };
}

// ---------------------------------------------------------------------------
// 7. Primary Deterministic Builder: buildGalleyPackagerResult
// ---------------------------------------------------------------------------

export interface BuildGalleyPackagerOptions {
  scenario?: VoyageScenario | null;
  timeline?: VoyageTimelineResult | null;
  config?: Partial<GalleyPlanConfig> | null;
  nodeMap?: ReadonlyMap<string, NavNode>;
}

/**
 * Pure, deterministic Passage Galley Packager engine for S/V Sur La Mer.
 * Computes day-by-day freshness-phased offshore meal plans, combinatorial
 * dietary-compliant hub shopping lists, and 6-zone SO 49 locker stowage maps.
 */
export function buildGalleyPackagerResult(
  options: BuildGalleyPackagerOptions
): GalleyPackagerResult {
  const scenario = options.scenario ?? null;
  const timeline = options.timeline ?? null;
  const nodeMap = options.nodeMap ?? NAV_NODE_MAP;

  const legs = timeline?.legs ?? [];
  const maxLegIndex = legs.length > 0 ? legs.length - 1 : 0;

  // Identify longest leg for default Critical Autonomy sizing
  const longestLeg =
    legs.length > 0
      ? [...legs].sort((a, b) => {
          if (b.distanceNM !== a.distanceNM) return b.distanceNM - a.distanceNM;
          return b.underwayDays - a.underwayDays;
        })[0]
      : null;

  const longestLegDays = longestLeg
    ? Math.max(1, Math.ceil(longestLeg.underwayDays))
    : 14;

  const safeRawConfig =
    isPlainRecord(options.config) && !hasOwnForbiddenGalleyProtoKey(options.config)
      ? (options.config as Partial<GalleyPlanConfig>)
      : null;

  // First sanitize targetLegIndex so we can resolve leg-specific passageDays default
  const prelimConfig = sanitizeGalleyPlanConfig(safeRawConfig, {
    crewCount: 4,
    passageDays: longestLegDays,
    safetyReserveDays: DEFAULT_GALLEY_SAFETY_RESERVE_DAYS,
    maxLegIndex,
  });

  const selectedLeg =
    prelimConfig.targetLegIndex !== null &&
    prelimConfig.targetLegIndex !== undefined &&
    prelimConfig.targetLegIndex >= 0 &&
    prelimConfig.targetLegIndex < legs.length
      ? legs[prelimConfig.targetLegIndex]
      : null;

  // Determine passageDays: explicit caller override wins when no leg switch,
  // or leg underway days when a specific leg is targeted without explicit override
  const derivedPassageDays =
    typeof safeRawConfig?.passageDays === 'number' &&
    Number.isFinite(safeRawConfig.passageDays)
      ? Math.max(1, Math.min(60, Math.round(safeRawConfig.passageDays)))
      : selectedLeg
        ? Math.max(1, Math.ceil(selectedLeg.underwayDays))
        : longestLegDays;

  const config: GalleyPlanConfig = {
    crewCount: prelimConfig.crewCount,
    passageDays: derivedPassageDays,
    safetyReserveDays: prelimConfig.safetyReserveDays,
    dietaryTags: [...prelimConfig.dietaryTags],
    targetLegIndex: selectedLeg ? prelimConfig.targetLegIndex ?? null : null,
  };

  const totalProvisionedDays = Math.max(
    1,
    config.passageDays + config.safetyReserveDays
  );
  const displayedMenuDays = Math.min(
    MAX_DISPLAYED_MENU_DAYS,
    totalProvisionedDays
  );
  const reserveRotationCycleDays = Math.max(
    0,
    totalProvisionedDays - displayedMenuDays
  );

  // Scope label & Departure / Resupply Hubs
  const scopeLeg = selectedLeg ?? longestLeg;
  const departureHubNodeId =
    scopeLeg?.fromNodeId ?? scenario?.originNodeId ?? 'santa-barbara';
  const departureHubInfo = resolvePortGroceryNote(departureHubNodeId, nodeMap);

  const scopeLabel = selectedLeg
    ? `Leg ${selectedLeg.legIndex + 1}: ${
        nodeMap.get(selectedLeg.fromNodeId)?.shortName ?? selectedLeg.fromNodeId
      } → ${
        nodeMap.get(selectedLeg.toNodeId)?.shortName ?? selectedLeg.toNodeId
      } (+${config.safetyReserveDays}d reserve)`
    : longestLeg
      ? `Critical Autonomy Leg: ${
          nodeMap.get(longestLeg.fromNodeId)?.shortName ?? longestLeg.fromNodeId
        } → ${
          nodeMap.get(longestLeg.toNodeId)?.shortName ?? longestLeg.toNodeId
        } (+${config.safetyReserveDays}d reserve)`
      : `Passage Autonomy (+${config.safetyReserveDays}d reserve)`;

  // Collect unique resupply hubs along the active route
  const resupplyHubs: GalleyResupplyHub[] = [];
  const seenHubIds = new Set<string>([departureHubNodeId]);
  const candidateStopIds: string[] = [];
  if (selectedLeg) {
    candidateStopIds.push(selectedLeg.toNodeId);
  }
  for (const leg of legs) {
    candidateStopIds.push(leg.fromNodeId, leg.toNodeId);
  }
  if (scenario) {
    candidateStopIds.push(scenario.originNodeId, scenario.destinationNodeId);
  }
  for (const nodeId of candidateStopIds) {
    if (!nodeId || seenHubIds.has(nodeId)) continue;
    seenHubIds.add(nodeId);
    const resolved = resolvePortGroceryNote(nodeId, nodeMap);
    resupplyHubs.push({
      nodeId,
      name: resolved.name,
      groceryNote: resolved.groceryNote,
    });
  }

  // Combinatorial dietary context
  const dietaryCtx = buildDietaryContext(config.dietaryTags);

  // Day-by-day meal plans (up to 21 days displayed; >21d summarized via reserveRotationCycleDays)
  const dayPlans: GalleyDayMealPlan[] = [];
  for (let dayNumber = 1; dayNumber <= displayedMenuDays; dayNumber += 1) {
    let phase: MealFreshnessPhase;
    let meals: {
      breakfast: GalleyMealItem;
      lunch: GalleyMealItem;
      dinner: GalleyMealItem;
    };

    if (dayNumber <= 4) {
      phase = 'fresh-days';
      meals = getFreshPhaseMeals(dayNumber - 1, dietaryCtx);
    } else if (dayNumber <= 7) {
      phase = 'transition';
      meals = getTransitionPhaseMeals(dayNumber - 5, dietaryCtx);
    } else {
      phase = 'offshore-one-pot';
      meals = getOffshoreOnePotMeals(dayNumber - 8, dietaryCtx);
    }

    const nightWatchSnack = getNightWatchSnack(dayNumber, dietaryCtx);

    dayPlans.push({
      dayNumber,
      phase,
      phaseLabel: buildPhaseLabel(phase),
      breakfast: {
        ...meals.breakfast,
        id: `d${dayNumber}-${meals.breakfast.id}`,
        keyIngredients: [...meals.breakfast.keyIngredients],
      },
      lunch: {
        ...meals.lunch,
        id: `d${dayNumber}-${meals.lunch.id}`,
        keyIngredients: [...meals.lunch.keyIngredients],
      },
      dinner: {
        ...meals.dinner,
        id: `d${dayNumber}-${meals.dinner.id}`,
        keyIngredients: [...meals.dinner.keyIngredients],
      },
      nightWatchSnack: {
        ...nightWatchSnack,
        id: `d${dayNumber}-${nightWatchSnack.id}`,
        keyIngredients: [...nightWatchSnack.keyIngredients],
      },
      galleyNote: buildGalleyNote(phase, dayNumber, dietaryCtx),
    });
  }

  // Propane cylinder calculation (10 lb marine LPG cylinders for Eno 2-burner stove/oven)
  const personDays = config.crewCount * totalProvisionedDays;
  const propaneCylindersNeeded = Math.max(2, Math.ceil(personDays / 75) + 1);

  // Build scaled shopping items
  const catalog = buildShoppingCatalog(dietaryCtx, propaneCylindersNeeded);
  const shoppingByCategory: Record<ShoppingAisleCategory, ShoppingListItem[]> = {
    'fresh-produce': [],
    proteins: [],
    'dry-staples': [],
    hydration: [],
    'galley-cleaning': [],
  };
  const allShoppingItems: ShoppingListItem[] = [];

  for (const bp of catalog) {
    let quantity: number;
    if (bp.id === 'shop-lpg-propane') {
      quantity = propaneCylindersNeeded;
    } else {
      const effectiveDays = bp.maxDaysWindow
        ? Math.min(bp.maxDaysWindow, totalProvisionedDays)
        : totalProvisionedDays;
      const rawQty = bp.qtyPerCrewDay * config.crewCount * effectiveDays;
      const minQty = bp.minQty ?? 1;
      quantity =
        bp.unit === 'kg'
          ? Math.max(minQty, roundToTenth(rawQty))
          : Math.max(minQty, Math.ceil(rawQty));
    }

    const estimatedWeightKg = Math.max(
      0.1,
      roundToTenth(quantity * bp.kgPerUnit)
    );

    const item: ShoppingListItem = {
      id: bp.id,
      name: bp.name,
      category: bp.category,
      quantity,
      unit: bp.unit,
      lockerId: bp.lockerId,
      estimatedWeightKg,
      ...(bp.dietaryNotes ? { dietaryNotes: bp.dietaryNotes } : {}),
      ...(bp.isReserveItem ? { isReserveItem: true } : {}),
    };

    shoppingByCategory[bp.category].push(item);
    allShoppingItems.push(item);
  }

  // Build 6-zone SO 49 Locker Stowage Map
  const stowageZones: LockerStowageZone[] = SO49_LOCKER_ORDER.map(
    (lockerId) => {
      const meta = SO49_LOCKER_META[lockerId];
      const zoneItems = allShoppingItems
        .filter((item) => item.lockerId === lockerId)
        .map((item) => ({ ...item }));
      const estimatedLoadKg = roundToTenth(
        zoneItems.reduce((sum, item) => sum + item.estimatedWeightKg, 0)
      );
      const loadRatio =
        meta.maxRecommendedKg > 0
          ? roundToTenth((estimatedLoadKg / meta.maxRecommendedKg) * 100) / 100
          : 0;
      const isOverloaded = estimatedLoadKg > meta.maxRecommendedKg;

      return {
        id: meta.id,
        label: meta.label,
        vesselLocation: meta.vesselLocation,
        weightRule: meta.weightRule,
        accessibility: meta.accessibility,
        accessibilityLabel: meta.accessibilityLabel,
        maxRecommendedKg: meta.maxRecommendedKg,
        estimatedLoadKg,
        loadRatio,
        isOverloaded,
        items: zoneItems,
      };
    }
  );

  const totalEstimatedWeightKg = roundToTenth(
    stowageZones.reduce((sum, z) => sum + z.estimatedLoadKg, 0)
  );
  const overloadedLockerIds = stowageZones
    .filter((z) => z.isOverloaded)
    .map((z) => z.id);

  // Ensure every shopping category bucket has independently cloned items (zero aliasing with allShoppingItems)
  const safeShoppingByCategory: Record<
    ShoppingAisleCategory,
    ShoppingListItem[]
  > = {
    'fresh-produce': shoppingByCategory['fresh-produce'].map((item) => ({ ...item })),
    proteins: shoppingByCategory.proteins.map((item) => ({ ...item })),
    'dry-staples': shoppingByCategory['dry-staples'].map((item) => ({ ...item })),
    hydration: shoppingByCategory.hydration.map((item) => ({ ...item })),
    'galley-cleaning': shoppingByCategory['galley-cleaning'].map((item) => ({ ...item })),
  };

  return {
    config,
    scopeLabel,
    totalProvisionedDays,
    displayedMenuDays,
    reserveRotationCycleDays,
    departureHubNodeId,
    departureHubName: departureHubInfo.name,
    departureGroceryNote: departureHubInfo.groceryNote,
    resupplyHubs,
    dayPlans,
    shoppingByCategory: safeShoppingByCategory,
    allShoppingItems,
    stowageZones,
    totalEstimatedWeightKg,
    propaneCylindersNeeded,
    dietarySubstitutionsApplied: [...dietaryCtx.substitutions],
    overloadedLockerIds,
  };
}

export { SHOPPING_AISLE_CATEGORIES };
