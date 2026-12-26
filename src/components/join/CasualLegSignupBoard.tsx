'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Anchor,
  ArrowRight,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Flag,
  Heart,
  Lock,
  LogIn,
  RefreshCw,
  Sailboat,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import HostedLegModal, {
  type HostedLegOption,
} from '@/components/join/HostedLegModal';
import HostedLegsSpotlight from '@/components/join/HostedLegsSpotlight';
import {
  SEEDED_LEG_HOSTS,
  buildHostedLegShareMessage,
  getLegHostThemeMeta,
} from '@/data/leg-hosts';
import { getAlternateRouteStory } from '@/data/network/alternate-route-stories';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import {
  CURATED_VOYAGE_PRESETS,
  resolveKnownVoyageById,
} from '@/data/network/voyage-presets';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import {
  adaptVoyageToJoinableLegs,
  type JoinableVoyageLeg,
} from '@/lib/voyage-leg-adapter';
import type { SavedScenarioSummary } from '@/components/voyages/VoyageModelerClient';
import type { LegHostRecord, LegHostsResponse } from '@/types/leg-hosts';
import type {
  CrewProfile,
  LegParticipationRole,
  LegRegistrationRecord,
  LegRegistrationsResponse,
  LegRegistrationStatus,
} from '@/types/crew';
import type { OceanSector, SailorPassage } from '@/types/passages';
import type { CanonicalPortSlug } from '@/types/ports';
import type {
  VoyageRouteTally,
  VoyageScenario,
  VoyageVotesResponse,
} from '@/types/routing';
import type { ParticipationType } from '@/types/rsvp';

export interface ActiveVoyageInfo {
  id: string;
  title: string;
  isFlagship: boolean;
}

export interface CasualLegSignupBoardProps {
  initialPortSlug?: CanonicalPortSlug | null;
  initialLegParam?: string | null;
  initialParticipationType?: ParticipationType | null;
  initialVoyageId?: string | null;
  onActiveVoyageChange?: (info: ActiveVoyageInfo) => void;
  onRegistrationsUpdated?: () => void;
}

interface LegEditorDraft {
  participationRole: LegParticipationRole;
  partySize: number;
  note: string;
}

const ROLE_OPTIONS: { value: LegParticipationRole; label: string; short: string }[] = [
  { value: 'sail_crew', label: 'Sailing Crew', short: 'Sail Crew' },
  { value: 'meet_at_anchor', label: 'Meet at Anchor', short: 'At Anchor' },
  { value: 'both', label: 'Both / Flexible', short: 'Both' },
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SECTOR_TABS: { id: 'all' | OceanSector; label: string }[] = [
  { id: 'all', label: 'All 11 Legs' },
  { id: 'pacific-coastal', label: 'Pacific' },
  { id: 'caribbean', label: 'Caribbean' },
  { id: 'atlantic-bluewater', label: 'Atlantic' },
  { id: 'mediterranean', label: 'Mediterranean' },
];

function mapParticipationTypeToRole(
  type: ParticipationType | null | undefined
): LegParticipationRole {
  if (type === 'sail_leg') return 'sail_crew';
  if (type === 'port_visit') return 'meet_at_anchor';
  return 'both';
}

function resolveHighlightedLegNumber(
  initialPortSlug?: CanonicalPortSlug | null,
  initialLegParam?: string | null
): number | null {
  if (initialLegParam) {
    const trimmed = initialLegParam.trim().toLowerCase();
    const match = SAILOR_PASSAGES.find(
      (p) => p.id.toLowerCase() === trimmed || String(p.legNumber) === trimmed
    );
    if (match) return match.legNumber;
  }
  if (initialPortSlug) {
    if (initialPortSlug === 'santa-barbara') return 1;
    const match = SAILOR_PASSAGES.find((p) => p.joinPortSlug === initialPortSlug);
    if (match) return match.legNumber;
  }
  return null;
}

function getInitials(displayName: string, handle: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || handle || 'C').slice(0, 2).toUpperCase();
}

function getRoleShortLabel(role: LegParticipationRole): string {
  return ROLE_OPTIONS.find((r) => r.value === role)?.short ?? 'Both';
}

function savedToVoyageScenario(saved: SavedScenarioSummary): VoyageScenario {
  return {
    id: saved.id,
    slug: saved.slug,
    title: saved.title,
    tagline: saved.description || `Pitched by @${saved.authorHandle}`,
    vesselProfileId: saved.vesselProfileId || 'jeanneau-so-49',
    originNodeId: saved.originNodeId,
    destinationNodeId: saved.destinationNodeId,
    defaultStartDateIso: saved.startDate,
    corridorRefs: saved.corridorRefs,
    layovers: saved.layovers,
    bounds: { lonMin: -125, lonMax: 20, latMin: 5, latMax: 55 },
  };
}

export default function CasualLegSignupBoard({
  initialPortSlug,
  initialLegParam,
  initialParticipationType,
  initialVoyageId,
  onActiveVoyageChange,
  onRegistrationsUpdated,
}: CasualLegSignupBoardProps) {
  const { crew, isLoading: crewLoading, openAuthModal, refreshCrew } = useCrew();
  const defaultRole = useMemo(
    () => mapParticipationTypeToRole(initialParticipationType),
    [initialParticipationType]
  );

  const [activeVoyageId, setActiveVoyageId] = useState<string>(() => {
    const clean = initialVoyageId?.trim();
    return clean && clean.length > 0 ? clean : FLAGSHIP_VOYAGE_ID;
  });
  const [savedScenarios, setSavedScenarios] = useState<SavedScenarioSummary[]>([]);
  const [savedScenariosLoaded, setSavedScenariosLoaded] = useState(false);
  const [routeTallies, setRouteTallies] = useState<Record<string, VoyageRouteTally>>({});

  const activeScenario: VoyageScenario = useMemo(() => {
    const known = resolveKnownVoyageById(activeVoyageId);
    if (known) return known;
    const saved = savedScenarios.find(
      (s) => s.id === activeVoyageId || s.slug === activeVoyageId
    );
    if (saved) return savedToVoyageScenario(saved);
    return CURATED_VOYAGE_PRESETS[0];
  }, [activeVoyageId, savedScenarios]);

  const isPendingSavedUuid = useMemo(
    () =>
      !savedScenariosLoaded &&
      UUID_REGEX.test(activeVoyageId) &&
      !savedScenarios.some((s) => s.id === activeVoyageId),
    [savedScenariosLoaded, activeVoyageId, savedScenarios]
  );

  const isFlagshipActive =
    !isPendingSavedUuid && activeScenario.id === FLAGSHIP_VOYAGE_ID;

  const effectiveVoyageId = useMemo(() => {
    const known = resolveKnownVoyageById(activeVoyageId);
    if (known) return known.id;
    const saved = savedScenarios.find(
      (s) => s.id === activeVoyageId || s.slug === activeVoyageId
    );
    if (saved) return saved.id;
    if (isPendingSavedUuid) return activeVoyageId;
    return activeScenario.id;
  }, [activeVoyageId, savedScenarios, isPendingSavedUuid, activeScenario.id]);

  const adaptedAlternateData = useMemo(() => {
    if (isFlagshipActive) return null;
    if (activeScenario.id === FLAGSHIP_VOYAGE_ID) return null;
    return adaptVoyageToJoinableLegs(activeScenario);
  }, [isFlagshipActive, activeScenario]);

  const alternateLegs: JoinableVoyageLeg[] = useMemo(
    () => adaptedAlternateData?.legs ?? [],
    [adaptedAlternateData]
  );

  useEffect(() => {
    const story = getAlternateRouteStory(activeScenario);
    onActiveVoyageChange?.({
      id: activeScenario.id,
      title: story.shortTitle,
      isFlagship: activeScenario.id === FLAGSHIP_VOYAGE_ID,
    });
  }, [activeScenario, onActiveVoyageChange]);

  const switcherOptions = useMemo(() => {
    const options: Array<{ id: string; label: string; isFlagship: boolean; isCustom?: boolean }> =
      CURATED_VOYAGE_PRESETS.map((preset) => {
        const story = getAlternateRouteStory(preset);
        return {
          id: preset.id,
          label: story.shortTitle,
          isFlagship: Boolean(preset.isFlagship),
        };
      });

    const knownActive = resolveKnownVoyageById(activeVoyageId);
    if (knownActive && !options.some((o) => o.id === knownActive.id)) {
      options.push({
        id: knownActive.id,
        label: getAlternateRouteStory(knownActive).shortTitle,
        isFlagship: false,
      });
    }

    for (const saved of savedScenarios.slice(0, 6)) {
      if (!options.some((o) => o.id === saved.id)) {
        options.push({
          id: saved.id,
          label: saved.title,
          isFlagship: false,
          isCustom: true,
        });
      }
    }

    return options;
  }, [activeVoyageId, savedScenarios]);

  const highlightedLegNumber = useMemo(() => {
    if (isFlagshipActive) {
      return resolveHighlightedLegNumber(initialPortSlug, initialLegParam);
    }
    if (initialLegParam && /^\d+$/.test(initialLegParam)) {
      const n = Number(initialLegParam);
      if (n >= 1 && n <= Math.max(1, alternateLegs.length)) {
        return n;
      }
    }
    return null;
  }, [isFlagshipActive, initialPortSlug, initialLegParam, alternateLegs.length]);

  const [registrations, setRegistrations] = useState<LegRegistrationRecord[]>([]);
  const [loadingRegs, setLoadingRegs] = useState(true);
  const [legHosts, setLegHosts] = useState<LegHostRecord[]>(() =>
    isFlagshipActive ? SEEDED_LEG_HOSTS : []
  );
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [hostModalLeg, setHostModalLeg] = useState<number>(1);
  const [copiedHostLeg, setCopiedHostLeg] = useState<number | null>(null);
  const [sectorFilter, setSectorFilter] = useState<'all' | OceanSector>('all');
  const [expandedLeg, setExpandedLeg] = useState<number | null>(highlightedLegNumber);
  const [busyLeg, setBusyLeg] = useState<number | null>(null);
  const [confirmingKey, setConfirmingKey] = useState<string | null>(null);

  // Per-leg inline draft edits keyed by legNumber
  const [draftsByLeg, setDraftsByLeg] = useState<Record<number, LegEditorDraft>>({});

  // Single optional private note to Kevin & Jeff (saved via PUT /api/legs/registrations)
  const [privateNoteDraft, setPrivateNoteDraft] = useState('');
  const [savingPrivateNote, setSavingPrivateNote] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch('/api/voyages/scenarios', { signal: controller.signal, cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/voyages/votes', { signal: controller.signal, cache: 'no-store' })
        .then((r) => (r.ok ? (r.json() as Promise<VoyageVotesResponse>) : null))
        .catch(() => null),
    ]).then(([scenData, votesData]) => {
      if (controller.signal.aborted) return;
      if (Array.isArray(scenData?.scenarios)) {
        setSavedScenarios(scenData.scenarios);
      }
      if (votesData?.success && votesData.tallies) {
        setRouteTallies(votesData.tallies);
      }
      setSavedScenariosLoaded(true);
    });
    return () => controller.abort();
  }, []);

  const activeVoyageIdRef = useRef(effectiveVoyageId);
  const sessionEpochRef = useRef(0);
  if (activeVoyageIdRef.current !== effectiveVoyageId) {
    activeVoyageIdRef.current = effectiveVoyageId;
    sessionEpochRef.current += 1;
  }
  const regsRequestIdRef = useRef(0);
  const hostsRequestIdRef = useRef(0);

  const loadRegistrations = useCallback(
    async (signal?: AbortSignal) => {
      const targetVoyageId = effectiveVoyageId;
      const requestEpoch = sessionEpochRef.current;
      const requestId = ++regsRequestIdRef.current;
      try {
        setLoadingRegs(true);
        const res = await fetch(
          `/api/legs/registrations?voyageId=${encodeURIComponent(targetVoyageId)}`,
          { cache: 'no-store', signal }
        );
        if (
          !res.ok ||
          signal?.aborted ||
          activeVoyageIdRef.current !== targetVoyageId ||
          sessionEpochRef.current !== requestEpoch ||
          regsRequestIdRef.current !== requestId
        ) {
          return;
        }
        const data = (await res.json()) as LegRegistrationsResponse;
        if (
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          regsRequestIdRef.current === requestId &&
          data.success &&
          Array.isArray(data.registrations)
        ) {
          setRegistrations(data.registrations);
        }
      } catch {
        // Keep current registrations on transient error or abort
      } finally {
        if (
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          regsRequestIdRef.current === requestId
        ) {
          setLoadingRegs(false);
        }
      }
    },
    [effectiveVoyageId]
  );

  const loadLegHosts = useCallback(
    async (signal?: AbortSignal) => {
      const targetVoyageId = effectiveVoyageId;
      const requestEpoch = sessionEpochRef.current;
      const requestId = ++hostsRequestIdRef.current;
      try {
        const res = await fetch(
          `/api/legs/hosts?voyageId=${encodeURIComponent(targetVoyageId)}`,
          { cache: 'no-store', signal }
        );
        if (
          !res.ok ||
          signal?.aborted ||
          activeVoyageIdRef.current !== targetVoyageId ||
          sessionEpochRef.current !== requestEpoch ||
          hostsRequestIdRef.current !== requestId
        ) {
          return;
        }
        const data = (await res.json()) as LegHostsResponse;
        if (
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          hostsRequestIdRef.current === requestId &&
          data.success &&
          Array.isArray(data.hosts)
        ) {
          setLegHosts(data.hosts);
        }
      } catch {
        // Keep current leg hosts on transient error or abort
      }
    },
    [effectiveVoyageId]
  );

  useEffect(() => {
    setRegistrations([]);
    setLegHosts(isFlagshipActive ? SEEDED_LEG_HOSTS : []);
    setBusyLeg(null);
    setConfirmingKey(null);
    setSavingPrivateNote(false);
  }, [effectiveVoyageId, isFlagshipActive]);

  useEffect(() => {
    const controller = new AbortController();
    void loadRegistrations(controller.signal);
    void loadLegHosts(controller.signal);
    return () => controller.abort();
  }, [loadRegistrations, loadLegHosts, crew?.id]);

  const hostsByLeg = useMemo(() => {
    const map = new Map<number, LegHostRecord>();
    for (const host of legHosts) {
      map.set(host.legNumber, host);
    }
    return map;
  }, [legHosts]);

  const activeVoyageShortTitle = useMemo(
    () => getAlternateRouteStory(activeScenario).shortTitle,
    [activeScenario]
  );

  const activeHostedLegOptions: HostedLegOption[] = useMemo(() => {
    if (isFlagshipActive) {
      return SAILOR_PASSAGES.map((p) => ({
        legNumber: p.legNumber,
        shortTitle: p.shortTitle,
        windowLabel: p.plannedWindowLabel,
        corridorId: null,
      }));
    }
    return alternateLegs.map((leg) => ({
      legNumber: leg.legNumber,
      shortTitle: leg.shortTitle,
      windowLabel: `${leg.departDateLabel} – ${leg.arriveDateLabel}`,
      corridorId: leg.corridorId,
    }));
  }, [isFlagshipActive, alternateLegs]);

  const activeLegLabelsByNumber = useMemo(() => {
    const map = new Map<number, string>();
    for (const opt of activeHostedLegOptions) {
      map.set(opt.legNumber, `${opt.shortTitle} · ${opt.windowLabel}`);
    }
    return map;
  }, [activeHostedLegOptions]);

  const handleOpenHostModal = (targetLeg: number) => {
    setHostModalLeg(targetLeg);
    setHostModalOpen(true);
  };

  const handleJumpToLeg = (targetLeg: number) => {
    if (isFlagshipActive) {
      setSectorFilter('all');
    }
    setExpandedLeg(targetLeg);
    setTimeout(() => {
      const el = document.getElementById(`leg-card-${targetLeg}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
  };

  const handleCopyHostedLegInvite = async (host: LegHostRecord, legLabel?: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
    const text = buildHostedLegShareMessage(
      host,
      origin,
      legLabel ?? activeLegLabelsByNumber.get(host.legNumber)
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedHostLeg(host.legNumber);
      setTimeout(() => setCopiedHostLeg(null), 2200);
    } catch {
      setCopiedHostLeg(null);
    }
  };

  useEffect(() => {
    setPrivateNoteDraft(crew?.privateNote ?? '');
  }, [crew?.privateNote, crew?.id]);

  const handleSelectVoyage = (nextId: string) => {
    if (nextId === activeVoyageId) return;
    setActiveVoyageId(nextId);
    setExpandedLeg(null);
    setDraftsByLeg({});
    setFeedback(null);
  };

  // Group registrations by legNumber (supports flagship 11 legs or any alternate route length)
  const regsByLeg = useMemo(() => {
    const map = new Map<number, LegRegistrationRecord[]>();
    if (isFlagshipActive) {
      for (const p of SAILOR_PASSAGES) {
        map.set(p.legNumber, []);
      }
    } else {
      for (const leg of alternateLegs) {
        map.set(leg.legNumber, []);
      }
    }
    for (const reg of registrations) {
      const list = map.get(reg.legNumber);
      if (list) list.push(reg);
      else map.set(reg.legNumber, [reg]);
    }
    return map;
  }, [registrations, isFlagshipActive, alternateLegs]);

  // Current signed-in crew member's registrations keyed by legNumber
  const myRegsByLeg = useMemo(() => {
    const map = new Map<number, LegRegistrationRecord>();
    if (!crew) return map;
    for (const reg of registrations) {
      if (reg.crewId === crew.id) {
        map.set(reg.legNumber, reg);
      }
    }
    return map;
  }, [registrations, crew]);

  const myLegNumbers = useMemo(
    () => Array.from(myRegsByLeg.keys()).sort((a, b) => a - b),
    [myRegsByLeg]
  );

  const getDraftForLeg = useCallback(
    (legNumber: number): LegEditorDraft => {
      const existingDraft = draftsByLeg[legNumber];
      if (existingDraft) return existingDraft;
      const myReg = myRegsByLeg.get(legNumber);
      if (myReg) {
        return {
          participationRole: myReg.participationRole,
          partySize: myReg.partySize,
          note: myReg.note || '',
        };
      }
      return {
        participationRole: defaultRole,
        partySize: 1,
        note: '',
      };
    },
    [draftsByLeg, myRegsByLeg, defaultRole]
  );

  const updateDraftForLeg = (
    legNumber: number,
    patch: Partial<LegEditorDraft>
  ) => {
    setDraftsByLeg((prev) => ({
      ...prev,
      [legNumber]: {
        ...getDraftForLeg(legNumber),
        ...patch,
      },
    }));
  };

  const upsertLegRegistration = useCallback(
    async (
      legNumber: number,
      targetStatus: LegRegistrationStatus,
      overrideDraft?: LegEditorDraft,
      overridePrivateNote?: string,
      actingCrew?: CrewProfile,
      corridorId?: string | null
    ) => {
      const effectiveCrew = actingCrew ?? crew;
      if (!effectiveCrew) return;

      const targetVoyageId = effectiveVoyageId;
      const requestEpoch = sessionEpochRef.current;
      const draft = overrideDraft ?? getDraftForLeg(legNumber);

      setBusyLeg(legNumber);
      setFeedback(null);

      try {
        const res = await fetch('/api/legs/registrations', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            voyageId: targetVoyageId,
            ...(corridorId ? { corridorId } : {}),
            legNumber,
            status: targetStatus,
            participationRole: draft.participationRole,
            partySize: draft.partySize,
            note: draft.note.trim(),
            ...(overridePrivateNote !== undefined
              ? { privateNote: overridePrivateNote }
              : {}),
          }),
        });
        const data = (await res.json()) as LegRegistrationsResponse;
        if (
          activeVoyageIdRef.current !== targetVoyageId ||
          sessionEpochRef.current !== requestEpoch
        ) {
          return;
        }
        if (!res.ok || !data.success || !data.registration) {
          setFeedback({
            type: 'error',
            text: data.message || `Could not update Leg ${legNumber} right now.`,
          });
          return;
        }

        const saved = data.registration;
        setRegistrations((prev) => {
          const withoutSame = prev.filter(
            (r) => !(r.crewId === saved.crewId && r.legNumber === saved.legNumber)
          );
          return [saved, ...withoutSame];
        });
        setDraftsByLeg((prev) => ({
          ...prev,
          [legNumber]: {
            participationRole: saved.participationRole,
            partySize: saved.partySize,
            note: saved.note || '',
          },
        }));
        setFeedback({
          type: 'success',
          text:
            targetStatus === 'maybe'
              ? `Marked you as Maybe for Leg ${legNumber}. Tweak your role or note anytime.`
              : `You're in for Leg ${legNumber}! Added to the live voyage manifest.`,
        });
        void refreshCrew();
        onRegistrationsUpdated?.();
      } catch {
        if (
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch
        ) {
          setFeedback({
            type: 'error',
            text: 'Network error saving your leg signup. Please try again.',
          });
        }
      } finally {
        if (
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch
        ) {
          setBusyLeg((prev) => (prev === legNumber ? null : prev));
        }
      }
    },
    [crew, effectiveVoyageId, getDraftForLeg, refreshCrew, onRegistrationsUpdated]
  );

  const handleQuickStatusClick = (
    passage: SailorPassage,
    targetStatus: 'in' | 'maybe'
  ) => {
    if (!crew) {
      openAuthModal({
        mode: 'signup',
        reason: `Create your crew handle (or sign in) to mark "${targetStatus === 'in' ? 'In!' : 'Maybe'}" on Leg ${passage.legNumber}: ${passage.shortTitle}.`,
        onAuthenticated: (authenticatedCrew) => {
          void upsertLegRegistration(
            passage.legNumber,
            targetStatus,
            undefined,
            undefined,
            authenticatedCrew
          );
        },
      });
      return;
    }

    const existing = myRegsByLeg.get(passage.legNumber);
    // Preserve confirmed status if user clicks In! while already confirmed
    const effectiveStatus: LegRegistrationStatus =
      targetStatus === 'in' && existing?.status === 'confirmed'
        ? 'confirmed'
        : targetStatus;

    void upsertLegRegistration(passage.legNumber, effectiveStatus);
  };

  const handleQuickAlternateStatusClick = (
    leg: JoinableVoyageLeg,
    targetStatus: 'in' | 'maybe'
  ) => {
    if (!crew) {
      openAuthModal({
        mode: 'signup',
        reason: `Create your crew handle (or sign in) to mark "${targetStatus === 'in' ? 'In!' : 'Maybe'}" on Leg ${leg.legNumber}: ${leg.shortTitle}.`,
        onAuthenticated: (authenticatedCrew) => {
          void upsertLegRegistration(
            leg.legNumber,
            targetStatus,
            undefined,
            undefined,
            authenticatedCrew,
            leg.corridorId
          );
        },
      });
      return;
    }

    const existing = myRegsByLeg.get(leg.legNumber);
    const effectiveStatus: LegRegistrationStatus =
      targetStatus === 'in' && existing?.status === 'confirmed'
        ? 'confirmed'
        : targetStatus;

    void upsertLegRegistration(
      leg.legNumber,
      effectiveStatus,
      undefined,
      undefined,
      undefined,
      leg.corridorId
    );
  };

  const handleClearLeg = async (legNumber: number) => {
    if (!crew) return;
    const targetVoyageId = effectiveVoyageId;
    const requestEpoch = sessionEpochRef.current;
    setBusyLeg(legNumber);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/legs/registrations?voyageId=${encodeURIComponent(targetVoyageId)}&leg=${legNumber}`,
        {
          method: 'DELETE',
        }
      );
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (
        activeVoyageIdRef.current !== targetVoyageId ||
        sessionEpochRef.current !== requestEpoch
      ) {
        return;
      }
      if (!res.ok || !data.success) {
        setFeedback({
          type: 'error',
          text: data.message || `Could not clear Leg ${legNumber}.`,
        });
        return;
      }
      setRegistrations((prev) =>
        prev.filter((r) => !(r.crewId === crew.id && r.legNumber === legNumber))
      );
      setExpandedLeg((prev) => (prev === legNumber ? null : prev));
      setFeedback({
        type: 'success',
        text: `Cleared your signup for Leg ${legNumber}.`,
      });
      onRegistrationsUpdated?.();
    } catch {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        setFeedback({
          type: 'error',
          text: 'Network error clearing leg signup. Please try again.',
        });
      }
    } finally {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        setBusyLeg((prev) => (prev === legNumber ? null : prev));
      }
    }
  };

  const handleSkipperToggleConfirm = async (reg: LegRegistrationRecord) => {
    if (!crew?.isSkipper) return;
    const targetVoyageId = effectiveVoyageId;
    const requestEpoch = sessionEpochRef.current;
    const key = `${reg.crewId}:${reg.legNumber}`;
    const nextStatus: 'confirmed' | 'in' =
      reg.status === 'confirmed' ? 'in' : 'confirmed';
    setConfirmingKey(key);
    setFeedback(null);

    try {
      const res = await fetch('/api/legs/registrations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voyageId: targetVoyageId,
          crewId: reg.crewId,
          legNumber: reg.legNumber,
          status: nextStatus,
        }),
      });
      const data = (await res.json()) as LegRegistrationsResponse;
      if (
        activeVoyageIdRef.current !== targetVoyageId ||
        sessionEpochRef.current !== requestEpoch
      ) {
        return;
      }
      if (!res.ok || !data.success || !data.registration) {
        setFeedback({
          type: 'error',
          text: data.message || 'Unable to update berth confirmation.',
        });
        return;
      }
      const updated = data.registration;
      setRegistrations((prev) =>
        prev.map((item) =>
          item.crewId === updated.crewId && item.legNumber === updated.legNumber
            ? updated
            : item
        )
      );
      setFeedback({
        type: 'success',
        text:
          nextStatus === 'confirmed'
            ? `Confirmed @${updated.handle}'s berth on Leg ${updated.legNumber}.`
            : `Updated @${updated.handle} on Leg ${updated.legNumber} back to In!`,
      });
      onRegistrationsUpdated?.();
    } catch {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        setFeedback({
          type: 'error',
          text: 'Network error updating berth confirmation.',
        });
      }
    } finally {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        setConfirmingKey((prev) => (prev === key ? null : prev));
      }
    }
  };

  const handleSavePrivateNote = async () => {
    if (!crew) return;
    const firstLeg = myLegNumbers[0];
    if (!firstLeg) {
      setFeedback({
        type: 'error',
        text: 'Tap In! or Maybe on any leg below first, then click Save Private Note.',
      });
      return;
    }
    const existing = myRegsByLeg.get(firstLeg);
    if (!existing) return;

    const targetVoyageId = effectiveVoyageId;
    const requestEpoch = sessionEpochRef.current;
    setSavingPrivateNote(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/legs/registrations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voyageId: targetVoyageId,
          legNumber: existing.legNumber,
          status: existing.status,
          participationRole: existing.participationRole,
          partySize: existing.partySize,
          note: existing.note || '',
          privateNote: privateNoteDraft,
        }),
      });
      const data = (await res.json()) as LegRegistrationsResponse;
      if (
        activeVoyageIdRef.current !== targetVoyageId ||
        sessionEpochRef.current !== requestEpoch
      ) {
        return;
      }
      if (!res.ok || !data.success) {
        setFeedback({
          type: 'error',
          text: data.message || 'Could not save your private note to skippers.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        text: privateNoteDraft.trim()
          ? 'Saved your private note for Kevin & Jeff (hidden from the public manifest).'
          : 'Cleared your private note to skippers.',
      });
      await refreshCrew();
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        onRegistrationsUpdated?.();
      }
    } catch {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        setFeedback({
          type: 'error',
          text: 'Network error saving private note. Please try again.',
        });
      }
    } finally {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        setSavingPrivateNote(false);
      }
    }
  };

  const visiblePassages = useMemo(() => {
    if (sectorFilter === 'all') return SAILOR_PASSAGES;
    return SAILOR_PASSAGES.filter((p) => p.sector === sectorFilter);
  }, [sectorFilter]);

  const totalInterestedBerths = useMemo(
    () => registrations.reduce((sum, r) => sum + (r.partySize || 1), 0),
    [registrations]
  );

  return (
    <section
      aria-label="Friends and family leg signup board"
      className="space-y-4"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Primary Column: Expedition Route Switcher + Sector Filter + 2-Col Leg Cards */}
        <div className="lg:col-span-8 space-y-4 min-w-0">
          {/* Expedition Route Switcher (Flagship + Alternate Routes + Crew-Pitched) */}
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 space-y-2.5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  SELECT EXPEDITION ROUTE
                </p>
                <p className="text-xs text-[#2D4E5E] mt-0.5">
                  Sign-ups are tracked separately per voyage so you can raise your hand on Italy <strong>and</strong> any alternate route you&apos;d join.
                </p>
              </div>
              <Link
                href={`/voyages?scenario=${encodeURIComponent(activeScenario.id)}#route-ballot`}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#B08B4B] bg-[#F2F4E7] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#09384E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
              >
                <Compass className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                <span>Compare Routes &amp; Vote</span>
              </Link>
            </div>

            <div className="flex flex-wrap gap-2">
              {switcherOptions.map((opt) => {
                const selected = activeScenario.id === opt.id;
                const tally = routeTallies[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectVoyage(opt.id)}
                    className={`inline-flex min-h-[38px] flex-wrap items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${
                      selected
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:border-[#1B576E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.isFlagship && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] ${
                          selected
                            ? 'bg-[#C39F58]/25 text-[#E5CC8F]'
                            : 'bg-[#FAFBF4] text-[#8C6B2C]'
                        }`}
                      >
                        Flagship
                      </span>
                    )}
                    {tally && (tally.totalBackers > 0 || tally.legSignupCrewCount > 0) && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                          selected
                            ? 'bg-[#FAFBF4]/15 text-[#CBE3E6]'
                            : 'bg-[#FAFBF4] text-[#1B576E]'
                        }`}
                      >
                        <Star className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>
                          {tally.topPickCount} &bull; {tally.legSignupCrewCount} crew
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter & Summary Row */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            {isFlagshipActive ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {SECTOR_TABS.map((tab) => {
                  const active = sectorFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSectorFilter(tab.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${
                        active
                          ? 'border border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                          : 'border border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:border-[#1B576E] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#2D4E5E] tabular-nums">
                <span className="font-bold text-[#09384E]">
                  {alternateLegs.length} legs
                </span>
                {adaptedAlternateData && (
                  <>
                    <span className="text-[#D4D7C5]" aria-hidden="true">&bull;</span>
                    <span>{adaptedAlternateData.timeline.totalDistanceNM.toLocaleString()} NM</span>
                    <span className="text-[#D4D7C5]" aria-hidden="true">&bull;</span>
                    <span>{adaptedAlternateData.timeline.totalUnderwayDays} sea days</span>
                    {adaptedAlternateData.timeline.totalLocks > 0 && (
                      <>
                        <span className="text-[#D4D7C5]" aria-hidden="true">&bull;</span>
                        <span>{adaptedAlternateData.timeline.totalLocks} locks</span>
                      </>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="flex items-center gap-3 font-mono text-[11px] text-[#53717F] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                <span>
                  <strong className="text-[#09384E]">{registrations.length}</strong> crew leg picks (
                  <strong className="text-[#09384E]">{totalInterestedBerths}</strong> berths)
                </span>
              </span>
            </div>
          </div>

          {/* 11 Interactive Flagship Leg Cards OR Adapted Alternate-Route Leg Cards */}
          {isFlagshipActive ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visiblePassages.map((passage) => {
              const legRegs = regsByLeg.get(passage.legNumber) ?? [];
              const myReg = myRegsByLeg.get(passage.legNumber);
              const legHost = hostsByLeg.get(passage.legNumber);
              const isHighlighted = highlightedLegNumber === passage.legNumber;
              const isExpanded = expandedLeg === passage.legNumber;
              const isBusy = busyLeg === passage.legNumber;
              const draft = getDraftForLeg(passage.legNumber);

              const isInOrConfirmed =
                myReg?.status === 'in' || myReg?.status === 'confirmed';
              const isMaybe = myReg?.status === 'maybe';

              return (
                <article
                  key={passage.id}
                  id={`leg-card-${passage.legNumber}`}
                  className={`flex flex-col justify-between rounded-2xl border bg-[#FAFBF4] p-4 shadow-sm transition-[border-color,box-shadow] ${
                    isHighlighted
                      ? 'border-[#C8B484] ring-2 ring-[#D84F29]/35'
                      : legHost?.theme === 'colleagues-bots'
                        ? 'border-[#1B576E] ring-1 ring-[#C39F58]/50'
                        : myReg
                          ? 'border-[#1B576E]'
                          : 'border-[#D4D7C5]'
                  }`}
                >
              <div className="space-y-4">
                {/* Card Top Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
                      <span className="text-[#8C6B2C] tabular-nums">
                        LEG {String(passage.legNumber).padStart(2, '0')}
                      </span>
                      <span className="text-[#D4D7C5]">&bull;</span>
                      <span className="text-[#53717F]">{passage.sectorLabel}</span>
                      {isHighlighted && (
                        <span className="rounded-full bg-[#D84F29]/12 px-2 py-0.5 text-[9px] text-[#D84F29]">
                          Selected
                        </span>
                      )}
                      {myReg?.status === 'confirmed' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#1B7A5E] px-2 py-0.5 text-[9px] text-[#FAFBF4]">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          Confirmed Berth
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif font-bold text-xl text-[#09384E] leading-snug">
                      {passage.shortTitle}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#2D4E5E]">
                      <span className="font-semibold text-[#09384E]">
                        {passage.plannedWindowLabel}
                      </span>
                      <span className="text-[#D4D7C5]">&bull;</span>
                      <span className="font-mono text-[11px] font-semibold text-[#1B576E] tabular-nums">
                        {passage.totalNM.toLocaleString()} NM
                      </span>
                      <span className="text-[#D4D7C5]">&bull;</span>
                      <span className="text-[11px] text-[#53717F]">
                        {passage.styleBadge}
                      </span>
                    </div>
                  </div>

                  {/* Quick Count Pill */}
                  <div className="shrink-0 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1.5 text-center">
                    <div className="font-display text-xl leading-none text-[#09384E] tabular-nums">
                      {legRegs.length}
                    </div>
                    <div className="font-mono text-[9px] uppercase text-[#53717F] mt-0.5">
                      Eyeing
                    </div>
                  </div>
                </div>

                {/* Hosted / Sponsored Leg Strip */}
                {legHost ? (
                  <div
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      legHost.theme === 'colleagues-bots'
                        ? 'border-[#1B576E] bg-[#09384E] text-[#EDF1ED]'
                        : 'border-[#C8B484] bg-[#E3F0F0] text-[#09384E]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                          legHost.theme === 'colleagues-bots'
                            ? 'text-[#C39F58]'
                            : 'text-[#8C6B2C]'
                        }`}
                      >
                        {legHost.theme === 'colleagues-bots' && <Bot className="h-3.5 w-3.5" />}
                        {legHost.theme === 'family' && <Heart className="h-3.5 w-3.5" />}
                        {legHost.theme === 'friends' && <Users className="h-3.5 w-3.5" />}
                        {legHost.theme === 'celebration' && <Sparkles className="h-3.5 w-3.5" />}
                        <span>{getLegHostThemeMeta(legHost.theme).badgeLabel}</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopyHostedLegInvite(legHost)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors ${
                          legHost.theme === 'colleagues-bots'
                            ? 'border-[#C39F58]/70 bg-[#062535] text-[#C39F58] hover:bg-[#1B576E] hover:text-[#FAFBF4]'
                            : 'border-[#09384E]/30 bg-[#FAFBF4] text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4]'
                        }`}
                      >
                        {copiedHostLeg === legHost.legNumber ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Invite Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy Circle Invite</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div>
                      <div
                        className={`text-sm font-bold leading-snug ${
                          legHost.theme === 'colleagues-bots'
                            ? 'text-[#FAFBF4]'
                            : 'text-[#09384E]'
                        }`}
                      >
                        {legHost.title}
                      </div>
                      <div
                        className={`font-mono text-[10px] mt-0.5 ${
                          legHost.theme === 'colleagues-bots'
                            ? 'text-[#A5CED4]'
                            : 'text-[#1B576E]'
                        }`}
                      >
                        Anchored by {legHost.hostName}
                      </div>
                      <p
                        className={`text-xs mt-1.5 leading-relaxed ${
                          legHost.theme === 'colleagues-bots'
                            ? 'text-[#CBE3E6]'
                            : 'text-[#2D4E5E]'
                        }`}
                      >
                        {legHost.tagline}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#C8B484] bg-[#F2F4E7]/70 px-3.5 py-2.5">
                    <span className="text-xs text-[#2D4E5E]">
                      <strong className="text-[#09384E]">Open to Sponsor:</strong> Rally your
                      family, friends, or work crew on Leg {passage.legNumber}.
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenHostModal(passage.legNumber)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#C8B484] bg-[#FAFBF4] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors"
                    >
                      <Flag className="h-3 w-3 text-[#D84F29]" />
                      <span>Host This Leg</span>
                    </button>
                  </div>
                )}

                {/* Live Crew Avatars / Chips Eyeing This Leg */}
                <div className="rounded-xl border border-[#E5E7D8] bg-[#F2F4E7] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                    <span>Crew Eyeing Leg {passage.legNumber}</span>
                    {legRegs.length > 0 && (
                      <span className="tabular-nums text-[#1B576E]">
                        {legRegs.reduce((sum, r) => sum + (r.partySize || 1), 0)} total berths
                      </span>
                    )}
                  </div>

                  {legRegs.length === 0 ? (
                    <p className="text-xs text-[#53717F] italic">
                      Wide open &mdash; be the first friend to claim a spot on this leg.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {legRegs.map((reg) => {
                        const statusPillClass =
                          reg.status === 'confirmed'
                            ? 'bg-[#1B7A5E] text-[#FAFBF4]'
                            : reg.status === 'maybe'
                              ? 'bg-[#C39F58]/25 text-[#8C6B2C] border border-[#C39F58]/60'
                              : 'bg-[#09384E] text-[#FAFBF4]';
                        const statusLabel =
                          reg.status === 'confirmed'
                            ? 'Confirmed'
                            : reg.status === 'maybe'
                              ? 'Maybe'
                              : 'In!';
                        const confirmKey = `${reg.crewId}:${reg.legNumber}`;

                        return (
                          <div
                            key={reg.id}
                            className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold text-[#FAFBF4]"
                                  style={{
                                    backgroundColor: reg.avatarColor || '#1B576E',
                                  }}
                                  aria-hidden="true"
                                >
                                  {getInitials(reg.displayName, reg.handle)}
                                </span>
                                <span className="font-bold text-[#09384E] truncate">
                                  {reg.displayName}
                                </span>
                                <span className="font-mono text-[10px] text-[#53717F]">
                                  @{reg.handle}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${statusPillClass}`}
                                >
                                  {statusLabel}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <span className="rounded bg-[#E3F0F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#09384E] tabular-nums">
                                  {getRoleShortLabel(reg.participationRole)}
                                  {reg.partySize > 1 ? ` · ${reg.partySize}` : ''}
                                </span>

                                {crew?.isSkipper && (
                                  <button
                                    type="button"
                                    disabled={confirmingKey === confirmKey}
                                    onClick={() => handleSkipperToggleConfirm(reg)}
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase transition-colors disabled:opacity-50 ${
                                      reg.status === 'confirmed'
                                        ? 'border border-[#1B7A5E] bg-[#1B7A5E]/10 text-[#11523E] hover:bg-[#1B7A5E]/20'
                                        : 'border border-[#C8B484] bg-[#F2F4E7] text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4]'
                                    }`}
                                  >
                                    <ShieldCheck className="h-2.5 w-2.5" />
                                    <span>
                                      {reg.status === 'confirmed'
                                        ? 'Confirmed'
                                        : 'Confirm Berth'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {reg.note && (
                              <p className="mt-1 text-[11px] text-[#2D4E5E] italic leading-snug">
                                &ldquo;{reg.note}&rdquo;
                              </p>
                            )}

                            {crew?.isSkipper && reg.privateNote && (
                              <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-[#8C6B2C]">
                                <Lock className="h-2.5 w-2.5 shrink-0" />
                                <span>Skipper note: {reg.privateNote}</span>
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Quick Action Row: In! / Maybe / Clear / Customize */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    aria-pressed={isInOrConfirmed}
                    onClick={() => handleQuickStatusClick(passage, 'in')}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                      isInOrConfirmed
                        ? 'bg-[#1B7A5E] text-[#FAFBF4] shadow-sm'
                        : 'bg-[#D84F29] text-[#FAFBF4] hover:bg-[#BD3F1D] shadow-sm'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {myReg?.status === 'confirmed' ? 'Confirmed!' : 'In!'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    aria-pressed={isMaybe}
                    onClick={() => handleQuickStatusClick(passage, 'maybe')}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${
                      isMaybe
                        ? 'bg-[#6E521F] text-[#FAFBF4] shadow-sm'
                        : 'border border-[#C8B484] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <span>Maybe</span>
                  </button>

                  {myReg && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleClearLeg(passage.legNumber)}
                      aria-label={`Clear my signup for Leg ${passage.legNumber}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-1.5 text-xs font-semibold text-[#53717F] hover:border-[#D84F29] hover:text-[#D84F29] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  )}

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedLeg((prev) =>
                        prev === passage.legNumber ? null : passage.legNumber
                      )
                    }
                    className="ml-auto inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-1.5 text-[11px] font-bold text-[#1B576E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
                  >
                    <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                    <span>{myReg ? 'Edit Role & Note' : 'Role & Note'}</span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Expandable Inline Role, Party Size & Hype Note Editor */}
                {isExpanded && (
                  <div className="rounded-xl border border-[#C8B484] bg-[#F2F4E7] p-4 space-y-3.5">
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5">
                        How are you joining Leg {passage.legNumber}?
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ROLE_OPTIONS.map((opt) => {
                          const selected = draft.participationRole === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                updateDraftForLeg(passage.legNumber, {
                                  participationRole: opt.value,
                                })
                              }
                              className={`rounded-lg px-2 py-2 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                                selected
                                  ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                                  : 'border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                        Party Size (1&ndash;6)
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5, 6].map((size) => (
                          <button
                            key={size}
                            type="button"
                            aria-pressed={draft.partySize === size}
                            onClick={() =>
                              updateDraftForLeg(passage.legNumber, { partySize: size })
                            }
                            className={`h-8 w-8 rounded-lg font-mono text-xs font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                              draft.partySize === size
                                ? 'bg-[#09384E] text-[#FAFBF4]'
                                : 'border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`leg-note-${passage.legNumber}`}
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                      >
                        Casual Crew Note (public on manifest)
                      </label>
                      <input
                        id={`leg-note-${passage.legNumber}`}
                        type="text"
                        maxLength={240}
                        value={draft.note}
                        onChange={(e) =>
                          updateDraftForLeg(passage.legNumber, { note: e.target.value })
                        }
                        placeholder="e.g. Ready for night watches and lobster tacos in Turtle Bay!"
                        className="w-full rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const targetStatus: LegRegistrationStatus =
                            myReg?.status === 'confirmed'
                              ? 'confirmed'
                              : myReg?.status === 'maybe'
                                ? 'maybe'
                                : 'in';
                          if (!crew) {
                            openAuthModal({
                              mode: 'signup',
                              reason: `Create a crew handle (or sign in) to save your Leg ${passage.legNumber} details.`,
                              onAuthenticated: (authenticatedCrew) => {
                                void upsertLegRegistration(
                                  passage.legNumber,
                                  'in',
                                  draft,
                                  undefined,
                                  authenticatedCrew
                                );
                              },
                            });
                            return;
                          }
                          void upsertLegRegistration(
                            passage.legNumber,
                            targetStatus,
                            draft
                          );
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#09384E] px-4 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#1B576E] transition-colors disabled:opacity-50"
                      >
                        <Sailboat className="h-3.5 w-3.5 text-[#C39F58]" />
                        <span>
                          {isBusy
                            ? 'Saving...'
                            : myReg
                              ? `Update Leg ${passage.legNumber}`
                              : `Save & Join Leg ${passage.legNumber}`}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer Deep-Link to /passages?leg=<id> */}
              <div className="mt-4 border-t border-[#E5E7D8] pt-3 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-[#53717F]">
                  {passage.fromName} &rarr; {passage.toName}
                </span>
                <Link
                  href={`/passages?leg=${passage.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#09384E] underline decoration-[#C39F58] underline-offset-4 hover:text-[#D84F29] transition-colors"
                >
                  <span>Plan anchorages on this leg</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {alternateLegs.map((leg) => {
          const legRegs = regsByLeg.get(leg.legNumber) ?? [];
          const legHost = hostsByLeg.get(leg.legNumber);
          const myReg = myRegsByLeg.get(leg.legNumber);
          const isExpanded = expandedLeg === leg.legNumber;
          const isBusy = busyLeg === leg.legNumber;
          const draft = getDraftForLeg(leg.legNumber);
          const isInOrConfirmed =
            myReg?.status === 'in' || myReg?.status === 'confirmed';
          const isMaybe = myReg?.status === 'maybe';
          const legShareLabel = `${leg.shortTitle} · ${leg.departDateLabel} – ${leg.arriveDateLabel}`;

          const verdictClass =
            leg.verdict === 'PASS'
              ? 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#11523E]'
              : leg.verdict === 'CONDITIONAL_MAST_DOWN'
                ? 'border-[#C39F58] bg-[#C39F58]/15 text-[#8C6B2C]'
                : leg.verdict === 'CAUTION'
                  ? 'border-[#B08B4B] bg-[#F2F4E7] text-[#8C6B2C]'
                  : 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#9B2F12]';
          const verdictLabel =
            leg.verdict === 'CONDITIONAL_MAST_DOWN'
              ? 'Mast Down'
              : leg.verdict;

          return (
            <React.Fragment key={`${activeScenario.id}-${leg.legNumber}-${leg.corridorId}`}>
              <article
                id={`leg-card-${leg.legNumber}`}
                className={`scroll-mt-[calc(var(--nav-height)+24px)] flex flex-col justify-between rounded-2xl border bg-[#FAFBF4] p-4 shadow-sm transition-colors ${
                  myReg ? 'border-[#1B576E]' : 'border-[#D4D7C5]'
                }`}
              >
                <div className="space-y-4">
                  {/* Card Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
                        <span className="text-[#8C6B2C] tabular-nums">
                          LEG {String(leg.legNumber).padStart(2, '0')}
                        </span>
                        <span className="text-[#D4D7C5]" aria-hidden="true">&bull;</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[9px] ${verdictClass}`}>
                          {verdictLabel}
                        </span>
                        {leg.lockCount > 0 && (
                          <span className="rounded-md border border-[#D4D7C5] bg-[#F2F4E7] px-1.5 py-0.5 text-[9px] text-[#09384E] tabular-nums">
                            {leg.lockCount} {leg.lockCount === 1 ? 'lock' : 'locks'}
                          </span>
                        )}
                        {myReg?.status === 'confirmed' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#1B7A5E] px-2 py-0.5 text-[9px] text-[#FAFBF4]">
                            <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                            Confirmed Berth
                          </span>
                        )}
                      </div>
                      <h3 className="font-serif font-bold text-xl text-[#09384E] leading-snug">
                        {leg.shortTitle}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#2D4E5E] font-mono tabular-nums">
                        <span className="font-semibold text-[#09384E]">
                          {leg.departDateLabel} &ndash; {leg.arriveDateLabel}
                        </span>
                        <span className="text-[#D4D7C5]" aria-hidden="true">&bull;</span>
                        <span className="font-semibold text-[#1B576E]">
                          {leg.distanceNM.toLocaleString()} NM
                        </span>
                        <span className="text-[#D4D7C5]" aria-hidden="true">&bull;</span>
                        <span>{leg.underwayDays}d sea</span>
                      </div>
                    </div>

                    <div className="shrink-0 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1.5 text-center">
                      <div className="font-display text-xl leading-none text-[#09384E] tabular-nums">
                        {legRegs.length}
                      </div>
                      <div className="font-mono text-[9px] uppercase text-[#53717F] mt-0.5">
                        Eyeing
                      </div>
                    </div>
                  </div>

                  {/* Hosted / Sponsored Leg Banner OR Open Host Trigger */}
                  {legHost ? (
                    <div
                      className={`rounded-xl border p-3 space-y-2 ${
                        legHost.theme === 'colleagues-bots'
                          ? 'border-[#1B576E] bg-[#09384E] text-[#EDF1ED]'
                          : 'border-[#C8B484] bg-[#E3F0F0] text-[#09384E]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                            legHost.theme === 'colleagues-bots'
                              ? 'text-[#C39F58]'
                              : 'text-[#8C6B2C]'
                          }`}
                        >
                          {legHost.theme === 'colleagues-bots' && (
                            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {legHost.theme === 'family' && (
                            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {legHost.theme === 'friends' && (
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {legHost.theme === 'celebration' && (
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{getLegHostThemeMeta(legHost.theme).badgeLabel}</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => void handleCopyHostedLegInvite(legHost, legShareLabel)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                            legHost.theme === 'colleagues-bots'
                              ? 'border-[#C39F58]/70 bg-[#062535] text-[#C39F58] hover:bg-[#1B576E] hover:text-[#FAFBF4]'
                              : 'border-[#09384E]/30 bg-[#FAFBF4] text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4]'
                          }`}
                        >
                          {copiedHostLeg === legHost.legNumber ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Invite Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              <span>Copy Circle Invite</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div>
                        <div
                          className={`text-sm font-bold leading-snug ${
                            legHost.theme === 'colleagues-bots'
                              ? 'text-[#FAFBF4]'
                              : 'text-[#09384E]'
                          }`}
                        >
                          {legHost.title}
                        </div>
                        <div
                          className={`font-mono text-[10px] mt-0.5 ${
                            legHost.theme === 'colleagues-bots'
                              ? 'text-[#A5CED4]'
                              : 'text-[#1B576E]'
                          }`}
                        >
                          Anchored by {legHost.hostName}
                        </div>
                        <p
                          className={`text-xs mt-1.5 leading-relaxed ${
                            legHost.theme === 'colleagues-bots'
                              ? 'text-[#CBE3E6]'
                              : 'text-[#2D4E5E]'
                          }`}
                        >
                          {legHost.tagline}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#C8B484] bg-[#F2F4E7]/70 px-3 py-2">
                      <span className="font-mono text-[10px] font-semibold text-[#53717F]">
                        Open for a Family, Friends, or Colleague Leg Host
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenHostModal(leg.legNumber)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#B08B4B] bg-[#FAFBF4] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                      >
                        <Flag className="h-3 w-3 text-[#D84F29]" aria-hidden="true" />
                        <span>Host This Leg</span>
                      </button>
                    </div>
                  )}

                  {/* Crew Eyeing This Alternate Leg */}
                  <div className="rounded-xl border border-[#E5E7D8] bg-[#F2F4E7] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                      <span>Crew Eyeing Leg {leg.legNumber}</span>
                      {legRegs.length > 0 && (
                        <span className="tabular-nums text-[#1B576E]">
                          {legRegs.reduce((sum, r) => sum + (r.partySize || 1), 0)} total berths
                        </span>
                      )}
                    </div>

                    {legRegs.length === 0 ? (
                      <p className="text-xs text-[#53717F] italic">
                        Wide open &mdash; raise your hand if you&apos;d join this leg.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {legRegs.map((reg) => {
                          const statusPillClass =
                            reg.status === 'confirmed'
                              ? 'bg-[#1B7A5E] text-[#FAFBF4]'
                              : reg.status === 'maybe'
                                ? 'bg-[#C39F58]/25 text-[#8C6B2C] border border-[#C39F58]/60'
                                : 'bg-[#09384E] text-[#FAFBF4]';
                          const statusLabel =
                            reg.status === 'confirmed'
                              ? 'Confirmed'
                              : reg.status === 'maybe'
                                ? 'Maybe'
                                : 'In!';
                          const confirmKey = `${reg.crewId}:${reg.legNumber}`;

                          return (
                            <div
                              key={reg.id}
                              className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-2 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold text-[#FAFBF4]"
                                    style={{
                                      backgroundColor: reg.avatarColor || '#1B576E',
                                    }}
                                    aria-hidden="true"
                                  >
                                    {getInitials(reg.displayName, reg.handle)}
                                  </span>
                                  <span className="font-bold text-[#09384E] truncate">
                                    {reg.displayName}
                                  </span>
                                  <span className="font-mono text-[10px] text-[#53717F]">
                                    @{reg.handle}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${statusPillClass}`}
                                  >
                                    {statusLabel}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-[#E3F0F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#09384E] tabular-nums">
                                    {getRoleShortLabel(reg.participationRole)}
                                    {reg.partySize > 1 ? ` · ${reg.partySize}` : ''}
                                  </span>

                                  {crew?.isSkipper && (
                                    <button
                                      type="button"
                                      disabled={confirmingKey === confirmKey}
                                      onClick={() => handleSkipperToggleConfirm(reg)}
                                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase transition-colors disabled:opacity-50 ${
                                        reg.status === 'confirmed'
                                          ? 'border border-[#1B7A5E] bg-[#1B7A5E]/10 text-[#11523E] hover:bg-[#1B7A5E]/20'
                                          : 'border border-[#C8B484] bg-[#F2F4E7] text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4]'
                                      }`}
                                    >
                                      <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                                      <span>
                                        {reg.status === 'confirmed'
                                          ? 'Confirmed'
                                          : 'Confirm Berth'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>
                              {reg.note && (
                                <p className="mt-1 text-[11px] text-[#2D4E5E] italic leading-snug">
                                  &ldquo;{reg.note}&rdquo;
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Quick Action Row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-pressed={isInOrConfirmed}
                      onClick={() => handleQuickAlternateStatusClick(leg, 'in')}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                        isInOrConfirmed
                          ? 'bg-[#1B7A5E] text-[#FAFBF4] shadow-sm'
                          : 'bg-[#D84F29] text-[#FAFBF4] hover:bg-[#BD3F1D] shadow-sm'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {myReg?.status === 'confirmed' ? 'Confirmed!' : 'In!'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      aria-pressed={isMaybe}
                      onClick={() => handleQuickAlternateStatusClick(leg, 'maybe')}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1 ${
                        isMaybe
                          ? 'bg-[#6E521F] text-[#FAFBF4] shadow-sm'
                          : 'border border-[#C8B484] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      <span>Maybe</span>
                    </button>

                    {myReg && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleClearLeg(leg.legNumber)}
                        aria-label={`Clear my signup for Leg ${leg.legNumber}`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-1.5 text-xs font-semibold text-[#53717F] hover:border-[#D84F29] hover:text-[#D84F29] transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Clear</span>
                      </button>
                    )}

                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedLeg((prev) =>
                          prev === leg.legNumber ? null : leg.legNumber
                        )
                      }
                      className="ml-auto inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-1.5 text-[11px] font-bold text-[#1B576E] hover:bg-[#E3F0F0] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
                    >
                      <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                      <span>{myReg ? 'Edit Role & Note' : 'Role & Note'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {/* Expandable Inline Role, Party Size & Note Editor */}
                  {isExpanded && (
                    <div className="rounded-xl border border-[#C8B484] bg-[#F2F4E7] p-4 space-y-3.5">
                      <div>
                        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5">
                          How are you joining Leg {leg.legNumber}?
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {ROLE_OPTIONS.map((opt) => {
                            const selected = draft.participationRole === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                aria-pressed={selected}
                                onClick={() =>
                                  updateDraftForLeg(leg.legNumber, {
                                    participationRole: opt.value,
                                  })
                                }
                                className={`rounded-lg px-2 py-2 text-[11px] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                                  selected
                                    ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                                    : 'border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                          Party Size (1&ndash;6)
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5, 6].map((size) => (
                            <button
                              key={size}
                              type="button"
                              aria-pressed={draft.partySize === size}
                              onClick={() =>
                                updateDraftForLeg(leg.legNumber, { partySize: size })
                              }
                              className={`h-8 w-8 rounded-lg font-mono text-xs font-bold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                                draft.partySize === size
                                  ? 'bg-[#09384E] text-[#FAFBF4]'
                                  : 'border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                              }`}
                            >
                              {size}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`alt-leg-note-${leg.legNumber}`}
                          className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                        >
                          Casual Crew Note (public on manifest)
                        </label>
                        <input
                          id={`alt-leg-note-${leg.legNumber}`}
                          type="text"
                          maxLength={240}
                          value={draft.note}
                          onChange={(e) =>
                            updateDraftForLeg(leg.legNumber, { note: e.target.value })
                          }
                          placeholder="e.g. Flying in for the canal locks!"
                          className="w-full rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#78929E] focus-visible:border-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            const targetStatus: LegRegistrationStatus =
                              myReg?.status === 'confirmed'
                                ? 'confirmed'
                                : myReg?.status === 'maybe'
                                  ? 'maybe'
                                  : 'in';
                            if (!crew) {
                              openAuthModal({
                                mode: 'signup',
                                reason: `Create a crew handle (or sign in) to save your Leg ${leg.legNumber} details.`,
                                onAuthenticated: (authenticatedCrew) => {
                                  void upsertLegRegistration(
                                    leg.legNumber,
                                    'in',
                                    draft,
                                    undefined,
                                    authenticatedCrew,
                                    leg.corridorId
                                  );
                                },
                              });
                              return;
                            }
                            void upsertLegRegistration(
                              leg.legNumber,
                              targetStatus,
                              draft,
                              undefined,
                              undefined,
                              leg.corridorId
                            );
                          }}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#09384E] px-4 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#1B576E] transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <Sailboat className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                          <span>
                            {isBusy
                              ? 'Saving…'
                              : myReg
                                ? `Update Leg ${leg.legNumber}`
                                : `Save & Join Leg ${leg.legNumber}`}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Inline Multi-Season Layover Banner (1px brass rule, no thick left border) */}
                {leg.layoverAfter && (
                  <div className="mt-4 rounded-xl border border-[#C39F58] bg-[#F2F4E7] p-3 text-xs text-[#2D4E5E]">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Layover: {leg.layoverAfter.nodeName}</span>
                      </span>
                      <span className="tabular-nums">
                        {leg.layoverAfter.stayDays}d &bull; Resumes {leg.layoverAfter.resumeDateLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed">{leg.layoverAfter.note}</p>
                  </div>
                )}

                {/* Card Footer Deep-Link to /voyages */}
                <div className="mt-4 border-t border-[#E5E7D8] pt-3 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[#53717F]">
                    {leg.fromName} &rarr; {leg.toName}
                  </span>
                  <Link
                    href={`/voyages?scenario=${encodeURIComponent(activeScenario.id)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#09384E] underline decoration-[#C39F58] underline-offset-4 hover:text-[#D84F29] transition-colors"
                  >
                    <span>Inspect leg on chart</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </React.Fragment>
          );
        })}
      </div>
      )}
        </div>

        {/* Right Sticky Rail: Crew Quarters Sign-In Card + Private Skipper Note + Compact Hosted Legs Spotlight */}
        <aside
          aria-label="Crew quarters and hosted legs"
          className="lg:col-span-4 lg:sticky lg:top-[calc(var(--nav-height)+16px)] space-y-4 min-w-0"
        >
          {/* Crew Status & Private Skipper Note Card */}
          <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-4 shadow-sm space-y-4">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CASUAL FRIENDS &amp; FAMILY LEG SIGNUP</span>
              </div>

              {crewLoading ? (
                <h2 className="font-serif font-bold text-xl sm:text-2xl text-[#09384E]">
                  Checking your crew quarters…
                </h2>
              ) : crew ? (
                <div className="flex items-start gap-3">
                  <span
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FAFBF4] font-display text-lg tracking-wider text-[#FAFBF4] shadow-sm"
                    style={{ backgroundColor: crew.avatarColor || '#1B576E' }}
                    aria-hidden="true"
                  >
                    {getInitials(crew.displayName, crew.handle)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif font-bold text-xl text-[#09384E] leading-tight">
                        Ahoy, {crew.displayName}
                      </h2>
                      <span className="font-mono text-xs font-bold text-[#1B576E]">
                        @{crew.handle}
                      </span>
                      {crew.isSkipper && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#C39F58] bg-[#09384E] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58]">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Skipper
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#2D4E5E] mt-1 leading-relaxed">
                      {myLegNumbers.length > 0 ? (
                        <>
                          You&apos;re eyeing{' '}
                          <strong className="font-mono text-[#09384E] tabular-nums">
                            {myLegNumbers.length}{' '}
                            {myLegNumbers.length === 1 ? 'leg' : 'legs'}
                          </strong>{' '}
                          (
                          {myLegNumbers.map((n) => `Leg ${n}`).join(', ')}
                          ). Tap any leg card to tweak your status, role, or party size.
                        </>
                      ) : (
                        <>
                          No legs claimed yet &mdash; tap <strong>In!</strong> or{' '}
                          <strong>Maybe</strong> on any of the {isFlagshipActive ? '11' : alternateLegs.length} legs. No email or phone required.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <h2 className="font-serif font-bold text-xl sm:text-2xl text-[#09384E] leading-tight">
                    Pick the legs you&apos;re eyeing &mdash; zero formal paperwork
                  </h2>
                  <p className="text-xs text-[#2D4E5E] mt-1.5 leading-relaxed">
                    Grab a quick handle with the boat code texted by Kevin or Jeff, then click{' '}
                    <strong>In!</strong> or <strong>Maybe</strong> on any stretch from Santa Barbara to the Amalfi Coast. Your handle also unlocks saving anchorage routes and voting on coves.
                  </p>
                </div>
              )}

              {/* Auth Action Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {crew ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuthModal({ mode: 'account' })}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#C8B484] bg-[#F2F4E7] px-3.5 py-2 text-xs font-bold text-[#09384E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
                    >
                      <Anchor className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                      <span>{crew.isSkipper ? 'Crew Card & Skipper Tools' : 'My Crew Card'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void loadRegistrations();
                        void loadLegHosts();
                      }}
                      disabled={loadingRegs}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2 text-xs font-semibold text-[#1B576E] hover:bg-[#E3F0F0] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingRegs ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>Sync</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuthModal({ mode: 'signup' })}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#D84F29] px-4 py-2.5 text-xs font-bold text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                    >
                      <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Sign In or Join with Boat Invite Code</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal({ mode: 'login' })}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-2 text-xs font-bold text-[#09384E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-1"
                    >
                      <LogIn className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                      <span>Sign In</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Signed-In Optional Private Note to Skippers */}
            {crew && (
              <div className="border-t border-[#E5E7D8] pt-3.5">
                <label
                  htmlFor="casual-private-skipper-note"
                  className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1.5"
                >
                  <Lock className="h-3.5 w-3.5 text-[#1B7A5E] shrink-0" aria-hidden="true" />
                  <span>Private note to Kevin &amp; Jeff &mdash; Optional</span>
                </label>
                <div className="flex flex-col gap-2">
                  <input
                    id="casual-private-skipper-note"
                    type="text"
                    maxLength={400}
                    value={privateNoteDraft}
                    onChange={(e) => setPrivateNoteDraft(e.target.value)}
                    placeholder="WhatsApp, flying from Denver, flexible dates..."
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#78929E] focus:border-[#09384E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                  />
                  <button
                    type="button"
                    disabled={savingPrivateNote || myLegNumbers.length === 0}
                    onClick={handleSavePrivateNote}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-[#09384E] bg-[#09384E] px-4 py-1.5 text-xs font-bold text-[#FAFBF4] hover:bg-[#1B576E] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09384E] focus-visible:ring-offset-1"
                  >
                    <Check className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                    <span>{savingPrivateNote ? 'Saving…' : 'Save Private Note'}</span>
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#53717F] leading-snug">
                  Visible only to you and the skippers (never shown publicly).{' '}
                  {myLegNumbers.length === 0 && (
                    <span>Tap In! or Maybe on any leg first, then click Save Private Note.</span>
                  )}
                </p>
              </div>
            )}

            {/* Feedback Banner */}
            {feedback && (
              <div
                role={feedback.type === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#11523E]'
                    : 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#9B2F12]'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}
          </div>

          {/* Compact Hosted / Sponsored Legs Spotlight — Live Across ALL Voyages */}
          <div className="[&>section]:!grid-cols-1 [&>section]:!gap-4 [&>section>div]:!col-span-1 [&>section>div]:!p-4 [&_h2]:!text-xl [&_h3]:!text-2xl">
            <HostedLegsSpotlight
              hosts={legHosts}
              totalLegsCount={activeHostedLegOptions.length}
              voyageTitle={activeVoyageShortTitle}
              isFlagship={isFlagshipActive}
              legLabelsByNumber={activeLegLabelsByNumber}
              onOpenHostModal={handleOpenHostModal}
              onJumpToLeg={handleJumpToLeg}
            />
          </div>
        </aside>
      </div>

      {/* Interactive Sponsor / Host a Leg Modal */}
      <HostedLegModal
        open={hostModalOpen}
        initialLegNumber={hostModalLeg}
        existingHostsByLeg={hostsByLeg}
        voyageId={effectiveVoyageId}
        voyageTitle={activeVoyageShortTitle}
        legOptions={activeHostedLegOptions}
        onClose={() => setHostModalOpen(false)}
        onHostedSuccess={(newHost) => {
          if (
            activeVoyageIdRef.current !== effectiveVoyageId ||
            (newHost.voyageId && newHost.voyageId !== effectiveVoyageId)
          ) {
            return;
          }
          setLegHosts((prev) => {
            const next = prev.filter((h) => h.legNumber !== newHost.legNumber);
            return [...next, newHost].sort((a, b) => a.legNumber - b.legNumber);
          });
          void loadLegHosts();
        }}
      />
    </section>
  );
}
