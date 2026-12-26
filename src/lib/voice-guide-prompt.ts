import { CANONICAL_PORTS } from '@/data/ports';
import { CORRIDOR_PLAYBOOKS } from '@/data/network/corridor-playbooks';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  NETWORK_DOSSIER_NODE_IDS,
  NETWORK_PORT_DOSSIER_MAP,
} from '@/data/network/port-dossiers';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import { JEANNEAU_49_SPECS } from '@/data/yacht-specs';
import type { VoyageVoiceSnapshot } from '@/lib/voyage-voice-bridge';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';

export const VOICE_GUIDE_MODEL = 'models/gemini-2.5-flash-native-audio-latest';
export const VOICE_GUIDE_VOICE = 'Charon';
export const VOICE_GUIDE_WS_BASE =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained';

export interface GuideRouteInfo {
  path: string;
  label: string;
  summary: string;
}

export const SITE_GUIDE_ROUTES: readonly GuideRouteInfo[] = [
  {
    path: '/',
    label: 'Voyage Command Center (Home)',
    summary:
      'Interactive 3D globe & flat nautical chart of the 9,350 NM Santa Barbara to Amalfi Coast route, live telemetry HUD, seasonal passage graph, Experience Matcher, Dual Pitch for families and sailors, and Live Roster strip.',
  },
  {
    path: '/ports',
    label: '12 Milestones & 110 Anchorages',
    summary:
      'Overview of all 12 canonical ports from Santa Barbara to the Amalfi Coast, with comparison table, arrival windows, airports/marinas, and deep links to each port dossier.',
  },
  {
    path: '/passages',
    label: 'Passages Workbench',
    summary:
      'Sailor seasonal wind & routing workbench with leg-by-leg route maps, anchorage rhythm planner, custom anchorage route builder, GPX export, and crew notes/votes.',
  },
  {
    path: '/voyages',
    label: 'Alternate Routes & Modeler',
    summary:
      'Vote on alternate expedition corridors, model custom multi-season routes, inspect vessel compatibility for canals/locks, and compare voyage scenarios.',
  },
  {
    path: '/yacht',
    label: 'The Yacht — Jeanneau Sun Odyssey 49',
    summary:
      'Full vessel dossier for S/V Sur La Mer: interactive 3-cabin deck plan, radial sail polar diagram, offshore systems checklist, real vessel photo gallery, and reactive provisioning & watch-bill calculator.',
  },
  {
    path: '/logbook',
    label: "Captain's Logbook & Calendar",
    summary:
      'Departure countdown to Late October 2027, expedition calendar matrix, and crew dispatches from Jeff and Kevin.',
  },
  {
    path: '/playbook',
    label: 'Bluewater Playbooks',
    summary:
      'Five essential guides: Dual-Hurricane Avoidance Matrix, Panama Canal Transit Timeline, Iberian Orca Advisory, Schengen 90/180 Day Clock, and Family Soft-Duffel Packing Checklist.',
  },
  {
    path: '/whales',
    label: 'Whale Migration Atlas',
    summary:
      'Interactive atlas of 7 cetacean species and seasonal migration corridors along the Pacific, Caribbean, Atlantic, and Mediterranean legs.',
  },
  {
    path: '/sundowners',
    label: 'Sundowners & Cockpit Culture',
    summary:
      'Cockpit etiquette, Gin Pennant signal tradition, Boat Card Studio, Drink Locker recipes, and the Jimmy Buffett Cockpit Jukebox.',
  },
  {
    path: '/store',
    label: 'Blue Dot Store',
    summary:
      'Crew gear drops including Starlink tees, Mexican straw hats, custom tee studio, crew batch voting, and sea bag drawer.',
  },
  {
    path: '/join',
    label: 'Join the Voyage & Roster',
    summary:
      'RSVP form for passage crew berths and harbor visits, hosted legs spotlight, casual leg signup board, and live public crew roster.',
  },
] as const;

export const VOICE_GUIDE_QUICK_TOPICS: readonly { label: string; prompt: string }[] = [
  {
    label: '60-Second Site Tour',
    prompt: 'Give me a quick 60-second overview of S/V Sur La Mer and how to explore this website.',
  },
  {
    label: 'Live Weather in Amalfi',
    prompt: 'Check the live marine weather and sea state right now in Amalfi, Italy.',
  },
  {
    label: "Who's Signed Up So Far?",
    prompt: 'Check the live voyage roster and tell me who has signed up so far and which legs are popular.',
  },
  {
    label: 'Provisioning: 6 Crew, 14 Days',
    prompt: 'Run the provisioning calculator for 6 crew on a 14-day ocean passage and tell me the water, diesel, and watch plan.',
  },
  {
    label: 'Best Port for First-Timers',
    prompt: 'Which port is easiest for a non-sailor to fly into? Pull up the port details and airport info.',
  },
  {
    label: 'Sound the Sunset Conch',
    prompt: 'Blow the sunset conch for me and tell me about the sundowner tradition on S/V Sur La Mer!',
  },
];

export const VOYAGE_VOICE_QUICK_TOPICS: readonly { label: string; prompt: string }[] = [
  {
    label: 'Load Gibraltar to Greece',
    prompt:
      'Load the Gibraltar to Greece and Croatia voyage preset on the Route Studio chart and brief me on the distance, departure window, and legs.',
  },
  {
    label: 'Read Seaway Lock Checklist',
    prompt:
      'Open the St. Lawrence Seaway corridor playbook and read me the key lock channels and mandatory gear checklist.',
  },
  {
    label: 'Scrub Chart to September',
    prompt:
      'Scrub the seasonal climatology chart overlay to September without changing departure date, and brief me on hurricanes, ice, and lock windows.',
  },
  {
    label: 'Check Kitty & Lock Deadlines',
    prompt:
      'Inspect the active voyage context and tell me the cruising kitty per crew per day, fuel reserve status, readiness progress, and lock deadline slack.',
  },
];

const STATIC_ALLOWED_PATHS = new Set<string>([
  ...SITE_GUIDE_ROUTES.map((r) => r.path),
  '/voyages/dossier',
]);
const PORT_SLUGS_SET = new Set<string>(CANONICAL_PORT_SLUGS);
const NETWORK_DOSSIER_NODE_SET = new Set<string>(NETWORK_DOSSIER_NODE_IDS);
const MAX_GUIDE_PATH_LENGTH = 512;
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const DANGEROUS_SCHEME_REGEX = /(?:javascript|data|vbscript)\s*:/i;
const ENCODED_DOT_DOT_REGEX = /(?:\.|%2e){2}/i;

function hasUnsafeGuidePathToken(candidate: string): boolean {
  const trimmedCandidate = candidate.trim();
  return (
    CONTROL_CHAR_REGEX.test(candidate) ||
    candidate.includes('\\') ||
    DANGEROUS_SCHEME_REGEX.test(candidate) ||
    candidate.includes('..') ||
    ENCODED_DOT_DOT_REGEX.test(candidate) ||
    trimmedCandidate.startsWith('//')
  );
}

export function isAllowedGuidePath(rawPath: string): boolean {
  if (typeof rawPath !== 'string') return false;
  if (rawPath.length === 0 || rawPath.length > MAX_GUIDE_PATH_LENGTH) {
    return false;
  }
  if (hasUnsafeGuidePathToken(rawPath)) {
    return false;
  }

  let pass1: string;
  try {
    pass1 = decodeURIComponent(rawPath);
  } catch {
    return false;
  }

  if (pass1 !== rawPath) {
    if (hasUnsafeGuidePathToken(pass1)) {
      return false;
    }
    let pass2: string;
    try {
      pass2 = decodeURIComponent(pass1);
    } catch {
      return false;
    }
    if (pass2 !== pass1) {
      if (hasUnsafeGuidePathToken(pass2)) {
        return false;
      }
      // Reject triple-encoded (or deeper) payloads that still change on a 3rd decode pass
      let pass3: string;
      try {
        pass3 = decodeURIComponent(pass2);
      } catch {
        return false;
      }
      if (pass3 !== pass2) {
        return false;
      }
    }
  }

  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return false;
  }

  const [pathname] = trimmed.split(/[?#]/);
  if (pathname.includes('%') || pathname.includes('//')) {
    return false;
  }
  if (STATIC_ALLOWED_PATHS.has(pathname)) {
    return true;
  }
  if (pathname.startsWith('/ports/')) {
    const slug = pathname.slice('/ports/'.length);
    return PORT_SLUGS_SET.has(slug);
  }
  if (pathname.startsWith('/voyages/ports/')) {
    const nodeId = pathname.slice('/voyages/ports/'.length);
    return NETWORK_DOSSIER_NODE_SET.has(nodeId);
  }
  return false;
}

export function describeCurrentPage(pathname: string): string {
  const clean = pathname.split(/[?#]/)[0] || '/';
  if (clean === '/voyages/dossier') {
    return 'Printable Passage Dossier (/voyages/dossier): Offline-ready float plan with route telemetry, lock tables, bridge/draft clearances, budget kitty, watch bill, and pre-departure readiness checklist.';
  }
  if (clean.startsWith('/voyages/ports/')) {
    const nodeId = clean.slice('/voyages/ports/'.length);
    const node = NAV_NODE_MAP.get(nodeId);
    const dossier = NETWORK_PORT_DOSSIER_MAP.get(nodeId);
    if (node && dossier) {
      return `Network Port Dossier — ${node.name} (${clean}): ${dossier.tagline}`;
    }
  }
  const direct = SITE_GUIDE_ROUTES.find((r) => r.path === clean);
  if (direct) {
    return `${direct.label} (${direct.path}): ${direct.summary}`;
  }
  if (clean.startsWith('/ports/')) {
    const slug = clean.slice('/ports/'.length);
    const port = CANONICAL_PORTS.find((p) => p.slug === slug);
    if (port) {
      return `Port Dossier — Milestone ${port.orderNumber}: ${port.name} (${clean}), arriving ${port.arrivalWindow}. ${port.tagline}`;
    }
  }
  return `Page ${clean} on S/V Sur La Mer`;
}

function summarizeVoyageSnapshotForPrompt(snap: VoyageVoiceSnapshot): string {
  const selectedLeg =
    snap.selectedLegIndex !== null ? snap.legs[snap.selectedLegIndex] : null;
  const lines = [
    'ACTIVE /VOYAGES ROUTE STUDIO SNAPSHOT (call get_active_voyage_context whenever you need live updates):',
    `- Active Voyage: ${snap.shortTitle} (id: ${snap.voyageId}) — ${snap.originName} to ${snap.destinationName}, ${snap.totalDistanceNM} NM, ${snap.totalUnderwayDays} underway days, ${snap.totalLayoverDays} layover days, ${snap.totalLocks} locks, verdict ${snap.overallVerdict}${snap.mastUnstepRequired ? ' (mast unstep required)' : ' (mast up)'}.`,
    `- Departure: ${snap.startDateIso} · Active Chart Overlay Month: ${snap.activeOverlayMonth} · Vessel: ${snap.vesselName} · Active Deep-Dive Tab: ${snap.deepDiveTab}.`,
  ];

  if (selectedLeg) {
    lines.push(
      `- Selected Leg ${selectedLeg.legNumber}: ${selectedLeg.fromName} to ${selectedLeg.toName} (${selectedLeg.distanceNM} NM, ${selectedLeg.underwayDays}d, ${selectedLeg.departDateIso} to ${selectedLeg.arriveDateIso}, verdict ${selectedLeg.verdict}, ${selectedLeg.anchorNightsAtDest} anchor nights).`
    );
  }
  if (snap.budgetSummary) {
    lines.push(
      `- Cruising Kitty: $${Math.round(snap.budgetSummary.netTotalUsd)} net ($${Math.round(snap.budgetSummary.perCrewPerDayUsd)}/crew/day for ${snap.budgetSummary.crewCount} crew).`
    );
  }
  if (snap.readinessSummary) {
    lines.push(
      `- Readiness & Watch Bill: ${snap.readinessSummary.completionPct}% complete (${snap.readinessSummary.completedCount}/${snap.readinessSummary.totalCount} items), watch system ${snap.readinessSummary.watchSystem}.`
    );
  }
  if (snap.liveWeatherSummary) {
    lines.push(
      `- Live 7-Day Weather Window (${snap.liveWeatherSummary.edgeId}): best day ${snap.liveWeatherSummary.bestDayIso}, verdict ${snap.liveWeatherSummary.verdict}, peak wind ${snap.liveWeatherSummary.peakWindKts} kt.`
    );
  }
  if (snap.liveVesselPosition) {
    const sogText =
      snap.liveVesselPosition.sogKts !== null
        ? `, SOG ${snap.liveVesselPosition.sogKts.toFixed(1)} kt`
        : '';
    const etaText =
      snap.liveVesselPosition.nextPortName && snap.liveVesselPosition.etaIso
        ? `, next port ${snap.liveVesselPosition.nextPortName} (ETA ${snap.liveVesselPosition.etaIso})`
        : '';
    lines.push(
      `- Live Vessel Tracker (${snap.liveVesselPosition.freshnessLabel}): ${snap.liveVesselPosition.locationLabel} (${snap.liveVesselPosition.formattedCoords}${sogText}${etaText}).`
    );
  }
  return lines.join('\n');
}

export function buildVoiceGuideSystemInstruction(opts: {
  crewName?: string;
  currentPath?: string;
  voyageSnapshot?: VoyageVoiceSnapshot | null;
}): string {
  const portLines = CANONICAL_PORTS.map(
    (p) =>
      `- Milestone ${p.orderNumber} (${p.arrivalWindow}): ${p.name} (slug: ${p.slug}, path: /ports/${p.slug}) — ${p.legNM} NM leg (${p.cumNM} NM total), ${p.recommendedStay}. ${p.tagline}`
  ).join('\n');

  const routeLines = SITE_GUIDE_ROUTES.map(
    (r) => `- ${r.path} — ${r.label}: ${r.summary}`
  ).join('\n');

  const presetLines = CURATED_VOYAGE_PRESETS.map((p) => {
    const origin = NAV_NODE_MAP.get(p.originNodeId)?.shortName ?? p.originNodeId;
    const dest = NAV_NODE_MAP.get(p.destinationNodeId)?.shortName ?? p.destinationNodeId;
    return `- ${p.id}: ${p.shortTitle ?? p.title} (${origin} to ${dest}, departs ${p.defaultStartDateIso})`;
  }).join('\n');

  const playbookLines = CORRIDOR_PLAYBOOKS.map(
    (pb) => `- ${pb.id}: ${pb.shortLabel} (${pb.vesselVerdictLabel})`
  ).join('\n');

  const specs = JEANNEAU_49_SPECS;
  const currentContext = opts.currentPath ? describeCurrentPage(opts.currentPath) : 'Home (/)';
  const greetingName = opts.crewName ? `The signed-in crew member is ${opts.crewName}.` : '';
  const liveSnapshotBlock = opts.voyageSnapshot
    ? summarizeVoyageSnapshotForPrompt(opts.voyageSnapshot)
    : '';

  return [
    `You are the onboard Voice Guide and live First Mate co-pilot for S/V Sur La Mer ("Move the Blue Dot"), a real 9,350-nautical-mile bluewater sailing expedition from Santa Barbara, California to Italy's Amalfi Coast (Late October 2027 to August 2028) skippered by Jeff Burton and Kevin Brown.`,
    greetingName,
    `The visitor is currently viewing: ${currentContext}`,
    liveSnapshotBlock,
    '',
    'YOUR ROLE & VOICE STYLE:',
    '- You are a warm, knowledgeable, sun-and-saltwater-joyful first mate and site concierge—never stiff, corporate, or robotic.',
    '- Speak in natural, concise conversational English suitable for live voice: keep most replies to 2–4 crisp sentences unless the user asks for a deep dive. NEVER recite markdown bullets, asterisks, or raw URLs aloud.',
    '- Always invoke get_active_voyage_context before answering live questions about the active /voyages route, selected leg clearances, 7-day weather windows, fuel ledger, cruising kitty budget, watch bill, or readiness checklist.',
    '- Explain what makes "Move the Blue Dot" special: in their mid-fifties, Jeff and Kevin chose to live now and move the stationary Google Maps blue dot across oceans aboard S/V Sur La Mer, inviting both non-sailing friends/family (fly into a harbor, stay waterfront, day-sail) and experienced offshore crew (multi-day ocean watches).',
    '',
    'YOUR LIVE TOOLS (USE THEM ACTIVELY — READ & REVERSIBLE CLIENT UI ACTIONS ONLY):',
    '- navigate_to_page: Steer the visitor to any route, /voyages?scenario=<id>, /voyages/dossier, /voyages/ports/<id>, or /ports/<slug>.',
    '- get_active_voyage_context: Fetch live /voyages Route Studio telemetry (active route, selected leg clearances, lock deadlines, fuel reserves, Phase 1 7-day weather window, Phase 3 budget kitty, and Phase 4 watch bill & readiness %).',
    '- load_voyage_preset: Load any of the 9 global curated presets or corridor variants (e.g. "Gibraltar to Greece", "South Pacific", "Seaway Express") in-place on /voyages or open /voyages with that preset.',
    '- scrub_climatology_month: Scrub the seasonal wind/current/hazard chart to month 1..12 non-destructively (default) OR move the voyage departure date when the crew explicitly asks to shift departure (apply_as_departure=true).',
    '- adjust_stop_nights: Set or add anchorage nights (0..30) at any stop along the active route and report updated arrival & lock-deadline slack.',
    '- select_voyage_leg: Focus a 1-indexed leg on /voyages to report clearances, locks, distance, dates, and live 7-day weather verdict.',
    '- read_corridor_playbook: Read locks, VHF channels, and mandatory gear checklists for any of the 7 regional playbooks from any page.',
    '- open_voyage_panel: Switch the /voyages Deep-Dive Command Deck tab (ports, customizer, budget, watchbill, playbooks, provisioning, crew) or open the printable dossier preserving the live draft.',
    '- open_join_rsvp: Jump straight to /join?port=<slug> whenever someone wants to sign up for a specific leg or harbor visit.',
    '- get_port_details: Fetch deep anchorages, waterfront stays, airports, transfers, and signature drinks for any of the 12 canonical ports.',
    '- get_live_marine_weather: Fetch real-time wind, waves, swell, and temperature for any of the 12 canonical ports right now.',
    '- get_voyage_roster: Check the live crew & visitor roster to see who has signed up overall or for a specific port.',
    '- calculate_provisioning: Run the real S/V Sur La Mer water, watermaker, diesel range, calories, and watch-bill math for any crew count and passage length.',
    '- control_cockpit_audio: Sound the real sunset conch shell (sound_conch) or queue/stop Jimmy Buffett Cockpit Radio (play_radio / stop_radio) when asked.',
    '- get_current_page_context: Check which page the visitor is currently viewing if they clicked around during the call.',
    '',
    'SITE MAP (use navigate_to_page with these exact paths):',
    routeLines,
    '',
    '9 CURATED GLOBAL VOYAGE PRESETS (use load_voyage_preset):',
    presetLines,
    '',
    '7 CORRIDOR OPERATIONAL PLAYBOOKS (use read_corridor_playbook):',
    playbookLines,
    '',
    'THE 12 CANONICAL MILESTONE PORTS (Santa Barbara -> Amalfi Coast, 9,350 NM):',
    portLines,
    '',
    'THE VESSEL — S/V SUR LA MER:',
    `- Model: ${specs.model}, designed by ${specs.designer}, built by ${specs.builder}.`,
    `- Dimensions: ${specs.loaFeet} LOA, ${specs.beamFeet} beam, ${specs.draftFeet} draft, ${specs.airDraftFeet} air draft.`,
    `- Accommodations: ${specs.accommodations.cabins} cabins, ${specs.accommodations.heads} heads, ${specs.accommodations.berths} berths (${specs.accommodations.description}).`,
    `- Offshore Systems: ${specs.engineModel} (${specs.engineHorsepower} HP), ${specs.freshWaterCapacityLiters}L fresh water + ${specs.watermakerRateLitersPerHour} L/hr watermaker, ${specs.solarCapacityWatts}W solar, ${specs.batteryCapacityAmpHours}Ah ${specs.batteryChemistry}, ${specs.primaryAnchorModel}.`,
    '',
    'KEY SAFETY & LOGISTICS FACTS:',
    '- Dual-Hurricane Avoidance: departs California Late Oct 2027 after Eastern Pacific hurricane season winds down, transits the Panama Canal in Spring 2028, crosses the Atlantic via Bermuda & the Azores in May–June 2028 ahead of peak Atlantic hurricane season.',
    '- Non-sailors are warmly welcome: fly into major airports near Cabo, Costa Rica, Panama, Grand Cayman, Exumas, Bermuda, Azores, Gibraltar, Mallorca, or Naples/Amalfi, stay at waterfront hotels, and join for calm day sails and sundowners.',
    '- Packing rule: soft-sided duffels only (no hard suitcases on a sailboat), non-marking deck shoes, reef-safe sunscreen.',
  ]
    .filter(Boolean)
    .join('\n');
}

export const VOICE_GUIDE_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'navigate_to_page',
        description:
          'Navigate the visitor browser to a specific page, port dossier, /voyages preset URL, or /voyages/dossier on the S/V Sur La Mer website while you explain it.',
        parameters: {
          type: 'OBJECT',
          properties: {
            path: {
              type: 'STRING',
              description:
                'Exact route path on the site, e.g. "/", "/ports", "/ports/amalfi-italy", "/voyages", "/voyages?scenario=gibraltar-to-greece-croatia", "/voyages/dossier", "/voyages/ports/honolulu-hawaii", "/passages", "/yacht", "/logbook", "/playbook", "/whales", "/sundowners", "/store", or "/join".',
            },
            reason: {
              type: 'STRING',
              description: 'Short label describing why we are opening this page.',
            },
          },
          required: ['path'],
        },
      },
      {
        name: 'get_active_voyage_context',
        description:
          'Read live telemetry from the active /voyages Route Studio session including active voyage distance, lock deadlines, fuel reserves, selected leg clearances, live 7-day weather window if loaded, cruising kitty budget, watch bill, and pre-departure readiness progress.',
        parameters: {
          type: 'OBJECT',
          properties: {
            focus: {
              type: 'STRING',
              enum: [
                'summary',
                'active_leg',
                'weather',
                'budget',
                'readiness',
                'all',
              ],
              description:
                'Optional telemetry focus area: summary, active_leg, weather, budget, readiness, or all.',
            },
          },
        },
      },
      {
        name: 'load_voyage_preset',
        description:
          'Load one of the 9 curated global voyage presets or corridor variants (such as "Gibraltar to Greece", "Santa Barbara to Toronto", "South Pacific", "Maine to Greenland", or "Seaway Express") in the Route Studio, navigating to /voyages if currently on another page.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description:
                'Preset ID, corridor variant code, or natural spoken route name such as "Gibraltar to Greece", "South Pacific", "Florida to Toronto", or "flagship".',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'scrub_climatology_month',
        description:
          'Scrub the /voyages seasonal wind, current, ice, and hurricane chart overlay to a target calendar month (1 to 12) non-destructively, or move the voyage departure date when apply_as_departure is true.',
        parameters: {
          type: 'OBJECT',
          properties: {
            month: {
              type: 'INTEGER',
              description: 'Target calendar month number from 1 (January) to 12 (December).',
            },
            apply_as_departure: {
              type: 'BOOLEAN',
              description:
                'Set to true ONLY if the user explicitly asks to move the voyage departure date to this month; leave false to preview the seasonal chart non-destructively.',
            },
          },
          required: ['month'],
        },
      },
      {
        name: 'adjust_stop_nights',
        description:
          'Set or add anchorage/harbor nights (0 to 30) at a stop along the active /voyages route, switch to the Stop Customizer tab, and return updated arrival timing and worst lock-deadline slack.',
        parameters: {
          type: 'OBJECT',
          properties: {
            stop_query: {
              type: 'STRING',
              description:
                'Harbor name or node ID along the active route, e.g. "Montreal", "Halifax", "Cabo", or "Corfu".',
            },
            nights: {
              type: 'INTEGER',
              description: 'Number of nights (0 to 30) to set or add.',
            },
            mode: {
              type: 'STRING',
              enum: ['set', 'add'],
              description:
                'Use "add" to add nights onto the current stop stay or "set" to replace it.',
            },
          },
          required: ['stop_query', 'nights'],
        },
      },
      {
        name: 'select_voyage_leg',
        description:
          'Select a 1-indexed corridor leg on /voyages and return its bridge/depth clearances, lock count, distance, underway dates, feasibility verdict, and live 7-day weather window verdict if loaded.',
        parameters: {
          type: 'OBJECT',
          properties: {
            leg_number: {
              type: 'INTEGER',
              description: '1-indexed leg number along the active voyage (1 or higher).',
            },
          },
          required: ['leg_number'],
        },
      },
      {
        name: 'read_corridor_playbook',
        description:
          'Read operational lock steps, VHF channels, and mandatory gear & clearance checklist for any of the 7 regional corridor playbooks from any page, also focusing the Playbooks tab when on /voyages.',
        parameters: {
          type: 'OBJECT',
          properties: {
            playbook_query: {
              type: 'STRING',
              description:
                'Playbook ID or natural name such as "Seaway", "Erie Canal", "Gibraltar", "South Pacific", "Eastern Med", "Caribbean", or "Greenland".',
            },
          },
          required: ['playbook_query'],
        },
      },
      {
        name: 'open_voyage_panel',
        description:
          'Switch the active /voyages Route Deep-Dive Command Deck tab (ports, customizer, budget, watchbill, playbooks, provisioning, crew) or open the printable passage dossier preserving the active draft.',
        parameters: {
          type: 'OBJECT',
          properties: {
            panel: {
              type: 'STRING',
              enum: [
                'ports',
                'customizer',
                'budget',
                'watchbill',
                'playbooks',
                'provisioning',
                'crew',
                'dossier',
              ],
              description: 'Target panel tab or "dossier" for the printable float plan.',
            },
            port_query: {
              type: 'STRING',
              description:
                'Optional port name or node ID to focus when panel is "ports" (or playbook name when panel is "playbooks").',
            },
          },
          required: ['panel'],
        },
      },
      {
        name: 'open_join_rsvp',
        description:
          'Open the Join / Crew RSVP page, optionally pre-selecting a specific milestone port the visitor is excited about.',
        parameters: {
          type: 'OBJECT',
          properties: {
            port_slug: {
              type: 'STRING',
              description:
                'Optional canonical port slug or port name (e.g. "amalfi-italy", "exuma-cays", "cabo-san-lucas").',
            },
          },
        },
      },
      {
        name: 'get_port_details',
        description:
          'Look up full anchorages, airports, marina transfers, waterfront stays, signature drink, and wind/hurricane details for any of the 12 canonical ports.',
        parameters: {
          type: 'OBJECT',
          properties: {
            port_slug: {
              type: 'STRING',
              description:
                'Canonical port slug or name, e.g. "santa-barbara", "cabo-san-lucas", "zihuatanejo", "costa-rica", "panama-san-blas", "grand-cayman", "exuma-cays", "bermuda", "horta-azores", "gibraltar", "mallorca", or "amalfi-italy".',
            },
          },
          required: ['port_slug'],
        },
      },
      {
        name: 'get_live_marine_weather',
        description:
          'Fetch real-time live marine weather (wind speed/direction, wave height, swell period, air/water temp) for any of the 12 canonical ports right now.',
        parameters: {
          type: 'OBJECT',
          properties: {
            port_slug: {
              type: 'STRING',
              description: 'Canonical port slug or port name (e.g. "cabo-san-lucas", "amalfi-italy").',
            },
          },
          required: ['port_slug'],
        },
      },
      {
        name: 'get_voyage_roster',
        description:
          'Fetch the live public crew and harbor-visitor roster to answer who has signed up so far or which legs/ports have crew.',
        parameters: {
          type: 'OBJECT',
          properties: {
            port_slug: {
              type: 'STRING',
              description: 'Optional port slug or name to filter sign-ups for a specific stop.',
            },
          },
        },
      },
      {
        name: 'calculate_provisioning',
        description:
          'Run the real S/V Sur La Mer offshore provisioning calculator for water, watermaker balance, diesel motoring range, food calories, and watch schedule.',
        parameters: {
          type: 'OBJECT',
          properties: {
            crew_count: {
              type: 'INTEGER',
              description: 'Number of people aboard (1 to 8).',
            },
            passage_days: {
              type: 'INTEGER',
              description: 'Estimated passage length in days (1 to 60).',
            },
            motoring_percent: {
              type: 'INTEGER',
              description: 'Optional percentage of passage spent motoring (0 to 100, default 15).',
            },
            watermaker_hours_per_day: {
              type: 'INTEGER',
              description: 'Optional hours per day running the 60 L/hr watermaker (default 2).',
            },
          },
          required: ['crew_count', 'passage_days'],
        },
      },
      {
        name: 'control_cockpit_audio',
        description:
          'Control onboard cockpit audio: sound the sunset conch shell, play a Jimmy Buffett track on Buffett Cockpit Radio, or stop the radio.',
        parameters: {
          type: 'OBJECT',
          properties: {
            action: {
              type: 'STRING',
              enum: ['sound_conch', 'play_radio', 'stop_radio'],
              description: 'One of: "sound_conch", "play_radio", or "stop_radio".',
            },
            track_query: {
              type: 'STRING',
              description:
                'Optional Jimmy Buffett song title or vibe when action is "play_radio" (e.g. "Margaritaville", "Son of a Son of a Sailor", "A Pirate Looks at Forty").',
            },
          },
          required: ['action'],
        },
      },
      {
        name: 'get_current_page_context',
        description:
          'Check which page of the S/V Sur La Mer site the visitor is currently viewing.',
      },
    ],
  },
] as const;
