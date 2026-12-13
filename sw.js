// Sigilward service worker (v0.10): play offline after one visit (ADR-0023).
// Network first, so a new deploy is picked up the next time you're online; the cache is the fallback.
// Registered only on GitHub Pages and localhost (main.js). tools/check.mjs fails CI if SHELL misses a file.
const VERSION = 'sigilward-0.11.1';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/fonts.css', 'assets/sprites/manifest.json',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/icon-maskable-512.png',
  'assets/fonts/alegreya-sc-latin-700-normal.woff2', 'assets/fonts/alegreya-sc-latin-900-normal.woff2',
  'assets/fonts/alegreya-sans-latin-400-normal.woff2', 'assets/fonts/alegreya-sans-latin-500-normal.woff2',
  'assets/fonts/alegreya-sans-latin-700-normal.woff2', 'assets/fonts/alegreya-sans-latin-800-normal.woff2',
  'src/main.js', 'src/state.js', 'src/config.js', 'src/settings.js', 'src/util.js', 'src/data.js', 'src/story.js', 'src/world.js',
  'src/game.js', 'src/pilot.js', 'src/render.js', 'src/art.js', 'src/ui.js', 'src/input.js', 'src/audio.js',
  'src/guides.js', 'src/wardrobe.js', 'src/workshop.js', 'src/padnav.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))),
  );
});
