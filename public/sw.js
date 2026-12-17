/*
 * Pocket LLM service worker.
 *
 * 1. Offline app shell: same-origin requests are served network-first, with
 *    the cache as fallback, so the app opens with no signal once visited.
 * 2. Cross-origin isolation: adds COOP/COEP headers to same-origin responses.
 *    This unlocks SharedArrayBuffer, which wllama needs for multi-threaded
 *    CPU inference, on hosts that cannot set headers (e.g. GitHub Pages).
 *
 * Model weights are NOT handled here: wllama stores them in OPFS itself.
 */
const CACHE = 'pocket-llm-shell-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

function isolate(response) {
  if (!response || response.status === 0 || response.type === 'opaque') return response;
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const fresh = await fetch(req);
        if (fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
        return isolate(fresh);
      } catch {
        const cached =
          (await cache.match(req, { ignoreSearch: true })) ||
          (req.mode === 'navigate' ? await cache.match('./', { ignoreSearch: true }) : undefined);
        if (cached) return isolate(cached);
        return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      }
    })(),
  );
});
