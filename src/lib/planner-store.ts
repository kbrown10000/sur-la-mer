import crypto from 'crypto';
import type {
  CrewProfile,
  LegParticipationRole,
  LegRegistrationStatus,
} from '@/types/crew';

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
  anchorageId: string;
  legNumber: number;
  crewId: string;
  body: string;
  createdAt: string;
}

export interface PlannerFallbackStore {
  crewAccounts: FallbackCrewAccount[];
  legRegistrations: FallbackLegRegistration[];
  privateNotes: Map<string, FallbackPrivateNote>;
  passagePlans: FallbackPassagePlan[];
  customAnchorages: FallbackCustomAnchorage[];
  anchorageVotes: FallbackAnchorageVote[];
  anchorageNotes: FallbackAnchorageNote[];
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
  };
}

export function getFallbackPlannerStore(): PlannerFallbackStore {
  if (!globalThis.__surLaMerPlannerStore) {
    globalThis.__surLaMerPlannerStore = createEmptyStore();
  }
  return globalThis.__surLaMerPlannerStore;
}

export function resetFallbackPlannerStore(): void {
  globalThis.__surLaMerPlannerStore = createEmptyStore();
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
  legNumber?: number
): FallbackLegRegistration[] {
  const store = getFallbackPlannerStore();
  const filtered =
    typeof legNumber === 'number'
      ? store.legRegistrations.filter((r) => r.legNumber === legNumber)
      : [...store.legRegistrations];
  return filtered.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function upsertFallbackLegRegistration(input: {
  crewId: string;
  legNumber: number;
  status: LegRegistrationStatus;
  participationRole: LegParticipationRole;
  partySize: number;
  note: string;
}): FallbackLegRegistration {
  const store = getFallbackPlannerStore();
  const now = new Date().toISOString();
  const existing = store.legRegistrations.find(
    (r) => r.crewId === input.crewId && r.legNumber === input.legNumber
  );

  if (existing) {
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
  status: 'confirmed' | 'in'
): FallbackLegRegistration | null {
  const store = getFallbackPlannerStore();
  const existing = store.legRegistrations.find(
    (r) => r.crewId === crewId && r.legNumber === legNumber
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
  legNumber: number
): boolean {
  const store = getFallbackPlannerStore();
  const before = store.legRegistrations.length;
  store.legRegistrations = store.legRegistrations.filter(
    (r) => !(r.crewId === crewId && r.legNumber === legNumber)
  );
  return store.legRegistrations.length < before;
}

// ---------------------------------------------------------------------------
// Passage Plans CRUD (used by Task 4 routes)
// ---------------------------------------------------------------------------

export function listFallbackPassagePlans(legNumber: number): FallbackPassagePlan[] {
  const store = getFallbackPlannerStore();
  return store.passagePlans
    .filter((p) => p.legNumber === legNumber)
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
  input: Omit<FallbackPassagePlan, 'id' | 'createdAt' | 'updatedAt'>
): FallbackPassagePlan {
  const store = getFallbackPlannerStore();
  const now = new Date().toISOString();
  if (input.isOfficial) {
    for (const p of store.passagePlans) {
      if (p.legNumber === input.legNumber) {
        p.isOfficial = false;
      }
    }
  }
  const plan: FallbackPassagePlan = {
    ...input,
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
    for (const p of store.passagePlans) {
      if (p.legNumber === plan.legNumber && p.id !== plan.id) {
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

export function listFallbackCustomAnchorages(
  legNumber: number
): FallbackCustomAnchorage[] {
  const store = getFallbackPlannerStore();
  return store.customAnchorages
    .filter((a) => a.legNumber === legNumber)
    .sort((a, b) => a.milepostNM - b.milepostNM);
}

export function findFallbackCustomAnchorageById(
  id: string
): FallbackCustomAnchorage | null {
  const store = getFallbackPlannerStore();
  return store.customAnchorages.find((a) => a.id === id) ?? null;
}

export function createFallbackCustomAnchorage(
  input: Omit<FallbackCustomAnchorage, 'id' | 'createdAt'>
): FallbackCustomAnchorage {
  const store = getFallbackPlannerStore();
  const anchorage: FallbackCustomAnchorage = {
    ...input,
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
  sharedAnchorageIds?: string[]
): FallbackAnchorageNote[] {
  const store = getFallbackPlannerStore();
  const shared = sharedAnchorageIds ? new Set(sharedAnchorageIds) : null;
  return store.anchorageNotes
    .filter(
      (n) => n.legNumber === legNumber || (shared !== null && shared.has(n.anchorageId))
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function findFallbackAnchorageNoteById(
  id: string
): FallbackAnchorageNote | null {
  const store = getFallbackPlannerStore();
  return store.anchorageNotes.find((n) => n.id === id) ?? null;
}

export function createFallbackAnchorageNote(input: {
  anchorageId: string;
  legNumber: number;
  crewId: string;
  body: string;
}): FallbackAnchorageNote {
  const store = getFallbackPlannerStore();
  const note: FallbackAnchorageNote = {
    id: crypto.randomUUID(),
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
