/* CHOK'BETON — fonctionnement sans réseau.
   ⚠️ À CHAQUE mise en ligne, augmenter le numéro ci-dessous : c'est ce qui
   fait prendre la nouvelle version aux téléphones, tous fichiers ensemble. */
var CACHE_VERSION = 'chokbeton-v11';

var FICHIERS = ['./index.html', './app.js', './jspdf.umd.min.js', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

// Tout ou rien : si un fichier manque, l'ancienne version reste en place
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE_VERSION).then(function (c) {
    return c.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (l) {
    return Promise.all(l.filter(function (k) { return k.indexOf('chokbeton-') === 0 && k !== CACHE_VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// L'appli s'ouvre toujours depuis le téléphone : immédiat, même en sous-sol
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // envois et adresses : réseau direct
  e.respondWith(caches.open(CACHE_VERSION).then(function (c) {
    return c.match(e.request.mode === 'navigate' ? './index.html' : e.request, { ignoreSearch: true });
  }).then(function (r) { return r || fetch(e.request); }));
});
