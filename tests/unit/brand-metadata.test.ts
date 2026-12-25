import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getMetadataBase, getSiteUrl } from '@/lib/site-url';
import { buildSocialMetadata } from '@/lib/social-metadata';
import manifest from '@/app/manifest';
import { CANONICAL_PORTS } from '@/data/ports';
import { renderFlagshipOgImage, renderPortOgImage, renderSectionOgImage } from '@/lib/og-image';

const ORIGINAL_ENV = {
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  VERCEL_URL: process.env.VERCEL_URL,
};

afterEach(() => {
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe('Site URL & Brand Icon / Unfurl Assets', () => {
  it('resolves canonical site URL with proper env precedence and https normalization', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;
    expect(getSiteUrl()).toBe('https://sur-la-mer-teal.vercel.app');
    expect(getMetadataBase().origin).toBe('https://sur-la-mer-teal.vercel.app');

    process.env.VERCEL_URL = 'sur-la-mer-preview.vercel.app';
    expect(getSiteUrl()).toBe('https://sur-la-mer-preview.vercel.app');

    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'sur-la-mer-prod.vercel.app/';
    expect(getSiteUrl()).toBe('https://sur-la-mer-prod.vercel.app');

    process.env.NEXT_PUBLIC_APP_URL = 'https://movethebluedot.com/';
    expect(getSiteUrl()).toBe('https://movethebluedot.com');
  });

  it('ships all required tab icons, apple touch icon, manifest icons, and bundled OG fonts', () => {
    const requiredFiles = [
      'src/app/icon.svg',
      'src/app/favicon.ico',
      'src/app/apple-icon.png',
      'public/icons/icon-192.png',
      'public/icons/icon-512.png',
      'src/assets/fonts/BebasNeue-Regular.ttf',
      'src/assets/fonts/PublicSans-Regular.ttf',
      'src/assets/fonts/PublicSans-Bold.ttf',
      'src/assets/fonts/JetBrainsMono-Bold.ttf',
    ];

    for (const rel of requiredFiles) {
      const fullPath = path.join(process.cwd(), rel);
      expect(fs.existsSync(fullPath), `Expected ${rel} to exist`).toBe(true);
      expect(fs.statSync(fullPath).size, `Expected ${rel} to be non-empty`).toBeGreaterThan(0);
    }
  });

  it('ships Teams & WhatsApp compliant static JPEG OG cards (<250 KB, clean .jpg URLs) for root, sections, and all 12 ports', () => {
    const jpegMagic = [0xff, 0xd8, 0xff];
    const staticCards = [
      'public/og/blue-dot.jpg',
      'public/og/ports.jpg',
      'public/og/whales.jpg',
      'public/og/yacht.jpg',
      'public/og/passages.jpg',
      'public/og/sundowners.jpg',
      'public/og/store.jpg',
      'public/og/playbook.jpg',
      'public/og/logbook.jpg',
      'public/og/join.jpg',
      ...CANONICAL_PORTS.map((port) => `public/og/ports/${port.slug}.jpg`),
    ];

    for (const rel of staticCards) {
      const fullPath = path.join(process.cwd(), rel);
      expect(fs.existsSync(fullPath), `Expected static OG card ${rel} to exist`).toBe(true);
      const buf = fs.readFileSync(fullPath);
      expect([...buf.subarray(0, 3)], `Expected ${rel} to be a valid JPEG`).toEqual(jpegMagic);
      expect(buf.length, `Expected ${rel} to stay under 250 KB for Teams/WhatsApp`).toBeLessThan(
        250_000
      );
    }
  });

  it('builds Microsoft Teams compliant OpenGraph metadata with explicit .jpg URL and og:image:secure_url', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;

    const meta = buildSocialMetadata({
      title: 'Amalfi Coast, Italy',
      ogTitle: 'Amalfi Coast (12/12) — Move the Blue Dot',
      description: 'Grand finale.',
      path: '/ports/amalfi-italy',
      imagePath: '/og/ports/amalfi-italy.jpg',
      imageAlt: 'Amalfi Coast OG card',
    });

    const images = Array.isArray(meta.openGraph?.images) ? meta.openGraph.images : [];
    expect(images).toHaveLength(1);
    const img = images[0] as {
      url: string;
      secureUrl?: string;
      width?: number;
      height?: number;
      type?: string;
    };
    expect(img.url).toBe('https://sur-la-mer-teal.vercel.app/og/ports/amalfi-italy.jpg');
    expect(img.secureUrl).toBe('https://sur-la-mer-teal.vercel.app/og/ports/amalfi-italy.jpg');
    expect(img.url).not.toContain('?');
    expect(img.width).toBe(1200);
    expect(img.height).toBe(630);
    expect(img.type).toBe('image/jpeg');
  });

  it('exposes valid web app manifest with Blue Dot theme colors and icons', () => {
    const webManifest = manifest();
    expect(webManifest.short_name).toBe('Blue Dot');
    expect(webManifest.theme_color).toBe('#09384E');
    expect(webManifest.background_color).toBe('#F2F4E7');
    expect(webManifest.icons?.length).toBeGreaterThanOrEqual(2);
  });

  it('renders a valid PNG buffer for the flagship Blue Dot OG card generator', async () => {
    const pngMagic = [0x89, 0x50, 0x4e, 0x47];

    const flagshipRes = renderFlagshipOgImage();
    const flagshipBuf = Buffer.from(await flagshipRes.arrayBuffer());
    expect([...flagshipBuf.subarray(0, 4)]).toEqual(pngMagic);
    expect(flagshipBuf.length).toBeGreaterThan(20_000);
  }, 15_000);

  it('renders valid PNG buffers for port milestone and section OG card generators', async () => {
    const pngMagic = [0x89, 0x50, 0x4e, 0x47];
    const amalfi = CANONICAL_PORTS.find((p) => p.slug === 'amalfi-italy');
    expect(amalfi).toBeDefined();
    const portRes = renderPortOgImage(amalfi!);
    const portBuf = Buffer.from(await portRes.arrayBuffer());
    expect([...portBuf.subarray(0, 4)]).toEqual(pngMagic);
    expect(portBuf.length).toBeGreaterThan(20_000);

    const sectionRes = renderSectionOgImage({
      kicker: 'TEST KICKER',
      title: 'TEST SECTION',
      highlight: 'BLUE DOT',
      subtitle: 'Subtitle text for OG card test.',
      imagePath: '/images/whales/humpback-whale.jpg',
      badgeText: 'TEST BADGE',
      ctaLabel: 'OPEN',
      stats: [{ label: 'DISTANCE', value: '9,350 NM' }],
    });
    const sectionBuf = Buffer.from(await sectionRes.arrayBuffer());
    expect([...sectionBuf.subarray(0, 4)]).toEqual(pngMagic);
    expect(sectionBuf.length).toBeGreaterThan(20_000);
  }, 15_000);
});
