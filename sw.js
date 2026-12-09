// Offline cache. Bump CACHE when any app file changes so phones pick up the update.
const CACHE = 'hkmj-v8';
const FILES = [
  "./",
  "./css/app.css",
  "./css/panels.css",
  "./css/tiles.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./index.html",
  "./manifest.webmanifest",
  "./js/bots/bots.js",
  "./js/core/game.js",
  "./js/core/rng.js",
  "./js/core/settings.js",
  "./js/core/tiles.js",
  "./js/engine/analysis.js",
  "./js/engine/review.js",
  "./js/engine/shanten.js",
  "./js/main.js",
  "./js/rules/hk/decompose.js",
  "./js/rules/hk/index.js",
  "./js/rules/hk/patterns.js",
  "./js/rules/hk/payout.js",
  "./js/rules/hk/score.js",
  "./js/store/store.js",
  "./js/ui/drag.js",
  "./js/ui/sound.js",
  "./js/ui/panels.js",
  "./js/ui/table.js",
  "./js/ui/tiles-svg.js",
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
