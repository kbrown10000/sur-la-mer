import { NextRequest, NextResponse } from 'next/server';
import { CURRENT_VESSEL_TELEMETRY } from '@/data/expedition-calendar';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import {
  FLAGSHIP_VOYAGE_ID,
  FLAGSHIP_VOYAGE_SCENARIO,
} from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { resolveKnownVoyageById } from '@/data/network/voyage-presets';
import { parseFormattedCoords } from '@/lib/globe-geojson';
import { getFallbackLogbookDispatches } from '@/lib/logbook-store';
import { formatDDM } from '@/lib/nautical-gpx';
import { parseVoyageIdParam } from '@/lib/planner-store';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import {
  classifyTrackerFreshness,
  projectPositionOntoScenario,
} from '@/lib/tracker-math';
import {
  getLiveTrackerPositions,
  getTrackerFeedConfigs,
  sanitizeFeedConfigForPublic,
  syncConfiguredTrackerFeeds,
  triggerSingleFlightPassiveSync,
} from '@/lib/tracker-store';
import type { GeoPinnedDispatch, LiveTrackerSnapshot } from '@/types/tracker';

export const dynamic = 'force-dynamic';

const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
};
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

const PASSIVE_SYNC_STALE_MS = 15 * 60 * 1000; // 15 minutes
const PASSIVE_SYNC_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes error/attempt backoff

const BASELINE_COORDS = parseFormattedCoords(
  CURRENT_VESSEL_TELEMETRY.formattedCoords
) ?? { lat: 34.4067, lon: -119.6883 };

async function loadGeoPinnedDispatches(
  voyageId: string,
  supabase: ReturnType<typeof getSupabaseServerClient>
): Promise<GeoPinnedDispatch[]> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('voyage_dispatches')
        .select(
          'id, log_number, title, author, published_at, location_label, formatted_coords, summary, source, port_slug, lat, lon, voyage_id, corridor_id'
        )
        .order('published_at', { ascending: false })
        .limit(120);

      if (!error && Array.isArray(data)) {
        const pins: GeoPinnedDispatch[] = [];
        for (const row of data) {
          const rowVoyageId =
            typeof row.voyage_id === 'string' && row.voyage_id.trim().length > 0
              ? row.voyage_id
              : FLAGSHIP_VOYAGE_ID;
          if (rowVoyageId !== voyageId) continue;

          const parsedCoords = parseFormattedCoords(
            typeof row.formatted_coords === 'string' ? row.formatted_coords : ''
          );
          const lat =
            typeof row.lat === 'number' && Number.isFinite(row.lat)
              ? row.lat
              : parsedCoords?.lat ?? null;
          const lon =
            typeof row.lon === 'number' && Number.isFinite(row.lon)
              ? row.lon
              : parsedCoords?.lon ?? null;

          if (lat === null || lon === null) continue;

          pins.push({
            id: String(row.id),
            logNumber: String(row.log_number || ''),
            title: String(row.title || ''),
            author: String(row.author || ''),
            publishedAt: String(row.published_at || ''),
            locationLabel: String(row.location_label || ''),
            formattedCoords:
              typeof row.formatted_coords === 'string' && row.formatted_coords
                ? row.formatted_coords
                : formatDDM(lat, lon),
            lat,
            lon,
            summary: String(row.summary || ''),
            source: String(row.source || 'Captain Desk'),
            voyageId: rowVoyageId,
            corridorId:
              typeof row.corridor_id === 'string' ? row.corridor_id : null,
            portSlug:
              typeof row.port_slug === 'string' && row.port_slug
                ? row.port_slug
                : undefined,
            href: `/logbook#dispatch-${String(row.id)}`,
          });
        }
        return pins;
      }
    } catch (err) {
      console.warn('Supabase geo-pinned dispatches query fell back:', err);
    }
  }

  const fallbackDispatches = getFallbackLogbookDispatches();
  const pins: GeoPinnedDispatch[] = [];
  for (const d of fallbackDispatches) {
    const rowVoyageId = d.voyageId || FLAGSHIP_VOYAGE_ID;
    if (rowVoyageId !== voyageId) continue;

    const parsedCoords = parseFormattedCoords(d.formattedCoords);
    const lat =
      typeof d.lat === 'number' && Number.isFinite(d.lat)
        ? d.lat
        : parsedCoords?.lat ?? null;
    const lon =
      typeof d.lon === 'number' && Number.isFinite(d.lon)
        ? d.lon
        : parsedCoords?.lon ?? null;
    if (lat === null || lon === null) continue;

    pins.push({
      id: d.id,
      logNumber: d.logNumber,
      title: d.title,
      author: d.author,
      publishedAt: d.publishedAt,
      locationLabel: d.locationLabel,
      formattedCoords: d.formattedCoords || formatDDM(lat, lon),
      lat,
      lon,
      summary: d.summary,
      source: d.source,
      voyageId: rowVoyageId,
      corridorId: d.corridorId ?? null,
      portSlug: d.portSlug,
      href: `/logbook#dispatch-${d.id}`,
    });
  }
  return pins;
}

export async function GET(): Promise<
  NextResponse<LiveTrackerSnapshot | { success: false; message: string }>
>;
export async function GET(
  req: NextRequest
): Promise<
  NextResponse<LiveTrackerSnapshot | { success: false; message: string }>
>;
export async function GET(
  req?: NextRequest
): Promise<NextResponse<LiveTrackerSnapshot | { success: false; message: string }>> {
  try {
    const rawVoyageId = req?.nextUrl?.searchParams.get('voyageId');
    const voyageId = parseVoyageIdParam(rawVoyageId);
    if (voyageId === 'invalid') {
      return NextResponse.json(
        { success: false, message: 'Invalid voyageId query parameter.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseServerClient();
    const [{ positions, fallback }, { configs }, dispatches] = await Promise.all([
      getLiveTrackerPositions(voyageId, supabase, 500),
      getTrackerFeedConfigs(supabase),
      loadGeoPinnedDispatches(voyageId, supabase),
    ]);

    // Non-blocking passive refresh if any enabled feed for this voyage is stale (> 15 min)
    const nowMs = Date.now();
    const staleFeeds = configs.filter((cfg) => {
      if (!cfg.enabled || !cfg.feedUrl) return false;
      if (cfg.activeVoyageId !== voyageId) return false;
      if (!cfg.lastSyncedAt) return true;
      const lastMs = Date.parse(cfg.lastSyncedAt);
      return !Number.isFinite(lastMs) || nowMs - lastMs > PASSIVE_SYNC_STALE_MS;
    });

    for (const staleFeed of staleFeeds) {
      triggerSingleFlightPassiveSync(
        `passive:${staleFeed.provider}`,
        async () => {
          await syncConfiguredTrackerFeeds({
            supabase,
            provider: staleFeed.provider,
          });
        },
        { cooldownMs: PASSIVE_SYNC_COOLDOWN_MS, nowMs }
      );
    }

    const latestPosition =
      positions.length > 0 ? positions[positions.length - 1] : null;
    const hasUnderwayFixes = positions.some(
      (fix) => fix.vesselStatus !== 'pre-departure'
    );

    const freshnessInfo = classifyTrackerFreshness(
      latestPosition?.recordedAt,
      latestPosition?.vesselStatus,
      nowMs
    );

    const scenario =
      resolveKnownVoyageById(voyageId) ??
      (voyageId === FLAGSHIP_VOYAGE_ID ? FLAGSHIP_VOYAGE_SCENARIO : undefined);

    const projection =
      latestPosition && scenario
        ? projectPositionOntoScenario(
            latestPosition,
            scenario,
            CORRIDOR_EDGE_MAP,
            NAV_NODE_MAP,
            { nowMs }
          )
        : null;

    const formattedCoords = latestPosition
      ? formatDDM(latestPosition.lat, latestPosition.lon)
      : CURRENT_VESSEL_TELEMETRY.formattedCoords;
    const locationLabel =
      latestPosition?.locationLabel || CURRENT_VESSEL_TELEMETRY.harborLabel;

    // Sanitized feed status ONLY — NEVER expose feedUrl, vesselMmsi, or tokens!
    const publicFeeds = configs.map(sanitizeFeedConfigForPublic);

    const payload: LiveTrackerSnapshot = {
      success: true,
      voyageId,
      fallback,
      hasUnderwayFixes,
      freshness: freshnessInfo.status,
      freshnessLabel: freshnessInfo.label,
      ageMinutes: freshnessInfo.ageMinutes,
      latestPosition,
      formattedCoords,
      locationLabel,
      track: positions,
      projection,
      dispatches,
      feeds: publicFeeds,
      baselineTelemetry: {
        statusLabel: CURRENT_VESSEL_TELEMETRY.statusLabel,
        harborLabel: CURRENT_VESSEL_TELEMETRY.harborLabel,
        formattedCoords: CURRENT_VESSEL_TELEMETRY.formattedCoords,
        lat: BASELINE_COORDS.lat,
        lon: BASELINE_COORDS.lon,
        cumulativeNM: CURRENT_VESSEL_TELEMETRY.cumulativeNM,
        totalVoyageNM: CURRENT_VESSEL_TELEMETRY.totalVoyageNM,
        commsStack: CURRENT_VESSEL_TELEMETRY.commsStack,
        nextMilestone: CURRENT_VESSEL_TELEMETRY.nextMilestone,
      },
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: PUBLIC_CACHE_HEADERS,
    });
  } catch (error) {
    console.error('Error in GET /api/tracker/live:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to load live vessel tracker snapshot.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
