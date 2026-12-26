'use client';

import React, { useEffect, useState } from 'react';
import {
  Download,
  ShoppingBag,
  Check,
  Sparkles,
  Satellite,
  Compass,
  Sun,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import ChartSelect from '@/components/shared/ChartSelect';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  APPAREL_SIZES,
  CUSTOM_TEE_MOTIFS,
  formatSizeLabel,
  sanitizePlainText,
} from '@/data/store-products';
import type { CanonicalPortSlug } from '@/types/ports';
import type {
  CustomTeeConfig,
  CustomTeeMotifId,
  StoreProduct,
  StoreSize,
} from '@/types/store';

interface CustomTeeStudioProps {
  flagshipTee: StoreProduct;
  onAddCustomTee: (
    size: StoreSize,
    colorwayId: string,
    customTee: CustomTeeConfig
  ) => void;
}

const TEE_FABRIC_STYLES: Record<
  string,
  { fill: string; stroke: string; ink: string; accent: string; subInk: string }
> = {
  'sailcloth-cream': {
    fill: '#F2F0E2',
    stroke: '#C8B484',
    ink: '#09384E',
    accent: '#D84F29',
    subInk: '#1B576E',
  },
  'pelagic-navy': {
    fill: '#09384E',
    stroke: '#1B576E',
    ink: '#FAFBF4',
    accent: '#C39F58',
    subInk: '#CBE3E6',
  },
  'washed-seafoam': {
    fill: '#B8D4D7',
    stroke: '#367684',
    ink: '#09384E',
    accent: '#D84F29',
    subInk: '#09384E',
  },
};

export default function CustomTeeStudio({
  flagshipTee,
  onAddCustomTee,
}: CustomTeeStudioProps) {
  const { crew } = useCrew();
  const [colorwayId, setColorwayId] = useState(flagshipTee.colorways[0].id);
  const [motifId, setMotifId] = useState<CustomTeeMotifId>('tethered-starlink');
  const [crewHandle, setCrewHandle] = useState('');
  const [milestoneSlug, setMilestoneSlug] =
    useState<CanonicalPortSlug>('cabo-san-lucas');
  const [customLine, setCustomLine] = useState('LIVE YOUR BEST LIFE NOW');
  const [size, setSize] = useState<StoreSize>('L');
  const [packedConfirm, setPackedConfirm] = useState(false);
  const [downloadedConfirm, setDownloadedConfirm] = useState(false);

  // Pre-fill crew handle when logged in (only if input is still blank)
  useEffect(() => {
    if (crew && !crewHandle) {
      setCrewHandle(`@${crew.handle}`);
    }
  }, [crew, crewHandle]);

  const activeMotif =
    CUSTOM_TEE_MOTIFS.find((m) => m.id === motifId) ?? CUSTOM_TEE_MOTIFS[0];
  const selectedPort =
    CANONICAL_PORTS.find((p) => p.slug === milestoneSlug) ?? CANONICAL_PORTS[0];
  const activeColorway =
    flagshipTee.colorways.find((c) => c.id === colorwayId) ??
    flagshipTee.colorways[0];
  const palette =
    TEE_FABRIC_STYLES[activeColorway.id] ?? TEE_FABRIC_STYLES['sailcloth-cream'];

  const cleanHandle =
    sanitizePlainText(crewHandle, 28) || 'CREW MEMBER';
  const cleanCustomLine =
    sanitizePlainText(customLine, 36) || 'LIVE YOUR BEST LIFE NOW';

  const handlePackCustomTee = () => {
    onAddCustomTee(size, activeColorway.id, {
      colorwayId: activeColorway.id,
      motifId: activeMotif.id,
      crewHandle: cleanHandle,
      milestoneSlug: selectedPort.slug,
      customLine: cleanCustomLine,
    });
    setPackedConfirm(true);
    setTimeout(() => setPackedConfirm(false), 1800);
  };

  const handleDownloadPng = () => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background chartroom sailcloth
    ctx.fillStyle = '#F2F4E7';
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle brass outer border
    ctx.strokeStyle = '#C39F58';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, 1024, 1024);

    // Top header text
    ctx.fillStyle = '#8C6B2C';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('THE BLUE DOT STORE  •  S/V SUR LA MER  •  CUSTOM CREW TEE', 540, 82);

    // Draw T-shirt silhouette
    ctx.save();
    ctx.fillStyle = palette.fill;
    ctx.strokeStyle = palette.stroke;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(395, 145);
    ctx.quadraticCurveTo(540, 215, 685, 145);
    ctx.lineTo(825, 195);
    ctx.lineTo(955, 345);
    ctx.lineTo(835, 465);
    ctx.lineTo(765, 395);
    ctx.lineTo(765, 920);
    ctx.lineTo(315, 920);
    ctx.lineTo(315, 395);
    ctx.lineTo(245, 465);
    ctx.lineTo(125, 345);
    ctx.lineTo(255, 195);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner graphic circle crest
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(540, 485, 165, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(540, 485, 146, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Blue Dot emblem in center
    ctx.fillStyle = '#3B82F6';
    ctx.beginPath();
    ctx.arc(540, 465, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FAFBF4';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Motif headline & subline
    ctx.fillStyle = palette.ink;
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(activeMotif.headline, 540, 295);

    ctx.fillStyle = palette.subInk;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(activeMotif.subline, 540, 560);

    // Crew handle & milestone badge
    ctx.fillStyle = palette.accent;
    ctx.font = 'bold 28px monospace';
    ctx.fillText(cleanHandle.toUpperCase(), 540, 725);

    ctx.fillStyle = palette.ink;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(
      `MILESTONE ${selectedPort.orderNumber} • ${selectedPort.shortName.toUpperCase()}`,
      540,
      768
    );

    ctx.fillStyle = palette.subInk;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`"${cleanCustomLine}"`, 540, 825);
    ctx.restore();

    // Footer telemetry
    ctx.fillStyle = '#09384E';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(
      `${activeColorway.name.toUpperCase()}  •  SIZE ${formatSizeLabel(size).toUpperCase()}  •  9,350 NM TO AMALFI`,
      540,
      995
    );

    const link = document.createElement('a');
    link.download = `sur-la-mer-custom-tee-${selectedPort.slug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    setDownloadedConfirm(true);
    setTimeout(() => setDownloadedConfirm(false), 2200);
  };

  return (
    <section
      id="custom-tee-studio"
      aria-labelledby="custom-tee-studio-heading"
      className="space-y-8"
    >
      {/* Header */}
      <div className="space-y-2 max-w-3xl">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
          INTERACTIVE CREW LOCKER &middot; DESIGN &amp; SHARE
        </p>
        <h2
          id="custom-tee-studio-heading"
          className="font-serif font-bold text-3xl sm:text-4xl lg:text-5xl text-[#09384E] leading-tight"
        >
          Stamp Your Own Custom Crew Tee
        </h2>
        <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
          Pick a fabric colorway, choose your voyage graphic, stamp your crew handle and favorite
          Milestone Port, then download a PNG for the trip group chat&mdash;or pack your custom
          tee directly into your Batch 01 Sea Bag.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT 6 COLS: Live Interactive SVG Tee Stage */}
        <div className="lg:col-span-6 rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-5 sm:p-7 flex flex-col justify-between gap-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-[#E5E7D8] pb-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              LIVE BACK-PRINT PREVIEW
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#1B576E]">
              {activeColorway.name} &bull; {formatSizeLabel(size)}
            </span>
          </div>

          {/* Crisp Maritime SVG Shirt Mockup */}
          <div className="flex items-center justify-center py-2">
            <svg
              viewBox="0 0 420 430"
              className="w-full max-w-[380px] h-auto drop-shadow-sm"
              role="img"
              aria-label={`Custom tee preview in ${activeColorway.name} with ${activeMotif.label} graphic for ${cleanHandle}`}
            >
              {/* Shirt Silhouette */}
              <path
                d="M150 38 Q210 74 270 38 L334 62 L396 132 L344 188 L314 156 L314 398 L106 398 L106 156 L76 188 L24 132 L86 62 Z"
                fill={palette.fill}
                stroke={palette.stroke}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {/* Collar Ribbing */}
              <path
                d="M150 38 Q210 82 270 38"
                fill="none"
                stroke={palette.stroke}
                strokeWidth="2"
              />
              <path
                d="M162 44 Q210 74 258 44"
                fill="none"
                stroke={palette.stroke}
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />

              {/* Top Arched Kicker */}
              <text
                x="210"
                y="112"
                textAnchor="middle"
                fill={palette.accent}
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
                letterSpacing="2.2"
              >
                S/V SUR LA MER &bull; 9,350 NM
              </text>

              {/* Main Motif Headline */}
              <text
                x="210"
                y="136"
                textAnchor="middle"
                fill={palette.ink}
                fontSize="17"
                fontWeight="800"
                fontFamily="sans-serif"
                letterSpacing="1.2"
              >
                {activeMotif.headline}
              </text>

              {/* Central Maritime Medallion */}
              <circle
                cx="210"
                cy="218"
                r="62"
                fill="none"
                stroke={palette.accent}
                strokeWidth="2"
              />
              <circle
                cx="210"
                cy="218"
                r="54"
                fill="none"
                stroke={palette.ink}
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.7"
              />

              {/* Motif-specific clean nautical vector art */}
              {motifId === 'tethered-starlink' && (
                <g>
                  {/* Orbital satellite arc */}
                  <path
                    d="M168 188 Q210 162 252 188"
                    fill="none"
                    stroke={palette.accent}
                    strokeWidth="1.8"
                    strokeDasharray="4 3"
                  />
                  {/* Tiny satellite */}
                  <rect x="203" y="170" width="14" height="7" rx="1.5" fill={palette.accent} />
                  <line x1="194" y1="173.5" x2="203" y2="173.5" stroke={palette.ink} strokeWidth="1.6" />
                  <line x1="217" y1="173.5" x2="226" y2="173.5" stroke={palette.ink} strokeWidth="1.6" />
                  {/* Beam down to yacht */}
                  <line
                    x1="210"
                    y1="179"
                    x2="226"
                    y2="218"
                    stroke={palette.accent}
                    strokeWidth="1.3"
                    strokeDasharray="2 2"
                  />
                  {/* Yacht hull + spinnaker */}
                  <path d="M180 236 L242 236 L234 246 L188 246 Z" fill={palette.ink} />
                  <path d="M208 190 L208 234 L184 234 Q188 206 208 190 Z" fill={palette.accent} />
                  <path d="M211 196 L232 234 L211 234 Z" fill={palette.ink} opacity="0.85" />
                  {/* Ocean waves */}
                  <path
                    d="M168 254 Q184 248 200 254 T232 254 T252 254"
                    fill="none"
                    stroke={palette.subInk}
                    strokeWidth="2"
                  />
                </g>
              )}

              {motifId === 'live-best-life' && (
                <g>
                  {/* Compass Rose */}
                  <polygon points="210,170 218,210 210,218 202,210" fill={palette.ink} />
                  <polygon points="210,266 218,226 210,218 202,226" fill={palette.accent} />
                  <polygon points="258,218 218,210 210,218 218,226" fill={palette.ink} />
                  <polygon points="162,218 202,210 210,218 202,226" fill={palette.accent} />
                  <circle cx="210" cy="218" r="10" fill="#3B82F6" stroke="#FAFBF4" strokeWidth="2.5" />
                </g>
              )}

              {motifId === 'move-blue-dot' && (
                <g>
                  {/* Earth arc + moving blue dot */}
                  <path
                    d="M162 246 Q210 212 258 246"
                    fill="none"
                    stroke={palette.ink}
                    strokeWidth="2"
                  />
                  <path
                    d="M168 232 C188 198, 224 188, 250 202"
                    fill="none"
                    stroke={palette.accent}
                    strokeWidth="2.2"
                    strokeDasharray="4 3"
                  />
                  <circle cx="168" cy="232" r="4" fill={palette.ink} />
                  <circle cx="212" cy="199" r="11" fill="#3B82F6" opacity="0.25" />
                  <circle cx="212" cy="199" r="6" fill="#3B82F6" stroke="#FAFBF4" strokeWidth="2" />
                  <circle cx="250" cy="202" r="4.5" fill="#D84F29" />
                </g>
              )}

              {motifId === 'baja-sol' && (
                <g>
                  {/* Stylized Mexican Straw Hat + Sunburst */}
                  <circle cx="210" cy="196" r="16" fill={palette.accent} opacity="0.9" />
                  <ellipse cx="210" cy="232" rx="44" ry="11" fill={palette.ink} />
                  <path d="M188 230 Q210 194 232 230 Z" fill={palette.accent} stroke={palette.ink} strokeWidth="2" />
                  <line x1="186" y1="224" x2="234" y2="224" stroke={palette.ink} strokeWidth="2.5" />
                </g>
              )}

              {/* Crew Handle Stamp */}
              <text
                x="210"
                y="306"
                textAnchor="middle"
                fill={palette.accent}
                fontSize="14"
                fontWeight="800"
                fontFamily="monospace"
                letterSpacing="1.6"
              >
                {cleanHandle.toUpperCase()}
              </text>

              {/* Milestone Port Line */}
              <text
                x="210"
                y="326"
                textAnchor="middle"
                fill={palette.ink}
                fontSize="10.5"
                fontWeight="700"
                fontFamily="monospace"
                letterSpacing="1.2"
              >
                MILESTONE {selectedPort.orderNumber} &bull; {selectedPort.shortName.toUpperCase()}
              </text>

              {/* Custom Line */}
              <text
                x="210"
                y="354"
                textAnchor="middle"
                fill={palette.subInk}
                fontSize="10"
                fontWeight="700"
                fontFamily="sans-serif"
                letterSpacing="0.8"
              >
                &ldquo;{cleanCustomLine}&rdquo;
              </text>
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7D8] pt-3.5 text-xs text-[#53717F]">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em]">
              <Compass className="h-3.5 w-3.5 text-[#C39F58]" />
              <span>{activeMotif.accentNote}</span>
            </span>
            <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums">
              ${flagshipTee.estimatedPriceUsd} EST.
            </span>
          </div>
        </div>

        {/* RIGHT 6 COLS: Studio Controls */}
        <div className="lg:col-span-6 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-7 flex flex-col justify-between gap-5 shadow-sm">
          <div className="space-y-5">
            {/* Step 1: Motif */}
            <div className="space-y-2">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                1. Choose Voyage Graphic Motif
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CUSTOM_TEE_MOTIFS.map((motif) => {
                  const active = motif.id === motifId;
                  return (
                    <button
                      key={motif.id}
                      type="button"
                      onClick={() => setMotifId(motif.id)}
                      aria-pressed={active}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                          : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        {motif.id === 'tethered-starlink' && (
                          <Satellite className="h-3.5 w-3.5 text-[#C39F58]" />
                        )}
                        {motif.id === 'baja-sol' && (
                          <Sun className="h-3.5 w-3.5 text-[#C39F58]" />
                        )}
                        {motif.id !== 'tethered-starlink' && motif.id !== 'baja-sol' && (
                          <Sparkles className="h-3.5 w-3.5 text-[#C39F58]" />
                        )}
                        <span>{motif.label}</span>
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                        }`}
                      >
                        {motif.accentNote}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Colorway & Size */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  2. Shirt Colorway
                </div>
                <div className="flex flex-wrap gap-2">
                  {flagshipTee.colorways.map((cw) => {
                    const active = cw.id === colorwayId;
                    return (
                      <button
                        key={cw.id}
                        type="button"
                        onClick={() => setColorwayId(cw.id)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                          active
                            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                            : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] font-semibold hover:bg-[#E3F0F0]'
                        }`}
                      >
                        <span
                          className={`h-3.5 w-3.5 rounded-full border ${
                            active
                              ? 'border-[#FAFBF4]/80 ring-1 ring-[#FAFBF4]/75'
                              : 'border-[#8C6B2C]/60'
                          }`}
                          style={{ backgroundColor: cw.hex }}
                        />
                        <span>{cw.name.split(' ')[1] || cw.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  3. Crew Size
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {APPAREL_SIZES.map((s) => {
                    const active = s === size;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSize(s)}
                        aria-pressed={active}
                        className={`min-w-[36px] rounded-lg border px-2 py-1.5 font-mono text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                            : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        {formatSizeLabel(s)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Step 3: Crew Handle & Milestone Port */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1.5 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  4. Crew Handle / Name Stamp
                </span>
                <input
                  type="text"
                  value={crewHandle}
                  onChange={(e) => setCrewHandle(e.target.value)}
                  maxLength={28}
                  placeholder="e.g. Capt. Elena or @kevin"
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  5. Your Milestone Port Stamp
                </span>
                <ChartSelect
                  id="custom-tee-milestone"
                  value={milestoneSlug}
                  onChange={(e) =>
                    setMilestoneSlug(e.target.value as CanonicalPortSlug)
                  }
                >
                  {CANONICAL_PORTS.map((port) => (
                    <option key={port.slug} value={port.slug}>
                      {port.orderNumber} &middot; {port.shortName}
                    </option>
                  ))}
                </ChartSelect>
              </label>
            </div>

            {/* Step 4: Custom Back Motto */}
            <label className="space-y-1.5 block">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  6. Back Hem Motto (Optional)
                </span>
                <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                  {customLine.length}/36
                </span>
              </div>
              <input
                type="text"
                value={customLine}
                onChange={(e) => setCustomLine(e.target.value)}
                maxLength={36}
                placeholder="LIVE YOUR BEST LIFE NOW"
                className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
              />
            </label>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 border-t border-[#E5E7D8] pt-4">
            <button
              type="button"
              onClick={handlePackCustomTee}
              className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm transition-colors hover:bg-[#BD3F1D]"
            >
              {packedConfirm ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Custom Tee Packed!</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  <span>Pack Custom Tee &bull; ${flagshipTee.estimatedPriceUsd}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0] hover:border-[#1B576E]"
            >
              {downloadedConfirm ? (
                <>
                  <Check className="h-4 w-4 text-[#1B7A5E]" />
                  <span>PNG Saved!</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 text-[#8C6B2C]" />
                  <span>Download Share PNG</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
