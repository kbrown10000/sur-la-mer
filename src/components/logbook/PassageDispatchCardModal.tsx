'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  CloudSun,
  Compass,
  Copy,
  Download,
  FileCode2,
  Link2,
  Navigation,
  Radio,
  Share2,
  X,
} from 'lucide-react';
import ChartSelect from '@/components/shared/ChartSelect';
import { SEEDED_LOGBOOK_DISPATCHES } from '@/data/expedition-calendar';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import {
  CURATED_VOYAGE_PRESETS,
  resolveKnownVoyageById,
} from '@/data/network/voyage-presets';
import {
  buildPassageDispatchCardData,
  formatPassageDispatchTextSummary,
  type DispatchCardWeatherRating,
} from '@/lib/dispatch-card';
import type { LogbookListResponse, VoyageDispatch } from '@/types/logbook';
import type { LiveTrackerSnapshot } from '@/types/tracker';

export interface PassageDispatchCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot?: LiveTrackerSnapshot | null;
  dispatches?: VoyageDispatch[];
  initialVoyageId?: string;
  initialDispatchId?: string | null;
  initialWeatherRating?: DispatchCardWeatherRating;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const VOYAGE_OPTIONS = [
  { id: FLAGSHIP_VOYAGE_ID, label: 'Flagship: Santa Barbara to Amalfi (9,350 NM)' },
  ...CURATED_VOYAGE_PRESETS.filter((p) => p.id !== FLAGSHIP_VOYAGE_ID).map((p) => ({
    id: p.id,
    label: p.shortTitle || p.title,
  })),
];

const WEATHER_BADGE_OPTIONS: ReadonlyArray<{
  id: DispatchCardWeatherRating;
  label: string;
  dotColor: string;
}> = [
  { id: 'GO', label: 'GO', dotColor: '#1B7A5E' },
  { id: 'CAUTION', label: 'CAUTION', dotColor: '#C39F58' },
  { id: 'NO_GO', label: 'NO-GO', dotColor: '#D84F29' },
  { id: 'CLIMATOLOGY', label: 'CLIMATOLOGY', dotColor: '#367684' },
];

export default function PassageDispatchCardModal({
  isOpen,
  onClose,
  snapshot = null,
  dispatches: externalDispatches,
  initialVoyageId = FLAGSHIP_VOYAGE_ID,
  initialDispatchId = null,
  initialWeatherRating = 'CLIMATOLOGY',
}: PassageDispatchCardModalProps) {
  const headingId = useId();
  const idPrefix = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const resolvedInitialVoyageId = useMemo(() => {
    const candidate = initialVoyageId || snapshot?.voyageId || FLAGSHIP_VOYAGE_ID;
    const known = resolveKnownVoyageById(candidate);
    return known ? known.id : FLAGSHIP_VOYAGE_ID;
  }, [initialVoyageId, snapshot?.voyageId]);
  const resolvedInitialDispatchId = initialDispatchId ?? '';

  const [prevIsOpen, setPrevIsOpen] = useState<boolean>(isOpen);
  const [selectedVoyageId, setSelectedVoyageId] = useState<string>(
    resolvedInitialVoyageId
  );
  const [selectedDispatchId, setSelectedDispatchId] = useState<string>(
    resolvedInitialDispatchId
  );
  const [weatherRating, setWeatherRating] =
    useState<DispatchCardWeatherRating>(initialWeatherRating);
  const [fetchedDispatches, setFetchedDispatches] = useState<VoyageDispatch[]>(
    externalDispatches && externalDispatches.length > 0
      ? externalDispatches
      : SEEDED_LOGBOOK_DISPATCHES
  );
  const [liveSnapshot, setLiveSnapshot] = useState<LiveTrackerSnapshot | null>(
    snapshot
  );
  const [previewLoaded, setPreviewLoaded] = useState<boolean>(false);
  const [copiedMode, setCopiedMode] = useState<'link' | 'summary' | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Sync initial selection synchronously before commit when opening so reopening
  // for a different dispatch emits zero redundant stale SVG requests.
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setSelectedVoyageId(resolvedInitialVoyageId);
      setSelectedDispatchId(resolvedInitialDispatchId);
      setWeatherRating(initialWeatherRating);
      setCopiedMode(null);
      setStatusNotice(null);
      setPreviewLoaded(false);
    }
  }

  // Keep external dispatches/snapshot synced
  useEffect(() => {
    if (externalDispatches && externalDispatches.length > 0) {
      setFetchedDispatches(externalDispatches);
    }
  }, [externalDispatches]);

  useEffect(() => {
    if (snapshot) {
      setLiveSnapshot(snapshot);
    }
  }, [snapshot]);

  // Refresh public logbook dispatches & tracker snapshot when modal opens or voyage changes
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function hydratePublicData() {
      try {
        const requests: Array<Promise<void>> = [];

        if (!externalDispatches || externalDispatches.length === 0) {
          requests.push(
            fetch('/api/logbook', { cache: 'no-store' })
              .then((res) => (res.ok ? res.json() : null))
              .then((data: LogbookListResponse | null) => {
                if (
                  !cancelled &&
                  data?.success &&
                  Array.isArray(data.dispatches) &&
                  data.dispatches.length > 0
                ) {
                  setFetchedDispatches(data.dispatches);
                }
              })
              .catch(() => {})
          );
        }

        requests.push(
          fetch(
            `/api/tracker/live?voyageId=${encodeURIComponent(selectedVoyageId)}`,
            { cache: 'no-store' }
          )
            .then((res) => (res.ok ? res.json() : null))
            .then((data: LiveTrackerSnapshot | null) => {
              if (!cancelled && data?.success) {
                setLiveSnapshot(data);
              }
            })
            .catch(() => {})
        );

        await Promise.all(requests);
      } catch {
        // Keep graceful offline baseline
      }
    }

    void hydratePublicData();
    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedVoyageId, externalDispatches]);

  // Focus trap, Escape close, restore focus, body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialogEl = dialogRef.current;
    if (dialogEl) {
      const firstFocusable =
        dialogEl.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (firstFocusable) {
        firstFocusable.focus();
      } else {
        dialogEl.focus();
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          !dialogRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !dialogRef.current.contains(document.activeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (
        previousFocusRef.current &&
        typeof previousFocusRef.current.focus === 'function'
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen]);

  const voyageOptions = useMemo(() => {
    if (VOYAGE_OPTIONS.some((opt) => opt.id === selectedVoyageId)) {
      return VOYAGE_OPTIONS;
    }
    const known = resolveKnownVoyageById(selectedVoyageId);
    if (!known) return VOYAGE_OPTIONS;
    return [
      ...VOYAGE_OPTIONS,
      { id: known.id, label: known.shortTitle || known.title },
    ];
  }, [selectedVoyageId]);

  const availableDispatches = useMemo(
    () =>
      fetchedDispatches.filter((d) => d.logNumber !== 'QUEUED OFFLINE').slice(0, 20),
    [fetchedDispatches]
  );

  const selectedDispatch = useMemo(() => {
    if (!selectedDispatchId) return null;
    return availableDispatches.find((d) => d.id === selectedDispatchId) ?? null;
  }, [availableDispatches, selectedDispatchId]);

  const cardData = useMemo(
    () =>
      buildPassageDispatchCardData({
        voyageId: selectedVoyageId,
        snapshot:
          liveSnapshot && liveSnapshot.voyageId === selectedVoyageId
            ? liveSnapshot
            : null,
        selectedDispatch,
        dispatches: availableDispatches,
        weatherRating,
      }),
    [
      selectedVoyageId,
      liveSnapshot,
      selectedDispatch,
      availableDispatches,
      weatherRating,
    ]
  );

  const buildCardUrl = (format: 'png' | 'svg'): string => {
    const params = new URLSearchParams();
    params.set('voyageId', selectedVoyageId);
    params.set('format', format);
    params.set('weatherRating', weatherRating);
    if (selectedDispatchId) {
      params.set('dispatchId', selectedDispatchId);
    }
    return `/api/logbook/dispatch-card?${params.toString()}`;
  };

  const pngUrl = buildCardUrl('png');
  const svgUrl = buildCardUrl('svg');
  const fileSlug = `${selectedVoyageId}-${weatherRating.toLowerCase()}`;
  const pngFilename = `sur-la-mer-dispatch-${fileSlug}.png`;
  const svgFilename = `sur-la-mer-dispatch-${fileSlug}.svg`;

  useEffect(() => {
    setPreviewLoaded(false);
  }, [svgUrl]);

  const getOrigin = (): string => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin;
    }
    return 'https://sur-la-mer-teal.vercel.app';
  };

  const canonicalLogbookShareUrl = selectedDispatchId
    ? `${getOrigin()}/logbook#dispatch-${encodeURIComponent(selectedDispatchId)}`
    : `${getOrigin()}/logbook`;

  const plainTextSummary = useMemo(
    () => formatPassageDispatchTextSummary(cardData, canonicalLogbookShareUrl),
    [cardData, canonicalLogbookShareUrl]
  );

  const copyToClipboard = async (
    text: string,
    mode: 'link' | 'summary',
    successMessage: string
  ) => {
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(text);
        setCopiedMode(mode);
        setStatusNotice(successMessage);
        window.setTimeout(() => {
          setCopiedMode((curr) => (curr === mode ? null : curr));
        }, 2800);
        return;
      }
      throw new Error('Clipboard API unavailable');
    } catch {
      setStatusNotice(
        'Clipboard access was blocked by the browser. Select and copy the summary text below.'
      );
    }
  };

  const handleCopyLink = () => {
    const shareCardUrl = `${getOrigin()}${pngUrl}`;
    void copyToClipboard(
      shareCardUrl,
      'link',
      'Shareable dispatch card link copied to clipboard.'
    );
  };

  const handleCopySummary = () => {
    void copyToClipboard(
      plainTextSummary,
      'summary',
      'WhatsApp / SMS / Starlink text summary copied to clipboard.'
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05202E]/70 p-3 sm:p-6 backdrop-blur-sm print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] shadow-2xl overscroll-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
      >
        {/* Pelagic Navy Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#C39F58] bg-[#09384E] px-4 py-4 sm:px-6">
          <div className="min-w-0 space-y-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              PASSAGE DISPATCH CARD STUDIO
            </p>
            <h2
              id={headingId}
              className="font-display text-2xl sm:text-3xl uppercase tracking-[0.04em] text-[#FAFBF4] leading-none"
            >
              Share Family &amp; Crew Dispatch Card
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dispatch card modal"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#367684] bg-[#05202E] text-[#FAFBF4] hover:border-[#C39F58] hover:bg-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Daylight Chartroom Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {/* Configuration Controls */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4">
            <div className="min-w-0">
              <label
                htmlFor={`${idPrefix}-voyage`}
                className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]"
              >
                Voyage Track
              </label>
              <ChartSelect
                id={`${idPrefix}-voyage`}
                value={selectedVoyageId}
                onChange={(e) => setSelectedVoyageId(e.target.value)}
                selectSize="sm"
                className="w-full min-h-[44px]"
              >
                {voyageOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </ChartSelect>
            </div>

            <div className="min-w-0">
              <label
                htmlFor={`${idPrefix}-dispatch`}
                className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]"
              >
                Dispatch Source
              </label>
              <ChartSelect
                id={`${idPrefix}-dispatch`}
                value={selectedDispatchId}
                onChange={(e) => setSelectedDispatchId(e.target.value)}
                selectSize="sm"
                className="w-full min-h-[44px]"
              >
                <option value="">Latest Live Position &amp; Log</option>
                {availableDispatches.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.logNumber} — {entry.title.slice(0, 48)}
                  </option>
                ))}
              </ChartSelect>
            </div>

            {/* Weather Window Badge Segmented Control */}
            <div className="sm:col-span-2 pt-1">
              <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                <CloudSun className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                <span>Weather Window Badge</span>
              </div>
              <div
                role="group"
                aria-label="Weather window status badge"
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {WEATHER_BADGE_OPTIONS.map((opt) => {
                  const isActive = weatherRating === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setWeatherRating(opt.id)}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${
                        isActive
                          ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                          : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:border-[#1B576E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: opt.dotColor }}
                        aria-hidden="true"
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Vector Card Preview */}
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>LIVE 1200×630 DISPATCH CARD PREVIEW</span>
              </div>
              <span className="font-mono text-[11px] text-[#53717F] tabular-nums">
                {cardData.position.formattedCoords}
              </span>
            </div>

            <div
              className="relative overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]"
              aria-busy={!previewLoaded}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={svgUrl}
                alt={`Passage Dispatch Card preview for ${cardData.voyageShortTitle}: ${cardData.dispatch.headline}`}
                width={1200}
                height={630}
                onLoad={() => setPreviewLoaded(true)}
                onError={() => setPreviewLoaded(true)}
                className="block h-auto w-full"
              />
            </div>

            {/* Compact Telemetry Strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 font-mono text-[11px] tabular-nums">
              <div className="min-w-0">
                <div className="text-[9px] uppercase tracking-[0.12em] text-[#53717F]">
                  Position
                </div>
                <div className="font-bold text-[#09384E] truncate">
                  {cardData.position.formattedCoords}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[9px] uppercase tracking-[0.12em] text-[#53717F]">
                  SOG / COG
                </div>
                <div className="font-bold text-[#09384E] truncate">
                  {cardData.position.sogKts !== null
                    ? `${cardData.position.sogKts.toFixed(1)} kts`
                    : 'Standing By'}{' '}
                  &bull;{' '}
                  {cardData.position.cogDeg !== null
                    ? `${String(cardData.position.cogDeg).padStart(3, '0')}°`
                    : '---'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[9px] uppercase tracking-[0.12em] text-[#53717F]">
                  Next Port / ETA
                </div>
                <div className="font-bold text-[#09384E] truncate">
                  {cardData.nextPort.name}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[9px] uppercase tracking-[0.12em] text-[#53717F]">
                  Weather Status
                </div>
                <div className="font-bold text-[#1B576E] truncate">
                  {cardData.weather.label}
                </div>
              </div>
            </div>
          </div>

          {/* Action Bar: 4 >= 44px Touch Targets */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <a
              href={pngUrl}
              download={pngFilename}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-white shadow-sm hover:bg-[#BD3F1D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download PNG</span>
            </a>

            <a
              href={svgUrl}
              download={svgFilename}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#09384E] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm hover:bg-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              <FileCode2 className="h-4 w-4 shrink-0 text-[#C39F58]" aria-hidden="true" />
              <span>Download SVG</span>
            </a>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] hover:border-[#1B576E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              {copiedMode === 'link' ? (
                <Check className="h-4 w-4 shrink-0 text-[#1B7A5E]" aria-hidden="true" />
              ) : (
                <Link2 className="h-4 w-4 shrink-0 text-[#1B576E]" aria-hidden="true" />
              )}
              <span>{copiedMode === 'link' ? 'Link Copied' : 'Copy Shareable Link'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] hover:border-[#1B576E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              {copiedMode === 'summary' ? (
                <Check className="h-4 w-4 shrink-0 text-[#1B7A5E]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 shrink-0 text-[#8C6B2C]" aria-hidden="true" />
              )}
              <span>
                {copiedMode === 'summary' ? 'Summary Copied' : 'Copy Text Summary'}
              </span>
            </button>
          </div>

          {/* Live Polite Status Confirmation */}
          <div aria-live="polite" className="min-h-[20px]">
            {statusNotice && (
              <div className="flex items-center gap-2 rounded-xl border border-[#1B7A5E]/40 bg-[#1B7A5E]/10 px-3.5 py-2.5 text-xs font-semibold text-[#145F49]">
                <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{statusNotice}</span>
              </div>
            )}
          </div>

          {/* Low-Bandwidth Plain-Text Preview */}
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>WHATSAPP / SMS / STARLINK TEXT SUMMARY</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#53717F]">
                <Navigation className="h-3 w-3" aria-hidden="true" />
                <span>PUBLIC TELEMETRY ONLY</span>
              </span>
            </div>
            <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 font-mono text-[11px] leading-relaxed text-[#2D4E5E] tabular-nums">
              {plainTextSummary}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
