var CACHE_NAME = 'myborg-ponies-v2';
var urlsToCache = ['/', '/index.html', '/styles.css', '/script.js', '/manifest.json', '/game.html'];

self.addEventListener('install', function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function(cache) { return cache.addAll(urlsToCache); })
            .then(function() { return self.skipWaiting(); })
    );
});

self.addEventListener('fetch', function(event) {
    var url = new URL(event.request.url);
    if (event.request.method !== 'GET' || url.origin !== location.origin) return;
    event.respondWith(
        fetch(event.request)
            .then(function(response) {
                if (response && response.status === 200) {
                    var clone = response.clone();
                    caches.open(CACHE_NAME).then(function(cache) { cache.put(event.request, clone); });
                }
                return response;
            })
            .catch(function() {
                return caches.match(event.request).then(function(cached) { return cached || Response.error(); });
            })
    );
});

self.addEventListener('activate', function(event) {
    event.waitUntil(
        caches.keys().then(function(names) {
            return Promise.all(names.map(function(name) {
                if (name !== CACHE_NAME) return caches.delete(name);
            }));
        }).then(function() { return self.clients.claim(); })
    );
});
