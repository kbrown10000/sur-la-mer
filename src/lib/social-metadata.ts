import type { Metadata } from 'next';
import { getSiteUrl } from '@/lib/site-url';

export const SITE_NAME = 'S/V Sur La Mer — Move the Blue Dot';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_TYPE = 'image/jpeg';

export interface SocialMetadataInput {
  title: string;
  ogTitle?: string;
  description: string;
  ogDescription?: string;
  path: string;
  imagePath: string;
  imageAlt: string;
  type?: 'website' | 'article';
}

export function buildAbsoluteOgImageUrl(imagePath: string): string {
  const clean = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
  return `${getSiteUrl()}${clean}`;
}

/**
 * Produces Microsoft Teams (`SkypeUriPreview`), iMessage, WhatsApp, Slack,
 * Discord, LinkedIn, and X/Twitter compliant metadata using clean static `.jpg`
 * URLs (no query strings, <200 KB) with explicit `og:image:secure_url`.
 */
export function buildSocialMetadata(input: SocialMetadataInput): Pick<
  Metadata,
  'title' | 'description' | 'openGraph' | 'twitter'
> {
  const ogTitle = input.ogTitle ?? input.title;
  const ogDescription = input.ogDescription ?? input.description;
  const absoluteImageUrl = buildAbsoluteOgImageUrl(input.imagePath);

  return {
    title: input.title,
    description: input.description,
    openGraph: {
      type: input.type ?? 'website',
      locale: 'en_US',
      url: input.path,
      siteName: SITE_NAME,
      title: ogTitle,
      description: ogDescription,
      images: [
        {
          url: absoluteImageUrl,
          secureUrl: absoluteImageUrl,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          type: OG_IMAGE_TYPE,
          alt: input.imageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: ogDescription,
      images: [
        {
          url: absoluteImageUrl,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          alt: input.imageAlt,
        },
      ],
    },
  };
}
