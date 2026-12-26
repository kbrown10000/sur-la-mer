import { describe, expect, it } from 'vitest';
import { CORRIDOR_EDGES, CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { resolveVesselProfileByKey } from '@/lib/voyage-dossier';
import {
  createClimatologyFallbackWindow,
  evaluateDepartureWindows,
  isPureInlandWeatherCorridor,
  sampleCorridorWeatherPoints,
} from '@/lib/weather-router';
import type { SamplePoint7DayForecast } from '@/types/weather-router';

const EMOJI_OR_DINGBAT_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

function buildHourlyTimestamps(hours: number, startIso = '2026-07-01T00:00:00Z'): string[] {
  const startMs = Date.parse(startIso);
  return Array.from({ length: hours }, (_, h) =>
    new Date(startMs + h * 3_600_000).toISOString().slice(0, 16)
  );
}

function makeConstantForecasts(
  pointCount: number,
  options: {
    hours?: number;
    windKts?: number;
    gustKts?: number;
    windDirDeg?: number;
    pressureHpa?: number;
    waveFt?: number | null;
    wavePeriodSec?: number | null;
    swellFt?: number | null;
    swellPeriodSec?: number | null;
    marineHours?: number;
    mutateHour?: (
      h: number,
      pointIndex: number
    ) => Partial<{
      windKts: number | null;
      gustKts: number | null;
      windDirDeg: number | null;
      pressureHpa: number | null;
      waveFt: number | null;
      wavePeriodSec: number | null;
      swellFt: number | null;
      swellPeriodSec: number | null;
    }>;
  } = {}
): SamplePoint7DayForecast[] {
  const hours = options.hours ?? 240;
  const marineHours = options.marineHours ?? 192;
  const timestamps = buildHourlyTimestamps(hours);

  return Array.from({ length: pointCount }, (_, pointIndex) => {
    const windSpeedKts: Array<number | null> = [];
    const windGustKts: Array<number | null> = [];
    const windDirectionDeg: Array<number | null> = [];
    const pressureHpa: Array<number | null> = [];
    const waveHeightFt: Array<number | null> = [];
    const wavePeriodSec: Array<number | null> = [];
    const swellHeightFt: Array<number | null> = [];
    const swellPeriodSec: Array<number | null> = [];
    const swellDirectionDeg: Array<number | null> = [];

    for (let h = 0; h < hours; h++) {
      const overrides = options.mutateHour?.(h, pointIndex) ?? {};
      windSpeedKts.push(
        'windKts' in overrides ? (overrides.windKts ?? null) : (options.windKts ?? 14)
      );
      windGustKts.push(
        'gustKts' in overrides ? (overrides.gustKts ?? null) : (options.gustKts ?? 17)
      );
      windDirectionDeg.push(
        'windDirDeg' in overrides
          ? (overrides.windDirDeg ?? null)
          : (options.windDirDeg ?? 90)
      );
      pressureHpa.push(
        'pressureHpa' in overrides
          ? (overrides.pressureHpa ?? null)
          : (options.pressureHpa ?? 1016)
      );

      if (h < marineHours) {
        const defaultWave =
          options.waveFt === undefined ? 3.5 : options.waveFt;
        const defaultPeriod =
          options.wavePeriodSec === undefined ? 9 : options.wavePeriodSec;
        const defaultSwell =
          options.swellFt === undefined ? defaultWave : options.swellFt;
        const defaultSwellPeriod =
          options.swellPeriodSec === undefined
            ? defaultPeriod
            : options.swellPeriodSec;

        waveHeightFt.push(
          'waveFt' in overrides ? (overrides.waveFt ?? null) : defaultWave
        );
        wavePeriodSec.push(
          'wavePeriodSec' in overrides
            ? (overrides.wavePeriodSec ?? null)
            : defaultPeriod
        );
        swellHeightFt.push(
          'swellFt' in overrides ? (overrides.swellFt ?? null) : defaultSwell
        );
        swellPeriodSec.push(
          'swellPeriodSec' in overrides
            ? (overrides.swellPeriodSec ?? null)
            : defaultSwellPeriod
        );
        swellDirectionDeg.push(270);
      } else {
        // Strictly null beyond Marine 192h horizon (never coerced to 0)
        waveHeightFt.push(null);
        wavePeriodSec.push(null);
        swellHeightFt.push(null);
        swellPeriodSec.push(null);
        swellDirectionDeg.push(null);
      }
    }

    const hasWave = options.waveFt !== null;

    return {
      pointIndex,
      hourlyTimeUtc: timestamps,
      windSpeedKts,
      windDirectionDeg,
      windGustKts,
      pressureHpa,
      waveHeightFt: hasWave ? waveHeightFt : null,
      wavePeriodSec: hasWave ? wavePeriodSec : null,
      swellHeightFt: hasWave ? swellHeightFt : null,
      swellPeriodSec: hasWave ? swellPeriodSec : null,
      swellDirectionDeg: hasWave ? swellDirectionDeg : null,
    };
  });
}

describe('Weather Router Pure Engine (src/lib/weather-router.ts)', () => {
  describe('sampleCorridorWeatherPoints & marine/inland classification', () => {
    it('samples tahiti-to-fiji cleanly across the ±180° antimeridian staying strictly in the Pacific', () => {
      const edge = CORRIDOR_EDGE_MAP.get('tahiti-to-fiji')!;
      expect(edge).toBeDefined();

      const forwardPts = sampleCorridorWeatherPoints(edge, 'forward', 5);
      expect(forwardPts).toHaveLength(5);
      expect(forwardPts[0].cumulativeNM).toBe(0);
      expect(forwardPts[4].cumulativeNM).toBe(edge.distanceNM);

      for (const pt of forwardPts) {
        expect(pt.lon).toBeGreaterThanOrEqual(-180);
        expect(pt.lon).toBeLessThanOrEqual(180);
        // Must never cut through Greenwich (lon ~ 0); all points remain in South Pacific (|lon| > 140)
        expect(Math.abs(pt.lon)).toBeGreaterThan(140);
        expect(pt.lat).toBeLessThan(-10);
        expect(pt.lat).toBeGreaterThan(-25);
        expect(pt.isInland).toBe(false);
      }

      const reversePts = sampleCorridorWeatherPoints(edge, 'reverse', 5);
      expect(reversePts).toHaveLength(5);
      expect(reversePts[0].lon).toBeCloseTo(forwardPts[4].lon, 2);
      expect(reversePts[4].lon).toBeCloseTo(forwardPts[0].lon, 2);
      for (const pt of reversePts) {
        expect(Math.abs(pt.lon)).toBeGreaterThan(140);
      }
    });

    it('keeps costa-rica-to-panama marine (isInland = false) while marking pure inland corridors inland', () => {
      const panamaEdge = CORRIDOR_EDGE_MAP.get('costa-rica-to-panama')!;
      const seawayEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
      const wellandEdge = CORRIDOR_EDGE_MAP.get('welland-to-chicago')!;

      expect(isPureInlandWeatherCorridor(panamaEdge)).toBe(false);
      expect(isPureInlandWeatherCorridor(seawayEdge)).toBe(true);
      expect(isPureInlandWeatherCorridor(wellandEdge)).toBe(true);

      const panamaPts = sampleCorridorWeatherPoints(panamaEdge, 'forward', 5);
      expect(panamaPts.every((p) => p.isInland === false)).toBe(true);

      const seawayPts = sampleCorridorWeatherPoints(seawayEdge, 'forward', 5);
      expect(seawayPts.every((p) => p.isInland === true)).toBe(true);
    });
  });

  describe('GO / CAUTION / NO_GO departure scoring thresholds', () => {
    const shortCoastalEdge = CORRIDOR_EDGE_MAP.get('gibraltar-to-mallorca')!;

    it('scores favorable beam-reaching breeze with benign seas as GO (>= 70)', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      // Course is ~065°T -> beam reach wind from ~155°T
      const forecasts = makeConstantForecasts(pts.length, {
        windKts: 15,
        gustKts: 18,
        windDirDeg: (pts[0].bearingDeg + 90) % 360,
        waveFt: 3.2,
        wavePeriodSec: 8,
      });

      const analysis = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.windows).toHaveLength(7);
      expect(analysis.windows[0].verdict).toBe('GO');
      expect(analysis.windows[0].score).toBeGreaterThanOrEqual(70);
      expect(analysis.windows[0].peakWaveFt).toBe(3.2);
      expect(analysis.windows[0].horizonTruncated).toBe(false);
      for (const w of analysis.windows) {
        for (const r of w.reasons) {
          expect(r).not.toMatch(EMOJI_OR_DINGBAT_REGEX);
        }
      }
    });

    it('triggers CAUTION for fresh gusts (25-33.9 kt), elevated waves (8-11.9 ft), upwind beat, or moderate barometer drop', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      const gusty = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 19,
          gustKts: 27,
          windDirDeg: beamDir,
          waveFt: 5.0,
        }),
      });
      expect(gusty.windows[0].verdict).toBe('CAUTION');
      expect(gusty.windows[0].score).toBeGreaterThanOrEqual(40);
      expect(gusty.windows[0].score).toBeLessThanOrEqual(69);

      const waveCaution = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 16,
          gustKts: 20,
          windDirDeg: beamDir,
          waveFt: 9.5,
          wavePeriodSec: 10,
        }),
      });
      expect(waveCaution.windows[0].verdict).toBe('CAUTION');

      const upwindBeat = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 19,
          gustKts: 21,
          windDirDeg: (pts[0].bearingDeg + 35) % 360,
          waveFt: 4.5,
        }),
      });
      expect(upwindBeat.windows[0].verdict).toBe('CAUTION');

      const baroDrop = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 14,
          gustKts: 17,
          windDirDeg: beamDir,
          waveFt: 3.5,
          mutateHour: (h) => ({
            pressureHpa: h >= 12 ? 1012.5 : 1015.5, // -3.0 hPa / 3h
          }),
        }),
      });
      expect(baroDrop.windows[0].verdict).toBe('CAUTION');
      expect(baroDrop.windows[0].maxPressureDrop3hHpa).toBeLessThanOrEqual(-2.0);
    });

    it('triggers NO_GO for gale gusts >= 34 kt, sustained >= 28 kt, waves >= 12 ft, steep chop, or rapid barometer drop <= -4 hPa/3h', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      const galeGust = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 24,
          gustKts: 35,
          windDirDeg: beamDir,
          waveFt: 6,
        }),
      });
      expect(galeGust.windows[0].verdict).toBe('NO_GO');
      expect(galeGust.windows[0].score).toBeLessThanOrEqual(39);

      const bigSeas = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 18,
          gustKts: 22,
          windDirDeg: beamDir,
          waveFt: 12.0,
          wavePeriodSec: 11,
        }),
      });
      expect(bigSeas.windows[0].verdict).toBe('NO_GO');

      const steepChop = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 18,
          gustKts: 22,
          windDirDeg: beamDir,
          waveFt: 8.5,
          wavePeriodSec: 5.5,
        }),
      });
      expect(steepChop.windows[0].verdict).toBe('NO_GO');

      const baroBomb = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 15,
          gustKts: 18,
          windDirDeg: beamDir,
          waveFt: 4.0,
          mutateHour: (h) => ({
            pressureHpa: h >= 12 ? 1009.5 : 1014.0, // -4.5 hPa / 3h
          }),
        }),
      });
      expect(baroBomb.windows[0].verdict).toBe('NO_GO');
      expect(baroBomb.windows[0].maxPressureDrop3hHpa).toBeLessThanOrEqual(-4.0);
    });
  });

  describe('Long crossings, Day-6 in-horizon scoring & null Marine tail', () => {
    it('flags horizonTruncated & horizonNote on sb-to-hawaii and never coerces Day-6 null wave tail (192..239h) to 0 ft', () => {
      const hawaiiEdge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
      const pts = sampleCorridorWeatherPoints(hawaiiEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      // Marine available only through hour 150 so Day-6 departure (hour 152..239) has strictly null wave cells
      const forecasts = makeConstantForecasts(pts.length, {
        hours: 240,
        marineHours: 150,
        windKts: 15,
        gustKts: 19,
        windDirDeg: beamDir,
        waveFt: 5.0,
        wavePeriodSec: 10,
      });

      const analysis = evaluateDepartureWindows({
        edge: hawaiiEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.horizonNote).toMatch(/Live 7-Day Departure Window/i);
      expect(analysis.windows[0].horizonTruncated).toBe(true);
      expect(analysis.windows[0].liveCoverageNM).toBeGreaterThan(500);
      expect(analysis.windows[0].liveCoverageNM).toBeLessThan(hawaiiEdge.distanceNM);

      // Day 6 starts at hour 152 (past marineHours=150) -> peakWaveFt MUST remain null (never 0)
      const day6 = analysis.windows[6];
      expect(day6.horizonTruncated).toBe(true);
      expect(day6.peakWaveFt).toBeNull();
      // Truncated Day 6 must NOT outscore Day 0 when conditions are otherwise identical
      expect(day6.score).toBeLessThanOrEqual(analysis.windows[0].score);
    });

    it('keeps inland corridors wind-only (peakWaveFt: null) and produces deterministic climatology fallback', () => {
      const seawayEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
      const shoalVessel = resolveVesselProfileByKey('shoal-cruiser');
      const pts = sampleCorridorWeatherPoints(seawayEdge, 'forward', 5);
      const forecasts = makeConstantForecasts(pts.length, {
        windKts: 12,
        gustKts: 16,
        waveFt: null,
      });

      const analysis = evaluateDepartureWindows({
        edge: seawayEdge,
        direction: 'forward',
        vessel: shoalVessel,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.isInlandCorridor).toBe(true);
      expect(analysis.windows.every((w) => w.peakWaveFt === null)).toBe(true);

      const fallback = createClimatologyFallbackWindow(
        seawayEdge,
        'forward',
        shoalVessel,
        'Upstream timeout',
        new Date('2026-07-15T12:00:00Z')
      );
      expect(fallback.status).toBe('fallback');
      expect(fallback.windows).toHaveLength(7);
      expect(fallback.fallbackReason).toBe('Upstream timeout');
      expect(fallback.isInlandCorridor).toBe(true);
      expect(fallback.windows.every((w) => w.peakWaveFt === null)).toBe(true);
      expect(fallback.buoys.coverageNote).toContain('Inland');
    });
  });

  describe('Adversarial & Regression Invariants (Iteration 2 Fixes A–I)', () => {
    const shortCoastalEdge = CORRIDOR_EDGE_MAP.get('gibraltar-to-mallorca')!;

    it('Fix A1: 24h short forecast never fabricates GO (90) on unobserved Days 1..6 and prefers observed Day 0', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;
      const forecasts = makeConstantForecasts(pts.length, {
        hours: 24,
        marineHours: 24,
        windKts: 19,
        gustKts: 26, // Day 0 is observed CAUTION
        windDirDeg: beamDir,
        waveFt: 4.5,
      });

      const analysis = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.windows[0].verdict).toBe('CAUTION');
      expect(analysis.windows[0].liveCoverageNM).toBeGreaterThan(0);
      expect(analysis.bestWindowIndex).toBe(0);

      for (let d = 1; d < 7; d++) {
        const w = analysis.windows[d];
        expect(w.liveCoverageNM).toBe(0);
        expect(w.horizonTruncated).toBe(true);
        expect(w.verdict).toBe('CAUTION');
        expect(w.score).toBeLessThanOrEqual(45);
        expect(w.score).toBeLessThan(analysis.windows[0].score);
        expect(w.reasons).toContain(
          'No live forecast data available within this departure window.'
        );
        expect(w.reasons.join(' ')).not.toMatch(/Favorable reaching angle|Strong polar speed/i);
      }
    });

    it('Fix A2: all-null 240h arrays never fabricate GO bonuses and report zero live coverage', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const forecasts = makeConstantForecasts(pts.length, {
        hours: 240,
        marineHours: 0,
        waveFt: null,
        mutateHour: () => ({
          windKts: null,
          gustKts: null,
          windDirDeg: null,
          pressureHpa: null,
        }),
      });

      const analysis = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      for (const w of analysis.windows) {
        expect(w.verdict).toBe('CAUTION');
        expect(w.score).toBeLessThanOrEqual(45);
        expect(w.peakWaveFt).toBeNull();
        expect(w.liveCoverageNM).toBe(0);
        expect(w.reasons).toContain(
          'No live forecast data available within this departure window.'
        );
        expect(w.reasons.join(' ')).not.toMatch(/Favorable reaching angle|Strong polar speed/i);
      }
    });

    it('Fix A3: single sample point with 24h forecast marks Day 1+ horizonTruncated=true', () => {
      const syntheticSinglePtEdge = {
        ...shortCoastalEdge,
        waypoints: [shortCoastalEdge.waypoints[0]] as [number, number][],
      };
      const pts = sampleCorridorWeatherPoints(syntheticSinglePtEdge, 'forward', 5);
      expect(pts).toHaveLength(1);

      const forecasts = makeConstantForecasts(1, {
        hours: 24,
        marineHours: 24,
        windKts: 14,
        gustKts: 17,
        waveFt: 3.5,
      });

      const analysis = evaluateDepartureWindows({
        edge: syntheticSinglePtEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.windows[0].horizonTruncated).toBe(false);
      expect(analysis.windows[1].horizonTruncated).toBe(true);
      expect(analysis.windows[1].score).toBeLessThanOrEqual(45);
      expect(analysis.bestWindowIndex).toBe(0);
    });

    it('Fix B: stride=1 inspects odd-hour h=21 gale/wave/baro spike on sb-to-hawaii (>48h segment)', () => {
      const hawaiiEdge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
      const pts = sampleCorridorWeatherPoints(hawaiiEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      const forecasts = makeConstantForecasts(pts.length, {
        hours: 240,
        marineHours: 192,
        windKts: 15,
        gustKts: 18,
        windDirDeg: beamDir,
        pressureHpa: 1016,
        waveFt: 4.0,
        wavePeriodSec: 10,
        mutateHour: (h) =>
          h === 21
            ? { windKts: 35, gustKts: 45, waveFt: 16.0, swellFt: 16.0, pressureHpa: 1010.0 }
            : {},
      });

      const analysis = evaluateDepartureWindows({
        edge: hawaiiEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.windows[0].verdict).toBe('NO_GO');
      expect(analysis.windows[0].peakGustKts).toBe(45);
      expect(analysis.windows[0].peakWindKts).toBe(35);
      expect(analysis.windows[0].peakWaveFt).toBe(16);
      expect(analysis.windows[0].maxPressureDrop3hHpa).toBeLessThanOrEqual(-4);
    });

    it('Fix C1/C2: uniform static 240h weather on panama-to-key-west and miami-to-norfolk-icw never lets truncated days beat full-horizon Day 0 or awards inland reaching bonus', () => {
      const panamaEdge = CORRIDOR_EDGE_MAP.get('panama-to-key-west')!;
      const panamaPts = sampleCorridorWeatherPoints(panamaEdge, 'forward', 5);
      const panamaAnalysis = evaluateDepartureWindows({
        edge: panamaEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: panamaPts,
        sampleForecasts: makeConstantForecasts(panamaPts.length, {
          hours: 240,
          marineHours: 240,
          windKts: 15,
          gustKts: 18,
          windDirDeg: 64,
          waveFt: 4.0,
          wavePeriodSec: 9,
        }),
      });

      expect(panamaAnalysis.windows[0].horizonTruncated).toBe(false);
      expect(panamaAnalysis.windows[panamaAnalysis.bestWindowIndex].horizonTruncated).toBe(false);
      for (const w of panamaAnalysis.windows) {
        if (w.horizonTruncated) {
          expect(w.score).toBeLessThanOrEqual(panamaAnalysis.windows[0].score);
        }
      }

      const icwEdge = CORRIDOR_EDGE_MAP.get('miami-to-norfolk-icw')!;
      const icwPts = sampleCorridorWeatherPoints(icwEdge, 'forward', 5);
      const icwAnalysis = evaluateDepartureWindows({
        edge: icwEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: icwPts,
        sampleForecasts: makeConstantForecasts(icwPts.length, {
          hours: 240,
          marineHours: 0,
          windKts: 15,
          gustKts: 18,
          windDirDeg: 78.9,
          waveFt: null,
        }),
      });

      expect(icwAnalysis.isInlandCorridor).toBe(true);
      expect(icwAnalysis.windows[0].horizonTruncated).toBe(false);
      expect(icwAnalysis.windows[icwAnalysis.bestWindowIndex].horizonTruncated).toBe(false);
      for (const w of icwAnalysis.windows) {
        expect(w.reasons.join(' ')).not.toMatch(/Favorable reaching angle/i);
        if (w.horizonTruncated) {
          expect(w.score).toBeLessThanOrEqual(icwAnalysis.windows[0].score);
        }
      }
    });

    it('Fix C3: shorter marine feed (marineHours=150) with 9 ft CAUTION seas does not invert Day 6 into GO above Days 0..5', () => {
      const hawaiiEdge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
      const pts = sampleCorridorWeatherPoints(hawaiiEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      const analysis = evaluateDepartureWindows({
        edge: hawaiiEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          hours: 240,
          marineHours: 150,
          windKts: 15,
          gustKts: 18,
          windDirDeg: beamDir,
          waveFt: 9.0,
          wavePeriodSec: 11,
        }),
      });

      expect(analysis.windows[0].verdict).toBe('CAUTION');
      expect(analysis.windows[6].peakWaveFt).toBeNull();
      expect(analysis.windows[6].verdict).toBe('CAUTION');
      expect(analysis.windows[6].score).toBeLessThan(analysis.windows[0].score);
      expect(analysis.windows[6].reasons).toContain(
        'Marine wave forecast unavailable for this departure window; sea state unverified.'
      );
      expect(analysis.bestWindowIndex).toBe(0);
      for (const r of analysis.windows[6].reasons) {
        expect(r).not.toMatch(EMOJI_OR_DINGBAT_REGEX);
      }
    });

    it('Fix D: evaluates steep chop independently per wave train (3 ft @ 5s + 9 ft @ 15s is CAUTION, not NO_GO)', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      const benignMixed = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 15,
          gustKts: 18,
          windDirDeg: beamDir,
          waveFt: 3.0,
          wavePeriodSec: 5.0,
          swellFt: 9.0,
          swellPeriodSec: 15.0,
        }),
      });
      expect(benignMixed.windows[0].verdict).toBe('CAUTION');
      expect(benignMixed.windows[0].peakWaveFt).toBe(9.0);
      expect(benignMixed.windows[0].reasons.join(' ')).not.toMatch(/Steep short-period chop/i);

      const steepSwell = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 15,
          gustKts: 18,
          windDirDeg: beamDir,
          waveFt: 3.0,
          wavePeriodSec: 10.0,
          swellFt: 8.5,
          swellPeriodSec: 5.8,
        }),
      });
      expect(steepSwell.windows[0].verdict).toBe('NO_GO');
    });

    it('Fix E: compares rounded peakGust/peakWind/peakWave against thresholds (33.96->34, 27.96->28, 11.96->12 are NO_GO)', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      const gustEdge = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 20,
          gustKts: 33.96,
          windDirDeg: beamDir,
          waveFt: 4.0,
        }),
      });
      expect(gustEdge.windows[0].peakGustKts).toBe(34);
      expect(gustEdge.windows[0].verdict).toBe('NO_GO');

      const windEdge = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 27.96,
          gustKts: 30,
          windDirDeg: beamDir,
          waveFt: 4.0,
        }),
      });
      expect(windEdge.windows[0].peakWindKts).toBe(28);
      expect(windEdge.windows[0].verdict).toBe('NO_GO');

      const waveEdge = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 15,
          gustKts: 18,
          windDirDeg: beamDir,
          waveFt: 11.96,
          wavePeriodSec: 11,
        }),
      });
      expect(waveEdge.windows[0].peakWaveFt).toBe(12);
      expect(waveEdge.windows[0].verdict).toBe('NO_GO');
    });

    it('Fix F & G: normalizeBearing stays strictly < 360 (359.96 -> 0) and horizonNote never clamps small coverage upward to ~100 NM', () => {
      const nearNorthEdge = {
        ...shortCoastalEdge,
        id: 'synthetic-near-north',
        distanceNM: 60,
        waypoints: [
          [0, 0],
          [-0.0007, 1.0],
        ] as [number, number][],
      };
      const pts = sampleCorridorWeatherPoints(nearNorthEdge, 'forward', 3);
      for (const pt of pts) {
        expect(pt.bearingDeg).toBeGreaterThanOrEqual(0);
        expect(pt.bearingDeg).toBeLessThan(360);
      }
      expect(pts[0].bearingDeg).toBe(0);

      // 11h total forecast starting at 00:00Z -> Day 0 starts at h=8, only 3h left (~20-23 NM covered on 60 NM corridor)
      const shortForecast = makeConstantForecasts(pts.length, {
        hours: 11,
        marineHours: 11,
        windKts: 14,
        gustKts: 17,
        windDirDeg: 90,
        waveFt: 3.0,
      });
      const analysis = evaluateDepartureWindows({
        edge: nearNorthEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: shortForecast,
      });

      expect(analysis.windows[0].horizonTruncated).toBe(true);
      expect(analysis.windows[0].liveCoverageNM).toBeGreaterThan(0);
      expect(analysis.windows[0].liveCoverageNM).toBeLessThan(40);
      expect(analysis.horizonNote).toBeDefined();
      expect(analysis.horizonNote).not.toContain('~100 NM');
      expect(analysis.horizonNote).toMatch(/first ~[1-5]0 NM/);
    });

    it('Fix H & I: post-08:00Z start clamps Day 0 to index 0 (no skipped early gale) and impassable current skips destination hour 0', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;
      const postEightTimes = buildHourlyTimestamps(240, '2026-07-01T12:00:00Z');
      const postEightForecasts = makeConstantForecasts(pts.length, {
        hours: 240,
        marineHours: 192,
        windKts: 14,
        gustKts: 17,
        windDirDeg: beamDir,
        waveFt: 3.5,
        mutateHour: (h) => (h <= 5 ? { windKts: 30, gustKts: 40 } : {}),
      }).map((f) => ({ ...f, hourlyTimeUtc: postEightTimes }));

      const postEightAnalysis = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: postEightForecasts,
      });
      expect(postEightAnalysis.windows[0].verdict).toBe('NO_GO');
      expect(postEightAnalysis.windows[0].peakGustKts).toBe(40);

      // Opposing current impassable: destination point has 50 kt gale at hour 0, origin has calm 10 kt
      const oppRad = (((pts[0].bearingDeg + 180) % 360) * Math.PI) / 180;
      const blockedEdge = {
        ...shortCoastalEdge,
        currentVector: {
          uKts: 15 * Math.sin(oppRad),
          vKts: 15 * Math.cos(oppRad),
          label: 'Synthetic 15 kt opposing current',
        },
      };
      const blockedForecasts = makeConstantForecasts(pts.length, {
        hours: 240,
        marineHours: 192,
        windKts: 10,
        gustKts: 12,
        windDirDeg: beamDir,
        waveFt: 2.0,
        mutateHour: (_h, pointIdx) =>
          pointIdx === pts.length - 1 ? { windKts: 45, gustKts: 55, waveFt: 18 } : {},
      });
      const blockedAnalysis = evaluateDepartureWindows({
        edge: blockedEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: blockedForecasts,
      });
      expect(blockedAnalysis.windows[0].verdict).toBe('NO_GO');
      expect(blockedAnalysis.windows[0].avgPolarSogKts).toBe(0);
      // Destination hour-0 55 kt gust must NOT be mixed in when origin departure is blocked
      expect(blockedAnalysis.windows[0].peakGustKts).toBe(12);
      expect(blockedAnalysis.windows[0].peakWaveFt).toBe(2);
    });
  });

  describe('Iteration 3 Oscillation Guard (Two-Pillar Coverage-Integral & Bearing Persistence)', () => {
    it('maintains 0 day-pair inversions, bestWindowIndex === 0, and 0 inland reaching emissions across all 70 corridors x 2 directions under uniform static weather', () => {
      expect(CORRIDOR_EDGES).toHaveLength(70);

      const timestamps = buildHourlyTimestamps(240);
      const compassDirs = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
      const speeds = [12, 15, 18, 20, 21.9];
      const presArr = new Array<number | null>(240).fill(1016);
      const waveArr = Array.from({ length: 240 }, (_, h) => (h < 192 ? 4.0 : null));
      const perArr = Array.from({ length: 240 }, (_, h) => (h < 192 ? 10 : null));
      const swellDirArr = Array.from({ length: 240 }, (_, h) => (h < 192 ? 270 : null));

      const buildFastForecasts = (
        pointCount: number,
        windKts: number,
        windDirDeg: number
      ): SamplePoint7DayForecast[] => {
        const windArr = new Array<number | null>(240).fill(windKts);
        const gustArr = new Array<number | null>(240).fill(windKts + 3);
        const dirArr = new Array<number | null>(240).fill(windDirDeg);
        return Array.from({ length: pointCount }, (_, pointIndex) => ({
          pointIndex,
          hourlyTimeUtc: timestamps,
          windSpeedKts: windArr,
          windDirectionDeg: dirArr,
          windGustKts: gustArr,
          pressureHpa: presArr,
          waveHeightFt: waveArr,
          wavePeriodSec: perArr,
          swellHeightFt: waveArr,
          swellPeriodSec: perArr,
          swellDirectionDeg: swellDirArr,
        }));
      };

      const prebuiltByDirSpeed = new Map<string, SamplePoint7DayForecast[]>();
      for (const wd of compassDirs) {
        for (const ws of speeds) {
          prebuiltByDirSpeed.set(`${wd}:${ws}`, buildFastForecasts(5, ws, wd));
        }
      }

      let dayPairInversions = 0;
      let bestWindowInversions = 0;
      let inlandReachingViolations = 0;
      let emojiViolations = 0;
      let evaluatedCases = 0;

      for (const edge of CORRIDOR_EDGES) {
        for (const direction of ['forward', 'reverse'] as const) {
          const pts = sampleCorridorWeatherPoints(edge, direction, 5);
          const beamDir = (pts[0].bearingDeg + 90) % 360;

          for (const ws of speeds) {
            const scenarios: Array<{ wd: number; forecasts: SamplePoint7DayForecast[] }> = [
              ...compassDirs.map((wd) => ({
                wd,
                forecasts: prebuiltByDirSpeed.get(`${wd}:${ws}`)!.slice(0, pts.length),
              })),
              {
                wd: beamDir,
                forecasts: buildFastForecasts(pts.length, ws, beamDir),
              },
            ];

            for (const { forecasts } of scenarios) {
              evaluatedCases += 1;
              const analysis = evaluateDepartureWindows({
                edge,
                direction,
                vessel: SUR_LA_MER_ENVELOPE,
                samplePoints: pts,
                sampleForecasts: forecasts,
              });

              if (analysis.bestWindowIndex !== 0) {
                bestWindowInversions += 1;
              }
              for (let i = 0; i < 7; i++) {
                const reasonText = analysis.windows[i].reasons.join(' ');
                if (
                  analysis.isInlandCorridor &&
                  /Favorable reaching angle/i.test(reasonText)
                ) {
                  inlandReachingViolations += 1;
                }
                if (EMOJI_OR_DINGBAT_REGEX.test(reasonText)) {
                  emojiViolations += 1;
                }
                for (let j = i + 1; j < 7; j++) {
                  if (analysis.windows[j].score > analysis.windows[i].score) {
                    dayPairInversions += 1;
                  }
                }
              }
            }
          }
        }
      }

      expect(evaluatedCases).toBe(70 * 2 * 13 * 5);
      expect(dayPairInversions).toBe(0);
      expect(bestWindowInversions).toBe(0);
      expect(inlandReachingViolations).toBe(0);
      expect(emojiViolations).toBe(0);
    }, 30_000);

    it('holds strict non-increasing monotonicity on all 11 previously inverting curved/shifted corridors', () => {
      const cases: Array<{
        edgeId: string;
        direction: 'forward' | 'reverse';
        windKts: number;
        windDirDeg: number;
      }> = [
        { edgeId: 'panama-to-key-west', direction: 'reverse', windKts: 15, windDirDeg: 316 },
        { edgeId: 'halifax-to-st-johns', direction: 'forward', windKts: 15, windDirDeg: 0 },
        { edgeId: 'cabo-to-zihua', direction: 'forward', windKts: 12, windDirDeg: 60 },
        { edgeId: 'cayman-to-exumas', direction: 'reverse', windKts: 20, windDirDeg: 120 },
        { edgeId: 'sb-to-cabo', direction: 'reverse', windKts: 20, windDirDeg: 30 },
        { edgeId: 'panama-to-mobile', direction: 'forward', windKts: 20, windDirDeg: 30 },
        { edgeId: 'azores-to-halifax-direct', direction: 'reverse', windKts: 20, windDirDeg: 150 },
        { edgeId: 'bermuda-to-horta', direction: 'forward', windKts: 12, windDirDeg: 120 },
        { edgeId: 'sb-to-hawaii', direction: 'reverse', windKts: 15, windDirDeg: 180 },
        { edgeId: 'tahiti-to-fiji', direction: 'reverse', windKts: 15, windDirDeg: 30 },
        { edgeId: 'cabot-to-tadoussac', direction: 'reverse', windKts: 18, windDirDeg: 300 },
      ];

      for (const c of cases) {
        const edge = CORRIDOR_EDGE_MAP.get(c.edgeId)!;
        expect(edge).toBeDefined();
        const pts = sampleCorridorWeatherPoints(edge, c.direction, 5);
        const analysis = evaluateDepartureWindows({
          edge,
          direction: c.direction,
          vessel: SUR_LA_MER_ENVELOPE,
          samplePoints: pts,
          sampleForecasts: makeConstantForecasts(pts.length, {
            hours: 240,
            marineHours: 192,
            windKts: c.windKts,
            gustKts: c.windKts + 3,
            windDirDeg: c.windDirDeg,
            waveFt: 4.0,
            wavePeriodSec: 10,
          }),
        });

        expect(analysis.bestWindowIndex).toBe(0);
        for (let i = 0; i < 6; i++) {
          expect(analysis.windows[i + 1].score).toBeLessThanOrEqual(
            analysis.windows[i].score
          );
        }
      }
    });

    it('preserves real-world sailing utility: healthy sb-to-hawaii Day 0 >= 75 and calm Day 6 beats Day 0 NO_GO gale or CAUTION front', () => {
      const hawaiiEdge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
      const hawaiiPts = sampleCorridorWeatherPoints(hawaiiEdge, 'forward', 5);
      const beamDir = (hawaiiPts[0].bearingDeg + 90) % 360;
      const runDir = (hawaiiPts[0].bearingDeg + 180) % 360;
      const headDir = hawaiiPts[0].bearingDeg;

      // Healthy sb-to-hawaii Day 0 across beam reach, dead run, and headwind motoring
      for (const wd of [beamDir, runDir, headDir]) {
        const healthy = evaluateDepartureWindows({
          edge: hawaiiEdge,
          direction: 'forward',
          vessel: SUR_LA_MER_ENVELOPE,
          samplePoints: hawaiiPts,
          sampleForecasts: makeConstantForecasts(hawaiiPts.length, {
            hours: 240,
            marineHours: 192,
            windKts: 14,
            gustKts: 17,
            windDirDeg: wd,
            waveFt: 4.0,
            wavePeriodSec: 10,
          }),
        });
        expect(healthy.windows[0].verdict).toBe('GO');
        expect(healthy.windows[0].score).toBeGreaterThanOrEqual(75);
        expect(healthy.windows[6].score).toBeLessThanOrEqual(healthy.windows[0].score);
        expect(healthy.bestWindowIndex).toBe(0);
      }

      // Day 0..5 NO_GO gale (40 kt, 14 ft) clearing to calm Day 6 (14 kt, 4 ft) on sb-to-hawaii
      const hawaiiClearingGale = evaluateDepartureWindows({
        edge: hawaiiEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: hawaiiPts,
        sampleForecasts: makeConstantForecasts(hawaiiPts.length, {
          hours: 240,
          marineHours: 192,
          windKts: 14,
          gustKts: 17,
          windDirDeg: beamDir,
          waveFt: 4.0,
          wavePeriodSec: 10,
          mutateHour: (h) =>
            h < 152
              ? { windKts: 40, gustKts: 48, waveFt: 14.0, swellFt: 14.0 }
              : {},
        }),
      });
      expect(hawaiiClearingGale.windows[0].verdict).toBe('NO_GO');
      expect(hawaiiClearingGale.windows[6].verdict).toBe('GO');
      expect(hawaiiClearingGale.bestWindowIndex).toBe(6);

      // Day 0..5 NO_GO gale clearing to calm Day 6 on panama-to-key-west
      const panamaEdge = CORRIDOR_EDGE_MAP.get('panama-to-key-west')!;
      const panamaPts = sampleCorridorWeatherPoints(panamaEdge, 'forward', 5);
      const panamaBeam = (panamaPts[0].bearingDeg + 90) % 360;
      const panamaClearingGale = evaluateDepartureWindows({
        edge: panamaEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: panamaPts,
        sampleForecasts: makeConstantForecasts(panamaPts.length, {
          hours: 240,
          marineHours: 192,
          windKts: 14,
          gustKts: 17,
          windDirDeg: panamaBeam,
          waveFt: 4.0,
          wavePeriodSec: 10,
          mutateHour: (h) =>
            h < 152
              ? { windKts: 40, gustKts: 48, waveFt: 14.0, swellFt: 14.0 }
              : {},
        }),
      });
      expect(panamaClearingGale.windows[0].verdict).toBe('NO_GO');
      expect(panamaClearingGale.windows[6].verdict).toBe('GO');
      expect(panamaClearingGale.bestWindowIndex).toBe(6);

      // Day 0..5 CAUTION front (27 kt gusts, 9.5 ft seas) clearing to calm Day 6 (14 kt, 4 ft)
      const panamaClearingFront = evaluateDepartureWindows({
        edge: panamaEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: panamaPts,
        sampleForecasts: makeConstantForecasts(panamaPts.length, {
          hours: 240,
          marineHours: 192,
          windKts: 14,
          gustKts: 17,
          windDirDeg: panamaBeam,
          waveFt: 4.0,
          wavePeriodSec: 10,
          mutateHour: (h) =>
            h < 152
              ? { windKts: 20, gustKts: 27, waveFt: 9.5, swellFt: 9.5 }
              : {},
        }),
      });
      expect(panamaClearingFront.windows[0].verdict).toBe('CAUTION');
      expect(panamaClearingFront.windows[6].verdict).toBe('GO');
      expect(panamaClearingFront.bestWindowIndex).toBe(6);
    });

    it('lets Day 6 stay GO and beat Day 0 upwind-beat CAUTION when wind eases to 12 kt, shifts to 120 deg, or has a 1-hour puff at h=239', () => {
      const panamaEdge = CORRIDOR_EDGE_MAP.get('panama-to-key-west')!;
      const pts = sampleCorridorWeatherPoints(panamaEdge, 'forward', 5);

      // Case A: 18 kt @ 060° upwind beat on seg 3 eases to 12 kt @ 060° by hour 150
      const easing = evaluateDepartureWindows({
        edge: panamaEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          hours: 240,
          marineHours: 192,
          windKts: 18,
          gustKts: 21,
          windDirDeg: 60,
          waveFt: 4.0,
          wavePeriodSec: 10,
          mutateHour: (h) => (h >= 150 ? { windKts: 12, gustKts: 15 } : {}),
        }),
      });
      expect(easing.windows[0].verdict).toBe('CAUTION');
      expect(easing.windows[6].verdict).toBe('GO');
      expect(easing.windows[6].score).toBeGreaterThan(easing.windows[0].score);

      // Case B: 18 kt @ 060° shifts to 18 kt @ 120° by hour 150
      const shifting = evaluateDepartureWindows({
        edge: panamaEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          hours: 240,
          marineHours: 192,
          windKts: 18,
          gustKts: 21,
          windDirDeg: 60,
          waveFt: 4.0,
          wavePeriodSec: 10,
          mutateHour: (h) => (h >= 150 ? { windDirDeg: 120 } : {}),
        }),
      });
      expect(shifting.windows[0].verdict).toBe('CAUTION');
      expect(shifting.windows[6].verdict).toBe('GO');
      expect(shifting.windows[6].score).toBeGreaterThan(shifting.windows[0].score);

      // Case C: Trailing <=6h vector-mean wind smooths out a single-hour 19 kt puff at hour 239 after steady 12 kt
      const singleHourPuff = evaluateDepartureWindows({
        edge: panamaEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          hours: 240,
          marineHours: 192,
          windKts: 18,
          gustKts: 21,
          windDirDeg: 60,
          waveFt: 4.0,
          wavePeriodSec: 10,
          mutateHour: (h) =>
            h === 239
              ? { windKts: 19, gustKts: 22 }
              : h >= 150
                ? { windKts: 12, gustKts: 15 }
                : {},
        }),
      });
      expect(singleHourPuff.windows[0].verdict).toBe('CAUTION');
      expect(singleHourPuff.windows[6].verdict).toBe('GO');
      expect(singleHourPuff.windows[6].score).toBeGreaterThan(
        singleHourPuff.windows[0].score
      );
    });

    it('strictly obeys D1 (never reads out-of-horizon cells at unreached segments)', () => {
      const hawaiiEdge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
      const pts = sampleCorridorWeatherPoints(hawaiiEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      // 30h forecast: Day 0 covers only ~150 NM inside seg 0 (seg 0 is 555 NM), never reaches pointIndex >= 2
      const forecasts = makeConstantForecasts(pts.length, {
        hours: 30,
        marineHours: 30,
        windKts: 14,
        gustKts: 17,
        windDirDeg: beamDir,
        waveFt: 4.0,
        wavePeriodSec: 10,
        mutateHour: (h, pointIdx) =>
          pointIdx >= 1 && h >= 15
            ? { windKts: 45, gustKts: 55, waveFt: 16.0, swellFt: 16.0 }
            : {},
      });

      const analysis = evaluateDepartureWindows({
        edge: hawaiiEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.windows[0].horizonTruncated).toBe(true);
      expect(analysis.windows[0].verdict).toBe('GO');
      expect(analysis.windows[0].peakGustKts).toBe(17);
      expect(analysis.windows[0].peakWaveFt).toBe(4.0);
    });

    it('Challenge 2: preserves gust and wave caution reasons when windSpeedKts is all-null', () => {
      const shortCoastalEdge = CORRIDOR_EDGE_MAP.get('gibraltar-to-mallorca')!;
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const forecasts = makeConstantForecasts(pts.length, {
        hours: 240,
        marineHours: 192,
        waveFt: 9.5,
        wavePeriodSec: 10,
        mutateHour: () => ({
          windKts: null,
          gustKts: 27,
          windDirDeg: null,
          pressureHpa: 1015,
        }),
      });

      const analysis = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      const day0 = analysis.windows[0];
      expect(day0.verdict).toBe('CAUTION');
      expect(day0.score).toBe(35);
      expect(day0.reasons).toContain(
        'No live forecast data available within this departure window.'
      );
      expect(day0.reasons).toContain('Fresh gusts to 27 kt along corridor.');
      expect(day0.reasons).toContain('Elevated seas to 9.5 ft.');
      for (const r of day0.reasons) {
        expect(r).not.toMatch(EMOJI_OR_DINGBAT_REGEX);
      }
    });
  });
});


