/* ================= APP ================= */
function today(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
let S=defaultState();
let sample=null,dict=null,tts=null,downloads=null;
const STANDALONE=!!window.EG_STANDALONE,CLAUDE_URL="https://claude.ai/artifact/VuYbGGJVvynT2938BzDKqA";
function needsClaude(what){return STANDALONE?h("span",{class:"small muted"},T`${what||T("This")} needs Claude, so it only works in the Claude version. `,h("a",{href:CLAUDE_URL,target:"_blank",rel:"noopener"},T("Open the Claude version"))):h("span",{class:"small muted"},T`${what||T("This")} needs Claude, which isn't available in this view.`)}
/* An activity is finished. Minutes come from the practice timer (ui5.js), not from a fixed guess. */
function finishActivity(kind){const d=today();S.missions[d]=S.missions[d]||{};S.missions[d][kind]=true;save();renderHeader()}
const DEFAULT_PROFILE={name:STANDALONE?"":"Paulik",level:"B1",minutes:45,goals:["Job interviews","Speaking confidently","Business emails"],interests:["Software and AI","IT support and networking","Databases","Cybersecurity","Business and investing","Gaming (GTA 6)","Sport","Travel","Film and series"],balance:50,weekDays:5};
const P=()=>Object.assign({},DEFAULT_PROFILE,S.profile||{});
const overall=()=>overallEstimate(S.skills);
/* The level of the material: the skill's own result where there is one ("grammar", "listening"…), else the overall estimate. */
function contentLevel(skill){const o=overall();return skillLevel(S,skill||"",(o&&o.level)||P().level||"B1")}
const cIdx=skill=>lvlIdx(contentLevel(skill));
/* practice difficulty: your grammar and vocabulary level, nudged one step by recent accuracy (A2..C1) */
const practiceIdx=()=>Math.min(lvlIdx("C1"),Math.max(lvlIdx("A2"),cIdx("grammar")+difficultyShift(S,today()).shift));
const tgtRet=()=>targetRetention(S.revStats,today()).target;
const learnCount=()=>Object.values(S.cards).filter(c=>cardStatus(c)==="learning").length;

/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const EN_CLASS=/(^| )(word|ex|opt|reading|pron-s|mono-mark|cmptext|msg)( |$)/; // English material inside a Hungarian page, for screen readers and spelling checks
/* A question is English material, except when it is really an instruction ("Which sentence is correct?"). */
function qText(q){q=String(q||"");const f="Which fits? ";return q.startsWith(f)?T("Which fits?")+" "+q.slice(f.length):TX(q)}
const qHead=(q,cls)=>h("h2",{class:cls||null,lang:LANG!=="en"&&qText(q)===q?"en":null},qText(q));
/* The Hungarian meaning comes first; the English definition opens on a tap. */
const defBox=c=>c.hu&&LANG==="hu"?h("details",{class:"endef"},h("summary",{},T("Definition in English")),h("div",{class:"def",lang:"en"},c.def)):h("div",{class:"def"},c.def);
const inEnglish=s=>LANG==="en"||TX(s)===s?null:h("details",{class:"endef"},h("summary",{},T("Show it in English")),h("p",{lang:"en"},s));
function h(tag,attrs={},...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs||{})){if(k==="class")e.className=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(k,v===true?"":v)}if(LANG!=="en"&&(tag==="del"||tag==="ins"||(attrs&&EN_CLASS.test(attrs.class||""))))e.setAttribute("lang","en");if((tag==="input"||tag==="textarea")&&attrs&&attrs.placeholder&&!attrs["aria-label"])e.setAttribute("aria-label",attrs.placeholder);for(const k of kids.flat()){if(k==null||k===false)continue;e.append(k.nodeType?k:document.createTextNode(String(k)))}return e}
function toast(t){const e=$("#toast");e.textContent=t;e.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>e.hidden=true,2600)}
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function allCards(){return DECK.concat(S.custom.map(c=>Object.assign({cat:"word",hu:"",track:"gen",lvl:"B1"},c)))}
function speakBtn(text,label){if(!tts)return null;return h("button",{class:"speak",type:"button",onclick:()=>{tts.speak(text,{language:"en"}).catch(()=>{})}},label||T("listen"))}
function stat(v,l,sub){return h("div",{class:"stat"},h("b",{},v),h("span",{},l),sub?h("span",{class:"sub"},sub):null)}
const pct=x=>x==null?"–":Math.round(x*100)+"%";
const STATUS_CLASS={"weak":"bad","recurring":"warn","developing":"","improving":"good","strong":"good","not enough data":""};
function chip(text,cls){return h("span",{class:"chip "+(cls||"")},TX(text))}

/* Lays out the answers in a new random order. pick(k,button,buttons) gets the answer's own number; buttons are listed by that number too. */
function answerButtons(q,pick,attrs){
  const box=h("div",{class:"opts"}),btns=[];
  for(const k of optOrder(q.o.length)){btns[k]=h("button",Object.assign({class:"opt","data-k":k,onclick:()=>pick(k,btns[k],btns)},attrs?attrs(k):{}),q.o[k]);box.append(btns[k])}
  return box;
}
const ruleName=m=>m.rule&&RULES[m.rule]?T(RULES[m.rule][0]):T(m.cat);
/* ---------- answer handling (shared by quiz, practice, generated items) ---------- */
function handleAnswer(q,chosen,src){
  const ok=chosen===q.a,d=today(),qid=q.id||null;
  recordEvent(S,q.cat,ok,src,qid,d);
  let note="";
  if(ok){const m=creditCorrect(S,q.cat,qid,d,q.rule);if(m)note=isMastered(m)?T`That fixed one of your mistakes: ${ruleName(m)}.`:T`Counts toward fixing a mistake: ${ruleName(m)} (${proofCount(m)}/3).`}
  else addMistake(S,{cat:q.cat,src,qid,q:q.q,yours:q.o[chosen],correct:q.o[q.a],note:q.n||"",rule:q.rule},d);
  save();return{ok,note};
}
/* The bar grows from where it was on the last question. */
function bar(i,n){return h("div",{class:"progressbar"},h("i",{style:`--from:${Math.max(0,i-1)/n*100}%;width:${i/n*100}%`}))}
function runMCQ(panel,qs,src,title,onDone){
  let i=0,score=0,answered=false,run=0;
  function draw(){
    panel.innerHTML="";
    if(i>=qs.length){onDone(score);return}
    const q=qs[i];
    panel.append(h("div",{class:"row"},h("span",{class:"eyebrow"},T`${title} · ${i+1} of ${qs.length}`),h("span",{class:"tag"},T(q.cat))),bar(i,qs.length),qHead(q.q,"ask"));
    const fb=h("div",{class:"answer","aria-live":"polite"});
    const opts=answerButtons(q,(k,b,btns)=>{if(answered)return;answered=true;const r=handleAnswer(q,k,src);btns[q.a].classList.add("right");
      if(r.ok){score++;run++;Fx.right(run);fb.append(h("p",{class:"good-t"},T("Correct. ")+TX(q.n||"")));if(run>=3)fb.append(h("p",{class:"combo"},icon("flame"),T`${run} in a row`))}else{run=0;Fx.wrong();btns[k].classList.add("wrong");fb.append(h("p",{class:"bad-t"},T("Not quite. ")+TX(q.n||"")))}
      if(r.note)fb.append(h("p",{class:"small muted"},r.note));
      const nb=h("button",{class:"btn primary",style:"margin-top:10px",onclick:()=>{i++;answered=false;draw()}},i+1<qs.length?T("Next"):T("See result"));fb.append(nb);nb.focus()});
    panel.append(opts,fb);
  }
  draw();
}

/* ---------- interface language ---------- */
const pref=k=>S.prefs&&S.prefs[k]?S.prefs[k][0]:null;
function setPref(k,v){S.prefs=Object.assign({},S.prefs,{[k]:[v,Date.now()]});save()}
/* Shows everything in LANG: the fixed parts of the page, then the present screen. */
function paintLang(){
  document.documentElement.lang=LANG;try{localStorage.setItem("eg-lang",LANG)}catch(e){}
  document.querySelectorAll("[data-t]").forEach(e=>e.textContent=T(e.dataset.t));document.querySelectorAll("[data-tl]").forEach(e=>e.setAttribute("aria-label",T(e.dataset.tl)));
  $("#tabs").innerHTML="";const bar=$("#savebar");if(bar)bar.dataset.k="?";paintSync();
  try{if(window.EGAndroid&&EGAndroid.setLang)EGAndroid.setLang(LANG)}catch(e){}
  if(window.EG_APP&&EG_APP.onpaint)EG_APP.onpaint();
}
function setLang(l){if(!LANGS.some(x=>x[0]===l))return;LANG=l;setPref("lang",l);paintLang();render()}
/* A choice saved with the progress (another device, an imported file) counts here too. */
function syncLang(){const l=pref("lang");if(l&&l!==LANG&&LANGS.some(x=>x[0]===l)){LANG=l;paintLang()}}
function langPanel(){
  return h("div",{class:"panel",id:"langPanel"},h("h3",{},LANG==="en"?"Language / Nyelv":"Nyelv / Language"),h("p",{class:"small muted"},T("The language of menus, instructions and explanations. The English you practise stays English.")),
    h("div",{class:"lenpick",role:"group","aria-label":T("Language")},LANGS.map(([k,l])=>h("button",{type:"button",lang:k,class:"chipbtn"+(k===LANG?" on":""),"aria-pressed":String(k===LANG),onclick:()=>{if(k!==LANG)setLang(k)}},l))));
}

/* ---------- navigation ---------- */
const VIEW_LABEL={today:"Today",learn:"Overview",cards:"Flashcards",quiz:"Quiz",listen:"Listening",weak:"Weak spots",skills:"Overview",write:"Writing",speak:"Speaking",pron:"Pronunciation",progress:"Results",assess:"Assessment",profile:"Profile"};
/* Five sections; view names (and their # links) are the same as in earlier versions. */
const GROUPS=[["today","Today",["today"]],["learn","Learn",["learn","cards","quiz","listen","weak"]],["skills","Practise",["skills","write","speak","pron"]],["progress","Progress",["progress","assess"]],["profile","Profile",["profile"]]];
const PARENT={practice:"weak",fix:"weak"}; // screens reached from another one
const ICONS={today:"M4 5h16v15H4zM4 10h16M8 3v4M16 3v4",learn:"M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14",skills:"M4 5h16v11H9l-5 4z",progress:"M4 20h16M7 17v-6M12 17V5M17 17v-9",profile:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6"};
const isView=v=>v in VIEW_LABEL||v in PARENT;
let view="today",touched=false;
document.addEventListener("input",e=>{if($("#main").contains(e.target))touched=true},true);
document.addEventListener("click",e=>{if($("#main").contains(e.target))touched=true},true);
function go(v){stopAudio();view=v;try{history.replaceState(null,"","#"+v)}catch(e){}render();$("#main").focus({preventScroll:true})}
function icon(k){const s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");const p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("d",ICONS[k]);s.append(p);return s}
function renderTabs(){
  const cur=PARENT[view]||view,g=GROUPS.find(x=>x[2].includes(cur))||GROUPS[0],t=$("#tabs"),b=$("#subtabs");b.innerHTML="";
  if(!t.children.length){ // built once, so the marker can slide from one section to the next
    const bg=h("i",{});bg.innerHTML='<svg viewBox="0 0 92 66"><path d="M0 0C14 0 13 14 18 22c5 9 15 15 28 15s23-6 28-15C79 14 78 0 92 0v66H0z"/></svg>';
    t.append(h("span",{class:"navbg","aria-hidden":"true"},bg),h("span",{class:"navball","aria-hidden":"true"}));
    for(const[k,l]of GROUPS)t.append(h("button",{"data-k":k,onclick:()=>go(k)},icon(k),h("span",{},T(l))));
  }
  t.style.setProperty("--i",GROUPS.indexOf(g));
  for(const e of t.querySelectorAll("button")){const k=e.dataset.k;if(k===g[0])e.setAttribute("aria-current",k===cur?"page":"true");else e.removeAttribute("aria-current")}
  b.hidden=g[2].length<2;
  if(!b.hidden)for(const v of g[2])b.append(h("button",{"aria-current":v===cur?"page":null,onclick:()=>go(v)},T(VIEW_LABEL[v])));
}
/* Redraw after something arrived in the background, but never while the person is in the middle of something. */
function softRender(){renderHeader();if(!touched){const y=window.scrollY;render();window.scrollTo(0,y)}}
function renderHeader(){
  const o=overall(),st=streakInfo(S,today()),wd=daysActive(S,today()),e=$("#hdrStreak");
  const lv=$("#hdrLevel"),long=t=>h("span",{class:"long"},t);lv.innerHTML="";lv.className="pill lvl"+(o?"":" none");lv.append(...(o?[long(T("Est. ")),o.level,o.provisional?long(T(" (provisional)")):""]:[T("Level not assessed")]));
  e.innerHTML="";e.className="pill fire"+(st.todayDone?" lit":"");
  e.append(icon("flame"),h("span",{},...(st.current?[h("b",{},String(st.current)),h("span",{class:"long"},T`-day streak${st.atRisk?T(" (practise today)"):""}`)]:[h("b",{},wd+"/7"),h("span",{class:"long"},T(" days this week"))])));
}
function render(){touched=false;renderTabs();renderHeader();const m=$("#main");m.innerHTML="";(VIEWS[view]||VIEWS.today)(m);window.scrollTo({top:0});repMark={n:totalReps(S),q:questsToday().filter(q=>q.done).length}}

const VIEWS={
cards(m){
  const p=P();
  const dq=dueQueue(S.cards,allCards(),today(),p.minutes);
  let queue=dq.now.concat(newCards(newAllowance(dq.total,learnCount(),p.minutes))),i=0,shown=false,done=0,typed=null;
  const tr=targetRetention(S.revStats,today());
  const panel=h("div",{class:"panel"});m.append(panel);
  m.append(h("p",{class:"small muted"},T`Each word is scheduled for the day you're predicted to still remember it with ${Math.round(tr.target*100)}% probability.${tr.recall!=null?T` Your recall over the last 2 weeks: ${pct(tr.recall)}${tr.why==="low"?T(", so reviews come a bit sooner."):tr.why==="high"?T(", so reviews are spaced a bit further apart."):"."}`:""}`));
  function prodMode(c){const s=S.cards[c.id];return s&&s.reps>=2&&((c.id.length+today().charCodeAt(9))%2===0)}
  function draw(){
    panel.innerHTML="";
    if(i>=queue.length){
      panel.append(h("h2",{},done?T("Session done"):T("Nothing due right now")),h("p",{class:"muted"},done?T`You reviewed ${done} cards.${dq.waiting?T` ${dq.waiting} older reviews will come tomorrow; that is on purpose.`:T(" Come back tomorrow for the next batch.")}`:T("All reviews are done for today.")));
      if(done)finishActivity("cards");
      const extra=newCards(5);
      panel.append(h("div",{class:"row"},extra.length&&newAllowance(0,learnCount(),p.minutes)>0?h("button",{class:"btn",onclick:()=>{queue=extra;i=0;done=0;draw()}},T("Learn 5 more")):null,h("button",{class:"btn",onclick:()=>go("today")},T("Back to today"))));
      const mqd=mistakeQueue(S,today(),P().minutes).now.length;
      if(mqd)panel.append(h("p",{class:"note"},T`${mqd} of your past mistakes are due for review. `,h("button",{class:"btn ghost",onclick:()=>go("fix")},T("Review them"))));
      if(learnCount()>=25)panel.append(h("p",{class:"note"},T`You have ${learnCount()} cards still in the learning stage, so new cards are limited until they settle.`));
      return;
    }
    const c=queue[i],st=S.cards[c.id],isNew=!st,prod=prodMode(c);
    panel.append(h("div",{class:"row"},h("span",{class:"eyebrow"},T`Card ${i+1} of ${queue.length}`),h("span",{class:"tag "+(c.track==="it"?"it":"gen")},c.track==="it"?T("IT & Business"):T("General")),h("span",{class:"tag"},T(c.cat)),h("span",{class:"tag"},c.lvl),chip(cardStatus(st))),
      bar(i,queue.length));
    const card=h("div",{class:"card wordcard"+(shown?" turned":"")});
    if(prod){
      card.append(h("div",{class:"eyebrow"},T("Say or type the English")),h("div",{class:"def"},c.hu||c.def),c.hu?defBox(c):"",h("div",{class:"ex"},"“"+blankOut(c.ex,c.w)+"”"));
      if(!shown){const inp=h("input",{type:"text",id:"prodIn",placeholder:T("English expression"),autocomplete:"off"});card.append(inp);setTimeout(()=>inp.focus(),0);
        inp.addEventListener("keydown",e=>{if(e.key==="Enter"){typed=checkTyped(inp.value,c.w);shown=true;draw()}});}
    }else{
      card.append(h("div",{class:"word"},c.w),speakBtn(c.w)||"");
    }
    if(shown){
      if(prod)card.append(h("div",{class:"word"},c.w),typed?h("p",{class:typed==="exact"||typed==="close"?"good-t":"bad-t"},typed==="exact"?T("Correct."):typed==="close"?T("Almost: check the spelling."):typed==="empty"?T("Recalled in your head? Rate honestly."):T("Not this time.")):"");
      else card.append(c.hu?h("div",{class:"def"},h("b",{},c.hu)):"",defBox(c));
      card.append(h("div",{class:"ex"},"“"+c.ex+"”"),speakBtn(c.ex,T("listen to the sentence"))||"");
      const extra=[c.syn?T`Similar: ${c.syn}`:null,c.ant?T`Opposite: ${c.ant}`:null].filter(Boolean).join(" · ");
      if(extra)card.append(h("div",{class:"small muted"},extra));
      if(c.note)card.append(h("div",{class:"small warn-t"},TX(c.note)));
    }
    panel.append(card);
    if(!shown)panel.append(h("button",{class:"btn primary",onclick:()=>{if(prod){const inp=$("#prodIn");typed=checkTyped(inp&&inp.value,c.w)}shown=true;draw()}},prod?T("Check"):T("Show meaning")),h("p",{class:"muted small"},prod?T("Production practice: recall the English yourself before you look."):T("Say the meaning out loud first, or make your own sentence with it.")));
    else{
      const names=["Again","Hard","Good","Easy"],cls=["again","","","easy"];
      panel.append(h("div",{class:"rate"},names.map((n,k)=>h("button",{class:"btn "+cls[k],onclick:()=>{
        reviewCard(S,c.id,k,today());if(k)Fx.right(0);else Fx.buzz(18);
        if(k===0)queue.push(c);i++;done++;shown=false;typed=null;save();draw()}},T(n),h("small",{},nextLabel(st,k))))));
    }
  }
  draw();
  m.append(deckPanel(),addCardPanel());
},
quiz(m){
  const L=practiceIdx(),d=today(),ds=difficultyShift(S,d);
  if(ds.shift)m.append(h("p",{class:"note"},T`Practice difficulty: ${ALL_LEVELS[L]}. ${ds.shift>0?T("Raised"):T("Lowered")} one step because you got ${pct(ds.acc)} of your last ${ds.n} questions right. Your level estimate doesn't change from this.`));
  const tg=targetedItems(S,GRAMMAR,d,4,L).items;
  const rest=shuffle(GRAMMAR.filter(q=>!tg.includes(q)&&Math.abs(lvlIdx(q.lvl)-L)<=1)).slice(0,8-tg.length);
  const qs=shuffle(tg.concat(rest).concat(vocabQuestions(2)));
  const panel=h("div",{class:"panel"});m.append(panel);
  runMCQ(panel,qs,"quiz",T("Quiz"),score=>{finishActivity("quiz");S.tests.push({d,kind:"quiz",score,of:qs.length});save();
    panel.append(h("div",{class:"eyebrow"},T("Quiz result")),h("div",{class:"score"},`${score} / ${qs.length}`),h("p",{class:"muted"},tg.length?T`${tg.length} questions targeted your weak spots. Wrong answers went to your mistake list.`:T("Wrong answers went to your mistake list.")),h("div",{class:"row"},h("button",{class:"btn primary",onclick:()=>go("quiz")},T("New quiz")),h("button",{class:"btn",onclick:()=>go("weak")},T("See weak spots"))))});
},
weak(m){
  const d=today(),prof=weaknessProfile(S,d);
  const open=S.mistakes.filter(x=>!isMastered(x));
  m.append(h("div",{class:"panel"},h("div",{class:"eyebrow"},T("Weak spots")),h("h1",{},prof.length?T("Your mistake profile"):T("No data yet")),
    h("p",{class:"muted small"},T("Built from quizzes, practice, writing and speaking feedback over the last 4 weeks. A mistake counts as fixed only after 3 different questions on the same rule, on at least 2 days, and one of them is the question you missed.")),
    prof.length?h("div",{class:"tablewrap"},h("table",{},h("thead",{},h("tr",{},h("th",{},T("Area")),h("th",{},T("Status")),h("th",{},T("Accuracy, 4 wks")),h("th",{},T("Errors, 4 wks")),h("th",{},T("Open|col")))),h("tbody",{},prof.map(c=>h("tr",{},h("td",{},T(c.cat)),h("td",{},chip(c.status,STATUS_CLASS[c.status])),h("td",{class:"num"},pct(c.acc)+(c.accPrev!=null?T` (was ${pct(c.accPrev)})`:"")),h("td",{class:"num"},c.err28),h("td",{class:"num"},c.open)))))):h("p",{class:"muted"},T("Take a quiz or get writing feedback, and your weak spots will appear here.")),
    h("div",{class:"row"},h("button",{class:"btn primary",disabled:!open.length,onclick:()=>go("practice")},T("Practise my weak spots")),(n=>n?h("button",{class:"btn",onclick:()=>go("fix")},T`Review due mistakes (${n})`):null)(mistakeQueue(S,d,P().minutes).total),open.length?h("span",{class:"small muted"},T`${open.length} open mistakes`):null)));
  const byCat={};open.forEach(x=>(byCat[x.cat]=byCat[x.cat]||[]).push(x));
  for(const c of prof.filter(c=>byCat[c.cat])){
    m.append(h("details",{class:"panel"},h("summary",{},h("b",{},T(c.cat)),T` · ${byCat[c.cat].length} open`),byCat[c.cat].slice(0,30).map(x=>h("div",{class:"corr"},
      h("div",{},x.src==="quiz"||x.src==="practice"?h("span",{},qText(x.q)+" "):null,h("del",{},x.yours)," → ",h("ins",{},x.correct)),
      h("div",{class:"row"},h("span",{class:"small muted",style:"flex:1"},[TX(x.note),x.rule?ruleName(x):null,T(x.src),x.d,(x.n||1)>1?T`made ${x.n} times, last on ${lastSeen(x)}`:null,T`${proofCount(x)}/3 correct uses`].filter(Boolean).join(" · ")),h("button",{class:"btn ghost",onclick:()=>{S.mistakes=S.mistakes.filter(y=>y!==x);(S.gone=S.gone||{})[x.id]=d;save();render()}},T("Not a mistake")))))));
  }
  const proven=S.mistakes.filter(isProven).length,practised=S.mistakes.filter(isPractised).length;
  if(proven)m.append(h("p",{class:"muted small"},T`${proven} mistakes fixed so far.`));if(practised)m.append(h("p",{class:"muted small"},T`${practised} more were practised: decided by topic, not by the exact rule.`));
},
practice(m){
  const d=today(),tg=targetedItems(S,GRAMMAR.concat(S.genItems),d,8,practiceIdx());
  const panel=h("div",{class:"panel"});m.append(panel);
  const gen=async()=>{
    if(!sample){toast(STANDALONE?T("Fresh questions need Claude. Use the Claude version (link in Profile)."):T("Claude is not available in this view."));return}
    const cats=(tg.cats.length?tg.cats:weaknessProfile(S,d).slice(0,2).map(c=>c.cat)).slice(0,2);
    panel.innerHTML="";const w=aiWait(T`Claude is writing fresh questions on ${cats.map(c=>T(c)).join(T(" and "))}…`);panel.append(w.el);
    try{
      const ex=S.mistakes.filter(x=>cats.includes(x.cat)&&!isMastered(x)).slice(0,6).map(x=>`- wrote "${x.yours}" instead of "${x.correct}"`).join("\n");
      const r=await askClaude(`Write 8 multiple-choice English practice questions for a Hungarian learner at CEFR ${contentLevel("grammar")}, targeting these error categories: ${cats.join(", ")}.
Recent mistakes by this learner:\n${ex||"(none recorded)"}
Use new, natural, contemporary sentences in varied contexts (IT support, databases, networking, business, gaming, sport, travel, daily life). Each question has one gap shown as ___ and exactly 4 options with exactly one correct answer. Do not reuse the learner's sentences.
Return ONLY a JSON array of {"q":"sentence with ___","o":["","","",""],"a":index of correct option 0-3,"cat":"one of: ${cats.join(", ")}","rule":"id of the exact rule it tests, or empty if none fits","n":"one-line explanation"}. Rule ids: ${RULE_LIST}.${aiLang('every "n"')}`,{json:true,signal:w.signal});
      const ok=(Array.isArray(r)?r:[]).filter(validItem).map(x=>Object.assign({id:"gen-"+hashStr(x.q),q:x.q.trim(),o:x.o.map(s=>s.trim()),a:x.a,cat:normalizeCat(x.cat),n:String(x.n||""),lvl:contentLevel("grammar"),gen:true},validRule(x.rule,x.cat)?{rule:x.rule}:{}));
      if(!ok.length)throw{code:"invalid"};
      addPractice(S,ok);save();w.done();start(ok);
    }catch(e){w.done();panel.innerHTML="";panel.append(h("p",{class:"bad-t"},claudeErr(e)),h("button",{class:"btn",onclick:()=>go("weak")},T("Back")))}
  };
  function start(items){runMCQ(panel,items,"practice",T("Weak-spot practice"),score=>{finishActivity("weak");panel.append(h("div",{class:"score"},`${score} / ${items.length}`),h("p",{class:"muted"},T("Correct answers count toward fixing your open mistakes. Come back on another day to complete them.")),h("div",{class:"row"},h("button",{class:"btn primary",onclick:()=>go("weak")},T("See weak spots")),sample?h("button",{class:"btn",onclick:gen},T("More fresh questions (Claude)")):null))})}
  if(tg.items.length>=4)start(tg.items);
  else{panel.append(h("h2",{},T("You've used up the built-in questions for now")),h("p",{class:"muted"},tg.items.length?T`Only ${tg.items.length} unused questions left in your weak areas.`:T("Every built-in question in your weak areas was answered correctly in the last 3 days.")),h("div",{class:"row"},sample?h("button",{class:"btn primary",onclick:gen},T("Generate fresh questions with Claude")):needsClaude(T("Fresh questions")),tg.items.length?h("button",{class:"btn",onclick:()=>start(tg.items)},T`Do the ${tg.items.length} left`):null))}
},
assess(m){
  const o=overall(),d=today();
  m.append(h("div",{class:"panel"},h("div",{class:"eyebrow"},T("Assessment")),h("h1",{},o?T`Estimated overall level: ${o.level}`:T("Find your level, skill by skill")),
    o?h("p",{},T`Based on ${o.tested} of 5 skills.${o.provisional?T(" Provisional until at least 3 skills are tested."):""}${o.spread?T` Your skills differ a lot (from ${o.low} to ${o.high}), so practise the lowest one most.`:""}`):null,
    h("p",{class:"muted small"},T("These are estimates against CEFR descriptors, not an official certificate. Your level only changes when you take an assessment, never from streaks, minutes or word counts. Re-test every 4 weeks; the next test uses the other question set."))));
  const grid=h("div",{class:"grid2"});m.append(grid);
  const meta={grammar:[T("20 multiple-choice questions, A2 to C1"),T("~10 min"),null,()=>runGrammarTest(m)],reading:[T("4 short texts, 12 questions"),T("~12 min"),null,()=>runReadingTest(m)],listening:[T("4 short recordings (generated audio), 12 questions"),T("~10 min"),"tts",()=>runListeningTest(m)],writing:[T("One task, rated by Claude on CEFR writing descriptors"),T("~20 min"),"claude",()=>runWritingTest(m)],speaking:[T("3 questions answered by voice (or typing), rated from the transcript"),T("~8 min"),"claude",()=>runSpeakingTest(m)]};
  for(const[k,label]of SKILLS){
    const last=S.skills[k],[desc,time,need,fn]=meta[k];
    const due=last&&daysBetween(last.d,d)>=28;
    const prev=S.assess.filter(a=>a.skill===k).slice(-2);
    grid.append(h("div",{class:"panel"},h("div",{class:"row"},h("h3",{style:"flex:1"},T(label)),last?h("span",{class:"pill lvl"},last.level):chip(T("not tested"))),
      h("p",{class:"small muted"},desc+(time?" · "+time:"")),
      last?h("p",{class:"small"},T`Last: ${last.d}${last.conf?T` · confidence ${T(testConf(last))}`:""}${prev.length===2?T` · before: ${prev[0].level}`:""}${last.note?` · ${TX(last.note)}`:""}`):null,
      last&&testConf(last)!==last.conf?h("p",{class:"small muted"},T("This test showed its answers in a fixed order that could be guessed. A new test is more reliable.")):null,
      fn?h("button",{class:"btn "+(due||!last?"primary":""),disabled:(need==="claude"&&!sample)||(need==="tts"&&!tts),onclick:fn},last?(due?T("Re-test now (new questions)"):T("Re-test")):T("Start")):null,
      need==="claude"&&!sample?h("p",{},needsClaude(T("This test"))):null,
      need==="tts"&&!tts?h("p",{class:"small muted"},T("Needs audio (Chrome, Edge or the Claude desktop app).")):null));
  }
  const hist=S.assess.slice().reverse().slice(0,15);
  if(hist.length)m.append(h("div",{class:"panel"},h("h3",{},T("History")),h("div",{class:"tablewrap"},h("table",{},h("thead",{},h("tr",{},h("th",{},T("Date")),h("th",{},T("Skill")),h("th",{},T("Set")),h("th",{},T("Result")),h("th",{},T("Estimate")))),h("tbody",{},hist.map(a=>h("tr",{},h("td",{class:"num"},a.d),h("td",{},T(a.skill)),h("td",{},a.set||"–"),h("td",{class:"num"},a.of?a.score+"/"+a.of:T("rated")),h("td",{},a.level))))))));
},
write(m){VIEWS_WRITE(m)},
speak(m){VIEWS_SPEAK(m)},
profile(m){
  const p=P();
  const goals=["Job interviews","University courses","Reading tech docs","Speaking confidently","Business emails","Customer support","Presentations","Travel","Films and series without subtitles"];
  const ints=["Software and AI","IT support and networking","Databases","Cybersecurity","Business and investing","Gaming (GTA 6)","Sport","Travel","Film and series","Music"];
  const f=h("form",{class:"panel",onsubmit:e=>{e.preventDefault();const fd=new FormData(f);S.profile={name:fd.get("name")||DEFAULT_PROFILE.name,level:fd.get("level"),minutes:+fd.get("minutes"),aiLimit:+fd.get("aiLimit")||AI_LIMIT,goals:fd.getAll("goals"),interests:fd.getAll("interests"),balance:+fd.get("balance"),weekDays:+fd.get("weekDays")||5};save();toast(T("Profile saved"));go(overall()?"today":"assess")}},
    h("div",{class:"eyebrow"},T("Profile")),h("h2",{},S.profile?T("Your learning profile"):T("Set up your profile")),h("p",{class:"muted small"},T("These answers shape your word list, prompts and daily plan.")),
    h("label",{class:"f"},T("Name"),h("input",{type:"text",id:"pname",name:"name",value:p.name})),
    h("label",{class:"f"},T("Your own level guess (used only until you take the assessments)"),h("select",{id:"plevel",name:"level"},[["A2",T("A2 · simple everyday English")],["B1",T("B1 · most daily situations")],["B2",T("B2 · technical and abstract topics")],["C1",T("C1 · fluent and precise")]].map(([v,l])=>h("option",{value:v,selected:p.level===v},l)))),
    h("label",{class:"f"},T("Minutes per day"),h("select",{id:"pmin",name:"minutes"},[10,15,20,30,45,60].map(v=>h("option",{value:v,selected:p.minutes===v},T`${v} minutes`)))),
    h("fieldset",{class:"fs"},h("legend",{},T("Main goals")),h("div",{class:"chips"},goals.map(g=>h("label",{},h("input",{type:"checkbox",name:"goals",value:g,checked:p.goals.includes(g)}),T(g))))),
    h("fieldset",{class:"fs"},h("legend",{},T("Interests (topics for texts, roleplays and generated words)")),h("div",{class:"chips"},ints.map(g=>h("label",{},h("input",{type:"checkbox",name:"interests",value:g,checked:p.interests.includes(g)}),T(g))))),
    h("label",{class:"f"},T("Days per week goal"),h("select",{id:"pweek",name:"weekDays"},[3,4,5,6,7].map(v=>h("option",{value:v,selected:(p.weekDays||5)===v},T`${v} days a week`)))),
    h("label",{class:"f"},T("Balance: General ← → IT and Business"),h("input",{type:"range",id:"pbal",name:"balance",min:0,max:100,step:10,value:p.balance})),
    h("label",{class:"f"},T("Claude requests per day, at most"),h("select",{id:"plimit",name:"aiLimit"},[10,20,40,80,150].map(v=>h("option",{value:v,selected:aiLimit()===v},T`${v} requests`)))),
    h("p",{class:"muted small"},STANDALONE?T("Only used in the Claude version. This app makes no Claude requests."):T`Used today: ${aiUsed(S,today())}. A text uses 1, a conversation with 10 answers about 11. They count toward your own Claude plan. This limit only protects you from using too many here; it can't show what is left on your plan.`),
    h("div",{class:"row"},h("button",{class:"btn primary",type:"submit"},T("Save profile"))));
  m.append(f,h("div",{class:"panel"},h("h3",{},T("Where your progress is saved")),h("p",{class:"muted small"},Store.col?(STANDALONE?T("On this device and in your English Gym account. If you practise on two devices, both sets of progress are joined. The Claude version is separate: use Export and Import below to bring its progress here."):T("In your Claude account, so it follows you between phone and laptop. Only you can see it. A copy is also kept in this browser. If you practise on two devices, both sets of progress are joined.")):STANDALONE?T`On this device only${window.EG_APP&&EG_APP.on?T(", because you're not signed in"):""}. Use Export and Import below to move progress between your PC, your phone and the Claude version.`:T("In this browser only. Open the app while signed in to claude.ai to sync between devices.")),
    STANDALONE?h("p",{class:"small"},h("a",{href:CLAUDE_URL,target:"_blank",rel:"noopener"},T("Open the Claude version")),T(" for writing and speaking feedback, roleplays, the writing and speaking tests and Claude-generated practice.")):null),
    backupPanel());
}
};
/* ---------- export / import of progress ---------- */
function exportText(){return JSON.stringify({app:"english-gym",format:1,exported:new Date().toISOString(),state:S})}
function parseImport(txt){
  let o;try{o=JSON.parse(String(txt||"").trim())}catch(e){return{error:T("That isn't a valid English Gym file (not JSON).")}}
  const st=o&&o.app==="english-gym"&&o.state?o.state:o;
  if(!st||typeof st!=="object"||Array.isArray(st)||!("cards" in st)||!("mistakes" in st))return{error:T("That file doesn't look like English Gym progress.")};
  if(st.v&&st.v>2)return{error:T("This file comes from a newer version of English Gym. Update the app first.")};
  try{return{state:migrate(st)}}catch(e){return{error:T`The file couldn't be read: ${e.message}`}}
}
function stateSummary(x){return T`${Object.keys(x.cards||{}).length} cards studied, ${(x.writings||[]).length} texts, ${(x.assess||[]).length} test results, ${Object.keys(x.activity||{}).length} active days`}
function backupPanel(){
  const out=h("div",{});
  const done=()=>{try{localStorage.setItem("eg-exported",today())}catch(e){}toast(T("Progress exported"))};
  async function doExport(old,tag){
    const data=typeof old==="string"?old:exportText(),fname="english-gym-progress-"+(typeof old==="string"?tag||"before-v7":today())+".json";
    if(downloads){try{await downloads.save({filename:fname,data});done();return}catch(e){if(e&&e.code==="declined")return}}
    if(!window.claude||STANDALONE){try{const a=h("a",{href:URL.createObjectURL(new Blob([data],{type:"application/json"})),download:fname});document.body.append(a);a.click();a.remove();done();return}catch(e){}}
    copyBox(data);
  }
  function copyBox(data){out.innerHTML="";const ta=h("textarea",{readonly:true,style:"min-height:90px"});ta.value=data;
    out.append(h("p",{class:"small muted"},T("Download isn't available here. Copy this text and paste it into Import on your other device.")),ta,
      h("div",{class:"row"},h("button",{class:"btn",onclick:async()=>{try{await navigator.clipboard.writeText(data);toast(T("Copied"))}catch(e){ta.select();toast(T("Select all and copy"))}}},T("Copy"))))}
  function confirmImport(st){out.innerHTML="";
    out.append(h("div",{class:"banner"},h("p",{},h("b",{},T("Add this file to your progress?"))),
      h("p",{class:"small"},T`File: ${stateSummary(st)}.`),h("p",{class:"small"},T`Now: ${stateSummary(S)}.`),
      h("p",{class:"small muted"},T("Join keeps both: nothing is lost, and each word keeps its latest review. Replace throws away the progress here and uses only the file. A backup is downloaded first, if this view allows downloads.")),
      h("div",{class:"row"},h("button",{class:"btn primary",onclick:async()=>{try{await doExport()}catch(e){}applyMerged(mergeStates(S,st,{joinAll:true}));save();toast(T("Progress joined"));render()}},T("Join both")),h("button",{class:"btn",onclick:async()=>{try{await doExport()}catch(e){}applyMerged(Object.assign({},st,{resetAt:Date.now()}));if(!S.started)S.started=today();save();toast(T("Progress replaced"));render()}},T("Replace")),h("button",{class:"btn",onclick:()=>{out.innerHTML=""}},T("Cancel")))))}
  function tryImport(txt){const r=parseImport(txt);if(r.error){toast(r.error);return}confirmImport(r.state)}
  const file=h("input",{type:"file",accept:".json,application/json",style:"display:none",onchange:async e=>{const f=e.target.files&&e.target.files[0];if(f)tryImport(await f.text());e.target.value=""}});
  return h("div",{class:"panel",id:"backup"},h("h3",{},T("Export and import progress")),
    h("p",{class:"muted small"},T("Move your progress between the Claude version, the Windows app and the Android app. Export saves one file with everything. Import can join that file with the progress here, or replace it.")),
    h("div",{class:"row"},h("button",{class:"btn",onclick:()=>doExport()},T("Export progress")),h("button",{class:"btn",onclick:()=>file.click()},T("Import from file")),
      h("button",{class:"btn ghost",onclick:()=>{out.innerHTML="";const ta=h("textarea",{placeholder:T("Paste exported progress here"),style:"min-height:90px"});out.append(ta,h("div",{class:"row"},h("button",{class:"btn",onclick:()=>tryImport(ta.value)},T("Import pasted text"))))}},T("Paste instead"))),
    beforeV7()?h("p",{class:"small muted"},T("A copy of your progress from before version 7 is kept on this device. ")," ",h("button",{class:"linkbtn",type:"button",onclick:()=>doExport(beforeV7())},T("Save that copy as a file"))):null,
    beforeStrict()?h("p",{class:"small muted"},T("A copy of your progress from before version 7.0.1 is kept on this device. ")," ",h("button",{class:"linkbtn",type:"button",onclick:()=>doExport(beforeStrict(),"before-7.0.1")},T("Save that copy as a file"))):null,
    file,out);
}
/* Progress that lives only on this device: a reminder once a month to keep a copy somewhere else. */
function exportReminder(){
  if(Store.col||Store.status==="loading")return null;
  const d=today(),get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},last=get("eg-exported"),later=get("eg-export-later");
  if(Object.keys(S.activity).length<5||(last&&daysBetween(last,d)<30)||(later&&daysBetween(later,d)<14))return null;
  const e=h("div",{class:"banner",id:"exportRemind"},h("p",{},h("b",{},T("Keep a copy of your progress.")),h("br"),h("span",{class:"muted small"},T("It is saved only on this device. An exported file protects it if the browser or the device is cleared."))),
    h("button",{class:"btn",onclick:()=>{go("profile");const b=$("#backup");if(b)b.scrollIntoView({block:"center"})}},T("Export")),h("button",{class:"btn ghost",onclick:()=>{try{localStorage.setItem("eg-export-later",d)}catch(x){}e.remove()}},T("Later")));
  return e;
}


/* ---------- vocabulary helpers ---------- */
function nextLabel(st,r){const s=rateCard(st,r,today(),tgtRet());return T`${s.interval}d`}
function blankOut(ex,w){const re=new RegExp(w.split(/\s+/).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\\s+")+"\\w*","i");return re.test(ex)?ex.replace(re,"_____"):ex}
function newCards(n){
  if(n<=0)return[];
  const L=practiceIdx(),bal=P().balance;
  const pool=allCards().filter(c=>!S.cards[c.id]&&lvlIdx(c.lvl)<=L+1);
  const score=c=>(c.custom?-2:0)+Math.abs(lvlIdx(c.lvl)-L)+(c.track==="it"?(bal>=50?0:1):(bal>=50?1:0))+(c.cat==="collocation"?-.3:0)+Math.random()*.9;
  return pool.map(c=>[score(c),c]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1]);
}
function vocabQuestions(n){
  const L=practiceIdx(),pool=shuffle(allCards().filter(c=>S.cards[c.id]&&lvlIdx(c.lvl)<=L+1));
  const src=pool.length>=n?pool:shuffle(allCards().filter(c=>lvlIdx(c.lvl)<=L+1));
  return src.slice(0,n).map(c=>{
    const same=shuffle(allCards().filter(x=>x.id!==c.id&&x.cat===c.cat&&x.w!==c.w));
    const other=shuffle(allCards().filter(x=>x.id!==c.id&&x.cat!==c.cat));
    const wrong=same.concat(other).slice(0,3).map(x=>x.w);
    const o=shuffle([c.w,...wrong]);
    return{id:"v-"+c.id,q:`Which fits? “${blankOut(c.ex,c.w)}”`,o,a:o.indexOf(c.w),cat:"vocabulary",rule:"vo-deck",n:LANG==="hu"&&c.hu?`${c.w}: ${c.hu}`:`${c.w}: ${c.def}${c.hu?" ("+c.hu+")":""}`,lvl:c.lvl};
  });
}
function hashStr(s){let x=0;for(let i=0;i<s.length;i++)x=(x*31+s.charCodeAt(i))|0;return(x>>>0).toString(36)}
function deckPanel(){
  const counts={new:0,learning:0,review:0,mastered:0};allCards().forEach(c=>counts[cardStatus(S.cards[c.id])]++);
  return h("details",{class:"panel"},h("summary",{},h("b",{},T("Your deck")),T` · ${allCards().length} items`),
    h("div",{class:"stats"},stat(counts.new,T("new")),stat(counts.learning,T("learning")),stat(counts.review,T("in review")),stat(counts.mastered,T("mastered"))),
    h("div",{class:"tablewrap"},h("table",{},h("thead",{},h("tr",{},h("th",{},T("Expression")),h("th",{},T("In Hungarian")),h("th",{},T("Type")),h("th",{},T("Level")),h("th",{},T("Status")))),h("tbody",{},allCards().filter(c=>S.cards[c.id]).slice(0,200).map(c=>h("tr",{},h("td",{lang:"en"},c.w),h("td",{},c.hu||"–"),h("td",{},T(c.cat)),h("td",{},c.lvl),h("td",{},T(cardStatus(S.cards[c.id])))))))));
}
function addCustom(w,cat,def,ex,track,hu){w=String(w||"").trim();if(!w||!def)return false;if(allCards().some(c=>c.w.toLowerCase()===w.toLowerCase()))return false;S.custom.push({id:"c"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),w,cat:cat||"word",def:String(def),ex:String(ex||""),hu:String(hu||""),track:track==="it"?"it":"gen",lvl:contentLevel(),custom:true});save();return true}
function addCardPanel(){
  const w=h("input",{type:"text",id:"nw",placeholder:T("Word or phrase")}),hu=h("input",{type:"text",id:"nhu",placeholder:T("In Hungarian")}),d=h("input",{type:"text",id:"nd",placeholder:T("English definition")}),e=h("input",{type:"text",id:"ne",placeholder:T("Example sentence")});
  const tr=h("select",{id:"nt"},h("option",{value:"gen"},T("General")),h("option",{value:"it"},T("IT & Business")));
  const gen=h("button",{class:"btn",disabled:!sample,onclick:async()=>{
    gen.disabled=true;const w=aiWait(T("Claude is choosing 10 words for you…"));gen.parentNode.after(w.el);
    try{const p=P();const known=allCards().map(c=>c.w).join(", ");
      const r=await askClaude(`Create 10 English vocabulary items for a CEFR ${contentLevel("grammar")} learner: a 23-year-old Hungarian Business IT student. Interests: ${p.interests.join(", ")}. Goals: ${p.goals.join(", ")}. About ${p.balance}% IT and Business, the rest general English. Prefer collocations, phrasal verbs and useful expressions over single rare words. Avoid: ${known}.
Return ONLY a JSON array of {"w":"expression","cat":"word|phrasal verb|collocation|expression|idiom|IT term|business term","hu":"accurate Hungarian meaning (not a literal word-for-word translation)","def":"simple English definition","ex":"natural, contemporary example sentence containing the expression","track":"it or gen"}.`,{json:true,signal:w.signal});
      let n=0;(Array.isArray(r)?r:[]).forEach(c=>{if(c&&typeof c.w==="string"&&typeof c.def==="string"&&typeof c.ex==="string"&&c.ex.toLowerCase().includes(c.w.toLowerCase().split(" ")[0])&&addCustom(c.w,c.cat,c.def,c.ex,c.track,c.hu))n++});
      toast(n?T`Added ${n} new items.`:T("Nothing usable came back. Try again."));if(n)go("cards");
    }catch(err){toast(claudeErr(err))}w.done();gen.disabled=false}},T("Generate 10 for me"));
  return h("details",{class:"panel"},h("summary",{},h("b",{},T("Add your own words"))),h("p",{class:"muted small"},T`Words from lectures, films or work stick best. ${S.custom.length} of your own so far.`),
    h("div",{class:"grid2"},w,hu),d,e,h("div",{class:"row"},tr,h("button",{class:"btn primary",onclick:()=>{if(!w.value.trim()||!d.value.trim()){toast(T("Add the expression and its definition."));return}if(addCustom(w.value,"word",d.value.trim(),e.value.trim(),tr.value,hu.value.trim())){w.value=d.value=e.value=hu.value="";toast(T("Card added"))}else toast(T("That expression is already in your deck."))}},T("Add card")),gen));
}

/* ---------- assessments ---------- */
function finishAssess(rec){S.assess.push(rec);S.skills[rec.skill]=rec;finishActivity("assess");save();renderHeader()}
/* Answers of which one stays selected until the learner goes on. */
function chooseOne(q,cur,pick){return answerButtons(q,(k,b,btns)=>{pick(k);btns.forEach((x,j)=>{x.classList.toggle("sel",j===k);x.setAttribute("aria-pressed",String(j===k))})},k=>({class:"opt"+(k===cur?" sel":""),"aria-pressed":String(k===cur)}))}
function runGrammarTest(m){
  const set=nextSet(S,"grammar"),items=ASSESS_GRAMMAR[set].map(q=>Object.assign({},q,{o:q.o}));
  m.innerHTML="";const panel=h("div",{class:"panel"});m.append(panel);
  let i=0;const ans=[];
  function draw(){
    panel.innerHTML="";
    if(i>=items.length){
      const r=bandLevel(items,ans,.6),sc=ans.filter(Boolean).length,d=today();
      items.forEach((q,k)=>recordEvent(S,q.cat,ans[k],"assessment","a-"+set+k,d));
      finishAssess({d,skill:"grammar",set,score:sc,of:items.length,level:r.level,conf:"medium",mix:1,by:r.by});
      panel.append(h("div",{class:"eyebrow"},T`Grammar & vocabulary · set ${set}`),h("div",{class:"score"},r.level),h("p",{},T`${sc} of ${items.length} correct. ${LEVELS.map(L=>`${L} ${r.by[L].ok}/${r.by[L].n}`).join(" · ")}`),
        h("p",{class:"muted small"},T("A level counts as reached when you get at least 3 of its 5 questions right and all easier levels are reached. This measures grammar and vocabulary only; speaking and writing are assessed separately.")),
        h("button",{class:"btn primary",onclick:()=>go("assess")},T("Back to assessments")));return}
    const q=items[i];
    panel.append(h("div",{class:"eyebrow"},T`Grammar & vocabulary · ${i+1} of ${items.length}`),h("div",{class:"progressbar"},h("i",{style:`width:${i/items.length*100}%`})),qHead(q.q),
      answerButtons(q,k=>{ans[i]=k===q.a;i++;draw()}),
      h("button",{class:"btn ghost",onclick:()=>{ans[i]=false;i++;draw()}},T("I don't know")));
  }
  draw();
}
function runReadingTest(m){
  const set=nextSet(S,"reading"),texts=ASSESS_READING[set];
  const flat=[];texts.forEach(t=>t.qs.forEach(q=>flat.push(Object.assign({lvl:t.lvl},q))));
  m.innerHTML="";const panel=h("div",{class:"panel"});m.append(panel);
  let ti=0;const ans=[];
  function draw(){
    panel.innerHTML="";
    if(ti>=texts.length){
      const r=bandLevel(flat,ans,.6),sc=ans.filter(Boolean).length;
      finishAssess({d:today(),skill:"reading",set,score:sc,of:flat.length,level:r.level,conf:"medium",mix:1,by:r.by});
      panel.append(h("div",{class:"eyebrow"},T`Reading · set ${set}`),h("div",{class:"score"},r.level),h("p",{},T`${sc} of ${flat.length} correct. ${LEVELS.map(L=>`${L} ${r.by[L].ok}/${r.by[L].n}`).join(" · ")}`),h("p",{class:"muted small"},T("A level counts when you answer at least 2 of its 3 questions correctly and all easier texts are passed.")),h("button",{class:"btn primary",onclick:()=>go("assess")},T("Back to assessments")));return}
    const t=texts[ti],sel=[];
    panel.append(h("div",{class:"eyebrow"},T`Reading · text ${ti+1} of ${texts.length}`),h("div",{class:"progressbar"},h("i",{style:`width:${ti/texts.length*100}%`})),h("h2",{lang:"en"},t.title),h("div",{class:"reading"},t.text));
    t.qs.forEach((q,qi)=>{const opts=chooseOne(q,null,k=>{sel[qi]=k});panel.append(h("h3",{lang:"en"},(qi+1)+". "+q.q),opts)});
    panel.append(h("button",{class:"btn primary",onclick:()=>{if(sel.filter(x=>x!=null).length<t.qs.length){toast(T("Answer all three questions (guess if you need to)."));return}t.qs.forEach((q,qi)=>ans.push(sel[qi]===q.a));ti++;draw()}},ti+1<texts.length?T("Next text"):T("Finish")));
  }
  draw();
}
async function rateWithClaude(kind,task,text,extra,signal){
  const desc=kind==="writing"?CEFR_WRITING:CEFR_SPEAKING;
  const r=await askClaude(`You are a strict, fair CEFR examiner. Rate this ${kind} sample by a Hungarian learner of English. Use these descriptors: ${desc}
Do not inflate: if evidence is mixed, choose the lower level. Do not reward unnecessarily complicated vocabulary. Judge only what is in the sample.${extra||""}
Task: ${task}
Sample:
"""${text}"""
Return ONLY JSON: {"level":"A1|A2|B1|B2|C1|C2","confidence":"low|medium|high","criteria":{"range":"one line","accuracy":"one line","coherence":"one line","task":"one line"},"strengths":["",""],"to_reach_next_level":["","",""],"mistakes":[{"original":"","corrected":"","category":"articles|prepositions|present perfect|past tenses|tenses (other)|question formation|word order|conditionals|passive|verb patterns|countables|subject-verb agreement|collocations|linkers|vocabulary|naturalness & register|spelling & punctuation"}]}${aiLang('the "criteria" lines, "strengths" and "to_reach_next_level"')}`,{json:true,tier:"complex",signal,check:r=>validRating(r)?r:null});
  r.level=String(r.level).toUpperCase();return r;
}
function showRating(panel,skill,set,r,note){
  const d=today();
  (Array.isArray(r.mistakes)?r.mistakes:[]).slice(0,10).forEach(x=>{if(x&&x.original&&x.corrected)addMistake(S,{cat:x.category,src:skill,q:x.original,yours:x.original,correct:x.corrected,note:"from the "+skill+" assessment"},d)});
  const conf=["low","medium","high"].includes(r.confidence)?r.confidence:"low";
  finishAssess({d,skill,set,level:r.level,conf:note&&note.typed?"low":conf,note:note&&note.text});
  panel.innerHTML="";
  panel.append(h("div",{class:"eyebrow"},T`${skill==="writing"?T("Writing"):T("Speaking")} · set ${set}`),h("div",{class:"score"},r.level),h("p",{class:"small muted"},T`Estimated by Claude against CEFR descriptors, confidence ${T(note&&note.typed?"low":conf)}. Not a certificate.${note&&note.text?" "+TX(note.text):""}`));
  if(r.criteria&&typeof r.criteria==="object")panel.append(h("div",{class:"tablewrap"},h("table",{},h("tbody",{},Object.entries(r.criteria).map(([k,v])=>h("tr",{},h("th",{},T(k)),h("td",{},String(v))))))));
  if(Array.isArray(r.strengths)&&r.strengths.length)panel.append(h("h3",{},T("Strengths")),h("ul",{},r.strengths.map(s=>h("li",{},String(s)))));
  if(Array.isArray(r.to_reach_next_level)&&r.to_reach_next_level.length)panel.append(h("h3",{},T("To reach the next level")),h("ul",{},r.to_reach_next_level.map(s=>h("li",{},String(s)))));
  panel.append(h("button",{class:"btn primary",onclick:()=>go("assess")},T("Back to assessments")));
}
function runWritingTest(m){
  const set=nextSet(S,"writing"),task=ASSESS_WRITING[set].task;
  m.innerHTML="";const panel=h("div",{class:"panel"});m.append(panel);
  const ta=h("textarea",{id:"assessWrite",placeholder:T("Write here. No dictionary, no translator: the result should reflect what you can do alone.")});
  const wc=h("span",{class:"muted small"},T("0 words"));ta.addEventListener("input",()=>wc.textContent=T`${words(ta.value)} words`);
  const b=h("button",{class:"btn primary",onclick:async()=>{
    if(words(ta.value)<80){toast(T("Write at least 80 words so there is enough to rate."));return}
    b.disabled=true;const w=aiWait(T("Claude is rating your text. This can take up to a minute."));panel.append(w.el);
    try{const r=await rateWithClaude("writing",task,ta.value.trim(),"",w.signal);w.done();showRating(panel,"writing",set,r)}catch(e){w.done();toast(claudeErr(e));b.disabled=false}
  }},T("Submit for rating"));
  panel.append(h("div",{class:"eyebrow"},T`Writing assessment · set ${set}`),h("h2",{},T("Your task")),h("p",{},T(task)),inEnglish(task),h("p",{class:"small muted"},T("Take about 20 minutes. Don't use a translator.")),ta,h("div",{class:"row"},wc,h("span",{style:"flex:1"}),b));
}
function runSpeakingTest(m){
  const set=nextSet(S,"speaking"),qs=ASSESS_SPEAKING[set];
  m.innerHTML="";const panel=h("div",{class:"panel"});m.append(panel);
  let i=0;const answers=[],spoken=[];
  function draw(){
    panel.innerHTML="";
    if(i>=qs.length){
      const w=aiWait(T("Claude is rating your answers…"));panel.append(w.el);
      const typed=spoken.filter(Boolean).length<qs.length;
      rateWithClaude("speaking (transcribed)",qs.join(" / "),qs.map((q,k)=>`Q${k+1}: ${q}\nA${k+1}: ${answers[k]}`).join("\n\n"),` This is a speech-to-text transcript: ignore punctuation and capitalisation, and do not judge pronunciation, which cannot be heard.${typed?" Some answers were typed, not spoken.":""}`,w.signal)
        .then(r=>{w.done();showRating(panel,"speaking",set,r,{typed,text:typed?"Some answers were typed, so this says less about real speaking.":"Rated from a transcript: pronunciation is not assessed."})})
        .catch(e=>{w.done();panel.append(h("p",{class:"bad-t"},claudeErr(e)),h("button",{class:"btn",onclick:()=>{i=qs.length;draw()}},T("Try the rating again")))});
      return}
    const ta=h("textarea",{id:"spk"+i,style:"min-height:120px",placeholder:dict?T("Press Speak and answer out loud. Your words appear here."):T("Speech input isn't available here, so type what you would say.")});
    if(answers[i])ta.value=answers[i];
    const mic=dict?h("button",{class:"btn primary",type:"button",onclick:()=>{spoken[i]=true;dictateInto(ta,mic,T("Speak"))}},T("Speak")):null;
    panel.append(h("div",{class:"eyebrow"},T`Speaking assessment · set ${set} · ${i+1} of ${qs.length}`),h("h2",{lang:"en"},qs[i]),speakBtn(qs[i],T("listen to the question")),h("p",{class:"small muted"},T("Answer for 45 to 90 seconds. Don't prepare notes; speak as you would in a conversation.")),ta,
      h("div",{class:"row"},mic,h("span",{style:"flex:1"}),h("button",{class:"btn",onclick:()=>{if(words(ta.value)<15){toast(T("Say a bit more: at least 15 words."));return}answers[i]=ta.value.trim();i++;draw()}},i+1<qs.length?T("Next question"):T("Finish"))));
  }
  draw();
}
const words=t=>String(t||"").trim().split(/\s+/).filter(Boolean).length;

/* ---------- dictation ---------- */
let dictUnsubs=[];
function dictHandlers(hs){dictUnsubs.forEach(u=>{try{u()}catch(e){}});dictUnsubs=[];if(!dict)return;if(hs.partial)dictUnsubs.push(dict.onPartial(hs.partial));if(hs.final)dictUnsubs.push(dict.onFinal(hs.final));if(hs.state)dictUnsubs.push(dict.onState(hs.state))}
async function dictateInto(ta,btn,label){
  label=label||T("Dictate");
  if(!dict)return;
  if(btn.dataset.on){btn.textContent=label;delete btn.dataset.on;try{await dict.stop()}catch(e){}return}
  const base=ta.value;let acc="";
  dictHandlers({partial:({text})=>{ta.value=(base?base+" ":"")+acc+text},final:({text})=>{acc+=text+" ";ta.dataset.spoken="1";ta.value=(base?base+" ":"")+acc;ta.dispatchEvent(new Event("input"))},state:({state})=>{if(state==="idle"){btn.textContent=label;delete btn.dataset.on}}});
  btn.dataset.on="1";btn.textContent=T("Stop");
  dict.start().catch(e=>{btn.textContent=label;delete btn.dataset.on;toast(e&&e.code==="not_granted"?T("Microphone is off for this page. Type instead."):T("Speech input isn't available. Type instead."))});
}
