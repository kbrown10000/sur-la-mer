import { NextRequest, NextResponse } from 'next/server';
import {
  getPortWeatherTarget,
  getNodeWeatherTarget,
  buildOpenMeteoMarineUrl,
  buildOpenMeteoForecastUrl,
  normalizeOpenMeteoResponses,
  createFallbackMarineWeather,
  type PortWeatherTarget,
} from '@/lib/marine-weather';
import {
  fetchInlandBuoyObservation,
  type InlandBuoyObservation,
} from '@/lib/buoy-adapter';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';
import type { MarineWeatherMode } from '@/types/pilotage';

export const revalidate = 900; // 15-minute Next.js route caching

const CACHE_CONTROL_HEADER =
  'public, s-maxage=900, stale-while-revalidate=1800';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get('slug');
    const nodeId = searchParams.get('nodeId');
    const approach = searchParams.get('approach');

    if (!slug && !nodeId) {
      return NextResponse.json(
        { error: 'Missing required port slug or nodeId parameter.' },
        { status: 400 }
      );
    }

    let target: PortWeatherTarget | null = null;
    let isNodeQuery = false;

    if (nodeId) {
      isNodeQuery = true;
      target = getNodeWeatherTarget(nodeId);
      if (!target) {
        return NextResponse.json(
          { error: `Invalid or unknown nodeId '${nodeId}'. Must match a registered navigation node.` },
          { status: 400 }
        );
      }
    } else if (slug) {
      if (!CANONICAL_PORT_SLUGS.includes(slug as CanonicalPortSlug)) {
        return NextResponse.json(
          { error: `Invalid port slug '${slug}'. Must be one of canonical ports.` },
          { status: 400 }
        );
      }

      target = getPortWeatherTarget(slug, approach);
      if (!target) {
        return NextResponse.json(
          {
            error: `Invalid approach '${approach}' for port '${slug}'.`,
          },
          { status: 400 }
        );
      }
    }

    if (!target) {
      return NextResponse.json(
        { error: 'Missing required port slug or nodeId parameter.' },
        { status: 400 }
      );
    }

    const isInlandNode = isNodeQuery && target.isInland === true;
    const forecastUrl = buildOpenMeteoForecastUrl(target.lat, target.lon);

    let marineJson: Record<string, unknown> | null = null;
    let forecastJson: Record<string, unknown> | null = null;
    let buoyObservation: InlandBuoyObservation | null = null;

    if (isInlandNode) {
      // Inland / Great Lakes / River nodes: bypass Open-Meteo /v1/marine (returns 400 on land/freshwater grids).
      // Fetch Open-Meteo wind/gusts/barometer and optionally enrich with allowlisted NOAA NDBC / EC buoy.
      try {
        const [forecastRes, buoyRes] = await Promise.allSettled([
          fetch(forecastUrl, {
            signal: AbortSignal.timeout(5000),
            next: { revalidate: 900 },
          }),
          target.nodeId
            ? fetchInlandBuoyObservation(target.nodeId)
            : Promise.resolve(null),
        ]);

        if (forecastRes.status === 'fulfilled' && forecastRes.value.ok) {
          try {
            forecastJson = (await forecastRes.value.json()) as Record<string, unknown>;
          } catch {
            forecastJson = null;
          }
        }

        if (buoyRes.status === 'fulfilled' && buoyRes.value) {
          buoyObservation = buoyRes.value;
        }
      } catch {
        forecastJson = null;
        buoyObservation = null;
      }

      const marineMode: MarineWeatherMode = buoyObservation
        ? 'inland-buoy'
        : 'inland-wind-only';

      if (!forecastJson && !buoyObservation) {
        const fallback = createFallbackMarineWeather({
          slug: target.slug,
          nodeId: target.nodeId,
          marineMode: 'inland-wind-only',
          approachId: target.approachId,
          pointLabel: target.pointLabel,
          lat: target.lat,
          lon: target.lon,
          reason: 'Upstream inland forecast and buoy services temporarily unavailable',
        });

        return NextResponse.json(fallback, {
          status: 200,
          headers: {
            'Cache-Control': CACHE_CONTROL_HEADER,
          },
        });
      }

      const payload = normalizeOpenMeteoResponses({
        slug: target.slug,
        nodeId: target.nodeId,
        marineMode,
        buoyObservation,
        approachId: target.approachId,
        pointLabel: target.pointLabel,
        lat: target.lat,
        lon: target.lon,
        marineJson: null,
        forecastJson,
      });

      return NextResponse.json(payload, {
        status: 200,
        headers: {
          'Cache-Control': CACHE_CONTROL_HEADER,
        },
      });
    }

    // Coastal / Ocean ports (both legacy ?slug= and coastal ?nodeId=):
    // Parallel fetch of Open-Meteo marine & forecast with 5-second timeout and 15-minute caching.
    // Never invoke buoy-adapter on legacy ?slug= queries.
    const marineUrl = buildOpenMeteoMarineUrl(target.lat, target.lon);

    try {
      const [marineRes, forecastRes] = await Promise.allSettled([
        fetch(marineUrl, {
          signal: AbortSignal.timeout(5000),
          next: { revalidate: 900 },
        }),
        fetch(forecastUrl, {
          signal: AbortSignal.timeout(5000),
          next: { revalidate: 900 },
        }),
      ]);

      if (marineRes.status === 'fulfilled' && marineRes.value.ok) {
        try {
          marineJson = (await marineRes.value.json()) as Record<string, unknown>;
        } catch {
          marineJson = null;
        }
      }

      if (forecastRes.status === 'fulfilled' && forecastRes.value.ok) {
        try {
          forecastJson = (await forecastRes.value.json()) as Record<string, unknown>;
        } catch {
          forecastJson = null;
        }
      }
    } catch {
      // Fetch threw unexpectedly
      marineJson = null;
      forecastJson = null;
    }

    // If both upstream requests failed, return fallback payload
    if (!marineJson && !forecastJson) {
      const fallback = createFallbackMarineWeather({
        slug: target.slug,
        ...(target.nodeId ? { nodeId: target.nodeId } : {}),
        marineMode: 'ocean-marine',
        approachId: target.approachId,
        pointLabel: target.pointLabel,
        lat: target.lat,
        lon: target.lon,
        reason: 'Upstream marine and forecast services temporarily unavailable',
      });

      return NextResponse.json(fallback, {
        status: 200,
        headers: {
          'Cache-Control': CACHE_CONTROL_HEADER,
        },
      });
    }

    const payload = normalizeOpenMeteoResponses({
      slug: target.slug,
      ...(target.nodeId ? { nodeId: target.nodeId } : {}),
      marineMode: 'ocean-marine',
      approachId: target.approachId,
      pointLabel: target.pointLabel,
      lat: target.lat,
      lon: target.lon,
      marineJson,
      forecastJson,
    });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': CACHE_CONTROL_HEADER,
      },
    });
  } catch (error) {
    const errorMsg =
      error instanceof Error ? error.message : 'Internal marine weather error';

    const fallback = createFallbackMarineWeather({
      slug: 'santa-barbara',
      marineMode: 'ocean-marine',
      approachId: 'sb-harbor',
      pointLabel: 'Emergency Fallback',
      lat: 34.38,
      lon: -119.68,
      reason: errorMsg,
    });

    return NextResponse.json(fallback, {
      status: 200,
      headers: {
        'Cache-Control': CACHE_CONTROL_HEADER,
      },
    });
  }
}
