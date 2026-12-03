// Офлайн-режим: файлы приложения хранятся в кэше браузера.
const VER = 'fr-3.20.1';
const RUNTIME = 'fr-runtime';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const CDN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VER && k !== RUNTIME).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin === location.origin){
    // страница: сначала сеть (чтобы приходили обновления), если сети нет или она медленная — кэш
    e.respondWith((async () => {
      const cache = await caches.open(VER);
      try{
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 4000);
        const res = await fetch(req, { signal: ctl.signal }); clearTimeout(tm);
        if(res.ok) cache.put(req, res.clone());
        return res;
      }catch(err){
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('index.html')) || Response.error();
      }
    })());
    return;
  }
  if(CDN.includes(url.hostname)){
    // шрифты и Firebase: из кэша сразу, в фоне обновляем
    e.respondWith((async () => {
      const cache = await caches.open(RUNTIME);
      const hit = await cache.match(req);
      const net = fetch(req).then(res => { if(res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
  }
  // всё остальное (Firestore, переводчики, словари) идёт напрямую
});
