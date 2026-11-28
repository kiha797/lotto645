// 인터넷이 끊겨도 마지막으로 본 화면을 보여줍니다. 항상 새 것을 먼저 받습니다.
const CACHE = 'lotto-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const hashed = url.pathname.startsWith('/assets/');
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    if (hashed && saved) return saved;
    try {
      const response = await fetch(request);
      if (response.ok) cache.put(request.mode === 'navigate' ? url.pathname : request, response.clone());
      return response;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
