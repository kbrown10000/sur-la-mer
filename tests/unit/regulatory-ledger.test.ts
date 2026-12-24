import { describe, expect, it } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
} from '@/data/network/voyage-presets';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';

describe('Regulatory & Versioned Transit Fee Ledger', () => {
  it('computes Voyage A2 (SB -> Toronto via Seaway) with May 2026 ACP Form 4352 net math, SLSMC locks, CBSA TRC, CBP ROAM, and Snell/Eisenhower rules', () => {
    const ledger = computeVoyageRegulatoryLedger(
      VOYAGE_A2_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );

    // ACP Form 4352 Rev. May 26, 2026 toll item verification
    const acpToll = ledger.feeItems.find(
      (f) => f.feeId === 'panama-acp-toll-under-65'
    );
    expect(acpToll).toBeDefined();
    expect(acpToll?.tariffVersion).toBe('ACP Form 4352 Rev. May 26, 2026');
    expect(acpToll?.upfrontCash).toBe(3975);
    expect(acpToll?.refundableDepositAmount).toBe(1060);
    expect(acpToll?.refundProcessingFee).toBe(25);
    expect(acpToll?.netCost).toBe(2940);

    // USD total: Panama ($3,975 + $450 + $400 = $4,825) + 2 US Seaway locks ($60) = $4,885 upfront
    expect(ledger.totalsByCurrency.USD?.upfrontCash).toBe(4885);
    expect(ledger.totalsByCurrency.USD?.refundableDeposits).toBe(1060);
    expect(ledger.totalsByCurrency.USD?.refundProcessingFees).toBe(25);
    expect(ledger.totalsByCurrency.USD?.netCost).toBe(3850);

    // CAD total: 5 Canadian MLO Seaway locks @ $25 CAD = $125 CAD
    expect(ledger.totalsByCurrency.CAD?.upfrontCash).toBe(125);
    expect(ledger.totalsByCurrency.CAD?.netCost).toBe(125);

    // Speed surcharge advisory for J49 (7.8 kts < 8.0 kt ACP standard)
    expect(ledger.speedSurchargeAdvisories).toHaveLength(1);
    expect(ledger.speedSurchargeAdvisories[0].edgeId).toBe(
      'costa-rica-to-panama'
    );
    expect(ledger.speedSurchargeAdvisories[0].advisory).toMatch(/\$550/);

    // Chronological clearances: MX -> CR -> PA (ACP 96h) -> US (CBP ROAM) -> CA (CBSA TRC 1-888-226-7277) -> US Snell/Eisenhower in-transit
    const ruleIds = ledger.clearances.map((c) => c.rule.id);
    expect(ruleIds).toContain('mexico-tip-fmm');
    expect(ruleIds).toContain('costa-rica-zarpe');
    expect(ruleIds).toContain('panama-acp-96h-zarpe');
    expect(ruleIds).toContain('cbp-roam-entry');
    expect(ruleIds).toContain('cbsa-trs-entry');
    expect(ruleIds).toContain('us-snell-eisenhower-in-transit');

    const cbsa = ledger.clearances.find((c) => c.rule.id === 'cbsa-trs-entry');
    expect(cbsa?.rule.phoneOrPortal).toBe('1-888-226-7277');
    expect(cbsa?.rule.skipperOnlyShoreRule).toBe(true);

    // Verify chronological ordering: Panama before CBP ROAM before CBSA TRC before Snell/Eisenhower
    expect(ruleIds.indexOf('panama-acp-96h-zarpe')).toBeLessThan(
      ruleIds.indexOf('cbp-roam-entry')
    );
    expect(ruleIds.indexOf('cbp-roam-entry')).toBeLessThan(
      ruleIds.indexOf('cbsa-trs-entry')
    );
    expect(ruleIds.indexOf('cbsa-trs-entry')).toBeLessThan(
      ruleIds.indexOf('us-snell-eisenhower-in-transit')
    );
  });

  it('computes Voyage B1 (FL -> Toronto Seaway) with CBSA entry once in Halifax, Snell/Eisenhower in-transit rule, and MLO lock fees only (zero Welland fees)', () => {
    const ledger = computeVoyageRegulatoryLedger(
      VOYAGE_B1_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );

    const ruleIds = ledger.clearances.map((c) => c.rule.id);
    expect(ruleIds).toEqual(['cbsa-trs-entry', 'us-snell-eisenhower-in-transit']);
    expect(ledger.totalsByCurrency.CAD?.netCost).toBe(125);
    expect(ledger.totalsByCurrency.USD?.netCost).toBe(60);
    expect(ledger.feeItems.some((f) => f.feeId.includes('welland'))).toBe(false);
  });

  it('computes Voyage B2 (FL -> Toronto Erie/Oswego) as domestic U.S. until Lake Ontario CBSA entry with $0 2026 NYS lock tolls', () => {
    const ledger = computeVoyageRegulatoryLedger(
      VOYAGE_B2_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );

    expect(ledger.clearances).toHaveLength(1);
    expect(ledger.clearances[0].rule.id).toBe('cbsa-trs-entry');
    expect(ledger.clearances[0].toNodeId).toBe('toronto');
    expect(ledger.totalsByCurrency.USD?.netCost).toBe(0);
    expect(ledger.feeItems[0].tariffVersion).toMatch(/NYS Canal Corp 2026/i);
  });

  it('computes Voyage C1 (Gibraltar -> Toronto) clearances across Schengen, Caribbean, Bermuda SailClear, CBSA TRC, and Snell/Eisenhower', () => {
    const ledger = computeVoyageRegulatoryLedger(
      VOYAGE_C1_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );

    const ruleIds = ledger.clearances.map((c) => c.rule.id);
    expect(ruleIds).toContain('schengen-entry-es');
    expect(ruleIds).toContain('st-lucia-sailclear');
    expect(ruleIds).toContain('antigua-esearclear');
    expect(ruleIds).toContain('st-martin-clearance');
    expect(ruleIds).toContain('bermuda-sailclear');
    expect(ruleIds).toContain('cbsa-trs-entry');
    expect(ruleIds).toContain('us-snell-eisenhower-in-transit');
  });

  it('computes Flagship (SB -> Amalfi) clearances including Bahamas Click2Clear, Bermuda SailClear, Schengen 90/180, and Gibraltar pause', () => {
    const ledger = computeVoyageRegulatoryLedger(
      FLAGSHIP_VOYAGE_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );

    const ruleIds = ledger.clearances.map((c) => c.rule.id);
    expect(ruleIds).toContain('panama-acp-96h-zarpe');
    expect(ruleIds).toContain('bahamas-click2clear');
    expect(ruleIds).toContain('bermuda-sailclear');
    expect(ruleIds).toContain('schengen-entry-pt');
    expect(ruleIds).toContain('gibraltar-hm-customs');
    expect(ruleIds).toContain('schengen-entry-es');
    // Does not emit duplicate Schengen entry on intra-Schengen Mallorca (ES) -> Amalfi (IT)
    expect(ruleIds).not.toContain('schengen-entry-it');
  });

  it('emits border clearances even when originNodeId is missing/unknown or legs are disconnected', () => {
    const missingOriginScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'missing-origin-test',
      originNodeId: 'nonexistent-origin-node',
      corridorRefs: [
        { edgeId: 'miami-to-halifax-offshore', direction: 'forward' as const },
      ],
    };
    const missingOriginLedger = computeVoyageRegulatoryLedger(
      missingOriginScenario,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    expect(missingOriginLedger.clearances.map((c) => c.rule.id)).toEqual([
      'cbsa-trs-entry',
    ]);
    expect(missingOriginLedger.clearances[0].fromCustomsZone).toBe('US');
    expect(missingOriginLedger.clearances[0].toCustomsZone).toBe('CA');

    const disconnectedScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'disconnected-legs-test',
      originNodeId: 'miami',
      corridorRefs: [
        { edgeId: 'miami-to-halifax-offshore', direction: 'forward' as const },
        { edgeId: 'missing-middle-edge', direction: 'forward' as const },
        { edgeId: 'oswego-to-toronto', direction: 'forward' as const },
      ],
    };
    const disconnectedLedger = computeVoyageRegulatoryLedger(
      disconnectedScenario,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    const leg2Clearances = disconnectedLedger.clearances.filter(
      (c) => c.legIndex === 2
    );
    expect(leg2Clearances.map((c) => c.rule.id)).toEqual(['cbsa-trs-entry']);
    expect(leg2Clearances[0].fromCustomsZone).toBe('US');
    expect(leg2Clearances[0].toCustomsZone).toBe('CA');
  });

  it('handles per-lock omitted quantity, explicit quantity: 0, USD FX rounding identity, and data-driven ACP speed copy', () => {
    const baseEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
    const syntheticEdge = {
      ...baseEdge,
      id: 'synthetic-acp-lock-edge',
      name: 'Synthetic ACP & Lock Tariff Edge',
      constraints: {
        ...baseEdge.constraints,
        lockCount: 7,
        standardSpeedKts: 8.0,
      },
      fees: [
        {
          id: 'omitted-lock-qty',
          label: 'Lock Fee (Omitted Quantity)',
          currency: 'CAD' as const,
          amount: 25,
          unit: 'per-lock' as const,
          tariffVersion: 'Synthetic Lock Tariff 2026',
          notes: 'Should default to edge.constraints.lockCount = 7',
        },
        {
          id: 'explicit-zero-qty',
          label: 'Waived Flat Fee',
          currency: 'USD' as const,
          amount: 100,
          unit: 'flat' as const,
          quantity: 0,
          tariffVersion: 'ACP Form 4352 Rev. May 26, 2026',
          notes: 'Explicit quantity 0 must stay $0',
        },
        {
          id: 'cad-fx-rounding-probe',
          label: 'CAD Rounding Probe',
          currency: 'CAD' as const,
          amount: 1.02,
          refundableDepositAmount: 0.01,
          refundProcessingFee: 0,
          unit: 'flat' as const,
          quantity: 1,
          tariffVersion: 'FX Identity Probe 2026',
          notes: 'Checks USD FX rounding identity',
        },
      ],
    };

    const syntheticScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'synthetic-fee-test',
      originNodeId: 'montreal',
      destinationNodeId: 'kingston',
      corridorRefs: [
        { edgeId: 'synthetic-acp-lock-edge', direction: 'forward' as const },
      ],
    };

    const ledger = computeVoyageRegulatoryLedger(
      syntheticScenario,
      NAV_NODE_MAP,
      [syntheticEdge],
      SUR_LA_MER_ENVELOPE
    );

    const perLockItem = ledger.feeItems.find(
      (f) => f.feeId === 'omitted-lock-qty'
    );
    expect(perLockItem?.quantity).toBe(7);
    expect(perLockItem?.upfrontCash).toBe(175);

    const zeroQtyItem = ledger.feeItems.find(
      (f) => f.feeId === 'explicit-zero-qty'
    );
    expect(zeroQtyItem?.quantity).toBe(0);
    expect(zeroQtyItem?.upfrontCash).toBe(0);
    expect(zeroQtyItem?.netCost).toBe(0);

    // Data-driven ACP speed copy triggers from ACP tariffVersion even on non-Panama edge ID
    expect(ledger.speedSurchargeAdvisories).toHaveLength(1);
    expect(ledger.speedSurchargeAdvisories[0].advisory).toMatch(/\$550 ACP/);

    // USD FX rounding identity holds cleanly (including isolated Probe 2E)
    const fxProbeEdge = {
      ...syntheticEdge,
      id: 'fx-probe-only',
      fees: [syntheticEdge.fees[2]],
    };
    const fxLedger = computeVoyageRegulatoryLedger(
      {
        ...syntheticScenario,
        corridorRefs: [{ edgeId: 'fx-probe-only', direction: 'forward' as const }],
      },
      NAV_NODE_MAP,
      [fxProbeEdge],
      SUR_LA_MER_ENVELOPE
    );
    const usd = fxLedger.estimatedUsdSummary;
    expect(
      Number(
        (
          usd.upfrontCashUsd -
          usd.refundableDepositsUsd +
          usd.refundProcessingFeesUsd
        ).toFixed(2)
      )
    ).toBe(usd.netCostUsd);
  });

  it('respects explicit per-foot quantity overrides and guards non-finite synthetic quantities against NaN poisoning', () => {
    const baseEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
    const guardEdge = {
      ...baseEdge,
      id: 'synthetic-per-foot-nan-guard',
      fees: [
        {
          id: 'per-foot-default-loa',
          label: 'Per-Foot Default LOA Fee',
          currency: 'USD' as const,
          amount: 2,
          unit: 'per-foot' as const,
          tariffVersion: 'Synthetic Per-Foot 2026',
          notes: 'Defaults to ceil(vessel.loaFt) = 50',
        },
        {
          id: 'per-foot-waived-zero',
          label: 'Per-Foot Waived Override',
          currency: 'USD' as const,
          amount: 10,
          unit: 'per-foot' as const,
          quantity: 0,
          tariffVersion: 'Synthetic Per-Foot 2026',
          notes: 'Explicit quantity 0 must override LOA',
        },
        {
          id: 'nan-quantity-fee',
          label: 'Malformed NaN Quantity',
          currency: 'USD' as const,
          amount: 50,
          unit: 'flat' as const,
          quantity: Number.NaN,
          tariffVersion: 'Synthetic Guard 2026',
          notes: 'NaN must clamp to 0 without poisoning totals',
        },
        {
          id: 'inf-quantity-fee',
          label: 'Malformed Infinity Quantity',
          currency: 'USD' as const,
          amount: 50,
          unit: 'per-lock' as const,
          quantity: Number.POSITIVE_INFINITY,
          tariffVersion: 'Synthetic Guard 2026',
          notes: 'Infinity must clamp to 0 without poisoning totals',
        },
      ],
    };

    const ledger = computeVoyageRegulatoryLedger(
      {
        ...VOYAGE_B1_SCENARIO,
        id: 'synthetic-nan-guard-scenario',
        originNodeId: 'montreal',
        destinationNodeId: 'kingston',
        corridorRefs: [
          {
            edgeId: 'synthetic-per-foot-nan-guard',
            direction: 'forward' as const,
          },
        ],
      },
      NAV_NODE_MAP,
      [guardEdge],
      SUR_LA_MER_ENVELOPE
    );

    expect(
      ledger.feeItems.find((f) => f.feeId === 'per-foot-default-loa')?.quantity
    ).toBe(50);
    expect(
      ledger.feeItems.find((f) => f.feeId === 'per-foot-waived-zero')
    ).toMatchObject({ quantity: 0, upfrontCash: 0, netCost: 0 });
    expect(
      ledger.feeItems.find((f) => f.feeId === 'nan-quantity-fee')
    ).toMatchObject({ quantity: 0, upfrontCash: 0, netCost: 0 });
    expect(
      ledger.feeItems.find((f) => f.feeId === 'inf-quantity-fee')
    ).toMatchObject({ quantity: 0, upfrontCash: 0, netCost: 0 });

    expect(ledger.totalsByCurrency.USD?.upfrontCash).toBe(100);
    expect(ledger.totalsByCurrency.USD?.netCost).toBe(100);
    expect(Number.isFinite(ledger.estimatedUsdSummary.netCostUsd)).toBe(true);
    expect(ledger.estimatedUsdSummary.netCostUsd).toBe(100);
  });
});
