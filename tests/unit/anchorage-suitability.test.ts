import { describe, it, expect } from 'vitest';
import { LEG_LIGHT_ANCHORAGES } from '@/data/leg-light-anchorages';
import { getNetworkPortDossier } from '@/data/network/port-dossiers';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  evaluateAnchorageSuitability,
  inferAnchorageProfile,
  extractBottomLabel,
  type AnchorageSuitabilityVerdict,
} from '@/lib/anchorage-suitability';

function expectAllNumericFieldsFinite(res: AnchorageSuitabilityVerdict) {
  const numericFields = [
    res.effectiveDraftFloorFt,
    res.keelMarginMlwFt,
    res.effectiveFloorMarginFt,
    res.highWaterDepthFt,
    res.requiredChain5to1Ft,
    res.requiredChain7to1Ft,
    res.chainCapacityFt,
    res.chainScopePctOf80m,
  ];
  for (const val of numericFields) {
    if (val !== null) {
      expect(Number.isFinite(val), `Expected finite metric, got ${String(val)}`).toBe(true);
    }
  }
}

describe('S/V Sur La Mer Anchorage Vessel-Fit Engine (evaluateAnchorageSuitability)', () => {
  it('Rule 1: classifies offshore waypoints as OFFSHORE_WAYPOINT with null anchoring metrics', () => {
    const byKind = evaluateAnchorageSuitability({ kind: 'waypoint' });
    expect(byKind.verdict).toBe('OFFSHORE_WAYPOINT');
    expect(byKind.tone).toBe('neutral');
    expect(byKind.requiredChain5to1Ft).toBeNull();
    expect(byKind.chainScopePctOf80m).toBeNull();

    const byProfile = evaluateAnchorageSuitability({
      anchorageProfile: 'offshore-waypoint',
      depthFt: 8200,
    });
    expect(byProfile.verdict).toBe('OFFSHORE_WAYPOINT');
    expect(byProfile.requiredChain5to1Ft).toBeNull();
  });

  it('Rule 6: evaluates a clean 24 ft coastal sand bay + 4 ft tide as GOOD_FIT with exact chain & keel margins', () => {
    const res = evaluateAnchorageSuitability({
      kind: 'anchorage',
      depthFt: 24,
      tidalRangeFt: 4,
      bottomType: 'sand',
      mooringPolicy: 'anchor-free',
    });

    expect(res.verdict).toBe('GOOD_FIT');
    expect(res.tone).toBe('reef');
    expect(res.effectiveDraftFloorFt).toBeCloseTo(7.58, 2);
    expect(res.keelMarginMlwFt).toBeCloseTo(16.92, 2);
    expect(res.effectiveFloorMarginFt).toBeCloseTo(16.42, 2);
    expect(res.highWaterDepthFt).toBeCloseTo(28, 2);
    expect(res.requiredChain5to1Ft).toBeCloseTo(165, 2);
    expect(res.requiredChain7to1Ft).toBeCloseTo(231, 2);
    expect(res.chainCapacityFt).toBeCloseTo(262.47, 2);
    expect(res.chainScopePctOf80m).toBeCloseTo(62.9, 1);
    expect(res.requiresMooringOrSternTie).toBe(false);
    expect(res.watermakerAllowed).toBe(true);
  });

  it('Rule 3a: flags permanently sub-draft controllingDepthMlwFt and shallow Crew Custom Pins (Refinement 2) as NO_GO_DRAFT_OR_BRIDGE', () => {
    const veryShallowBar = evaluateAnchorageSuitability({
      controllingDepthMlwFt: 4.0,
      tidalRangeFt: 2.0,
    });
    expect(veryShallowBar.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');
    expect(veryShallowBar.tone).toBe('coral');

    const marginalBar = evaluateAnchorageSuitability({
      controllingDepthMlwFt: 5.5,
      tidalRangeFt: 1.8,
    });
    expect(marginalBar.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');

    // Refinement 2: Shallow Crew Custom Pin using depthFt only (without controllingDepthMlwFt)
    const shallowCustomPin = evaluateAnchorageSuitability({
      kind: 'anchorage',
      depthFt: 5.0,
    });
    expect(shallowCustomPin.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');
    expect(shallowCustomPin.effectiveFloorMarginFt).toBeLessThan(0);

    // Refinement 2: Shallow Crew Custom Pin whose tidalRangeFt clears the floor -> Rule 4a tidal gate
    const tidalCustomPin = evaluateAnchorageSuitability({
      kind: 'anchorage',
      depthFt: 6.0,
      tidalRangeFt: 2.5,
    });
    expect(tidalCustomPin.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
  });

  it('Rule 3b/3c/3d: flags un-bypassed air-draft, narrow beam entrance, and non-mooring LOA caps as NO_GO_DRAFT_OR_BRIDGE', () => {
    const lowBridge = evaluateAnchorageSuitability({
      depthFt: 20,
      airDraftLimitFt: 66.5,
    });
    expect(lowBridge.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');

    const narrowGap = evaluateAnchorageSuitability({
      depthFt: 20,
      entranceWidthFt: 14.8,
    });
    expect(narrowGap.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');

    const shortBasin = evaluateAnchorageSuitability({
      depthFt: 18,
      maxLoaFt: 39.4,
    });
    expect(shortBasin.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');
  });

  it('Rule 2: prioritizes OUTER_ONLY_OR_DINGHY over NO_GO_DRAFT_OR_BRIDGE for innerBasinNoGo stops', () => {
    const ventotene = evaluateAnchorageSuitability({
      depthFt: 16,
      controllingDepthMlwFt: 5.25,
      tidalRangeFt: 1.0,
      maxLoaFt: 39.4,
      innerBasinNoGo: true,
      innerBasinNoGoReason: 'Ancient Porto Romano max 12.0 m LOA / 1.80 m draft; use Porto Nuovo.',
    });
    expect(ventotene.verdict).toBe('OUTER_ONLY_OR_DINGHY');
    expect(ventotene.tone).toBe('coral');

    const littleCayman = evaluateAnchorageSuitability({
      depthFt: 10,
      controllingDepthMlwFt: 4.5,
      innerBasinNoGo: true,
      innerBasinNoGoReason: 'Inner barrier reef lagoon is 4-5 ft MLW; anchor outside reef.',
    });
    expect(littleCayman.verdict).toBe('OUTER_ONLY_OR_DINGHY');

    const mobileWeeksBay = evaluateAnchorageSuitability({
      depthFt: 9,
      controllingDepthMlwFt: 4.0,
      airDraftLimitFt: 56,
      innerBasinNoGo: true,
      innerBasinNoGoReason: 'Interior depth 2-5 ft + 56 ft overhead wire; stage outside Mobile Point.',
    });
    expect(mobileWeeksBay.verdict).toBe('OUTER_ONLY_OR_DINGHY');

    const keyWestGarrison = evaluateAnchorageSuitability({
      depthFt: 10,
      airDraftLimitFt: 50,
      innerBasinNoGo: true,
      innerBasinNoGoReason: 'Fleming Cut 18 ft bridge & Garrison Bight 50 ft overhead wires; stage in Man of War Harbor.',
    });
    expect(keyWestGarrison.verdict).toBe('OUTER_ONLY_OR_DINGHY');
  });

  it('Rule 4a/4b: surfaces CAUTION_TIDE_OR_SCOPE AND orthogonal requiresMooringOrSternTie for Boot Key and Bahia del Sol', () => {
    const bootKey = evaluateAnchorageSuitability({
      depthFt: 10,
      controllingDepthMlwFt: 6.0,
      tidalRangeFt: 2.0,
      mooringPolicy: 'mooring-only',
    });
    expect(bootKey.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(bootKey.tone).toBe('brass');
    expect(bootKey.requiresMooringOrSternTie).toBe(true);
    // Refinement 1: mooring-only nulls chain scope
    expect(bootKey.requiredChain5to1Ft).toBeNull();
    expect(bootKey.chainScopePctOf80m).toBeNull();

    const bahiaDelSol = evaluateAnchorageSuitability({
      depthFt: 14,
      shiftingBarHazard: true,
      mooringPolicy: 'mooring-preferred',
    });
    expect(bahiaDelSol.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(bahiaDelSol.requiresMooringOrSternTie).toBe(true);
  });

  it('Rule 4c (Refinement 3): emits CAUTION_TIDE_OR_SCOPE when hasAlternateUnobstructedApproach bypasses low bridge, narrow entrance, or LOA cap', () => {
    const capeMay = evaluateAnchorageSuitability({
      depthFt: 20,
      airDraftLimitFt: 55,
      hasAlternateUnobstructedApproach: true,
      alternateApproachNote: 'Enter via Atlantic Cape May Inlet (~20 ft); avoid 55 ft Cape May Canal.',
    });
    expect(capeMay.verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    const bypassedNarrow = evaluateAnchorageSuitability({
      depthFt: 20,
      entranceWidthFt: 14.0,
      hasAlternateUnobstructedApproach: true,
      alternateApproachNote: 'Use wide outer main pass; avoid narrow eastern cut.',
    });
    expect(bypassedNarrow.verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    const bypassedLoa = evaluateAnchorageSuitability({
      depthFt: 20,
      maxLoaFt: 40,
      hasAlternateUnobstructedApproach: true,
      alternateApproachNote: 'Inner town dock caps at 40 ft; anchor in unobstructed outer basin.',
    });
    expect(bypassedLoa.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
  });

  it('Rule 4d: flags 80 m chain-scope >= 85% or > 262.47 ft on Somes Sound, Qoornoq, and Fatu Hiva', () => {
    const somesSound = evaluateAnchorageSuitability({
      depthFt: 30,
      tidalRangeFt: 12,
    });
    expect(somesSound.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(somesSound.highWaterDepthFt).toBe(42);
    expect(somesSound.requiredChain5to1Ft).toBe(235);
    expect(somesSound.chainScopePctOf80m).toBeGreaterThanOrEqual(85);

    const qoornoqNominal = evaluateAnchorageSuitability({
      depthFt: 30,
      tidalRangeFt: 15,
    });
    expect(qoornoqNominal.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(qoornoqNominal.requiredChain5to1Ft).toBe(250);
    expect(qoornoqNominal.chainScopePctOf80m).toBeGreaterThanOrEqual(95);

    const qoornoqOuter = evaluateAnchorageSuitability({
      depthFt: 30,
      anchoringDepthRangeFt: [25, 45],
      tidalRangeFt: 15,
    });
    expect(qoornoqOuter.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(qoornoqOuter.requiredChain5to1Ft).toBe(325);

    const fatuHiva = evaluateAnchorageSuitability({
      depthFt: 55,
      tidalRangeFt: 3,
    });
    expect(fatuHiva.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(fatuHiva.requiredChain5to1Ft).toBe(315);
  });

  it('Refinement 1: nulls chain-scope on mooring-only / wait-wall-only and aligns Niue, Cumberland, Bonaire, Pitons, Les Saintes, and Exuma Park', () => {
    // Niue Alofi: mooring-only + crane-hoist -> Rule 4 CAUTION_TIDE_OR_SCOPE + requiresMooringOrSternTie + null chain
    const niueAlofi = evaluateAnchorageSuitability({
      depthFt: 70,
      mooringPolicy: 'mooring-only',
      dinghyLandingType: 'crane-hoist',
    });
    expect(niueAlofi.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(niueAlofi.requiresMooringOrSternTie).toBe(true);
    expect(niueAlofi.requiredChain5to1Ft).toBeNull();
    expect(niueAlofi.requiredChain7to1Ft).toBeNull();
    expect(niueAlofi.chainScopePctOf80m).toBeNull();

    // Cumberland Bay: depthFt 60 + stern-tie-required (bow anchor IS deployed!) -> CAUTION_TIDE_OR_SCOPE + non-null chain
    const cumberland = evaluateAnchorageSuitability({
      depthFt: 60,
      mooringPolicy: 'stern-tie-required',
    });
    expect(cumberland.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(cumberland.requiresMooringOrSternTie).toBe(true);
    expect(cumberland.requiredChain5to1Ft).toBe(325);
    expect(cumberland.chainScopePctOf80m).toBeGreaterThan(100);

    // Pure MOORING_OR_STERN_TIE stops (chain scope nulled!)
    const bonaire = evaluateAnchorageSuitability({
      depthFt: 40,
      maxLoaFt: 45,
      mooringPolicy: 'mooring-only',
    });
    expect(bonaire.verdict).toBe('MOORING_OR_STERN_TIE');
    expect(bonaire.tone).toBe('pelagic');
    expect(bonaire.requiresMooringOrSternTie).toBe(true);
    expect(bonaire.requiredChain5to1Ft).toBeNull();

    const pitons = evaluateAnchorageSuitability({
      depthFt: 120,
      anchoringDepthRangeFt: [100, 900],
      mooringPolicy: 'mooring-only',
    });
    expect(pitons.verdict).toBe('MOORING_OR_STERN_TIE');
    expect(pitons.requiresMooringOrSternTie).toBe(true);
    expect(pitons.requiredChain5to1Ft).toBeNull();
    expect(pitons.chainScopePctOf80m).toBeNull();

    const lesSaintes = evaluateAnchorageSuitability({
      depthFt: 25,
      mooringPolicy: 'mooring-only',
    });
    expect(lesSaintes.verdict).toBe('MOORING_OR_STERN_TIE');
    expect(lesSaintes.requiresMooringOrSternTie).toBe(true);
    expect(lesSaintes.requiredChain5to1Ft).toBeNull();

    const exumaPark = evaluateAnchorageSuitability({
      depthFt: 14,
      mooringPolicy: 'mooring-only',
    });
    expect(exumaPark.verdict).toBe('MOORING_OR_STERN_TIE');
    expect(exumaPark.requiresMooringOrSternTie).toBe(true);
    expect(exumaPark.requiredChain5to1Ft).toBeNull();

    // wait-wall-only also nulls chain scope
    const waitWall = evaluateAnchorageSuitability({
      depthFt: 22,
      mooringPolicy: 'wait-wall-only',
    });
    expect(waitWall.verdict).toBe('MOORING_OR_STERN_TIE');
    expect(waitWall.requiresMooringOrSternTie).toBe(true);
    expect(waitWall.requiredChain5to1Ft).toBeNull();
    expect(waitWall.requiredChain7to1Ft).toBeNull();
    expect(waitWall.chainScopePctOf80m).toBeNull();
  });

  it('enforces 7.83 ft freshwater sinkage floor and disables RO watermaker when isFreshwaterOrTurbid is true', () => {
    const fwShallow = evaluateAnchorageSuitability({
      controllingDepthMlwFt: 7.6,
      isFreshwaterOrTurbid: true,
    });
    expect(fwShallow.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');
    expect(fwShallow.effectiveDraftFloorFt).toBeCloseTo(7.83, 2);
    expect(fwShallow.effectiveFloorMarginFt).toBeLessThan(0);
    expect(fwShallow.watermakerAllowed).toBe(false);
    expect(fwShallow.advisories.some((a) => /watermaker/i.test(a))).toBe(true);
  });

  it('extracts clean seabed bottom labels and infers anchorage profiles accurately', () => {
    expect(extractBottomLabel('Good sand holding')).toBe('Sand');
    expect(extractBottomLabel('Clean mud & clay')).toBe('Mud / Clay');
    expect(extractBottomLabel('White coral sand', 'coral-sand')).toBe('Coral Sand');
    expect(extractBottomLabel('Temporary city moorings')).toBe('Mooring');
    expect(extractBottomLabel('Concrete floating docks')).toBe('Slips / Wall');
    expect(extractBottomLabel(undefined, 'rock-kelp')).toBe('Rock / Kelp');

    expect(inferAnchorageProfile({ kind: 'waypoint' })).toBe('offshore-waypoint');
    expect(inferAnchorageProfile({ anchorageProfile: 'mooring-field' })).toBe('mooring-field');
    expect(inferAnchorageProfile({ kind: 'harbor' })).toBe('small-harbor');
    expect(inferAnchorageProfile({ kind: 'anchorage' })).toBe('wild-cove');
  });

  it('extractBottomLabel handles real production holding prose without landmark/adjective false positives', () => {
    // Empty / whitespace / undefined fallback
    expect(extractBottomLabel()).toBe('Mixed / Chart');
    expect(extractBottomLabel('')).toBe('Mixed / Chart');
    expect(extractBottomLabel('   ')).toBe('Mixed / Chart');

    // Hyphenated "rock-solid" holding adjective must NOT classify as Rock / Kelp
    expect(
      extractBottomLabel(
        'Fine sand with rock-solid holding off Playa La Ropa and the sheltered edge of Playa Las Gatas'
      )
    ).toBe('Sand');
    expect(
      extractBottomLabel(
        'Sticky mud and firm sand across a wide circular basin with rock-solid holding'
      )
    ).toBe('Sand / Mud');

    // Historic fort/moat wall & outside-marina landmarks must NOT classify as Slips / Wall
    expect(
      extractBottomLabel(
        'Firm white coral sand inside the designated anchorage outside the brick moat wall'
      )
    ).toBe('Coral Sand');
    expect(extractBottomLabel('Sand with good holding outside marina entrance')).toBe('Sand');

    // Non-mooring swim buoys & buoyed fairways must NOT classify as Mooring
    expect(extractBottomLabel('Sand & rock outside swim buoys')).toBe('Sand / Rock');
    expect(
      extractBottomLabel(
        'Firm sand and pebble inside the wide circular bay (anchor clear of central buoyed fairway) or berths at Marina Tramontana'
      )
    ).toBe('Sand');

    // All 7 sand inside/outside/behind reef stops must classify as Sand (never Coral / Reef)
    const sandNearReefStops = [
      'Sand with emerald clarity inside barrier reef',
      'Bright powdery white sand in 8–10 ft just outside the 3-ft sandbar (stay clear of reef heads!)',
      'White sand behind Horseshoe Reef',
      'White sand (outside reef cut for 7ft draft)',
      'Sand inside reef',
      'Sand patches outside reef',
      'Sand outside reef shelf',
    ];
    for (const holding of sandNearReefStops) {
      expect(extractBottomLabel(holding), `Expected "${holding}" -> Sand`).toBe('Sand');
    }

    // Actual seawall / wharf tie-ups must classify as Slips / Wall (never Mixed / Chart)
    expect(extractBottomLabel('Concrete seawall (tie-up)')).toBe('Slips / Wall');
    expect(extractBottomLabel('Concrete seawall')).toBe('Slips / Wall');
    expect(extractBottomLabel('Tie-up wharf')).toBe('Slips / Wall');

    // Compound & adjective forms
    expect(extractBottomLabel('Pure seagrass meadow')).toBe('Weed / Grass');
    expect(extractBottomLabel('Sandy mud bottom')).toBe('Sand / Mud');
    expect(extractBottomLabel('Muddy sand bottom')).toBe('Sand / Mud');

    // Proper place name "Rock Sound" must NOT trigger Rock / Kelp
    expect(
      extractBottomLabel(
        'Thick sticky sand-and-marl basin inside vast shallow Rock Sound behind Poison Point'
      )
    ).toBe('Sand / Marl');
  });

  it('sanitizes NaN, Infinity, and null runtime inputs without bypassing safety rules or leaking NaN', () => {
    const nanControlShadow = evaluateAnchorageSuitability({
      depthFt: 5.0,
      controllingDepthMlwFt: Number.NaN,
    });
    expect(nanControlShadow.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');
    expectAllNumericFieldsFinite(nanControlShadow);

    const nanTide = evaluateAnchorageSuitability({
      controllingDepthMlwFt: 5.0,
      tidalRangeFt: Number.NaN,
    });
    expect(nanTide.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');
    expectAllNumericFieldsFinite(nanTide);

    const nanDepthOnly = evaluateAnchorageSuitability({
      depthFt: Number.NaN,
    });
    expect(nanDepthOnly.verdict).toBe('GOOD_FIT');
    expect(nanDepthOnly.keelMarginMlwFt).toBeNull();
    expect(nanDepthOnly.highWaterDepthFt).toBeNull();
    expect(nanDepthOnly.requiredChain5to1Ft).toBeNull();
    expectAllNumericFieldsFinite(nanDepthOnly);

    const nullControl = evaluateAnchorageSuitability({
      controllingDepthMlwFt: null as unknown as number,
      depthFt: 20,
    });
    expect(nullControl.verdict).toBe('GOOD_FIT');
    expectAllNumericFieldsFinite(nullControl);

    const nanRangeEntry = evaluateAnchorageSuitability({
      depthFt: 20,
      anchoringDepthRangeFt: [10, Number.NaN],
    });
    expect(nanRangeEntry.verdict).toBe('GOOD_FIT');
    expect(nanRangeEntry.highWaterDepthFt).toBe(10);
    expectAllNumericFieldsFinite(nanRangeEntry);

    const nanChain = evaluateAnchorageSuitability(
      { depthFt: 20 },
      SUR_LA_MER_ENVELOPE,
      Number.NaN
    );
    expect(nanChain.verdict).toBe('GOOD_FIT');
    expect(nanChain.chainCapacityFt).toBeCloseTo(262.47, 2);
    expectAllNumericFieldsFinite(nanChain);

    const infInputs = evaluateAnchorageSuitability({
      depthFt: 20,
      airDraftLimitFt: Number.POSITIVE_INFINITY,
      entranceWidthFt: Number.NaN,
      maxLoaFt: Number.NEGATIVE_INFINITY,
    });
    expect(infInputs.verdict).toBe('GOOD_FIT');
    expectAllNumericFieldsFinite(infInputs);
  });

  it('rounds IEEE 754 exact-sum tidal MHW and beam clearance boundaries consistently', () => {
    // 7.27 + 0.31 = 7.579999999999999 in raw IEEE 754 -> must round to 7.58 (CAUTION_TIDE_OR_SCOPE)
    const coastalExact = evaluateAnchorageSuitability({
      controllingDepthMlwFt: 7.27,
      tidalRangeFt: 0.31,
    });
    expect(coastalExact.verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    const coastalExactAlt = evaluateAnchorageSuitability({
      controllingDepthMlwFt: 6.18,
      tidalRangeFt: 1.4,
    });
    expect(coastalExactAlt.verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    // 7.52 + 0.31 = 7.829999999999999 in raw IEEE 754 -> must round to 7.83 (CAUTION_TIDE_OR_SCOPE)
    const freshwaterExact = evaluateAnchorageSuitability({
      controllingDepthMlwFt: 7.52,
      tidalRangeFt: 0.31,
      isFreshwaterOrTurbid: true,
    });
    expect(freshwaterExact.verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    // 13.06 + 3.0 = 16.060000000000002 in raw IEEE 754 -> must round to 16.06 (GOOD_FIT)
    const customBeamEnvelope = { ...SUR_LA_MER_ENVELOPE, beamFt: 13.06 };
    const exactEntrance = evaluateAnchorageSuitability(
      { depthFt: 20, entranceWidthFt: 16.06 },
      customBeamEnvelope
    );
    expect(exactEntrance.verdict).toBe('GOOD_FIT');
  });

  it('clamps negative depths & chain lengths and handles inverted anchoringDepthRangeFt tuples', () => {
    const dryingShoal = evaluateAnchorageSuitability({ depthFt: -10 });
    expect(dryingShoal.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');
    expect(dryingShoal.requiredChain5to1Ft).toBeGreaterThanOrEqual(0);
    expect(dryingShoal.requiredChain7to1Ft).toBeGreaterThanOrEqual(0);
    expect(dryingShoal.chainScopePctOf80m).toBeGreaterThanOrEqual(0);
    expectAllNumericFieldsFinite(dryingShoal);

    const negativeChain = evaluateAnchorageSuitability({ depthFt: 20 }, SUR_LA_MER_ENVELOPE, -50);
    expect(negativeChain.chainCapacityFt).toBe(0);
    expect(negativeChain.chainScopePctOf80m).toBeNull();
    expect(negativeChain.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expectAllNumericFieldsFinite(negativeChain);

    const zeroChain = evaluateAnchorageSuitability({ depthFt: 20 }, SUR_LA_MER_ENVELOPE, 0);
    expect(zeroChain.chainCapacityFt).toBe(0);
    expect(zeroChain.chainScopePctOf80m).toBeNull();
    expectAllNumericFieldsFinite(zeroChain);

    const invertedRange = evaluateAnchorageSuitability({
      depthFt: 20,
      anchoringDepthRangeFt: [60, 15],
    });
    expect(invertedRange.highWaterDepthFt).toBe(60);
    expect(invertedRange.requiredChain5to1Ft).toBe(325);
    expect(invertedRange.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
  });

  it('keeps advisories consistent on wait-wall-only LOA violations and interpolates custom vessel specs dynamically', () => {
    // wait-wall-only + maxLoaFt < loaFt -> Rule 3d NO_GO without contradictory yacht-mooring advisory
    const shortWaitWall = evaluateAnchorageSuitability({
      depthFt: 14,
      mooringPolicy: 'wait-wall-only',
      maxLoaFt: 40,
    });
    expect(shortWaitWall.verdict).toBe('NO_GO_DRAFT_OR_BRIDGE');
    expect(shortWaitWall.advisories.some((a) => /basin loa limit/i.test(a))).toBe(true);
    expect(
      shortWaitWall.advisories.some((a) => /yacht-rated overnight mooring/i.test(a))
    ).toBe(false);

    // Custom vessel envelope & chain length -> zero hardcoded Sur La Mer literals in advisories
    const smallBoat = {
      ...SUR_LA_MER_ENVELOPE,
      draftFt: 5.0,
      loaFt: 36.0,
      freshWaterCapacityLiters: 420,
    };

    const tightCustom = evaluateAnchorageSuitability({ depthFt: 8.5 }, smallBoat, 50);
    expect(tightCustom.advisories.some((a) => a.includes('under 5 ft keel'))).toBe(true);
    expect(tightCustom.advisories.some((a) => a.includes('7.08 ft'))).toBe(false);

    const chainCustom = evaluateAnchorageSuitability({ depthFt: 30 }, smallBoat, 50);
    expect(chainCustom.advisories.some((a) => a.includes('50 m'))).toBe(true);
    expect(chainCustom.advisories.some((a) => a.includes('80 m'))).toBe(false);

    const mooringPreferredCustom = evaluateAnchorageSuitability(
      { depthFt: 20, mooringPolicy: 'mooring-preferred', watermakerSafe: false },
      smallBoat,
      50
    );
    expect(mooringPreferredCustom.advisories.some((a) => a.includes('36 ft'))).toBe(true);
    expect(mooringPreferredCustom.advisories.some((a) => a.includes("49'1\""))).toBe(false);
    expect(mooringPreferredCustom.advisories.some((a) => a.includes('420 L'))).toBe(true);
    expect(mooringPreferredCustom.advisories.some((a) => a.includes('700 L'))).toBe(false);
  });

  it('covers outer-anchor-only, approachDifficulty, surf-beach, and standalone watermakerSafe branches', () => {
    // Rule 2 via mooringPolicy: 'outer-anchor-only' (without innerBasinNoGo: true)
    const outerOnly = evaluateAnchorageSuitability({
      depthFt: 22,
      mooringPolicy: 'outer-anchor-only',
    });
    expect(outerOnly.verdict).toBe('OUTER_ONLY_OR_DINGHY');
    expect(outerOnly.tone).toBe('coral');

    // Rule 4f via approachDifficulty
    for (const difficulty of ['Tidal Gate', 'Slack-Water Pass', 'Pilotage Required'] as const) {
      const tactical = evaluateAnchorageSuitability({
        depthFt: 20,
        approachDifficulty: difficulty,
      });
      expect(tactical.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
      expect(tactical.advisories.some((a) => a.includes(difficulty))).toBe(true);
    }

    // Rule 4g via dinghyLandingType: 'surf-beach'
    const surfBeach = evaluateAnchorageSuitability({
      depthFt: 20,
      dinghyLandingType: 'surf-beach',
    });
    expect(surfBeach.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(surfBeach.advisories.some((a) => /surf-beach/i.test(a))).toBe(true);

    // Standalone watermakerSafe: false preserves 7.58 ft coastal draft floor while locking out RO
    const harborLockout = evaluateAnchorageSuitability({
      depthFt: 20,
      watermakerSafe: false,
    });
    expect(harborLockout.verdict).toBe('GOOD_FIT');
    expect(harborLockout.effectiveDraftFloorFt).toBeCloseTo(7.58, 2);
    expect(harborLockout.watermakerAllowed).toBe(false);
    expect(harborLockout.advisories.some((a) => /port\/water quality lockout/i.test(a))).toBe(true);
  });
});

describe('Verified Codebase Data Accuracy Regressions (Task 1.2)', () => {
  const allLightStops = Object.values(LEG_LIGHT_ANCHORAGES).flat();
  const findLight = (id: string) => {
    const found = allLightStops.find((s) => s.id === id);
    expect(found, `Expected light stop "${id}" to exist`).toBeDefined();
    return found!;
  };

  it('fixes Playa Venao subtitle to state west of Punta Mala', () => {
    const venao = findLight('playa-venao-azuero');
    expect(venao.subtitle?.toLowerCase()).toContain('west of punta mala');
    expect(venao.subtitle?.toLowerCase()).not.toContain('east of punta mala');
  });

  it('orders Isla Grande / Puerto Lindo west of (earlier milepost than) Linton Bay Marina eastbound', () => {
    const islaGrande = findLight('isla-grande-puerto-lindo');
    const lintonBay = findLight('linton-bay-marina-panama');
    expect(islaGrande.milepostNM).toBeLessThan(lintonBay.milepostNM);
  });

  it('fixes Boot Key Harbor controllingDepthMlwFt to 6.0 ft while preserving depthFt >= 8 invariant', () => {
    const bootKey = findLight('boot-key-harbor-marathon');
    expect(bootKey.depthFt).toBeGreaterThanOrEqual(8);
    expect(bootKey.controllingDepthMlwFt).toBe(6.0);
    expect(bootKey.tidalRangeFt).toBe(2.0);
    expect(bootKey.mooringPolicy).toBe('mooring-only');
    expect(bootKey.shelterQuality).not.toMatch(/8\s*ft controlling depth/i);

    const fit = evaluateAnchorageSuitability(bootKey);
    expect(fit.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(fit.requiresMooringOrSternTie).toBe(true);
  });

  it('fixes Bahia del Sol pilot waypoint coordinates, shiftingBarHazard, and mooringPolicy', () => {
    const bahia = findLight('bahia-del-sol-el-salvador');
    expect(bahia.lat).toBeCloseTo(13.277, 3);
    expect(bahia.lon).toBeCloseTo(-88.895, 3);
    expect(bahia.depthFt).toBeGreaterThanOrEqual(8);
    expect(bahia.shiftingBarHazard).toBe(true);
    expect(bahia.mooringPolicy).toBe('mooring-preferred');

    const fit = evaluateAnchorageSuitability(bahia);
    expect(fit.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(fit.requiresMooringOrSternTie).toBe(true);
  });

  it('fixes East Lemmon Cays San Blas coordinates to (9.563, -78.860)', () => {
    const lemmon = findLight('east-lemmon-cays-san-blas');
    expect(lemmon.lat).toBeCloseTo(9.563, 3);
    expect(lemmon.lon).toBeCloseTo(-78.86, 3);
  });

  it('fixes Puerto Los Cabos VHF 22A and Marina Pez Vela VHF 69 / 14 ft depth', () => {
    const plc = findLight('puerto-los-cabos-san-jose');
    expect(plc.vhfChannel).toContain('22A');

    const pezVela = findLight('marina-pez-vela-quepos');
    expect(pezVela.vhfChannel).toContain('69');
    expect(pezVela.depthFt).toBe(14);
  });

  it('marks Mobile Weeks Bay and Key West Garrison Bight as innerBasinNoGo -> OUTER_ONLY_OR_DINGHY, and Norfolk Hospital Point at 8.5 ft MLW', () => {
    const mobileDossier = getNetworkPortDossier('mobile-al');
    const weeksBay = mobileDossier?.anchorages.find((a) => /weeks bay/i.test(a.name));
    expect(weeksBay).toBeDefined();
    expect(weeksBay!.innerBasinNoGo).toBe(true);
    expect(evaluateAnchorageSuitability(weeksBay!).verdict).toBe('OUTER_ONLY_OR_DINGHY');

    const keyWestDossier = getNetworkPortDossier('key-west');
    const garrisonBight = keyWestDossier?.anchorages.find((a) => /garrison bight/i.test(a.name));
    expect(garrisonBight).toBeDefined();
    expect(garrisonBight!.innerBasinNoGo).toBe(true);
    expect(evaluateAnchorageSuitability(garrisonBight!).verdict).toBe('OUTER_ONLY_OR_DINGHY');

    const norfolkDossier = getNetworkPortDossier('norfolk-va');
    const hospitalPoint = norfolkDossier?.anchorages.find((a) => /hospital point/i.test(a.name));
    expect(hospitalPoint).toBeDefined();
    expect(hospitalPoint!.controllingDepthMlwFt).toBe(8.5);
    expect(evaluateAnchorageSuitability(hospitalPoint!).verdict).toBe('CAUTION_TIDE_OR_SCOPE');
  });
});

