'use client';

import React from 'react';
import { CanonicalPortSlug } from '@/types/ports';

interface PassportStampSVGProps {
  slug: CanonicalPortSlug | string;
  size?: number;
  className?: string;
  variant?: 'stamp' | 'badge' | 'inverted';
}

interface StampConfig {
  code: string;
  title: string;
  subTitle: string;
  arrivalMonth: string;
  coordinates: string;
  color: string;
  accentColor: string;
  iconPath: React.ReactNode;
}

const STAMP_CONFIGS: Record<string, StampConfig> = {
  'santa-barbara': {
    code: 'SBA • USA',
    title: 'SANTA BARBARA',
    subTitle: 'CALIFORNIA EXPEDITION DEPARTURE',
    arrivalMonth: 'OCT 2027',
    coordinates: '34.40°N 119.69°W',
    color: '#0E6B8A',
    accentColor: '#09384E',
    iconPath: (
      // Channel Bell Buoy & Dolphin
      <g>
        <path d="M90 68 C80 68 76 78 76 90 L124 90 C124 78 120 68 110 68 Z" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <line x1="100" y1="58" x2="100" y2="68" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="100" cy="56" r="3.5" fill="currentColor" />
        <circle cx="100" cy="80" r="3" fill="currentColor" />
        {/* Waves */}
        <path d="M72 96 Q86 91 100 96 T128 96" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M76 102 Q88 98 100 102 T124 102" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </g>
    ),
  },
  'cabo-san-lucas': {
    code: 'CSL • MEX',
    title: 'CABO SAN LUCAS',
    subTitle: 'LANDS END • BAJA SUR',
    arrivalMonth: 'NOV 2027',
    coordinates: '22.88°N 109.91°W',
    color: '#C84B1C',
    accentColor: '#9E3710',
    iconPath: (
      // El Arco rock arch & sun
      <g>
        <circle cx="100" cy="65" r="9" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="2,2" />
        <path d="M74 102 C74 72 88 68 100 68 C112 68 126 72 126 102" fill="none" stroke="currentColor" strokeWidth="3" />
        <path d="M86 102 C86 82 93 78 100 78 C107 78 114 82 114 102" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M68 102 L132 102" stroke="currentColor" strokeWidth="2" />
      </g>
    ),
  },
  'zihuatanejo': {
    code: 'ZIH • MEX',
    title: 'ZIHUATANEJO',
    subTitle: 'COSTA GRANDE • GUERRERO',
    arrivalMonth: 'DEC 2027',
    coordinates: '17.64°N 101.55°W',
    color: '#A16E08',
    accentColor: '#7A5205',
    iconPath: (
      // Sailfish & Palm
      <g>
        <path d="M72 84 C85 70 115 70 128 84 C116 88 110 82 100 82 C88 82 82 86 72 84 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M85 70 Q95 56 105 68" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M128 84 L134 76 L130 86 L134 94 Z" fill="currentColor" />
        <path d="M68 98 Q100 93 132 98" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </g>
    ),
  },
  'costa-rica': {
    code: 'OSA • CRI',
    title: 'BAHIA DRAKE',
    subTitle: 'CORCOVADO PACIFIC RAINFOREST',
    arrivalMonth: 'JAN 2028',
    coordinates: '8.69°N 83.67°W',
    color: '#0D7A5B',
    accentColor: '#085E45',
    iconPath: (
      // Rainforest Monstera Leaf & Toucan beak
      <g>
        <path d="M100 56 C80 66 78 92 100 102 C122 92 120 66 100 56 Z" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <line x1="100" y1="56" x2="100" y2="102" stroke="currentColor" strokeWidth="2" />
        <line x1="100" y1="72" x2="86" y2="67" stroke="currentColor" strokeWidth="1.5" />
        <line x1="100" y1="84" x2="84" y2="82" stroke="currentColor" strokeWidth="1.5" />
        <line x1="100" y1="72" x2="114" y2="67" stroke="currentColor" strokeWidth="1.5" />
        <line x1="100" y1="84" x2="116" y2="82" stroke="currentColor" strokeWidth="1.5" />
      </g>
    ),
  },
  'panama-san-blas': {
    code: 'PAN • BLAS',
    title: 'PANAMA & SAN BLAS',
    subTitle: 'CANAL TRANSIT • GUNA YALA',
    arrivalMonth: 'FEB 2028',
    coordinates: '9.55°N 78.82°W',
    color: '#0B7B8F',
    accentColor: '#085E6E',
    iconPath: (
      // Canal Lock Gates & Twin Ocean Stars
      <g>
        <rect x="76" y="66" width="48" height="34" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
        <line x1="100" y1="66" x2="100" y2="100" stroke="currentColor" strokeWidth="2.5" />
        <line x1="76" y1="83" x2="124" y2="83" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3,2" />
        <circle cx="86" cy="74" r="2" fill="currentColor" />
        <circle cx="114" cy="74" r="2" fill="currentColor" />
        {/* Pacific to Atlantic Arrow */}
        <path d="M70 104 L130 104" stroke="currentColor" strokeWidth="1.5" />
      </g>
    ),
  },
  'grand-cayman': {
    code: 'GCM • CYM',
    title: 'GEORGE TOWN',
    subTitle: 'CAYMAN TRENCH • CARIBBEAN',
    arrivalMonth: 'MAR 2028',
    coordinates: '19.30°N 81.38°W',
    color: '#2563eb',
    accentColor: '#1d4ed8',
    iconPath: (
      // Stingray silhouette
      <g>
        <path d="M100 58 C86 70 72 80 82 88 C92 94 98 90 100 96 C102 90 108 94 118 88 C128 80 114 70 100 58 Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <line x1="100" y1="96" x2="100" y2="106" stroke="currentColor" strokeWidth="2" />
        <circle cx="95" cy="68" r="1.5" fill="currentColor" />
        <circle cx="105" cy="68" r="1.5" fill="currentColor" />
      </g>
    ),
  },
  'exuma-cays': {
    code: 'EXU • BHS',
    title: 'EXUMA CAYS',
    subTitle: 'BAHAMAS EMBANKMENT',
    arrivalMonth: 'APR 2028',
    coordinates: '24.18°N 76.47°W',
    color: '#0D7E96',
    accentColor: '#095E70',
    iconPath: (
      // Bahamian Starfish & Sandbar
      <g>
        <path d="M100 62 L103 74 L115 72 L107 82 L113 93 L100 87 L87 93 L93 82 L85 72 L97 74 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="100" cy="78" r="2.5" fill="currentColor" />
        <path d="M72 100 Q86 96 100 100 T128 100" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </g>
    ),
  },
  'bermuda': {
    code: 'BDA • BMU',
    title: "ST. GEORGE'S",
    subTitle: 'TOWN CUT • BERMUDA ROADS',
    arrivalMonth: 'MAY 2028',
    coordinates: '32.38°N 64.68°W',
    color: '#B82B6B',
    accentColor: '#8F1E51',
    iconPath: (
      // Bermuda Compass Rose
      <g>
        <polygon points="100,56 104,76 124,80 104,84 100,104 96,84 76,80 96,76" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="100" cy="80" r="3" fill="currentColor" />
        <line x1="100" y1="52" x2="100" y2="108" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2,2" />
        <line x1="72" y1="80" x2="128" y2="80" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2,2" />
      </g>
    ),
  },
  'horta-azores': {
    code: 'HOR • PRT',
    title: 'HORTA • FAIAL',
    subTitle: 'AZORES SEAWALL • MOUNT PICO',
    arrivalMonth: 'MAY 2028',
    coordinates: '38.53°N 28.62°W',
    color: '#434EA8',
    accentColor: '#2F3882',
    iconPath: (
      // Mount Pico volcano silhouette & Whale Fluke
      <g>
        {/* Mount Pico */}
        <path d="M74 98 L100 62 L126 98 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        {/* Crater cone */}
        <path d="M96 68 L100 64 L104 68 Z" fill="currentColor" />
        {/* Whale tail below */}
        <path d="M84 94 Q100 86 116 94" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path d="M70 102 L130 102" stroke="currentColor" strokeWidth="1.5" />
      </g>
    ),
  },
  'gibraltar': {
    code: 'GIB • GBR',
    title: 'GIBRALTAR',
    subTitle: 'PILLARS OF HERCULES • STRAIT',
    arrivalMonth: 'JUN 2028',
    coordinates: '36.14°N 5.35°W',
    color: '#B4690E',
    accentColor: '#8A4E08',
    iconPath: (
      // Pillars of Hercules & The Rock
      <g>
        {/* Pillar Left */}
        <line x1="76" y1="64" x2="76" y2="98" stroke="currentColor" strokeWidth="3" />
        <line x1="72" y1="64" x2="80" y2="64" stroke="currentColor" strokeWidth="2.5" />
        <line x1="72" y1="98" x2="80" y2="98" stroke="currentColor" strokeWidth="2.5" />
        {/* Pillar Right */}
        <line x1="124" y1="64" x2="124" y2="98" stroke="currentColor" strokeWidth="3" />
        <line x1="120" y1="64" x2="128" y2="64" stroke="currentColor" strokeWidth="2.5" />
        <line x1="120" y1="98" x2="128" y2="98" stroke="currentColor" strokeWidth="2.5" />
        {/* The Rock Outline */}
        <path d="M86 98 L94 74 L106 70 L114 98" fill="none" stroke="currentColor" strokeWidth="2" />
      </g>
    ),
  },
  'mallorca': {
    code: 'PMI • ESP',
    title: 'MALLORCA',
    subTitle: 'BALEARIC ISLANDS • MED SEA',
    arrivalMonth: 'JUN 2028',
    coordinates: '39.57°N 2.65°E',
    color: '#3b82f6',
    accentColor: '#2563eb',
    iconPath: (
      // Balearic Lighthouse & Waves
      <g>
        <path d="M92 98 L95 66 L105 66 L108 98 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <rect x="94" y="60" width="12" height="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        {/* Light beam rays */}
        <line x1="88" y1="61" x2="74" y2="55" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2,2" />
        <line x1="112" y1="61" x2="126" y2="55" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2,2" />
        <path d="M72 102 Q86 98 100 102 T128 102" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </g>
    ),
  },
  'amalfi-italy': {
    code: 'AML • ITA',
    title: 'AMALFI & CAPRI',
    subTitle: 'TYRRHENIAN EXPEDITION FINALE',
    arrivalMonth: 'JUL 2028',
    coordinates: '40.63°N 14.60°E',
    color: '#A8790C',
    accentColor: '#7D5806',
    iconPath: (
      // Amalfi Lemon & Capri Faraglioni
      <g>
        {/* Lemon */}
        <path d="M100 62 C88 62 82 72 86 84 C90 94 100 98 106 94 C116 88 116 72 108 64 C104 62 102 62 100 62 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        {/* Leaves */}
        <path d="M100 62 C96 54 88 56 86 60" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M101 62 C106 54 114 56 116 60" fill="none" stroke="currentColor" strokeWidth="1.5" />
        {/* Faraglioni rocks in background */}
        <path d="M72 98 L76 86 L80 98" stroke="currentColor" strokeWidth="1.5" />
        <path d="M120 98 L124 84 L128 98" stroke="currentColor" strokeWidth="1.5" />
      </g>
    ),
  },
};

export default function PassportStampSVG({
  slug,
  size = 180,
  className = '',
  variant = 'stamp',
}: PassportStampSVGProps) {
  const config = STAMP_CONFIGS[slug] || STAMP_CONFIGS['santa-barbara'];

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      title={`${config.title} Official Passport Stamp`}
    >
      <svg
        viewBox="0 0 200 200"
        width={size}
        height={size}
        className="w-full h-full drop-shadow-md transition-transform duration-300 hover:rotate-1"
        style={{ color: config.color }}
      >
        {/* Outer Stamped Border */}
        <circle
          cx="100"
          cy="100"
          r="94"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="180 3 4 3"
          className="opacity-90"
        />

        {/* Secondary Decorative Inner Border */}
        <circle
          cx="100"
          cy="100"
          r="88"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          className="opacity-75"
        />

        {/* Notched Stamp Tick Ring */}
        <circle
          cx="100"
          cy="100"
          r="83"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="2 6"
          className="opacity-50"
        />

        {/* Circular Curved Text Paths */}
        <defs>
          <path
            id={`top-arc-${slug}`}
            d="M 24,100 A 76,76 0 1,1 176,100"
            fill="none"
          />
          <path
            id={`bottom-arc-${slug}`}
            d="M 176,100 A 76,76 0 0,1 24,100"
            fill="none"
          />
        </defs>

        {/* Curved Header Text */}
        <text
          fill="currentColor"
          fontSize="10"
          fontWeight="800"
          letterSpacing="2.2"
          className="opacity-95 uppercase font-mono"
        >
          <textPath href={`#top-arc-${slug}`} startOffset="50%" textAnchor="middle">
            ★ S/V SUR LA MER • {config.title} ★
          </textPath>
        </text>

        {/* Curved Subtext / Expedition */}
        <text
          fill="currentColor"
          fontSize="7.5"
          fontWeight="700"
          letterSpacing="1.8"
          className="opacity-80 uppercase font-mono"
        >
          <textPath href={`#bottom-arc-${slug}`} startOffset="50%" textAnchor="middle">
            {config.code} • {config.coordinates}
          </textPath>
        </text>

        {/* Center Horizontal Divider Bars */}
        <line x1="34" y1="114" x2="72" y2="114" stroke="currentColor" strokeWidth="1.2" className="opacity-60" />
        <line x1="128" y1="114" x2="166" y2="114" stroke="currentColor" strokeWidth="1.2" className="opacity-60" />

        {/* Center Icon Symbol */}
        <g className="transition-opacity duration-300">
          {config.iconPath}
        </g>

        {/* Arrival Date / Official Entry */}
        <g transform="translate(100, 126)" textAnchor="middle">
          <rect
            x="-44"
            y="-10"
            width="88"
            height="18"
            rx="3"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1"
            className="opacity-80"
          />
          <text
            x="0"
            y="2.5"
            fill="currentColor"
            fontSize="8.5"
            fontWeight="800"
            letterSpacing="1.5"
            fontFamily="monospace"
            className="opacity-95"
          >
            {config.arrivalMonth}
          </text>
        </g>

        {/* Official Cruising Visa Text */}
        <text
          x="100"
          y="144"
          textAnchor="middle"
          fill="currentColor"
          fontSize="6.5"
          fontWeight="600"
          letterSpacing="1"
          fontFamily="sans-serif"
          className="opacity-70 uppercase"
        >
          EXPEDITION BERTH ENTRY
        </text>

        {/* Authentic Inked Texture Effect / Stamp Imperfection */}
        <circle cx="48" cy="74" r="1" fill="currentColor" opacity="0.3" />
        <circle cx="152" cy="78" r="1.2" fill="currentColor" opacity="0.3" />
        <circle cx="140" cy="132" r="0.8" fill="currentColor" opacity="0.25" />
        <circle cx="62" cy="128" r="1" fill="currentColor" opacity="0.25" />
      </svg>
    </div>
  );
}
