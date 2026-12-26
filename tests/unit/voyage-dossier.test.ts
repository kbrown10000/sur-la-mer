import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SHOAL_CRUISER_ENVELOPE } from '@/components/voyages/VesselCompatibilityRibbon';
import VoyageDossierPrintClient, {
  resolveRemoteDossierHydration,
  type RemoteSavedScenarioPayload,
} from '@/components/voyages/VoyageDossierPrintClient';
import VoyageRouteSchematicSvg, {
  projectSchematicCoordinate,
} from '@/components/voyages/VoyageRouteSchematicSvg';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP, NAV_NODES } from '@/data/network/nodes';
import {
  buildScenarioWithAdjustedLayover,
  CURATED_VOYAGE_PRESETS,
  getVariantScenarioById,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
  VOYAGE_GREENLAND_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import { MANDATORY_GPX_DISCLAIMER } from '@/lib/nautical-gpx';
import { getCorridorAnchorageCatalog } from '@/lib/voyage-customizer';
import {
  buildVoyageDossierData,
  buildVoyageDossierUrl,
  DOSSIER_DRAFT_STORAGE_PREFIX,
  loadVoyageDossierDraft,
  normalizePrintablePortDossier,
  saveVoyageDossierDraft,
  shouldPersistDossierDraft,
  type DossierSchematicData,
} from '@/lib/voyage-dossier';
import type { PlannerAnchorage } from '@/types/planner';
import type { VoyageScenario } from '@/types/routing';

const RAW_EMOJI_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe('Voyage Printable Passage Dossier Compiler & Vector Schematic', () => {
  it('assembles all 6 printable dossier sections cleanly for Voyage B1 (Miami -> Toronto Seaway)', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B1_SCENARIO.defaultStartDateIso
    );
    const dossier = buildVoyageDossierData(
      VOYAGE_B1_SCENARIO,
      timeline,
      SUR_LA_MER_ENVELOPE
    );

    // 1. Cover & Vessel Specifications
    expect(dossier.coverAndVessel.title).toBe(VOYAGE_B1_SCENARIO.title);
    expect(dossier.coverAndVessel.totalDistanceNM).toBe(2620);
    expect(dossier.coverAndVessel.totalLocks).toBe(7);
    expect(dossier.coverAndVessel.overallVerdict).toBe('PASS');
    expect(dossier.coverAndVessel.disclaimer).toBe(MANDATORY_GPX_DISCLAIMER);
    expect(dossier.coverAndVessel.vessel.draftFt).toBe(SUR_LA_MER_ENVELOPE.draftFt);
    expect(dossier.coverAndVessel.vessel.operationalAirDraftFt).toBe(
      SUR_LA_MER_ENVELOPE.operationalAirDraftFt
    );
    expect(dossier.coverAndVessel.clearanceAudit.limitingBridgeFt).toBeCloseTo(116.5, 1);

    // 2. Vector Route Schematic data
    expect(dossier.routeSchematic.stops.length).toBeGreaterThanOrEqual(4);
    expect(dossier.routeSchematic.segments.length).toBe(timeline.legs.length);
    expect(Number.isFinite(dossier.routeSchematic.bounds.lonMin)).toBe(true);
    expect(Number.isFinite(dossier.routeSchematic.bounds.lonMax)).toBe(true);
    expect(Number.isFinite(dossier.routeSchematic.bounds.latMin)).toBe(true);
    expect(Number.isFinite(dossier.routeSchematic.bounds.latMax)).toBe(true);

    // 3. Itinerary, Fuel Ledger & Seaway 7-Lock Table
    expect(dossier.itinerary.legs.length).toBe(timeline.legs.length);
    expect(dossier.itinerary.fuelLedger.length).toBe(timeline.legs.length);
    expect(dossier.itinerary.lockTables.some((t) => t.id === 'st-lawrence-seaway')).toBe(
      true
    );
    const seawayTable = dossier.itinerary.lockTables.find(
      (t) => t.id === 'st-lawrence-seaway'
    );
    expect(seawayTable?.locks.length).toBe(7);

    // 4. Customs & Regulatory Clearance Ledger
    expect(dossier.regulatoryAndClearance.ledger.clearances.length).toBeGreaterThan(0);
    expect(dossier.regulatoryAndClearance.portClearanceFlags.length).toBe(
      dossier.routeSchematic.stops.length
    );

    // 5. Marine Weather, Provisioning (Inland RO disabled) & Port Dossiers
    expect(dossier.weatherAndProvisioning.provisioning.inlandRoDisabled).toBe(true);
    expect(dossier.weatherAndProvisioning.seasonalGates.length).toBe(timeline.legs.length);
    expect(dossier.weatherAndProvisioning.portDossiers.some((p) => p.nodeId === 'toronto')).toBe(
      true
    );

    // 6. VHF, Emergency & Crew-Change Airport Windows
    expect(dossier.commsAndCrewSwap.vhfDirectory.some((v) => v.channel.includes('VHF 14'))).toBe(
      true
    );
    expect(dossier.commsAndCrewSwap.emergencyProtocol.length).toBeGreaterThanOrEqual(4);
    expect(
      dossier.commsAndCrewSwap.crewChangeWindows.some((w) => w.iataCode === 'YYZ')
    ).toBe(true);
  });

  it('normalizes all 50 network ports cleanly (both 12 flagship ports and 38 network ports)', () => {
    expect(NAV_NODES.length).toBe(50);
    for (const node of NAV_NODES) {
      const entry = normalizePrintablePortDossier(node.id);
      expect(entry, `Normalized dossier missing for ${node.id}`).not.toBeNull();
      expect(entry?.nodeId).toBe(node.id);
      expect(entry?.formattedCoords.length).toBeGreaterThan(5);
      expect(entry?.vhfWorking.length).toBeGreaterThan(2);
      expect(entry?.chartRef.length).toBeGreaterThan(2);
    }

    const sb = normalizePrintablePortDossier('santa-barbara');
    const amalfi = normalizePrintablePortDossier('amalfi-italy');
    const toronto = normalizePrintablePortDossier('toronto');
    const montreal = normalizePrintablePortDossier('montreal');

    expect(sb?.isFlagshipPort).toBe(true);
    expect(sb?.airport?.iataCode).toBe('SBA');
    expect(amalfi?.isFlagshipPort).toBe(true);
    expect(amalfi?.airport?.iataCode).toBe('NAP');
    expect(toronto?.isFlagshipPort).toBe(false);
    expect(toronto?.airport?.iataCode).toBe('YYZ');
    expect(montreal?.isFlagshipPort).toBe(false);
    expect(montreal?.airport?.iataCode).toBe('YUL');
  });

  it('reflects Erie-Oswego 30-lock summary and Shoal-Draft 32 clearance profile accurately', () => {
    const surLaMerTl = computeVoyageTimeline(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B2_SCENARIO.defaultStartDateIso
    );
    const shoalTl = computeVoyageTimeline(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SHOAL_CRUISER_ENVELOPE,
      VOYAGE_B2_SCENARIO.defaultStartDateIso
    );

    const surLaMerDossier = buildVoyageDossierData(
      VOYAGE_B2_SCENARIO,
      surLaMerTl,
      SUR_LA_MER_ENVELOPE
    );
    const shoalDossier = buildVoyageDossierData(
      VOYAGE_B2_SCENARIO,
      shoalTl,
      SHOAL_CRUISER_ENVELOPE
    );

    expect(
      surLaMerDossier.itinerary.lockTables.some(
        (t) => t.id === 'erie-oswego-mast-down' && t.totalLocks === 30
      )
    ).toBe(true);
    expect(shoalDossier.coverAndVessel.vessel.draftFt).toBe(4.5);
    expect(shoalDossier.coverAndVessel.vessel.operationalAirDraftFt).toBe(44);
    expect(surLaMerDossier.coverAndVessel.vessel.draftFt).toBeGreaterThan(
      shoalDossier.coverAndVessel.vessel.draftFt
    );
  });

  it('includes toggled intermediate anchorages and crew custom pins in itinerary and schematic markers', () => {
    const customScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'fl-to-toronto-seaway-custom',
      corridorRefs: VOYAGE_B1_SCENARIO.corridorRefs.map((ref, idx) =>
        idx === 0
          ? {
              ...ref,
              anchorNightsAtDest: 3,
              selectedAnchorageIds: ['fuel-miami-to-charleston-fort-lauderdale-port-everglades'],
              intermediateNightsByStop: {
                'fuel-miami-to-charleston-fort-lauderdale-port-everglades': 1,
              },
            }
          : { ...ref }
      ),
    };

    const customPin: PlannerAnchorage = {
      id: 'custom-pin-b1-1',
      voyageId: 'fl-to-toronto-seaway',
      corridorId: VOYAGE_B1_SCENARIO.corridorRefs[0].edgeId,
      legNumber: 1,
      tier: 'custom',
      kind: 'anchorage',
      name: 'Cumberland Island Quiet Cove',
      shortName: 'Cumberland Cove',
      subtitle: 'Protected staging cove',
      lat: 30.85,
      lon: -81.45,
      formattedCoords: "30°51.0'N, 081°27.0'W",
      milepostNM: 120,
      zoneLabel: 'US East Coast',
      country: 'USA',
      depthFt: 14,
      vibeBadge: 'Quiet Anchorage',
      createdByHandle: 'skipper',
    };

    const tl = computeVoyageTimeline(
      customScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      customScenario.defaultStartDateIso
    );
    const dossier = buildVoyageDossierData(
      customScenario,
      tl,
      SUR_LA_MER_ENVELOPE,
      [customPin]
    );

    expect(dossier.routeSchematic.intermediateMarkers.some((m) => m.id === customPin.id)).toBe(
      true
    );
    expect(
      dossier.itinerary.legs[0].selectedIntermediateStops.some(
        (m) => m.id === customPin.id && m.isCustomPin
      )
    ).toBe(true);
    expect(dossier.itinerary.legs[0].anchorNightsAtDest).toBe(3);
  });

  it('builds canonical dossier URLs with scenario, start, vessel, and draft parameters', () => {
    const url = buildVoyageDossierUrl({
      scenarioIdOrSlug: 'fl-to-toronto-seaway',
      startDateIso: '2028-05-18T12:00:00Z',
      vesselId: 'shoal-cruiser-32',
      draftKey: 'draft-abc123',
    });
    expect(url).toContain('/voyages/dossier?');
    expect(url).toContain('scenario=fl-to-toronto-seaway');
    expect(url).toContain('start=2028-05-18');
    expect(url).toContain('vessel=shoal-cruiser');
    expect(url).toContain('draft=draft-abc123');
  });

  it('projects antimeridian-crossing routes cleanly with zero NaN, Infinity, or raw emojis', () => {
    const datelineSchematic: DossierSchematicData = {
      stops: [
        {
          order: 1,
          nodeId: 'nadi',
          name: 'Denarau, Fiji',
          shortName: 'Fiji',
          lat: -17.77,
          lon: 177.38,
          kind: 'port',
          isOrigin: true,
          isDestination: false,
          isLayover: false,
          isLockOrChoke: false,
        },
        {
          order: 2,
          nodeId: 'pago',
          name: 'Pago Pago',
          shortName: 'Samoa',
          lat: -14.27,
          lon: -170.7,
          kind: 'port',
          isOrigin: false,
          isDestination: true,
          isLayover: false,
          isLockOrChoke: false,
        },
      ],
      segments: [
        {
          legIndex: 0,
          edgeId: 'fiji-to-samoa',
          corridorName: 'Fiji to Samoa Dateline Track',
          waterType: 'ocean',
          verdict: 'PASS',
          distanceNM: 680,
          waypoints: [
            [177.38, -17.77],
            [-170.7, -14.27],
          ],
          antimeridianSegments: [
            [
              [177.38, -17.77],
              [180, -16.1],
            ],
            [
              [-180, -16.1],
              [-170.7, -14.27],
            ],
          ],
        },
      ],
      intermediateMarkers: [],
      bounds: {
        lonMin: 174,
        lonMax: 193,
        latMin: -22,
        latMax: -10,
        crossesAntimeridian: true,
      },
    };

    const [xEast, yEast] = projectSchematicCoordinate(177.38, -17.77, datelineSchematic.bounds);
    const [xWest, yWest] = projectSchematicCoordinate(-170.7, -14.27, datelineSchematic.bounds);
    expect(Number.isFinite(xEast) && Number.isFinite(yEast)).toBe(true);
    expect(Number.isFinite(xWest) && Number.isFinite(yWest)).toBe(true);
    expect(xWest).toBeGreaterThan(xEast);

    const svgMarkup = renderToStaticMarkup(
      React.createElement(VoyageRouteSchematicSvg, {
        title: 'South Pacific Dateline Crossing',
        originName: 'Denarau, Fiji',
        destinationName: 'Pago Pago',
        totalDistanceNM: 680,
        schematic: datelineSchematic,
      })
    );

    expect(svgMarkup).toContain('<svg');
    expect(svgMarkup).toContain('role="img"');
    expect(svgMarkup).not.toContain('NaN');
    expect(svgMarkup).not.toContain('Infinity');
    expect(RAW_EMOJI_REGEX.test(svgMarkup)).toBe(false);
  });

  it('renders VoyageDossierPrintClient via unmocked SSR with 0 <main> tags, 0 NaN, 0 raw emojis, and all 6 sections', () => {
    const html = renderToStaticMarkup(
      React.createElement(VoyageDossierPrintClient, {
        initialScenario: VOYAGE_A2_SCENARIO,
        initialStartDateIso: VOYAGE_A2_SCENARIO.defaultStartDateIso,
        initialVesselKey: 'sur-la-mer',
      })
    );

    expect(html).not.toMatch(/<main\b/i);
    expect(html).toContain('<article');
    expect(html).toContain('<svg');
    expect(html).toContain('role="img"');
    expect(html).toContain('SECTION 01');
    expect(html).toContain('SECTION 02');
    expect(html).toContain('SECTION 03');
    expect(html).toContain('SECTION 04');
    expect(html).toContain('SECTION 05');
    expect(html).toContain('SECTION 06');
    expect(html).toContain(MANDATORY_GPX_DISCLAIMER);
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('Infinity');
    expect(RAW_EMOJI_REGEX.test(html)).toBe(false);

    // Also verify flagship scenario compiles cleanly with Panama lock table
    const flagshipTl = computeVoyageTimeline(
      FLAGSHIP_VOYAGE_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      FLAGSHIP_VOYAGE_SCENARIO.defaultStartDateIso
    );
    const flagshipDossier = buildVoyageDossierData(
      FLAGSHIP_VOYAGE_SCENARIO,
      flagshipTl,
      SUR_LA_MER_ENVELOPE
    );
    expect(flagshipDossier.itinerary.lockTables.some((t) => t.id === 'panama-canal')).toBe(
      true
    );
  });

  it('emits zero Unicode emojis (including Regional Indicator flags) across all 50 port dossiers and all 9 curated presets', () => {
    expect(NAV_NODES.length).toBe(50);
    for (const node of NAV_NODES) {
      const entry = normalizePrintablePortDossier(node.id);
      expect(entry).not.toBeNull();
      const serialized = JSON.stringify(entry);
      expect(
        RAW_EMOJI_REGEX.test(serialized),
        `Raw emoji found in normalized port dossier for ${node.id}: ${entry?.regionLabel}`
      ).toBe(false);
    }

    const amalfi = normalizePrintablePortDossier('amalfi-italy');
    expect(amalfi?.regionLabel).not.toContain('🇮🇹');
    expect(amalfi?.regionLabel).toContain('Campania, Italy');

    expect(CURATED_VOYAGE_PRESETS.length).toBe(9);
    for (const preset of CURATED_VOYAGE_PRESETS) {
      const tl = computeVoyageTimeline(
        preset,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        SUR_LA_MER_ENVELOPE,
        preset.defaultStartDateIso
      );
      const dossier = buildVoyageDossierData(preset, tl, SUR_LA_MER_ENVELOPE);
      expect(
        RAW_EMOJI_REGEX.test(JSON.stringify(dossier)),
        `Raw emoji found in compiled dossier for preset ${preset.id}`
      ).toBe(false);
    }
  });

  it('filters out-of-range custom pin coordinates and clamps schematic bounds & longitude ticks safely', () => {
    const outOfRangePins: PlannerAnchorage[] = [
      {
        id: 'pin-oor-high',
        voyageId: VOYAGE_B1_SCENARIO.id,
        corridorId: VOYAGE_B1_SCENARIO.corridorRefs[0].edgeId,
        legNumber: 1,
        tier: 'custom',
        kind: 'anchorage',
        name: 'Mars Cove',
        shortName: 'Mars',
        subtitle: 'Out of range high',
        lat: 500,
        lon: 999,
        formattedCoords: 'invalid',
        milepostNM: 10,
        zoneLabel: 'Test',
        country: 'USA',
      },
      {
        id: 'pin-oor-low',
        voyageId: VOYAGE_B1_SCENARIO.id,
        corridorId: VOYAGE_B1_SCENARIO.corridorRefs[0].edgeId,
        legNumber: 1,
        tier: 'custom',
        kind: 'anchorage',
        name: 'Antarctica Deep',
        shortName: 'Deep',
        subtitle: 'Out of range low',
        lat: -200,
        lon: -500,
        formattedCoords: 'invalid',
        milepostNM: 20,
        zoneLabel: 'Test',
        country: 'USA',
      },
    ];

    const tl = computeVoyageTimeline(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B1_SCENARIO.defaultStartDateIso
    );
    const dossier = buildVoyageDossierData(
      VOYAGE_B1_SCENARIO,
      tl,
      SUR_LA_MER_ENVELOPE,
      outOfRangePins
    );

    expect(dossier.routeSchematic.intermediateMarkers).toHaveLength(0);
    expect(dossier.routeSchematic.bounds.lonMin).toBeGreaterThanOrEqual(-180);
    expect(dossier.routeSchematic.bounds.lonMax).toBeLessThanOrEqual(180);
    expect(dossier.routeSchematic.bounds.latMin).toBeGreaterThanOrEqual(-80);
    expect(dossier.routeSchematic.bounds.latMax).toBeLessThanOrEqual(82);

    const svgMarkup = renderToStaticMarkup(
      React.createElement(VoyageRouteSchematicSvg, {
        title: VOYAGE_B1_SCENARIO.title,
        originName: 'Miami',
        destinationName: 'Toronto',
        totalDistanceNM: dossier.coverAndVessel.totalDistanceNM,
        schematic: dossier.routeSchematic,
      })
    );
    expect(svgMarkup).not.toContain('315°W');
    expect(svgMarkup).not.toContain('195°W');
    expect(svgMarkup).not.toContain('NaN');
    expect(svgMarkup).not.toContain('Infinity');
  });

  it('guards non-finite SVG bounds and non-finite totalDistanceNM with zero Infinity or NaN output', () => {
    const degenerateSchematic: DossierSchematicData = {
      stops: [
        {
          order: 1,
          nodeId: 'miami',
          name: 'Miami, FL',
          shortName: 'Miami',
          lat: 25.77,
          lon: -80.19,
          kind: 'port',
          isOrigin: true,
          isDestination: true,
          isLayover: false,
          isLockOrChoke: false,
        },
      ],
      segments: [],
      intermediateMarkers: [],
      bounds: {
        lonMin: Number.NEGATIVE_INFINITY,
        lonMax: Number.POSITIVE_INFINITY,
        latMin: Number.NaN,
        latMax: Number.POSITIVE_INFINITY,
        crossesAntimeridian: false,
      },
    };

    const svgMarkup = renderToStaticMarkup(
      React.createElement(VoyageRouteSchematicSvg, {
        title: 'Degenerate Bounds Test',
        originName: 'Miami',
        destinationName: 'Miami',
        totalDistanceNM: Number.NaN,
        schematic: degenerateSchematic,
      })
    );

    expect(svgMarkup).toContain('<svg');
    expect(svgMarkup).not.toContain('Infinity');
    expect(svgMarkup).not.toContain('NaN');
  });

  it('sanitizes NaN and prototype-colliding keys in intermediateNightsByStop and aligns corridorRefs after unknown edgeId', () => {
    const validRef = VOYAGE_B1_SCENARIO.corridorRefs[0];
    const validEdge = CORRIDOR_EDGE_MAP.get(validRef.edgeId)!;
    const catalog = getCorridorAnchorageCatalog(validEdge, [], validEdge.toNodeId);
    expect(catalog.length).toBeGreaterThan(0);
    const curatedStopId = catalog[0].id;
    const scenarioWithUnknownEdge: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'adversarial-edge-nights-test',
      corridorRefs: [
        { edgeId: 'nonexistent-ghost-edge', direction: 'forward' },
        {
          ...validRef,
          selectedAnchorageIds: [curatedStopId],
          intermediateNightsByStop: {
            [curatedStopId]: Number.NaN,
          },
        },
      ],
    };

    const protoPin: PlannerAnchorage = {
      id: 'toString',
      voyageId: scenarioWithUnknownEdge.id,
      corridorId: validRef.edgeId,
      legNumber: 2,
      tier: 'custom',
      kind: 'anchorage',
      name: 'Prototype Pin',
      shortName: 'Proto',
      subtitle: 'Edge case pin id',
      lat: 26.5,
      lon: -80.0,
      formattedCoords: "26°30.0'N, 080°00.0'W",
      milepostNM: 40,
      zoneLabel: 'US East Coast',
      country: 'USA',
    };

    const tl = computeVoyageTimeline(
      scenarioWithUnknownEdge,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      scenarioWithUnknownEdge.defaultStartDateIso
    );
    expect(tl.legs).toHaveLength(1);
    expect(tl.legs[0].legIndex).toBe(1);

    const dossier = buildVoyageDossierData(
      scenarioWithUnknownEdge,
      tl,
      SUR_LA_MER_ENVELOPE,
      [protoPin]
    );

    const markers = dossier.itinerary.legs[0].selectedIntermediateStops;
    expect(markers.some((m) => m.id === curatedStopId)).toBe(true);
    expect(markers.some((m) => m.id === 'toString')).toBe(true);
    for (const marker of markers) {
      expect(typeof marker.nights).toBe('number');
      expect(Number.isFinite(marker.nights)).toBe(true);
      expect(marker.nights).toBe(0);
    }
  });

  it('handles sessionStorage SecurityError, oversized >256KB payloads, prototype keys, and malformed drafts without throwing', () => {
    const originalWindow = globalThis.window;
    try {
      // 1. Restricted window.sessionStorage getter throwing SecurityError
      const restrictedWindow = {};
      Object.defineProperty(restrictedWindow, 'sessionStorage', {
        get() {
          throw new DOMException('Access is denied.', 'SecurityError');
        },
      });
      Object.defineProperty(globalThis, 'window', {
        value: restrictedWindow,
        configurable: true,
        writable: true,
      });

      expect(
        saveVoyageDossierDraft({
          scenario: VOYAGE_B1_SCENARIO,
          startDateIso: '2028-05-15',
          vesselKey: 'sur-la-mer',
          createdAtIso: '2028-01-01T00:00:00.000Z',
        })
      ).toBeNull();
      expect(loadVoyageDossierDraft('draft-any')).toBeNull();

      // 2. Mock in-memory sessionStorage for malformed, >256KB, __proto__, and valid round-trip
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
        writable: true,
      });

      // Valid round-trip
      const savedToken = saveVoyageDossierDraft({
        scenario: VOYAGE_B1_SCENARIO,
        startDateIso: '2028-05-15',
        vesselKey: 'shoal-cruiser',
        createdAtIso: '2028-01-01T00:00:00.000Z',
      });
      expect(savedToken).toMatch(/^draft-/);
      const loadedValid = loadVoyageDossierDraft(savedToken!);
      expect(loadedValid?.scenario.id).toBe(VOYAGE_B1_SCENARIO.id);
      expect(loadedValid?.vesselKey).toBe('shoal-cruiser');

      // Malformed partial payload (non-string startDateIso, missing scenario.id)
      store.set(
        `${DOSSIER_DRAFT_STORAGE_PREFIX}bad-partial`,
        JSON.stringify({ scenario: { corridorRefs: [] }, startDateIso: 12345 })
      );
      expect(loadVoyageDossierDraft('bad-partial')).toBeNull();

      // Malformed corridorRefs elements and null layovers
      store.set(
        `${DOSSIER_DRAFT_STORAGE_PREFIX}bad-refs`,
        JSON.stringify({
          scenario: {
            id: 'x',
            title: 'x',
            originNodeId: 'miami',
            destinationNodeId: 'toronto',
            corridorRefs: [null, 42, {}],
            layovers: null,
          },
          startDateIso: '2028-05-15',
        })
      );
      expect(loadVoyageDossierDraft('bad-refs')).toBeNull();

      // Oversized > 256 KB payload
      const hugePayload = JSON.stringify({
        scenario: { ...VOYAGE_B1_SCENARIO, tagline: 'A'.repeat(270_000) },
        startDateIso: '2028-05-15',
      });
      expect(hugePayload.length).toBeGreaterThan(256_000);
      store.set(`${DOSSIER_DRAFT_STORAGE_PREFIX}oversized`, hugePayload);
      expect(loadVoyageDossierDraft('oversized')).toBeNull();

      // Prototype-key injection payload (__proto__ / constructor)
      const protoPayload =
        '{"__proto__":{"polluted":true},"scenario":{"id":"s1","title":"T","originNodeId":"miami","destinationNodeId":"toronto","corridorRefs":[],"layovers":[]},"startDateIso":"2028-05-15"}';
      store.set(`${DOSSIER_DRAFT_STORAGE_PREFIX}proto-attack`, protoPayload);
      expect(loadVoyageDossierDraft('proto-attack')).toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it('omits impossible calendar dates in buildVoyageDossierUrl while keeping valid dates', () => {
    expect(buildVoyageDossierUrl({ startDateIso: '2028-02-30' })).toBe('/voyages/dossier');
    expect(buildVoyageDossierUrl({ startDateIso: '9999-99-99' })).toBe('/voyages/dossier');
    expect(buildVoyageDossierUrl({ startDateIso: '2028-02-29' })).toBe(
      '/voyages/dossier?start=2028-02-29'
    );
  });

  it('honors hasExplicitStartParam and hasExplicitVesselParam precedence during remote saved-scenario hydration', () => {
    const fetched: RemoteSavedScenarioPayload = {
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'crew-summer-seaway',
      title: 'Crew Summer Seaway 2028',
      vesselProfileId: 'jeanneau-so-49',
      originNodeId: VOYAGE_B1_SCENARIO.originNodeId,
      destinationNodeId: VOYAGE_B1_SCENARIO.destinationNodeId,
      corridorRefs: VOYAGE_B1_SCENARIO.corridorRefs,
      layovers: VOYAGE_B1_SCENARIO.layovers,
      startDate: '2028-07-10',
    };

    // Case 1: No explicit ?start= or ?vessel= -> adopts saved scenario startDate & vesselProfileId
    const withoutExplicit = resolveRemoteDossierHydration({
      fetched: { ...fetched, vesselProfileId: 'shoal-cruiser-32' },
      currentStartDateIso: VOYAGE_A2_SCENARIO.defaultStartDateIso,
      currentVesselKey: 'sur-la-mer',
      hasExplicitStartParam: false,
      hasExplicitVesselParam: false,
    });
    expect(withoutExplicit.nextStartDateIso).toBe('2028-07-10');
    expect(withoutExplicit.nextVesselKey).toBe('shoal-cruiser');

    // Case 2: Explicit ?start= and ?vessel= -> preserves URL overrides over saved scenario defaults
    const withExplicit = resolveRemoteDossierHydration({
      fetched,
      currentStartDateIso: '2028-09-01',
      currentVesselKey: 'shoal-cruiser',
      hasExplicitStartParam: true,
      hasExplicitVesselParam: true,
    });
    expect(withExplicit.nextStartDateIso).toBe('2028-09-01');
    expect(withExplicit.nextVesselKey).toBe('shoal-cruiser');
  });

  it('detects modified variant nights, adjusted layovers, and Pathfinder drafts while omitting drafts for unmodified routes', () => {
    // Unmodified curated preset -> false
    expect(
      shouldPersistDossierDraft({
        scenario: VOYAGE_B1_SCENARIO,
        referenceMatch: VOYAGE_B1_SCENARIO,
      })
    ).toBe(false);

    // Unmodified variant -> false
    const variantA3 = getVariantScenarioById('variant-a3-sb-to-toronto-erie');
    expect(variantA3).toBeDefined();
    expect(
      shouldPersistDossierDraft({
        scenario: variantA3!,
        referenceMatch: variantA3!,
      })
    ).toBe(false);

    // Unmodified saved scenario (UUID with persisted anchorNightsAtDest > 0) -> false
    const savedScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: '22222222-2222-4222-8222-222222222222',
      corridorRefs: VOYAGE_B1_SCENARIO.corridorRefs.map((ref, idx) =>
        idx === 0 ? { ...ref, anchorNightsAtDest: 4 } : { ...ref }
      ),
    };
    expect(
      shouldPersistDossierDraft({
        scenario: savedScenario,
        referenceMatch: {
          corridorRefs: savedScenario.corridorRefs,
          layovers: savedScenario.layovers,
        },
      })
    ).toBe(false);

    // Edited variant anchor nights (keeps variant-* ID since isCuratedPreset is false) -> true
    const editedVariantA3: VoyageScenario = {
      ...variantA3!,
      corridorRefs: variantA3!.corridorRefs.map((ref, idx) =>
        idx === 0 ? { ...ref, anchorNightsAtDest: (ref.anchorNightsAtDest ?? 0) + 5 } : { ...ref }
      ),
    };
    expect(
      shouldPersistDossierDraft({
        scenario: editedVariantA3,
        referenceMatch: variantA3!,
      })
    ).toBe(true);

    // Adjusted layover resume month/day on curated preset (preserves preset ID) -> true
    expect(VOYAGE_C1_SCENARIO.layovers.length).toBeGreaterThan(0);
    const currentResumeMonth = VOYAGE_C1_SCENARIO.layovers[0].targetResumeMonthIndex;
    const adjustedLayoverPreset = buildScenarioWithAdjustedLayover(
      VOYAGE_C1_SCENARIO,
      (currentResumeMonth + 1) % 12,
      20
    );
    expect(adjustedLayoverPreset.id).toBe(VOYAGE_C1_SCENARIO.id);
    expect(
      shouldPersistDossierDraft({
        scenario: adjustedLayoverPreset,
        referenceMatch: VOYAGE_C1_SCENARIO,
      })
    ).toBe(true);

    // Pathfinder dyn-* route -> true
    const pathfinderScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'dyn-miami-to-toronto-1',
    };
    expect(
      shouldPersistDossierDraft({
        scenario: pathfinderScenario,
        referenceMatch: pathfinderScenario,
      })
    ).toBe(true);

    // Non-empty viaNodeIds -> true
    expect(
      shouldPersistDossierDraft({
        scenario: VOYAGE_B1_SCENARIO,
        referenceMatch: VOYAGE_B1_SCENARIO,
        viaNodeIds: ['charleston'],
      })
    ).toBe(true);

    // Transient -layover- ID -> true
    const layoverSwitchScenario: VoyageScenario = {
      ...VOYAGE_C1_SCENARIO,
      id: 'gibraltar-to-toronto-layover-st-martin',
    };
    expect(
      shouldPersistDossierDraft({
        scenario: layoverSwitchScenario,
        referenceMatch: layoverSwitchScenario,
      })
    ).toBe(true);

    // Missing referenceMatch -> true
    expect(
      shouldPersistDossierDraft({
        scenario: savedScenario,
        referenceMatch: null,
      })
    ).toBe(true);
  });

  it('rejects tampered draft layovers missing required LayoverBlock fields while preserving valid layover drafts', () => {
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
        writable: true,
      });

      // Tampered layovers missing recommendedHarbors & targetResumeMonthIndex -> rejected (null)
      store.set(
        `${DOSSIER_DRAFT_STORAGE_PREFIX}tampered-layover-missing-harbors`,
        JSON.stringify({
          scenario: {
            ...VOYAGE_B1_SCENARIO,
            layovers: [{ nodeId: 'miami' }],
          },
          startDateIso: '2028-05-15',
          vesselKey: 'sur-la-mer',
          createdAtIso: '2028-01-01T00:00:00.000Z',
        })
      );
      expect(loadVoyageDossierDraft('tampered-layover-missing-harbors')).toBeNull();

      // Tampered layover with non-array recommendedHarbors -> rejected (null)
      store.set(
        `${DOSSIER_DRAFT_STORAGE_PREFIX}tampered-layover-bad-harbors`,
        JSON.stringify({
          scenario: {
            ...VOYAGE_B1_SCENARIO,
            layovers: [
              {
                nodeId: 'miami',
                targetResumeMonthIndex: 4,
                recommendedHarbors: 'Miami Beach Marina',
              },
            ],
          },
          startDateIso: '2028-05-15',
        })
      );
      expect(loadVoyageDossierDraft('tampered-layover-bad-harbors')).toBeNull();

      // Valid scenario with full LayoverBlock (VOYAGE_C1_SCENARIO) -> accepted
      const validLayoverToken = saveVoyageDossierDraft({
        scenario: VOYAGE_C1_SCENARIO,
        startDateIso: VOYAGE_C1_SCENARIO.defaultStartDateIso,
        vesselKey: 'sur-la-mer',
        createdAtIso: '2028-01-01T00:00:00.000Z',
      });
      expect(validLayoverToken).toMatch(/^draft-/);
      const loadedLayover = loadVoyageDossierDraft(validLayoverToken!);
      expect(loadedLayover?.scenario.id).toBe(VOYAGE_C1_SCENARIO.id);
      expect(loadedLayover?.scenario.layovers.length).toBe(VOYAGE_C1_SCENARIO.layovers.length);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it('renders curated anchorages, vessel-fit summaries, bottom labels, and anchorage-first ordering in Section 5', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_GREENLAND_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_GREENLAND_SCENARIO.defaultStartDateIso
    );
    const dossier = buildVoyageDossierData(
      VOYAGE_GREENLAND_SCENARIO,
      timeline,
      SUR_LA_MER_ENVELOPE
    );

    const barHarbor = dossier.weatherAndProvisioning.portDossiers.find(
      (p) => p.nodeId === 'bar-harbor-maine'
    );
    const qaqortoq = dossier.weatherAndProvisioning.portDossiers.find(
      (p) => p.nodeId === 'qaqortoq-greenland'
    );
    const nuuk = dossier.weatherAndProvisioning.portDossiers.find(
      (p) => p.nodeId === 'nuuk-greenland'
    );

    expect(barHarbor?.primaryBerthingMode).toBe('anchorage-first');
    expect(qaqortoq?.primaryBerthingMode).toBe('anchorage-first');
    expect(nuuk?.primaryBerthingMode).toBe('anchorage-first');
    expect(barHarbor?.anchorages.length).toBeGreaterThanOrEqual(2);
    expect(qaqortoq?.anchorages.length).toBeGreaterThanOrEqual(2);
    expect(nuuk?.anchorages.length).toBeGreaterThanOrEqual(2);

    for (const hub of [barHarbor!, qaqortoq!, nuuk!]) {
      for (const anch of hub.anchorages) {
        expect(anch.fitVerdictLabel).toBeTruthy();
        expect(anch.anchorageProfile).toBeTruthy();
        expect(anch.skipperTip).toBeTruthy();
      }
    }

    // Flagship port normalization also enriches anchorages with live vessel-fit verdict labels
    const flagshipAmalfi = normalizePrintablePortDossier('amalfi-italy');
    expect(flagshipAmalfi?.anchorages.length).toBeGreaterThan(0);
    for (const anch of flagshipAmalfi!.anchorages) {
      expect(anch.fitVerdictLabel).toBeTruthy();
    }

    // SSR render of printable dossier for Greenland scenario (includes 3 anchorage-first hubs + 2 marina hubs)
    const html = renderToStaticMarkup(
      React.createElement(VoyageDossierPrintClient, {
        initialScenario: VOYAGE_GREENLAND_SCENARIO,
        initialStartDateIso: VOYAGE_GREENLAND_SCENARIO.defaultStartDateIso,
        initialVesselKey: 'sur-la-mer',
      })
    );

    const decodedHtml = html
      .replace(/&amp;/g, '&')
      .replace(/&#x27;/g, "'")
      .replace(/&quot;/g, '"');

    // Heading updated to include Anchorages
    expect(decodedHtml).toContain('NORMALIZED PORT, MARINA & ANCHORAGE REFERENCE SHEETS');

    // Every port anchorage name, depth, fit verdict label, and skipper tip renders in Section 5
    for (const pd of dossier.weatherAndProvisioning.portDossiers) {
      for (const anch of pd.anchorages) {
        expect(decodedHtml).toContain(anch.name);
        if (typeof anch.depthFt === 'number') {
          expect(decodedHtml).toContain(`${anch.depthFt} ft`);
        }
        expect(decodedHtml).toContain(anch.fitVerdictLabel!);
        if (anch.skipperTip) {
          expect(decodedHtml).toContain(anch.skipperTip.slice(0, 28));
        }
      }
    }

    // Strict printable invariants: 0 <main>, 0 NaN, 0 undefined, 0 raw emojis, 0 border-l-4, 0 duplicate VHF
    expect(html).not.toContain('VHF VHF');

    // Anchorage-first hubs (Bar Harbor, Qaqortoq, Nuuk) render Curated Anchorages ABOVE Nearby Quays, Moorings & Service Harbors
    for (const hub of [barHarbor!, qaqortoq!, nuuk!]) {
      const cardMarker = `data-port-card="${hub.nodeId}"`;
      const cardStart = html.indexOf(cardMarker);
      expect(cardStart, `Missing port card marker for ${hub.nodeId}`).toBeGreaterThan(-1);
      const nextCardIdx = html.indexOf('data-port-card="', cardStart + cardMarker.length);
      const cardHtml = nextCardIdx > -1 ? html.slice(cardStart, nextCardIdx) : html.slice(cardStart);

      const anchIdx = cardHtml.indexOf('Curated Anchorages');
      const marinaIdx = cardHtml.indexOf('Nearby Quays, Moorings &amp; Service Harbors');
      expect(anchIdx, `${hub.nodeId} missing Curated Anchorages`).toBeGreaterThan(-1);
      expect(marinaIdx, `${hub.nodeId} missing relabeled marinas block`).toBeGreaterThan(-1);
      expect(anchIdx, `${hub.nodeId} should render anchorages above marinas`).toBeLessThan(marinaIdx);
    }

    // Marina-hub port (Halifax) keeps Top Marinas above Curated Anchorages
    const halifaxMarker = 'data-port-card="halifax"';
    const halifaxStart = html.indexOf(halifaxMarker);
    expect(halifaxStart).toBeGreaterThan(-1);
    const halifaxNext = html.indexOf('data-port-card="', halifaxStart + halifaxMarker.length);
    const halifaxHtml = halifaxNext > -1 ? html.slice(halifaxStart, halifaxNext) : html.slice(halifaxStart);
    expect(halifaxHtml.indexOf('Top Marinas')).toBeGreaterThan(-1);
    expect(halifaxHtml.indexOf('Curated Anchorages')).toBeGreaterThan(halifaxHtml.indexOf('Top Marinas'));

    // Strict printable invariants: 0 <main>, 0 NaN, 0 undefined, 0 raw emojis, 0 border-l-4
    expect(html).not.toMatch(/<main\b/i);
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('border-l-4');
    expect(RAW_EMOJI_REGEX.test(html)).toBe(false);
  });
});
