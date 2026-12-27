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

const FORBIDDEN_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  'tolocalestring',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

export function isForbiddenOfflineKey(key: string): boolean {
  return typeof key === 'string' && FORBIDDEN_KEYS.has(key.toLowerCase());
}

function sanitizeOfflineInternal(
  value: unknown,
  seen: WeakSet<object>
): unknown {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return new Date(value.getTime());
  }
  if (seen.has(value)) {
    return undefined;
  }
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      const out: unknown[] = [];
      for (const item of value) {
        if (item !== null && typeof item === 'object' && seen.has(item)) {
          out.push(undefined);
        } else {
          out.push(sanitizeOfflineInternal(item, seen));
        }
      }
      return out;
    }
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenOfflineKey(key)) continue;
      if (val !== null && typeof val === 'object' && seen.has(val)) {
        continue;
      }
      clean[key] = sanitizeOfflineInternal(val, seen);
    }
    return clean;
  } finally {
    seen.delete(value);
  }
}

/**
 * Recursively strips prototype-pollution and object-magic keys (case-insensitive),
 * preserves `Date` instances, breaks circular back-edges safely, and returns a
 * clean clone safe for client hydration.
 */
export function sanitizeOfflineValue<T>(value: T): T {
  return sanitizeOfflineInternal(value, new WeakSet<object>()) as T;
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
        db.onclose = () => {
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

const fallbackMemoryStores: Partial<Record<OfflineStoreName, Map<string, unknown>>> = {};

function getFallbackMemoryMap<T>(storeName: OfflineStoreName): Map<string, T> {
  if (!fallbackMemoryStores[storeName]) {
    fallbackMemoryStores[storeName] = new Map<string, unknown>();
  }
  return fallbackMemoryStores[storeName] as Map<string, T>;
}

function runIdbRequest<R>(request: IDBRequest<R>): Promise<R> {
  return new Promise<R>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function waitForIdbTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () =>
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/**
 * Browser IndexedDB-backed store for `field_packs` or `write_queue`.
 * Awaits `tx.oncomplete` for durable writes, resets stale closed handles, and
 * falls back cleanly to an in-memory map without split-brain reads.
 */
export function createIndexedDbOfflineStore<T>(
  storeName: OfflineStoreName
): OfflineStoreAdapter<T> {
  const memoryFallback = getFallbackMemoryMap<T>(storeName);

  return {
    async get(key: string): Promise<T | null> {
      if (!key || isForbiddenOfflineKey(key)) return null;
      if (memoryFallback.has(key)) {
        const memVal = memoryFallback.get(key);
        return memVal === undefined ? null : sanitizeOfflineValue(memVal);
      }
      const db = await openOfflineDatabase();
      if (!db) return null;
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const raw = await runIdbRequest(store.get(key));
        if (raw === undefined || raw === null) return null;
        return sanitizeOfflineValue(raw as T);
      } catch {
        const memVal = memoryFallback.get(key);
        return memVal === undefined ? null : sanitizeOfflineValue(memVal);
      }
    },

    async put(key: string, value: T): Promise<void> {
      if (!key || isForbiddenOfflineKey(key)) return;
      const clean = sanitizeOfflineValue(value);
      const db = await openOfflineDatabase();
      if (!db) {
        memoryFallback.set(key, clean);
        return;
      }
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const txDone = waitForIdbTransaction(tx);
        store.put(clean, key);
        await txDone;
        // Remove any stale fallback shadow once IDB commit succeeds
        memoryFallback.delete(key);
      } catch {
        memoryFallback.set(key, clean);
      }
    },

    async delete(key: string): Promise<void> {
      if (!key || isForbiddenOfflineKey(key)) return;
      memoryFallback.delete(key);
      const db = await openOfflineDatabase();
      if (!db) {
        return;
      }
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const txDone = waitForIdbTransaction(tx);
        store.delete(key);
        await txDone;
      } catch {
        // Fallback map already removed above
      }
    },

    async getAll(): Promise<T[]> {
      const db = await openOfflineDatabase();
      if (!db) {
        return Array.from(memoryFallback.values()).map((entry) =>
          sanitizeOfflineValue(entry)
        );
      }
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const [keys, rows] = await Promise.all([
          runIdbRequest(store.getAllKeys()),
          runIdbRequest(store.getAll()),
        ]);
        const merged = new Map<string, T>();
        if (Array.isArray(rows)) {
          for (let i = 0; i < rows.length; i += 1) {
            const k =
              Array.isArray(keys) && keys[i] !== undefined
                ? String(keys[i])
                : `__row_${i}`;
            merged.set(k, sanitizeOfflineValue(rows[i] as T));
          }
        }
        for (const [k, v] of memoryFallback.entries()) {
          merged.set(k, sanitizeOfflineValue(v));
        }
        return Array.from(merged.values());
      } catch {
        return Array.from(memoryFallback.values()).map((entry) =>
          sanitizeOfflineValue(entry)
        );
      }
    },

    async clear(): Promise<void> {
      memoryFallback.clear();
      const db = await openOfflineDatabase();
      if (!db) {
        return;
      }
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const txDone = waitForIdbTransaction(tx);
        store.clear();
        await txDone;
      } catch {
        // Fallback map already cleared above
      }
    },
  };
}
