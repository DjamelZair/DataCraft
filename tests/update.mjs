// Publishes a new version while the browser may still reuse the old files (max-age=600, as on GitHub Pages).
// The installed app must move to the new version, offline too, without mixing files. Run: node tests/update.mjs
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {launch} from './server.mjs';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'../DataCraft_Academy'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json','.png':'image/png'};let version='old';
const srv=http.createServer((q,r)=>{
 let p=new URL(q.url,'http://x').pathname;if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);return r.end()}
 let b=fs.readFileSync(f);if(p==='/sw.js')b=b.toString().replace(/datacraft-static-v\w+/,'datacraft-static-'+version);else if(p==='/app.js')b='window.appVersion="'+version+'";\n'+b;else if(p==='/mixed.js')b='window.otherVersion="'+version+'";\n'+b;
 r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','cache-control':'max-age=600'});r.end(b)});
await new Promise(d=>srv.listen(0,'127.0.0.1',d));const url='http://127.0.0.1:'+srv.address().port+'/',b=await launch(),ctx=await b.newContext();let bad=0;const is=(ok,m)=>{if(!ok)bad++;console.log(ok?'ok  ':'FAIL',m)};
const visit=async()=>{const p=await ctx.newPage();await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(1200);const v=await p.evaluate(()=>window.appVersion+'/'+window.otherVersion);await p.close();return v};
await visit();is(await visit()==='old/old','old version in use');version='new';await visit();is(await visit()==='new/new','new version after the app is opened again');
await ctx.setOffline(true);is(await visit()==='new/new','new version offline');await b.close();srv.close();process.exit(bad?1:0);
