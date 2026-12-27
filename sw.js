// Offline after the first visit, but always prefer the freshest copy when online.
// The cache name is versioned per build (the publish step replaces the version), so every publish makes a
// new worker that takes over immediately and drops the old cache — updates land on the next reload.
const C = 'kindred-root-20261227074354';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];
// KOA-SESSION PORT: recorded guitar. The samples never change within a set, so they keep their own cache across builds
const SAMPLES = 'guitar-samples-v1';

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });

self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => (k.startsWith('kindred-root-') || k.startsWith('vocal-mastery-book-')) && k !== C).map(k => caches.delete(k)));   // drop every older build's cache, keep the samples
  await self.clients.claim();                                                // control open pages right away
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (new URL(req.url).pathname.includes('/samples/')) {   // a recording: from its cache if there, else fetched once and kept
    e.respondWith((async () => { const c = await caches.open(SAMPLES), hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res; })());
    return;
  }
  e.respondWith((async () => {
    try {
      // bypass the browser's HTTP cache for page loads so a new publish is never hidden behind max-age
      const fresh = await fetch(req, req.mode === 'navigate' ? {cache: 'reload'} : {});
      (await caches.open(C)).put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const hit = await caches.match(req);
      return hit || (req.mode === 'navigate' ? caches.match('index.html') : Promise.reject(err));
    }
  })());
});
