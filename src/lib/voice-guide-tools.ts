import { CANONICAL_PORTS } from '@/data/ports';
import { SECURE_MARINA_HUBS } from '@/data/airports-and-marinas';
import { BUFFETT_VOYAGE_TRACKS } from '@/data/cockpit-companion';
import { calculateProvisioningPlan } from '@/lib/provisioning-math';
import { CANONICAL_PORT_SLUGS, type CanonicalPortSlug } from '@/types/ports';
import {
  describeCurrentPage,
  isAllowedGuidePath,
} from '@/lib/voice-guide-prompt';

export interface VoiceToolContext {
  currentPath: string;
  navigate: (path: string) => void;
  soundConch: () => boolean;
  playRadioTrack: (trackId: string) => void;
  stopRadio: () => void;
  fetchImpl?: typeof fetch;
}

export interface VoiceToolExecutionResult {
  ok: boolean;
  summary: string;
  data?: Record<string, unknown>;
  error?: string;
}

const PORT_SLUG_SET = new Set<string>(CANONICAL_PORT_SLUGS);

const LEGACY_EMOJI_DINGBAT_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D\u20E3]/gu;

function sanitizeLegacySummary(raw: string, maxLen = 180): string {
  if (typeof raw !== 'string') return '';
  const bounded = raw.length > 4096 ? raw.slice(0, 4096) : raw;
  const cleaned = bounded
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(?:https?|ftp):\/\/\S+/gi, '')
    .replace(/\b(?:javascript|data|vbscript):\S*/gi, '')
    .replace(/www\.\S+/gi, '')
    .replace(/(^|\n)\s*[-*•]+\s+/g, '$1')
    .replace(/[*_`~#>]+/g, '')
    .replace(LEGACY_EMOJI_DINGBAT_REGEX, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export function resolvePortSlug(raw: unknown): CanonicalPortSlug | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;
  if (PORT_SLUG_SET.has(cleaned)) {
    return cleaned as CanonicalPortSlug;
  }

  // Fuzzy match against shortName, name, or slug tokens (e.g., "Amalfi", "Cabo", "Azores")
  const matched = CANONICAL_PORTS.find(
    (p) =>
      p.slug === cleaned ||
      p.shortName.toLowerCase() === cleaned ||
      p.name.toLowerCase().includes(cleaned) ||
      p.slug.includes(cleaned.replace(/\s+/g, '-'))
  );
  return matched ? matched.slug : null;
}

export function resolveBuffettTrack(query: unknown) {
  if (typeof query !== 'string' || !query.trim()) {
    return BUFFETT_VOYAGE_TRACKS[0];
  }
  const needle = query.trim().toLowerCase();
  const matched = BUFFETT_VOYAGE_TRACKS.find(
    (t) =>
      t.id.toLowerCase() === needle ||
      t.title.toLowerCase().includes(needle) ||
      t.voyageLeg.toLowerCase().includes(needle)
  );
  return matched ?? BUFFETT_VOYAGE_TRACKS[0];
}

export async function executeVoiceGuideTool(
  name: string,
  args: Record<string, unknown>,
  ctx: VoiceToolContext
): Promise<VoiceToolExecutionResult> {
  const result = await runVoiceGuideTool(name, args, ctx);
  return {
    ...result,
    summary:
      sanitizeLegacySummary(result.summary, 180) ||
      (result.ok ? 'Action completed' : 'Action failed'),
  };
}

async function runVoiceGuideTool(
  name: string,
  args: Record<string, unknown>,
  ctx: VoiceToolContext
): Promise<VoiceToolExecutionResult> {
  const fetcher = ctx.fetchImpl ?? fetch;

  switch (name) {
    case 'navigate_to_page': {
      const targetPath = typeof args.path === 'string' ? args.path.trim() : '';
      if (!isAllowedGuidePath(targetPath)) {
        return {
          ok: false,
          summary: 'Blocked invalid route',
          error: 'Unsupported route path. Use a canonical S/V Sur La Mer route or /ports/<slug>.',
        };
      }
      ctx.navigate(targetPath);
      const cleanPathname = targetPath.split(/[?#]/)[0] || '/';
      return {
        ok: true,
        summary: `Opened ${cleanPathname}`,
        data: { navigatedTo: targetPath, pageContext: describeCurrentPage(targetPath) },
      };
    }

    case 'open_join_rsvp': {
      const slug = resolvePortSlug(args.port_slug);
      const targetPath = slug ? `/join?port=${slug}` : '/join';
      ctx.navigate(targetPath);
      return {
        ok: true,
        summary: slug ? `Opened RSVP for ${slug}` : 'Opened Join & Roster page',
        data: { navigatedTo: targetPath, preselectedPort: slug ?? null },
      };
    }

    case 'get_current_page_context': {
      const cleanCurrentPath =
        (typeof ctx.currentPath === 'string' ? ctx.currentPath : '/').split(/[?#]/)[0] || '/';
      return {
        ok: true,
        summary: `Checked current page (${cleanCurrentPath})`,
        data: {
          currentPath: ctx.currentPath,
          description: describeCurrentPage(ctx.currentPath),
        },
      };
    }

    case 'get_port_details': {
      const slug = resolvePortSlug(args.port_slug);
      if (!slug) {
        return {
          ok: false,
          summary: 'Port not recognized',
          error: `Unknown port. Valid slugs: ${CANONICAL_PORT_SLUGS.join(', ')}`,
        };
      }
      const port = CANONICAL_PORTS.find((p) => p.slug === slug);
      if (!port) {
        return { ok: false, summary: 'Port not found', error: 'Port not found.' };
      }
      const marinas = SECURE_MARINA_HUBS.filter((m) =>
        m.relatedPortSlugs.includes(slug)
      ).slice(0, 2);

      return {
        ok: true,
        summary: `Loaded dossier for ${port.shortName}`,
        data: {
          slug: port.slug,
          milestone: port.orderNumber,
          name: port.name,
          region: port.region,
          arrivalWindow: port.arrivalWindow,
          legNM: port.legNM,
          cumNM: port.cumNM,
          passageDays: port.passageDays,
          recommendedStay: port.recommendedStay,
          prevailingWind: port.prevailingWind,
          seaState: port.seaState,
          waterAirTemp: port.waterAirTemp,
          hurricaneRiskPct: port.hurricaneRiskPct,
          tagline: port.tagline,
          whyRegretMissing: port.whyRegretMissing,
          signatureDrink: port.signatureDrink,
          anchorages: port.anchorages.slice(0, 4).map((a) => ({
            name: a.name,
            vibeBadge: a.vibeBadge,
            depthFt: a.depthFt,
            shelterQuality: a.shelterQuality,
            experienceSummary: a.experienceSummary,
            localFoodDrink: a.localFoodDrink,
          })),
          marinasAndAirports: marinas.map((m) => ({
            marinaName: m.name,
            nearestAirportCode: m.nearestAirportCode,
            airportTransfer: m.airportTransfer,
            nonstopFromCa: m.nonstopFromCa,
            attachedStay: m.attachedStay.propertyName,
          })),
        },
      };
    }

    case 'get_live_marine_weather': {
      const slug = resolvePortSlug(args.port_slug);
      if (!slug) {
        return {
          ok: false,
          summary: 'Weather lookup failed (unknown port)',
          error: `Unknown port. Valid slugs: ${CANONICAL_PORT_SLUGS.join(', ')}`,
        };
      }
      const port = CANONICAL_PORTS.find((p) => p.slug === slug);
      try {
        const res = await fetcher(`/api/marine-weather?slug=${encodeURIComponent(slug)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          return {
            ok: false,
            summary: `Weather unavailable for ${port?.shortName ?? slug}`,
            error: `Marine weather API returned HTTP ${res.status}`,
          };
        }
        const weather = (await res.json()) as Record<string, unknown>;
        return {
          ok: true,
          summary: `Checked live weather for ${port?.shortName ?? slug}`,
          data: {
            port: port?.name ?? slug,
            ...weather,
          },
        };
      } catch {
        return {
          ok: false,
          summary: `Weather lookup error for ${port?.shortName ?? slug}`,
          error: 'Network error fetching live marine weather.',
        };
      }
    }

    case 'get_voyage_roster': {
      const filterSlug = resolvePortSlug(args.port_slug);
      try {
        const res = await fetcher('/api/roster', { cache: 'no-store' });
        if (!res.ok) {
          return {
            ok: false,
            summary: 'Could not load live roster',
            error: `Roster API returned HTTP ${res.status}`,
          };
        }
        const payload = (await res.json()) as {
          entries?: Array<{
            displayName?: string;
            participationType?: string;
            preferredPorts?: string[];
            sailingExperience?: string;
            partySize?: number;
          }>;
        };
        const entries = Array.isArray(payload.entries) ? payload.entries : [];
        const filtered = filterSlug
          ? entries.filter(
              (e) =>
                Array.isArray(e.preferredPorts) && e.preferredPorts.includes(filterSlug)
            )
          : entries;

        return {
          ok: true,
          summary: filterSlug
            ? `Checked roster for ${filterSlug} (${filtered.length} matched)`
            : `Checked live voyage roster (${entries.length} sign-ups)`,
          data: {
            totalRosterCount: entries.length,
            filteredPort: filterSlug ?? null,
            matchedCount: filtered.length,
            members: filtered.slice(0, 12).map((e) => ({
              name: e.displayName,
              type: e.participationType,
              ports: e.preferredPorts,
              experience: e.sailingExperience,
              partySize: e.partySize ?? 1,
            })),
          },
        };
      } catch {
        return {
          ok: false,
          summary: 'Roster lookup failed',
          error: 'Network error fetching live roster.',
        };
      }
    }

    case 'calculate_provisioning': {
      const rawCrew = Number(args.crew_count);
      const rawDays = Number(args.passage_days);
      const crewCount = Number.isFinite(rawCrew) ? Math.max(1, Math.min(8, Math.round(rawCrew))) : 4;
      const passageDays = Number.isFinite(rawDays) ? Math.max(1, Math.min(60, Math.round(rawDays))) : 10;
      const motoringPct = Number.isFinite(Number(args.motoring_percent))
        ? Math.max(0, Math.min(100, Number(args.motoring_percent)))
        : 15;
      const watermakerHrs = Number.isFinite(Number(args.watermaker_hours_per_day))
        ? Math.max(0, Math.min(12, Number(args.watermaker_hours_per_day)))
        : 2;

      const plan = calculateProvisioningPlan({
        crewCount,
        passageDays,
        safetyMarginDays: 7,
        dailyWaterPerPersonLiters: 20,
        watermakerHoursPerDay: watermakerHrs,
        motoringPercentage: motoringPct,
        dailyCaloriesPerPerson: 3200,
      });

      return {
        ok: true,
        summary: `Calculated provisioning (${crewCount} crew · ${passageDays}d)`,
        data: {
          crewCount,
          passageDays,
          totalDaysWithReserve: plan.totalDaysWithReserve,
          water: plan.water,
          fuel: plan.fuel,
          nutrition: plan.nutrition,
          watchSchedule: {
            rotationName: plan.watchSchedule.rotationName,
            description: plan.watchSchedule.description,
          },
        },
      };
    }

    case 'control_cockpit_audio': {
      const action = typeof args.action === 'string' ? args.action.trim().toLowerCase() : '';
      if (action === 'sound_conch') {
        const fired = ctx.soundConch();
        return {
          ok: fired,
          summary: fired ? 'Sounded the sunset conch' : 'Conch audio unavailable',
          data: { action: 'sound_conch', played: fired },
        };
      }
      if (action === 'play_radio') {
        const track = resolveBuffettTrack(args.track_query);
        ctx.playRadioTrack(track.id);
        return {
          ok: true,
          summary: `Queued "${track.title}" on Buffett Radio`,
          data: {
            action: 'play_radio',
            trackId: track.id,
            title: track.title,
            voyageLeg: track.voyageLeg,
          },
        };
      }
      if (action === 'stop_radio') {
        ctx.stopRadio();
        return {
          ok: true,
          summary: 'Stopped Buffett Radio',
          data: { action: 'stop_radio' },
        };
      }
      return {
        ok: false,
        summary: 'Unknown cockpit audio action',
        error: 'Action must be sound_conch, play_radio, or stop_radio.',
      };
    }

    default:
      return {
        ok: false,
        summary: 'Unknown voice tool requested',
        error: 'Requested tool is not registered.',
      };
  }
}
