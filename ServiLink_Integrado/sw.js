const CACHE_NAME = 'servilink-pwa-v3';

const ARCHIVOS_ESTATICOS = [
  './',
  './index.html',
  './styles.css',
  './mejoras.css',
  './auth.js',
  './inicio.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Guarda los archivos básicos para poder abrir ServiLink sin Internet.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ARCHIVOS_ESTATICOS);
    })
  );

  self.skipWaiting();
});

// Elimina las versiones anteriores de la caché.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((nombres) =>
      Promise.all(
        nombres
          .filter((nombre) => nombre.startsWith('servilink-pwa-') && nombre !== CACHE_NAME)
          .map((nombre) => caches.delete(nombre))
      )
    )
  );

  self.clients.claim();
});

// Solo guarda recursos estáticos del frontend.
// Nunca almacena respuestas de la API, tokens ni solicitudes privadas.
self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // Evitar cachear cualquier ruta de la API.
  if (url.pathname.startsWith('/api/') || url.pathname.includes('/api/')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('./index.html'))
    );
    return;
  }

  const esRecursoEstatico =
    ['style', 'script', 'image', 'font'].includes(request.destination) ||
    url.pathname.endsWith('.webmanifest');

  if (!esRecursoEstatico) return;

  event.respondWith(
    caches.match(request).then((respuestaGuardada) => {
      return respuestaGuardada || fetch(request);
    })
  );
});
