function examCard(c){
 const record=state.exams[c.id],draft=state.examDrafts[c.id],ready=progress(c)===c.lessons.length;
 return '<section class="panel exam-entry"><div><div class="eyebrow">Independent assessment</div><h2>Course exam</h2><p>'+examSummary(c.id)+' · 80% to pass · No hints</p>'+(record?'<p class="exam-mini">Best score: '+record.best+'% · '+(record.passed?'Passed':'Not yet passed')+'</p>':'')+(!ready?'<p class="notice">You can take the exam now as a diagnostic, or finish the lessons first.</p>':'')+coverage(c.id)+'</div><button id="start-exam" class="btn primary">'+(draft?'Resume exam':record?'Retake exam':'Start exam')+'</button></section>';
}
/* Shows which lessons an exam builds on, so nothing in it comes as a surprise. */
function coverage(key){
 const ids=[...new Set(Object.values(examPrep[key]).flat())],ls=all.filter(l=>ids.includes(l.id)),done=ls.filter(l=>state.done[l.id]).length;
 return '<details class="coverage"><summary>What this exam covers ('+done+' of '+ls.length+' lessons done)</summary><ul>'+ls.map(l=>'<li><a href="#lesson/'+l.id+'">'+(state.done[l.id]?'✓ ':'○ ')+esc(l.title)+'</a></li>').join('')+'</ul></details>';
}
function practiseAgain(key,qi){return '<p class="practise"><strong>Practise this:</strong> '+(examPrep[key][qi]||[]).map(id=>all.find(l=>l.id===id)).filter(Boolean).map(l=>'<a href="#lesson/'+l.id+'">'+esc(l.title)+'</a>').join(' · ')+'</p>'}
function examProgress(){
 return '<section class="panel"><h2>Assessment results</h2><div class="lessonlist" style="margin-top:16px">'+courses.map(c=>{const r=state.exams[c.id];return '<button class="lessonrow" onclick="navigate(\'exam/'+c.id+'\')"><span><strong>'+esc(c.name)+'</strong></span><span class="exam-mini">'+(r?r.best+'% · '+(r.passed?'Passed':'Retry'):'Not taken')+'</span></button>'}).join('')+'</div></section>';
}
/* Each slot tests one topic and holds alternatives. A retake prefers the questions seen least. */
const practical=q=>!!(q.answer||q.checks);
const examSlots=key=>exams[key].slots||exams[key].questions.map((_,i)=>[i]);
function examSummary(key){const s=examSlots(key),qs=exams[key].questions,n=s.filter(x=>practical(qs[x[0]])).length;return s.length+' questions'+(n?', '+(n===s.length?'all':n)+' practical':'')+' · New questions on a retake where available'}
function pickExam(key){
 let seen=state.examSeen[key];
 if(!seen){seen=state.examSeen[key]={};if(state.exams[key])for(let i=0;i<(exams[key].original||0);i++)seen[i]=1}
 return shuffled(examSlots(key).map(slot=>{const least=Math.min(...slot.map(i=>seen[i]||0)),i=shuffled(slot.filter(i=>(seen[i]||0)===least))[0];seen[i]=(seen[i]||0)+1;return i}));
}
function shuffled(xs){let a=[...xs];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
/* Which question this window shows. Another window may show another question of the same exam. */
let examPlace={};
function examPage(c){
 const exam=exams[c.id],qs=exam.questions,key=c.id;
 let draft=state.examDrafts[key];
 if(!draft||!Array.isArray(draft.order)||!draft.order.length||draft.order.some(i=>!qs[i]||qs[i].options&&!draft.options?.[i])){draft={order:pickExam(key),options:{},answers:{},at:0,started:Date.now()};for(const i of draft.order){if(qs[i].options)draft.options[i]=shuffled(qs[i].options.map((_,j)=>j))};state.examDrafts[key]=draft;save()}
 const total=draft.order.length,answeredCount=()=>draft.order.filter(answered).length;
 let at=Math.min(Math.max(0,(examPlace.started===draft.started&&examPlace.key===key?examPlace.at:draft.at)||0),total-1);
 let busy=false;
 const stamp=i=>{draft.saved=(draft.when=draft.when||{})[i]=Date.now()};
 function answered(i){let a=draft.answers[i];return Array.isArray(a)?a.length>0:typeof a==='string'&&a.trim().length>0}
 function show(){
  const qi=draft.order[at],q=qs[qi],count=answeredCount(),val=draft.answers[qi],src={dataset:q.dataset||'bank',engine:q.engine||'sqlite'};if(draft.at!==at&&examPlace.at!==at){draft.at=at;draft.saved=Date.now()}examPlace={key,started:draft.started,at};save();
  view.innerHTML='<button class="back" id="exam-exit">‹ '+esc(c.name)+'</button><div class="exam-header"><div><div class="eyebrow">Course exam · No learning notes</div><h1>'+esc(exam.title)+'</h1></div><span class="exam-counter">'+count+'/'+total+' answered</span></div>'+bar(count,total)+'<div class="exam-jump" aria-label="Questions">'+draft.order.map((i,n)=>'<button data-jump="'+n+'" class="'+(n===at?'current ':'')+(answered(i)?'answered':'')+'" aria-label="Question '+(n+1)+(answered(i)?', answered':'')+'">'+(n+1)+'</button>').join('')+'</div><section class="panel exam-question"><div class="eyebrow">Question '+(at+1)+' of '+total+' · '+(practical(q)?'SQL practical · '+Engines.info[q.engine||'sqlite'].name:q.multi?'Select all that apply':'Select one answer')+'</div><h2>'+esc(q.question)+'</h2>'+(practical(q)?(q.context?'<p class="theory">'+esc(q.context)+'</p>':'')+dataNotes(q.question,src)+'<div id="explore"></div><textarea id="exam-query">'+esc(val||'')+'</textarea>'+keysNote.replace(' · Ctrl+Shift+Enter checks','')+'<button class="btn secondary" id="exam-run">Run my SQL</button><div role="status" id="exam-output"></div><p class="notice">You can run your SQL to see its output, as you would at work. The exam does not say whether it is right until you submit.</p>':'<div class="options">'+draft.options[qi].map(j=>'<button class="option '+(Array.isArray(val)&&val.includes(j)?'selected':'')+'" data-exam-option="'+j+'" aria-pressed="'+(Array.isArray(val)&&val.includes(j))+'"><span class="exam-choice">'+(Array.isArray(val)&&val.includes(j)?'✓':q.multi?'□':'○')+'</span>'+esc(q.options[j])+'</button>').join('')+'</div>')+'<div class="actionbar"><button class="btn secondary" id="exam-prev" '+(at===0?'disabled':'')+'>Previous</button>'+(at<total-1?'<button class="btn primary" id="exam-next">Next question</button>':'<button class="btn primary" id="exam-review">Review & submit</button>')+'</div></section><p class="notice">Your answers are saved on this device. You can leave and return before submitting.</p>';
  $('#exam-exit').onclick=()=>navigate('course/'+key);
  document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{at=+b.dataset.jump;show()});
  document.querySelectorAll('[data-exam-option]').forEach(b=>b.onclick=()=>{let i=+b.dataset.examOption;let a=Array.isArray(draft.answers[qi])?draft.answers[qi]:[];draft.answers[qi]=q.multi?(a.includes(i)?a.filter(x=>x!==i):[...a,i]):[i];stamp(qi);save();show()});
  if(practical(q)){
   explorerBox($('#explore'),src,{open:false});
   const run=()=>{putAwayKeyboard(ed);examRun(q,ed.value,src)},ed=SqlEditor.mount($('#exam-query'),{...src,label:'Your SQL answer',hint:'Write your SQL here…',task:q.question,run});$('#exam-run').onclick=run;
   ed.onInput(()=>{draft.answers[qi]=ed.value;stamp(qi);save();const n=answeredCount();$('.exam-counter').textContent=n+'/'+total+' answered';$('.exam-header + .bar span').style.width=n/total*100+'%';document.querySelector('[data-jump="'+at+'"]').classList.toggle('answered',answered(qi))});
  }
  $('#exam-prev').onclick=()=>{if(at>0){at--;show()}};
  if($('#exam-next'))$('#exam-next').onclick=()=>{at++;show();window.scrollTo(0,0)};
  if($('#exam-review'))$('#exam-review').onclick=reviewSubmission;
 }
 async function examRun(q,sql,src){
  const out=$('#exam-output');if(!sql.trim())return;out.innerHTML='<p class="notice">'+esc(engineLoading(q.engine||'sqlite'))+'</p>';
  try{let html;
   if(q.checks){const d=executeBuild(await sqlPromise,q,sql);html=outputHTML(d.result,sql,src)}
   else{const sets=await Engines.run(q.engine||'sqlite',q.dataset||'bank',1,sql,{write:!!q.verify,verify:q.verify});html=(q.verify?'<p class="notice">After your change, the checked data looks like this:</p>':'')+outputHTML(sets,sql,src)}
   if(document.contains(out))out.innerHTML=html;
  }catch(e){if(document.contains(out))out.innerHTML=errorHTML(e.message)}
 }
 function reviewSubmission(){
  let count=answeredCount();
  view.innerHTML='<button class="back" id="exam-return">‹ Back to exam</button><h1>Review your exam</h1><p style="margin-top:10px">'+count+' of '+total+' questions answered. '+(count<total?'Unanswered questions will receive zero points.':'You are ready to submit.')+'</p><div class="panel lessonlist">'+draft.order.map((i,n)=>'<button class="lessonrow" data-revisit="'+n+'"><span><span class="status '+(answered(i)?'done':'')+'">'+(answered(i)?'✓':'?')+'</span><strong>Question '+(n+1)+'</strong></span><span class="muted">'+(answered(i)?'Answered':'Not answered')+'</span></button>').join('')+'</div><button class="btn primary" id="final-submit">Submit exam and see results</button><div id="grade-message" role="status"></div>';
  $('#exam-return').onclick=show;document.querySelectorAll('[data-revisit]').forEach(b=>b.onclick=()=>{at=+b.dataset.revisit;show()});$('#final-submit').onclick=grade;
 }
 async function grade(){
  if(busy)return;busy=true;$('#final-submit').disabled=true;$('#grade-message').textContent='Checking all answers…';
  let details=[];
  for(const qi of draft.order){
   const q=qs[qi],a=draft.answers[qi];let ok=false,error='';
   if(practical(q)&&typeof a==='string'&&a.trim()){
    try{if(q.checks){const d=executeBuild(await sqlPromise,q,a);ok=d.passed;if(!ok)error='Not met: '+d.validations.filter(v=>!v.ok).map(v=>v.label).join('; ')}else{const r=await Engines.grade(q,a);ok=r.ok;if(!ok)error=r.diag.what+' '+r.diag.where}}catch(e){const x=Grader.explainError(e.message);error=x.what+' '+x.where}
   }else if(!practical(q)&&Array.isArray(a)){ok=[...a].sort((a,b)=>a-b).join(',')===[...q.correct].sort((a,b)=>a-b).join(',')}
   if(practical(q))Mastery.attempt({id:'exam:'+key+':'+qi,skill:q.skill||''},ok,{unfamiliar:true});
   details.push({qi,ok,a,error});
  }
  const correct=details.filter(x=>x.ok).length,score=Math.round(correct/total*100),passed=correct/total>=.8;
  studied();const hands=details.filter(d=>practical(qs[d.qi])),handsOk=hands.filter(d=>d.ok).length;
  const old=state.exams[key]||{best:0,history:[]};state.exams[key]={best:Math.max(old.best||0,score),passed:old.passed||passed,history:[{date:new Date().toISOString(),started:draft.started,score,correct,total,practical:handsOk,practicals:hands.length},...(old.history||[])].slice(0,20)};
  delete state.examDrafts[key];save();busy=false;
  view.innerHTML='<button class="back" id="result-back">‹ '+esc(c.name)+'</button><section class="panel exam-result '+(passed?'passed':'')+'"><div class="eyebrow">Exam complete</div><div class="score">'+score+'<span>%</span></div><h1>'+(passed?'Assessment passed':'Keep practising')+'</h1><p>'+correct+' of '+total+' correct · 80% required</p>'+(hands.length?'<p>Practical SQL: '+handsOk+' of '+hands.length+'</p>':'')+'<p class="notice">Best score: '+state.exams[key].best+'% · '+state.exams[key].history.length+' attempt(s)</p><div class="actionbar"><button class="btn secondary" id="result-course">Back to course</button><button class="btn primary" id="retake">Retake exam</button></div></section><div class="sectionhead"><h2>Answer review</h2></div>'+details.map((d,i)=>{let q=qs[d.qi],your=practical(q)?'<pre>'+esc(d.a||'No answer')+'</pre>':esc(Array.isArray(d.a)&&d.a.length?d.a.map(j=>q.options[j]).join(' · '):'No answer'),expected=practical(q)?'<pre>'+esc(q.answer)+'</pre>':esc(q.correct.map(j=>q.options[j]).join(' · '));return '<section class="panel exam-review"><div class="eyebrow '+(d.ok?'correct-text':'incorrect-text')+'">'+(d.ok?'✓ Correct':'✗ Incorrect')+' · Question '+(i+1)+'</div><h3>'+esc(q.question)+'</h3><div class="answer-pair"><div><strong>Your answer</strong><div>'+your+'</div>'+(d.error?'<p class="notice">'+esc(d.error)+'</p>':'')+'</div><div><strong>'+(practical(q)?'One correct answer':'Expected answer')+'</strong><div>'+expected+'</div></div></div><div class="task"><strong>Why</strong><p>'+esc(q.why)+'</p></div>'+(d.ok?'':practiseAgain(key,d.qi))+'</section>'}).join('');
  $('#result-back').onclick=$('#result-course').onclick=()=>navigate('course/'+key);
  $('#retake').onclick=()=>examPage(c);
  window.scrollTo(0,0);
 }
 show();
}
