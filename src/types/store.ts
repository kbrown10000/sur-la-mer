import type { CanonicalPortSlug } from '@/types/ports';

export type StoreCategoryId =
  | 'tees-layers'
  | 'hats-sun'
  | 'cockpit-deck'
  | 'crew-extras';

export type StoreSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'ONE_SIZE';

export type StoreHandoffMethod =
  | 'santa_barbara'
  | 'milestone_port'
  | 'ship_home';

export type CustomTeeMotifId =
  | 'tethered-starlink'
  | 'live-best-life'
  | 'move-blue-dot'
  | 'baja-sol';

export interface StoreColorway {
  id: string;
  name: string;
  hex: string;
  inkHex: string;
  ringHex: string;
}

export interface StoreProduct {
  slug: string;
  sku: string;
  name: string;
  shortTitle: string;
  tagline: string;
  category: StoreCategoryId;
  estimatedPriceUsd: number;
  badge?: string;
  flagship?: boolean;
  imageSrc: string;
  altImageSrc?: string;
  altImageLabel?: string;
  imageAlt: string;
  colorways: StoreColorway[];
  sizes: StoreSize[];
  sailorSpec: string;
  description: string;
  highlights: string[];
  fabricOrMaterial: string;
  linkedPortSlug?: CanonicalPortSlug;
}

export interface StoreCategoryMeta {
  id: StoreCategoryId;
  label: string;
  shortLabel: string;
  kicker: string;
}

export interface CustomTeeMotif {
  id: CustomTeeMotifId;
  label: string;
  headline: string;
  subline: string;
  accentNote: string;
}

export interface CustomTeeConfig {
  colorwayId: string;
  motifId: CustomTeeMotifId;
  crewHandle: string;
  milestoneSlug: CanonicalPortSlug;
  customLine: string;
}

export interface SeaBagItem {
  lineId: string;
  itemSlug: string;
  size: StoreSize;
  colorwayId: string;
  quantity: number;
  customTee?: CustomTeeConfig;
}

export interface PublicReservationLine {
  itemSlug: string;
  itemName: string;
  size: StoreSize;
  colorwayId: string;
  colorwayName: string;
  quantity: number;
  unitPriceUsd: number;
  customTee?: CustomTeeConfig;
}

/**
 * Strictly non-PII reservation record returned to public pages.
 * NEVER includes email, phone, or shipping address/notes.
 */
export interface PublicStoreReservation {
  id: string;
  reservationCode: string;
  displayName: string;
  handoffMethod: StoreHandoffMethod;
  handoffPortSlug: CanonicalPortSlug | null;
  crewNote: string | null;
  items: PublicReservationLine[];
  totalItems: number;
  estimatedTotalUsd: number;
  createdAt: string;
  isSeeded?: boolean;
}

export interface StoreStateResponse {
  success: boolean;
  batchTargetPieces: number;
  totalPiecesReserved: number;
  totalVotes: number;
  itemVotes: Record<string, number>;
  itemReservations: Record<string, number>;
  recentReservations: PublicStoreReservation[];
  source: 'supabase' | 'fallback';
}

export interface StoreOrderSubmissionPayload {
  displayName: string;
  email: string;
  handoffMethod: StoreHandoffMethod;
  handoffPortSlug?: CanonicalPortSlug | null;
  crewNote?: string;
  shippingNotes?: string;
  items: Array<{
    itemSlug: string;
    size: StoreSize;
    colorwayId: string;
    quantity: number;
    customTee?: CustomTeeConfig;
  }>;
  website?: string;
}

export interface StoreOrderResponse {
  success: boolean;
  message: string;
  reservation?: PublicStoreReservation;
  source?: 'supabase' | 'fallback';
  errors?: Record<string, string[]>;
}

export interface StoreVoteResponse {
  success: boolean;
  message?: string;
  itemSlug?: string;
  voteCount?: number;
  voted?: boolean;
  source?: 'supabase' | 'fallback';
}
