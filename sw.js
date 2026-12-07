
const CACHE = 'rv-v10-2-continuidad';

const APP_SHELL = [
  './',
  './index.html',
  './styles.css?v=10.2',
  './config.js?v=10.2',
  './sites.js?v=10.2',
  './app.js?v=10.2',
  './manifest.json',
  './assets/metro-logo.png',
  './assets/building.jpg'
];

const QR_LIB =
  'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);

    await cache.addAll(
      APP_SHELL.map(url =>
        new Request(url, { cache: 'reload' })
      )
    );

    try {
      const req = new Request(QR_LIB, {
        mode: 'no-cors',
        cache: 'reload'
      });

      const res = await fetch(req);

      if (res.ok || res.type === 'opaque') {
        await cache.put(req, res);
      }
    } catch (e) {
      console.warn('Lector QR no disponible en caché', e);
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(k => k.startsWith('rv-') && k !== CACHE)
        .map(k => caches.delete(k))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;

  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const scope = new URL(self.registration.scope);

  const inScope =
    url.origin === scope.origin &&
    url.pathname.startsWith(scope.pathname);

  const isAppNavigation =
    url.pathname === scope.pathname ||
    url.pathname === scope.pathname + 'index.html';

  if (req.mode === 'navigate') {
    if (!inScope || !isAppNavigation) return;

    event.respondWith((async () => {
      const cache = await caches.open(CACHE);

      const cached = await cache.match('./index.html');

      if (cached) return cached;

      try {
        return await fetch(req);
      } catch (e) {
        return new Response('Aplicación sin conexión', {
          status: 503
        });
      }
    })());

    return;
  }

  if (!inScope && req.url !== QR_LIB) return;

  if (url.pathname.endsWith('/recuperacion.html')) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);

    if (cached) return cached;

    try {
      const fresh = await fetch(req);

      if (fresh.ok || fresh.type === 'opaque') {
        await cache.put(req, fresh.clone());
      }

      return fresh;
    } catch (e) {
      return new Response('', {
        status: 504,
        statusText: 'Offline'
      });
    }
  })());
});
