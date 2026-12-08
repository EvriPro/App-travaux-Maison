// Service worker de HomeSoon : rend HomeSoon installable et affiche les notifications du matin.
// Réseau d'abord pour les fichiers du site (toujours la dernière version),
// copie de secours si le téléphone est hors ligne.
// Les appels à Supabase et aux autres sites ne passent pas par ici.
const TEST = self.location.pathname.includes('/test/');
const PFX = TEST ? 'homesoon-test-' : 'homesoon-v';
const CACHE = PFX + (TEST ? '1' : '1');
const ROOT = new URL(TEST ? '../' : './', self.location);

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PFX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./')))
  );
});

// Notification du matin envoyée par la fonction « rappels » de Supabase.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(
    self.registration.showNotification(d.title || 'HomeSoon', {
      body: d.body || '',
      icon: new URL('icons/icon-192.png', ROOT).href,
      badge: new URL('icons/icon-mono.png', ROOT).href,
      tag: d.tag || 'homesoon',
      data: { url: new URL(d.url || './', self.registration.scope).href },
    })
  );
});

// Toucher la notification ouvre HomeSoon (ou revient sur l'onglet déjà ouvert).
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
      }
      return self.clients.openWindow(url);
    })
  );
});
