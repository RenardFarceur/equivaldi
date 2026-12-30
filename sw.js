/* EquiValdi : garde l'appli disponible sans réseau. Les données passent par Firebase, qui a son propre cache. */
const VERSION = 'equivaldi-20261230101225';
const SHELL = ['./', './index.html', './manifest.webmanifest', './taux.json', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png',
  './fonts/outfit-latin-400-normal.woff2', './fonts/outfit-latin-500-normal.woff2', './fonts/outfit-latin-600-normal.woff2',
  './fonts/barlow-condensed-latin-500-normal.woff2', './fonts/barlow-condensed-latin-600-normal.woff2'];

// langue de l'appli : notée par la page (pwa/langue.js), sinon celle du téléphone
const DICOS = ['en', 'de', 'es', 'it', 'nl'], LANGUE = 'equivaldi-langue', RAPPELS = {"en": {"Rappel": "Reminder", "À faire aujourd'hui": "To do today"}, "de": {"Rappel": "Erinnerung", "À faire aujourd'hui": "Heute zu erledigen"}, "es": {"Rappel": "Recordatorio", "À faire aujourd'hui": "Para hacer hoy"}, "it": {"Rappel": "Promemoria", "À faire aujourd'hui": "Da fare oggi"}, "nl": {"Rappel": "Herinnering", "À faire aujourd'hui": "Vandaag te doen"}};
const langue = () => caches.open(LANGUE).then(c => c.match('./langue')).then(r => r ? r.text() : '').catch(() => '')
  .then(l => l || String(self.navigator.language || '').slice(0, 2).toLowerCase());

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([caches.open(VERSION), langue()]).then(([c, l]) => c.addAll(DICOS.includes(l) ? [...SHELL, `./langues/${l}.js?v=${VERSION.replace('equivaldi-', '')}`] : SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== LANGUE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const isStatic = u => u.origin === self.location.origin
  || u.href.startsWith('https://www.gstatic.com/firebasejs/')
  || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (!isStatic(u)) return;   // base de données et connexion : jamais mises en cache ici
  if (req.mode === 'navigate') {
    // la page : réseau d'abord pour recevoir les mises à jour, cache sans réseau
    // « no-cache » : toujours redemander la page au serveur (sinon le cache du navigateur peut garder l'ancienne version plusieurs minutes)
    // seule la page de l'appli est gardée sous « index.html » : une page de présentation ou légale ne doit pas prendre sa place
    const appli = u.pathname === '/' || u.pathname.endsWith('/index.html');
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(appli ? './index.html' : u.pathname, c)); } return r; })
      .catch(() => appli ? caches.match('./index.html') : caches.match(u.pathname).then(r => r || caches.match('./index.html'))));
    return;
  }
  // scripts, polices, icônes : cache d'abord, rafraîchi en arrière-plan
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; }).catch(() => hit || (u.pathname.includes('/langues/') ? caches.match(req, { ignoreSearch: true }) : hit)).then(r => r || Response.error());
    return hit || net;
  }));
});

// un rappel de tâche envoyé par le serveur (functions/lib/rappels.js), même appli fermée
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'EquiValdi', body: e.data ? e.data.text() : '' }; }
  // le serveur écrit en français : ses mots à lui sont traduits ici, jamais le nom de la tâche ou de l'écurie
  e.waitUntil(langue().then(l => { const m = RAPPELS[l]; if (m) {
    d.title = String(d.title || '').replace(/^Rappel(?= · )/, () => m.Rappel);
    d.body = String(d.body || '').replace(/(^|\n)À faire aujourd'hui(?= · [^\n]*$|$)/, (x, a) => a + m["À faire aujourd'hui"]);
  } }).then(() => self.registration.showNotification(d.title || 'EquiValdi', {
    body: d.body || '', tag: d.tag || 'equivaldi', renotify: true,
    icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: d.url || './' },
  })));
});
// une notification touchée : on revient sur l'appli (sur la tâche s'il y en a une), ou on l'ouvre
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => 'focus' in x);
    if (c) { c.postMessage({ type: 'ouvrir', url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
