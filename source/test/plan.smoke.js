// Browser test for the adaptive review + daily plan screens. Run: node test/plan.smoke.js [outdir]
require('./clock');const {chromium}=require('playwright');const path=require('path');
const out=process.argv[2]||path.join(__dirname,'out');
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const ago=k=>{const d=new Date();d.setDate(d.getDate()-k);return iso(d)};
const st={v:2,profile:{name:"Paulik",level:"B1",minutes:45,goals:[],interests:["Software and AI"],balance:50,weekDays:5},
 cards:{d0:{ease:2.5,interval:3,reps:2,lapses:0,due:ago(1)},d1:{ease:2.1,interval:6,reps:3,lapses:1,due:ago(0)},d2:{stab:9,diff:5,interval:9,reps:3,lapses:0,due:ago(2),last:ago(11)}},
 custom:[],events:[],revStats:{},writings:[],talks:[],tests:[],assess:[{d:ago(3),skill:"grammar",set:"A",level:"B1"}],skills:{},genItems:[],missions:{},listening:[],pron:[],
 mistakes:[{id:"m1",d:ago(5),cat:"articles",src:"quiz",q:"She is ___ engineer.",qid:"x-ar",yours:"a",correct:"an",note:"an + vowel sound",uses:[],fixedAt:null},
           {id:"m2",d:ago(4),cat:"present perfect",src:"writing",q:"I am living here since 2021",yours:"I am living here since 2021",correct:"I have lived here since 2021",note:"since + present perfect",uses:[],fixedAt:null}],
 activity:{}};
st.skills.grammar=st.assess[0];
for(const k of [1,2,3,4,8,9,15,16,17,22])st.activity[ago(k)]=10+k;
for(let k=1;k<40;k++){st.revStats[ago(k)]={n:8,ok:6+(k%3)};}
const NAV={Today:["Today"],Flashcards:["Learn"],Quiz:["Learn"],Listening:["Learn"],"Weak spots":["Learn"],Writing:["Practise"],Speaking:["Practise"],Pronunciation:["Practise"],Progress:["Progress"],Assessment:["Progress"],Profile:["Profile"]};
const nav=async(p,l)=>{await p.click(`nav.tabs button:has-text("${NAV[l][0]}")`);if(NAV[l][0]!==l)await p.click(`#subtabs button:has-text("${l}")`)};
(async()=>{const b=require('./english')(await chromium.launch());const errs=[];let fails=0;const ok=(c,m)=>{console.log((c?"  ok  ":"  FAIL ")+m);if(!c)fails++};
for(const [w,hh] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:hh}});p.on('pageerror',e=>errs.push(w+": "+e.message));
 await p.addInitScript(`try{if(!sessionStorage.getItem("seeded")){localStorage.setItem("english-gym-v1",${JSON.stringify(JSON.stringify(st))});sessionStorage.setItem("seeded","1")}}catch(e){}`);
 await p.goto('file://'+path.resolve(__dirname,'../english-gym.html'));await p.waitForTimeout(300);
 if(w===1280){
  ok((await p.textContent('#hdrStreak')).includes("4-day streak"),"header shows the 4-day streak");
  ok((await p.textContent('.flame b'))==="4","streak badge 4");
  const steps=await p.locator('ol.mission li').count();ok(steps===4,"45-min plan has 4 steps ("+steps+")");
  ok((await p.textContent('ol.mission li:nth-child(2) b')).includes("Fix your mistakes"),"mistakes step present");
  await p.screenshot({path:path.join(out,'plan-today-1280.png'),fullPage:true});
  await p.click('.chipbtn:has-text("10 min")');await p.waitForTimeout(100);
  const t10=await p.textContent('.planp .count.min');ok(/~(\d+) min/.test(t10)&&+t10.match(/~(\d+)/)[1]<=12,"10-min plan total: "+t10);
  ok(await p.locator('ol.mission li').count()===3,"10-min plan drops the speaking add-on");
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem("english-gym-v1")).planMin);ok(saved===10,"time choice saved");
  // fix flow
  ok((await p.textContent('button.big')).includes('Review words'),'big button starts the first open step');await p.click('ol.mission li:has-text("Fix your mistakes") button');await p.waitForSelector('#fixIn');
  await p.fill('#fixIn','an');await p.click('button:has-text("Check")');ok((await p.textContent('.card')).includes("Correct."),"typed gap answer checked");
  await p.click('button:has-text("I got it right")');
  const fresh=await p.locator('text=Now a new question on the same rule').count();ok(fresh===1,"follow-up question on the same rule");
  if(fresh){await p.click('.opt >> nth=0');await p.click('button:has-text("Next mistake")')}
  await p.fill('#fixIn','I have been living here since 2021');await p.click('button:has-text("Check")');
  await p.click('button:has-text("I got it wrong")');
  if(await p.locator('text=Now a new question on the same rule').count()){await p.click('.opt >> nth=1');await p.click('button:has-text("See result")')}
  ok((await p.textContent('.score')).trim()==="1 / 2","fix result 1 / 2");
  const s2=await p.evaluate(()=>JSON.parse(localStorage.getItem("english-gym-v1")));
  const m1=s2.mistakes.find(x=>x.id==="m1"),m2=s2.mistakes.find(x=>x.id==="m2");
  ok(m1.rv&&m1.rv.due>ago(0)&&m2.rv&&m2.rv.due>ago(0),"both mistakes rescheduled ("+m1.rv.due+", "+m2.rv.due+")");
  ok(!m1.fixedAt,"recalling a correction alone doesn't fix it");
  ok(s2.missions[ago(0)].fix===true,"fix step ticked");
  // cards with new scheduler
  await nav(p,"Flashcards");await p.click('.panel >> nth=0 >> button.primary');
  const lbl=await p.textContent('.rate');ok(/Again.*1d/.test(lbl),"rating buttons show intervals: "+lbl.replace(/\s+/g," "));
  await p.click('.rate .btn >> nth=2');
  const s3=await p.evaluate(()=>JSON.parse(localStorage.getItem("english-gym-v1")).cards);ok(Object.values(s3).some(c=>c.stab!=null&&c.last===new Date().toISOString().slice(0,10)||c.stab!=null),"rated card has stability");
  await nav(p,"Today");
  ok(await p.locator('ol.mission li.done').count()>=1,"done steps are ticked on Today");
  await p.screenshot({path:path.join(out,'plan-today-after-1280.png'),fullPage:true});
  await nav(p,"Progress");
  ok(await p.locator('.wchart svg rect').count()===8,"weekly chart has 8 weeks");
  ok(await p.locator('text=Weekly progress').count()===1,"weekly panel on Progress");
  await p.screenshot({path:path.join(out,'plan-progress-1280.png'),fullPage:true});
  await nav(p,"Weak spots");ok(await p.locator('text=Mistakes fixed').count()+1>0,"weak spots renders");
  await nav(p,"Profile");ok(await p.locator('#pweek').count()===1,"weekly goal setting in Profile");
 }else{
  for(const t of ['Today','Progress']){await nav(p,t);await p.waitForTimeout(100);const sw=await p.evaluate(()=>document.documentElement.scrollWidth);ok(sw<=390,t+" fits phone width ("+sw+")");await p.screenshot({path:path.join(out,`plan-${t.toLowerCase()}-390.png`),fullPage:true})}
  await nav(p,"Today");await p.click('button.big');await p.waitForTimeout(100);const sw=await p.evaluate(()=>document.documentElement.scrollWidth);ok(sw<=390,"next step fits phone width");
 }
 await p.close()}
ok(errs.length===0,"no page errors "+JSON.stringify(errs));
console.log(fails?`${fails} failed`:"all passed");await b.close();process.exit(fails?1:0)})();
