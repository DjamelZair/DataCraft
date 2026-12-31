/* Result grading. Pure functions: no DOM and no database, so they can be tested with Node.
   A result set is {columns:[name], values:[[cell]]}. Rows are compared as a multiset:
   duplicates count, NULL only equals NULL, and order matters only when a task asks for it. */
(function(root){
const plain=v=>{
 if(v===undefined||v===null)return null;
 if(typeof v==='bigint'){const n=Number(v);return Number.isSafeInteger(n)?n:String(v)}
 if(v instanceof Date)return v.toISOString().replace('T',' ').replace(/\.000Z$|Z$/,'');
 if(typeof v==='string'&&/^\d{4}-\d\d-\d\d[ T]00:00:00(\.0+)?$/.test(v))return v.slice(0,10);
 return Object.is(v,-0)?0:v;
};
const key=v=>v===null?'null':typeof v==='number'?'n'+Number(v.toPrecision(11)):typeof v+':'+v;
const rowKey=r=>JSON.stringify(r.map(key));
const same=(a,b)=>a===b||(typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b)));
const sameRow=(a,b)=>a.length===b.length&&a.every((v,i)=>same(v,b[i]));
const clean=set=>({columns:set.columns.map(String),values:set.values.map(r=>r.map(plain))});
/* Pair equal rows one to one; whatever is left is missing or extra. */
function pair(actual,expected){
 const pool=new Map();
 expected.forEach(r=>{const k=rowKey(r);(pool.get(k)||pool.set(k,[]).get(k)).push(r)});
 let extra=[];
 for(const r of actual){const hit=pool.get(rowKey(r));if(hit&&hit.length)hit.pop();else extra.push(r)}
 let missing=[...pool.values()].flat();
 if(extra.length&&missing.length&&extra.length<=300&&missing.length<=300)
  extra=extra.filter(r=>{const i=missing.findIndex(m=>sameRow(r,m));if(i<0)return true;missing.splice(i,1);return false});
 return {missing,extra};
}
const matches=(a,e,ordered)=>a.length===e.length&&(ordered?a.every((r,i)=>sameRow(r,e[i])):(({missing,extra})=>!missing.length&&!extra.length)(pair(a,e)));
function* orders(n,head=[]){if(head.length===n){yield head;return}for(let i=0;i<n;i++)if(!head.includes(i))yield* orders(n,[...head,i])}
/* Accept the same columns in another order, but never when the names say the values are swapped. */
function reordered(a,e,ordered){
 const n=e.columns.length;if(n<2||n>5)return false;
 const names=a.columns.map(c=>c.toLowerCase()),want=e.columns.map(c=>c.toLowerCase());
 for(const p of orders(n)){
  if(p.every((x,i)=>x===i))continue;
  if(want.some((w,i)=>names.includes(w)&&names[p[i]]!==w))continue;
  if(matches(a.values.map(r=>p.map(i=>r[i])),e.values,ordered))return true;
 }
 return false;
}
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const show=r=>'('+r.map(v=>v===null?'NULL':String(v)).join(', ')+')';
function diagnose(a,e,ordered){
 const ac=a.columns.length,ec=e.columns.length;
 if(ac!==ec)return {code:'columns',what:'Your result has '+plural(ac,'column')+', but the task asks for '+ec+'.',
  where:ac>ec?'You returned: '+a.columns.join(', ')+'. Compare that list with the values named in the task.':'You returned only: '+a.columns.join(', ')+'. Reread the task and list each value it asks for.'};
 const {missing,extra}=pair(a.values,e.values);
 if(!missing.length&&!extra.length&&ordered){
  const i=a.values.findIndex((r,j)=>!sameRow(r,e.values[j]));
  return {code:'order',what:'You have the right rows, but not in the order the task asks for.',where:'The order first goes wrong at row '+(i+1)+'. Check the sort direction and what should happen when values tie.'};
 }
 const known=new Set(e.values.map(rowKey)),got=new Set(a.values.map(rowKey));
 if(!missing.length&&extra.every(r=>known.has(rowKey(r))))return {code:'duplicates',what:'Some rows appear more often than they should: you have '+plural(extra.length,'extra copy').replace('copys','copies')+'.',where:'For example, '+show(extra[0])+' is repeated. Check whether a join matches more than one row on the other side.'};
 if(!extra.length&&missing.every(r=>got.has(rowKey(r))))return {code:'collapsed',what:'Repeated rows are missing: some rows should appear more than once.',where:'For example, '+show(missing[0])+' should appear more often. Check for a DISTINCT, UNION or GROUP BY that merges separate records.'};
 if(a.values.length===e.values.length){
  for(let c=0;c<ec;c++){
   const drop=rows=>rows.map(r=>r.filter((_,i)=>i!==c));
   if(ec>1&&matches(drop(a.values),drop(e.values),false)){
    const left=drop(e.values),i=a.values.findIndex(r=>!known.has(rowKey(r))),row=a.values[i<0?0:i],j=left.findIndex(r=>sameRow(r,row.filter((_,k)=>k!==c)));
    const x=row[c],y=e.values[j<0?0:j][c],close=typeof x==='number'&&typeof y==='number'&&Math.abs(x-y)<=Math.max(.51,Math.abs(y)*.01);
    return {code:close?'precision':'values',what:'The rows line up, but the values in column '+(c+1)+' ('+a.columns[c]+') are not right.',where:(close?'The values are close, so check rounding, integer division and units. ':'')+'One example: your row '+show(row)+' has the wrong value in that column.'};
   }
  }
 }
 const nulls=rows=>rows.some(r=>r.includes(null));
 const tail=nulls(missing)&&!nulls(extra)?' At least one missing row contains NULL.':nulls(extra)&&!nulls(missing)?' At least one unwanted row contains NULL.':'';
 if(!missing.length)return {code:'extra',what:'Your result includes '+plural(extra.length,'row')+' that should not be there.',where:'For example, '+show(extra[0])+' does not meet the task.'+tail+' Ask which condition should have excluded it.'};
 if(!extra.length)return {code:'missing',what:a.values.length?'Your rows are correct, but '+plural(missing.length,'row')+' '+(missing.length===1?'is':'are')+' missing.':'Your query returned no rows, but some were expected.',where:'For example, a row starting with '+show(missing[0].slice(0,1))+' should be included.'+tail+' Ask which condition or join removed it.'};
 return {code:'mixed',what:a.values.length===e.values.length?'The number of rows is right, but '+plural(extra.length,'row')+' '+(extra.length===1?'has':'have')+' the wrong contents.':'You returned '+plural(a.values.length,'row')+', but '+e.values.length+(e.values.length===1?' was':' were')+' expected.',where:'For example, '+show(extra[0])+' is not in the expected result.'+tail+' Check what one row should represent, then check the filters.'};
}
/* sets: all result sets the learner's SQL returned. */
function compare(sets,expected,{ordered=false}={}){
 if(!sets.length)return {ok:false,diag:{code:'none',what:'Your SQL ran, but it did not return a result table.',where:'The task needs a query that returns rows, so it should contain a SELECT.'}};
 if(sets.length>1)return {ok:false,diag:{code:'many',what:'Your SQL returned '+sets.length+' separate results, but one is expected.',where:'Keep only the final SELECT, then check again.'}};
 const a=clean(sets[0]),e=clean(expected);
 if(a.columns.length===e.columns.length){
  if(matches(a.values,e.values,ordered))return {ok:true};
  if(reordered(a,e,ordered))return {ok:true,note:'Your columns are in a different order from the task. That is accepted here, but reports and exports often depend on it.'};
 }
 return {ok:false,diag:diagnose(a,e,ordered)};
}
/* Remove strings and comments before looking at the SQL text itself. */
const bare=sql=>sql.replace(/'(?:[^']|'')*'/g,"''").replace(/--[^\n]*/g,' ').replace(/\/\*[\s\S]*?\*\//g,' ');
function precheck(sql){
 const s=bare(sql);
 if(!s.replace(/[\s;]/g,''))return {code:'empty',what:'There is no SQL to check yet.',where:'Start with the values the task asks for, then the table they come from.'};
 if(/___/.test(s))return {code:'blank',what:'There is still a blank (___) to fill in.',where:'Replace every ___ before you check your answer.'};
 return null;
}
const lint=sql=>/(?:=|<>|!=)\s*NULL\b/i.test(bare(sql).replace(/\bSET\b[\s\S]*?(?=\bWHERE\b|;|$)/gi,' '))?'Your SQL compares a value to NULL with = or <>. That comparison is never true.':'';
function explainError(message){
 const m=String(message).replace(/^(SQL error|Error|Catalog Error|Binder Error|Parser Error):\s*/i,'');
 const pick=[
  [/no such column: ?"?([\w.]+)|column "?([\w.]+)"? does not exist|Referenced column "([^"]+)" not found/i,x=>'The database cannot find a column called '+x+'. Check the spelling and which table it belongs to.'],
  [/no such table: ?([\w.]+)|relation "([^"]+)" does not exist|Table with name (\w+) does not exist/i,x=>'The database cannot find a table called '+x+'. Check the table list.'],
  [/ambiguous column name: ?([\w.]+)|column reference "([^"]+)" is ambiguous|Ambiguous reference to column name "([^"]+)"/i,x=>'More than one table has a column called '+x+'. Say which table you mean.'],
  [/misuse of aggregate|aggregate functions are not allowed in WHERE|WHERE clause cannot contain aggregates/i,()=>'An aggregate such as SUM or COUNT is used where single rows are still being filtered.'],
  [/must appear in the GROUP BY/i,()=>'A selected column is neither grouped nor aggregated, so the database does not know which value to show.'],
  [/readonly|read-only|read only/i,()=>'This exercise is read-only: it needs a query, not a change to the data.'],
  [/near "([^"]*)": syntax error|syntax error at or near "([^"]*)"/i,x=>'The database stopped reading at "'+x+'". The mistake is there or just before it.'],
  [/syntax error|incomplete input/i,()=>'The SQL is incomplete or has a syntax mistake.']];
 for(const [re,say] of pick){const h=m.match(re);if(h)return {what:say(h.slice(1).find(Boolean)||''),where:'Database message: '+m}}
 return {what:'The database could not run this SQL.',where:'Database message: '+m};
}
const api={compare,precheck,lint,explainError,plain};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Grader=api;
})(globalThis);
