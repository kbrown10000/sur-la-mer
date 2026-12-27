'use client';

export interface ServiceWorkerRegistrationResult {
  supported: boolean;
  registered: boolean;
  registration: ServiceWorkerRegistration | null;
}

export interface ServiceWorkerCacheUrlsResult {
  ok: boolean;
  cachedCount: number;
  cachedAssetsCount?: number;
  failedUrls: string[];
}

const SW_MESSAGE_TIMEOUT_MS = 15000;
const MAX_CACHE_URLS = 24;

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

    const finish = (value: T) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        channel.port1.onmessage = null;
        channel.port1.close();
      } catch {
        // Ignore port close failure
      }
      resolve(value);
    };

    const timer = window.setTimeout(() => {
      finish(fallback);
    }, SW_MESSAGE_TIMEOUT_MS);

    channel.port1.onmessage = (event) => {
      finish((event.data as T) ?? fallback);
    };

    try {
      worker.postMessage(message, [channel.port2]);
    } catch {
      finish(fallback);
    }
  });
}

function normalizeClientCacheUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, 'https://local.invalid');
    if (parsed.origin !== 'https://local.invalid') return null;
    if (parsed.pathname === '/api' || parsed.pathname.startsWith('/api/')) {
      return null;
    }
    if (parsed.pathname === '/sw.js') return null;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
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
        .map((u) => normalizeClientCacheUrl(u))
        .filter((u): u is string => typeof u === 'string' && u.length > 0)
    )
  ).slice(0, MAX_CACHE_URLS);

  if (sanitized.length === 0) {
    return { ok: true, cachedCount: 0, cachedAssetsCount: 0, failedUrls: [] };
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
    return { ok: false, cachedCount: 0, cachedAssetsCount: 0, failedUrls: sanitized };
  }

  return sendMessageToWorker<ServiceWorkerCacheUrlsResult>(
    worker,
    { type: 'CACHE_OFFLINE_URLS', urls: sanitized },
    { ok: false, cachedCount: 0, cachedAssetsCount: 0, failedUrls: sanitized }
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
  let preExistingCacheNames: string[] = [];

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      preExistingCacheNames = keys.filter((k) => k.startsWith('slm-'));
    }
  } catch {
    // Ignore pre-clear count failure
  }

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
      const remainingKeys = await window.caches.keys();
      const remainingTargets = remainingKeys.filter((k) => k.startsWith('slm-'));
      await Promise.all(remainingTargets.map((k) => window.caches.delete(k)));
      const afterKeys = await window.caches.keys();
      const afterSet = new Set(afterKeys);
      const uniqueTargets = new Set([
        ...preExistingCacheNames,
        ...remainingTargets,
      ]);
      clearedCaches = Array.from(uniqueTargets).filter(
        (name) => !afterSet.has(name)
      ).length;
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
