import { describe, expect, it } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  VOYAGE_GREENLAND_SCENARIO,
  VOYAGE_PACIFIC_SCENARIO,
} from '@/data/network/voyage-presets';
import {
  buildActualTrackGeoJSON,
  buildGeoPinnedDispatchesGeoJSON,
  classifyTrackerFreshness,
  DEFAULT_POLAR_CRUISING_SPEED_KTS,
  projectPositionOntoScenario,
} from '@/lib/tracker-math';
import {
  fetchExternalTrackerFeed,
  MAX_TRACKER_FEED_BYTES,
  parseAisResponse,
  parseGarminInReachKml,
  parsePredictWindFeed,
  parseTrackerTimestampIso,
  parseVelocityToKnots,
  validateTrackerFeedUrl,
} from '@/lib/tracker-feed-parser';
import { calculateDistanceNM } from '@/lib/voyage-math';
import type { VesselPositionFix } from '@/types/tracker';

function makeFix(overrides: Partial<VesselPositionFix> = {}): VesselPositionFix {
  return {
    id: 'fix-1',
    voyageId: 'sb-to-amalfi-2027',
    corridorId: null,
    recordedAt: '2027-11-05T12:00:00.000Z',
    lat: 34.4,
    lon: -119.7,
    sogKts: 7.2,
    cogDeg: 155,
    twsKts: 15,
    twdDeg: 310,
    barometerHpa: 1016,
    vesselStatus: 'underway',
    source: 'skipper-checkin',
    externalFixId: null,
    locationLabel: 'Test Position',
    note: null,
    ...overrides,
  };
}

describe('Tracker Math — High-Latitude cos(midLat) XTE, Antimeridian, Freshness & ETA', () => {
  it('computes accurate cos(midLat)-scaled XTE at Greenland (qaqortoq-to-nuuk, ~62.45°N) with correct port/starboard sign', () => {
    const edge = CORRIDOR_EDGE_MAP.get('qaqortoq-to-nuuk');
    expect(edge).toBeDefined();
    if (!edge) return;

    // Take midpoint of the northbound West Greenland lead ([-49.4, 61.55] -> [-50.8, 62.8], ~62.2°N)
    const [lon1, lat1] = edge.waypoints[2];
    const [lon2, lat2] = edge.waypoints[3];
    const midLat = (lat1 + lat2) / 2;
    const midLon = (lon1 + lon2) / 2;

    // Offset +0.4° longitude East of the NNW Greenland track (starboard)
    const stbdFix = makeFix({
      voyageId: VOYAGE_GREENLAND_SCENARIO.id,
      lat: midLat,
      lon: midLon + 0.4,
      sogKts: 6.0,
    });
    const stbdProj = projectPositionOntoScenario(
      stbdFix,
      VOYAGE_GREENLAND_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(stbdProj).not.toBeNull();
    if (!stbdProj) return;

    expect(stbdProj.matchedCorridorId).toBe('qaqortoq-to-nuuk');
    expect(stbdProj.xteSide).toBe('starboard');
    expect(stbdProj.signedXteNM).toBeGreaterThan(0);

    // Distance to true midpoint must be >= perpendicular XTE, and XTE must not exceed it
    const directDistToMidNM = calculateDistanceNM(
      stbdFix.lat,
      stbdFix.lon,
      midLat,
      midLon
    );
    expect(stbdProj.xteNM).toBeLessThanOrEqual(directDistToMidNM + 0.05);
    // At ~62.2°N, 0.4° lon ≈ 11.2 NM; perpendicular XTE to a NNW corridor is ~9.5-10.5 NM (not +25% overestimated)
    expect(stbdProj.xteNM).toBeGreaterThan(8.0);
    expect(stbdProj.xteNM).toBeLessThan(11.5);

    // Offset -0.4° west of the NNW track -> port (negative signed XTE)
    const portFix = makeFix({
      voyageId: VOYAGE_GREENLAND_SCENARIO.id,
      lat: midLat,
      lon: midLon - 0.4,
      sogKts: 6.0,
    });
    const portProj = projectPositionOntoScenario(
      portFix,
      VOYAGE_GREENLAND_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(portProj?.xteSide).toBe('port');
    expect(portProj?.signedXteNM).toBeLessThan(0);

    // Exactly on a waypoint -> on-track
    const onTrackProj = projectPositionOntoScenario(
      makeFix({
        voyageId: VOYAGE_GREENLAND_SCENARIO.id,
        lat: lat1,
        lon: lon1,
      }),
      VOYAGE_GREENLAND_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(onTrackProj?.xteSide).toBe('on-track');
    expect(onTrackProj?.signedXteNM).toBe(0);
  });

  it('projects antimeridian fixes on tahiti-to-fiji cleanly and splits actual GPS track across ±180° without wrap streaks', () => {
    const fijiEdge = CORRIDOR_EDGE_MAP.get('tahiti-to-fiji');
    expect(fijiEdge).toBeDefined();

    // Vessel near the International Date Line approaching Fiji (+179.4°E, -17.8°S)
    const datelineFix = makeFix({
      voyageId: VOYAGE_PACIFIC_SCENARIO.id,
      lat: -17.8,
      lon: 179.4,
      sogKts: 7.4,
    });

    const proj = projectPositionOntoScenario(
      datelineFix,
      VOYAGE_PACIFIC_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(proj).not.toBeNull();
    expect(proj?.matchedCorridorId).toBe('tahiti-to-fiji');
    expect(proj?.nextPortNodeId).toBe('denarau-fiji');
    expect(proj?.xteNM).toBeLessThan(150);
    expect(proj?.etaBasis).toBe('live-sog');
    expect(proj?.etaSpeedKts).toBe(7.4);

    // Build actual GPS track crossing from -178.5°W to +178.2°E
    const fixes = [
      makeFix({
        id: 'p1',
        voyageId: VOYAGE_PACIFIC_SCENARIO.id,
        recordedAt: '2028-05-01T00:00:00Z',
        lat: -17.6,
        lon: -178.5,
      }),
      makeFix({
        id: 'p2',
        voyageId: VOYAGE_PACIFIC_SCENARIO.id,
        recordedAt: '2028-05-02T00:00:00Z',
        lat: -17.8,
        lon: 178.2,
      }),
    ];

    const geo = buildActualTrackGeoJSON(fixes);
    expect(geo.features).toHaveLength(1);
    expect(geo.features[0].geometry.type).toBe('MultiLineString');
    if (geo.features[0].geometry.type === 'MultiLineString') {
      expect(geo.features[0].geometry.coordinates.length).toBeGreaterThanOrEqual(2);
      for (const seg of geo.features[0].geometry.coordinates) {
        for (let i = 0; i < seg.length - 1; i++) {
          expect(Math.abs(seg[i + 1][0] - seg[i][0])).toBeLessThanOrEqual(180);
        }
      }
    }
  });

  it('switches ETA basis cleanly between live-sog (>= 1.5 kts underway) and polar-estimate (anchored or low SOG)', () => {
    const underwayFast = projectPositionOntoScenario(
      makeFix({
        voyageId: VOYAGE_PACIFIC_SCENARIO.id,
        lat: -17.8,
        lon: 179.4,
        sogKts: 8.0,
        vesselStatus: 'underway',
      }),
      VOYAGE_PACIFIC_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(underwayFast?.etaBasis).toBe('live-sog');
    expect(underwayFast?.etaSpeedKts).toBe(8.0);

    const lowSog = projectPositionOntoScenario(
      makeFix({
        voyageId: VOYAGE_PACIFIC_SCENARIO.id,
        lat: -17.8,
        lon: 179.4,
        sogKts: 0.4,
        vesselStatus: 'underway',
      }),
      VOYAGE_PACIFIC_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(lowSog?.etaBasis).toBe('polar-estimate');
    expect(lowSog?.etaSpeedKts).toBe(DEFAULT_POLAR_CRUISING_SPEED_KTS);
    expect(lowSog?.etaHoursToNextPort).toBeLessThan(200);

    const anchored = projectPositionOntoScenario(
      makeFix({
        voyageId: VOYAGE_PACIFIC_SCENARIO.id,
        lat: -17.8,
        lon: 179.4,
        sogKts: 6.5,
        vesselStatus: 'anchored',
      }),
      VOYAGE_PACIFIC_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
    expect(anchored?.etaBasis).toBe('polar-estimate');
  });

  it('classifies freshness accurately across pre-departure, live, recent, and stale windows', () => {
    const nowMs = Date.parse('2027-11-10T12:00:00Z');

    expect(classifyTrackerFreshness(null, null, nowMs).status).toBe('pre-departure');
    expect(
      classifyTrackerFreshness('2027-11-10T11:30:00Z', 'pre-departure', nowMs).status
    ).toBe('pre-departure');
    expect(
      classifyTrackerFreshness('2027-11-10T10:00:00Z', 'underway', nowMs)
    ).toEqual({ status: 'live', label: 'LIVE', ageMinutes: 120 });
    expect(
      classifyTrackerFreshness('2027-11-09T20:00:00Z', 'underway', nowMs)
    ).toEqual({ status: 'recent', label: 'RECENT', ageMinutes: 960 });
    expect(
      classifyTrackerFreshness('2027-11-07T12:00:00Z', 'underway', nowMs)
    ).toEqual({ status: 'stale', label: 'STALE', ageMinutes: 4320 });
  });

  it('builds GeoJSON point features for geo-pinned dispatches', () => {
    const geo = buildGeoPinnedDispatchesGeoJSON([
      {
        id: 'disp-1',
        logNumber: 'LOG #001',
        title: 'Channel Shakedown',
        author: 'Kevin Brown',
        publishedAt: '2027-10-28T16:00:00Z',
        locationLabel: 'Santa Barbara Channel',
        formattedCoords: "34°24.40'N, 119°41.30'W",
        lat: 34.4067,
        lon: -119.6883,
        summary: 'Clean beam reach across the channel.',
        source: 'Garmin inReach',
        voyageId: 'sb-to-amalfi-2027',
        corridorId: 'sb-to-cabo',
        href: '/logbook#dispatch-disp-1',
      },
    ]);
    expect(geo.features).toHaveLength(1);
    expect(geo.features[0].properties.href).toBe('/logbook#dispatch-disp-1');
    expect(geo.features[0].geometry.coordinates).toEqual([-119.6883, 34.4067]);
  });
});

describe('Tracker Feed Parser — Garmin KML, PredictWind, AIS, XXE, Streaming 2 MB Cap & Per-Provider SSRF', () => {
  it('converts Velocity units accurately (km/h, mph, m/s, kts)', () => {
    expect(parseVelocityToKnots('18.52 km/h')).toBeCloseTo(10.0, 2);
    expect(parseVelocityToKnots('10 mph')).toBeCloseTo(8.69, 2);
    expect(parseVelocityToKnots('7.4 kts')).toBeCloseTo(7.4, 2);
    expect(parseVelocityToKnots('5.0 m/s')).toBeCloseTo(9.72, 2);
  });

  it('parses Garmin inReach KML <Point>-only placemarks (ignoring <LineString>), CDATA, km/h & mph Velocity, Time UTC fallback, and <gx:Track>', () => {
    const sampleKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
  <Document>
    <Placemark id="summary-line">
      <name>Summary Track Line</name>
      <LineString>
        <coordinates>-119.68,34.40,0 -118.50,33.20,0</coordinates>
      </LineString>
    </Placemark>
    <Placemark id="inreach-pt-1">
      <name><![CDATA[Santa Barbara Departure]]></name>
      <description><![CDATA[Casting off Marina 1 under jib & main]]></description>
      <TimeStamp><when>2027-10-28T15:30:00Z</when></TimeStamp>
      <ExtendedData>
        <Data name="Id"><value>garmin-101</value></Data>
        <Data name="Velocity"><value>14.816 km/h</value></Data>
        <Data name="Course"><value>162.5 ° True</value></Data>
        <Data name="Text"><value><![CDATA[All well aboard S/V Sur La Mer]]></value></Data>
      </ExtendedData>
      <Point><coordinates>-119.6883,34.4067,0</coordinates></Point>
    </Placemark>
    <Placemark id="inreach-pt-2">
      <name>Time UTC Fallback Point</name>
      <ExtendedData>
        <Data name="Id"><value>garmin-102</value></Data>
        <Data name="Time UTC"><value>10/29/2027 6:15:00 PM</value></Data>
        <Data name="Velocity"><value>8.0 mph</value></Data>
        <Data name="Course"><value>150 ° True</value></Data>
      </ExtendedData>
      <Point><coordinates>-118.4200,32.9100,0</coordinates></Point>
    </Placemark>
    <Placemark id="gx-track-1">
      <name>Channel Track</name>
      <gx:Track>
        <when>2027-10-30T00:00:00Z</when>
        <when>2027-10-30T06:00:00Z</when>
        <gx:coord>-117.85 31.80 0</gx:coord>
        <gx:coord>-117.10 30.95 0</gx:coord>
      </gx:Track>
    </Placemark>
  </Document>
</kml>`;

    const fixes = parseGarminInReachKml(sampleKml, 'sb-to-amalfi-2027');
    // LineString summary placemark must be ignored; 2 <Point> + 2 <gx:Track> = 4 fixes
    expect(fixes).toHaveLength(4);

    const pt1 = fixes.find((f) => f.externalFixId === 'garmin-101');
    expect(pt1).toBeDefined();
    expect(pt1?.lat).toBeCloseTo(34.4067, 4);
    expect(pt1?.lon).toBeCloseTo(-119.6883, 4);
    expect(pt1?.sogKts).toBeCloseTo(8.0, 1); // 14.816 km/h ÷ 1.852 = 8.0 kts
    expect(pt1?.cogDeg).toBeCloseTo(162.5, 1);
    expect(pt1?.note).toBe('All well aboard S/V Sur La Mer');
    expect(pt1?.locationLabel).toBe('Santa Barbara Departure');

    const pt2 = fixes.find((f) => f.externalFixId === 'garmin-102');
    expect(pt2).toBeDefined();
    expect(pt2?.recordedAt).toBe('2027-10-29T18:15:00.000Z');
    expect(pt2?.sogKts).toBeCloseTo(6.95, 1); // 8.0 mph × 0.868976

    const gx2 = fixes.find((f) => f.externalFixId === 'gx-track-1:1');
    expect(gx2).toBeDefined();
    expect(gx2?.lat).toBeCloseTo(30.95, 2);
    expect(gx2?.lon).toBeCloseTo(-117.1, 2);
  });

  it('parses PredictWind JSON and AIS JSON payloads accurately', () => {
    const pwJson = JSON.stringify({
      route: [
        {
          id: 'pw-1',
          lat: 22.88,
          lon: -109.91,
          t: 1825344000,
          sog: 7.1,
          cog: 145,
          tws: 16.5,
          twd: 315,
          baro: 1015.2,
          comment: 'Approaching Cabo San Lucas',
        },
      ],
    });
    const pwFixes = parsePredictWindFeed(pwJson, 'sb-to-amalfi-2027');
    expect(pwFixes).toHaveLength(1);
    expect(pwFixes[0].source).toBe('predictwind');
    expect(pwFixes[0].sogKts).toBe(7.1);
    expect(pwFixes[0].barometerHpa).toBe(1015.2);
    expect(pwFixes[0].note).toBe('Approaching Cabo San Lucas');

    const aisJson = JSON.stringify([
      {
        AIS: {
          LATITUDE: 36.14,
          LONGITUDE: -5.35,
          SPEED: 6.4,
          COURSE: 92,
          TIMESTAMP: '2028-06-15T09:00:00Z',
          DESTINATION: 'GIBRALTAR',
        },
      },
    ]);
    const aisFixes = parseAisResponse(aisJson, 'sb-to-amalfi-2027');
    expect(aisFixes).toHaveLength(1);
    expect(aisFixes[0].source).toBe('ais');
    expect(aisFixes[0].locationLabel).toContain('GIBRALTAR');
  });

  it('rejects XXE payloads containing <!DOCTYPE or <!ENTITY', () => {
    const xxeDoctype = `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><kml></kml>`;
    expect(() => parseGarminInReachKml(xxeDoctype, 'sb-to-amalfi-2027')).toThrow(
      /DOCTYPE|ENTITY/i
    );

    const xxeEntity = `<kml><!entity bar "baz"></kml>`;
    expect(() => parseGarminInReachKml(xxeEntity, 'sb-to-amalfi-2027')).toThrow(
      /DOCTYPE|ENTITY/i
    );
  });

  it('enforces per-provider SSRF allowlists and rejects non-HTTPS, credentials, custom ports, and IP/private hosts', () => {
    // Valid per-provider URLs
    expect(
      validateTrackerFeedUrl(
        'https://share.garmin.com/Feed/Share/SVSurLaMer',
        'garmin-inreach'
      ).ok
    ).toBe(true);
    expect(
      validateTrackerFeedUrl(
        'https://forecast.predictwind.com/tracking/data/SVSurLaMer.json',
        'predictwind'
      ).ok
    ).toBe(true);
    expect(
      validateTrackerFeedUrl(
        'https://api.vesselfinder.com/vessels?mmsi=368000000',
        'ais'
      ).ok
    ).toBe(true);

    // Cross-provider host MUST be rejected
    expect(
      validateTrackerFeedUrl(
        'https://forecast.predictwind.com/tracking/data/SVSurLaMer.json',
        'garmin-inreach'
      ).ok
    ).toBe(false);
    expect(
      validateTrackerFeedUrl(
        'https://share.garmin.com/Feed/Share/SVSurLaMer',
        'predictwind'
      ).ok
    ).toBe(false);

    // Protocol, credentials, ports, IP literals, loopback/metadata MUST be rejected
    const badUrls = [
      'http://share.garmin.com/Feed/Share/SVSurLaMer',
      'https://user:pass@share.garmin.com/Feed/Share/SVSurLaMer',
      'https://share.garmin.com:8443/Feed/Share/SVSurLaMer',
      'https://share.garmin.com:443/Feed/Share/SVSurLaMer',
      'https://127.0.0.1/Feed',
      'https://169.254.169.254/latest/meta-data',
      'https://[::1]/Feed',
      'https://localhost/Feed',
      'https://metadata.google.internal/computeMetadata/v1/',
      'https://evil.example.com/share.garmin.com/Feed',
    ];
    for (const url of badUrls) {
      expect(
        validateTrackerFeedUrl(url, 'garmin-inreach').ok,
        `Expected rejection for ${url}`
      ).toBe(false);
    }
  });

  it('rejects feeds exceeding the 2 MB cap via both Content-Length pre-check and streaming getReader()', async () => {
    // 1. Content-Length pre-check rejection
    const mockHeaderTooLarge: typeof fetch = async () =>
      new Response('<kml></kml>', {
        status: 200,
        headers: { 'content-length': String(MAX_TRACKER_FEED_BYTES + 1) },
      });

    await expect(
      fetchExternalTrackerFeed(
        'https://share.garmin.com/Feed/Share/TooLargeHeader',
        'garmin-inreach',
        'sb-to-amalfi-2027',
        mockHeaderTooLarge
      )
    ).rejects.toThrow(/maximum allowed size/i);

    // 2. Streaming chunked rejection WITHOUT Content-Length header
    const chunk = new Uint8Array(600 * 1024); // 600 KB per chunk -> 4 chunks = 2.4 MB > 2 MB
    const mockStreamTooLarge: typeof fetch = async () => {
      let emitted = 0;
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (emitted < 5) {
            emitted += 1;
            controller.enqueue(chunk);
          } else {
            controller.close();
          }
        },
      });
      return new Response(stream, { status: 200 });
    };

    await expect(
      fetchExternalTrackerFeed(
        'https://share.garmin.com/Feed/Share/TooLargeStream',
        'garmin-inreach',
        'sb-to-amalfi-2027',
        mockStreamTooLarge
      )
    ).rejects.toThrow(/maximum allowed size/i);
  });

  it('preserves strict <gx:Track> when/coord index alignment when an earlier <gx:coord> is invalid', () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
  <Document>
    <Placemark id="gx-align">
      <gx:Track>
        <when>2027-10-28T10:00:00Z</when>
        <when>2027-10-28T11:00:00Z</when>
        <when>2027-10-28T12:00:00Z</when>
        <gx:coord>999 999 0</gx:coord>
        <gx:coord>-119.5 34.2 0</gx:coord>
        <gx:coord>not-a-coord</gx:coord>
      </gx:Track>
    </Placemark>
  </Document>
</kml>`;

    const fixes = parseGarminInReachKml(kml, 'sb-to-amalfi-2027');
    expect(fixes).toHaveLength(1);
    expect(fixes[0].lat).toBe(34.2);
    expect(fixes[0].lon).toBe(-119.5);
    expect(fixes[0].recordedAt).toBe('2027-10-28T11:00:00.000Z');
  });

  it('returns { ok: false } without throwing when validateTrackerFeedUrl receives a prototype key as provider', () => {
    const result = validateTrackerFeedUrl(
      'https://share.garmin.com/Feed/Share/SVSurLaMer',
      'constructor' as never
    );
    expect(result.ok).toBe(false);
  });

  it('rejects out-of-range and rollover Garmin US timestamps cleanly without rolling over', () => {
    expect(parseTrackerTimestampIso('13/45/2027 99:99:99 PM')).toBeNull();
    expect(parseTrackerTimestampIso('02/30/2027 10:00:00 AM')).toBeNull();
    expect(parseTrackerTimestampIso('04/31/2027 12:00:00 PM')).toBeNull();
    expect(parseTrackerTimestampIso('10/28/2027 13:00:00 PM')).toBeNull();
    expect(parseTrackerTimestampIso('10/28/2027 0:15:00 AM')).toBeNull();
    expect(parseTrackerTimestampIso('10/28/2027 3:15:00 PM')).toBe(
      '2027-10-28T15:15:00.000Z'
    );
  });

  it('rejects bare US and ISO calendar rollover dates while accepting valid leap-year and offset ISO timestamps', () => {
    // 6 rollover cases that MUST return null
    expect(parseTrackerTimestampIso('02/29/2027')).toBeNull();
    expect(parseTrackerTimestampIso('02/30/2027')).toBeNull();
    expect(parseTrackerTimestampIso('04/31/2027')).toBeNull();
    expect(parseTrackerTimestampIso('2027-02-29T10:00:00Z')).toBeNull();
    expect(parseTrackerTimestampIso('2027-02-30 10:00:00')).toBeNull();
    expect(parseTrackerTimestampIso('2027-04-31T00:00:00Z')).toBeNull();

    // Valid leap-year bare US date & ISO timestamps with Z and timezone offsets
    expect(parseTrackerTimestampIso('02/29/2028')).toBe(
      '2028-02-29T00:00:00.000Z'
    );
    expect(parseTrackerTimestampIso('2028-02-29T10:00:00Z')).toBe(
      '2028-02-29T10:00:00.000Z'
    );
    expect(parseTrackerTimestampIso('2027-06-15T12:30:00-07:00')).toBe(
      '2027-06-15T19:30:00.000Z'
    );
    expect(parseTrackerTimestampIso('2027-06-15T12:30:00+02:00')).toBe(
      '2027-06-15T10:30:00.000Z'
    );
  });
});
