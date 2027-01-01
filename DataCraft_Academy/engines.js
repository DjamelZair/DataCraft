/* Database engines behind one interface: run(engine,dataset,seed,sql,{write,verify}) -> result sets.
   Every run starts from the original data. PostgreSQL and DuckDB load only when first used. */
const Engines=(()=>{
const info={sqlite:{name:'SQLite',note:'SQLite dialect'},postgres:{name:'PostgreSQL',note:'PostgreSQL, running in your browser with PGlite',size:'17 MB'},duckdb:{name:'DuckDB',note:'DuckDB, an analytical engine running in your browser',size:'37 MB'}};
const MAX=50000,ready={},snapshots={};
const once=(k,f)=>ready[k]||(ready[k]=f().catch(e=>{delete ready[k];throw e}));
const at=p=>new URL('./vendor/'+p,document.baseURI).href;

/* Like db.exec, but a SELECT without rows still gives its (empty) result set. */
function collect(db,text){const sets=[];for(const st of db.iterateStatements(text)){const columns=st.getColumnNames(),values=[];while(st.step()){if(columns.length)values.push(st.get());if(values.length>MAX)throw Error('Stopped after '+MAX+' rows. Check for a missing join condition or an endless recursion.')}if(columns.length)sets.push({columns,values})}return sets}
async function sqlite(dataset,seed,sql,{write,verify,setup}={}){
 const SQL=await sqlPromise,k=dataset+seed;
 if(!snapshots[k]){const d=new SQL.Database();try{d.run(Datasets[dataset].build(seed,'sqlite'));snapshots[k]=d.export()}finally{d.close()}}
 const db=new SQL.Database(snapshots[k]);
 try{db.run('PRAGMA foreign_keys=ON');if(setup)db.run(setup);if(!write)db.run('PRAGMA query_only=ON');const sets=collect(db,sql);return verify?collect(db,verify):sets}finally{db.close()}
}

const pg=()=>once('pg',async()=>{const {PGlite}=await import(at('pglite/index.js'));const db=await PGlite.create();return {db,loaded:new Set()}});
const pgParsers={20:Number,1700:Number,1082:String,1114:String,1184:String,1186:String,114:String,3802:String};
async function postgres(dataset,seed,sql,{write,verify}={}){
 const s=await pg(),schema=dataset+'_'+seed;
 const collect=async text=>(await s.db.exec(text,{rowMode:'array',parsers:pgParsers})).filter(r=>r.fields.length).map(r=>({columns:r.fields.map(f=>f.name),values:r.rows.map(row=>row.map(v=>Array.isArray(v)?JSON.stringify(v):v))}));
 if(!s.loaded.has(schema)){await s.db.exec('DROP SCHEMA IF EXISTS '+schema+' CASCADE;CREATE SCHEMA '+schema+';SET search_path TO '+schema+';'+Datasets[dataset].build(seed,'postgres')+';ANALYZE;');s.loaded.add(schema)}
 /* COMMIT or ROLLBACK inside the learner's SQL would escape our own transaction, so start afresh after it. */
 const escapes=/\b(commit|rollback|abort|end\s*;|begin|start\s+transaction)\b/i.test(sql);
 try{
  await s.db.exec('BEGIN'+(write?'':' READ ONLY')+';SET LOCAL search_path TO '+schema+";SET LOCAL statement_timeout='20s';");
  const sets=await collect(sql);return verify?await collect(verify):sets;
 }finally{await s.db.exec('ROLLBACK').catch(()=>{});await s.db.exec('RESET ALL');if(escapes)s.loaded.delete(schema)}
}

const duck=()=>once('duck',async()=>{
 const d=await import(at('duckdb/duckdb.js'));
 const db=new d.AsyncDuckDB(new d.VoidLogger(),new Worker(at('duckdb/duckdb-browser-eh.worker.js')));
 await db.instantiate(at('duckdb/duckdb-eh.wasm'));
 await db.open({query:{castBigIntToDouble:true,castDecimalToDouble:true}});
 return {db,con:await db.connect(),loaded:new Set()};
});
function arrow(table){
 const fields=table.schema.fields,types=fields.map(f=>String(f.type));
 const cell=(v,t)=>{
  if(v===null||v===undefined)return null;
  if(/^Date/.test(t))return new Date(Number(v)).toISOString().slice(0,10);
  if(/^Timestamp/.test(t))return new Date(Number(v)).toISOString().slice(0,19).replace('T',' ');
  if(typeof v==='object')return typeof v.toJSON==='function'?JSON.stringify(v.toJSON(),(_,x)=>typeof x==='bigint'?Number(x):x):String(v);
  return v;
 };
 const cols=fields.map((_,i)=>table.getChildAt(i)),values=[];
 for(let r=0;r<Math.min(table.numRows,MAX);r++)values.push(cols.map((c,i)=>cell(c.get(r),types[i])));
 return {columns:fields.map(f=>f.name),values};
}
async function duckdb(dataset,seed,sql,{write,verify}={}){
 const s=await duck(),schema=dataset+'_'+seed;
 if(!s.loaded.has(schema)){await s.con.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await s.con.query('CREATE SCHEMA '+schema);await s.con.query("SET schema='"+schema+"'");await s.con.query(Datasets[dataset].build(seed,'duckdb'));s.loaded.add(schema)}
 await s.con.query("SET schema='"+schema+"'");await s.con.query('BEGIN TRANSACTION'+(write?'':' READ ONLY'));
 const escapes=/\b(commit|rollback|abort|begin)\b/i.test(sql);
 try{let t=await s.con.query(sql);if(verify)t=await s.con.query(verify);return t.schema.fields.length?[arrow(t)]:[]}
 finally{await s.con.query('ROLLBACK').catch(()=>{});if(escapes)s.loaded.delete(schema)}
}
const engines={sqlite,postgres,duckdb};
/* PostgreSQL and DuckDB share one connection each, so runs wait their turn. */
let queue=Promise.resolve();
function run(engine,...args){if(engine==='sqlite')return sqlite(...args);const job=queue.then(()=>engines[engine](...args));queue=job.catch(()=>{});return job}
/* ex: {engine,dataset,answer,ordered,verify}. Checks the visible data first, then the hidden data. */
async function grade(ex,sql){
 const engine=ex.engine||'sqlite',dataset=ex.dataset||'bank',opt={write:!!ex.verify,verify:ex.verify};
 let shown=null;
 for(const seed of [1,2]){
  const sets=await run(engine,dataset,seed,sql,opt);if(seed===1)shown=sets;
  const want=(await run(engine,dataset,seed,ex.answer,opt))[0];
  const res=Grader.compare(sets,want,{ordered:ex.ordered});
  if(!res.ok)return {sets:shown,ok:false,diag:seed===1?res.diag:{code:'hidden',what:'This works on the data you can see, but not on a second, hidden dataset with the same tables.',where:'Your answer depends on something particular to the visible rows. Check fixed values, ties, NULLs and an order you did not ask for. On the hidden data: '+res.diag.what}};
  if(seed===2)return {sets:shown,ok:true,note:res.note};
 }
}
return {info,run,grade,collect,isReady:e=>e==='sqlite'||!!ready[e==='postgres'?'pg':'duck']};
})();
