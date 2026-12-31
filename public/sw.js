// Keeps the check working with no signal. The network wins when it is there, so an update is never missed.
const CACHE = 'work-plan-14';
const SHELL = ['/', '/check', '/style.css', '/plan.css', '/pictures.js', '/costs.js', '/share.js', '/plan.js', '/mine.js', '/feedback', '/feedback.css', '/feedback.js', '/engine.js', '/house.js', '/finished.js', '/copy.js', '/remind.js', '/survey.js', '/app.js', '/privacy', '/manifest.webmanifest', '/fonts/figtree.woff2', '/fonts/gabarito.woff2', '/icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/admin')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), key = u.pathname;
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) });
      if (r.ok && SHELL.includes(key)) cache.put(key, r.clone());
      return r;
    } catch (err) {
      const hit = await cache.match(key) || (e.request.mode === 'navigate' && await cache.match('/'));
      if (hit) return hit;
      throw err;
    }
  })());
});
