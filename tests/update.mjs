// An installed app must move to a new version as a whole. The server here behaves like GitHub Pages (files may be reused
// for ten minutes) and can be slow or halfway through publishing.
// Run: node tests/update.mjs          checks the version number in sw.js and the update itself
//      node tests/update.mjs --write  sets the version number after a file has changed
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'../DataCraft_Academy'),read=f=>fs.readFileSync(path.join(root,f)),sw=read('sw.js').toString();
const assets=JSON.parse(sw.match(/const assets=(\[.*?\]);/)[1]).map(a=>a==='./'?'index.html':a.slice(2)),sum=get=>crypto.createHash('sha256').update(Buffer.concat(assets.map(get))).digest('hex').slice(0,12),number=/VERSION='\w+'/;
/* The build on My progress is a code over all files except version.js itself. */
const build=()=>crypto.createHash('sha256').update(Buffer.concat(assets.filter(a=>a!=='version.js').map(read))).digest('hex').slice(0,7),buildText=/build:'\w*'/;
if(process.argv.includes('--write')){fs.writeFileSync(path.join(root,'version.js'),read('version.js').toString().replace(buildText,"build:'"+build()+"'"));fs.writeFileSync(path.join(root,'sw.js'),sw.replace(number,"VERSION='"+sum(read)+"'"));console.log('version',sum(read));process.exit(0)}
let bad=0;const is=(ok,m)=>{if(!ok)bad++;console.log(ok?'ok  ':'FAIL',m)};
is(sw.includes("VERSION='"+sum(read)+"'")&&read('version.js').toString().includes("build:'"+build()+"'"),'version number belongs to these files (otherwise run: node tests/update.mjs --write)');
const scripts=[...read('index.html').toString().matchAll(/(?:src|href)="(?:\.\/)?([^":#]+\.(?:js|css|json|png))"/g)].map(m=>m[1]);is(scripts.length>20&&scripts.every(f=>assets.includes(f)),'every file of the page is part of the update: '+scripts.filter(f=>!assets.includes(f)));
/* The worker may only know app files. Comments are left out of this check. */
const code=sw.replace(/\/\*[\s\S]*?\*\//g,'');is(!/indexedDB|localStorage|navigate\(|postMessage|storage\b/.test(code)&&/\^datacraft-\(static\|vendor\)-/.test(code),'the worker has no access to progress or backups and never reloads a page');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json','.png':'image/png'},{launch}=await import('./server.mjs'),marked=['app.js','mixed.js','workbench.js'];
const file=(f,v)=>{const b=read(f);return marked.includes(f)?Buffer.concat([Buffer.from('(window.parts=window.parts||[]).push("'+v+'");\n'),b]):b};
let version='old',delay=0,lagging='';
const srv=http.createServer(async(q,r)=>{
 const u=new URL(q.url,'http://x'),f=u.pathname==='/'?'index.html':u.pathname.slice(1);if(f.includes('..')||!fs.existsSync(path.join(root,f))){r.writeHead(404);return r.end()}
 const b=f==='sw.js'?sw.replace(number,"VERSION='"+sum(x=>file(x,version))+"'"):file(f,f===lagging?'old':version);if(delay&&f!=='sw.js')await new Promise(d=>setTimeout(d,delay*(1+assets.indexOf(f)%7)));
 r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','cache-control':'max-age=600'});r.end(b)});
await new Promise(d=>srv.listen(0,'127.0.0.1',d));const url='http://127.0.0.1:'+srv.address().port+'/',b=await launch(),ctx=await b.newContext();
const visit=async(wait=1500)=>{const p=await ctx.newPage();await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(wait);const v=await p.evaluate(()=>window.parts.join());await p.close();return v};
const old='old,old,old',fresh='new,new,new';await visit();is(await visit()===old,'old version in use');
/* Progress with an unfinished exam, and a page that stays open during the whole update. */
const page=await ctx.newPage();await page.goto(url);await page.evaluate(async()=>{for(let i=0;i<12;i++)complete(all[i]);setDraft('sql-5','SELECT my draft');location.hash='exam/sql';await new Promise(d=>setTimeout(d,100));const v=CM.EditorView.findFromDOM(document.querySelector('#exam-query'));if(v)v.dispatch({changes:{from:0,insert:'SELECT my answer'},userEvent:'input'});await Progress.Backups.before(localStorage.getItem('datacraft-v1'),'test')});
const stored=()=>page.evaluate(async()=>[localStorage.getItem('datacraft-v1'),(await Progress.Backups.list()).filter(x=>x.why==='test').map(x=>x.raw).join()]),mine=await stored();is(mine[0].includes('SELECT my answer')&&mine[1]===mine[0],'progress and a backup before the update');
const kept=async m=>{const s=await stored();is(s[0]===mine[0]&&s[1]===mine[1],'progress, unfinished exam and backup unchanged: '+m)};
version='new';lagging='mixed.js';await visit();is(await visit()===old,'half-published version is not used');await kept('after a failed update');
lagging='';delay=250;const during=[];for(let i=0;i<5;i++)during.push(await visit(150));is(during.every(v=>v===old||v===fresh),'never a mix while the update downloads: '+[...new Set(during)].join(' | '));
delay=0;await visit();is(await visit()===fresh,'new version after the app is opened again');await kept('after the update');is(await page.evaluate(()=>window.parts.join()+location.hash+SqlEditor.valueOf(document.querySelector('#exam-query')))===old+'#exam/sqlSELECT my answer','a page that was open keeps running undisturbed');await page.evaluate(()=>complete(all[20]));await page.reload();is(await page.evaluate(()=>window.parts.join()+Object.keys(state.done).length+SqlEditor.valueOf(document.querySelector('#exam-query')))===fresh+'13SELECT my answer','and continues in the new version with its latest progress');await ctx.setOffline(true);is(await visit()===fresh,'new version offline');
await b.close();srv.close();process.exit(bad?1:0);
