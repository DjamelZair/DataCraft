/* An update is all or nothing: the new files are downloaded under their own address, checked as one set, and
   only then used. The app therefore never mixes versions. After changing a file, run: node tests/update.mjs --write
   This file only handles downloaded app files. It must never touch progress (localStorage) or backups (IndexedDB),
   and never reload an open page. tests/update.mjs checks this.
   Database engines (vendor/) are large and versioned: stored on first use, then served from the cache. */
const VERSION='3b6801bf7008',CACHE='datacraft-static-'+VERSION,VENDOR='datacraft-vendor-pglite0.6.4-duckdb1.33.1';
const assets=["./", "./index.html", "./style.css", "./courses.js", "./challenges.js", "./hints.js", "./exams.js", "./build-labs.js", "./pro-courses.js", "./exam-bank.js", "./foundations.js", "./dictionary.js", "./codemirror.js", "./editor.js", "./explorer.js", "./grader.js", "./datasets.js", "./engines.js", "./mastery.js", "./exam-engine.js", "./workbench.js", "./build-engine.js", "./mixed.js", "./version.js", "./progress.js", "./saved.js", "./app.js", "./sql-wasm.js", "./sql-wasm.wasm", "./manifest.json", "./icon.png"];
async function install(){
 const files=await Promise.all(assets.map(async a=>{const r=await fetch(a+'?v='+VERSION,{cache:'no-store'});if(!r.ok)throw Error(a+' '+r.status);return {a,type:r.headers.get('content-type')||'',body:await r.arrayBuffer()}}));
 const all=new Uint8Array(await new Blob(files.map(f=>f.body)).arrayBuffer()),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',all))].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(!hash.startsWith(VERSION))throw Error('The files do not belong to one version yet. The browser tries again later.');
 const c=await caches.open(CACHE);await Promise.all(files.map(f=>c.put(f.a,new Response(f.body,{headers:{'content-type':f.type}}))));await self.skipWaiting();
}
self.addEventListener('install',e=>e.waitUntil(install()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^datacraft-(static|vendor)-/.test(k)&&k!==CACHE&&k!==VENDOR).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==location.origin)return;
 if(url.pathname.includes('/vendor/')){e.respondWith(caches.open(VENDOR).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.status===200)e.waitUntil(c.put(e.request,r.clone()).catch(()=>{}));return r}));return}
 e.respondWith(caches.open(CACHE).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request).catch(async()=>e.request.mode==='navigate'&&await c.match('./index.html')||Response.error())));
});
