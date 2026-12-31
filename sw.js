const CACHE = 'lingua-shell-v2';
const ASSETS = [
  './', './index.html', './css/style.css', './js/app.js', './js/auth.js',
  './js/data-words.js', './js/data-lessons.js', './js/data-theory.js',
  './ru/index.html', './ru/css/style.css', './ru/js/app.js', './ru/js/data-ru.js',
  './manifest.webmanifest', './ru/manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon.ico'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok) caches.open(CACHE).then(cache => cache.put(event.request, response.clone()));
    return response;
  })));
});
