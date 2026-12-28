/* ================= UI part 7: Rep the coach, Today, quests, surprises, small rewards ================= */
Object.assign(ICONS,{
  cards:"M8 4h11v13H8zM5 8v12h11",quiz:"M9 9a3 3 0 1 1 4 2.8c-.8.4-1 1-1 2.2M12 17.5v.5M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",listen:"M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z",
  weak:"M14.5 6.5a4 4 0 0 0-5.3 5L4 16.7 7.3 20l5.2-5.2a4 4 0 0 0 5-5.3l-2.6 2.6-2.5-.5-.5-2.5z",fix:"M14.5 6.5a4 4 0 0 0-5.3 5L4 16.7 7.3 20l5.2-5.2a4 4 0 0 0 5-5.3l-2.6 2.6-2.5-.5-.5-2.5z",
  write:"M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3",speak:"M4 5h16v11H9l-5 4z",pron:"M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",assess:"M4 20h16M7 17v-6M12 17V5M17 17v-9",
  produce:"M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  flame:"M12 21c-4 0-6.5-2.6-6.5-6 0-4 3.5-5.500 4-9.500 3 1.200 4.500 3.500 4.500 6 1-.5 1.500-1.300 1.700-2.300 1.800 1.600 2.800 3.500 2.800 5.800 0 3.400-2.500 6-6.500 6z",
  bolt:"M13 3L5 14h6l-1 7 8-11h-6z",gift:"M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500C9 7.500 7 6.500 7 5s3-2 5 2.500C14 3 17 3.500 17 5s-2 2.500-5 2.500z",clock:"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2",rest:"M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z",check:"M5 12.500l4.500 4.500L19 7.500",word:"M5 19L11 5h2l6 14M7.500 14h9"});

/* ---------- Rep: a speech bubble that lifts weights ---------- */
function rep(mood){
  const eyes={sleepy:'<path d="M43 58q6 5 12 0M69 58q6 5 12 0"/>',ready:'<g class="blink" fill="currentColor" stroke="none"><ellipse cx="49" cy="57" rx="4.500" ry="6"/><ellipse cx="75" cy="57" rx="4.500" ry="6"/></g>',happy:'<path d="M43 60q6-9 12 0M69 60q6-9 12 0"/>'}[mood]||"";
  const mouth={sleepy:'<path d="M57 72q5 2 10 0"/>',ready:'<path d="M54 70q8 8 16 0"/>',happy:'<path d="M52 69q10 15 20 0z" fill="currentColor"/>'}[mood]||"";
  const e=h("span",{class:"rep "+mood,"aria-hidden":"true"});
  e.innerHTML=`<svg viewBox="0 0 124 124"><g class="repbody"><path class="skin" d="M62 22c27 0 44 14 44 36S89 95 62 95c-4 0-8-.3-11.500-1L33 107c-2 1.500-4 0-3.500-2.300L32 89C23 82.500 18 71 18 58c0-22 17-36 44-36z"/><path class="band" d="M23.500 41C31 28.500 45 22 62 22s31 6.500 38.500 19C90 36.500 77 34.500 62 34.500S34 36.500 23.500 41z"/><g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${eyes}${mouth}</g><g class="cheek"><circle cx="37" cy="69" r="5"/><circle cx="87" cy="69" r="5"/></g></g><g class="bell"><path d="M76 101h28" stroke-width="5"/><path d="M76 92v18M104 92v18" stroke-width="9"/><path d="M69 96.500v9M111 96.500v9" stroke-width="6"/></g></svg>`;
  return e;
}

/* ---------- sound, vibration, confetti: small, and easy to switch off ---------- */
const Fx={
  still:()=>!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches),
  sound:()=>{try{return localStorage.getItem("eg-sound")!=="off"}catch(e){return true}},
  ctx:null,
  play(notes){
    if(!Fx.sound())return;
    try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=Fx.ctx=Fx.ctx||new C();if(c.state==="suspended")c.resume();
      for(const[f,at,len,vol]of notes){const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+at;o.type="triangle";o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol||.07,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(c.destination);o.start(t);o.stop(t+len+.02)}
    }catch(e){}
  },
  buzz(p){if(Fx.sound()&&navigator.vibrate)try{navigator.vibrate(p)}catch(e){}},
  right(run){const up=Math.min(run,6)*35;Fx.play([[587+up,0,.14],[880+up,.08,.22]]);Fx.buzz(12)},
  wrong(){Fx.play([[233,0,.16,.05],[196,.1,.24,.05]]);Fx.buzz([18,40,18])},
  done(){Fx.play([[523,0,.18],[659,.1,.18],[784,.2,.34]])},
  big(){Fx.play([[523,0,.2],[659,.1,.2],[784,.2,.2],[1047,.32,.5]]);Fx.buzz([20,50,20,50,40])},
  confetti(){
    if(Fx.still())return;
    const c=h("canvas",{class:"confetti","aria-hidden":"true"});(document.querySelector("dialog[open]")||document.body).append(c);
    const g=c.getContext("2d"),W=c.width=innerWidth,H=c.height=innerHeight,css=getComputedStyle(document.documentElement),col=["--coral","--accent","--butter","--sky"].map(v=>css.getPropertyValue(v).trim());
    const ps=Array.from({length:70},(_,i)=>({x:W/2+(Math.random()-.5)*W*.35,y:H*.42,vx:(Math.random()-.5)*11,vy:-5-Math.random()*9,s:5+Math.random()*7,r:Math.random()*6,k:i%4}));let t0=null;
    const step=t=>{t0=t0||t;const a=(t-t0)/1700;if(a>=1||!c.isConnected){c.remove();return}g.clearRect(0,0,W,H);g.globalAlpha=Math.min(1,2.2*(1-a));for(const p of ps){p.x+=p.vx;p.y+=p.vy;p.vy+=.32;p.vx*=.985;p.r+=.13;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=col[p.k];if(p.k%2)g.fillRect(-p.s/2,-p.s/3,p.s,p.s*.66);else{g.beginPath();g.arc(0,0,p.s/2,0,7);g.fill()}g.restore()}requestAnimationFrame(step)};
    requestAnimationFrame(step);
  }
};

/* ---------- after an activity: what you just earned ---------- */
let repMark=null;const Moments=[];
function cheer(title,lines){
  const old=document.querySelector(".cheer");if(old)old.remove();
  const e=h("div",{class:"cheer",role:"status"},rep("happy"),h("div",{},h("b",{},title),lines.map(l=>h("div",{class:"small"},l))));
  document.body.append(e);setTimeout(()=>{e.classList.add("out");setTimeout(()=>e.remove(),350)},4200);
}
/* Until the page knows whether Claude and the voices are there, assume they are, so the plan doesn't jump around while it loads. */
const Can={asked:{}};
const canDo=()=>({ai:!!sample||(!STANDALONE&&!!window.claude&&!Can.asked.sample),tts:!!tts||(!!window.claude&&!Can.asked.tts)});
const planToday=()=>planDay(S,today(),planMinutes(),new Date().getDay(),P().balance,canDo());
const questsToday=()=>questsFor(S,today(),P().minutes);
(function(){
  const base=finishActivity;
  finishActivity=function(kind){
    const d=today(),was={plan:planToday().complete,st:streakInfo(S,d)},before=repMark||{n:totalReps(S),q:questsToday().filter(q=>q.done).length};
    base(kind);
    setTimeout(()=>{ // the activity stores its result right after this call
      const n=totalReps(S),st=streakInfo(S,d),q=questsToday().filter(x=>x.done).length,plan=planToday(),got=n-before.n,lines=[];
      if(n>(S.repsTop||0))S.repsTop=n;
      const fresh=grantBadges(S,d);save();
      if(st.current>was.st.current)lines.push(st.current===1?T("Day 1 of a new streak"):T`${st.current}-day streak`);
      if(q>before.q)lines.push(q===3?T("All 3 quests done. Your surprise is waiting on Today."):T`${q} of 3 quests done`);
      cheer(got>0?T`+${got} reps`:T("Done"),lines);Fx.done();repMark={n,q};
      const a=rankOf(before.n),b=rankOf(n);
      if(plan.complete&&!was.plan)Moments.push({title:T("That's today's plan done"),text:T`${S.activity[d]||0} minutes and ${repsByDay(S)[d]||0} reps today. Rest is part of training too.`});
      if(fresh.length)Moments.push({title:fresh.length>1?T`${fresh.length} new badges`:T`New badge: ${T(fresh[0].name)}`,text:fresh.length>1?fresh.map(x=>T(x.name)).join(", "):T`${T(fresh[0].how)}. Done.`});
      if(b.i>a.i)Moments.push({title:T`New rank: ${T(b.name)}`,text:T`${n} reps so far. Ranks count effort. Your English level comes only from the assessments.`});
      if(window.EG_APP&&EG_APP.practised)EG_APP.practised(d);
    },0);
  };
})();
function showMoment(){
  if(!Moments.length||view!=="today"||document.querySelector("dialog[open]"))return;
  const x=Moments.shift(),dlg=h("dialog",{class:"moment","aria-label":x.title},rep("happy"),h("h2",{},x.title),h("p",{},x.text),h("button",{class:"btn primary big",onclick:()=>dlg.close()},Moments.length?T("Next"):T("Nice")));
  dlg.addEventListener("close",()=>{dlg.remove();showMoment()});document.body.append(dlg);dlg.showModal();Fx.big();Fx.confetti();
}

/* ---------- pieces of Today ---------- */
function ring(part,big,small){
  const R=42,C=2*Math.PI*R,p=Math.max(0,Math.min(1,part)),e=h("div",{class:"ring"+(p>=1?" full":""),role:"img","aria-label":`${big} ${small}`});
  e.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${R}"/>${p?`<circle class="on" cx="50" cy="50" r="${R}" stroke-dasharray="${C}" style="--from:${C};stroke-dashoffset:${C*(1-p)}"/>`:""}</svg>`;
  e.append(h("div",{"aria-hidden":"true"},h("b",{},big),h("span",{},small)));return e;
}
function greeting(){const t=new Date().getHours(),n=(P().name||"").trim().split(/\s+/)[0];return(t<5?T("Still up"):t<(LANG==="hu"?9:12)?T("Good morning"):t<18?T("Good afternoon"):T("Good evening"))+(n?", "+n:"")}
function repLine(plan,st,quests){
  const q=quests.filter(x=>x.done).length;
  if(plan.complete)return st.current>1?T`Plan done, and ${st.current} days in your streak. See you tomorrow.`:T("Plan done. See you tomorrow.");
  if(st.todayDone)return q&&q<3?T`Good start. ${3-q} more ${3-q===1?T("quest"):T("quests")} for today's surprise.`:T("Good start. Pick up where you left off.");
  if(st.current)return st.rest?T`Your ${st.current}-day streak is safe today, but let's not use a rest day.`:T`Five questions keep your ${st.current}-day streak going.`;
  return Object.keys(S.missions).length?T("Good to see you. One small round is enough to start again."):T("I'm Rep. We'll train a little every day.");
}
function weekGlance(d,st){
  const ws=weekStart(d),goal=Math.max(1,P().minutes),wk=weeklySeries(S,d,1)[0],need=P().weekDays||5,safe=new Set(st.used);
  const cols=h("div",{class:"caps"});
  ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(x=>T(x)).forEach((l,k)=>{const x=addDays(ws,k),min=S.activity[x]||0,on=isActive(S,x),rest=safe.has(x);
    cols.append(h("div",{class:"cap"+(on?" on":"")+(rest?" rest":"")+(x===d?" today":"")+(x>d?" future":""),role:"img","aria-label":`${l}: ${rest?T("rest day"):x>d?T("still to come"):T`${min} minutes`}`},h("span",{class:"mins"},on?String(min):""),h("i",{},on?h("em",{style:`height:${Math.max(16,Math.min(100,min/goal*100))}%`}):rest?icon("rest"):null),h("span",{},l)))});
  return h("div",{class:"panel weekp"},
    h("div",{class:"flame"+(st.current?"":" cold")},icon("flame"),h("b",{},String(st.current)),h("span",{},T("day streak"))),
    h("div",{class:"weekt"},h("h2",{},T("Your week")),h("p",{class:"small muted"},T`${wk.days} of ${need} days, ${wk.minutes} min${wk.days>=need?T(". Weekly goal reached."):""}`),
      h("p",{class:"small muted"},st.rest?T`${st.rest+" "+(st.rest===1?T("rest day"):T("rest days"))} saved. A missed day won't break your streak.`:T`Practise ${7-st.current%7} more days in a row to earn a rest day.`)),
    cols);
}
function questPanel(d){
  const qs=questsToday(),n=qs.filter(q=>q.done).length,opened=(S.boxes||{})[d],box=h("div",{class:"boxrow"});
  const drawBox=pop=>{box.innerHTML="";const k=(S.boxes||{})[d];
    if(k!=null&&PHRASES[k]){const[w,hu,def,ex,track]=PHRASES[k],have=()=>S.custom.some(c=>c.id==="ph"+k);
      const add=h("button",{class:"btn",onclick:()=>{if(!have()){S.custom.push({id:"ph"+k,w,hu,def,ex,track,lvl:"B2",cat:"phrase"});save()}add.disabled=true;add.textContent=T("In your word cards")}},have()?T("In your word cards"):T("Add to my word cards"));add.disabled=have();
      box.append(h("div",{class:"phrase"+(pop?" pop":"")},h("div",{class:"small"},T`Phrase card ${new Set(Object.values(S.boxes)).size} of ${PHRASES.length}`),h("h3",{lang:"en"},w),h("p",{},h("b",{},hu)),defBox({hu,def:def[0].toUpperCase()+def.slice(1)+"."}),h("p",{class:"ex"},ex),h("div",{class:"row"},speakBtn(w),add)));
    }else box.append(h("button",{class:"gift"+(n===3?" ready":""),disabled:n<3,onclick:()=>{S.boxes=S.boxes||{};S.boxes[d]=pickPhrase(S,PHRASES.length,Math.random());grantBadges(S,d);save();drawBox(true);Fx.big();Fx.confetti()}},icon("gift"),h("span",{},h("b",{},n===3?T("Open today's surprise"):T("Today's surprise")),h("span",{class:"small"},n===3?T("A new phrase card for your collection"):T`Finish ${3-n} more to open it`))));
  };
  drawBox(false);
  return h("div",{class:"panel questp"},h("div",{class:"row"},h("h2",{style:"flex:1"},T("Daily quests")),h("span",{class:"count"},`${n}/3`)),
    h("ul",{class:"quests"},qs.map(q=>h("li",{class:q.done?"done":""},h("span",{class:"check"+(q.done?" on":"")},q.done?icon("check"):null),h("div",{class:"t"},h("b",{},T(q.text)),h("div",{class:"meter"},h("i",{style:`width:${q.have/q.of*100}%`}))),q.done||!q.go?h("span",{class:"count"},`${q.have}/${q.of}`):h("button",{class:"btn ghost","aria-label":T`Go: ${T(q.text)}`,onclick:()=>go(q.go)},`${q.have}/${q.of}`)))),box);
}

VIEWS.today=function(m){
  const p=P(),d=today(),dow=new Date().getDay(),mins=planMinutes(),plan=planToday(),st=streakInfo(S,d),o=overall(),done=S.activity[d]||0;
  if(Store.status==="loading"&&!Object.keys(S.cards).length&&!S.profile)m.append(h("div",{class:"banner"},h("p",{},h("b",{},T("Looking for your saved progress…")),h("br"),h("span",{class:"muted small"},T("You can already start. Anything you do now is joined with it.")))));
  m.append(h("section",{class:"hero"},h("div",{class:"herot"},h("h1",{},greeting()),h("p",{},repLine(plan,st,questsToday())),
      h("div",{class:"row"},plan.next?h("button",{class:"btn primary big",onclick:()=>go(plan.next.go)},(plan.done?T("Continue: "):T("Start: "))+plan.next.title):h("button",{class:"btn primary big",onclick:()=>go("quick")},T("One more quick round")),
        plan.next?h("button",{class:"btn onhero",onclick:()=>go("quick")},T("Only 2 minutes?")):null)),
    h("div",{class:"heror"},ring(done/mins,`${done}`,T`of ${mins} min`),rep(plan.complete?"happy":st.todayDone||st.current||new Date().getHours()<22?"ready":"sleepy"))));
  if(STANDALONE&&!S.profile)m.append(h("div",{class:"banner"},h("p",{},h("b",{},T("Make it yours.")),h("br"),h("span",{class:"muted small"},T("Tell the app your name, your level and how many minutes you want to practise."))),h("button",{class:"btn",onclick:()=>go("profile")},T("Set up"))));
  const lens=[...new Set([10,20,p.minutes])].sort((a,b)=>a-b);
  const list=h("ol",{class:"mission"});
  plan.steps.forEach(s=>list.append(h("li",{class:s.done?"done":s===plan.next?"nextstep":""},h("span",{class:"check"+(s.done?" on":"")},icon(s.done?"check":ICONS[s.key]?s.key:"bolt")),
    h("div",{class:"t"},h("b",{},s.title),h("div",{class:"muted small"},[s.detail,s.why?T`Why: ${s.why}`:""].filter(Boolean).join(". "))),
    h("span",{class:"min"},T`${s.min} min`),h("button",{class:"btn",onclick:()=>go(s.go)},s.done?T("Again"):T("Start")))));
  const planP=h("div",{class:"panel planp"},
    h("div",{class:"row",style:"align-items:baseline"},h("h2",{style:"flex:1"},plan.complete?T("Done for today"):T("Today's plan")),h("span",{class:"count min"},T`~${plan.total} min, ${plan.done}/${plan.steps.length} done`)),
    h("p",{class:"small muted"},T`${T(DAY_NAMES[dow])}, focus on ${T(TRACK_LABEL[plan.track])}${o?T`. Estimated level ${o.level}`:""}`),
    h("div",{class:"lenpick",role:"group","aria-label":T("Session length")},lens.map(v=>h("button",{class:"chipbtn"+(v===mins?" on":""),"aria-pressed":String(v===mins),onclick:()=>{S.planMin=v===p.minutes?null:v;S.planMinAt=Date.now();save();render()}},T`${v} min${v===p.minutes?T(" (usual)"):""}`))),
    list);
  m.append(h("div",{class:"twocol"},h("div",{class:"col"},planP),h("div",{class:"col"},weekGlance(d,st),questPanel(d))));
  if(!o)m.append(h("div",{class:"banner"},h("p",{},h("b",{},T("Find out your level when you have 10 minutes.")),h("br"),h("span",{class:"muted small"},T`Your plan gets better once it knows each skill. Until then it uses your own guess (${p.level}).`)),h("button",{class:"btn",onclick:()=>go("assess")},T("Open assessments"))));
  const er=exportReminder();if(er)m.append(er);
  const others=["quiz","write","speak","listen","weak"].filter(x=>!plan.steps.some(s=>s.key===x)).concat("pron");
  m.append(h("div",{class:"panel"},h("h2",{},T("Or choose something else")),h("div",{class:"tiles"},others.map((x,i)=>tile(x,T(MODE_LABEL[x]),"",null,i)))));
  setTimeout(showMoment,450);
};
function tile(v,title,sub,note,i){return h("button",{class:"tile tint"+(i%4),onclick:()=>go(v)},h("span",{class:"tab"},icon(ICONS[v]?v:"bolt")),h("b",{},title),sub?h("span",{class:"small"},sub):null,note?h("span",{class:"chip"},note):null)}

/* ---------- a round of five: the easiest way to start ---------- */
PARENT.quick="today";TIMED.quick="quick";
VIEWS.quick=function(m){
  const L=practiceIdx(),d=today(),tg=targetedItems(S,GRAMMAR,d,3,L).items,rest=shuffle(GRAMMAR.filter(q=>!tg.includes(q)&&Math.abs(lvlIdx(q.lvl)-L)<=1)).slice(0,4-tg.length);
  const qs=shuffle(tg.concat(rest).concat(vocabQuestions(1))),panel=h("div",{class:"panel"});m.append(panel);
  runMCQ(panel,qs,"quiz",T("Quick round"),score=>{finishActivity("quick");panel.append(h("div",{class:"score"},`${score} / ${qs.length}`),h("p",{class:"muted"},T("That counts as practice for today.")),h("div",{class:"row"},h("button",{class:"btn primary",onclick:()=>go("today")},T("Back to today")),h("button",{class:"btn",onclick:()=>go("quick")},T("Five more"))))});
};

/* ---------- Progress: overview first, details below ---------- */
let effortBy="week";
function effortPanel(d){
  const p=h("div",{class:"panel effortp"});
  const draw=()=>{p.innerHTML="";
    const month=effortBy==="month",by=repsByDay(S);
    const data=month?weeklySeries(S,d,6).map((w,k,a)=>({l:k===a.length-1?T("This week"):w.start.slice(5).replace("-","/"),v:w.minutes})):Array.from({length:7},(_,k)=>addDays(d,k-6)).map(x=>({l:x===d?T("Today"):T(DAY_NAMES[new Date(x+"T12:00:00Z").getUTCDay()].slice(0,3)),v:S.activity[x]||0}));
    const days=month?42:7;let reps=0;for(let k=0;k<days;k++)reps+=by[addDays(d,-k)]||0;
    const max=Math.max(10,...data.map(x=>x.v)),sum=data.reduce((a,x)=>a+x.v,0);
    p.append(h("div",{class:"row"},h("h2",{style:"flex:1"},T("Your effort")),h("div",{class:"seg",role:"group","aria-label":T("Period")},[["week",T("7 days")],["month",T("6 weeks")]].map(([k,l])=>h("button",{"aria-pressed":String(effortBy===k),class:effortBy===k?"on":"",onclick:()=>{effortBy=k;draw()}},l)))),
      h("div",{class:"bigs"},h("div",{},h("b",{},String(sum)),h("span",{},T("minutes"))),h("div",{},h("b",{},String(reps)),h("span",{},T("reps")))),
      h("div",{class:"caps tall"},data.map(x=>h("div",{class:"cap"+(x.v?" on":""),role:"img","aria-label":T`${x.l}: ${x.v} minutes`},h("span",{class:"mins"},x.v?String(x.v):""),h("i",{},x.v?h("em",{style:`height:${Math.max(8,x.v/max*100)}%`}):null),h("span",{},x.l)))),
      h("p",{class:"small muted"},T("One rep is one card, one question or one repaired mistake. A text or a conversation counts as 15.")));
  };draw();return p;
}
function rewardsPanel(d){
  const n=totalReps(S),r=rankOf(n),list=badgeList(S,d),got=list.filter(b=>b.got||b.due),next=list.filter(b=>!b.got&&!b.due).sort((a,b)=>b.have/b.of-a.have/a.of),ph=[...new Set(Object.values(S.boxes||{}))].filter(i=>PHRASES[i]);
  const badge=(b,on)=>h("li",{class:"badge"+(on?" got":"")},h("span",{class:"medal"},icon(b.ic)),h("b",{},T(b.name)),h("span",{class:"small muted"},on?T(b.how):`${T(b.how)} (${b.have}/${b.of})`));
  return h("div",{class:"panel"},h("div",{class:"row"},h("h2",{style:"flex:1"},T`Rank: ${T(r.name)}`),h("span",{class:"count"},T`${n} reps`)),
    h("div",{class:"meter"},h("i",{style:`width:${r.part*100}%`})),h("p",{class:"small muted"},T`${r.next?T`${r.left} reps to ${T(r.next)}. `:""}Ranks and badges reward effort. They say nothing about your English level.`),
    h("h3",{},T`Badges ${got.length} of ${list.length}`),h("ul",{class:"badges"},got.map(b=>badge(b,true)),next.slice(0,got.length?4:6).map(b=>badge(b,false))),
    ph.length?h("details",{},h("summary",{},T`Phrase cards ${ph.length} of ${PHRASES.length}`),h("ul",{class:"phlist"},ph.map(i=>h("li",{},h("b",{},PHRASES[i][0])," ",h("span",{class:"muted"},PHRASES[i][1]))))):null);
}
(function(){
  const base=VIEWS.progress;
  VIEWS.progress=function(m){
    const d=today(),used=Object.keys(S.missions).length||S.events.length||S.assess.length||Object.keys(S.cards).length;
    if(used){
      const q=S.events.filter(e=>e.d>=addDays(d,-27)&&e.src!=="assessment"),o=overall(),st=streakInfo(S,d);
      const box=(ic,k,v,i)=>h("div",{class:"tile tint"+i},h("span",{class:"tab"},icon(ic)),h("span",{},k),h("b",{class:"num"},v));
      m.append(h("div",{class:"tiles four"},box("word",T("Words you know"),String(knownWords(S)),0),box("quiz",T("Answers right, 4 weeks"),q.length?pct(q.filter(e=>e.ok).length/q.length):"–",1),box("flame",T("Best streak"),st.best+(st.best===1?T(" day"):T(" days")),2),box("progress",T("Estimated level"),o?o.level:"–",3)),
        h("div",{class:"twocol"},h("div",{class:"col"},effortPanel(d)),h("div",{class:"col"},rewardsPanel(d))));
      const holder=h("div",{});base(holder);m.append(...holder.childNodes);
    }else base(m);
  };
})();

/* ---------- Profile: sounds, and the daily reminder where the phone offers one ---------- */
function feelPanel(){
  const p=h("div",{class:"panel"}),N=window.EGAndroid,canRemind=N&&N.setReminder;
  const draw=()=>{p.innerHTML="";const on=Fx.sound();
    p.append(h("h3",{},canRemind?T("Sounds and reminder"):T("Sounds")),h("div",{class:"lenpick",role:"group","aria-label":T("Sounds")},[["on",T("Sounds on")],["off",T("Sounds off")]].map(([k,l])=>h("button",{type:"button",class:"chipbtn"+((k==="on")===on?" on":""),"aria-pressed":String((k==="on")===on),onclick:()=>{try{localStorage.setItem("eg-sound",k)}catch(e){}draw();if(k==="on")Fx.right(1)}},l))));
    if(canRemind){const at=N.reminder();
      p.append(h("label",{class:"f"},T("Daily reminder, only on days you haven't practised"),h("select",{id:"remind",onchange:e=>{const v=e.target.value;N.setReminder(v===""?-1:+v);toast(v===""?T("Reminder is off"):T`Reminder set for ${v}:00`)}},[["",T("No reminder")]].concat([7,8,9,12,15,17,18,19,20,21].map(x=>[x,x+":00"])).map(([v,l])=>h("option",{value:v,selected:String(v)===(at<0?"":String(at))},l)))))}
  };draw();return p;
}
(function(){const base=VIEWS.profile;VIEWS.profile=m=>{base(m);m.insertBefore(feelPanel(),m.children[1]||null);m.prepend(langPanel())}})();

/* ---------- keys: 1 to 4 to answer or rate ---------- */
document.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||document.querySelector("dialog[open]"))return;
  const n="1234".indexOf(e.key);if(n<0||!e.key)return;
  const all=document.querySelectorAll("#main .opts"),b=document.querySelectorAll("#main .rate .btn")[n]||(all.length===1&&all[0].children[n]);
  if(b){e.preventDefault();b.click()}
});
