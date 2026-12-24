// Browser smoke test with a stubbed window.claude (sample returns canned JSON). Run: node test/smoke.js
require('./clock');const {chromium}=require('playwright');const path=require('path');
const NAV={Today:["Today"],Flashcards:["Learn"],Quiz:["Learn"],Listening:["Learn"],"Weak spots":["Learn"],Writing:["Practise"],Speaking:["Practise"],Pronunciation:["Practise"],Progress:["Progress"],Assessment:["Progress"],Profile:["Profile"]};
const nav=async(p,l)=>{await p.click(`nav.tabs button:has-text("${NAV[l][0]}")`);if(NAV[l][0]!==l)await p.click(`#subtabs button:has-text("${l}")`)};
let bad=0;const ok=(c,m,d)=>{if(!c)bad++;console.log((c?"  ok  ":"  FAIL ")+m+(c||d===undefined?"":"  "+JSON.stringify(d)))};
const score=p=>p.textContent('.score');
(async()=>{const b=require('./english')(await chromium.launch());const errs=[];
const v1={v:1,profile:{name:"Paulik",level:"B1",minutes:30,goals:["Job interviews"],interests:["Tech"],balance:50},level:"B2",cards:{d0:{ease:2.5,interval:1,reps:2,due:"2026-01-01",lapses:0},d30:{ease:2.5,interval:3,reps:1,due:"2026-01-01",lapses:0}},custom:[],mistakes:[{d:"2026-11-18",type:"articles",src:"quiz",q:"x",yours:"a",correct:"the",note:"",fixed:false}],writings:[],talks:[],activity:{"2026-11-18":10},tests:[{d:"2026-11-18",kind:"placement",score:14,of:20,level:"B2"}],missions:{}};
const stub=`window.claude={use:async n=>{
 if(n==="sample"){const f=async(i)=>({text:"Sure. What happened next?"});f.json=async(p)=>{
  if(p.includes("CEFR examiner"))return{level:"b1",confidence:"medium",criteria:{range:"ok",accuracy:"ok",coherence:"ok",task:"ok"},strengths:["clear"],to_reach_next_level:["a","b","c"],mistakes:[{original:"in the monday",corrected:"on Monday",category:"prepositions"}]};
  if(p.includes("English writing coach"))return{score:6.5,criteria:{grammar:6,vocabulary:7,structure:6,coherence:7,naturalness:5,task:8},summary:"Good.",issues:[{original:"I am living here since 2021",better:"I have lived here since 2021",kind:"error",category:"present perfect",why:"since"},{original:"make a call to him",better:"call him",kind:"unnatural",category:"naturalness",why:"simpler"}],corrected_version:"x",natural_version:"y",recommendations:["1","2","3"],expressions:[{w:"get back to you",hu:"visszajelzek",def:"reply later",ex:"I'll get back to you tomorrow."}]};
  if(p.includes("conversation coach"))return{grammar:6,vocabulary:6,naturalness:5,fluency:7,summary:"ok",grammar_feedback:"g",vocabulary_feedback:"v",naturalness_feedback:"n",fluency_feedback:"f",issues:[{original:"I go yesterday",better:"I went yesterday",kind:"error",category:"past simple",why:"past"}],better_expressions:[{w:"to be honest",def:"x",ex:"y"}],recommendations:["1","2","3"]};
  if(p.includes("multiple-choice English practice"))return[{q:"I bought ___ new laptop.",o:["a","an","the","—"],a:0,cat:"articles",n:"a + consonant"},{q:"bad",o:["a"],a:0,cat:"articles"}];
  return[]};return f}
 if(n==="tts")return{speak:async()=>{await new Promise(r=>setTimeout(r,30))},stop(){},onState(){return()=>{}}};
 if(n==="dictation"){const hs={p:[],f:[],s:[]};return{onPartial(f){hs.p.push(f);return()=>{hs.p=hs.p.filter(x=>x!==f)}},onFinal(f){hs.f.push(f);return()=>{hs.f=hs.f.filter(x=>x!==f)}},onState(f){hs.s.push(f);return()=>{hs.s=hs.s.filter(x=>x!==f)}},start:async()=>{window.__dictHandlers=hs;hs.s.forEach(f=>f({state:"listening"}))},stop:async()=>{hs.f.forEach(f=>f({text:window.__say||"I'm a developer not a designer"}));hs.s.forEach(f=>f({state:"idle",reason:"stopped"}))}}}
 return null}};`;
for(const [w,h] of [[1280,900],[390,844]]){
const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errs.push(w+": "+e.message));
await p.addInitScript(`try{localStorage.setItem("english-gym-v1",${JSON.stringify(JSON.stringify(v1))})}catch(e){};`+stub);
await p.goto('file://'+path.resolve(__dirname,'../english-gym.html'));await p.waitForTimeout(400);
await p.screenshot({path:path.join(__dirname,`out/today-${w}.png`)});
for(const t of ['Flashcards','Quiz','Writing','Speaking','Weak spots','Assessment','Progress','Profile','Today']){await nav(p,t);await p.waitForTimeout(80);const m=await p.evaluate(()=>[document.querySelector("#main,main").innerText.length,document.documentElement.scrollWidth-innerWidth]);ok(m[0]>60&&m[1]<=0,w+": "+t+" opens and fits",m)}
if(w===1280){
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("english-gym-v1")));
 const mig=await saved();ok(mig.v===2&&mig.skills.grammar.level==="B2"&&mig.mistakes[0].cat==="articles"&&mig.activity["2026-11-18"]===10&&mig.cards.d30,"progress from version 1 is converted",mig.skills);
 // tests: answers are picked by their own number (data-k), because their order on the screen is random
 await nav(p,"Assessment");await p.click('.grid2 .panel:nth-child(1) button');const orders=new Set();
 for(let i=0;i<20;i++){orders.add(await p.evaluate(()=>[...document.querySelectorAll(".opt")].map(b=>b.dataset.k).join()));await p.click(`.opt[data-k="${await p.evaluate(i=>ASSESS_GRAMMAR.B[i].a,i)}"]`)}
 ok(await score(p)==="C1","grammar test, set B: all right gives C1",await score(p));ok(orders.size>5,"the answers come in a changing order",orders.size);
 ok((await saved()).skills.grammar.mix===1,"the result is marked as taken with mixed answers");await p.click('text=Back to assessments');
 const passage=async(set,levels,next)=>{for(let t=0;t<4;t++){if(next.play){await p.click('button.primary:has-text("Play")');await p.waitForTimeout(80)}for(let q=0;q<3;q++){const k=await p.evaluate(([set,t,q,up])=>{const a=(set==="r"?ASSESS_READING:ASSESS_LISTENING).A[t].qs[q].a;return t<up?a:(a+1)%4},[set,t,q,levels]);await p.click(`.opts >> nth=${q} >> .opt[data-k="${k}"]`)}await p.click(next.b)}};
 await p.click('.grid2 .panel:nth-child(2) button');await passage("r",2,{b:'button.primary:has-text("Next text"), button.primary:has-text("Finish")'});
 ok(await score(p)==="B1","reading test: right up to B1 gives B1",await score(p));await p.click('text=Back to assessments');
 await p.click('.grid2 .panel:nth-child(4) button');await p.fill('#assessWrite',"word ".repeat(90));await p.click('text=Submit for rating');await p.waitForSelector('.score');ok(await score(p)==="B1","writing test shows Claude's rating",await score(p));await p.click('text=Back to assessments');
 await p.click('.grid2 .panel:nth-child(5) button');for(let i=0;i<3;i++){await p.fill('textarea',"this is my answer to the question and I think it is good ok because I said so");await p.click('button:has-text("Next question"), button:has-text("Finish")')}
 await p.waitForSelector('.score');ok(await score(p)==="B1","speaking test shows Claude's rating",await score(p));ok((await p.textContent('main')).includes("confidence low"),"typed speaking answers give low confidence");
 await nav(p,"Assessment");ok((await p.textContent('h1')).endsWith(": B1"),"overall level is the lower middle of the skills",await p.textContent('h1'));
 // cards: the first one is failed, then known in the same session
 await nav(p,"Flashcards");const before=await saved();const reveal=()=>p.click('.panel >> nth=0 >> button.primary');
 await reveal();await p.click('.rate .btn >> nth=0');for(let i=0;i<40&&await p.locator('.wordcard').count();i++){await reveal();await p.click('.rate .btn >> nth=2')}
 let s=await saved();const rs=Object.values(s.revStats)[0];ok(rs.n===2&&rs.ok===1,"a failed card that was known at the second try counts as failed",rs);ok(s.reviews.some(x=>x.t===1&&x.r===2),"both tries are in the review log");ok(s.cards.d0.due>before.cards.d0.due,"reviewed cards get a later date");
 // quiz: one wrong answer, the rest right
 await nav(p,"Quiz");const n0=s.mistakes.length,e0=s.events.length;let wrong=null;
 for(let i=0;i<10;i++){const q=await p.evaluate(()=>{const t=document.querySelector('.ask').textContent,x=GRAMMAR.find(q=>q.q===t&&[...document.querySelectorAll(".opt")].every(b=>q.o.includes(b.textContent)));return x&&{id:x.id,a:x.a,rule:x.rule}});
  if(q&&!wrong){wrong=q;await p.click(`.opt[data-k="${(q.a+1)%4}"]`)}else if(q)await p.click(`.opt[data-k="${q.a}"]`);else await p.click('.opt >> nth=0');
  if(q)ok(await p.locator('.opt.right').getAttribute('data-k')===String(q.a),"quiz "+(i+1)+": the right answer is shown as right");await p.click('button.primary:has-text("Next"), button.primary:has-text("See result")')}
 s=await saved();ok(/^\d+ \/ 10$/.test(await score(p)),"quiz result",await score(p));ok(s.events.length===e0+10,"every quiz answer is recorded once",s.events.length-e0);const m1=s.mistakes.find(m=>m.qid===wrong.id);ok(s.mistakes.length>n0&&m1&&m1.rule===wrong.rule&&!m1.fixedAt,"the wrong answer is an open mistake with its rule",m1);
 // writing coach and conversation
 await nav(p,"Writing");await p.fill('#writeText',"I am living here since 2021 and I like it very much because it is nice. ".repeat(3));await p.click('text=Get feedback');await p.waitForSelector('.crit');ok(await p.locator('.crit>div').count()===6,"writing report has 6 scores");
 await nav(p,"Speaking");await p.click('.scen button >> nth=0');await p.click('text=Start conversation');for(let i=0;i<3;i++){await p.fill('#rpInput','I go yesterday to the office');await p.click('button:has-text("Send")');await p.waitForTimeout(80)}
 await p.click('text=Finish and get feedback');await p.waitForSelector('.fb ol');ok(await p.locator('.fb ol li').count()===3,"conversation report has 3 next steps");
 await nav(p,"Weak spots");ok(await p.locator('tbody tr').count()>2,"weak spots lists the areas");await p.click('text=Practise my weak spots');await p.waitForSelector('.opt');
 s=await saved();ok(s.talks.length===1&&s.writings.length===1&&["present perfect","past tenses","prepositions"].every(c=>s.mistakes.some(m=>m.cat===c&&m.src!=="quiz")),"corrections from the text, the talk and the tests are in the mistake list");
 // listening: one wrong
 await nav(p,"Listening");await p.click('.scen button >> nth=0');await p.click('button:has-text("Play")');await p.waitForTimeout(100);await p.click('text=Show the questions');const title=await p.textContent('main h2');
 const keys=await p.evaluate(t=>LISTENING.find(x=>x.title===t).qs.map(q=>q.a),title);for(let q=0;q<keys.length;q++)await p.click(`.opts >> nth=${q} >> .opt[data-k="${q?keys[q]:(keys[q]+1)%4}"]`);await p.click('text=Check answers');
 ok(await score(p)===`${keys.length-1}/${keys.length}`,"listening result",await score(p));ok(JSON.stringify((await saved()).listening[0].miss)==="[0]","the missed listening question is remembered");
 await nav(p,"Assessment");await p.click('.grid2 .panel:nth-child(3) button');await passage("l",1,{play:true,b:'button:has-text("Next recording"), button:has-text("Finish")'});ok(await score(p)==="A2","listening test: only A2 right gives A2",await score(p));
 await nav(p,"Pronunciation");await p.click('button:has-text("Record")');await p.click('button:has-text("Stop")');await p.waitForSelector('.words');ok(/^\d+%$/.test(await score(p)),"shadowing shows a match",await score(p));await p.click('text=Save and next');
 await nav(p,"Today");ok(await p.locator('.mission li').count()>=2,"today has a plan");
 await nav(p,"Progress");ok((await p.textContent('main')).includes("3 questions on the same rule"),"progress says what a fixed mistake means");await p.screenshot({path:path.join(__dirname,'out','progress.png'),fullPage:true});
}else{for(const t of ['Weak spots','Listening','Pronunciation','Assessment','Progress']){await nav(p,t);const sw=await p.evaluate(()=>document.documentElement.scrollWidth);ok(sw<=390,"phone: "+t+" fits",sw)}}
await p.close()}
ok(!errs.length,"no page errors",errs);console.log(bad?bad+" failed":"all passed");await b.close();process.exit(bad?1:0)})().catch(e=>{console.log("  FAIL crashed: "+e.message);process.exit(1)});
