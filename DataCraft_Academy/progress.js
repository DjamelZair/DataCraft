/* Combining two copies of the same progress, and local backups.
   merge() is used for another open window and for imported files. Both sides get the same outcome whichever of them
   merges, so two windows always agree. Nothing finished is ever removed. */
const Progress=(()=>{
const DAY=86400000,steps=[1,3,7,16,35,70],obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{},n=x=>Number.isFinite(x)?x:0;
/* The same content gives the same text, whatever the order of its keys. */
const text=x=>x&&typeof x==='object'?Array.isArray(x)?'['+x.map(text).join()+']':'{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+text(x[k])).join()+'}':JSON.stringify(x)??'null';
const same=(a,b)=>text(a)===text(b),greater=(a,b)=>text(a)>text(b)?a:b,keys=(...os)=>[...new Set(os.flatMap(o=>Object.keys(obj(o))))],union=(a,b)=>[...new Set([...(a||[]),...(b||[])])].sort();
const each=(a,b,base,f)=>{const out={};for(const k of keys(a,b)){const v=f(obj(a)[k],obj(b)[k],obj(base)[k],k);if(v!==undefined)out[k]=v}return out};
/* A number that only counts up. With a shared starting point both additions count; without one the highest is used. */
const count=(a,b,base)=>base===undefined?Math.max(n(a),n(b)):Math.max(n(a),n(b),n(a)+n(b)-n(base));
/* One value that changed on one side: that side. Changed on both sides: always the same choice. */
const changed=(a,b,base)=>same(a,b)||same(b,base)?a:same(a,base)?b:greater(a,b);
const answers=d=>Object.values(obj(d?.answers)).filter(x=>x?.length).length,touched=d=>n(d.saved)||n(d.started);
/**
 * @param a this copy  @param b the other copy  @param base the last version both had, if known
 * @param keepMine with no dates to compare, keep the text of copy a (for imports)
 * @returns {{state:object,conflicts:string[]}} conflicts: unfinished work that differed
 */
function merge(a,b,base,{keepMine=false}={}){
 if(n(a.epoch)!==n(b.epoch))return {state:structuredClone(n(a.epoch)>n(b.epoch)?a:b),conflicts:[]};/* progress was replaced on purpose */
 const conflicts=[],o=base?obj(base):undefined,part=k=>o&&obj(o[k]);
 const either=(x,y,was)=>o&&same(x,was)?y:o&&same(y,was)?x:keepMine?x:greater(x,y);
 const s={};for(const k of keys(a,b))s[k]=k in a&&k in b?o?changed(a[k],b[k],o[k]):keepMine?a[k]??b[k]:a[k]==null?b[k]:b[k]==null?a[k]:greater(a[k],b[k]):k in a?a[k]:b[k];
 s.done=each(a.done,b.done,0,(x,y)=>x&&y?Math.min(x,y):x||y);
 s.days=union(a.days,b.days);
 if(!o){const at=x=>n(obj(x.done)[x.last]);s.last=at(a)===at(b)?a.last&&b.last?greater(a.last,b.last):a.last||b.last||null:at(a)>at(b)?a.last:b.last}
 /* The latest answer on a review card decides. Its moment follows from the next date and the step. */
 s.review={};s.reviewStep={};
 for(const k of keys(a.review,b.review,a.reviewStep,b.reviewStep)){
  const side=x=>({date:obj(x.review)[k],step:obj(x.reviewStep)[k]}),when=x=>x.date===undefined?-1:n(x.date)-steps[Math.min(5,n(x.step))]*DAY,x=side(a),y=side(b);
  const r=when(x)!==when(y)?when(x)>when(y)?x:y:n(x.step)!==n(y.step)?n(x.step)<n(y.step)?x:y:greater(x,y);
  if(r.date!==undefined)s.review[k]=r.date;if(r.step!==undefined)s.reviewStep[k]=r.step;
 }
 s.exams=each(a.exams,b.exams,0,(x,y)=>{if(!x||!y)return x||y;const seen=new Map();for(const h of [...(x.history||[]),...(y.history||[])]){const k=h.date+'|'+h.score;seen.set(k,seen.has(k)?greater(seen.get(k),h):h)}
  return {...x,best:Math.max(n(x.best),n(y.best)),passed:!!(x.passed||y.passed),history:[...seen.values()].sort((p,q)=>p.date<q.date?1:p.date>q.date?-1:text(p)<text(q)?1:-1).slice(0,20)}});
 s.examSeen=each(a.examSeen,b.examSeen,part('examSeen'),(x,y,w)=>each(x,y,w,(p,q,r)=>count(p,q,o?n(r):undefined)));
 s.work=each(a.work,b.work,part('work'),(x,y,w)=>{if(!x||!y)return x||y;const c=k=>count(x[k],y[k],o?n(obj(w)[k]):undefined),sol=[x.solution,y.solution].filter(Boolean).sort().pop();
  return {tries:c('tries'),fails:c('fails'),help:n(x.solved)===n(y.solved)?Math.max(n(x.help),n(y.help)):n((n(x.solved)>n(y.solved)?x:y).help),solved:Math.max(n(x.solved),n(y.solved)),...('alone' in x||'alone' in y?{alone:!!(x.alone||y.alone)}:{}),...(sol?{solution:sol}:{})}});
 s.skills=each(a.skills,b.skills,part('skills'),(x,y,w)=>{if(!x||!y)return x||y;const c=k=>count(x[k],y[k],o?n(obj(w)[k]):undefined),independent=union(x.independent,y.independent);
  return {practised:Math.max(c('practised'),independent.length),independent,hints:c('hints'),newTried:c('newTried'),newPassed:c('newPassed'),days:union(x.days,y.days)}});
 /* Unfinished SQL: the latest change wins, and removing a draft is a change too. */
 s.drafts={};s.draftAt=each(a.draftAt,b.draftAt,0,(x,y)=>Math.max(n(x),n(y)));
 for(const k of keys(a.drafts,b.drafts)){
  const x=obj(a.drafts)[k],y=obj(b.drafts)[k],tx=n(obj(a.draftAt)[k]),ty=n(obj(b.draftAt)[k]);
  const v=tx!==ty?tx>ty?x:y:x===undefined?y:y===undefined?x:either(x,y,part('drafts')?.[k]);
  if(x!==undefined&&y!==undefined&&x!==y)conflicts.push(k);if(v!==undefined)s.drafts[k]=v;
 }
 s.examDrafts=each(a.examDrafts,b.examDrafts,part('examDrafts'),(x,y,w,key)=>{
  const sent=d=>d&&(s.exams[key]?.history||[]).some(h=>h.started&&h.started===d.started);if(sent(x))x=undefined;if(sent(y))y=undefined;if(!x||!y)return x||y;
  if(x.started!==y.started||!same(x.order,y.order)){/* two attempts: one with answers goes before an empty one, then the latest */
   if(answers(x)&&answers(y))conflicts.push('exam:'+key);if(!!answers(x)!==!!answers(y))return answers(x)?x:y;return touched(x)!==touched(y)?touched(x)>touched(y)?x:y:keepMine?x:greater(x,y)}
  const d={...x,options:{...y.options,...x.options},answers:{},when:{},saved:Math.max(n(x.saved),n(y.saved))};d.at=n(x.saved)===n(y.saved)?Math.max(n(x.at),n(y.at)):(n(x.saved)>n(y.saved)?x:y).at;
  for(const i of keys(x.answers,y.answers)){const p=x.answers[i],q=y.answers[i],tp=n(x.when?.[i]),tq=n(y.when?.[i]);
   const v=p===undefined?q:q===undefined?p:tp!==tq?tp>tq?p:q:either(p,q,obj(w?.answers)[i]);if(p?.length&&q?.length&&!same(p,q))conflicts.push('exam:'+key+':'+i);d.answers[i]=v;if(tp||tq)d.when[i]=Math.max(tp,tq)}
  if(!d.saved)delete d.saved;if(!Object.keys(d.when).length)delete d.when;return d});
 return {state:structuredClone(s),conflicts};
}
/* Changes an object into another one without replacing it, because an open exam or exercise still points to its parts. */
function become(target,source){
 for(const k of Object.keys(target))if(!(k in source))delete target[k];
 for(const [k,v] of Object.entries(source)){const t=target[k];if(v&&t&&typeof v==='object'&&typeof t==='object'&&!Array.isArray(v)&&!Array.isArray(t))become(t,v);else if(!same(t,v))target[k]=v}
 return target;
}
const lessons=raw=>{try{return Object.keys(obj(JSON.parse(raw).done)).length}catch{return 0}};
/* Nothing worth a backup: no finished lesson, exam or unfinished work. */
const empty=raw=>{try{const x=JSON.parse(raw);return !['done','exams','examDrafts','drafts','skills'].some(k=>Object.keys(obj(x[k])).length)}catch{return !raw}};
/* Backups are kept apart from the progress itself (IndexedDB), so a mistake in one does not damage the other.
   Kept: the last 14 days, 5 updates, and 10 moments just before something was replaced or combined. */
const KEEP={day:14,update:5,before:10};
const Backups=(()=>{
 let opening;const db=()=>opening||(opening=new Promise((ok,no)=>{const r=indexedDB.open('datacraft-backups',1);r.onupgradeneeded=()=>r.result.createObjectStore('backups',{keyPath:'id'});r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)};r.onerror=()=>no(r.error)}).catch(e=>{opening=null;throw e}));
 const run=async(mode,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('backups',mode,mode==='readwrite'?{durability:'strict'}:{}),r=f(t.objectStore('backups'));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})};
 const list=async()=>(await run('readonly',s=>s.getAll())).sort((a,b)=>b.at-a.at);
 /* kind: day, update or before. The first copy of a day or an update is the one that counts. */
 async function add(kind,id,raw,why){
  if(empty(raw))return false;const old=await list();
  if(old.some(x=>x.id===kind+'-'+id)||kind!=='before'&&old[0]?.raw===raw)return true;
  await run('readwrite',s=>{s.put({id:kind+'-'+id,kind,at:Date.now(),why,raw,lessons:lessons(raw),version:APP.version})});
  const extra=old.filter(x=>x.kind===kind).slice(KEEP[kind]-1);if(extra.length)await run('readwrite',s=>{for(const x of extra)s.delete(x.id)});return true;
 }
 return {list,add,before:(raw,why)=>add('before',Date.now()+'-'+Math.random().toString(36).slice(2,7),raw,why)};
})();
return {merge,become,same,empty,lessons,Backups,KEEP};
})();
if(typeof module!=='undefined')module.exports=Progress;
