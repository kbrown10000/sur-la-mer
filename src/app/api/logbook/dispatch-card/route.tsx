import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { ImageResponse } from 'next/og';
import { CURRENT_VESSEL_TELEMETRY } from '@/data/expedition-calendar';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import {
  FLAGSHIP_VOYAGE_ID,
  FLAGSHIP_VOYAGE_SCENARIO,
} from '@/data/network/flagship-adapter';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { resolveKnownVoyageById } from '@/data/network/voyage-presets';
import {
  buildPassageDispatchCardData,
  DISPATCH_CARD_HEIGHT,
  DISPATCH_CARD_WEATHER_RATINGS,
  DISPATCH_CARD_WIDTH,
  renderPassageDispatchCardSvg,
  resolveSafeDispatchPhotoPath,
  type DispatchCardWeatherRating,
  type PassageDispatchCardData,
} from '@/lib/dispatch-card';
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
  isForbiddenTrackerProtoKey,
} from '@/lib/tracker-store';
import type { VoyageDispatch } from '@/types/logbook';
import type { LiveTrackerSnapshot } from '@/types/tracker';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};
const PUBLIC_CARD_CACHE =
  'public, s-maxage=300, stale-while-revalidate=600';
const ALLOWED_QUERY_KEYS = new Set([
  'voyageId',
  'dispatchId',
  'format',
  'weatherRating',
]);
const DISPATCH_ID_REGEX = /^[a-zA-Z0-9._:-]{1,120}$/;
const WEATHER_RATING_SET = new Set<string>(DISPATCH_CARD_WEATHER_RATINGS);

interface DispatchCardFontSet {
  bebas: Buffer;
  publicRegular: Buffer;
  publicBold: Buffer;
  monoBold: Buffer;
}

let cachedFonts: DispatchCardFontSet | null = null;
const cachedPhotoDataUris = new Map<string, string>();

function loadBundledFonts(): DispatchCardFontSet {
  if (cachedFonts) return cachedFonts;
  const fontsDir = path.join(process.cwd(), 'src', 'assets', 'fonts');
  cachedFonts = {
    bebas: fsSync.readFileSync(path.join(fontsDir, 'BebasNeue-Regular.ttf')),
    publicRegular: fsSync.readFileSync(
      path.join(fontsDir, 'PublicSans-Regular.ttf')
    ),
    publicBold: fsSync.readFileSync(path.join(fontsDir, 'PublicSans-Bold.ttf')),
    monoBold: fsSync.readFileSync(
      path.join(fontsDir, 'JetBrainsMono-Bold.ttf')
    ),
  };
  return cachedFonts;
}

function getSatoriFonts() {
  const fonts = loadBundledFonts();
  return [
    {
      name: 'Bebas Neue',
      data: fonts.bebas,
      weight: 400 as const,
      style: 'normal' as const,
    },
    {
      name: 'Public Sans',
      data: fonts.publicRegular,
      weight: 400 as const,
      style: 'normal' as const,
    },
    {
      name: 'Public Sans',
      data: fonts.publicBold,
      weight: 700 as const,
      style: 'normal' as const,
    },
    {
      name: 'JetBrains Mono',
      data: fonts.monoBold,
      weight: 700 as const,
      style: 'normal' as const,
    },
  ];
}

async function loadValidatedLocalPhotoDataUri(
  rawPath: string | null | undefined
): Promise<string | null> {
  const safePath = resolveSafeDispatchPhotoPath(rawPath);
  if (!safePath) return null;

  if (cachedPhotoDataUris.has(safePath)) {
    return cachedPhotoDataUris.get(safePath) ?? null;
  }

  try {
    const publicDir = path.resolve(process.cwd(), 'public');
    const resolvedPath = path.resolve(publicDir, safePath.replace(/^\/+/, ''));
    if (!resolvedPath.startsWith(publicDir + path.sep)) {
      return null;
    }

    const fileBuf = await fs.readFile(resolvedPath);
    const ext = path.extname(resolvedPath).toLowerCase();
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
    const dataUri = `data:${mime};base64,${fileBuf.toString('base64')}`;
    if (cachedPhotoDataUris.size < 40) {
      cachedPhotoDataUris.set(safePath, dataUri);
    }
    return dataUri;
  } catch {
    return null;
  }
}

async function loadPublicDispatchesForCard(
  supabase: ReturnType<typeof getSupabaseServerClient>
): Promise<VoyageDispatch[]> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('voyage_dispatches')
        .select(
          'id, log_number, title, author, role, category, published_at, location_label, formatted_coords, cumulative_nm, wind_telemetry, sea_state, barometer_hpa, source, summary, body, image_url, image_alt, port_slug, lat, lon, voyage_id, corridor_id'
        )
        .order('published_at', { ascending: false })
        .limit(60);

      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row) => {
          const parsedCoords = parseFormattedCoords(row.formatted_coords || '');
          const lat =
            typeof row.lat === 'number' && Number.isFinite(row.lat)
              ? row.lat
              : parsedCoords?.lat;
          const lon =
            typeof row.lon === 'number' && Number.isFinite(row.lon)
              ? row.lon
              : parsedCoords?.lon;
          return {
            id: String(row.id),
            logNumber: String(row.log_number || 'LOG'),
            title: String(row.title || ''),
            author: String(row.author || 'Skipper'),
            role: String(row.role || 'S/V Sur La Mer'),
            category: row.category || 'passage-log',
            publishedAt: String(row.published_at || new Date().toISOString()),
            locationLabel: String(row.location_label || ''),
            formattedCoords: String(row.formatted_coords || ''),
            cumulativeNM: Number(row.cumulative_nm) || 0,
            windTelemetry: String(row.wind_telemetry || ''),
            seaState: String(row.sea_state || ''),
            barometerHpa: Number(row.barometer_hpa) || 1016,
            source: row.source || 'Captain Desk',
            summary: String(row.summary || ''),
            body: String(row.body || ''),
            imageUrl: row.image_url || undefined,
            imageAlt: row.image_alt || undefined,
            portSlug: row.port_slug || undefined,
            lat,
            lon,
            voyageId:
              typeof row.voyage_id === 'string' && row.voyage_id.trim().length > 0
                ? row.voyage_id
                : FLAGSHIP_VOYAGE_ID,
            corridorId: row.corridor_id || undefined,
          };
        });
      }
    } catch {
      // Fall back cleanly to offline seed store
    }
  }

  return getFallbackLogbookDispatches();
}

function getWeatherPillColors(rating: DispatchCardWeatherRating): {
  bg: string;
  border: string;
  text: string;
} {
  switch (rating) {
    case 'GO':
      return { bg: '#1B7A5E', border: '#145F49', text: '#FAFBF4' };
    case 'CAUTION':
      return { bg: '#8C6B2C', border: '#C39F58', text: '#FAFBF4' };
    case 'NO_GO':
      return { bg: '#D84F29', border: '#BD3F1D', text: '#FAFBF4' };
    case 'CLIMATOLOGY':
    default:
      return { bg: '#1B576E', border: '#367684', text: '#FAFBF4' };
  }
}

function renderSatoriDispatchCard(
  cardData: PassageDispatchCardData,
  photoDataUri: string | null
): ImageResponse {
  const weatherStyle = getWeatherPillColors(cardData.weather.rating);
  const sogLabel =
    cardData.position.sogKts !== null
      ? `${cardData.position.sogKts.toFixed(1)} kts`
      : 'Standing By';
  const cogLabel =
    cardData.position.cogDeg !== null
      ? `${String(cardData.position.cogDeg).padStart(3, '0')}°`
      : '---';
  const distLabel =
    cardData.nextPort.distanceRemainingNM !== null
      ? `${cardData.nextPort.distanceRemainingNM.toLocaleString('en-US')} NM`
      : `${cardData.miniTrack.totalRouteNM.toLocaleString('en-US')} NM`;

  const trackW = cardData.miniTrack.width;
  const trackH = cardData.miniTrack.height;

  return new ImageResponse(
    (
      <div
        style={{
          width: `${DISPATCH_CARD_WIDTH}px`,
          height: `${DISPATCH_CARD_HEIGHT}px`,
          display: 'flex',
          flexDirection: 'column',
          background: '#F2F4E7',
          fontFamily: 'Public Sans',
          color: '#09384E',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Engraved Brass Top Ruler */}
        <div
          style={{
            width: '100%',
            height: '8px',
            display: 'flex',
            background: '#C39F58',
          }}
        />
        <div
          style={{
            width: '100%',
            height: '2px',
            display: 'flex',
            background: '#8C6B2C',
          }}
        />

        {/* Pelagic Navy Header Band */}
        <div
          style={{
            width: '100%',
            height: '92px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 40px',
            background: '#09384E',
            borderBottom: '2px solid #C39F58',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <svg width="52" height="52" viewBox="0 0 54 54" fill="none">
              <rect
                x="1"
                y="1"
                width="52"
                height="52"
                rx="12"
                fill="#05202E"
                stroke="#C39F58"
                strokeWidth="1.8"
              />
              <circle cx="27" cy="27" r="18" stroke="#1B576E" strokeWidth="1.2" />
              <polygon points="27,7 30,15 24,15" fill="#D84F29" />
              <polygon points="27,47 30,39 24,39" fill="#C39F58" />
              <polygon points="47,27 39,30 39,24" fill="#C39F58" />
              <polygon points="7,27 15,30 15,24" fill="#C39F58" />
              <circle
                cx="27"
                cy="27"
                r="7.5"
                fill="#D84F29"
                stroke="#FAFBF4"
                strokeWidth="2"
              />
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  color: '#C39F58',
                }}
              >
                {cardData.vesselName.toUpperCase()}
              </div>
              <div
                style={{
                  fontFamily: 'Bebas Neue',
                  fontSize: '34px',
                  letterSpacing: '0.05em',
                  color: '#FAFBF4',
                  lineHeight: 1.05,
                  marginTop: '2px',
                }}
              >
                {cardData.voyageShortTitle.toUpperCase()}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: weatherStyle.bg,
              border: `1.5px solid ${weatherStyle.border}`,
              borderRadius: '12px',
              padding: '10px 18px',
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '9999px',
                background: '#FAFBF4',
                display: 'flex',
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  color: '#FAFBF4',
                  opacity: 0.9,
                }}
              >
                WEATHER WINDOW
              </span>
              <span
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '14px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  color: weatherStyle.text,
                }}
              >
                {cardData.weather.label}
              </span>
            </div>
          </div>
        </div>

        {/* Center Daylight Paper Split Workspace */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            gap: '18px',
            padding: '22px 40px',
          }}
        >
          {/* Left Paper Dispatch Card */}
          <div
            style={{
              width: '646px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: '#FAFBF4',
              border: '1.2px solid #D4D7C5',
              borderRadius: '16px',
              padding: '20px 24px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderBottom: '1px solid #D4D7C5',
                  paddingBottom: '10px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.16em',
                    color: '#8C6B2C',
                  }}
                >
                  {`PASSAGE DISPATCH  //  ${cardData.dispatch.logNumber.toUpperCase()}`}
                </span>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#53717F',
                  }}
                >
                  {cardData.dispatch.formattedDate.toUpperCase()}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: '16px',
                  marginTop: '14px',
                  alignItems: 'flex-start',
                }}
              >
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    style={{
                      fontFamily: 'JetBrains Mono',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.12em',
                      color: '#1B576E',
                    }}
                  >
                    {`${cardData.position.vesselStatusLabel} • ${cardData.position.locationLabel.toUpperCase()}`}
                  </div>
                  <div
                    style={{
                      fontFamily: 'Bebas Neue',
                      fontSize: '34px',
                      lineHeight: 1.02,
                      letterSpacing: '0.03em',
                      color: '#09384E',
                      marginTop: '8px',
                    }}
                  >
                    {cardData.dispatch.headline.toUpperCase()}
                  </div>
                  <div
                    style={{
                      fontFamily: 'Public Sans',
                      fontSize: '15px',
                      lineHeight: 1.45,
                      color: '#2D4E5E',
                      marginTop: '10px',
                    }}
                  >
                    {cardData.dispatch.excerpt}
                  </div>
                </div>

                {photoDataUri && (
                  <div
                    style={{
                      width: '148px',
                      height: '148px',
                      borderRadius: '12px',
                      overflow: 'hidden',
                      border: '1px solid #D4D7C5',
                      display: 'flex',
                      flexShrink: 0,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoDataUri}
                      alt=""
                      width={148}
                      height={148}
                      style={{
                        width: '148px',
                        height: '148px',
                        objectFit: 'cover',
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Dispatch Conditions Strip */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                background: '#F2F4E7',
                border: '1px solid #D4D7C5',
                borderRadius: '12px',
                padding: '12px 16px',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#53717F',
                  }}
                >
                  WIND &amp; SEA
                </span>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#09384E',
                    marginTop: '4px',
                  }}
                >
                  {cardData.dispatch.windTelemetry}
                </span>
                <span
                  style={{
                    fontSize: '12px',
                    color: '#2D4E5E',
                    marginTop: '2px',
                  }}
                >
                  {cardData.dispatch.seaState}
                </span>
              </div>

              <div
                style={{
                  width: '1px',
                  background: '#D4D7C5',
                  display: 'flex',
                }}
              />

              <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#53717F',
                  }}
                >
                  WEATHER BRIEF
                </span>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#09384E',
                    marginTop: '4px',
                  }}
                >
                  {`${cardData.weather.rating} • ${cardData.dispatch.barometerHpa ?? 1016} hPa`}
                </span>
                <span
                  style={{
                    fontSize: '12px',
                    color: '#2D4E5E',
                    marginTop: '2px',
                  }}
                >
                  {cardData.weather.detail}
                </span>
              </div>

              <div
                style={{
                  width: '1px',
                  background: '#D4D7C5',
                  display: 'flex',
                }}
              />

              <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#53717F',
                  }}
                >
                  REPORTED BY
                </span>
                <span
                  style={{
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#09384E',
                    marginTop: '4px',
                  }}
                >
                  {cardData.dispatch.author}
                </span>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#8C6B2C',
                    marginTop: '2px',
                  }}
                >
                  {cardData.position.sourceLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Right Mini Hydrographic Track & Next Port ETA Card */}
          <div
            style={{
              width: '456px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: '#FAFBF4',
              border: '1.2px solid #D4D7C5',
              borderRadius: '16px',
              padding: '12px',
            }}
          >
            {/* Vector Track Well */}
            <div
              style={{
                width: `${trackW - 8}px`,
                height: `${trackH}px`,
                borderRadius: '12px',
                background: '#E3F0F0',
                border: '1.2px solid #CBE3E6',
                display: 'flex',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <svg
                width={trackW - 8}
                height={trackH}
                viewBox={`0 0 ${trackW} ${trackH}`}
                fill="none"
              >
                <line
                  x1="0"
                  y1="56"
                  x2={trackW}
                  y2="56"
                  stroke="#A5CED4"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <line
                  x1="0"
                  y1="113"
                  x2={trackW}
                  y2="113"
                  stroke="#A5CED4"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <line
                  x1="0"
                  y1="170"
                  x2={trackW}
                  y2="170"
                  stroke="#A5CED4"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <line
                  x1="110"
                  y1="0"
                  x2="110"
                  y2={trackH}
                  stroke="#A5CED4"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <line
                  x1="220"
                  y1="0"
                  x2="220"
                  y2={trackH}
                  stroke="#A5CED4"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <line
                  x1="330"
                  y1="0"
                  x2="330"
                  y2={trackH}
                  stroke="#A5CED4"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />

                {cardData.miniTrack.plannedPolylines.map((pts, idx) => (
                  <polyline
                    key={`planned-${idx}`}
                    points={pts.map(([x, y]) => `${x},${y}`).join(' ')}
                    fill="none"
                    stroke="#1B576E"
                    strokeWidth="2.6"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}

                {cardData.miniTrack.actualPolylines.map((pts, idx) => (
                  <polyline
                    key={`actual-${idx}`}
                    points={pts.map(([x, y]) => `${x},${y}`).join(' ')}
                    fill="none"
                    stroke="#D84F29"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}

                {cardData.miniTrack.originPoint && (
                  <circle
                    cx={cardData.miniTrack.originPoint[0]}
                    cy={cardData.miniTrack.originPoint[1]}
                    r="4.5"
                    fill="#FAFBF4"
                    stroke="#09384E"
                    strokeWidth="2"
                  />
                )}
                {cardData.miniTrack.destinationPoint && (
                  <circle
                    cx={cardData.miniTrack.destinationPoint[0]}
                    cy={cardData.miniTrack.destinationPoint[1]}
                    r="5"
                    fill="#C39F58"
                    stroke="#09384E"
                    strokeWidth="2"
                  />
                )}
                {cardData.miniTrack.nextPortPoint && (
                  <circle
                    cx={cardData.miniTrack.nextPortPoint[0]}
                    cy={cardData.miniTrack.nextPortPoint[1]}
                    r="6"
                    fill="none"
                    stroke="#1B7A5E"
                    strokeWidth="2.2"
                  />
                )}
                {cardData.miniTrack.currentPoint && (
                  <circle
                    cx={cardData.miniTrack.currentPoint[0]}
                    cy={cardData.miniTrack.currentPoint[1]}
                    r="12"
                    fill="#D84F29"
                    fillOpacity="0.24"
                  />
                )}
                {cardData.miniTrack.currentPoint && (
                  <circle
                    cx={cardData.miniTrack.currentPoint[0]}
                    cy={cardData.miniTrack.currentPoint[1]}
                    r="6.5"
                    fill="#D84F29"
                    stroke="#FAFBF4"
                    strokeWidth="2.4"
                  />
                )}
              </svg>

              <div
                style={{
                  position: 'absolute',
                  top: '8px',
                  left: '12px',
                  right: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: 'JetBrains Mono',
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                }}
              >
                <span style={{ color: '#1B576E' }}>HYDROGRAPHIC ROUTE TRACK</span>
                <span style={{ color: '#53717F' }}>
                  {`${cardData.miniTrack.totalRouteNM.toLocaleString('en-US')} NM`}
                </span>
              </div>

              <div
                style={{
                  position: 'absolute',
                  bottom: '8px',
                  left: '12px',
                  right: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: 'JetBrains Mono',
                  fontSize: '10px',
                  fontWeight: 700,
                }}
              >
                <span style={{ color: '#09384E' }}>
                  {cardData.miniTrack.originLabel.toUpperCase()}
                </span>
                <span style={{ color: '#8C6B2C' }}>
                  {cardData.miniTrack.destinationLabel.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Next Port & ETA Inset */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                background: '#F2F4E7',
                border: '1px solid #D4D7C5',
                borderRadius: '12px',
                padding: '12px 16px',
              }}
            >
              <span
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  color: '#8C6B2C',
                }}
              >
                NEXT PORT &amp; PASSAGE ETA
              </span>
              <span
                style={{
                  fontSize: '18px',
                  fontWeight: 700,
                  color: '#09384E',
                  marginTop: '4px',
                }}
              >
                {cardData.nextPort.name}
              </span>
              <span
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#1B576E',
                  marginTop: '4px',
                }}
              >
                {`${distLabel} REMAINING • ETA ${cardData.nextPort.etaLabel.toUpperCase()}`}
              </span>
            </div>
          </div>
        </div>

        {/* Pelagic Navy Bottom Telemetry Strip */}
        <div
          style={{
            width: '100%',
            height: '112px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 44px',
            background: '#09384E',
            borderTop: '2px solid #C39F58',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', width: '330px' }}>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.16em',
                color: '#C39F58',
              }}
            >
              LIVE POSITION
            </span>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '18px',
                fontWeight: 700,
                color: '#FAFBF4',
                marginTop: '6px',
              }}
            >
              {cardData.position.formattedCoords}
            </span>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '11px',
                color: '#A5CED4',
                marginTop: '4px',
              }}
            >
              {cardData.position.locationLabel}
            </span>
          </div>

          <div style={{ width: '1px', height: '64px', background: '#1B576E', display: 'flex' }} />

          <div style={{ display: 'flex', flexDirection: 'column', width: '310px' }}>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.16em',
                color: '#C39F58',
              }}
            >
              SOG / COG
            </span>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '18px',
                fontWeight: 700,
                color: '#FAFBF4',
                marginTop: '6px',
              }}
            >
              {`${sogLabel} • ${cogLabel}`}
            </span>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '11px',
                color: '#A5CED4',
                marginTop: '4px',
              }}
            >
              {cardData.position.isLiveFix
                ? 'LIVE SATELLITE / GPS FIX'
                : 'PRE-DEPARTURE BASELINE'}
            </span>
          </div>

          <div style={{ width: '1px', height: '64px', background: '#1B576E', display: 'flex' }} />

          <div style={{ display: 'flex', flexDirection: 'column', width: '320px' }}>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.16em',
                color: '#C39F58',
              }}
            >
              FAMILY &amp; CREW TRACKER
            </span>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '17px',
                fontWeight: 700,
                color: '#FAFBF4',
                marginTop: '6px',
              }}
            >
              MOVE THE BLUE DOT
            </span>
            <span
              style={{
                fontFamily: 'JetBrains Mono',
                fontSize: '11px',
                color: '#A5CED4',
                marginTop: '4px',
              }}
            >
              sur-la-mer-teal.vercel.app/logbook
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: DISPATCH_CARD_WIDTH,
      height: DISPATCH_CARD_HEIGHT,
      fonts: getSatoriFonts(),
      headers: {
        'Cache-Control': PUBLIC_CARD_CACHE,
        'X-Content-Type-Options': 'nosniff',
      },
    }
  );
}

/**
 * Generates shareable 1200x630 Passage Dispatch Cards as PNG (Satori / next/og) or Vector SVG.
 * Strictly public vessel/logbook telemetry only (zero private crew/feed data).
 */
export async function GET(req: NextRequest): Promise<Response> {
  try {
    const { searchParams } = req.nextUrl;

    // 1. Prototype-pollution & allowlisted query param check
    for (const [key, value] of searchParams.entries()) {
      if (
        isForbiddenTrackerProtoKey(key) ||
        isForbiddenTrackerProtoKey(value) ||
        !ALLOWED_QUERY_KEYS.has(key)
      ) {
        return NextResponse.json(
          { success: false, message: 'Invalid or disallowed query parameter.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    const rawVoyageId = searchParams.get('voyageId');
    const parsedVoyageId = parseVoyageIdParam(rawVoyageId);
    if (
      parsedVoyageId === 'invalid' ||
      (rawVoyageId && !resolveKnownVoyageById(parsedVoyageId))
    ) {
      return NextResponse.json(
        { success: false, message: 'Invalid or unknown voyageId parameter.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    const voyageId = parsedVoyageId;

    const rawDispatchId = searchParams.get('dispatchId');
    let dispatchId: string | null = null;
    if (rawDispatchId !== null && rawDispatchId.trim() !== '') {
      const trimmed = rawDispatchId.trim();
      if (
        isForbiddenTrackerProtoKey(trimmed) ||
        !DISPATCH_ID_REGEX.test(trimmed)
      ) {
        return NextResponse.json(
          { success: false, message: 'Invalid dispatchId parameter.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      dispatchId = trimmed;
    }

    const rawFormat = (searchParams.get('format') ?? 'png').trim().toLowerCase();
    if (rawFormat !== 'png' && rawFormat !== 'svg') {
      return NextResponse.json(
        { success: false, message: 'Invalid format; expected png or svg.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const rawWeatherRating = (
      searchParams.get('weatherRating') ?? 'CLIMATOLOGY'
    )
      .trim()
      .toUpperCase();
    if (!WEATHER_RATING_SET.has(rawWeatherRating)) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Invalid weatherRating; expected GO, CAUTION, NO_GO, or CLIMATOLOGY.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    const weatherRating = rawWeatherRating as DispatchCardWeatherRating;

    // 2. Load public live tracker snapshot & logbook dispatches
    const supabase = getSupabaseServerClient();
    const [{ positions, fallback }, dispatches] = await Promise.all([
      getLiveTrackerPositions(voyageId, supabase, 250),
      loadPublicDispatchesForCard(supabase),
    ]);

    const scenario =
      resolveKnownVoyageById(voyageId) ?? FLAGSHIP_VOYAGE_SCENARIO;
    const latestPosition =
      positions.length > 0 ? positions[positions.length - 1] : null;
    const nowMs = Date.now();
    const freshnessInfo = classifyTrackerFreshness(
      latestPosition?.recordedAt,
      latestPosition?.vesselStatus,
      nowMs
    );
    const projection = latestPosition
      ? projectPositionOntoScenario(
          latestPosition,
          scenario,
          CORRIDOR_EDGE_MAP,
          NAV_NODE_MAP,
          { nowMs }
        )
      : null;

    const baselineCoords = parseFormattedCoords(
      CURRENT_VESSEL_TELEMETRY.formattedCoords
    ) ?? { lat: 34.4067, lon: -119.6883 };

    const snapshot: LiveTrackerSnapshot = {
      success: true,
      voyageId,
      fallback,
      hasUnderwayFixes: positions.some(
        (fix) => fix.vesselStatus !== 'pre-departure'
      ),
      freshness: freshnessInfo.status,
      freshnessLabel: freshnessInfo.label,
      ageMinutes: freshnessInfo.ageMinutes,
      latestPosition,
      formattedCoords: latestPosition
        ? formatDDM(latestPosition.lat, latestPosition.lon)
        : CURRENT_VESSEL_TELEMETRY.formattedCoords,
      locationLabel:
        latestPosition?.locationLabel || CURRENT_VESSEL_TELEMETRY.harborLabel,
      track: positions,
      projection,
      dispatches: [],
      feeds: [],
      baselineTelemetry: {
        statusLabel: CURRENT_VESSEL_TELEMETRY.statusLabel,
        harborLabel: CURRENT_VESSEL_TELEMETRY.harborLabel,
        formattedCoords: CURRENT_VESSEL_TELEMETRY.formattedCoords,
        lat: baselineCoords.lat,
        lon: baselineCoords.lon,
        cumulativeNM: CURRENT_VESSEL_TELEMETRY.cumulativeNM,
        totalVoyageNM: CURRENT_VESSEL_TELEMETRY.totalVoyageNM,
        commsStack: CURRENT_VESSEL_TELEMETRY.commsStack,
        nextMilestone: CURRENT_VESSEL_TELEMETRY.nextMilestone,
      },
    };

    const selectedDispatch = dispatchId
      ? dispatches.find((d) => d.id === dispatchId) ?? null
      : null;

    const cardData = buildPassageDispatchCardData({
      voyageId,
      scenario,
      snapshot,
      selectedDispatch,
      dispatches,
      weatherRating,
      nowIso: new Date(nowMs).toISOString(),
    });

    if (rawFormat === 'svg') {
      const svg = renderPassageDispatchCardSvg(cardData);
      return new NextResponse(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy':
            "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          'Cache-Control': PUBLIC_CARD_CACHE,
        },
      });
    }

    const photoDataUri = await loadValidatedLocalPhotoDataUri(
      cardData.dispatch.photoPath
    );
    return renderSatoriDispatchCard(cardData, photoDataUri);
  } catch (err) {
    console.error('Error generating passage dispatch card:', err);
    return NextResponse.json(
      { success: false, message: 'Failed to generate passage dispatch card.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
