/* Data explorer: meaning, values, rows and links of every table in an exercise.
   Used inline next to a task and in a pop-up opened from the editor. */
function explorer(host,{dataset,engine='sqlite',setup=''}){
 const tables=Dictionary.tables(dataset,engine,setup),names=Object.keys(tables);let table=names.find(t=>tables[t]===Dictionary.labs[t])||names[0],tab='columns',page=0;
 const q=sql=>Engines.run(engine,dataset,1,sql,{setup}).then(r=>r[0]);
 const el=document.createElement('div');el.className='explorer';host.append(el);
 const badge=c=>(c.pk?'<span class="key" title="Primary key: identifies the row">PK</span>':'')+(c.fk.length?'<span class="key fk" title="Foreign key: refers to '+esc(c.fk.join('.'))+'">FK</span>':'');
 const wait=box=>{box.innerHTML='<p class="notice">'+esc(engineLoading(engine))+'</p>'};
 function links(){
  const out=[];for(const [t,d] of Object.entries(tables))for(const c of d.columns)if(c.fk.length&&tables[c.fk[0]]&&(t===table||c.fk[0]===table))out.push('<li><strong>'+esc(t+'.'+c.name)+'</strong> refers to <strong>'+esc(c.fk.join('.'))+'</strong><span class="muted">Each row in '+esc(t)+' belongs to one row in '+esc(c.fk[0])+'. One row in '+esc(c.fk[0])+' can have many in '+esc(t)+'.</span></li>');
  return out.length?'<ul class="links">'+out.join('')+'</ul>':'<p class="notice">No link to another table is declared.</p>';
 }
 async function values(box,c){
  wait(box);
  try{
   if(c.type==='JSONB'){const r=await q('SELECT '+c.name+' FROM '+table+' LIMIT 4');box.innerHTML='<p class="notice">Four examples:</p>'+r.values.map(v=>'<pre>'+esc(v[0])+'</pre>').join('');return}
   const [s]=(await q('SELECT COUNT(*), COUNT('+c.name+'), COUNT(DISTINCT '+c.name+'), MIN('+c.name+'), MAX('+c.name+') FROM '+table)).values,r=await q('SELECT '+c.name+', COUNT(*) AS n FROM '+table+' GROUP BY '+c.name+' ORDER BY 2 DESC, 1 LIMIT 12');
   const label=v=>c.values?.find(x=>x.code===String(v))?.label;
   box.innerHTML='<p class="notice">'+(s[2]===1?'1 different value':s[2]+' different values')+' in '+s[0]+' rows · '+(s[0]-s[1])+' missing (NULL)'+(s[2]>12?' · from '+esc(s[3])+' to '+esc(s[4]):'')+'</p><ul class="values">'+r.values.map(v=>'<li><code>'+cellHTML(v[0])+'</code>'+(label(v[0])?' '+esc(label(v[0])):'')+' <span class="muted">× '+v[1]+'</span></li>').join('')+'</ul>'+(s[2]+(s[0]>s[1]?1:0)>12?'<p class="notice">The 12 most common are shown.</p>':'');
  }catch(e){box.innerHTML='<p class="notice">Could not read this column: '+esc(e.message)+'</p>'}
 }
 async function rows(box){
  wait(box);const size=8,at=page,t=table;
  try{const r=await q('SELECT * FROM '+t+' ORDER BY 1 LIMIT '+(size+1)+' OFFSET '+at*size);if(t!==table||tab!=='rows'||at!==page)return;
   const more=r.values.length>size;box.innerHTML='<div class="data-wrap" tabindex="0" role="region" aria-label="Rows of '+esc(t)+'"><table><thead><tr>'+r.columns.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+r.values.slice(0,size).map(v=>'<tr>'+v.map(x=>'<td>'+cellHTML(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><div class="pager"><button class="subtle" data-page="-1" '+(at?'':'disabled')+'>‹ Previous</button><span class="muted">Rows '+(at*size+1)+'–'+(at*size+Math.min(size,r.values.length))+'</span><button class="subtle" data-page="1" '+(more?'':'disabled')+'>Next ›</button></div>';
   box.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page+=+b.dataset.page;rows(box)});
  }catch(e){box.innerHTML='<p class="notice">Could not read this table: '+esc(e.message)+'</p>'}
 }
 function draw(focus){
  el.innerHTML='<div class="ex-tables" role="group" aria-label="Tables">'+names.map(t=>'<button data-table="'+esc(t)+'" aria-pressed="'+(t===table)+'">'+esc(t)+'</button>').join('')+'</div><p class="ex-about">'+esc(tables[table].about)+'</p><div class="tabs ex-tabs">'+[['columns','Columns'],['rows','Rows'],['links','Links']].map(([k,n])=>'<button class="tab '+(k===tab?'active':'')+'" data-tab="'+k+'" aria-pressed="'+(k===tab)+'">'+n+'</button>').join('')+'</div><div class="ex-body"></div>';
  const box=el.querySelector('.ex-body');
  if(tab==='columns'){
   box.innerHTML=tables[table].columns.map((c,i)=>'<details class="ex-col" data-col="'+i+'"><summary><span><code>'+esc(c.name)+'</code> <span class="type">'+esc(c.type)+'</span>'+badge(c)+'</span><span class="meaning">'+esc(c.meaning)+'</span></summary><div class="ex-values"></div></details>').join('')+'<p class="notice">Select a column to see its values.</p>';
   box.querySelectorAll('details').forEach(d=>d.ontoggle=()=>{const v=d.querySelector('.ex-values');if(d.open&&!v.innerHTML)values(v,tables[table].columns[d.dataset.col])});
  }else if(tab==='rows')rows(box);else box.innerHTML=links();
  el.querySelectorAll('[data-table]').forEach(b=>b.onclick=()=>{table=b.dataset.table;page=0;draw('[data-table="'+table+'"]')});
  el.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;draw('[data-tab="'+tab+'"]')});
  if(focus)el.querySelector(focus).focus({preventScroll:true});
 }
 draw();
}
function exploreDialog(src){
 const d=document.createElement('dialog');d.className='sheet';d.setAttribute('aria-label','Explore the data');
 d.innerHTML='<div class="sheet-head"><strong>'+esc(Datasets[src.dataset].name)+'</strong><button class="btn secondary" autofocus>Close</button></div><div class="sheet-body"></div>';
 document.body.append(d);explorer(d.querySelector('.sheet-body'),src);d.querySelector('button').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d)d.close()};const gone=()=>d.close();window.addEventListener('hashchange',gone);d.onclose=()=>{window.removeEventListener('hashchange',gone);d.remove()};d.showModal();
}
/* Collapsed on small screens, where the editor must stay close to the task. */
function explorerBox(host,src,{open=!matchMedia('(max-width:850px)').matches}={}){
 const d=document.createElement('details');d.className='schema-box';d.open=open;d.innerHTML='<summary>Explore the data: '+esc(Datasets[src.dataset].name)+'</summary><div></div>';host.append(d);explorer(d.lastChild,src);
}
const dataNotes=(text,{dataset,engine,setup})=>{const n=Dictionary.notes(text,dataset,engine,setup);return n.length?'<div class="data-notes"><strong>In this data</strong><ul>'+n.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':''};

/* Three different outcomes: rows, no rows, or SQL that could not run. */
function outputHTML(sets,sql,src){
 if(!sets.length)return '<div class="ran"><strong>✓ Your SQL ran without errors.</strong><p>It contains no SELECT, so there is no table to show.</p></div>';
 return sets.map(s=>{
  if(s.values.length)return resultHTML([s]);
  const tips=Dictionary.zeroRowHints(sql,src.dataset,src.engine,src.setup);
  return '<div class="ran zero"><strong>✓ Your query ran without errors and returned 0 rows.</strong><p>This is not a syntax error: no row meets all your conditions.</p>'+(tips.length?'<ul>'+tips.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'<p>Remove conditions one at a time, or compare your values with the data.</p>')+'</div>'+'<p class="notice">Columns: '+s.columns.map(esc).join(', ')+'</p>';
 }).join('');
}
const errorHTML=message=>{const x=Grader.explainError(message);return '<div class="ran error"><strong>✗ Your SQL did not run.</strong><p>'+esc(x.what)+'</p><p class="notice">'+esc(x.where)+'</p></div>'};
