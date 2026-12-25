import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getLegHostsRoute, POST as postLegHostRoute } from '@/app/api/legs/hosts/route';
import { resetFallbackLegHostsForTests } from '@/lib/leg-hosts-store';
import { buildHostedLegShareMessage, SEEDED_LEG_HOSTS } from '@/data/leg-hosts';

function makePostRequest(body: unknown, ip = '10.0.0.88'): NextRequest {
  return new NextRequest('http://localhost:3000/api/legs/hosts', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  });
}

describe('Hosted / Sponsored Legs & Bots at Work Colleague Leg API', () => {
  beforeEach(() => {
    resetFallbackLegHostsForTests();
    globalThis.__surLaMerRateLimits?.clear();
  });

  it('GET /api/legs/hosts returns pre-seeded Leg 6 Family and Leg 10 Bots at Work Colleague hosts with zero PII', async () => {
    const res = await getLegHostsRoute();
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.success).toBe(true);
    expect(data.hosts.length).toBeGreaterThanOrEqual(SEEDED_LEG_HOSTS.length);

    const leg6 = data.hosts.find((h: { legNumber: number }) => h.legNumber === 6);
    expect(leg6?.theme).toBe('family');
    expect(leg6?.title).toContain('Exumas');

    const leg10 = data.hosts.find((h: { legNumber: number }) => h.legNumber === 10);
    expect(leg10?.theme).toBe('colleagues-bots');
    expect(leg10?.title).toContain('Bots at Work');
    expect(JSON.stringify(data)).not.toContain('email');
  });

  it('POST /api/legs/hosts sponsors an open leg and strictly isolates private email from public responses', async () => {
    const privateEmail = 'sharla.private.host@example.com';

    const postRes = await postLegHostRoute(
      makePostRequest({
        legNumber: 2,
        hostName: 'Sharla & Friends',
        email: privateEmail,
        theme: 'friends',
        title: 'Zihuatanejo Sun & Surf Reunion',
        tagline: 'Come meet us in Playa La Ropa for warm water, tacos, and sunset cocktails!',
        website: '',
      })
    );

    expect(postRes.status).toBe(201);
    const postJson = await postRes.json();
    expect(postJson.success).toBe(true);
    expect(postJson.host.legNumber).toBe(2);
    expect(postJson.host.hostName).toBe('Sharla & Friends');
    expect(JSON.stringify(postJson)).not.toContain(privateEmail);

    const getRes = await getLegHostsRoute();
    const getJson = await getRes.json();
    const raw = JSON.stringify(getJson);
    expect(raw).toContain('Zihuatanejo Sun & Surf Reunion');
    expect(raw).not.toContain(privateEmail);
  });

  it('rejects out-of-range leg numbers and invalid payloads, and silently drops honeypot spam', async () => {
    const badLegRes = await postLegHostRoute(
      makePostRequest({
        legNumber: 99,
        hostName: 'Test Host',
        email: 'host@example.com',
        theme: 'family',
        title: 'Invalid Leg',
        tagline: 'Should fail validation cleanly.',
      })
    );
    expect(badLegRes.status).toBe(400);

    const spamRes = await postLegHostRoute(
      makePostRequest({
        legNumber: 3,
        hostName: 'Spammer Corp',
        email: 'spam@bot.example',
        theme: 'friends',
        title: 'Spam Leg',
        tagline: 'Spammy invite link',
        website: 'https://evil-spam.example',
      })
    );
    expect(spamRes.status).toBe(200);

    const stateJson = await (await getLegHostsRoute()).json();
    expect(JSON.stringify(stateJson)).not.toContain('Spammer Corp');
  });

  it('builds a clean shareable invite message pointing to /join?leg=<N>', () => {
    const botsHost = SEEDED_LEG_HOSTS.find((h) => h.legNumber === 10)!;
    const msg = buildHostedLegShareMessage(botsHost, 'https://sur-la-mer-teal.vercel.app');
    expect(msg).toContain('Bots at Work');
    expect(msg).toContain('https://sur-la-mer-teal.vercel.app/join?leg=10');
  });
});
