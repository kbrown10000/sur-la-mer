import { CanonicalPortSlug } from './ports';

export const WHALE_SPECIES_IDS = [
  'humpback',
  'gray',
  'blue',
  'sperm',
  'fin',
  'pilot',
  'orca',
] as const;

export type WhaleSpeciesId = (typeof WHALE_SPECIES_IDS)[number];

export const WHALE_THEATER_IDS = [
  'california-baja',
  'mexico-costa-rica',
  'bermuda-banks',
  'azores-trench',
  'gibraltar-med',
] as const;

export type WhaleTheaterId = (typeof WHALE_THEATER_IDS)[number];

export const OVERLAP_TIERS = ['peak', 'strong', 'shoulder'] as const;

export type OverlapTier = (typeof OVERLAP_TIERS)[number];

export interface WhaleSpecies {
  id: WhaleSpeciesId;
  commonName: string;
  scientificName: string;
  family: string;
  lengthRange: string;
  weightRange: string;
  blowDescription: string;
  blowHeightFt: string;
  diveProfile: string;
  voyageHighlight: string;
  identificationTips: string[];
  color: string; // Hex color for map styling
  strokeColor: string;
  imageUrl: string;
  imageAlt: string;
  imageCredit: string;
  imagePosition?: string;
}

export interface WhaleTheater {
  id: WhaleTheaterId;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  center: [number, number]; // [lon, lat]
  zoom: number;
  pitch: number;
  bearing: number;
  bounds: [[number, number], [number, number]]; // [[west, south], [east, north]]
}

export interface WhaleZoneSpeciesPresence {
  speciesId: WhaleSpeciesId;
  tier: OverlapTier;
  seasonalNote: string;
}

export interface WhaleZoneCoordinates {
  lat: number;
  lon: number;
  formatted: string;
}

export interface WhaleZone {
  id: string;
  name: string;
  theaterId: WhaleTheaterId;
  canonicalPortSlug: CanonicalPortSlug;
  portSlug: CanonicalPortSlug;
  orderNumber: string; // e.g. '01', '02', '12'
  coordinates: WhaleZoneCoordinates;
  /**
   * Closed single-ring GeoJSON polygon coordinates: [lon, lat][].
   * Must have length >= 4 with coordinates[0] exactly equal to coordinates[length - 1].
   */
  polygon: [number, number][];
  speciesPresence: WhaleZoneSpeciesPresence[];
  bonusWildlife: string[];
  depthDescription: string;
  passageContext: string;
}

export interface WhaleMigrationCorridor {
  id: string;
  name: string;
  species: WhaleSpeciesId[];
  /** LineString coordinates: [lon, lat][] */
  coordinates: [number, number][];
  season: string;
  description: string;
}

export interface WhaleCalendarCell {
  speciesId: WhaleSpeciesId;
  portSlug: CanonicalPortSlug;
  orderNumber: string;
  portName: string;
  arrivalWindow: string;
  tier: OverlapTier | null;
  zoneId: string | null;
  seasonalNote: string | null;
}

export interface WhaleCalendarRow {
  species: WhaleSpecies;
  cells: WhaleCalendarCell[];
}
