// Garde l'appli sur l'appareil pour qu'elle s'ouvre hors ligne. La musique (YouTube) passe toujours par le réseau.
// Les épisodes ne passent jamais par ici : js/coffre.js s'en occupe, et rien de ce que répond GitHub n'est gardé.
importScripts('js/canal.js?v=1.35.0');
const CACHE = self.Canal.caches + '1.35.0';
importScripts('js/banques.js?v=1.35.0');
const CACHE_SONS = self.Banques.cache; // rempli par l'appli, un son après l'autre (garderSons)
const FICHIERS = ['./', 'index.html', 'css/app.css?v=1.35.0', 'css/polices.css?v=1.35.0', 'js/canal.js?v=1.35.0', 'js/coffre.js?v=1.35.0', 'js/relecture.js?v=1.35.0', 'js/analyse.js?v=1.35.0', 'js/musique.js?v=1.35.0', 'js/sons.js?v=1.35.0', 'js/banques.js?v=1.35.0', 'js/pnj.js?v=1.35.0', 'js/lieux.js?v=1.35.0', 'js/voyage.js?v=1.35.0', 'js/experience.js?v=1.35.0', 'js/regles.js?v=1.35.0', 'js/recits.js?v=1.35.0', 'js/fil.js?v=1.35.0', 'js/blessures.js?v=1.35.0', 'js/fort.js?v=1.35.0', 'js/relance.js?v=1.35.0', 'js/etoffer.js?v=1.35.0', 'js/carnet.js?v=1.35.0', 'js/histoire.js?v=1.35.0', 'js/calendrier.js?v=1.35.0', 'js/schema.js?v=1.35.0', 'js/zip.js?v=1.35.0', 'js/images.js?v=1.35.0', 'js/app.js?v=1.35.0', 'manifest.webmanifest', 'icone-dev.svg', 'icone-dev-192.png', 'icone-dev-512.png',
  'polices/Alegreya-400-latin.woff2', 'polices/Alegreya-400-latin-ext.woff2', 'polices/Alegreya-400i-latin.woff2', 'polices/Alegreya-400i-latin-ext.woff2', 'polices/Alegreya-500i-latin.woff2', 'polices/Alegreya-500i-latin-ext.woff2',
  'polices/AlegreyaSans-400-latin.woff2', 'polices/AlegreyaSans-400-latin-ext.woff2', 'polices/AlegreyaSans-500-latin.woff2', 'polices/AlegreyaSans-500-latin-ext.woff2', 'polices/AlegreyaSans-700-latin.woff2', 'polices/AlegreyaSans-700-latin-ext.woff2',
  'polices/Alegreya-700-latin.woff2', 'polices/Alegreya-700-latin-ext.woff2', 'polices/UncialAntiqua-400-latin.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith(self.Canal.caches) && n !== CACHE && n !== CACHE_SONS).map((n) => caches.delete(n))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/test/')) return;
  // Les sons ne changent pas : copie locale d'abord, pour qu'ils partent tout de suite.
  if (/\/sons\/[^/]+\.mp3$/.test(url.pathname)) {
    e.respondWith(caches.open(CACHE_SONS).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((n) => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  // Réseau d'abord (pour recevoir les mises à jour), copie locale si pas d'Internet.
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copie = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copie)); } return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match(e.request, { ignoreSearch: true })).then((r) => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
