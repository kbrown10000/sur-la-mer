import { describe, it, expect } from 'vitest';
import { LEG_LIGHT_ANCHORAGES } from '@/data/leg-light-anchorages';
import { getNetworkPortDossier } from '@/data/network/port-dossiers';
import {
  evaluateAnchorageSuitability,
  inferAnchorageProfile,
  extractBottomLabel,
} from '@/lib/anchorage-suitability';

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

