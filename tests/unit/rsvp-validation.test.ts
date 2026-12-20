import { describe, it, expect } from 'vitest';
import { RsvpSubmissionSchema } from '@/lib/rsvp-schema';
import { GET as getRoster } from '@/app/api/roster/route';
import { POST as postRsvp } from '@/app/api/rsvp/route';
import { NextRequest } from 'next/server';

describe('RSVP Submission Schema Validation', () => {
  const validSubmission = {
    displayName: 'Elena Rostova',
    email: 'elena@example.com',
    phone: '+1 (555) 234-5678',
    participationType: 'sail_leg' as const,
    portSlugs: ['panama-san-blas', 'grand-cayman'],
    partySize: 2,
    sailingExperience: 'ocean_veteran' as const,
    hypeNote: 'Ready to cross the Caribbean and take the helm!',
    privateNotes: 'Dietary preference: vegetarian. Off-grid solar engineer.',
    website: '',
  };

  it('accepts a fully filled, valid submission', () => {
    const result = RsvpSubmissionSchema.safeParse(validSubmission);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.displayName).toBe('Elena Rostova');
      expect(result.data.portSlugs).toEqual(['panama-san-blas', 'grand-cayman']);
      expect(result.data.partySize).toBe(2);
    }
  });

  it('accepts minimal submission without optional fields', () => {
    const minimal = {
      displayName: 'Captain Dave',
      email: 'dave@oceansail.org',
      participationType: 'port_visit',
      portSlugs: ['santa-barbara'],
      partySize: 1,
    };
    const result = RsvpSubmissionSchema.safeParse(minimal);
    expect(result.success).toBe(true);
  });

  it('coerces string party sizes to integers', () => {
    const stringParty = {
      ...validSubmission,
      partySize: '4',
    };
    const result = RsvpSubmissionSchema.safeParse(stringParty);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.partySize).toBe(4);
    }
  });

  it('rejects invalid email formats', () => {
    const invalidEmails = [
      'not-an-email',
      'user@',
      '@domain.com',
      'user@domain',
      'spaces in email@domain.com',
    ];

    for (const email of invalidEmails) {
      const result = RsvpSubmissionSchema.safeParse({
        ...validSubmission,
        email,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes('email'))).toBe(true);
      }
    }
  });

  it('rejects short or empty display names', () => {
    const shortNames = ['', ' ', 'A'];
    for (const displayName of shortNames) {
      const result = RsvpSubmissionSchema.safeParse({
        ...validSubmission,
        displayName,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes('displayName'))).toBe(true);
      }
    }
  });

  it('rejects overly long display names (>60 chars)', () => {
    const longName = 'A'.repeat(61);
    const result = RsvpSubmissionSchema.safeParse({
      ...validSubmission,
      displayName: longName,
    });
    expect(result.success).toBe(false);
  });

  it('rejects party sizes less than 1 or greater than 8', () => {
    const outOfRange = [0, -1, 9, 15];
    for (const partySize of outOfRange) {
      const result = RsvpSubmissionSchema.safeParse({
        ...validSubmission,
        partySize,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes('partySize'))).toBe(true);
      }
    }
  });

  it('rejects non-canonical port slugs', () => {
    const invalidPorts = [
      ['hawaii'],
      ['atlantis'],
      ['panama-san-blas', 'fake-port'],
      [],
    ];

    for (const portSlugs of invalidPorts) {
      const result = RsvpSubmissionSchema.safeParse({
        ...validSubmission,
        portSlugs,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes('portSlugs'))).toBe(true);
      }
    }
  });

  it('accepts all 12 canonical port slugs', () => {
    const canonical = [
      'santa-barbara',
      'cabo-san-lucas',
      'zihuatanejo',
      'costa-rica',
      'panama-san-blas',
      'grand-cayman',
      'exuma-cays',
      'bermuda',
      'horta-azores',
      'gibraltar',
      'mallorca',
      'amalfi-italy',
    ];

    const result = RsvpSubmissionSchema.safeParse({
      ...validSubmission,
      portSlugs: canonical,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.portSlugs.length).toBe(12);
    }
  });

  it('rejects invalid participation types', () => {
    const result = RsvpSubmissionSchema.safeParse({
      ...validSubmission,
      participationType: 'cargo_shipment',
    });
    expect(result.success).toBe(false);
  });

  it('flags honeypot spam when website field contains characters', () => {
    const spamSubmission = {
      ...validSubmission,
      website: 'https://spambot-promo.com',
    };
    const result = RsvpSubmissionSchema.safeParse(spamSubmission);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('website'))).toBe(true);
    }
  });

  it('allows honeypot to be undefined or empty string', () => {
    const emptyHoneypot = {
      ...validSubmission,
      website: '',
    };
    expect(RsvpSubmissionSchema.safeParse(emptyHoneypot).success).toBe(true);

    const undefinedHoneypot = {
      ...validSubmission,
    };
    delete (undefinedHoneypot as Record<string, unknown>).website;
    expect(RsvpSubmissionSchema.safeParse(undefinedHoneypot).success).toBe(true);
  });

  it('enforces hype note character limit (<= 280)', () => {
    const longNote = 'A'.repeat(281);
    const result = RsvpSubmissionSchema.safeParse({
      ...validSubmission,
      hypeNote: longNote,
    });
    expect(result.success).toBe(false);

    const validNote = 'A'.repeat(280);
    const validResult = RsvpSubmissionSchema.safeParse({
      ...validSubmission,
      hypeNote: validNote,
    });
    expect(validResult.success).toBe(true);
  });
});

describe('RSVP & Roster Route Handlers (API Integration)', () => {
  it('GET /api/roster returns seeded skipper entry with zero PII', async () => {
    const res = await getRoster();
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.entries.length).toBeGreaterThanOrEqual(1);

    // Verify non-PII compliance: no email, phone, or private notes in any entry
    for (const entry of data.entries) {
      expect(entry.id).toBeDefined();
      expect(entry.display_name).toBeDefined();
      expect(entry.participation_type).toBeDefined();
      expect(entry.port_slugs).toBeDefined();
      expect(entry.party_size).toBeGreaterThanOrEqual(1);

      // PII must never be present
      expect((entry as Record<string, unknown>).email).toBeUndefined();
      expect((entry as Record<string, unknown>).phone).toBeUndefined();
      expect((entry as Record<string, unknown>).private_notes).toBeUndefined();
    }
  });

  it('POST /api/rsvp accepts valid submission in fallback mode and adds to roster', async () => {
    const req = new NextRequest('http://localhost:3000/api/rsvp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '192.168.1.10',
      },
      body: JSON.stringify({
        displayName: 'Matteo Rossi',
        email: 'matteo@amalfi.it',
        phone: '+39 089 123456',
        participationType: 'port_visit',
        portSlugs: ['amalfi-italy'],
        partySize: 2,
        sailingExperience: 'land_lover',
        hypeNote: 'Waiting for you at the dock in Positano with limoncello!',
        privateNotes: 'Local slip reserved.',
        website: '',
      }),
    });

    const res = await postRsvp(req);
    expect(res.status).toBe(201);

    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.entry).toBeDefined();
    expect(data.entry.display_name).toBe('Matteo Rossi');
    expect(data.entry.port_slugs).toEqual(['amalfi-italy']);
    expect(data.entry.party_size).toBe(2);

    // Verify PII is not exposed in the returned entry
    expect((data.entry as Record<string, unknown>).email).toBeUndefined();
    expect((data.entry as Record<string, unknown>).phone).toBeUndefined();

    // Verify GET /api/roster now contains Matteo Rossi
    const rosterRes = await getRoster();
    const rosterData = await rosterRes.json();
    const found = rosterData.entries.find((e: { display_name: string }) => e.display_name === 'Matteo Rossi');
    expect(found).toBeDefined();
  });

  it('POST /api/rsvp silently drops honeypot spam with 200 OK without adding to roster', async () => {
    const req = new NextRequest('http://localhost:3000/api/rsvp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '192.168.1.20',
      },
      body: JSON.stringify({
        displayName: 'Spambot 9000',
        email: 'bot@spam.com',
        participationType: 'sail_leg',
        portSlugs: ['santa-barbara'],
        partySize: 1,
        website: 'https://viagra-seo-spam.com',
      }),
    });

    const res = await postRsvp(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.success).toBe(true);

    // Verify Spambot was NOT added to the roster
    const rosterRes = await getRoster();
    const rosterData = await rosterRes.json();
    const found = rosterData.entries.find((e: { display_name: string }) => e.display_name === 'Spambot 9000');
    expect(found).toBeUndefined();
  });

  it('POST /api/rsvp returns 400 Bad Request on invalid payload', async () => {
    const req = new NextRequest('http://localhost:3000/api/rsvp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '192.168.1.30',
      },
      body: JSON.stringify({
        displayName: '', // invalid: min 2 chars
        email: 'invalid-email', // invalid email
        participationType: 'space_flight', // invalid enum
        portSlugs: [], // invalid: min 1
        partySize: 20, // invalid: max 8
      }),
    });

    const res = await postRsvp(req);
    expect(res.status).toBe(400);

    const data = await res.json();
    expect(data.success).toBe(false);
    expect(data.errors).toBeDefined();
  });
});
