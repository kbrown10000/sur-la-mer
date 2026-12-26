import { CANONICAL_PORTS } from '@/data/ports';
import { PORT_TRACK_INDICES, ROUTE_TRACK } from '@/data/route-track';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import type {
  BorderClearanceRule,
  CorridorEdge,
  CorridorFeeItem,
  CorridorHazardTag,
  CorridorRef,
  SeasonalGateWindow,
  TransitConstraints,
  VoyageScenario,
  WaterType,
} from '@/types/routing';

export const FLAGSHIP_VOYAGE_ID = 'sb-to-amalfi-2027' as const;

const PANAMA_CANAL_FEES: CorridorFeeItem[] = [
  {
    id: 'panama-acp-toll-under-65',
    label: 'Panama Canal Authority Toll & Security Buffer (<65 ft tier)',
    currency: 'USD',
    amount: 3975,
    refundableDepositAmount: 1060,
    refundProcessingFee: 25,
    unit: 'flat',
    quantity: 1,
    tariffVersion: 'ACP Form 4352 Rev. May 26, 2026',
    notes:
      '$3,975 upfront for private yachts under 65 ft LOA, including $1,060 refundable security buffer returned less $25 administrative processing fee ($2,940 net toll). Subject to $550 delay tariff if vessel cannot maintain 8 kt standard speed (5 kt abort minimum).',
  },
  {
    id: 'panama-transit-agent',
    label: 'Certified Panama Canal Transit Agent',
    currency: 'USD',
    amount: 450,
    unit: 'flat',
    quantity: 1,
    tariffVersion: 'Panama Yacht Agency 2026',
    notes: 'Admeasurement booking, ACP transit paperwork, and outbound Zarpe clearance.',
  },
  {
    id: 'panama-lines-fenders',
    label: 'Line Handlers & Wrapped Tire Fenders Rental',
    currency: 'USD',
    amount: 400,
    unit: 'flat',
    quantity: 1,
    tariffVersion: 'Balboa / Shelter Bay 2026',
    notes:
      'Four 125-ft 3/4" polypropylene lock lines, 6 wrapped heavy tire fenders, and line-handler coordination.',
  },
];

const PANAMA_CLEARANCE_RULES: BorderClearanceRule[] = [
  {
    id: 'panama-acp-96h-zarpe',
    jurisdiction: 'Panama (ACP & AMP)',
    triggerOnEnteringCustomsZone: 'PA',
    appliesOnCorridorIds: ['costa-rica-to-panama'],
    authority: 'Autoridad del Canal de Panamá (ACP) & Panama Maritime Authority (AMP)',
    procedure:
      'Submit mandatory 96-hour pre-arrival notice to ACP via certified transit agent, complete Balboa/Flamenco admeasurement inspection, verify 4 line-handlers + skipper + ACP Advisor, and obtain outbound Zarpe before clearing Gatun Locks.',
    phoneOrPortal: 'https://pancanal.com (ACP Form 4352)',
    skipperOnlyShoreRule: false,
    restrictionsWarning:
      'Minimum 5.0 kt sustained motoring speed enforced (transit aborted if slower); 8.0 kt standard speed ($550 delay tariff if slower).',
    lastVerifiedYear: 2026,
  },
];

function buildFlagshipSeasonalGates(legNumber: number): SeasonalGateWindow[] {
  if (legNumber >= 1 && legNumber <= 4) {
    return [
      {
        gateType: 'tropical-cyclone',
        label: 'Eastern Pacific Hurricane Season',
        windows: [
          {
            startMmDd: '07-01',
            endMmDd: '10-15',
            severity: 'BLOCKED',
            note: 'Peak Eastern Pacific tropical cyclone season along Baja and Mainland Mexico.',
          },
          {
            startMmDd: '05-15',
            endMmDd: '06-30',
            severity: 'CAUTION',
            note: 'Early Eastern Pacific hurricane season shoulder.',
          },
        ],
        authority: 'NOAA NHC / Eastern Pacific Climatology',
        lastVerifiedYear: 2026,
      },
    ];
  }

  if (legNumber >= 5 && legNumber <= 7) {
    return [
      {
        gateType: 'tropical-cyclone',
        label: 'Caribbean & Western Atlantic Hurricane Season',
        windows: [
          {
            startMmDd: '08-01',
            endMmDd: '10-31',
            severity: 'BLOCKED',
            note: 'Peak Atlantic/Caribbean hurricane season.',
          },
          {
            startMmDd: '06-01',
            endMmDd: '07-31',
            severity: 'CAUTION',
            note: 'Early Atlantic hurricane season — monitor tropical waves closely.',
          },
        ],
        authority: 'NOAA National Hurricane Center',
        lastVerifiedYear: 2026,
      },
    ];
  }

  if (legNumber === 8 || legNumber === 9) {
    return [
      {
        gateType: 'tropical-cyclone',
        label: 'North Atlantic Hurricane & Winter Gale Windows',
        windows: [
          {
            startMmDd: '08-01',
            endMmDd: '10-31',
            severity: 'BLOCKED',
            note: 'Peak North Atlantic hurricane corridor between Bermuda and the Azores.',
          },
          {
            startMmDd: '06-01',
            endMmDd: '07-31',
            severity: 'CAUTION',
            note: 'Early Atlantic tropical wave season across the Bermuda–Azores–Iberia corridor.',
          },
          {
            startMmDd: '11-15',
            endMmDd: '03-10',
            severity: 'BLOCKED',
            note: 'Winter North Atlantic extratropical gale belt.',
          },
        ],
        authority: 'NOAA OPC / Met Office North Atlantic Pilot',
        lastVerifiedYear: 2026,
      },
    ];
  }

  // Mediterranean legs 10-11
  return [
    {
      gateType: 'scheduled-closure',
      label: 'Western Mediterranean Winter Gale Shoulder',
      windows: [
        {
          startMmDd: '12-01',
          endMmDd: '03-15',
          severity: 'CAUTION',
          note: 'Frequent winter Mistral/Tramontana gales across the Balearic and Tyrrhenian Seas.',
        },
      ],
      authority: 'AEMET / MeteoAM Mediterranean Pilot',
      lastVerifiedYear: 2026,
    },
  ];
}

function buildFlagshipHazards(legNumber: number): CorridorHazardTag[] {
  switch (legNumber) {
    case 1:
    case 2:
      return ['hurricane-belt', 'commercial-shipping'];
    case 3:
      return ['hurricane-belt', 'gap-winds'];
    case 4:
      return ['commercial-shipping'];
    case 5:
    case 6:
    case 7:
      return ['hurricane-belt', 'gulf-stream-north-wall'];
    case 8:
      return ['hurricane-belt', 'gulf-stream-north-wall'];
    case 9:
      return ['orca-contour', 'commercial-shipping'];
    case 10:
    case 11:
      return ['commercial-shipping'];
    default:
      return [];
  }
}

function buildFlagshipConstraints(legNumber: number): TransitConstraints {
  const seasonalGates = buildFlagshipSeasonalGates(legNumber);
  const hazardTags = buildFlagshipHazards(legNumber);

  if (legNumber === 4) {
    return {
      minControllingDepthFt: 39.5,
      maxFixedAirDraftFt: 190,
      limitingStructureName:
        'Bridge of the Americas (190 ft) & Panama Canal Original 1914 Locks',
      maxBeamFt: 106,
      maxLoaFt: 125,
      minRequiredMotorSpeedKts: 5.0,
      standardSpeedKts: 8.0,
      lockCount: 3,
      lockTransitHoursEst: 10,
      mastUnstepPermitted: false,
      seasonalGates,
      hazardTags,
    };
  }

  return {
    tidalGateRequired: legNumber === 9,
    seasonalGates,
    hazardTags,
  };
}

function getFlagshipWaterType(legNumber: number): WaterType {
  if (legNumber === 4) {
    return 'inland-canal';
  }
  if (legNumber >= 5 && legNumber <= 9) {
    return 'ocean';
  }
  return 'coastal';
}

/**
 * 11 canonical Flagship CorridorEdges adapted directly (read-only) from
 * CANONICAL_PORTS, SAILOR_PASSAGES, ROUTE_TRACK, and PORT_TRACK_INDICES.
 * Exact total distance = 9,350 NM.
 */
export const FLAGSHIP_CORRIDOR_EDGES: CorridorEdge[] = SAILOR_PASSAGES.map(
  (passage, idx) => {
    const fromPort = CANONICAL_PORTS[idx];
    const toPort = CANONICAL_PORTS[idx + 1];
    const startTrackIdx = PORT_TRACK_INDICES[idx];
    const endTrackIdx = PORT_TRACK_INDICES[idx + 1];

    const baseWaypoints: [number, number][] = ROUTE_TRACK.slice(
      startTrackIdx,
      endTrackIdx + 1
    ).map((pt) => [pt.lon, pt.lat]);

    const waypoints: [number, number][] =
      passage.legNumber === 2
        ? [
            baseWaypoints[0],
            [-106.45, 23.15], // Mazatlán / Sea of Cortez crossing
            [-105.65, 20.4], // Punta Mita / Cabo Corrientes
            [-104.38, 19.02], // Manzanillo / Barra de Navidad
            baseWaypoints[baseWaypoints.length - 1],
          ]
        : passage.legNumber === 4
          ? [
              baseWaypoints[0],
              [-83.18, 8.64], // Golfo Dulce / Golfito staging
              [-82.9, 7.98], // Punta Burica
              [-81.82, 7.25], // Isla Coiba outer pass
              [-80.9, 6.9], // Punta Mala approach (ROUTE_TRACK)
              [-79.95, 7.45], // Punta Mala corner
              [-79.55, 8.95], // Balboa / Panama Pacific Approach (ROUTE_TRACK)
              [-79.82, 9.15], // Gatun Lake
              [-79.92, 9.38], // Colón / Shelter Bay
              baseWaypoints[baseWaypoints.length - 1],
            ]
          : baseWaypoints;

    const rad = (passage.courseHeadingDeg * Math.PI) / 180;
    const uKts = Number((passage.currentAssistKts * Math.sin(rad)).toFixed(3));
    const vKts = Number((passage.currentAssistKts * Math.cos(rad)).toFixed(3));

    const isPanamaLeg = passage.legNumber === 4;

    return {
      id: passage.id,
      name: `${passage.fromName} → ${passage.toName}`,
      fromNodeId: fromPort.slug,
      toNodeId: toPort.slug,
      reversible: passage.legNumber !== 8 && passage.legNumber !== 9, // Westbound Azores->Bermuda & Gibraltar->Azores modeled explicitly on azores-to-bermuda-westbound & gibraltar-to-azores-westbound
      sector: passage.sector,
      style: isPanamaLeg ? 'canal-lock-transit' : passage.style,
      waterType: getFlagshipWaterType(passage.legNumber),
      waypoints,
      distanceNM: passage.totalNM,
      currentVector: {
        uKts: Object.is(uKts, -0) ? 0 : uKts,
        vKts: Object.is(vKts, -0) ? 0 : vKts,
        label: passage.currentLabel,
      },
      intermediateFuelStops: isPanamaLeg
        ? ['Balboa / Flamenco Marina', 'Shelter Bay Marina']
        : undefined,
      constraints: buildFlagshipConstraints(passage.legNumber),
      monthly: passage.monthly.map((m) => ({ ...m })),
      fees: isPanamaLeg ? PANAMA_CANAL_FEES.map((f) => ({ ...f })) : [],
      clearanceRequirements: isPanamaLeg
        ? PANAMA_CLEARANCE_RULES.map((r) => ({ ...r }))
        : undefined,
      legacyLegNumber: passage.legNumber,
      anchorageCatalogRef: `leg-${passage.legNumber}`,
    };
  }
);

const FLAGSHIP_CORRIDOR_REFS: CorridorRef[] = SAILOR_PASSAGES.map(
  (passage, idx) => ({
    edgeId: passage.id,
    direction: 'forward',
    anchorNightsAtDest:
      idx === SAILOR_PASSAGES.length - 1 ? 0 : passage.defaultAnchorDays,
  })
);

/**
 * Default Flagship VoyageScenario ('sb-to-amalfi-2027') — 9,350 NM across 11 legs / 12 ports.
 */
export const FLAGSHIP_VOYAGE_SCENARIO: VoyageScenario = {
  id: FLAGSHIP_VOYAGE_ID,
  slug: FLAGSHIP_VOYAGE_ID,
  title: 'Santa Barbara → Capri & Amalfi Coast (Flagship)',
  shortTitle: 'Flagship: Two Oceans to Amalfi',
  regionGroup: 'flagship',
  tagline:
    'The canonical 9,350 NM, 12-milestone eastbound expedition across the Pacific, Panama Canal, Caribbean, Azores, and Mediterranean.',
  isFlagship: true,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'santa-barbara',
  destinationNodeId: 'amalfi-italy',
  defaultStartDateIso: '2027-10-28',
  corridorRefs: FLAGSHIP_CORRIDOR_REFS,
  layovers: [],
  bounds: {
    lonMin: -126.0,
    lonMax: 20.5,
    latMin: 4.0,
    latMax: 47.2,
  },
};
