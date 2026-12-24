/* ================= UI part 4: mistake review, daily plan with streaks, weekly progress ================= */
const DAY_NAMES=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const TRACK_LABEL={it:"IT & Business",gen:"General English"};
const planMinutes=()=>S.planMin||P().minutes;

/* ---------- mistake review ("Fix your mistakes") ---------- */
VIEWS.fix=function(m){
  const d=today(),p=P(),mq=mistakeQueue(S,d,p.minutes),queue=mq.now.slice(),pool=GRAMMAR.concat(S.genItems||[]);
  let i=0,stage="ask",typed=null,got=0,fresh=null,freshOk=0,freshN=0;
  m.append(h("div",{class:"panel"},h("div",{class:"eyebrow"},T("Fix your mistakes")),h("h1",{},queue.length?T("Your past mistakes, back for review"):T("No mistakes due")),
    h("p",{class:"muted small"},T("Each mistake returns on its own schedule: sooner if you get it wrong again, later each time you get it right. Recalling the correction keeps it fresh; a mistake counts as fixed only after 3 different questions on the same rule, on at least 2 days, and one of them is the question you missed. So a new question on the same rule follows when one is available."))));
  const panel=h("div",{class:"panel"});m.append(panel);
  function finish(){
    panel.innerHTML="";
    if(!queue.length){panel.append(h("p",{class:"muted"},T`Nothing is due today.${S.mistakes.some(reviewableMistake)?T(" Your open mistakes will come back when they're due."):""}`),h("button",{class:"btn",onclick:()=>go("today")},T("Back to today")));return}
    finishActivity("fix");
    panel.append(h("div",{class:"eyebrow"},T("Review done")),h("div",{class:"score"},`${got} / ${queue.length}`),h("p",{class:"muted"},T`corrections recalled${freshN?T` · ${freshOk} of ${freshN} new questions right`:""}${mq.waiting?T` · ${mq.waiting} more come back later, no need to catch up at once.`:"."}`),
      h("div",{class:"row"},h("button",{class:"btn primary",onclick:()=>go("today")},T("Back to today")),h("button",{class:"btn",onclick:()=>go("weak")},T("See weak spots"))));
  }
  function draw(){
    panel.innerHTML="";
    if(i>=queue.length){finish();return}
    const x=queue[i],gap=/_{2,}/.test(x.q||"");
    panel.append(h("div",{class:"row"},h("span",{class:"eyebrow"},T`Mistake ${i+1} of ${queue.length}`),h("span",{class:"tag"},ruleName(x)),h("span",{class:"tag"},T(x.src)+" · "+x.d),(x.n||1)>1?chip(T`made ${x.n} times`,"warn"):null),bar(i,queue.length));
    if(stage==="fresh"){drawFresh(x);return}
    const card=h("div",{class:"card"});
    if(gap)card.append(h("div",{class:"eyebrow"},T("Fill the gap correctly")),qHead(x.q),h("p",{class:"small muted"},T("Last time you chose: "),h("del",{},x.yours)));
    else card.append(h("div",{class:"eyebrow"},x.soft?T("Say this more naturally"):T("Correct this")),h("h2",{},"“"+x.yours+"”"));
    if(stage==="ask"){
      const inp=h(gap?"input":"textarea",{id:"fixIn",placeholder:gap?x.correct==="—"||/article|preposition/.test(x.cat)?T("the missing word(s), or - if nothing is missing"):T("the missing word(s)"):T("the corrected version"),autocomplete:"off",style:gap?"":"min-height:70px"});
      const check=()=>{typed=checkTyped(inp.value,x.correct);if(typed==="close"&&(gap||normAnswer(inp.value)===normAnswer(x.yours)))typed="wrong"; // one letter can be the whole mistake (work/works)
        if(typed==="exact"||typed==="close")Fx.right(1);stage="show";draw()};
      if(gap)inp.addEventListener("keydown",e=>{if(e.key==="Enter")check()});
      card.append(inp);panel.append(card,h("div",{class:"row"},h("button",{class:"btn primary",onclick:check},T("Check")),h("span",{class:"small muted"},T("Type it, or say it in your head and press Check."))));
      setTimeout(()=>inp.focus(),0);return;
    }
    const auto=typed==="exact"||typed==="close";
    card.append(h("div",{class:"def"},h("ins",{},x.correct)),typed&&typed!=="empty"?h("p",{class:auto?"good-t":"bad-t"},typed==="exact"?T("Correct."):typed==="close"?T("Almost: check the spelling."):T("Not the same as the correction. If yours is also correct, say so below.")):"",x.note?h("p",{class:"small muted"},TX(x.note)):"");
    panel.append(card);
    const rate=ok=>{reviewMistake(x,ok,d,tgtRet());if(ok&&typed==="exact"&&x.rule&&x.qid)creditMistake(x,x.qid,d); // the missed question itself, typed from memory
      const f=(S.fixStats[d]=S.fixStats[d]||{n:0,ok:0});f.n++;if(ok){f.ok++;got++}
      if(isMastered(x))toast(T`That fixed one of your mistakes: ${ruleName(x)}.`);
      save();fresh=isMastered(x)?null:freshItemFor(S,x,x.rule==="vo-deck"?vocabQuestions(6):pool,d,practiceIdx()+1);if(fresh){stage="fresh"}else{i++;stage="ask"}typed=null;draw()};
    const nextIn=ok=>{const t=memNext(x.rv&&x.rv.stab!=null?x.rv:null,ok?3:1,d,tgtRet()).interval;return T`${t}d`};
    panel.append(h("div",{class:"row"},h("button",{class:"btn "+(auto?"":"primary again"),onclick:()=>rate(false)},T("I got it wrong "),h("small",{},nextIn(false))),h("button",{class:"btn "+(auto?"primary":""),onclick:()=>rate(true)},T("I got it right "),h("small",{},nextIn(true)))));
  }
  function drawFresh(x){
    const q=fresh;let answered=false;
    panel.append(h("div",{class:"eyebrow"},T("Now a new question on the same rule")),qHead(q.q));
    const fb=h("div",{"aria-live":"polite"});
    const opts=answerButtons(q,(k,b,btns)=>{if(answered)return;answered=true;freshN++;const r=handleAnswer(q,k,"practice");btns[q.a].classList.add("right");
      if(r.ok){freshOk++;Fx.right(1);fb.append(h("p",{class:"good-t"},T("Correct. ")+TX(q.n||"")))}else{Fx.wrong();btns[k].classList.add("wrong");fb.append(h("p",{class:"bad-t"},T("Not quite. ")+TX(q.n||"")))}
      if(r.note)fb.append(h("p",{class:"small muted"},r.note));
      const nb=h("button",{class:"btn primary",style:"margin-top:10px",onclick:()=>{i++;stage="ask";fresh=null;draw()}},i+1<queue.length?T("Next mistake"):T("See result"));fb.append(nb);nb.focus()});
    panel.append(opts,fb);
  }
  draw();
};

/* ---------- weekly progress charts ---------- */
function weeklyChart(wk,goalMin){
  const W=560,H=170,pl=34,pr=34,pt=12,pb=28,n=wk.length,bw=(W-pl-pr)/n;
  const maxM=Math.max(goalMin||0,30,...wk.map(w=>w.minutes));
  const yM=v=>pt+(H-pt-pb)*(1-v/maxM),yP=v=>pt+(H-pt-pb)*(1-v);
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${T`Weekly minutes, recall and accuracy for the last ${n} weeks`}">`;
  [0,.5,1].forEach(f=>{const y=pt+(H-pt-pb)*(1-f);s+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pl-6}" y="${y+4}" text-anchor="end" class="ax">${Math.round(maxM*f)}</text><text x="${W-pr+6}" y="${y+4}" class="ax">${Math.round(f*100)}%</text>`});
  if(goalMin)s+=`<line x1="${pl}" x2="${W-pr}" y1="${yM(goalMin)}" y2="${yM(goalMin)}" stroke="var(--warm)" stroke-dasharray="4 4"/>`;
  wk.forEach((w,k)=>{const x=pl+k*bw+bw*.18,bwid=bw*.64,y=yM(w.minutes);s+=`<rect x="${x}" y="${y}" width="${bwid}" height="${Math.max(0,H-pb-y)}" rx="3" fill="var(--accent)" opacity="${k===n-1?1:.55}"><title>${T`Week of ${w.start}: ${w.minutes} min, ${w.days} days`}</title></rect><text x="${x+bwid/2}" y="${H-pb+14}" text-anchor="middle" class="ax">${w.start.slice(5).replace("-","/")}</text>`});
  const line=(key,col)=>{const pts=wk.map((w,k)=>w[key]==null?null:[pl+k*bw+bw/2,yP(w[key])]).filter(Boolean);if(!pts.length)return"";return`<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${pts.map(p=>p.join(",")).join(" ")}"/>`+pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${col}"/>`).join("")};
  s+=line("recall","var(--good)")+line("acc","var(--warm)")+"</svg>";
  const wrap=h("div",{class:"wchart"});wrap.innerHTML=s;
  wrap.append(h("div",{class:"legend small"},h("span",{},h("i",{style:"background:var(--accent)"}),T("minutes")),h("span",{},h("i",{style:"background:var(--good)"}),T("word recall %")),h("span",{},h("i",{style:"background:var(--warm)"}),T("question accuracy %")),goalMin?h("span",{},h("i",{class:"dash"}),T("weekly goal")):null));
  return wrap;
}
function weeklyPanel(d){
  const wk=weeklySeries(S,d,8),p=P(),goalMin=(p.weekDays||5)*p.minutes,cur=wk[wk.length-1],prev=wk[wk.length-2];
  const delta=(a,b,f)=>a==null||b==null?"":(a>b?" ↑":a<b?" ↓":" =");
  return h("div",{class:"panel"},h("h3",{},T("Weekly progress")),
    h("div",{class:"stats"},stat(cur.days+"/"+(p.weekDays||5),T("days this week"),T`goal ${p.weekDays||5}`),stat(cur.minutes+delta(cur.minutes,prev.minutes),T("minutes this week"),T`last week ${prev.minutes}`),stat(pct(cur.recall)+delta(cur.recall,prev.recall),T("word recall"),T`last week ${pct(prev.recall)}`),stat(pct(cur.acc)+delta(cur.acc,prev.acc),T("question accuracy"),T`last week ${pct(prev.acc)}`),stat(streakInfo(S,d).best,T("best streak"),T("days in a row"))),
    weeklyChart(wk,goalMin),
    h("details",{},h("summary",{},T("All numbers, week by week")),h("div",{class:"tablewrap"},h("table",{},h("thead",{},h("tr",{},h("th",{},T("Week of")),h("th",{},T("Days")),h("th",{},T("Minutes")),h("th",{},T("New words")),h("th",{},T("Words reviewed")),h("th",{},T("Recall")),h("th",{},T("Questions")),h("th",{},T("Accuracy")),h("th",{},T("Mistake reviews")),h("th",{},T("Mistakes fixed")))),
      h("tbody",{},wk.slice().reverse().map(w=>h("tr",{},h("td",{class:"num"},w.start),h("td",{class:"num"},w.days),h("td",{class:"num"},w.minutes),h("td",{class:"num"},w.newWords),h("td",{class:"num"},w.reviews),h("td",{class:"num"},pct(w.recall)),h("td",{class:"num"},w.qn),h("td",{class:"num"},pct(w.acc)),h("td",{class:"num"},w.fixes),h("td",{class:"num"},w.fixed))))))),
    h("p",{class:"small muted"},T`${S.timerFrom?T`Minutes are measured while you practise. Before ${S.timerFrom} they were estimates, and new words were not counted. `:""}Minutes and streaks measure effort. Recall and accuracy measure learning. Neither changes your level estimate; only assessments do.`),
    S.strictFrom&&S.strictFrom>addDays(d,-56)&&Object.keys(S.activity).some(x=>x<S.strictFrom)?h("p",{class:"small muted"},T`Since ${S.strictFrom}, recall counts only the first try of a word each day, and a mistake is fixed only by its own rule. Numbers from before that can look higher.`):null);
}
(function(){const base=VIEWS.progress;VIEWS.progress=function(m){if(!Object.keys(S.missions).length&&!S.events.length&&!S.assess.length&&!Object.keys(S.cards).length){m.append(h("div",{class:"panel"},h("div",{class:"eyebrow"},T("Progress")),h("h1",{},T("Nothing to show yet")),h("p",{class:"muted"},T("Finish one activity and your results appear here.")),h("div",{class:"row"},h("button",{class:"btn primary",onclick:()=>go("today")},T("Go to today's plan")),h("button",{class:"btn",onclick:()=>go("assess")},T("Test your level")))));return}base(m);const first=m.firstChild,panel=weeklyPanel(today());if(first&&first.nextSibling)m.insertBefore(panel,first.nextSibling);else m.append(panel)}})();
