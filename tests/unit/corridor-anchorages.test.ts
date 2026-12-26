import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CURATED_CORRIDOR_ANCHORAGES,
  getCuratedCorridorAnchorages,
  type CuratedCorridorAnchorage,
} from '@/data/network/corridor-anchorages';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { evaluateAnchorageSuitability } from '@/lib/anchorage-suitability';
import { getCorridorAnchorageCatalog } from '@/lib/voyage-customizer';
import type { AnchorageProfile, BottomType } from '@/types/anchorage-profile';
import { normalizeImageCredit } from '../../scripts/ingest-anchorage-photos.mjs';

interface PhotoManifestEntry {
  stopId: string;
  region: string;
  bucket: string;
  routeOrLeg: string;
  name: string;
  photoStatus:
    | 'VERIFIED_EXACT'
    | 'VERIFIED_REGIONAL'
    | '3D_COVE_FALLBACK'
    | 'CHART_ONLY_WAYPOINT';
  imageCredit?: string;
  altDraft?: string;
  proposedLocalPath?: string | null;
  corridorIds?: string[];
}

interface PhotoManifest {
  entries: PhotoManifestEntry[];
}

const VALID_PHYSICAL_PROFILES = new Set<AnchorageProfile>([
  'wild-cove',
  'village-anchorage',
  'mooring-field',
  'small-harbor',
  'marina-hub',
]);

const VALID_BOTTOM_TYPES = new Set<BottomType>([
  'sand',
  'mud',
  'sand-mud',
  'coral-sand',
  'rock-kelp',
  'clay',
  'mooring',
  'slips-or-wall',
]);

const RAW_EMOJI_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const CORRIDOR_IMAGE_DIR = path.resolve(PUBLIC_DIR, 'images/anchorages/corridors');
const MANIFEST_PATH = path.resolve(
  process.cwd(),
  'scripts/data/anchorage-photo-manifest.json'
);

const MANIFEST: PhotoManifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const CORRIDOR_MANIFEST_ENTRIES = MANIFEST.entries.filter(
  (entry) => entry.bucket === 'corridor-intermediate'
);
const CORRIDOR_MANIFEST_BY_ID = new Map<string, PhotoManifestEntry>(
  CORRIDOR_MANIFEST_ENTRIES.map((entry) => [entry.stopId, entry])
);

function collectStrings(stop: CuratedCorridorAnchorage): string[] {
  const candidates: Array<unknown> = [
    stop.id,
    stop.name,
    stop.shortName,
    stop.holding,
    stop.shelter,
    stop.note,
    stop.vhfChannel,
    stop.dinghyAndLanding,
    stop.experienceStory,
    stop.skipperTip,
    stop.recommendedStay,
    stop.imageAlt,
    stop.imageCredit,
    stop.protectedFrom,
    stop.exposedTo,
    stop.swingRoomNote,
    stop.permitOrRestriction,
    stop.alternateApproachNote,
    stop.innerBasinNoGoReason,
    stop.shoreServices?.summary,
    typeof stop.shoreServices?.water === 'string' ? stop.shoreServices.water : undefined,
    typeof stop.shoreServices?.fuel === 'string' ? stop.shoreServices.fuel : undefined,
    typeof stop.shoreServices?.groceries === 'string' ? stop.shoreServices.groceries : undefined,
    typeof stop.shoreServices?.cellSignal === 'string' ? stop.shoreServices.cellSignal : undefined,
    ...(stop.replacesFuelStopLabels ?? []),
  ];

  return candidates.filter((v): v is string => typeof v === 'string' && v.length > 0);
}

describe('Phase 4 Task 4.2: Curated Non-Flagship Corridor Anchorages Catalog', () => {
  it('contains exactly 62 unique curated corridor stops matching all 62 corridor-intermediate manifest entries (60 local JPEGs + 2 3D_COVE_FALLBACK)', () => {
    expect(CURATED_CORRIDOR_ANCHORAGES).toHaveLength(62);
    expect(CORRIDOR_MANIFEST_ENTRIES).toHaveLength(62);

    const seenIds = new Set<string>();
    const seenImageUrls = new Set<string>();
    const withPhoto: CuratedCorridorAnchorage[] = [];
    const withFallback: CuratedCorridorAnchorage[] = [];

    for (const stop of CURATED_CORRIDOR_ANCHORAGES) {
      expect(seenIds.has(stop.id), `Duplicate curated stop ID "${stop.id}"`).toBe(false);
      seenIds.add(stop.id);

      const manifestEntry = CORRIDOR_MANIFEST_BY_ID.get(stop.id);
      expect(
        manifestEntry,
        `Curated stop "${stop.id}" missing from corridor-intermediate manifest`
      ).toBeDefined();

      // Exact corridorIds parity with manifest
      expect([...stop.corridorIds].sort()).toEqual(
        [...(manifestEntry!.corridorIds ?? [])].sort()
      );

      if (stop.imageUrl) {
        withPhoto.push(stop);
        expect(
          seenImageUrls.has(stop.imageUrl),
          `Duplicate imageUrl "${stop.imageUrl}" on "${stop.id}"`
        ).toBe(false);
        seenImageUrls.add(stop.imageUrl);
        expect(stop.photoFallback).toBeUndefined();
      } else {
        withFallback.push(stop);
        expect(stop.photoFallback).toBe('3D_COVE_FALLBACK');
      }
    }

    expect(withPhoto).toHaveLength(60);
    expect(withFallback).toHaveLength(2);
    expect(withFallback.map((s) => s.id).sort()).toEqual([
      'me-roque-island-downeast',
      'tu-toau-anse-amyot',
    ]);
  });

  it('enforces 100% local JPEG disk parity (10 KB < bytes <= 160 KB), zero orphans, descriptive alt text, and normalized credits', () => {
    const diskFiles = fs
      .readdirSync(CORRIDOR_IMAGE_DIR)
      .filter((f) => !f.startsWith('.'))
      .sort();
    expect(diskFiles).toHaveLength(60);

    const referencedDiskFiles = new Set<string>();

    for (const stop of CURATED_CORRIDOR_ANCHORAGES) {
      const manifestEntry = CORRIDOR_MANIFEST_BY_ID.get(stop.id)!;

      if (stop.photoFallback === '3D_COVE_FALLBACK') {
        expect(stop.imageUrl).toBeUndefined();
        expect(manifestEntry.photoStatus).toBe('3D_COVE_FALLBACK');
        continue;
      }

      expect(stop.imageUrl).toBe(manifestEntry.proposedLocalPath);
      expect(stop.imageUrl?.startsWith('/images/anchorages/corridors/')).toBe(true);

      const absPath = path.resolve(PUBLIC_DIR, stop.imageUrl!.replace(/^\/+/, ''));
      expect(fs.existsSync(absPath), `Missing corridor photo on disk: ${absPath}`).toBe(true);
      const size = fs.statSync(absPath).size;
      expect(size, `${stop.imageUrl} too small (${size} bytes)`).toBeGreaterThan(10_000);
      expect(size, `${stop.imageUrl} exceeds 160 KB cap (${size} bytes)`).toBeLessThanOrEqual(
        160_000
      );

      referencedDiskFiles.add(path.basename(absPath));

      expect(
        typeof stop.imageAlt === 'string' && stop.imageAlt.trim().length > 15,
        `Stop "${stop.id}" requires descriptive imageAlt > 15 chars`
      ).toBe(true);

      expect(
        typeof stop.imageCredit === 'string' && stop.imageCredit.trim().length > 0,
        `Stop "${stop.id}" requires imageCredit`
      ).toBe(true);
      expect(
        /^photo\s*:/i.test(stop.imageCredit ?? ''),
        `Stop "${stop.id}" imageCredit must not start with "Photo:"`
      ).toBe(false);
      if (manifestEntry.imageCredit) {
        expect(stop.imageCredit).toBe(normalizeImageCredit(manifestEntry.imageCredit));
      }
    }

    const orphans = diskFiles.filter((f) => !referencedDiskFiles.has(f));
    expect(orphans, `Orphaned corridor JPEGs on disk: ${orphans.join(', ')}`).toEqual([]);
  });

  it('validates corridorIds, replacesFuelStopLabels against live CORRIDOR_EDGE_MAP, prose quality, zero emojis, and NaN-free Vessel-Fit evaluation', () => {
    let totalReplacedFuelLabels = 0;

    for (const stop of CURATED_CORRIDOR_ANCHORAGES) {
      expect(stop.corridorIds.length).toBeGreaterThan(0);

      const candidateLiveFuelLabels = new Set<string>();
      for (const cid of stop.corridorIds) {
        const edge = CORRIDOR_EDGE_MAP.get(cid);
        expect(edge, `Unknown corridorId "${cid}" on stop "${stop.id}"`).toBeDefined();
        for (const label of edge!.intermediateFuelStops ?? []) {
          candidateLiveFuelLabels.add(label.trim().toLowerCase());
        }
      }

      if (stop.replacesFuelStopLabels) {
        for (const replaced of stop.replacesFuelStopLabels) {
          totalReplacedFuelLabels += 1;
          expect(
            candidateLiveFuelLabels.has(replaced.trim().toLowerCase()),
            `replacesFuelStopLabels "${replaced}" on "${stop.id}" does not match any live intermediateFuelStops on [${stop.corridorIds.join(', ')}]`
          ).toBe(true);
        }
      }

      expect(Number.isFinite(stop.lat) && Math.abs(stop.lat) <= 90).toBe(true);
      expect(Number.isFinite(stop.lon) && Math.abs(stop.lon) <= 180).toBe(true);
      expect(Number.isFinite(stop.depthFt) && stop.depthFt >= 8).toBe(true);
      expect(VALID_PHYSICAL_PROFILES.has(stop.anchorageProfile!)).toBe(true);
      expect(VALID_BOTTOM_TYPES.has(stop.bottomType!)).toBe(true);
      expect(stop.skipperTip.trim().length).toBeGreaterThan(20);
      expect(stop.dinghyAndLanding.trim().length).toBeGreaterThan(15);
      expect(stop.experienceStory.trim().length).toBeGreaterThan(25);
      expect(stop.recommendedStay.trim().length).toBeGreaterThan(3);

      for (const text of collectStrings(stop)) {
        expect(
          RAW_EMOJI_REGEX.test(text),
          `Raw Unicode emoji found in "${stop.id}": "${text}"`
        ).toBe(false);
      }

      const fit = evaluateAnchorageSuitability({
        ...stop,
        kind: stop.anchorageProfile === 'small-harbor' || stop.anchorageProfile === 'marina-hub'
          ? 'harbor'
          : 'anchorage',
      });
      expect(fit.verdict).not.toBe('OFFSHORE_WAYPOINT');
      expect(Number.isFinite(fit.effectiveDraftFloorFt)).toBe(true);
      expect(Number.isFinite(fit.chainCapacityFt)).toBe(true);
      if (fit.keelMarginMlwFt !== null) {
        expect(Number.isFinite(fit.keelMarginMlwFt)).toBe(true);
      }
      if (fit.requiredChain5to1Ft !== null) {
        expect(Number.isFinite(fit.requiredChain5to1Ft)).toBe(true);
      }
      if (fit.chainScopePctOf80m !== null) {
        expect(Number.isFinite(fit.chainScopePctOf80m)).toBe(true);
      }
    }

    expect(totalReplacedFuelLabels).toBeGreaterThanOrEqual(18);
  });

  it('produces accurate S/V Sur La Mer Vessel-Fit verdicts for critical corridor hazards (Stiniva, Cape May, Bonaire, Fatu Hiva, Niue, Freshwater Great Lakes)', () => {
    const byId = new Map(CURATED_CORRIDOR_ANCHORAGES.map((s) => [s.id, s]));

    // Vis / Stiniva Cove: 4-5 m limestone gap -> OUTER_ONLY_OR_DINGHY
    const stinivaFit = evaluateAnchorageSuitability(byId.get('vis-komiza-stiniva')!);
    expect(stinivaFit.verdict).toBe('OUTER_ONLY_OR_DINGHY');

    // Cape May Harbor: 55 ft Canal bridges bypassed by Atlantic Cape May Inlet -> CAUTION_TIDE_OR_SCOPE (never NO_GO)
    const capeMayFit = evaluateAnchorageSuitability(byId.get('corridor-cape-may-harbor')!);
    expect(capeMayFit.verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    // Bonaire Kralendijk: strict no-anchor STINAPA moorings + 45 ft yellow buoy LOA cap -> MOORING_OR_STERN_TIE
    const bonaireFit = evaluateAnchorageSuitability(
      byId.get('carib-arc::kralendijk-bonaire-marine-park')!
    );
    expect(bonaireFit.verdict).toBe('MOORING_OR_STERN_TIE');
    expect(bonaireFit.requiresMooringOrSternTie).toBe(true);

    // Fatu Hiva Hanavave: 55 ft max shelf + 3 ft tide = 58 ft MHW -> exceeds 80 m chain 5:1
    const fatuHivaFit = evaluateAnchorageSuitability(byId.get('mq-fatu-hiva-hanavave')!);
    expect(fatuHivaFit.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(fatuHivaFit.requiredChain5to1Ft).toBeGreaterThan(fatuHivaFit.chainCapacityFt);

    // Niue Alofi: mandatory mooring + crane-hoist dinghy landing -> CAUTION_TIDE_OR_SCOPE + requiresMooringOrSternTie
    const niueFit = evaluateAnchorageSuitability(byId.get('nu-niue-alofi-moorings')!);
    expect(niueFit.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(niueFit.requiresMooringOrSternTie).toBe(true);

    // Freshwater Great Lakes / Seaway stops -> 7.83 ft FW draft floor & watermakerAllowed === false
    for (const fwId of [
      'corridor-thousand-islands',
      'corridor-prinyers-cove-picton',
      'corridor-cobourg-harbour',
      'corridor-mackinac-haldimand-bay',
      'corridor-put-in-bay',
    ]) {
      const fit = evaluateAnchorageSuitability(byId.get(fwId)!);
      expect(fit.effectiveDraftFloorFt, `${fwId} must use 7.83 ft FW floor`).toBe(7.83);
      expect(fit.watermakerAllowed, `${fwId} must disable RO watermaker`).toBe(false);
    }
  });

  it('wires getCuratedCorridorAnchorages() and getCorridorAnchorageCatalog() ahead of fuel-stops while suppressing overlapping synthetic duplicates', () => {
    const checkedCorridors = [
      'marquesas-to-tahiti',
      'tahiti-to-fiji',
      'amalfi-to-sicily',
      'corfu-to-split',
      'syracuse-to-athens',
      'corfu-to-athens',
      'grenadines-to-grenada',
      'cabot-to-tadoussac',
      'st-johns-to-qaqortoq',
    ];

    for (const edgeId of checkedCorridors) {
      const edge = CORRIDOR_EDGE_MAP.get(edgeId)!;
      expect(edge).toBeDefined();

      const curatedOnly = getCuratedCorridorAnchorages(edgeId);
      expect(curatedOnly.length, `Expected curated stops on ${edgeId}`).toBeGreaterThan(0);

      const catalog = getCorridorAnchorageCatalog(edge);
      const curatedItems = catalog.filter((item) => item.source === 'corridor-curated');
      expect(curatedItems.length).toBe(curatedOnly.length);

      // Curated stops MUST precede any remaining synthetic fuel-stop entries
      const lastCuratedIdx = catalog.reduce(
        (acc, item, idx) => (item.source === 'corridor-curated' ? idx : acc),
        -1
      );
      const firstFuelIdx = catalog.findIndex((item) => item.source === 'fuel-stop');
      if (firstFuelIdx !== -1) {
        expect(lastCuratedIdx).toBeLessThan(firstFuelIdx);
      }

      // Zero duplicate names in non-custom entries
      const seenNames = new Set<string>();
      for (const item of catalog) {
        const key = item.name.trim().toLowerCase();
        expect(seenNames.has(key), `Duplicate name "${item.name}" on ${edgeId}`).toBe(false);
        seenNames.add(key);
      }
    }

    // Verify milos-adamantas-kleftiko maps to BOTH syracuse-to-athens and corfu-to-athens
    expect(
      getCorridorAnchorageCatalog(CORRIDOR_EDGE_MAP.get('syracuse-to-athens')!).some(
        (i) => i.id === 'milos-adamantas-kleftiko' && i.source === 'corridor-curated'
      )
    ).toBe(true);
    expect(
      getCorridorAnchorageCatalog(CORRIDOR_EDGE_MAP.get('corfu-to-athens')!).some(
        (i) => i.id === 'milos-adamantas-kleftiko' && i.source === 'corridor-curated'
      )
    ).toBe(true);

    // Verify overlapping synthetic "(Fuel & Staging)" duplicates are cleanly suppressed
    const marquesasCatalog = getCorridorAnchorageCatalog(
      CORRIDOR_EDGE_MAP.get('marquesas-to-tahiti')!
    );
    expect(marquesasCatalog.some((i) => i.source === 'fuel-stop')).toBe(false);
    expect(
      marquesasCatalog.some(
        (i) => i.id === 'tu-fakarava-rotoava-passes' && i.isFuelStop && Boolean(i.imageUrl)
      )
    ).toBe(true);
    expect(
      marquesasCatalog.some(
        (i) => i.id === 'tu-toau-anse-amyot' && i.photoFallback === '3D_COVE_FALLBACK'
      )
    ).toBe(true);

    const tahitiFijiCatalog = getCorridorAnchorageCatalog(
      CORRIDOR_EDGE_MAP.get('tahiti-to-fiji')!
    );
    expect(tahitiFijiCatalog.some((i) => i.source === 'fuel-stop')).toBe(false);
    expect(
      tahitiFijiCatalog.some((i) => i.id === 'soc-bora-bora-vaitape-lagoon' && i.isFuelStop)
    ).toBe(true);

    const cabotTadoussacCatalog = getCorridorAnchorageCatalog(
      CORRIDOR_EDGE_MAP.get('cabot-to-tadoussac')!
    );
    expect(cabotTadoussacCatalog.some((i) => i.source === 'fuel-stop')).toBe(false);
    expect(
      cabotTadoussacCatalog.some((i) => i.id === 'corridor-gaspe-perce' && i.isFuelStop)
    ).toBe(true);

    // Non-overlapping fuel stops on amalfi-to-sicily ('Reggio Calabria / Riposto') remain while 'Tropea' is suppressed
    const amalfiSicilyCatalog = getCorridorAnchorageCatalog(
      CORRIDOR_EDGE_MAP.get('amalfi-to-sicily')!
    );
    expect(
      amalfiSicilyCatalog.some((i) => i.id === 'fuel-amalfi-to-sicily-tropea')
    ).toBe(false);
    expect(
      amalfiSicilyCatalog.some(
        (i) => i.source === 'fuel-stop' && i.shortName === 'Reggio Calabria / Riposto'
      )
    ).toBe(true);
  });

  it('preserves montreal-to-kingston-seaway fuel-stop invariant and flagship imageUrl/skipperTip propagation', () => {
    // Seaway fuel stops MUST stay intact
    const seawayCatalog = getCorridorAnchorageCatalog(
      CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!
    );
    expect(
      seawayCatalog.some((c) => c.id === 'corridor-thousand-islands' && c.source === 'corridor-curated')
    ).toBe(true);
    expect(
      seawayCatalog.filter((c) => c.source === 'fuel-stop' && c.isFuelStop).length
    ).toBe(3);

    // Flagship corridors propagate imageUrl, skipperTip, and AnchorageVesselFitMetadata
    const flagshipLeg1 = Array.from(CORRIDOR_EDGE_MAP.values()).find(
      (e) => e.legacyLegNumber === 1
    )!;
    expect(flagshipLeg1).toBeDefined();
    const leg1Catalog = getCorridorAnchorageCatalog(flagshipLeg1);
    const enrichedFlagshipStop = leg1Catalog.find(
      (c) => c.source === 'flagship-catalog' && Boolean(c.imageUrl) && Boolean(c.skipperTip)
    );
    expect(enrichedFlagshipStop).toBeDefined();
    expect(enrichedFlagshipStop!.imageUrl!.startsWith('/images/')).toBe(true);
  });
});
