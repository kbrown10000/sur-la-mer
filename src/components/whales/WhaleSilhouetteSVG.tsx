import React from 'react';
import { WhaleSpeciesId } from '@/types/whales';

export interface WhaleSilhouetteSVGProps {
  speciesId: WhaleSpeciesId;
  showBlow?: boolean;
  className?: string;
  color?: string;
  strokeColor?: string;
  title?: string;
}

/**
 * Bespoke inline SVG vector silhouettes and characteristic blow/spout profiles
 * for all 7 canonical cetacean species along S/V Sur La Mer's route.
 * Follows DESIGN.md: Sunlit Hydrographic Chartroom aesthetic with zero raw Unicode emojis.
 */
export default function WhaleSilhouetteSVG({
  speciesId,
  showBlow = true,
  className = 'w-full h-auto',
  color,
  strokeColor,
  title,
}: WhaleSilhouetteSVGProps) {
  const fillColor = color || 'currentColor';
  const stroke = strokeColor || 'rgba(9, 56, 78, 0.4)';

  const renderSilhouette = () => {
    switch (speciesId) {
      case 'humpback':
        return (
          <>
            {/* Characteristic 10-13 ft Bushy V-Shaped Blow */}
            {showBlow && (
              <g className="whale-blow opacity-80" fill="url(#blow-gradient-humpback)">
                <path d="M 68 34 C 65 24, 52 14, 46 8 C 50 16, 56 24, 66 35 Z" opacity="0.65" />
                <path d="M 70 34 C 73 24, 82 14, 88 8 C 84 16, 79 24, 71 35 Z" opacity="0.65" />
                <path d="M 69 35 C 67 22, 60 12, 55 6 C 62 14, 66 22, 69 35 Z" opacity="0.5" />
                <circle cx="58" cy="12" r="2.5" opacity="0.4" />
                <circle cx="76" cy="11" r="2.5" opacity="0.4" />
                <circle cx="67" cy="8" r="2" opacity="0.3" />
              </g>
            )}
            {/* Long pectoral fin extending downward */}
            <path
              d="M 92 64 C 95 78, 88 94, 80 102 C 77 101, 78 88, 85 70 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Body: Knobby rostrum, dorsal hump, stepped scalloped tail stock & flukes */}
            <path
              d="M 38 52 
                 C 42 48, 50 44, 58 42
                 C 62 42, 66 43, 72 44
                 C 88 43, 114 47, 138 53
                 C 148 55, 154 52, 160 52
                 C 164 52, 166 55, 172 58
                 C 188 62, 204 69, 214 74
                 C 219 72, 226 66, 230 63
                 C 229 70, 226 77, 232 82
                 C 225 80, 220 78, 216 77
                 C 202 75, 182 72, 160 70
                 C 134 68, 108 67, 86 65
                 C 68 64, 52 62, 42 58
                 C 36 55, 34 53, 38 52 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Tubercles (knobs) along rostrum and jaw */}
            <circle cx="44" cy="50" r="1.2" fill={stroke} />
            <circle cx="49" cy="46" r="1.2" fill={stroke} />
            <circle cx="55" cy="43" r="1.2" fill={stroke} />
            <circle cx="61" cy="42" r="1.2" fill={stroke} />
          </>
        );

      case 'gray':
        return (
          <>
            {/* Characteristic 10-12 ft Heart-Shaped Twin Spout */}
            {showBlow && (
              <g className="whale-blow opacity-80" fill="url(#blow-gradient-gray)">
                <path d="M 64 36 C 60 25, 48 18, 42 12 C 48 19, 56 26, 62 36 Z" opacity="0.65" />
                <path d="M 66 36 C 70 25, 78 18, 84 12 C 78 19, 72 26, 68 36 Z" opacity="0.65" />
                <circle cx="50" cy="16" r="2.5" opacity="0.35" />
                <circle cx="76" cy="16" r="2.5" opacity="0.35" />
              </g>
            )}
            {/* Gray Whale: Robust mottled body, paddle pectoral, no dorsal fin, dorsal knuckles */}
            <path
              d="M 36 56
                 C 42 49, 54 44, 68 44
                 C 86 44, 116 47, 142 51
                 C 152 52, 156 50, 160 52
                 C 164 54, 167 52, 171 54
                 C 174 56, 178 54, 182 57
                 C 185 59, 189 58, 193 61
                 C 205 67, 215 71, 222 75
                 C 226 71, 230 67, 234 65
                 C 232 72, 230 78, 234 83
                 C 228 80, 224 78, 220 78
                 C 204 76, 184 73, 160 71
                 C 132 69, 102 68, 80 67
                 C 60 66, 44 63, 38 60
                 C 34 58, 33 57, 36 56 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Paddle-shaped pectoral fin */}
            <path
              d="M 82 66 C 86 74, 88 84, 82 90 C 78 88, 77 78, 78 67 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1"
            />
            {/* Mottled barnacle cluster patches */}
            <circle cx="48" cy="52" r="1.5" fill="none" stroke={stroke} strokeWidth="0.8" />
            <circle cx="56" cy="49" r="1.2" fill="none" stroke={stroke} strokeWidth="0.8" />
            <circle cx="65" cy="48" r="1.8" fill="none" stroke={stroke} strokeWidth="0.8" />
          </>
        );

      case 'blue':
        return (
          <>
            {/* Towering 30 ft Vertical Column Spout */}
            {showBlow && (
              <g className="whale-blow opacity-85" fill="url(#blow-gradient-blue)">
                <path d="M 68 34 C 67 20, 65 10, 67 3 C 71 10, 71 20, 70 34 Z" opacity="0.75" />
                <path d="M 66 34 C 64 22, 62 12, 64 5 C 67 12, 68 22, 68 34 Z" opacity="0.5" />
                <path d="M 70 34 C 72 22, 75 12, 74 6 C 71 12, 70 22, 70 34 Z" opacity="0.5" />
                <circle cx="67" cy="4" r="3" opacity="0.4" />
                <circle cx="65" cy="9" r="2.5" opacity="0.3" />
                <circle cx="70" cy="12" r="2" opacity="0.3" />
              </g>
            )}
            {/* Colossal streamlined body, tiny rear dorsal fin, splashguard ridge */}
            <path
              d="M 28 54
                 C 38 48, 54 44, 72 42
                 C 96 42, 136 45, 172 49
                 C 192 51, 196 48, 199 49
                 C 202 51, 210 57, 222 65
                 C 226 62, 232 58, 236 56
                 C 234 64, 232 70, 236 76
                 C 230 73, 226 71, 221 70
                 C 205 68, 180 66, 150 64
                 C 114 62, 78 61, 52 60
                 C 38 59, 30 57, 28 54 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Streamlined pectoral fin */}
            <path
              d="M 88 61 C 94 70, 92 82, 85 86 C 82 84, 82 74, 84 62 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1"
            />
            {/* Raised splashguard before blowhole */}
            <path d="M 64 42 C 67 40, 71 40, 74 42" stroke={stroke} strokeWidth="1.2" fill="none" />
          </>
        );

      case 'sperm':
        return (
          <>
            {/* Characteristic 45-degree Forward-Left Angled Spout */}
            {showBlow && (
              <g className="whale-blow opacity-85" fill="url(#blow-gradient-sperm)">
                <path d="M 40 44 C 32 36, 22 28, 14 20 C 22 28, 30 35, 41 43 Z" opacity="0.7" />
                <path d="M 41 45 C 34 38, 26 31, 18 24 C 26 30, 33 37, 42 44 Z" opacity="0.5" />
                <circle cx="16" cy="22" r="3" opacity="0.35" />
                <circle cx="22" cy="27" r="2.5" opacity="0.3" />
                <circle cx="30" cy="33" r="2" opacity="0.25" />
              </g>
            )}
            {/* Massive blunt square head, underslung jaw, corrugated dorsal ridge, triangular fluke */}
            <path
              d="M 32 44
                 C 32 44, 68 44, 98 47
                 C 124 50, 150 53, 168 54
                 C 173 53, 177 55, 182 57
                 C 186 59, 191 60, 195 62
                 C 208 67, 218 72, 224 75
                 C 228 69, 234 63, 237 60
                 C 235 69, 232 76, 236 82
                 C 230 79, 225 77, 221 77
                 C 206 75, 186 73, 160 70
                 C 134 67, 108 66, 84 66
                 C 68 66, 52 66, 42 66
                 C 34 66, 32 58, 32 44 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Underslung narrow lower jaw */}
            <path
              d="M 42 66 C 52 66, 62 65, 72 65"
              stroke={stroke}
              strokeWidth="1.2"
              fill="none"
            />
            {/* Small paddle pectoral fin */}
            <path
              d="M 88 66 C 92 72, 92 79, 87 83 C 84 81, 84 74, 85 66 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1"
            />
          </>
        );

      case 'fin':
        return (
          <>
            {/* 20 ft Tall Narrow Vertical Spout */}
            {showBlow && (
              <g className="whale-blow opacity-85" fill="url(#blow-gradient-fin)">
                <path d="M 66 35 C 65 22, 64 12, 65 6 C 68 12, 68 22, 67 35 Z" opacity="0.75" />
                <path d="M 64 35 C 63 24, 62 14, 63 9 C 65 14, 66 24, 66 35 Z" opacity="0.5" />
                <circle cx="66" cy="6" r="2.5" opacity="0.4" />
                <circle cx="64" cy="11" r="2" opacity="0.3" />
              </g>
            )}
            {/* Greyhound of the sea: sleek hydrodynamic tapered body, tall swept falcate dorsal fin */}
            <path
              d="M 30 55
                 C 40 48, 56 44, 76 43
                 C 106 43, 146 47, 178 51
                 C 182 46, 186 42, 190 44
                 C 189 48, 192 52, 198 54
                 C 210 60, 218 66, 226 71
                 C 230 67, 235 63, 238 61
                 C 236 68, 234 74, 238 80
                 C 232 77, 227 75, 223 74
                 C 208 72, 184 70, 154 67
                 C 118 64, 82 62, 56 61
                 C 42 60, 32 58, 30 55 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Streamlined pectoral fin */}
            <path
              d="M 86 63 C 92 71, 91 81, 85 85 C 82 83, 82 74, 83 63 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1"
            />
          </>
        );

      case 'pilot':
        return (
          <>
            {/* Low subtle puff blow */}
            {showBlow && (
              <g className="whale-blow opacity-80" fill="url(#blow-gradient-pilot)">
                <path d="M 62 38 C 60 30, 56 24, 52 20 C 58 24, 63 30, 64 38 Z" opacity="0.6" />
                <path d="M 64 38 C 65 30, 68 24, 71 20 C 68 24, 66 30, 65 38 Z" opacity="0.6" />
                <circle cx="56" cy="22" r="2.2" opacity="0.35" />
                <circle cx="68" cy="22" r="2.2" opacity="0.35" />
              </g>
            )}
            {/* Bulbous overhanging melon forehead, thick sickle dorsal fin set forward */}
            <path
              d="M 42 56
                 C 40 50, 48 45, 58 45
                 C 68 45, 78 47, 86 48
                 C 92 42, 100 38, 106 41
                 C 104 46, 108 50, 120 53
                 C 142 58, 172 65, 198 72
                 C 208 75, 216 77, 222 79
                 C 226 74, 231 69, 234 67
                 C 232 75, 230 81, 235 86
                 C 229 83, 225 81, 220 81
                 C 206 80, 186 78, 160 76
                 C 134 74, 108 72, 86 71
                 C 68 70, 52 68, 44 65
                 C 38 62, 38 58, 42 56 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Sickle-shaped pectoral fin */}
            <path
              d="M 80 71 C 86 78, 88 88, 82 92 C 78 90, 77 82, 77 71 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1"
            />
          </>
        );

      case 'orca':
        return (
          <>
            {/* Sharp quick puff spout */}
            {showBlow && (
              <g className="whale-blow opacity-85" fill="url(#blow-gradient-orca)">
                <path d="M 66 36 C 65 26, 61 18, 58 14 C 63 18, 66 26, 67 36 Z" opacity="0.65" />
                <path d="M 68 36 C 69 26, 73 18, 76 14 C 72 18, 69 26, 68 36 Z" opacity="0.65" />
                <circle cx="62" cy="16" r="2.2" opacity="0.4" />
                <circle cx="72" cy="16" r="2.2" opacity="0.4" />
              </g>
            )}
            {/* High dorsal fin (towering male fin), conical snout, paddle flippers */}
            <path
              d="M 36 58
                 C 44 50, 58 46, 74 46
                 C 92 46, 110 49, 120 51
                 C 124 38, 130 22, 134 20
                 C 134 26, 136 42, 142 54
                 C 162 59, 186 66, 206 72
                 C 214 74, 220 76, 224 77
                 C 228 72, 233 67, 236 65
                 C 234 74, 232 80, 236 85
                 C 230 82, 226 80, 221 80
                 C 206 78, 184 76, 158 74
                 C 132 72, 106 71, 84 70
                 C 66 69, 50 67, 42 64
                 C 34 61, 33 59, 36 58 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Characteristic white oval eyepatch */}
            <ellipse
              cx="54"
              cy="52"
              rx="5"
              ry="2.4"
              transform="rotate(-15 54 52)"
              fill="#FAFBF4"
              stroke={stroke}
              strokeWidth="0.8"
            />
            {/* Subtle grey saddle patch behind dorsal fin */}
            <path
              d="M 136 48 C 144 50, 152 54, 154 58 C 146 56, 138 52, 136 48 Z"
              fill="rgba(242, 244, 231, 0.45)"
            />
            {/* Rounded paddle pectoral flipper */}
            <path
              d="M 82 70 C 88 78, 88 88, 81 92 C 77 90, 77 80, 78 70 Z"
              fill={fillColor}
              stroke={stroke}
              strokeWidth="1"
            />
          </>
        );

      default:
        return null;
    }
  };

  return (
    <svg
      viewBox="0 0 240 106"
      className={className}
      role="img"
      aria-label={title || `${speciesId} whale silhouette`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="blow-gradient-humpback" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#1B576E" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#E3F0F0" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="blow-gradient-gray" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#8C6B2C" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#FAFBF4" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="blow-gradient-blue" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#E3F0F0" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="blow-gradient-sperm" x1="1" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#4338CA" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#FAFBF4" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="blow-gradient-fin" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#1B7A5E" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#E3F0F0" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="blow-gradient-pilot" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#B45309" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#FAFBF4" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="blow-gradient-orca" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#1E293B" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FAFBF4" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      {renderSilhouette()}
    </svg>
  );
}