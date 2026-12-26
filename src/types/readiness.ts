export type WatchSystemId =
  | 'three-on-six-off'
  | 'swedish-watch'
  | 'two-person-watch'
  | 'four-on-eight-off';

export type CountdownBucket = 'T-14d' | 'T-48h' | 'T-12h' | 'T-0h';

export type ReadinessChecklistCategory =
  | 'customs'
  | 'safety'
  | 'systems'
  | 'corridor'
  | 'comms'
  | 'custom';

export interface WatchBillConfig {
  /** 1-indexed leg within active scenario (0 = whole-voyage default) */
  legNumber: number;
  system: WatchSystemId;
  /** 2..8 names (seeded from leg registrations + skippers) */
  watchstanders: string[];
  /** Splits 16:00-20:00 into 16:00-18:00 / 18:00-20:00 for 4-on/8-off */
  doggedWatches: boolean;
  /** Removes first skipper from fixed helm rotation when >= 4 crew */
  skipperFloat: boolean;
  /** Clamped integer [-12, 14] */
  timezoneOffsetHours: number;
  /** Include status='maybe' leg sign-ups when seeding crew roster */
  includeMaybeCrew: boolean;
  /** Optional voyage-level pointer (stored on leg_number = 0) tracking the active offshore watch leg */
  selectedWatchLegNumber?: number;
}

export interface WatchSlot {
  slotIndex: number;
  /** 0..24 */
  startHourUtc: number;
  /** 0..24 */
  endHourUtc: number;
  /** e.g. '00:00–03:00 UTC' */
  utcWindowLabel: string;
  /** e.g. '19:00–22:00 LT' */
  localWindowLabel: string;
  onWatch: string[];
  standbyBuddy: string;
  isNightWatch: boolean;
  isDogWatch: boolean;
}

export interface WatchBillDay {
  dayNumber: number;
  dayLabel: string;
  slots: WatchSlot[];
  hoursByWatchstander: Record<string, number>;
}

export interface WatchBillSchedule {
  config: WatchBillConfig;
  systemLabel: string;
  systemSummary: string;
  activeWatchstanders: string[];
  floatingSkipper: string | null;
  days: WatchBillDay[];
  rotatesDaily: boolean;
  advisories: string[];
  timezoneLabel: string;
  totalHoursPerDay: number;
}

export interface ReadinessChecklistItem {
  /** Deterministic stable ID: 'clr:<id>', 'sys:<id>', 'pb:<id>:<idx>', 'core:<slug>', 'custom:<id>' */
  id: string;
  bucket: CountdownBucket;
  category: ReadinessChecklistCategory;
  title: string;
  detail: string;
  /** e.g. 'Fiji FRCS 48h', 'Systems Checklist', 'Greenland Playbook' */
  sourceLabel: string;
  required: boolean;
}

export interface ChecklistItemStatus {
  checked: boolean;
  checkedByHandle?: string | null;
  checkedAt?: string | null;
  note?: string | null;
}

export interface CustomReadinessItem {
  id: string;
  bucket: CountdownBucket;
  title: string;
  detail: string;
  createdByHandle?: string | null;
  createdAt?: string | null;
}

export type ReadinessMutationAction =
  | {
      action: 'toggle_item';
      voyageId: string;
      itemId: string;
      checked: boolean;
      note?: string | null;
    }
  | {
      action: 'add_custom_item';
      voyageId: string;
      item: {
        bucket: CountdownBucket;
        title: string;
        detail?: string;
      };
    }
  | {
      action: 'delete_custom_item';
      voyageId: string;
      itemId: string;
    }
  | {
      action: 'update_watch_config';
      voyageId: string;
      legNumber: number;
      watchConfig: WatchBillConfig;
    };

export interface VoyageReadinessRecord {
  id: string;
  voyageId: string;
  legNumber: number;
  watchConfig: Partial<WatchBillConfig>;
  checklistItems: Record<string, ChecklistItemStatus>;
  customItems: CustomReadinessItem[];
  updatedByCrewId: string | null;
  updatedAt: string;
}

export interface ReadinessProgressSummary {
  total: number;
  completed: number;
  requiredTotal: number;
  requiredCompleted: number;
  completionPct: number;
  byBucket: Record<
    CountdownBucket,
    {
      total: number;
      completed: number;
      pct: number;
    }
  >;
}

export interface VoyageReadinessApiResponse {
  success: boolean;
  message?: string;
  source?: 'supabase' | 'fallback';
  voyageRow?: VoyageReadinessRecord;
  legRow?: VoyageReadinessRecord | null;
  legWatchConfigs?: Record<string, Partial<WatchBillConfig>>;
}
