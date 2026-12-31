// Lets the app open offline, and shows the evening reminder.
var CACHE = 'mood-1', SHELL = ['./', 'app.css', 'moodfile.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', '../styles.css', '../fonts/ArchivoBlack-Regular.woff2', '../fonts/SpaceMono-Regular.woff2', '../fonts/SpaceMono-Bold.woff2'];
self.addEventListener('install', function(e){ self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); })); });
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf('mood-') === 0 && k !== CACHE; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); }));
});
// newest from the network, saved copy when offline. GitHub's API is never touched or stored.
self.addEventListener('fetch', function(e){
  if(e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).catch(function(){ return caches.match(e.request, { ignoreSearch: true }).then(function(r){ return r || Response.error(); }); }));
});
self.addEventListener('push', function(e){
  e.waitUntil(self.registration.showNotification('Mood check', { body: 'How is it, 0 to 10? Tap to log it.', icon: 'icon-192.png', tag: 'mood' }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function(ws){ return ws.length ? ws[0].focus() : self.clients.openWindow('./'); }));
});
