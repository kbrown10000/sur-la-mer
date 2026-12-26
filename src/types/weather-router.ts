import type { InlandBuoyObservation } from '@/lib/buoy-adapter';

export type DepartureWindowVerdict = 'GO' | 'CAUTION' | 'NO_GO';

export interface CorridorSamplePoint {
  index: number;
  label: string;
  lat: number;
  lon: number;
  cumulativeNM: number;
  segmentNM: number;
  bearingDeg: number;
  isInland: boolean;
}

export interface SamplePoint7DayForecast {
  pointIndex: number;
  hourlyTimeUtc: string[];
  windSpeedKts: Array<number | null>;
  windDirectionDeg: Array<number | null>;
  windGustKts: Array<number | null>;
  pressureHpa: Array<number | null>;
  waveHeightFt: Array<number | null> | null;
  wavePeriodSec: Array<number | null> | null;
  swellHeightFt: Array<number | null> | null;
  swellPeriodSec: Array<number | null> | null;
  swellDirectionDeg: Array<number | null> | null;
}

export interface BuoyObservationWithFreshness extends InlandBuoyObservation {
  ageHours: number;
  isStale: boolean;
  stationName?: string;
}

export interface DepartureWindowDay {
  dayIndex: number;
  departIso: string;
  verdict: DepartureWindowVerdict;
  score: number;
  peakWindKts: number;
  peakGustKts: number;
  peakWaveFt: number | null;
  minSwellPeriodSec: number | null;
  minPressureHpa: number | null;
  maxPressureDrop3hHpa: number;
  avgPolarSogKts: number;
  estimatedTransitHours: number;
  motorHoursPct: number;
  maxHeelDeg: number;
  dominantSailPlan: string;
  horizonTruncated: boolean;
  liveCoverageNM: number;
  reasons: string[];
}

export interface CorridorWeatherWindowAnalysis {
  edgeId: string;
  direction: 'forward' | 'reverse';
  vesselId: string;
  isInlandCorridor: boolean;
  samplePoints: CorridorSamplePoint[];
  buoys: {
    origin: BuoyObservationWithFreshness | null;
    destination: BuoyObservationWithFreshness | null;
    coverageNote: string;
  };
  windows: DepartureWindowDay[];
  bestWindowIndex: number;
  horizonNote?: string;
}

export interface CorridorWeatherWindowResponse
  extends CorridorWeatherWindowAnalysis {
  status: 'live' | 'partial' | 'fallback';
  fetchedAt: string;
  fallbackReason?: string;
}
