import { CanonicalPortSlug } from '@/types/ports';

export type OceanBasin = 'pacific' | 'caribbean' | 'atlantic' | 'mediterranean';

export type TransferMode = 'walk' | 'taxi' | 'shuttle' | 'hopper-or-ferry';

export type AttachedStayKind =
  | 'on-site-hotel'
  | 'on-site-condos'
  | 'hotel-and-condos'
  | 'adjacent-walk';

export interface AirportGateway {
  /** 3-letter uppercase IATA code (e.g., 'SJD', 'PTY', 'GIB'). */
  code: string;
  name: string;
  transferMode: TransferMode;
  transferDuration: string;
  transferNote: string;
  nonstopFromCa: boolean;
  usPreclearance?: boolean;
}

export interface MarinaAttachedStay {
  kind: AttachedStayKind;
  label: string;
  propertyName: string;
  detail: string;
}

export interface SecureMarinaHub {
  id: string;
  name: string;
  location: string;
  country: string;
  basin: OceanBasin;
  relatedPortSlugs: CanonicalPortSlug[];
  /** Marks the 5 strategic en-route leg-detour resort marinas featured in their own staging strip. */
  isBonusLegHub?: boolean;
  detourType: 'on-route' | 'detour';
  detourLabel: string;
  maxDraftFt: number;
  maxLoaFt: number;
  securityHighlights: string[];
  haulOutAvailable: boolean;
  attachedStay: MarinaAttachedStay;
  /** 3-letter uppercase IATA code of the nearest commercial airport. */
  nearestAirportCode: string;
  airportTransfer: string;
  nonstopFromCa: boolean;
  skipperNote: string;
  websiteUrl: string;
}

export interface MilestoneTravelHub {
  portSlug: CanonicalPortSlug;
  basin: OceanBasin;
  primaryAirport: AirportGateway;
  backupAirport?: AirportGateway;
  flightFromCa: string;
  flightFromUsEast: string;
  canLeaveBoatAtMilestone: boolean;
  leaveBoatVerdict: string;
  primaryMarinaId: string;
  alternateMarinaIds?: string[];
}

export function hasOnSiteStay(kind: AttachedStayKind): boolean {
  return kind !== 'adjacent-walk';
}
