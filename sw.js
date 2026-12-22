// Pehchaan service worker: opens the app instantly from the saved copy and fetches the newest copy
// in the background. The app checks version.json and refreshes itself when an update is ready.
// Never caches Supabase, translation or any other live data.
const CACHE = 'pehchaan-v5';
const SHELL = ['./', './index.html', './manifest.json', './icons/icon-192.png?v=2', './icons/icon-512.png?v=2',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js'];
const CDN = ['cdn.jsdelivr.net', 'fonts.gstatic.com', 'fonts.googleapis.com'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin !== location.origin) {
    if (!CDN.includes(u.hostname)) return;
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); }
      return res;
    })));
    return;
  }
  if (u.pathname.endsWith('version.json')) return;
  const nav = r.mode === 'navigate', home = nav && /\/(index\.html)?$/.test(u.pathname);
  const key = home ? './' : r, opt = nav ? { ignoreSearch: true } : undefined;
  const net = () => fetch(r, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(key, c)); }
    return res;
  });
  if (r.cache === 'reload' || r.cache === 'no-store') { e.respondWith(net().catch(() => caches.match(key, opt))); return; }
  e.respondWith(caches.match(key, opt).then(m => {
    const live = net().catch(() => m || (home ? caches.match('./index.html') : Response.error()));
    if (m) { e.waitUntil(live.then(() => {}, () => {})); return m; }
    return live;
  }));
});

// Phone notifications: show only when the app is not on screen.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Pehchaan', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.some(w => w.visibilityState === 'visible')) return;
    await self.registration.showNotification(d.title || 'Pehchaan', {
      body: d.body || 'You have a new message', tag: d.tag || 'pehchaan', renotify: true,
      icon: 'icons/icon-192.png?v=2', vibrate: String(d.tag || '').startsWith('call-') ? [400, 200, 400, 200, 400, 200, 400] : [120, 60, 120],
      requireInteraction: String(d.tag || '').startsWith('call-'), data: { url: d.url || './' }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if ('focus' in w) { await w.focus(); w.postMessage({ type: 'open', url }); return; } }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});
