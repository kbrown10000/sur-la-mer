'use client';

export interface ServiceWorkerRegistrationResult {
  supported: boolean;
  registered: boolean;
  registration: ServiceWorkerRegistration | null;
}

export interface ServiceWorkerCacheUrlsResult {
  ok: boolean;
  cachedCount: number;
  failedUrls: string[];
}

const SW_MESSAGE_TIMEOUT_MS = 5000;

function isServiceWorkerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator
  );
}

/**
 * Registers `/sw.js` silently with zero console error noise so automated runtime
 * suites and private-browsing contexts degrade gracefully.
 */
export async function registerOfflineServiceWorker(): Promise<ServiceWorkerRegistrationResult> {
  if (!isServiceWorkerSupported()) {
    return { supported: false, registered: false, registration: null };
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    return {
      supported: true,
      registered: true,
      registration,
    };
  } catch {
    return {
      supported: true,
      registered: false,
      registration: null,
    };
  }
}

async function getActiveServiceWorkerTarget(): Promise<ServiceWorker | null> {
  if (!isServiceWorkerSupported()) return null;
  try {
    if (navigator.serviceWorker.controller) {
      return navigator.serviceWorker.controller;
    }
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing?.active) return existing.active;
    if (existing?.waiting) return existing.waiting;
    if (existing?.installing) return existing.installing;
    return null;
  } catch {
    return null;
  }
}

function sendMessageToWorker<T>(
  worker: ServiceWorker,
  message: Record<string, unknown>,
  fallback: T
): Promise<T> {
  if (typeof MessageChannel === 'undefined') {
    try {
      worker.postMessage(message);
    } catch {
      // Ignore postMessage failure
    }
    return Promise.resolve(fallback);
  }

  return new Promise<T>((resolve) => {
    const channel = new MessageChannel();
    let settled = false;

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, SW_MESSAGE_TIMEOUT_MS);

    channel.port1.onmessage = (event) => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve((event.data as T) ?? fallback);
      }
    };

    try {
      worker.postMessage(message, [channel.port2]);
    } catch {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(fallback);
      }
    }
  });
}

/**
 * Asks the active Service Worker to fetch and pin same-origin non-/api/ URLs
 * in its dedicated PACK_CACHE for zero-connectivity Starlink-Down use.
 */
export async function cacheUrlsInServiceWorker(
  urls: readonly string[]
): Promise<ServiceWorkerCacheUrlsResult> {
  const sanitized = Array.from(
    new Set(
      urls
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter(
          (u) =>
            u.length > 0 &&
            u.startsWith('/') &&
            !u.startsWith('//') &&
            !u.startsWith('/api/') &&
            u !== '/sw.js'
        )
    )
  );

  if (sanitized.length === 0) {
    return { ok: true, cachedCount: 0, failedUrls: [] };
  }

  let worker = await getActiveServiceWorkerTarget();
  if (!worker) {
    const regResult = await registerOfflineServiceWorker();
    worker =
      regResult.registration?.active ??
      regResult.registration?.waiting ??
      regResult.registration?.installing ??
      null;
  }

  if (!worker) {
    return { ok: false, cachedCount: 0, failedUrls: sanitized };
  }

  return sendMessageToWorker<ServiceWorkerCacheUrlsResult>(
    worker,
    { type: 'CACHE_OFFLINE_URLS', urls: sanitized },
    { ok: false, cachedCount: 0, failedUrls: sanitized }
  );
}

/**
 * Escape hatch for cockpit troubleshooting: clears all `slm-*` CacheStorage
 * entries and unregisters `/sw.js` registrations cleanly.
 */
export async function resetOfflineServiceWorkerAndCaches(): Promise<{
  clearedCaches: number;
  unregisteredWorkers: number;
}> {
  let clearedCaches = 0;
  let unregisteredWorkers = 0;

  try {
    const worker = await getActiveServiceWorkerTarget();
    if (worker) {
      await sendMessageToWorker(
        worker,
        { type: 'CLEAR_OFFLINE_CACHES' },
        { ok: false }
      );
    }
  } catch {
    // Continue with direct cache & registration cleanup
  }

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      const targets = keys.filter((k) => k.startsWith('slm-'));
      await Promise.all(targets.map((k) => window.caches.delete(k)));
      clearedCaches = targets.length;
    }
  } catch {
    // Ignore CacheStorage cleanup failure
  }

  try {
    if (isServiceWorkerSupported()) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        const unregistered = await reg.unregister();
        if (unregistered) {
          unregisteredWorkers += 1;
        }
      }
    }
  } catch {
    // Ignore unregister failure
  }

  return { clearedCaches, unregisteredWorkers };
}
