// Runs every reference answer in its real engine and checks that the grader is fair.
// Run: node tests/content.mjs   (needs playwright-core and Chromium; see README)
import {serve,launch} from './server.mjs';import {examEquivalent,examMistakes} from './alternatives.mjs';
const site=await serve(),browser=await launch();let bad=0,total=0;
const note=(ok,msg)=>{total++;if(!ok){bad++;console.log('FAIL',msg)}};
/* Different but correct answers must pass; plausible mistakes must fail. */
const equivalent={
'sqlpro-1':["SELECT client_id, risk_rating FROM clients WHERE COALESCE(risk_rating,'x')<>'High'","SELECT client_id, risk_rating FROM clients WHERE risk_rating IS NOT 'High'","SELECT risk_rating, client_id FROM clients WHERE risk_rating IS NOT 'High'"],
'sqlpro-2':['SELECT ward_id,COUNT(*),SUM(discharged_at IS NULL) FROM admissions GROUP BY 1'],
'sqlpro-5':['SELECT segment,COUNT(*),SUM(n) FROM (SELECT c.client_id,c.segment,COUNT(*) n FROM clients c JOIN accounts a USING(client_id) WHERE closed_on IS NULL GROUP BY 1,2) GROUP BY segment'],
'sqlpro-7':["SELECT patient_id FROM admissions WHERE admission_type='Emergency' EXCEPT SELECT patient_id FROM admissions WHERE admission_type='Planned'","SELECT patient_id FROM admissions GROUP BY patient_id HAVING SUM(admission_type='Emergency')>0 AND SUM(admission_type='Planned')=0"],
'sqlpro-15':["SELECT account_id, substr(booked_at,1,10), amount, COUNT(*) n FROM payments WHERE status='Settled' GROUP BY 1,2,3 HAVING n>=2"],
'sqlpro-16':["UPDATE clients SET risk_rating='High' WHERE EXISTS(SELECT 1 FROM kyc_reviews k WHERE k.client_id=clients.client_id AND k.outcome='Escalated')"],
'sql-7':['SELECT CustomerID,Name FROM Customers WHERE CustomerID NOT IN (SELECT CustomerID FROM Transactions)'],
'sql-8':['SELECT CustomerID,SUM(Amount) FROM Transactions GROUP BY CustomerID HAVING SUM(Amount)>1000'],
'pg-1':['SELECT client_id,review_id,due_on,outcome FROM (SELECT *,ROW_NUMBER() OVER(PARTITION BY client_id ORDER BY due_on DESC,review_id DESC) n FROM kyc_reviews) x WHERE n=1'],
'pg-0':["SELECT date_trunc('month',admitted_at),COUNT(*),SUM(CASE WHEN admission_type='Emergency' THEN 1 ELSE 0 END) FROM admissions GROUP BY 1 ORDER BY 1"],
'duck-4':['SELECT reading_id,arg_max(heart_rate,received_at) FROM deliveries WHERE device_id=7 GROUP BY reading_id'],
'duck-5':["SELECT date_trunc('hour',read_at) h,ROUND(AVG(heart_rate),1) FROM readings WHERE device_id=5 AND read_at::DATE='2026-03-02' GROUP BY h ORDER BY h"]};
const mistakes={
'sqlpro-0':["SELECT payment_id,account_id,amount FROM payments WHERE status='Pending' AND amount>=250 ORDER BY amount DESC,payment_id"],
'sqlpro-1':["SELECT client_id,risk_rating FROM clients WHERE risk_rating<>'High'","SELECT client_id,COALESCE(risk_rating,'NULL') FROM clients WHERE risk_rating IS NOT 'High'"],
'sqlpro-5':['SELECT c.segment,COUNT(c.client_id),COUNT(*) FROM clients c JOIN accounts a USING(client_id) WHERE closed_on IS NULL GROUP BY 1'],
'sqlpro-7':["SELECT patient_id FROM admissions e WHERE admission_type='Emergency' AND NOT EXISTS(SELECT 1 FROM admissions p WHERE p.patient_id=e.patient_id AND admission_type='Planned')","SELECT DISTINCT patient_id FROM admissions WHERE admission_type='Emergency' AND admission_type<>'Planned'"],
'sqlpro-9':['WITH s AS (SELECT ward_id,julianday(discharged_at)-julianday(admitted_at) d FROM admissions WHERE discharged_at IS NOT NULL) SELECT ward_name,AVG(d) FROM s JOIN wards USING(ward_id) GROUP BY 1 HAVING AVG(d)>(SELECT AVG(d) FROM s)'],
'sqlpro-10':["SELECT p.account_id,payment_id,amount,SUM(amount) OVER(PARTITION BY p.account_id) FROM payments p JOIN accounts a USING(account_id) WHERE status='Settled' AND account_type='Savings'"],
'sqlpro-11':["SELECT patient_id,MAX(taken_at),value_num FROM lab_results WHERE test_code='HBA1C' AND status='Final' AND value_num>53 GROUP BY 1"],
'sqlpro-14':["SELECT result_id,ROUND(value_num,1) FROM lab_results WHERE test_code='GLUC' AND status='Final' AND value_num>=11.1"],
'sqlpro-17':["UPDATE lab_results SET value_num=ROUND(value_num/18.0,1) WHERE test_code='GLUC' AND unit='mg/dL'","UPDATE lab_results SET value_num=ROUND(value_num/18.0,1),unit='mmol/L' WHERE test_code='GLUC'"],
'sql-1':["SELECT * FROM Customers WHERE Name IN ('Noor','Alex','Kim')"],
'sql-6':['SELECT DISTINCT c.Name,t.Amount FROM Customers c JOIN Transactions t ON c.CustomerID=t.CustomerID'],
'pg-2':["SELECT d::date,COUNT(p.payment_id) FROM generate_series(date '2026-06-01',date '2026-06-30',interval '1 day') d LEFT JOIN payments p ON p.booked_at::date=d::date WHERE p.status='Reversed' GROUP BY 1 ORDER BY 1"],
'pg-7':['WITH d AS (SELECT admitted_at::date AS day,COUNT(*) n FROM admissions GROUP BY 1) SELECT day,n,SUM(n) OVER(ORDER BY day ROWS 6 PRECEDING) FROM d ORDER BY day'],
'duck-4':['SELECT reading_id,heart_rate FROM deliveries WHERE device_id=7','SELECT reading_id,heart_rate FROM deliveries WHERE device_id=7 AND delivery_no=1'],
'duck-7':['SELECT device_id,ROUND(AVG(avg_hr),2) FROM batch_stats GROUP BY 1'],
'duck-10':['SELECT device_id,COUNT(*) FROM readings WHERE spo2<90 GROUP BY 1'],
'mix-census':["SELECT w.ward_name,COUNT(*) FROM wards w JOIN admissions a USING(ward_id) WHERE admitted_at<='2026-06-15 12:00:00' AND (discharged_at>'2026-06-15 12:00:00' OR discharged_at IS NULL) GROUP BY 1"],
'mix-overlap':["SELECT a.patient_id,a.admission_id,b.admission_id FROM admissions a JOIN admissions b ON a.patient_id=b.patient_id AND b.admission_id>a.admission_id WHERE a.admitted_at<b.discharged_at AND b.admitted_at<a.discharged_at"]};
Object.assign(equivalent,examEquivalent);Object.assign(mistakes,examMistakes);const showCounts=process.argv.includes('--counts');
await Promise.all(['sqlite','postgres','duckdb'].map(async engine=>{
 const page=await browser.newPage();page.on('pageerror',e=>note(false,engine+' page error '+e));await page.goto(site.url);
 const res=await page.evaluate(async({engine,equivalent,mistakes})=>{
  const out=[],counts=[],add=(ok,m)=>out.push([!!ok,m]);
  const items=[...all.filter(l=>l.answer),...mixedPool,...Object.entries(exams).flatMap(([k,e])=>e.questions.map((q,i)=>({...q,id:'exam:'+k+':'+i})).filter(q=>q.answer))].filter(x=>(x.engine||'sqlite')===engine);
  const safe=async(x,sql)=>{try{return await Engines.grade(x,sql)}catch(e){return {ok:false,error:e.message}}};
  for(const x of items){
   if(x.checks){const SQL=await sqlPromise;try{const r=executeBuild(SQL,x,x.answer);add(r.passed,x.id+' reference: '+r.validations.filter(v=>!v.ok).map(v=>v.label))}catch(e){add(false,x.id+' '+e.message)}
    let noop=true;try{noop=executeBuild(SQL,x,'SELECT 1;').passed}catch{}add(!noop,x.id+' passes without work');
    for(const [list,want] of [[equivalent,true],[mistakes,false]])for(const s of list[x.id]||[])try{const r=executeBuild(SQL,x,s);add(r.passed===want,x.id+(want?' rejects an equivalent design: ':' accepts a faulty design: ')+r.validations.filter(v=>!v.ok).map(v=>v.label)+' '+s.slice(0,60))}catch(e){add(false,x.id+' alternative does not run: '+e.message)}continue}
   const g=await safe(x,x.answer);add(g.ok,x.id+' reference rejected: '+(g.error||g.diag?.what));if(!g.ok)continue;
   const opt={write:!!x.verify,verify:x.verify},sets=[];for(const seed of [1,2])sets.push((await Engines.run(engine,x.dataset||'bank',seed,x.answer,opt))[0]);
   add(sets.every(s=>s.values.length),x.id+' has an empty result: '+sets.map(s=>s.values.length));
   add(JSON.stringify(sets[0].values)!==JSON.stringify(sets[1].values),x.id+' same result on both datasets, so it can be hard-coded');
   add(x.verify||sets[0].values.length<=1500,x.id+' returns '+sets[0].values.length+' rows');
   /* A column that is 0 or NULL in every visible row tells the learner nothing. */
   if(!x.verify)for(const s of sets)s.columns.forEach((c,i)=>add(s.values.some(v=>v[i]!==null&&v[i]!==0),x.id+' column '+c+' is empty or 0 everywhere'));
   counts.push(x.id+' '+sets.map(s=>s.values.length).join('/'));
   if(x.ordered)add(!(await safe(x,x.answer.replace(/\s*ORDER BY(?![\s\S]*ORDER BY)[\s\S]*$/i,';'))).ok||/GROUP BY/i.test(x.answer),x.id+' accepts a missing ORDER BY');
   else if(!x.verify){const r=await safe(x,'SELECT * FROM ('+x.answer.replace(/;\s*$/,'')+') AS q ORDER BY 1 DESC');add(r.ok,x.id+' rejects another row order: '+(r.error||r.diag?.what))}
   if(x.verify)add(!(await safe(x,'SELECT 1;')).ok,x.id+' passes without a change');
   for(const s of equivalent[x.id]||[]){const r=await safe(x,s);add(r.ok,x.id+' rejects an equivalent answer: '+(r.error||r.diag?.what+' '+r.diag?.where)+' '+s.slice(0,60))}
   for(const s of mistakes[x.id]||[]){const r=await safe(x,s);add(!r.ok,x.id+' accepts a mistake: '+s.slice(0,80));add(!r.error,x.id+' mistake does not run: '+r.error)}
  }
  if(engine==='sqlite'){
   const ids=new Set(items.map(x=>x.id));for(const k of [...Object.keys(equivalent),...Object.keys(mistakes)])if(!/^(exam:)?(pg|duck)[-:]/.test(k))add(ids.has(k),'unknown test id '+k);
   for(const [k,e] of Object.entries(exams)){add(e.slots.flat().length===new Set(e.slots.flat()).size&&e.slots.flat().length===e.questions.length,k+' exam slots do not cover every question once');add(e.slots.every(s=>s.length>1),k+' slot without alternative');add(e.slots.some(s=>practical(e.questions[s[0]])),k+' exam without practical')}
   for(const c of courses)add(exams[c.id],c.id+' has no exam');
   const q=all.filter(l=>l.choices);for(const l of q){add(quizHints[l.id],l.id+' has no hint');add(l.choices.every((_,i)=>i===l.correct?!optionNotes[l.id]?.[i]:optionNotes[l.id]?.[i]),l.id+' option notes do not match')}
   for(const l of all.filter(l=>l.answer))add((l.hints||lessonHints[l.id]||[]).length>=2,l.id+' needs progressive hints');
   for(const s of Object.keys(Mastery.skills)){const own=all.filter(l=>l.answer&&!Mastery.guided(l)&&l.skill===s).length,fresh=mixedPool.filter(m=>m.skill===s).length;add(own>=1&&own+fresh>=2&&fresh+Object.values(exams).flatMap(e=>e.questions).filter(x=>x.skill===s).length>=1,'skill cannot be mastered: '+s+' '+own+'/'+fresh)}
   for(const l of all)add(!l.answer||Mastery.skillOf(l),l.id+' has no skill');
   const longest=(o,c)=>o.every((x,i)=>i===c||x.length<o[c].length),lq=q.filter(l=>longest(l.choices,l.correct)).length,eq=Object.values(exams).flatMap(e=>e.questions).filter(x=>x.options&&!x.multi),le=eq.filter(x=>longest(x.options,x.correct[0])).length;
   add(lq/q.length<=.4,'longest option right in '+lq+'/'+q.length+' quizzes');add(le/eq.length<=.4,'longest option right in '+le+'/'+eq.length+' exam questions');out.info='longest correct: quizzes '+lq+'/'+q.length+', exams '+le+'/'+eq.length+'; lessons '+all.length+', mixed '+mixedPool.length+', exam questions '+Object.values(exams).flatMap(e=>e.questions).length;
  }
  for(const x of items)if(/^exam/.test(x.id))add(equivalent[x.id],x.id+' has no alternative solution in the tests');
  return {out,counts,info:out.info,n:items.length};
 },{engine,equivalent,mistakes});
 res.out.forEach(r=>note(...r));if(showCounts)console.log(res.counts.join(' · '));console.log(engine,res.n,'exercises',res.info||'');
}));
await browser.close();site.close();console.log(bad?bad+' of '+total+' checks failed':'All '+total+' checks passed');process.exit(bad?1:0);
