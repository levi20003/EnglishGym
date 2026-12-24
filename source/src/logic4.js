/* ================= LEARNING LOGIC, part 4: safe saving, real practice time (pure, tested) ================= */
/* The state stays v:2 on purpose: older app versions rebuild (and so erase) history for any other number. `sv` marks the save format. */
const SAVE_FORMAT=6,DOC_LIMIT=225000; // an account document holds 256 KiB; stay clearly below it
const utf8Len=s=>{let n=0;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);n+=c<128?1:c<2048?2:(c>=0xD800&&c<0xDC00)?(i++,4):3}return n};

/* ---- merging two copies of the same progress (two devices, or browser + account) ----
   Nothing is ever replaced blindly: lists are joined, and for one card the most recently reviewed copy wins. */
function unionLists(a,b){ // keeps genuine repeats inside one copy, doesn't double what both copies have
  const left=new Map();for(const x of a){const k=JSON.stringify(x);left.set(k,(left.get(k)||0)+1)}
  const out=a.slice();
  for(const x of b){const k=JSON.stringify(x),n=left.get(k)||0;if(n)left.set(k,n-1);else out.push(x)}
  return out;
}
function unionById(a,b){const ids=new Set(a.map(x=>x.id));return a.concat(b.filter(x=>!ids.has(x.id)))}
const byDateAsc=(x,y)=>(x.d||"")<(y.d||"")?-1:(x.d||"")>(y.d||"")?1:0,byDateDesc=(x,y)=>byDateAsc(y,x);
function newerCard(a,b){
  if(!a||!b)return a||b;
  const la=a.last||"",lb=b.last||"";
  const w=la!==lb?(la>lb?a:b):((b.reps||0)+(b.lapses||0)>(a.reps||0)+(a.lapses||0)?b:a),o=w===a?b:a;
  const first=[a.first,b.first].filter(Boolean).sort()[0];
  return first&&w.first!==first?Object.assign({},w,{first}):(o.first&&!w.first?Object.assign({},w,{first:o.first}):w);
}
function mergeMistake(a,b){
  const na=a.n||1,nb=b.n||1;
  const seen=[...new Set((a.seen||[a.d]).concat(b.seen||[b.d]))].sort().slice(-20);
  let w=na>=nb?a:b;const o=w===a?b:a,out=Object.assign({},o,w);
  if(na===nb){ // same history of errors: join the correct uses
    const keys=new Set((a.uses||[]).map(u=>u.d+"|"+u.qid));
    out.uses=(a.uses||[]).concat((b.uses||[]).filter(u=>!keys.has(u.d+"|"+u.qid)));
    out.fixedAt=a.fixedAt||b.fixedAt||null;if(a.proof||b.proof)out.proof=a.proof||b.proof;
    const ra=a.rv||{},rb=b.rv||{};out.rv=(rb.last||"")>(ra.last||"")?b.rv:(a.rv||b.rv);
  }
  if(a.seen||b.seen)out.seen=seen;
  return out;
}
function mergeMap(a,b,pick){const out=Object.assign({},a||{});for(const[k,v]of Object.entries(b||{}))out[k]=k in out?pick(out[k],v):v;return out}
const moreReviews=(x,y)=>(y.n||0)>(x.n||0)?y:x;
/* prefs = {name:[value, time it was chosen]}: setting by setting, the latest choice wins. */
function mergePrefs(a,b){return mergeMap(a,b,(x,y)=>(y[1]||0)>(x[1]||0)?y:x)}
function mergeStates(a,b,opts){
  if(!a)return b;if(!b)return a;
  if(!(opts&&opts.joinAll)&&(a.resetAt||0)!==(b.resetAt||0))return(a.resetAt||0)>(b.resetAt||0)?a:b; // "Replace" on import was a deliberate choice
  const newer=(b.savedAt||0)>(a.savedAt||0)?b:a,older=newer===a?b:a;
  const out=Object.assign({},older,newer);
  out.v=2;out.savedAt=Math.max(a.savedAt||0,b.savedAt||0);out.resetAt=Math.max(a.resetAt||0,b.resetAt||0);
  out.profile=newer.profile||older.profile||null;
  if(a.prefs||b.prefs)out.prefs=mergePrefs(a.prefs||{},b.prefs||{});
  out.started=[a.started,b.started].filter(Boolean).sort()[0]||null;
  out.timerFrom=[a.timerFrom,b.timerFrom].filter(Boolean).sort()[0]||null;
  out.gone=mergeMap(a.gone,b.gone,(x,y)=>x>y?x:y);
  out.cards=mergeMap(a.cards,b.cards,newerCard);
  out.custom=unionById(a.custom||[],b.custom||[]);
  const mb=new Map((b.mistakes||[]).map(m=>[m.id,m])),seenIds=new Set();
  const ms=(a.mistakes||[]).map(m=>{seenIds.add(m.id);return mb.has(m.id)?mergeMistake(m,mb.get(m.id)):m}).concat((b.mistakes||[]).filter(m=>!seenIds.has(m.id)));
  out.mistakes=ms.filter(m=>!out.gone[m.id]).sort(byDateDesc);
  out.events=unionLists(a.events||[],b.events||[]).sort(byDateAsc).slice(-EVENT_CAP);
  if(a.reviews||b.reviews)out.reviews=unionLists(a.reviews||[],b.reviews||[]).sort(byDateAsc).slice(-REVIEW_CAP);
  if(a.strictFrom||b.strictFrom)out.strictFrom=[a.strictFrom,b.strictFrom].filter(Boolean).sort()[0];
  // "Time today": the latest choice counts; a copy that never had one must not clear it
  const pa=a.planMinAt||0,pb=b.planMinAt||0;out.planMin=pa!==pb?(pa>pb?a:b).planMin:(newer.planMin||older.planMin||null);if(pa||pb)out.planMinAt=Math.max(pa,pb);
  out.writings=trimRecords(unionRecords(a.writings||[],b.writings||[]),FULL_TEXTS,MAX_TEXTS);
  out.talks=trimRecords(unionRecords(a.talks||[],b.talks||[]),FULL_TALKS,MAX_TALKS);
  if(a.repsTop||b.repsTop)out.repsTop=Math.max(a.repsTop||0,b.repsTop||0);
  if(a.badges||b.badges)out.badges=mergeMap(a.badges,b.badges,(x,y)=>x<y?x:y);
  if(a.boxes||b.boxes)out.boxes=mergeMap(a.boxes,b.boxes,Math.min); // the same answer whichever copy is asked first
  if(a.ai||b.ai)out.ai=mergeMap(a.ai,b.ai,(x,y)=>mergeMap(x,y,Math.max));
  for(const[k,cap]of[["listening",200],["pron",300]])out[k]=unionLists(a[k]||[],b[k]||[]).sort(byDateDesc).slice(0,cap);
  for(const k of["tests","assess"])out[k]=unionLists(a[k]||[],b[k]||[]).sort(byDateAsc);
  out.skills={};for(const r of out.assess)out.skills[r.skill]=r;
  out.skills=mergeMap(mergeMap(a.skills,b.skills,(x,y)=>(y.d||"")>(x.d||"")?y:x),out.skills,(x,y)=>(y.d||"")>=(x.d||"")?y:x);
  out.genItems=unionById(a.genItems||[],b.genItems||[]).slice(0,120);
  if(a.listenGen||b.listenGen)out.listenGen=unionById(a.listenGen||[],b.listenGen||[]).slice(0,30);
  out.revStats=mergeMap(a.revStats,b.revStats,moreReviews);
  out.fixStats=mergeMap(a.fixStats,b.fixStats,moreReviews);
  out.missions=mergeMap(a.missions,b.missions,(x,y)=>Object.assign({},x,y));
  out.time=mergeMap(a.time,b.time,(x,y)=>({base:Math.max(x.base||0,y.base||0),dev:mergeMap(x.dev,y.dev,(p,q)=>mergeMap(p,q,Math.max))}));
  out.activity=mergeMap(a.activity,b.activity,Math.max);
  for(const d of Object.keys(out.time))out.activity[d]=minutesOf(out.time[d]);
  return out;
}

const hasProgress=S=>!!S&&(!!S.profile||["cards","activity"].some(k=>Object.keys(S[k]||{}).length)||["mistakes","events","writings","assess","custom","talks"].some(k=>(S[k]||[]).length));

/* ---- the account copy is split into small documents so it can never outgrow one ---- */
function chunkList(name,list,limit){
  if(list.length<2||utf8Len(JSON.stringify({json:JSON.stringify(list)}))<=limit)return[[name,list]];
  const mid=Math.ceil(list.length/2);
  return chunkList(name+"a",list.slice(0,mid),limit).concat(chunkList(name+"b",list.slice(mid),limit));
}
function splitState(S,limit){
  limit=limit||DOC_LIMIT;
  const core=Object.assign({},S),parts={};
  const put=(name,list)=>{if(list&&list.length)for(const[n,l]of chunkList("p-"+name,list,limit))parts[n]=l};
  for(const[key,name]of[["events","events"],["mistakes","mistakes"],["writings","texts"],["reviews","reviews"]]){
    if(!S[key])continue;
    const by={};for(const x of S[key]||[]){const m=String(x.d||"").slice(0,7)||"none";(by[m]=by[m]||[]).push(x)}
    for(const m of Object.keys(by))put(name+"."+m+".",by[m]);
    core[key]=[];
  }
  for(const k of["custom","talks","listening","pron","tests","genItems","listenGen"]){if(S[k]){put(k+".",S[k]);core[k]=[]}}
  if(utf8Len(JSON.stringify({json:JSON.stringify(core)}))>limit){put("cards.",Object.entries(S.cards));core.cards={}}
  return{core,parts};
}
const PART_KEYS={events:"events",reviews:"reviews",mistakes:"mistakes",texts:"writings",custom:"custom",talks:"talks",listening:"listening",pron:"pron",tests:"tests",genItems:"genItems",listenGen:"listenGen"};
function joinState(core,parts){
  const S=Object.assign({},core);
  for(const n of Object.keys(parts).sort()){
    const kind=n.slice(2).split(".")[0],list=parts[n]||[];
    if(kind==="cards"){S.cards=Object.assign({},S.cards,Object.fromEntries(list));continue}
    const key=PART_KEYS[kind];if(key)S[key]=(S[key]||[]).concat(list);
  }
  S.events=(S.events||[]).slice().sort(byDateAsc);
  if(S.reviews)S.reviews=S.reviews.slice().sort(byDateAsc);
  S.mistakes=(S.mistakes||[]).slice().sort(byDateDesc);
  for(const k of["writings","talks"])S[k]=(S[k]||[]).slice().sort(byNewest);
  return S;
}

/* ---- real practice time: seconds per day, per device, per activity ---- */
function secondsOf(t){let n=0;for(const dev of Object.values((t&&t.dev)||{}))for(const s of Object.values(dev))n+=s;return n}
function minutesOf(t){return(t.base||0)+Math.round(secondsOf(t)/60)}
function addSeconds(S,today,device,kind,sec){
  S.time=S.time||{};if(!S.timerFrom)S.timerFrom=today;
  const t=S.time[today]||(S.time[today]={base:S.activity[today]||0,dev:{}});
  const dv=t.dev[device]||(t.dev[device]={});dv[kind]=Math.round((dv[kind]||0)+sec);
  S.activity[today]=minutesOf(t);
}
function daysActive(S,today){let n=0;for(let k=0;k<7;k++)if(isActive(S,addDays(today,-k)))n++;return n}
