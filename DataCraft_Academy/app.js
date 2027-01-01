const $=s=>document.querySelector(s), view=$('#view');
const esc=x=>String(x??'NULL').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
for(const c of courses)c.lessons=c.lessons.map((l,i)=>Array.isArray(l)?{id:c.id+'-'+i,title:l[0],theory:l[1],task:l[2],choices:l[3],correct:+l[4],explain:l[5]}:{...l,id:c.id+'-'+i});
integrateBuildLabs(courses);integrateFoundations(courses);
const all=courses.flatMap(c=>c.lessons);
let state,savedText=null;
/* Makes sure every part of the progress exists, also when an older version saved it. */
function wholeState(x){
 const s=Object.assign({done:{},review:{},last:null,days:[],exams:{},examDrafts:{}},x);
 for(const k of ['done','review','exams','examDrafts','work','skills','drafts','draftAt','reviewStep','examSeen'])s[k]=s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])?s[k]:{};
 if(!Array.isArray(s.days))s.days=[];return s;
}
const readSaved=()=>{try{return localStorage.getItem('datacraft-v1')}catch{return null}};
/* Returns null for text that is not progress. That text is kept under another name, never overwritten. */
function parseSaved(raw){
 try{const x=JSON.parse(raw);if(!x||typeof x!=='object'||Array.isArray(x))throw Error();return wholeState(x)}
 catch{try{if(!Object.keys(localStorage).some(k=>k.startsWith('datacraft-v1-unreadable-')&&localStorage.getItem(k)===raw))localStorage.setItem('datacraft-v1-unreadable-'+Date.now(),raw)}catch{}return null}
}
savedText=readSaved();state=(savedText&&parseSaved(savedText))||wholeState({});
/* A copy of what was saved before this opening changes anything: one per day, and one per new app version. */
const startText=savedText;
(async()=>{const B=Progress.Backups;let before=null;try{before=localStorage.getItem('datacraft-app')}catch{}
 if(startText){const day=new Date().toLocaleDateString('en-CA');if(before!==APP.build)await B.add('update',APP.build||'dev',startText,'Before version '+APP.version);await B.add('day',day,startText,'Daily backup')}
 try{localStorage.setItem('datacraft-app',APP.build)}catch{}
})().catch(()=>{});
let saveFailed=false;
function write(){try{const s=JSON.stringify(state);localStorage.setItem('datacraft-v1',s);savedText=s;saveFailed=false}catch{saveFailed=true}$('#save-warning').hidden=!saveFailed}
/* Combines this window with what another window saved. Returns whether this window knew something the other did not. */
function takeOver(now){
 const theirs=parseSaved(now);if(!theirs)return true;
 let base;try{base=wholeState(JSON.parse(savedText||'{}'))}catch{}
 const all=Progress.merge(state,theirs,base).state;Progress.become(state,all);savedText=now;return !Progress.same(all,theirs);
}
function save(){const now=readSaved();if(now&&now!==savedText)takeOver(now);write()}
const examShown=d=>d&&[d.started,d.order,d.answers?.[d.order?.[examPlace.at]]];
/* Another window of the app saved something. The screen is only drawn again if what it shows has changed. */
function syncWindows(){
 const now=readSaved();if(!now||now===savedText)return;
 const [r,id]=(location.hash.slice(1)||'home').split('/'),shown=()=>JSON.stringify(r==='exam'?examShown(state.examDrafts[id]):r==='lesson'?state.drafts[id]:r==='mixed'?state.mixed:r==='lab'?state.lab:r==='review'?0:state);
 const was=shown();if(takeOver(now))write();const is=shown();updateHead();
 if(is===was||$('#import-box')?.innerHTML)return;
 if(r==='exam'){if(!was)return;/* this window shows a result */if(!is){navigate('course/'+id);return}/* submitted in the other window */}
 render();
}
window.addEventListener('storage',e=>{if(e.key==='datacraft-v1')syncWindows()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncWindows()});window.addEventListener('pageshow',syncWindows);
let sqlPromise=initSqlJs({locateFile:f=>new URL(f,location.href).href});sqlPromise.catch(()=>{});
/* Unfinished SQL of one exercise. The time decides which copy is newer; it stays when the draft is gone. */
function setDraft(key,value){if(value===undefined)delete state.drafts[key];else state.drafts[key]=value;state.draftAt[key]=Date.now()}
/* Asks the browser not to clear the progress when the device runs out of space. */
let askedToKeep=false;function keepStorage(){if(askedToKeep)return;askedToKeep=true;navigator.storage?.persist?.().catch(()=>{})}
const DAY_MS=86400000,intervals=[1,3,7,16,35,70];
function studied(){const d=new Date().toLocaleDateString('en-CA');if(!state.days.includes(d))state.days.push(d)}
function complete(l){keepStorage();if(!state.done[l.id]){state.done[l.id]=Date.now();state.review[l.id]=state.review[l.id]||Date.now()+DAY_MS}studied();state.last=l.id;save();updateHead()}
const dueLessons=()=>all.filter(l=>state.done[l.id]&&(!state.review[l.id]||state.review[l.id]<=Date.now()));
function updateHead(){$('#xp').textContent=Object.keys(state.done).length*20+' XP';const n=dueLessons().length;document.querySelectorAll('[data-nav="review"]').forEach(b=>{let s=b.querySelector('.badge');if(!s){s=document.createElement('span');s.className='badge';b.append(s)}s.textContent=n;s.hidden=!n;s.setAttribute('aria-label',n+' due')})}
function navigate(r){location.hash=r}
function progress(c){return c.lessons.filter(l=>state.done[l.id]).length}
const bar=(n,t)=>'<div class="bar"><span style="width:'+Math.round(n/t*100)+'%"></span></div>';
function schema(){return datasetSchema('bank')}
function home(){const due=dueLessons().length;let ready=courses.find(c=>progress(c)===c.lessons.length&&!state.exams[c.id]?.passed);let next=all.find(l=>!state.done[l.id])||all[0];view.innerHTML='<section class="hero"><div><div class="eyebrow">Your personal study plan</div><h1>Build real data skills.</h1><p>Learn a concept, put it into practice, and remember it. Made for your next data specialist role.</p><button class="btn primary" id="continue">'+(ready?'Take '+ready.name+' exam':Object.keys(state.done).length?'Continue learning':'Start learning')+'</button>'+(due?' <button class="btn secondary" id="due">Review '+due+' due</button>':'')+'</div><div class="hero-art" aria-hidden="true">'+Array(9).fill('<span></span>').join('')+'</div></section><div class="sectionhead"><h2>Learning paths</h2><span class="muted">'+all.length+' lessons</span></div>'+(progress(courses.find(c=>c.id==='sqlpro'))?'':'<p class="muted start-here">Already comfortable with the basics? Start with <a href="#course/sqlpro">Independent SQL</a>, or take any course exam first to find your gaps.</p>')+'<div class="cards">'+courses.map(c=>'<button class="course" data-course="'+c.id+'"><div class="course-top"><span class="tile" style="background:'+c.color+'">'+c.icon+'</span><div><div class="tag">'+c.label+'</div><h3>'+c.name+'</h3></div></div><p>'+c.subtitle+'</p>'+bar(progress(c),c.lessons.length)+'<div class="meta"><span>'+progress(c)+' of '+c.lessons.length+' complete</span><span>'+Math.round(progress(c)/c.lessons.length*100)+'%</span></div><div class="exam-mini">'+(state.exams[c.id]?.passed?'✓ Exam passed · '+state.exams[c.id].best+'%':progress(c)===c.lessons.length?'Exam ready':'Includes course exam')+'</div></button>').join('')+'</div>';if(due)$('#due').onclick=()=>navigate('review');$('#continue').onclick=()=>navigate(ready?'exam/'+ready.id:'lesson/'+next.id);document.querySelectorAll('[data-course]').forEach(x=>x.onclick=()=>navigate('course/'+x.dataset.course))}
const stage=l=>l.choices?'Concept':(l.kind==='build'?'Workshop':'SQL')+' · '+(Mastery.guided(l)?'Guided':l.starter?'Outline':'Independent');
function course(c){view.innerHTML='<button class="back" id="back">‹ All courses</button><div class="eyebrow">'+c.label+'</div><h1>'+c.name+'</h1><p style="margin-top:12px">'+c.subtitle+'</p><div class="panel">'+bar(progress(c),c.lessons.length)+'<p class="muted" style="margin-top:8px">'+progress(c)+' of '+c.lessons.length+' lessons complete</p></div><div class="lessonlist">'+c.lessons.map((l,i)=>'<button class="lessonrow" data-lesson="'+l.id+'"><span><span class="status '+(state.done[l.id]?'done':'')+'">'+(state.done[l.id]?'✓':i+1)+'</span><strong>'+l.title+'</strong></span><span class="muted">'+(state.work[l.id]?.alone?'Solved alone · ':'')+stage(l)+' · '+(l.kind==='build'||!l.choices&&!Mastery.guided(l)?'5–12':'3–5')+' min</span></button>').join('')+'</div>'+examCard(c);$('#back').onclick=()=>navigate('home');$('#start-exam').onclick=()=>navigate('exam/'+c.id);document.querySelectorAll('[data-lesson]').forEach(x=>x.onclick=()=>navigate('lesson/'+x.dataset.lesson))}
function nextLesson(c,l){let i=c.lessons.indexOf(l);return i+1<c.lessons.length?'lesson/'+c.lessons[i+1].id:'exam/'+c.id}
function shell(c,l){let i=c.lessons.indexOf(l);view.innerHTML='<button id="back" class="back">‹ '+c.name+'</button><div class="lesson-head"><div><div class="eyebrow">Lesson '+(i+1)+' of '+c.lessons.length+'</div><h1>'+l.title+'</h1></div><span class="muted">'+(state.done[l.id]?'✓ Complete':'20 XP')+'</span></div>'+bar(i+1,c.lessons.length)+'<div style="height:18px"></div><div id="lessonbody"></div>';$('#back').onclick=()=>navigate('course/'+c.id)}
function feedback(ok,msg){let el=$('#feedback');el.className='feedback'+(ok?' ok':'');el.hidden=false;el.innerHTML=msg}
function quiz(c,l){shell(c,l);$('#lessonbody').innerHTML='<div class="panel"><div class="eyebrow">Learn</div><p class="theory">'+l.theory+'</p>'+(['db-2','model-1','model-2'].includes(l.id)?schema():'')+'<div class="eyebrow" style="margin-top:22px">Knowledge check</div><h2>'+l.task+'</h2><div class="options">'+l.choices.map((x,i)=>'<button class="option" data-opt="'+i+'" aria-pressed="false"><span class="status">'+String.fromCharCode(65+i)+'</span>'+esc(x)+'</button>').join('')+'</div>'+statusRegion()+'<div class="actionbar"><button class="btn secondary" id="hint">Hint</button><button class="btn primary" id="check" disabled>Check answer</button><button class="btn primary hidden" id="next">Continue</button></div></div>';let selected=-1;document.querySelectorAll('[data-opt]').forEach(x=>x.onclick=()=>{selected=+x.dataset.opt;document.querySelectorAll('[data-opt]').forEach(o=>{o.classList.toggle('selected',o===x);o.setAttribute('aria-pressed',o===x)});$('#check').disabled=false;$('#feedback').hidden=true});$('#hint').onclick=()=>{Mastery.help(l,Mastery.HELP.hint);feedback(false,esc(quizHints[l.id]||'Look for the sentence above that describes this exact situation.'))};$('#check').onclick=()=>{const ok=selected===l.correct;Mastery.attempt(l,ok);if(ok){complete(l);feedback(true,'<strong>Correct!</strong> '+l.explain);$('#check').classList.add('hidden');$('#hint').classList.add('hidden');$('#next').classList.remove('hidden');document.querySelectorAll('[data-opt]').forEach(o=>o.disabled=true);$('#next').focus()}else feedback(false,'<strong>Not this one.</strong> '+esc(optionNotes[l.id]?.[selected]||'Compare it with the explanation above.'))};$('#next').onclick=()=>navigate(nextLesson(c,l))}
const cellHTML=x=>x===null||x===undefined?'<span class="null">NULL</span>':esc(x);
function resultHTML(result,sample=false){if(!result||!result.length)return '<p class="empty">No result set returned.</p>';return result.map(r=>'<div class="data-wrap" tabindex="0" role="region" aria-label="Result table"><table><thead><tr>'+r.columns.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+r.values.slice(0,200).map(row=>'<tr>'+row.map(x=>'<td>'+cellHTML(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="notice">'+(sample?'First ':'')+r.values.length+(r.values.length===1?' row':' rows')+(r.values.length>200?' (first 200 shown)':'')+'</p>').join('')}
function passActions(c,l){
 const own=Mastery.guided(l)&&all.find(x=>x.answer&&!Mastery.guided(x)&&!state.done[x.id]&&(x.engine||'sqlite')==='sqlite'&&Mastery.skillOf(x)===Mastery.skillOf(l));
 $('#pass-actions').innerHTML='<div class="actionbar">'+(own?'<button class="btn secondary" id="own">Now without blanks: '+esc(own.title)+'</button>':'<span></span>')+'<button class="btn primary" id="next">Continue</button></div>';
 if(own)$('#own').onclick=()=>navigate('lesson/'+own.id);$('#next').onclick=()=>navigate(nextLesson(c,l));$('#next').focus();
}
function sqlLesson(c,l){shell(c,l);workbench($('#lessonbody'),l,{onPass(){complete(l);passActions(c,l)}})}
function playground(){
 const pick=state.lab&&Datasets[state.lab.dataset]&&Engines.info[state.lab.engine]?state.lab:{engine:'sqlite',dataset:'bank'};
 const fits=(d,e)=>!Datasets[d].engines||Datasets[d].engines.includes(e);if(!fits(pick.dataset,pick.engine))pick.dataset='bank';
 const options=(o,v)=>Object.entries(o).map(([k,x])=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+esc(x)+'</option>').join('');
 view.innerHTML='<div class="eyebrow">Practice workspace</div><h1>SQL playground</h1><p>Explore fictional data in three database engines. Every run starts from the original data, so you can also try changes safely.</p><div class="pickers"><label>Database <select id="lab-engine">'+options(Object.fromEntries(Object.entries(Engines.info).map(([k,x])=>[k,x.name])),pick.engine)+'</select></label><label>Dataset <select id="lab-data">'+options(Object.fromEntries(Object.entries(Datasets).filter(([k])=>fits(k,pick.engine)).map(([k,x])=>[k,x.name])),pick.dataset)+'</select></label></div><div id="lessonbody"></div>';
 const first=Object.keys(Datasets[pick.dataset].tables)[0];
 workbench($('#lessonbody'),{id:pick.engine+'-'+pick.dataset,...pick,starter:'SELECT * FROM '+first+' LIMIT 20;'},{mode:'playground',intro:'<div class="eyebrow">Your database</div><p class="theory">'+esc(Datasets[pick.dataset].about)+'</p>'});
 $('#lab-engine').onchange=e=>{state.lab={...pick,engine:e.target.value};save();playground();$('#lab-engine').focus()};$('#lab-data').onchange=e=>{state.lab={...pick,dataset:e.target.value};save();playground();$('#lab-data').focus()};
}
function review(){
 const list=all.filter(l=>state.done[l.id]);
 if(!list.length){view.innerHTML='<h1>Review cards</h1><div class="panel"><p>Complete a lesson to unlock its review card.</p><button class="btn primary" style="margin-top:18px" id="go">Go to learning path</button></div>';$('#go').onclick=()=>navigate('home');return}
 let queue=dueLessons();const total=queue.length;queue=queue.slice(0,10);
 view.innerHTML='<h1>Review cards</h1><p style="margin:10px 0">Answer from memory. SQL cards start with an empty editor. Each success moves the next review further away: 1, 3, 7, 16, 35, then 70 days.</p><div id="reviewbody"></div>';
 const host=$('#reviewbody');
 function rate(l,ok){const due=!state.review[l.id]||state.review[l.id]<=Date.now();const step=ok?Math.min((state.reviewStep[l.id]||0)+(due?1:0),intervals.length-1):0;state.reviewStep[l.id]=step;if(due||!ok)state.review[l.id]=Date.now()+intervals[step]*DAY_MS;studied();save();updateHead();return intervals[step]}
 const next=()=>{queue.shift();card();window.scrollTo(0,0)};
 const when=n=>'Next review in '+n+(n===1?' day.':' days.');
 function card(){
  if(!queue.length){const left=dueLessons().length;host.innerHTML='<div class="panel"><h2>'+(left?'Good stopping point':'All caught up!')+'</h2><p>'+(left?left+' more due. Short sessions on separate days work better than one long one.':'No cards are due right now.')+'</p><button class="btn secondary" style="margin-top:16px" id="again">'+(left?'Continue reviewing':'Practise completed lessons anyway')+'</button></div>';$('#again').onclick=()=>{queue=left?dueLessons().slice(0,10):shuffled(list).slice(0,10);card()};return}
  const l=queue[0],head='<div class="eyebrow">'+queue.length+(queue.length===1?' card':' cards')+' left'+(total>10?' in this session':'')+'</div>';
  if(l.answer){
   const ex={...l,starter:''};let missed=false;host.innerHTML=head+'<div id="review-work"></div>';
   const passed=({alone})=>{const n=rate(l,alone&&!missed);$('#pass-actions').innerHTML='<div class="actionbar"><span class="muted">'+when(n)+'</span><button class="btn primary" id="next">Next card</button></div>';$('#next').onclick=next;$('#next').focus()};
   if(l.kind==='build')buildWorkspace($('#review-work'),ex,{mode:'review',hideTheory:true,onPass:passed});else workbench($('#review-work'),ex,{mode:'review',hideTheory:true,onPass:passed});
   const skip=document.createElement('button');skip.className='subtle';skip.textContent='I can’t recall this: show it again tomorrow';skip.onclick=()=>{missed=true;rate(l,false);next()};host.append(skip);return;
  }
  host.innerHTML='<div class="panel">'+head+'<div class="reviewcard"><h2>'+esc(l.task)+'</h2></div><label class="recall">Your answer, in your own words<textarea id="recall" rows="3"></textarea></label><div id="reveal"></div><button class="btn primary" style="width:100%;margin-top:15px" id="flip">Compare with the answer</button><div class="actionbar hidden" id="rating"><button class="btn secondary" data-ok="0">Missed it: again tomorrow</button><button class="btn primary" data-ok="1">My answer matched</button></div></div>';
  $('#flip').onclick=()=>{$('#reveal').innerHTML='<div class="task"><strong>'+esc(l.choices[l.correct])+'</strong><p>'+esc(l.explain)+'</p></div>';$('#flip').classList.add('hidden');$('#rating').classList.remove('hidden')};
  document.querySelectorAll('[data-ok]').forEach(b=>b.onclick=()=>{rate(l,b.dataset.ok==='1');next()});
 }
 card();
}
function skillPanel(){
 return '<section class="panel"><h2>Skills</h2><p class="muted" style="margin-top:6px">XP shows what you completed. This shows what you can do without help. Concept quizzes do not count as skill evidence.</p><div class="skills">'+Object.entries(Mastery.skills).map(([s,name])=>{const k=state.skills[s]||{independent:[],hints:0,newTried:0,newPassed:0},n=Mastery.level(s);return '<div class="skill"><div class="meta"><strong>'+esc(name)+'</strong><span class="level l'+n+'">'+Mastery.levels[n]+'</span></div>'+bar(n,3)+'<p class="muted">'+k.independent.length+' solved alone · '+k.hints+' with hints · '+k.newPassed+' of '+k.newTried+' unfamiliar problems solved alone'+'</p><p class="notice">Next: '+Mastery.nextStep(s)+'</p></div>'}).join('')+'</div></section>';
}
function readExamDraft(key,d){
 const qs=Object.hasOwn(exams,key)&&exams[key].questions;if(!qs||!d||!Array.isArray(d.order)||!d.order.length||new Set(d.order).size!==d.order.length||!d.order.every(i=>Number.isInteger(i)&&qs[i]))return null;
 const past=v=>Number.isFinite(v)&&v>0?Math.min(v,Date.now()):0,out={order:d.order,options:{},answers:{},at:Number.isInteger(d.at)?d.at:0,started:Number.isFinite(d.started)?d.started:Date.now(),...(past(d.saved)?{saved:past(d.saved)}:{})};
 for(const i of d.order){
  const n=qs[i].options?.length,o=d.options?.[i],a=d.answers?.[i];
  if(n){if(!Array.isArray(o)||o.length!==n||new Set(o).size!==n||!o.every(j=>Number.isInteger(j)&&j>=0&&j<n))return null;out.options[i]=o;if(Array.isArray(a)&&a.every(j=>o.includes(j)))out.answers[i]=a}
  else if(typeof a==='string'&&a.length<20000)out.answers[i]=a;
 }
 const when=Object.fromEntries(d.order.filter(i=>past(d.when?.[i])).map(i=>[i,past(d.when[i])]));if(Object.keys(when).length)out.when=when;
 return out;
}
/* Imported files are untrusted: keep only known ids and plain, bounded values. */
function readProgress(x){
 if(!x||!x.done||typeof x.done!=='object'||Array.isArray(x.done))throw Error('This is not a DataCraft progress file.');
 const known=new Set(all.map(l=>l.id)),num=v=>Number.isFinite(v)&&v>=0?v:0,date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v);
 const pickNumbers=o=>Object.fromEntries(Object.entries(o||{}).filter(([k,v])=>known.has(k)&&typeof v==='number'));
 const id=k=>/^[\w:.-]{1,80}$/.test(k)&&k!=='__proto__';
 return {done:pickNumbers(x.done),review:pickNumbers(x.review),last:known.has(x.last)?x.last:null,
  reviewStep:Object.fromEntries(Object.entries(pickNumbers(x.reviewStep)).map(([k,v])=>[k,Math.min(intervals.length-1,Math.max(0,Math.floor(v)))])),
  days:Array.isArray(x.days)?[...new Set(x.days.filter(date))]:[],
  exams:Object.fromEntries(Object.entries(x.exams||{}).filter(([k,v])=>courses.some(c=>c.id===k)&&v&&Number.isFinite(v.best)).map(([k,v])=>[k,{best:Math.min(100,Math.max(0,v.best)),passed:v.best>=80,history:Array.isArray(v.history)?v.history.filter(z=>z&&Number.isFinite(z.score)&&typeof z.date==='string').slice(0,20):[]}])),
  examDrafts:Object.fromEntries(Object.entries(x.examDrafts||{}).map(([k,d])=>[k,readExamDraft(k,d)]).filter(([,d])=>d)),examSeen:Object.fromEntries(Object.entries(x.examSeen||{}).filter(([k,v])=>courses.some(c=>c.id===k)&&v&&typeof v==='object').map(([k,v])=>[k,Object.fromEntries(Object.entries(v).filter(([i,n])=>/^\d+$/.test(i)&&Number.isFinite(n)))])),
  work:Object.fromEntries(Object.entries(x.work||{}).filter(([k,v])=>id(k)&&v&&typeof v==='object').map(([k,v])=>[k,{tries:num(v.tries),fails:num(v.fails),help:num(v.help),solved:num(v.solved),alone:v.alone===true,...(date(v.solution)?{solution:v.solution}:{})}])),
  skills:Object.fromEntries(Object.entries(x.skills||{}).filter(([k,v])=>Object.hasOwn(Mastery.skills,k)&&v&&typeof v==='object').map(([k,v])=>[k,{practised:num(v.practised),independent:Array.isArray(v.independent)?[...new Set(v.independent.filter(i=>typeof i==='string'&&id(i)))]:[],hints:num(v.hints),newTried:num(v.newTried),newPassed:num(v.newPassed),days:Array.isArray(v.days)?v.days.filter(date):[]}])),
  draftAt:Object.fromEntries(Object.entries(x.draftAt||{}).filter(([k,v])=>id(k)&&num(v)).map(([k,v])=>[k,Math.min(v,Date.now())])),
  drafts:Object.fromEntries(Object.entries(x.drafts||{}).filter(([k,v])=>id(k)&&typeof v==='string'&&v.length<20000))};
}
function progressPage(){const count=Object.keys(state.done).length;view.innerHTML='<h1>My progress</h1><div class="stats"><div class="stat"><strong>'+count+'</strong><span class="muted">Lessons completed</span></div><div class="stat"><strong>'+count*20+'</strong><span class="muted">XP earned</span></div><div class="stat"><strong>'+state.days.length+'</strong><span class="muted">Study days</span></div></div><div class="panel"><h2>Course progress</h2>'+courses.map(c=>'<div style="margin-top:20px"><div class="meta"><strong>'+c.name+'</strong><span>'+progress(c)+' / '+c.lessons.length+'</span></div>'+bar(progress(c),c.lessons.length)+'</div>').join('')+'</div>'+skillPanel()+examProgress()+savedPanel();bindSaved()}
let opened=false;
function render(){const [r,id]=(location.hash.slice(1)||'home').split('/');document.querySelectorAll('[data-nav]').forEach(b=>{const on=b.dataset.nav===(['course','lesson','exam'].includes(r)?'home':r);b.classList.toggle('active',on);on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});$('#breadcrumb').textContent=({home:'Learning path',review:'Review cards',progress:'My progress',lab:'SQL playground',mixed:'Mixed practice',course:'Learning path',lesson:'Lesson',exam:'Course exam'})[r]||'Learning path';updateHead();window.scrollTo(0,0);if(r==='exam'){let c=courses.find(c=>c.id===id);c?examPage(c):home()}else if(r==='course'){let c=courses.find(c=>c.id===id);c?course(c):home()}else if(r==='lesson'){let c=courses.find(c=>c.lessons.some(l=>l.id===id));if(!c){home();return}let l=c.lessons.find(l=>l.id===id);l.kind==='build'?buildLesson(c,l):l.answer?sqlLesson(c,l):quiz(c,l)}else if(r==='review')review();else if(r==='progress')progressPage();else if(r==='lab')playground();else if(r==='mixed')mixedPage();else{home();offerRecovery().catch(()=>{})}if(opened){const h=view.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}opened=true}
document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>navigate(b.dataset.nav));window.addEventListener('hashchange',render);render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
