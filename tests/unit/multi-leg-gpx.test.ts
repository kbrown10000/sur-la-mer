import { describe, it, expect } from 'vitest';
import {
  MANDATORY_GPX_DISCLAIMER,
  generateMultiLegVoyageGpx,
  generateMultiLegFloatPlanText,
  getVoyageGpxFilename,
  formatDDM,
} from '@/lib/nautical-gpx';
import {
  CURATED_VOYAGE_PRESETS,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
} from '@/data/network/voyage-presets';
import { CORRIDOR_EDGES, CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODES, NAV_NODE_MAP } from '@/data/network/nodes';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import { computeVoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import { getCorridorAnchorageCatalog } from '@/lib/voyage-customizer';
import type { CorridorEdge, NavNode, VoyageScenario } from '@/types/routing';

describe('Multi-Leg GPX 1.1 & Float Plan Exporter', () => {
  const fixedDate = new Date('2026-12-24T12:00:00.000Z');

  it('emits strict Topografix GPX 1.1 element order (<metadata> -> <wpt> -> <rte> -> <extensions>) with xmlns:surLaMer and disclaimer', () => {
    const xml = generateMultiLegVoyageGpx(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('version="1.1"');
    expect(xml).toContain('xmlns="http://www.topografix.com/GPX/1/1"');
    expect(xml).toContain('xmlns:surLaMer="https://surlamer.voyage/ns/gpx/1"');
    expect(xml).toContain(MANDATORY_GPX_DISCLAIMER);
    expect(xml).toContain('<time>2026-12-24T12:00:00.000Z</time>');
    expect(xml).toContain('<bounds minlat=');
    expect(xml).toContain('</gpx>');

    const idxMeta = xml.indexOf('<metadata>');
    const idxMetaClose = xml.indexOf('</metadata>');
    const idxFirstWpt = xml.indexOf('<wpt ');
    const idxLastWptClose = xml.lastIndexOf('</wpt>');
    const idxFirstRte = xml.indexOf('<rte>');
    const idxLastRteClose = xml.lastIndexOf('</rte>');
    const idxExt = xml.indexOf('<extensions>');
    const idxExtClose = xml.indexOf('</extensions>');

    expect(idxMeta).toBeGreaterThan(0);
    expect(idxMetaClose).toBeGreaterThan(idxMeta);
    expect(idxFirstWpt).toBeGreaterThan(idxMetaClose);
    expect(idxFirstRte).toBeGreaterThan(idxLastWptClose);
    expect(idxExt).toBeGreaterThan(idxLastRteClose);
    expect(idxExtClose).toBeGreaterThan(idxExt);

    // Every corridor leg produces an ordered <rte> block
    const rteMatches = xml.match(/<rte>/g) ?? [];
    expect(rteMatches.length).toBe(VOYAGE_B1_SCENARIO.corridorRefs.length);

    // Custom extensions populate vessel & scenario telemetry
    expect(xml).toContain('<surLaMer:scenarioId>fl-to-toronto-seaway</surLaMer:scenarioId>');
    expect(xml).toContain('<surLaMer:operationalAirDraftFt>67</surLaMer:operationalAirDraftFt>');
    expect(xml).toContain('<surLaMer:draftFt>7.08</surLaMer:draftFt>');
    expect(xml).toContain(`<surLaMer:totalCorridors>${VOYAGE_B1_SCENARIO.corridorRefs.length}</surLaMer:totalCorridors>`);
  });

  it('accepts BOTH arrays (CorridorEdge[], NavNode[]) AND ReadonlyMaps interchangeably with identical output', () => {
    const fromArrays = generateMultiLegVoyageGpx(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGES,
      NAV_NODES,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    const fromMaps = generateMultiLegVoyageGpx(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    expect(fromArrays).toBe(fromMaps);
  });

  it('generates valid GPX 1.1 across all 9 curated presets with layovers, locks, fuel stops, and smooth ±180° Fiji antimeridian crossing', () => {
    expect(CURATED_VOYAGE_PRESETS).toHaveLength(9);

    for (const preset of CURATED_VOYAGE_PRESETS) {
      const xml = generateMultiLegVoyageGpx(
        preset,
        CORRIDOR_EDGES,
        NAV_NODES,
        SUR_LA_MER_ENVELOPE,
        fixedDate
      );

      expect(xml).toContain('<gpx version="1.1"');
      expect(xml).toContain('</gpx>');
      expect(xml).toContain(MANDATORY_GPX_DISCLAIMER);
      expect(xml).not.toContain('NaN');
      expect(xml).not.toContain('Infinity');

      const rteCount = (xml.match(/<rte>/g) ?? []).length;
      expect(rteCount).toBe(preset.corridorRefs.length);
      expect(xml).toContain(`<surLaMer:layoverCount>${preset.layovers.length}</surLaMer:layoverCount>`);
    }

    // Explicit antimeridian verification for sb-to-south-pacific (Tahiti -149.57°W -> Fiji +177.381°E)
    const pacificPreset = CURATED_VOYAGE_PRESETS.find((p) => p.id === 'sb-to-south-pacific')!;
    expect(pacificPreset).toBeDefined();
    const pacificXml = generateMultiLegVoyageGpx(
      pacificPreset,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    const pacificRteBlocks = pacificXml.match(/<rte>[\s\S]*?<\/rte>/g) ?? [];
    expect(pacificRteBlocks).toHaveLength(4);
    const fijiLegBlock = pacificRteBlocks[pacificRteBlocks.length - 1];
    const fijiRtePts = [...fijiLegBlock.matchAll(/<rtept lat="([^"]+)" lon="([^"]+)">/g)].map(
      (m) => ({ lat: Number(m[1]), lon: Number(m[2]) })
    );
    expect(fijiRtePts.length).toBeGreaterThanOrEqual(6);
    expect(fijiRtePts[0].lon).toBeCloseTo(-149.57, 2);
    expect(fijiRtePts[fijiRtePts.length - 1].lon).toBeCloseTo(177.381, 2);
    // Crossing step between -179°W and +179°E spans smoothly across ±180° (shortest arc = 2°), never across Greenwich
    let sawDatelineCross = false;
    for (let i = 0; i < fijiRtePts.length - 1; i += 1) {
      const a = fijiRtePts[i].lon;
      const b = fijiRtePts[i + 1].lon;
      if (a < -170 && b > 170) {
        sawDatelineCross = true;
        const wrappedStep = Math.abs(b - (a + 360));
        expect(wrappedStep).toBeLessThan(10);
      }
      expect(Math.abs(a)).toBeGreaterThan(140);
    }
    expect(sawDatelineCross).toBe(true);

    // Voyage C1 includes St. Martin winter layover annotation in waypoint metadata
    const c1Xml = generateMultiLegVoyageGpx(
      VOYAGE_C1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    expect(c1Xml).toContain('[Layover Hub]');
    expect(c1Xml).toContain('winter-ice-closure');
    expect(c1Xml).toContain('Tadoussac');

    // Voyage B1 includes St. Lawrence lock/choke & fuel stop waypoints with DDM formatting
    const b1Xml = generateMultiLegVoyageGpx(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    expect(b1Xml).toContain('Lock/Choke:');
    expect(b1Xml).toContain('Fuel Stop: Trois-Rivières');
    const torontoNode = NAV_NODE_MAP.get('toronto')!;
    expect(b1Xml).toContain(formatDDM(torontoNode.lat, torontoNode.lon).replace(/'/g, '&apos;'));
  });

  it('reverses corridor waypoints and swaps from/to cleanly when direction === "reverse"', () => {
    const edge = CORRIDOR_EDGE_MAP.get('kingston-to-toronto')!;
    const reverseScenario: VoyageScenario = {
      id: 'toronto-to-kingston-rev',
      slug: 'toronto-to-kingston-rev',
      title: 'Toronto -> Kingston Return',
      tagline: 'Reverse leg verification',
      vesselProfileId: SUR_LA_MER_ENVELOPE.id,
      originNodeId: 'toronto',
      destinationNodeId: 'kingston',
      defaultStartDateIso: '2028-08-15',
      corridorRefs: [{ edgeId: 'kingston-to-toronto', direction: 'reverse', anchorNightsAtDest: 1 }],
      layovers: [],
      bounds: { lonMin: -80, lonMax: -76, latMin: 43, latMax: 44.5 },
    };

    const xml = generateMultiLegVoyageGpx(
      reverseScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );

    expect(xml).toContain('(Reverse)');
    expect(xml).toContain('reverse direction');

    // First <rtept> should be the last waypoint of the forward edge (Toronto), last <rtept> should be Kingston
    const rteBlock = xml.slice(xml.indexOf('<rte>'), xml.indexOf('</rte>'));
    const rteptMatches = [...rteBlock.matchAll(/<rtept lat="([^"]+)" lon="([^"]+)">/g)];
    expect(rteptMatches.length).toBe(edge.waypoints.length);

    const firstForward = edge.waypoints[0];
    const lastForward = edge.waypoints[edge.waypoints.length - 1];
    expect(Number(rteptMatches[0][1])).toBeCloseTo(lastForward[1], 4);
    expect(Number(rteptMatches[0][2])).toBeCloseTo(lastForward[0], 4);
    expect(Number(rteptMatches[rteptMatches.length - 1][1])).toBeCloseTo(firstForward[1], 4);
    expect(Number(rteptMatches[rteptMatches.length - 1][2])).toBeCloseTo(firstForward[0], 4);
  });

  it('escapes adversarial XML injection characters, control characters, and clamps out-of-range / NaN coordinates', () => {
    const hostileNodeA: NavNode = {
      id: 'node-a',
      name: 'Port <script>alert("xss")</script> & Sons\' Dock\u0000\u0007',
      shortName: 'A&B',
      kind: 'port',
      country: 'Testland <"&>',
      customsZone: 'US',
      basinId: 'lake-ontario',
      basin: 'great_lakes',
      waterType: 'freshwater-lake',
      lat: 120.5, // out of range -> clamped to 90
      lon: -250.25, // out of range -> clamped to -180
      weatherTarget: { lat: 43, lon: -79, label: 'Test', isInland: true },
    };
    const hostileNodeB: NavNode = {
      ...hostileNodeA,
      id: 'node-b',
      name: 'Dest > "Safe"',
      shortName: 'Dest',
      lat: Number.NaN, // NaN -> skipped (never fabricated at Null Island 0,0)
      lon: Number.POSITIVE_INFINITY, // Infinity -> skipped
      minApproachDepthFt: Number.NaN,
      maxTransientLoaFt: Number.POSITIVE_INFINITY,
    };
    const hostileEdge: CorridorEdge = {
      id: 'edge-hostile',
      name: 'Lock & Canal <test> "quoted" \'single\'',
      fromNodeId: 'node-a',
      toNodeId: 'node-b',
      reversible: true,
      sector: 'st-lawrence-great-lakes',
      style: 'canal-lock-transit',
      waterType: 'inland-canal',
      waypoints: [
        [-210, 95],
        [Number.NaN, 42],
        [-79.39, 43.63],
      ],
      distanceNM: 42,
      constraints: {
        lockCount: 2,
        minControllingDepthFt: Number.NaN,
        maxFixedAirDraftFt: Number.POSITIVE_INFINITY,
        limitingStructureName: 'Bridge <21\'> & "Gate"',
        seasonalGates: [],
        hazardTags: [],
      },
      monthly: [],
      fees: [],
    };
    const hostileScenario: VoyageScenario = {
      id: 'bad<id>&1',
      slug: 'bad-slug',
      title: 'Voyage <img src=x onerror=alert(1)> & "Test"',
      tagline: 'Tag\'s <desc>\u0001',
      vesselProfileId: 'v-1',
      originNodeId: 'node-a',
      destinationNodeId: 'node-b',
      defaultStartDateIso: '2028-06-01',
      corridorRefs: [{ edgeId: 'edge-hostile', direction: 'forward', anchorNightsAtDest: Number.NaN }],
      layovers: [],
      bounds: { lonMin: -80, lonMax: -78, latMin: 42, latMax: 44 },
    };

    const xml = generateMultiLegVoyageGpx(
      hostileScenario,
      [hostileEdge],
      [hostileNodeA, hostileNodeB],
      { ...SUR_LA_MER_ENVELOPE, name: 'S/V <Test> & "Boat"' },
      fixedDate
    );

    expect(xml).not.toContain('<script>');
    expect(xml).not.toContain('<img ');
    expect(xml).not.toContain('\u0000');
    expect(xml).not.toContain('\u0007');
    expect(xml).not.toContain('NaN');
    expect(xml).not.toContain('Infinity');
    expect(xml).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(xml).toContain('lat="90" lon="-180"');
    expect(xml).not.toContain('lat="0" lon="0"');
  });

  it('sanitizes filenames via getVoyageGpxFilename cleanly', () => {
    expect(getVoyageGpxFilename(VOYAGE_B1_SCENARIO)).toBe('sur-la-mer-fl-to-toronto-seaway.gpx');
    expect(getVoyageGpxFilename(VOYAGE_A2_SCENARIO)).toBe('sur-la-mer-sb-to-lake-america-seaway.gpx');
    expect(
      getVoyageGpxFilename({
        id: 'id',
        slug: '  ../../UPPER Case & Weird!! ',
        title: 'Ignored',
      })
    ).toBe('sur-la-mer-upper-case-weird.gpx');
    expect(
      getVoyageGpxFilename({
        id: 'sur-la-mer-already-prefixed',
        slug: 'sur-la-mer-already-prefixed',
        title: 'Prefixed',
      })
    ).toBe('sur-la-mer-already-prefixed.gpx');
  });

  it('generates a complete plain-text Float Plan dossier with vessel specs, layovers, clearances, and May 2026 tolls', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );
    const ledger = computeVoyageRegulatoryLedger(
      VOYAGE_A2_SCENARIO,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      SUR_LA_MER_ENVELOPE
    );

    const text = generateMultiLegFloatPlanText(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      timeline,
      ledger
    );

    expect(text).toContain(MANDATORY_GPX_DISCLAIMER);
    expect(text).toContain('7082 NM');
    expect(text).toContain('67 ft operational');
    expect(text).toContain('1-888-226-7277');
    expect(text).toContain('CBP ROAM');
    expect(text).toContain('3975.00');
    expect(text).toContain('2940.00');
    expect(text).toContain('John Quay');
    expect(text).toContain('spring-staging');

    // Also verify Voyage B2 mast-down float plan
    const b2Timeline = computeVoyageTimeline(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_B2_SCENARIO.defaultStartDateIso
    );
    const b2Text = generateMultiLegFloatPlanText(
      VOYAGE_B2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      b2Timeline
    );
    expect(b2Text).toContain('CONDITIONAL_MAST_DOWN');
    expect(b2Text).toContain('MAST UNSTEP REQUIRED');
  });

  it('strips XML 1.0 illegal non-characters (U+FFFE, U+FFFF) and unpaired UTF-16 surrogates while preserving valid surrogate pairs', () => {
    const scenarioWithNonChars: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      id: 'nonchar-test',
      slug: 'nonchar-test',
      title: 'Title nonchar\uFFFE\uFFFF loneHigh\uD800 loneLow\uDC00 validPair\uD83D\uDE80end',
      tagline: 'Desc\uFFFE\uD83Dmiddle\uDC00\uFFFF',
      corridorRefs: [],
      layovers: [],
    };

    const xml = generateMultiLegVoyageGpx(
      scenarioWithNonChars,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );

    expect(xml).not.toContain('\uFFFE');
    expect(xml).not.toContain('\uFFFF');
    expect(xml).toContain('Title nonchar loneHigh loneLow validPair\uD83D\uDE80end');
    expect(xml).toContain('Descmiddle');
    // Confirm zero lone surrogates exist anywhere in the XML output
    for (let i = 0; i < xml.length; i++) {
      const code = xml.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff) {
        const next = i + 1 < xml.length ? xml.charCodeAt(i + 1) : 0;
        expect(next).toBeGreaterThanOrEqual(0xdc00);
        expect(next).toBeLessThanOrEqual(0xdfff);
        i++;
      } else {
        expect(code < 0xdc00 || code > 0xdfff).toBe(true);
      }
    }
  });

  it('interpolates antimeridian-crossing lock/choke and fuel-stop <wpt> pins across ±180° (never 0°)', () => {
    const fijiNode: NavNode = {
      id: 'fiji-west',
      name: 'Fiji West',
      shortName: 'Fiji',
      kind: 'port',
      country: 'FJ',
      customsZone: 'EU',
      basinId: 'east-pacific',
      basin: 'east_pacific',
      waterType: 'ocean',
      lat: 18.0,
      lon: 179.0,
      weatherTarget: { lat: 18.0, lon: 179.0, label: 'Fiji', isInland: false },
    };
    const tongaNode: NavNode = {
      ...fijiNode,
      id: 'tonga-east',
      name: 'Tonga East',
      shortName: 'Tonga',
      lat: 18.0,
      lon: -179.0,
      weatherTarget: { lat: 18.0, lon: -179.0, label: 'Tonga', isInland: false },
    };
    const antimeridianEdge: CorridorEdge = {
      id: 'fiji-to-tonga',
      name: 'Date Line Crossing',
      fromNodeId: 'fiji-west',
      toNodeId: 'tonga-east',
      reversible: true,
      sector: 'pacific-coastal',
      style: 'ocean-crossing',
      waterType: 'ocean',
      waypoints: [
        [179.0, 18.0],
        [-179.0, 18.0],
      ],
      distanceNM: 114,
      constraints: {
        lockCount: 1,
        limitingStructureName: 'Date Line Gate',
        seasonalGates: [],
        hazardTags: [],
      },
      intermediateFuelStops: ['DateLine Barge'],
      monthly: [],
      fees: [],
    };
    const scenario: VoyageScenario = {
      id: 'antimeridian-test',
      slug: 'antimeridian-test',
      title: 'Fiji -> Tonga',
      tagline: 'Date line crossing',
      vesselProfileId: SUR_LA_MER_ENVELOPE.id,
      originNodeId: 'fiji-west',
      destinationNodeId: 'tonga-east',
      defaultStartDateIso: '2028-06-01',
      corridorRefs: [{ edgeId: 'fiji-to-tonga', direction: 'forward' }],
      layovers: [],
      bounds: { lonMin: -180, lonMax: 180, latMin: 17, latMax: 19 },
    };

    const xml = generateMultiLegVoyageGpx(
      scenario,
      [antimeridianEdge],
      [fijiNode, tongaNode],
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );

    const wptRegex = /<wpt lat="([^"]+)" lon="([^"]+)">\s*<name>([^<]+)<\/name>/g;
    const pins = [...xml.matchAll(wptRegex)].map((m) => ({
      lat: Number(m[1]),
      lon: Number(m[2]),
      name: m[3],
    }));

    const lockPin = pins.find((p) => p.name.includes('Date Line Gate'));
    const fuelPin = pins.find((p) => p.name.includes('DateLine Barge'));
    expect(lockPin).toBeDefined();
    expect(fuelPin).toBeDefined();
    expect(Math.abs(lockPin!.lon)).toBe(180);
    expect(Math.abs(fuelPin!.lon)).toBe(180);
    expect(lockPin!.lon).not.toBe(0);
    expect(fuelPin!.lon).not.toBe(0);
  });

  it('maintains byte-for-byte array-vs-Map parity when corridorRefs is empty [] (0 <rte> tracks)', () => {
    const emptyRefsScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      corridorRefs: [],
    };

    const gpxArray = generateMultiLegVoyageGpx(
      emptyRefsScenario,
      CORRIDOR_EDGES,
      NAV_NODES,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    const gpxMap = generateMultiLegVoyageGpx(
      emptyRefsScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    expect(gpxArray).toBe(gpxMap);
    expect((gpxArray.match(/<rte>/g) ?? []).length).toBe(0);
    expect(gpxArray).toContain('<surLaMer:totalCorridors>0</surLaMer:totalCorridors>');

    const fpArray = generateMultiLegFloatPlanText(
      emptyRefsScenario,
      CORRIDOR_EDGES,
      NAV_NODES,
      SUR_LA_MER_ENVELOPE
    );
    const fpMap = generateMultiLegFloatPlanText(
      emptyRefsScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    expect(fpArray).toBe(fpMap);
    expect(fpArray).toContain('0 NM across 0 corridor legs');
  });

  it('guards undefined layovers and NaN/Infinity metrics in generateMultiLegFloatPlanText without throwing or leaking NaN/Infinity', () => {
    const badNode: NavNode = {
      id: 'bad-node',
      name: 'Bad Node',
      shortName: 'Bad',
      kind: 'port',
      country: 'US',
      customsZone: 'US',
      basinId: 'lake-ontario',
      basin: 'great_lakes',
      waterType: 'freshwater-lake',
      lat: Number.NaN,
      lon: Number.POSITIVE_INFINITY,
      minApproachDepthFt: Number.NaN,
      weatherTarget: { lat: 43, lon: -79, label: 'Bad', isInland: true },
    };
    const badEdge: CorridorEdge = {
      id: 'bad-edge',
      name: 'Bad Edge',
      fromNodeId: 'bad-node',
      toNodeId: 'bad-node',
      reversible: true,
      sector: 'st-lawrence-great-lakes',
      style: 'inland-river',
      waterType: 'inland-river',
      waypoints: [],
      distanceNM: Number.NaN,
      constraints: {
        lockCount: Number.POSITIVE_INFINITY,
        minControllingDepthFt: Number.NaN,
        maxFixedAirDraftFt: Number.POSITIVE_INFINITY,
        seasonalGates: [],
        hazardTags: [],
      },
      monthly: [],
      fees: [],
    };
    const malformedScenario = {
      ...VOYAGE_B1_SCENARIO,
      originNodeId: 'bad-node',
      destinationNodeId: 'bad-node',
      corridorRefs: [{ edgeId: 'bad-edge', direction: 'forward' as const, anchorNightsAtDest: Number.NaN }],
      layovers: undefined as unknown as VoyageScenario['layovers'],
    };

    const gpx = generateMultiLegVoyageGpx(
      malformedScenario,
      [badEdge],
      [badNode],
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    expect(gpx).not.toContain('NaN');
    expect(gpx).not.toContain('Infinity');
    expect(gpx).not.toContain('lat="0" lon="0"');

    const floatPlan = generateMultiLegFloatPlanText(
      malformedScenario,
      [badEdge],
      [badNode],
      SUR_LA_MER_ENVELOPE
    );
    expect(floatPlan).toContain(MANDATORY_GPX_DISCLAIMER);
    expect(floatPlan).not.toContain('NaN');
    expect(floatPlan).not.toContain('Infinity');
  });

  it('exports toggled intermediate stops and crew customAnchorages as <wpt> and <rtept> without altering legacy output when omitted', () => {
    const legacyGpx = generateMultiLegVoyageGpx(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    const legacyGpxExplicitUndefined = generateMultiLegVoyageGpx(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate,
      undefined
    );
    expect(legacyGpxExplicitUndefined).toBe(legacyGpx);

    const legacyFloatPlan = generateMultiLegFloatPlanText(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    expect(legacyFloatPlan).not.toContain('Intermediate & Custom Stops:');

    const customizedScenario: VoyageScenario = {
      ...VOYAGE_B1_SCENARIO,
      corridorRefs: VOYAGE_B1_SCENARIO.corridorRefs.map((ref) =>
        ref.edgeId === 'montreal-to-kingston-seaway'
          ? {
              ...ref,
              selectedAnchorageIds: ['fuel-montreal-to-kingston-seaway-cornwall'],
              intermediateNightsByStop: {
                'fuel-montreal-to-kingston-seaway-cornwall': 1,
              },
            }
          : ref
      ),
    };

    const customPin = {
      id: 'custom-pin-b1-1',
      voyageId: VOYAGE_B1_SCENARIO.id,
      corridorId: 'montreal-to-kingston-seaway',
      legNumber: 6,
      tier: 'custom' as const,
      kind: 'anchorage' as const,
      name: 'Morrisburg Quiet Bight',
      shortName: 'Morrisburg Quiet Bight',
      lat: 44.89,
      lon: -75.18,
      formattedCoords: "44°53.40'N, 075°10.80'W",
      milepostNM: 92,
      zoneLabel: 'Crew Custom Pin',
      country: 'Canada',
      depthFt: 16,
      shelterQuality: 'Calm SW lee',
      createdByHandle: 'sarah',
    };

    const customGpx = generateMultiLegVoyageGpx(
      customizedScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate,
      [customPin]
    );

    // Strict GPX element order preserved
    expect(customGpx.indexOf('<wpt ')).toBeLessThan(customGpx.indexOf('<rte>'));
    expect(customGpx.lastIndexOf('</wpt>')).toBeLessThan(customGpx.indexOf('<rte>'));
    expect(customGpx.lastIndexOf('</rte>')).toBeLessThan(customGpx.indexOf('<extensions>'));

    // Both custom pin and toggled fuel stop appear in <wpt> AND <rtept>
    const wptSection = customGpx.slice(
      customGpx.indexOf('<wpt '),
      customGpx.indexOf('<rte>')
    );
    const rteSection = customGpx.slice(
      customGpx.indexOf('<rte>'),
      customGpx.indexOf('<extensions>')
    );
    expect(wptSection).toContain('Morrisburg Quiet Bight');
    expect(rteSection).toContain('Morrisburg Quiet Bight');
    expect(wptSection).toContain('Cornwall (Fuel Stop)');
    expect(rteSection).toContain('Cornwall (Fuel Stop)');

    const customFloatPlan = generateMultiLegFloatPlanText(
      customizedScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      undefined,
      undefined,
      [customPin]
    );
    expect(customFloatPlan).toContain('Intermediate & Custom Stops:');
    expect(customFloatPlan).toContain('Morrisburg Quiet Bight');
    expect(customFloatPlan).toContain('Cornwall (Fuel Stop)');
  });

  it('exports toggled flagship-catalog stops and reversed-corridor port-dossier stops into GPX <wpt>/<rtept> and Float Plan', () => {
    const flagship = CURATED_VOYAGE_PRESETS.find(
      (p) => p.id === 'sb-to-amalfi-2027'
    )!;
    const leg0Edge = CORRIDOR_EDGE_MAP.get(flagship.corridorRefs[0].edgeId)!;
    const leg0Catalog = getCorridorAnchorageCatalog(leg0Edge, []);
    const flagshipStop = leg0Catalog.find((c) => c.source === 'flagship-catalog')!;
    expect(flagshipStop).toBeDefined();

    const flagshipWithStop: VoyageScenario = {
      ...flagship,
      corridorRefs: flagship.corridorRefs.map((ref, idx) =>
        idx === 0
          ? {
              ...ref,
              selectedAnchorageIds: [flagshipStop.id],
              intermediateNightsByStop: { [flagshipStop.id]: 2 },
            }
          : ref
      ),
    };

    const flagshipGpx = generateMultiLegVoyageGpx(
      flagshipWithStop,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    const wptPart = flagshipGpx.slice(
      flagshipGpx.indexOf('<wpt '),
      flagshipGpx.indexOf('<rte>')
    );
    const rtePart = flagshipGpx.slice(
      flagshipGpx.indexOf('<rte>'),
      flagshipGpx.indexOf('<extensions>')
    );
    expect(wptPart).toContain(flagshipStop.name);
    expect(rtePart).toContain(flagshipStop.name);

    const flagshipFp = generateMultiLegFloatPlanText(
      flagshipWithStop,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    expect(flagshipFp).toContain(flagshipStop.name);
    expect(flagshipFp).toContain('2n');

    // Reversed corridor: Toronto -> Kingston (direction: 'reverse' on kingston-to-toronto)
    const revEdge = CORRIDOR_EDGE_MAP.get('kingston-to-toronto')!;
    const revCatalog = getCorridorAnchorageCatalog(revEdge, [], 'kingston');
    const revDossierStop = revCatalog.find((c) => c.source === 'port-dossier')!;
    expect(revDossierStop).toBeDefined();
    expect(revDossierStop.id).toMatch(/^dossier-kingston-/);

    const reverseScenario: VoyageScenario = {
      id: 'toronto-to-kingston-rev-dossier',
      slug: 'toronto-to-kingston-rev-dossier',
      title: 'Toronto -> Kingston Return with Anchorage',
      tagline: 'Reversed corridor dossier stop test',
      vesselProfileId: SUR_LA_MER_ENVELOPE.id,
      originNodeId: 'toronto',
      destinationNodeId: 'kingston',
      defaultStartDateIso: '2028-08-15',
      corridorRefs: [
        {
          edgeId: 'kingston-to-toronto',
          direction: 'reverse',
          anchorNightsAtDest: 1,
          selectedAnchorageIds: [revDossierStop.id],
          intermediateNightsByStop: { [revDossierStop.id]: 1 },
        },
      ],
      layovers: [],
      bounds: { lonMin: -80, lonMax: -76, latMin: 43, latMax: 44.5 },
    };

    const revGpx = generateMultiLegVoyageGpx(
      reverseScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate
    );
    const revWpt = revGpx.slice(revGpx.indexOf('<wpt '), revGpx.indexOf('<rte>'));
    const revRte = revGpx.slice(revGpx.indexOf('<rte>'), revGpx.indexOf('<extensions>'));
    expect(revWpt).toContain(revDossierStop.name);
    expect(revRte).toContain(revDossierStop.name);

    const revFp = generateMultiLegFloatPlanText(
      reverseScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE
    );
    expect(revFp).toContain(revDossierStop.name);
  });

  it('isolates foreign-voyage legacy pins without corridorId and clamps out-of-range custom pin coordinates before formatting DDM', () => {
    const foreignLegacyPin = {
      id: 'foreign-legacy-sb-pin',
      voyageId: 'sb-to-amalfi-2027',
      corridorId: null,
      legNumber: 1,
      tier: 'custom' as const,
      kind: 'anchorage' as const,
      name: 'Santa Cruz Painted Cave Foreign Pin',
      shortName: 'Painted Cave',
      lat: 34.07,
      lon: -119.83,
      formattedCoords: "34°04.20'N, 119°49.80'W",
      milepostNM: 22,
      zoneLabel: 'Crew Custom Pin',
      country: 'USA',
    };

    const oobPin = {
      id: 'oob-seaway-pin',
      voyageId: VOYAGE_B1_SCENARIO.id,
      corridorId: 'montreal-to-kingston-seaway',
      legNumber: 6,
      tier: 'custom' as const,
      kind: 'anchorage' as const,
      name: 'Out Of Range Test Pin',
      shortName: 'OOB Pin',
      lat: 120.5,
      lon: -250.25,
      formattedCoords: "120°30.00'N, 250°15.00'W",
      milepostNM: 50,
      zoneLabel: 'Crew Custom Pin',
      country: 'Canada',
    };

    const b1Gpx = generateMultiLegVoyageGpx(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      fixedDate,
      [foreignLegacyPin, oobPin]
    );
    expect(b1Gpx).not.toContain('Santa Cruz Painted Cave Foreign Pin');
    expect(b1Gpx).toContain('Out Of Range Test Pin');
    expect(b1Gpx).toContain('lat="90" lon="-180"');
    expect(b1Gpx).toContain("90°00.00&apos;N, 180°00.00&apos;W");
    expect(b1Gpx).not.toContain('120°30.00');
    expect(b1Gpx).not.toContain('250°15.00');

    const b1Fp = generateMultiLegFloatPlanText(
      VOYAGE_B1_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      undefined,
      undefined,
      [foreignLegacyPin, oobPin]
    );
    expect(b1Fp).not.toContain('Santa Cruz Painted Cave Foreign Pin');
    expect(b1Fp).toContain('Out Of Range Test Pin');
    expect(b1Fp).toContain("90°00.00'N, 180°00.00'W");
    expect(b1Fp).not.toContain('120°30.00');
  });
});
