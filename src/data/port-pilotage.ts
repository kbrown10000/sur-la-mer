import { PACIFIC_PILOTAGE_DOSSIERS } from '@/data/port-pilotage-pacific';
import { ATLANTIC_PILOTAGE_DOSSIERS } from '@/data/port-pilotage-atlantic';
import {
  PortApproachPlan,
  PortPilotageDossier,
} from '@/types/pilotage';
import { CanonicalPortSlug, CANONICAL_PORT_SLUGS } from '@/types/ports';

/**
 * Combined pilotage dossiers across all 12 canonical milestones.
 */
export const PORT_PILOTAGE_DOSSIERS: Record<string, PortPilotageDossier> = {
  ...PACIFIC_PILOTAGE_DOSSIERS,
  ...ATLANTIC_PILOTAGE_DOSSIERS,
};

/**
 * Strictly typed dictionary mapping each CanonicalPortSlug to its pilotage dossier.
 */
export const PORT_PILOTAGE_BY_SLUG: Record<CanonicalPortSlug, PortPilotageDossier> =
  PORT_PILOTAGE_DOSSIERS as Record<CanonicalPortSlug, PortPilotageDossier>;

/**
 * Resolves a potentially aliased port slug to its canonical slug.
 * Supports common variations like 'azores' -> 'horta-azores'.
 */
function resolvePortSlug(slug: string): CanonicalPortSlug | undefined {
  if (!slug) return undefined;
  if (slug === 'azores') return 'horta-azores';
  if (CANONICAL_PORT_SLUGS.includes(slug as CanonicalPortSlug)) {
    return slug as CanonicalPortSlug;
  }
  return undefined;
}

/**
 * Retrieves the pilotage dossier for a given port slug.
 * Returns undefined if the port is not found.
 */
export function getPilotageDossier(slug: string): PortPilotageDossier | undefined {
  if (!slug) return undefined;
  const canonical = resolvePortSlug(slug);
  if (canonical && PORT_PILOTAGE_DOSSIERS[canonical]) {
    return PORT_PILOTAGE_DOSSIERS[canonical];
  }
  return PORT_PILOTAGE_DOSSIERS[slug];
}

/**
 * Strictly typed accessor matching SPEC.md Section 6.1.
 * Throws an informative error if an unknown slug is provided.
 */
export function getPortPilotage(slug: CanonicalPortSlug | string): PortPilotageDossier {
  const dossier = getPilotageDossier(slug);
  if (!dossier) {
    throw new Error(`Pilotage dossier not found for port slug '${slug}'.`);
  }
  return dossier;
}

/**
 * Retrieves a specific approach plan for a port, or defaults to the primary approach.
 * Returns undefined if the port dossier is not found.
 */
export function getApproachPlan(
  slug: string,
  approachId?: string
): PortApproachPlan | undefined {
  const dossier = getPilotageDossier(slug);
  if (!dossier || !dossier.approaches || dossier.approaches.length === 0) {
    return undefined;
  }

  if (!approachId) {
    return dossier.approaches[0];
  }

  // Exact ID match
  const exact = dossier.approaches.find((a) => a.id === approachId);
  if (exact) return exact;

  // Prefix / substring match for ergonomic lookup (e.g. 'highbourne-cut' -> 'highbourne-cut-inbound')
  const fuzzy = dossier.approaches.find(
    (a) => a.id.startsWith(approachId) || approachId.startsWith(a.id)
  );
  if (fuzzy) return fuzzy;

  // Fallback to primary approach if not matched
  return dossier.approaches[0];
}

/**
 * Strictly typed accessor for approach plans matching SPEC.md Section 6.1.
 */
export function getPortApproach(
  slug: CanonicalPortSlug | string,
  approachId?: string
): PortApproachPlan {
  const plan = getApproachPlan(slug, approachId);
  if (!plan) {
    throw new Error(`Approach plan not found for port '${slug}' (approachId: '${approachId}').`);
  }
  return plan;
}

/**
 * Returns all registered pilotage dossiers as an array.
 */
export function getAllPilotageDossiers(): PortPilotageDossier[] {
  return CANONICAL_PORT_SLUGS.map((slug) => PORT_PILOTAGE_BY_SLUG[slug]);
}

/**
 * Returns all approach plans across all registered ports (expected: 17 total).
 */
export function getAllApproachPlans(): Array<{
  portSlug: CanonicalPortSlug;
  approach: PortApproachPlan;
}> {
  const result: Array<{
    portSlug: CanonicalPortSlug;
    approach: PortApproachPlan;
  }> = [];

  for (const slug of CANONICAL_PORT_SLUGS) {
    const dossier = PORT_PILOTAGE_BY_SLUG[slug];
    if (dossier && dossier.approaches) {
      for (const approach of dossier.approaches) {
        result.push({ portSlug: slug, approach });
      }
    }
  }

  return result;
}
