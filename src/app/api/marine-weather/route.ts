import { NextRequest, NextResponse } from 'next/server';
import {
  getPortWeatherTarget,
  buildOpenMeteoMarineUrl,
  buildOpenMeteoForecastUrl,
  normalizeOpenMeteoResponses,
  createFallbackMarineWeather,
} from '@/lib/marine-weather';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';

export const revalidate = 900; // 15-minute Next.js route caching

const CACHE_CONTROL_HEADER =
  'public, s-maxage=900, stale-while-revalidate=1800';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get('slug');
    const approach = searchParams.get('approach');

    if (!slug) {
      return NextResponse.json(
        { error: 'Invalid or missing port slug' },
        { status: 400 }
      );
    }

    if (!CANONICAL_PORT_SLUGS.includes(slug as CanonicalPortSlug)) {
      return NextResponse.json(
        { error: `Invalid port slug '${slug}'. Must be one of canonical ports.` },
        { status: 400 }
      );
    }

    const target = getPortWeatherTarget(slug, approach);
    if (!target) {
      return NextResponse.json(
        {
          error: `Invalid approach '${approach}' for port '${slug}'.`,
        },
        { status: 400 }
      );
    }

    // Parallel fetch with 5-second timeout and 15-minute caching
    const marineUrl = buildOpenMeteoMarineUrl(target.lat, target.lon);
    const forecastUrl = buildOpenMeteoForecastUrl(target.lat, target.lon);

    let marineJson: Record<string, unknown> | null = null;
    let forecastJson: Record<string, unknown> | null = null;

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
