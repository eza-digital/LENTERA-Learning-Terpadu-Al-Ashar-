/* LENTERA PWA V1.1 — identitas terpisah; cache terbatas untuk app shell saja. */
'use strict';
const CACHE_PREFIX = 'lentera-pwa-';
const CACHE_NAME = 'lentera-pwa-v1-1';
const APP_SHELL = [
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-512-maskable.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return; // POST/API tidak pernah di-cache.

  const url = new URL(request.url);
  const scopeUrl = new URL(self.registration.scope);
  if (url.origin !== scopeUrl.origin) return; // Google Fonts/CDN/API eksternal lewat jaringan.
  if (url.pathname.includes('/api/') || url.searchParams.has('action')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(new URL('./index.html', scopeUrl).href, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(new URL('./index.html', scopeUrl).href);
        if (cached) return cached;
        return new Response('LENTERA sedang offline. Hubungkan perangkat ke internet lalu coba kembali.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // Hanya file app-shell lokal yang tercantum dalam allowlist boleh disimpan.
  const allowed = APP_SHELL.map(path => new URL(path, scopeUrl).href);
  if (!allowed.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok) await cache.put(request, response.clone());
    return response;
  })());
});
