import { VoyageDispatch } from '@/types/logbook';
import { SEEDED_LOGBOOK_DISPATCHES } from '@/data/expedition-calendar';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import { parseFormattedCoords } from '@/lib/globe-geojson';

declare global {
  // eslint-disable-next-line no-var
  var __surLaMerLogbookStore: VoyageDispatch[] | undefined;
}

if (!globalThis.__surLaMerLogbookStore) {
  globalThis.__surLaMerLogbookStore = [];
}

function enrichDispatchGeo(dispatch: VoyageDispatch): VoyageDispatch {
  const hasCoords =
    typeof dispatch.lat === 'number' &&
    Number.isFinite(dispatch.lat) &&
    typeof dispatch.lon === 'number' &&
    Number.isFinite(dispatch.lon);
  const parsed = hasCoords ? null : parseFormattedCoords(dispatch.formattedCoords);
  return {
    ...dispatch,
    lat: hasCoords ? dispatch.lat : parsed?.lat,
    lon: hasCoords ? dispatch.lon : parsed?.lon,
    voyageId: dispatch.voyageId || FLAGSHIP_VOYAGE_ID,
  };
}

export function addFallbackLogbookDispatch(dispatch: VoyageDispatch): void {
  if (!globalThis.__surLaMerLogbookStore) {
    globalThis.__surLaMerLogbookStore = [];
  }
  globalThis.__surLaMerLogbookStore.unshift(enrichDispatchGeo(dispatch));
}

export function getFallbackLogbookDispatches(): VoyageDispatch[] {
  const custom = globalThis.__surLaMerLogbookStore || [];
  const map = new Map<string, VoyageDispatch>();

  for (const d of custom) {
    map.set(d.id, enrichDispatchGeo(d));
  }
  for (const d of SEEDED_LOGBOOK_DISPATCHES) {
    if (!map.has(d.id)) {
      map.set(d.id, enrichDispatchGeo(d));
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
  );
}

export function getNextLogNumber(): string {
  const all = getFallbackLogbookDispatches();
  const nextNum = all.length + 1;
  return `LOG #${String(nextNum).padStart(3, '0')}`;
}
