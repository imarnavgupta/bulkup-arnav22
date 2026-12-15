const CACHE='bulkup-shell-5';
const assets=['./','./index.html','./style.css','./core.js','./app.js','./foods.js','./recognition-data.js','./recognition.js','./food-library.json','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(assets.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('bulkup-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).then(r=>r.ok?r:Promise.reject()).catch(()=>caches.match('./index.html')));return;}
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
