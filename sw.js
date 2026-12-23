// Garde l'appli sur l'appareil pour qu'elle s'ouvre hors ligne. La musique (YouTube) passe toujours par le réseau.
// Les paquets d'épisode ne passent jamais par ici : ils sont importés et gardés dans la mémoire du navigateur.
const CACHE = 'ecran-mj-1.0.10';
const FICHIERS = ['./', 'index.html', 'css/app.css?v=1.0.10', 'css/polices.css?v=1.0.10', 'js/analyse.js?v=1.0.10', 'js/musique.js?v=1.0.10', 'js/app.js?v=1.0.10', 'manifest.webmanifest', 'icone.svg', 'icone-192.png', 'icone-512.png',
  'polices/Alegreya-400-latin.woff2', 'polices/Alegreya-400-latin-ext.woff2', 'polices/Alegreya-400i-latin.woff2', 'polices/Alegreya-400i-latin-ext.woff2', 'polices/Alegreya-500i-latin.woff2', 'polices/Alegreya-500i-latin-ext.woff2',
  'polices/AlegreyaSans-400-latin.woff2', 'polices/AlegreyaSans-400-latin-ext.woff2', 'polices/AlegreyaSans-500-latin.woff2', 'polices/AlegreyaSans-500-latin-ext.woff2', 'polices/AlegreyaSans-700-latin.woff2', 'polices/AlegreyaSans-700-latin-ext.woff2',
  'polices/Cinzel-600-latin.woff2', 'polices/Cinzel-600-latin-ext.woff2', 'polices/Cinzel-700-latin.woff2', 'polices/Cinzel-700-latin-ext.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('ecran-mj-') && n !== CACHE).map((n) => caches.delete(n))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/test/')) return;
  // Réseau d'abord (pour recevoir les mises à jour), copie locale si pas d'Internet.
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copie = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copie)); } return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match(e.request, { ignoreSearch: true })).then((r) => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
