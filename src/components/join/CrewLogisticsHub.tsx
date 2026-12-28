'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useCrew } from '@/components/crew/CrewProvider';
import ChartSelect from '@/components/shared/ChartSelect';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  CURATED_VOYAGE_PRESETS,
  resolveKnownVoyageById,
} from '@/data/network/voyage-presets';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import {
  evaluateTravelWindowAlignment,
  scoreCrewMemberForWatch,
  scoreQualificationRecord,
} from '@/lib/crew-qualifications';
import { computeCrewChangeWindows } from '@/lib/voyage-customizer';
import { adaptVoyageToJoinableLegs } from '@/lib/voyage-leg-adapter';
import type { SavedScenarioSummary } from '@/components/voyages/VoyageModelerClient';
import type { VoyageScenario } from '@/types/routing';
import {
  SAILING_CERT_CATALOG,
  SO49_BERTH_CATALOG,
  SO49_BERTH_ZONES,
  type BerthId,
  type BerthStatus,
  type CrewLogisticsApiResponse,
  type CrewLogisticsSnapshot,
  type SailingCertCode,
  type VoyageBerthAssignmentRecord,
} from '@/types/crew-logistics';
import {
  AlertTriangle,
  Award,
  BedDouble,
  CheckCircle2,
  CheckSquare,
  Compass,
  Lock,
  Plane,
  Printer,
  Shield,
  ShieldCheck,
  Square,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

export interface CrewLogisticsHubProps {
  voyageId?: string;
  voyageTitle?: string;
  initialLegNumber?: number;
}

type HubTabId = 'berths' | 'travel' | 'qualifications';

const HUB_TABS: readonly {
  id: HubTabId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'berths', label: 'SO 49 Berth Allocator', shortLabel: 'Berths' },
  { id: 'travel', label: 'Flight & IATA Tracker', shortLabel: 'Flights & IATA' },
  {
    id: 'qualifications',
    label: 'Qualifications & Watch Readiness',
    shortLabel: 'Certs & Safety',
  },
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function savedToScenario(saved: SavedScenarioSummary): VoyageScenario {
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

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function fromDatetimeLocalToIso(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed);
  const candidate = hasOffset
    ? trimmed
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
      ? `${trimmed}:00Z`
      : `${trimmed}Z`;
  const ms = Date.parse(candidate);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

function formatUtcDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not set';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(d) + ' UTC';
}

function formatWindowDate(iso: string | null | undefined): string {
  if (!iso) return 'TBD';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export default function CrewLogisticsHub({
  voyageId,
  voyageTitle,
  initialLegNumber = 1,
}: CrewLogisticsHubProps) {
  const { crew, isLoading: crewLoading, openAuthModal } = useCrew();
  const [activeTab, setActiveTab] = useState<HubTabId>('berths');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const normalizedVoyageId = (voyageId || FLAGSHIP_VOYAGE_ID).trim() || FLAGSHIP_VOYAGE_ID;
  const [savedScenario, setSavedScenario] = useState<VoyageScenario | null>(null);
  const needsSavedUuidLookup =
    !resolveKnownVoyageById(normalizedVoyageId) &&
    UUID_REGEX.test(normalizedVoyageId);
  const [savedUuidResolvedFor, setSavedUuidResolvedFor] = useState<string | null>(
    () => (needsSavedUuidLookup ? null : normalizedVoyageId)
  );
  const isPendingSavedUuid =
    needsSavedUuidLookup && savedUuidResolvedFor !== normalizedVoyageId;

  // Fetch saved scenario metadata ONLY if voyageId is a custom UUID (public endpoint)
  useEffect(() => {
    if (!needsSavedUuidLookup) {
      setSavedScenario(null);
      return;
    }
    const controller = new AbortController();
    fetch('/api/voyages/scenarios', { signal: controller.signal, cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { scenarios?: SavedScenarioSummary[] } | null) => {
        if (controller.signal.aborted) return;
        const found = Array.isArray(data?.scenarios)
          ? data.scenarios.find((s) => s.id === normalizedVoyageId)
          : undefined;
        setSavedScenario(found ? savedToScenario(found) : null);
      })
      .catch(() => {
        // Fallback to flagship metadata if unavailable
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSavedUuidResolvedFor(normalizedVoyageId);
        }
      });
    return () => controller.abort();
  }, [needsSavedUuidLookup, normalizedVoyageId]);

  const activeScenario = useMemo<VoyageScenario>(() => {
    const known = resolveKnownVoyageById(normalizedVoyageId);
    if (known) return known;
    if (savedScenario && savedScenario.id === normalizedVoyageId) return savedScenario;
    return CURATED_VOYAGE_PRESETS[0];
  }, [normalizedVoyageId, savedScenario]);

  const { legs, timeline } = useMemo(
    () => adaptVoyageToJoinableLegs(activeScenario),
    [activeScenario]
  );

  const crewChangeWindows = useMemo(
    () => computeCrewChangeWindows(activeScenario, timeline, NAV_NODE_MAP),
    [activeScenario, timeline]
  );

  const [selectedLeg, setSelectedLeg] = useState<number>(() =>
    Math.max(1, Math.min(legs.length || 1, initialLegNumber))
  );

  const effectiveLeg = Math.max(1, Math.min(legs.length || 1, selectedLeg));

  useEffect(() => {
    if (selectedLeg !== effectiveLeg) {
      setSelectedLeg(effectiveLeg);
    }
  }, [selectedLeg, effectiveLeg]);

  const selectedLegObj = legs[effectiveLeg - 1] ?? legs[0];
  const departWindow = crewChangeWindows[effectiveLeg - 1] ?? crewChangeWindows[0] ?? null;
  const arriveWindow = crewChangeWindows[effectiveLeg] ?? null;

  // Authenticated logistics state — NEVER fetched when crew === null
  const [snapshot, setSnapshot] = useState<CrewLogisticsSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDeleteTravel, setConfirmDeleteTravel] = useState(false);
  const loadSeqRef = useRef(0);
  const savingCountRef = useRef(0);
  const activeContextRef = useRef<{ voyageId: string; legNumber: number }>({
    voyageId: activeScenario.id,
    legNumber: effectiveLeg,
  });
  activeContextRef.current = {
    voyageId: activeScenario.id,
    legNumber: effectiveLeg,
  };

  // Skipper berth editor state
  const [editingBerthId, setEditingBerthId] = useState<BerthId | null>(null);
  const [berthTargetCrewId, setBerthTargetCrewId] = useState<string>('');
  const [berthGuestLabel, setBerthGuestLabel] = useState<string>('');
  const [berthStatusInput, setBerthStatusInput] = useState<BerthStatus>('assigned');
  const [berthNoteInput, setBerthNoteInput] = useState<string>('');

  useEffect(() => {
    setEditingBerthId(null);
    setStatusMessage(null);
    setConfirmDeleteTravel(false);
  }, [activeScenario.id, effectiveLeg]);

  // Travel form state
  const [arrivalIata, setArrivalIata] = useState('');
  const [arrivalFlight, setArrivalFlight] = useState('');
  const [arrivalAtLocal, setArrivalAtLocal] = useState('');
  const [departureIata, setDepartureIata] = useState('');
  const [departureFlight, setDepartureFlight] = useState('');
  const [departureAtLocal, setDepartureAtLocal] = useState('');
  const [transferPlan, setTransferPlan] = useState('');
  const [bookingRef, setBookingRef] = useState('');

  // Qualifications form state
  const [selectedCerts, setSelectedCerts] = useState<SailingCertCode[]>([]);
  const [offshoreNm, setOffshoreNm] = useState<string>('0');
  const [nightWatchExp, setNightWatchExp] = useState(false);
  const [canSoloWatch, setCanSoloWatch] = useState(false);
  const [firstAidExpiry, setFirstAidExpiry] = useState('');
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');

  const hydrateFormsFromSnapshot = useCallback(
    (next: CrewLogisticsSnapshot, currentCrewId: string) => {
      const myTravel = next.itineraries.find((it) => it.crewId === currentCrewId);
      setArrivalIata(myTravel?.arrivalIata ?? departWindow?.iataCode ?? '');
      setArrivalFlight(myTravel?.arrivalFlight ?? '');
      setArrivalAtLocal(toDatetimeLocalValue(myTravel?.arrivalAt));
      setDepartureIata(myTravel?.departureIata ?? arriveWindow?.iataCode ?? '');
      setDepartureFlight(myTravel?.departureFlight ?? '');
      setDepartureAtLocal(toDatetimeLocalValue(myTravel?.departureAt));
      setTransferPlan(myTravel?.transferPlan ?? '');
      setBookingRef(myTravel?.bookingRef ?? '');

      const myQual = next.myQualification;
      setSelectedCerts(myQual?.certifications ?? []);
      setOffshoreNm(String(myQual?.offshoreNm ?? 0));
      setNightWatchExp(Boolean(myQual?.nightWatchExperience));
      setCanSoloWatch(Boolean(myQual?.canStandSoloWatch));
      setFirstAidExpiry(myQual?.firstAidExpiry ?? '');
      setDietaryNotes(myQual?.dietaryNotes ?? '');
      setEmergencyName(myQual?.emergencyContactName ?? '');
      setEmergencyPhone(myQual?.emergencyContactPhone ?? '');
      setEmergencyRelation(myQual?.emergencyContactRelation ?? '');
      setMedicalNotes(myQual?.medicalNotes ?? '');
    },
    [departWindow?.iataCode, arriveWindow?.iataCode]
  );

  // Fetch /api/crew/logistics ONLY when crew is signed in
  useEffect(() => {
    if (!crew) {
      setSnapshot(null);
      setLoading(false);
      setErrorMessage(null);
      setStatusMessage(null);
      setConfirmDeleteTravel(false);
      return;
    }

    if (isPendingSavedUuid) {
      setSnapshot(null);
      setLoading(true);
      setErrorMessage(null);
      return;
    }

    const seq = ++loadSeqRef.current;
    const controller = new AbortController();
    setLoading(true);
    setErrorMessage(null);

    fetch(
      `/api/crew/logistics?voyageId=${encodeURIComponent(activeScenario.id)}&leg=${effectiveLeg}`,
      {
        signal: controller.signal,
        cache: 'no-store',
      }
    )
      .then(async (res) => {
        const data = (await res.json()) as CrewLogisticsApiResponse;
        if (controller.signal.aborted || seq !== loadSeqRef.current) return;
        if (!res.ok || !data.success) {
          setErrorMessage(data.message || 'Could not load crew logistics.');
          return;
        }
        setSnapshot(data);
        hydrateFormsFromSnapshot(data, crew.id);
      })
      .catch((err) => {
        if (controller.signal.aborted || seq !== loadSeqRef.current) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setErrorMessage('Network error loading crew logistics.');
      })
      .finally(() => {
        if (!controller.signal.aborted && seq === loadSeqRef.current) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [crew, isPendingSavedUuid, activeScenario.id, effectiveLeg, hydrateFormsFromSnapshot]);

  const submitLogisticsMutation = useCallback(
    async (
      body: Record<string, unknown>,
      successMsg: string
    ): Promise<boolean> => {
      if (!crew) return false;
      const requestVoyageId = activeContextRef.current.voyageId;
      const requestLegNumber = activeContextRef.current.legNumber;
      const requestSeq = loadSeqRef.current;

      savingCountRef.current += 1;
      setSaving(true);
      setErrorMessage(null);
      setStatusMessage(null);

      try {
        const res = await fetch('/api/crew/logistics', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as CrewLogisticsApiResponse;
        const isCurrentContext =
          requestSeq === loadSeqRef.current &&
          activeContextRef.current.voyageId === requestVoyageId &&
          activeContextRef.current.legNumber === requestLegNumber;

        if (!isCurrentContext) {
          return false;
        }
        if (!res.ok || !data.success) {
          setErrorMessage(data.message || 'Could not save crew logistics update.');
          return false;
        }
        if (
          data.voyageId !== activeContextRef.current.voyageId ||
          data.legNumber !== activeContextRef.current.legNumber
        ) {
          return false;
        }
        setSnapshot(data);
        hydrateFormsFromSnapshot(data, crew.id);
        setStatusMessage(successMsg);
        return true;
      } catch {
        if (
          requestSeq === loadSeqRef.current &&
          activeContextRef.current.voyageId === requestVoyageId &&
          activeContextRef.current.legNumber === requestLegNumber
        ) {
          setErrorMessage('Network error saving crew logistics update.');
        }
        return false;
      } finally {
        savingCountRef.current = Math.max(0, savingCountRef.current - 1);
        if (savingCountRef.current === 0) {
          setSaving(false);
        }
      }
    },
    [crew, hydrateFormsFromSnapshot]
  );

  const handleRequestBerth = useCallback(
    async (berthId: BerthId) => {
      if (!crew) return;
      await submitLogisticsMutation(
        {
          action: 'assign_berth',
          voyageId: activeScenario.id,
          legNumber: effectiveLeg,
          berthId,
          crewId: crew.id,
          status: 'requested',
        },
        'Berth request logged for this leg.'
      );
    },
    [crew, activeScenario.id, effectiveLeg, submitLogisticsMutation]
  );

  const handleClearBerth = useCallback(
    async (berthId: BerthId) => {
      if (!crew) return;
      const ok = await submitLogisticsMutation(
        {
          action: 'clear_berth',
          voyageId: activeScenario.id,
          legNumber: effectiveLeg,
          berthId,
        },
        'Berth released.'
      );
      if (ok && editingBerthId === berthId) {
        setEditingBerthId(null);
      }
    },
    [crew, activeScenario.id, effectiveLeg, submitLogisticsMutation, editingBerthId]
  );

  const handleSkipperQuickConfirm = useCallback(
    async (assignment: VoyageBerthAssignmentRecord) => {
      if (!crew?.isSkipper) return;
      await submitLogisticsMutation(
        {
          action: 'assign_berth',
          voyageId: activeScenario.id,
          legNumber: effectiveLeg,
          berthId: assignment.berthId,
          crewId: assignment.crewId,
          occupantLabel: assignment.crewId ? null : assignment.occupantLabel,
          status: 'confirmed',
          note: assignment.note,
        },
        `Confirmed ${assignment.displayName ?? assignment.occupantLabel ?? 'berth'} assignment.`
      );
    },
    [crew, activeScenario.id, effectiveLeg, submitLogisticsMutation]
  );

  const openSkipperBerthEditor = useCallback(
    (berthId: BerthId, existing?: VoyageBerthAssignmentRecord) => {
      setEditingBerthId(berthId);
      setBerthTargetCrewId(existing?.crewId ?? '');
      setBerthGuestLabel(existing?.crewId ? '' : (existing?.occupantLabel ?? ''));
      setBerthStatusInput(existing?.status ?? 'assigned');
      setBerthNoteInput(existing?.note ?? '');
    },
    []
  );

  const handleSkipperSaveBerth = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!crew?.isSkipper || !editingBerthId) return;
      const cleanCrewId = berthTargetCrewId.trim() || null;
      const cleanGuest = cleanCrewId ? null : berthGuestLabel.trim() || null;
      if (!cleanCrewId && !cleanGuest) {
        setErrorMessage('Choose a crew member or enter a guest occupant label.');
        return;
      }
      const ok = await submitLogisticsMutation(
        {
          action: 'assign_berth',
          voyageId: activeScenario.id,
          legNumber: effectiveLeg,
          berthId: editingBerthId,
          crewId: cleanCrewId,
          occupantLabel: cleanGuest,
          status: berthStatusInput,
          note: berthNoteInput.trim() || null,
        },
        'Berth assignment updated.'
      );
      if (ok) {
        setEditingBerthId(null);
      }
    },
    [
      crew,
      editingBerthId,
      berthTargetCrewId,
      berthGuestLabel,
      berthStatusInput,
      berthNoteInput,
      activeScenario.id,
      effectiveLeg,
      submitLogisticsMutation,
    ]
  );

  const handleSaveTravel = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!crew) return;
      const cleanArrIata = arrivalIata.trim().toUpperCase() || null;
      const cleanDepIata = departureIata.trim().toUpperCase() || null;
      if (cleanArrIata && !/^[A-Z]{3}$/.test(cleanArrIata)) {
        setErrorMessage('Arrival IATA must be a 3-letter airport code (e.g. SBA, MIA).');
        return;
      }
      if (cleanDepIata && !/^[A-Z]{3}$/.test(cleanDepIata)) {
        setErrorMessage('Departure IATA must be a 3-letter airport code (e.g. NAP, YYZ).');
        return;
      }
      const arrIso = fromDatetimeLocalToIso(arrivalAtLocal);
      const depIso = fromDatetimeLocalToIso(departureAtLocal);
      if (arrIso && depIso && Date.parse(depIso) < Date.parse(arrIso)) {
        setErrorMessage('Departure flight time must be on or after arrival time.');
        return;
      }

      await submitLogisticsMutation(
        {
          action: 'upsert_travel',
          voyageId: activeScenario.id,
          legNumber: effectiveLeg,
          arrivalIata: cleanArrIata,
          arrivalFlight: arrivalFlight.trim() || null,
          arrivalAt: arrIso,
          departureIata: cleanDepIata,
          departureFlight: departureFlight.trim() || null,
          departureAt: depIso,
          transferPlan: transferPlan.trim() || null,
          bookingRef: bookingRef.trim() || null,
        },
        'Flight itinerary & crew-change window alignment saved.'
      );
    },
    [
      crew,
      arrivalIata,
      arrivalFlight,
      arrivalAtLocal,
      departureIata,
      departureFlight,
      departureAtLocal,
      transferPlan,
      bookingRef,
      activeScenario.id,
      effectiveLeg,
      submitLogisticsMutation,
    ]
  );

  const handleDeleteMyTravel = useCallback(async () => {
    if (!crew) return;
    const requestVoyageId = activeContextRef.current.voyageId;
    const requestLegNumber = activeContextRef.current.legNumber;
    const requestSeq = loadSeqRef.current;

    savingCountRef.current += 1;
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/crew/logistics?kind=travel&voyageId=${encodeURIComponent(requestVoyageId)}&leg=${requestLegNumber}`,
        { method: 'DELETE', cache: 'no-store' }
      );
      const data = (await res.json()) as CrewLogisticsApiResponse;
      const isCurrentContext =
        requestSeq === loadSeqRef.current &&
        activeContextRef.current.voyageId === requestVoyageId &&
        activeContextRef.current.legNumber === requestLegNumber;

      if (!isCurrentContext) {
        return;
      }
      if (!res.ok || !data.success) {
        setErrorMessage(data.message || 'Could not remove flight itinerary.');
        return;
      }
      if (
        data.voyageId !== activeContextRef.current.voyageId ||
        data.legNumber !== activeContextRef.current.legNumber
      ) {
        return;
      }
      setSnapshot(data);
      hydrateFormsFromSnapshot(data, crew.id);
      setConfirmDeleteTravel(false);
      setStatusMessage('Flight itinerary removed for this leg.');
    } catch {
      if (
        requestSeq === loadSeqRef.current &&
        activeContextRef.current.voyageId === requestVoyageId &&
        activeContextRef.current.legNumber === requestLegNumber
      ) {
        setErrorMessage('Network error removing flight itinerary.');
      }
    } finally {
      savingCountRef.current = Math.max(0, savingCountRef.current - 1);
      if (savingCountRef.current === 0) {
        setSaving(false);
      }
    }
  }, [crew, hydrateFormsFromSnapshot]);

  const handleToggleCert = useCallback((code: SailingCertCode) => {
    setSelectedCerts((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }, []);

  const handleSaveQualifications = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!crew) return;
      const parsedNm = Number.parseInt(offshoreNm, 10);
      const safeNm = Number.isFinite(parsedNm)
        ? Math.max(0, Math.min(250_000, parsedNm))
        : 0;

      await submitLogisticsMutation(
        {
          action: 'upsert_qualification',
          voyageId: activeScenario.id,
          legNumber: effectiveLeg,
          certifications: selectedCerts,
          offshoreNm: safeNm,
          nightWatchExperience: nightWatchExp,
          canStandSoloWatch: canSoloWatch,
          firstAidExpiry: firstAidExpiry.trim() || null,
          dietaryNotes: dietaryNotes.trim() || null,
          emergencyContactName: emergencyName.trim() || null,
          emergencyContactPhone: emergencyPhone.trim() || null,
          emergencyContactRelation: emergencyRelation.trim() || null,
          medicalNotes: medicalNotes.trim() || null,
        },
        'Qualifications, Watch Captain readiness & private safety profile saved.'
      );
    },
    [
      crew,
      offshoreNm,
      activeScenario.id,
      effectiveLeg,
      selectedCerts,
      nightWatchExp,
      canSoloWatch,
      firstAidExpiry,
      dietaryNotes,
      emergencyName,
      emergencyPhone,
      emergencyRelation,
      medicalNotes,
      submitLogisticsMutation,
    ]
  );

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex: number | null = null;
      if (e.key === 'ArrowRight') {
        nextIndex = (index + 1) % HUB_TABS.length;
      } else if (e.key === 'ArrowLeft') {
        nextIndex = (index - 1 + HUB_TABS.length) % HUB_TABS.length;
      } else if (e.key === 'Home') {
        nextIndex = 0;
      } else if (e.key === 'End') {
        nextIndex = HUB_TABS.length - 1;
      }
      if (nextIndex !== null) {
        e.preventDefault();
        setActiveTab(HUB_TABS[nextIndex].id);
        tabRefs.current[nextIndex]?.focus();
      }
    },
    []
  );

  const berthMap = useMemo(() => {
    const map = new Map<BerthId, VoyageBerthAssignmentRecord>();
    for (const b of snapshot?.berths ?? []) {
      map.set(b.berthId, b);
    }
    return map;
  }, [snapshot?.berths]);

  const occupiedBerthCount = snapshot?.berths.length ?? 0;

  const liveMyWatchScore = useMemo(() => {
    if (!crew) return null;
    const parsedNm = Number.parseInt(offshoreNm, 10);
    return scoreCrewMemberForWatch({
      crewId: crew.id,
      handle: crew.handle,
      displayName: crew.displayName,
      isSkipper: crew.isSkipper,
      certifications: selectedCerts,
      offshoreNm: Number.isFinite(parsedNm) ? parsedNm : 0,
      nightWatchExperience: nightWatchExp,
      canStandSoloWatch: canSoloWatch,
    });
  }, [crew, selectedCerts, offshoreNm, nightWatchExp, canSoloWatch]);

  const rankedRosterQualifications = useMemo(() => {
    return (snapshot?.qualifications ?? [])
      .map((q) => ({ record: q, scored: scoreQualificationRecord(q) }))
      .sort((a, b) => b.scored.score - a.scored.score);
  }, [snapshot?.qualifications]);

  const briefHref = `/join/brief?voyage=${encodeURIComponent(activeScenario.id)}&leg=${effectiveLeg}`;

  const myExistingTravel = useMemo(
    () =>
      crew
        ? snapshot?.itineraries.find((it) => it.crewId === crew.id) ?? null
        : null,
    [crew, snapshot?.itineraries]
  );

  return (
    <section
      id="crew-logistics-hub"
      aria-labelledby="crew-logistics-hub-heading"
      className="scroll-mt-[calc(var(--nav-height)+24px)] rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm"
    >
      {/* Pelagic Header Band */}
      <div className="bg-[#09384E] text-[#FAFBF4] px-5 py-5 sm:px-6 sm:py-6 border-b border-[#1B576E]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              CREW-ONLY LOGISTICS HUB · SUN ODYSSEY 49 BERTHS, FLIGHTS &amp; WATCH CERTS
            </p>
            <h2
              id="crew-logistics-hub-heading"
              className="font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none text-[#FAFBF4]"
            >
              Berth Allocator, Travel Tracker &amp; Qualifications
            </h2>
            <p className="text-xs sm:text-sm text-[#CBE3E6] max-w-2xl leading-relaxed">
              Coordinate cabin berths on <strong className="text-[#FAFBF4]">S/V Sur La Mer</strong>, align crew flights with each leg&apos;s IATA swap window, and log ASA/RYA/safety certs to power Watch Captain suggestions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href={briefHref}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#C39F58] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E]"
            >
              <Printer className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
              <span>Open Printable Crew Welcome &amp; Packing Brief</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Unauthenticated Crew-Gate Card (ZERO API calls to /api/crew/logistics while signed out) */}
      {!crew ? (
        <div className="p-5 sm:p-8 bg-[#FAFBF4]">
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4 min-w-0">
              <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E]">
                <Lock className="h-6 w-6 text-[#8C6B2C]" aria-hidden="true" />
              </div>
              <div className="space-y-2 min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6E521F]">
                  PRIVATE TO SIGNED-IN S/V SUR LA MER CREW
                </p>
                <h3 className="font-serif font-bold text-lg sm:text-xl text-[#09384E]">
                  Sign in with your crew handle to access cabin berths, flights &amp; certs
                </h3>
                <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed max-w-2xl">
                  Cabin assignments, flight schedules, booking references, sailing certifications, and emergency contacts are strictly gated behind crew authentication with zero public database access.
                </p>
                <div className="flex flex-wrap gap-3 pt-1 text-xs font-mono text-[#2D4E5E]">
                  <span className="inline-flex items-center gap-1.5">
                    <BedDouble className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                    <span>8 SO 49 Berths · 4 Zones</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Plane className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                    <span>IATA Crew-Change Alignment</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                    <span>12 Certs &amp; Watch Captain Scoring</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
              <button
                type="button"
                disabled={crewLoading}
                onClick={() => openAuthModal({ mode: 'login' })}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>Sign In with Crew Handle</span>
              </button>
              <button
                type="button"
                disabled={crewLoading}
                onClick={() => openAuthModal({ mode: 'signup' })}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <span>Create Crew Handle</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-5 sm:p-6 space-y-5">
          {/* Leg Selector + Capacity Telemetry Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
            <div className="lg:col-span-6 space-y-1.5 min-w-0">
              <label
                htmlFor="crew-logistics-leg-select"
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]"
              >
                ACTIVE VOYAGE &amp; LEG ({voyageTitle || activeScenario.title})
              </label>
              <ChartSelect
                id="crew-logistics-leg-select"
                value={String(effectiveLeg)}
                onChange={(e) => {
                  const nextLeg = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(nextLeg) && nextLeg >= 1) {
                    setSelectedLeg(nextLeg);
                    setEditingBerthId(null);
                  }
                }}
                active={effectiveLeg > 1}
                className="min-h-[44px] sm:min-h-[42px]"
              >
                {legs.map((leg) => (
                  <option key={leg.corridorId} value={String(leg.legNumber)}>
                    Leg {String(leg.legNumber).padStart(2, '0')}: {leg.shortTitle} ({leg.departDateLabel} · {Math.round(leg.distanceNM).toLocaleString('en-US')} NM)
                  </option>
                ))}
              </ChartSelect>
            </div>

            <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2.5">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Offshore Cap
                </p>
                <p
                  className={`mt-0.5 font-display text-xl leading-none tabular-nums ${
                    occupiedBerthCount > 4 ? 'text-[#BD3F1D]' : 'text-[#09384E]'
                  }`}
                >
                  {occupiedBerthCount} / 4 BERTHS
                </p>
                <p className="mt-0.5 text-[10px] text-[#53717F]">
                  Underway max
                </p>
              </div>
              <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2.5">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  At-Anchor Cap
                </p>
                <p className="mt-0.5 font-display text-xl leading-none text-[#09384E] tabular-nums">
                  {occupiedBerthCount} / 6 GUESTS
                </p>
                <p className="mt-0.5 text-[10px] text-[#53717F]">
                  8 total bunks
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2.5">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Signed In As
                </p>
                <p className="mt-0.5 font-sans text-xs font-bold text-[#09384E] truncate">
                  @{crew.handle}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-[#1B7A5E] uppercase">
                  {crew.isSkipper ? 'Skipper Access' : 'Crew Member'}
                </p>
              </div>
            </div>
          </div>

          {/* Live Status / Error Banner */}
          {(statusMessage || errorMessage || loading) && (
            <div
              role={errorMessage ? 'alert' : 'status'}
              aria-live="polite"
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                errorMessage
                  ? 'border-[#D84F29] bg-[#FAFBF4] text-[#BD3F1D]'
                  : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {errorMessage ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#D84F29]" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B7A5E]" aria-hidden="true" />
                )}
                <span className="font-medium">
                  {errorMessage ??
                    (loading ? 'Loading leg berth & travel logistics…' : statusMessage)}
                </span>
              </div>
              {(statusMessage || errorMessage) && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusMessage(null);
                    setErrorMessage(null);
                  }}
                  aria-label="Dismiss logistics status message"
                  className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg text-[#53717F] hover:bg-[#E8EBD8] hover:text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* WAI-ARIA 3-Tab Switcher */}
          <div
            role="tablist"
            aria-label="Crew logistics hub sections"
            className="flex flex-wrap gap-2 border-b border-[#D4D7C5] pb-3"
          >
            {HUB_TABS.map((tab, idx) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={`crew-logistics-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`crew-logistics-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                    isSelected
                      ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4] shadow-sm'
                      : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
                  }`}
                >
                  {tab.id === 'berths' && (
                    <BedDouble className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {tab.id === 'travel' && (
                    <Plane className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {tab.id === 'qualifications' && (
                    <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: SO 49 BERTH ALLOCATOR */}
          {activeTab === 'berths' && (
            <div
              id="crew-logistics-panel-berths"
              role="tabpanel"
              aria-labelledby="crew-logistics-tab-berths"
              className="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                    JEANNEAU SUN ODYSSEY 49 · 4 CABIN ZONES / 8 BERTH SLOTS
                  </p>
                  <p className="text-xs text-[#2D4E5E] mt-0.5">
                    {selectedLegObj
                      ? `Leg ${selectedLegObj.legNumber}: ${selectedLegObj.shortTitle} (${selectedLegObj.departDateLabel} – ${selectedLegObj.arriveDateLabel})`
                      : 'Select a berth slot to request or confirm.'}
                  </p>
                </div>
                {occupiedBerthCount > 4 && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#D84F29] bg-[#FAFBF4] px-3 py-1.5 font-mono text-[11px] font-bold text-[#BD3F1D]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Exceeds 4-crew offshore watch cap (at-anchor/harbor only)</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {SO49_BERTH_ZONES.map((zone) => {
                  const zoneBerths = SO49_BERTH_CATALOG.filter(
                    (b) => b.zoneId === zone.id
                  );
                  return (
                    <div
                      key={zone.id}
                      className="rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-serif font-bold text-base text-[#09384E]">
                            {zone.label}
                          </h3>
                          <p className="font-mono text-[10px] text-[#53717F]">
                            {zone.vesselLocation}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${
                            zone.underwaySuitability === 'premier-offshore'
                              ? 'bg-[#09384E] text-[#FAFBF4]'
                              : zone.underwaySuitability === 'sea-berth-ready'
                                ? 'bg-[#E3F0F0] text-[#09384E]'
                                : 'bg-[#E8EBD8] text-[#6E521F]'
                          }`}
                        >
                          {zone.underwaySuitabilityLabel}
                        </span>
                      </div>

                      <p className="text-xs text-[#2D4E5E] leading-relaxed">
                        {zone.description}
                      </p>

                      <div className="space-y-2.5">
                        {zoneBerths.map((berth) => {
                          const assigned = berthMap.get(berth.id);
                          const isMine = Boolean(assigned && assigned.crewId === crew.id);
                          const isEditing = editingBerthId === berth.id;

                          return (
                            <div
                              key={berth.id}
                              className={`rounded-xl border p-3 space-y-2.5 ${
                                assigned
                                  ? isMine
                                    ? 'border-[#09384E] bg-[#E3F0F0]/55'
                                    : 'border-[#D4D7C5] bg-[#FAFBF4]'
                                  : 'border-[#D4D7C5] bg-[#FAFBF4]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-sans text-xs font-bold text-[#09384E]">
                                      {berth.label}
                                    </span>
                                    {berth.leeCloth && (
                                      <span className="rounded bg-[#E8EBD8] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#2D4E5E]">
                                        Lee Cloth
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-[#53717F]">
                                    {berth.underwayNote}
                                  </p>
                                </div>

                                <span
                                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${
                                    !assigned
                                      ? 'bg-[#F2F4E7] text-[#53717F] border border-[#D4D7C5]'
                                      : assigned.status === 'confirmed'
                                        ? 'bg-[#1B7A5E] text-white'
                                        : assigned.status === 'assigned'
                                          ? 'bg-[#09384E] text-[#FAFBF4]'
                                          : 'bg-[#E8EBD8] text-[#6E521F] border border-[#C39F58]'
                                  }`}
                                >
                                  {assigned ? assigned.status : 'Open'}
                                </span>
                              </div>

                              {assigned ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5E7D8]">
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-[#09384E] truncate">
                                      {assigned.displayName ?? assigned.occupantLabel ?? 'Assigned'}
                                      {assigned.handle ? (
                                        <span className="ml-1.5 font-mono text-[11px] font-normal text-[#53717F]">
                                          @{assigned.handle}
                                        </span>
                                      ) : null}
                                    </p>
                                    {assigned.note && (
                                      <p className="text-[11px] text-[#2D4E5E] mt-0.5">
                                        {assigned.note}
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {isMine && assigned.status === 'requested' && !crew.isSkipper && (
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => void handleClearBerth(berth.id)}
                                        className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E8EBD8] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                      >
                                        Release Request
                                      </button>
                                    )}

                                    {crew.isSkipper && (
                                      <>
                                        {assigned.status !== 'confirmed' && (
                                          <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() => void handleSkipperQuickConfirm(assigned)}
                                            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-full bg-[#1B7A5E] hover:bg-[#145F49] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B7A5E]"
                                          >
                                            Confirm
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          disabled={saving}
                                          onClick={() => openSkipperBerthEditor(berth.id, assigned)}
                                          className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          disabled={saving}
                                          onClick={() => void handleClearBerth(berth.id)}
                                          className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#D84F29] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#BD3F1D] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                                        >
                                          Clear
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5E7D8]">
                                  <span className="text-[11px] text-[#53717F]">
                                    Available for Leg {effectiveLeg}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => void handleRequestBerth(berth.id)}
                                      className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                    >
                                      Request Berth
                                    </button>
                                    {crew.isSkipper && (
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => openSkipperBerthEditor(berth.id)}
                                        className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                      >
                                        Assign…
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Inline Skipper Assignment Form */}
                              {crew.isSkipper && isEditing && (
                                <form
                                  onSubmit={handleSkipperSaveBerth}
                                  className="mt-2 rounded-xl border border-[#1B576E] bg-[#F2F4E7] p-3 space-y-2.5"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                                      Skipper Berth Assignment · {berth.shortLabel}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setEditingBerthId(null)}
                                      aria-label="Close berth editor"
                                      className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg text-[#53717F] hover:bg-[#E8EBD8] hover:text-[#09384E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                    >
                                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`berth-crew-${berth.id}`}
                                        className="block font-mono text-[10px] font-bold uppercase text-[#2D4E5E]"
                                      >
                                        Crew Account
                                      </label>
                                      <ChartSelect
                                        id={`berth-crew-${berth.id}`}
                                        selectSize="sm"
                                        className="min-h-[44px] sm:min-h-[38px]"
                                        value={berthTargetCrewId}
                                        onChange={(e) => setBerthTargetCrewId(e.target.value)}
                                      >
                                        <option value="">— External Guest Label —</option>
                                        {(snapshot?.crewDirectory ?? []).map((member) => (
                                          <option key={member.crewId} value={member.crewId}>
                                            {member.displayName} (@{member.handle})
                                          </option>
                                        ))}
                                      </ChartSelect>
                                    </div>
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`berth-status-${berth.id}`}
                                        className="block font-mono text-[10px] font-bold uppercase text-[#2D4E5E]"
                                      >
                                        Status
                                      </label>
                                      <ChartSelect
                                        id={`berth-status-${berth.id}`}
                                        selectSize="sm"
                                        className="min-h-[44px] sm:min-h-[38px]"
                                        value={berthStatusInput}
                                        onChange={(e) =>
                                          setBerthStatusInput(e.target.value as BerthStatus)
                                        }
                                      >
                                        <option value="requested">Requested</option>
                                        <option value="assigned">Assigned</option>
                                        <option value="confirmed">Confirmed</option>
                                      </ChartSelect>
                                    </div>
                                  </div>

                                  {!berthTargetCrewId && (
                                    <div className="space-y-1">
                                      <label
                                        htmlFor={`berth-guest-${berth.id}`}
                                        className="block font-mono text-[10px] font-bold uppercase text-[#2D4E5E]"
                                      >
                                        Guest Name (No Crew Account)
                                      </label>
                                      <input
                                        id={`berth-guest-${berth.id}`}
                                        type="text"
                                        maxLength={60}
                                        value={berthGuestLabel}
                                        onChange={(e) => setBerthGuestLabel(e.target.value)}
                                        placeholder="e.g. Guest partner"
                                        className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-1.5 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                                      />
                                    </div>
                                  )}

                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`berth-note-${berth.id}`}
                                      className="block font-mono text-[10px] font-bold uppercase text-[#2D4E5E]"
                                    >
                                      Cabin Note (Optional)
                                    </label>
                                    <input
                                      id={`berth-note-${berth.id}`}
                                      type="text"
                                      maxLength={200}
                                      value={berthNoteInput}
                                      onChange={(e) => setBerthNoteInput(e.target.value)}
                                      placeholder="e.g. Off-watch night berth, lee cloth rigged"
                                      className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-1.5 text-xs text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                                    />
                                  </div>

                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingBerthId(null)}
                                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase text-[#2D4E5E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={saving}
                                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-4 py-1.5 font-mono text-[10px] font-bold uppercase text-white cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                                    >
                                      {saving ? 'Saving…' : 'Save Berth'}
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: FLIGHT & IATA TRACKER */}
          {activeTab === 'travel' && (
            <div
              id="crew-logistics-panel-travel"
              role="tabpanel"
              aria-labelledby="crew-logistics-tab-travel"
              className="space-y-5"
            >
              {/* Leg Crew-Change Window Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                    EMBARKATION HUB · DEPARTURE WINDOW
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif font-bold text-base text-[#09384E]">
                      {departWindow?.nodeName ?? selectedLegObj?.fromName ?? 'Departure Port'}
                    </h3>
                    <span className="rounded-md bg-[#09384E] px-2.5 py-1 font-mono text-xs font-bold text-[#FAFBF4] tabular-nums">
                      {departWindow?.iataCode ?? 'NO IATA'}
                    </span>
                  </div>
                  <p className="text-xs text-[#2D4E5E]">
                    {departWindow?.airportName ?? 'Check port dossier for regional airfields'}
                    {departWindow?.transferDuration
                      ? ` · Transfer: ${departWindow.transferDuration}`
                      : ''}
                  </p>
                  <p className="font-mono text-[11px] text-[#09384E] tabular-nums">
                    Cast-off: {formatWindowDate(departWindow?.departDateIso)} · Arrive at least 12–24h prior
                  </p>
                </div>

                <div className="rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                    DISEMBARKATION HUB · ARRIVAL WINDOW
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif font-bold text-base text-[#09384E]">
                      {arriveWindow?.nodeName ?? selectedLegObj?.toName ?? 'Arrival Port'}
                    </h3>
                    <span className="rounded-md bg-[#09384E] px-2.5 py-1 font-mono text-xs font-bold text-[#FAFBF4] tabular-nums">
                      {arriveWindow?.iataCode ?? 'NO IATA'}
                    </span>
                  </div>
                  <p className="text-xs text-[#2D4E5E]">
                    {arriveWindow?.airportName ?? 'Check port dossier for regional airfields'}
                    {arriveWindow?.transferDuration
                      ? ` · Transfer: ${arriveWindow.transferDuration}`
                      : ''}
                  </p>
                  <p className="font-mono text-[11px] text-[#09384E] tabular-nums">
                    Vessel ETA: {formatWindowDate(arriveWindow?.arriveDateIso)} · Book flexible return +24–48h buffer
                  </p>
                </div>
              </div>

              {/* Crew Flight Roster */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                    CREW FLIGHT ROSTER · LEG {effectiveLeg} ({snapshot?.itineraries.length ?? 0} LOGGED)
                  </p>
                </div>

                {(snapshot?.itineraries.length ?? 0) === 0 ? (
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/60 p-4 text-xs text-[#2D4E5E]">
                    No crew flights logged for Leg {effectiveLeg} yet. Add your arrival and departure details below so skippers can coordinate dinghy pickups and crew-change windows.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(snapshot?.itineraries ?? []).map((it) => {
                      const alignment = evaluateTravelWindowAlignment(
                        it,
                        departWindow,
                        arriveWindow
                      );
                      return (
                        <div
                          key={it.id}
                          className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#09384E] truncate">
                                {it.displayName}{' '}
                                <span className="font-mono text-xs font-normal text-[#53717F]">
                                  @{it.handle}
                                </span>
                              </p>
                              <p className="text-[11px] text-[#53717F]">
                                {alignment.summary}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${
                                alignment.status === 'aligned'
                                  ? 'bg-[#1B7A5E] text-white'
                                  : alignment.status === 'tight-buffer'
                                    ? 'bg-[#E8EBD8] text-[#6E521F] border border-[#C39F58]'
                                    : alignment.status === 'outside-window'
                                      ? 'bg-[#D84F29] text-white'
                                      : 'bg-[#F2F4E7] text-[#53717F]'
                              }`}
                            >
                              {alignment.statusLabel}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E5E7D8] text-xs font-mono tabular-nums">
                            <div>
                              <span className="block text-[9px] uppercase text-[#53717F]">
                                Arrival
                              </span>
                              <span className="font-bold text-[#09384E]">
                                {it.arrivalIata ?? '—'} {it.arrivalFlight ?? ''}
                              </span>
                              <span className="block text-[10px] text-[#2D4E5E]">
                                {formatUtcDateTime(it.arrivalAt)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[9px] uppercase text-[#53717F]">
                                Departure
                              </span>
                              <span className="font-bold text-[#09384E]">
                                {it.departureIata ?? '—'} {it.departureFlight ?? ''}
                              </span>
                              <span className="block text-[10px] text-[#2D4E5E]">
                                {formatUtcDateTime(it.departureAt)}
                              </span>
                            </div>
                          </div>

                          {it.transferPlan && (
                            <p className="text-xs text-[#2D4E5E]">
                              <strong className="text-[#09384E]">Transfer:</strong>{' '}
                              {it.transferPlan}
                            </p>
                          )}

                          {it.bookingRef !== undefined && it.bookingRef !== null && (
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1 font-mono text-[10px] text-[#09384E]">
                              <Lock className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                              <span>Booking Ref (Private): {it.bookingRef}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* My Flight & Transfer Form */}
              <form
                onSubmit={handleSaveTravel}
                className="rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                      YOUR LEG {effectiveLeg} ITINERARY (@{crew.handle})
                    </p>
                    <h3 className="font-serif font-bold text-base text-[#09384E]">
                      Log Arrival &amp; Departure Flights
                    </h3>
                  </div>
                  {myExistingTravel && (
                    confirmDeleteTravel ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDeleteMyTravel()}
                          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{saving ? 'Removing…' : 'Confirm Remove'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setConfirmDeleteTravel(false)}
                          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E8EBD8] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#2D4E5E] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setConfirmDeleteTravel(true)}
                        className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#D84F29] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#BD3F1D] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove My Itinerary</span>
                      </button>
                    )
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="travel-arrival-iata"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Arrival IATA (3 Letters)
                    </label>
                    <input
                      id="travel-arrival-iata"
                      type="text"
                      maxLength={3}
                      value={arrivalIata}
                      onChange={(e) => setArrivalIata(e.target.value.toUpperCase())}
                      placeholder={departWindow?.iataCode ?? 'SBA'}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-sm uppercase text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="travel-arrival-flight"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Arrival Flight #
                    </label>
                    <input
                      id="travel-arrival-flight"
                      type="text"
                      maxLength={30}
                      value={arrivalFlight}
                      onChange={(e) => setArrivalFlight(e.target.value)}
                      placeholder="e.g. UA 5412"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="travel-arrival-at"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Arrival Date &amp; Time (UTC)
                    </label>
                    <input
                      id="travel-arrival-at"
                      type="datetime-local"
                      value={arrivalAtLocal}
                      onChange={(e) => setArrivalAtLocal(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="travel-departure-iata"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Departure IATA (3 Letters)
                    </label>
                    <input
                      id="travel-departure-iata"
                      type="text"
                      maxLength={3}
                      value={departureIata}
                      onChange={(e) => setDepartureIata(e.target.value.toUpperCase())}
                      placeholder={arriveWindow?.iataCode ?? 'SJD'}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-sm uppercase text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="travel-departure-flight"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Departure Flight #
                    </label>
                    <input
                      id="travel-departure-flight"
                      type="text"
                      maxLength={30}
                      value={departureFlight}
                      onChange={(e) => setDepartureFlight(e.target.value)}
                      placeholder="e.g. AS 219"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="travel-departure-at"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Departure Date &amp; Time (UTC)
                    </label>
                    <input
                      id="travel-departure-at"
                      type="datetime-local"
                      value={departureAtLocal}
                      onChange={(e) => setDepartureAtLocal(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="travel-transfer-plan"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Marina Transfer / Hotel Plan
                    </label>
                    <input
                      id="travel-transfer-plan"
                      type="text"
                      maxLength={240}
                      value={transferPlan}
                      onChange={(e) => setTransferPlan(e.target.value)}
                      placeholder="e.g. Taxi to harbor marina, overnight near Slip C"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="travel-booking-ref"
                      className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      <span>Booking Reference (PNR)</span>
                      <span className="inline-flex items-center gap-1 text-[9px] text-[#6E521F]">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Visible only to you &amp; Skippers
                      </span>
                    </label>
                    <input
                      id="travel-booking-ref"
                      type="text"
                      maxLength={40}
                      value={bookingRef}
                      onChange={(e) => setBookingRef(e.target.value)}
                      placeholder="e.g. X7K9PQ"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                  >
                    <Plane className="h-4 w-4" aria-hidden="true" />
                    <span>{saving ? 'Saving…' : 'Save Flight Itinerary'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 3: QUALIFICATIONS & WATCH READINESS */}
          {activeTab === 'qualifications' && (
            <div
              id="crew-logistics-panel-qualifications"
              role="tabpanel"
              aria-labelledby="crew-logistics-tab-qualifications"
              className="space-y-5"
            >
              {/* Live Watch Captain Score Preview Card */}
              {liveMyWatchScore && (
                <div className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-4 sm:p-5 text-[#FAFBF4] flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                      LIVE WATCH CAPTAIN READINESS TIER · @{crew.handle}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none">
                        {liveMyWatchScore.tierLabel}
                      </span>
                      <span className="rounded-md bg-[#C39F58] px-2.5 py-1 font-mono text-xs font-bold text-[#09384E] tabular-nums">
                        Score {liveMyWatchScore.score} / 100
                      </span>
                      {liveMyWatchScore.safetyBadges.map((badge) => (
                        <span
                          key={badge}
                          className="rounded-md border border-[#367684] bg-[#05202E] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#CBE3E6]"
                        >
                          {badge}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-[#CBE3E6]">
                      {liveMyWatchScore.reasons.length > 0
                        ? liveMyWatchScore.reasons.join(' · ')
                        : 'Select your certifications and offshore mileage below to calculate your Watch Bill readiness tier.'}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <Link
                      href={`/voyages?scenario=${encodeURIComponent(activeScenario.id)}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#367684] bg-[#05202E] hover:border-[#C39F58] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
                    >
                      <Compass className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                      <span>Open Watch Bill</span>
                    </Link>
                  </div>
                </div>
              )}

              {/* Qualifications & Private Safety Profile Form */}
              <form onSubmit={handleSaveQualifications} className="space-y-5">
                <div className="space-y-2.5">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                    SAILING &amp; OFFSHORE SAFETY CERTIFICATIONS (12 CANONICAL CODES)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {SAILING_CERT_CATALOG.map((cert) => {
                      const active = selectedCerts.includes(cert.code);
                      return (
                        <button
                          key={cert.code}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleToggleCert(cert.code)}
                          className={`min-h-[44px] rounded-xl border p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                            active
                              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0] hover:border-[#1B576E]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                              {active ? (
                                <CheckSquare className="h-4 w-4 shrink-0 text-[#C39F58]" aria-hidden="true" />
                              ) : (
                                <Square className="h-4 w-4 shrink-0 text-[#53717F]" aria-hidden="true" />
                              )}
                              <span>{cert.label}</span>
                            </span>
                            <span
                              className={`shrink-0 font-mono text-[10px] font-bold tabular-nums ${
                                active ? 'text-[#C39F58]' : 'text-[#53717F]'
                              }`}
                            >
                              +{cert.points}
                            </span>
                          </div>
                          <p
                            className={`mt-1 text-[11px] leading-snug ${
                              active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                            }`}
                          >
                            {cert.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Offshore Experience & Watch Readiness */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-2xl border border-[#D4D7C5] bg-[#F2F4E7] p-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="qual-offshore-nm"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Logged Offshore Miles (NM)
                    </label>
                    <input
                      id="qual-offshore-nm"
                      type="number"
                      min={0}
                      max={250000}
                      step={50}
                      value={offshoreNm}
                      onChange={(e) => setOffshoreNm(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-sm text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="qual-first-aid-expiry"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      First Aid Expiry (Optional)
                    </label>
                    <input
                      id="qual-first-aid-expiry"
                      type="date"
                      value={firstAidExpiry}
                      onChange={(e) => setFirstAidExpiry(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-xs text-[#09384E] tabular-nums focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="qual-dietary-notes"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Galley / Dietary Notes
                    </label>
                    <input
                      id="qual-dietary-notes"
                      type="text"
                      maxLength={240}
                      value={dietaryNotes}
                      onChange={(e) => setDietaryNotes(e.target.value)}
                      placeholder="e.g. Pescatarian, no tree nuts"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>

                  <div className="md:col-span-3 flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      aria-pressed={nightWatchExp}
                      onClick={() => setNightWatchExp((v) => !v)}
                      className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                        nightWatchExp
                          ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4]'
                          : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      {nightWatchExp ? (
                        <CheckSquare className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
                      ) : (
                        <Square className="h-4 w-4 text-[#53717F]" aria-hidden="true" />
                      )}
                      <span>Offshore Night Watch Experience (+10)</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={canSoloWatch}
                      onClick={() => setCanSoloWatch((v) => !v)}
                      className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                        canSoloWatch
                          ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4]'
                          : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      {canSoloWatch ? (
                        <CheckSquare className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
                      ) : (
                        <Square className="h-4 w-4 text-[#53717F]" aria-hidden="true" />
                      )}
                      <span>Qualified to Stand Solo Watch (+10)</span>
                    </button>
                  </div>
                </div>

                {/* Private Emergency Contact & Medical Notes */}
                <div className="rounded-2xl border border-[#C39F58] bg-[#FAFBF4] p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                      <h3 className="font-serif font-bold text-base text-[#09384E]">
                        Private Emergency Contact &amp; Medical Profile
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#09384E] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4]">
                      <Lock className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
                      <span>Visible only to you &amp; Skippers</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="qual-emergency-name"
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                      >
                        Emergency Contact Name
                      </label>
                      <input
                        id="qual-emergency-name"
                        type="text"
                        maxLength={100}
                        value={emergencyName}
                        onChange={(e) => setEmergencyName(e.target.value)}
                        placeholder="Full name"
                        className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/50 px-3 py-2 text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="qual-emergency-relation"
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                      >
                        Relationship
                      </label>
                      <input
                        id="qual-emergency-relation"
                        type="text"
                        maxLength={60}
                        value={emergencyRelation}
                        onChange={(e) => setEmergencyRelation(e.target.value)}
                        placeholder="e.g. Spouse, Sibling"
                        className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/50 px-3 py-2 text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="qual-emergency-phone"
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                      >
                        Phone / WhatsApp
                      </label>
                      <input
                        id="qual-emergency-phone"
                        type="tel"
                        maxLength={60}
                        value={emergencyPhone}
                        onChange={(e) => setEmergencyPhone(e.target.value)}
                        placeholder="+1 (555) 000-0000"
                        className="w-full min-h-[44px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/50 px-3 py-2 font-mono text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="qual-medical-notes"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#2D4E5E]"
                    >
                      Allergies / Offshore Medical Notes (Private)
                    </label>
                    <textarea
                      id="qual-medical-notes"
                      rows={2}
                      maxLength={400}
                      value={medicalNotes}
                      onChange={(e) => setMedicalNotes(e.target.value)}
                      placeholder="Medication, allergies, EpiPen location, or seasickness notes for the skippers…"
                      className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/50 px-3 py-2 text-sm text-[#09384E] focus-visible:outline-none focus-visible:border-[#1B576E] focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>{saving ? 'Saving…' : 'Save Qualifications & Safety Profile'}</span>
                  </button>
                </div>
              </form>

              {/* Team Qualifications Roster (Public Certs & Tiers ONLY — Private fields stripped server-side) */}
              <div className="space-y-2.5 pt-2 border-t border-[#D4D7C5]">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                    CREW WATCH READINESS ROSTER ({rankedRosterQualifications.length} PROFILES)
                  </p>
                </div>

                {rankedRosterQualifications.length === 0 ? (
                  <p className="text-xs text-[#53717F]">
                    Save your certifications above to seed the crew Watch Captain readiness roster.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {rankedRosterQualifications.map(({ record, scored }) => (
                      <div
                        key={record.crewId}
                        className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#09384E] truncate">
                              {record.displayName}{' '}
                              <span className="font-mono text-xs font-normal text-[#53717F]">
                                @{record.handle}
                              </span>
                            </p>
                            <p className="font-mono text-[11px] text-[#53717F] tabular-nums">
                              {record.offshoreNm.toLocaleString('en-US')} NM offshore
                              {record.hasEmergencyContactOnFile
                                ? ' · Emergency contact on file'
                                : ''}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-md px-2 py-1 font-mono text-[10px] font-bold uppercase tabular-nums ${
                              scored.tier === 'watch-captain'
                                ? 'bg-[#09384E] text-[#FAFBF4]'
                                : scored.tier === 'qualified-helm'
                                  ? 'bg-[#1B7A5E] text-white'
                                  : 'bg-[#E8EBD8] text-[#2D4E5E]'
                            }`}
                          >
                            {scored.tierLabel} · {scored.score}
                          </span>
                        </div>

                        {scored.safetyBadges.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {scored.safetyBadges.map((badge) => (
                              <span
                                key={badge}
                                className="rounded bg-[#FAFBF4] border border-[#D4D7C5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#09384E]"
                              >
                                {badge}
                              </span>
                            ))}
                          </div>
                        )}

                        {crew.isSkipper &&
                          Boolean(
                            record.emergencyContactName ||
                              record.emergencyContactPhone ||
                              record.medicalNotes
                          ) && (
                            <div className="rounded-lg border border-[#C39F58] bg-[#FAFBF4] px-2.5 py-1.5 text-[11px] text-[#09384E] space-y-1">
                              <span className="font-mono text-[9px] font-bold uppercase text-[#6E521F] block">
                                Skipper View · Private Safety &amp; Medical
                              </span>
                              {(record.emergencyContactName ||
                                record.emergencyContactPhone) && (
                                <p>
                                  <span className="font-semibold">
                                    Emergency contact:
                                  </span>{' '}
                                  {record.emergencyContactName || 'On file'}
                                  {record.emergencyContactRelation
                                    ? ` (${record.emergencyContactRelation})`
                                    : ''}
                                  {record.emergencyContactPhone
                                    ? ` · ${record.emergencyContactPhone}`
                                    : ''}
                                </p>
                              )}
                              {record.medicalNotes && (
                                <p>
                                  <span className="font-semibold">
                                    Medical notes:
                                  </span>{' '}
                                  {record.medicalNotes}
                                </p>
                              )}
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
