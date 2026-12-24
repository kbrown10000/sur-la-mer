import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import {
  KEVIN_INVITE_ATTRIBUTION,
  KEVIN_INVITE_QUOTE_TEXT,
  KEVIN_INVITE_VOYAGE_TAGLINE,
  buildInviteShareText,
  resolveShareOrigin,
} from '@/lib/invite-quote';

const rootDir = path.resolve(__dirname, '../..');

describe('Kevin Invite Quote & Share Helper', () => {
  it('preserves Kevin Brown’s approved invitation quote verbatim', () => {
    expect(KEVIN_INVITE_QUOTE_TEXT).toBe(
      'The longer life runs, the easier it is to drift—like a poorly prompted agentic session whose original why gets buried under providing, climbing, and whatever addiction catches you: drugs, work, running, Facebook. This voyage is an invitation to old friends—my ocean people. The blue dot has gravity. Come sail a leg, and reconnect with each other, the ocean, and nature.'
    );
    expect(KEVIN_INVITE_ATTRIBUTION).toBe('Kevin Brown');
  });

  it('falls back to the canonical production URL for localhost or non-https origins', () => {
    expect(resolveShareOrigin('http://localhost:3000')).toBe(
      'https://sur-la-mer-teal.vercel.app'
    );
    expect(resolveShareOrigin('https://surlamer.voyage/')).toBe(
      'https://surlamer.voyage'
    );
  });

  it('formats a paste-ready invitation text with quote, attribution, tagline, and URL', () => {
    const shareText = buildInviteShareText({
      origin: 'https://sur-la-mer-teal.vercel.app',
    });

    expect(shareText).toContain(`“${KEVIN_INVITE_QUOTE_TEXT}”`);
    expect(shareText).toContain(`— ${KEVIN_INVITE_ATTRIBUTION}`);
    expect(shareText).toContain(KEVIN_INVITE_VOYAGE_TAGLINE);
    expect(shareText.endsWith('https://sur-la-mer-teal.vercel.app')).toBe(true);
  });

  it('appends targeted milestone or leg invite paths cleanly', () => {
    const shareText = buildInviteShareText({
      origin: 'https://sur-la-mer-teal.vercel.app',
      path: '/join?port=cabo-san-lucas',
    });

    expect(
      shareText.endsWith(
        'https://sur-la-mer-teal.vercel.app/join?port=cabo-san-lucas'
      )
    ).toBe(true);
  });

  it('renders KevinInviteQuote in both the homepage manifesto and /join', () => {
    const manifestoSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/home/BlueDotManifesto.tsx'),
      'utf8'
    );
    const joinSrc = fs.readFileSync(
      path.join(rootDir, 'src/app/join/page.tsx'),
      'utf8'
    );

    expect(manifestoSrc).toContain('<KevinInviteQuote');
    expect(joinSrc).toContain('<KevinInviteQuote');
  });
});
