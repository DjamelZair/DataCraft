// Curriculum and data audit: is everything an exam asks taught and practised first, and does the dictionary match the data?
// Run: node tests/audit.mjs [report.md]   (writes the question-by-question overview when a file name is given)
import fs from 'node:fs';import {serve,launch} from './server.mjs';
const site=await serve(),browser=await launch();let bad=0,total=0;
const note=(ok,msg)=>{total++;if(!ok){bad++;console.log('FAIL',msg)}};
const features={ // what an answer uses -> how to recognise it
 'WHERE':/\bWHERE\b/,'IN list':/\bIN\s*\((?!\s*SELECT)/,'not equal <>':/<>/,'IS NULL':/IS (NOT )?NULL/,'LIKE':/\bLIKE\b/,'ORDER BY':/\)?\s*\n?ORDER BY [^)]*;?$/m,'sort by two columns':/ORDER BY [\w.() ]+(DESC|ASC)?, ?[\w.]+/,
 'GROUP BY':/GROUP BY/,'GROUP BY two columns':/GROUP BY (?!ROLLUP)[\w.]+, ?[\w.]+/,'HAVING':/HAVING/,'COUNT':/COUNT\(/,'COUNT(column)':/COUNT\((?!\*|DISTINCT)/,'COUNT DISTINCT':/COUNT\(DISTINCT/,'SUM':/SUM\(/,'AVG':/AVG\(/,'MIN/MAX':/\b(MIN|MAX)\(/,'ROUND':/ROUND\(/,'percentage':/100\.0/,'ABS':/\bABS\(/,
 'JOIN':/\bJOIN\b/,'two JOINs':/\bJOIN\b[\s\S]*\bJOIN\b/,'LEFT JOIN':/LEFT JOIN/,'two LEFT JOINs':/LEFT JOIN[\s\S]*LEFT JOIN/,'self join':/FROM (\w+) \w+\s+JOIN \1\b/,'DISTINCT':/SELECT DISTINCT(?! ON)/,'CASE':/\bCASE\b/,'NOT EXISTS':/NOT EXISTS/,'CTE':/^WITH\b/m,'subquery with one value':/[<>=] ?\(SELECT/,'IN subquery':/\bIN\s*\(\s*SELECT/,'CAST':/CAST\(|::/,'COALESCE':/COALESCE/,
 'ROW_NUMBER':/ROW_NUMBER/,'keep row number 1':/(rn|down|up) = 1|QUALIFY/,'RANK':/\bRANK\(/,'LAG':/\bLAG\(/,'SUM OVER':/SUM\([^;]*?\) OVER/,'OVER ()':/OVER \(\)/,'date()':/\bdate\(/,'julianday':/julianday/,'strftime':/strftime/,
 'UPDATE':/\bUPDATE \w+\s+SET/,'DELETE':/DELETE FROM/,'CREATE TABLE':/CREATE TABLE/,'PRIMARY KEY':/PRIMARY KEY/,'combined key':/PRIMARY KEY \(/,'NOT NULL column':/NOT NULL/,'REFERENCES':/REFERENCES/,'two REFERENCES':/REFERENCES[\s\S]*REFERENCES/,'CHECK':/CHECK \(/,'CHECK with a list':/CHECK \(\w+ IN/,'UNIQUE':/\bUNIQUE\b/,'UNIQUE over two columns':/UNIQUE \(\w+, /,'TIMESTAMP column':/TIMESTAMP NOT NULL/,
 'FILTER':/FILTER \(/,'DISTINCT ON':/DISTINCT ON/,'INTERVAL':/INTERVAL '/,'date_trunc':/date_trunc/,'generate_series':/generate_series/,'JSON unpacking':/jsonb_array_elements/,'percentile':/percentile_cont/,'ON CONFLICT':/ON CONFLICT/,'LATERAL':/LATERAL \(/,
 'QUALIFY':/QUALIFY/,'ROLLUP':/ROLLUP/,'time_bucket':/time_bucket/,'ASOF':/ASOF/,'quantile':/quantile_cont/};
const page=await browser.newPage();page.on('pageerror',e=>note(false,'page error '+e));await page.goto(site.url);
const {lessons,questions,mixed,dup}=await page.evaluate(()=>({
 lessons:courses.flatMap((c,ci)=>c.lessons.map(l=>({id:l.id,course:c.id,ci,title:l.title,answer:l.answer||'',text:[l.theory,l.example,l.exampleNote,l.starter].join('\n'),task:l.task,hints:(l.hints||lessonHints[l.id]||[]).join(' '),exampleOn:l.exampleOn,example:l.example,engine:l.engine||'sqlite',dataset:l.dataset||'bank',seed:l.seed||'',guided:Mastery.guided(l),quiz:!!l.choices}))),
 questions:courses.flatMap((c,ci)=>exams[c.id].questions.map((q,i)=>({id:'exam:'+c.id+':'+i,ci,course:c.name,question:q.question,answer:q.answer||'',prep:examPrep[c.id][i],dataset:q.dataset||'bank',engine:q.engine||'sqlite'}))),
 mixed:mixedPool.map(m=>({id:m.id,question:m.task,answer:m.answer,dataset:m.dataset,engine:m.engine||'sqlite'})),dup:all.map(l=>l.id).filter((x,i,a)=>a.indexOf(x)!==i)}));
note(!dup.length,'repeated lesson ids '+dup);
const uses=sql=>Object.keys(features).filter(f=>features[f].test(sql)),at=id=>lessons.findIndex(l=>l.id===id);
/* 1. Every feature in an exam answer is explained and practised before the exam, and the linked lessons come first. */
const gaps=(items,before,label)=>{for(const q of items){const prior=before(q);for(const f of uses(q.answer)){note(prior.some(l=>features[f].test(l.text)),label+q.id+' uses '+f+', which no earlier lesson explains');note(prior.some(l=>features[f].test(l.answer)),label+q.id+' uses '+f+', which no earlier lesson practises')}}};
gaps(questions,q=>lessons.filter(l=>l.ci<=q.ci),'');gaps(mixed,()=>lessons,'mixed ');
for(const q of questions){note(q.prep?.length,q.id+' has no linked lessons');for(const id of q.prep||[])note(at(id)>=0&&lessons[at(id)].ci<=q.ci,q.id+' links to '+id+', which is not taught before it')}
for(const l of lessons.filter(l=>l.answer)){const prior=lessons.slice(0,at(l.id));for(const f of uses(l.answer))note([...prior,l].some(x=>features[f].test(x.text+'\n'+x.task+(x===l?x.hints:''))),'lesson '+l.id+' needs '+f+' before it is explained')}
/* A practical exam answer should need an independent version first, not only blanks. */
for(const q of questions.filter(q=>q.answer))note(q.prep.some(id=>!lessons[at(id)].guided&&lessons[at(id)].answer),q.id+' is only prepared by fill-in lessons');
/* 2. Every text value in an answer is written in the question or documented. */
const plainDate=/^[\d%:\- ]*$|^%|^\d{4}-/;
for(const q of [...questions,...mixed,...lessons.filter(l=>l.answer).map(l=>({...l,question:l.task+' '+l.text}))])for(const [,v] of q.answer.matchAll(/'([^']+)'/g))if(!plainDate.test(v)&&!/^(I%|name|value|components|patient|code|month|1 day|1 month|6 days)$/.test(v))note(q.question.toLowerCase().includes(v.toLowerCase().replace(/ days$/,'')),q.id+' needs the value '+v+', which the question does not mention');
/* 3. The dictionary matches the real tables, and every example runs. */
await Promise.all(['sqlite','postgres','duckdb'].map(async engine=>{
 const p=engine==='sqlite'?page:await browser.newPage();if(p!==page)await p.goto(site.url);
 const out=await p.evaluate(async engine=>{
  const out=[],add=(ok,m)=>out.push([!!ok,m]),run=(d,s,q,o)=>Engines.run(engine,d,s,q,o).then(r=>r[0].values);
  const sets=Object.keys(Datasets).filter(d=>!Datasets[d].engines||Datasets[d].engines.includes(engine)).map(d=>[d,'']);if(engine==='sqlite')for(const l of all.filter(l=>l.seed))sets.push(['bank',l.seed]);
  for(const [d,setup] of sets){const ts=Dictionary.tables(d,engine,setup);
   if(engine!=='postgres'){const names=(await run(d,1,engine==='sqlite'?"SELECT name FROM sqlite_schema WHERE type='table' ORDER BY 1":"SELECT table_name FROM information_schema.tables WHERE table_schema='"+d+"_1' ORDER BY 1",{setup})).map(r=>r[0]);add(JSON.stringify(names)===JSON.stringify(Object.keys(ts).sort()),d+' tables differ from the dictionary: '+names)}
   for(const [t,x] of Object.entries(ts)){
    const info=engine==='sqlite'?await run(d,1,"SELECT name,type,pk FROM pragma_table_info('"+t+"')",{setup}):(await run(d,1,"SELECT column_name,data_type,0 FROM information_schema.columns WHERE lower(table_name)='"+t.toLowerCase()+"' AND table_schema='"+d+"_1' ORDER BY ordinal_position"));
    add(info.length===x.columns.length&&info.every((r,i)=>r[0].toLowerCase()===x.columns[i].name.toLowerCase()&&(engine==='postgres'||r[1]===x.columns[i].type||d!=='telemetry'&&engine==='duckdb')&&(engine!=='sqlite'||!!r[2]===x.columns[i].pk)),engine+' '+t+' columns differ: '+JSON.stringify(info));
    if(engine==='sqlite'){const fk=await run(d,1,"SELECT \"from\",\"table\",\"to\" FROM pragma_foreign_key_list('"+t+"') ORDER BY 1",{setup});add(JSON.stringify(fk)===JSON.stringify(x.columns.filter(c=>c.fk.length).map(c=>[c.name,...c.fk]).sort((a,b)=>a[0]<b[0]?-1:1)),t+' links differ: '+JSON.stringify(fk))}
    for(const c of x.columns)for(const seed of setup?[1]:[1,2]){
     if(c.type==='JSONB')continue;const n=await run(d,seed,'SELECT COUNT(*),COUNT('+c.name+') FROM '+t,{setup});
     if(c.values){const real=(await run(d,seed,'SELECT DISTINCT '+c.name+' FROM '+t+' WHERE '+c.name+' IS NOT NULL',{setup})).map(r=>String(r[0]));add(real.every(v=>c.values.some(y=>y.code===v)),t+'.'+c.name+' has undocumented values '+real);if(!setup&&d!=='bank')add(c.values.every(y=>real.includes(y.code)),t+'.'+c.name+' documents a value that is not there (data '+seed+')')}
     if(!setup&&d!=='bank')add((n[0][0]>n[0][1])===/NULL/.test(c.meaning),t+'.'+c.name+' NULL note is wrong: '+(n[0][0]-n[0][1])+' missing in data '+seed);
    }
   }}
  for(const l of all.filter(l=>l.example&&l.exampleOn&&(l.engine||'sqlite')===engine))try{const change=/^(UPDATE|DELETE)/.test(l.example),r=await Engines.run(engine,l.exampleOn,1,l.example,{write:change,verify:change?'SELECT changes()':undefined});add(r[0].values.length&&(!change||r[0].values[0][0]>0),l.id+' example returns nothing')}catch(e){add(false,l.id+' example: '+e.message)}
  return out},engine);
 out.forEach(r=>note(...r));
}));
/* 4. The zero-row message points to the right column, and notes never depend on the answer. */
const hints=await page.evaluate(()=>[Dictionary.zeroRowHints("SELECT 1 FROM wards WHERE ward_name = 'Neurology'",'hospital').join(),Dictionary.zeroRowHints("SELECT 1 FROM wards w WHERE w.specialty='neurology'",'hospital').join(),Dictionary.zeroRowHints("SELECT 1 FROM clients WHERE country IN ('NL','XX')",'banking').join(),Dictionary.zeroRowHints("SELECT 1 FROM wards WHERE specialty='Neurology' AND beds>99",'hospital').length,Dictionary.notes('Emergency admission to the ward with the specialty Neurology','hospital').join(' ')]);
note(/wards\.specialty/.test(hints[0]),'zero rows: other column '+hints[0]);note(/stored as “Neurology”/.test(hints[1]),'zero rows: capitals '+hints[1]);note(/XX/.test(hints[2])&&!/“NL” does not/.test(hints[2]),'zero rows: list '+hints[2]);note(hints[3]===0,'zero rows: no false tip');note(/wards\.specialty/.test(hints[4])&&/admission_type/.test(hints[4]),'notes '+hints[4]);
if(process.argv[2]){
 let md='# What each exam question needs, and where it is taught\n\nGenerated by `node tests/audit.mjs CURRICULUM.md`. The same script fails when an exam uses something that earlier lessons do not explain and practise.\n',last='';
 for(const q of questions){if(q.course!==last){last=q.course;md+='\n## '+last+'\n\n| Question | Needs | Prepared by |\n|---|---|---|\n'}md+='| '+q.question.replace(/\|/g,'/').slice(0,110)+(q.question.length>110?'…':'')+' | '+(uses(q.answer).join(', ')||'Concept')+' | '+q.prep.map(id=>lessons[at(id)]?.title||id).join('; ')+' |\n'}
 fs.writeFileSync(process.argv[2],md);
}
await browser.close();site.close();console.log(lessons.length+' lessons, '+questions.length+' exam questions');console.log(bad?bad+' of '+total+' audit checks failed':'All '+total+' audit checks passed');process.exit(bad?1:0);
