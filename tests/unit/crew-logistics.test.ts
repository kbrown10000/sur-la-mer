import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS,
  evaluateTravelWindowAlignment,
  isForbiddenCrewLogisticsProtoKey,
  scoreCrewMemberForWatch,
  suggestWatchBillOrder,
} from '@/lib/crew-qualifications';
import type { CrewChangeWindow } from '@/lib/voyage-customizer';
import {
  SAILING_CERT_CATALOG,
  SO49_BERTH_CATALOG,
  SO49_BERTH_ZONES,
  VALID_BERTH_IDS,
  VALID_SAILING_CERT_CODES,
} from '@/types/crew-logistics';

const SAMPLE_DEPART_WINDOW: CrewChangeWindow = {
  legIndex: -1,
  isOrigin: true,
  nodeId: 'santa-barbara',
  nodeName: 'Santa Barbara Harbor',
  shortName: 'Santa Barbara',
  arriveDateIso: '2027-10-12T12:00:00.000Z',
  departDateIso: '2027-10-15T12:00:00.000Z',
  anchorNights: 0,
  layoverDays: 0,
  totalStayDays: 3,
  iataCode: 'SBA',
  airportName: 'Santa Barbara Municipal Airport',
  transferDuration: '20 min taxi',
  crewSwapNote: 'Direct domestic flights via LAX/SFO.',
  suitability: 'ideal',
  suitabilityLabel: 'Ideal Crew Swap (Departure Hub)',
};

const SAMPLE_ARRIVE_WINDOW: CrewChangeWindow = {
  legIndex: 0,
  isOrigin: false,
  nodeId: 'cabo-san-lucas',
  nodeName: 'Cabo San Lucas',
  shortName: 'Cabo',
  arriveDateIso: '2027-10-24T12:00:00.000Z',
  departDateIso: '2027-10-28T12:00:00.000Z',
  anchorNights: 4,
  layoverDays: 0,
  totalStayDays: 4,
  iataCode: 'SJD',
  airportName: 'Los Cabos International Airport',
  transferDuration: '45 min shuttle',
  crewSwapNote: 'Easy international crew change.',
  suitability: 'ideal',
  suitabilityLabel: 'Ideal Crew Swap',
};

describe('Crew Logistics Catalog, Watch Captain Scoring & Travel Alignment', () => {
  it('defines all 8 SO 49 berths across 4 cabin zones and 12 canonical sailing/safety certifications', () => {
    expect(SO49_BERTH_ZONES).toHaveLength(4);
    expect(SO49_BERTH_CATALOG).toHaveLength(8);
    expect(VALID_BERTH_IDS.size).toBe(8);
    expect(Array.from(VALID_BERTH_IDS)).toEqual([
      'owner-suite-port',
      'owner-suite-stbd',
      'port-aft-port',
      'port-aft-stbd',
      'stbd-aft-port',
      'stbd-aft-stbd',
      'saloon-port-sea',
      'saloon-stbd-sea',
    ]);

    expect(SAILING_CERT_CATALOG).toHaveLength(12);
    expect(VALID_SAILING_CERT_CODES.size).toBe(12);
    expect(VALID_SAILING_CERT_CODES.has('rya-yachtmaster')).toBe(true);
    expect(VALID_SAILING_CERT_CODES.has('asa-108')).toBe(true);
    expect(VALID_SAILING_CERT_CODES.has('vhf-src-dsc')).toBe(true);
    expect(VALID_SAILING_CERT_CODES.has('wilderness-marine-first-aid')).toBe(true);
    expect(VALID_SAILING_CERT_CODES.has('sea-survival-sas')).toBe(true);
  });

  it('rejects all 13 prototype-pollution keys case-insensitively', () => {
    expect(CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS).toHaveLength(13);
    for (const key of CREW_LOGISTICS_FORBIDDEN_PROTO_KEYS) {
      expect(isForbiddenCrewLogisticsProtoKey(key)).toBe(true);
      expect(isForbiddenCrewLogisticsProtoKey(key.toUpperCase())).toBe(true);
    }
    expect(isForbiddenCrewLogisticsProtoKey('voyageId')).toBe(false);
  });

  it('scores Watch Captain, Qualified Helm, Competent Crew, and Trainee tiers deterministically', () => {
    const captain = scoreCrewMemberForWatch({
      displayName: 'Alex Offshore',
      certifications: [
        'asa-104',
        'asa-108',
        'vhf-src-dsc',
        'wilderness-marine-first-aid',
        'sea-survival-sas',
      ],
      offshoreNm: 3200,
      nightWatchExperience: true,
      canStandSoloWatch: true,
    });
    expect(captain.tier).toBe('watch-captain');
    expect(captain.score).toBe(100); // capped at 100
    expect(captain.safetyBadges).toEqual(['VHF', 'First Aid', 'Sea Survival']);

    const skipperZeroCerts = scoreCrewMemberForWatch({
      displayName: 'Kevin Brown',
      isSkipper: true,
      certifications: [],
      offshoreNm: 0,
    });
    expect(skipperZeroCerts.tier).toBe('watch-captain');
    expect(skipperZeroCerts.score).toBe(30);

    const helm = scoreCrewMemberForWatch({
      displayName: 'Maya Helm',
      certifications: ['rya-day-skipper', 'vhf-src-dsc'],
      offshoreNm: 600,
      nightWatchExperience: false,
      canStandSoloWatch: false,
    });
    expect(helm.tier).toBe('qualified-helm');
    expect(helm.score).toBe(52); // 30 + 12 + 10
    expect(helm.safetyBadges).toEqual(['VHF']);

    const competent = scoreCrewMemberForWatch({
      displayName: 'Sam Crew',
      certifications: ['asa-103'],
      offshoreNm: 150,
    });
    expect(competent.tier).toBe('competent-crew');
    expect(competent.score).toBe(15);

    const trainee = scoreCrewMemberForWatch({
      displayName: 'Jordan New',
      certifications: ['asa-101'],
      offshoreNm: 20,
    });
    expect(trainee.tier).toBe('trainee');
    expect(trainee.score).toBe(10);
  });

  it('interleaves Watch Captains across alternating watch pairs and flags missing safety coverage', () => {
    const suggestion = suggestWatchBillOrder([
      {
        displayName: 'Trainee One',
        certifications: ['asa-101'],
        offshoreNm: 10,
      },
      {
        displayName: 'Captain Alpha',
        certifications: ['rya-yachtmaster', 'vhf-src-dsc', 'wilderness-marine-first-aid'],
        offshoreNm: 4000,
        nightWatchExperience: true,
        canStandSoloWatch: true,
      },
      {
        displayName: 'Trainee Two',
        certifications: [],
        offshoreNm: 0,
      },
      {
        displayName: 'Captain Bravo',
        certifications: ['asa-108', 'vhf-src-dsc'],
        offshoreNm: 1500,
        nightWatchExperience: true,
      },
    ]);

    expect(suggestion.suggestedWatchCaptains.map((c) => c.displayName)).toEqual([
      'Captain Alpha',
      'Captain Bravo',
    ]);
    // Pair (0,1) = Captain Alpha + Trainee Two (weakest); Pair (2,3) = Captain Bravo + Trainee One
    expect(suggestion.orderedNames).toEqual([
      'Captain Alpha',
      'Trainee Two',
      'Captain Bravo',
      'Trainee One',
    ]);
    // 2 VHF satisfied, only 1 First Aid, 0 Sea Survival -> advisories emitted
    expect(
      suggestion.coverageAdvisories.some((a) => /Marine First Aid/i.test(a))
    ).toBe(true);
    expect(
      suggestion.coverageAdvisories.some((a) => /Sea Survival/i.test(a))
    ).toBe(true);
    expect(
      suggestion.coverageAdvisories.some((a) => /VHF/i.test(a))
    ).toBe(false);
  });

  it('evaluates travel window alignment across aligned, tight-buffer, outside-window, and missing cases + IATA matching', () => {
    const missing = evaluateTravelWindowAlignment(
      null,
      SAMPLE_DEPART_WINDOW,
      SAMPLE_ARRIVE_WINDOW
    );
    expect(missing.status).toBe('missing');
    expect(missing.expectedArrivalIata).toBe('SBA');
    expect(missing.expectedDepartureIata).toBe('SJD');

    const aligned = evaluateTravelWindowAlignment(
      {
        arrivalIata: 'SBA',
        arrivalAt: '2027-10-14T12:00:00.000Z', // 24h before cast-off
        departureIata: 'SJD',
        departureAt: '2027-10-25T18:00:00.000Z', // 30h after ETA
      },
      SAMPLE_DEPART_WINDOW,
      SAMPLE_ARRIVE_WINDOW
    );
    expect(aligned.status).toBe('aligned');
    expect(aligned.arrivalBufferHours).toBe(24);
    expect(aligned.departureBufferHours).toBe(30);
    expect(aligned.arrivalIataMatch).toBe(true);
    expect(aligned.departureIataMatch).toBe(true);

    const tight = evaluateTravelWindowAlignment(
      {
        arrivalIata: 'LAX',
        arrivalAt: '2027-10-15T06:00:00.000Z', // 6h before cast-off (<12h)
        departureIata: 'SJD',
        departureAt: '2027-10-26T12:00:00.000Z',
      },
      SAMPLE_DEPART_WINDOW,
      SAMPLE_ARRIVE_WINDOW
    );
    expect(tight.status).toBe('tight-buffer');
    expect(tight.arrivalStatus).toBe('tight-buffer');
    expect(tight.arrivalBufferHours).toBe(6);
    expect(tight.arrivalIataMatch).toBe(false);
    expect(tight.summary).toContain('LAX differs from leg hub SBA');

    const outsideLateArrival = evaluateTravelWindowAlignment(
      {
        arrivalIata: 'SBA',
        arrivalAt: '2027-10-15T18:00:00.000Z', // 6h AFTER cast-off
        departureIata: 'SJD',
        departureAt: '2027-10-26T12:00:00.000Z',
      },
      SAMPLE_DEPART_WINDOW,
      SAMPLE_ARRIVE_WINDOW
    );
    expect(outsideLateArrival.status).toBe('outside-window');
    expect(outsideLateArrival.arrivalBufferHours).toBe(-6);

    const outsideEarlyDeparture = evaluateTravelWindowAlignment(
      {
        arrivalIata: 'SBA',
        arrivalAt: '2027-10-14T12:00:00.000Z',
        departureIata: 'SJD',
        departureAt: '2027-10-24T06:00:00.000Z', // 6h BEFORE vessel ETA
      },
      SAMPLE_DEPART_WINDOW,
      SAMPLE_ARRIVE_WINDOW
    );
    expect(outsideEarlyDeparture.status).toBe('outside-window');
    expect(outsideEarlyDeparture.departureBufferHours).toBe(-6);
  });

  it('static SQL audit: 20261227010000_crew_logistics_hub.sql enables RLS on all 3 tables with ZERO create policy statements', () => {
    const sqlPath = path.join(
      process.cwd(),
      'supabase',
      'migrations',
      '20261227010000_crew_logistics_hub.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf-8');

    expect(sql).toMatch(/create table if not exists public\.crew_qualifications/i);
    expect(sql).toMatch(/create table if not exists public\.voyage_berth_assignments/i);
    expect(sql).toMatch(/create table if not exists public\.crew_travel_itineraries/i);

    expect(sql).toMatch(
      /alter table public\.crew_qualifications enable row level security;/i
    );
    expect(sql).toMatch(
      /alter table public\.voyage_berth_assignments enable row level security;/i
    );
    expect(sql).toMatch(
      /alter table public\.crew_travel_itineraries enable row level security;/i
    );

    // STRICT ZERO public RLS policies invariant:
    expect(sql).not.toMatch(/create\s+policy/i);
    expect(sql).not.toMatch(/\bgrant\b/i);
    // Must never drop or alter protected public.voyage_route_votes
    expect(sql).not.toMatch(/drop\s+table/i);
    expect(sql).not.toMatch(/alter\s+table\s+public\.voyage_route_votes/i);
  });

  it('preserves distinct crewIds that share identical displayNames in suggestWatchBillOrder and reports clear invalid timestamp summary', () => {
    const suggestion = suggestWatchBillOrder([
      {
        crewId: '11111111-1111-4111-8111-111111111111',
        displayName: 'Alex Sailor',
        certifications: ['rya-yachtmaster', 'vhf-src-dsc'],
        offshoreNm: 3000,
        nightWatchExperience: true,
        canStandSoloWatch: true,
      },
      {
        crewId: '22222222-2222-4222-8222-222222222222',
        displayName: 'Alex Sailor',
        certifications: ['asa-101'],
        offshoreNm: 25,
      },
      // Duplicate crewId should still be deduplicated
      {
        crewId: '11111111-1111-4111-8111-111111111111',
        displayName: 'Alex Sailor',
        certifications: ['rya-yachtmaster'],
        offshoreNm: 3000,
      },
    ]);

    expect(suggestion.rankedCandidates).toHaveLength(2);
    expect(suggestion.rankedCandidates.map((c) => c.crewId)).toEqual([
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    ]);
    expect(suggestion.orderedNames).toEqual(['Alex Sailor', 'Alex Sailor']);

    const badTsAlignment = evaluateTravelWindowAlignment(
      {
        arrivalIata: 'SBA',
        arrivalAt: 'not-a-date',
        departureIata: null,
        departureAt: null,
      },
      SAMPLE_DEPART_WINDOW,
      SAMPLE_ARRIVE_WINDOW
    );
    expect(badTsAlignment.status).toBe('missing');
    expect(badTsAlignment.summary).toBe('Invalid flight timestamp format.');
    expect(badTsAlignment.summary).not.toBe('Flight schedule recorded.');
  });
});
