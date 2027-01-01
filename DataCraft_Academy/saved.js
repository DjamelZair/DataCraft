/* "Your saved progress" on My progress: where it is stored, backups, export and import, and the app version. */
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many),saidAt=t=>new Date(t).toLocaleString([],{dateStyle:'medium',timeStyle:'short'});
function savedPanel(){
 return '<section class="panel" id="saved"><h2>Your saved progress</h2><p class="muted" style="margin-top:6px">Stored in this browser on this device, at <strong>'+esc(location.host)+'</strong>. It is not shared with your other devices. To combine two devices, export on one and import on the other.</p><p class="notice" id="protected"></p><div class="actionbar saved-actions"><button class="btn secondary" id="export">Export progress</button><button class="btn secondary" id="import">Import progress</button></div><input id="file" type="file" accept=".json,application/json" hidden><div id="import-box" role="status"></div><details class="coverage" id="backups"><summary>Automatic backups</summary><p class="muted">The app makes a copy once a day, before each update, and before you import or restore. Backups are in this browser too: clearing its data also removes them. An exported file is safe from that.</p><div id="backup-list"></div></details></section><section class="panel"><h2>App version</h2><p style="margin-top:6px"><strong id="app-version">'+esc(APP.version)+'</strong> <span class="muted">build '+esc(APP.build||'not set')+'</span></p><p class="muted" id="update-note" role="status"></p><button class="btn secondary" id="check-update">Check for updates</button></section>';
}
function exportProgress(){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.href=u;a.download='datacraft-progress-'+new Date().toLocaleDateString('en-CA')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
/* What combining would add, in words. */
function gains(next,conflicts,merged){
 const lessons=Object.keys(merged.done).length-Object.keys(state.done).length,better=Object.keys(merged.exams).filter(k=>merged.exams[k].best>(state.exams[k]?.best??-1)).length,drafts=[...Object.keys(merged.drafts).filter(k=>!(k in state.drafts)),...Object.keys(merged.examDrafts).filter(k=>!(k in state.examDrafts))].length;
 const parts=[lessons&&plural(lessons,'finished lesson'),better&&plural(better,'better exam result'),drafts&&plural(drafts,'unfinished query or exam','unfinished queries or exams')].filter(Boolean);
 return (parts.length?'Adding brings in '+parts.join(', ')+'.':'It contains no finished lessons, better exam results or unfinished work that you do not already have.')+(conflicts.length?' '+plural(conflicts.length,'unfinished answer differs','unfinished answers differ')+': the latest change is kept, or yours if the date is unknown.':'');
}
/* Offers to add or replace. Used for an imported file and for a backup. */
function offerProgress(raw,what,host){
 const next=readProgress(JSON.parse(raw)),n=Object.keys(next.done).length,mine=Object.keys(state.done).length;
 const combine=()=>Progress.merge(state,{...next,epoch:state.epoch},undefined,{keepMine:true}),plan=combine();let unsafe=false;
 host.innerHTML='<div class="task"><strong>'+esc(what)+'</strong><p>It has '+plural(n,'finished lesson')+'. You have '+mine+' here. '+esc(gains(next,plan.conflicts,plan.state))+'</p><p class="notice">Replacing removes what is only here. A backup of your current progress is made first.</p><div class="actionbar saved-actions"><button class="btn secondary" id="import-no">Cancel</button><button class="btn secondary" id="import-yes">Replace my progress</button><button class="btn primary" id="import-merge">Add to my progress</button></div><p class="notice" id="import-note"></p></div>';
 const finish=async(why,change,replacing)=>{
  try{await Progress.Backups.before(JSON.stringify(state),why)}catch{if(replacing&&!unsafe){unsafe=true;$('#import-note').textContent='No backup could be made in this browser, so nothing has changed. Export your progress first, or press the button again to replace it without a backup.';return}}
  change();save();updateHead();progressPage();$('#import-box').innerHTML='<div class="feedback ok">'+(replacing?'Your progress was replaced.':'Added to your progress.')+' The earlier progress is in your automatic backups.</div>';$('#saved').scrollIntoView({block:'nearest'});
 };
 $('#import-no').onclick=()=>{host.innerHTML='';$('#import').focus()};
 $('#import-merge').onclick=()=>finish('Before adding progress',()=>Progress.become(state,combine().state));
 /* The new epoch tells other open windows that this was on purpose, so they do not add the old progress again. */
 $('#import-yes').onclick=()=>finish('Before replacing progress',()=>Progress.become(state,wholeState({...state,mixed:null,...next,epoch:Date.now()})),true);
 host.scrollIntoView({block:'nearest'});$('#import-merge').focus({preventScroll:true});
}
async function backupList(){
 const host=$('#backup-list');let list;try{list=await Progress.Backups.list()}catch{host.innerHTML='<p class="notice">This browser does not allow backups here. Use Export progress instead.</p>';return}
 if(!host.isConnected)return;
 host.innerHTML=list.length?'<div class="lessonlist">'+list.map((b,i)=>'<button class="lessonrow" data-backup="'+i+'"><span><strong>'+esc(saidAt(b.at))+'</strong><span class="muted"> · '+esc(b.why)+'</span></span><span class="muted">'+plural(b.lessons,'lesson')+'</span></button>').join('')+'</div>':'<p class="notice">No backups yet. The first one is made when you open the app with progress.</p>';
 host.querySelectorAll('[data-backup]').forEach(x=>x.onclick=()=>{const b=list[x.dataset.backup];try{offerProgress(b.raw,'Backup of '+saidAt(b.at),$('#import-box'))}catch(e){$('#import-box').innerHTML='<div class="feedback">Could not read this backup: '+esc(e.message)+'</div>'}});
}
/* The worker serves the newest installed files; this page may still run older ones. */
async function newerVersion(){const t=await (await fetch('./version.js')).text(),v=t.match(/version:'([^']*)',build:'([^']*)'/);return v&&v[2]!==APP.build?v[1]:null}
async function showUpdate(){const v=await newerVersion().catch(()=>null),el=$('#update-note');if(!el||!v)return false;el.innerHTML='Version '+esc(v)+' is ready. <button class="subtle" id="reload">Use it now</button>';$('#reload').onclick=()=>location.reload();return true}
function bindSaved(){
 $('#export').onclick=exportProgress;$('#import').onclick=()=>$('#file').click();
 $('#file').onchange=async e=>{const box=$('#import-box');try{offerProgress(await e.target.files[0].text(),'Progress file: '+e.target.files[0].name,box)}catch(x){box.innerHTML='<div class="feedback">Could not import this file: '+esc(x.message)+'</div>'}e.target.value=''};
 navigator.storage?.persisted?.().then(ok=>{const el=$('#protected');if(el)el.textContent=ok?'Protected: the browser will not clear it by itself when space runs low.':'Your browser may clear it when space runs low. Export a copy now and then.'}).catch(()=>{});
 backupList();showUpdate();
 $('#check-update').onclick=async()=>{const el=$('#update-note');el.textContent='Checking…';try{const r=await navigator.serviceWorker?.getRegistration();if(!r)throw Error();await r.update();const w=r.installing||r.waiting;if(w)await new Promise(ok=>{const look=()=>['activated','redundant'].includes(w.state)&&ok();w.addEventListener('statechange',look);look()});if(!await showUpdate())$('#update-note').textContent=w?.state==='redundant'?'An update is being published. Try again in a few minutes.':'You have the latest version.'}catch{el.textContent='Could not check. You may be offline.'}};
}
/* Progress is gone but backups are still here: say so instead of silently starting again. */
async function offerRecovery(){
 if(!Progress.empty(JSON.stringify(state)))return;const last=(await Progress.Backups.list())[0];
 if(!last||!Progress.empty(JSON.stringify(state))||!view.querySelector('.hero')||$('#recover'))return;
 view.insertAdjacentHTML('afterbegin','<section class="panel" id="recover"><h2>Looking for your progress?</h2><p style="margin:6px 0 14px">This browser has a backup from '+esc(saidAt(last.at))+' with '+plural(last.lessons,'finished lesson')+'.</p><button class="btn primary" id="recover-go">See my backups</button></section>');
 $('#recover-go').onclick=()=>{navigate('progress');setTimeout(()=>{$('#backups').open=true;$('#backups').scrollIntoView()},50)};
}
