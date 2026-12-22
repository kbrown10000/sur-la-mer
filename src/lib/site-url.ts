const DEFAULT_PRODUCTION_URL = 'https://sur-la-mer-teal.vercel.app';

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_PRODUCTION_URL;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Resolves the canonical origin used for `metadataBase`, OpenGraph URLs,
 * and absolute social share card links across production, preview, and local builds.
 */
export function getSiteUrl(): string {
  const candidate =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    DEFAULT_PRODUCTION_URL;

  return normalizeUrl(candidate);
}

export function getMetadataBase(): URL {
  return new URL(getSiteUrl());
}
