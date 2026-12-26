import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NETWORK_DOSSIER_NODE_IDS } from '@/data/network/port-dossiers';
import { normalizeImageCredit } from '../../scripts/ingest-anchorage-photos.mjs';

interface PhotoManifestEntry {
  stopId: string;
  region: string;
  bucket: string;
  routeOrLeg: string;
  name: string;
  photoStatus: 'VERIFIED_EXACT' | 'VERIFIED_REGIONAL' | '3D_COVE_FALLBACK' | 'CHART_ONLY_WAYPOINT';
  commonsFile?: string;
  commonsPageUrl?: string;
  thumbUrl1200?: string;
  dims?: string;
  author?: string;
  license?: string;
  imageCredit?: string;
  altDraft?: string;
  proposedLocalPath?: string;
  fallbackReason?: string;
  corridorIds?: string[];
}

interface PhotoManifest {
  schemaVersion: string;
  summary: {
    totalEntries: number;
    physicalStops: number;
    offshoreWaypoints: number;
    verifiedPhotosTotal: number;
    verifiedExact: number;
    verifiedRegional: number;
    coveFallbacks3D: number;
    chartOnlyWaypoints: number;
  };
  entries: PhotoManifestEntry[];
}

const MANIFEST_PATH = path.resolve(
  process.cwd(),
  'scripts/data/anchorage-photo-manifest.json'
);

const RAW_MANIFEST = fs.readFileSync(MANIFEST_PATH, 'utf8');
const MANIFEST: PhotoManifest = JSON.parse(RAW_MANIFEST);

describe('Anchorage Photo Manifest & Credit Normalizer', () => {
  it('contains exactly 293 entries with the verified status breakdown and zero backticks', () => {
    expect(RAW_MANIFEST.includes('`')).toBe(false);
    expect(MANIFEST.entries).toHaveLength(293);

    const exact = MANIFEST.entries.filter((e) => e.photoStatus === 'VERIFIED_EXACT');
    const regional = MANIFEST.entries.filter((e) => e.photoStatus === 'VERIFIED_REGIONAL');
    const fallbacks = MANIFEST.entries.filter((e) => e.photoStatus === '3D_COVE_FALLBACK');
    const waypoints = MANIFEST.entries.filter((e) => e.photoStatus === 'CHART_ONLY_WAYPOINT');

    expect(exact).toHaveLength(233);
    expect(regional).toHaveLength(22);
    expect(exact.length + regional.length).toBe(255);
    expect(fallbacks).toHaveLength(33);
    expect(waypoints).toHaveLength(5);
  });

  it('has zero duplicate stopIds, commonsFiles, or proposedLocalPaths', () => {
    const stopIds = new Set<string>();
    const commonsFiles = new Set<string>();
    const localPaths = new Set<string>();

    for (const entry of MANIFEST.entries) {
      expect(stopIds.has(entry.stopId), `Duplicate stopId: ${entry.stopId}`).toBe(false);
      stopIds.add(entry.stopId);

      if (entry.commonsFile) {
        const normalizedFile = entry.commonsFile.trim();
        expect(
          commonsFiles.has(normalizedFile),
          `Duplicate commonsFile: ${normalizedFile}`
        ).toBe(false);
        commonsFiles.add(normalizedFile);
      }

      if (entry.proposedLocalPath) {
        const normalizedPath = entry.proposedLocalPath.trim();
        expect(
          localPaths.has(normalizedPath),
          `Duplicate proposedLocalPath: ${normalizedPath}`
        ).toBe(false);
        localPaths.add(normalizedPath);
      }
    }

    expect(commonsFiles.size).toBe(255);
    expect(localPaths.size).toBe(255);
  });

  it('forbids -NC, -ND, NonCommercial, or NoDerivs licenses across all verified entries', () => {
    const verified = MANIFEST.entries.filter((e) => e.photoStatus.startsWith('VERIFIED_'));
    expect(verified).toHaveLength(255);

    const restrictedPattern = /(?:^|[^A-Za-z])(?:NC|ND)(?:$|[^A-Za-z])|-NC|-ND|NonCommercial|NoDerivs/i;

    for (const entry of verified) {
      expect(entry.license, `Missing license on ${entry.stopId}`).toBeTruthy();
      expect(
        restrictedPattern.test(entry.license ?? ''),
        `Restricted license "${entry.license}" on ${entry.stopId}`
      ).toBe(false);
      expect(
        restrictedPattern.test(entry.imageCredit ?? ''),
        `Restricted license in imageCredit "${entry.imageCredit}" on ${entry.stopId}`
      ).toBe(false);
    }
  });

  it('populates non-empty fallbackReason on all 33/33 3D_COVE_FALLBACK entries', () => {
    const fallbacks = MANIFEST.entries.filter((e) => e.photoStatus === '3D_COVE_FALLBACK');
    expect(fallbacks).toHaveLength(33);

    for (const entry of fallbacks) {
      expect(
        typeof entry.fallbackReason === 'string' && entry.fallbackReason.trim().length > 5,
        `Missing or empty fallbackReason on ${entry.stopId}`
      ).toBe(true);
    }
  });

  it('ensures all 62 corridor-intermediate entries have non-empty corridorIds present in CORRIDOR_EDGE_MAP', () => {
    const corridorEntries = MANIFEST.entries.filter(
      (e) => e.bucket === 'corridor-intermediate'
    );
    expect(corridorEntries).toHaveLength(62);

    for (const entry of corridorEntries) {
      expect(
        Array.isArray(entry.corridorIds) && entry.corridorIds.length > 0,
        `Missing corridorIds on ${entry.stopId}`
      ).toBe(true);

      for (const corridorId of entry.corridorIds ?? []) {
        expect(
          CORRIDOR_EDGE_MAP.has(corridorId),
          `Unknown corridorId "${corridorId}" on ${entry.stopId}`
        ).toBe(true);
      }
    }
  });

  it('groups all 76 network-staging entries cleanly by routeOrLeg across all 38/38 hubs (2 per hub)', () => {
    const stagingEntries = MANIFEST.entries.filter(
      (e) => e.bucket === 'network-staging'
    );
    expect(stagingEntries).toHaveLength(76);

    const byHub = new Map<string, PhotoManifestEntry[]>();
    for (const entry of stagingEntries) {
      const list = byHub.get(entry.routeOrLeg) ?? [];
      list.push(entry);
      byHub.set(entry.routeOrLeg, list);
    }

    expect(byHub.size).toBe(38);
    expect(new Set(byHub.keys())).toEqual(new Set(NETWORK_DOSSIER_NODE_IDS));

    for (const [hubId, list] of byHub.entries()) {
      expect(list, `Hub ${hubId} should have exactly 2 staging anchorages`).toHaveLength(2);
    }
  });

  it('validates Wikimedia Commons page and download URLs on every VERIFIED_* entry', () => {
    const verified = MANIFEST.entries.filter((e) => e.photoStatus.startsWith('VERIFIED_'));
    expect(verified).toHaveLength(255);

    for (const entry of verified) {
      expect(
        entry.commonsPageUrl?.startsWith('https://commons.wikimedia.org/'),
        `Invalid commonsPageUrl on ${entry.stopId}: ${entry.commonsPageUrl}`
      ).toBe(true);
      expect(
        /^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(entry.thumbUrl1200 ?? ''),
        `Invalid thumbUrl1200 on ${entry.stopId}: ${entry.thumbUrl1200}`
      ).toBe(true);
      expect(
        entry.proposedLocalPath?.startsWith('/images/anchorages/') &&
          entry.proposedLocalPath.endsWith('.jpg'),
        `Invalid proposedLocalPath on ${entry.stopId}: ${entry.proposedLocalPath}`
      ).toBe(true);
    }
  });

  it('normalizes imageCredit by stripping redundant leading "Photo: " prefixes cleanly', () => {
    expect(
      normalizeImageCredit('Photo: Jane Sailor · Wikimedia Commons (CC BY-SA 4.0)')
    ).toBe('Jane Sailor · Wikimedia Commons (CC BY-SA 4.0)');

    expect(
      normalizeImageCredit('Photo: Photo:   Ken Lund · Wikimedia Commons (CC BY-SA 2.0)')
    ).toBe('Ken Lund · Wikimedia Commons (CC BY-SA 2.0)');

    expect(
      normalizeImageCredit('photo:  Adavyd · Wikimedia Commons (CC BY-SA 4.0)')
    ).toBe('Adavyd · Wikimedia Commons (CC BY-SA 4.0)');

    expect(
      normalizeImageCredit('Platinummedia · Wikimedia Commons (CC BY-SA 4.0)')
    ).toBe('Platinummedia · Wikimedia Commons (CC BY-SA 4.0)');

    expect(normalizeImageCredit('')).toBe('');
    expect(normalizeImageCredit(undefined)).toBe('');

    for (const entry of MANIFEST.entries) {
      if (entry.imageCredit) {
        const clean = normalizeImageCredit(entry.imageCredit);
        expect(clean.length).toBeGreaterThan(0);
        expect(/^photo\s*:/i.test(clean)).toBe(false);
      }
    }
  });
});
