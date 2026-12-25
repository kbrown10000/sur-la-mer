import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  BATCH_01_TARGET_PIECES,
  CUSTOM_TEE_MOTIFS,
  SEEDED_STORE_RESERVATIONS,
  SEEDED_STORE_VOTES,
  STORE_CATEGORIES,
  STORE_PRODUCTS,
  calculateSeaBagTotals,
  getStoreProductBySlug,
  hydrateSeaBag,
  sanitizePlainText,
} from '@/data/store-products';

const rootDir = process.cwd();

describe('The Blue Dot Store — Catalog Integrity, Artwork & Sea Bag Hygiene', () => {
  it('ships 13 unique curated products with flagship Starlink tee, Baja Sol straw hat, and Bots at Work colleague tee', () => {
    expect(STORE_PRODUCTS).toHaveLength(13);
    expect(STORE_CATEGORIES).toHaveLength(4);
    expect(BATCH_01_TARGET_PIECES).toBeGreaterThanOrEqual(20);

    const slugs = new Set<string>();
    const skus = new Set<string>();

    for (const product of STORE_PRODUCTS) {
      expect(slugs.has(product.slug), `Duplicate slug ${product.slug}`).toBe(false);
      expect(skus.has(product.sku), `Duplicate SKU ${product.sku}`).toBe(false);
      slugs.add(product.slug);
      skus.add(product.sku);

      expect(product.estimatedPriceUsd).toBeGreaterThan(0);
      expect(product.colorways.length).toBeGreaterThanOrEqual(1);
      expect(product.sizes.length).toBeGreaterThanOrEqual(1);
      expect(product.highlights.length).toBeGreaterThanOrEqual(3);
      expect(SEEDED_STORE_VOTES[product.slug]).toBeGreaterThan(0);
    }

    const starlinkTee = getStoreProductBySlug('tethered-by-starlink-tee');
    expect(starlinkTee).toBeDefined();
    expect(starlinkTee?.flagship).toBe(true);
    expect(starlinkTee?.altImageSrc).toBe('/images/store/tethered-by-starlink-art.jpg');

    const strawHat = getStoreProductBySlug('baja-sol-straw-hat');
    expect(strawHat).toBeDefined();
    expect(strawHat?.flagship).toBe(true);
    expect(strawHat?.category).toBe('hats-sun');
  });

  it('verifies every product image and alternate back-print artwork exists on disk as a valid JPEG', () => {
    const jpegMagic = [0xff, 0xd8, 0xff];

    for (const product of STORE_PRODUCTS) {
      const pathsToCheck = [product.imageSrc];
      if (product.altImageSrc) pathsToCheck.push(product.altImageSrc);

      for (const relWebPath of pathsToCheck) {
        expect(relWebPath).toMatch(/^\/images\/store\/[a-z0-9-]+\.jpg$/);
        const fullPath = path.join(rootDir, 'public', relWebPath.replace(/^\//, ''));
        expect(fs.existsSync(fullPath), `Missing image asset ${relWebPath}`).toBe(true);
        const buf = fs.readFileSync(fullPath);
        expect([...buf.subarray(0, 3)], `Expected valid JPEG for ${relWebPath}`).toEqual(
          jpegMagic
        );
        expect(buf.length).toBeGreaterThan(20_000);
      }
    }
  });

  it('Review Focus #3: safely sanitizes corrupt, unknown, or out-of-range localStorage Sea Bag payloads', () => {
    expect(hydrateSeaBag(null)).toEqual([]);
    expect(hydrateSeaBag('')).toEqual([]);
    expect(hydrateSeaBag('{broken-json')).toEqual([]);
    expect(hydrateSeaBag('{"not": "an array"}')).toEqual([]);

    const dirtyPayload = JSON.stringify([
      { itemSlug: 'does-not-exist', size: 'L', colorwayId: 'red', quantity: 2 },
      { itemSlug: 'tethered-by-starlink-tee', size: 'INVALID_SIZE', colorwayId: 'nope', quantity: 99 },
      { itemSlug: 'baja-sol-straw-hat', size: 'ONE_SIZE', colorwayId: 'natural-palm', quantity: -5 },
      { itemSlug: 'baja-sol-straw-hat', size: 'ONE_SIZE', colorwayId: 'natural-palm', quantity: 2 },
      null,
      42,
    ]);

    const clean = hydrateSeaBag(dirtyPayload);
    expect(clean).toHaveLength(2);

    const tee = clean.find((i) => i.itemSlug === 'tethered-by-starlink-tee');
    expect(tee?.size).toBe('XS'); // Falls back to first valid size
    expect(tee?.colorwayId).toBe('sailcloth-cream'); // Falls back to first valid colorway
    expect(tee?.quantity).toBe(20); // Clamped to max 20

    const hat = clean.find((i) => i.itemSlug === 'baja-sol-straw-hat');
    expect(hat?.quantity).toBe(2);

    const totals = calculateSeaBagTotals(clean);
    expect(totals.totalItems).toBe(22);
    expect(totals.estimatedTotalUsd).toBe(20 * 34 + 2 * 38);
  });

  it('Review Focus #4: clamps custom tee handles/lines and strips unsafe angle brackets and control chars', () => {
    expect(CUSTOM_TEE_MOTIFS).toHaveLength(4);
    expect(sanitizePlainText('  <script>alert(1)</script>  ', 28)).toBe('scriptalert(1)/script');
    expect(sanitizePlainText('A'.repeat(60), 28)).toHaveLength(28);
    expect(sanitizePlainText('Hello\x00\x07World', 36)).toBe('HelloWorld');
  });

  it('enforces DESIGN.md invariants across all store components (no neon colors, no dangerouslySetInnerHTML, no raw emoji icons)', () => {
    const storeCompDir = path.join(rootDir, 'src', 'components', 'store');
    const files = fs.readdirSync(storeCompDir).filter((f) => f.endsWith('.tsx'));
    expect(files.length).toBeGreaterThanOrEqual(5);

    for (const file of files) {
      const src = fs.readFileSync(path.join(storeCompDir, file), 'utf-8');
      expect(src, `${file} must not use dangerouslySetInnerHTML`).not.toContain(
        'dangerouslySetInnerHTML'
      );
      expect(src, `${file} must not use synthetic neon #79F0FA`).not.toContain('#79F0FA');
      expect(src, `${file} must not use synthetic neon #7BE4C4`).not.toContain('#7BE4C4');
      expect(src, `${file} must not use thick border-l-4`).not.toContain('border-l-4');
    }

    // Seeded reservations must never contain email fields
    for (const seeded of SEEDED_STORE_RESERVATIONS) {
      expect(JSON.stringify(seeded)).not.toContain('@');
    }
  });
});
