import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import CrewWelcomeBriefClient from '@/components/join/CrewWelcomeBriefClient';
import {
  CURATED_VOYAGE_PRESETS,
  getVariantScenarioById,
  resolveKnownVoyageById,
} from '@/data/network/voyage-presets';
import { buildSocialMetadata } from '@/lib/social-metadata';
import type { VoyageScenario } from '@/types/routing';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Crew Welcome & Packing Brief | S/V Sur La Mer',
  ogTitle: 'Crew Welcome & Packing Brief — S/V Sur La Mer',
  description:
    'Printable crew welcome guide, IATA airport transfer notes, Sun Odyssey 49 cabin & Starlink orientation, soft-duffel offshore packing checklist, and watch etiquette for S/V Sur La Mer.',
  ogDescription:
    'Printable crew onboarding brief and soft-duffel offshore packing checklist for S/V Sur La Mer.',
  path: '/join/brief',
  imagePath: '/og/join.jpg',
  imageAlt: 'Crew Welcome & Packing Brief — S/V Sur La Mer',
});

function pickFirst(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (Array.isArray(value) && value.length > 0) {
    return value[0]?.trim() || null;
  }
  return null;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveInitialBriefScenario(rawVoyage: string | null): {
  scenario: VoyageScenario;
  requestedVoyageId: string | null;
  isUnresolvedSavedUuid: boolean;
} {
  if (rawVoyage) {
    const known =
      resolveKnownVoyageById(rawVoyage) ?? getVariantScenarioById(rawVoyage);
    if (known) {
      return {
        scenario: known,
        requestedVoyageId: known.id,
        isUnresolvedSavedUuid: false,
      };
    }
    return {
      scenario: CURATED_VOYAGE_PRESETS[0],
      requestedVoyageId: rawVoyage,
      isUnresolvedSavedUuid: UUID_REGEX.test(rawVoyage),
    };
  }
  return {
    scenario: CURATED_VOYAGE_PRESETS[0],
    requestedVoyageId: CURATED_VOYAGE_PRESETS[0].id,
    isUnresolvedSavedUuid: false,
  };
}

export default async function CrewWelcomeBriefPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await props.searchParams;
  const rawVoyage =
    pickFirst(searchParams.voyage) ?? pickFirst(searchParams.scenario);
  const rawLeg = pickFirst(searchParams.leg);

  const { scenario, requestedVoyageId, isUnresolvedSavedUuid } =
    resolveInitialBriefScenario(rawVoyage);
  const parsedLeg =
    rawLeg && /^\d{1,2}$/.test(rawLeg) ? Number.parseInt(rawLeg, 10) : 1;
  const maxLeg = isUnresolvedSavedUuid
    ? 30
    : Math.max(1, scenario.corridorRefs.length);
  const clampedLeg = Math.max(1, Math.min(maxLeg, parsedLeg));

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] p-8 font-mono text-xs">
          Preparing printable crew welcome brief…
        </div>
      }
    >
      <CrewWelcomeBriefClient
        initialScenario={scenario}
        requestedVoyageId={requestedVoyageId}
        initialLegNumber={clampedLeg}
      />
    </Suspense>
  );
}
