'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertCircle,
  Anchor,
  Award,
  Bookmark,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  FileText,
  Heart,
  Minus,
  Moon,
  Navigation,
  Plus,
  Printer,
  Save,
  Share2,
  Sparkles,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import ChartSelect from '@/components/shared/ChartSelect';
import { COASTAL_LEG_GUIDE_MAP } from '@/data/coastal-legs';
import {
  generateCustomPassageGpx,
  getCustomPassageGpxFilename,
  MANDATORY_GPX_DISCLAIMER,
} from '@/lib/nautical-gpx';
import { formatShortDate } from '@/lib/passage-planner';
import {
  buildFloatPlanText,
  buildPresetSelection,
  computeCustomRoute,
  getLegAnchorageCatalog,
} from '@/lib/route-builder';
import type { CrewProfile } from '@/types/crew';
import type { EvaluatedPassageConditions, SailorPassage } from '@/types/passages';
import type {
  AnchorageNoteRecord,
  AnchorageVoteSummary,
  PassageCollabState,
  PlannerAnchorage,
  RouteHopResult,
  RoutePresetId,
  SavedPassagePlan,
} from '@/types/planner';
import type { CoastalLegGuide } from '@/types/ports';
import AnchorageInspectorDrawer from './AnchorageInspectorDrawer';
import type { LegMapFilter } from './LegRouteMap';

const LegRouteMap = dynamic(() => import('./LegRouteMap'), {
  ssr: false,
  loading: () => (
    <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl h-[420px] lg:h-[clamp(420px,calc(100dvh-260px),560px)] flex flex-col items-center justify-center gap-2 text-[#1B576E]">
      <Compass className="w-6 h-6 text-[#8C6B2C] animate-spin" aria-hidden="true" />
      <span className="font-mono text-xs uppercase tracking-widest">
        Preparing Interactive Nautical Chart…
      </span>
    </div>
  ),
});

export interface AnchorageRouteBuilderProps {
  passage: SailorPassage;
  conditions: EvaluatedPassageConditions;
  monthIndex: number;
  onMonthChange: (monthIndex: number) => void;
  initialPlanId?: string | null;
  onActivePlanChange?: (planId: string | null) => void;
}

const EMPTY_VOTE: AnchorageVoteSummary = {
  count: 0,
  voterCrewIds: [],
  voterHandles: [],
  votedByMe: false,
};

const PRESET_OPTIONS: { id: RoutePresetId; label: string; blurb: string }[] = [
  { id: 'classic', label: 'Featured Classic', blurb: 'Top photo-verified coves' },
  { id: 'gunkhole', label: 'Full Gunkhole', blurb: 'Every cove along the coast' },
  { id: 'express', label: 'Express Push', blurb: 'Fast staging stops' },
];

function createEmptyCollabState(legNumber: number): PassageCollabState {
  return {
    legNumber,
    plans: [],
    customAnchorages: [],
    votesByAnchorage: {},
    notesByAnchorage: {},
  };
}

export default function AnchorageRouteBuilder({
  passage,
  conditions,
  monthIndex,
  onMonthChange,
  initialPlanId,
  onActivePlanChange,
}: AnchorageRouteBuilderProps) {
  const { crew, openAuthModal } = useCrew();

  const [collabState, setCollabState] = useState<PassageCollabState>(() =>
    createEmptyCollabState(passage.legNumber)
  );
  const [loadingCollab, setLoadingCollab] = useState(false);

  const catalog = useMemo(
    () =>
      getLegAnchorageCatalog(passage.legNumber, collabState.customAnchorages),
    [passage.legNumber, collabState.customAnchorages]
  );

  // Route selection state
  const [startStopId, setStartStopId] = useState<string>('');
  const [endStopId, setEndStopId] = useState<string>('');
  const [selectedStopIds, setSelectedStopIds] = useState<string[]>([]);
  const [nightsByStop, setNightsByStop] = useState<Record<string, number>>({});
  const [activePreset, setActivePreset] = useState<RoutePresetId | null>(
    'classic'
  );

  // Saved plan state
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [planFormOpen, setPlanFormOpen] = useState(false);
  const [planTitle, setPlanTitle] = useState('');
  const [planDescription, setPlanDescription] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [planFeedback, setPlanFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  // Map / Inspector / Votes / Float Plan Modal state
  const [mapFilter, setMapFilter] = useState<LegMapFilter>('all');
  const [inspectedStopId, setInspectedStopId] = useState<string | null>(null);
  const [show3DCove, setShow3DCove] = useState(false);
  const [votingStopIds, setVotingStopIds] = useState<Record<string, boolean>>(
    {}
  );
  const [floatPlanOpen, setFloatPlanOpen] = useState(false);
  const [copiedFloatPlan, setCopiedFloatPlan] = useState(false);

  const appliedInitialPlanKeyRef = useRef<string | null>(null);
  const collabVersionRef = useRef(0);
  const votingInFlightRef = useRef<Set<string>>(new Set());
  const lastLedgerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const onActivePlanChangeRef = useRef(onActivePlanChange);
  onActivePlanChangeRef.current = onActivePlanChange;
  const onMonthChangeRef = useRef(onMonthChange);
  onMonthChangeRef.current = onMonthChange;

  const activePlan = useMemo(
    () => collabState.plans.find((p) => p.id === activePlanId) ?? null,
    [collabState.plans, activePlanId]
  );

  const applySavedPlan = useCallback(
    (plan: SavedPassagePlan, syncMonth = true) => {
      setStartStopId(plan.startStopId);
      setEndStopId(plan.endStopId);
      setSelectedStopIds(plan.selectedStopIds);
      setNightsByStop(plan.nightsByStop || {});
      setActivePlanId(plan.id);
      setActivePreset(null);
      setPlanTitle(plan.title);
      setPlanDescription(plan.description || '');
      setPlanFeedback(null);
      onActivePlanChangeRef.current?.(plan.id);
      if (
        syncMonth &&
        Number.isInteger(plan.monthIndex) &&
        plan.monthIndex >= 0 &&
        plan.monthIndex <= 11
      ) {
        onMonthChangeRef.current(plan.monthIndex);
      }
    },
    []
  );

  // Reset route to leg's Classic preset whenever active leg changes
  useEffect(() => {
    const baseCatalog = getLegAnchorageCatalog(passage.legNumber);
    const preset = buildPresetSelection(baseCatalog, 'classic');
    setStartStopId(preset.startStopId);
    setEndStopId(preset.endStopId);
    setSelectedStopIds(preset.selectedStopIds);
    setNightsByStop(preset.nightsByStop);
    setActivePreset('classic');
    setActivePlanId(null);
    setPlanTitle(`${passage.shortTitle} Draft`);
    setPlanDescription('');
    setPlanFormOpen(false);
    setPlanFeedback(null);
    setInspectedStopId(null);
    setShow3DCove(false);
    setMapFilter('all');
    setCollabState(createEmptyCollabState(passage.legNumber));
  }, [passage.legNumber, passage.shortTitle]);

  // Fetch collaborative state for the active leg (and re-fetch when crew signs in/out for votedByMe)
  const fetchCollabState = useCallback(async (legNum: number) => {
    const versionAtStart = collabVersionRef.current;
    setLoadingCollab(true);
    try {
      const res = await fetch(`/api/passages/state?leg=${legNum}`, {
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        success?: boolean;
        state?: PassageCollabState;
      };
      if (versionAtStart !== collabVersionRef.current) {
        return null;
      }
      if (data.success && data.state) {
        return data.state;
      }
      return null;
    } catch {
      return null;
    } finally {
      setLoadingCollab(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchCollabState(passage.legNumber).then((state) => {
      if (cancelled || !state) return;
      setCollabState(state);

      if (initialPlanId) {
        const key = `${passage.legNumber}:${initialPlanId}`;
        if (appliedInitialPlanKeyRef.current !== key) {
          const match = state.plans.find((p) => p.id === initialPlanId);
          if (match) {
            appliedInitialPlanKeyRef.current = key;
            applySavedPlan(match, true);
          }
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [passage.legNumber, crew?.id, initialPlanId, fetchCollabState, applySavedPlan]);

  // Escape key closes Float Plan modal & lock body scroll while open
  useEffect(() => {
    if (!floatPlanOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFloatPlanOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [floatPlanOpen]);

  // Compute live custom route summary synchronized with SeasonalWorkbench conditions & month
  const routeStartDate = useMemo(() => {
    const year = monthIndex >= 9 ? 2027 : 2028;
    return new Date(Date.UTC(year, monthIndex, 1, 14, 0, 0));
  }, [monthIndex]);

  const summary = useMemo(
    () =>
      computeCustomRoute(
        passage,
        catalog,
        selectedStopIds,
        nightsByStop,
        conditions,
        routeStartDate
      ),
    [passage, catalog, selectedStopIds, nightsByStop, conditions, routeStartDate]
  );

  const floatPlanText = useMemo(
    () => buildFloatPlanText(passage, summary),
    [passage, summary]
  );

  const selectedSet = useMemo(
    () => new Set(summary.stops.map((s) => s.id)),
    [summary.stops]
  );

  const routeIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    summary.stops.forEach((s, i) => m.set(s.id, i));
    return m;
  }, [summary.stops]);

  const hopAfterStopId = useMemo(() => {
    const m = new Map<string, RouteHopResult>();
    for (const hop of summary.hops) {
      m.set(hop.fromStopId, hop);
    }
    return m;
  }, [summary.hops]);

  const inspectedStop = useMemo(
    () => catalog.find((s) => s.id === inspectedStopId) ?? null,
    [catalog, inspectedStopId]
  );

  const canView3DCoveForInspected = useMemo(() => {
    if (!inspectedStop) return false;
    const guideId = `leg-${passage.legNumber}` as CoastalLegGuide['id'];
    const guide = COASTAL_LEG_GUIDE_MAP[guideId];
    return Boolean(guide?.stops.some((s) => s.id === inspectedStop.id));
  }, [inspectedStop, passage.legNumber]);

  // Update Point A / Point B cleanly, handling inverted selections
  const updateEndpoints = useCallback(
    (nextStartId: string, nextEndId: string) => {
      let sIdx = catalog.findIndex((s) => s.id === nextStartId);
      let eIdx = catalog.findIndex((s) => s.id === nextEndId);
      if (sIdx < 0) sIdx = 0;
      if (eIdx < 0) eIdx = catalog.length - 1;
      if (sIdx > eIdx) {
        const tmp = sIdx;
        sIdx = eIdx;
        eIdx = tmp;
      }
      if (sIdx === eIdx && catalog.length >= 2) {
        if (eIdx < catalog.length - 1) eIdx += 1;
        else sIdx -= 1;
      }
      const normStart = catalog[sIdx].id;
      const normEnd = catalog[eIdx].id;

      const slice = catalog.slice(sIdx, eIdx + 1);
      const sliceIds = new Set(slice.map((s) => s.id));
      const kept = new Set(selectedStopIds.filter((id) => sliceIds.has(id)));
      kept.add(normStart);
      kept.add(normEnd);

      const ordered = slice.filter((s) => kept.has(s.id)).map((s) => s.id);
      setStartStopId(normStart);
      setEndStopId(normEnd);
      setSelectedStopIds(ordered);
      setActivePreset(null);
    },
    [catalog, selectedStopIds]
  );

  const handleApplyPreset = (presetId: RoutePresetId) => {
    const result = buildPresetSelection(
      catalog,
      presetId,
      startStopId || undefined,
      endStopId || undefined
    );
    setStartStopId(result.startStopId);
    setEndStopId(result.endStopId);
    setSelectedStopIds(result.selectedStopIds);
    setNightsByStop(result.nightsByStop);
    setActivePreset(presetId);
    setPlanFeedback(null);
  };

  const handleToggleStopInRoute = (stopId: string) => {
    const stop = catalog.find((s) => s.id === stopId);
    if (!stop) return;
    const isCurrentlyIn = selectedSet.has(stopId);

    if (isCurrentlyIn) {
      if (summary.stops.length <= 2) return;
      const nextIds = summary.stops
        .map((s) => s.id)
        .filter((id) => id !== stopId);
      setSelectedStopIds(nextIds);
      setStartStopId(nextIds[0]);
      setEndStopId(nextIds[nextIds.length - 1]);
      setActivePreset(null);
      return;
    }

    // Adding a stop: merge in catalog order and expand Point A / Point B if outside current span
    const nextSet = new Set(selectedStopIds);
    nextSet.add(stopId);
    const ordered = catalog.filter((s) => nextSet.has(s.id)).map((s) => s.id);
    setSelectedStopIds(ordered);
    setStartStopId(ordered[0]);
    setEndStopId(ordered[ordered.length - 1]);
    setNightsByStop((prev) => ({
      ...prev,
      [stopId]:
        stop.isDeparturePort || stop.kind === 'waypoint'
          ? 0
          : prev[stopId] ?? 1,
    }));
    setActivePreset(null);
  };

  const handleAdjustNights = (stopId: string, delta: number) => {
    setNightsByStop((prev) => {
      const current = prev[stopId] ?? 0;
      const next = Math.max(0, Math.min(7, current + delta));
      return { ...prev, [stopId]: next };
    });
  };

  // Votes (Heart toggle)
  const executeToggleVote = async (stopId: string, authedCrew?: CrewProfile) => {
    const activeCrew = authedCrew ?? crew;
    if (!activeCrew) {
      openAuthModal({
        mode: 'signup',
        reason: 'Sign in or join with the boat invite code to heart favorite anchorages.',
        onAuthenticated: (signedIn) => {
          void executeToggleVote(stopId, signedIn);
        },
      });
      return;
    }

    if (votingInFlightRef.current.has(stopId) || votingStopIds[stopId]) return;
    votingInFlightRef.current.add(stopId);
    setVotingStopIds((prev) => ({ ...prev, [stopId]: true }));
    try {
      const res = await fetch('/api/passages/votes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          anchorageId: stopId,
          legNumber: passage.legNumber,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        voted?: boolean;
        count?: number;
      };
      if (res.ok && data.success) {
        collabVersionRef.current += 1;
        setCollabState((prev) => {
          const existing = prev.votesByAnchorage[stopId] ?? EMPTY_VOTE;
          const voted = Boolean(data.voted);
          const nextHandles = voted
            ? Array.from(new Set([...existing.voterHandles, activeCrew.handle]))
            : existing.voterHandles.filter((h) => h !== activeCrew.handle);
          const nextCrewIds = voted
            ? Array.from(new Set([...existing.voterCrewIds, activeCrew.id]))
            : existing.voterCrewIds.filter((id) => id !== activeCrew.id);
          return {
            ...prev,
            votesByAnchorage: {
              ...prev.votesByAnchorage,
              [stopId]: {
                count: typeof data.count === 'number' ? data.count : nextCrewIds.length,
                voterCrewIds: nextCrewIds,
                voterHandles: nextHandles,
                votedByMe: voted,
              },
            },
          };
        });
      }
    } finally {
      votingInFlightRef.current.delete(stopId);
      setVotingStopIds((prev) => ({ ...prev, [stopId]: false }));
    }
  };

  // Notes (Post & Delete)
  const handlePostNote = async (
    stopId: string,
    body: string,
    onSuccess?: () => void,
    authedCrew?: CrewProfile
  ): Promise<boolean> => {
    const activeCrew = authedCrew ?? crew;
    if (!activeCrew) {
      openAuthModal({
        mode: 'signup',
        reason: 'Sign in or join with the boat invite code to post a crew tip.',
        onAuthenticated: (signedIn) => {
          void handlePostNote(stopId, body, onSuccess, signedIn);
        },
      });
      return false;
    }

    try {
      const res = await fetch('/api/passages/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          anchorageId: stopId,
          legNumber: passage.legNumber,
          body,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        note?: AnchorageNoteRecord;
      };
      if (!res.ok || !data.success || !data.note) return false;
      const createdNote = data.note;
      collabVersionRef.current += 1;
      setCollabState((prev) => ({
        ...prev,
        notesByAnchorage: {
          ...prev.notesByAnchorage,
          [stopId]: [createdNote, ...(prev.notesByAnchorage[stopId] ?? [])],
        },
      }));
      onSuccess?.();
      return true;
    } catch {
      return false;
    }
  };

  const handleDeleteNote = async (noteId: string, stopId: string) => {
    try {
      const res = await fetch(`/api/passages/notes/${noteId}`, {
        method: 'DELETE',
        cache: 'no-store',
      });
      if (!res.ok) return;
      collabVersionRef.current += 1;
      setCollabState((prev) => ({
        ...prev,
        notesByAnchorage: {
          ...prev.notesByAnchorage,
          [stopId]: (prev.notesByAnchorage[stopId] ?? []).filter(
            (n) => n.id !== noteId
          ),
        },
      }));
    } catch {
      // Ignore transient network errors
    }
  };

  // Custom Pin Created / Deleted
  const handleCustomPinCreated = (pin: PlannerAnchorage) => {
    collabVersionRef.current += 1;
    setCollabState((prev) => ({
      ...prev,
      customAnchorages: [...prev.customAnchorages, pin],
    }));
    setInspectedStopId(pin.id);
    setPlanFeedback({
      type: 'success',
      message: `Dropped custom pin "${pin.name}" on Leg ${passage.legNumber}. Click "Include in Route" to add it to your track!`,
    });
  };

  const handleDeleteCustomPin = async (pinId: string) => {
    setPlanFeedback(null);
    try {
      const res = await fetch(`/api/passages/custom-anchorages/${pinId}`, {
        method: 'DELETE',
        cache: 'no-store',
      });
      if (!res.ok) {
        let errorMsg = 'Could not delete custom anchorage pin.';
        try {
          const data = (await res.json()) as { message?: string };
          if (data?.message) errorMsg = data.message;
        } catch {
          // Keep default error message
        }
        setPlanFeedback({
          type: 'error',
          message: errorMsg,
        });
        return;
      }

      collabVersionRef.current += 1;
      const nextCustomAnchorages = collabState.customAnchorages.filter(
        (c) => c.id !== pinId
      );
      const nextCatalog = getLegAnchorageCatalog(
        passage.legNumber,
        nextCustomAnchorages
      );
      const validIds = new Set(nextCatalog.map((s) => s.id));
      const nextSelected = selectedStopIds.filter(
        (id) => id !== pinId && validIds.has(id)
      );

      setCollabState((prev) => ({
        ...prev,
        customAnchorages: prev.customAnchorages.filter((c) => c.id !== pinId),
      }));

      if (
        nextSelected.length < 2 ||
        startStopId === pinId ||
        endStopId === pinId
      ) {
        if (nextSelected.length >= 2) {
          const ordered = nextCatalog
            .filter((s) => nextSelected.includes(s.id))
            .map((s) => s.id);
          setSelectedStopIds(ordered);
          setStartStopId(ordered[0]);
          setEndStopId(ordered[ordered.length - 1]);
        } else {
          const fallback = buildPresetSelection(nextCatalog, 'classic');
          setStartStopId(fallback.startStopId);
          setEndStopId(fallback.endStopId);
          setSelectedStopIds(fallback.selectedStopIds);
          setNightsByStop(fallback.nightsByStop);
          setActivePreset('classic');
        }
      } else {
        setSelectedStopIds(nextSelected);
      }

      if (inspectedStopId === pinId) {
        setInspectedStopId(null);
        setShow3DCove(false);
      }

      setPlanFeedback({
        type: 'success',
        message: 'Deleted custom anchorage pin.',
      });
    } catch {
      setPlanFeedback({
        type: 'error',
        message: 'Network error deleting custom anchorage pin.',
      });
    }
  };

  // Saved Passage Plan CRUD
  const savePlanAction = async (
    mode: 'create' | 'update' | 'duplicate',
    authedCrew?: CrewProfile
  ) => {
    const activeCrew = authedCrew ?? crew;
    if (!activeCrew) {
      openAuthModal({
        mode: 'signup',
        reason: 'Sign in or join with the boat invite code to save and share a route draft.',
        onAuthenticated: (signedIn) => {
          void savePlanAction(mode, signedIn);
        },
      });
      return;
    }

    if (summary.stops.length < 2) {
      setPlanFeedback({
        type: 'error',
        message: 'Select at least 2 stops (Point A and Point B) before saving a draft.',
      });
      return;
    }

    const baseTitle = planTitle.trim() || `${passage.shortTitle} Draft`;
    const finalTitle =
      mode === 'duplicate'
        ? `${baseTitle.slice(0, 65)} (Copy)`
        : baseTitle;

    const cleanNights: Record<string, number> = {};
    for (const s of summary.stops) {
      cleanNights[s.id] = Math.max(0, Math.min(14, nightsByStop[s.id] ?? 0));
    }

    setSavingPlan(true);
    setPlanFeedback(null);
    try {
      const isUpdate = mode === 'update' && activePlan;
      const url = isUpdate
        ? `/api/passages/plans/${activePlan.id}`
        : '/api/passages/plans';
      const method = isUpdate ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          ...(isUpdate ? {} : { legNumber: passage.legNumber }),
          title: finalTitle,
          description: planDescription.trim(),
          startStopId: summary.stops[0].id,
          endStopId: summary.stops[summary.stops.length - 1].id,
          selectedStopIds: summary.stops.map((s) => s.id),
          nightsByStop: cleanNights,
          monthIndex,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        plan?: SavedPassagePlan;
        message?: string;
      };
      if (!res.ok || !data.success || !data.plan) {
        setPlanFeedback({
          type: 'error',
          message: data.message || 'Could not save passage draft.',
        });
        return;
      }

      const savedPlan = data.plan;
      collabVersionRef.current += 1;
      setCollabState((prev) => {
        const others = prev.plans.filter((p) => p.id !== savedPlan.id);
        return {
          ...prev,
          plans: [savedPlan, ...others],
        };
      });
      setActivePlanId(savedPlan.id);
      setPlanTitle(savedPlan.title);
      setPlanDescription(savedPlan.description || '');
      setPlanFormOpen(false);
      onActivePlanChangeRef.current?.(savedPlan.id);
      setPlanFeedback({
        type: 'success',
        message: isUpdate
          ? `Updated draft "${savedPlan.title}".`
          : `Saved draft "${savedPlan.title}" — ready to share!`,
      });
    } catch {
      setPlanFeedback({
        type: 'error',
        message: 'Network error saving passage draft.',
      });
    } finally {
      setSavingPlan(false);
    }
  };

  const handleToggleOfficialPlan = async () => {
    if (!crew?.isSkipper || !activePlan) return;
    setSavingPlan(true);
    setPlanFeedback(null);
    try {
      const nextOfficial = !activePlan.isOfficial;
      const res = await fetch(`/api/passages/plans/${activePlan.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ isOfficial: nextOfficial }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        plan?: SavedPassagePlan;
        message?: string;
      };
      if (!res.ok || !data.success || !data.plan) {
        setPlanFeedback({
          type: 'error',
          message: data.message || 'Could not update Official Boat Plan flag.',
        });
        return;
      }
      const updated = data.plan;
      collabVersionRef.current += 1;
      setCollabState((prev) => ({
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === updated.id
            ? updated
            : nextOfficial
              ? { ...p, isOfficial: false }
              : p
        ),
      }));
      setPlanFeedback({
        type: 'success',
        message: nextOfficial
          ? `Pinned "${updated.title}" as the Official Boat Plan for Leg ${passage.legNumber}.`
          : `Unpinned "${updated.title}" from Official Boat Plan.`,
      });
    } catch {
      setPlanFeedback({
        type: 'error',
        message: 'Network error updating Official Boat Plan.',
      });
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!crew || !activePlan) return;
    if (!crew.isSkipper && crew.id !== activePlan.crewId) return;
    setSavingPlan(true);
    setPlanFeedback(null);
    try {
      const res = await fetch(`/api/passages/plans/${activePlan.id}`, {
        method: 'DELETE',
        cache: 'no-store',
      });
      if (!res.ok) {
        setPlanFeedback({
          type: 'error',
          message: 'Could not delete passage draft.',
        });
        return;
      }
      const deletedTitle = activePlan.title;
      const deletedId = activePlan.id;
      collabVersionRef.current += 1;
      setCollabState((prev) => ({
        ...prev,
        plans: prev.plans.filter((p) => p.id !== deletedId),
      }));
      setActivePlanId(null);
      onActivePlanChangeRef.current?.(null);
      setPlanFeedback({
        type: 'success',
        message: `Deleted draft "${deletedTitle}".`,
      });
    } catch {
      setPlanFeedback({
        type: 'error',
        message: 'Network error deleting passage draft.',
      });
    } finally {
      setSavingPlan(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (typeof window === 'undefined') return;
    const url = new URL('/passages', window.location.origin);
    url.searchParams.set('leg', passage.id);
    if (activePlanId) {
      url.searchParams.set('plan', activePlanId);
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {
      setPlanFeedback({
        type: 'error',
        message: `Share URL: ${url.toString()}`,
      });
    }
  };

  // GPX 1.1 Download
  const handleDownloadGpx = () => {
    if (summary.stops.length < 2) return;
    const xml = generateCustomPassageGpx({
      passageTitle: `${passage.fromName} to ${passage.toName}`,
      legNumber: passage.legNumber,
      planTitle: activePlan?.title || planTitle || passage.shortTitle,
      summary,
    });
    const filename = getCustomPassageGpxFilename(
      passage.legNumber,
      activePlan?.title || planTitle || passage.shortTitle
    );
    const blob = new Blob([xml], { type: 'application/gpx+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  };

  const handleCopyFloatPlan = async () => {
    try {
      await navigator.clipboard.writeText(floatPlanText);
      setCopiedFloatPlan(true);
      window.setTimeout(() => setCopiedFloatPlan(false), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  // Visible stops in the Stop & Hop Ledger (synced with map filter)
  const ledgerStops = useMemo(() => {
    return catalog.filter((stop) => {
      if (mapFilter === 'featured') {
        return stop.tier === 'featured' || Boolean(stop.isFamilyDestination);
      }
      if (mapFilter === 'route') return selectedSet.has(stop.id);
      if (mapFilter === 'favorites') {
        return (collabState.votesByAnchorage[stop.id]?.count ?? 0) > 0;
      }
      return true;
    });
  }, [catalog, mapFilter, selectedSet, collabState.votesByAnchorage]);

  const familyStops = useMemo(
    () => catalog.filter((stop) => Boolean(stop.isFamilyDestination)),
    [catalog]
  );

  const canEditActivePlan = Boolean(
    crew && activePlan && (crew.isSkipper || crew.id === activePlan.crewId)
  );

  const sortedPlans = useMemo(() => {
    return [...collabState.plans].sort((a, b) => {
      if (a.isOfficial !== b.isOfficial) return a.isOfficial ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [collabState.plans]);

  return (
    <section
      aria-label={`Interactive Anchorage Route Builder for Leg ${passage.legNumber}`}
      className="space-y-5"
    >
      {/* Section Header + Point A / Point B + Presets + Saved Plans Bar */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
              INTERACTIVE CHARTROOM &middot; LEG{' '}
              {String(passage.legNumber).padStart(2, '0')} &middot;{' '}
              <span className="tabular-nums">{catalog.length} STOPS</span>
            </p>
            <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              ANCHORAGE-TO-ANCHORAGE ROUTE BUILDER
            </h2>
            <p className="text-xs sm:text-sm text-[#2D4E5E] max-w-2xl">
              Pick any Point A &rarr; Point B along this leg, toggle coves on the chart or ledger, and watch hop bearings, J49 polar times, and overnight watches react live to the{' '}
              <strong className="text-[#09384E]">
                {conditions.monthFull} ({conditions.avgWindKts} kt {conditions.windDirLabel})
              </strong>{' '}
              wind workbench above.
            </p>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {PRESET_OPTIONS.map((opt) => {
              const active = activePreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.blurb}
                  onClick={() => handleApplyPreset(opt.id)}
                  className={`px-3.5 py-2 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                      : 'bg-[#F2F4E7] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Point A -> Point B Selectors + Saved Drafts Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-[#D4D7C5]">
          {/* Point A */}
          <label className="lg:col-span-3 block space-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B7A5E]">
              Point A (Start Stop)
            </span>
            <ChartSelect
              id="route-point-a"
              selectSize="sm"
              value={startStopId}
              onChange={(e) => updateEndpoints(e.target.value, endStopId)}
            >
              {catalog.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.milepostNM} NM — {s.shortName}
                  {s.tier === 'custom' ? ' (Pin)' : ''}
                </option>
              ))}
            </ChartSelect>
          </label>

          {/* Point B */}
          <label className="lg:col-span-3 block space-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D84F29]">
              Point B (Finish Stop)
            </span>
            <ChartSelect
              id="route-point-b"
              selectSize="sm"
              value={endStopId}
              onChange={(e) => updateEndpoints(startStopId, e.target.value)}
            >
              {catalog.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.milepostNM} NM — {s.shortName}
                  {s.tier === 'custom' ? ' (Pin)' : ''}
                </option>
              ))}
            </ChartSelect>
          </label>

          {/* Saved Drafts Dropdown */}
          <div className="lg:col-span-6 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C] flex items-center gap-1">
                <Bookmark className="w-3 h-3" />
                <span>
                  Saved Crew Drafts ({sortedPlans.length})
                  {loadingCollab ? ' · Syncing...' : ''}
                </span>
              </span>
              {activePlan?.isOfficial && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#C39F58]/25 border border-[#8C6B2C]/40 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#8C6B2C]">
                  <Award className="w-3 h-3" />
                  Official Boat Plan
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ChartSelect
                selectSize="sm"
                wrapperClassName="flex-1 min-w-[180px]"
                active={Boolean(activePlanId)}
                aria-label="Select a saved passage draft"
                value={activePlanId ?? ''}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  if (!chosenId) {
                    setActivePlanId(null);
                    onActivePlanChangeRef.current?.(null);
                    return;
                  }
                  const found = sortedPlans.find((p) => p.id === chosenId);
                  if (found) applySavedPlan(found, true);
                }}
              >
                <option value="">Unsaved Working Route</option>
                {sortedPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.isOfficial ? '[Official] ' : ''}
                    {p.title} (@{p.authorHandle} · {p.selectedStopIds.length}{' '}
                    stops)
                  </option>
                ))}
              </ChartSelect>

              <button
                type="button"
                onClick={() => {
                  setPlanFormOpen((prev) => !prev);
                  setPlanFeedback(null);
                }}
                className="px-3 py-2 rounded-xl bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#C39F58]" />
                <span>{activePlan ? 'Save / Edit' : 'Save Draft'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="px-3 py-2 rounded-xl bg-[#F2F4E7] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedShareLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#1B7A5E]" />
                    <span className="text-[#1B7A5E]">Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-[#1B576E]" />
                    <span>Share Link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Save / Update / Duplicate / Pin Official Panel */}
        {planFormOpen && (
          <div className="rounded-xl border border-[#C8B484] bg-[#F2F4E7] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                {activePlan
                  ? `Draft: "${activePlan.title}" by @${activePlan.authorHandle}`
                  : `Save New Leg ${passage.legNumber} Draft`}
              </span>
              <button
                type="button"
                onClick={() => setPlanFormOpen(false)}
                aria-label="Close draft editor"
                className="p-1 text-[#53717F] hover:text-[#09384E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                minLength={2}
                maxLength={80}
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                placeholder="Draft title (e.g. Kevin's Baja Gunkhole)"
                className="md:col-span-5 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 focus:border-[#1B576E]"
              />
              <input
                type="text"
                maxLength={300}
                value={planDescription}
                onChange={(e) => setPlanDescription(e.target.value)}
                placeholder="Short pitch or notes for crew (optional)"
                className="md:col-span-7 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 focus:border-[#1B576E]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {canEditActivePlan && (
                  <button
                    type="button"
                    disabled={savingPlan}
                    onClick={() => void savePlanAction('update')}
                    className="px-4 py-2 rounded-full bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] font-bold text-xs uppercase tracking-[0.1em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Update Draft</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={savingPlan}
                  onClick={() =>
                    void savePlanAction(activePlan ? 'duplicate' : 'create')
                  }
                  className="px-4 py-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.1em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {activePlan ? 'Duplicate as Mine' : 'Save New Draft'}
                  </span>
                </button>

                {crew?.isSkipper && activePlan && (
                  <button
                    type="button"
                    disabled={savingPlan}
                    onClick={() => void handleToggleOfficialPlan()}
                    className={`px-3.5 py-2 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider border inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                      activePlan.isOfficial
                        ? 'bg-[#C39F58]/25 border-[#8C6B2C] text-[#09384E]'
                        : 'bg-[#FAFBF4] border-[#C8B484] text-[#8C6B2C] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>
                      {activePlan.isOfficial
                        ? 'Unpin Official'
                        : 'Pin Official Boat Plan'}
                    </span>
                  </button>
                )}
              </div>

              {canEditActivePlan && (
                <button
                  type="button"
                  disabled={savingPlan}
                  onClick={() => void handleDeletePlan()}
                  className="px-3 py-1.5 rounded-full border border-[#D84F29]/40 bg-[#FAFBF4] hover:bg-[#D84F29]/10 text-[#D84F29] font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Draft</span>
                </button>
              )}
            </div>
          </div>
        )}

        {planFeedback && (
          <div
            role={planFeedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs ${
              planFeedback.type === 'error'
                ? 'border border-[#D84F29]/40 bg-[#D84F29]/10 text-[#09384E]'
                : 'border border-[#1B7A5E]/30 bg-[#E3F0F0] text-[#09384E]'
            }`}
          >
            {planFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[#D84F29] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#1B7A5E] shrink-0" />
            )}
            <span>{planFeedback.message}</span>
          </div>
        )}
      </div>

      {/* Special Family Destination Spotlight Banner (e.g., Leg 6 Miami — Brickell) */}
      {familyStops.length > 0 && (
        <div className="space-y-3">
          {familyStops.map((fam) => {
            const famInRoute = selectedSet.has(fam.id);
            return (
              <div
                key={fam.id}
                className="rounded-2xl border border-[#BE185D]/35 bg-[#FFFDF9] p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {fam.imageUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        lastLedgerTriggerRef.current = e.currentTarget;
                        setInspectedStopId(fam.id);
                      }}
                      className="relative h-16 w-24 sm:h-20 sm:w-32 rounded-xl overflow-hidden border border-[#C8B484] bg-[#09384E] shrink-0 shadow-sm cursor-pointer group"
                      title={`Inspect ${fam.name}`}
                    >
                      <img
                        src={fam.imageUrl}
                        alt={fam.imageAlt || fam.name}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </button>
                  )}
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#BE185D]">
                        <Heart className="w-3 h-3 fill-current" aria-hidden="true" />
                        <span>Special Family Stop &middot; {fam.milepostNM} NM</span>
                      </span>
                      <span className="font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#E3F0F0] text-[#1B576E]">
                        {famInRoute ? 'Included in Route' : 'Optional Detour'}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg sm:text-xl font-bold text-[#09384E] leading-snug">
                      {fam.name}
                    </h3>
                    {fam.subtitle && (
                      <p className="text-xs text-[#2D4E5E] leading-relaxed">
                        {fam.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      lastLedgerTriggerRef.current = e.currentTarget;
                      setInspectedStopId(fam.id);
                    }}
                    className="min-h-[38px] px-4 py-2 rounded-full bg-[#BE185D] hover:bg-[#9D174D] text-[#FAFBF4] font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 shadow-sm cursor-pointer"
                  >
                    Open Family Card
                  </button>
                  {!famInRoute && (
                    <button
                      type="button"
                      onClick={() => handleToggleStopInRoute(fam.id)}
                      className="min-h-[38px] px-3.5 py-2 rounded-full border border-[#BE185D]/40 bg-[#FAFBF4] hover:bg-[#BE185D]/10 text-[#BE185D] font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer"
                    >
                      + Add to Route
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Split 12-Column Chartroom Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Interactive MapLibre Leg Chart (Always Live & Visible) */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          <LegRouteMap
            legNumber={passage.legNumber}
            catalog={catalog}
            selectedStopIds={selectedStopIds}
            inspectedStopId={inspectedStopId}
            votesByAnchorage={collabState.votesByAnchorage}
            mapFilter={mapFilter}
            onMapFilterChange={setMapFilter}
            show3DCove={show3DCove}
            onToggle3DCove={setShow3DCove}
            onInspectStop={(id) => setInspectedStopId(id)}
            onCustomPinCreated={handleCustomPinCreated}
          />
        </div>

        {/* Right 5 Cols: Scrollable Interactive Stop & Hop Ledger + In-Place Slide-Over Inspector */}
        <div
          className={`lg:col-span-5 min-w-0 relative bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl overflow-hidden shadow-sm flex flex-col lg:h-[clamp(476px,calc(100dvh-204px),616px)] ${
            inspectedStop ? 'min-h-[460px]' : ''
          }`}
        >
          <div
            aria-hidden={Boolean(inspectedStop)}
            inert={Boolean(inspectedStop)}
            className={`shrink-0 px-4 py-3 border-b border-[#D4D7C5] bg-[#F2F4E7] flex items-center justify-between gap-2 ${
              inspectedStop ? 'invisible' : ''
            }`}
          >
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                STOP &amp; HOP LEDGER
              </p>
              <p className="text-xs text-[#2D4E5E] tabular-nums">
                <strong className="text-[#09384E]">
                  {summary.stops.length}
                </strong>{' '}
                in route &middot;{' '}
                <strong className="text-[#09384E]">{summary.hops.length}</strong>{' '}
                hops &middot; showing {ledgerStops.length}
              </p>
            </div>
            <span className="font-mono text-[10px] font-bold text-[#1B576E] bg-[#E3F0F0] border border-[#CBE3E6] rounded-full px-2.5 py-1 tabular-nums">
              {conditions.avgWindKts} kt {conditions.windDirLabel}
            </span>
          </div>

          <div
            aria-hidden={Boolean(inspectedStop)}
            inert={Boolean(inspectedStop)}
            className={`flex-1 min-h-0 max-h-[540px] lg:max-h-none overflow-y-auto overscroll-contain divide-y divide-[#D4D7C5]/70 ${
              inspectedStop ? 'invisible' : ''
            }`}
          >
            {ledgerStops.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-[#53717F]">
                  No anchorages match the current filter yet.
                </p>
                <button
                  type="button"
                  onClick={() => setMapFilter('all')}
                  className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E] hover:underline cursor-pointer"
                >
                  Show All {catalog.length} Stops
                </button>
              </div>
            ) : (
              ledgerStops.map((stop) => {
                const inRoute = selectedSet.has(stop.id);
                const routeIdx = routeIndexMap.get(stop.id);
                const isPointA = routeIdx === 0;
                const isPointB =
                  routeIdx !== undefined &&
                  routeIdx === summary.stops.length - 1;
                const isInspected = stop.id === inspectedStopId;
                const nights = nightsByStop[stop.id] ?? 0;
                const vote = collabState.votesByAnchorage[stop.id] ?? EMPTY_VOTE;
                const noteCount =
                  collabState.notesByAnchorage[stop.id]?.length ?? 0;
                const nextHop = inRoute ? hopAfterStopId.get(stop.id) : undefined;
                const disableNights =
                  stop.isDeparturePort || stop.kind === 'waypoint';

                return (
                  <React.Fragment key={stop.id}>
                    <div
                      className={`px-3.5 py-2.5 transition-colors ${
                        isInspected
                          ? 'bg-[#CBE3E6]/65 border-y border-[#09384E] font-semibold'
                          : stop.isFamilyDestination
                            ? 'bg-[#FFF7FA] ring-1 ring-inset ring-[#BE185D]/25'
                            : inRoute
                              ? 'bg-[#FAFBF4]'
                              : 'bg-[#F2F4E7]/45 hover:bg-[#F2F4E7]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        {/* Left: Checkbox + Badge + Clickable Title */}
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={inRoute}
                            disabled={inRoute && summary.stops.length <= 2}
                            onChange={() => handleToggleStopInRoute(stop.id)}
                            aria-label={`Include ${stop.name} in route`}
                            className="mt-1 h-4 w-4 rounded border-[#8C6B2C] accent-[#09384E] cursor-pointer shrink-0"
                          />

                          <button
                            type="button"
                            onClick={(e) => {
                              lastLedgerTriggerRef.current = e.currentTarget;
                              setInspectedStopId(stop.id);
                            }}
                            className="text-left min-w-0 flex-1 rounded-md cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              {inRoute && routeIdx !== undefined && (
                                <span
                                  className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full font-mono text-[10px] font-bold tabular-nums text-[#FAFBF4] ${
                                    stop.isFamilyDestination
                                      ? 'bg-[#BE185D]'
                                      : isPointA || isPointB
                                        ? 'bg-[#D84F29]'
                                        : 'bg-[#09384E]'
                                  }`}
                                >
                                  {routeIdx + 1}
                                </span>
                              )}
                              <span className="text-xs font-bold text-[#09384E] group-hover:text-[#D84F29] transition-colors truncate">
                                {stop.shortName}
                              </span>
                              <span
                                className={`inline-flex items-center gap-0.5 font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                  stop.isFamilyDestination
                                    ? 'bg-[#BE185D] text-[#FAFBF4]'
                                    : stop.tier === 'featured'
                                      ? 'bg-[#C39F58]/25 text-[#8C6B2C]'
                                      : stop.tier === 'custom'
                                        ? 'bg-[#D84F29]/15 text-[#D84F29]'
                                        : stop.kind === 'waypoint'
                                          ? 'bg-[#09384E]/10 text-[#09384E]'
                                          : 'bg-[#1B7A5E]/15 text-[#1B7A5E]'
                                }`}
                              >
                                {stop.isFamilyDestination ? (
                                  <>
                                    <Heart className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                                    <span>Family</span>
                                  </>
                                ) : stop.tier === 'featured' ? (
                                  'Featured'
                                ) : stop.tier === 'custom' ? (
                                  'Pin'
                                ) : stop.kind === 'waypoint' ? (
                                  'WP'
                                ) : (
                                  'Light'
                                )}
                              </span>
                              {isInspected && (
                                <span className="rounded-full bg-[#09384E] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#FAFBF4]">
                                  Inspecting
                                </span>
                              )}
                            </div>

                            <div className="font-mono text-[10px] text-[#53717F] tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2">
                              <span>{stop.milepostNM} NM</span>
                              {stop.depthFt && <span>{stop.depthFt} ft</span>}
                              {noteCount > 0 && (
                                <span className="text-[#1B576E]">
                                  {noteCount} {noteCount === 1 ? 'tip' : 'tips'}
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        {/* Right: Nights Stepper + Heart Vote */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {inRoute && !disableNights && (
                            <div
                              className="inline-flex items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-1 py-0.5"
                              title="Nights at anchor"
                            >
                              <button
                                type="button"
                                disabled={nights <= 0}
                                onClick={() => handleAdjustNights(stop.id, -1)}
                                aria-label={`Fewer nights at ${stop.shortName}`}
                                className="p-0.5 text-[#09384E] hover:text-[#D84F29] disabled:opacity-35 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-1.5 font-mono text-[10px] font-bold text-[#09384E] tabular-nums">
                                {nights}n
                              </span>
                              <button
                                type="button"
                                disabled={nights >= 7}
                                onClick={() => handleAdjustNights(stop.id, 1)}
                                aria-label={`More nights at ${stop.shortName}`}
                                className="p-0.5 text-[#09384E] hover:text-[#D84F29] disabled:opacity-35 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={Boolean(votingStopIds[stop.id])}
                            onClick={() => void executeToggleVote(stop.id)}
                            aria-pressed={vote.votedByMe}
                            aria-label={`Heart ${stop.shortName}`}
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[10px] font-bold tabular-nums border transition-colors cursor-pointer disabled:opacity-50 ${
                              vote.votedByMe
                                ? 'bg-[#D84F29] border-[#D84F29] text-[#FAFBF4]'
                                : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#53717F] hover:border-[#D84F29]/50 hover:text-[#D84F29]'
                            }`}
                          >
                            <Heart
                              className={`w-3 h-3 ${
                                vote.votedByMe ? 'fill-current' : ''
                              }`}
                            />
                            <span>{vote.count}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Live Interleaved Hop Connector Row */}
                    {nextHop && (
                      <div className="px-4 py-2 bg-[#E3F0F0]/55 border-l-2 border-[#1B576E] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[#09384E] tabular-nums">
                          <Navigation className="w-3 h-3 text-[#D84F29] shrink-0" />
                          <span className="font-bold">
                            {nextHop.distanceNM} NM
                          </span>
                          <span className="text-[#53717F]">&middot;</span>
                          <span>
                            {String(nextHop.bearingDeg).padStart(3, '0')}&deg;T (
                            {nextHop.compassDir})
                          </span>
                          <span className="text-[#53717F]">&middot;</span>
                          <span className="font-bold text-[#1B576E]">
                            {nextHop.sailHours}h
                          </span>
                          <span className="text-[#53717F]">&middot;</span>
                          <span className="font-sans text-[10px] text-[#2D4E5E] inline-flex items-center gap-1">
                            <Wind className="w-3 h-3 text-[#1B576E]" />
                            {nextHop.isMotorSailFloor
                              ? 'Motor-Sail'
                              : nextHop.pointOfSail}
                          </span>
                        </div>

                        <span
                          className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0 ${
                            nextHop.watchCategory === 'Multi-Day Watch'
                              ? 'bg-[#D84F29] text-white'
                              : nextHop.watchCategory === 'Overnight'
                                ? 'bg-[#C39F58]/30 text-[#8C6B2C] border border-[#8C6B2C]/40'
                                : 'bg-[#FAFBF4] text-[#1B7A5E] border border-[#1B7A5E]/30'
                          }`}
                        >
                          {nextHop.watchCategory !== 'Day-Hop' && (
                            <Moon className="w-2.5 h-2.5" />
                          )}
                          <span>{nextHop.watchCategory}</span>
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </div>

          {inspectedStop && (
            <div className="absolute inset-0 z-20 flex flex-col bg-[#FAFBF4] overflow-y-auto overscroll-contain p-3.5 sm:p-4">
              <AnchorageInspectorDrawer
                key={inspectedStop.id}
                stop={inspectedStop}
                isInRoute={selectedSet.has(inspectedStop.id)}
                isStartStop={summary.stops[0]?.id === inspectedStop.id}
                isEndStop={
                  summary.stops[summary.stops.length - 1]?.id ===
                  inspectedStop.id
                }
                canRemoveFromRoute={summary.stops.length > 2}
                voteSummary={
                  collabState.votesByAnchorage[inspectedStop.id] ?? EMPTY_VOTE
                }
                isVoting={Boolean(votingStopIds[inspectedStop.id])}
                notes={collabState.notesByAnchorage[inspectedStop.id] ?? []}
                canView3DCove={canView3DCoveForInspected}
                is3DCoveActive={show3DCove}
                onToggle3DCove={() => setShow3DCove((v) => !v)}
                onToggleInRoute={handleToggleStopInRoute}
                onSetPointA={(id) => updateEndpoints(id, endStopId)}
                onSetPointB={(id) => updateEndpoints(startStopId, id)}
                onToggleVote={(id) => void executeToggleVote(id)}
                onPostNote={(id, body, onSuccess) =>
                  handlePostNote(id, body, onSuccess)
                }
                onDeleteNote={handleDeleteNote}
                onDeleteCustomPin={handleDeleteCustomPin}
                onClose={() => {
                  setInspectedStopId(null);
                  setShow3DCove(false);
                  window.requestAnimationFrame(() =>
                    lastLedgerTriggerRef.current?.focus()
                  );
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Pelagic Navy Telemetry & Export Strip */}
      <div className="bg-[#09384E] text-[#FAFBF4] border border-[#1B576E] rounded-2xl p-5 sm:p-6 shadow-md space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C39F58]">
              Total Distance
            </p>
            <p className="font-display text-3xl tracking-[0.04em] tabular-nums leading-tight mt-0.5">
              {summary.totalNM.toLocaleString()}{' '}
              <span className="text-base text-[#CBE3E6]">NM</span>
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C39F58]">
              Est. Sail Time
            </p>
            <p className="font-display text-3xl tracking-[0.04em] tabular-nums leading-tight mt-0.5">
              {summary.totalSailHours}
              <span className="text-base text-[#CBE3E6]">h</span>
            </p>
            <p className="font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              {summary.totalSailDays}d @ {summary.avgSogKts} kts avg
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C39F58]">
              Nights at Anchor
            </p>
            <p className="font-display text-3xl tracking-[0.04em] tabular-nums leading-tight mt-0.5">
              {summary.totalAnchorNights}
              <span className="text-base text-[#CBE3E6]">n</span>
            </p>
            <p className="font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              {summary.totalTripDays}d total span
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C39F58]">
              Night Watches
            </p>
            <p className="font-display text-3xl tracking-[0.04em] tabular-nums leading-tight mt-0.5">
              {summary.overnightCount + summary.multiDayCount}
            </p>
            <p className="font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              {summary.overnightCount} overnight &middot; {summary.multiDayCount}{' '}
              multi-day
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C39F58]">
              Sea vs. Anchor
            </p>
            <p className="font-display text-3xl tracking-[0.04em] tabular-nums leading-tight mt-0.5">
              {summary.seaPct}%{' '}
              <span className="text-base text-[#CBE3E6]">
                / {summary.anchorPct}%
              </span>
            </p>
            <p className="font-mono text-[10px] text-[#CBE3E6]">
              Underway / At Hook
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C39F58]">
              Est. Arrival
            </p>
            <p className="font-display text-3xl tracking-[0.04em] tabular-nums leading-tight mt-0.5">
              {formatShortDate(new Date(summary.estimatedArrivalIso))}
            </p>
            <p className="font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              Departs {formatShortDate(new Date(summary.startDateIso))}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#1B576E] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <p className="font-mono text-[10px] text-[#CBE3E6]/90 max-w-2xl leading-relaxed flex items-start gap-1.5">
            <Anchor className="w-3.5 h-3.5 text-[#C39F58] shrink-0 mt-0.5" />
            <span>
              Planning reference only &mdash; always verify routes against
              official hydrographic ENCs, live weather routing, and local Notice
              to Mariners.
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={summary.stops.length < 2}
              onClick={handleDownloadGpx}
              className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Export Route GPX</span>
            </button>

            <button
              type="button"
              disabled={summary.stops.length < 2}
              onClick={() => setFloatPlanOpen(true)}
              className="min-h-[42px] px-4 py-2.5 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-4 h-4 text-[#1B576E]" />
              <span>Float Plan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPlanFormOpen(true);
                setPlanFeedback(null);
              }}
              className="min-h-[42px] px-4 py-2.5 rounded-full border border-[#C39F58] bg-[#062535] hover:bg-[#1B576E] text-[#FAFBF4] font-bold text-xs uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4 text-[#C39F58]" />
              <span>Save Draft Plan</span>
            </button>
          </div>
        </div>
      </div>

      {/* Float Plan Modal */}
      {floatPlanOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#062535]/70 backdrop-blur-[2px] p-4"
          onClick={() => setFloatPlanOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="float-plan-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-[#C8B484] bg-[#FAFBF4] text-[#09384E] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#D4D7C5] bg-[#F2F4E7] flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                  S/V SUR LA MER &middot; LEG{' '}
                  {String(passage.legNumber).padStart(2, '0')}
                </p>
                <h3
                  id="float-plan-modal-title"
                  className="font-serif text-xl font-bold text-[#09384E]"
                >
                  Passage Float Plan &amp; Waypoint Sheet
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFloatPlanOpen(false)}
                aria-label="Close float plan modal"
                className="p-2 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] text-[#09384E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              <pre className="whitespace-pre-wrap break-words rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 font-mono text-[11px] leading-relaxed text-[#09384E] tabular-nums">
                {floatPlanText}
              </pre>
              <div className="rounded-xl border border-[#C8B484] bg-[#FAFBF4] p-3 text-xs text-[#2D4E5E]">
                <strong className="text-[#09384E]">Disclaimer: </strong>
                {MANDATORY_GPX_DISCLAIMER}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#D4D7C5] bg-[#F2F4E7] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCopyFloatPlan()}
                className="px-4 py-2 rounded-full bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] font-bold text-xs uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedFloatPlan ? (
                  <>
                    <Check className="w-4 h-4 text-[#C39F58]" />
                    <span>Copied to Clipboard</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Float Plan</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#1B576E]" />
                <span>Print</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
