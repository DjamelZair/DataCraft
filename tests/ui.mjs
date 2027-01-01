// Walks through the app in a browser: upgrade, lessons, help, review, mixed practice, exams, engines, offline.
// Run: node tests/ui.mjs [screenshot-folder] [flow ...]   (flow names: see the keys of `flows`)
import {serve,launch} from './server.mjs';
const site=await serve(),browser=await launch(),shots=process.argv[2];let bad=0,total=0;
const is=(ok,msg)=>{total++;if(!ok){bad++;console.log('FAIL',msg)}};
async function open(size={width:1280,height:860},saved,more={}){
 const ctx=await browser.newContext({viewport:size,...more.context}),p=await ctx.newPage();p.setDefaultTimeout(20000);
 p.on('pageerror',e=>is(false,'page error: '+e));p.on('console',m=>m.type()==='error'&&is(false,'console: '+m.text()));
 p.on('request',r=>{if(!r.url().startsWith(site.url)&&!/^(blob|data):/.test(r.url()))is(false,'outside request: '+r.url())});
 if(saved)await ctx.addInitScript(s=>{if(!localStorage.getItem('datacraft-v1'))localStorage.setItem('datacraft-v1',s)},JSON.stringify(saved));
 if(more.before)await more.before(p);await p.goto(site.url);
 /* Replaces the whole query in one step; the `editor` flow types with real keys. */
 p.sql=(sel,text)=>p.evaluate(([sel,text])=>{const el=document.querySelector(sel),v=globalThis.CM&&CM.EditorView.findFromDOM(el);if(v)v.dispatch({changes:{from:0,to:v.state.doc.length,insert:text},userEvent:'input'});else{el.value=text;el.dispatchEvent(new Event('input',{bubbles:true}))}},[sel,text]);
 p.val=sel=>p.evaluate(sel=>SqlEditor.valueOf(document.querySelector(sel)),sel);
 p.go=async h=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(60)};
 p.text=s=>p.locator(s).innerText();p.st=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('datacraft-v1')));
 p.check=async sql=>{await p.sql('#query',sql);await p.click('#submit');await p.waitForSelector('#feedback:not([hidden])',{timeout:20000})};
 p.shot=n=>shots?p.screenshot({path:shots+'/'+n+'.png',fullPage:true}):null;return p;
}
/* Each line number must sit beside its own line, also when lines wrap. */
const aligned=()=>{const n=[...document.querySelectorAll('.cm-lineNumbers .cm-gutterElement')].filter(e=>getComputedStyle(e).visibility!=='hidden'),l=[...document.querySelectorAll('.cm-line')];return n.length===l.length&&n.every((e,i)=>Math.abs(e.getBoundingClientRect().top-l[i].getBoundingClientRect().top)<4)};
const flows={
async upgrade(){
 const old={done:{'db-0':1,'sql-0':2,'db-build-create':3,'sql-9':4},review:{'db-0':9e12},last:'sql-0',days:['2026-12-01'],exams:{sql:{best:80,passed:true,history:[{date:'2026-12-01T10:00:00Z',score:80,correct:4,total:5}]}},examDrafts:{model:{order:[5,4,3,2,1,0],options:Object.fromEntries([0,1,2,3,4,5].map(i=>[i,[3,2,1,0]])),answers:{5:[1]},at:2,started:1}}};
 const p=await open(undefined,old);is(await p.text('#xp')==='80 XP','XP kept');is(/Review 3 due/.test(await p.text('#view')),'old lessons without a review date are due');is(await p.text('#sidebar [data-nav=review] .badge')==='3','badge');
 await p.go('exam/model');is(/Question 3 of 6/i.test(await p.text('#view')),'old exam draft resumes');is(/1\/6/.test(await p.text('.exam-counter')),'old draft answer kept');
 await p.go('progress');is(/80%/.test(await p.text('#view')),'exam score kept');await p.go('course/sql');is(/2 of 18/.test(await p.text('#view')),'course progress kept');
 await p.go('exam/sql');const s=await p.st();is(s.examDrafts.sql.order.every(i=>i>=5),'retake after an old exam uses new questions');is(s.exams.sql.best===80,'exam record intact');
},
async lesson(){
 const p=await open();await p.go('lesson/db-0');await p.click('[data-opt="0"]');await p.click('#check');is(/fixed columns run out/.test(await p.text('#feedback')),'option feedback');is((await p.st()).work['db-0'].fails===1,'wrong attempt recorded');await p.shot('quiz');
 await p.go('lesson/sql-1');is(await p.isVisible('#query')&&await p.isVisible('#results'),'editor and results visible together');await p.click('#submit');is(/blank/.test(await p.text('#feedback')),'blank noticed');
 await p.check("SELECT Name FROM Customers");is(/1 column, but the task asks for 4/.test(await p.text('#feedback')),'column diagnosis');is(!/You returned only/.test(await p.text('#feedback')),'detail hidden at first');await p.click('#where');is(/You returned only/.test(await p.text('#feedback')),'detail on request');is(await p.isVisible('#query'),'editor stays');
 await p.click('#hint');await p.click('#hint');await p.click('#hint');is(await p.isVisible('#solution'),'solution after all hints and an attempt');await p.shot('lesson');
 await p.check('SELEC');is(/stopped reading|syntax/.test(await p.text('#results .ran.error'))&&/did not run/.test(await p.text('#feedback')),'syntax error explained');
 await p.sql('#query','SELECT 42');await p.go('home');await p.go('lesson/sql-1');is(await p.val('#query')==='SELECT 42','draft survives leaving');await p.click('#reset');is(/___/.test(await p.val('#query')),'reset');await p.click('#reset');is(await p.val('#query')==='SELECT 42','undo reset');
 await p.sql('#query',"SELECT * FROM Customers WHERE Country='NL'");await p.press('#query','Control+Shift+Enter');await p.waitForSelector('.feedback.ok');is(await p.evaluate(()=>document.activeElement.id)==='next','focus moves to continue');is(await p.isVisible('#own'),'offers the independent version');
 let s=await p.st();is(s.skills.filter.independent.length===0&&s.skills.filter.practised===1,'guided work is practice, not independence');is(s.review['sql-1']>Date.now()+8e7,'first review tomorrow');
 await p.click('#own');is(await p.evaluate(()=>{const l=all.find(l=>location.hash==='#lesson/'+l.id);return l.skill==='filter'&&!Mastery.guided(l)}),'goes to matching problem: '+await p.text('h1'));await p.go('lesson/sqlpro-0');is(await p.evaluate(()=>document.activeElement.tagName)==='H1','focus on heading after navigation');
 await p.press('#query','Tab');is(await p.evaluate(()=>document.activeElement.id)==='query','tab indents');await p.press('#query','Escape');await p.press('#query','Tab');is(await p.evaluate(()=>document.activeElement.id)!=='query','escape then tab leaves');
 await p.check(await p.evaluate(()=>all.find(l=>l.id==='sqlpro-0').answer));s=await p.st();is(s.skills.filter.independent.includes('sqlpro-0'),'independent success recorded');is(!s.drafts['sqlpro-0'],'draft cleared');
 await p.go('lesson/sqlpro-1');for(let i=0;i<3;i++)await p.click('#hint');await p.check('SELECT 1');await p.click('#solution');await p.check(await p.evaluate(()=>all.find(l=>l.id==='sqlpro-1').answer));s=await p.st();is(!s.skills.nulls.independent.length&&s.skills.nulls.hints===1,'solved after a solution is not independent');is(s.done['sqlpro-1'],'but it is completed');
},
async workshop(){
 const p=await open();await p.go('lesson/sqlpro-18');await p.sql('#build-query','CREATE TABLE referrals(referral_id INTEGER PRIMARY KEY, patient_id INTEGER, referred_on DATE, priority TEXT, closed_on DATE);');await p.click('#build-check');await p.waitForSelector('.lab-check');is(await p.locator('.lab-check.fail').count()===6,'missing rules are listed: '+await p.locator('.lab-check.fail').count());await p.shot('workshop');
 await p.sql('#build-query',await p.evaluate(()=>all.find(l=>l.id==='sqlpro-18').answer));await p.click('#build-check');await p.waitForSelector('.feedback.ok');is(await p.isVisible('#next'),'continue');
 await p.go('lesson/sqlpro-16');await p.sql('#query',"UPDATE clients SET risk_rating='High'");await p.click('#run');await p.waitForSelector('#results table');is(/After your change/.test(await p.text('#results')),'change is shown');await p.click('#submit');await p.waitForSelector('#feedback:not([hidden])');is(/column 6 \(risk_rating\)/.test(await p.text('#feedback')),'names the wrong column: '+await p.text('#feedback'));
},
async review(){
 const p=await open(undefined,{done:{'sql-3':1,'db-0':1,'db-build-update':1},review:{},days:[],exams:{},examDrafts:{}});await p.go('review');
 for(let i=0;i<3;i++){
  if(await p.locator('#recall').count()){await p.fill('#recall','one row each');await p.click('#flip');await p.click('[data-ok="1"]')}
  else if(await p.locator('#build-query').count()){is(await p.val('#build-query')==='','review starts empty');await p.sql('#build-query',"UPDATE Customers SET Country='NL' WHERE CustomerID=4");await p.click('#build-check');await p.waitForSelector('#next');await p.click('#next')}
  else {is(await p.val('#query')==='','review starts empty');is(!/IS NULL, not/.test(await p.text('#view')),'theory hidden');await p.check('SELECT CustomerID,Name FROM Customers WHERE Country IS NULL');is(/3 days/.test(await p.text('#pass-actions')),'next interval 3 days: '+await p.text('#pass-actions'));await p.click('#next')}
 }
 is(/All caught up/.test(await p.text('#view')),'review ends');const s=await p.st();is(s.skills.nulls.independent.includes('sql-3'),'recall from empty editor is independent');is(await p.locator('#sidebar .badge').isHidden(),'badge gone');
},
async mixed(){
 const p=await open();await p.go('mixed');await p.click('#mix-start');const ids=(await p.st()).mixed.ids;is(ids.length===5,'five problems');
 for(const id of ids){const x=await p.evaluate(id=>{const x=findExercise(id);return {a:x.answer,b:x.kind==='build',s:Mastery.skills[x.skill]}},id);is(!(await p.text('#view')).includes(x.s),'topic is not named');if(x.b){await p.sql('#build-query',x.a);await p.click('#build-check')}else{await p.sql('#query',x.a);await p.click('#submit')}await p.waitForSelector('#next',{timeout:20000});if(id===ids[0])await p.shot('mixed');await p.click('#next')}
 is(/Session complete/.test(await p.text('#view')),'summary');const s=await p.st();is(Object.values(s.skills).reduce((n,k)=>n+k.newPassed,0)===5,'unfamiliar successes counted');await p.go('progress');await p.shot('progress');
},
async exams(more){
 const p=await open();
 for(const key of more||['db','sql','pg','duck']){
  await p.go('exam/'+key);const n=await p.evaluate(k=>examSlots(k).length,key),first=(await p.st()).examDrafts[key].order;is(first.length===n,key+' length');
  for(let i=0;i<n;i++){
   const q=await p.evaluate(([k,i])=>{const d=state.examDrafts[k],qi=d.order[i],q=exams[k].questions[qi];return {a:q.answer,correct:q.correct}},[key,i]);await p.click('[data-jump="'+i+'"]');
   if(q.a){await p.sql('#exam-query',q.a);if(i<3){await p.click('#exam-run');await p.waitForFunction(()=>document.querySelector('#exam-output table,#exam-output .ran')&&!/Starting|Running/.test(document.querySelector('#exam-output').textContent),null,{timeout:20000})}if(key==='db')await p.shot('exam')}
   else for(const c of q.correct)await p.click('[data-exam-option="'+c+'"]');
  }
  await p.click('[data-jump="'+(n-1)+'"]');await p.click('#exam-review');await p.click('#final-submit');await p.waitForSelector('.score',{timeout:20000});is(/100/.test(await p.text('.score')),key+' exam: '+await p.text('.score')+' '+(await p.locator('.exam-review:has(.incorrect-text)').allInnerTexts()).join('|').slice(0,300));is(/Practical SQL/.test(await p.text('.exam-result')),'practical score');
  await p.click('#retake');const again=(await p.st()).examDrafts[key].order;is(again.every(i=>!first.includes(i)),key+' retake has only new questions');
 }
 await p.go('home');await p.go('exam/quality');const sql=await p.evaluate(()=>state.examDrafts.quality.order.findIndex(i=>practical(exams.quality.questions[i])));await p.click('[data-jump="'+sql+'"]');await p.sql('#exam-query','SELECT nope FROM patients');await p.click('#exam-run');await p.waitForSelector('#exam-output .ran.error');is(/cannot find a (column|table) called/.test(await p.text('#exam-output')),'exam explains errors');
},
async exams2(){await flows.exams(['model','quality','agile','sqlpro'])},
async engines(){
 const p=await open();await p.go('lab');
 for(const [e,d] of [['postgres','hospital'],['duckdb','telemetry'],['sqlite','banking']]){await p.selectOption('#lab-engine',e);await p.selectOption('#lab-data',d);await p.click('#run');await p.waitForSelector('#results table',{timeout:20000});is(/20 rows|7 rows/.test(await p.text('#results')),e+' playground');if(e==='postgres')await p.click('#explore [data-tab=rows]'),await p.waitForSelector('#explore table'),await p.shot('playground')}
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
 await p.waitForSelector('#import-yes');is((await p.st())?.done['sql-0'],'nothing replaced before confirming');await p.click('#import-yes');const s=await p.st();is(Object.keys(s.done).length===2&&s.skills.joins.practised===0&&s.skills.joins.independent.length===1,'import cleaned');await p.go('lesson/sql-0');is(await p.val('#query')===evil&&await p.locator('img').count()===0,'imported text is not run as HTML');
},
async phone(){
 const p=await open({width:390,height:844},{done:{'sql-0':1},review:{},days:[],exams:{},examDrafts:{}},{context:{hasTouch:true,isMobile:true}});
 for(const h of ['home','course/sqlpro','lesson/sql-1','lesson/sqlpro-8','lesson/sqlpro-18','lesson/pg-5','lesson/db-sql-join3','lesson/db-fk-two','review','mixed','progress','lab','exam/db']){await p.go(h);const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);is(o<=0,h+' overflows by '+o);if(/sqlpro-8|home/.test(h))await p.shot('phone-'+h.replace('/','-'))}
 await p.go('lesson/sqlpro-8');const top=await p.evaluate(()=>document.querySelector('#query').getBoundingClientRect().top);is(top<844,'editor within the first screen on a phone: '+Math.round(top));
 /* Writing a query with the touch keys only needs letters from the keyboard. */
 await p.go('lesson/sqlpro-0');const keys=await p.evaluate(()=>[...document.querySelectorAll('.sqled-keys button,.sqled-tools button')].map(b=>{const r=b.getBoundingClientRect();return [b.textContent,Math.round(r.width),Math.round(r.height)]}));is(keys.length===19&&keys.every(k=>k[1]>=36&&k[2]>=36),'touch keys are large enough: '+keys.filter(k=>k[1]<36||k[2]<36));
 await p.sql('#query','');await p.tap('#query');await p.keyboard.type('SELECT COUNT');await p.keyboard.press('Escape');await p.tap('.sqled-keys [aria-label=Brackets]');await p.tap('.sqled-keys [aria-label=Asterisk]');await p.tap('.sqled-keys [aria-label="Move right"]');await p.keyboard.type(' FROM payments WHERE status ');await p.tap('.sqled-keys [aria-label=Equals]');await p.tap('.sqled-keys [aria-label=Quotes]');await p.keyboard.type('Pending');is(await p.val('#query')==="SELECT COUNT(*) FROM payments WHERE status ='Pending'",'touch keys: '+await p.val('#query'));is(await p.evaluate(()=>document.activeElement.id)==='query','keys keep the keyboard open');
 is(parseFloat(await p.evaluate(()=>getComputedStyle(document.querySelector('#query')).fontSize))>=16,'no zoom on focus: font is at least 16px');
 await p.tap('[data-do=grow]');await p.waitForSelector('dialog.editor-full[open]');const d=await p.evaluate(()=>{const r=document.querySelector('dialog.editor-full').getBoundingClientRect(),h=document.querySelector('dialog .sqled-host').getBoundingClientRect();return [r.width,r.height,h.height,document.querySelector('.full-actions').getBoundingClientRect().bottom,innerHeight]});is(d[0]===390&&d[2]>400&&d[3]<=d[4]+1,'full screen editor fits: '+d);if(shots)await p.screenshot({path:shots+'/phone-full.png'});
 await p.tap('dialog [data-run]');await p.waitForSelector('#results table');is(!await p.locator('dialog').count()&&/Pending/.test(await p.val('#query')),'run from full screen returns to the page');await p.waitForTimeout(200);is(await p.evaluate(()=>{const r=document.querySelector('#results').getBoundingClientRect();return r.top<innerHeight}),'results come into view');
 await p.tap('[data-do=data]');await p.waitForSelector('dialog.sheet[open] .ex-col');if(shots)await p.screenshot({path:shots+'/phone-data.png'});is(await p.evaluate(()=>{const s=document.querySelector('.sheet-body');return s.scrollWidth<=s.clientWidth}),'data sheet fits');await p.tap('dialog.sheet .sheet-head button');
 await p.go('lesson/db-sql-join3');await p.locator('#query').scrollIntoViewIfNeeded();await p.waitForTimeout(250);is(await p.evaluate(aligned),'line numbers beside wrapped lines: '+await p.evaluate(()=>JSON.stringify([...document.querySelectorAll('.cm-gutterElement,.cm-line')].map(e=>Math.round(e.getBoundingClientRect().top)))));
 if(shots){await p.screenshot({path:shots+'/phone-lesson.png'});await p.shot('phone-lesson-full');await p.go('exam/db');const i=await p.evaluate(()=>state.examDrafts.db.order.findIndex(i=>practical(exams.db.questions[i])&&!exams.db.questions[i].checks));await p.click('[data-jump="'+i+'"]');await p.shot('phone-exam')}
},
async editor(){
 const p=await open();await p.go('lesson/sqlpro-5');const labels=async()=>{await p.waitForTimeout(160);return p.locator('.cm-tooltip-autocomplete .cm-completionLabel').allInnerTexts()},type=t=>p.keyboard.type(t,{delay:8});
 await p.click('#query');await type('sel');is((await labels())[0]==='SELECT','keyword suggested: '+await labels());await p.keyboard.press('Tab');is(await p.val('#query')==='SELECT','tab accepts');
 await type(' c.cli');is(!(await labels()).length,'an unknown alias gets no guess');await p.keyboard.press('Control+a');await p.keyboard.press('Delete');
 await type('SELECT c.segment FROM cl');is((await labels())[0]==='clients','table suggested: '+await labels());await p.keyboard.press('Tab');await type(' c JOIN accounts a ON a.');let l=await labels();is(l.includes('client_id')&&l.includes('closed_on')&&!l.includes('segment'),'columns of the alias: '+l);await type('client_id = c.client_id');await p.keyboard.press('Escape');
 await p.keyboard.press('Enter');await type('WHERE c.seg');is((await labels()).includes('segment'),'column after alias');await p.keyboard.press('Enter');is(/WHERE c\.seg\n/.test(await p.val('#query')),'enter starts a new line and never accepts');
 await p.sql('#query','');await p.click('#query');await type("SELECT 'cl");is(!(await labels()).length,'no suggestions inside text');
 await p.sql('#query','');await p.click('#query');await p.keyboard.press('Control+Space');l=await p.evaluate(async()=>{const out=new Set();for(const l of all.filter(l=>l.answer)){for(const t of Object.values(Dictionary.tables(l.dataset||'bank',l.engine||'sqlite',l.seed||'')))for(const c of t.columns)for(const v of c.values||[])out.add(v.code)}return [...out]});const shown=await labels();is(shown.length>10&&!shown.some(x=>l.includes(x)||/[=<>']/.test(x)),'suggestions contain no data values or conditions: '+shown.filter(x=>l.includes(x)));await p.keyboard.press('Escape');
 await p.sql('#query','');await p.click('#query');await type('SELECT COUNT(');is(await p.val('#query')==='SELECT COUNT()','bracket closed');await type('*)');is(await p.val('#query')==='SELECT COUNT(*)','closing bracket typed over');await p.keyboard.press('Escape');
 await p.sql('#query','');await p.click('#query');await type('WITH x AS (');await p.keyboard.press('Enter');await type('SELECT client_id');await p.keyboard.press('Escape');is(/\(\n  SELECT client_id\n?\)/.test(await p.val('#query')),'indented inside brackets: '+JSON.stringify(await p.val('#query')));
 await p.sql('#query','');await p.click('#query');await type('SELECT segment,');await p.keyboard.press('Enter');await type('country ');await p.keyboard.press('Escape');await p.keyboard.press('Enter');await type('FROM clients');await p.keyboard.press('Escape');is(await p.val('#query')==='SELECT segment,\n  country \nFROM clients','clause returns to the margin: '+JSON.stringify(await p.val('#query')));is(await p.locator('.cm-lineNumbers .cm-gutterElement:visible').count()>=3,'line numbers');
 is(await p.evaluate(aligned),'line numbers beside their lines');const full=await p.val('#query');await p.click('[data-do=undo]');is(await p.val('#query')!==full,'undo');for(let i=0;i<9&&await p.isEnabled('[data-do=redo]');i++)await p.click('[data-do=redo]');is(await p.val('#query')===full,'redo');is(await p.locator('#query .cm-line span').count()===2,'keywords highlighted');
 await p.sql('#query','SELECT client_id\nFROM clients\nLIMIT 3');await p.click('#query');await p.keyboard.press('Control+Enter');await p.waitForSelector('#results table');is(await p.val('#query')==='SELECT client_id\nFROM clients\nLIMIT 3','running leaves the text alone');
 await p.click('[data-do=grow]');await p.waitForSelector('dialog.editor-full[open]');is(await p.isVisible('.full-task'),'task available in full screen');if(shots)await p.screenshot({path:shots+'/full.png'});await p.keyboard.press('End');await p.keyboard.press('Escape');await p.waitForSelector('dialog',{state:'detached'});is(await p.val('#query')==='SELECT client_id\nFROM clients\nLIMIT 3'&&await p.isVisible('#query'),'escape returns with the text');
 await p.click('[data-do=grow]');await p.go('home');is(!await p.locator('dialog').count(),'leaving closes full screen');
 await p.go('lesson/sqlpro-5');await p.click('#query');await type('-- ex');if(shots){await p.sql('#query','');await p.click('#query');await type('SELECT c.segment,');await p.keyboard.press('Enter');await type('COUNT(DISTINCT c.client_id)');await p.keyboard.press('Escape');await p.keyboard.press('Enter');await type("FROM clients c JOIN accounts a ON a.c");await p.waitForTimeout(250);await p.screenshot({path:shots+'/editor.png'})}
},
async explore(){
 const p=await open();await p.go('lesson/db-sql-join-filter');await p.click('#explore [data-table=wards]');is(/medical|field/i.test(await p.text('#explore .ex-body')),'columns explained: '+(await p.text('#explore .ex-body')).slice(0,200));
 await p.click('#explore .ex-col:has(code:text-is("specialty")) summary');await p.waitForSelector('#explore .values li');is(/Neurology/.test(await p.text('#explore .values'))&&/different values/.test(await p.text('#explore .ex-col[open] .ex-values')),'values of a column');
 await p.click('#explore [data-tab=links]');is(/admissions\.ward_id/.test(await p.text('#explore .links')),'links');await p.click('#explore [data-table=admissions]');is(await p.locator('#explore .links li').count()===3,'links in both directions: '+await p.text('#explore .links'));await p.click('#explore [data-tab=rows]');await p.waitForSelector('#explore table');is(await p.locator('#explore tbody tr').count()===8,'eight rows');await p.click('#explore [data-page="1"]');await p.waitForFunction(()=>/Rows 9–16/.test(document.querySelector('#explore').textContent));await p.shot('explorer');
 is(/wards\.specialty/.test(await p.text('.data-notes')),'terms of the task are located: '+await p.text('.data-notes'));
 const run=async q=>{await p.sql('#query',q);await p.click('#run');await p.waitForFunction(()=>document.querySelector('#results .ran,#results table'));await p.waitForTimeout(80)};
 await run("SELECT * FROM wards WHERE ward_name='Surgery'");is(/without errors and returned 0 rows/.test(await p.text('#results'))&&/wards\.specialty/.test(await p.text('#results')),'zero rows explained: '+await p.text('#results'));await p.shot('zero');
 await run('SELECT * FROM ward');is(/did not run/.test(await p.text('#results .ran.error'))&&!/0 rows/.test(await p.text('#results')),'an error looks different');
 await p.check("SELECT admission_id, admitted_at FROM admissions WHERE 1=0");is(!/did not run/.test(await p.text('#feedback')),'an empty answer is graded, not reported as an error: '+await p.text('#feedback'));
 /* Every practical task and exam question has the explorer and can open it from the editor. */
 const ids=await p.evaluate(()=>all.filter(l=>l.answer&&(l.engine||'sqlite')==='sqlite').map(l=>l.id));let miss=[];for(const id of ids){await p.evaluate(h=>{location.hash='lesson/'+h},id);await p.waitForFunction(()=>document.querySelector('.explorer .ex-tables button')&&document.querySelector('[data-do=data]'),null,{timeout:3000}).catch(()=>miss.push(id))}is(!miss.length,'explorer missing in '+miss);
 await p.go('exam/db');const at=await p.evaluate(()=>state.examDrafts.db.order.map((i,n)=>practical(exams.db.questions[i])?n:-1).filter(n=>n>=0));for(const n of at){await p.click('[data-jump="'+n+'"]');is(await p.locator('#explore .ex-tables button').count()>2,'explorer in exam question');await p.click('[data-do=data]');await p.waitForSelector('dialog.sheet .ex-col');if(n===at[0])await p.screenshot(shots?{path:shots+'/exam-data.png'}:{});await p.keyboard.press('Escape')}
 is(!/Practise this/.test(await p.text('#view')),'no lesson tips during an exam');await p.go('course/db');await p.click('.coverage summary');is(await p.locator('.coverage li').count()>=20,'exam coverage is listed');await p.shot('coverage');
},
async version5(){
 /* Progress from version 5: finished lessons, half-written queries and an exam in progress. */
 const old={done:{'sql-0':1,'db-0':1,'db-build-foreign':1,'sqlpro-0':1,'pg-1':1},review:{'sql-0':1},last:'sqlpro-5',days:['2026-12-20'],work:{'sqlpro-5':{fails:2}},drafts:{'sqlpro-5':"SELECT c.segment\nFROM clients c -- <b>half</b>",'db-build-foreign':'CREATE TABLE half('},skills:{joins:{practised:1,independent:['sqlpro-5'],newPassed:0,hints:0,days:['2026-12-20']}},exams:{db:{best:60,passed:false,history:[{date:'2026-12-20T10:00:00Z',score:60,correct:6,total:10}]}},examDrafts:{db:{order:[0,2,4,6,8,10,12,14,16,18],options:Object.fromEntries([0,2,4,6,8].map(i=>[i,[0,1,2,3]])),answers:{18:"SELECT account_id\nFROM accounts"},at:9,started:1}}};
 const p=await open(undefined,old);is(await p.text('#xp')==='100 XP','XP kept: '+await p.text('#xp'));await p.go('lesson/sqlpro-5');is(await p.val('#query')===old.drafts['sqlpro-5'],'unfinished query kept');is(await p.locator('#view b').count()===0,'draft is text');await p.go('lesson/db-build-foreign');is(await p.val('#build-query')==='CREATE TABLE half(','unfinished workshop kept');
 await p.go('exam/db');is(/Question 10 of 10/i.test(await p.text('#view'))&&await p.val('#exam-query')===old.examDrafts.db.answers[18],'exam in progress continues with its answer');const s=await p.st();is(Object.keys(s.done).length===5&&s.skills.joins.independent.includes('sqlpro-5')&&s.exams.db.best===60,'saved results intact');
 await p.go('course/db');is(await p.evaluate(()=>{const c=courses.find(c=>c.id==='db');return c.lessons.filter(l=>state.done[l.id]).map(l=>l.id).join()==='db-0,db-build-foreign'}),'finished lessons still point at the same lessons');
},
async fallback(){
 /* Without CodeMirror the plain text box still works. */
 const p=await open(undefined,undefined,{before:p=>p.route('**/codemirror.js',r=>r.fulfill({contentType:'text/javascript',body:''}))});await p.go('lesson/sqlpro-0');is(await p.evaluate(()=>document.querySelector('#query').tagName)==='TEXTAREA','text box used');await p.check(await p.evaluate(()=>all.find(l=>l.id==='sqlpro-0').answer));is(/ok/.test(await p.getAttribute('#feedback','class')),'answer accepted');await p.click('[data-do=grow]');is(await p.isVisible('dialog #query'),'full screen works too');
},
async offline(){
 const p=await open();await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.go('lab');await p.selectOption('#lab-engine','postgres');await p.click('#run');await p.waitForSelector('#results table',{timeout:20000});await p.selectOption('#lab-engine','duckdb');await p.click('#run');await p.waitForSelector('#results table',{timeout:20000});await p.waitForTimeout(800);
 await p.context().setOffline(true);await p.reload();for(const e of ['duckdb','postgres']){await p.selectOption('#lab-engine',e);await p.click('#run');await p.waitForSelector('#results table',{timeout:20000}).catch(()=>is(false,e+' offline'));}is(await p.locator('#results table').count()===1,'works offline after first use');
}};
const only=process.argv.slice(3);
await Promise.all(Object.entries(flows).filter(([n])=>!only.length||only.includes(n)).map(async([n,f])=>{const t=Date.now();try{await f()}catch(e){is(false,n+' stopped: '+String(e.message).slice(0,400))}console.log(n,((Date.now()-t)/1000).toFixed(1)+'s')}));
await browser.close();site.close();console.log(bad?bad+' of '+total+' checks failed':'All '+total+' checks passed');process.exit(bad?1:0);
