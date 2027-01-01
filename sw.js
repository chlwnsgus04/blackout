const C='blackout-4882127c78',F=["./", "content/index.json", "content/p1c1.json", "css/game.css", "index.html", "js/app.js", "js/engine.js", "js/game.js", "js/machines.js", "js/map.js", "js/sound.js", "pwa.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
// 인터넷이 되면 항상 새 파일을, 끊기면 저장해 둔 파일을 씁니다.
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('blackout-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET'||u.pathname.endsWith('version.json'))return;const font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);if(u.origin!==location.origin&&!font)return;
e.respondWith((async()=>{const c=await caches.open(C);if(font){const h=await c.match(q);if(h)return h}try{const r=await fetch(q,font?{}:{cache:'no-cache'});if(r.ok||r.type==='opaque')c.put(q,r.clone());return r}catch(x){const h=await c.match(q,{ignoreSearch:true});if(h)return h;throw x}})())});
