const V='centrale-v45';
const FILES=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^centrale-v\d+$/.test(x)&&x!==V).map(x=>caches.delete(x)))));self.clients.claim();});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==location.origin)return; // i dati non si mettono mai in cache qui
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r;}).catch(()=>caches.match(e.request)));
});

// Ricevuta (a01): all'arrivo salvo l'id come «arrivata» in una cache a parte; l'app lo scrive in centrale-data alla prima apertura.
async function segnaArrivata(id){
  if(!id)return;
  try{
    const c=await caches.open('centrale-ricevute'),k='./ricevute.json';
    const r=await c.match(k);let d={arrivate:[]};try{if(r)d=await r.json()}catch(x){}
    if(!d.arrivate.some(a=>a.id===id))d.arrivate.push({id:id,il:new Date().toISOString()});
    d.arrivate=d.arrivate.slice(-100);
    await c.put(k,new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json'}}));
  }catch(x){}
}
self.addEventListener('push',e=>{
  let d={};try{d=e.data?e.data.json():{}}catch(x){d={testo:e.data?e.data.text():''}}
  const id=d.id||'';
  e.waitUntil(Promise.all([segnaArrivata(id),self.registration.showNotification(d.titolo||'Centrale',{body:d.testo||'Ci sono novità.',icon:'icons/icon-192.png',badge:'icons/icon-192.png',tag:id||'centrale',renotify:true,requireInteraction:/^Apri subito/.test(d.titolo||''),data:{id:id}})]));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const id=(e.notification.data&&e.notification.data.id)||'';
  const url='./'+(id?'?m='+encodeURIComponent(id):'');
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{
    for(const c of l){if('focus' in c){c.postMessage({tipo:'tocco',id:id});return c.focus()}}
    return self.clients.openWindow(url);
  }));
});
