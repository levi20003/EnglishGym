/* ================= LEARNING LOGIC, part 5: AI feedback, checked before it is saved (pure, tested) ================= */
const TEXT_MAX=6000,FULL_TEXTS=100,FULL_TALKS=80,MAX_TEXTS=500,MAX_TALKS=400,TALK_TURNS=20,AI_LIMIT=40;
const str=(x,n)=>typeof x==="string"?x.trim().slice(0,n||400):"";
const arr=x=>Array.isArray(x)?x:[];
const score10=x=>{const n=Number(x);return isFinite(n)&&x!==null&&x!==""?Math.max(1,Math.min(10,Math.round(n))):null};

/* ---- history: newest entries complete, older ones as a short line, so storage can't grow without end ---- */
const SHORT_KEYS=["rid","d","at","title","k","track","words","score","lvl","errors","unnatural","cats","id","turns","gr","vo","na","fl","ac","voice"];
function shortRecord(r){const o={short:true};for(const k of SHORT_KEYS)if(r[k]!==undefined)o[k]=r[k];return o}
const byNewest=(x,y)=>byDateDesc(x,y)||(y.at||0)-(x.at||0);
function trimRecords(list,full,max){return list.slice().sort(byNewest).slice(0,max).map((r,i)=>i>=full&&r.rid&&!r.short?shortRecord(r):r)}
/* Entries with an id are joined by id (the complete copy wins); entries from earlier versions have none and are compared as before. */
function unionRecords(a,b){
  const m=new Map();for(const r of a.concat(b))if(r.rid){const o=m.get(r.rid);if(!o||(o.short&&!r.short))m.set(r.rid,r)}
  return[...m.values()].concat(unionLists(a.filter(r=>!r.rid),b.filter(r=>!r.rid)));
}

/* ---- Claude's answer: keep only what is usable and really refers to the learner's words ---- */
const flat=s=>String(s||"").toLowerCase().replace(/[’‘`]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g," ").trim();
function quoted(text,q){const a=flat(q).replace(/^["'.… ]+|["'.… ]+$/g,"");return a.length>0&&flat(text).includes(a)}
function cleanIssues(list,text,max){
  const seen=new Set(),out=[];
  for(const x of arr(list)){
    if(!x)continue;
    const original=str(x.original),better=str(x.better||x.corrected),why=str(x.why);
    if(!original||!better||original===better||!quoted(text,original))continue; // a correction of something never written is worthless
    const k=flat(original)+"|"+flat(better);if(seen.has(k))continue;seen.add(k);
    const it={original,better,why,kind:x.kind==="error"?"error":"unnatural",category:normalizeCat(x.category)};if(validRule(x.rule,it.category))it.rule=x.rule;
    out.push(it);
  }
  return out.sort((p,q)=>(p.kind==="error"?0:1)-(q.kind==="error"?0:1)).slice(0,max);
}
function cleanExpressions(list,max){return arr(list).filter(p=>p&&str(p.w)&&str(p.def)).slice(0,max).map(p=>({w:str(p.w,80),hu:str(p.hu,120),def:str(p.def),ex:str(p.ex)}))}
function cleanPractice(list,lvl,max){
  const ids=new Set();
  return arr(list).filter(validItem).map(x=>Object.assign({id:"gen-"+textHash(x.q.trim()),q:x.q.trim(),o:x.o.map(o=>o.trim()),a:x.a,cat:normalizeCat(x.cat),n:str(x.n),lvl,gen:true},validRule(x.rule,x.cat)?{rule:x.rule}:{})).filter(x=>!ids.has(x.id)&&ids.add(x.id)).slice(0,max);
}
function textHash(s){let x=0;for(let i=0;i<s.length;i++)x=(x*31+s.charCodeAt(i))|0;return(x>>>0).toString(36)}
const cleanRecs=l=>arr(l).map(x=>typeof x==="string"?str(x):x&&str(x.do)?str(x.do)+(str(x.example)?" Example: "+str(x.example):""):"").filter(Boolean).slice(0,3);
function cleanWriting(r,text,lvl){
  if(!r||typeof r!=="object"||score10(r.score)==null||!str(r.corrected_version,20))return null;
  const L=String(r.level||"").toUpperCase(),f=r.formality||{};
  return{score:score10(r.score),
    criteria:Object.fromEntries(["grammar","vocabulary","structure","coherence","naturalness","task"].map(k=>[k,score10((r.criteria||{})[k])])),
    lvl:ALL_LEVELS.includes(L)?L:null,conf:["low","medium","high"].includes(r.level_confidence)?r.level_confidence:"low",lvlWhy:str(r.level_reason),
    summary:str(r.summary,800),
    formality:{fit:["too informal","right","too formal"].includes(f.fit)?f.fit:null,note:str(f.note,600)},
    issues:cleanIssues(r.issues,text,14),
    vocab:arr(r.vocabulary).filter(x=>x&&str(x.original)&&str(x.better)&&quoted(text,x.original)).slice(0,4).map(x=>({original:str(x.original),better:str(x.better),why:str(x.why)})),
    recs:cleanRecs(r.recommendations),fixed:str(r.corrected_version,9000),natural:str(r.natural_version,9000),
    ex:cleanExpressions(r.expressions,3),practice:cleanPractice(r.practice,lvl,4)};
}
function cleanTalk(r,said,lvl,voice){
  if(!r||typeof r!=="object"||["grammar","vocabulary","naturalness","fluency"].some(k=>score10(r[k])==null))return null;
  return{gr:score10(r.grammar),vo:score10(r.vocabulary),na:score10(r.naturalness),fl:score10(r.fluency),summary:str(r.summary,800),progress:str(r.progress,600),
    notes:{grammar:str(r.grammar_feedback,600),vocabulary:str(r.vocabulary_feedback,600),naturalness:str(r.naturalness_feedback,600),fluency:str(r.fluency_feedback,600)},
    issues:cleanIssues(r.issues,said,10).filter(x=>!(voice&&x.category==="spelling & punctuation")), // speech recognition writes the spelling, not the learner
    recs:cleanRecs(r.recommendations),ex:cleanExpressions(r.better_expressions,4),practice:cleanPractice(r.practice,lvl,4)};
}

/* ---- feedback becomes learning material in the lists that already exist ---- */
const SOFT_MAX=4;
/* Errors and the most useful unnatural phrases join the mistake list. Returns the ones made before. */
function learnFrom(S,issues,src,today){
  const again=[];let soft=0;
  for(const x of issues){
    if(x.kind!=="error"&&++soft>SOFT_MAX)continue;
    const m=addMistake(S,{cat:x.category,src,q:x.original,yours:x.original,correct:x.better,note:x.why,rule:x.rule,soft:x.kind!=="error"},today);
    if((m.n||1)>1)again.push({original:x.original,better:x.better,n:m.n});
  }
  return again;
}
function addPractice(S,items){const ids=new Set(items.map(x=>x.id));S.genItems=items.concat((S.genItems||[]).filter(x=>!ids.has(x.id))).slice(0,120)}
const countCats=issues=>{const o={};for(const x of issues)if(x.kind==="error")o[x.category]=(o[x.category]||0)+1;return o};
/* The same kind of error in at least two of the last five texts or talks before this one. */
function recurringCats(list,cats){
  const last=list.filter(r=>r.cats).slice(0,5);
  return Object.keys(cats).map(c=>({cat:c,n:last.filter(r=>r.cats[c]).length,of:last.length})).filter(x=>x.n>=2).sort((a,b)=>b.n-a.n);
}
/* Suggested conversation level: your estimate, moved one step by your last results at that level. Only a suggestion. */
function suggestTalkLevel(S,level){
  const T=["B1","B2","C1"];let i=Math.max(0,T.indexOf(level));
  const last=(S.talks||[]).filter(t=>t.gr!=null&&t.lvl===T[i]).slice(0,3);
  if(last.length>=2){const avg=last.reduce((a,t)=>a+(t.gr+t.vo+t.na+t.fl)/4,0)/last.length;if(avg>=8)i++;else if(avg<4.5)i--}
  return T[Math.max(0,Math.min(2,i))];
}
/* Word-by-word comparison: [text, changed] pieces for both versions, line breaks kept. */
function compareTexts(a,b){
  const cut=s=>String(s||"").match(/\n|[^\S\n]+|[^\s]+/g)||[],A=cut(a).filter(x=>!/^[^\S\n]+$/.test(x)),B=cut(b).filter(x=>!/^[^\S\n]+$/.test(x));
  const n=A.length,m=B.length,w=m+1,t=new Uint16Array((n+1)*w);
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)t[i*w+j]=A[i]===B[j]?t[(i+1)*w+j+1]+1:Math.max(t[(i+1)*w+j],t[i*w+j+1]);
  const l=[],r=[];let i=0,j=0;
  while(i<n||j<m){
    if(i<n&&j<m&&A[i]===B[j]){l.push([A[i++],false]);r.push([B[j++],false])}
    else if(j>=m||(i<n&&t[(i+1)*w+j]>=t[i*w+j+1]))l.push([A[i++],true]);
    else r.push([B[j++],true]);
  }
  return{left:l,right:r};
}

/* ---- how often Claude was asked, per day and device ---- */
function aiUsed(S,today){return Object.values((S.ai||{})[today]||{}).reduce((a,n)=>a+n,0)}
function aiCount(S,today,device,by){
  S.ai=S.ai||{};const d=S.ai[today]||(S.ai[today]={});d[device]=Math.max(0,(d[device]||0)+by);
  for(const k of Object.keys(S.ai))if(k<addDays(today,-30))delete S.ai[k];
}
