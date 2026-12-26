import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SHOAL_CRUISER_ENVELOPE } from '@/components/voyages/VesselCompatibilityRibbon';
import VoyageDossierPrintClient from '@/components/voyages/VoyageDossierPrintClient';
import VoyageRouteSchematicSvg, {
  projectSchematicCoordinate,
} from '@/components/voyages/VoyageRouteSchematicSvg';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP, NAV_NODES } from '@/data/network/nodes';
import {
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
} from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import { MANDATORY_GPX_DISCLAIMER } from '@/lib/nautical-gpx';
import {
  buildVoyageDossierData,
  buildVoyageDossierUrl,
  normalizePrintablePortDossier,
  type DossierSchematicData,
} from '@/lib/voyage-dossier';
import type { PlannerAnchorage } from '@/types/planner';
import type { VoyageScenario } from '@/types/routing';

const RAW_EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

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

  it('normalizes all 34 network ports cleanly (both 12 flagship ports and 22 network ports)', () => {
    expect(NAV_NODES.length).toBe(34);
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
});
