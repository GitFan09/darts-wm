// Offline-Unterstützung: App-Dateien aus dem Cache, Daten immer frisch mit Cache als Rückfall.
const V = 'dwm-v2';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/parse.js', 'js/roster.js', 'js/data.js', 'js/model.js', 'js/live.js',
  'js/players.js', 'js/insights.js', 'js/ui.js', 'js/components.js', 'js/views/home.js', 'js/views/plan.js',
  'js/views/bracket.js', 'js/views/players.js', 'js/views/player.js', 'js/views/match.js', 'js/views/stats.js',
  'data/snapshot.wiki', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(V)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname.endsWith('sofascore.com')) return; // Live-Daten nie cachen
  const isData = u.hostname.endsWith('wikipedia.org');
  const isImg = u.hostname.endsWith('wikimedia.org') || u.hostname === 'flagcdn.com' || u.hostname.includes('gstatic') || u.hostname.includes('googleapis');
  if (isImg) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copy = res.clone(); caches.open(V + '-img').then(c => c.put(e.request, copy)); return res;
    })));
    return;
  }
  // App-Dateien und Wikipedia: erst Netz, dann Cache
  const own = u.origin === location.origin;
  e.respondWith(fetch(e.request, own ? { cache: 'no-cache' } : undefined).then(res => {
    if (res.ok && (own || isData)) { const copy = res.clone(); caches.open(V).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request)));
});
