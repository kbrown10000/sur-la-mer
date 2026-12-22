import { CanonicalPortSlug, PortLifestyleGuide } from '@/types/ports';
import { PACIFIC_LIFESTYLE_GUIDES } from './port-lifestyle-pacific';
import { ATLANTIC_LIFESTYLE_GUIDES } from './port-lifestyle-atlantic';

export const PORT_LIFESTYLE_GUIDES: Record<CanonicalPortSlug, PortLifestyleGuide> = {
  ...PACIFIC_LIFESTYLE_GUIDES,
  ...ATLANTIC_LIFESTYLE_GUIDES,
};

export function getPortLifestyleGuide(slug: CanonicalPortSlug): PortLifestyleGuide {
  return PORT_LIFESTYLE_GUIDES[slug];
}
