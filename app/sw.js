// Service worker: permite instalar a app e abri-la rapidamente.
// Os dados (API) nunca ficam guardados: vêm sempre do servidor.
const VERSAO = 'bn-app-v5';
const FICHEIROS = ['./', 'index.html', 'app.css?v=5', 'app.js?v=5', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(FICHEIROS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.pathname.endsWith('/api.php') || url.origin !== location.origin) return;
  // Rede primeiro; se não houver ligação, usa a cópia guardada
  ev.respondWith(
    fetch(ev.request)
      .then((r) => {
        if (r.ok && FICHEIROS.some((f) => url.pathname.endsWith(f.replace('./', '/').split('?')[0]))) {
          const copia = r.clone();
          caches.open(VERSAO).then((c) => c.put(ev.request, copia));
        }
        return r;
      })
      .catch(() => caches.match(ev.request).then((r) => r || caches.match('index.html')))
  );
});
