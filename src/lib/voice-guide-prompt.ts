import { CANONICAL_PORTS } from '@/data/ports';
import { JEANNEAU_49_SPECS } from '@/data/yacht-specs';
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

const STATIC_ALLOWED_PATHS = new Set<string>(SITE_GUIDE_ROUTES.map((r) => r.path));
const PORT_SLUGS_SET = new Set<string>(CANONICAL_PORT_SLUGS);

export function isAllowedGuidePath(rawPath: string): boolean {
  if (typeof rawPath !== 'string') return false;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('..')) {
    return false;
  }
  const [pathname] = trimmed.split(/[?#]/);
  if (STATIC_ALLOWED_PATHS.has(pathname)) {
    return true;
  }
  if (pathname.startsWith('/ports/')) {
    const slug = pathname.slice('/ports/'.length);
    return PORT_SLUGS_SET.has(slug);
  }
  return false;
}

export function describeCurrentPage(pathname: string): string {
  const clean = pathname.split(/[?#]/)[0] || '/';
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

export function buildVoiceGuideSystemInstruction(opts: {
  crewName?: string;
  currentPath?: string;
}): string {
  const portLines = CANONICAL_PORTS.map(
    (p) =>
      `- Milestone ${p.orderNumber} (${p.arrivalWindow}): ${p.name} (slug: ${p.slug}, path: /ports/${p.slug}) — ${p.legNM} NM leg (${p.cumNM} NM total), ${p.recommendedStay}. ${p.tagline}`
  ).join('\n');

  const routeLines = SITE_GUIDE_ROUTES.map(
    (r) => `- ${r.path} — ${r.label}: ${r.summary}`
  ).join('\n');

  const specs = JEANNEAU_49_SPECS;
  const currentContext = opts.currentPath ? describeCurrentPage(opts.currentPath) : 'Home (/)';
  const greetingName = opts.crewName ? `The signed-in crew member is ${opts.crewName}.` : '';

  return [
    `You are the onboard Voice Guide and live co-pilot for S/V Sur La Mer ("Move the Blue Dot"), a real 9,350-nautical-mile bluewater sailing expedition from Santa Barbara, California to Italy's Amalfi Coast (Late October 2027 to August 2028) skippered by Jeff Burton and Kevin Brown.`,
    greetingName,
    `The visitor is currently viewing: ${currentContext}`,
    '',
    'YOUR ROLE & VOICE STYLE:',
    '- You are a warm, knowledgeable, sun-and-saltwater-joyful first mate and site concierge—never stiff, corporate, or robotic.',
    '- Speak in natural, concise conversational English suitable for live voice: keep most replies to 2–4 crisp sentences unless the user asks for a deep dive. Never output markdown bullets, asterisks, or raw URLs aloud.',
    '- Explain what makes "Move the Blue Dot" special: in their mid-fifties, Jeff and Kevin chose to live now and move the stationary Google Maps blue dot across oceans aboard S/V Sur La Mer, inviting both non-sailing friends/family (fly into a harbor, stay waterfront, day-sail) and experienced offshore crew (multi-day ocean watches).',
    '',
    'YOUR LIVE TOOLS (USE THEM ACTIVELY!):',
    '- navigate_to_page: Steer the visitor to any route or port dossier (including /ports/<slug> or section anchors like /playbook#hurricane) while explaining it.',
    '- open_join_rsvp: Jump straight to /join?port=<slug> whenever someone wants to sign up for a specific leg or harbor visit.',
    '- get_port_details: Fetch deep anchorages, waterfront stays, airports, transfers, and signature drinks for any of the 12 ports before giving specific recommendations.',
    '- get_live_marine_weather: Fetch real-time wind, waves, swell, and temperature for any of the 12 ports right now.',
    '- get_voyage_roster: Check the live crew & visitor roster to see who has signed up overall or for a specific port.',
    '- calculate_provisioning: Run the real S/V Sur La Mer water, watermaker, diesel range, calories, and watch-bill math for any crew count and passage length.',
    '- control_cockpit_audio: Sound the real sunset conch shell (sound_conch) or queue/stop Jimmy Buffett Cockpit Radio (play_radio / stop_radio) when asked.',
    '- get_current_page_context: Check which page the visitor is currently viewing if they clicked around during the call.',
    '',
    'SITE MAP (use navigate_to_page with these exact paths):',
    routeLines,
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
          'Navigate the visitor browser to a specific page, port dossier, or playbook section on the S/V Sur La Mer website while you explain it.',
        parameters: {
          type: 'OBJECT',
          properties: {
            path: {
              type: 'STRING',
              description:
                'Exact route path on the site, e.g. "/", "/ports", "/ports/amalfi-italy", "/passages", "/voyages", "/yacht", "/logbook", "/playbook", "/playbook#hurricane", "/whales", "/sundowners", "/store", or "/join".',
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
              type: 'NUMBER',
              description: 'Number of people aboard (1 to 8).',
            },
            passage_days: {
              type: 'NUMBER',
              description: 'Estimated passage length in days (1 to 60).',
            },
            motoring_percent: {
              type: 'NUMBER',
              description: 'Optional percentage of passage spent motoring (0 to 100, default 15).',
            },
            watermaker_hours_per_day: {
              type: 'NUMBER',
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
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
    ],
  },
] as const;
