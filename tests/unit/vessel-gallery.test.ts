import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { VESSEL_GALLERY_PHOTOS } from '@/data/vessel-gallery';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('S/V Sur La Mer Vessel & Crew Photo Gallery Integrity', () => {
  it('catalogs all 10 authentic vessel and crew photographs on disk', () => {
    expect(VESSEL_GALLERY_PHOTOS).toHaveLength(10);

    const seenIds = new Set<string>();
    const seenPaths = new Set<string>();

    for (const photo of VESSEL_GALLERY_PHOTOS) {
      expect(seenIds.has(photo.id)).toBe(false);
      seenIds.add(photo.id);

      expect(photo.src.startsWith('/images/vessel/')).toBe(true);
      expect(seenPaths.has(photo.src)).toBe(false);
      seenPaths.add(photo.src);

      const diskPath = path.join(PUBLIC_DIR, photo.src.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing vessel photo: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);

      expect(photo.alt.trim().length).toBeGreaterThan(20);
      expect(photo.title.trim().length).toBeGreaterThan(5);
      expect(photo.caption.trim().length).toBeGreaterThan(20);
      expect(photo.location.trim().length).toBeGreaterThan(5);
    }
  });
});
