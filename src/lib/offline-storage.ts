export const OFFLINE_DB_NAME = 'sur-la-mer-offline-v1';
export const OFFLINE_DB_VERSION = 1;

export type OfflineStoreName = 'field_packs' | 'write_queue';

export interface OfflineStoreAdapter<T> {
  get(key: string): Promise<T | null>;
  put(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  getAll(): Promise<T[]>;
  clear(): Promise<void>;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isForbiddenOfflineKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Recursively strips prototype-pollution keys (`__proto__`, `constructor`, `prototype`)
 * and returns a clean plain clone safe for client hydration.
 */
export function sanitizeOfflineValue<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeOfflineValue(item)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (isForbiddenOfflineKey(key)) continue;
    clean[key] = sanitizeOfflineValue(val);
  }
  return clean as T;
}

export function getUtf8ByteSize(value: unknown): number {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  if (!serialized) return 0;
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(serialized).byteLength;
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.byteLength(serialized, 'utf8');
  }
  return serialized.length * 2;
}

/**
 * Node-testable & private-browsing fallback key-value store implementing
 * `OfflineStoreAdapter<T>` in memory with prototype-pollution protection.
 */
export function createMemoryOfflineStore<T>(): OfflineStoreAdapter<T> {
  const map = new Map<string, T>();

  return {
    async get(key: string): Promise<T | null> {
      if (!key || isForbiddenOfflineKey(key)) return null;
      const found = map.get(key);
      return found === undefined ? null : sanitizeOfflineValue(found);
    },
    async put(key: string, value: T): Promise<void> {
      if (!key || isForbiddenOfflineKey(key)) return;
      map.set(key, sanitizeOfflineValue(value));
    },
    async delete(key: string): Promise<void> {
      if (!key || isForbiddenOfflineKey(key)) return;
      map.delete(key);
    },
    async getAll(): Promise<T[]> {
      return Array.from(map.values()).map((entry) => sanitizeOfflineValue(entry));
    },
    async clear(): Promise<void> {
      map.clear();
    },
  };
}

function hasIndexedDbSupport(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined' && window.indexedDB !== null;
  } catch {
    return false;
  }
}

let sharedDbPromise: Promise<IDBDatabase | null> | null = null;

function openOfflineDatabase(): Promise<IDBDatabase | null> {
  if (!hasIndexedDbSupport()) {
    return Promise.resolve(null);
  }
  if (sharedDbPromise) {
    return sharedDbPromise;
  }

  sharedDbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('field_packs')) {
          db.createObjectStore('field_packs');
        }
        if (!db.objectStoreNames.contains('write_queue')) {
          db.createObjectStore('write_queue');
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          sharedDbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        sharedDbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        sharedDbPromise = null;
        resolve(null);
      };
    } catch {
      sharedDbPromise = null;
      resolve(null);
    }
  });

  return sharedDbPromise;
}

const fallbackMemoryStores: Partial<Record<OfflineStoreName, OfflineStoreAdapter<unknown>>> = {};

function getFallbackMemoryStore<T>(storeName: OfflineStoreName): OfflineStoreAdapter<T> {
  if (!fallbackMemoryStores[storeName]) {
    fallbackMemoryStores[storeName] = createMemoryOfflineStore<unknown>();
  }
  return fallbackMemoryStores[storeName] as OfflineStoreAdapter<T>;
}

function runIdbRequest<R>(request: IDBRequest<R>): Promise<R> {
  return new Promise<R>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

/**
 * Browser IndexedDB-backed store for `field_packs` or `write_queue`.
 * Automatically falls back to an in-memory store in Node/SSR or restricted
 * private-browsing contexts without throwing or logging console errors.
 */
export function createIndexedDbOfflineStore<T>(
  storeName: OfflineStoreName
): OfflineStoreAdapter<T> {
  const memoryFallback = getFallbackMemoryStore<T>(storeName);

  return {
    async get(key: string): Promise<T | null> {
      if (!key || isForbiddenOfflineKey(key)) return null;
      const db = await openOfflineDatabase();
      if (!db) return memoryFallback.get(key);
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const raw = await runIdbRequest(store.get(key));
        if (raw === undefined || raw === null) return null;
        return sanitizeOfflineValue(raw as T);
      } catch {
        return memoryFallback.get(key);
      }
    },

    async put(key: string, value: T): Promise<void> {
      if (!key || isForbiddenOfflineKey(key)) return;
      const clean = sanitizeOfflineValue(value);
      const db = await openOfflineDatabase();
      if (!db) {
        await memoryFallback.put(key, clean);
        return;
      }
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        await runIdbRequest(store.put(clean, key));
      } catch {
        await memoryFallback.put(key, clean);
      }
    },

    async delete(key: string): Promise<void> {
      if (!key || isForbiddenOfflineKey(key)) return;
      const db = await openOfflineDatabase();
      if (!db) {
        await memoryFallback.delete(key);
        return;
      }
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        await runIdbRequest(store.delete(key));
      } catch {
        await memoryFallback.delete(key);
      }
    },

    async getAll(): Promise<T[]> {
      const db = await openOfflineDatabase();
      if (!db) return memoryFallback.getAll();
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const rows = await runIdbRequest(store.getAll());
        if (!Array.isArray(rows)) return [];
        return rows.map((entry) => sanitizeOfflineValue(entry as T));
      } catch {
        return memoryFallback.getAll();
      }
    },

    async clear(): Promise<void> {
      const db = await openOfflineDatabase();
      if (!db) {
        await memoryFallback.clear();
        return;
      }
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        await runIdbRequest(store.clear());
      } catch {
        await memoryFallback.clear();
      }
    },
  };
}
