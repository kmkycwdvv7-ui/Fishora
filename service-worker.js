'use strict';
// Only Fishora files are stored here. No batch download of maps or remote APIs.
const CACHE='fishora-v2-8-compagnon-1';
const APP=['./','./index.html','./interface.css','./chart.svg','./data.js','./terrain.js','./weather.css','./station-weather.js','./station-index.json','./local-stations.json','./fishora-app-v28.js','./cap.css','./companion.css','./cap-engine.js','./leaflet-local.js','./leaflet-local.css','./icon.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest'];
const scoped=name=>new URL(name,self.registration.scope).href;
const assets=new Set(APP.map(scoped));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>
 cache.addAll(APP.map(p=>new Request(scoped(p),{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('fishora-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 const canonical=u.origin+u.pathname;
 if(!assets.has(canonical))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const local=await cache.match(req.mode==='navigate'?scoped('./index.html'):canonical);
  return local||fetch(req);
 })());
});
