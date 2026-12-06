/* Service worker de «Tata, Roma y yo»: abre sin conexión y muestra los avisos push */
'use strict';
var CACHE = 'familia-v1';
var BASE = ['./', './index.html', './icono.png', './apple-touch-icon.png', './manifest.json'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(BASE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname.indexOf('supabase.co') !== -1) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r && r.ok && (url.origin === location.origin || url.hostname === 'cdn.jsdelivr.net' || url.hostname.indexOf('fonts.g') === 0)) {
      var copia = r.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
    }
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (en) {
      return en || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error());
    });
  }));
});

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { cuerpo: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Tata, Roma y yo', {
    body: d.cuerpo || '',
    icon: 'icono.png',
    badge: 'icono.png',
    data: { url: './' }
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) return cs[i].focus(); }
    return self.clients.openWindow('./');
  }));
});
