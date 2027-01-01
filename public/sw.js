// QuoteSwipe Service Worker
const CACHE_NAME = 'quoteswipe-v2';
const PRECACHE_URLS = ['/', '/manifest.json', '/logo.svg', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

// Network-first for navigation/API, cache fallback for offline.
// Cache-first for same-origin static assets.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isNavigation = request.mode === 'navigate';
  const isApi = isSameOrigin && url.pathname.startsWith('/api/');

  if (isNavigation) {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          const cache = await caches.open(CACHE_NAME);
          cache.put('/', response.clone()).catch(() => {});
          return response;
        } catch {
          return (await caches.match(request)) || (await caches.match('/')) || Response.error();
        }
      })()
    );
    return;
  }

  if (isApi) {
    // Don't cache API responses in SW (app already has its own caching strategy).
    event.respondWith(fetch(request).catch(() => caches.match(request)));
    return;
  }

  if (isSameOrigin) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })()
    );
  }
});
