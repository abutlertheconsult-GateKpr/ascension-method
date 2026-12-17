
const CACHE_NAME = 'ascension-v22';
const CACHE_PREFIX = 'ascension-';
const BASE_PATH = new URL('.', self.location.href).pathname.replace(/\/$/, '');

const ASSETS = [
  BASE_PATH + '/index.html',
  BASE_PATH + '/manifest.json'
];

// INSTALL
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
});

// Wait for the user's approval before activating an update.
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// ACTIVATE
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// FETCH
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Only handle this app's own files.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json')) {
  event.respondWith(fetch(request, {cache:'no-store'}));
  return;
}

  // Always check the network first for page navigation.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        return response;
      }).catch(() =>
        caches.match(request).then(cached =>
          cached || caches.match(BASE_PATH + '/index.html')
        )
      )
    );
    return;
  }

  // Other files: use cache, then network.
  event.respondWith(
    caches.match(request).then(cached =>
      cached || fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      })
    )
  );
});
