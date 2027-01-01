/* App files: network first, so updates arrive, with the cache as offline fallback.
   The host lets browsers reuse files for some minutes, so app files always ask the server; otherwise versions could mix.
   Database engines (vendor/) are large and versioned: stored on first use, then served from the cache. */
const CACHE='datacraft-static-v6',VENDOR='datacraft-vendor-pglite0.6.4-duckdb1.33.1';
const assets=["./", "./index.html", "./style.css", "./courses.js", "./challenges.js", "./hints.js", "./exams.js", "./build-labs.js", "./pro-courses.js", "./exam-bank.js", "./foundations.js", "./dictionary.js", "./codemirror.js", "./editor.js", "./explorer.js", "./grader.js", "./datasets.js", "./engines.js", "./mastery.js", "./exam-engine.js", "./workbench.js", "./build-engine.js", "./mixed.js", "./app.js", "./sql-wasm.js", "./sql-wasm.wasm", "./manifest.json", "./icon.png"];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(assets.map(a=>new Request(a,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('datacraft-')&&k!==CACHE&&k!==VENDOR).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==location.origin)return;
 if(url.pathname.includes('/vendor/')){e.respondWith(caches.open(VENDOR).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.status===200)e.waitUntil(c.put(e.request,r.clone()).catch(()=>{}));return r}));return}
 e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(()=>caches.match(e.request).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))));
});
