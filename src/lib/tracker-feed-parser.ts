import { normalizeLon180 } from '@/lib/geo-antimeridian';
import type {
  TrackerFeedProvider,
  TrackerSource,
  VesselOperationalStatus,
} from '@/types/tracker';

export const ALLOWED_TRACKER_FEED_HOSTS: Readonly<
  Record<TrackerFeedProvider, readonly string[]>
> = {
  'garmin-inreach': [
    'share.garmin.com',
    'explore.garmin.com',
    'us0-share.inreach.garmin.com',
  ],
  predictwind: ['forecast.predictwind.com', 'tracking.predictwind.com'],
  ais: ['api.vesselfinder.com'],
};

export const MAX_TRACKER_FEED_BYTES = 2 * 1024 * 1024; // 2,097,152 bytes
export const MAX_TRACKER_FEED_FIXES = 2000;
const FETCH_TIMEOUT_MS = 5000;

export interface ParsedExternalFix {
  voyageId: string;
  recordedAt: string;
  lat: number;
  lon: number;
  sogKts: number | null;
  cogDeg: number | null;
  twsKts: number | null;
  twdDeg: number | null;
  barometerHpa: number | null;
  vesselStatus: VesselOperationalStatus;
  source: TrackerSource;
  externalFixId: string;
  locationLabel: string | null;
  note: string | null;
}

export type ValidateFeedUrlResult =
  | { ok: true; url: string; hostname: string }
  | { ok: false; error: string };

const IPV4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const CONTROL_OR_WHITESPACE_REGEX = /[\u0000-\u0020\u007F]/;

function isPrivateOrLiteralHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  // IPv6 literals are bracketed in URL.hostname (e.g. "[::1]") or contain colons
  if (lower.includes(':') || lower.startsWith('[') || lower.endsWith(']')) {
    return true;
  }
  // IPv4 literal (including decimal/hex/octal single-label numeric hosts)
  if (IPV4_REGEX.test(lower) || /^(?:0x[0-9a-f]+|\d+)$/i.test(lower)) {
    return true;
  }
  return false;
}

/**
 * Strictly validates an external tracker feed URL against per-provider SSRF allowlists.
 * Rejects non-HTTPS, embedded credentials, non-empty ports, IP literals, loopback/private hosts,
 * and any host outside `ALLOWED_TRACKER_FEED_HOSTS[provider]`.
 */
export function validateTrackerFeedUrl(
  rawUrl: string,
  provider: TrackerFeedProvider
): ValidateFeedUrlResult {
  if (typeof rawUrl !== 'string') {
    return { ok: false, error: 'Feed URL must be a string.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) {
    return {
      ok: false,
      error: 'Feed URL must be between 1 and 500 characters.',
    };
  }
  if (CONTROL_OR_WHITESPACE_REGEX.test(trimmed)) {
    return {
      ok: false,
      error: 'Feed URL must not contain whitespace or control characters.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid feed URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Feed URL must use HTTPS.' };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return {
      ok: false,
      error: 'Feed URL must not contain embedded credentials.',
    };
  }

  if (parsed.port !== '') {
    return {
      ok: false,
      error: 'Feed URL must not specify a custom port.',
    };
  }

  // Also reject explicit :443 in raw authority string to prevent port smuggling
  const authorityMatch = trimmed.match(/^https:\/\/([^/?#]+)/i);
  if (authorityMatch && authorityMatch[1].includes(':')) {
    return {
      ok: false,
      error: 'Feed URL must not specify an explicit port.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || isPrivateOrLiteralHost(hostname)) {
    return {
      ok: false,
      error: 'IP literals, loopback, and private hostnames are not permitted.',
    };
  }

  const allowedHosts = Object.prototype.hasOwnProperty.call(
    ALLOWED_TRACKER_FEED_HOSTS,
    provider
  )
    ? ALLOWED_TRACKER_FEED_HOSTS[provider]
    : undefined;
  if (!allowedHosts || !allowedHosts.includes(hostname)) {
    return {
      ok: false,
      error: `Host "${hostname}" is not allowed for provider "${provider}". Allowed hosts: ${allowedHosts?.join(', ') ?? 'none'}.`,
    };
  }

  return { ok: true, url: parsed.toString(), hostname };
}

function stripCdata(raw: string): string {
  return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}

function decodeXmlEntities(raw: string): string {
  return stripCdata(raw)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTagText(block: string, tagName: string): string | null {
  const escaped = tagName.replace(/[:.]/g, '\\$&');
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
  const match = block.match(re);
  if (!match) return null;
  const cleaned = decodeXmlEntities(match[1]);
  return cleaned.length > 0 ? cleaned : null;
}

function extractExtendedDataMap(block: string): Map<string, string> {
  const map = new Map<string, string>();
  const dataRegex =
    /<Data\s+[^>]*name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/Data>/gi;
  let match: RegExpExecArray | null;
  while ((match = dataRegex.exec(block)) !== null) {
    const key = decodeXmlEntities(match[1]).toLowerCase();
    const val = extractTagText(match[2], 'value');
    if (key && val !== null) {
      map.set(key, val);
    }
  }

  const simpleRegex =
    /<SimpleData\s+[^>]*name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/SimpleData>/gi;
  while ((match = simpleRegex.exec(block)) !== null) {
    const key = decodeXmlEntities(match[1]).toLowerCase();
    const val = decodeXmlEntities(match[2]);
    if (key && val) {
      map.set(key, val);
    }
  }

  return map;
}

/**
 * Parses a velocity string from Garmin inReach / KML extended data and normalizes to knots.
 * Supports: km/h (÷ 1.852), mph (× 0.868976), m/s (× 1.94384), and kts/kn/knots (× 1).
 */
export function parseVelocityToKnots(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  const numMatch = cleaned.match(/(-?\d+(?:\.\d+)?)/);
  if (!numMatch) return null;
  const value = Number(numMatch[1]);
  if (!Number.isFinite(value) || value < 0) return null;

  let kts: number;
  if (cleaned.includes('km/h') || cleaned.includes('kph') || cleaned.includes('kmh')) {
    kts = value / 1.852;
  } else if (cleaned.includes('mph')) {
    kts = value * 0.868976;
  } else if (cleaned.includes('m/s') || cleaned.includes('mps')) {
    kts = value * 1.94384;
  } else {
    // kts, kn, knots, or bare numeric
    kts = value;
  }

  if (!Number.isFinite(kts) || kts < 0 || kts > 40) return null;
  return Number(kts.toFixed(2));
}

function parseCourseDeg(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const numMatch = raw.match(/(-?\d+(?:\.\d+)?)/);
  if (!numMatch) return null;
  const val = Number(numMatch[1]);
  if (!Number.isFinite(val)) return null;
  const normalized = ((val % 360) + 360) % 360;
  return Number(normalized.toFixed(1));
}

function isValidUtcCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const ms = Date.UTC(year, month - 1, day);
  if (!Number.isFinite(ms)) return false;
  const dt = new Date(ms);
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Parses both ISO timestamps and Garmin MapShare "Time UTC" strings
 * (e.g. "10/28/2027 3:15:00 PM", "02/29/2028", or "2027-10-28 15:15:00").
 */
export function parseTrackerTimestampIso(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match Garmin MapShare US format: M/D/YYYY with optional H:MM[:SS] [AM|PM]
  const garminUs = trimmed.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  );
  if (garminUs) {
    const month = Number(garminUs[1]);
    const day = Number(garminUs[2]);
    const year = Number(garminUs[3]);
    const hasTime = garminUs[4] !== undefined;
    const rawHour = hasTime ? Number(garminUs[4]) : 0;
    const minute = hasTime ? Number(garminUs[5]) : 0;
    const second = garminUs[6] ? Number(garminUs[6]) : 0;
    const ampm = garminUs[7]?.toUpperCase();

    if (
      !isValidUtcCalendarDate(year, month, day) ||
      minute < 0 ||
      minute > 59 ||
      second < 0 ||
      second > 59
    ) {
      return null;
    }

    if (hasTime) {
      if (ampm) {
        if (rawHour < 1 || rawHour > 12) return null;
      } else if (rawHour < 0 || rawHour > 23) {
        return null;
      }
    }

    let hour = rawHour;
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;

    const ms = Date.UTC(year, month - 1, day, hour, minute, second);
    if (!Number.isFinite(ms)) return null;
    const dt = new Date(ms);
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month - 1 ||
      dt.getUTCDate() !== day ||
      dt.getUTCHours() !== hour ||
      dt.getUTCMinutes() !== minute ||
      dt.getUTCSeconds() !== second
    ) {
      return null;
    }
    return dt.toISOString();
  }

  // Reject any other slash-prefixed US-like date rather than allowing lenient Date.parse rollover
  if (/^\d{1,2}\/\d{1,2}\/\d{4}(?:$|\s)/.test(trimmed)) {
    return null;
  }

  // Match ISO-like formats: YYYY-MM-DD with optional [T ]HH:MM[:SS[.sss]][Z|±HH:MM|±HHMM]
  const isoLike = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?)?$/i
  );
  if (isoLike) {
    const year = Number(isoLike[1]);
    const month = Number(isoLike[2]);
    const day = Number(isoLike[3]);
    if (!isValidUtcCalendarDate(year, month, day)) {
      return null;
    }

    if (isoLike[4] === undefined) {
      return new Date(Date.UTC(year, month - 1, day)).toISOString();
    }

    const hour = Number(isoLike[4]);
    const minute = Number(isoLike[5]);
    const second = isoLike[6] ? Number(isoLike[6]) : 0;
    if (
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59 ||
      second < 0 ||
      second > 59
    ) {
      return null;
    }

    const tz = isoLike[8];
    let normalizedTz = 'Z';
    if (tz) {
      if (tz.toUpperCase() === 'Z') {
        normalizedTz = 'Z';
      } else {
        const tzMatch = tz.match(/^([+-])(\d{2}):?(\d{2})$/);
        if (!tzMatch) return null;
        const tzHour = Number(tzMatch[2]);
        const tzMin = Number(tzMatch[3]);
        if (tzHour > 23 || tzMin > 59) return null;
        normalizedTz = `${tzMatch[1]}${tzMatch[2]}:${tzMatch[3]}`;
      }
    }

    const secPart = isoLike[6] ? `:${isoLike[6]}` : ':00';
    const fracPart = isoLike[7] ? `.${isoLike[7]}` : '';
    const canonicalIso = `${isoLike[1]}-${isoLike[2]}-${isoLike[3]}T${isoLike[4]}:${isoLike[5]}${secPart}${fracPart}${normalizedTz}`;
    const ms = Date.parse(canonicalIso);
    if (!Number.isFinite(ms)) return null;
    return new Date(ms).toISOString();
  }

  // Reject any other ISO-date-prefixed string so malformed calendar dates never roll over via Date.parse
  if (/^\d{4}-\d{1,2}-\d{1,2}(?:$|[T\s])/i.test(trimmed)) {
    return null;
  }

  const parsedMs = Date.parse(trimmed);
  if (!Number.isFinite(parsedMs)) return null;
  return new Date(parsedMs).toISOString();
}

function clampFinite(
  val: unknown,
  min: number,
  max: number
): number | null {
  const num = typeof val === 'number' ? val : typeof val === 'string' && val.trim() !== '' ? Number(val) : NaN;
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function makeDeterministicFixId(
  prefix: string,
  recordedAt: string,
  lat: number,
  lon: number
): string {
  return `${prefix}:${recordedAt}:${lat.toFixed(5)},${lon.toFixed(5)}`.slice(0, 120);
}

function inferStatusFromSog(sogKts: number | null): VesselOperationalStatus {
  if (sogKts !== null && sogKts >= 1.0) return 'underway';
  if (sogKts !== null && sogKts < 1.0) return 'anchored';
  return 'underway';
}

/**
 * Zero-dependency, XXE-hardened Garmin inReach MapShare KML parser.
 * - Rejects any `<!DOCTYPE` or `<!ENTITY` declaration.
 * - Strips `<![CDATA[...]]>` wrappers cleanly.
 * - Parses `<gx:Track>` (`<when>` + `<gx:coord>lon lat [alt]</gx:coord>`) AND
 *   filters standard `<Placemark>` blocks strictly to `<Point>` (ignoring `<LineString>` summary tracks).
 * - Converts `<Data name="Velocity">` from `km/h` / `mph` / `m/s` into knots (`kts`).
 * - Falls back to `<Data name="Time UTC">` when `<TimeStamp><when>` is absent.
 */
export function parseGarminInReachKml(
  xmlText: string,
  voyageId: string,
  sourceOverride: TrackerSource = 'garmin-inreach'
): ParsedExternalFix[] {
  if (typeof xmlText !== 'string' || xmlText.trim().length === 0) {
    return [];
  }

  // XXE defense-in-depth: reject any DOCTYPE or ENTITY declarations
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xmlText)) {
    throw new Error(
      'Rejected XML payload containing forbidden DOCTYPE or ENTITY declarations.'
    );
  }

  const fixes: ParsedExternalFix[] = [];
  const placemarkRegex = /<Placemark(?:\s+([^>]*))?>([\s\S]*?)<\/Placemark>/gi;
  let pmMatch: RegExpExecArray | null;

  while ((pmMatch = placemarkRegex.exec(xmlText)) !== null) {
    const attrs = pmMatch[1] || '';
    const block = pmMatch[2] || '';
    const idAttrMatch = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i);
    const placemarkId = idAttrMatch ? decodeXmlEntities(idAttrMatch[1]) : null;
    const extData = extractExtendedDataMap(block);
    const nameText = extractTagText(block, 'name');
    const descText = extractTagText(block, 'description');

    const sogKts = parseVelocityToKnots(
      extData.get('velocity') ?? extData.get('speed') ?? extData.get('sog')
    );
    const cogDeg = parseCourseDeg(
      extData.get('course') ?? extData.get('heading') ?? extData.get('cog')
    );
    const rawNote = extData.get('text') ?? descText ?? null;
    const note = rawNote ? rawNote.slice(0, 400) : null;
    const locationLabel = (extData.get('name') ?? nameText ?? null)?.slice(0, 100) ?? null;

    // 1. Check for <gx:Track> inside this Placemark
    const gxTrackRegex = /<gx:Track(?:\s[^>]*)?>([\s\S]*?)<\/gx:Track>/gi;
    let gxMatch: RegExpExecArray | null;
    let handledGxTrack = false;

    while ((gxMatch = gxTrackRegex.exec(block)) !== null) {
      handledGxTrack = true;
      const trackBody = gxMatch[1];
      const whens: string[] = [];
      const coords: Array<[number, number] | null> = [];

      const whenRe = /<when>([\s\S]*?)<\/when>/gi;
      let wMatch: RegExpExecArray | null;
      while ((wMatch = whenRe.exec(trackBody)) !== null) {
        whens.push(decodeXmlEntities(wMatch[1]));
      }

      const coordRe = /<gx:coord>([\s\S]*?)<\/gx:coord>/gi;
      let cMatch: RegExpExecArray | null;
      while ((cMatch = coordRe.exec(trackBody)) !== null) {
        const parts = decodeXmlEntities(cMatch[1]).split(/\s+/);
        let parsedCoord: [number, number] | null = null;
        if (parts.length >= 2) {
          const lon = Number(parts[0]);
          const lat = Number(parts[1]);
          if (
            Number.isFinite(lat) &&
            Number.isFinite(lon) &&
            Math.abs(lat) <= 90 &&
            Math.abs(lon) <= 180
          ) {
            parsedCoord = [normalizeLon180(lon), lat];
          }
        }
        coords.push(parsedCoord);
      }

      const pairCount = Math.min(whens.length, coords.length);
      for (let i = 0; i < pairCount; i++) {
        const coord = coords[i];
        if (!coord) continue;
        const recordedAt = parseTrackerTimestampIso(whens[i]);
        if (!recordedAt) continue;
        const [lon, lat] = coord;
        const fixId = placemarkId
          ? `${placemarkId}:${i}`
          : makeDeterministicFixId(sourceOverride, recordedAt, lat, lon);

        fixes.push({
          voyageId,
          recordedAt,
          lat,
          lon,
          sogKts,
          cogDeg,
          twsKts: null,
          twdDeg: null,
          barometerHpa: null,
          vesselStatus: inferStatusFromSog(sogKts),
          source: sourceOverride,
          externalFixId: fixId,
          locationLabel,
          note,
        });
      }
    }

    if (handledGxTrack) {
      continue;
    }

    // 2. Strictly filter standard placemarks to <Point> (ignore <LineString> summary tracks)
    const pointMatch = block.match(/<Point(?:\s[^>]*)?>([\s\S]*?)<\/Point>/i);
    if (!pointMatch) {
      continue;
    }

    const coordText = extractTagText(pointMatch[1], 'coordinates');
    if (!coordText) continue;

    // KML <Point><coordinates> format: lon,lat[,alt]
    const firstTuple = coordText.split(/\s+/)[0] || '';
    const coordParts = firstTuple.split(',');
    if (coordParts.length < 2) continue;

    const lon = Number(coordParts[0]);
    const lat = Number(coordParts[1]);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    ) {
      continue;
    }

    // Timestamp priority: <TimeStamp><when> -> <when> -> <Data name="Time UTC">
    const timeStampBlock = block.match(/<TimeStamp(?:\s[^>]*)?>([\s\S]*?)<\/TimeStamp>/i);
    const rawWhen =
      (timeStampBlock ? extractTagText(timeStampBlock[1], 'when') : null) ??
      extractTagText(block, 'when') ??
      extData.get('time utc') ??
      extData.get('time') ??
      extData.get('timestamp') ??
      null;

    const recordedAt = parseTrackerTimestampIso(rawWhen);
    if (!recordedAt) continue;

    const extId =
      extData.get('id') ??
      placemarkId ??
      makeDeterministicFixId(sourceOverride, recordedAt, lat, lon);

    const normalizedLon = normalizeLon180(lon);
    fixes.push({
      voyageId,
      recordedAt,
      lat,
      lon: normalizedLon,
      sogKts,
      cogDeg,
      twsKts: null,
      twdDeg: null,
      barometerHpa: null,
      vesselStatus: inferStatusFromSog(sogKts),
      source: sourceOverride,
      externalFixId: extId.trim().slice(0, 120),
      locationLabel,
      note,
    });
  }

  return capAndSortFixes(fixes);
}

function capAndSortFixes(fixes: ParsedExternalFix[]): ParsedExternalFix[] {
  const deduped = new Map<string, ParsedExternalFix>();
  for (const fix of fixes) {
    deduped.set(`${fix.source}:${fix.externalFixId}`, fix);
  }
  const sorted = Array.from(deduped.values()).sort(
    (a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt)
  );
  if (sorted.length > MAX_TRACKER_FEED_FIXES) {
    return sorted.slice(sorted.length - MAX_TRACKER_FEED_FIXES);
  }
  return sorted;
}

function parseJsonTimestamp(raw: unknown): string | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Support both Unix seconds and Unix milliseconds
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof raw === 'string') {
    return parseTrackerTimestampIso(raw);
  }
  return null;
}

/**
 * Parses PredictWind GPS Tracking JSON (or KML) payloads into normalized external fixes.
 */
export function parsePredictWindFeed(
  rawText: string,
  voyageId: string
): ParsedExternalFix[] {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return [];
  }

  const trimmed = rawText.trim();
  if (trimmed.startsWith('<')) {
    return parseGarminInReachKml(trimmed, voyageId, 'predictwind');
  }

  let json: unknown;
  try {
    json = JSON.parse(trimmed);
  } catch {
    throw new Error('Invalid PredictWind JSON payload.');
  }

  let items: unknown[] = [];
  if (Array.isArray(json)) {
    items = json;
  } else if (json && typeof json === 'object') {
    const obj = json as Record<string, unknown>;
    if (Array.isArray(obj.route)) items = obj.route;
    else if (Array.isArray(obj.positions)) items = obj.positions;
    else if (Array.isArray(obj.track)) items = obj.track;
    else if (Array.isArray(obj.points)) items = obj.points;
    else if (Array.isArray(obj.features)) items = obj.features;
    else if (obj.lat !== undefined || obj.latitude !== undefined) items = [obj];
  }

  const fixes: ParsedExternalFix[] = [];

  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;

    // Support GeoJSON Feature format as well as flat PredictWind position records
    const props =
      item.type === 'Feature' &&
      item.properties &&
      typeof item.properties === 'object'
        ? (item.properties as Record<string, unknown>)
        : item;
    const geomCoords =
      item.type === 'Feature' &&
      item.geometry &&
      typeof item.geometry === 'object' &&
      (item.geometry as Record<string, unknown>).type === 'Point' &&
      Array.isArray((item.geometry as Record<string, unknown>).coordinates)
        ? ((item.geometry as Record<string, unknown>).coordinates as unknown[])
        : null;

    const lat = clampFinite(
      geomCoords ? geomCoords[1] : (props.lat ?? props.latitude),
      -90,
      90
    );
    const lon = clampFinite(
      geomCoords ? geomCoords[0] : (props.lon ?? props.lng ?? props.longitude),
      -180,
      180
    );
    if (lat === null || lon === null) continue;

    const recordedAt = parseJsonTimestamp(
      props.t ??
        props.time ??
        props.timestamp ??
        props.recorded_at ??
        props.recordedAt ??
        props.date
    );
    if (!recordedAt) continue;

    const sogKts = clampFinite(
      props.sog ?? props.bsp ?? props.speed ?? props.sog_kts,
      0,
      40
    );
    const cogDeg = clampFinite(
      props.cog ?? props.bearing ?? props.course ?? props.heading ?? props.cog_deg,
      0,
      360
    );
    const twsKts = clampFinite(
      props.tws ?? props.wind_speed ?? props.tws_kts,
      0,
      120
    );
    const twdDeg = clampFinite(
      props.twd ?? props.wind_dir ?? props.twd_deg,
      0,
      360
    );
    const barometerHpa = clampFinite(
      props.baro ?? props.pressure ?? props.barometer_hpa,
      870,
      1080
    );

    const rawId =
      typeof props.id === 'string' && props.id.trim()
        ? props.id.trim()
        : typeof props.id === 'number'
          ? String(props.id)
          : makeDeterministicFixId('predictwind', recordedAt, lat, lon);

    const rawLabel =
      typeof props.label === 'string'
        ? props.label.trim()
        : typeof props.location === 'string'
          ? props.location.trim()
          : null;
    const rawNote =
      typeof props.comment === 'string'
        ? props.comment.trim()
        : typeof props.note === 'string'
          ? props.note.trim()
          : null;

    fixes.push({
      voyageId,
      recordedAt,
      lat,
      lon: normalizeLon180(lon),
      sogKts,
      cogDeg,
      twsKts,
      twdDeg,
      barometerHpa,
      vesselStatus: inferStatusFromSog(sogKts),
      source: 'predictwind',
      externalFixId: rawId.slice(0, 120),
      locationLabel: rawLabel ? rawLabel.slice(0, 100) : null,
      note: rawNote ? rawNote.slice(0, 400) : null,
    });
  }

  return capAndSortFixes(fixes);
}

/**
 * Parses optional AIS JSON responses (VesselFinder-style array/objects) into normalized fixes.
 */
export function parseAisResponse(
  rawText: string,
  voyageId: string
): ParsedExternalFix[] {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return [];
  }

  let json: unknown;
  try {
    json = JSON.parse(rawText.trim());
  } catch {
    throw new Error('Invalid AIS JSON payload.');
  }

  const list: unknown[] = Array.isArray(json)
    ? json
    : json && typeof json === 'object'
      ? Array.isArray((json as Record<string, unknown>).positions)
        ? ((json as Record<string, unknown>).positions as unknown[])
        : [json]
      : [];

  const fixes: ParsedExternalFix[] = [];

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const wrapper = entry as Record<string, unknown>;
    const ais =
      wrapper.AIS && typeof wrapper.AIS === 'object'
        ? (wrapper.AIS as Record<string, unknown>)
        : wrapper;

    const lat = clampFinite(ais.LATITUDE ?? ais.lat, -90, 90);
    const lon = clampFinite(ais.LONGITUDE ?? ais.lon, -180, 180);
    if (lat === null || lon === null) continue;

    const recordedAt = parseJsonTimestamp(
      ais.TIMESTAMP ?? ais.timestamp ?? ais.recorded_at
    );
    if (!recordedAt) continue;

    const sogKts = clampFinite(ais.SPEED ?? ais.sog, 0, 40);
    const cogDeg = clampFinite(ais.COURSE ?? ais.cog, 0, 360);
    const dest =
      typeof ais.DESTINATION === 'string' && ais.DESTINATION.trim()
        ? ais.DESTINATION.trim().slice(0, 100)
        : null;

    fixes.push({
      voyageId,
      recordedAt,
      lat,
      lon: normalizeLon180(lon),
      sogKts,
      cogDeg,
      twsKts: null,
      twdDeg: null,
      barometerHpa: null,
      vesselStatus: inferStatusFromSog(sogKts),
      source: 'ais',
      externalFixId: makeDeterministicFixId('ais', recordedAt, lat, lon),
      locationLabel: dest ? `AIS · En route ${dest}` : 'AIS Position Report',
      note: null,
    });
  }

  return capAndSortFixes(fixes);
}

/**
 * Fetches an external tracker feed with strict SSRF validation, `redirect: 'error'`,
 * `AbortSignal.timeout(5000)`, `Content-Length` pre-check, and incremental streaming
 * `2 MB` byte cap via `res.body.getReader()`.
 */
export async function fetchExternalTrackerFeed(
  rawUrl: string,
  provider: TrackerFeedProvider,
  voyageId: string,
  fetchImpl: typeof fetch = fetch
): Promise<ParsedExternalFix[]> {
  const validated = validateTrackerFeedUrl(rawUrl, provider);
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  const res = await fetchImpl(validated.url, {
    method: 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      Accept:
        provider === 'garmin-inreach'
          ? 'application/vnd.google-earth.kml+xml, application/xml, text/xml'
          : 'application/json, application/vnd.google-earth.kml+xml, text/xml',
      'User-Agent': 'SV-Sur-La-Mer-Tracker/1.0',
    },
  });

  if (!res.ok) {
    throw new Error(`Upstream tracker feed returned HTTP ${res.status}.`);
  }

  // Content-Length pre-check before reading any stream bytes
  const contentLengthHeader = res.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_TRACKER_FEED_BYTES) {
      try {
        await res.body?.cancel();
      } catch {
        // ignore cancel errors
      }
      throw new Error(
        `Tracker feed exceeds maximum allowed size (${MAX_TRACKER_FEED_BYTES} bytes).`
      );
    }
  }

  // Incremental streaming byte cap via res.body.getReader()
  let rawText: string;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_TRACKER_FEED_BYTES) {
            try {
              await reader.cancel();
            } catch {
              // ignore cancel errors
            }
            throw new Error(
              `Tracker feed stream exceeded maximum allowed size (${MAX_TRACKER_FEED_BYTES} bytes).`
            );
          }
          chunks.push(value);
        }
      }
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // ignore lock release errors
      }
    }

    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    rawText = new TextDecoder('utf-8').decode(merged);
  } else {
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength > MAX_TRACKER_FEED_BYTES) {
      throw new Error(
        `Tracker feed exceeds maximum allowed size (${MAX_TRACKER_FEED_BYTES} bytes).`
      );
    }
    rawText = new TextDecoder('utf-8').decode(buffer);
  }

  if (provider === 'garmin-inreach') {
    return parseGarminInReachKml(rawText, voyageId, 'garmin-inreach');
  }
  if (provider === 'predictwind') {
    return parsePredictWindFeed(rawText, voyageId);
  }
  return parseAisResponse(rawText, voyageId);
}
