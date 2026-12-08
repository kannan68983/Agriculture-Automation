// SIP Console service worker - app shell cache. Firebase / external requests are never touched.
const CACHE = 'sip-console-v6';
const SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return Promise.all(SHELL.map(function(u){ return c.add(u).catch(function(){}); })); }));
  self.skipWaiting();
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); })); }));
  self.clients.claim();
});
self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // Firebase, fonts, weather API etc. -> network only

  // manifest.json?n=<app name>: same manifest, but with the name set in the app (so the installed app gets that name)
  if (url.pathname.slice(-14) === '/manifest.json' && url.searchParams.get('n')) {
    var plain = url.origin + url.pathname;
    e.respondWith(
      fetch(plain, { cache: 'no-cache' })
        .catch(function(){ return caches.match(plain); })
        .then(function(r){ return r.json(); })
        .then(function(m){
          var n = String(url.searchParams.get('n')).trim().slice(0, 24) || m.name;
          m.name = n; m.short_name = n.length > 12 ? n.slice(0, 12).trim() : n;
          return new Response(JSON.stringify(m), { headers: { 'Content-Type': 'application/manifest+json' } });
        })
        .catch(function(){ return fetch(plain); })
    );
    return;
  }

  // network-first: always the newest page, cache when offline
  e.respondWith(
    fetch(req).then(function(res){
      var copy = res.clone();
      caches.open(CACHE).then(function(c){ c.put(req, copy); });
      return res;
    }).catch(function(){ return caches.match(req).then(function(r){ return r || caches.match('./'); }); })
  );
});
