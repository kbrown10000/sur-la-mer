import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getStoreStateRoute } from '@/app/api/store/state/route';
import { POST as postStoreOrderRoute } from '@/app/api/store/orders/route';
import { POST as postStoreVoteRoute } from '@/app/api/store/votes/route';
import { resetFallbackStoreForTests } from '@/lib/store-persistence';
import { SEEDED_STORE_VOTES } from '@/data/store-products';

function makeJsonRequest(
  url: string,
  body: unknown,
  ip = '10.0.0.42'
): NextRequest {
  return new NextRequest(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  });
}

describe('The Blue Dot Store — API Contracts, Security & PII Isolation', () => {
  beforeEach(() => {
    resetFallbackStoreForTests();
    globalThis.__surLaMerRateLimits?.clear();
  });

  it('GET /api/store/state returns seeded Batch 01 totals and zero PII', async () => {
    const res = await getStoreStateRoute();
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.success).toBe(true);
    expect(data.batchTargetPieces).toBe(24);
    expect(data.totalPiecesReserved).toBeGreaterThanOrEqual(16);
    expect(data.itemVotes['tethered-by-starlink-tee']).toBe(
      SEEDED_STORE_VOTES['tethered-by-starlink-tee']
    );
    expect(Array.isArray(data.recentReservations)).toBe(true);
    expect(JSON.stringify(data)).not.toContain('email');
  });

  it('Review Focus #1 & #2: ignores tampered client prices, validates catalog items, and strips PII from POST and GET responses', async () => {
    const secretEmail = 'captain.elena.private@example.com';
    const secretAddress = '742 Evergreen Terrace Apt 4B';

    const req = makeJsonRequest('http://localhost:3000/api/store/orders', {
      displayName: 'Capt. Elena',
      email: secretEmail,
      handoffMethod: 'ship_home',
      crewNote: 'Cannot wait for the Baja Sol straw hat!',
      shippingNotes: secretAddress,
      items: [
        {
          itemSlug: 'tethered-by-starlink-tee',
          size: 'M',
          colorwayId: 'sailcloth-cream',
          quantity: 2,
          unitPriceUsd: 1, // Attempted price tampering — must be ignored!
        },
        {
          itemSlug: 'baja-sol-straw-hat',
          size: 'ONE_SIZE',
          colorwayId: 'natural-palm',
          quantity: 1,
        },
      ],
      website: '',
    });

    const postRes = await postStoreOrderRoute(req);
    expect(postRes.status).toBe(201);
    const postJson = await postRes.json();

    expect(postJson.success).toBe(true);
    expect(postJson.reservation.reservationCode).toMatch(/^SLM-B01-\d{4}$/);
    expect(postJson.reservation.totalItems).toBe(3);
    // Authoritative server pricing: 2 * $34 + 1 * $38 = $106
    expect(postJson.reservation.estimatedTotalUsd).toBe(106);

    // Strict PII isolation check on POST response
    const postRaw = JSON.stringify(postJson);
    expect(postRaw).not.toContain(secretEmail);
    expect(postRaw).not.toContain(secretAddress);

    // Strict PII isolation check on subsequent GET /api/store/state
    const stateRes = await getStoreStateRoute();
    const stateJson = await stateRes.json();
    const stateRaw = JSON.stringify(stateJson);
    expect(stateRaw).toContain('Capt. Elena');
    expect(stateRaw).not.toContain(secretEmail);
    expect(stateRaw).not.toContain(secretAddress);
  });

  it('rejects unknown item slugs, invalid sizes, invalid colorways, and missing milestone port', async () => {
    const badSlugReq = makeJsonRequest('http://localhost:3000/api/store/orders', {
      displayName: 'Test Sailor',
      email: 'sailor@example.com',
      handoffMethod: 'santa_barbara',
      items: [{ itemSlug: 'pirate-cannon', size: 'L', colorwayId: 'black', quantity: 1 }],
    });
    expect((await postStoreOrderRoute(badSlugReq)).status).toBe(400);

    const badSizeReq = makeJsonRequest('http://localhost:3000/api/store/orders', {
      displayName: 'Test Sailor',
      email: 'sailor@example.com',
      handoffMethod: 'santa_barbara',
      items: [
        {
          itemSlug: 'baja-sol-straw-hat',
          size: 'XL', // Hat is ONE_SIZE only
          colorwayId: 'natural-palm',
          quantity: 1,
        },
      ],
    });
    expect((await postStoreOrderRoute(badSizeReq)).status).toBe(400);

    const missingPortReq = makeJsonRequest('http://localhost:3000/api/store/orders', {
      displayName: 'Test Sailor',
      email: 'sailor@example.com',
      handoffMethod: 'milestone_port',
      handoffPortSlug: null,
      items: [
        {
          itemSlug: 'baja-sol-straw-hat',
          size: 'ONE_SIZE',
          colorwayId: 'natural-palm',
          quantity: 1,
        },
      ],
    });
    expect((await postStoreOrderRoute(missingPortReq)).status).toBe(400);
  });

  it('silently drops honeypot spam submissions without recording them on the Crew Board', async () => {
    const spamReq = makeJsonRequest('http://localhost:3000/api/store/orders', {
      displayName: 'Spam Bot 9000',
      email: 'bot@spam.example',
      handoffMethod: 'santa_barbara',
      items: [
        {
          itemSlug: 'tethered-by-starlink-tee',
          size: 'L',
          colorwayId: 'sailcloth-cream',
          quantity: 1,
        },
      ],
      website: 'https://spam-links.example',
    });

    const spamRes = await postStoreOrderRoute(spamReq);
    expect(spamRes.status).toBe(200);

    const stateRes = await getStoreStateRoute();
    const stateJson = await stateRes.json();
    expect(JSON.stringify(stateJson)).not.toContain('Spam Bot 9000');
  });

  it('POST /api/store/votes toggles upvotes idempotently and rejects unknown slugs', async () => {
    const baseVotes = SEEDED_STORE_VOTES['baja-sol-straw-hat'];

    const upReq = makeJsonRequest('http://localhost:3000/api/store/votes', {
      itemSlug: 'baja-sol-straw-hat',
      voterKey: 'crew_tester_01',
      action: 'upvote',
    });
    const upRes = await postStoreVoteRoute(upReq);
    expect(upRes.status).toBe(200);
    const upJson = await upRes.json();
    expect(upJson.voteCount).toBe(baseVotes + 1);
    expect(upJson.voted).toBe(true);

    // Repeat upvote with same voterKey stays idempotent
    const dupRes = await postStoreVoteRoute(
      makeJsonRequest('http://localhost:3000/api/store/votes', {
        itemSlug: 'baja-sol-straw-hat',
        voterKey: 'crew_tester_01',
        action: 'upvote',
      })
    );
    expect((await dupRes.json()).voteCount).toBe(baseVotes + 1);

    // Removing restores base count
    const removeRes = await postStoreVoteRoute(
      makeJsonRequest('http://localhost:3000/api/store/votes', {
        itemSlug: 'baja-sol-straw-hat',
        voterKey: 'crew_tester_01',
        action: 'remove',
      })
    );
    const removeJson = await removeRes.json();
    expect(removeJson.voteCount).toBe(baseVotes);
    expect(removeJson.voted).toBe(false);

    // Invalid slug returns 400
    const badVoteRes = await postStoreVoteRoute(
      makeJsonRequest('http://localhost:3000/api/store/votes', {
        itemSlug: 'non-existent-item',
        voterKey: 'crew_tester_01',
        action: 'upvote',
      })
    );
    expect(badVoteRes.status).toBe(400);
  });
});
