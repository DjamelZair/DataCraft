function labRows(db,sql){const r=db.exec(sql);return r.length?r[r.length-1].values:[]}
function sameLabRows(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function validateBuild(db,l,result){
 return l.checks.map(test=>{
  try{
   if(test.reject||test.accept){
    db.run('SAVEPOINT validation_probe');
    let worked=true;
    try{db.run(test.sql)}catch(e){worked=false}
    finally{db.run('ROLLBACK TO validation_probe; RELEASE validation_probe')}
    return {label:test.label,ok:test.reject?!worked:worked};
   }
   const actual=test.sql?labRows(db,test.sql):(result.length?result[result.length-1].values:[]);
   return {label:test.label,ok:sameLabRows(actual,test.rows)};
  }catch(e){return {label:test.label,ok:false}}
 });
}
function executeBuild(SQL,l,query){
 const db=new SQL.Database();
 try{
  db.run('PRAGMA foreign_keys=ON');db.run(Datasets[l.dataset||'bank'].build(1,'sqlite'));if(l.seed)db.run(l.seed);
  const result=Engines.collect(db,query);
  const summaries=labRows(db,"SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map(r=>r[0]);
  const tables=summaries.map(name=>{
   const safe='"'+name.replace(/"/g,'""')+'"';
   return {name,columns:db.exec('PRAGMA table_info('+safe+')'),rows:db.exec('SELECT * FROM '+safe+' LIMIT 50')};
  });
  const validations=validateBuild(db,l,result);
  return {result,tables,validations,passed:validations.every(x=>x.ok)};
 }finally{db.close()}
}
function buildLesson(c,l){shell(c,l);buildWorkspace($('#lessonbody'),l,{onPass(){complete(l);passActions(c,l)}})}
function buildWorkspace(body,l,opts={}){
 const key=opts.mode?opts.mode+':'+l.id:l.id,src={dataset:l.dataset||'bank',engine:'sqlite',setup:l.seed||''};let tries=0;
 body.innerHTML='<div class="build-layout"><section class="panel build-instructions"><div class="eyebrow">Database workshop · SQLite</div>'+(opts.hideTheory?'':'<h2>Understand the concept</h2><p class="theory">'+esc(l.theory)+'</p>'+exampleHTML(l))+'<div class="task"><strong>Your assignment</strong><p>'+esc(l.task)+'</p></div>'+dataNotes(l.task,src)+'<p class="notice">Each run starts with a fresh fictional database. You can safely create, modify and delete tables or rows here.</p><div id="help"></div><div class="build-initial" id="initial-schema"></div></section><section class="build-workspace"><div class="panel build-editor"><div class="editor-heading"><strong>workshop.sql</strong><span class="muted">SQLite</span></div><textarea id="build-query"></textarea>'+keysNote+'<div class="actionbar"><button class="btn secondary" id="build-reset">Reset code</button><button class="btn secondary" id="build-run">Run code</button><button class="btn primary" id="build-check">Check answer</button></div>'+statusRegion()+'<div id="pass-actions"></div></div><div class="panel build-output"><div class="tabs build-tabs"><button class="tab active" id="out-result" aria-pressed="true">Output</button><button class="tab" id="out-data" aria-pressed="false">Tables</button><button class="tab" id="out-schema" aria-pressed="false">Schema</button></div><div id="build-results"><p class="empty">Run your code to see output or inspect table changes.</p></div><div id="build-data" class="hidden"></div><div id="build-schema" class="hidden"></div></div></section></div>';
 let busy=false, latest=null;
 $('#build-query').value=draftOr(key,l.starter||'');
 const query=SqlEditor.mount($('#build-query'),{...src,label:'SQL workspace',hint:'Write your SQL here…',task:l.task,run:()=>run(false),check:()=>run(true)});explorerBox($('#initial-schema'),src);
 const reset=keepDraft(query,$('#build-reset'),key,l.starter||'');
 const ladder=helpLadder($('#help'),l,()=>tries>0||Mastery.work(l.id).fails>0);
 const tabs=['result','data','schema'];
 function showTab(t){
  for(const name of tabs){$('#out-'+name).classList.toggle('active',name===t);$('#out-'+name).setAttribute('aria-pressed',name===t);$('#build-'+(name==='result'?'results':name)).classList.toggle('hidden',name!==t)}
 }
 tabs.forEach(t=>$('#out-'+t).onclick=()=>showTab(t));
 function tableList(tables,field){
  return tables.map(t=>'<details '+(t.name===l.focus?'open':'')+' class="sql-table"><summary>'+esc(t.name)+'</summary>'+(t[field].length?resultHTML(t[field]):'<p class="empty">This table has no rows yet.</p>')+'</details>').join('')||'<p class="empty">No tables available.</p>';
 }
 function display(data){
  latest=data;
  $('#build-results').innerHTML=data.result.length?outputHTML(data.result,query.value,src):'<div class="ran"><strong>✓ Your SQL ran without errors.</strong><p>Open Tables or Schema to inspect the resulting database.</p></div>';
  $('#build-data').innerHTML=tableList(data.tables,'rows');
  $('#build-schema').innerHTML=tableList(data.tables,'columns');
 }
 async function start(){
  try{
   const SQL=await sqlPromise;let initial=executeBuild(SQL,l,'SELECT 1 WHERE 0;');
   if(!document.contains(body))return;
   if(!latest){$('#build-data').innerHTML=tableList(initial.tables,'rows');$('#build-schema').innerHTML=tableList(initial.tables,'columns')}
  }catch(e){if(document.contains(body))feedback(false,'SQL engine unavailable: '+esc(e.message))}
 }
 async function run(grade){
  if(busy)return;
  const early=grade?Grader.precheck(query.value):null;if(early){showDiagnosis(l,early,{free:true});return}
  putAwayKeyboard(query);busy=true;$('#build-run').disabled=$('#build-check').disabled=true;$('#feedback').hidden=true;
  try{
   const SQL=await sqlPromise;
   if(!document.contains(body))return;
   const data=executeBuild(SQL,l,query.value);display(data);showTab(data.result.length?'result':'data');
   if(grade){
    const checks=data.validations.map(t=>'<div class="lab-check '+(t.ok?'pass':'fail')+'">'+(t.ok?'✓ ':'× Not yet: ')+esc(t.label)+'</div>').join('');
    tries++;const r=Mastery.attempt(l,data.passed,{unfamiliar:opts.unfamiliar});
    if(data.passed){delete state.drafts[key];save();ladder.done();feedback(true,'<strong>All checks passed!</strong>'+(r.alone?' You solved it without help.':'')+checks);opts.onPass?.({alone:r.alone})}
    else {feedback(false,'<strong>Some checks did not pass.</strong> Lines marked “Not yet” are rules your database does not enforce or meet.'+checks);ladder.draw();opts.onFail?.()}
   }
  }catch(e){if(document.contains(body)){tries++;$('#build-results').innerHTML=errorHTML(e.message);showTab('result');feedback(false,'<strong>Your SQL did not run.</strong> The message is under Output.');ladder.draw()}}
  finally{busy=false;if(document.contains(body))$('#build-run').disabled=$('#build-check').disabled=false}
 }
 $('#build-reset').onclick=()=>{reset();$('#feedback').hidden=true;$('#build-results').innerHTML='<p class="empty">Run your code to see output.</p>';latest=null;start();showTab('result')};
 $('#build-run').onclick=()=>run(false);
 $('#build-check').onclick=()=>run(true);
 start();
}
