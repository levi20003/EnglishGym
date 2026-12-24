/* ================= LEARNING LOGIC (pure functions, covered by tests) ================= */
const DAY=864e5;
function addDays(iso,n){const d=new Date(iso+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function daysBetween(a,b){return Math.round((new Date(b+"T12:00:00Z")-new Date(a+"T12:00:00Z"))/DAY)}
const lvlIdx=l=>ALL_LEVELS.indexOf(l);

/* ---- state shape + migration ---- */
function defaultState(){return{v:2,profile:null,cards:{},custom:[],mistakes:[],events:[],revStats:{},writings:[],talks:[],activity:{},tests:[],assess:[],skills:{},genItems:[],missions:{},listening:[],pron:[],started:null,fixStats:{},planMin:null}}
function normalizeCat(t){
  const s=String(t||"").toLowerCase();
  if(!s)return"other";
  if(CATS.includes(s))return s;
  if(s.includes("article"))return"articles";
  if(s.includes("preposition"))return"prepositions";
  if(s.includes("present perfect")||s==="perfect")return"present perfect";
  if(s.includes("past"))return"past tenses";
  if(s.includes("question"))return"question formation";
  if(s.includes("order")||s.includes("inversion"))return"word order";
  if(s.includes("conditional")||s.includes("wish"))return"conditionals";
  if(s.includes("passive"))return"passive";
  if(s.includes("agreement")||s.includes("third person")||s.includes("subject-verb"))return"subject-verb agreement";
  if(s.includes("tense")||s.includes("future")||s.includes("continuous"))return"tenses (other)";
  if(s.includes("pattern")||s.includes("gerund")||s.includes("infinitive"))return"verb patterns";
  if(s.includes("countable")||s.includes("plural")||s.includes("quantifier"))return"countables";
  if(s.includes("collocation"))return"collocations";
  if(s.includes("linker")||s.includes("connector")||s.includes("conjunction")||s.includes("linking")||s.includes("cohesion"))return"linkers";
  if(s.includes("register")||s.includes("style")||s.includes("natural")||s.includes("formal")||s.includes("idiom")||s.includes("tone"))return"naturalness & register";
  if(s.includes("spell")||s.includes("punctu")||s.includes("capital"))return"spelling & punctuation";
  if(s.includes("vocab")||s.includes("word choice")||s.includes("false friend")||s.includes("word form")||s.includes("meaning"))return"vocabulary";
  if(s.includes("adjective"))return"prepositions";
  return"other";
}
function migrate(raw){
  const S=Object.assign(defaultState(),raw||{});
  if(!raw||raw.v===2)return S;
  // v1 -> v2
  S.v=2;
  S.mistakes=(raw.mistakes||[]).map((m,i)=>({id:"m1-"+i,d:m.d,cat:normalizeCat(m.type),src:m.src||"quiz",q:m.q||"",yours:m.yours||"",correct:m.correct||"",note:m.note||"",uses:[],fixedAt:m.fixed?(m.d||null):null,manual:!!m.fixed}));
  S.events=[];S.revStats={};S.assess=[];S.skills={};S.genItems=[];
  (raw.tests||[]).filter(t=>t.kind==="placement").forEach(t=>{
    const a={d:t.d,skill:"grammar",set:"A",score:t.score,of:t.of,level:t.level,conf:"low",note:"From the 1.0 test (20 grammar questions)"};
    S.assess.push(a);S.skills.grammar=a;
  });
  delete S.level;
  return S;
}

/* ---- spaced repetition ---- */
/* rateCard (adaptive memory model) lives in logic3.js */
function cardStatus(s){if(!s)return"new";if(s.interval>=21)return"mastered";if(s.reps>=2&&s.interval>=7)return"review";return"learning"}
/* Daily caps, newAllowance and the risk-ordered dueQueue live in logic3.js */
function retention(revStats,today,days){let n=0,ok=0;for(let k=0;k<days;k++){const r=revStats[addDays(today,-k)];if(r){n+=r.n;ok+=r.ok}}return n?ok/n:null}
function normAnswer(s){return String(s||"").toLowerCase().replace(/[’']/g,"'").replace(/[^a-z0-9' -]/g,"").replace(/\s+/g," ").trim()}
function checkTyped(input,target){
  const a=normAnswer(input),b=normAnswer(target);
  if(!b&&/^[—–-]$/.test(String(target||"").trim()))return!String(input||"").trim()?"empty":/^[—–-]+$/.test(String(input).trim())?"exact":"wrong"; // the answer is "nothing is missing"
  if(!a)return"empty";if(a===b)return"exact";
  // allow one small typo per 6 letters; in a very short word one letter is a different word (in/on, a/an, has/had)
  const dist=lev(a,b);return dist<=(b.length<5?0:Math.max(1,Math.floor(b.length/6)))?"close":"wrong";
}
function lev(a,b){const m=[];for(let i=0;i<=a.length;i++){m[i]=[i];for(let j=1;j<=b.length;j++)m[i][j]=i===0?j:Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1))}return m[a.length][b.length]}

/* ---- answer order: a fresh random order each time a question is shown, so the position of an answer never gives it away ---- */
function optOrder(n,rnd){const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor((rnd||Math.random)()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/* ---- mistakes: fixed only after 3 different questions on the same rule, on at least 2 days, one of them the question that was missed ----
   Mistakes without a known rule (saved by earlier versions, or from a text where the rule isn't clear) still count by category; they are shown as "practised", not proven. */
const validRule=(r,cat)=>typeof r==="string"&&Object.prototype.hasOwnProperty.call(RULES,r)&&(!cat||RULES[r][1]===normalizeCat(cat))?r:null;
/* The correct uses that count for this mistake. */
const usesOf=m=>m.rule?(m.uses||[]).filter(u=>u.r===m.rule):m.uses||[];
const MASTERY={uses:3,items:3,days:2};
function isMastered(m){
  if(m.fixedAt)return true;
  const u=usesOf(m);
  if(m.rule&&m.qid&&!u.some(x=>x.qid===m.qid))return false;
  return u.length>=MASTERY.uses&&new Set(u.map(x=>x.qid)).size>=MASTERY.items&&new Set(u.map(x=>x.d)).size>=MASTERY.days;
}
/* How many of the 3 are done. It says 3 only when the mistake is really fixed. */
const proofCount=m=>isMastered(m)?MASTERY.uses:Math.min(new Set(usesOf(m).map(u=>u.qid)).size,MASTERY.uses-1);
const isProven=m=>!!m.fixedAt&&m.proof==="rule",isPractised=m=>!!m.fixedAt&&!m.manual&&m.proof!=="rule";
/* The first day on which answers were judged by rule and only first tries counted; numbers from before it are not comparable. */
function markStrict(S,today){if(!S.strictFrom)S.strictFrom=today}
/* The same error again: same correction for the same wrong words, or the same question. */
const EVENT_CAP=6000;
function sameMistake(S,m,cat){
  const key=s=>normAnswer(s)||String(s||"").trim(); // "—" (no word) is an answer too
  const c=key(m.correct),y=key(m.yours);if(!c||!y)return null;
  return S.mistakes.find(x=>x.cat===cat&&key(x.correct)===c&&(key(x.yours)===y||(m.qid&&x.qid===m.qid))&&(!m.qid||!x.qid||x.qid===m.qid))||null;
}
const lastSeen=m=>(m.seen&&m.seen[m.seen.length-1])||m.d;
function addMistake(S,m,today){
  markStrict(S,today);
  const old=sameMistake(S,m,normalizeCat(m.cat));
  if(old){ // count it on one entry, start its proof again and bring the review forward
    old.n=(old.n||1)+1;old.seen=(old.seen||[old.d]).concat([today]).slice(-20);
    if(isMastered(old)){old.back=(old.back||0)+1;delete old.manual}
    const rule=validRule(m.rule);if(rule)old.rule=rule; // from now on only the same rule counts
    old.uses=[];old.fixedAt=null;if(old.proof)old.proof=null;if(m.note&&!old.note)old.note=m.note;if(!m.soft)delete old.soft;
    const rv=old.rv&&old.rv.stab!=null?memNext(old.rv,1,today):null;
    old.rv=Object.assign({},old.rv,rv?{stab:rv.stab,diff:rv.diff,last:today}:{},{due:addDays(today,1)});
    return old;
  }
  const rec={id:"m"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),d:today,cat:normalizeCat(m.cat),src:m.src,q:m.q||"",qid:m.qid||null,yours:m.yours||"",correct:m.correct||"",note:m.note||"",uses:[],fixedAt:null,rv:{due:addDays(today,1)}};
  if(validRule(m.rule))rec.rule=m.rule;
  if(m.soft)rec.soft=true; // correct but unnatural: reviewed like a mistake, never counted as an error
  S.mistakes.unshift(rec);
  // keep all open mistakes; trim only old fixed ones
  if(S.mistakes.length>400){const open=S.mistakes.filter(x=>!isMastered(x));const fixed=S.mistakes.filter(isMastered).slice(0,Math.max(0,400-open.length));S.mistakes=open.concat(fixed)}
  return rec;
}
function recordEvent(S,cat,ok,src,qid,today){markStrict(S,today);S.events.push({d:today,cat:normalizeCat(cat),ok:!!ok,src,qid:qid||null});if(S.events.length>EVENT_CAP)S.events=S.events.slice(-EVENT_CAP)}
/* One correct use for one mistake. Returns false when it can't count: the same question already did, or it was missed today. */
function creditMistake(m,qid,today){
  if(isMastered(m)||(m.qid&&m.qid===qid&&lastSeen(m)===today))return false;
  if(usesOf(m).some(u=>u.qid===qid))return false;
  m.uses=(m.uses||[]).concat([m.rule?{d:today,qid,r:m.rule}:{d:today,qid}]);
  if(isMastered(m)){m.fixedAt=today;if(m.rule)m.proof="rule"}
  return true;
}
/* A correct answer credits one open mistake on the same rule: the one made with this very question first, then the oldest. */
function creditCorrect(S,cat,qid,today,rule){
  cat=normalizeCat(cat);
  const open=S.mistakes.filter(m=>!isMastered(m)&&(m.rule?m.rule===rule:m.cat===cat)).reverse();
  for(const m of open.filter(m=>m.qid&&m.qid===qid).concat(open.filter(m=>!m.qid||m.qid!==qid)))if(creditMistake(m,qid,today))return m;
  return null;
}
/* Weakness profile per category over the last 28 days, compared with the 28 days before. */
function weaknessProfile(S,today){
  const out={};
  const from28=addDays(today,-27),from56=addDays(today,-55);
  for(const e of S.events){
    const c=out[e.cat]||(out[e.cat]={cat:e.cat,ok28:0,err28:0,okPrev:0,errPrev:0,open:0,fixed:0});
    if(e.d>=from28){e.ok?c.ok28++:c.err28++}else if(e.d>=from56){e.ok?c.okPrev++:c.errPrev++}
  }
  for(const m of S.mistakes){
    const c=out[m.cat]||(out[m.cat]={cat:m.cat,ok28:0,err28:0,okPrev:0,errPrev:0,open:0,fixed:0});
    isMastered(m)?c.fixed++:c.open++;
    if(m.soft)continue;
    // writing/speaking mistakes are not quiz events; count them as errors in the window
    if(m.src!=="quiz"&&m.src!=="practice"&&m.src!=="assessment")c.err28+=(m.seen||[m.d]).filter(d=>d>=from28).length;
    if(!isMastered(m)&&(m.n||1)>1)c.repeats=(c.repeats||0)+m.n-1;
  }
  return Object.values(out).map(c=>{
    const n=c.ok28+c.err28,np=c.okPrev+c.errPrev;
    c.acc=n?c.ok28/n:null;c.accPrev=np?c.okPrev/np:null;c.attempts=n;
    c.status=n<3&&c.open===0?"not enough data":
      (c.acc!=null&&c.acc>=.85&&n>=6&&c.open<=1)?"strong":
      (c.accPrev!=null&&c.acc!=null&&c.acc-c.accPrev>=.15)?"improving":
      (c.err28>=3&&(c.acc==null||c.acc<.6))?"weak":
      (c.open>=3)?"recurring":"developing";
    c.priority=c.open*2+(c.repeats||0)*1.5+c.err28-(c.ok28*.3)+(c.status==="weak"?3:c.status==="recurring"?2:0)-(c.status==="strong"?5:0);
    return c;
  }).sort((a,b)=>b.priority-a.priority);
}
/* Targeted practice: weakest categories first, skip items answered correctly in the last 3 days. */
function targetedItems(S,pool,today,n,levelIdxCap){
  const prof=weaknessProfile(S,today).filter(c=>c.status!=="strong"&&(c.open>0||c.err28>0));
  const recentOk=new Set(S.events.filter(e=>e.ok&&e.d>=addDays(today,-2)).map(e=>e.qid));
  const picked=[],openRules=new Set(S.mistakes.filter(m=>m.rule&&!isMastered(m)).map(m=>m.rule));
  for(const c of prof){
    const items=pool.filter(q=>q.cat===c.cat&&!recentOk.has(q.id)&&(levelIdxCap==null||lvlIdx(q.lvl)<=levelIdxCap+1)).sort((a,b)=>openRules.has(b.rule)-openRules.has(a.rule)); // rules with an open mistake first
    for(const q of items){if(picked.length>=n)break;if(!picked.includes(q))picked.push(q)}
    if(picked.length>=n)break;
  }
  return{items:picked,cats:prof.slice(0,3).map(c=>c.cat)};
}
/* Validate a Claude-generated practice item. */
function validItem(x){
  return x&&typeof x.q==="string"&&x.q.length>5&&Array.isArray(x.o)&&x.o.length===4&&x.o.every(o=>typeof o==="string"&&o.trim())&&new Set(x.o.map(o=>o.trim().toLowerCase())).size===4&&Number.isInteger(x.a)&&x.a>=0&&x.a<4&&CATS.includes(normalizeCat(x.cat));
}

/* ---- assessment ---- */
/* Band scoring: you reach a level when you get at least `pass` of that level's items right AND all lower levels are reached. */
function bandLevel(items,answers,pass){
  const by={};items.forEach((q,i)=>{const b=by[q.lvl]||(by[q.lvl]={n:0,ok:0});b.n++;if(answers[i])b.ok++});
  let level="A1";
  for(const L of LEVELS){const b=by[L];if(!b)continue;if(b.ok/b.n>=pass)level=L;else break}
  return{level,by};
}
function nextSet(S,skill){const last=S.assess.filter(a=>a.skill===skill).slice(-1)[0];return last&&last.set==="A"?"B":"A"}
function overallEstimate(skills){
  const ls=SKILLS.map(([k])=>skills[k]&&skills[k].level).filter(Boolean).map(lvlIdx).sort((a,b)=>a-b);
  if(!ls.length)return null;
  const med=ls[Math.floor((ls.length-1)/2)]; // lower median: don't round up
  return{level:ALL_LEVELS[med],tested:ls.length,spread:ls[ls.length-1]-ls[0]>=2,provisional:ls.length<3,low:ALL_LEVELS[ls[0]],high:ALL_LEVELS[ls[ls.length-1]]};
}
/* Each skill has its own 4 weeks. Only skills that were tested and can be tested here (can: {ai,tts}); the longest-waiting first. */
function retestSkills(S,today,can){
  const last={};for(const a of S.assess)if(!last[a.skill]||a.d>=last[a.skill])last[a.skill]=a.d;
  const here=k=>!can||(k==="listening"?can.tts!==false:k==="writing"||k==="speaking"?can.ai!==false:true);
  return SKILLS.map(([k])=>k).filter(k=>last[k]&&here(k)&&daysBetween(last[k],today)>=28).sort((a,b)=>last[a]<last[b]?-1:last[a]>last[b]?1:0);
}
const retestDue=(S,today,can)=>retestSkills(S,today,can).length>0;
/* Multiple-choice tests before 7.0.1 showed the answers in a fixed order that could be guessed, so their results are less certain. `mix` marks the new ones. */
const testConf=a=>["grammar","reading","listening"].includes(a.skill)&&!a.mix?"low":a.conf;
/* The level that sets the difficulty of one kind of practice: that skill's own result, or the overall one when it has none that can be trusted. */
function skillLevel(S,skill,overall){
  const a=S.skills[skill],lvl=a&&a.level&&!((skill==="reading"||skill==="listening")&&!a.mix)?a.level:overall;
  return lvl==="A1"?"A2":lvl==="C2"?"C1":lvl;
}
function validRating(r){return r&&ALL_LEVELS.includes(String(r.level||"").toUpperCase())}

/* ---- activity ---- */
function daysThisWeek(activity,today){let n=0;for(let k=0;k<7;k++)if(activity[addDays(today,-k)])n++;return n}
