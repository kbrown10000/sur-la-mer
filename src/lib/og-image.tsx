import fs from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import type { CanonicalPort } from '@/types/ports';

export const OG_SIZE = {
  width: 1200,
  height: 630,
} as const;

export const OG_CONTENT_TYPE = 'image/png';

interface OgFontSet {
  bebas: Buffer;
  publicRegular: Buffer;
  publicBold: Buffer;
  monoBold: Buffer;
}

let cachedFonts: OgFontSet | null = null;
const cachedImages = new Map<string, string>();

function loadOgFonts(): OgFontSet {
  if (cachedFonts) return cachedFonts;
  const fontsDir = path.join(process.cwd(), 'src', 'assets', 'fonts');
  cachedFonts = {
    bebas: fs.readFileSync(path.join(fontsDir, 'BebasNeue-Regular.ttf')),
    publicRegular: fs.readFileSync(path.join(fontsDir, 'PublicSans-Regular.ttf')),
    publicBold: fs.readFileSync(path.join(fontsDir, 'PublicSans-Bold.ttf')),
    monoBold: fs.readFileSync(path.join(fontsDir, 'JetBrainsMono-Bold.ttf')),
  };
  return cachedFonts;
}

function getOgFontConfig() {
  const fonts = loadOgFonts();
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

function loadPublicImageDataUri(publicRelativePath: string): string | null {
  if (cachedImages.has(publicRelativePath)) {
    return cachedImages.get(publicRelativePath) ?? null;
  }

  try {
    const cleanRel = publicRelativePath.replace(/^\/+/, '');
    const fullPath = path.join(process.cwd(), 'public', cleanRel);
    if (!fs.existsSync(fullPath)) return null;
    const ext = path.extname(fullPath).toLowerCase();
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
    const b64 = fs.readFileSync(fullPath).toString('base64');
    const dataUri = `data:${mime};base64,${b64}`;
    cachedImages.set(publicRelativePath, dataUri);
    return dataUri;
  } catch {
    return null;
  }
}

/**
 * Compact Blue Dot Compass emblem rendered cleanly as inline SVG for OG headers.
 */
function BlueDotCompassEmblem({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      style={{ flexShrink: 0 }}
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        fill="#072738"
        stroke="#C39F58"
        strokeWidth="2.5"
      />
      <circle cx="32" cy="32" r="22" stroke="#1B576E" strokeWidth="1.4" />
      <polygon points="32,6 35,14 29,14" fill="#D84F29" />
      <polygon points="32,58 35,50 29,50" fill="#C39F58" />
      <polygon points="58,32 50,35 50,29" fill="#C39F58" />
      <polygon points="6,32 14,35 14,29" fill="#C39F58" />
      <path
        d="M 14 41 C 22 46, 28 38, 32 32 C 36 26, 42 20, 50 23"
        stroke="#EBD08D"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="14" cy="41" r="2.6" fill="#FAFBF4" />
      <circle cx="50" cy="23" r="3.2" fill="#D84F29" stroke="#FAFBF4" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="15" fill="#38BDF8" fillOpacity="0.22" />
      <circle cx="32" cy="32" r="10.5" fill="#3B82F6" stroke="#FAFBF4" strokeWidth="2.8" />
    </svg>
  );
}

/**
 * Signature 9,350 NM Santa Barbara -> Panama -> Azores -> Amalfi arc overlay.
 */
function VoyageArcOverlaySVG() {
  return (
    <svg width="356" height="92" viewBox="0 0 356 92" fill="none">
      {/* Subtle ocean latitude arcs */}
      <path
        d="M 10 72 Q 178 46 346 72"
        stroke="#226B87"
        strokeWidth="1"
        strokeDasharray="3 5"
        opacity="0.7"
      />
      <path
        d="M 24 38 Q 178 16 332 38"
        stroke="#226B87"
        strokeWidth="1"
        strokeDasharray="3 5"
        opacity="0.7"
      />

      {/* Golden trans-oceanic track */}
      <path
        d="M 24 56 C 72 80, 122 82, 162 60 C 204 37, 256 20, 330 28"
        stroke="#EBD08D"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Waypoint pips along the 12 milestones */}
      <circle cx="24" cy="56" r="4.5" fill="#FAFBF4" stroke="#062535" strokeWidth="2" />
      <circle cx="72" cy="70" r="3" fill="#C39F58" />
      <circle cx="122" cy="72" r="3" fill="#C39F58" />
      <circle cx="238" cy="30" r="3" fill="#C39F58" />
      <circle cx="288" cy="24" r="3" fill="#C39F58" />

      {/* Moving Blue Dot underway in mid-voyage */}
      <circle cx="176" cy="52" r="16" fill="#38BDF8" fillOpacity="0.24" />
      <circle cx="176" cy="52" r="9.5" fill="#3B82F6" stroke="#FAFBF4" strokeWidth="3" />

      {/* Destination Beacon: Amalfi Coast, Italy */}
      <circle cx="330" cy="28" r="6.5" fill="#D84F29" stroke="#FAFBF4" strokeWidth="2.4" />
    </svg>
  );
}

/**
 * Engraved Brass Latitude Tick-Ruler along the top edge of every OG poster.
 */
function BrassLatitudeTopBar({ gradient }: { gradient?: string }) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '10px',
        display: 'flex',
        background:
          gradient ??
          'linear-gradient(90deg, #8C6B2C 0%, #DFBE76 28%, #C39F58 56%, #E8CA82 82%, #D84F29 100%)',
      }}
    />
  );
}

/**
 * Flagship OG & Twitter Share Card (1200x630) for S/V Sur La Mer — Move the Blue Dot.
 */
export function renderFlagshipOgImage(): ImageResponse {
  const spinnakerPhoto = loadPublicImageDataUri('/images/vessel/spinnaker-sleigh-ride.jpg');

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #051D2B 0%, #09384E 58%, #0E4964 100%)',
          fontFamily: 'Public Sans',
          color: '#FAFBF4',
        }}
      >
        <BrassLatitudeTopBar />

        {/* Right Half: Real S/V Sur La Mer Spinnaker Photography */}
        {spinnakerPhoto && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              right: 0,
              width: '560px',
              height: '620px',
              display: 'flex',
              overflow: 'hidden',
            }}
          >
            <img
              src={spinnakerPhoto}
              alt=""
              width={560}
              height={620}
              style={{
                width: '560px',
                height: '620px',
                objectFit: 'cover',
                objectPosition: '56% 42%',
              }}
            />
            {/* Seamless Feathered Pelagic Blend (explicit dimensions for Satori) */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '560px',
                height: '620px',
                display: 'flex',
                backgroundImage:
                  'linear-gradient(90deg, #083348 0%, rgba(8,51,72,0.92) 14%, rgba(8,51,72,0.45) 34%, rgba(8,51,72,0.06) 62%, rgba(5,29,43,0.16) 100%)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '560px',
                height: '620px',
                display: 'flex',
                backgroundImage:
                  'linear-gradient(180deg, rgba(5,29,43,0.26) 0%, rgba(5,29,43,0) 42%, rgba(5,29,43,0.78) 100%)',
              }}
            />
          </div>
        )}

        {/* Subtle Hydrographic Chart Gridlines on Left Canvas */}
        <svg
          width="740"
          height="620"
          viewBox="0 0 740 620"
          fill="none"
          style={{ position: 'absolute', top: 10, left: 0, opacity: 0.24 }}
        >
          <line x1="0" y1="120" x2="740" y2="120" stroke="#367684" strokeWidth="1" />
          <line x1="0" y1="240" x2="740" y2="240" stroke="#367684" strokeWidth="1" />
          <line x1="0" y1="360" x2="740" y2="360" stroke="#367684" strokeWidth="1" />
          <line x1="0" y1="480" x2="740" y2="480" stroke="#367684" strokeWidth="1" />
          <line x1="160" y1="0" x2="160" y2="620" stroke="#367684" strokeWidth="1" />
          <line x1="340" y1="0" x2="340" y2="620" stroke="#367684" strokeWidth="1" />
          <line x1="520" y1="0" x2="520" y2="620" stroke="#367684" strokeWidth="1" />
        </svg>

        {/* Inner Engraved Brass Frame */}
        <div
          style={{
            position: 'absolute',
            top: '28px',
            left: '28px',
            right: '28px',
            bottom: '28px',
            border: '1.5px solid rgba(195, 159, 88, 0.38)',
            borderRadius: '18px',
            display: 'flex',
          }}
        />

        {/* MAIN CONTENT GRID */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            padding: '54px 58px 50px 58px',
          }}
        >
          {/* LEFT COLUMN: Editorial Headline & Telemetry */}
          <div
            style={{
              width: '660px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Brand Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <BlueDotCompassEmblem size={52} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '15px',
                    fontWeight: 700,
                    letterSpacing: '0.16em',
                    color: '#DFBE76',
                    textTransform: 'uppercase',
                  }}
                >
                  S/V SUR LA MER  •  JEANNEAU 49
                </div>
                <div
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '12px',
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    color: '#A5CED4',
                    marginTop: '4px',
                    textTransform: 'uppercase',
                  }}
                >
                  OCT 2027 – AUG 2028  •  SANTA BARBARA TO AMALFI COAST
                </div>
              </div>
            </div>

            {/* Hero Display Title */}
            <div style={{ display: 'flex', flexDirection: 'column', marginTop: '8px' }}>
              <div
                style={{
                  fontFamily: 'Bebas Neue',
                  fontSize: '78px',
                  lineHeight: 0.9,
                  letterSpacing: '0.03em',
                  color: '#FAFBF4',
                }}
              >
                MOVE THE
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
                <div
                  style={{
                    fontFamily: 'Bebas Neue',
                    fontSize: '104px',
                    lineHeight: 0.88,
                    letterSpacing: '0.03em',
                    color: '#60A5FA',
                  }}
                >
                  BLUE DOT
                </div>
                {/* Glowing Live Blue Dot Badge */}
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '9999px',
                    background: 'rgba(56, 189, 248, 0.22)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: '-6px',
                  }}
                >
                  <div
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '9999px',
                      background: '#3B82F6',
                      border: '4px solid #FAFBF4',
                      display: 'flex',
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  fontFamily: 'Bebas Neue',
                  fontSize: '44px',
                  lineHeight: 1.0,
                  letterSpacing: '0.06em',
                  color: '#DFBE76',
                  marginTop: '4px',
                }}
              >
                AROUND THE BLUE DOT
              </div>

              <div
                style={{
                  fontFamily: 'Public Sans',
                  fontSize: '19px',
                  lineHeight: 1.44,
                  color: '#D5E9EC',
                  marginTop: '14px',
                  maxWidth: '540px',
                }}
              >
                Two oceans, 12 iconic milestones, and 36+ anchorages. Sail an offshore passage
                or fly in for harbor days and sundowners aboard Sur La Mer.
              </div>
            </div>

            {/* Bottom Telemetry Bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {[
                { label: 'DISTANCE', value: '9,350 NM', accent: '#FAFBF4' },
                { label: 'ROUTE', value: '12 MILESTONES', accent: '#DFBE76' },
                { label: 'HAVENS', value: '36+ ANCHORAGES', accent: '#7BE4C4' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    background: 'rgba(6, 37, 53, 0.88)',
                    border: '1px solid rgba(195, 159, 88, 0.35)',
                    borderRadius: '10px',
                    padding: '10px 16px',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'JetBrains Mono',
                      fontSize: '10px',
                      letterSpacing: '0.14em',
                      color: '#8FB3BF',
                    }}
                  >
                    {stat.label}
                  </span>
                  <span
                    style={{
                      fontFamily: 'Bebas Neue',
                      fontSize: '24px',
                      letterSpacing: '0.05em',
                      color: stat.accent,
                      marginTop: '2px',
                    }}
                  >
                    {stat.value}
                  </span>
                </div>
              ))}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#D84F29',
                  borderRadius: '9999px',
                  padding: '14px 22px',
                  marginLeft: '4px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '13px',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#FAFBF4',
                  }}
                >
                  BERTHS OPEN
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Floating Hydrographic Route Card over Spinnaker Photo */}
          <div
            style={{
              width: '400px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
            }}
          >
            {/* Top-Right Coordinate Chip */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(6, 37, 53, 0.86)',
                border: '1px solid rgba(195, 159, 88, 0.55)',
                borderRadius: '9999px',
                padding: '8px 16px',
              }}
            >
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '9999px',
                  background: '#60A5FA',
                  border: '2px solid #FAFBF4',
                  display: 'flex',
                }}
              />
              <span
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '12px',
                  letterSpacing: '0.12em',
                  color: '#FAFBF4',
                }}
              >
                34°24&apos;N  →  40°38&apos;N
              </span>
            </div>

            {/* Bottom-Right Voyage Track Instrument */}
            <div
              style={{
                width: '384px',
                display: 'flex',
                flexDirection: 'column',
                background: 'rgba(6, 31, 46, 0.9)',
                border: '1px solid rgba(195, 159, 88, 0.5)',
                borderRadius: '14px',
                padding: '14px 16px 12px 16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '4px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '10px',
                    letterSpacing: '0.15em',
                    color: '#DFBE76',
                  }}
                >
                  PACIFIC • CARIBBEAN • ATLANTIC • MED
                </span>
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '10px',
                    letterSpacing: '0.12em',
                    color: '#7BE4C4',
                  }}
                >
                  LIVE NOW
                </span>
              </div>

              <VoyageArcOverlaySVG />

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: 'JetBrains Mono',
                  fontSize: '10px',
                  letterSpacing: '0.12em',
                  color: '#CBE3E6',
                  marginTop: '2px',
                }}
              >
                <span>SANTA BARBARA</span>
                <span style={{ color: '#60A5FA' }}>BLUE DOT TRACK</span>
                <span style={{ color: '#F59A7E' }}>AMALFI COAST</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: getOgFontConfig(),
    }
  );
}

/**
 * Per-Milestone Port OG Card (1200x630) tailored to each of the 12 Canonical Ports.
 */
export function renderPortOgImage(port: CanonicalPort): ImageResponse {
  const heroImgPath = port.anchorages[0]?.imageUrl ?? '/images/vessel/spinnaker-sleigh-ride.jpg';
  const portPhoto = loadPublicImageDataUri(heroImgPath);
  const topGradient = `linear-gradient(90deg, ${port.palette.primary} 0%, ${port.palette.secondary} 52%, ${port.palette.accent} 100%)`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #051D2B 0%, #09384E 60%, #0E4964 100%)',
          fontFamily: 'Public Sans',
          color: '#FAFBF4',
        }}
      >
        <BrassLatitudeTopBar gradient={topGradient} />

        {/* Right Side Anchorage Photography */}
        {portPhoto && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              right: 0,
              width: '560px',
              height: '620px',
              display: 'flex',
              overflow: 'hidden',
            }}
          >
            <img
              src={portPhoto}
              alt=""
              width={560}
              height={620}
              style={{
                width: '560px',
                height: '620px',
                objectFit: 'cover',
                objectPosition: '54% 50%',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '560px',
                height: '620px',
                display: 'flex',
                backgroundImage:
                  'linear-gradient(90deg, #083348 0%, rgba(8,51,72,0.92) 14%, rgba(8,51,72,0.44) 34%, rgba(8,51,72,0.06) 62%, rgba(5,29,43,0.16) 100%)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '560px',
                height: '620px',
                display: 'flex',
                backgroundImage:
                  'linear-gradient(180deg, rgba(5,29,43,0.24) 0%, rgba(5,29,43,0) 45%, rgba(5,29,43,0.78) 100%)',
              }}
            />
          </div>
        )}

        {/* Inner Engraved Brass Border */}
        <div
          style={{
            position: 'absolute',
            top: '28px',
            left: '28px',
            right: '28px',
            bottom: '28px',
            border: '1.5px solid rgba(195, 159, 88, 0.38)',
            borderRadius: '18px',
            display: 'flex',
          }}
        />

        {/* Content Layout */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            padding: '54px 58px 50px 58px',
          }}
        >
          {/* Left Editorial Column */}
          <div
            style={{
              width: '650px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Header Kicker */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <BlueDotCompassEmblem size={48} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    display: 'flex',
                    fontFamily: 'JetBrains Mono',
                    fontSize: '14px',
                    fontWeight: 700,
                    letterSpacing: '0.16em',
                    color: '#DFBE76',
                  }}
                >
                  {`MILESTONE ${port.orderNumber} OF 12  •  ${port.cumNM.toLocaleString('en-US')} NM LOGGED`}
                </div>
                <div
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '12px',
                    fontWeight: 700,
                    letterSpacing: '0.13em',
                    color: '#A5CED4',
                    marginTop: '4px',
                    textTransform: 'uppercase',
                  }}
                >
                  S/V SUR LA MER  •  MOVE THE BLUE DOT
                </div>
              </div>
            </div>

            {/* Port Name & Tagline */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '13px',
                  fontWeight: 700,
                  letterSpacing: '0.15em',
                  color: '#7BE4C4',
                  textTransform: 'uppercase',
                  marginBottom: '8px',
                }}
              >
                {port.region}
              </div>

              <div
                style={{
                  fontFamily: 'Bebas Neue',
                  fontSize: port.name.length > 22 ? '72px' : '86px',
                  lineHeight: 0.92,
                  letterSpacing: '0.03em',
                  color: '#FAFBF4',
                }}
              >
                {port.name.toUpperCase()}
              </div>

              <div
                style={{
                  fontFamily: 'Public Sans',
                  fontSize: '20px',
                  lineHeight: 1.44,
                  color: '#D5E9EC',
                  marginTop: '16px',
                  maxWidth: '540px',
                }}
              >
                {port.tagline}
              </div>
            </div>

            {/* Telemetry Tiles */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  background: 'rgba(6, 37, 53, 0.9)',
                  border: '1px solid rgba(195, 159, 88, 0.35)',
                  borderRadius: '10px',
                  padding: '10px 16px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '10px',
                    letterSpacing: '0.14em',
                    color: '#8FB3BF',
                  }}
                >
                  ARRIVAL WINDOW
                </span>
                <span
                  style={{
                    fontFamily: 'Bebas Neue',
                    fontSize: '24px',
                    letterSpacing: '0.05em',
                    color: '#DFBE76',
                    marginTop: '2px',
                  }}
                >
                  {port.arrivalWindow.toUpperCase()}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  background: 'rgba(6, 37, 53, 0.9)',
                  border: '1px solid rgba(195, 159, 88, 0.35)',
                  borderRadius: '10px',
                  padding: '10px 16px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '10px',
                    letterSpacing: '0.14em',
                    color: '#8FB3BF',
                  }}
                >
                  WATER / AIR
                </span>
                <span
                  style={{
                    fontFamily: 'Bebas Neue',
                    fontSize: '24px',
                    letterSpacing: '0.05em',
                    color: '#FAFBF4',
                    marginTop: '2px',
                  }}
                >
                  {port.waterAirTemp}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#D84F29',
                  borderRadius: '9999px',
                  padding: '14px 22px',
                  marginLeft: '4px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '13px',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#FAFBF4',
                  }}
                >
                  JOIN THIS LEG
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Coordinate Pin & Signature Anchorage Label */}
          <div
            style={{
              width: '380px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(6, 37, 53, 0.88)',
                border: '1px solid rgba(195, 159, 88, 0.55)',
                borderRadius: '9999px',
                padding: '8px 16px',
              }}
            >
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '9999px',
                  background: '#60A5FA',
                  border: '2px solid #FAFBF4',
                  display: 'flex',
                }}
              />
              <span
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '12px',
                  letterSpacing: '0.1em',
                  color: '#FAFBF4',
                }}
              >
                {port.coordinates.formatted}
              </span>
            </div>

            <div
              style={{
                width: '356px',
                display: 'flex',
                flexDirection: 'column',
                background: 'rgba(6, 31, 46, 0.9)',
                border: '1px solid rgba(195, 159, 88, 0.5)',
                borderRadius: '14px',
                padding: '16px 18px',
              }}
            >
              <span
                style={{
                  display: 'flex',
                  fontFamily: 'JetBrains Mono',
                  fontSize: '10px',
                  letterSpacing: '0.15em',
                  color: '#DFBE76',
                }}
              >
                {`${port.anchorages.length} VERIFIED ANCHORAGES • SAILOR & GUEST GUIDE`}
              </span>
              <span
                style={{
                  display: 'flex',
                  fontFamily: 'Public Sans',
                  fontSize: '17px',
                  fontWeight: 700,
                  color: '#FAFBF4',
                  marginTop: '6px',
                }}
              >
                {port.anchorages[0]?.name ?? port.shortName}
              </span>
              <span
                style={{
                  display: 'flex',
                  fontFamily: 'JetBrains Mono',
                  fontSize: '11px',
                  letterSpacing: '0.08em',
                  color: '#7BE4C4',
                  marginTop: '6px',
                }}
              >
                {`${port.prevailingWind}  •  ${port.recommendedStay}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: getOgFontConfig(),
    }
  );
}

export interface SectionOgConfig {
  kicker: string;
  title: string;
  highlight?: string;
  subtitle: string;
  imagePath: string;
  imagePosition?: string;
  badgeText: string;
  badgePosition?: 'top' | 'bottom';
  ctaLabel: string;
  stats: Array<{ label: string; value: string; accent?: string }>;
}

/**
 * Tailored OG & Twitter Share Card (1200x630) for major expedition sections
 * (/whales, /yacht, /passages, /ports, /sundowners, /playbook, /logbook, /join).
 */
export function renderSectionOgImage(config: SectionOgConfig): ImageResponse {
  const photo = loadPublicImageDataUri(config.imagePath);
  const titleFontSize = config.title.length > 18 ? '70px' : '82px';

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #051D2B 0%, #09384E 60%, #0E4964 100%)',
          fontFamily: 'Public Sans',
          color: '#FAFBF4',
        }}
      >
        <BrassLatitudeTopBar />

        {photo && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              right: 0,
              width: '560px',
              height: '620px',
              display: 'flex',
              overflow: 'hidden',
            }}
          >
            <img
              src={photo}
              alt=""
              width={560}
              height={620}
              style={{
                width: '560px',
                height: '620px',
                objectFit: 'cover',
                objectPosition: config.imagePosition ?? '55% 42%',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '560px',
                height: '620px',
                display: 'flex',
                backgroundImage:
                  'linear-gradient(90deg, #083348 0%, rgba(8,51,72,0.92) 14%, rgba(8,51,72,0.44) 36%, rgba(8,51,72,0.06) 64%, rgba(5,29,43,0.16) 100%)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '560px',
                height: '620px',
                display: 'flex',
                backgroundImage:
                  'linear-gradient(180deg, rgba(5,29,43,0.22) 0%, rgba(5,29,43,0) 45%, rgba(5,29,43,0.74) 100%)',
              }}
            />
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            top: '28px',
            left: '28px',
            right: '28px',
            bottom: '28px',
            border: '1.5px solid rgba(195, 159, 88, 0.38)',
            borderRadius: '18px',
            display: 'flex',
          }}
        />

        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            padding: '54px 58px 50px 58px',
          }}
        >
          <div
            style={{
              width: '580px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Brand Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <BlueDotCompassEmblem size={48} />
              <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '540px' }}>
                <div
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '13px',
                    fontWeight: 700,
                    letterSpacing: '0.15em',
                    color: '#DFBE76',
                    textTransform: 'uppercase',
                  }}
                >
                  {config.kicker}
                </div>
                <div
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '12px',
                    fontWeight: 700,
                    letterSpacing: '0.13em',
                    color: '#A5CED4',
                    marginTop: '4px',
                    textTransform: 'uppercase',
                  }}
                >
                  S/V SUR LA MER  •  MOVE THE BLUE DOT  •  9,350 NM
                </div>
              </div>
            </div>

            {/* Section Display Title */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  fontFamily: 'Bebas Neue',
                  fontSize: titleFontSize,
                  lineHeight: 0.92,
                  letterSpacing: '0.03em',
                  color: '#FAFBF4',
                }}
              >
                {config.title}
              </div>
              {config.highlight && (
                <div
                  style={{
                    fontFamily: 'Bebas Neue',
                    fontSize: '46px',
                    lineHeight: 0.98,
                    letterSpacing: '0.05em',
                    color: '#60A5FA',
                    marginTop: '6px',
                  }}
                >
                  {config.highlight}
                </div>
              )}
              <div
                style={{
                  fontFamily: 'Public Sans',
                  fontSize: '19px',
                  lineHeight: 1.44,
                  color: '#D5E9EC',
                  marginTop: '14px',
                  maxWidth: '530px',
                }}
              >
                {config.subtitle}
              </div>
            </div>

            {/* Bottom Telemetry Row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {config.stats.slice(0, 3).map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    background: 'rgba(6, 37, 53, 0.9)',
                    border: '1px solid rgba(195, 159, 88, 0.35)',
                    borderRadius: '10px',
                    padding: '10px 15px',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'JetBrains Mono',
                      fontSize: '10px',
                      letterSpacing: '0.14em',
                      color: '#8FB3BF',
                    }}
                  >
                    {stat.label}
                  </span>
                  <span
                    style={{
                      fontFamily: 'Bebas Neue',
                      fontSize: '23px',
                      letterSpacing: '0.05em',
                      color: stat.accent ?? '#FAFBF4',
                      marginTop: '2px',
                    }}
                  >
                    {stat.value}
                  </span>
                </div>
              ))}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#D84F29',
                  borderRadius: '9999px',
                  padding: '14px 20px',
                  marginLeft: '4px',
                }}
              >
                <span
                  style={{
                    fontFamily: 'JetBrains Mono',
                    fontSize: '12px',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#FAFBF4',
                  }}
                >
                  {config.ctaLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Right Coordinate / Feature Chip */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              justifyContent:
                config.badgePosition === 'bottom' ? 'flex-end' : 'flex-start',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(6, 37, 53, 0.88)',
                border: '1px solid rgba(195, 159, 88, 0.55)',
                borderRadius: '9999px',
                padding: '8px 16px',
              }}
            >
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '9999px',
                  background: '#60A5FA',
                  border: '2px solid #FAFBF4',
                  display: 'flex',
                }}
              />
              <span
                style={{
                  fontFamily: 'JetBrains Mono',
                  fontSize: '12px',
                  letterSpacing: '0.12em',
                  color: '#FAFBF4',
                }}
              >
                {config.badgeText}
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: getOgFontConfig(),
    }
  );
}
