/* S/V Sur La Mer — Guardrailed Offline Cockpit Service Worker
 * Invariants:
 * 1. GET requests only (never intercepts POST/PUT/PATCH/DELETE).
 * 2. Same-origin requests only (never intercepts external tiles/APIs/CDNs).
 * 3. Never intercepts /api/* endpoints.
 * 4. Network-first with cache fallback for navigations & static chunks so
 *    deploys and automated tests always receive fresh bundles when online.
 * 5. Resilient install precaching via Promise.allSettled (never rejects install).
 */

const SHELL_CACHE = 'slm-app-shell-v1';
const PACK_CACHE = 'slm-offline-packs-v1';
const ALLOWED_CACHES = [SHELL_CACHE, PACK_CACHE];
const STATIC_PRECACHE_URLS = [
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

function isCacheableStaticPath(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/maplibre-gl-worker.js' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/icon.svg' ||
    pathname === '/apple-icon.png' ||
    pathname === '/favicon.ico'
  );
}

function normalizeSameOriginSafePath(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin !== self.location.origin) return null;
    if (parsed.pathname.startsWith('/api/')) return null;
    if (parsed.pathname === '/sw.js') return null;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(SHELL_CACHE);
        await Promise.allSettled(
          STATIC_PRECACHE_URLS.map(async (assetUrl) => {
            const response = await fetch(assetUrl, { cache: 'no-cache' });
            if (response && response.ok && response.type === 'basic') {
              await cache.put(assetUrl, response.clone());
            }
          })
        );
      } catch {
        // Resilient install: never reject on transient offline/cache failure
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => key.startsWith('slm-') && !ALLOWED_CACHES.includes(key))
            .map((key) => caches.delete(key))
        );
      } catch {
        // Ignore cache cleanup failures
      }
      await self.clients.claim();
    })()
  );
});

async function matchOfflineFallback(request, pathname) {
  const packCache = await caches.open(PACK_CACHE);
  const exactPack = await packCache.match(request);
  if (exactPack) return exactPack;

  const shellCache = await caches.open(SHELL_CACHE);
  const exactShell = await shellCache.match(request);
  if (exactShell) return exactShell;

  if (request.mode === 'navigate') {
    const pathOnlyPack = await packCache.match(pathname);
    if (pathOnlyPack) return pathOnlyPack;

    const pathOnlyShell = await shellCache.match(pathname);
    if (pathOnlyShell) return pathOnlyShell;

    const fallbackPaths = ['/voyages/dossier', '/voyages', '/logbook', '/'];
    for (const candidate of fallbackPaths) {
      const hitPack = await packCache.match(candidate);
      if (hitPack) return hitPack;
      const hitShell = await shellCache.match(candidate);
      if (hitShell) return hitShell;
    }

    return new Response(
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>S/V Sur La Mer — Offline Cockpit</title><style>body{font-family:system-ui,sans-serif;background:#F2F4E7;color:#09384E;margin:0;padding:2rem;display:flex;min-height:100vh;align-items:center;justify-content:center}main{max-width:34rem;background:#FAFBF4;border:1px solid #D4D7C5;border-radius:16px;padding:1.75rem}h1{margin:0 0 .5rem;font-size:1.4rem;letter-spacing:.03em;text-transform:uppercase}p{line-height:1.55;color:#2D4E5E;font-size:.95rem}a{display:inline-block;margin-top:1rem;padding:.65rem 1.25rem;border-radius:9999px;background:#D84F29;color:#fff;text-decoration:none;font-weight:700;font-size:.8rem;letter-spacing:.1em;text-transform:uppercase}</style></head><body><main><h1>Starlink-Down Mode — Page Not Cached</h1><p>This route was not cached before connectivity dropped. Open a downloaded Voyage Offline Field Pack from the Route Studio or retry once Starlink or shore signal returns.</p><a href="/voyages">Open Route Studio</a></main></body></html>',
      {
        status: 503,
        statusText: 'Offline',
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  return new Response('Offline — resource not cached.', {
    status: 503,
    statusText: 'Offline',
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname === '/sw.js') return;

  const isNavigation = event.request.mode === 'navigate';
  const isStaticAsset = isCacheableStaticPath(url.pathname);
  if (!isNavigation && !isStaticAsset) return;

  event.respondWith(
    (async () => {
      try {
        const networkResponse = await fetch(event.request);
        if (
          networkResponse &&
          networkResponse.ok &&
          networkResponse.type === 'basic'
        ) {
          const responseToCache = networkResponse.clone();
          const cache = await caches.open(SHELL_CACHE);
          cache.put(event.request, responseToCache).catch(() => {});
        }
        return networkResponse;
      } catch {
        return matchOfflineFallback(event.request, url.pathname);
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  const replyPort = event.ports && event.ports[0] ? event.ports[0] : null;

  if (data.type === 'CACHE_OFFLINE_URLS') {
    const rawUrls = Array.isArray(data.urls) ? data.urls : [];
    const safeUrls = Array.from(
      new Set(
        rawUrls
          .map((item) => normalizeSameOriginSafePath(item))
          .filter((item) => typeof item === 'string')
      )
    );

    event.waitUntil(
      (async () => {
        let cachedCount = 0;
        const failedUrls = [];
        try {
          const cache = await caches.open(PACK_CACHE);
          await Promise.allSettled(
            safeUrls.map(async (targetPath) => {
              try {
                const res = await fetch(targetPath, {
                  cache: 'no-cache',
                  credentials: 'same-origin',
                });
                if (res && res.ok && res.type === 'basic') {
                  await cache.put(targetPath, res.clone());
                  cachedCount += 1;
                } else {
                  failedUrls.push(targetPath);
                }
              } catch {
                failedUrls.push(targetPath);
              }
            })
          );
        } catch {
          failedUrls.push(...safeUrls);
        }
        if (replyPort) {
          replyPort.postMessage({
            ok: failedUrls.length === 0,
            cachedCount,
            failedUrls,
          });
        }
      })()
    );
    return;
  }

  if (data.type === 'CLEAR_OFFLINE_CACHES') {
    event.waitUntil(
      (async () => {
        try {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter((key) => key.startsWith('slm-'))
              .map((key) => caches.delete(key))
          );
        } catch {
          // Ignore cleanup errors
        }
        if (replyPort) {
          replyPort.postMessage({ ok: true });
        }
      })()
    );
  }
});
