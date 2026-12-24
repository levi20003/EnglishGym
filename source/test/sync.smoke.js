// Saving tests in a real browser with a fake account store shared by two "devices". Run: node test/sync.smoke.js [outdir]
const {chromium}=require('playwright');const path=require('path');
const out=process.argv[2]||path.join(__dirname,'out');
const page0='file://'+path.resolve(__dirname,'../english-gym.html');
(async()=>{const b=require('./english')(await chromium.launch());let fails=0;const errs=[];const ok=(c,m)=>{console.log((c?"  ok  ":"  FAIL ")+m);if(!c)fails++};
const mk=()=>({docs:{},fail:false,cache:false,writes:0,big:0});
const T=new Date(),iso=k=>{const d=new Date(T);d.setDate(d.getDate()+k);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const v5=n=>({v:2,profile:null,cards:Object.fromEntries(Array.from({length:n},(_,i)=>['d'+i,{interval:3,reps:2,lapses:0,ease:2.5,due:iso(-1),stab:3,diff:5,last:iso(-4)}])),custom:[],mistakes:[{id:"m1",d:iso(-5),cat:"articles",src:"writing",q:"a apple",yours:"a apple",correct:"an apple",note:"",uses:[],fixedAt:null}],events:[{d:iso(-4),cat:"articles",ok:true,src:"quiz",qid:"g1"}],revStats:{},writings:[],talks:[],activity:{[iso(-4)]:20},tests:[],assess:[{d:iso(-4),skill:"grammar",level:"B1"}],skills:{},genItems:[],missions:{},listening:[],pron:[],started:iso(-9),fixStats:{},planMin:null});
async function device(acct,local,delay){
  const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__acct',async(op,id,body)=>{if(delay)await new Promise(r=>setTimeout(r,delay));if(acct.fail)return{err:"unavailable"};
    if(op==="set"){const n=Buffer.byteLength(body);acct.big=Math.max(acct.big,n);if(n>262144)return{err:"invalid_argument"};acct.docs[id]=body;acct.writes++;return{}}
    if(op==="get")return{doc:acct.docs[id]||null,cache:acct.cache};return{docs:acct.docs,cache:acct.cache}});
  await p.addInitScript(`if(${local?1:0}&&!localStorage.getItem("english-gym-v1"))localStorage.setItem("english-gym-v1",${JSON.stringify(JSON.stringify(local||null))});
   (()=>{const call=async(...a)=>{const r=await window.__acct(...a);if(r.err)throw{code:r.err,message:"x"};return r};const snap=(id,j,c)=>({id,exists:!!j,data:()=>j?JSON.parse(j):undefined,metadata:{fromCache:!!c}});
   const doc=id=>({get:async()=>{const r=await call("get",id);return snap(id,r.doc,r.cache)},set:async v=>{await call("set",id,JSON.stringify(v))}});
   const db={collection:()=>({doc,get:async()=>{const r=await call("list");return{docs:Object.entries(r.docs).map(([i,j])=>snap(i,j,r.cache)),metadata:{fromCache:!!r.cache}}}})};
   window.claude={use:async n=>n==="db"?db:n==="user"?{id:async()=>"u1"}:null}})()`);
  await p.goto(page0);await p.waitForTimeout(500);
  p.settle=()=>p.evaluate(async()=>{await syncNow();while(Store.busy)await Store.busy});
  p.cards=()=>p.evaluate(()=>Object.keys(S.cards).length);p.sync=()=>p.textContent('#hdrSync');return p}
// 1. upgrade: browser has newer v5 work than the account
{const a=mk();a.docs.state=JSON.stringify({json:JSON.stringify(v5(10)),updated:1000,v:2});
 const p=await device(a,v5(50));await p.settle();
 ok(await p.cards()===50,"newer work in the browser survives opening (v5 cut 50 cards to 10)");
 ok(JSON.parse(a.docs["backup-v5"].length?a.docs["backup-v5"]:"{}").json===JSON.stringify(v5(10)),"untouched copy of the v5 account data is kept");
 ok(Object.keys(JSON.parse(JSON.parse(a.docs.state).json).cards).length===50,"account now has all 50 cards");
 ok((await p.sync())==="Saved to your account","status: "+await p.sync());
 const e=await p.evaluate(()=>[S.events.length,S.mistakes.length,S.assess.length,S.activity]);ok(e[0]===1&&e[1]===1&&e[2]===1,"history not doubled or lost "+JSON.stringify(e));
 // 2. second device, empty browser, then both work at the same time
 const q=await device(a,null);await q.settle();ok(await q.cards()===50,"second device receives everything");
 await p.evaluate(()=>{recordEvent(S,"passive",true,"quiz","pc",today());S.cards.d60={due:today(),last:today(),reps:1,interval:1};save()});
 await q.evaluate(()=>{recordEvent(S,"linkers",true,"quiz","phone",today());addMistake(S,{cat:"articles",src:"writing",yours:"a apple",correct:"an apple"},today());save()});
 await Promise.all([p.settle(),q.settle()]);await p.evaluate(()=>refreshFromAccount());await q.evaluate(()=>refreshFromAccount());await p.settle();await q.settle();await p.evaluate(()=>refreshFromAccount());
 const [x,y]=await Promise.all([p,q].map(z=>z.evaluate(()=>[S.events.map(e=>e.qid).sort().join(),Object.keys(S.cards).length,S.mistakes[0].n])));
 ok(JSON.stringify(x)===JSON.stringify(y)&&x[0]==="g1,pc,phone"&&x[1]===51&&x[2]===2,"both devices end with both sets of work "+JSON.stringify([x,y]));
 // 2b. both save in the very same millisecond: each must still notice the other's work
 for(const z of [p,q])await z.evaluate(()=>{const t=Date.now()+60000;window.__now=Date.now;Date.now=()=>Math.floor(t/600000)*600000+600000});
 await p.evaluate(()=>{recordEvent(S,"passive",true,"quiz","same-pc",today());save()});await q.evaluate(()=>{recordEvent(S,"linkers",true,"quiz","same-phone",today());save()});
 await Promise.all([p.settle(),q.settle()]);for(const z of [p,q,p])await z.evaluate(()=>refreshFromAccount());await q.settle();await p.evaluate(()=>refreshFromAccount());
 const same=await Promise.all([p,q].map(z=>z.evaluate(()=>S.events.filter(e=>/^same-/.test(e.qid)).length)));ok(same.join()==="2,2","saving in the same millisecond loses nothing "+same);
 for(const z of [p,q])await z.evaluate(()=>{Date.now=window.__now});
 // 3. account unreachable, then back
 a.fail=true;await p.evaluate(()=>{S.cards.d61={due:today(),last:today(),reps:1,interval:1};save()});await p.settle();await p.settle();
 ok(await p.isVisible('#savebar')&&(await p.sync())==="Not fully saved","clear warning when the account can't be reached");await p.screenshot({path:path.join(out,'v6-savebar-390.png')});
 a.fail=false;await p.click('#savebar button:has-text("Try again")');await p.settle();ok(!(await p.isVisible('#savebar'))&&JSON.parse(JSON.parse(a.docs.state).json).cards.d61,"saves after the connection returns and the warning goes away");
 // 4. typing is not interrupted by a background update
 await p.click('nav.tabs button:has-text("Practise")');await p.click('#subtabs button:has-text("Writing")');await p.fill('#writeText','My text');await q.evaluate(()=>{S.cards.d62={due:today(),last:today(),reps:1,interval:1};save()});await q.settle();await p.evaluate(()=>refreshFromAccount());await p.settle();
 ok(await p.inputValue('#writeText')==='My text'&&await p.evaluate(()=>!!S.cards.d62),"background update joins without wiping typed text")}
// 4b. an empty newer account copy: nothing lost, this browser's earlier progress is copied first
{const a=mk();const empty=v5(0);Object.assign(empty,{mistakes:[],events:[],assess:[],activity:{},savedAt:Date.now()});a.docs.state=JSON.stringify({json:JSON.stringify(empty),updated:Date.now(),v:2});const mine=Object.assign(v5(40),{planMin:20});const p=await device(a,mine);await p.settle();
 ok(await p.cards()===40&&await p.evaluate(()=>S.planMin)===20,"an empty account copy clears neither cards nor 'Time today'");const id=Object.keys(a.docs).filter(k=>k.startsWith("backup-"));ok(id.length===1&&id[0]!=="backup-v5"&&Object.keys(JSON.parse(JSON.parse(a.docs[id[0]]).json).cards).length===40,"this browser's progress is backed up, the empty copy is not: "+id)}
// 5. an unconfirmed (offline) account copy must never be written over
{const a=mk();a.cache=true;a.docs.state=JSON.stringify({json:JSON.stringify(v5(30)),updated:5,v:2});const p=await device(a,v5(5));await p.settle();await p.settle();ok(a.writes===0,"no write before the account copy is confirmed");a.cache=false;await p.evaluate(()=>syncNow());await p.settle();ok(await p.cards()===30,"joined once confirmed")}
// 6. heavy use stays under the document limit
{const a=mk();const s=v5(100);for(let i=0;i<6000;i++)s.events.push({d:iso(-Math.floor(i/50)),cat:"present perfect",ok:i%2===0,src:"practice",qid:"gen-abcd"+i%99});for(let i=0;i<40;i++)s.writings.push({d:iso(-i),title:"t",text:"szöveg ".repeat(280)+i});
 const p=await device(a,s);await p.settle();ok(a.big<262144&&(await p.sync())==="Saved to your account","6000 answers + 40 texts save; largest document "+Math.round(a.big/1024)+" KB in "+Object.keys(a.docs).length+" documents");
 const q=await device(a,null);await q.settle();ok(await q.evaluate(()=>S.events.length)===6000&&await q.evaluate(()=>S.writings.length)===40,"and load again on another device")}
// 7. slow account on a new device: usable at once, work joined later
{const a=mk();a.docs.state=JSON.stringify({json:JSON.stringify(v5(20)),updated:5,v:2});const p=await device(a,null,1500);ok((await p.textContent('main')).includes("Looking for your saved progress"),"loading message while the account is read");await p.evaluate(()=>{S.cards.d90={due:today(),last:today(),reps:1,interval:1};save()});await p.settle();ok(await p.cards()===21,"work done while loading is joined")}
// 8. two tabs
{const ctx=await b.newContext();const p=await ctx.newPage(),q=await ctx.newPage();for(const z of [p,q]){await z.goto(page0);await z.waitForTimeout(200)}await p.evaluate(()=>{S.cards.d1={last:today(),reps:1};save()});await q.waitForTimeout(200);await q.evaluate(()=>{S.cards.d2={last:today(),reps:1};save()});ok(await q.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem("english-gym-v1")).cards).length)===2,"two tabs keep each other's work")}
// 9. timer
{const ctx=await b.newContext();const p=await ctx.newPage();await p.clock.install();await p.goto(page0);const sec=()=>p.evaluate(()=>secondsOf((S.time||{})[today()]));const run=async s=>{for(let i=0;i<s;i+=5)await p.clock.runFor(5000)};
 await run(120);ok(!(await sec()),"no time counted on Today");await p.evaluate(()=>go("quiz"));await p.mouse.click(600,300);await run(60);const s1=await sec();ok(s1>=50&&s1<=65,"one active minute counted: "+s1+"s");await run(600);const s2=await sec();ok(s2<=100,"stops after 90 s without activity: "+s2+"s")}
// 10. storage blocked
{const ctx=await b.newContext();const p=await ctx.newPage();await p.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new Error("quota")}});await p.goto(page0);await p.evaluate(()=>save());ok((await p.textContent('#savebar')).includes("isn't storing"),"warns when the browser can't store progress")}
// 11. sections, keyboard, old links
{const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));for(const v of ["today","learn","cards","quiz","listen","weak","skills","write","speak","pron","progress","assess","profile","practice","fix"]){await p.goto(page0+"#"+v);await p.reload();await p.waitForTimeout(60);const r=await p.evaluate(()=>[view,document.documentElement.scrollWidth,document.querySelectorAll('nav.tabs [aria-current]').length,[...document.querySelectorAll('nav.tabs button')].every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().bottom<=innerHeight)]);if(r[0]!==v||r[1]>390||r[2]!==1||!r[3])ok(false,v+" "+JSON.stringify(r))}ok(true,"all 15 screens open by link and fit a phone");
 await p.goto(page0);await p.keyboard.press('Tab');ok(await p.evaluate(()=>document.activeElement.className)==="skip","first Tab reaches Skip to content");await p.evaluate(()=>go("learn"));ok(await p.evaluate(()=>document.activeElement.id)==="main","focus moves to the new screen");await p.screenshot({path:path.join(out,'v6-learn-390.png')});await p.evaluate(()=>go("today"));await p.screenshot({path:path.join(out,'v6-today-390.png')});await p.setViewportSize({width:1280,height:900});await p.evaluate(()=>go("skills"));await p.screenshot({path:path.join(out,'v6-skills-1280.png')})}
ok(errs.length===0,"no page errors "+JSON.stringify(errs));console.log(fails?fails+" failed":"all passed");await b.close();process.exit(fails?1:0)})();
