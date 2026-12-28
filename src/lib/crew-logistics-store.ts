import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isSkipperHandle, pickAvatarColor } from '@/lib/crew-auth';
import {
  CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS,
  isForbiddenCrewLogisticsProtoKey,
  sanitizeCertificationsList,
} from '@/lib/crew-qualifications';
import {
  findFallbackCrewById,
  listFallbackCrewAccounts,
  normalizeVoyageId,
} from '@/lib/planner-store';
import type { CrewProfile } from '@/types/crew';
import {
  SO49_BERTH_CATALOG,
  VALID_BERTH_IDS,
  type BerthId,
  type BerthStatus,
  type CrewDirectoryOption,
  type CrewLogisticsSnapshot,
  type CrewQualificationRecord,
  type CrewTravelItineraryRecord,
  type SailingCertCode,
  type VoyageBerthAssignmentRecord,
} from '@/types/crew-logistics';

export { CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS, isForbiddenCrewLogisticsProtoKey };

const SUPABASE_UNAVAILABLE_MESSAGE =
  'Crew logistics storage is temporarily unavailable. Please retry.';

export type CrewLogisticsErrorStatus = 400 | 403 | 404 | 409 | 503;

export class CrewLogisticsStorageError extends Error {
  status: CrewLogisticsErrorStatus;
  constructor(status: CrewLogisticsErrorStatus, message: string) {
    super(message);
    this.name = 'CrewLogisticsStorageError';
    this.status = status;
  }
}

interface StoredQualificationInternal {
  crewId: string;
  certifications: SailingCertCode[];
  offshoreNm: number;
  nightWatchExperience: boolean;
  canStandSoloWatch: boolean;
  firstAidExpiry: string | null;
  dietaryNotes: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  medicalNotes: string | null;
  updatedAt: string;
}

interface StoredBerthInternal {
  id: string;
  voyageId: string;
  legNumber: number;
  berthId: BerthId;
  crewId: string | null;
  occupantLabel: string | null;
  status: BerthStatus;
  note: string | null;
  assignedByCrewId: string | null;
  updatedAt: string;
}

interface StoredTravelInternal {
  id: string;
  voyageId: string;
  legNumber: number;
  crewId: string;
  arrivalIata: string | null;
  arrivalFlight: string | null;
  arrivalAt: string | null;
  departureIata: string | null;
  departureFlight: string | null;
  departureAt: string | null;
  transferPlan: string | null;
  bookingRef: string | null;
  updatedAt: string;
}

interface FallbackCrewLogisticsStoreState {
  qualifications: Map<string, StoredQualificationInternal>;
  berths: StoredBerthInternal[];
  itineraries: StoredTravelInternal[];
}

type GlobalWithCrewLogisticsStore = typeof globalThis & {
  __surLaMerCrewLogisticsStore?: FallbackCrewLogisticsStoreState;
};

function createEmptyStore(): FallbackCrewLogisticsStoreState {
  return {
    qualifications: new Map<string, StoredQualificationInternal>(),
    berths: [],
    itineraries: [],
  };
}

function getFallbackCrewLogisticsStore(): FallbackCrewLogisticsStoreState {
  const g = globalThis as GlobalWithCrewLogisticsStore;
  if (!g.__surLaMerCrewLogisticsStore) {
    g.__surLaMerCrewLogisticsStore = createEmptyStore();
  }
  return g.__surLaMerCrewLogisticsStore;
}

/**
 * Resets the standalone offline crew logistics fallback store.
 * Standalone (zero circular dependency with planner-store reset hooks).
 */
export function resetFallbackCrewLogisticsStoreForTests(): void {
  const g = globalThis as GlobalWithCrewLogisticsStore;
  g.__surLaMerCrewLogisticsStore = createEmptyStore();
}

const BERTH_ORDER_INDEX = new Map<BerthId, number>(
  SO49_BERTH_CATALOG.map((b, idx) => [b.id, idx])
);

function cleanOptionalText(
  raw: string | null | undefined,
  maxLength: number
): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLength);
}

function cleanOptionalIata(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;
  return /^[A-Z]{3}$/.test(cleaned) ? cleaned : null;
}

function cleanOptionalIsoTimestamp(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

function cleanOptionalDate(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return trimmed;
}

function coerceBerthId(raw: unknown): BerthId | null {
  if (typeof raw !== 'string') return null;
  return VALID_BERTH_IDS.has(raw as BerthId) ? (raw as BerthId) : null;
}

function coerceBerthStatus(raw: unknown): BerthStatus {
  if (raw === 'assigned' || raw === 'confirmed') return raw;
  return 'requested';
}

function hasEmergencyContact(row: {
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
}): boolean {
  return Boolean(
    (row.emergencyContactName && row.emergencyContactName.trim().length > 0) ||
      (row.emergencyContactPhone && row.emergencyContactPhone.trim().length > 0)
  );
}

/**
 * Strictly enforces field-level privacy redaction for any CrewLogisticsSnapshot:
 * - `emergencyContactName`, `emergencyContactPhone`, `emergencyContactRelation`, `medicalNotes`
 *   on qualifications and `bookingRef` on itineraries are ONLY retained when
 *   `caller.isSkipper || caller.id === row.crewId`.
 * - For all other crew rows, those private properties are omitted completely.
 */
export function redactCrewLogisticsForCaller(
  snapshot: CrewLogisticsSnapshot,
  caller: Pick<CrewProfile, 'id' | 'isSkipper'>
): CrewLogisticsSnapshot {
  const redactQualification = (
    rec: CrewQualificationRecord
  ): CrewQualificationRecord => {
    const canSeePrivate = caller.isSkipper || caller.id === rec.crewId;
    const base: CrewQualificationRecord = {
      crewId: rec.crewId,
      handle: rec.handle,
      displayName: rec.displayName,
      isSkipper: rec.isSkipper,
      avatarColor: rec.avatarColor,
      certifications: [...rec.certifications],
      offshoreNm: rec.offshoreNm,
      nightWatchExperience: rec.nightWatchExperience,
      canStandSoloWatch: rec.canStandSoloWatch,
      firstAidExpiry: rec.firstAidExpiry,
      dietaryNotes: rec.dietaryNotes,
      hasEmergencyContactOnFile: rec.hasEmergencyContactOnFile,
      updatedAt: rec.updatedAt,
    };
    if (canSeePrivate) {
      base.emergencyContactName = rec.emergencyContactName ?? null;
      base.emergencyContactPhone = rec.emergencyContactPhone ?? null;
      base.emergencyContactRelation = rec.emergencyContactRelation ?? null;
      base.medicalNotes = rec.medicalNotes ?? null;
    }
    return base;
  };

  const redactItinerary = (
    rec: CrewTravelItineraryRecord
  ): CrewTravelItineraryRecord => {
    const canSeePrivate = caller.isSkipper || caller.id === rec.crewId;
    const base: CrewTravelItineraryRecord = {
      id: rec.id,
      voyageId: rec.voyageId,
      legNumber: rec.legNumber,
      crewId: rec.crewId,
      handle: rec.handle,
      displayName: rec.displayName,
      avatarColor: rec.avatarColor,
      arrivalIata: rec.arrivalIata,
      arrivalFlight: rec.arrivalFlight,
      arrivalAt: rec.arrivalAt,
      departureIata: rec.departureIata,
      departureFlight: rec.departureFlight,
      departureAt: rec.departureAt,
      transferPlan: rec.transferPlan,
      updatedAt: rec.updatedAt,
    };
    if (canSeePrivate) {
      base.bookingRef = rec.bookingRef ?? null;
    }
    return base;
  };

  const qualifications = snapshot.qualifications.map(redactQualification);
  const myQualification = snapshot.myQualification
    ? redactQualification(snapshot.myQualification)
    : qualifications.find((q) => q.crewId === caller.id) ?? null;

  return {
    voyageId: snapshot.voyageId,
    legNumber: snapshot.legNumber,
    berths: snapshot.berths.map((b) => ({ ...b })),
    itineraries: snapshot.itineraries.map(redactItinerary),
    qualifications,
    myQualification,
    crewDirectory: snapshot.crewDirectory.map((c) => ({ ...c })),
  };
}

interface CrewMeta {
  crewId: string;
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
}

async function loadCrewDirectorySupabase(
  supabase: SupabaseClient
): Promise<Map<string, CrewMeta>> {
  const { data, error } = await supabase
    .from('crew_accounts')
    .select('id, handle, display_name, is_skipper, avatar_color')
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Supabase crew_accounts logistics read error:', error);
    throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
  }

  const map = new Map<string, CrewMeta>();
  for (const row of data ?? []) {
    if (typeof row.id !== 'string') continue;
    const handle = typeof row.handle === 'string' ? row.handle : 'crew';
    map.set(row.id, {
      crewId: row.id,
      handle,
      displayName:
        typeof row.display_name === 'string' && row.display_name.trim()
          ? row.display_name.trim()
          : handle,
      isSkipper: Boolean(row.is_skipper) || isSkipperHandle(handle),
      avatarColor:
        typeof row.avatar_color === 'string' && row.avatar_color
          ? row.avatar_color
          : pickAvatarColor(handle),
    });
  }
  return map;
}

function loadCrewDirectoryFallback(): Map<string, CrewMeta> {
  const accounts = listFallbackCrewAccounts();
  const map = new Map<string, CrewMeta>();
  for (const acc of accounts) {
    map.set(acc.id, {
      crewId: acc.id,
      handle: acc.handle,
      displayName: acc.displayName,
      isSkipper: acc.isSkipper || isSkipperHandle(acc.handle),
      avatarColor: acc.avatarColor || pickAvatarColor(acc.handle),
    });
  }
  return map;
}

async function verifyTargetCrewExists(
  targetCrewId: string,
  supabase: SupabaseClient | null
): Promise<CrewMeta> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('crew_accounts')
        .select('id, handle, display_name, is_skipper, avatar_color')
        .eq('id', targetCrewId)
        .maybeSingle();

      if (error) {
        console.error('Supabase crew_accounts verify error:', error);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }
      if (!data) {
        throw new CrewLogisticsStorageError(
          404,
          'Target crew account was not found.'
        );
      }
      const handle = typeof data.handle === 'string' ? data.handle : 'crew';
      return {
        crewId: data.id,
        handle,
        displayName:
          typeof data.display_name === 'string' && data.display_name.trim()
            ? data.display_name.trim()
            : handle,
        isSkipper: Boolean(data.is_skipper) || isSkipperHandle(handle),
        avatarColor:
          typeof data.avatar_color === 'string' && data.avatar_color
            ? data.avatar_color
            : pickAvatarColor(handle),
      };
    } catch (err) {
      if (err instanceof CrewLogisticsStorageError) throw err;
      console.error('Supabase crew_accounts verify threw:', err);
      throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
    }
  }

  const acc = findFallbackCrewById(targetCrewId);
  if (!acc) {
    throw new CrewLogisticsStorageError(
      404,
      'Target crew account was not found.'
    );
  }
  return {
    crewId: acc.id,
    handle: acc.handle,
    displayName: acc.displayName,
    isSkipper: acc.isSkipper || isSkipperHandle(acc.handle),
    avatarColor: acc.avatarColor || pickAvatarColor(acc.handle),
  };
}

function buildQualificationRecord(
  internal: StoredQualificationInternal,
  meta: CrewMeta
): CrewQualificationRecord {
  return {
    crewId: meta.crewId,
    handle: meta.handle,
    displayName: meta.displayName,
    isSkipper: meta.isSkipper,
    avatarColor: meta.avatarColor,
    certifications: sanitizeCertificationsList(internal.certifications),
    offshoreNm: Math.max(0, Math.min(250_000, Math.round(internal.offshoreNm))),
    nightWatchExperience: Boolean(internal.nightWatchExperience),
    canStandSoloWatch: Boolean(internal.canStandSoloWatch),
    firstAidExpiry: internal.firstAidExpiry,
    dietaryNotes: internal.dietaryNotes,
    hasEmergencyContactOnFile: hasEmergencyContact(internal),
    emergencyContactName: internal.emergencyContactName,
    emergencyContactPhone: internal.emergencyContactPhone,
    emergencyContactRelation: internal.emergencyContactRelation,
    medicalNotes: internal.medicalNotes,
    updatedAt: internal.updatedAt,
  };
}

function buildBerthRecord(
  internal: StoredBerthInternal,
  crewMap: Map<string, CrewMeta>
): VoyageBerthAssignmentRecord {
  const crewMeta = internal.crewId ? crewMap.get(internal.crewId) ?? null : null;
  return {
    id: internal.id,
    voyageId: internal.voyageId,
    legNumber: internal.legNumber,
    berthId: internal.berthId,
    crewId: internal.crewId,
    handle: crewMeta?.handle ?? null,
    displayName: crewMeta?.displayName ?? internal.occupantLabel ?? null,
    avatarColor: crewMeta?.avatarColor ?? null,
    isSkipper: crewMeta?.isSkipper ?? false,
    occupantLabel: internal.occupantLabel,
    status: internal.status,
    note: internal.note,
    assignedByCrewId: internal.assignedByCrewId,
    updatedAt: internal.updatedAt,
  };
}

function buildTravelRecord(
  internal: StoredTravelInternal,
  meta: CrewMeta
): CrewTravelItineraryRecord {
  return {
    id: internal.id,
    voyageId: internal.voyageId,
    legNumber: internal.legNumber,
    crewId: meta.crewId,
    handle: meta.handle,
    displayName: meta.displayName,
    avatarColor: meta.avatarColor,
    arrivalIata: internal.arrivalIata,
    arrivalFlight: internal.arrivalFlight,
    arrivalAt: internal.arrivalAt,
    departureIata: internal.departureIata,
    departureFlight: internal.departureFlight,
    departureAt: internal.departureAt,
    transferPlan: internal.transferPlan,
    bookingRef: internal.bookingRef,
    updatedAt: internal.updatedAt,
  };
}

function mapSupabaseQualificationRow(
  row: Record<string, unknown>
): StoredQualificationInternal | null {
  if (typeof row.crew_id !== 'string' || !row.crew_id) return null;
  return {
    crewId: row.crew_id,
    certifications: sanitizeCertificationsList(
      Array.isArray(row.certifications) ? row.certifications : []
    ),
    offshoreNm: Number.isFinite(Number(row.offshore_nm))
      ? Math.max(0, Math.min(250_000, Math.round(Number(row.offshore_nm))))
      : 0,
    nightWatchExperience: Boolean(row.night_watch_experience),
    canStandSoloWatch: Boolean(row.can_stand_solo_watch),
    firstAidExpiry: cleanOptionalDate(
      typeof row.first_aid_expiry === 'string' ? row.first_aid_expiry : null
    ),
    dietaryNotes: cleanOptionalText(
      typeof row.dietary_notes === 'string' ? row.dietary_notes : null,
      240
    ),
    emergencyContactName: cleanOptionalText(
      typeof row.emergency_contact_name === 'string'
        ? row.emergency_contact_name
        : null,
      100
    ),
    emergencyContactPhone: cleanOptionalText(
      typeof row.emergency_contact_phone === 'string'
        ? row.emergency_contact_phone
        : null,
      60
    ),
    emergencyContactRelation: cleanOptionalText(
      typeof row.emergency_contact_relation === 'string'
        ? row.emergency_contact_relation
        : null,
      60
    ),
    medicalNotes: cleanOptionalText(
      typeof row.medical_notes === 'string' ? row.medical_notes : null,
      400
    ),
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

function mapSupabaseBerthRow(
  row: Record<string, unknown>
): StoredBerthInternal | null {
  const berthId = coerceBerthId(row.berth_id);
  if (!berthId) return null;
  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    voyageId:
      typeof row.voyage_id === 'string'
        ? normalizeVoyageId(row.voyage_id)
        : normalizeVoyageId(),
    legNumber: Math.max(1, Math.min(30, Math.round(Number(row.leg_number) || 1))),
    berthId,
    crewId: typeof row.crew_id === 'string' ? row.crew_id : null,
    occupantLabel: cleanOptionalText(
      typeof row.occupant_label === 'string' ? row.occupant_label : null,
      60
    ),
    status: coerceBerthStatus(row.status),
    note: cleanOptionalText(typeof row.note === 'string' ? row.note : null, 200),
    assignedByCrewId:
      typeof row.assigned_by_crew_id === 'string' ? row.assigned_by_crew_id : null,
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

function mapSupabaseTravelRow(
  row: Record<string, unknown>
): StoredTravelInternal | null {
  if (typeof row.crew_id !== 'string' || !row.crew_id) return null;
  return {
    id: typeof row.id === 'string' ? row.id : crypto.randomUUID(),
    voyageId:
      typeof row.voyage_id === 'string'
        ? normalizeVoyageId(row.voyage_id)
        : normalizeVoyageId(),
    legNumber: Math.max(1, Math.min(30, Math.round(Number(row.leg_number) || 1))),
    crewId: row.crew_id,
    arrivalIata: cleanOptionalIata(
      typeof row.arrival_iata === 'string' ? row.arrival_iata : null
    ),
    arrivalFlight: cleanOptionalText(
      typeof row.arrival_flight === 'string' ? row.arrival_flight : null,
      30
    ),
    arrivalAt: cleanOptionalIsoTimestamp(
      typeof row.arrival_at === 'string' ? row.arrival_at : null
    ),
    departureIata: cleanOptionalIata(
      typeof row.departure_iata === 'string' ? row.departure_iata : null
    ),
    departureFlight: cleanOptionalText(
      typeof row.departure_flight === 'string' ? row.departure_flight : null,
      30
    ),
    departureAt: cleanOptionalIsoTimestamp(
      typeof row.departure_at === 'string' ? row.departure_at : null
    ),
    transferPlan: cleanOptionalText(
      typeof row.transfer_plan === 'string' ? row.transfer_plan : null,
      240
    ),
    bookingRef: cleanOptionalText(
      typeof row.booking_ref === 'string' ? row.booking_ref : null,
      40
    ),
    updatedAt:
      typeof row.updated_at === 'string'
        ? row.updated_at
        : new Date().toISOString(),
  };
}

export async function getCrewLogisticsSnapshot(
  params: { voyageId: string; legNumber: number; caller: CrewProfile },
  supabase: SupabaseClient | null
): Promise<{ snapshot: CrewLogisticsSnapshot; fallback: boolean }> {
  const voyageId = normalizeVoyageId(params.voyageId);
  const legNumber = Math.max(1, Math.min(30, Math.round(params.legNumber)));

  if (supabase) {
    try {
      const [crewMap, qualRes, berthRes, travelRes] = await Promise.all([
        loadCrewDirectorySupabase(supabase),
        supabase
          .from('crew_qualifications')
          .select(
            'crew_id, certifications, offshore_nm, night_watch_experience, can_stand_solo_watch, first_aid_expiry, dietary_notes, emergency_contact_name, emergency_contact_phone, emergency_contact_relation, medical_notes, updated_at'
          ),
        supabase
          .from('voyage_berth_assignments')
          .select(
            'id, voyage_id, leg_number, berth_id, crew_id, occupant_label, status, note, assigned_by_crew_id, updated_at'
          )
          .eq('voyage_id', voyageId)
          .eq('leg_number', legNumber),
        supabase
          .from('crew_travel_itineraries')
          .select(
            'id, voyage_id, leg_number, crew_id, arrival_iata, arrival_flight, arrival_at, departure_iata, departure_flight, departure_at, transfer_plan, booking_ref, updated_at'
          )
          .eq('voyage_id', voyageId)
          .eq('leg_number', legNumber),
      ]);

      if (qualRes.error || berthRes.error || travelRes.error) {
        console.error('Supabase crew logistics GET error:', {
          qualError: qualRes.error,
          berthError: berthRes.error,
          travelError: travelRes.error,
        });
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }

      const qualifications: CrewQualificationRecord[] = [];
      for (const raw of qualRes.data ?? []) {
        const mapped = mapSupabaseQualificationRow(
          raw as unknown as Record<string, unknown>
        );
        if (!mapped) continue;
        const meta = crewMap.get(mapped.crewId);
        if (!meta) continue;
        qualifications.push(buildQualificationRecord(mapped, meta));
      }
      qualifications.sort((a, b) =>
        a.displayName.localeCompare(b.displayName, 'en-US')
      );

      const berths: VoyageBerthAssignmentRecord[] = [];
      for (const raw of berthRes.data ?? []) {
        const mapped = mapSupabaseBerthRow(
          raw as unknown as Record<string, unknown>
        );
        if (!mapped) continue;
        berths.push(buildBerthRecord(mapped, crewMap));
      }
      berths.sort(
        (a, b) =>
          (BERTH_ORDER_INDEX.get(a.berthId) ?? 99) -
          (BERTH_ORDER_INDEX.get(b.berthId) ?? 99)
      );

      const itineraries: CrewTravelItineraryRecord[] = [];
      for (const raw of travelRes.data ?? []) {
        const mapped = mapSupabaseTravelRow(
          raw as unknown as Record<string, unknown>
        );
        if (!mapped) continue;
        const meta = crewMap.get(mapped.crewId);
        if (!meta) continue;
        itineraries.push(buildTravelRecord(mapped, meta));
      }
      itineraries.sort((a, b) =>
        a.displayName.localeCompare(b.displayName, 'en-US')
      );

      const crewDirectory: CrewDirectoryOption[] = Array.from(crewMap.values());
      const myQualification =
        qualifications.find((q) => q.crewId === params.caller.id) ?? null;

      const rawSnapshot: CrewLogisticsSnapshot = {
        voyageId,
        legNumber,
        berths,
        itineraries,
        qualifications,
        myQualification,
        crewDirectory,
      };
      return {
        snapshot: redactCrewLogisticsForCaller(rawSnapshot, params.caller),
        fallback: false,
      };
    } catch (err) {
      if (err instanceof CrewLogisticsStorageError) throw err;
      console.error('Supabase crew logistics GET threw:', err);
      throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
    }
  }

  // Offline fallback mode (ONLY when supabase === null)
  const store = getFallbackCrewLogisticsStore();
  const crewMap = loadCrewDirectoryFallback();

  const qualifications: CrewQualificationRecord[] = [];
  for (const internal of store.qualifications.values()) {
    const meta = crewMap.get(internal.crewId);
    if (!meta) continue;
    qualifications.push(buildQualificationRecord(internal, meta));
  }
  qualifications.sort((a, b) =>
    a.displayName.localeCompare(b.displayName, 'en-US')
  );

  const berths = store.berths
    .filter((b) => b.voyageId === voyageId && b.legNumber === legNumber)
    .map((b) => buildBerthRecord(b, crewMap))
    .sort(
      (a, b) =>
        (BERTH_ORDER_INDEX.get(a.berthId) ?? 99) -
        (BERTH_ORDER_INDEX.get(b.berthId) ?? 99)
    );

  const itineraries: CrewTravelItineraryRecord[] = [];
  for (const internal of store.itineraries) {
    if (internal.voyageId !== voyageId || internal.legNumber !== legNumber) {
      continue;
    }
    const meta = crewMap.get(internal.crewId);
    if (!meta) continue;
    itineraries.push(buildTravelRecord(internal, meta));
  }
  itineraries.sort((a, b) =>
    a.displayName.localeCompare(b.displayName, 'en-US')
  );

  const crewDirectory: CrewDirectoryOption[] = Array.from(crewMap.values());
  const myQualification =
    qualifications.find((q) => q.crewId === params.caller.id) ?? null;

  const rawSnapshot: CrewLogisticsSnapshot = {
    voyageId,
    legNumber,
    berths,
    itineraries,
    qualifications,
    myQualification,
    crewDirectory,
  };
  return {
    snapshot: redactCrewLogisticsForCaller(rawSnapshot, params.caller),
    fallback: true,
  };
}

export interface UpsertQualificationInput {
  crewId?: string;
  certifications: SailingCertCode[];
  offshoreNm: number;
  nightWatchExperience: boolean;
  canStandSoloWatch: boolean;
  firstAidExpiry?: string | null;
  dietaryNotes?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
  medicalNotes?: string | null;
}

export async function upsertCrewQualification(
  caller: CrewProfile,
  input: UpsertQualificationInput,
  supabase: SupabaseClient | null
): Promise<{ fallback: boolean }> {
  const targetCrewId = input.crewId?.trim() || caller.id;
  if (targetCrewId !== caller.id && !caller.isSkipper) {
    throw new CrewLogisticsStorageError(
      403,
      'Only skippers can update another crew member’s qualifications.'
    );
  }

  await verifyTargetCrewExists(targetCrewId, supabase);

  const certifications = sanitizeCertificationsList(input.certifications);
  const offshoreNm = Math.max(0, Math.min(250_000, Math.round(input.offshoreNm)));
  const nightWatchExperience = Boolean(input.nightWatchExperience);
  const canStandSoloWatch = Boolean(input.canStandSoloWatch);
  const firstAidExpiry =
    input.firstAidExpiry !== undefined
      ? cleanOptionalDate(input.firstAidExpiry)
      : undefined;
  const dietaryNotes =
    input.dietaryNotes !== undefined
      ? cleanOptionalText(input.dietaryNotes, 240)
      : undefined;
  const emergencyContactName =
    input.emergencyContactName !== undefined
      ? cleanOptionalText(input.emergencyContactName, 100)
      : undefined;
  const emergencyContactPhone =
    input.emergencyContactPhone !== undefined
      ? cleanOptionalText(input.emergencyContactPhone, 60)
      : undefined;
  const emergencyContactRelation =
    input.emergencyContactRelation !== undefined
      ? cleanOptionalText(input.emergencyContactRelation, 60)
      : undefined;
  const medicalNotes =
    input.medicalNotes !== undefined
      ? cleanOptionalText(input.medicalNotes, 400)
      : undefined;
  const now = new Date().toISOString();

  if (supabase) {
    try {
      const { data: existing, error: fetchError } = await supabase
        .from('crew_qualifications')
        .select(
          'first_aid_expiry, dietary_notes, emergency_contact_name, emergency_contact_phone, emergency_contact_relation, medical_notes'
        )
        .eq('crew_id', targetCrewId)
        .maybeSingle();

      if (fetchError) {
        console.error('Supabase crew_qualifications fetch error:', fetchError);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }

      const payload = {
        crew_id: targetCrewId,
        certifications,
        offshore_nm: offshoreNm,
        night_watch_experience: nightWatchExperience,
        can_stand_solo_watch: canStandSoloWatch,
        first_aid_expiry:
          firstAidExpiry !== undefined
            ? firstAidExpiry
            : (existing?.first_aid_expiry ?? null),
        dietary_notes:
          dietaryNotes !== undefined
            ? dietaryNotes
            : (existing?.dietary_notes ?? null),
        emergency_contact_name:
          emergencyContactName !== undefined
            ? emergencyContactName
            : (existing?.emergency_contact_name ?? null),
        emergency_contact_phone:
          emergencyContactPhone !== undefined
            ? emergencyContactPhone
            : (existing?.emergency_contact_phone ?? null),
        emergency_contact_relation:
          emergencyContactRelation !== undefined
            ? emergencyContactRelation
            : (existing?.emergency_contact_relation ?? null),
        medical_notes:
          medicalNotes !== undefined
            ? medicalNotes
            : (existing?.medical_notes ?? null),
        updated_at: now,
      };

      const { error: upsertError } = await supabase
        .from('crew_qualifications')
        .upsert(payload, { onConflict: 'crew_id' });

      if (upsertError) {
        console.error('Supabase crew_qualifications upsert error:', upsertError);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }
      return { fallback: false };
    } catch (err) {
      if (err instanceof CrewLogisticsStorageError) throw err;
      console.error('Supabase crew_qualifications upsert threw:', err);
      throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
    }
  }

  const store = getFallbackCrewLogisticsStore();
  const prev = store.qualifications.get(targetCrewId);
  store.qualifications.set(targetCrewId, {
    crewId: targetCrewId,
    certifications,
    offshoreNm,
    nightWatchExperience,
    canStandSoloWatch,
    firstAidExpiry:
      firstAidExpiry !== undefined
        ? firstAidExpiry
        : (prev?.firstAidExpiry ?? null),
    dietaryNotes:
      dietaryNotes !== undefined ? dietaryNotes : (prev?.dietaryNotes ?? null),
    emergencyContactName:
      emergencyContactName !== undefined
        ? emergencyContactName
        : (prev?.emergencyContactName ?? null),
    emergencyContactPhone:
      emergencyContactPhone !== undefined
        ? emergencyContactPhone
        : (prev?.emergencyContactPhone ?? null),
    emergencyContactRelation:
      emergencyContactRelation !== undefined
        ? emergencyContactRelation
        : (prev?.emergencyContactRelation ?? null),
    medicalNotes:
      medicalNotes !== undefined ? medicalNotes : (prev?.medicalNotes ?? null),
    updatedAt: now,
  });
  return { fallback: true };
}

export interface AssignBerthInput {
  voyageId: string;
  legNumber: number;
  berthId: BerthId;
  crewId?: string | null;
  occupantLabel?: string | null;
  status?: BerthStatus;
  note?: string | null;
}

export async function assignVoyageBerth(
  caller: CrewProfile,
  input: AssignBerthInput,
  supabase: SupabaseClient | null
): Promise<{ fallback: boolean }> {
  const voyageId = normalizeVoyageId(input.voyageId);
  const legNumber = Math.max(1, Math.min(30, Math.round(input.legNumber)));
  const berthId = input.berthId;
  const note = cleanOptionalText(input.note, 200);
  const requestedStatus: BerthStatus = input.status ?? 'requested';
  const requestedCrewId =
    input.crewId === undefined
      ? caller.id
      : input.crewId
        ? input.crewId.trim()
        : null;
  const requestedOccupantLabel = cleanOptionalText(input.occupantLabel, 60);

  if (!caller.isSkipper) {
    if (requestedStatus !== 'requested') {
      throw new CrewLogisticsStorageError(
        403,
        'Only skippers can set berth assignments to assigned or confirmed.'
      );
    }
    if (requestedCrewId !== caller.id) {
      throw new CrewLogisticsStorageError(
        403,
        'Only skippers can assign a berth to another crew member.'
      );
    }
    if (requestedOccupantLabel !== null) {
      throw new CrewLogisticsStorageError(
        403,
        'Only skippers can assign a berth to a guest label.'
      );
    }
  } else {
    if (!requestedCrewId && !requestedOccupantLabel) {
      throw new CrewLogisticsStorageError(
        400,
        'Select a crew member or enter a guest occupant label.'
      );
    }
    if (requestedCrewId) {
      await verifyTargetCrewExists(requestedCrewId, supabase);
    }
  }

  const now = new Date().toISOString();

  if (supabase) {
    try {
      const { data: existingRow, error: fetchError } = await supabase
        .from('voyage_berth_assignments')
        .select('id, crew_id, occupant_label, status')
        .eq('voyage_id', voyageId)
        .eq('leg_number', legNumber)
        .eq('berth_id', berthId)
        .maybeSingle();

      if (fetchError) {
        console.error('Supabase voyage_berth_assignments fetch error:', fetchError);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }

      if (!caller.isSkipper && existingRow) {
        const occupiedByOther =
          existingRow.crew_id !== caller.id ||
          (existingRow.crew_id === null && Boolean(existingRow.occupant_label));
        if (occupiedByOther) {
          throw new CrewLogisticsStorageError(
            403,
            'This berth is already claimed. Ask a skipper to reassign it.'
          );
        }
        if (existingRow.status !== 'requested') {
          throw new CrewLogisticsStorageError(
            403,
            'This berth is already assigned or confirmed by a skipper.'
          );
        }
      }

      const rowPayload = {
        voyage_id: voyageId,
        leg_number: legNumber,
        berth_id: berthId,
        crew_id: requestedCrewId,
        occupant_label: requestedCrewId ? null : requestedOccupantLabel,
        status: caller.isSkipper ? requestedStatus : 'requested',
        note,
        assigned_by_crew_id: caller.id,
        updated_at: now,
      };

      if (!caller.isSkipper && !existingRow) {
        // Insert for unoccupied slot so concurrent requests fail with 409 instead of overwriting
        const { error: insertError } = await supabase
          .from('voyage_berth_assignments')
          .insert(rowPayload);
        if (insertError) {
          if (insertError.code === '23505') {
            throw new CrewLogisticsStorageError(
              409,
              'This berth was just requested by another crew member.'
            );
          }
          console.error('Supabase voyage_berth_assignments insert error:', insertError);
          throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
        }
        return { fallback: false };
      }

      if (!caller.isSkipper && existingRow) {
        // Guarded conditional update prevents TOCTOU overwrite if a skipper concurrently confirmed or reassigned this berth
        const { data: updatedRow, error: updateError } = await supabase
          .from('voyage_berth_assignments')
          .update({
            note,
            updated_at: now,
          })
          .eq('id', existingRow.id)
          .eq('crew_id', caller.id)
          .eq('status', 'requested')
          .select('id')
          .maybeSingle();

        if (updateError) {
          console.error('Supabase voyage_berth_assignments update error:', updateError);
          throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
        }
        if (!updatedRow) {
          throw new CrewLogisticsStorageError(
            409,
            'This berth assignment was updated by a skipper. Refresh and try again.'
          );
        }
        return { fallback: false };
      }

      const { error: upsertError } = await supabase
        .from('voyage_berth_assignments')
        .upsert(rowPayload, { onConflict: 'voyage_id,leg_number,berth_id' });

      if (upsertError) {
        console.error('Supabase voyage_berth_assignments upsert error:', upsertError);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }
      return { fallback: false };
    } catch (err) {
      if (err instanceof CrewLogisticsStorageError) throw err;
      console.error('Supabase voyage_berth_assignments assign threw:', err);
      throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
    }
  }

  // Offline fallback store (ONLY when supabase === null)
  const store = getFallbackCrewLogisticsStore();
  const existingIdx = store.berths.findIndex(
    (b) =>
      b.voyageId === voyageId &&
      b.legNumber === legNumber &&
      b.berthId === berthId
  );
  const existing = existingIdx >= 0 ? store.berths[existingIdx] : null;

  if (!caller.isSkipper && existing) {
    const occupiedByOther =
      existing.crewId !== caller.id ||
      (existing.crewId === null && Boolean(existing.occupantLabel));
    if (occupiedByOther) {
      throw new CrewLogisticsStorageError(
        403,
        'This berth is already claimed. Ask a skipper to reassign it.'
      );
    }
    if (existing.status !== 'requested') {
      throw new CrewLogisticsStorageError(
        403,
        'This berth is already assigned or confirmed by a skipper.'
      );
    }
  }

  const nextRow: StoredBerthInternal = {
    id: existing?.id ?? crypto.randomUUID(),
    voyageId,
    legNumber,
    berthId,
    crewId: requestedCrewId,
    occupantLabel: requestedCrewId ? null : requestedOccupantLabel,
    status: caller.isSkipper ? requestedStatus : 'requested',
    note,
    assignedByCrewId: caller.id,
    updatedAt: now,
  };

  if (existingIdx >= 0) {
    store.berths[existingIdx] = nextRow;
  } else {
    store.berths.push(nextRow);
  }
  return { fallback: true };
}

export async function clearVoyageBerth(
  caller: CrewProfile,
  input: { voyageId: string; legNumber: number; berthId: BerthId },
  supabase: SupabaseClient | null
): Promise<{ fallback: boolean }> {
  const voyageId = normalizeVoyageId(input.voyageId);
  const legNumber = Math.max(1, Math.min(30, Math.round(input.legNumber)));
  const berthId = input.berthId;

  if (supabase) {
    try {
      const { data: existingRow, error: fetchError } = await supabase
        .from('voyage_berth_assignments')
        .select('id, crew_id, status')
        .eq('voyage_id', voyageId)
        .eq('leg_number', legNumber)
        .eq('berth_id', berthId)
        .maybeSingle();

      if (fetchError) {
        console.error('Supabase voyage_berth_assignments clear fetch error:', fetchError);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }

      if (!existingRow) {
        return { fallback: false };
      }

      if (!caller.isSkipper) {
        if (existingRow.crew_id !== caller.id) {
          throw new CrewLogisticsStorageError(
            403,
            'Only skippers can release another crew member’s berth.'
          );
        }
        if (existingRow.status !== 'requested') {
          throw new CrewLogisticsStorageError(
            403,
            'Assigned or confirmed berths can only be cleared by a skipper.'
          );
        }
      }

      if (!caller.isSkipper) {
        // Guarded conditional delete prevents TOCTOU deletion if a skipper concurrently confirmed or reassigned this berth
        const { data: deletedRow, error: deleteError } = await supabase
          .from('voyage_berth_assignments')
          .delete()
          .eq('id', existingRow.id)
          .eq('crew_id', caller.id)
          .eq('status', 'requested')
          .select('id')
          .maybeSingle();

        if (deleteError) {
          console.error('Supabase voyage_berth_assignments delete error:', deleteError);
          throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
        }
        if (!deletedRow) {
          throw new CrewLogisticsStorageError(
            409,
            'This berth was updated or confirmed by a skipper and can no longer be released.'
          );
        }
        return { fallback: false };
      }

      const { error: deleteError } = await supabase
        .from('voyage_berth_assignments')
        .delete()
        .eq('id', existingRow.id);

      if (deleteError) {
        console.error('Supabase voyage_berth_assignments delete error:', deleteError);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }
      return { fallback: false };
    } catch (err) {
      if (err instanceof CrewLogisticsStorageError) throw err;
      console.error('Supabase voyage_berth_assignments clear threw:', err);
      throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
    }
  }

  const store = getFallbackCrewLogisticsStore();
  const idx = store.berths.findIndex(
    (b) =>
      b.voyageId === voyageId &&
      b.legNumber === legNumber &&
      b.berthId === berthId
  );
  if (idx < 0) {
    return { fallback: true };
  }

  const existing = store.berths[idx];
  if (!caller.isSkipper) {
    if (existing.crewId !== caller.id) {
      throw new CrewLogisticsStorageError(
        403,
        'Only skippers can release another crew member’s berth.'
      );
    }
    if (existing.status !== 'requested') {
      throw new CrewLogisticsStorageError(
        403,
        'Assigned or confirmed berths can only be cleared by a skipper.'
      );
    }
  }

  store.berths.splice(idx, 1);
  return { fallback: true };
}

export interface UpsertTravelInput {
  voyageId: string;
  legNumber: number;
  crewId?: string;
  arrivalIata?: string | null;
  arrivalFlight?: string | null;
  arrivalAt?: string | null;
  departureIata?: string | null;
  departureFlight?: string | null;
  departureAt?: string | null;
  transferPlan?: string | null;
  bookingRef?: string | null;
}

export async function upsertCrewTravelItinerary(
  caller: CrewProfile,
  input: UpsertTravelInput,
  supabase: SupabaseClient | null
): Promise<{ fallback: boolean }> {
  const voyageId = normalizeVoyageId(input.voyageId);
  const legNumber = Math.max(1, Math.min(30, Math.round(input.legNumber)));
  const targetCrewId = input.crewId?.trim() || caller.id;

  if (targetCrewId !== caller.id && !caller.isSkipper) {
    throw new CrewLogisticsStorageError(
      403,
      'Only skippers can update another crew member’s flight itinerary.'
    );
  }

  await verifyTargetCrewExists(targetCrewId, supabase);

  const arrivalIata = cleanOptionalIata(input.arrivalIata);
  const arrivalFlight = cleanOptionalText(input.arrivalFlight, 30);
  const arrivalAt = cleanOptionalIsoTimestamp(input.arrivalAt);
  const departureIata = cleanOptionalIata(input.departureIata);
  const departureFlight = cleanOptionalText(input.departureFlight, 30);
  const departureAt = cleanOptionalIsoTimestamp(input.departureAt);
  const transferPlan = cleanOptionalText(input.transferPlan, 240);
  const bookingRef =
    input.bookingRef !== undefined
      ? cleanOptionalText(input.bookingRef, 40)
      : undefined;

  if (arrivalAt && departureAt && Date.parse(departureAt) < Date.parse(arrivalAt)) {
    throw new CrewLogisticsStorageError(
      400,
      'Departure timestamp cannot be earlier than arrival timestamp.'
    );
  }

  const now = new Date().toISOString();

  if (supabase) {
    try {
      const { data: existing, error: fetchError } = await supabase
        .from('crew_travel_itineraries')
        .select('booking_ref')
        .eq('voyage_id', voyageId)
        .eq('leg_number', legNumber)
        .eq('crew_id', targetCrewId)
        .maybeSingle();

      if (fetchError) {
        console.error('Supabase crew_travel_itineraries fetch error:', fetchError);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }

      const payload = {
        voyage_id: voyageId,
        leg_number: legNumber,
        crew_id: targetCrewId,
        arrival_iata: arrivalIata,
        arrival_flight: arrivalFlight,
        arrival_at: arrivalAt,
        departure_iata: departureIata,
        departure_flight: departureFlight,
        departure_at: departureAt,
        transfer_plan: transferPlan,
        booking_ref:
          bookingRef !== undefined ? bookingRef : (existing?.booking_ref ?? null),
        updated_at: now,
      };

      const { error: upsertError } = await supabase
        .from('crew_travel_itineraries')
        .upsert(payload, { onConflict: 'voyage_id,leg_number,crew_id' });

      if (upsertError) {
        console.error('Supabase crew_travel_itineraries upsert error:', upsertError);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }
      return { fallback: false };
    } catch (err) {
      if (err instanceof CrewLogisticsStorageError) throw err;
      console.error('Supabase crew_travel_itineraries upsert threw:', err);
      throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
    }
  }

  const store = getFallbackCrewLogisticsStore();
  const idx = store.itineraries.findIndex(
    (t) =>
      t.voyageId === voyageId &&
      t.legNumber === legNumber &&
      t.crewId === targetCrewId
  );
  const existing = idx >= 0 ? store.itineraries[idx] : null;
  const nextRow: StoredTravelInternal = {
    id: existing?.id ?? crypto.randomUUID(),
    voyageId,
    legNumber,
    crewId: targetCrewId,
    arrivalIata,
    arrivalFlight,
    arrivalAt,
    departureIata,
    departureFlight,
    departureAt,
    transferPlan,
    bookingRef:
      bookingRef !== undefined ? bookingRef : (existing?.bookingRef ?? null),
    updatedAt: now,
  };

  if (idx >= 0) {
    store.itineraries[idx] = nextRow;
  } else {
    store.itineraries.push(nextRow);
  }
  return { fallback: true };
}

export async function deleteCrewTravelItinerary(
  caller: CrewProfile,
  input: { voyageId: string; legNumber: number; crewId?: string },
  supabase: SupabaseClient | null
): Promise<{ fallback: boolean }> {
  const voyageId = normalizeVoyageId(input.voyageId);
  const legNumber = Math.max(1, Math.min(30, Math.round(input.legNumber)));
  const targetCrewId = input.crewId?.trim() || caller.id;

  if (targetCrewId !== caller.id && !caller.isSkipper) {
    throw new CrewLogisticsStorageError(
      403,
      'Only skippers can delete another crew member’s flight itinerary.'
    );
  }

  if (supabase) {
    try {
      const { error } = await supabase
        .from('crew_travel_itineraries')
        .delete()
        .eq('voyage_id', voyageId)
        .eq('leg_number', legNumber)
        .eq('crew_id', targetCrewId);

      if (error) {
        console.error('Supabase crew_travel_itineraries delete error:', error);
        throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
      }
      return { fallback: false };
    } catch (err) {
      if (err instanceof CrewLogisticsStorageError) throw err;
      console.error('Supabase crew_travel_itineraries delete threw:', err);
      throw new CrewLogisticsStorageError(503, SUPABASE_UNAVAILABLE_MESSAGE);
    }
  }

  const store = getFallbackCrewLogisticsStore();
  const idx = store.itineraries.findIndex(
    (t) =>
      t.voyageId === voyageId &&
      t.legNumber === legNumber &&
      t.crewId === targetCrewId
  );
  if (idx >= 0) {
    store.itineraries.splice(idx, 1);
  }
  return { fallback: true };
}
