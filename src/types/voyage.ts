export interface GeoCoordinates {
  lat: number;
  lon: number;
}

export interface GeoBounds {
  lonMin: number;
  lonMax: number;
  latMin: number;
  latMax: number;
}

export interface RouteTrackPoint {
  lon: number;
  lat: number;
  portIdx?: number;
  name?: string;
}

export interface PassageLeg {
  id: number;
  short: string;
  name: string;
  region: string;
  lon: number;
  lat: number;
  monthLabel: string;
  monthNum: number;
  legNM: number;
  cumNM: number;
  days: number;
  windMin: number;
  windMax: number;
  windDir: string;
  windDeg: number;
  boatSpeed: number;
  twa: number;
  pos: string;
  sails: string;
  seaState: string;
  current: string;
  waterAir: string;
  hurricaneRisk: number;
  peakDangerHere: number;
  funIndex: number;
  stay: string;
  tagline: string;
  marina: string;
  drink: string;
  tip: string;
}

export interface TelemetryState {
  monthLabel: string;
  milesLogged: number;
  totalMiles: number;
  prevailingWind: string;
  boatSpeed: number;
  pointOfSail: string;
  waterAirTemp: string;
  hurricaneRiskPct: number;
  progress: number;
  activePortIndex: number;
}

export interface LayerToggles {
  showWind: boolean;
  showCurrents: boolean;
  showHurricanes: boolean;
  showLabels: boolean;
}

export interface WindVector {
  u: number;
  v: number;
}

export interface OceanCurrentRibbon {
  name: string;
  speedKts: number;
  points: [number, number][];
}

export type StormZoneBasin =
  | 'east_pacific'
  | 'atlantic'
  | 'gulf_of_mexico'
  | 'caribbean'
  | 'north_atlantic'
  | 'st_lawrence_estuary'
  | 'st_lawrence_seaway'
  | 'us_east_coast'
  | 'great_lakes'
  | 'mediterranean'
  | 'central_pacific'
  | 'south_pacific'
  | 'eastern_mediterranean'
  | 'eastern_med'
  | 'adriatic'
  | 'subarctic_atlantic'
  | 'patagonia_high_lat'
  | 'north_sea_baltic';

export type ClimatologyBasinId = StormZoneBasin;

export interface StormZoneDefinition {
  name: string;
  lon: number;
  lat: number;
  radiusLon: number;
  label: string;
  basin: StormZoneBasin;
  hazardKind?: 'tropical-cyclone' | 'sea-ice' | 'lock-closure' | 'gale';
}
