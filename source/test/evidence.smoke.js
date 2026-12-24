// Opening version 7.0.0 progress in this version: nothing is lost, an untouched copy is kept, and a mistake is fixed only by its own rule.
// Run: node test/evidence.smoke.js [outdir]
require('./clock');const {chromium}=require('playwright');const path=require('path');
const out=process.argv[2]||path.join(__dirname,'out'),page0='file://'+path.resolve(__dirname,'../english-gym.html');
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),ago=k=>{const d=new Date();d.setDate(d.getDate()-k);return iso(d)};
const st={v:2,sv:6,ui:7,savedAt:1,started:ago(60),profile:{name:"Paulik",level:"B1",minutes:20,goals:[],interests:["Travel"],balance:50,weekDays:5},prefs:{lang:["en",1]},
 cards:{d0:{ease:2.5,interval:3,reps:2,lapses:0,due:ago(0),last:ago(3),first:ago(9)}},custom:[],events:[{d:ago(2),cat:"articles",ok:true,src:"quiz",qid:"g-ar2"}],revStats:{[ago(2)]:{n:10,ok:9}},writings:[],talks:[],tests:[],genItems:[],missions:{[ago(2)]:{quiz:true}},activity:{[ago(2)]:20},fixStats:{},
 listening:[{d:ago(2),id:"x",lvl:"B1",score:3,of:4,plays:1}],pron:[],
 assess:[{d:ago(31),skill:"reading",set:"A",score:10,of:12,level:"C1",conf:"medium"},{d:ago(3),skill:"grammar",set:"A",score:12,of:20,level:"B1",conf:"medium"}],
 mistakes:[{id:"old-open",d:ago(9),cat:"articles",src:"quiz",qid:"g-ar3",q:"He is ___ best developer in our team.",yours:"a",correct:"the",note:"",uses:[{d:ago(2),qid:"g-ar2"}],fixedAt:null,rv:{due:ago(-5)}},
  {id:"old-fixed",d:ago(20),cat:"prepositions",src:"quiz",qid:"g-pr2",q:"x ___",yours:"on",correct:"in",note:"",uses:[],fixedAt:ago(10)},
  {id:"new-rule",d:ago(1),cat:"prepositions",src:"quiz",qid:"g-pr3",q:"It depends ___ the budget.",yours:"from",correct:"on",rule:"pr-word",note:"depend on",uses:[{d:ago(1),qid:"g-pr2",r:"pr-word"}],fixedAt:null,rv:{due:ago(0)}}]};
st.skills={reading:st.assess[0],grammar:st.assess[1]};
(async()=>{const b=await chromium.launch();let bad=0;const errs=[];const ok=(c,m,d)=>{if(!c)bad++;console.log((c?"  ok  ":"  FAIL ")+m+(c||d===undefined?"":"  "+JSON.stringify(d)))};
const ctx=await b.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__filename); // a page without the app, so nothing saves over the prepared progress
await p.evaluate(x=>localStorage.setItem("english-gym-v1",x),JSON.stringify(st));await p.waitForTimeout(300);await p.goto(page0);await p.waitForTimeout(300);
const S=()=>p.evaluate(()=>JSON.parse(JSON.stringify(S))),view=v=>p.evaluate(v=>go(v),v);
let s=await S();ok(["cards","events","revStats","assess","mistakes","listening"].every(k=>JSON.stringify(s[k])===JSON.stringify(st[k]))&&s.v===2&&s.activity[ago(2)]===20,"everything from 7.0.0 is there, unchanged");
ok(await p.evaluate(()=>localStorage.getItem("eg-before-7.0.1"))===JSON.stringify(st),"an untouched copy from before is kept");
await view("profile");ok((await p.textContent('#backup')).includes("before version 7.0.1"),"the copy can be saved as a file");
await view("assess");ok((await p.textContent('.grid2 .panel:nth-child(2)')).includes("fixed order"),"an old reading result says why it is less certain");await p.screenshot({path:path.join(out,'ev-assess.png'),fullPage:true});
await view("progress");let t=await p.textContent('main');ok(/1\s*mistakes practised/.test(t)&&/0\s*mistakes fixed/.test(t),"an old fix is shown as practised, not as fixed");await p.screenshot({path:path.join(out,'ev-progress.png'),fullPage:true});
await view("weak");ok((await p.textContent('main')).includes("the preposition that belongs to a verb or adjective"),"weak spots name the rule");
await view("fix");await p.fill('#fixIn','on');await p.click('button:has-text("Check")');await p.screenshot({path:path.join(out,'ev-fix.png')});await p.click('button:has-text("I got it right")');s=await S();let m=s.mistakes.find(x=>x.id==="new-rule");
ok(m.uses.length===2&&m.uses[1].qid==="g-pr3"&&!m.fixedAt,"typing the missed answer from memory counts once",m.uses);
const q=await p.evaluate(()=>{const t=document.querySelector('.ask,main h2:last-of-type')&&[...document.querySelectorAll('main h2')].pop().textContent,x=GRAMMAR.find(q=>q.q===t);return x&&{id:x.id,a:x.a,rule:x.rule}});ok(q&&q.rule==="pr-word"&&q.id!=="g-pr3","the follow-up question is on the same rule",q);
await p.click(`.opt[data-k="${q.a}"]`);s=await S();m=s.mistakes.find(x=>x.id==="new-rule");ok(m.fixedAt===ago(0)&&m.proof==="rule","three questions on the rule over two days fix it",m);await p.screenshot({path:path.join(out,'ev-fresh.png')});
ok(s.mistakes.find(x=>x.id==="old-open").uses.length===1,"the open mistake of another category got nothing");
await view("progress");t=await p.textContent('main');ok(/1\s*mistakes fixed/.test(t),"it is now counted as fixed");ok(s.strictFrom===ago(0)&&t.includes("first try of a word"),"the change in how recall is counted is explained");
await p.waitForTimeout(300);await p.reload();await p.waitForTimeout(300);ok((await S()).mistakes.find(x=>x.id==="new-rule").proof==="rule"&&await p.evaluate(()=>localStorage.getItem("eg-before-7.0.1"))===JSON.stringify(st),"saved after a reload; the copy is still the original");
await p.evaluate(()=>setLang("hu"));for(const v of ["progress","assess","weak","fix","profile"]){await view(v);await p.waitForTimeout(60);const r=await p.evaluate(()=>[[...I18N_MISSING],document.documentElement.scrollWidth]);ok(!r[0].length&&r[1]<=390,"Hungarian: "+v,r)}
await view("progress");await p.screenshot({path:path.join(out,'ev-progress-hu.png'),fullPage:true});
ok(!errs.length,"no page errors",errs);console.log(bad?bad+" failed":"all passed");await b.close();process.exit(bad?1:0)})().catch(e=>{console.log("  FAIL crashed: "+e.message);process.exit(1)});
