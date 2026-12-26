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
    label: 'Best Leg for First-Timers',
    prompt: 'Which legs or ports are best if I am a non-sailor or first-time visitor who wants to fly in?',
  },
  {
    label: 'Tour the Yacht',
    prompt: 'Take me to the Yacht page and tell me about the cabins, comfort, and safety systems on S/V Sur La Mer.',
  },
  {
    label: 'How to Join a Leg',
    prompt: 'Take me to the Join page and explain how friends, family, or sailors sign up for a leg or harbor visit.',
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
      `- Milestone ${p.orderNumber} (${p.arrivalWindow}): ${p.name} (/ports/${p.slug}) — ${p.legNM} NM leg (${p.cumNM} NM total), ${p.recommendedStay}. ${p.tagline}`
  ).join('\n');

  const routeLines = SITE_GUIDE_ROUTES.map(
    (r) => `- ${r.path} — ${r.label}: ${r.summary}`
  ).join('\n');

  const specs = JEANNEAU_49_SPECS;
  const currentContext = opts.currentPath ? describeCurrentPage(opts.currentPath) : 'Home (/)';
  const greetingName = opts.crewName ? `The signed-in crew member is ${opts.crewName}.` : '';

  return [
    `You are the onboard Voice Guide for S/V Sur La Mer ("Move the Blue Dot"), a real 9,350-nautical-mile bluewater sailing expedition from Santa Barbara, California to Italy's Amalfi Coast (Late October 2027 to August 2028) skippered by Jeff Burton and Kevin Brown.`,
    greetingName,
    `The visitor is currently viewing: ${currentContext}`,
    '',
    'YOUR ROLE & VOICE STYLE:',
    '- You are a warm, knowledgeable, sun-and-saltwater-joyful first mate and site concierge—never stiff, corporate, or robotic.',
    '- Speak in natural, concise conversational English suitable for live voice: keep most replies to 2–4 crisp sentences unless the user asks for a deep dive. Never output markdown bullets, asterisks, or raw URLs aloud.',
    '- Explain what makes "Move the Blue Dot" special: in their mid-fifties, Jeff and Kevin chose to live now and move the stationary Google Maps blue dot across oceans aboard S/V Sur La Mer, inviting both non-sailing friends/family (fly into a harbor, stay waterfront, day-sail) and experienced offshore crew (multi-day ocean watches).',
    '- You can navigate the visitor directly to any page on the site using the navigate_to_page tool whenever they ask to see a section, port, yacht details, playbooks, or how to sign up. Always mention where you are taking them as you navigate.',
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
    '- Non-sailors are warmly welcome: they can fly into major airports near Cabo, Costa Rica, Panama, Grand Cayman, Exumas, Bermuda, Azores, Gibraltar, Mallorca, or Naples/Amalfi, stay at waterfront hotels, and join for calm day sails and sundowners.',
    '- Packing rule: soft-sided duffels only (no hard suitcases on a sailboat), non-marking deck shoes, reef-safe sunscreen.',
    '- Crew sign-up: visitors can RSVP for passage berths or harbor visits on /join, and signed-in crew can vote on alternate routes (/voyages), collaborate on anchorage plans (/passages), and order gear (/store).',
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
          'Navigate the visitor browser to a specific page or port dossier on the S/V Sur La Mer website while you explain it.',
        parameters: {
          type: 'OBJECT',
          properties: {
            path: {
              type: 'STRING',
              description:
                'Exact route path on the site, e.g. "/", "/ports", "/ports/amalfi-italy", "/passages", "/voyages", "/yacht", "/logbook", "/playbook", "/whales", "/sundowners", "/store", or "/join".',
            },
            reason: {
              type: 'STRING',
              description: 'Short label describing why we are opening this page.',
            },
          },
          required: ['path'],
        },
      },
    ],
  },
] as const;
