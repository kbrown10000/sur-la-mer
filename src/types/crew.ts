export interface CrewProfile {
  id: string;
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
  privateNote?: string;
  createdAt: string;
}

export type LegRegistrationStatus = 'in' | 'maybe' | 'confirmed';

export type LegParticipationRole = 'sail_crew' | 'meet_at_anchor' | 'both';

export interface LegRegistrationRecord {
  id: string;
  voyageId?: string;
  corridorId?: string | null;
  crewId: string;
  handle: string;
  displayName: string;
  isSkipper: boolean;
  avatarColor: string;
  legNumber: number;
  status: LegRegistrationStatus;
  participationRole: LegParticipationRole;
  partySize: number;
  note: string;
  updatedAt: string;
  privateNote?: string;
}

export interface CrewAuthResponse {
  success: boolean;
  crew?: CrewProfile | null;
  fallback?: boolean;
  message?: string;
  errors?: Record<string, string[]>;
}

export interface CrewMembersResponse {
  success: boolean;
  members?: CrewProfile[];
  fallback?: boolean;
  message?: string;
}

export interface LegRegistrationsResponse {
  success: boolean;
  registrations?: LegRegistrationRecord[];
  registration?: LegRegistrationRecord;
  fallback?: boolean;
  message?: string;
  errors?: Record<string, string[]>;
}
