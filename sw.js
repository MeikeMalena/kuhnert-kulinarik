// Hält einmal geöffnete Seiten und Bilder für die Küche ohne Netz bereit.
// Mit Netz wird immer die aktuelle Fassung geladen.
var CACHE = 'kuhnert-kulinarik-v1';
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(['./', 'index.html', 'dc-lite.js', 'manifest.webmanifest', 'bilder/kiesel-band.svg', 'bilder/kiesel-flaeche.svg']);
  }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res.ok) { var kopie = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, kopie); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: req.mode === 'navigate' });
  }));
});
