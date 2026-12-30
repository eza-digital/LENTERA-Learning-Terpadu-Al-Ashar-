/* LENTERA PWA Service Worker — Hybrid Smart Cache Optimization V2.0 */
'use strict';

const CACHE_PREFIX = 'lentera-pwa-';
const CACHE_NAME = CACHE_PREFIX + 'v2-0';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './LENTERA_SmartCache_IndexedDB_V1_1.js'
];
const STATIC_ASSETS = new Set(APP_SHELL.map(function (path) {
  return new URL(path, self.registration.scope).href;
}));

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return cache.addAll(APP_SHELL);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (key) {
      return key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME ? caches.delete(key) : Promise.resolve(false);
    }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Jangan pernah menyimpan respons API/autentikasi ke Cache API.
  if (url.pathname.includes('/api/') || url.searchParams.has('action')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(function (response) {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put('./index.html', copy); });
      }
      return response;
    }).catch(function () {
      return caches.match('./index.html').then(function (cached) {
        return cached || new Response('LENTERA sedang offline. Silakan sambungkan kembali ke internet.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      });
    }));
    return;
  }

  if (STATIC_ASSETS.has(url.href)) {
    event.respondWith(caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    }));
  }
});
