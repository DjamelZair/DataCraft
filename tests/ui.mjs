// Walks through the app in a browser: upgrade, lessons, help, review, mixed practice, exams, engines, offline.
// Run: node tests/ui.mjs [screenshot-folder] [flow ...]   (flow names: see the keys of `flows`)
import {serve,launch} from './server.mjs';
const site=await serve(),browser=await launch(),shots=process.argv[2];let bad=0,total=0;
const is=(ok,msg)=>{total++;if(!ok){bad++;console.log('FAIL',msg)}};
async function open(size={width:1280,height:860},saved){
 const ctx=await browser.newContext({viewport:size}),p=await ctx.newPage();p.setDefaultTimeout(20000);
 p.on('pageerror',e=>is(false,'page error: '+e));p.on('console',m=>m.type()==='error'&&is(false,'console: '+m.text()));
 p.on('request',r=>{if(!r.url().startsWith(site.url)&&!/^(blob|data):/.test(r.url()))is(false,'outside request: '+r.url())});
 if(saved)await ctx.addInitScript(s=>{if(!localStorage.getItem('datacraft-v1'))localStorage.setItem('datacraft-v1',s)},JSON.stringify(saved));
 await p.goto(site.url);
 p.go=async h=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(60)};
 p.text=s=>p.locator(s).innerText();p.st=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('datacraft-v1')));
 p.check=async sql=>{await p.fill('#query',sql);await p.click('#submit');await p.waitForSelector('#feedback:not([hidden])',{timeout:20000})};
 p.shot=n=>shots?p.screenshot({path:shots+'/'+n+'.png',fullPage:true}):null;return p;
}
const flows={
async upgrade(){
 const old={done:{'db-0':1,'sql-0':2,'db-build-create':3,'sql-9':4},review:{'db-0':9e12},last:'sql-0',days:['2026-12-01'],exams:{sql:{best:80,passed:true,history:[{date:'2026-12-01T10:00:00Z',score:80,correct:4,total:5}]}},examDrafts:{model:{order:[5,4,3,2,1,0],options:Object.fromEntries([0,1,2,3,4,5].map(i=>[i,[3,2,1,0]])),answers:{5:[1]},at:2,started:1}}};
 const p=await open(undefined,old);is(await p.text('#xp')==='80 XP','XP kept');is(/Review 3 due/.test(await p.text('#view')),'old lessons without a review date are due');is(await p.text('#sidebar [data-nav=review] .badge')==='3','badge');
 await p.go('exam/model');is(/Question 3 of 6/i.test(await p.text('#view')),'old exam draft resumes');is(/1\/6/.test(await p.text('.exam-counter')),'old draft answer kept');
 await p.go('progress');is(/80%/.test(await p.text('#view')),'exam score kept');await p.go('course/sql');is(/1 of 10|2 of 10/.test(await p.text('#view')),'course progress kept');
 await p.go('exam/sql');const s=await p.st();is(s.examDrafts.sql.order.every(i=>i>=5),'retake after an old exam uses new questions');is(s.exams.sql.best===80,'exam record intact');
},
async lesson(){
 const p=await open();await p.go('lesson/db-0');await p.click('[data-opt="0"]');await p.click('#check');is(/fixed columns run out/.test(await p.text('#feedback')),'option feedback');is((await p.st()).work['db-0'].fails===1,'wrong attempt recorded');await p.shot('quiz');
 await p.go('lesson/sql-1');is(await p.isVisible('#query')&&await p.isVisible('#results'),'editor and results visible together');await p.click('#submit');is(/blank/.test(await p.text('#feedback')),'blank noticed');
 await p.check("SELECT Name FROM Customers");is(/1 column, but the task asks for 4/.test(await p.text('#feedback')),'column diagnosis');is(!/You returned only/.test(await p.text('#feedback')),'detail hidden at first');await p.click('#where');is(/You returned only/.test(await p.text('#feedback')),'detail on request');is(await p.isVisible('#query'),'editor stays');
 await p.click('#hint');await p.click('#hint');await p.click('#hint');is(await p.isVisible('#solution'),'solution after all hints and an attempt');await p.shot('lesson');
 await p.check('SELEC');is(/stopped reading|syntax/.test(await p.text('#feedback')),'syntax error explained');
 await p.fill('#query','SELECT 42');await p.go('home');await p.go('lesson/sql-1');is(await p.inputValue('#query')==='SELECT 42','draft survives leaving');await p.click('#reset');is(/___/.test(await p.inputValue('#query')),'reset');await p.click('#reset');is(await p.inputValue('#query')==='SELECT 42','undo reset');
 await p.fill('#query',"SELECT * FROM Customers WHERE Country='NL'");await p.press('#query','Control+Shift+Enter');await p.waitForSelector('.feedback.ok');is(await p.evaluate(()=>document.activeElement.id)==='next','focus moves to continue');is(await p.isVisible('#own'),'offers the independent version');
 let s=await p.st();is(s.skills.filter.independent.length===0&&s.skills.filter.practised===1,'guided work is practice, not independence');is(s.review['sql-1']>Date.now()+8e7,'first review tomorrow');
 await p.click('#own');is(/Large pending payments/.test(await p.text('h1')),'goes to matching problem');is(await p.evaluate(()=>document.activeElement.tagName)==='H1','focus on heading after navigation');
 await p.press('#query','Tab');is(await p.evaluate(()=>document.activeElement.id)==='query','tab indents');await p.press('#query','Escape');await p.press('#query','Tab');is(await p.evaluate(()=>document.activeElement.id)!=='query','escape then tab leaves');
 await p.check(await p.evaluate(()=>all.find(l=>l.id==='sqlpro-0').answer));s=await p.st();is(s.skills.filter.independent.includes('sqlpro-0'),'independent success recorded');is(!s.drafts['sqlpro-0'],'draft cleared');
 await p.go('lesson/sqlpro-1');for(let i=0;i<3;i++)await p.click('#hint');await p.check('SELECT 1');await p.click('#solution');await p.check(await p.evaluate(()=>all.find(l=>l.id==='sqlpro-1').answer));s=await p.st();is(!s.skills.nulls.independent.length&&s.skills.nulls.hints===1,'solved after a solution is not independent');is(s.done['sqlpro-1'],'but it is completed');
},
async workshop(){
 const p=await open();await p.go('lesson/sqlpro-18');await p.fill('#build-query','CREATE TABLE referrals(referral_id INTEGER PRIMARY KEY, patient_id INTEGER, referred_on DATE, priority TEXT, closed_on DATE);');await p.click('#build-check');await p.waitForSelector('.lab-check');is(await p.locator('.lab-check.fail').count()===6,'missing rules are listed: '+await p.locator('.lab-check.fail').count());await p.shot('workshop');
 await p.fill('#build-query',await p.evaluate(()=>all.find(l=>l.id==='sqlpro-18').answer));await p.click('#build-check');await p.waitForSelector('.feedback.ok');is(await p.isVisible('#next'),'continue');
 await p.go('lesson/sqlpro-16');await p.fill('#query',"UPDATE clients SET risk_rating='High'");await p.click('#run');await p.waitForSelector('#results table');is(/After your change/.test(await p.text('#results')),'change is shown');await p.click('#submit');await p.waitForSelector('#feedback:not([hidden])');is(/column 6 \(risk_rating\)/.test(await p.text('#feedback')),'names the wrong column: '+await p.text('#feedback'));
},
async review(){
 const p=await open(undefined,{done:{'sql-3':1,'db-0':1,'db-build-update':1},review:{},days:[],exams:{},examDrafts:{}});await p.go('review');
 for(let i=0;i<3;i++){
  if(await p.locator('#recall').count()){await p.fill('#recall','one row each');await p.click('#flip');await p.click('[data-ok="1"]')}
  else if(await p.locator('#build-query').count()){is(await p.inputValue('#build-query')==='','review starts empty');await p.fill('#build-query',"UPDATE Customers SET Country='NL' WHERE CustomerID=4");await p.click('#build-check');await p.waitForSelector('#next');await p.click('#next')}
  else {is(await p.inputValue('#query')==='','review starts empty');is(!/IS NULL, not/.test(await p.text('#view')),'theory hidden');await p.check('SELECT CustomerID,Name FROM Customers WHERE Country IS NULL');is(/3 days/.test(await p.text('#pass-actions')),'next interval 3 days: '+await p.text('#pass-actions'));await p.click('#next')}
 }
 is(/All caught up/.test(await p.text('#view')),'review ends');const s=await p.st();is(s.skills.nulls.independent.includes('sql-3'),'recall from empty editor is independent');is(await p.locator('#sidebar .badge').isHidden(),'badge gone');
},
async mixed(){
 const p=await open();await p.go('mixed');await p.click('#mix-start');const ids=(await p.st()).mixed.ids;is(ids.length===5,'five problems');
 for(const id of ids){const x=await p.evaluate(id=>{const x=findExercise(id);return {a:x.answer,b:x.kind==='build',s:Mastery.skills[x.skill]}},id);is(!(await p.text('#view')).includes(x.s),'topic is not named');if(x.b){await p.fill('#build-query',x.a);await p.click('#build-check')}else{await p.fill('#query',x.a);await p.click('#submit')}await p.waitForSelector('#next',{timeout:20000});if(id===ids[0])await p.shot('mixed');await p.click('#next')}
 is(/Session complete/.test(await p.text('#view')),'summary');const s=await p.st();is(Object.values(s.skills).reduce((n,k)=>n+k.newPassed,0)===5,'unfamiliar successes counted');await p.go('progress');await p.shot('progress');
},
async exams(){
 const p=await open();
 for(const key of ['db','sql','pg','duck']){
  await p.go('exam/'+key);const n=await p.evaluate(k=>examSlots(k).length,key),first=(await p.st()).examDrafts[key].order;is(first.length===n,key+' length');
  for(let i=0;i<n;i++){
   const q=await p.evaluate(([k,i])=>{const d=state.examDrafts[k],qi=d.order[i],q=exams[k].questions[qi];return {a:q.answer,correct:q.correct}},[key,i]);await p.click('[data-jump="'+i+'"]');
   if(q.a){await p.fill('#exam-query',q.a);if(i<3){await p.click('#exam-run');await p.waitForFunction(()=>document.querySelector('#exam-output table,#exam-output .notice')&&!/Starting|Running/.test(document.querySelector('#exam-output').textContent),null,{timeout:20000})}if(key==='db')await p.shot('exam')}
   else for(const c of q.correct)await p.click('[data-exam-option="'+c+'"]');
  }
  await p.click('[data-jump="'+(n-1)+'"]');await p.click('#exam-review');await p.click('#final-submit');await p.waitForSelector('.score',{timeout:20000});is(/100/.test(await p.text('.score')),key+' exam: '+await p.text('.score')+' '+(await p.locator('.exam-review:has(.incorrect-text)').allInnerTexts()).join('|').slice(0,300));is(/Practical SQL/.test(await p.text('.exam-result')),'practical score');
  await p.click('#retake');const again=(await p.st()).examDrafts[key].order;is(again.every(i=>!first.includes(i)),key+' retake has only new questions');
 }
 await p.go('home');await p.go('exam/quality');const sql=await p.evaluate(()=>state.examDrafts.quality.order.findIndex(i=>practical(exams.quality.questions[i])));await p.click('[data-jump="'+sql+'"]');await p.fill('#exam-query','SELECT nope FROM patients');await p.click('#exam-run');await p.waitForSelector('#exam-output .feedback');is(/cannot find a (column|table) called/.test(await p.text('#exam-output')),'exam explains errors');
},
async engines(){
 const p=await open();await p.go('lab');
 for(const [e,d] of [['postgres','hospital'],['duckdb','telemetry'],['sqlite','banking']]){await p.selectOption('#lab-engine',e);await p.selectOption('#lab-data',d);await p.click('#run');await p.waitForSelector('#results table',{timeout:20000});is(/20 rows|7 rows/.test(await p.text('#results')),e+' playground');if(e==='postgres')await p.click('#inspect'),await p.waitForSelector('#samples table'),await p.shot('playground')}
 for(const e of ['postgres','duckdb'])for(const sql of ['DROP TABLE payments CASCADE; COMMIT;','ROLLBACK; DELETE FROM payments;','SELECT * FROM broken']){await p.evaluate(([e,s])=>Engines.run(e,'banking',1,s,{write:true}).catch(()=>{}),[e,sql]);is(await p.evaluate(e=>Engines.run(e,'banking',1,'SELECT COUNT(*) FROM payments').then(r=>r[0].values[0][0]>500),e),e+' recovers after '+sql)}
 is(await p.evaluate(async()=>{const bad=[];for(const e of Object.keys(Engines.info))for(const [d,x] of Object.entries(Datasets))if(!x.engines||x.engines.includes(e))for(const seed of [1,2])for(const t of Object.keys({...x.tables,...(x.extra?.[e]||{})}))try{if(!(await Engines.run(e,d,seed,'SELECT * FROM '+t+' LIMIT 3'))[0].values.length)bad.push([e,d,t,'empty'])}catch(x){bad.push([e,d,t,x.message])}return bad.join('; ')})==='','every dataset loads in every engine');
 is(await p.evaluate(()=>Engines.run('postgres','banking',1,'DELETE FROM payments').then(()=>false,e=>/read-only/.test(Grader.explainError(e.message).what))),'queries are read-only in lessons');
 is(await p.evaluate(()=>Engines.run('sqlite','bank',1,'WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n) SELECT x FROM n').then(()=>false,e=>/Stopped after/.test(e.message))),'endless result is stopped');
},
async imports(){
 const p=await open(undefined,{done:{'sql-0':1},review:{},days:[],exams:{},examDrafts:{}});await p.go('progress');
 const load=o=>p.setInputFiles('#file',{name:'p.json',mimeType:'application/json',buffer:Buffer.from(typeof o==='string'?o:JSON.stringify(o))});
 await load('nope');await p.waitForSelector('#import-box .feedback');is(/Could not import/.test(await p.text('#import-box')),'bad file');
 const evil='<img src=x onerror=alert(1)>';await load({done:{'db-0':1,'db-1':2,[evil]:3},skills:{joins:{practised:evil,independent:[evil,'sqlpro-5'],hints:evil,days:[evil]},[evil]:{}},work:{[evil]:{}},drafts:{'sql-0':evil},exams:{db:{best:90,history:[{score:90,date:evil}]}}});
 await p.waitForSelector('#import-yes');is((await p.st())?.done['sql-0'],'nothing replaced before confirming');await p.click('#import-yes');const s=await p.st();is(Object.keys(s.done).length===2&&s.skills.joins.practised===0&&s.skills.joins.independent.length===1,'import cleaned');await p.go('lesson/sql-0');is(await p.inputValue('#query')===evil&&await p.locator('img').count()===0,'imported text is not run as HTML');
},
async phone(){
 const p=await open({width:390,height:844},{done:{'sql-0':1},review:{},days:[],exams:{},examDrafts:{}});
 for(const h of ['home','course/sqlpro','lesson/sql-1','lesson/sqlpro-8','lesson/sqlpro-18','lesson/pg-5','review','mixed','progress','lab','exam/db']){await p.go(h);const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);is(o<=0,h+' overflows by '+o);if(/sqlpro-8|home/.test(h))await p.shot('phone-'+h.replace('/','-'))}
 await p.go('lesson/sqlpro-8');const top=await p.evaluate(()=>document.querySelector('#query').getBoundingClientRect().top);is(top<800,'editor within the first screen on a phone: '+Math.round(top));
},
async offline(){
 const p=await open();await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.go('lab');await p.selectOption('#lab-engine','postgres');await p.click('#run');await p.waitForSelector('#results table',{timeout:20000});await p.selectOption('#lab-engine','duckdb');await p.click('#run');await p.waitForSelector('#results table',{timeout:20000});await p.waitForTimeout(800);
 await p.context().setOffline(true);await p.reload();for(const e of ['duckdb','postgres']){await p.selectOption('#lab-engine',e);await p.click('#run');await p.waitForSelector('#results table',{timeout:20000}).catch(()=>is(false,e+' offline'));}is(await p.locator('#results table').count()===1,'works offline after first use');
}};
const only=process.argv.slice(3);
await Promise.all(Object.entries(flows).filter(([n])=>!only.length||only.includes(n)).map(async([n,f])=>{const t=Date.now();try{await f()}catch(e){is(false,n+' stopped: '+String(e.message).slice(0,400))}console.log(n,((Date.now()-t)/1000).toFixed(1)+'s')}));
await browser.close();site.close();console.log(bad?bad+' of '+total+' checks failed':'All '+total+' checks passed');process.exit(bad?1:0);
