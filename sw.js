/* SuperMart Service Worker - v3.5.6 | medbasha */
const CACHE_NAME = 'supermart-v3-5-6';

const ARCHIVOS_BASE = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-152.png',
  './icon-192.png',
  './icon-512.png'
];

// Instalación: guarda el esqueleto principal y activa de inmediato
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        ARCHIVOS_BASE.map((url) =>
          cache.add(url).catch((err) => console.warn('Recurso opcional omitido en caché:', url, err))
        )
      );
    })
  );
  self.skipWaiting();
});

// Activación: limpia cachés antiguas de versiones previas sin afectar a IndexedDB
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((nombresCache) => {
      return Promise.all(
        nombresCache.map((nombre) => {
          if (nombre !== CACHE_NAME) {
            return caches.delete(nombre);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Permite actualización inmediata desde la página cuando se detecta nueva versión
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Estrategia híbrida: Network-First para documentos HTML y Cache-First para estáticos
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Ignorar peticiones que no sean GET o llamadas en tiempo real a Firestore / Google APIs
  if (
    req.method !== 'GET' ||
    req.url.includes('firestore.googleapis.com') ||
    req.url.includes('identitytoolkit.googleapis.com') ||
    req.url.includes('firebase')
  ) {
    return;
  }

  // Navegación / index.html: intenta red primero para traer siempre la última versión
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((resRed) => {
          if (resRed && resRed.status === 200) {
            const copia = resRed.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copia));
          }
          return resRed;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  // Recursos estáticos (iconos, CSS, JS, Tesseract): caché primero con respaldo de red
  event.respondWith(
    caches.match(req).then((resCache) => {
      if (resCache) return resCache;
      return fetch(req).then((resRed) => {
        if (resRed && resRed.status === 200 && (req.url.startsWith(self.location.origin) || req.url.includes('cdnjs.cloudflare.com') || req.url.includes('cdn.jsdelivr.net'))) {
          const copia = resRed.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copia));
        }
        return resRed;
      }).catch(() => new Response('', { status: 408, statusText: 'Offline' }));
    })
  );
});
