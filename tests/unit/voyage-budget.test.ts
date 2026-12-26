import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SHOAL_CRUISER_ENVELOPE } from '@/components/voyages/VesselCompatibilityRibbon';
import VoyageBudgetPanel from '@/components/voyages/VoyageBudgetPanel';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  CURATED_VOYAGE_PRESETS,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
  VOYAGE_EASTERN_MED_SCENARIO,
  VOYAGE_GREENLAND_SCENARIO,
  VOYAGE_PACIFIC_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  computeIntermediateAnchorNights,
  computeVoyageTimeline,
} from '@/lib/layover-engine';
import { generateMultiLegFloatPlanText } from '@/lib/nautical-gpx';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import {
  DEFAULT_VOYAGE_BUDGET_OPTIONS,
  computeVoyageBudget,
  isDefaultBudgetOptions,
  sanitizeVoyageBudgetOptions,
} from '@/lib/voyage-budget';
import { computeFuelStopLedger } from '@/lib/voyage-customizer';
import {
  buildVoyageDossierData,
  compileVoyageDossier,
  loadVoyageDossierDraft,
  saveVoyageDossierDraft,
  shouldPersistDossierDraft,
} from '@/lib/voyage-dossier';
import type { VoyageBudgetOptions } from '@/types/budget';
import type { VoyageScenario } from '@/types/routing';

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function runBudgetForScenario(
  scenario: VoyageScenario,
  vessel = SUR_LA_MER_ENVELOPE,
  options?: Partial<VoyageBudgetOptions>
) {
  const timeline = computeVoyageTimeline(
    scenario,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP,
    vessel,
    scenario.defaultStartDateIso
  );
  const ledger = computeVoyageRegulatoryLedger(
    scenario,
    NAV_NODE_MAP,
    CORRIDOR_EDGE_MAP,
    vessel
  );
  const fuelLedger = computeFuelStopLedger(
    scenario,
    timeline,
    vessel,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP
  );
  const budget = computeVoyageBudget(
    scenario,
    timeline,
    vessel,
    ledger,
    fuelLedger,
    options,
    NAV_NODE_MAP,
    CORRIDOR_EDGE_MAP
  );
  return { timeline, ledger, fuelLedger, budget };
}

describe('Voyage Budget & Cruising Kitty Engine (Phase 3)', () => {
  it('computes finite positive budgets and satisfies exact arithmetic identity across all 9 curated presets', () => {
    expect(CURATED_VOYAGE_PRESETS.length).toBe(9);
    const emojiPattern =
      /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}]/u;

    for (const preset of CURATED_VOYAGE_PRESETS) {
      const { budget, ledger } = runBudgetForScenario(preset);

      expect(budget.tariffYear).toBe(2026);
      expect(Number.isFinite(budget.totalUpfrontCashUsd)).toBe(true);
      expect(Number.isFinite(budget.totalRefundableDepositsUsd)).toBe(true);
      expect(Number.isFinite(budget.totalRefundProcessingFeesUsd)).toBe(true);
      expect(Number.isFinite(budget.totalNetCostUsd)).toBe(true);
      expect(budget.totalNetCostUsd).toBeGreaterThan(0);
      expect(budget.costPerCrewTotalUsd).toBeGreaterThan(0);
      expect(budget.costPerCrewPerDayUsd).toBeGreaterThan(0);
      expect(budget.costPerNmUsd).toBeGreaterThan(0);
      expect(budget.legBreakdown.length).toBe(preset.corridorRefs.length);

      // Exact global identity
      expect(budget.totalNetCostUsd).toBe(
        round2(
          budget.totalUpfrontCashUsd -
            budget.totalRefundableDepositsUsd +
            budget.totalRefundProcessingFeesUsd
        )
      );

      // Exact tolls parity with VoyageRegulatoryLedger.estimatedUsdSummary
      expect(budget.categoryTotals.tolls.upfrontUsd).toBe(
        ledger.estimatedUsdSummary.upfrontCashUsd
      );
      expect(budget.categoryTotals.tolls.refundableDepositUsd).toBe(
        ledger.estimatedUsdSummary.refundableDepositsUsd
      );
      expect(budget.categoryTotals.tolls.refundProcessingFeeUsd).toBe(
        ledger.estimatedUsdSummary.refundProcessingFeesUsd
      );
      expect(budget.categoryTotals.tolls.netUsd).toBe(
        ledger.estimatedUsdSummary.netCostUsd
      );

      // Zero raw Unicode emojis anywhere in generated copy
      expect(emojiPattern.test(budget.disclaimer)).toBe(false);
      for (const item of budget.lineItems) {
        expect(emojiPattern.test(item.label)).toBe(false);
        expect(emojiPattern.test(item.notes)).toBe(false);
        expect(item.netUsd).toBe(
          round2(
            item.upfrontUsd -
              item.refundableDepositUsd +
              (item.refundProcessingFeeUsd ?? 0)
          )
        );
      }
    }
  });

  it('matches Section 04 Panama Flagship ($4,825 - $1,060 + $25 = $3,790) and Voyage A2 USD-normalized ($4,975 - $1,060 + $25 = $3,940) to the exact dollar', () => {
    const flagship = runBudgetForScenario(FLAGSHIP_VOYAGE_SCENARIO);
    expect(flagship.budget.categoryTotals.tolls).toEqual({
      upfrontUsd: 4825,
      refundableDepositUsd: 1060,
      refundProcessingFeeUsd: 25,
      netUsd: 3790,
    });
    expect(flagship.budget.totalRefundProcessingFeesUsd).toBe(25);
    expect(flagship.budget.totalRefundableDepositsUsd).toBe(1060);
    expect(flagship.budget.totalNetCostUsd).toBe(
      round2(
        flagship.budget.totalUpfrontCashUsd -
          flagship.budget.totalRefundableDepositsUsd +
          flagship.budget.totalRefundProcessingFeesUsd
      )
    );

    const a2 = runBudgetForScenario(VOYAGE_A2_SCENARIO);
    // USD $4,885 + CA$125 * 0.72 ($90) = $4,975 upfront; -$1,060 deposit + $25 processing fee = $3,940 net
    expect(a2.ledger.estimatedUsdSummary.fxRatesUsed.CAD).toBe(0.72);
    expect(a2.budget.categoryTotals.tolls).toEqual({
      upfrontUsd: 4975,
      refundableDepositUsd: 1060,
      refundProcessingFeeUsd: 25,
      netUsd: 3940,
    });
    expect(a2.budget.totalRefundProcessingFeesUsd).toBe(25);
    expect(a2.budget.lineItems.some((i) => i.id === 'permit-us-dtops')).toBe(
      true
    );
  });

  it('prices Erie-Oswego mast crane ($2,200) by default and adds $2,400 overland flatbed spar trucking when toggled', () => {
    const baseB2 = runBudgetForScenario(VOYAGE_B2_SCENARIO, SUR_LA_MER_ENVELOPE, {
      includeMastTrucking: false,
      contingencyPct: 0,
    });
    expect(baseB2.budget.hasMastHandling).toBe(true);
    expect(baseB2.budget.categoryTotals.yard_mast.netUsd).toBe(2200);
    expect(
      baseB2.budget.lineItems.some((i) => i.id.includes('trucking'))
    ).toBe(false);

    const withTrucking = runBudgetForScenario(
      VOYAGE_B2_SCENARIO,
      SUR_LA_MER_ENVELOPE,
      {
        includeMastTrucking: true,
        contingencyPct: 0,
      }
    );
    expect(withTrucking.budget.hasMastHandling).toBe(true);
    expect(withTrucking.budget.categoryTotals.yard_mast.netUsd).toBe(4600);
    expect(
      round2(withTrucking.budget.totalNetCostUsd - baseB2.budget.totalNetCostUsd)
    ).toBe(2400);
  });

  it('separates French Polynesia refundable repatriation bond ($1,800/crew) and zeroes it when EU/VLS-TS waiver is enabled', () => {
    const withBond = runBudgetForScenario(
      VOYAGE_PACIFIC_SCENARIO,
      SUR_LA_MER_ENVELOPE,
      { crewCount: 4, waivePfRepatriationBond: false }
    );
    expect(withBond.budget.hasFrenchPolynesiaBond).toBe(true);
    expect(withBond.budget.totalRefundableDepositsUsd).toBe(7200);
    expect(
      withBond.budget.lineItems.some(
        (i) => i.id === 'bond-pf-repatriation' && i.refundableDepositUsd === 7200
      )
    ).toBe(true);
    expect(
      withBond.budget.lineItems.some(
        (i) => i.id === 'permit-fiji-frcs-biosecurity'
      )
    ).toBe(true);

    const waived = runBudgetForScenario(
      VOYAGE_PACIFIC_SCENARIO,
      SUR_LA_MER_ENVELOPE,
      { crewCount: 4, waivePfRepatriationBond: true }
    );
    expect(waived.budget.hasFrenchPolynesiaBond).toBe(true);
    expect(waived.budget.totalRefundableDepositsUsd).toBe(0);
    // Upfront cash drops by exact $7,200 while net voyage operating cost stays identical
    expect(
      round2(withBond.budget.totalUpfrontCashUsd - waived.budget.totalUpfrontCashUsd)
    ).toBe(7200);
    expect(waived.budget.totalNetCostUsd).toBe(withBond.budget.totalNetCostUsd);
  });

  it('includes Bahamas, Fiji, and Greenland permits on respective routes', () => {
    const flagship = runBudgetForScenario(FLAGSHIP_VOYAGE_SCENARIO);
    expect(
      flagship.budget.lineItems.some((i) => i.id === 'permit-bahamas-click2clear')
    ).toBe(true);

    const pacific = runBudgetForScenario(VOYAGE_PACIFIC_SCENARIO);
    expect(
      pacific.budget.lineItems.some((i) => i.id === 'permit-fiji-frcs-biosecurity')
    ).toBe(true);

    const greenland = runBudgetForScenario(VOYAGE_GREENLAND_SCENARIO);
    expect(
      greenland.budget.lineItems.some((i) => i.id === 'permit-greenland-arctic')
    ).toBe(true);
  });

  it('dynamically deduplicates Greece e-TEPAI by feeId prefix and Croatia eNautika against ledger.feeItems', () => {
    // 1. gibraltar-to-greece-croatia visits corfu-ionian (GR) without greece-etepai* in ledger,
    //    and visits split-croatia (HR) WITH croatia-enautika-vignette in ledger.
    const medPreset = runBudgetForScenario(VOYAGE_EASTERN_MED_SCENARIO);
    expect(
      medPreset.budget.lineItems.filter((i) => i.id.includes('greece-etepai'))
        .length
    ).toBe(1);
    expect(
      medPreset.budget.lineItems.some((i) => i.id === 'permit-greece-etepai')
    ).toBe(true);
    expect(
      medPreset.budget.lineItems.some((i) => i.id === 'permit-croatia-enautika')
    ).toBe(false);
    expect(
      medPreset.budget.lineItems.some(
        (i) => i.id === 'toll-corfu-to-split-croatia-enautika-vignette'
      )
    ).toBe(true);

    // 2. corfu-to-athens bills greece-etepai-monthly in ledger -> catalog permit MUST be skipped
    const corfuAthensScenario: VoyageScenario = {
      id: 'test-corfu-to-athens',
      slug: 'test-corfu-to-athens',
      title: 'Corfu to Athens',
      tagline: 'Greek corridor test',
      isFlagship: false,
      isCuratedPreset: false,
      vesselProfileId: 'jeanneau-so-49',
      originNodeId: 'corfu-ionian',
      destinationNodeId: 'athens-piraeus',
      defaultStartDateIso: '2028-06-10',
      corridorRefs: [
        { edgeId: 'corfu-to-athens', direction: 'forward', anchorNightsAtDest: 3 },
      ],
      layovers: [],
      bounds: { lonMin: 18, lonMax: 25, latMin: 36, latMax: 41 },
    };
    const corfuAthens = runBudgetForScenario(corfuAthensScenario);
    expect(
      corfuAthens.ledger.feeItems.some((f) => f.feeId === 'greece-etepai-monthly')
    ).toBe(true);
    expect(
      corfuAthens.budget.lineItems.some((i) => i.id === 'permit-greece-etepai')
    ).toBe(false);
    expect(
      corfuAthens.budget.lineItems.filter((i) => i.id.includes('greece-etepai'))
        .length
    ).toBe(1);

    // 3. syracuse-to-athens bills greece-etepai-syracuse-athens in ledger -> catalog permit MUST be skipped
    const syracuseAthensScenario: VoyageScenario = {
      id: 'test-syracuse-to-athens',
      slug: 'test-syracuse-to-athens',
      title: 'Syracuse to Athens',
      tagline: 'Corinth & Greece corridor test',
      isFlagship: false,
      isCuratedPreset: false,
      vesselProfileId: 'jeanneau-so-49',
      originNodeId: 'syracuse-sicily',
      destinationNodeId: 'athens-piraeus',
      defaultStartDateIso: '2028-06-15',
      corridorRefs: [
        {
          edgeId: 'syracuse-to-athens',
          direction: 'forward',
          anchorNightsAtDest: 3,
        },
      ],
      layovers: [],
      bounds: { lonMin: 14, lonMax: 25, latMin: 36, latMax: 39 },
    };
    const syracuseAthens = runBudgetForScenario(syracuseAthensScenario);
    expect(
      syracuseAthens.ledger.feeItems.some(
        (f) => f.feeId === 'greece-etepai-syracuse-athens'
      )
    ).toBe(true);
    expect(
      syracuseAthens.budget.lineItems.some((i) => i.id === 'permit-greece-etepai')
    ).toBe(false);
    expect(
      syracuseAthens.budget.lineItems.filter((i) => i.id.includes('greece-etepai'))
        .length
    ).toBe(1);
  });

  it('scales marina slip costs by vessel LOA (32.0 ft Shoal Cruiser vs 49.08 ft Sur La Mer) and respects marina/anchor split', () => {
    const surLaMer = runBudgetForScenario(
      VOYAGE_B1_SCENARIO,
      SUR_LA_MER_ENVELOPE,
      { marinaSharePct: 50 }
    );
    const shoal = runBudgetForScenario(
      VOYAGE_B1_SCENARIO,
      SHOAL_CRUISER_ENVELOPE,
      { marinaSharePct: 50 }
    );
    expect(shoal.budget.categoryTotals.marina_slips.netUsd).toBeLessThan(
      surLaMer.budget.categoryTotals.marina_slips.netUsd
    );

    const allAnchor = runBudgetForScenario(
      VOYAGE_B1_SCENARIO,
      SUR_LA_MER_ENVELOPE,
      { marinaSharePct: 0 }
    );
    expect(allAnchor.budget.categoryTotals.marina_slips.netUsd).toBe(0);
    expect(
      allAnchor.budget.legBreakdown.every((l) => l.marinaNights === 0)
    ).toBe(true);

    const allMarina = runBudgetForScenario(
      VOYAGE_B1_SCENARIO,
      SUR_LA_MER_ENVELOPE,
      { marinaSharePct: 100 }
    );
    expect(allMarina.budget.categoryTotals.marina_slips.netUsd).toBeGreaterThan(
      surLaMer.budget.categoryTotals.marina_slips.netUsd
    );
    expect(
      allMarina.budget.legBreakdown.every((l) => l.anchorNights === 0)
    ).toBe(true);
  });

  it('prices multi-month winter layovers strictly under layover_storage and computes daily kitty on activeCruisingDays', () => {
    const c1 = runBudgetForScenario(VOYAGE_C1_SCENARIO);
    expect(c1.budget.layoverDays).toBeGreaterThan(100);
    expect(c1.budget.categoryTotals.layover_storage.netUsd).toBeGreaterThan(0);
    expect(c1.budget.activeCruisingDays).toBeLessThan(c1.budget.totalElapsedDays);
    expect(c1.budget.costPerCrewPerDayUsd).toBe(
      round2(
        c1.budget.totalNetCostUsd /
          (c1.budget.options.crewCount * Math.max(1, c1.budget.activeCruisingDays))
      )
    );
  });

  it('sanitizes out-of-range, NaN, and prototype-pollution keys safely and guards zero-distance divisions', () => {
    const evilPayload = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"bad":1},"crewCount":99,"marinaSharePct":-15,"dailyFoodUsdPerPerson":null,"contingencyPct":500,"includeMastTrucking":"yes"}'
    );
    const sanitized = sanitizeVoyageBudgetOptions(evilPayload);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(sanitized).toEqual({
      crewCount: 8,
      marinaSharePct: 0,
      dailyFoodUsdPerPerson: 28,
      includeMastTrucking: false,
      waivePfRepatriationBond: false,
      contingencyPct: 20,
    });
    expect(isDefaultBudgetOptions(DEFAULT_VOYAGE_BUDGET_OPTIONS)).toBe(true);
    expect(isDefaultBudgetOptions({ crewCount: 6 })).toBe(false);

    const nanSanitized = sanitizeVoyageBudgetOptions({
      crewCount: Number.NaN,
      marinaSharePct: Number.POSITIVE_INFINITY,
      dailyFoodUsdPerPerson: 5,
      contingencyPct: -10,
    });
    expect(nanSanitized.crewCount).toBe(4);
    expect(nanSanitized.marinaSharePct).toBe(40);
    expect(nanSanitized.dailyFoodUsdPerPerson).toBe(15);
    expect(nanSanitized.contingencyPct).toBe(0);

    // Zero-leg / zero-distance guard
    const emptyScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'empty-test',
      corridorRefs: [],
      layovers: [],
    };
    const { budget } = runBudgetForScenario(emptyScenario);
    expect(Number.isFinite(budget.costPerNmUsd)).toBe(true);
    expect(Number.isFinite(budget.costPerCrewPerDayUsd)).toBe(true);
    expect(Number.isFinite(budget.costPerCrewTotalUsd)).toBe(true);
  });

  it('triggers dossier draft persistence via hasCustomDossierOptions, propagates crewCount into buildVoyageDossierData/compileVoyageDossier, and round-trips drafts safely', () => {
    // Clean preset without custom options -> false; WITH custom budget options -> true
    expect(
      shouldPersistDossierDraft({
        scenario: VOYAGE_B1_SCENARIO,
        referenceMatch: VOYAGE_B1_SCENARIO,
      })
    ).toBe(false);
    expect(
      shouldPersistDossierDraft({
        scenario: VOYAGE_B1_SCENARIO,
        referenceMatch: VOYAGE_B1_SCENARIO,
        hasCustomDossierOptions: true,
      })
    ).toBe(true);

    const tl = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B1_SCENARIO.defaultStartDateIso
    );
    const ledger = computeVoyageRegulatoryLedger(
      VOYAGE_B1_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );

    const defaultDossier = buildVoyageDossierData(
      VOYAGE_B1_SCENARIO,
      tl,
      SUR_LA_MER_ENVELOPE
    );
    expect(defaultDossier.weatherAndProvisioning.provisioning.crewCount).toBe(4);
    expect(defaultDossier.budgetAndKitty.options.crewCount).toBe(4);

    const customDossier = compileVoyageDossier(
      VOYAGE_B1_SCENARIO,
      tl,
      ledger,
      SUR_LA_MER_ENVELOPE,
      [],
      { budgetOptions: { crewCount: 6, marinaSharePct: 75, dailyFoodUsdPerPerson: 35 } }
    );
    expect(customDossier.weatherAndProvisioning.provisioning.crewCount).toBe(6);
    expect(customDossier.budgetAndKitty.options.crewCount).toBe(6);
    expect(customDossier.budgetAndKitty.options.marinaSharePct).toBe(75);
    expect(customDossier.budgetAndKitty.options.dailyFoodUsdPerPerson).toBe(35);

    // Float plan byte-for-byte identity when omitted vs Section 7 when provided
    const baseFloatPlan = generateMultiLegFloatPlanText(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      tl,
      ledger
    );
    const baseFloatPlanAgain = generateMultiLegFloatPlanText(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      tl,
      ledger,
      undefined,
      undefined
    );
    expect(baseFloatPlan).toBe(baseFloatPlanAgain);
    expect(baseFloatPlan).not.toContain('7. CRUISING KITTY');

    const budgetedFloatPlan = generateMultiLegFloatPlanText(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      tl,
      ledger,
      undefined,
      customDossier.budgetAndKitty
    );
    expect(budgetedFloatPlan).toContain('7. CRUISING KITTY');
    expect(budgetedFloatPlan).toContain('6 crew');

    // sessionStorage draft round-trip & __proto__ hardening
    const originalWindow = globalThis.window;
    try {
      const store = new Map<string, string>();
      const mockStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      };
      Object.defineProperty(globalThis, 'window', {
        value: { sessionStorage: mockStorage },
        configurable: true,
      });

      const token = saveVoyageDossierDraft({
        scenario: VOYAGE_B2_SCENARIO,
        startDateIso: VOYAGE_B2_SCENARIO.defaultStartDateIso,
        vesselKey: 'sur-la-mer',
        budgetOptions: {
          crewCount: 7,
          marinaSharePct: 60,
          includeMastTrucking: true,
        },
        createdAtIso: '2026-12-26T10:00:00.000Z',
      });
      expect(token).toBeTruthy();

      const loaded = loadVoyageDossierDraft(token!);
      expect(loaded).not.toBeNull();
      expect(loaded?.budgetOptions).toEqual({
        crewCount: 7,
        marinaSharePct: 60,
        dailyFoodUsdPerPerson: 28,
        includeMastTrucking: true,
        waivePfRepatriationBond: false,
        contingencyPct: 10,
      });

      // Inject __proto__ inside budgetOptions -> rejected cleanly
      mockStorage.setItem(
        'sur-la-mer:dossier-draft:proto-budget',
        JSON.stringify({
          scenario: VOYAGE_B2_SCENARIO,
          startDateIso: '2028-05-12',
          createdAtIso: '2026-12-26T10:00:00.000Z',
        }).replace(
          '"createdAtIso"',
          '"budgetOptions":{"__proto__":{"polluted":true},"crewCount":5},"createdAtIso"'
        )
      );
      expect(loadVoyageDossierDraft('proto-budget')).toBeNull();
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it('attributes repeated-edge round-trip tolls per pass without k^2 double-counting and emits unique lineItem.id values', () => {
    const repeatedEdgeIds = [
      'costa-rica-to-panama',
      'montreal-to-kingston-seaway',
      'corfu-to-split',
      'corfu-to-athens',
      'catskill-to-oswego-erie-oswego',
    ] as const;

    for (const edgeId of repeatedEdgeIds) {
      const edge = CORRIDOR_EDGE_MAP.get(edgeId);
      expect(edge).toBeDefined();

      const roundTripScenario: VoyageScenario = {
        id: `roundtrip-${edgeId}`,
        slug: `roundtrip-${edgeId}`,
        title: `Round Trip ${edge!.name}`,
        tagline: 'Repeated edge toll reconciliation test',
        isFlagship: false,
        isCuratedPreset: false,
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: edge!.fromNodeId,
        destinationNodeId: edge!.fromNodeId,
        defaultStartDateIso: '2028-06-05',
        corridorRefs: [
          { edgeId, direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId, direction: 'reverse', anchorNightsAtDest: 2 },
        ],
        layovers: [],
        bounds: { lonMin: -100, lonMax: 30, latMin: 0, latMax: 50 },
      };

      const { budget } = runBudgetForScenario(roundTripScenario);

      // Sum of per-leg tollsAndPermitsUsd MUST exactly match tolls + permits_bonds net
      const legTollsAndPermitsSum = round2(
        budget.legBreakdown.reduce((sum, leg) => sum + leg.tollsAndPermitsUsd, 0)
      );
      const expectedTollsAndPermits = round2(
        budget.categoryTotals.tolls.netUsd +
          budget.categoryTotals.permits_bonds.netUsd
      );
      expect(legTollsAndPermitsSum).toBe(expectedTollsAndPermits);

      // Zero duplicate lineItem.id values across all emitted line items
      const ids = budget.lineItems.map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);

      // Single-pass ID preserved on pass 0; disambiguated with -pass-1 on pass 1
      for (const fee of edge!.fees ?? []) {
        expect(ids).toContain(`toll-${edgeId}-${fee.id}`);
        expect(ids).toContain(`toll-${edgeId}-${fee.id}-pass-1`);
      }
    }
  });

  it('computes contingency in integer cents without IEEE-754 $0.01 drift on half-cent boundaries', () => {
    const cases = [
      {
        edgeId: 'exumas-to-bermuda',
        direction: 'forward' as const,
        vessel: SUR_LA_MER_ENVELOPE,
        expectedBaseLabel: '$1,595.45',
        expectedContingencyUsd: 159.55,
      },
      {
        edgeId: 'halifax-to-cabot-strait',
        direction: 'reverse' as const,
        vessel: SUR_LA_MER_ENVELOPE,
        expectedBaseLabel: '$775.35',
        expectedContingencyUsd: 77.54,
      },
      {
        edgeId: 'st-johns-to-qaqortoq',
        direction: 'reverse' as const,
        vessel: SHOAL_CRUISER_ENVELOPE,
        expectedBaseLabel: '$1,488.65',
        expectedContingencyUsd: 148.87,
      },
    ];

    for (const tc of cases) {
      const edge = CORRIDOR_EDGE_MAP.get(tc.edgeId)!;
      const originNodeId =
        tc.direction === 'forward' ? edge.fromNodeId : edge.toNodeId;
      const destinationNodeId =
        tc.direction === 'forward' ? edge.toNodeId : edge.fromNodeId;
      const scenario: VoyageScenario = {
        id: `contingency-exact-${tc.edgeId}-${tc.direction}`,
        slug: `contingency-exact-${tc.edgeId}-${tc.direction}`,
        title: `Exact Contingency ${tc.edgeId}`,
        tagline: 'Integer cent contingency precision check',
        isFlagship: false,
        isCuratedPreset: false,
        vesselProfileId: tc.vessel.id,
        originNodeId,
        destinationNodeId,
        defaultStartDateIso: '2028-07-01',
        corridorRefs: [
          { edgeId: tc.edgeId, direction: tc.direction, anchorNightsAtDest: 2 },
        ],
        layovers: [],
        bounds: { lonMin: -80, lonMax: -40, latMin: 20, latMax: 65 },
      };

      const { budget } = runBudgetForScenario(scenario, tc.vessel);
      const contingencyItem = budget.lineItems.find(
        (item) => item.id === 'contingency-reserve'
      );
      expect(contingencyItem).toBeDefined();
      expect(contingencyItem!.quantityLabel).toContain(tc.expectedBaseLabel);
      expect(contingencyItem!.netUsd).toBe(tc.expectedContingencyUsd);
      expect(budget.categoryTotals.contingency.netUsd).toBe(
        tc.expectedContingencyUsd
      );
    }
  });

  it('rejects all 13 Object.prototype keys (root & nested intermediateNightsByStop) and >256 KB UTF-8 multibyte drafts', () => {
    const all13ProtoKeys = [
      '__proto__',
      'constructor',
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
    ] as const;

    // Defense-in-depth: layover-engine ignores all 13 keys directly
    for (const key of all13ProtoKeys) {
      const nightsObj = JSON.parse(`{"${key}": 50}`) as Record<string, number>;
      expect(
        computeIntermediateAnchorNights({
          edgeId: 'miami-to-nyc-offshore',
          direction: 'forward',
          anchorNightsAtDest: 2,
          intermediateNightsByStop: nightsObj,
        })
      ).toBe(0);
    }

    const originalWindow = globalThis.window;
    try {
      const store = new Map<string, string>();
      const mockStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      };
      Object.defineProperty(globalThis, 'window', {
        value: { sessionStorage: mockStorage },
        configurable: true,
      });

      const baseJson = JSON.stringify({
        scenario: VOYAGE_B2_SCENARIO,
        startDateIso: VOYAGE_B2_SCENARIO.defaultStartDateIso,
        vesselKey: 'sur-la-mer',
        createdAtIso: '2026-12-26T10:00:00.000Z',
      });

      for (const key of all13ProtoKeys) {
        // 1. Injected at draft root
        const rootPayload = baseJson.replace(
          '"createdAtIso"',
          `"${key}":123,"createdAtIso"`
        );
        mockStorage.setItem(
          `sur-la-mer:dossier-draft:root-${key}`,
          rootPayload
        );
        expect(loadVoyageDossierDraft(`root-${key}`)).toBeNull();

        // 2. Injected nested inside scenario.corridorRefs[0].intermediateNightsByStop
        const nestedScenario = {
          ...VOYAGE_B2_SCENARIO,
          corridorRefs: VOYAGE_B2_SCENARIO.corridorRefs.map((ref, idx) =>
            idx === 0
              ? {
                  ...ref,
                  intermediateNightsByStop: JSON.parse(`{"${key}": 50}`),
                }
              : ref
          ),
        };
        const nestedPayload = JSON.stringify({
          scenario: nestedScenario,
          startDateIso: VOYAGE_B2_SCENARIO.defaultStartDateIso,
          vesselKey: 'sur-la-mer',
          createdAtIso: '2026-12-26T10:00:00.000Z',
        }).replace(
          '"intermediateNightsByStop":{}',
          `"intermediateNightsByStop":{"${key}":50}`
        );
        mockStorage.setItem(
          `sur-la-mer:dossier-draft:nested-${key}`,
          nestedPayload
        );
        expect(loadVoyageDossierDraft(`nested-${key}`)).toBeNull();
      }

      // UTF-8 multibyte > 256 KB boundary: 150,000 'é' chars = 150,000 UTF-16 code units (< 256,000)
      // but 300,000 UTF-8 bytes (> 256,000) -> MUST be rejected by BOTH save and load!
      const multibyteTitle = 'é'.repeat(150_000);
      const oversizedPayload = {
        scenario: { ...VOYAGE_B2_SCENARIO, title: multibyteTitle },
        startDateIso: VOYAGE_B2_SCENARIO.defaultStartDateIso,
        vesselKey: 'sur-la-mer' as const,
        createdAtIso: '2026-12-26T10:00:00.000Z',
      };
      const serializedOversized = JSON.stringify(oversizedPayload);
      expect(serializedOversized.length).toBeLessThan(256_000);
      expect(new TextEncoder().encode(serializedOversized).length).toBeGreaterThan(
        256_000
      );

      expect(saveVoyageDossierDraft(oversizedPayload)).toBeNull();

      mockStorage.setItem(
        'sur-la-mer:dossier-draft:utf8-oversized',
        serializedOversized
      );
      expect(loadVoyageDossierDraft('utf8-oversized')).toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it('normalizes negative zero in roundMoney and renders $0.00 (never -$0.00 or -$0) in VoyageBudgetPanel on zero-deposit routes', () => {
    // 1. Zero-bond preset (fl-to-toronto-erie) and waived FP bond preset both produce +0 deposits
    const erie = runBudgetForScenario(VOYAGE_B2_SCENARIO);
    expect(Object.is(erie.budget.totalRefundableDepositsUsd, 0)).toBe(true);

    const pacificWaived = runBudgetForScenario(
      VOYAGE_PACIFIC_SCENARIO,
      SUR_LA_MER_ENVELOPE,
      { waivePfRepatriationBond: true }
    );
    expect(Object.is(pacificWaived.budget.totalRefundableDepositsUsd, 0)).toBe(
      true
    );

    const pacificBonded = runBudgetForScenario(
      VOYAGE_PACIFIC_SCENARIO,
      SUR_LA_MER_ENVELOPE,
      { crewCount: 4, waivePfRepatriationBond: false }
    );
    expect(pacificBonded.budget.totalRefundableDepositsUsd).toBe(7200);

    // 2. Synthetic negative sub-cent fee input must normalize to +0 (never -0) via roundMoney
    const syntheticLedger = {
      ...erie.ledger,
      feeItems: [
        {
          edgeId: VOYAGE_B2_SCENARIO.corridorRefs[0].edgeId,
          corridorName: 'Synthetic Sub-Cent Fee Check',
          feeId: 'synthetic-neg-subcent',
          label: 'Synthetic Zero Check',
          currency: 'USD' as const,
          unitAmount: -0.001,
          quantity: 1,
          unit: 'flat' as const,
          tariffVersion: '2026-test',
          upfrontCash: -0.001,
          refundableDepositAmount: -0.001,
          refundProcessingFee: -0.001,
          netCost: 0,
          notes: 'Synthetic sub-cent negative zero regression test',
        },
      ],
    };
    const syntheticBudget = computeVoyageBudget(
      VOYAGE_B2_SCENARIO,
      erie.timeline,
      SUR_LA_MER_ENVELOPE,
      syntheticLedger,
      erie.fuelLedger,
      undefined,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP
    );
    const syntheticItem = syntheticBudget.lineItems.find(
      (i) => i.id.endsWith('synthetic-neg-subcent')
    );
    expect(syntheticItem).toBeDefined();
    expect(Object.is(syntheticItem!.upfrontUsd, 0)).toBe(true);
    expect(Object.is(syntheticItem!.refundableDepositUsd, 0)).toBe(true);
    expect(Object.is(syntheticItem!.netUsd, 0)).toBe(true);
    expect(Object.is(syntheticBudget.totalRefundableDepositsUsd, 0)).toBe(true);
    expect(Object.is(syntheticBudget.totalRefundProcessingFeesUsd, 0)).toBe(
      true
    );

    // 3. VoyageBudgetPanel SSR renders $0.00 and never -$0.00 / -$0 on zero-bond routes
    const erieHtml = renderToStaticMarkup(
      React.createElement(VoyageBudgetPanel, {
        summary: erie.budget,
        options: erie.budget.options,
        onChangeOptions: () => {},
      })
    );
    expect(erieHtml).toContain('Less Refundable Deposits');
    expect(erieHtml).toContain('$0.00');
    expect(erieHtml).not.toContain('-$0.00');
    expect(erieHtml).not.toMatch(/-\$0\b/);

    const pacificWaivedHtml = renderToStaticMarkup(
      React.createElement(VoyageBudgetPanel, {
        summary: pacificWaived.budget,
        options: pacificWaived.budget.options,
        onChangeOptions: () => {},
      })
    );
    expect(pacificWaivedHtml).toContain('$0.00');
    expect(pacificWaivedHtml).not.toContain('-$0.00');
    expect(pacificWaivedHtml).not.toMatch(/-\$0\b/);

    // Non-zero deposit still shows negative deduction (-$7,200.00)
    const pacificBondedHtml = renderToStaticMarkup(
      React.createElement(VoyageBudgetPanel, {
        summary: pacificBonded.budget,
        options: pacificBonded.budget.options,
        onChangeOptions: () => {},
      })
    );
    expect(pacificBondedHtml).toContain('-$7,200.00');
  });
});
