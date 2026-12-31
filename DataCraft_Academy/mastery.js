/* Completing a lesson earns XP. Mastering a skill needs evidence: solving without help,
   solving problems not seen before, and doing so on more than one day. */
const Mastery=(()=>{
const skills={filter:'Filtering and sorting',nulls:'Missing values',aggregate:'Aggregation',joins:'Joins',absence:'Finding what is absent',cte:'Multi-step queries',window:'Window functions',dates:'Dates and time',quality:'Data quality checks',design:'Schemas and constraints',change:'Changing data safely',postgres:'PostgreSQL features',analytics:'Analytics at scale'};
const lessonSkills={'sql-0':'filter','sql-1':'filter','sql-2':'filter','sql-3':'nulls','sql-4':'aggregate','sql-5':'aggregate','sql-6':'joins','sql-7':'absence','sql-8':'cte','sql-9':'window','db-build-inspect':'design','db-build-create':'design','db-build-alter':'design','db-build-types':'quality','db-build-candidate':'quality','db-build-foreign':'design','db-build-constraints':'design','db-build-update':'change','db-build-rollback':'change','db-build-index':'design','model-build-junction':'design','model-build-migrate':'change','model-build-rename':'design','model-build-star':'joins','quality-build-check':'nulls','quality-build-reconcile':'quality'};
const levels=['Not started','Practised','Independent','Mastered'];
const HELP={none:0,detail:1,hint:2,solution:3};
const today=()=>new Date().toLocaleDateString('en-CA');
const work=id=>state.work[id]||(state.work[id]={tries:0,fails:0,help:0,solved:0});
const skillOf=ex=>ex.skill||lessonSkills[ex.id]||'';
const guided=ex=>/___/.test(ex.starter||'');
const blank=()=>({practised:0,independent:[],hints:0,newTried:0,newPassed:0,days:[]});
function help(ex,level){
 const w=work(ex.id),s=skillOf(ex);
 if(level>=HELP.hint&&w.help<HELP.hint&&s){(state.skills[s]=state.skills[s]||blank()).hints++}
 w.help=Math.max(w.help,level);if(level===HELP.solution)w.solution=today();save();
}
/* unfamiliar: a problem from an exam or mixed practice. Only the first encounter counts as new. */
function attempt(ex,ok,{unfamiliar=false}={}){
 const w=work(ex.id),s=skillOf(ex),first=!w.tries&&!w.solved;w.tries++;if(!ok)w.fails++;
 /* Repeating a problem on the same day shows memory of the answer, not the skill. */
 const repeat=w.solved&&!w.alone&&new Date(w.solved).toLocaleDateString('en-CA')===today();
 const alone=ok&&w.help===HELP.none&&w.solution!==today()&&!guided(ex)&&!repeat;
 if(s&&(ok||unfamiliar)){
  const k=state.skills[s]=state.skills[s]||blank();
  if(unfamiliar&&first)k.newTried++;
  if(ok){k.practised++;if(alone){if(!k.independent.includes(ex.id))k.independent.push(ex.id);if(!k.days.includes(today()))k.days.push(today());if(unfamiliar&&!w.solved)k.newPassed++}}
 }
 if(ok){w.solved=Date.now();w.alone=!!w.alone||alone;w.help=HELP.none}
 save();return {alone};
}
function level(s){const k=state.skills[s];if(!k||!k.practised)return 0;if(k.independent.length<2)return 1;return k.newPassed>=1&&k.days.length>=2?3:2}
function nextStep(s){const k=state.skills[s]||blank();if(!k.practised)return 'Complete a lesson on this skill.';if(k.independent.length<2)return 'Solve '+(2-k.independent.length)+' more without blanks or help.';if(!k.newPassed)return 'Solve one unfamiliar problem in mixed practice or an exam.';if(k.days.length<2)return 'Show it again on another day.';return 'Keep it fresh with mixed practice.'}
return {skills,levels,HELP,skillOf,guided,help,attempt,level,nextStep,work};
})();
