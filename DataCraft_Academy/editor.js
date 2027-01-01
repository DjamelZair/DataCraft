/* SQL editor: CodeMirror 6 with suggestions from the exercise's own tables.
   Suggestions are names and keywords only, never conditions or parts of an answer.
   If codemirror.js is missing, the plain text box keeps working. */
const SqlEditor=(()=>{
const keywords='SELECT,DISTINCT,FROM,WHERE,AND,OR,NOT,IN,IS NULL,IS NOT NULL,BETWEEN,LIKE,EXISTS,GROUP BY,HAVING,ORDER BY,ASC,DESC,LIMIT,OFFSET,JOIN,LEFT JOIN,INNER JOIN,CROSS JOIN,ON,USING,AS,WITH,UNION,UNION ALL,EXCEPT,INTERSECT,CASE,WHEN,THEN,ELSE,END,OVER,PARTITION BY,ROWS BETWEEN,PRECEDING,FOLLOWING,CURRENT ROW,INSERT INTO,VALUES,UPDATE,SET,DELETE FROM,CREATE TABLE,ALTER TABLE,ADD COLUMN,RENAME COLUMN,DROP COLUMN,CREATE INDEX,PRIMARY KEY,FOREIGN KEY,REFERENCES,NOT NULL,UNIQUE,CHECK,DEFAULT,INTEGER,TEXT,DECIMAL,DATE,TIMESTAMP,BEGIN,COMMIT,ROLLBACK'.split(',');
const more={sqlite:[],postgres:'FILTER,DISTINCT ON,LATERAL,INTERVAL,ON CONFLICT,DO UPDATE SET,EXCLUDED,RANGE BETWEEN,WITHIN GROUP,RETURNING'.split(','),duckdb:'FILTER,QUALIFY,ASOF JOIN,GROUP BY ALL,ROLLUP,INTERVAL'.split(',')};
const functions='COUNT,SUM,AVG,MIN,MAX,ROUND,ABS,COALESCE,NULLIF,CAST,LOWER,UPPER,LENGTH,ROW_NUMBER,RANK,DENSE_RANK,LAG,LEAD,FIRST_VALUE,LAST_VALUE'.split(',');
const moreFunctions={sqlite:'date,julianday,strftime,substr'.split(','),postgres:'date_trunc,extract,generate_series,percentile_cont,jsonb_array_elements,to_char'.split(','),duckdb:'date_trunc,time_bucket,quantile_cont,median,arg_max'.split(',')};
const clause=/^\s*(SELECT|FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|JOIN|LEFT JOIN|INNER JOIN|CROSS JOIN|UNION|EXCEPT|INTERSECT|QUALIFY|SET|VALUES|\))$/i;
const tablesIn=(text,known)=>{
 const s=text.replace(/'(?:[^']|'')*'/g,"''").replace(/--[^\n]*/g,' '),out=[],find=n=>Object.keys(known).find(t=>t.toLowerCase()===n.toLowerCase());
 const word=/^(on|using|where|join|left|inner|cross|group|order|having|set|limit|union|except|intersect|as|asof|qualify|values|lateral)$/i;
 for(const m of s.matchAll(/(?:\b(?:from|join|update|into|references)\b|,)\s*(\w+)(?:\s+(?:as\s+)?(\w+))?/gi)){const t=find(m[1]);if(t)out.push({table:t,alias:m[2]&&!word.test(m[2])?m[2]:t})}
 return out;
};
function suggestions(known,engine){
 const columns=ts=>{const seen=new Map();for(const t of ts)for(const c of known[t].columns){const h=seen.get(c.name);h?h.detail+=', '+t:seen.set(c.name,{label:c.name,type:'property',detail:t,info:c.type+' · '+c.meaning,boost:3})}return [...seen.values()]};
 const words=[...keywords,...more[engine]].map(k=>({label:k,type:'keyword'})),calls=[...functions,...moreFunctions[engine]].map(f=>({label:f,type:'function',boost:-1}));
 const tables=Object.entries(known).map(([t,d])=>({label:t,type:'type',detail:'table',info:d.about,boost:1}));
 return cx=>{
  const node=CM.syntaxTree(cx.state).resolveInner(cx.pos,-1).name;if(/String|Comment/.test(node))return null;
  const text=cx.state.doc.toString(),word=cx.matchBefore(/\w*/),before=text.slice(0,word.from),validFor=/^\w*$/;
  const dot=before.match(/(\w+)\.$/);
  if(dot){const hit=tablesIn(text,known).find(x=>x.alias.toLowerCase()===dot[1].toLowerCase())||Object.keys(known).filter(t=>t.toLowerCase()===dot[1].toLowerCase()).map(table=>({table}))[0];return hit?{from:word.from,options:columns([hit.table]),validFor}:null}
  if(word.from===word.to&&!cx.explicit||/^\d/.test(word.text))return null;
  const named=[...text.matchAll(/(\w+)\s+AS\s*\(/gi)].map(m=>m[1]).filter(n=>!known[n]).map(n=>({label:n,type:'type',detail:'your step',boost:1}));
  if(/\b(from|join|update|into|references)\s+$/i.test(before))return {from:word.from,options:[...tables,...named],validFor};
  const used=[...new Set(tablesIn(text,known).map(x=>x.table))];
  return {from:word.from,options:[...columns(used.length?used:Object.keys(known)),...tables,...named,...words,...calls],validFor};
 };
}
/* Indent by open brackets, and one step further after a comma or a clause that stands alone. */
function indentation(cx,pos){
 const line=cx.state.doc.lineAt(pos),before=cx.state.doc.sliceString(0,pos).replace(/'(?:[^']|'')*'/g,"''").replace(/--[^\n]*/g,''),rest=line.text.slice(pos-line.from).trim();
 let depth=0;for(const ch of before)depth=Math.max(0,depth+(ch==='('?1:ch===')'?-1:0));
 const base=2*depth,prev=before.trimEnd(),last=prev.slice(prev.lastIndexOf('\n')+1);
 if(/^\)/.test(rest))return Math.max(0,base-2);
 if(clause.test(rest)||/^(SELECT|FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|(LEFT |INNER |CROSS )?JOIN)\b/i.test(rest))return base;
 return base+(!prev.endsWith('(')&&(/,$/.test(prev)&&!/^\s*\w[\w ]*\([^()]*$/.test(last)&&depth===0||/^\s*(SELECT|WHERE|SET)$/i.test(last))?2:0);
}
const icon={undo:'↶',redo:'↷',data:'▤',grow:'⤢'};
const touch=[['⇥','Indent'],['←','Move left'],['→','Move right'],['( )','Brackets','()'],["' '",'Quotes',"''"],[',','Comma',','],['*','Asterisk','*'],['=','Equals','='],['<','Less than','<'],['>','Greater than','>'],['.','Dot','.'],['_','Underscore','_'],['%','Percent','%'],['-','Minus','-'],[';','Semicolon',';']];
let live=null;
/* o: {engine,dataset,setup,label,hint,task,run,check} */
function mount(area,o){
 if(live){live.destroy();live=null}
 const id=area.id,listeners=[],changed=()=>listeners.forEach(f=>f());
 const box=document.createElement('div');box.className='sqled';area.replaceWith(box);
 const tools=document.createElement('div');tools.className='sqled-tools';tools.setAttribute('role','toolbar');tools.setAttribute('aria-label','Editor tools');
 tools.innerHTML='<button data-do="undo" aria-label="Undo" title="Undo">'+icon.undo+'</button><button data-do="redo" aria-label="Redo" title="Redo">'+icon.redo+'</button><span class="spacer"></span><button data-do="data" title="Explore the data">'+icon.data+' Data</button><button data-do="grow">'+icon.grow+' Expand</button>';
 const keep=b=>{b.type='button';b.onpointerdown=e=>e.preventDefault();b.onmousedown=e=>e.preventDefault()};/* keeps the cursor and the phone keyboard */
 const known=Dictionary.tables(o.dataset,o.engine,o.setup);let api,view=null,dialog=null;
 /* Leave full screen first, so the page has its final height when the results scroll into view. */
 const act=f=>{if(dialog){dialog.addEventListener('close',()=>f(),{once:true});dialog.close()}else f()};
 if(!globalThis.CM){
  box.append(tools,area);area.className='plain';if(o.hint)area.placeholder=o.hint;tools.querySelectorAll('[data-do=undo],[data-do=redo]').forEach(b=>b.remove());editorKeys(area,()=>act(o.run),o.check&&(()=>act(o.check)));area.addEventListener('input',changed);
  api={get value(){return area.value},set value(v){area.value=v},focus:()=>area.focus(),blur:()=>area.blur()};
 }else{
  const C=CM,t=C.tags,host=document.createElement('div');host.className='sqled-host';const keys=document.createElement('div');keys.className='sqled-keys';keys.setAttribute('role','toolbar');keys.setAttribute('aria-label','SQL characters');
  keys.innerHTML=touch.map(([s,n],i)=>'<button data-key="'+i+'" aria-label="'+n+'">'+esc(s)+'</button>').join('');box.append(tools,host,keys);
  const accept=v=>{if(C.completionStatus(v.state)!=='active')return false;if(!C.selectedCompletion(v.state))C.moveCompletionSelection(true)(v);return C.acceptCompletion(v)};
  const style=C.HighlightStyle.define([{tag:t.keyword,color:'#d8f46c'},{tag:[t.string,t.special(t.string)],color:'#ffc98f'},{tag:[t.number,t.bool,t.null],color:'#9fdcf5'},{tag:t.comment,color:'#9db8b3',fontStyle:'italic'},{tag:[t.typeName,t.standard(t.name)],color:'#8fe3c8'},{tag:t.operator,color:'#e6c9f2'}]);
  let quiet=false;
  view=new C.EditorView({parent:host,state:C.EditorState.create({doc:area.value,extensions:[
   C.Prec.highest(C.keymap.of([{key:'Mod-Enter',run:()=>{act(o.run);return true}},...(o.check?[{key:'Mod-Shift-Enter',run:()=>{act(o.check);return true}}]:[]),{key:'Tab',run:v=>accept(v)||C.indentMore(v),shift:C.indentLess}])),
   C.lineNumbers(),C.highlightActiveLineGutter(),C.highlightActiveLine(),C.history(),C.drawSelection(),C.bracketMatching(),C.closeBrackets(),C.indentUnit.of('  '),C.indentService.of(indentation),C.indentOnInput(),C.EditorState.languageData.of(()=>[{indentOnInput:clause}]),
   C.sql({dialect:o.engine==='sqlite'?C.SQLite:C.PostgreSQL}).language,C.syntaxHighlighting(style),C.autocompletion({override:[suggestions(known,o.engine)],selectOnOpen:false,icons:false,maxRenderedOptions:40}),
   C.keymap.of([...C.closeBracketsKeymap,...C.completionKeymap,...C.historyKeymap,...C.defaultKeymap]),C.EditorView.lineWrapping,...(o.hint?[C.placeholder(o.hint)]:[]),
   C.EditorView.contentAttributes.of({id,'aria-label':o.label,autocapitalize:'off',autocorrect:'off',spellcheck:'false'}),
   C.EditorView.updateListener.of(u=>{if(u.docChanged){if(!quiet)changed()}tools.querySelector('[data-do=undo]').disabled=!C.undoDepth(u.state);tools.querySelector('[data-do=redo]').disabled=!C.redoDepth(u.state)})]})});
  tools.querySelectorAll('[data-do=undo],[data-do=redo]').forEach(b=>b.disabled=true);
  const insert=s=>{const pair=s.length===2;view.dispatch(view.state.changeByRange(r=>{const mid=pair?view.state.sliceDoc(r.from,r.to):'';return {changes:{from:r.from,to:r.to,insert:pair?s[0]+mid+s[1]:s},range:C.EditorSelection.cursor(r.from+1+mid.length)}}),{userEvent:'input',scrollIntoView:true})};
  keys.querySelectorAll('button').forEach(b=>{keep(b);b.onclick=()=>{const [s,,text]=touch[b.dataset.key];if(text)insert(text);else if(s==='⇥')C.indentMore(view);else (s==='←'?C.cursorCharLeft:C.cursorCharRight)(view);view.focus()}});
  tools.querySelectorAll('[data-do=undo],[data-do=redo]').forEach(b=>{keep(b);b.onclick=()=>{(b.dataset.do==='undo'?C.undo:C.redo)(view);view.focus()}});
  api={get value(){return view.state.doc.toString()},set value(v){quiet=true;view.dispatch({changes:{from:0,to:view.state.doc.length,insert:v}});quiet=false},focus:()=>view.focus(),blur:()=>view.contentDOM.blur()};
 }
 tools.querySelector('[data-do=data]').type='button';tools.querySelector('[data-do=data]').onclick=()=>exploreDialog(o);
 const grow=tools.querySelector('[data-do=grow]');grow.type='button';
 function expand(){
  if(dialog){dialog.close();return}
  const mark=document.createComment('editor');box.before(mark);dialog=document.createElement('dialog');dialog.className='editor-full';dialog.setAttribute('aria-label',o.label);
  dialog.innerHTML=(o.task?'<details class="full-task"><summary>Your task</summary><p>'+esc(o.task)+'</p></details>':'')+'<div class="full-actions"><button class="btn secondary" data-close>Done</button><button class="btn primary" data-run>Run</button></div>';
  dialog.querySelector('.full-actions').before(box);document.body.append(dialog);grow.textContent='⤡ Shrink';
  const vv=globalThis.visualViewport,fit=()=>{dialog.style.height=vv.height+'px';dialog.style.top=vv.offsetTop+'px'};if(vv){fit();vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit)}
  const gone=()=>dialog?.close();window.addEventListener('hashchange',gone);const d=dialog;
  d.onclose=()=>{if(vv){vv.removeEventListener('resize',fit);vv.removeEventListener('scroll',fit)}window.removeEventListener('hashchange',gone);if(mark.isConnected)mark.replaceWith(box);else box.remove();d.remove();dialog=null;grow.innerHTML=icon.grow+' Expand';view?.requestMeasure();if(box.isConnected)grow.focus({preventScroll:true})};
  d.querySelector('[data-close]').onclick=()=>d.close();d.querySelector('[data-run]').onclick=()=>act(o.run);
  d.showModal();view?.requestMeasure();api.focus();
 }
 grow.onclick=expand;
 live={destroy(){dialog?.close();view?.destroy()}};
 Object.defineProperties(api,{onInput:{value:f=>listeners.push(f)},element:{value:box}});return api;
}
return {mount,valueOf:el=>globalThis.CM&&CM.EditorView.findFromDOM(el)?CM.EditorView.findFromDOM(el).state.doc.toString():el.value};
})();
/* On touch screens the keyboard hides the results, so put it away after running. */
const putAwayKeyboard=ed=>{if(matchMedia('(pointer:coarse)').matches)ed.blur()};
