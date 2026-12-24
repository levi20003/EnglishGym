/* ================= UI part 5: section pages, practice timer ================= */
function hubPage(m,eyebrow,title,intro,rows){
  m.append(h("div",{class:"hubp"},h("h1",{},title),h("p",{class:"muted small"},intro),
    h("div",{class:"tiles wide"},rows.map(([v,t,d,n],i)=>tile(v,t,d,n,i)))));
}
VIEWS.learn=function(m){
  const d=today(),p=P(),dq=dueQueue(S.cards,allCards(),d,planMinutes()),nn=Math.min(newAllowance(dq.total,learnCount(),planMinutes()),newCards(20).length),mq=mistakeQueue(S,d,planMinutes()),open=S.mistakes.filter(x=>!isMastered(x)).length;
  hubPage(m,T("Learn"),T("Words, grammar and listening"),T("What you learn here comes back for review just before you would forget it."),[
    ["cards",T("Flashcards"),Object.keys(S.cards).length?T`${Object.keys(S.cards).length} words started`:T("Learn your first words"),dq.now.length+nn?T`${dq.now.length} due, ${nn} new`:null],
    ["quiz",T("Quiz"),T("10 questions around your level and weak spots"),null],
    ["listen",T("Listening"),T("Listen, answer, then read the transcript"),null],
    ["weak",T("Weak spots"),open?T`${open} open mistakes`:T("Your mistakes will collect here"),mq.total?T`${mq.total} due`:null]]);
};
VIEWS.skills=function(m){
  const last=S.writings[0],talk=S.talks[0];
  hubPage(m,T("Practise"),T("Use your English"),T("Writing and speaking show what you can really do. Errors go to your weak spots."),[
    ["write",T("Writing"),last?T`Last text: ${TX(last.title)}, ${last.d}`:T("Emails, reports, opinions with feedback"),null],
    ["speak",T("Speaking"),talk?T`${S.talks.length} roleplays so far, last on ${talk.d}`:T("Interviews, meetings and everyday talks"),null],
    ["pron",T("Pronunciation"),T("Listen, repeat and compare"),null]]);
};
/* ---------- practice timer: counts only while an activity is open, visible and in use ---------- */
const TIMED={cards:"cards",quiz:"quiz",listen:"listen",write:"write",speak:"speak",pron:"pron",practice:"weak",fix:"fix",assess:"assess"};
const Clock={idleMs:90000,lastInput:0,hold:0,lastTick:Date.now(),unsaved:0};
function holdClock(ms){Clock.hold=Math.max(Clock.hold,Date.now()+ms)}
function releaseClock(){Clock.hold=0;Clock.lastInput=Date.now()}
function clockTick(){
  const now=Date.now(),gap=now-Clock.lastTick;Clock.lastTick=now;
  const kind=TIMED[view];
  if(!kind||document.visibilityState!=="visible"||gap>15000)return; // a long gap means the device slept
  if(now-Clock.lastInput>Clock.idleMs&&now>Clock.hold)return;
  addSeconds(S,today(),DEVICE_ID,kind,gap/1000);Clock.unsaved+=gap;
  if(Clock.unsaved>=30000){Clock.unsaved=0;S.savedAt=now;saveLocal();if(Store.col)Store.dirty=true}
}
["pointerdown","keydown","input","wheel","touchmove"].forEach(t=>document.addEventListener(t,()=>{Clock.lastInput=Date.now()},{passive:true,capture:true}));
setInterval(clockTick,5000);
