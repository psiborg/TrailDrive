// Offline cache. Bump the number in js/version.js whenever any file below changes.
importScripts('js/version.js');
const VERSION = `trail-drive-${self.APP_VERSION}`;
const FILES = ['./', 'index.html', 'manifest.json', 'css/app.css', 'data/rigs.json', 'data/stages.json', 'data/training.json',
  ...['version', 'main', 'math', 'track', 'vehicle', 'world', 'scores', 'training', 'gl', 'terrain', 'models', 'render', 'cockpit', 'audio', 'input', 'ui'].map(f => `js/${f}.js`),
  ...['500-normal', '600-normal', '800-italic'].map(f => `libs/fonts/barlow-condensed-latin-${f}.woff2`),
  'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^(trail-drive|low-range)-/.test(k) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => await c.match(e.request, { ignoreSearch: true }) || fetch(e.request)));
});
