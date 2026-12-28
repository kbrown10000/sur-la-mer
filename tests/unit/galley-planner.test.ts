import { describe, expect, it } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  CURATED_VOYAGE_PRESETS,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  buildGalleyPackagerResult,
  FORBIDDEN_GALLEY_PROTO_KEYS,
  isCustomGalleyDraft,
  isForbiddenGalleyKey,
  sanitizeGalleyCheckedIds,
  sanitizeGalleyPlanConfig,
} from '@/lib/galley-planner';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import {
  buildVoyageOfflineFieldPack,
  parseOfflinePackJson,
  serializeOfflinePackJson,
} from '@/lib/offline-pack';
import {
  buildVoyageDossierData,
  DOSSIER_DRAFT_STORAGE_PREFIX,
  loadVoyageDossierDraft,
  saveVoyageDossierDraft,
} from '@/lib/voyage-dossier';
import {
  DIETARY_TAGS,
  MAX_DISPLAYED_MENU_DAYS,
  SO49_LOCKER_ORDER,
  type DietaryTag,
  type GalleyPackagerResult,
} from '@/types/galley';

const EMOJI_OR_DINGBAT_RE =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

// Strict forbidden-ingredient matchers for combinatorial dietary testing
const FORBIDDEN_BY_TAG: Readonly<Record<DietaryTag, RegExp>> = {
  vegetarian:
    /\b(chicken|beef|pork|bacon|turkey|sausage|chorizo|ham|prosciutto|jerky|tuna|skipjack|salmon|mahi|fish|cod|sardine|mackerel|anchovy|shrimp|prawn|crab|seafood)\b/i,
  pescatarian:
    /\b(chicken|beef|pork|bacon|turkey|sausage|chorizo|ham|prosciutto|jerky)\b/i,
  'gluten-free':
    /\b(wheat|flour|pasta|rigatoni|spaghetti|soba|sourdough|pita|couscous|barley|rye|soy sauce|oats|oat|muesli|water biscuits)\b/i,
  'dairy-free':
    /\b(milk|cheese|feta|cheddar|parmesan|mozzarella|butter|yogurt|cream|creamy|ghee|whey|ricotta)\b/i,
  'nut-free':
    /\b(peanut|peanuts|almond|almonds|walnut|walnuts|cashew|cashews|pecan|pecans|pistachio|hazelnut|macadamia|pine nut|pesto)\b/i,
};

function collectAllMealAndShoppingText(result: GalleyPackagerResult): string {
  const parts: string[] = [];
  for (const day of result.dayPlans) {
    for (const meal of [
      day.breakfast,
      day.lunch,
      day.dinner,
      day.nightWatchSnack,
    ]) {
      parts.push(meal.title, meal.description, ...meal.keyIngredients);
    }
  }
  for (const item of result.allShoppingItems) {
    parts.push(item.name);
    if (item.dietaryNotes) parts.push(item.dietaryNotes);
  }
  return parts.join(' | ');
}

function createMemorySessionStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('Phase 4: Galley Meal Planner, Hub Shopping List & SO 49 Stowage Map', () => {
  it('builds deterministic galley plans across all 9 curated voyage presets with hub grocery notes and zero emojis', () => {
    expect(CURATED_VOYAGE_PRESETS.length).toBe(9);

    for (const preset of CURATED_VOYAGE_PRESETS) {
      const timeline = computeVoyageTimeline(
        preset,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        preset.defaultStartDateIso
      );

      const resultA = buildGalleyPackagerResult({
        scenario: preset,
        timeline,
        config: { crewCount: 4 },
      });
      const resultB = buildGalleyPackagerResult({
        scenario: preset,
        timeline,
        config: { crewCount: 4 },
      });

      expect(resultA).toEqual(resultB);
      expect(resultA.departureHubName.length).toBeGreaterThan(0);
      expect(resultA.departureGroceryNote.length).toBeGreaterThan(15);
      expect(resultA.dayPlans.length).toBeGreaterThan(0);
      expect(resultA.dayPlans.length).toBeLessThanOrEqual(
        MAX_DISPLAYED_MENU_DAYS
      );
      expect(resultA.allShoppingItems.length).toBeGreaterThanOrEqual(15);
      expect(resultA.stowageZones.map((z) => z.id)).toEqual([
        ...SO49_LOCKER_ORDER,
      ]);
      expect(resultA.totalEstimatedWeightKg).toBeGreaterThan(0);
      expect(Number.isFinite(resultA.totalEstimatedWeightKg)).toBe(true);
      expect(resultA.propaneCylindersNeeded).toBeGreaterThanOrEqual(2);

      // Sum of locker estimated loads equals totalEstimatedWeightKg within 0.15 kg
      const lockerWeightSum = resultA.stowageZones.reduce(
        (sum, z) => sum + z.estimatedLoadKg,
        0
      );
      expect(
        Math.abs(lockerWeightSum - resultA.totalEstimatedWeightKg)
      ).toBeLessThanOrEqual(0.15);

      // Zero raw Unicode emojis or dingbats anywhere in output
      const serialized = JSON.stringify(resultA);
      expect(EMOJI_OR_DINGBAT_RE.test(serialized)).toBe(false);
    }
  });

  it('enforces freshness phase boundaries (Fresh 1–4, Transition 5–7, One-Pot 8+), zero-cook night-watch snacks, and >21d rotation cycle summary', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );

    const longResult = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 4, passageDays: 24, safetyReserveDays: 7 },
    });

    expect(longResult.totalProvisionedDays).toBe(31);
    expect(longResult.displayedMenuDays).toBe(21);
    expect(longResult.reserveRotationCycleDays).toBe(10);
    expect(longResult.dayPlans).toHaveLength(21);

    for (const day of longResult.dayPlans) {
      if (day.dayNumber <= 4) {
        expect(day.phase).toBe('fresh-days');
      } else if (day.dayNumber <= 7) {
        expect(day.phase).toBe('transition');
      } else {
        expect(day.phase).toBe('offshore-one-pot');
      }
      expect(day.nightWatchSnack.prepStyle).toBe('zero-cook');
      expect(day.nightWatchSnack.cookMinutes).toBe(0);
      expect(day.galleyNote.length).toBeGreaterThan(10);
    }

    // Short 6-day horizon stops at Transition phase with 0 reserve cycle days
    const shortResult = buildGalleyPackagerResult({
      scenario: VOYAGE_B1_SCENARIO,
      timeline,
      config: { crewCount: 4, passageDays: 4, safetyReserveDays: 2 },
    });
    expect(shortResult.totalProvisionedDays).toBe(6);
    expect(shortResult.displayedMenuDays).toBe(6);
    expect(shortResult.reserveRotationCycleDays).toBe(0);
    expect(shortResult.dayPlans.map((d) => d.phase)).toEqual([
      'fresh-days',
      'fresh-days',
      'fresh-days',
      'fresh-days',
      'transition',
      'transition',
    ]);
  });

  it('scales shopping quantities, total payload weight, and LPG cylinders monotonically with crewCount, passageDays, and targetLegIndex', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );

    const crew2 = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 2, passageDays: 14, safetyReserveDays: 7 },
    });
    const crew4 = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 4, passageDays: 14, safetyReserveDays: 7 },
    });
    const crew8 = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 8, passageDays: 14, safetyReserveDays: 7 },
    });

    expect(crew4.totalEstimatedWeightKg).toBeGreaterThan(
      crew2.totalEstimatedWeightKg * 1.5
    );
    expect(crew8.totalEstimatedWeightKg).toBeGreaterThan(
      crew4.totalEstimatedWeightKg * 1.7
    );
    expect(crew8.propaneCylindersNeeded).toBeGreaterThan(
      crew2.propaneCylindersNeeded
    );

    // Increasing passageDays strictly increases total weight
    const days7 = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 4, passageDays: 5, safetyReserveDays: 2 },
    });
    const days21 = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 4, passageDays: 14, safetyReserveDays: 7 },
    });
    const days35 = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 4, passageDays: 28, safetyReserveDays: 7 },
    });

    expect(days21.totalEstimatedWeightKg).toBeGreaterThan(
      days7.totalEstimatedWeightKg
    );
    expect(days35.totalEstimatedWeightKg).toBeGreaterThan(
      days21.totalEstimatedWeightKg
    );

    // Selecting a specific leg overrides scope label & departure hub
    const leg0Result = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 4, targetLegIndex: 0 },
    });
    expect(leg0Result.config.targetLegIndex).toBe(0);
    expect(leg0Result.scopeLabel).toContain('Leg 1:');
    expect(leg0Result.departureHubNodeId).toBe(timeline.legs[0].fromNodeId);
  });

  it('enforces ZERO conflicting ingredients across ALL 32 subsets (including every single tag and full 5-tag combo) in both meals and shopping items', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );

    const totalSubsets = 1 << DIETARY_TAGS.length; // 32 combinations
    expect(totalSubsets).toBe(32);

    for (let mask = 0; mask < totalSubsets; mask += 1) {
      const activeTags = DIETARY_TAGS.filter((_, bit) => (mask & (1 << bit)) !== 0);
      const result = buildGalleyPackagerResult({
        scenario: VOYAGE_A2_SCENARIO,
        timeline,
        config: {
          crewCount: 4,
          passageDays: 14,
          safetyReserveDays: 7,
          dietaryTags: activeTags,
        },
      });

      expect(result.config.dietaryTags).toEqual(activeTags);
      if (activeTags.length > 0) {
        expect(result.dietarySubstitutionsApplied.length).toBeGreaterThan(0);
      } else {
        expect(result.dietarySubstitutionsApplied).toEqual([]);
      }

      const corpus = collectAllMealAndShoppingText(result);
      for (const tag of activeTags) {
        const forbiddenRe = FORBIDDEN_BY_TAG[tag];
        const match = corpus.match(forbiddenRe);
        expect(
          match,
          `Tag "${tag}" leaked forbidden ingredient "${match?.[0]}" under combo [${activeTags.join(', ')}]`
        ).toBeNull();
      }
    }
  });

  it('assigns every shopping item to one of the 6 SO 49 lockers, sums weights accurately, detects overload, and never aliases shared arrays', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );

    const normal = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 4, passageDays: 10, safetyReserveDays: 7 },
    });

    const lockerIdSet = new Set(SO49_LOCKER_ORDER);
    const totalZoneItems = normal.stowageZones.reduce(
      (sum, z) => sum + z.items.length,
      0
    );
    expect(totalZoneItems).toBe(normal.allShoppingItems.length);
    for (const item of normal.allShoppingItems) {
      expect(lockerIdSet.has(item.lockerId)).toBe(true);
    }

    // Standard 4-crew 17-day passage fits cleanly inside SO 49 locker limits
    expect(normal.overloadedLockerIds).toEqual([]);
    expect(normal.stowageZones.every((z) => !z.isOverloaded)).toBe(true);

    // Extreme expedition payload (8 crew × 59d) triggers genuine overload detection
    const overloaded = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 8, passageDays: 45, safetyReserveDays: 14 },
    });
    expect(overloaded.overloadedLockerIds.length).toBeGreaterThan(0);
    for (const id of overloaded.overloadedLockerIds) {
      const zone = overloaded.stowageZones.find((z) => z.id === id);
      expect(zone?.isOverloaded).toBe(true);
      expect(zone!.estimatedLoadKg).toBeGreaterThan(zone!.maxRecommendedKg);
    }

    // Immutability / non-aliasing check
    const originalFirstTitle = normal.dayPlans[0].dinner.title;
    normal.dayPlans[0].dinner.keyIngredients.push('MUTATED');
    normal.allShoppingItems.pop();
    const fresh = buildGalleyPackagerResult({
      scenario: VOYAGE_A2_SCENARIO,
      timeline,
      config: { crewCount: 4, passageDays: 10, safetyReserveDays: 7 },
    });
    expect(fresh.dayPlans[0].dinner.title).toBe(originalFirstTitle);
    expect(fresh.dayPlans[0].dinner.keyIngredients).not.toContain('MUTATED');
    expect(fresh.allShoppingItems.length).toBe(totalZoneItems);
  });

  it('sanitizes galley configs & checkedIds strictly, clamping bounds and rejecting all 13 prototype-pollution keys case-insensitively', () => {
    expect(FORBIDDEN_GALLEY_PROTO_KEYS.size).toBe(13);

    const protoSamples = [
      '__proto__',
      '__PROTO__',
      'constructor',
      'Constructor',
      'prototype',
      'toString',
      'valueOf',
      'toLocaleString',
      'hasOwnProperty',
      'isPrototypeOf',
      'propertyIsEnumerable',
      '__defineGetter__',
      '__defineSetter__',
      '__lookupGetter__',
      '__lookupSetter__',
    ];

    for (const key of protoSamples) {
      expect(isForbiddenGalleyKey(key)).toBe(true);
      const polluted = JSON.parse(
        `{"${key}": {"evil": true}, "crewCount": 7, "dietaryTags": ["vegetarian"]}`
      );
      const sanitized = sanitizeGalleyPlanConfig(polluted);
      expect(sanitized.crewCount).toBe(4); // Rejected polluted object -> fell back cleanly to defaults
      expect(sanitized.dietaryTags).toEqual([]);
    }

    // Clamping & invalid input handling
    const clamped = sanitizeGalleyPlanConfig(
      {
        crewCount: 99,
        passageDays: -12,
        safetyReserveDays: 42,
        dietaryTags: ['nut-free', 'invalid-tag', 'vegetarian', 'nut-free'],
        targetLegIndex: 999,
      },
      { maxLegIndex: 4 }
    );
    expect(clamped).toEqual({
      crewCount: 8,
      passageDays: 1,
      safetyReserveDays: 14,
      dietaryTags: ['vegetarian', 'nut-free'], // canonical order, deduped
      targetLegIndex: null,
    });

    const nanClamped = sanitizeGalleyPlanConfig({
      crewCount: Number.NaN,
      passageDays: Number.POSITIVE_INFINITY,
      safetyReserveDays: Number.NEGATIVE_INFINITY,
      targetLegIndex: Number.NaN,
    });
    expect(nanClamped.crewCount).toBe(4);
    expect(nanClamped.passageDays).toBe(14);
    expect(nanClamped.safetyReserveDays).toBe(7);
    expect(nanClamped.targetLegIndex).toBeNull();

    // Checked IDs sanitizer
    const sanitizedIds = sanitizeGalleyCheckedIds([
      'shop-rice-grains',
      'shop-rice-grains',
      '__proto__',
      'constructor',
      'TOSTRING',
      'bad id with spaces!',
      '',
      123,
      'shop-eggs',
    ]);
    expect(sanitizedIds).toEqual(['shop-rice-grains', 'shop-eggs']);

    expect(isCustomGalleyDraft(nanClamped, [])).toBe(false);
    expect(isCustomGalleyDraft(clamped, [])).toBe(true);
    expect(isCustomGalleyDraft(nanClamped, ['shop-eggs'])).toBe(true);
  });

  it('compiles Section 09 galleySheet into buildVoyageDossierData and round-trips drafts safely while rejecting prototype pollution', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );

    const dossier = buildVoyageDossierData(
      VOYAGE_A2_SCENARIO,
      timeline,
      SUR_LA_MER_ENVELOPE,
      [],
      undefined,
      {
        budgetOptions: { crewCount: 6 },
        galleyConfig: {
          dietaryTags: ['gluten-free', 'dairy-free'],
          targetLegIndex: 1,
        },
        galleyCheckedIds: ['shop-rice-grains', 'shop-eggs', '__proto__'],
      }
    );

    expect(dossier.galleySheet.config.crewCount).toBe(6);
    expect(dossier.galleySheet.config.dietaryTags).toEqual([
      'gluten-free',
      'dairy-free',
    ]);
    expect(dossier.galleySheet.config.targetLegIndex).toBe(1);
    expect(dossier.galleySheet.checkedIds).toEqual([
      'shop-rice-grains',
      'shop-eggs',
    ]);
    expect(dossier.galleySheet.stowageZones).toHaveLength(6);

    // Round-trip sessionStorage draft
    const mockStorage = createMemorySessionStorage();
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { sessionStorage: mockStorage },
    });

    try {
      const token = saveVoyageDossierDraft({
        scenario: VOYAGE_A2_SCENARIO,
        startDateIso: VOYAGE_A2_SCENARIO.defaultStartDateIso,
        vesselKey: 'sur-la-mer',
        galleyConfig: {
          crewCount: 5,
          dietaryTags: ['pescatarian', 'nut-free'],
          targetLegIndex: 0,
        },
        galleyCheckedIds: ['shop-tinned-fish', 'shop-lpg-propane'],
        createdAtIso: '2027-01-01T00:00:00.000Z',
      });
      expect(token).toBeTruthy();

      const loaded = loadVoyageDossierDraft(token!);
      expect(loaded).not.toBeNull();
      expect(loaded?.galleyConfig?.crewCount).toBe(5);
      expect(loaded?.galleyConfig?.dietaryTags).toEqual([
        'pescatarian',
        'nut-free',
      ]);
      expect(loaded?.galleyConfig?.targetLegIndex).toBe(0);
      expect(loaded?.galleyCheckedIds).toEqual([
        'shop-tinned-fish',
        'shop-lpg-propane',
      ]);

      // Prototype-polluted draft is strictly rejected
      mockStorage.setItem(
        `${DOSSIER_DRAFT_STORAGE_PREFIX}evil-draft`,
        JSON.stringify({
          scenario: VOYAGE_A2_SCENARIO,
          startDateIso: VOYAGE_A2_SCENARIO.defaultStartDateIso,
          createdAtIso: '2027-01-01T00:00:00.000Z',
          galleyConfig: JSON.parse('{"__proto__":{"polluted":true}}'),
        })
      );
      expect(loadVoyageDossierDraft('evil-draft')).toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: prevWindow,
      });
    }
  });

  it('embeds and preserves galleySheet, galleyConfig, and galleyCheckedIds across Offline Field Pack JSON round-trips', () => {
    const pack = buildVoyageOfflineFieldPack({
      scenario: VOYAGE_B1_SCENARIO,
      startDateIso: VOYAGE_B1_SCENARIO.defaultStartDateIso,
      vesselKey: 'sur-la-mer',
      budgetOptions: { crewCount: 5 },
      galleyConfig: {
        crewCount: 5,
        dietaryTags: ['vegetarian', 'nut-free'],
        targetLegIndex: 0,
      },
      galleyCheckedIds: ['shop-tinned-chickpeas', 'shop-rice-grains'],
      savedAtIso: '2027-05-01T12:00:00.000Z',
    });

    expect(pack.galleyConfig?.dietaryTags).toEqual(['vegetarian', 'nut-free']);
    expect(pack.galleyCheckedIds).toEqual([
      'shop-tinned-chickpeas',
      'shop-rice-grains',
    ]);
    expect(pack.dossier.galleySheet.config.crewCount).toBe(5);
    expect(pack.dossier.galleySheet.stowageZones).toHaveLength(6);

    const json = serializeOfflinePackJson(pack);
    const parsed = parseOfflinePackJson(json);
    expect(parsed).not.toBeNull();
    expect(parsed?.galleyConfig?.dietaryTags).toEqual([
      'vegetarian',
      'nut-free',
    ]);
    expect(parsed?.galleyCheckedIds).toEqual([
      'shop-tinned-chickpeas',
      'shop-rice-grains',
    ]);
    expect(parsed?.dossier.galleySheet.dayPlans.length).toBeGreaterThan(0);
    expect(parsed?.dossier.galleySheet.stowageZones).toHaveLength(6);

    // Rejects malformed galleySheet inside JSON pack
    const corrupted = JSON.parse(json) as Record<string, unknown>;
    (corrupted.dossier as Record<string, unknown>).galleySheet = {
      dayPlans: 'not-an-array',
    };
    expect(parseOfflinePackJson(JSON.stringify(corrupted))).toBeNull();
  });
});
