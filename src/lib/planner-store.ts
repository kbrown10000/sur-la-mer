import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import {
  getVoyageById,
  getVoyageLegCount,
  resolveKnownVoyageById,
} from '@/data/network/voyage-presets';
import type {
  CrewProfile,
  LegParticipationRole,
  LegRegistrationStatus,
} from '@/types/crew';
import type {
  CorridorRef,
  LayoverBlock,
  NamingDisplayMode,
  RouteVoteTier,
} from '@/types/routing';
import type {
  ChecklistItemStatus,
  CustomReadinessItem,
  WatchBillConfig,
} from '@/types/readiness';

export const RESERVED_VOYAGE_ID_KEYS = new Set<string>([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'tolocalestring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

export function isReservedObjectKey(key: string): boolean {
  return RESERVED_VOYAGE_ID_KEYS.has(key.toLowerCase());
}

const VOYAGE_ID_REGEX = /^[a-z0-9][a-z0-9_-]{0,119}$/i;
const VOYAGE_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeVoyageId(voyageId?: string | null): string {
  const trimmed = typeof voyageId === 'string' ? voyageId.trim() : '';
  return trimmed.length > 0 ? trimmed : FLAGSHIP_VOYAGE_ID;
}

export function parseVoyageIdParam(
  raw: string | null | undefined
): string | 'invalid' {
  if (raw === null || raw === undefined || raw.trim() === '') {
    return FLAGSHIP_VOYAGE_ID;
  }
  const trimmed = raw.trim();
  if (isReservedObjectKey(trimmed) || !VOYAGE_ID_REGEX.test(trimmed)) {
    return 'invalid';
  }
  return trimmed;
}

export interface FallbackCrewAccount {
  id: string;
  handle: string;
  displayName: string;
  passwordHash: string;
  isSkipper: boolean;
  avatarColor: string;
  createdAt: string;
}

export interface FallbackLegRegistration {
  id: string;
  crewId: string;
  voyageId?: string;
  corridorId?: string | null;
  legNumber: number;
  status: LegRegistrationStatus;
  participationRole: LegParticipationRole;
  partySize: number;
  note: string;
  updatedAt: string;
}

export interface FallbackPrivateNote {
  crewId: string;
  contactOrNote: string;
  updatedAt: string;
}

export interface FallbackPassagePlan {
  id: string;
  voyageId?: string;
  corridorId?: string | null;
  legNumber: number;
  crewId: string;
  title: string;
  description: string;
  startStopId: string;
  endStopId: string;
  selectedStopIds: string[];
  nightsByStop: Record<string, number>;
  monthIndex: number;
  isOfficial: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FallbackCustomAnchorage {
  id: string;
  voyageId?: string;
  corridorId?: string | null;
  legNumber: number;
  crewId: string;
  name: string;
  lat: number;
  lon: number;
  milepostNM: number;
  depthFt?: number;
  shelterNote?: string;
  vibeNote?: string;
  createdAt: string;
}

export interface FallbackAnchorageVote {
  anchorageId: string;
  legNumber: number;
  crewId: string;
  createdAt: string;
}

export interface FallbackAnchorageNote {
  id: string;
  voyageId?: string;
  corridorId?: string | null;
  anchorageId: string;
  legNumber: number;
  crewId: string;
  body: string;
  createdAt: string;
}

export interface FallbackVoyageScenario {
  id: string;
  slug: string;
  crewId: string;
  title: string;
  description: string | null;
  vesselProfileId: string;
  originNodeId: string;
  destinationNodeId: string;
  corridorRefs: CorridorRef[];
  layovers: LayoverBlock[];
  startDate: string;
  namingMode: NamingDisplayMode;
  isOfficial: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FallbackVoyageRouteVote {
  id: string;
  voyageId: string;
  voterKey: string;
  crewId: string | null;
  voterName: string | null;
  preferenceTier: RouteVoteTier;
  pitchNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FallbackVoyageReadinessState {
  id: string;
  voyageId: string;
  legNumber: number;
  watchConfig: Partial<WatchBillConfig>;
  checklistItems: Record<string, ChecklistItemStatus>;
  customItems: CustomReadinessItem[];
  updatedByCrewId: string | null;
  updatedAt: string;
}

export interface PlannerFallbackStore {
  crewAccounts: FallbackCrewAccount[];
  legRegistrations: FallbackLegRegistration[];
  privateNotes: Map<string, FallbackPrivateNote>;
  passagePlans: FallbackPassagePlan[];
  customAnchorages: FallbackCustomAnchorage[];
  anchorageVotes: FallbackAnchorageVote[];
  anchorageNotes: FallbackAnchorageNote[];
  voyageScenarios: FallbackVoyageScenario[];
  voyageRouteVotes: FallbackVoyageRouteVote[];
  voyageReadinessStates: FallbackVoyageReadinessState[];
}

declare global {
  // eslint-disable-next-line no-var
  var __surLaMerPlannerStore: PlannerFallbackStore | undefined;
}

function createEmptyStore(): PlannerFallbackStore {
  return {
    crewAccounts: [],
    legRegistrations: [],
    privateNotes: new Map<string, FallbackPrivateNote>(),
    passagePlans: [],
    customAnchorages: [],
    anchorageVotes: [],
    anchorageNotes: [],
    voyageScenarios: [],
    voyageRouteVotes: [],
    voyageReadinessStates: [],
  };
}

export function getFallbackPlannerStore(): PlannerFallbackStore {
  if (!globalThis.__surLaMerPlannerStore) {
    globalThis.__surLaMerPlannerStore = createEmptyStore();
  }
  if (!Array.isArray(globalThis.__surLaMerPlannerStore.voyageScenarios)) {
    globalThis.__surLaMerPlannerStore.voyageScenarios = [];
  }
  if (!Array.isArray(globalThis.__surLaMerPlannerStore.voyageRouteVotes)) {
    globalThis.__surLaMerPlannerStore.voyageRouteVotes = [];
  }
  if (!Array.isArray(globalThis.__surLaMerPlannerStore.voyageReadinessStates)) {
    globalThis.__surLaMerPlannerStore.voyageReadinessStates = [];
  }
  return globalThis.__surLaMerPlannerStore;
}

export function resetFallbackPlannerStore(): void {
  globalThis.__surLaMerPlannerStore = createEmptyStore();
}

export function resolveFallbackVoyageLegCount(
  voyageId: string = FLAGSHIP_VOYAGE_ID
): number {
  const normalized = normalizeVoyageId(voyageId);
  const known = getVoyageById(normalized) ?? resolveKnownVoyageById(normalized);
  if (known) {
    return known.corridorRefs.length;
  }
  const store = getFallbackPlannerStore();
  const saved = store.voyageScenarios.find(
    (s) => s.id === normalized || s.slug === normalized
  );
  if (saved && saved.corridorRefs.length > 0) {
    return saved.corridorRefs.length;
  }
  return getVoyageLegCount(normalized);
}

export async function resolveVoyageMaxLegs(
  voyageId: string = FLAGSHIP_VOYAGE_ID,
  supabase?: SupabaseClient | null,
  corridorId?: string | null
): Promise<number> {
  const normalized = normalizeVoyageId(voyageId);
  // Precedence 1: Curated presets (preserves strict <= 11 for flagship sb-to-amalfi-2027 even when corridorId is supplied)
  const known = getVoyageById(normalized) ?? resolveKnownVoyageById(normalized);
  if (known) {
    return known.corridorRefs.length;
  }

  // Precedence 1b: Persisted DB voyage_scenarios
  if (supabase) {
    try {
      const tableQuery = supabase.from('voyage_scenarios');
      if (tableQuery && typeof tableQuery.select === 'function') {
        const col = VOYAGE_UUID_REGEX.test(normalized) ? 'id' : 'slug';
        const { data } = await tableQuery
          .select('corridor_refs')
          .eq(col, normalized)
          .maybeSingle();
        if (data && Array.isArray(data.corridor_refs) && data.corridor_refs.length > 0) {
          return data.corridor_refs.length;
        }
      }
    } catch {
      // Fall through to local fallback scenario store when table or mock is absent
    }
  }

  // Precedence 1c: Fallback store voyage_scenarios
  const store = getFallbackPlannerStore();
  const saved = store.voyageScenarios.find(
    (s) => s.id === normalized || s.slug === normalized
  );
  if (saved && saved.corridorRefs.length > 0) {
    return saved.corridorRefs.length;
  }

  // Precedence 2: Valid corridorId on unsaved dynamic routes supports up to 30 legs (matching CreateScenarioSchema max 30 corridors)
  const cleanCorridorId = typeof corridorId === 'string' ? corridorId.trim() : '';
  if (cleanCorridorId && CORRIDOR_EDGE_MAP.has(cleanCorridorId)) {
    return 30;
  }

  // Precedence 3: Legacy default (11)
  return getVoyageLegCount(normalized);
}

/**
 * Shared verifier checking whether a voyageId refers to a known curated preset,
 * reference variant, or persisted voyage_scenarios record (DB or offline fallback).
 */
export async function isRecognizedVoyageId(
  voyageId: string,
  supabase: SupabaseClient | null
): Promise<boolean> {
  const clean = typeof voyageId === 'string' ? voyageId.trim() : '';
  if (!clean || clean === 'all' || isReservedObjectKey(clean)) {
    return false;
  }

  if (resolveKnownVoyageById(clean)) {
    return true;
  }

  if (supabase) {
    try {
      const tableQuery = supabase.from('voyage_scenarios');
      if (tableQuery && typeof tableQuery.select === 'function') {
        const col = VOYAGE_UUID_REGEX.test(clean) ? 'id' : 'slug';
        const { data, error } = await tableQuery
          .select('id')
          .eq(col, clean)
          .maybeSingle();
        if (!error && data?.id) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  return Boolean(
    getFallbackVoyageScenarioById(clean) ||
      getFallbackVoyageScenarioBySlug(clean)
  );
}

export function toSafeCrewProfile(
  account: FallbackCrewAccount,
  privateNote?: string
): CrewProfile {
  const profile: CrewProfile = {
    id: account.id,
    handle: account.handle,
    displayName: account.displayName,
    isSkipper: account.isSkipper,
    avatarColor: account.avatarColor,
    createdAt: account.createdAt,
  };
  if (privateNote !== undefined && privateNote.length > 0) {
    profile.privateNote = privateNote;
  }
  return profile;
}

// ---------------------------------------------------------------------------
// Crew Accounts CRUD
// ---------------------------------------------------------------------------

export function createFallbackCrewAccount(input: {
  handle: string;
  displayName: string;
  passwordHash: string;
  isSkipper: boolean;
  avatarColor: string;
}): FallbackCrewAccount {
  const store = getFallbackPlannerStore();
  if (store.crewAccounts.some((c) => c.handle === input.handle)) {
    throw new Error('DUPLICATE_HANDLE');
  }
  const account: FallbackCrewAccount = {
    id: crypto.randomUUID(),
    handle: input.handle,
    displayName: input.displayName,
    passwordHash: input.passwordHash,
    isSkipper: input.isSkipper,
    avatarColor: input.avatarColor,
    createdAt: new Date().toISOString(),
  };
  store.crewAccounts.push(account);
  return account;
}

export function findFallbackCrewByHandle(handle: string): FallbackCrewAccount | null {
  const store = getFallbackPlannerStore();
  return store.crewAccounts.find((c) => c.handle === handle) ?? null;
}

export function findFallbackCrewById(id: string): FallbackCrewAccount | null {
  const store = getFallbackPlannerStore();
  return store.crewAccounts.find((c) => c.id === id) ?? null;
}

export function listFallbackCrewAccounts(): FallbackCrewAccount[] {
  const store = getFallbackPlannerStore();
  return [...store.crewAccounts].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
  );
}

export function updateFallbackCrewPasswordHash(
  handle: string,
  newPasswordHash: string
): FallbackCrewAccount | null {
  const store = getFallbackPlannerStore();
  const account = store.crewAccounts.find((c) => c.handle === handle);
  if (!account) {
    return null;
  }
  account.passwordHash = newPasswordHash;
  return account;
}

// ---------------------------------------------------------------------------
// Private Skipper Notes CRUD
// ---------------------------------------------------------------------------

export function getFallbackPrivateNote(crewId: string): string | undefined {
  const store = getFallbackPlannerStore();
  return store.privateNotes.get(crewId)?.contactOrNote;
}

export function upsertFallbackPrivateNote(crewId: string, contactOrNote: string): void {
  const store = getFallbackPlannerStore();
  const trimmed = contactOrNote.trim();
  if (!trimmed) {
    store.privateNotes.delete(crewId);
    return;
  }
  store.privateNotes.set(crewId, {
    crewId,
    contactOrNote: trimmed,
    updatedAt: new Date().toISOString(),
  });
}

// ---------------------------------------------------------------------------
// Leg Registrations CRUD
// ---------------------------------------------------------------------------

export function listFallbackLegRegistrations(
  legNumber?: number,
  voyageId: string = FLAGSHIP_VOYAGE_ID
): FallbackLegRegistration[] {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(voyageId);
  const scoped = store.legRegistrations.filter(
    (r) => (r.voyageId || FLAGSHIP_VOYAGE_ID) === targetVoyageId
  );
  const filtered =
    typeof legNumber === 'number'
      ? scoped.filter((r) => r.legNumber === legNumber)
      : scoped;
  return filtered.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function upsertFallbackLegRegistration(input: {
  crewId: string;
  voyageId?: string;
  corridorId?: string | null;
  legNumber: number;
  status: LegRegistrationStatus;
  participationRole: LegParticipationRole;
  partySize: number;
  note: string;
}): FallbackLegRegistration {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(input.voyageId);
  const now = new Date().toISOString();
  const existing = store.legRegistrations.find(
    (r) =>
      r.crewId === input.crewId &&
      (r.voyageId || FLAGSHIP_VOYAGE_ID) === targetVoyageId &&
      r.legNumber === input.legNumber
  );

  if (existing) {
    existing.voyageId = targetVoyageId;
    if (input.corridorId !== undefined) {
      existing.corridorId = input.corridorId;
    }
    existing.status = input.status;
    existing.participationRole = input.participationRole;
    existing.partySize = input.partySize;
    existing.note = input.note;
    existing.updatedAt = now;
    return existing;
  }

  const created: FallbackLegRegistration = {
    id: crypto.randomUUID(),
    crewId: input.crewId,
    voyageId: targetVoyageId,
    corridorId: input.corridorId ?? null,
    legNumber: input.legNumber,
    status: input.status,
    participationRole: input.participationRole,
    partySize: input.partySize,
    note: input.note,
    updatedAt: now,
  };
  store.legRegistrations.push(created);
  return created;
}

export function updateFallbackLegRegistrationStatus(
  crewId: string,
  legNumber: number,
  status: 'confirmed' | 'in',
  voyageId: string = FLAGSHIP_VOYAGE_ID
): FallbackLegRegistration | null {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(voyageId);
  const existing = store.legRegistrations.find(
    (r) =>
      r.crewId === crewId &&
      (r.voyageId || FLAGSHIP_VOYAGE_ID) === targetVoyageId &&
      r.legNumber === legNumber
  );
  if (!existing) {
    return null;
  }
  existing.status = status;
  existing.updatedAt = new Date().toISOString();
  return existing;
}

export function deleteFallbackLegRegistration(
  crewId: string,
  legNumber: number,
  voyageId: string = FLAGSHIP_VOYAGE_ID
): boolean {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(voyageId);
  const before = store.legRegistrations.length;
  store.legRegistrations = store.legRegistrations.filter(
    (r) =>
      !(
        r.crewId === crewId &&
        (r.voyageId || FLAGSHIP_VOYAGE_ID) === targetVoyageId &&
        r.legNumber === legNumber
      )
  );
  return store.legRegistrations.length < before;
}

// ---------------------------------------------------------------------------
// Passage Plans CRUD (used by Task 4 routes)
// ---------------------------------------------------------------------------

export function listFallbackPassagePlans(
  legNumber: number,
  voyageId: string = FLAGSHIP_VOYAGE_ID
): FallbackPassagePlan[] {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(voyageId);
  return store.passagePlans
    .filter(
      (p) =>
        p.legNumber === legNumber &&
        (p.voyageId || FLAGSHIP_VOYAGE_ID) === targetVoyageId
    )
    .sort((a, b) => {
      if (a.isOfficial !== b.isOfficial) return a.isOfficial ? -1 : 1;
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
}

export function findFallbackPassagePlanById(id: string): FallbackPassagePlan | null {
  const store = getFallbackPlannerStore();
  return store.passagePlans.find((p) => p.id === id) ?? null;
}

export function createFallbackPassagePlan(
  input: Omit<FallbackPassagePlan, 'id' | 'createdAt' | 'updatedAt' | 'voyageId'> & {
    voyageId?: string;
  }
): FallbackPassagePlan {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(input.voyageId);
  const now = new Date().toISOString();
  if (input.isOfficial) {
    for (const p of store.passagePlans) {
      if (
        p.legNumber === input.legNumber &&
        (p.voyageId || FLAGSHIP_VOYAGE_ID) === targetVoyageId
      ) {
        p.isOfficial = false;
      }
    }
  }
  const plan: FallbackPassagePlan = {
    ...input,
    voyageId: targetVoyageId,
    corridorId: input.corridorId ?? null,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
  store.passagePlans.push(plan);
  return plan;
}

export function updateFallbackPassagePlan(
  id: string,
  patch: Partial<
    Pick<
      FallbackPassagePlan,
      | 'title'
      | 'description'
      | 'startStopId'
      | 'endStopId'
      | 'selectedStopIds'
      | 'nightsByStop'
      | 'monthIndex'
      | 'isOfficial'
    >
  >
): FallbackPassagePlan | null {
  const store = getFallbackPlannerStore();
  const plan = store.passagePlans.find((p) => p.id === id);
  if (!plan) {
    return null;
  }
  if (patch.isOfficial === true) {
    const planVoyageId = plan.voyageId || FLAGSHIP_VOYAGE_ID;
    for (const p of store.passagePlans) {
      if (
        p.legNumber === plan.legNumber &&
        (p.voyageId || FLAGSHIP_VOYAGE_ID) === planVoyageId &&
        p.id !== plan.id
      ) {
        p.isOfficial = false;
      }
    }
  }
  Object.assign(plan, patch, { updatedAt: new Date().toISOString() });
  return plan;
}

export function deleteFallbackPassagePlan(id: string): boolean {
  const store = getFallbackPlannerStore();
  const before = store.passagePlans.length;
  store.passagePlans = store.passagePlans.filter((p) => p.id !== id);
  return store.passagePlans.length < before;
}

// ---------------------------------------------------------------------------
// Custom Anchorages CRUD (used by Task 4 routes)
// ---------------------------------------------------------------------------

export interface ListFallbackCustomAnchoragesFilter {
  voyageId?: string;
  corridorIds?: string[];
  legNumber?: number;
}

export function listFallbackCustomAnchorages(
  legNumber: number,
  voyageId?: string
): FallbackCustomAnchorage[];
export function listFallbackCustomAnchorages(
  filter: ListFallbackCustomAnchoragesFilter
): FallbackCustomAnchorage[];
export function listFallbackCustomAnchorages(
  legOrFilter: number | ListFallbackCustomAnchoragesFilter,
  voyageIdArg: string = FLAGSHIP_VOYAGE_ID
): FallbackCustomAnchorage[] {
  const store = getFallbackPlannerStore();

  if (typeof legOrFilter === 'number') {
    const targetVoyageId = normalizeVoyageId(voyageIdArg);
    return store.customAnchorages
      .filter(
        (a) =>
          a.legNumber === legOrFilter &&
          (a.voyageId || FLAGSHIP_VOYAGE_ID) === targetVoyageId
      )
      .map((a) => ({
        ...a,
        voyageId: a.voyageId || FLAGSHIP_VOYAGE_ID,
        corridorId: a.corridorId ?? null,
      }))
      .sort((a, b) => a.milepostNM - b.milepostNM);
  }

  const hasVoyage =
    typeof legOrFilter.voyageId === 'string' &&
    legOrFilter.voyageId.trim().length > 0;
  const targetVoyageId = hasVoyage
    ? normalizeVoyageId(legOrFilter.voyageId)
    : null;
  const corridorSet =
    Array.isArray(legOrFilter.corridorIds) && legOrFilter.corridorIds.length > 0
      ? new Set(
          legOrFilter.corridorIds
            .map((id) => id.trim())
            .filter((id) => id.length > 0)
        )
      : null;

  const deduped = new Map<string, FallbackCustomAnchorage>();
  for (const row of store.customAnchorages) {
    const rowVoyageId = row.voyageId || FLAGSHIP_VOYAGE_ID;
    const rowCorridorId = row.corridorId ?? null;

    if (
      typeof legOrFilter.legNumber === 'number' &&
      row.legNumber !== legOrFilter.legNumber
    ) {
      continue;
    }

    let matches = false;
    if (targetVoyageId !== null && corridorSet !== null) {
      matches =
        rowVoyageId === targetVoyageId ||
        (rowCorridorId !== null && corridorSet.has(rowCorridorId));
    } else if (targetVoyageId !== null) {
      matches = rowVoyageId === targetVoyageId;
    } else if (corridorSet !== null) {
      matches = rowCorridorId !== null && corridorSet.has(rowCorridorId);
    }

    if (matches && !deduped.has(row.id)) {
      deduped.set(row.id, {
        ...row,
        voyageId: rowVoyageId,
        corridorId: rowCorridorId,
      });
    }
  }

  return Array.from(deduped.values()).sort((a, b) => {
    if (a.milepostNM !== b.milepostNM) return a.milepostNM - b.milepostNM;
    return Date.parse(a.createdAt) - Date.parse(b.createdAt);
  });
}

export function findFallbackCustomAnchorageById(
  id: string
): FallbackCustomAnchorage | null {
  const store = getFallbackPlannerStore();
  return store.customAnchorages.find((a) => a.id === id) ?? null;
}

export function createFallbackCustomAnchorage(
  input: Omit<FallbackCustomAnchorage, 'id' | 'createdAt' | 'voyageId'> & {
    voyageId?: string;
  }
): FallbackCustomAnchorage {
  const store = getFallbackPlannerStore();
  const anchorage: FallbackCustomAnchorage = {
    ...input,
    voyageId: normalizeVoyageId(input.voyageId),
    corridorId: input.corridorId ?? null,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  store.customAnchorages.push(anchorage);
  return anchorage;
}

export function deleteFallbackCustomAnchorage(id: string): boolean {
  const store = getFallbackPlannerStore();
  const before = store.customAnchorages.length;
  store.customAnchorages = store.customAnchorages.filter((a) => a.id !== id);
  const removed = store.customAnchorages.length < before;
  if (removed) {
    store.anchorageVotes = store.anchorageVotes.filter(
      (v) => v.anchorageId !== id
    );
    store.anchorageNotes = store.anchorageNotes.filter(
      (n) => n.anchorageId !== id
    );
  }
  return removed;
}

// ---------------------------------------------------------------------------
// Anchorage Votes CRUD (used by Task 4 routes)
// ---------------------------------------------------------------------------

export function listFallbackAnchorageVotes(
  legNumber: number,
  sharedAnchorageIds?: string[]
): FallbackAnchorageVote[] {
  const store = getFallbackPlannerStore();
  const shared = sharedAnchorageIds ? new Set(sharedAnchorageIds) : null;
  return store.anchorageVotes.filter(
    (v) => v.legNumber === legNumber || (shared !== null && shared.has(v.anchorageId))
  );
}

export function toggleFallbackAnchorageVote(
  anchorageId: string,
  legNumber: number,
  crewId: string
): { voted: boolean; count: number } {
  const store = getFallbackPlannerStore();
  const idx = store.anchorageVotes.findIndex(
    (v) => v.anchorageId === anchorageId && v.crewId === crewId
  );

  let voted: boolean;
  if (idx >= 0) {
    store.anchorageVotes.splice(idx, 1);
    voted = false;
  } else {
    store.anchorageVotes.push({
      anchorageId,
      legNumber,
      crewId,
      createdAt: new Date().toISOString(),
    });
    voted = true;
  }

  const count = store.anchorageVotes.filter(
    (v) => v.anchorageId === anchorageId
  ).length;
  return { voted, count };
}

// ---------------------------------------------------------------------------
// Anchorage Notes CRUD (used by Task 4 routes)
// ---------------------------------------------------------------------------

export function listFallbackAnchorageNotes(
  legNumber: number,
  sharedAnchorageIds?: string[],
  voyageId: string = FLAGSHIP_VOYAGE_ID
): FallbackAnchorageNote[] {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(voyageId);
  const shared = sharedAnchorageIds ? new Set(sharedAnchorageIds) : null;
  return store.anchorageNotes
    .filter(
      (n) =>
        (n.legNumber === legNumber &&
          (n.voyageId || FLAGSHIP_VOYAGE_ID) === targetVoyageId) ||
        (shared !== null && shared.has(n.anchorageId))
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function listFallbackAnchorageNotesByVoyageOrCorridors(params: {
  voyageId?: string;
  corridorIds?: string[];
  anchorageId?: string;
}): FallbackAnchorageNote[] {
  const store = getFallbackPlannerStore();
  const targetVoyageId = params.voyageId ? normalizeVoyageId(params.voyageId) : undefined;
  const corridorSet =
    params.corridorIds && params.corridorIds.length > 0
      ? new Set(params.corridorIds)
      : null;
  const targetAnchorageId = params.anchorageId?.trim() || undefined;

  const deduped = new Map<string, FallbackAnchorageNote>();
  for (const note of store.anchorageNotes) {
    if (targetAnchorageId && note.anchorageId !== targetAnchorageId) {
      continue;
    }
    const matchesVoyage = Boolean(
      targetVoyageId && normalizeVoyageId(note.voyageId) === targetVoyageId
    );
    const matchesCorridor = Boolean(
      corridorSet && note.corridorId && corridorSet.has(note.corridorId)
    );
    if (matchesVoyage || matchesCorridor) {
      if (!deduped.has(note.id)) {
        deduped.set(note.id, note);
      }
    }
  }

  return Array.from(deduped.values()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
}

export function getFallbackAnchorageNoteCountsByVoyage(): Record<string, number> {
  const store = getFallbackPlannerStore();
  const counts: Record<string, number> = Object.create(null);
  for (const note of store.anchorageNotes) {
    const vId = normalizeVoyageId(note.voyageId);
    if (isReservedObjectKey(vId)) continue;
    counts[vId] = (counts[vId] ?? 0) + 1;
  }
  return counts;
}

export function findFallbackAnchorageNoteById(
  id: string
): FallbackAnchorageNote | null {
  const store = getFallbackPlannerStore();
  return store.anchorageNotes.find((n) => n.id === id) ?? null;
}

export function createFallbackAnchorageNote(input: {
  anchorageId: string;
  voyageId?: string;
  corridorId?: string | null;
  legNumber: number;
  crewId: string;
  body: string;
}): FallbackAnchorageNote {
  const store = getFallbackPlannerStore();
  const note: FallbackAnchorageNote = {
    id: crypto.randomUUID(),
    voyageId: normalizeVoyageId(input.voyageId),
    corridorId: input.corridorId?.trim() || null,
    anchorageId: input.anchorageId,
    legNumber: input.legNumber,
    crewId: input.crewId,
    body: input.body,
    createdAt: new Date().toISOString(),
  };
  store.anchorageNotes.push(note);
  return note;
}

export function deleteFallbackAnchorageNote(id: string): boolean {
  const store = getFallbackPlannerStore();
  const before = store.anchorageNotes.length;
  store.anchorageNotes = store.anchorageNotes.filter((n) => n.id !== id);
  return store.anchorageNotes.length < before;
}

// ---------------------------------------------------------------------------
// Voyage Scenarios CRUD (Multi-Destination Route Modeling)
// ---------------------------------------------------------------------------

function cloneCorridorRef(ref: CorridorRef): CorridorRef {
  const cloned: CorridorRef = {
    edgeId: ref.edgeId,
    direction: ref.direction,
    ...(ref.anchorNightsAtDest !== undefined
      ? { anchorNightsAtDest: ref.anchorNightsAtDest }
      : {}),
  };
  if (Array.isArray(ref.selectedAnchorageIds)) {
    cloned.selectedAnchorageIds = [...ref.selectedAnchorageIds];
  }
  if (
    ref.intermediateNightsByStop &&
    typeof ref.intermediateNightsByStop === 'object' &&
    !Array.isArray(ref.intermediateNightsByStop)
  ) {
    const cleanNights: Record<string, number> = {};
    for (const [k, v] of Object.entries(ref.intermediateNightsByStop)) {
      if (isReservedObjectKey(k)) continue;
      if (typeof v === 'number' && Number.isFinite(v)) {
        cleanNights[k] = v;
      }
    }
    cloned.intermediateNightsByStop = cleanNights;
  }
  return cloned;
}

function cloneScenario(s: FallbackVoyageScenario): FallbackVoyageScenario {
  return {
    ...s,
    corridorRefs: s.corridorRefs.map(cloneCorridorRef),
    layovers: s.layovers.map((l) => ({
      ...l,
      recommendedHarbors: [...l.recommendedHarbors],
    })),
  };
}

export function listFallbackVoyageScenarios(): FallbackVoyageScenario[] {
  const store = getFallbackPlannerStore();
  return store.voyageScenarios
    .map(cloneScenario)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function getFallbackVoyageScenarioById(
  id: string
): FallbackVoyageScenario | null {
  const store = getFallbackPlannerStore();
  const found = store.voyageScenarios.find((s) => s.id === id);
  return found ? cloneScenario(found) : null;
}

export function getFallbackVoyageScenarioBySlug(
  slug: string
): FallbackVoyageScenario | null {
  const store = getFallbackPlannerStore();
  const found = store.voyageScenarios.find((s) => s.slug === slug);
  return found ? cloneScenario(found) : null;
}

export function createFallbackVoyageScenario(
  input: Omit<FallbackVoyageScenario, 'id' | 'createdAt' | 'updatedAt'>
): FallbackVoyageScenario {
  const store = getFallbackPlannerStore();
  if (store.voyageScenarios.some((s) => s.slug === input.slug)) {
    throw new Error('DUPLICATE_SLUG');
  }
  const now = new Date().toISOString();
  const scenario: FallbackVoyageScenario = {
    id: crypto.randomUUID(),
    slug: input.slug,
    crewId: input.crewId,
    title: input.title,
    description: input.description,
    vesselProfileId: input.vesselProfileId,
    originNodeId: input.originNodeId,
    destinationNodeId: input.destinationNodeId,
    corridorRefs: input.corridorRefs.map(cloneCorridorRef),
    layovers: input.layovers.map((l) => ({
      ...l,
      recommendedHarbors: [...l.recommendedHarbors],
    })),
    startDate: input.startDate,
    namingMode: input.namingMode,
    isOfficial: input.isOfficial,
    createdAt: now,
    updatedAt: now,
  };
  store.voyageScenarios.push(scenario);
  return cloneScenario(scenario);
}

export function updateFallbackVoyageScenario(
  id: string,
  patch: Partial<
    Pick<
      FallbackVoyageScenario,
      | 'slug'
      | 'title'
      | 'description'
      | 'vesselProfileId'
      | 'originNodeId'
      | 'destinationNodeId'
      | 'corridorRefs'
      | 'layovers'
      | 'startDate'
      | 'namingMode'
      | 'isOfficial'
    >
  >
): FallbackVoyageScenario | null {
  const store = getFallbackPlannerStore();
  const existing = store.voyageScenarios.find((s) => s.id === id);
  if (!existing) {
    return null;
  }
  if (
    patch.slug !== undefined &&
    patch.slug !== existing.slug &&
    store.voyageScenarios.some((s) => s.slug === patch.slug && s.id !== id)
  ) {
    throw new Error('DUPLICATE_SLUG');
  }
  if (patch.slug !== undefined) existing.slug = patch.slug;
  if (patch.title !== undefined) existing.title = patch.title;
  if (patch.description !== undefined) existing.description = patch.description;
  if (patch.vesselProfileId !== undefined)
    existing.vesselProfileId = patch.vesselProfileId;
  if (patch.originNodeId !== undefined) existing.originNodeId = patch.originNodeId;
  if (patch.destinationNodeId !== undefined)
    existing.destinationNodeId = patch.destinationNodeId;
  if (patch.corridorRefs !== undefined) {
    existing.corridorRefs = patch.corridorRefs.map(cloneCorridorRef);
  }
  if (patch.layovers !== undefined) {
    existing.layovers = patch.layovers.map((l) => ({
      ...l,
      recommendedHarbors: [...l.recommendedHarbors],
    }));
  }
  if (patch.startDate !== undefined) existing.startDate = patch.startDate;
  if (patch.namingMode !== undefined) existing.namingMode = patch.namingMode;
  if (patch.isOfficial !== undefined) existing.isOfficial = patch.isOfficial;
  existing.updatedAt = new Date().toISOString();
  return cloneScenario(existing);
}

export function deleteFallbackVoyageScenario(id: string): boolean {
  const store = getFallbackPlannerStore();
  const before = store.voyageScenarios.length;
  store.voyageScenarios = store.voyageScenarios.filter((s) => s.id !== id);
  return store.voyageScenarios.length < before;
}

function cloneRouteVote(
  vote: FallbackVoyageRouteVote
): FallbackVoyageRouteVote {
  return { ...vote };
}

export function listFallbackVoyageRouteVotes(): FallbackVoyageRouteVote[] {
  const store = getFallbackPlannerStore();
  return store.voyageRouteVotes
    .map(cloneRouteVote)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function upsertFallbackVoyageRouteVote(input: {
  voyageId: string;
  voterKey: string;
  crewId?: string | null;
  voterName?: string | null;
  preferenceTier: RouteVoteTier;
  pitchNote?: string | null;
}): FallbackVoyageRouteVote {
  const store = getFallbackPlannerStore();
  const now = new Date().toISOString();

  if (input.preferenceTier === 'top_pick') {
    for (const v of store.voyageRouteVotes) {
      if (
        v.voterKey === input.voterKey &&
        v.voyageId !== input.voyageId &&
        v.preferenceTier === 'top_pick'
      ) {
        v.preferenceTier = 'would_join';
        v.updatedAt = now;
      }
    }
  }

  const existing = store.voyageRouteVotes.find(
    (v) => v.voyageId === input.voyageId && v.voterKey === input.voterKey
  );

  if (existing) {
    existing.preferenceTier = input.preferenceTier;
    if (input.crewId !== undefined) existing.crewId = input.crewId;
    if (input.voterName !== undefined) existing.voterName = input.voterName;
    if (input.pitchNote !== undefined) existing.pitchNote = input.pitchNote;
    existing.updatedAt = now;
    return cloneRouteVote(existing);
  }

  const created: FallbackVoyageRouteVote = {
    id: crypto.randomUUID(),
    voyageId: input.voyageId,
    voterKey: input.voterKey,
    crewId: input.crewId ?? null,
    voterName: input.voterName ?? null,
    preferenceTier: input.preferenceTier,
    pitchNote: input.pitchNote ?? null,
    createdAt: now,
    updatedAt: now,
  };
  store.voyageRouteVotes.push(created);
  return cloneRouteVote(created);
}

export function removeFallbackVoyageRouteVote(
  voyageId: string,
  voterKey: string
): boolean {
  const store = getFallbackPlannerStore();
  const before = store.voyageRouteVotes.length;
  store.voyageRouteVotes = store.voyageRouteVotes.filter(
    (v) => !(v.voyageId === voyageId && v.voterKey === voterKey)
  );
  return store.voyageRouteVotes.length < before;
}

export function getFallbackLegSignupCountsByVoyage(): Record<
  string,
  { crewCount: number; berths: number }
> {
  const store = getFallbackPlannerStore();
  const crewSets = new Map<string, Set<string>>();
  const berthSums = new Map<string, number>();

  for (const reg of store.legRegistrations) {
    const voyageId = normalizeVoyageId(reg.voyageId);
    let set = crewSets.get(voyageId);
    if (!set) {
      set = new Set<string>();
      crewSets.set(voyageId, set);
    }
    set.add(reg.crewId);
    berthSums.set(voyageId, (berthSums.get(voyageId) ?? 0) + (reg.partySize || 1));
  }

  const out: Record<string, { crewCount: number; berths: number }> = Object.create(null);
  for (const [voyageId, set] of crewSets.entries()) {
    if (isReservedObjectKey(voyageId)) continue;
    out[voyageId] = {
      crewCount: set.size,
      berths: berthSums.get(voyageId) ?? 0,
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Voyage Readiness & Offshore Watch Bill State CRUD (Phase 4 Offline Parity)
// ---------------------------------------------------------------------------

function cloneWatchConfig(
  raw?: Partial<WatchBillConfig> | null
): Partial<WatchBillConfig> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const out: Partial<WatchBillConfig> = {};
  if (typeof raw.legNumber === 'number' && Number.isFinite(raw.legNumber)) {
    out.legNumber = raw.legNumber;
  }
  if (typeof raw.system === 'string') {
    out.system = raw.system;
  }
  if (Array.isArray(raw.watchstanders)) {
    out.watchstanders = raw.watchstanders.filter(
      (n): n is string => typeof n === 'string'
    );
  }
  if (typeof raw.doggedWatches === 'boolean') {
    out.doggedWatches = raw.doggedWatches;
  }
  if (typeof raw.skipperFloat === 'boolean') {
    out.skipperFloat = raw.skipperFloat;
  }
  if (
    typeof raw.timezoneOffsetHours === 'number' &&
    Number.isFinite(raw.timezoneOffsetHours)
  ) {
    out.timezoneOffsetHours =
      raw.timezoneOffsetHours === 0 ? 0 : raw.timezoneOffsetHours;
  }
  if (typeof raw.includeMaybeCrew === 'boolean') {
    out.includeMaybeCrew = raw.includeMaybeCrew;
  }
  if (
    typeof raw.selectedWatchLegNumber === 'number' &&
    Number.isFinite(raw.selectedWatchLegNumber)
  ) {
    out.selectedWatchLegNumber = raw.selectedWatchLegNumber;
  }
  return out;
}

function cloneChecklistItems(
  raw?: Record<string, ChecklistItemStatus> | null
): Record<string, ChecklistItemStatus> {
  const out: Record<string, ChecklistItemStatus> = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...out };
  }
  for (const key of Object.keys(raw)) {
    const trimmedKey = key.trim();
    if (!trimmedKey || isReservedObjectKey(key) || isReservedObjectKey(trimmedKey)) {
      continue;
    }
    const item = raw[key];
    if (!item || typeof item !== 'object') continue;
    out[key] = {
      checked: Boolean(item.checked),
      ...(item.checkedByHandle !== undefined
        ? { checkedByHandle: item.checkedByHandle }
        : {}),
      ...(item.checkedAt !== undefined ? { checkedAt: item.checkedAt } : {}),
      ...(item.note !== undefined ? { note: item.note } : {}),
    };
  }
  return { ...out };
}

function cloneCustomReadinessItems(
  raw?: readonly CustomReadinessItem[] | null
): CustomReadinessItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => ({
    id: item.id,
    bucket: item.bucket,
    title: item.title,
    detail: item.detail,
    ...(item.createdByHandle !== undefined
      ? { createdByHandle: item.createdByHandle }
      : {}),
    ...(item.createdAt !== undefined ? { createdAt: item.createdAt } : {}),
  }));
}

function cloneReadinessState(
  row: FallbackVoyageReadinessState
): FallbackVoyageReadinessState {
  return {
    id: row.id,
    voyageId: row.voyageId,
    legNumber: row.legNumber,
    watchConfig: cloneWatchConfig(row.watchConfig),
    checklistItems: cloneChecklistItems(row.checklistItems),
    customItems: cloneCustomReadinessItems(row.customItems),
    updatedByCrewId: row.updatedByCrewId,
    updatedAt: row.updatedAt,
  };
}

export function getFallbackVoyageReadiness(
  voyageId: string,
  legNumber: number = 0
): FallbackVoyageReadinessState | null {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(voyageId);
  const found = store.voyageReadinessStates.find(
    (row) => row.voyageId === targetVoyageId && row.legNumber === legNumber
  );
  return found ? cloneReadinessState(found) : null;
}

export function listFallbackVoyageReadinessForVoyage(
  voyageId: string
): FallbackVoyageReadinessState[] {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(voyageId);
  return store.voyageReadinessStates
    .filter((row) => row.voyageId === targetVoyageId)
    .sort((a, b) => a.legNumber - b.legNumber)
    .map(cloneReadinessState);
}

export function upsertFallbackVoyageReadiness(input: {
  voyageId: string;
  legNumber: number;
  watchConfig?: Partial<WatchBillConfig>;
  checklistItems?: Record<string, ChecklistItemStatus>;
  customItems?: CustomReadinessItem[];
  updatedByCrewId?: string | null;
}): FallbackVoyageReadinessState {
  const store = getFallbackPlannerStore();
  const targetVoyageId = normalizeVoyageId(input.voyageId);
  const safeLeg = Math.max(0, Math.min(30, Math.round(input.legNumber)));
  const now = new Date().toISOString();

  const existing = store.voyageReadinessStates.find(
    (row) => row.voyageId === targetVoyageId && row.legNumber === safeLeg
  );

  if (existing) {
    if (input.watchConfig !== undefined) {
      existing.watchConfig = cloneWatchConfig(input.watchConfig);
    }
    if (input.checklistItems !== undefined) {
      existing.checklistItems = cloneChecklistItems(input.checklistItems);
    }
    if (input.customItems !== undefined) {
      existing.customItems = cloneCustomReadinessItems(input.customItems);
    }
    if (input.updatedByCrewId !== undefined) {
      existing.updatedByCrewId = input.updatedByCrewId;
    }
    existing.updatedAt = now;
    return cloneReadinessState(existing);
  }

  const created: FallbackVoyageReadinessState = {
    id: crypto.randomUUID(),
    voyageId: targetVoyageId,
    legNumber: safeLeg,
    watchConfig: cloneWatchConfig(input.watchConfig ?? {}),
    checklistItems: cloneChecklistItems(input.checklistItems ?? {}),
    customItems: cloneCustomReadinessItems(input.customItems ?? []),
    updatedByCrewId: input.updatedByCrewId ?? null,
    updatedAt: now,
  };
  store.voyageReadinessStates.push(created);
  return cloneReadinessState(created);
}
