import { VoyageDispatch } from '@/types/logbook';
import { SEEDED_LOGBOOK_DISPATCHES } from '@/data/expedition-calendar';

declare global {
  // eslint-disable-next-line no-var
  var __surLaMerLogbookStore: VoyageDispatch[] | undefined;
}

if (!globalThis.__surLaMerLogbookStore) {
  globalThis.__surLaMerLogbookStore = [];
}

export function addFallbackLogbookDispatch(dispatch: VoyageDispatch): void {
  if (!globalThis.__surLaMerLogbookStore) {
    globalThis.__surLaMerLogbookStore = [];
  }
  globalThis.__surLaMerLogbookStore.unshift(dispatch);
}

export function getFallbackLogbookDispatches(): VoyageDispatch[] {
  const custom = globalThis.__surLaMerLogbookStore || [];
  const map = new Map<string, VoyageDispatch>();

  for (const d of custom) {
    map.set(d.id, d);
  }
  for (const d of SEEDED_LOGBOOK_DISPATCHES) {
    if (!map.has(d.id)) {
      map.set(d.id, d);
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
