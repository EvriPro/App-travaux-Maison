// Service worker de HomeSoon : rend HomeSoon installable et affiche les notifications du matin.
// Deux façons de servir les fichiers du site :
// - index.html, manifeste… : réseau d'abord (toujours la dernière version), copie de secours si le téléphone est hors ligne ;
// - les fichiers « immuables » : une adresse avec ?v= (empreinte de son contenu, voir tools/versions.py) ou la
//   bibliothèque de assets/vendor/ (numéro de version dans son nom). Leur contenu ne change jamais : la copie du
//   téléphone sert tout de suite, sans attendre le réseau. Une modification change l'empreinte, donc l'adresse,
//   et le nouveau fichier est téléchargé une fois ; l'ancienne copie est alors jetée.
// Les appels à Supabase et aux autres sites ne passent pas par ici.
const TEST = self.location.pathname.includes('/test/');
const PFX = TEST ? 'homesoon-test-' : 'homesoon-v';
const CACHE = PFX + (TEST ? '2' : '2');
const ROOT = new URL(TEST ? '../' : './', self.location);

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PFX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function partage(req) {
  try {
    const f = (await req.formData()).getAll('fichiers').find((x) => x && x.size);
    if (f) {
      const c = await caches.open(TEST ? 'partage-homesoon-test' : 'partage-homesoon');
      await c.put('fichier', new Response(f, { headers: { 'content-type': f.type || 'application/pdf', 'x-nom': encodeURIComponent(f.name || 'devis.pdf'), 'x-le': String(Date.now()) } }));
    }
  } catch (err) { console.error(err); }
  return Response.redirect(new URL('./?partage=1', self.registration.scope).href, 303);
}

const immuable = (u) => u.searchParams.has('v') || u.pathname.includes('/assets/vendor/');

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const u = new URL(req.url);
  // Un fichier partagé depuis une autre application (le PDF d'un devis, depuis un mail) : gardé sur l'appareil, puis HomeSoon
  // s'ouvre et le reprend (dpPartage, devis-pdf.js). Rien ne part sur le réseau.
  if (req.method === 'POST' && u.origin === self.location.origin && u.pathname === new URL('partage', self.registration.scope).pathname) {
    e.respondWith(partage(req));
    return;
  }
  if (req.method !== 'GET' || u.origin !== self.location.origin) return;
  if (immuable(u)) {
    e.respondWith(
      caches.open(CACHE).then((c) => c.match(req).then((copie) => copie || fetch(req).then((res) => {
        if (res.ok) {
          c.put(req, res.clone());
          // les versions précédentes du même fichier ne serviront plus
          c.keys().then((ks) => ks.forEach((k) => {
            const v = new URL(k.url);
            if (v.pathname === u.pathname && v.search !== u.search) c.delete(k);
          }));
        }
        return res;
      })))
    );
    return;
  }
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
