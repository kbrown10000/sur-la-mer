'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Gauge,
  MapPin,
  PenLine,
  Radio,
  Satellite,
  Send,
  Share2,
  Waves,
  Wind,
} from 'lucide-react';
import { CANONICAL_PORTS } from '@/data/ports';
import { NETWORK_DOSSIER_NODE_IDS } from '@/data/network/port-dossiers';
import { resolveKnownVoyageById } from '@/data/network/voyage-presets';
import {
  DispatchCategory,
  LogbookListResponse,
  LogbookSubmissionResponse,
  VoyageDispatch,
} from '@/types/logbook';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';
import { useCrew } from '@/components/crew/CrewProvider';
import PassageDispatchCardModal from '@/components/logbook/PassageDispatchCardModal';
import ChartSelect from '@/components/shared/ChartSelect';
import {
  enqueueOfflineMutation,
  isBrowserOffline,
  isNetworkFailureError,
  listOfflineQueueItems,
  OFFLINE_QUEUE_CHANGED_EVENT,
  type OfflineQueueItem,
} from '@/lib/offline-queue';

const CANONICAL_PORT_SLUG_SET = new Set<string>(CANONICAL_PORT_SLUGS);
const NETWORK_DOSSIER_SET = new Set<string>(NETWORK_DOSSIER_NODE_IDS);

function resolveDispatchPortHref(portSlug: string): string {
  if (CANONICAL_PORT_SLUG_SET.has(portSlug)) {
    return `/ports/${portSlug}`;
  }
  if (NETWORK_DOSSIER_SET.has(portSlug)) {
    return `/voyages/ports/${portSlug}`;
  }
  return '/voyages';
}

const CATEGORY_LABELS: Record<DispatchCategory, string> = {
  'refit-prep': 'Refit & Prep',
  'route-weather': 'Route & Weather',
  'harbor-dispatch': 'Harbor Dispatch',
  'passage-log': 'Passage Log',
  'crew-sundowners': 'Crew & Sundowners',
};

const CATEGORY_FILTERS: { id: 'all' | DispatchCategory; label: string }[] = [
  { id: 'all', label: 'All Entries' },
  { id: 'route-weather', label: 'Route & Weather' },
  { id: 'refit-prep', label: 'Refit & Prep' },
  { id: 'passage-log', label: 'Passage Log' },
  { id: 'harbor-dispatch', label: 'Harbor Dispatch' },
  { id: 'crew-sundowners', label: 'Crew & Sundowners' },
];

const VALID_DISPATCH_CATEGORIES = new Set<DispatchCategory>([
  'refit-prep',
  'route-weather',
  'harbor-dispatch',
  'passage-log',
  'crew-sundowners',
]);

const VALID_DISPATCH_SOURCES = new Set<VoyageDispatch['source']>([
  'Captain Desk',
  'Starlink Maritime',
  'Garmin inReach',
  'PredictWind GPS',
]);

function mapQueuedLogbookItemToDispatch(
  item: OfflineQueueItem
): VoyageDispatch {
  const payload = item.payload ?? {};
  const rawCategory =
    typeof payload.category === 'string' &&
    VALID_DISPATCH_CATEGORIES.has(payload.category as DispatchCategory)
      ? (payload.category as DispatchCategory)
      : 'harbor-dispatch';
  const rawSource =
    typeof payload.source === 'string' &&
    VALID_DISPATCH_SOURCES.has(payload.source as VoyageDispatch['source'])
      ? (payload.source as VoyageDispatch['source'])
      : 'Captain Desk';
  const cumulativeNM = Number(payload.cumulativeNM);
  const barometerHpa = Number(payload.barometerHpa);

  return {
    id: item.id,
    logNumber: 'QUEUED OFFLINE',
    title:
      typeof payload.title === 'string' && payload.title.trim()
        ? payload.title.trim()
        : item.label || 'Queued Dispatch',
    author:
      typeof payload.author === 'string' && payload.author.trim()
        ? payload.author.trim()
        : 'Captain',
    role:
      typeof payload.role === 'string' && payload.role.trim()
        ? payload.role.trim()
        : 'S/V Sur La Mer',
    category: rawCategory,
    publishedAt: item.queuedAtIso,
    locationLabel:
      typeof payload.locationLabel === 'string' && payload.locationLabel.trim()
        ? payload.locationLabel.trim()
        : 'At Sea',
    formattedCoords:
      typeof payload.formattedCoords === 'string' &&
      payload.formattedCoords.trim()
        ? payload.formattedCoords.trim()
        : 'Offline Fix',
    cumulativeNM: Number.isFinite(cumulativeNM) ? cumulativeNM : 0,
    windTelemetry:
      typeof payload.windTelemetry === 'string' && payload.windTelemetry.trim()
        ? payload.windTelemetry.trim()
        : 'N/A',
    seaState:
      typeof payload.seaState === 'string' && payload.seaState.trim()
        ? payload.seaState.trim()
        : 'N/A',
    barometerHpa: Number.isFinite(barometerHpa) ? barometerHpa : 1013,
    source: rawSource,
    summary: typeof payload.summary === 'string' ? payload.summary.trim() : '',
    body: typeof payload.body === 'string' ? payload.body.trim() : '',
    portSlug:
      typeof payload.portSlug === 'string' && payload.portSlug.trim()
        ? payload.portSlug.trim()
        : undefined,
  };
}

function formatDispatchDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

interface CaptainsLogbookFeedProps {
  initialDispatches: VoyageDispatch[];
}

export default function CaptainsLogbookFeed({
  initialDispatches,
}: CaptainsLogbookFeedProps) {
  const { openAuthModal } = useCrew();
  const [dispatches, setDispatches] = useState<VoyageDispatch[]>(initialDispatches);
  const [categoryFilter, setCategoryFilter] = useState<'all' | DispatchCategory>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [webhookDocsOpen, setWebhookDocsOpen] = useState(false);
  const [shareCardOpen, setShareCardOpen] = useState(false);
  const [shareCardDispatchId, setShareCardDispatchId] = useState<string | null>(
    null
  );
  const selectedShareDispatch = useMemo(
    () =>
      shareCardDispatchId
        ? dispatches.find((d) => d.id === shareCardDispatchId) ?? null
        : null,
    [dispatches, shareCardDispatchId]
  );
  const shareCardInitialVoyageId = useMemo(() => {
    const candidate = selectedShareDispatch?.voyageId;
    if (!candidate) return undefined;
    return resolveKnownVoyageById(candidate)?.id;
  }, [selectedShareDispatch]);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Composer Form State
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('Kevin Brown');
  const [role, setRole] = useState('Co-Skipper • S/V Sur La Mer');
  const [category, setCategory] = useState<DispatchCategory>('harbor-dispatch');
  const [source, setSource] = useState<VoyageDispatch['source']>('Captain Desk');
  const [portSlug, setPortSlug] = useState<CanonicalPortSlug>('santa-barbara');
  const [locationLabel, setLocationLabel] = useState('Santa Barbara Harbor • Marina 1');
  const [formattedCoords, setFormattedCoords] = useState('34°24.4′N, 119°41.3′W');
  const [cumulativeNM, setCumulativeNM] = useState('0');
  const [windTelemetry, setWindTelemetry] = useState('WNW 14 kts');
  const [seaState, setSeaState] = useState('3 ft channel swell');
  const [barometerHpa, setBarometerHpa] = useState('1017');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [website, setWebsite] = useState(''); // honeypot

  // Sync with live API feed on mount and hydrate queued offline logbook items
  useEffect(() => {
    let cancelled = false;

    async function loadQueuedCards(): Promise<VoyageDispatch[]> {
      try {
        const queued = await listOfflineQueueItems();
        return queued
          .filter(
            (item) =>
              item.kind === 'logbook' &&
              (item.status === 'pending' ||
                item.status === 'syncing' ||
                item.status === 'auth_required')
          )
          .reverse()
          .map(mapQueuedLogbookItemToDispatch);
      } catch {
        return [];
      }
    }

    async function syncQueuedIntoFeed() {
      const queuedCards = await loadQueuedCards();
      if (cancelled) return;
      setDispatches((prev) => {
        const nonQueued = prev.filter((d) => d.logNumber !== 'QUEUED OFFLINE');
        return [...queuedCards, ...nonQueued];
      });
    }

    async function loadLiveFeed() {
      const queuedCards = await loadQueuedCards();
      if (!cancelled && queuedCards.length > 0) {
        setDispatches((prev) => {
          const nonQueued = prev.filter((d) => d.logNumber !== 'QUEUED OFFLINE');
          return [...queuedCards, ...nonQueued];
        });
      }
      if (isBrowserOffline()) {
        return;
      }
      try {
        const res = await fetch('/api/logbook', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as LogbookListResponse;
        if (
          !cancelled &&
          data.success &&
          Array.isArray(data.dispatches) &&
          data.dispatches.length > 0
        ) {
          const latestQueued = await loadQueuedCards();
          if (!cancelled) {
            setDispatches([...latestQueued, ...data.dispatches]);
          }
        }
      } catch {
        // Keep hydrated initialDispatches + queued cards gracefully
      }
    }

    void loadLiveFeed();
    const onFeedRefresh = () => {
      void loadLiveFeed();
    };
    const onQueueChanged = () => {
      void syncQueuedIntoFeed();
    };
    window.addEventListener('slm:tracker-updated', onFeedRefresh);
    window.addEventListener('slm:logbook-synced', onFeedRefresh);
    window.addEventListener(OFFLINE_QUEUE_CHANGED_EVENT, onQueueChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('slm:tracker-updated', onFeedRefresh);
      window.removeEventListener('slm:logbook-synced', onFeedRefresh);
      window.removeEventListener(OFFLINE_QUEUE_CHANGED_EVENT, onQueueChanged);
    };
  }, []);

  const filteredDispatches = useMemo(() => {
    if (categoryFilter === 'all') return dispatches;
    return dispatches.filter((item) => item.category === categoryFilter);
  }, [dispatches, categoryFilter]);

  const handlePortPresetChange = (slug: CanonicalPortSlug) => {
    setPortSlug(slug);
    const port = CANONICAL_PORTS.find((p) => p.slug === slug);
    if (port) {
      setLocationLabel(`${port.name} • ${port.region}`);
      setFormattedCoords(port.coordinates.formatted);
      setCumulativeNM(String(port.cumNM));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMessage(null);

    const payload = {
      title,
      author,
      role,
      category,
      source,
      portSlug,
      locationLabel,
      formattedCoords,
      cumulativeNM: Number(cumulativeNM),
      windTelemetry,
      seaState,
      barometerHpa: Number(barometerHpa),
      summary,
      body,
      website,
    };

    const enqueueLocalDispatch = async () => {
      const queued = await enqueueOfflineMutation({
        kind: 'logbook',
        endpoint: '/api/logbook',
        method: 'POST',
        payload,
        label: title.trim() || 'Captain Dispatch',
      });
      const optimisticDispatch: VoyageDispatch = {
        id: queued.id,
        logNumber: 'QUEUED OFFLINE',
        title: title.trim() || 'Queued Dispatch',
        author: author.trim() || 'Captain',
        role: role.trim() || 'S/V Sur La Mer',
        category,
        publishedAt: queued.queuedAtIso,
        locationLabel: locationLabel.trim() || 'At Sea',
        formattedCoords: formattedCoords.trim() || 'Offline Fix',
        cumulativeNM: Number.isFinite(Number(cumulativeNM))
          ? Number(cumulativeNM)
          : 0,
        windTelemetry: windTelemetry.trim() || 'N/A',
        seaState: seaState.trim() || 'N/A',
        barometerHpa: Number.isFinite(Number(barometerHpa))
          ? Number(barometerHpa)
          : 1013,
        source,
        summary: summary.trim(),
        body: body.trim(),
        portSlug,
      };
      setDispatches((prev) => [optimisticDispatch, ...prev]);
      setStatusMessage({
        type: 'success',
        text: 'Saved to Offline Queue — will auto-sync when Starlink returns.',
      });
      setTitle('');
      setSummary('');
      setBody('');
      setComposerOpen(false);
    };

    try {
      if (isBrowserOffline()) {
        await enqueueLocalDispatch();
        return;
      }

      const response = await fetch('/api/logbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as LogbookSubmissionResponse;

      if (response.status === 401 || response.status === 403) {
        const skipperReason =
          'Sign in with a Skipper handle (kevin or jeff) to publish to the live Captain’s Logbook.';
        setStatusMessage({
          type: 'error',
          text: data.message || skipperReason,
        });
        openAuthModal({
          mode: 'login',
          reason: skipperReason,
        });
        return;
      }

      if (!response.ok || !data.success || !data.dispatch) {
        const firstFieldError = data.errors
          ? Object.values(data.errors).flat()[0]
          : undefined;
        setStatusMessage({
          type: 'error',
          text: firstFieldError || data.message || 'Unable to log dispatch. Please check all fields.',
        });
        return;
      }

      setDispatches((prev) => [data.dispatch!, ...prev]);
      setStatusMessage({
        type: 'success',
        text: `${data.dispatch.logNumber} logged to the Ship's Logbook.`,
      });
      setTitle('');
      setSummary('');
      setBody('');
      setComposerOpen(false);
    } catch (err) {
      if (isBrowserOffline() || isNetworkFailureError(err)) {
        await enqueueLocalDispatch();
        return;
      }
      setStatusMessage({
        type: 'error',
        text: 'Network error while posting dispatch. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="dispatches" className="bg-[#FAFBF4] py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header + Action Buttons */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#8C6B2C]">
              <BookOpen className="h-4 w-4" />
              <span>OFFICIAL CAPTAIN&apos;S LOGBOOK &amp; LIVE DISPATCH FEED</span>
            </div>
            <h2 className="font-display text-3xl sm:text-5xl tracking-[0.04em] text-[#09384E] leading-none">
              DISPATCHES FROM THE HELM
            </h2>
            <p className="text-sm sm:text-base text-[#365666] leading-relaxed">
              Refit milestones, weather-window notes, shakedown sails, and&mdash;once lines drop in October 2027&mdash;daily mid-ocean position reports transmitted via Starlink Maritime and Garmin inReach.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-full bg-[#09384E] px-5 py-2.5 text-xs font-bold text-[#FAFBF4] shadow-sm hover:bg-[#1B576E] transition-colors"
            >
              <PenLine className="h-4 w-4 text-[#C39F58]" />
              <span>{composerOpen ? 'Close Log Composer' : 'Post Captain Dispatch'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShareCardDispatchId(null);
                setShareCardOpen(true);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#B08B4B] bg-[#FAFBF4] px-4 py-2.5 text-xs font-bold text-[#09384E] hover:bg-[#E3F0F0] hover:border-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              <Share2 className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
              <span>Share Dispatch Card</span>
            </button>

            <button
              type="button"
              onClick={() => setWebhookDocsOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#B08B4B] bg-[#F2F4E7] px-4 py-2.5 text-xs font-bold text-[#09384E] hover:bg-[#E8EBD8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              <Satellite className="h-4 w-4 text-[#8C6B2C]" />
              <span>Starlink / inReach Webhook</span>
              {webhookDocsOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Status Feedback Banner */}
        {statusMessage && (
          <div
            role="status"
            className={`mt-6 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
              statusMessage.type === 'success'
                ? 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#11523E]'
                : 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#9B2F12]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Collapsible Satellite / Starlink Webhook Technical Card */}
        {webhookDocsOpen && (
          <div className="mt-6 rounded-2xl border border-[#1B576E] bg-[#09384E] p-6 text-[#FAFBF4] shadow-lg space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B576E] pb-3">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-[#C39F58]" />
                <h3 className="font-display text-xl tracking-[0.06em]">
                  AUTOMATED OFFSHORE POSITION &amp; DISPATCH ENDPOINT
                </h3>
              </div>
              <span className="font-mono text-xs text-[#7FE3BE]">
                POST /api/logbook &bull; JSON &bull; SUPABASE-READY
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#CBE3E6] leading-relaxed max-w-3xl">
              When underway across the Pacific, Caribbean, or North Atlantic, Starlink Gen 3 Maritime or a PredictWind / Garmin inReach relay posts structured telemetry directly to <code className="rounded bg-[#062535] px-1.5 py-0.5 font-mono text-[#C39F58]">/api/logbook</code>. Entries persist to Supabase (<code className="rounded bg-[#062535] px-1.5 py-0.5 font-mono text-[#C39F58]">voyage_dispatches</code>) with zero-downtime fallback storage.
            </p>
            <pre className="overflow-x-auto rounded-xl border border-[#1B576E] bg-[#062535] p-4 font-mono text-xs text-[#CBE3E6] leading-relaxed">
{`POST https://sur-la-mer-teal.vercel.app/api/logbook
Content-Type: application/json

{
  "title": "Mid-Atlantic Day 6: 185 NM Noon-to-Noon Run",
  "author": "Kevin Brown",
  "category": "passage-log",
  "source": "Starlink Maritime",
  "locationLabel": "North Atlantic • 780 NM WSW of Horta",
  "formattedCoords": "36°12.8′N, 44°18.4′W",
  "cumulativeNM": 6640,
  "windTelemetry": "WSW 19 kts",
  "seaState": "7 ft following Atlantic swell",
  "barometerHpa": 1021,
  "portSlug": "horta-azores",
  "summary": "Steady poled-out genoa surfing north of the Azores High under clear skies.",
  "body": "Dolphins escorted us through the 04:00 watch change..."
}`}
            </pre>
          </div>
        )}

        {/* Collapsible Inline Captain's Dispatch Composer */}
        {composerOpen && (
          <form
            onSubmit={handleSubmit}
            className="mt-6 rounded-2xl border-2 border-[#B08B4B] bg-[#F2F4E7] p-6 shadow-md space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4D7C5] pb-3">
              <div className="flex items-center gap-2">
                <Compass className="h-5 w-5 text-[#8C6B2C]" />
                <h3 className="font-display text-2xl tracking-[0.05em] text-[#09384E]">
                  LOG NEW SHIP&apos;S DISPATCH
                </h3>
              </div>
              <span className="font-mono text-[11px] text-[#53717F]">
                AUTO-NUMBERED &bull; INSTANTLY PUBLISHED TO FEED
              </span>
            </div>

            {/* Honeypot */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Dispatch Headline *
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Spectra Watermaker Sea Trial & Battery Bank Load Test Complete"
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3.5 py-2.5 text-sm text-[#09384E] focus:border-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </div>

              <div>
                <label
                  htmlFor="logbook-port-preset"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1"
                >
                  Milestone Coordinate Preset
                </label>
                <ChartSelect
                  id="logbook-port-preset"
                  value={portSlug}
                  onChange={(e) =>
                    handlePortPresetChange(e.target.value as CanonicalPortSlug)
                  }
                >
                  {CANONICAL_PORTS.map((port) => (
                    <option key={port.slug} value={port.slug}>
                      {port.orderNumber}. {port.shortName} ({port.cumNM} NM)
                    </option>
                  ))}
                </ChartSelect>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Author *
                </label>
                <input
                  type="text"
                  required
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Role
                </label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E]"
                />
              </div>

              <div>
                <label
                  htmlFor="logbook-category"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1"
                >
                  Log Category
                </label>
                <ChartSelect
                  id="logbook-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DispatchCategory)}
                >
                  {(Object.keys(CATEGORY_LABELS) as DispatchCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </ChartSelect>
              </div>

              <div>
                <label
                  htmlFor="logbook-source"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1"
                >
                  Telemetry Source
                </label>
                <ChartSelect
                  id="logbook-source"
                  value={source}
                  onChange={(e) =>
                    setSource(e.target.value as VoyageDispatch['source'])
                  }
                >
                  <option value="Captain Desk">Captain Desk</option>
                  <option value="Starlink Maritime">Starlink Maritime</option>
                  <option value="Garmin inReach">Garmin inReach</option>
                  <option value="PredictWind GPS">PredictWind GPS</option>
                </ChartSelect>
              </div>
            </div>

            {/* Position & Weather Telemetry Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="lg:col-span-2">
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Position / Harbor *
                </label>
                <input
                  type="text"
                  required
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E]"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Lat / Lon *
                </label>
                <input
                  type="text"
                  required
                  value={formattedCoords}
                  onChange={(e) => setFormattedCoords(e.target.value)}
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E]"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Wind *
                </label>
                <input
                  type="text"
                  required
                  value={windTelemetry}
                  onChange={(e) => setWindTelemetry(e.target.value)}
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E]"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Sea State *
                </label>
                <input
                  type="text"
                  required
                  value={seaState}
                  onChange={(e) => setSeaState(e.target.value)}
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                    NM
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={12000}
                    value={cumulativeNM}
                    onChange={(e) => setCumulativeNM(e.target.value)}
                    className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-2.5 py-2 font-mono text-xs text-[#09384E]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                    hPa
                  </label>
                  <input
                    type="number"
                    min={940}
                    max={1060}
                    value={barometerHpa}
                    onChange={(e) => setBarometerHpa(e.target.value)}
                    className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-2.5 py-2 font-mono text-xs text-[#09384E]"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Deck Summary (1–2 sentences) *
                </label>
                <input
                  type="text"
                  required
                  minLength={12}
                  maxLength={260}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Short briefing shown at the top of the dispatch card..."
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3.5 py-2.5 text-sm text-[#09384E]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E] mb-1">
                  Full Logbook Entry *
                </label>
                <textarea
                  required
                  minLength={20}
                  maxLength={2000}
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write watch notes, weather observations, anchorage holding, or crew updates..."
                  className="w-full rounded-lg border border-[#C8CCBA] bg-[#FAFBF4] px-3.5 py-2.5 text-sm text-[#09384E]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="rounded-full border border-[#C8CCBA] bg-[#FAFBF4] px-4 py-2 text-xs font-bold text-[#2D4E5E] hover:bg-[#E8EBD8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#D84F29] px-6 py-2.5 text-xs font-bold text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] disabled:opacity-60 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submitting ? 'Logging Entry...' : 'Publish to Ship’s Log'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Category Filter Pills */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7D7] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_FILTERS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategoryFilter(opt.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  categoryFilter === opt.id
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'border border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:border-[#09384E]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="font-mono text-xs text-[#53717F] tabular-nums">
            {filteredDispatches.length}{' '}
            {filteredDispatches.length === 1 ? 'dispatch' : 'dispatches'} logged
          </span>
        </div>

        {/* Dispatch Feed Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredDispatches.map((entry) => (
            <article
              key={entry.id}
              id={`dispatch-${entry.id}`}
              className="scroll-mt-24 flex flex-col overflow-hidden rounded-2xl border border-[#D4D7C5] bg-[#FDFDF9] shadow-sm transition-shadow hover:shadow-md"
            >
              {/* Optional Verified Photo Header */}
              {entry.imageUrl && (
                <div className="relative h-52 w-full bg-[#09384E]">
                  <Image
                    src={entry.imageUrl}
                    alt={entry.imageAlt || entry.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09384E]/80 via-transparent to-transparent" />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="rounded-full bg-[#09384E]/90 px-3 py-1 font-mono text-[11px] font-bold tracking-[0.12em] text-[#C39F58] backdrop-blur-sm">
                      {entry.logNumber}
                    </span>
                    <span className="rounded-full bg-[#FAFBF4]/95 px-2.5 py-1 text-[11px] font-bold text-[#09384E]">
                      {CATEGORY_LABELS[entry.category]}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between font-mono text-[11px] text-[#FAFBF4]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#C39F58]" />
                      {entry.locationLabel}
                    </span>
                    <span className="tabular-nums text-[#CBE3E6]">
                      {formatDispatchDate(entry.publishedAt)}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-1 flex-col justify-between p-5 sm:p-6 space-y-4">
                <div className="space-y-3">
                  {!entry.imageUrl && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#09384E] px-3 py-1 font-mono text-[11px] font-bold tracking-[0.12em] text-[#C39F58]">
                          {entry.logNumber}
                        </span>
                        <span className="rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-0.5 text-[11px] font-bold text-[#09384E]">
                          {CATEGORY_LABELS[entry.category]}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-[#53717F] tabular-nums">
                        {formatDispatchDate(entry.publishedAt)}
                      </span>
                    </div>
                  )}

                  <h3 className="font-display text-2xl sm:text-[26px] tracking-[0.03em] text-[#09384E] leading-tight">
                    {entry.title}
                  </h3>

                  <p className="text-sm font-semibold text-[#1B576E] leading-relaxed">
                    {entry.summary}
                  </p>

                  <p className="text-sm text-[#365666] leading-relaxed">
                    {entry.body}
                  </p>
                </div>

                {/* Telemetry Ledger Footer */}
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-[#DCE0CE] bg-[#F2F4E7] p-3 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[9px] uppercase text-[#53717F]">Coords</div>
                      <div className="font-bold text-[#09384E] truncate">
                        {entry.formattedCoords}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[9px] uppercase text-[#53717F]">
                        <Wind className="h-2.5 w-2.5" /> Wind
                      </div>
                      <div className="font-bold text-[#09384E] truncate">
                        {entry.windTelemetry}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[9px] uppercase text-[#53717F]">
                        <Waves className="h-2.5 w-2.5" /> Sea State
                      </div>
                      <div className="font-bold text-[#09384E] truncate">
                        {entry.seaState}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[9px] uppercase text-[#53717F]">
                        <Gauge className="h-2.5 w-2.5" /> Baro / NM
                      </div>
                      <div className="font-bold text-[#09384E] truncate">
                        {entry.barometerHpa} hPa &bull; {entry.cumulativeNM} NM
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-[#4A6877]">
                      <strong className="text-[#09384E]">{entry.author}</strong>{' '}
                      <span className="text-[#6B8591]">&bull; {entry.role}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C6B2C]">
                        <Radio className="h-3 w-3" />
                        {entry.source}
                      </span>
                      {entry.logNumber !== 'QUEUED OFFLINE' && (
                        <button
                          type="button"
                          onClick={() => {
                            setShareCardDispatchId(entry.id);
                            setShareCardOpen(true);
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] hover:border-[#1B576E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          <Share2 className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                          <span>Share Card</span>
                        </button>
                      )}
                      {entry.portSlug && (
                        <Link
                          href={resolveDispatchPortHref(entry.portSlug)}
                          className="font-mono text-xs font-bold text-[#D84F29] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] rounded"
                        >
                          View Milestone &rarr;
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {shareCardOpen && (
        <PassageDispatchCardModal
          isOpen={shareCardOpen}
          onClose={() => setShareCardOpen(false)}
          dispatches={dispatches}
          initialVoyageId={shareCardInitialVoyageId}
          initialDispatchId={shareCardDispatchId}
        />
      )}
    </section>
  );
}
