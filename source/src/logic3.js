/* ================= LEARNING LOGIC, part 3: adaptive memory model + daily plan (pure, tested) ================= */
/* ---- memory model (FSRS-4.5 style): every card and every mistake has a stability (days until recall drops to 90%)
   and a difficulty (1-10). Reviews are scheduled for the day recall is predicted to fall to the target retention. ---- */
const FSRS_W=[0.4872,1.4003,3.7145,13.8206,5.1618,1.2298,0.8975,0.031,1.6474,0.1367,1.0461,2.1072,0.0793,0.3246,1.587,0.2272,2.8755];
const FSRS_DECAY=-0.5,FSRS_FACTOR=19/81,MAX_IVL=365;
const clampD=d=>Math.min(10,Math.max(1,d));
function recallProb(stab,elapsed){return Math.pow(1+FSRS_FACTOR*Math.max(0,elapsed)/Math.max(.1,stab),FSRS_DECAY)}
function intervalFor(stab,target){return Math.min(MAX_IVL,Math.max(1,Math.round(stab/FSRS_FACTOR*(Math.pow(target||.9,1/FSRS_DECAY)-1))))}
function initDiff(g){return clampD(FSRS_W[4]-(g-3)*FSRS_W[5])}
/* Cards saved before this version only have SM-2 fields (ease, interval). Read them as stability + difficulty without changing them. */
function memOf(s){
  if(!s)return null;
  if(s.stab!=null&&s.diff!=null)return{stab:s.stab,diff:s.diff};
  const ease=s.ease!=null?s.ease:2.5;
  return{stab:Math.max(.5,s.interval||1),diff:clampD(5.16+(2.5-ease)*4)};
}
function elapsedDays(s,today){if(!s)return 0;if(s.last)return Math.max(0,daysBetween(s.last,today));if(s.due&&s.interval)return Math.max(0,daysBetween(s.due,today)+s.interval);return s.interval||0}
function retrievability(s,today){const m=memOf(s);if(!m)return null;return recallProb(m.stab,elapsedDays(s,today))}
/* g: 1 again, 2 hard, 3 good, 4 easy */
function memNext(s,g,today,target){
  const W=FSRS_W,m=memOf(s);let stab,diff;
  if(!m){stab=W[g-1];diff=initDiff(g)}
  else{
    const R=recallProb(m.stab,elapsedDays(s,today));
    diff=clampD(W[7]*initDiff(3)+(1-W[7])*(m.diff-W[6]*(g-3)));
    if(g===1)stab=Math.min(m.stab,W[11]*Math.pow(diff,-W[12])*(Math.pow(m.stab+1,W[13])-1)*Math.exp(W[14]*(1-R)));
    else stab=m.stab*(1+Math.exp(W[8])*(11-diff)*Math.pow(m.stab,-W[9])*(Math.exp(W[10]*(1-R))-1)*(g===2?W[15]:1)*(g===4?W[16]:1));
  }
  stab=Math.round(Math.max(.1,stab)*100)/100;diff=Math.round(diff*100)/100;
  return{stab,diff,interval:g===1?1:intervalFor(stab,target)};
}
/* App buttons: 0 Again, 1 Hard, 2 Good, 3 Easy. Keeps the old fields (interval, reps, lapses, ease) so status labels and older app versions still work. */
function rateCard(s,r,today,target){
  const prev=s;s=Object.assign({ease:2.5,interval:0,reps:0,lapses:0},s||{});
  const n=memNext(prev,r+1,today,target);
  s.stab=n.stab;s.diff=n.diff;s.interval=n.interval;
  if(r===0){s.lapses++;s.reps=0}else{s.reps++;if(prev&&elapsedDays(prev,today)>=1)s.interval=Math.min(MAX_IVL,Math.max(s.interval,(prev.interval||0)+1))}
  s.ease=Math.round((1.3+(10-n.diff)*.2)*100)/100;
  s.due=addDays(today,s.interval);s.last=today;return s;
}
/* One review of a card. The recall numbers count only its first try of the day; a second try in the same session says little about memory.
   `reviews` keeps every try (r: 0 Again … 3 Easy, t: 1 = not the first today) for finer planning later. */
const REVIEW_CAP=6000;
function reviewCard(S,id,r,today){
  markStrict(S,today);
  const before=S.cards[id],again=!!before&&before.last===today;
  S.cards[id]=rateCard(before,r,today,targetRetention(S.revStats,today).target);
  if(!before)S.cards[id].first=today;
  if(before&&!again){const x=S.revStats[today]||(S.revStats[today]={n:0,ok:0});x.n++;if(r>0)x.ok++}
  S.reviews=(S.reviews||[]).concat([again?{d:today,id,r,t:1}:{d:today,id,r}]).slice(-REVIEW_CAP);
  return S.cards[id];
}
/* Target retention adapts to how well you actually remember: struggling -> shorter gaps, breezing -> longer gaps. */
function targetRetention(revStats,today){
  let n=0,ok=0;for(let k=0;k<14;k++){const r=(revStats||{})[addDays(today,-k)];if(r){n+=r.n;ok+=r.ok}}
  if(n<20)return{target:.9,recall:n?ok/n:null,n,why:"default"};
  const rc=ok/n;
  if(rc<.8)return{target:.93,recall:rc,n,why:"low"};
  if(rc<.85)return{target:.92,recall:rc,n,why:"low"};
  if(rc>.95)return{target:.88,recall:rc,n,why:"high"};
  return{target:.9,recall:rc,n,why:"ok"};
}
/* Due cards, most-at-risk first (lowest predicted recall). Overrides the date-only version. */
function dueQueue(cardsState,deck,today,minutes){
  const due=deck.filter(c=>cardsState[c.id]&&cardsState[c.id].due<=today).map(c=>[retrievability(cardsState[c.id],today),c]).sort((a,b)=>a[0]-b[0]||(cardsState[a[1].id].due<cardsState[b[1].id].due?-1:1)).map(x=>x[1]);
  const cap=reviewCap(minutes);
  return{now:due.slice(0,cap),waiting:Math.max(0,due.length-cap),total:due.length};
}
function reviewCap(minutes){return minutes>=60?70:minutes>=45?55:minutes>=30?40:minutes>20?25:minutes>10?20:12}
function newAllowance(dueCount,learningCount,minutes){
  const base=minutes>=60?12:minutes>=45?10:minutes>=30?8:minutes>20?5:minutes>10?4:3;
  if(dueCount>=reviewCap(minutes))return 0;
  if(learningCount>=40)return 0;
  if(dueCount>25||learningCount>=25)return Math.min(3,base);
  return base;
}

/* ---- mistakes come back for review too, on their own schedule, until they are fixed ---- */
function mistakeCap(minutes){return minutes>=60?10:minutes>=45?8:minutes>=30?6:minutes>10?5:3}
function mistakeDueDate(m){return m.rv&&m.rv.due?m.rv.due:addDays(m.d||"2026-01-01",1)}
function reviewableMistake(m){return !isMastered(m)&&!!String(m.correct||"").trim()&&normAnswer(m.correct)!==normAnswer(m.yours)}
function mistakeQueue(S,today,minutes){
  const due=S.mistakes.filter(m=>reviewableMistake(m)&&mistakeDueDate(m)<=today)
    .map(m=>[m.rv&&m.rv.stab!=null?retrievability(m.rv,today):0,mistakeDueDate(m),m]).sort((a,b)=>a[0]-b[0]||(a[1]<b[1]?-1:1)).map(x=>x[2]);
  const cap=mistakeCap(minutes);
  return{now:due.slice(0,cap),waiting:Math.max(0,due.length-cap),total:due.length};
}
/* Recalling the correction schedules the next review. It does NOT fix the mistake: that still needs 3 correct uses on different questions. */
function reviewMistake(m,ok,today,target){
  const prev=m.rv&&m.rv.stab!=null?m.rv:null,n=memNext(prev,ok?3:1,today,target);
  m.rv={stab:n.stab,diff:n.diff,due:addDays(today,n.interval),last:today,n:((m.rv&&m.rv.n)||0)+1,ok:((m.rv&&m.rv.ok)||0)+(ok?1:0)};
  return m.rv;
}
/* A fresh question on the same rule: this is what can count toward fixing the mistake. A mistake without a known rule takes one from its category, up to level maxIdx. */
function freshItemFor(S,m,pool,today,maxIdx){
  const recentOk=new Set(S.events.filter(e=>e.ok&&e.d>=addDays(today,-2)).map(e=>e.qid));
  const used=new Set(usesOf(m).map(u=>u.qid));
  return pool.find(q=>(m.rule?q.rule===m.rule:q.cat===m.cat&&(maxIdx==null||lvlIdx(q.lvl||"B1")<=maxIdx))&&q.id!==m.qid&&!recentOk.has(q.id)&&!used.has(q.id))||null;
}

/* ---- practice difficulty follows your recent accuracy (content only; your level estimate never changes from this) ---- */
function difficultyShift(S,today){
  const ev=S.events.filter(e=>e.d>=addDays(today,-20)&&(e.src==="quiz"||e.src==="practice")).slice(-40);
  if(ev.length<15)return{shift:0,acc:ev.length?ev.filter(e=>e.ok).length/ev.length:null,n:ev.length};
  const acc=ev.filter(e=>e.ok).length/ev.length;
  return{shift:acc>=.85?1:acc<.55?-1:0,acc,n:ev.length};
}

/* ---- streaks and weeks ---- */
/* A day counts when an activity was finished, or after 3 minutes of measured practice. */
const isActive=(S,d)=>{if(Object.keys((S.missions||{})[d]||{}).length>0)return true;const t=(S.time||{})[d];return t?(t.base||0)>0||secondsOf(t)>=180:(S.activity[d]||0)>0};
/* Every 7 practised days in a row earn one rest day (at most 2 saved). A missed day uses one, so the streak goes on; rest days are not counted as practice. */
function streakInfo(S,today){
  const todayDone=isActive(S,today),days=[...new Set(Object.keys(S.activity).concat(Object.keys(S.missions||{}),Object.keys(S.time||{})))].filter(x=>x<=today&&isActive(S,x)).sort();
  let run=0,best=0,rest=0,used=[];
  if(days.length)for(let d=days[0],end=todayDone?today:addDays(today,-1);d<=end;d=addDays(d,1)){
    if(isActive(S,d)){run++;best=Math.max(best,run);if(run%7===0)rest=Math.min(2,rest+1)}
    else if(run&&rest){rest--;used.push(d)}
    else{run=0;rest=0;used=[]}
  }
  return{current:run,best,todayDone,atRisk:!todayDone&&run>0,rest,used};
}
function weekStart(iso){const d=new Date(iso+"T12:00:00Z"),wd=(d.getUTCDay()+6)%7;return addDays(iso,-wd)}
function weeklySeries(S,today,weeks){
  const out=[],ws=weekStart(today);
  for(let w=weeks-1;w>=0;w--){
    const from=addDays(ws,-7*w),to=addDays(from,6);
    const r={start:from,end:to,minutes:0,days:0,reviews:0,recalled:0,qn:0,qok:0,fixes:0,fixed:0,newWords:0};
    for(let k=0;k<7;k++){const d=addDays(from,k);if(d>today)break;r.minutes+=S.activity[d]||0;if(isActive(S,d))r.days++;const rv=S.revStats[d];if(rv){r.reviews+=rv.n;r.recalled+=rv.ok}const fx=(S.fixStats||{})[d];if(fx)r.fixes+=fx.n}
    for(const e of S.events)if(e.d>=from&&e.d<=to&&e.src!=="assessment"){r.qn++;if(e.ok)r.qok++}
    r.fixed=S.mistakes.filter(m=>m.fixedAt&&!m.manual&&m.fixedAt>=from&&m.fixedAt<=to).length;
    r.newWords=Object.values(S.cards||{}).filter(c=>c.first&&c.first>=from&&c.first<=to).length;
    r.recall=r.reviews?r.recalled/r.reviews:null;r.acc=r.qn?r.qok/r.qn:null;
    out.push(r);
  }
  return out;
}

/* ---- personalised daily plan: 10, 20 minutes or your usual time ---- */
/* General vs IT & Business focus for the day: spreads days by your balance setting (golden-ratio sequence, so it never clumps). */
function dayTrack(today,balance){const n=daysBetween("2026-01-01",today);return((n*0.6180339887)%1+1)%1<(balance==null?50:balance)/100?"it":"gen"}
function planDay(S,today,minutes,dow,balance,can){
  const base=planSession(S,today,minutes,dow,can),ms=S.missions[today]||{};
  const mq=mistakeQueue(S,today,minutes);
  const steps=[];
  const rvMin=Math.max(2,Math.min(base.review.min,Math.round(minutes*.3)));
  if(base.review.due+base.review.nNew>0||ms.cards)steps.push({key:"cards",go:"cards",title:T("Review words"),detail:ms.cards&&!base.review.due?T("done for today"):T`${base.review.due} due${base.review.nNew?T`, ${base.review.nNew} new`:""}${base.review.waiting?T` · ${base.review.waiting} can wait`:""}`,why:T("each word comes back just before you'd forget it"),min:rvMin});
  if(mq.now.length||ms.fix)steps.push({key:"fix",go:"fix",title:T("Fix your mistakes"),detail:!mq.now.length?T("done for today"):T`${mq.now.length} due for review${mq.waiting?T` · ${mq.waiting} later`:""}`,why:T("past mistakes return until you get them right in new questions"),min:Math.max(2,Math.min(Math.round(minutes*.25),Math.ceil(mq.now.length*.8)))});
  const produceMin=minutes>=20?(minutes>=30?base.produce.min:3):0;
  const used=steps.reduce((a,s)=>a+s.min,0)+produceMin;
  const mainMin=Math.max(minutes<=10?4:6,minutes-used);
  steps.push({key:base.main.mode,go:base.main.mode,title:T(MODE_LABEL[base.main.mode]),detail:"",why:base.main.why.join(T(", and ")),min:mainMin,main:true});
  if(produceMin)steps.push({key:base.produce.mode,go:base.produce.mode==="pron"?"pron":"speak",title:base.produce.mode==="pron"?T("Shadow 3 sentences"):T("Speak for 60 seconds"),detail:base.produce.mode==="pron"?T("Listen, repeat out loud, compare"):T("Out loud, using one new phrase"),why:"",min:produceMin});
  steps.forEach(s=>s.done=!!ms[s.key]);
  const total=steps.reduce((a,s)=>a+s.min,0),doneN=steps.filter(s=>s.done).length;
  return{steps,total,done:doneN,complete:doneN===steps.length,next:steps.find(s=>!s.done)||null,track:dayTrack(today,balance),review:base.review,mistakes:mq};
}
