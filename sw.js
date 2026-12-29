/* Vervotech Showdown service worker
   Shell is precached so the app opens with no signal.
   Fonts and Tesseract are cached on first use.
   Supabase traffic is never cached. */

const V = 'sf-v66';
const SHELL = 'shell-' + V;
const RUNTIME = 'rt-' + V;

const CORE = [
  './',
  './index.html',
  './css/app.css?b=66',
  './js/vendor/supabase.js?b=66',
  './js/brand.js?b=66',
  './js/config.js?b=66',
  './js/store.js?b=66',
  './js/ocr.js?b=66',
  './js/ui.js?b=66',
  './js/views.js?b=66',
  './js/import.js?b=66',
  './js/app.js?b=66',
  './manifest.json',
  './brand/word.svg?b=66',
  './brand/fonts.css?b=66',
  './brand/logo-blue.png',
  './brand/ribbon.webp',
  './brand/carlito-latin-400-normal.woff2',
  './brand/carlito-latin-700-normal.woff2',
  './brand/lato-latin-400-normal.woff2',
  './brand/lato-latin-700-normal.woff2',
  './brand/open-sans-latin-wght-normal.woff2',
  './brand/dubai-rail.webp?b=66',
  './brand/singapore-rail.webp?b=66',
  './brand/antalya-rail.webp?b=66',
  './brand/london-rail.webp?b=66',
  './brand/fortlauderdale-rail.webp?b=66',
  './icons/favicon.svg?b=66',
  './icons/icon-192.png?b=66',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png?b=66'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(SHELL)
      .then(c => Promise.allSettled(CORE.map(u => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== RUNTIME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const NEVER = /supabase\.co\/(rest|auth|realtime|storage|functions)/;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (NEVER.test(req.url)) return;                 // always live
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  /* navigations: shell first, network as refresh */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(r => {
        caches.open(SHELL).then(c => c.put('./index.html', r.clone())).catch(() => {});
        return r;
      }).catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  const sameOrigin = url.origin === self.location.origin;

  /* app files: race the network against the cache so a fresh deploy is picked up
     immediately on good signal, and a weak connection still opens instantly */
  if (sameOrigin) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(r => {
          if (r && r.ok) caches.open(SHELL).then(c => c.put(req, r.clone())).catch(() => {});
          return r;
        });
        if (!hit) return net;
        const slow = new Promise(res => setTimeout(() => res(hit), 2500));
        return Promise.race([net.catch(() => hit), slow]);
      })
    );
    return;
  }

  /* fonts, Tesseract, other CDN assets: cache on first use */
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) {
        caches.open(RUNTIME).then(c => c.put(req, r.clone())).catch(() => {});
      }
      return r;
    }).catch(() => hit))
  );
});
