// La app abre sin conexión; los saldos, nunca se guardan. La construcción rellena VERSION y ARCHIVOS.
const VERSION = '__VERSION__';
const ARCHIVOS = ['__ARCHIVOS__'];
const CAJA = 'mi-monedero-' + VERSION;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CAJA).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('mi-monedero-') && k !== CAJA) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // Lo que va al servidor pasa sin tocar.
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CAJA);
    return (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) ?? fetch(e.request);
  })());
});
