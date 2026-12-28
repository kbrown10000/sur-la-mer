'use client';

import { FormEvent, useCallback, useEffect, useId, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Crosshair,
  Loader2,
  Navigation,
  Radio,
  RefreshCw,
  Satellite,
  Send,
  Settings2,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import PassageDispatchCardModal from '@/components/logbook/PassageDispatchCardModal';
import ChartSelect from '@/components/shared/ChartSelect';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import { parseFormattedCoords } from '@/lib/globe-geojson';
import { formatDDM } from '@/lib/nautical-gpx';
import {
  enqueueOfflineMutation,
  isBrowserOffline,
  isNetworkFailureError,
} from '@/lib/offline-queue';
import type { DispatchCategory } from '@/types/logbook';
import type {
  LiveTrackerSnapshot,
  TrackerFeedProvider,
  VesselOperationalStatus,
} from '@/types/tracker';

interface SkipperFeedRow {
  provider: TrackerFeedProvider;
  enabled: boolean;
  activeVoyageId: string;
  lastSyncedAt: string | null;
  lastSyncStatus: string | null;
  configured: boolean;
  feedUrl: string | null;
  vesselMmsi: string | null;
}

const PROVIDER_LABELS: Record<
  TrackerFeedProvider,
  { name: string; hostsHint: string; placeholder: string }
> = {
  'garmin-inreach': {
    name: 'Garmin inReach MapShare KML',
    hostsHint: 'share.garmin.com · explore.garmin.com · us0-share.inreach.garmin.com',
    placeholder: 'https://share.garmin.com/Feed/Share/SVSurLaMer',
  },
  predictwind: {
    name: 'PredictWind GPS Tracking',
    hostsHint: 'forecast.predictwind.com · tracking.predictwind.com',
    placeholder: 'https://forecast.predictwind.com/tracking/data/SVSurLaMer.json',
  },
  ais: {
    name: 'AIS VesselFinder Feed (Optional)',
    hostsHint: 'api.vesselfinder.com',
    placeholder: 'https://api.vesselfinder.com/vessels?userkey=...',
  },
};

const VOYAGE_OPTIONS = [
  { id: FLAGSHIP_VOYAGE_ID, label: 'Flagship: Santa Barbara → Amalfi (9,350 NM)' },
  ...CURATED_VOYAGE_PRESETS.filter((p) => p.id !== FLAGSHIP_VOYAGE_ID).map((p) => ({
    id: p.id,
    label: p.shortTitle || p.title,
  })),
];

export default function SkipperTrackerPanel() {
  const { crew, openAuthModal } = useCrew();
  const isSkipper = Boolean(crew?.isSkipper);

  const [activeTab, setActiveTab] = useState<'checkin' | 'feeds'>('checkin');
  const [panelOpen, setPanelOpen] = useState<boolean>(false);
  const [dispatchCardOpen, setDispatchCardOpen] = useState<boolean>(false);

  // Public summary for non-skipper strip
  const [publicSnapshot, setPublicSnapshot] = useState<LiveTrackerSnapshot | null>(
    null
  );

  // Check-In Form State
  const [voyageId, setVoyageId] = useState<string>(FLAGSHIP_VOYAGE_ID);
  const [latInput, setLatInput] = useState<string>('34.4067');
  const [lonInput, setLonInput] = useState<string>('-119.6883');
  const [ddmInput, setDdmInput] = useState<string>('');
  const [vesselStatus, setVesselStatus] =
    useState<VesselOperationalStatus>('underway');
  const [sogKts, setSogKts] = useState<string>('6.8');
  const [cogDeg, setCogDeg] = useState<string>('152');
  const [twsKts, setTwsKts] = useState<string>('14');
  const [twdDeg, setTwdDeg] = useState<string>('305');
  const [barometerHpa, setBarometerHpa] = useState<string>('1017');
  const [locationLabel, setLocationLabel] = useState<string>(
    'Santa Barbara Channel'
  );
  const [note, setNote] = useState<string>('');
  const [publishToLogbook, setPublishToLogbook] = useState<boolean>(false);
  const [logbookTitle, setLogbookTitle] = useState<string>('');
  const [logbookCategory, setLogbookCategory] =
    useState<DispatchCategory>('passage-log');
  const [seaState, setSeaState] = useState<string>('3 ft NW swell');
  const [locating, setLocating] = useState<boolean>(false);
  const [submittingFix, setSubmittingFix] = useState<boolean>(false);
  const [checkinStatus, setCheckinStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // External Feed Sync State
  const [feeds, setFeeds] = useState<SkipperFeedRow[]>([]);
  const [selectedProvider, setSelectedProvider] =
    useState<TrackerFeedProvider>('garmin-inreach');
  const [feedUrl, setFeedUrl] = useState<string>('');
  const [vesselMmsi, setVesselMmsi] = useState<string>('');
  const [feedVoyageId, setFeedVoyageId] = useState<string>(FLAGSHIP_VOYAGE_ID);
  const [feedEnabled, setFeedEnabled] = useState<boolean>(false);
  const [savingFeed, setSavingFeed] = useState<boolean>(false);
  const [syncingFeeds, setSyncingFeeds] = useState<boolean>(false);
  const [feedStatus, setFeedStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const idPrefix = useId();

  const loadPublicSnapshot = useCallback(async () => {
    try {
      const res = await fetch('/api/tracker/live', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as LiveTrackerSnapshot;
      if (data.success) {
        setPublicSnapshot(data);
      }
    } catch {
      // Keep graceful default
    }
  }, []);

  const loadSkipperFeedConfigs = useCallback(async () => {
    if (!isSkipper) return;
    try {
      const res = await fetch('/api/tracker/sync', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        success: boolean;
        feeds?: SkipperFeedRow[];
      };
      if (data.success && Array.isArray(data.feeds)) {
        setFeeds(data.feeds);
      }
    } catch {
      // Keep graceful default
    }
  }, [isSkipper]);

  useEffect(() => {
    void loadPublicSnapshot();
    const handleRefresh = () => {
      void loadPublicSnapshot();
    };
    window.addEventListener('slm:tracker-updated', handleRefresh);
    return () => {
      window.removeEventListener('slm:tracker-updated', handleRefresh);
    };
  }, [loadPublicSnapshot]);

  useEffect(() => {
    if (isSkipper) {
      void loadSkipperFeedConfigs();
    }
  }, [isSkipper, loadSkipperFeedConfigs]);

  useEffect(() => {
    const found = feeds.find((f) => f.provider === selectedProvider);
    if (found) {
      setFeedUrl(found.feedUrl || '');
      setVesselMmsi(found.vesselMmsi || '');
      setFeedVoyageId(found.activeVoyageId || FLAGSHIP_VOYAGE_ID);
      setFeedEnabled(found.enabled);
    } else {
      setFeedUrl('');
      setVesselMmsi('');
      setFeedVoyageId(FLAGSHIP_VOYAGE_ID);
      setFeedEnabled(false);
    }
  }, [selectedProvider, feeds]);

  const handleUseDeviceGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCheckinStatus({
        type: 'error',
        text: 'Browser geolocation is not available on this device.',
      });
      return;
    }
    setLocating(true);
    setCheckinStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setLatInput(String(lat));
        setLonInput(String(lon));
        setDdmInput(formatDDM(lat, lon));
        if (typeof pos.coords.speed === 'number' && Number.isFinite(pos.coords.speed)) {
          setSogKts((pos.coords.speed * 1.94384).toFixed(1));
        }
        if (typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading)) {
          setCogDeg(String(Math.round(pos.coords.heading)));
        }
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setCheckinStatus({
          type: 'error',
          text: `Could not acquire GPS fix: ${err.message || 'permission denied'}.`,
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleParseDdm = (value: string) => {
    setDdmInput(value);
    const parsed = parseFormattedCoords(value);
    if (parsed) {
      setLatInput(String(parsed.lat));
      setLonInput(String(parsed.lon));
    }
  };

  const handleSubmitCheckin = async (e: FormEvent) => {
    e.preventDefault();
    setCheckinStatus(null);

    const lat = Number(latInput);
    const lon = Number(lonInput);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setCheckinStatus({
        type: 'error',
        text: 'Enter a valid latitude between -90 and 90.',
      });
      return;
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      setCheckinStatus({
        type: 'error',
        text: 'Enter a valid longitude between -180 and 180.',
      });
      return;
    }

    setSubmittingFix(true);
    const payload: Record<string, unknown> = {
      voyageId,
      lat,
      lon,
      vesselStatus,
      source: 'skipper-checkin',
      locationLabel: locationLabel.trim() || null,
      note: note.trim() || null,
      publishToLogbook,
    };
    if (sogKts.trim() !== '') payload.sogKts = Number(sogKts);
    if (cogDeg.trim() !== '') payload.cogDeg = Number(cogDeg);
    if (twsKts.trim() !== '') payload.twsKts = Number(twsKts);
    if (twdDeg.trim() !== '') payload.twdDeg = Number(twdDeg);
    if (barometerHpa.trim() !== '') payload.barometerHpa = Number(barometerHpa);

    if (publishToLogbook) {
      if (logbookTitle.trim().length >= 5) {
        payload.logbookTitle = logbookTitle.trim();
      }
      payload.logbookCategory = logbookCategory;
      if (seaState.trim().length >= 2) {
        payload.seaState = seaState.trim();
      }
    }

    const enqueueLocalCheckin = async () => {
      await enqueueOfflineMutation({
        kind: 'tracker-checkin',
        endpoint: '/api/tracker/positions',
        method: 'POST',
        payload,
        voyageId,
        label: locationLabel.trim()
          ? `Check-In: ${locationLabel.trim()}`
          : `Position Check-In (${lat.toFixed(3)}, ${lon.toFixed(3)})`,
      });
      setCheckinStatus({
        type: 'success',
        text: 'Position check-in queued offline (idempotent) — will auto-sync on reconnect.',
      });
      setNote('');
      setLogbookTitle('');
    };

    try {
      if (isBrowserOffline()) {
        await enqueueLocalCheckin();
        return;
      }

      const res = await fetch('/api/tracker/positions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
      };

      if (!res.ok || !json.success) {
        setCheckinStatus({
          type: 'error',
          text: json.message || 'Could not log position fix.',
        });
        return;
      }

      setCheckinStatus({
        type: 'success',
        text: json.message || 'Live vessel position logged.',
      });
      setNote('');
      setLogbookTitle('');
      void loadPublicSnapshot();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('slm:tracker-updated'));
      }
    } catch (err) {
      if (isBrowserOffline() || isNetworkFailureError(err)) {
        await enqueueLocalCheckin();
        return;
      }
      setCheckinStatus({
        type: 'error',
        text: 'Network error while submitting position check-in.',
      });
    } finally {
      setSubmittingFix(false);
    }
  };

  const handleSaveFeedConfig = async (e: FormEvent) => {
    e.preventDefault();
    setFeedStatus(null);
    setSavingFeed(true);
    try {
      const res = await fetch('/api/tracker/sync', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          feedUrl: feedUrl.trim() || null,
          vesselMmsi: selectedProvider === 'ais' ? vesselMmsi.trim() || null : null,
          activeVoyageId: feedVoyageId,
          enabled: feedEnabled,
        }),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !json.success) {
        setFeedStatus({
          type: 'error',
          text: json.message || 'Could not save feed settings.',
        });
        return;
      }
      setFeedStatus({
        type: 'success',
        text: json.message || 'Tracker feed configuration saved.',
      });
      await loadSkipperFeedConfigs();
      void loadPublicSnapshot();
    } catch {
      setFeedStatus({
        type: 'error',
        text: 'Network error while saving tracker feed configuration.',
      });
    } finally {
      setSavingFeed(false);
    }
  };

  const handleTriggerSync = async () => {
    setFeedStatus(null);
    setSyncingFeeds(true);
    try {
      const res = await fetch('/api/tracker/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !json.success) {
        setFeedStatus({
          type: 'error',
          text: json.message || 'External feed sync failed.',
        });
        return;
      }
      setFeedStatus({
        type: 'success',
        text: json.message || 'External feed sync completed.',
      });
      await loadSkipperFeedConfigs();
      void loadPublicSnapshot();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('slm:tracker-updated'));
      }
    } catch {
      setFeedStatus({
        type: 'error',
        text: 'Network error while triggering external tracker sync.',
      });
    } finally {
      setSyncingFeeds(false);
    }
  };

  const enabledFeedsCount =
    publicSnapshot?.feeds.filter((f) => f.enabled).length ?? 0;

  return (
    <section
      id="live-tracker-bridge"
      aria-label="Live boat tracker controls"
      className="border-b border-[#D4D7C5] bg-[#F2F4E7]"
    >
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                LIVE VESSEL TELEMETRY &amp; SATELLITE BRIDGE
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl sm:text-2xl uppercase tracking-[0.04em] text-[#09384E] leading-none">
                  Skipper Position Check-In &amp; Feed Sync
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#2D4E5E] tabular-nums">
                  <Satellite className="h-3 w-3 text-[#1B7A5E]" aria-hidden="true" />
                  <span>
                    {enabledFeedsCount > 0
                      ? `${enabledFeedsCount} Satellite Feed${enabledFeedsCount === 1 ? '' : 's'} Active`
                      : 'Garmin inReach & PredictWind Ready'}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDispatchCardOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#B08B4B] bg-[#F2F4E7] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] hover:bg-[#E3F0F0] hover:border-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <Share2 className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                <span>Share Dispatch Card</span>
              </button>

              {!isSkipper ? (
                <button
                  type="button"
                  onClick={() => openAuthModal()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#09384E] bg-[#09384E] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] hover:bg-[#0E465F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                  <span>Skipper Sign-In for Live Check-In</span>
                </button>
              ) : (
                <button
                  type="button"
                  aria-expanded={panelOpen}
                  onClick={() => setPanelOpen((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {panelOpen
                      ? 'Close Skipper Tracker Deck'
                      : 'Open Skipper Tracker Deck'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {isSkipper && panelOpen && (
            <div className="mt-4 border-t border-[#D4D7C5] pt-4 space-y-4">
              {/* Sub-mode Tab Switcher */}
              <div
                role="tablist"
                aria-label="Skipper tracker workspace"
                className="flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'checkin'}
                  onClick={() => setActiveTab('checkin')}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                    activeTab === 'checkin'
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Manual / Starlink Check-In</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'feeds'}
                  onClick={() => setActiveTab('feeds')}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                    activeTab === 'feeds'
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Garmin inReach &amp; PredictWind Feeds</span>
                </button>
              </div>

              {activeTab === 'checkin' ? (
                <form onSubmit={handleSubmitCheckin} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label
                        htmlFor={`${idPrefix}-voyage`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Active Voyage
                      </label>
                      <ChartSelect
                        id={`${idPrefix}-voyage`}
                        value={voyageId}
                        onChange={(e) => setVoyageId(e.target.value)}
                        selectSize="sm"
                        className="w-full"
                      >
                        {VOYAGE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </ChartSelect>
                    </div>

                    <div>
                      <label
                        htmlFor={`${idPrefix}-status`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Vessel Status
                      </label>
                      <ChartSelect
                        id={`${idPrefix}-status`}
                        value={vesselStatus}
                        onChange={(e) =>
                          setVesselStatus(e.target.value as VesselOperationalStatus)
                        }
                        selectSize="sm"
                        className="w-full"
                      >
                        <option value="underway">Underway</option>
                        <option value="anchored">Anchored</option>
                        <option value="moored">Moored / Marina</option>
                        <option value="hove-to">Hove-To</option>
                        <option value="pre-departure">Pre-Departure</option>
                      </ChartSelect>
                    </div>

                    <div>
                      <label
                        htmlFor={`${idPrefix}-ddm`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Paste DDM Coords (Optional)
                      </label>
                      <input
                        id={`${idPrefix}-ddm`}
                        type="text"
                        value={ddmInput}
                        onChange={(e) => handleParseDdm(e.target.value)}
                        placeholder="34°24.4′N, 119°41.3′W"
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={handleUseDeviceGps}
                        disabled={locating}
                        className="inline-flex w-full min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#1B576E] bg-[#E3F0F0] hover:bg-[#CBE3E6] px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                      >
                        {locating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Crosshair className="h-3.5 w-3.5 text-[#1B7A5E]" aria-hidden="true" />
                        )}
                        <span>{locating ? 'Locating…' : 'Use Device GPS'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
                    <div>
                      <label
                        htmlFor={`${idPrefix}-lat`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Lat (DD)
                      </label>
                      <input
                        id={`${idPrefix}-lat`}
                        type="number"
                        step="0.0001"
                        min={-90}
                        max={90}
                        required
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${idPrefix}-lon`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Lon (DD)
                      </label>
                      <input
                        id={`${idPrefix}-lon`}
                        type="number"
                        step="0.0001"
                        min={-180}
                        max={180}
                        required
                        value={lonInput}
                        onChange={(e) => setLonInput(e.target.value)}
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${idPrefix}-sog`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        SOG (kts)
                      </label>
                      <input
                        id={`${idPrefix}-sog`}
                        type="number"
                        step="0.1"
                        min={0}
                        max={40}
                        value={sogKts}
                        onChange={(e) => setSogKts(e.target.value)}
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${idPrefix}-cog`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        COG (°T)
                      </label>
                      <input
                        id={`${idPrefix}-cog`}
                        type="number"
                        step="1"
                        min={0}
                        max={360}
                        value={cogDeg}
                        onChange={(e) => setCogDeg(e.target.value)}
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${idPrefix}-tws`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        TWS (kts)
                      </label>
                      <input
                        id={`${idPrefix}-tws`}
                        type="number"
                        step="0.5"
                        min={0}
                        max={120}
                        value={twsKts}
                        onChange={(e) => setTwsKts(e.target.value)}
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${idPrefix}-twd`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        TWD (°T)
                      </label>
                      <input
                        id={`${idPrefix}-twd`}
                        type="number"
                        step="1"
                        min={0}
                        max={360}
                        value={twdDeg}
                        onChange={(e) => setTwdDeg(e.target.value)}
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${idPrefix}-baro`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Baro (hPa)
                      </label>
                      <input
                        id={`${idPrefix}-baro`}
                        type="number"
                        step="0.5"
                        min={870}
                        max={1080}
                        value={barometerHpa}
                        onChange={(e) => setBarometerHpa(e.target.value)}
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`${idPrefix}-label`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Location Label
                      </label>
                      <input
                        id={`${idPrefix}-label`}
                        type="text"
                        maxLength={100}
                        value={locationLabel}
                        onChange={(e) => setLocationLabel(e.target.value)}
                        placeholder="e.g. 42 NM W of Cabo San Lucas"
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${idPrefix}-note`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Cockpit Note (Optional)
                      </label>
                      <input
                        id={`${idPrefix}-note`}
                        type="text"
                        maxLength={400}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Full main + jib on starboard tack, dolphins off the bow."
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                  </div>

                  {/* Linked Captain's Logbook Option */}
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-3">
                    <label
                      htmlFor={`${idPrefix}-publog`}
                      className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#09384E]"
                    >
                      <input
                        id={`${idPrefix}-publog`}
                        type="checkbox"
                        checked={publishToLogbook}
                        onChange={(e) => setPublishToLogbook(e.target.checked)}
                        className="h-4 w-4 rounded border-[#8C6B2C] accent-[#09384E]"
                      />
                      <span>Also publish geo-pinned entry to Captain&apos;s Logbook</span>
                    </label>

                    {publishToLogbook && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label
                            htmlFor={`${idPrefix}-logtitle`}
                            className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                          >
                            Logbook Headline
                          </label>
                          <input
                            id={`${idPrefix}-logtitle`}
                            type="text"
                            maxLength={120}
                            value={logbookTitle}
                            onChange={(e) => setLogbookTitle(e.target.value)}
                            placeholder="Optional custom headline"
                            className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`${idPrefix}-logcat`}
                            className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                          >
                            Category
                          </label>
                          <ChartSelect
                            id={`${idPrefix}-logcat`}
                            value={logbookCategory}
                            onChange={(e) =>
                              setLogbookCategory(e.target.value as DispatchCategory)
                            }
                            selectSize="sm"
                            className="w-full"
                          >
                            <option value="passage-log">Passage Log</option>
                            <option value="harbor-dispatch">Harbor Dispatch</option>
                            <option value="route-weather">Route &amp; Weather</option>
                            <option value="refit-prep">Refit &amp; Prep</option>
                            <option value="crew-sundowners">Crew &amp; Sundowners</option>
                          </ChartSelect>
                        </div>
                        <div>
                          <label
                            htmlFor={`${idPrefix}-seastate`}
                            className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                          >
                            Sea State
                          </label>
                          <input
                            id={`${idPrefix}-seastate`}
                            type="text"
                            maxLength={50}
                            value={seaState}
                            onChange={(e) => setSeaState(e.target.value)}
                            className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div aria-live="polite" className="min-w-0 flex-1">
                      {checkinStatus && (
                        <p
                          role={checkinStatus.type === 'error' ? 'alert' : 'status'}
                          className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold ${
                            checkinStatus.type === 'success'
                              ? 'text-[#145F49]'
                              : 'text-[#D84F29]'
                          }`}
                        >
                          {checkinStatus.type === 'success' && (
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{checkinStatus.text}</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={submittingFix}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FAFBF4] shadow-sm transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                    >
                      {submittingFix ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{submittingFix ? 'Logging Fix…' : 'Log Live Position'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSaveFeedConfig} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label
                        htmlFor={`${idPrefix}-provider`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Satellite / AIS Provider
                      </label>
                      <ChartSelect
                        id={`${idPrefix}-provider`}
                        value={selectedProvider}
                        onChange={(e) =>
                          setSelectedProvider(e.target.value as TrackerFeedProvider)
                        }
                        selectSize="sm"
                        className="w-full"
                      >
                        <option value="garmin-inreach">Garmin inReach MapShare KML</option>
                        <option value="predictwind">PredictWind GPS JSON / KML</option>
                        <option value="ais">AIS VesselFinder (Optional)</option>
                      </ChartSelect>
                    </div>

                    <div>
                      <label
                        htmlFor={`${idPrefix}-feedvoyage`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        Target Voyage
                      </label>
                      <ChartSelect
                        id={`${idPrefix}-feedvoyage`}
                        value={feedVoyageId}
                        onChange={(e) => setFeedVoyageId(e.target.value)}
                        selectSize="sm"
                        className="w-full"
                      >
                        {VOYAGE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </ChartSelect>
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        aria-pressed={feedEnabled}
                        onClick={() => setFeedEnabled((v) => !v)}
                        className={`inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          feedEnabled
                            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                            : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            feedEnabled ? 'bg-[#1B7A5E]' : 'bg-[#8C6B2C]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{feedEnabled ? 'Auto-Sync Enabled' : 'Auto-Sync Paused'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`${idPrefix}-feedurl`}
                        className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                      >
                        HTTPS Feed URL ({PROVIDER_LABELS[selectedProvider].name})
                      </label>
                      <input
                        id={`${idPrefix}-feedurl`}
                        type="url"
                        maxLength={500}
                        value={feedUrl}
                        onChange={(e) => setFeedUrl(e.target.value)}
                        placeholder={PROVIDER_LABELS[selectedProvider].placeholder}
                        className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                      <p className="mt-1 font-mono text-[10px] text-[#53717F]">
                        Allowed HTTPS hosts: {PROVIDER_LABELS[selectedProvider].hostsHint}
                      </p>
                    </div>

                    {selectedProvider === 'ais' && (
                      <div>
                        <label
                          htmlFor={`${idPrefix}-mmsi`}
                          className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]"
                        >
                          Vessel MMSI (9 digits)
                        </label>
                        <input
                          id={`${idPrefix}-mmsi`}
                          type="text"
                          inputMode="numeric"
                          maxLength={9}
                          value={vesselMmsi}
                          onChange={(e) => setVesselMmsi(e.target.value)}
                          placeholder="368000000"
                          className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                        />
                      </div>
                    )}
                  </div>

                  {/* Configured Feed Status Summary */}
                  {feeds.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {feeds.map((f) => (
                        <div
                          key={f.provider}
                          className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E]">
                              {f.provider}
                            </span>
                            <span
                              className={`font-mono text-[10px] font-bold uppercase ${
                                f.enabled ? 'text-[#145F49]' : 'text-[#53717F]'
                              }`}
                            >
                              {f.enabled ? 'Active' : 'Paused'}
                            </span>
                          </div>
                          <p className="font-mono text-[10px] text-[#53717F] truncate tabular-nums">
                            {f.lastSyncedAt
                              ? `Last sync: ${new Date(f.lastSyncedAt).toUTCString()}`
                              : 'Not synced yet'}
                          </p>
                          {f.lastSyncStatus && (
                            <p className="text-[11px] text-[#2D4E5E] line-clamp-2">
                              {f.lastSyncStatus}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div aria-live="polite" className="min-w-0 flex-1">
                      {feedStatus && (
                        <p
                          role={feedStatus.type === 'error' ? 'alert' : 'status'}
                          className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold ${
                            feedStatus.type === 'success'
                              ? 'text-[#145F49]'
                              : 'text-[#D84F29]'
                          }`}
                        >
                          {feedStatus.type === 'success' && (
                            <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{feedStatus.text}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={savingFeed}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#09384E] bg-[#09384E] hover:bg-[#0E465F] px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                      >
                        {savingFeed ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                        )}
                        <span>{savingFeed ? 'Saving…' : 'Save Feed Config'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={syncingFeeds}
                        onClick={handleTriggerSync}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1B7A5E] hover:bg-[#145F49] px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B7A5E] focus-visible:ring-offset-2"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${syncingFeeds ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>
                          {syncingFeeds
                            ? 'Syncing…'
                            : 'Sync Garmin inReach / PredictWind'}
                        </span>
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {dispatchCardOpen && (
        <PassageDispatchCardModal
          isOpen={dispatchCardOpen}
          onClose={() => setDispatchCardOpen(false)}
          snapshot={publicSnapshot}
          initialVoyageId={publicSnapshot?.voyageId || voyageId}
        />
      )}
    </section>
  );
}
