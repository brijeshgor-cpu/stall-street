const CACHE = 'stall-street-448f9875f5', FILES = ["./","./assets/index-Y8Abn920.js","./assets/gabarito-extra-wght-normal-AgZ8C-lN.woff2","./assets/gabarito-latin-ext-wght-normal-lCwhROy8.woff2","./assets/gabarito-latin-wght-normal-C3GtSfLI.woff2","./assets/index-Chtx47N4.css","./icon.svg","./icon-180.png","./icon-192.png","./icon-512.png","./manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('stall-street-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // The page itself: newest first, stored copy when offline. Everything else has a hashed name, so stored first.
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('./')));
  else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
