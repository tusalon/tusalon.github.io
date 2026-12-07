/* Service worker del Planificador LR · RservasRoma
   Estrategia: red primero con respaldo en caché, para que la app
   siempre esté al día pero abra también sin conexión. */
'use strict';
var CACHE = 'planificador-v11';
var BASE = ['./', './index.html', './icono.png', './manifest.json'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(BASE); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (claves) {
      return Promise.all(claves.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  /* Nunca cachear la API de Supabase: siempre red */
  if (url.hostname.indexOf('supabase.co') !== -1) return;

  e.respondWith(
    fetch(e.request).then(function (resp) {
      if (resp && resp.ok && (url.origin === location.origin || url.hostname === 'cdn.jsdelivr.net' || url.hostname.indexOf('fonts.g') === 0 || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com')) {
        var copia = resp.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
      }
      return resp;
    }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true }).then(function (en) {
        if (en) return en;
        if (e.request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { cuerpo: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Planificador LR', {
    body: d.cuerpo || '',
    icon: 'icono.png',
    badge: 'icono.png',
    data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) {
      if ('focus' in cs[i]) { cs[i].postMessage({ abrir: url }); return cs[i].focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
