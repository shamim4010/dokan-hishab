// Dokan Hishab service worker: app shell cache only.
// API/accounting data is NEVER cached — হিসাব সবসময় server থেকে আসবে।
const CACHE = 'dokan-hishab-shell-v85';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/redesign.css?v=7', '/tw.css?v=13', '/pro.css?v=9', '/pro.js?v=23','/features.js?v=4','/screenshot.css?v=8','/screenshot.js?v=5','/print.css?v=1','/export.js?v=1'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Never cache API, auth, downloads or non-GET: accounting data must stay fresh.
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && url.origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('/index.html')))
  );
});
