// Hält einmal geöffnete Seiten und Bilder für die Küche ohne Netz bereit.
// Mit Netz wird immer die aktuelle Fassung geladen (Seiten und Skripte am Cache vorbei).
var CACHE = 'kuhnert-kulinarik-v2';
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(['./', 'index.html', 'dc-lite.js', 'manifest.webmanifest', 'bilder/kiesel-band.svg', 'bilder/kiesel-flaeche.svg']);
  }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n.indexOf('kuhnert-kulinarik-') === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  var frisch = req.mode === 'navigate' || /\/$|\.(html|js|json|webmanifest)$/.test(url.pathname);
  var anfrage = frisch ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : req;
  e.respondWith(fetch(anfrage).then(function (res) {
    if (res.ok) { var kopie = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, kopie); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true });
  }));
});
