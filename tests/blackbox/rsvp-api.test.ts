import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/rsvp/route';
import { GET } from '@/app/api/roster/route';
import { RosterListResponse, RsvpSubmissionResponse } from '@/types/rsvp';

describe('Black-Box: RSVP API & Public Roster Integration Tests', () => {
  beforeEach(() => {
    // Reset global store if needed
    if (globalThis.__surLaMerRosterStore) {
      globalThis.__surLaMerRosterStore = [];
    }
    if (globalThis.__surLaMerRateLimits) {
      globalThis.__surLaMerRateLimits.clear();
    }
  });

  const createPostRequest = (body: unknown, ip = '192.168.1.50'): NextRequest => {
    return new NextRequest('http://localhost:3000/api/rsvp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': ip,
      },
      body: JSON.stringify(body),
    });
  };

  const createGetRequest = (): NextRequest => {
    return new NextRequest('http://localhost:3000/api/roster', {
      method: 'GET',
    });
  };

  it('GET /api/roster returns 200 with seeded skipper entry in fallback mode', async () => {
    const res = await GET();
    expect(res.status).toBe(200);

    const json = (await res.json()) as RosterListResponse;
    expect(json.success).toBe(true);
    expect(json.count).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(json.entries)).toBe(true);

    const skipper = json.entries.find((e) => e.status === 'skipper');
    expect(skipper).toBeDefined();
    expect(skipper?.display_name).toContain('Jeff Burton & Kevin Brown');
    expect(skipper?.port_slugs).toHaveLength(12);
  });

  it('POST /api/rsvp accepts valid submission and returns 201 Created', async () => {
    const payload = {
      displayName: 'Captain Marcus Aurelius',
      email: 'marcus@stoicsailor.org',
      phone: '+1 555-0199',
      participationType: 'sail_leg',
      portSlugs: ['gibraltar', 'mallorca', 'amalfi-italy'],
      partySize: 2,
      sailingExperience: 'ocean_veteran',
      hypeNote: 'Setting sail through the Pillars of Hercules to Italy!',
      privateNotes: 'Experienced watch-keeper. Medical training completed.',
    };

    const req = createPostRequest(payload, '10.0.0.1');
    const res = await POST(req);
    expect(res.status).toBe(201);

    const json = (await res.json()) as RsvpSubmissionResponse;
    expect(json.success).toBe(true);
    expect(json.entry).toBeDefined();
    expect(json.entry?.display_name).toBe('Captain Marcus Aurelius');
    expect(json.entry?.port_slugs).toEqual(['gibraltar', 'mallorca', 'amalfi-italy']);
    expect(json.entry?.party_size).toBe(2);
    expect(json.entry?.status).toBe('interested');
  });

  it('Honeypot protection: drops bot submissions silently with 200 OK without inserting entry', async () => {
    const botPayload = {
      displayName: 'Spam Bot 3000',
      email: 'bot@spammer-network.xyz',
      participationType: 'both',
      portSlugs: ['santa-barbara'],
      partySize: 1,
      website: 'https://cheap-loans-and-crypto.biz',
      hypeNote: 'Buy crypto now!',
    };

    // Before submission: record roster count
    const beforeRes = await GET();
    const beforeJson = (await beforeRes.json()) as RosterListResponse;
    const initialCount = beforeJson.count;

    const req = createPostRequest(botPayload, '198.51.100.1');
    const res = await POST(req);

    // Must return 200 OK silent drop
    expect(res.status).toBe(200);
    const json = (await res.json()) as RsvpSubmissionResponse;
    expect(json.success).toBe(true);
    // Entry should NOT be returned to the bot
    expect(json.entry).toBeUndefined();

    // Verify roster count did NOT increase
    const afterRes = await GET();
    const afterJson = (await afterRes.json()) as RosterListResponse;
    expect(afterJson.count).toBe(initialCount);
    expect(afterJson.entries.some((e) => e.display_name === 'Spam Bot 3000')).toBe(false);
  });

  it('Rejects submissions with invalid email formats with 400 Bad Request', async () => {
    const invalidEmails = [
      'plainaddress',
      '#@%^%#$@#$@#.com',
      '@example.com',
      'Joe Smith <email@example.com>',
      'email.example.com',
      'email@example@example.com',
    ];

    for (const invalidEmail of invalidEmails) {
      const payload = {
        displayName: 'Test Sailor',
        email: invalidEmail,
        participationType: 'sail_leg',
        portSlugs: ['cabo-san-lucas'],
        partySize: 1,
      };

      const req = createPostRequest(payload, `10.1.1.${Math.floor(Math.random() * 200)}`);
      const res = await POST(req);
      expect(res.status).toBe(400);

      const json = (await res.json()) as RsvpSubmissionResponse;
      expect(json.success).toBe(false);
      expect(json.errors?.email).toBeDefined();
    }
  });

  it('Rejects submissions with missing mandatory fields with 400 Bad Request', async () => {
    // Missing displayName
    const reqNoName = createPostRequest({
      email: 'sailor@test.com',
      participationType: 'sail_leg',
      portSlugs: ['santa-barbara'],
      partySize: 1,
    }, '10.2.1.1');
    const resNoName = await POST(reqNoName);
    expect(resNoName.status).toBe(400);

    // Missing email
    const reqNoEmail = createPostRequest({
      displayName: 'Captain Jack',
      participationType: 'sail_leg',
      portSlugs: ['santa-barbara'],
      partySize: 1,
    }, '10.2.1.2');
    const resNoEmail = await POST(reqNoEmail);
    expect(resNoEmail.status).toBe(400);

    // Missing portSlugs
    const reqNoPorts = createPostRequest({
      displayName: 'Captain Jack',
      email: 'sailor@test.com',
      participationType: 'sail_leg',
      partySize: 1,
    }, '10.2.1.3');
    const resNoPorts = await POST(reqNoPorts);
    expect(resNoPorts.status).toBe(400);

    // Empty portSlugs array
    const reqEmptyPorts = createPostRequest({
      displayName: 'Captain Jack',
      email: 'sailor@test.com',
      participationType: 'sail_leg',
      portSlugs: [],
      partySize: 1,
    }, '10.2.1.4');
    const resEmptyPorts = await POST(reqEmptyPorts);
    expect(resEmptyPorts.status).toBe(400);

    // Invalid port slug
    const reqInvalidPort = createPostRequest({
      displayName: 'Captain Jack',
      email: 'sailor@test.com',
      participationType: 'sail_leg',
      portSlugs: ['non-existent-port-slug'],
      partySize: 1,
    }, '10.2.1.5');
    const resInvalidPort = await POST(reqInvalidPort);
    expect(resInvalidPort.status).toBe(400);
  });

  it('Enforces party size constraints (between 1 and 8)', async () => {
    for (const invalidSize of [0, -1, 9, 20]) {
      const payload = {
        displayName: 'Big Crew Group',
        email: 'crew@expedition.org',
        participationType: 'both',
        portSlugs: ['panama-san-blas'],
        partySize: invalidSize,
      };

      const req = createPostRequest(payload, `10.3.1.${invalidSize + 10}`);
      const res = await POST(req);
      expect(res.status).toBe(400);
    }
  });

  it('Handles malformed JSON request bodies gracefully with 400 Bad Request', async () => {
    const malformedReq = new NextRequest('http://localhost:3000/api/rsvp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: '{"invalidJson": [unclosed',
    });

    const res = await POST(malformedReq);
    expect(res.status).toBe(400);
    const json = (await res.json()) as RsvpSubmissionResponse;
    expect(json.success).toBe(false);
    expect(json.message).toContain('Invalid JSON');
  });

  it('STRICT PII ISOLATION: email, phone, and privateNotes are NEVER returned in GET /api/roster', async () => {
    const sensitiveEmail = 'super.secret.sailor.12345@private-domain.org';
    const sensitivePhone = '+1 (805) 555-8392';
    const sensitivePrivateNotes = 'CONFIDENTIAL_HEALTH_DATA: allergic to penicillin and shellfish; passport expiring soon.';

    const payload = {
      displayName: 'Confidential Watchstander',
      email: sensitiveEmail,
      phone: sensitivePhone,
      participationType: 'sail_leg' as const,
      portSlugs: ['horta-azores', 'gibraltar'] as const,
      partySize: 1,
      sailingExperience: 'coastal_sailor' as const,
      hypeNote: 'Public excitement note for everyone to see!',
      privateNotes: sensitivePrivateNotes,
    };

    // 1. Submit RSVP with confidential data
    const postReq = createPostRequest(payload, '172.16.0.42');
    const postRes = await POST(postReq);
    expect(postRes.status).toBe(201);

    // Verify the POST response itself returns only public RosterEntry (no email, phone, privateNotes)
    const postJson = (await postRes.json()) as RsvpSubmissionResponse;
    expect(postJson.entry).toBeDefined();
    const returnedEntry = postJson.entry as unknown as Record<string, unknown>;
    expect(returnedEntry.email).toBeUndefined();
    expect(returnedEntry.phone).toBeUndefined();
    expect(returnedEntry.private_notes).toBeUndefined();
    expect(returnedEntry.privateNotes).toBeUndefined();

    // 2. Fetch public roster
    const rosterRes = await GET();
    expect(rosterRes.status).toBe(200);

    const rosterText = await rosterRes.text();
    const rosterData = JSON.parse(rosterText) as RosterListResponse;

    // Check raw JSON string for absolute PII leakage absence
    expect(rosterText).not.toContain(sensitiveEmail);
    expect(rosterText).not.toContain(sensitivePhone);
    expect(rosterText).not.toContain(sensitivePrivateNotes);
    expect(rosterText).not.toContain('CONFIDENTIAL_HEALTH_DATA');

    // Check every single object returned in entries
    const allowedKeys = new Set([
      'id',
      'display_name',
      'participation_type',
      'port_slugs',
      'party_size',
      'sailing_experience',
      'hype_note',
      'status',
      'created_at',
    ]);

    for (const entry of rosterData.entries) {
      const keys = Object.keys(entry);
      for (const key of keys) {
        expect(allowedKeys.has(key)).toBe(true);
      }
      expect((entry as unknown as Record<string, unknown>).email).toBeUndefined();
      expect((entry as unknown as Record<string, unknown>).phone).toBeUndefined();
      expect((entry as unknown as Record<string, unknown>).privateNotes).toBeUndefined();
      expect((entry as unknown as Record<string, unknown>).private_notes).toBeUndefined();
    }

    // Public hype note should be visible
    const matchingEntry = rosterData.entries.find((e) => e.display_name === 'Confidential Watchstander');
    expect(matchingEntry).toBeDefined();
    expect(matchingEntry?.hype_note).toBe('Public excitement note for everyone to see!');
  });

  it('Rate Limiting: blocks after 5 requests from same IP in rate window with 429 Too Many Requests', async () => {
    const rateLimitedIp = '203.0.113.99';
    const validPayload = {
      displayName: 'Rapid Submitter',
      email: 'rapid@submit.com',
      participationType: 'port_visit',
      portSlugs: ['santa-barbara'],
      partySize: 1,
    };

    // First 5 submissions from this IP should succeed
    for (let i = 1; i <= 5; i++) {
      const req = createPostRequest({ ...validPayload, displayName: `Rapid Submitter ${i}` }, rateLimitedIp);
      const res = await POST(req);
      expect(res.status).toBe(201);
    }

    // 6th submission from same IP must be rate limited (429)
    const req6 = createPostRequest(validPayload, rateLimitedIp);
    const res6 = await POST(req6);
    expect(res6.status).toBe(429);

    const json6 = (await res6.json()) as RsvpSubmissionResponse;
    expect(json6.success).toBe(false);
    expect(json6.message).toContain('Rate limit exceeded');

    // Submissions from a different IP still succeed
    const reqDifferentIp = createPostRequest(validPayload, '203.0.113.100');
    const resDifferentIp = await POST(reqDifferentIp);
    expect(resDifferentIp.status).toBe(201);
  });
});
