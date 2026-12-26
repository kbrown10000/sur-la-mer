#!/usr/bin/env node
/**
 * Reproducible Wikimedia Commons Photo Ingestion & Pillow JPEG Optimizer
 * for S/V Sur La Mer Smaller Anchorages.
 *
 * Usage:
 *   node scripts/ingest-anchorage-photos.mjs [--region research_1..5] [--bucket flagship-light|network-staging|corridor-intermediate] [--dry-run] [--force]
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const MANIFEST_PATH = path.resolve(
  process.cwd(),
  'scripts/data/anchorage-photo-manifest.json'
);
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

const USER_AGENT =
  'SurLaMerAssetIngest/1.0 (https://github.com/kbrown10000/sur-la-mer; local static asset pipeline)';
const REQUEST_PACING_MS = 350;
const MAX_RETRIES = 6;
const MIN_BYTES = 10_000;
const SOFT_MAX_BYTES = 110_000;
const HARD_MAX_BYTES = 160_000;
const MAX_WIDTH = 1200;

/**
 * Strip redundant leading "Photo:" prefixes so UI captions never print "Photo: Photo: ...".
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function normalizeImageCredit(raw) {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw
    .trim()
    .replace(/^(?:photo\s*:\s*)+/i, '')
    .trim();
}

/**
 * Check whether an existing file on disk is a valid JPEG within byte bounds.
 * @param {string} filePath
 * @returns {{ ok: boolean, bytes: number }}
 */
function inspectExistingJpeg(filePath) {
  if (!fs.existsSync(filePath)) {
    return { ok: false, bytes: 0 };
  }
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size <= MIN_BYTES || stat.size > HARD_MAX_BYTES) {
    return { ok: false, bytes: stat.size };
  }
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(3);
    const bytesRead = fs.readSync(fd, header, 0, 3, 0);
    const isJpeg =
      bytesRead === 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    return { ok: isJpeg, bytes: stat.size };
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Sleep for ms milliseconds.
 * @param {number} ms
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parse CLI arguments.
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {{ region: string | null, bucket: string | null, dryRun: boolean, force: boolean }} */
  const opts = {
    region: null,
    bucket: null,
    dryRun: false,
    force: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--force') {
      opts.force = true;
    } else if (arg === '--region' && argv[i + 1]) {
      opts.region = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--region=')) {
      opts.region = arg.slice('--region='.length);
    } else if (arg === '--bucket' && argv[i + 1]) {
      opts.bucket = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--bucket=')) {
      opts.bucket = arg.slice('--bucket='.length);
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/ingest-anchorage-photos.mjs [--region research_1..5] [--bucket flagship-light|network-staging|corridor-intermediate] [--dry-run] [--force]'
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

/**
 * Query Wikimedia Commons API for a fresh thumbnail URL if a cached thumbUrl returns 404.
 * @param {string} commonsFile
 * @returns {Promise<string | null>}
 */
async function resolveFreshCommonsUrl(commonsFile) {
  const apiUrl = new URL('https://commons.wikimedia.org/w/api.php');
  apiUrl.searchParams.set('action', 'query');
  apiUrl.searchParams.set('titles', commonsFile);
  apiUrl.searchParams.set('prop', 'imageinfo');
  apiUrl.searchParams.set('iiprop', 'url|mime');
  apiUrl.searchParams.set('iiurlwidth', '1280');
  apiUrl.searchParams.set('format', 'json');

  const res = await fetch(apiUrl.toString(), {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const payload = await res.json();
  const pages = payload?.query?.pages ?? {};
  const firstPage = Object.values(pages)[0];
  const info = firstPage?.imageinfo?.[0];
  return info?.thumburl || info?.url || null;
}

/**
 * Download an image URL with polite User-Agent, exponential backoff on 429/5xx, and MIME check.
 * @param {string} url
 * @param {string} commonsFile
 * @returns {Promise<Buffer>}
 */
async function fetchImageWithRetry(url, commonsFile) {
  let activeUrl = url;
  let triedFreshLookup = false;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetch(activeUrl, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'image/*,*/*;q=0.8',
        },
        redirect: 'follow',
      });

      if (response.status === 200) {
        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        if (!contentType.startsWith('image/')) {
          throw new Error(`Unexpected MIME type "${contentType}" from ${activeUrl}`);
        }
        const arrayBuf = await response.arrayBuffer();
        return Buffer.from(arrayBuf);
      }

      if (response.status === 404 && !triedFreshLookup && commonsFile) {
        triedFreshLookup = true;
        const freshUrl = await resolveFreshCommonsUrl(commonsFile);
        if (freshUrl && freshUrl !== activeUrl) {
          activeUrl = freshUrl;
          await sleep(REQUEST_PACING_MS);
          continue;
        }
      }

      if (response.status === 429 || response.status >= 500) {
        const retryAfterHeader = response.headers.get('retry-after');
        const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
        const backoffMs = Number.isFinite(retryAfterSec)
          ? Math.max(1000, retryAfterSec * 1000)
          : Math.min(30_000, 1200 * 2 ** attempt);
        if (attempt < MAX_RETRIES - 1) {
          await sleep(backoffMs);
          continue;
        }
      }

      throw new Error(`HTTP ${response.status} fetching ${activeUrl}`);
    } catch (err) {
      if (attempt === MAX_RETRIES - 1) {
        throw err;
      }
      const backoffMs = Math.min(30_000, 1200 * 2 ** attempt);
      await sleep(backoffMs);
    }
  }
  throw new Error(`Exhausted retries fetching ${activeUrl}`);
}

const PILLOW_TRANSCODE_SCRIPT = `
import io
import json
import os
import sys
from PIL import Image, ImageOps

dest_path = sys.argv[1]
min_bytes = int(sys.argv[2])
soft_max = int(sys.argv[3])
hard_max = int(sys.argv[4])
max_width = int(sys.argv[5])

raw = sys.stdin.buffer.read()
if not raw:
    raise RuntimeError("Empty input buffer")

img = Image.open(io.BytesIO(raw))
img = ImageOps.exif_transpose(img)

if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
    rgba = img.convert("RGBA")
    bg = Image.new("RGB", rgba.size, (255, 255, 255))
    bg.paste(rgba, mask=rgba.split()[-1])
    img = bg
elif img.mode != "RGB":
    img = img.convert("RGB")

def resize_to(image, target_w):
    if image.width <= target_w:
        return image
    ratio = target_w / float(image.width)
    target_h = max(1, int(round(image.height * ratio)))
    return image.resize((target_w, target_h), Image.Resampling.LANCZOS)

def encode_jpeg(image, quality, subsampling=2):
    buf = io.BytesIO()
    image.save(
        buf,
        format="JPEG",
        quality=quality,
        optimize=True,
        progressive=True,
        subsampling=subsampling,
    )
    return buf.getvalue()

best = None
best_meta = None

# Primary pass: width <= 1200, step quality 82 -> 74 -> 66 -> 58 targeting <= 110 KB soft cap
width_plans = [
    (max_width, [82, 74, 66, 58, 52, 46]),
    (1040, [66, 58, 52, 46]),
    (920, [58, 52, 46, 40]),
    (800, [52, 46, 40]),
]

for w, qualities in width_plans:
    resized = resize_to(img, w)
    for q in qualities:
        data = encode_jpeg(resized, q, subsampling=2)
        size = len(data)
        if min_bytes < size <= soft_max:
            best = data
            best_meta = {"width": resized.width, "height": resized.height, "quality": q, "bytes": size}
            break
        if min_bytes < size <= hard_max and (best is None or size < len(best)):
            best = data
            best_meta = {"width": resized.width, "height": resized.height, "quality": q, "bytes": size}
    if best is not None and len(best) <= soft_max:
        break

# Edge case: very simple/low-detail photo came out <= 10 KB at q=82; boost quality/chroma
if best is None:
    resized = resize_to(img, max_width)
    for q, sub in [(90, 2), (94, 0), (97, 0)]:
        data = encode_jpeg(resized, q, subsampling=sub)
        size = len(data)
        if min_bytes < size <= hard_max:
            best = data
            best_meta = {"width": resized.width, "height": resized.height, "quality": q, "bytes": size}
            break

if best is None:
    raise RuntimeError(f"Unable to encode within ({min_bytes}, {hard_max}] bytes; orig={img.size}")

if not best.startswith(b"\\xff\\xd8\\xff"):
    raise RuntimeError("Encoded output missing JPEG SOI header")

os.makedirs(os.path.dirname(dest_path), exist_ok=True)
tmp_path = dest_path + ".tmp"
with open(tmp_path, "wb") as f:
    f.write(best)
os.replace(tmp_path, dest_path)

print(json.dumps(best_meta))
`;

/**
 * Unconditionally transcode an image buffer via python3 Pillow into progressive RGB JPEG.
 * @param {Buffer} rawBuffer
 * @param {string} destPath
 * @returns {{ width: number, height: number, quality: number, bytes: number }}
 */
function transcodeWithPillow(rawBuffer, destPath) {
  const result = spawnSync(
    'python3',
    [
      '-c',
      PILLOW_TRANSCODE_SCRIPT,
      destPath,
      String(MIN_BYTES),
      String(SOFT_MAX_BYTES),
      String(HARD_MAX_BYTES),
      String(MAX_WIDTH),
    ],
    {
      input: rawBuffer,
      maxBuffer: 25 * 1024 * 1024,
    }
  );

  if (result.status !== 0) {
    const stderr = (result.stderr || Buffer.alloc(0)).toString('utf8').trim();
    throw new Error(`Pillow transcode failed for ${destPath}: ${stderr || `exit ${result.status}`}`);
  }
  const stdout = (result.stdout || Buffer.alloc(0)).toString('utf8').trim();
  return JSON.parse(stdout);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  const verifiedEntries = manifest.entries.filter((entry) => {
    if (!entry.photoStatus?.startsWith('VERIFIED_')) return false;
    if (opts.region && entry.region !== opts.region) return false;
    if (opts.bucket && entry.bucket !== opts.bucket) return false;
    return true;
  });

  console.log(
    `[ingest-anchorage-photos] Matched ${verifiedEntries.length} verified entries (region=${opts.region ?? 'all'}, bucket=${opts.bucket ?? 'all'}, dryRun=${opts.dryRun}, force=${opts.force})`
  );

  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  let totalBytes = 0;
  let minObserved = Infinity;
  let maxObserved = 0;
  /** @type {Array<{ stopId: string, error: string }>} */
  const failures = [];

  for (let idx = 0; idx < verifiedEntries.length; idx += 1) {
    const entry = verifiedEntries[idx];
    const relPath = entry.proposedLocalPath;
    if (!relPath || !relPath.startsWith('/images/anchorages/')) {
      throw new Error(`Invalid proposedLocalPath for ${entry.stopId}: ${relPath}`);
    }
    const destPath = path.join(PUBLIC_DIR, relPath.replace(/^\/+/, ''));
    const credit = normalizeImageCredit(entry.imageCredit);

    const existing = inspectExistingJpeg(destPath);
    if (!opts.force && existing.ok) {
      skipped += 1;
      totalBytes += existing.bytes;
      minObserved = Math.min(minObserved, existing.bytes);
      maxObserved = Math.max(maxObserved, existing.bytes);
      continue;
    }

    if (opts.dryRun) {
      console.log(
        `[DRY-RUN] (${idx + 1}/${verifiedEntries.length}) ${entry.stopId} -> ${relPath} | credit="${credit}"`
      );
      continue;
    }

    try {
      const rawBuffer = await fetchImageWithRetry(entry.thumbUrl1200, entry.commonsFile);
      const meta = transcodeWithPillow(rawBuffer, destPath);
      downloaded += 1;
      totalBytes += meta.bytes;
      minObserved = Math.min(minObserved, meta.bytes);
      maxObserved = Math.max(maxObserved, meta.bytes);

      if ((downloaded + skipped) % 25 === 0 || idx === verifiedEntries.length - 1) {
        console.log(
          `[progress] ${idx + 1}/${verifiedEntries.length} | downloaded=${downloaded} skipped=${skipped} failed=${failed} | last=${entry.stopId} (${(meta.bytes / 1024).toFixed(1)} KB, ${meta.width}x${meta.height}, q=${meta.quality})`
        );
      }
    } catch (err) {
      failed += 1;
      const msg = err instanceof Error ? err.message : String(err);
      failures.push({ stopId: entry.stopId, error: msg });
      console.error(`[ERROR] ${entry.stopId}: ${msg}`);
    }

    if (idx < verifiedEntries.length - 1) {
      await sleep(REQUEST_PACING_MS);
    }
  }

  const summary = {
    matched: verifiedEntries.length,
    downloaded,
    skipped,
    failed,
    dryRun: opts.dryRun,
    totalBytes,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    avgKB:
      downloaded + skipped > 0
        ? Number((totalBytes / (downloaded + skipped) / 1024).toFixed(1))
        : 0,
    minBytes: Number.isFinite(minObserved) ? minObserved : 0,
    maxBytes: maxObserved,
    failures,
  };

  console.log('\n[ingest-anchorage-photos] SUMMARY:');
  console.log(JSON.stringify(summary, null, 2));

  if (failed > 0) {
    process.exit(1);
  }
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  main().catch((err) => {
    console.error('[ingest-anchorage-photos] FATAL:', err);
    process.exit(1);
  });
}
