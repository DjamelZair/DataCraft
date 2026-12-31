/* One SQL workbench for lessons, playground, review and mixed practice.
   Task, editor, feedback and results stay visible together. */
function datasetSchema(dataset,engine='sqlite'){
 const d=Datasets[dataset],tables={...d.tables,...(d.extra?.[engine]||{})};
 return '<div class="schema">'+Object.entries(tables).map(([t,cols])=>'<div class="entity"><strong>'+esc(t)+'</strong>'+cols.map(c=>'<div>'+esc(c)+'</div>').join('')+'</div>').join('')+'</div><p class="muted">'+esc(d.note)+'</p>';
}
const statusRegion=()=>'<div role="status" class="status-region"><div id="feedback" hidden></div></div>';
function editorKeys(area,run,check){
 let leaving=false;
 area.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();e.shiftKey&&check?check():run();return}
  if(e.key==='Escape'){leaving=true;return}
  if(e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!leaving){e.preventDefault();area.setRangeText('  ',area.selectionStart,area.selectionEnd,'end');area.dispatchEvent(new Event('input'))}
  leaving=false;
 });
}
const keysNote='<p class="notice keys">Ctrl+Enter runs · Ctrl+Shift+Enter checks · Esc then Tab leaves the editor</p>';
/* Saves unfinished SQL, and makes Reset reversible. */
function keepDraft(area,button,key,starter){
 const saved=state.drafts[key];area.value=typeof saved==='string'?saved:starter;
 let undo=null;const label=button.textContent;
 area.addEventListener('input',()=>{undo=null;button.textContent=label;state.drafts[key]=area.value;save()});
 return ()=>{if(undo!==null){area.value=undo;undo=null;button.textContent=label}else{undo=area.value;area.value=starter;button.textContent='Undo reset'}
  if(area.value===starter)delete state.drafts[key];else state.drafts[key]=area.value;save();area.focus()};
}
/* Hints go from a nudge to a near-answer. The solution comes last, and only after a real attempt. */
function helpLadder(host,ex,tried){
 const hints=ex.hints||lessonHints[ex.id]||(ex.hint?[ex.hint]:[]);let shown=0,solved=false,solution=false;
 host.innerHTML='<ol class="hints" aria-live="polite"></ol><div class="help-actions"></div>';
 const list=host.firstChild,actions=host.lastChild;
 const add=html=>{const li=document.createElement('li');li.innerHTML=html;list.append(li)};
 function draw(){
  actions.innerHTML='';if(solved||solution)return;
  const b=document.createElement('button');b.className='subtle';
  if(shown<hints.length){b.textContent=shown?'Another hint ('+(shown+1)+' of '+hints.length+')':'Give me a hint';b.id='hint';b.onclick=()=>{add(esc(hints[shown++]));Mastery.help(ex,Mastery.HELP.hint);draw()}}
  else if(tried()){b.textContent='Show one solution';b.id='solution';b.onclick=()=>{solution=true;add('<strong>One possible solution</strong><pre>'+esc(ex.answer)+'</pre>Read it, then write it yourself. This will count as solved with help.');Mastery.help(ex,Mastery.HELP.solution);draw()}}
  else {actions.innerHTML='<span class="muted">Check an attempt to unlock a solution.</span>';return}
  actions.append(b);
 }
 draw();return {draw,done(){solved=true;draw()}};
}
/* Say what is wrong first. The detail stays hidden until asked for. */
function showDiagnosis(ex,diag,{free=false}={}){
 feedback(false,'<strong>'+esc(diag.what)+'</strong>');
 if(!diag.where)return;
 const box=$('#feedback');
 if(free){box.insertAdjacentHTML('beforeend','<p>'+esc(diag.where)+'</p>');return}
 const b=document.createElement('button');b.className='subtle';b.id='where';b.textContent='Show me where';
 b.onclick=()=>{b.remove();box.insertAdjacentHTML('beforeend','<p>'+esc(diag.where)+'</p>');Mastery.help(ex,Mastery.HELP.detail)};box.append(b);
}
const engineLoading=e=>Engines.isReady(e)?'Running…':'Starting '+Engines.info[e].name+'. The first start loads about '+Engines.info[e].size+'.';
/* opts: mode, intro (html above the schema), onPass({alone}), unfamiliar */
function workbench(host,ex,opts={}){
 const engine=ex.engine||'sqlite',dataset=ex.dataset||'bank',lab=opts.mode==='playground',key=opts.mode?opts.mode+':'+ex.id:ex.id;
 const small=matchMedia('(max-width:850px)').matches&&!lab&&dataset!=='bank';
 host.innerHTML='<div class="lesson-layout"><section class="panel">'+(opts.intro||'')+(ex.theory&&!opts.hideTheory?'<div class="eyebrow">Learn</div><p class="theory">'+esc(ex.theory)+'</p>'+(ex.example?'<div class="example"><strong>Worked example</strong><pre>'+esc(ex.example)+'</pre>'+(ex.exampleNote?'<p>'+esc(ex.exampleNote)+'</p>':'')+'</div>':''):'')
  +'<details class="schema-box" '+(small?'':'open')+'><summary>Tables: '+esc(Datasets[dataset].name)+'</summary>'+datasetSchema(dataset,engine)+'<button class="subtle" id="inspect">View sample data</button><div id="samples" hidden></div></details>'
  +'<p class="notice">'+esc(Engines.info[engine].note)+' · fictional data.'+(engine==='sqlite'&&dataset==='bank'?' SQL Server uses TOP instead of LIMIT and INFORMATION_SCHEMA instead of SQLite metadata.':'')+'</p></section>'
  +'<section class="panel workbench">'+(lab?'':'<div class="task first"><strong>Your task</strong><p>'+esc(ex.task)+'</p></div>')
  +'<div class="editor-heading"><strong>'+(lab?'Query':'Your SQL')+'</strong><span class="muted">'+esc(Engines.info[engine].name)+'</span></div>'
  +'<textarea id="query" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="SQL query" '+(ex.starter?'':'placeholder="Write your SQL here…"')+'></textarea>'+(lab?keysNote.replace(' · Ctrl+Shift+Enter checks',''):keysNote)
  +'<div class="actionbar"><button class="btn secondary" id="reset">Reset</button><button class="btn secondary" id="run">Run query</button>'+(lab?'':'<button class="btn primary" id="submit">Check answer</button>')+'</div>'
  +statusRegion()+(lab?'':'<div id="help"></div>')+'<div id="pass-actions"></div>'
  +'<h3 class="results-title">Results</h3><div id="results" class="resultbox"><p class="empty">Run a query to see your results.</p></div></section></div>';
 const source=$('#query'),result=$('#results');let running=false,tries=0;
 const reset=keepDraft(source,$('#reset'),key,ex.starter||'');$('#reset').onclick=()=>{reset();$('#feedback').hidden=true};
 const ladder=lab?null:helpLadder($('#help'),ex,()=>tries>0||Mastery.work(ex.id).fails>0);
 const here=()=>document.contains(source);
 async function run(check){
  if(running)return;
  const early=check?Grader.precheck(source.value):null;if(early){showDiagnosis(ex,early,{free:true});return}
  if(!source.value.trim())return;
  running=true;$('#run').disabled=true;if(!lab)$('#submit').disabled=true;$('#feedback').hidden=true;
  const wait=setTimeout(()=>{if(here())result.innerHTML='<p class="empty">'+esc(engineLoading(engine))+'</p>'},150);
  try{
   if(!check){const sets=await Engines.run(engine,dataset,1,source.value,{write:lab||!!ex.verify,verify:ex.verify});clearTimeout(wait);if(here())result.innerHTML=(ex.verify?'<p class="notice">After your change, the checked data looks like this:</p>':'')+(sets.length?resultHTML(sets):'<p class="empty">Your SQL ran. It did not return rows.</p>');return}
   const g=await Engines.grade(ex,source.value);clearTimeout(wait);if(!here())return;
   result.innerHTML=g.sets.length?resultHTML(g.sets):'<p class="empty">No result set returned.</p>';tries++;
   const r=Mastery.attempt(ex,g.ok,{unfamiliar:opts.unfamiliar});
   if(g.ok){
    delete state.drafts[key];save();ladder.done();
    feedback(true,'<strong>Correct!</strong> Your result is right on the visible data and on a second, hidden dataset.'+(r.alone?' You solved it without help.':'')+(g.note?'<p>'+esc(g.note)+'</p>':'')+(ex.why?'<p>'+esc(ex.why)+'</p>':''));
    opts.onPass?.({alone:r.alone});
   }else{const tip=Grader.lint(source.value);showDiagnosis(ex,tip?{...g.diag,where:g.diag.where+' '+tip}:g.diag);ladder.draw();opts.onFail?.()}
  }catch(e){clearTimeout(wait);if(!here())return;result.innerHTML='<p class="empty">No results: the SQL did not run.</p>';if(check)tries++;showDiagnosis(ex,Grader.explainError(e.message),{free:true});ladder?.draw()}
  finally{running=false;if(here()){$('#run').disabled=false;if(!lab)$('#submit').disabled=false}}
 }
 $('#run').onclick=()=>run(false);if(!lab)$('#submit').onclick=()=>run(true);
 editorKeys(source,()=>run(false),lab?null:()=>run(true));
 $('#inspect').onclick=async()=>{const el=$('#samples');if(!el.hidden){el.hidden=true;return}el.hidden=false;el.innerHTML='<p class="notice">'+esc(engineLoading(engine))+'</p>';
  try{const names=Object.keys({...Datasets[dataset].tables,...(Datasets[dataset].extra?.[engine]||{})});let html='';for(const t of names){const [r]=await Engines.run(engine,dataset,1,'SELECT * FROM '+t+' LIMIT 8');html+='<h3>'+esc(t)+'</h3>'+resultHTML([r],true)}el.innerHTML=html}catch(e){el.textContent=e.message}};
}
