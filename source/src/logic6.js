/* ================= LEARNING LOGIC, part 6: effort, daily quests, badges (pure, tested) ================= */
/* Everything here measures effort and is counted from practice that is already saved. None of it touches the level estimates. */
const REP_TEXT=15,REP_TALK=15,REP_LISTEN=5,REP_PRON=2;
/* Reps per day: 1 for a card, a question or a repaired mistake; more for work that takes longer. */
function repsByDay(S){
  const r={},add=(d,n)=>{if(d&&n)r[d]=(r[d]||0)+n};
  for(const[d,v]of Object.entries(S.revStats||{}))add(d,v.n||0);
  for(const[d,v]of Object.entries(S.fixStats||{}))add(d,v.n||0);
  for(const c of Object.values(S.cards||{}))add(c.first,1);
  for(const e of S.events||[])add(e.d,1);
  for(const x of S.writings||[])add(x.d,REP_TEXT);
  for(const x of S.talks||[])add(x.d,REP_TALK);
  for(const x of S.listening||[])add(x.d,REP_LISTEN);
  for(const x of S.pron||[])add(x.d,REP_PRON);
  return r;
}
/* Old history is trimmed after a while, so the highest total ever reached is kept. */
function totalReps(S){return Math.max(S.repsTop||0,Object.values(repsByDay(S)).reduce((a,b)=>a+b,0))}
const RANKS=[[0,"Warm-up"],[50,"Starter"],[200,"Regular"],[500,"Committed"],[1200,"Strong"],[2500,"Iron"],[5000,"Steel"],[10000,"Legend"]];
function rankOf(n){let k=0;while(k+1<RANKS.length&&n>=RANKS[k+1][0])k++;const next=RANKS[k+1]||null;return{i:k,name:RANKS[k][1],next:next&&next[1],left:next?next[0]-n:0,part:next?(n-RANKS[k][0])/(next[0]-RANKS[k][0]):1}}

function longestRun(list){let b=0,n=0;for(const e of list){n=e.ok?n+1:0;b=Math.max(b,n)}return b}
function questsFor(S,today,minutes){
  const ev=(S.events||[]).filter(e=>e.d===today&&e.src!=="assessment"),rv=(S.revStats[today]||{}).n||0,first=Object.values(S.cards||{}).filter(c=>c.first===today).length;
  const fixed=((S.fixStats||{})[today]||{}).n||0,canFix=fixed+mistakeQueue(S,today,minutes||45).now.length>=2;
  const kinds=Object.keys((S.missions||{})[today]||{}).length;
  const Q={
    cards:{key:"cards",text:"Go through 8 word cards",have:rv+first,of:8,go:"cards"},
    minutes:{key:"minutes",text:"Practise for 10 minutes",have:(S.activity||{})[today]||0,of:10,go:null},
    right:{key:"right",text:"Get 8 answers right",have:ev.filter(e=>e.ok).length,of:8,go:"quiz"},
    row:{key:"row",text:"Get 4 right in a row",have:longestRun(ev),of:4,go:"quiz"},
    fix:{key:"fix",text:"Repair 2 old mistakes",have:fixed,of:2,go:"fix"},
    voice:{key:"voice",text:"Say 2 sentences out loud",have:(S.pron||[]).filter(x=>x.d===today).length,of:2,go:"pron"},
    kinds:{key:"kinds",text:"Try 2 kinds of practice",have:kinds,of:2,go:"skills"}};
  const n=daysBetween("2026-01-01",today),pick=(a,s)=>a[(((n*s)%a.length)+a.length)%a.length];
  const third=pick(["fix","voice","kinds"],1);
  return[pick(["cards","minutes"],1),pick(["right","row"],1),third==="fix"&&!canFix?"voice":third].map(k=>{const q=Q[k];return Object.assign(q,{have:Math.min(q.have,q.of),done:q.have>=q.of})});
}
/* The surprise: one phrase card you don't have yet. `r` is a random number from 0 to 1. */
function pickPhrase(S,count,r){const have=new Set(Object.values(S.boxes||{})),left=[];for(let i=0;i<count;i++)if(!have.has(i))left.push(i);return left.length?left[Math.min(left.length-1,Math.floor(r*left.length))]:Math.min(count-1,Math.floor(r*count))}

const knownWords=S=>Object.values(S.cards||{}).filter(c=>(c.reps||0)>=2).length;
const BADGES=[
  ["day1","First rep","Practise on one day","bolt",(S,x)=>x.best,1],
  ["s3","Three in a row","Reach a 3-day streak","flame",(S,x)=>x.best,3],
  ["s7","Full week","Reach a 7-day streak","flame",(S,x)=>x.best,7],
  ["s14","Two weeks","Reach a 14-day streak","flame",(S,x)=>x.best,14],
  ["s30","Thirty days","Reach a 30-day streak","flame",(S,x)=>x.best,30],
  ["s100","One hundred","Reach a 100-day streak","flame",(S,x)=>x.best,100],
  ["w25","25 words","Remember 25 words more than once","cards",S=>knownWords(S),25],
  ["w100","100 words","Remember 100 words more than once","cards",S=>knownWords(S),100],
  ["w250","250 words","Remember 250 words more than once","cards",S=>knownWords(S),250],
  ["f5","Repair crew","Fix 5 mistakes for good","weak",S=>(S.mistakes||[]).filter(m=>m.fixedAt&&!m.manual).length,5],
  ["f25","Mechanic","Fix 25 mistakes for good","weak",S=>(S.mistakes||[]).filter(m=>m.fixedAt&&!m.manual).length,25],
  ["t1","Author","Get feedback on a text","write",S=>(S.writings||[]).length,1],
  ["c1","Talker","Finish a conversation","speak",S=>(S.talks||[]).length,1],
  ["p20","Clear voice","Practise 20 sentences out loud","pron",S=>(S.pron||[]).length,20],
  ["a5","All-rounder","Test all five skills","progress",S=>Object.keys(S.skills||{}).length,5],
  ["b7","Collector","Find 7 phrase cards","gift",S=>new Set(Object.values(S.boxes||{})).size,7]
];
function badgeList(S,today){const x={best:streakInfo(S,today).best};return BADGES.map(([id,name,how,ic,f,of])=>{const have=Math.min(of,f(S,x));return{id,name,how,ic,have,of,got:(S.badges||{})[id]||null,due:have>=of}})}
/* Marks what was newly earned; a badge is never taken away again. */
function grantBadges(S,today){const fresh=badgeList(S,today).filter(b=>b.due&&!b.got);if(fresh.length){S.badges=S.badges||{};fresh.forEach(b=>{S.badges[b.id]=today})}return fresh}
