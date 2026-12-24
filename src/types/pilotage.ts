import { CanonicalPortSlug, Anchorage, CanonicalPort } from './ports';

export type NightEntryVerdict =
  | 'Straightforward'
  | 'Caution — Unlit Traffic/Reefs'
  | 'Daylight Only';

export type WaypointRole =
  | 'landfall'
  | 'turning'
  | 'entrance'
  | 'anchorage'
  | 'marina';

export type HazardCategory =
  | 'reef-shoal'
  | 'wind-acceleration'
  | 'shipping-traffic'
  | 'swell-surge'
  | 'fishing-gear'
  | 'current-tide'
  | 'wildlife-orca';

export type HazardSeverity = 'critical' | 'caution' | 'advisory';

export type NavaidType = 'lighthouse' | 'buoy' | 'beacon' | 'racon';

export interface VhfChannelEntry {
  channel: string;
  service: string;
  notes?: string;
}

export interface ApproachWaypoint {
  id: string;
  code: string;
  name: string;
  lat: number;
  lon: number;
  role: WaypointRole;
  minDepthFt?: number;
  notes: string;
}

export interface ChartHazard {
  id: string;
  title: string;
  category: HazardCategory;
  severity: HazardSeverity;
  lat: number;
  lon: number;
  radiusNm?: number;
  triggerCondition: string;
  detail: string;
  mitigation: string;
}

export interface NavaidLight {
  id: string;
  name: string;
  type: NavaidType;
  characteristic: string;
  rangeNm: number;
  lat: number;
  lon: number;
  notes: string;
}

export interface BailoutHarbor {
  id: string;
  name: string;
  lat: number;
  lon: number;
  distanceNm: number;
  bearingDeg: number;
  shelterFrom: string;
  notes: string;
}

export interface PortApproachPlan {
  id: string;
  label: string;
  subtitle: string;
  chartCenter: {
    lat: number;
    lon: number;
    zoom: number;
  };
  offshoreWeatherPoint: {
    lat: number;
    lon: number;
    label: string;
  };
  nightEntryVerdict: NightEntryVerdict;
  nightEntryNotes: string;
  minApproachDepthFt: number;
  approachWaypoints: ApproachWaypoint[];
  hazards: ChartHazard[];
  navaids: NavaidLight[];
  bailoutHarbors: BailoutHarbor[];
}

export interface ClearanceChecklist {
  portOfEntry: string;
  officeHours: string;
  requiredDocs: string[];
  steps: Array<{
    step: string;
    detail: string;
  }>;
  feesAndTiming: string;
  customsGotchas: string;
}

export interface PortTechnicalServices {
  fuelDock: string;
  waterQuality: string;
  haulOutMaxTons: string;
  repairCapabilities: string[];
  chandleryAndProvisioning: string;
  medicalAndEmergency: string;
}

export interface ExternalBriefingLink {
  label: string;
  url: string;
  kind: 'warnings' | 'weather' | 'charts' | 'customs';
}

export interface PortPilotageDossier {
  slug: CanonicalPortSlug;
  navarea: {
    code: string;
    region: string;
    warningsUrl: string;
  };
  approaches: PortApproachPlan[];
  hydrography: {
    tidalRangeFt: string;
    currentNotes: string;
    swellExposure: string;
    vhfChannels: VhfChannelEntry[];
  };
  clearanceChecklist: ClearanceChecklist;
  portServices: PortTechnicalServices;
  externalBriefingLinks: ExternalBriefingLink[];
}

export interface LiveMarineForecastBlock {
  timeIso: string;
  windSpeedKts: number | null;
  windGustsKts: number | null;
  windDirectionDeg: number | null;
  waveHeightFt: number | null;
  swellHeightFt: number | null;
  swellPeriodSec: number | null;
  swellDirectionDeg: number | null;
}

export type MarineWeatherMode =
  | 'ocean-marine'
  | 'inland-wind-only'
  | 'inland-buoy';

export interface LiveMarineWeatherResponse {
  status: 'live' | 'fallback';
  fallbackReason?: string;
  fetchedAt: string;
  portSlug: CanonicalPortSlug | string;
  nodeId?: string;
  marineMode?: MarineWeatherMode;
  buoyStationId?: string;
  buoySource?: string;
  approachId: string;
  pointLabel: string;
  lat: number;
  lon: number;
  current: {
    windSpeedKts: number | null;
    windGustsKts: number | null;
    windDirectionDeg: number | null;
    windDirectionCompass: string | null;
    waveHeightFt: number | null;
    swellHeightFt: number | null;
    swellPeriodSec: number | null;
    swellDirectionDeg: number | null;
    seaSurfaceTempF: number | null;
    seaSurfaceTempC: number | null;
    pressureHpa: number | null;
    pressureTrend: 'Rising' | 'Steady' | 'Falling' | null;
  };
  forecast72h: LiveMarineForecastBlock[];
}

export type ChartSelectedFeature =
  | { kind: 'waypoint'; id: string }
  | { kind: 'hazard'; id: string }
  | { kind: 'navaid'; id: string }
  | { kind: 'bailout'; id: string }
  | { kind: 'anchorage'; name: string };

export interface PortNauticalChartProps {
  port: CanonicalPort;
  pilotage: PortPilotageDossier;
  activeApproach: PortApproachPlan;
  onSelectApproach: (approachId: string) => void;
  selectedFeature: ChartSelectedFeature | null;
  onSelectFeature: (feature: ChartSelectedFeature | null) => void;
  onExportGpx: () => void;
}

export interface LiveMarineStripProps {
  port: CanonicalPort;
  approach: PortApproachPlan;
}

export interface PassagePolarWorkbenchProps {
  port: CanonicalPort;
}

export interface PilotageAndClearanceProps {
  port: CanonicalPort;
  pilotage: PortPilotageDossier;
  activeApproach: PortApproachPlan;
  selectedFeature: ChartSelectedFeature | null;
  onSelectFeature: (feature: ChartSelectedFeature | null) => void;
}

export interface SailorDossierProps {
  port: CanonicalPort;
}

export interface ApproachLeg {
  from: ApproachWaypoint;
  to: ApproachWaypoint;
  distanceNm: number;
  bearingDeg: number;
  cumulativeNm: number;
}
