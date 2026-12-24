// Browser test for the 6.3 look: Today, quests, surprise, rewards, keys, sounds, reminder, contrast. Run after build-pwa.sh: node test/look.smoke.js
const {chromium}=require('playwright');const path=require('path');
// served over http like the real apps: a file:// page can read empty storage right after a reload
const http=require('http'),fs=require('fs'),D=path.resolve(__dirname,'../pwa/dist');
const srv=http.createServer((q,r)=>{const u=q.url==='/'?'/index.html':q.url.split('?')[0];fs.readFile(D+u,(e,b)=>{r.writeHead(e?404:200,{'content-type':u.endsWith('html')?'text/html':u.endsWith('js')?'text/javascript':'font/woff2'});r.end(b)})}).listen(0);const F='http://127.0.0.1:'+srv.address().port+'/';
const iso=k=>{const d=new Date();d.setDate(d.getDate()-k);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const old={v:2,sv:6,profile:{name:"Paulik",level:"B1",minutes:10,goals:[],interests:[],balance:50,weekDays:5},cards:{d0:{ease:2.5,interval:3,reps:2,lapses:0,due:iso(-2)}},custom:[{id:"c1",w:"my own word",def:"x",ex:"y"}],mistakes:[{id:"m1",d:iso(0),cat:"articles",src:"quiz",q:"x ___",yours:"a",correct:"an",note:"",uses:[]}],events:[{d:iso(3),cat:"articles",ok:true,src:"quiz",qid:"a"}],revStats:{},writings:[{rid:"w1",d:iso(3),title:"Old text",text:"hello",score:6}],talks:[],tests:[],assess:[],skills:{},genItems:[],missions:{},listening:[],pron:[],activity:{},started:iso(9)};
for(let k=1;k<8;k++)old.activity[iso(k)]=12;
(async()=>{const b=require('./english')(await chromium.launch());let fails=0;const errs=[],ok=(c,m)=>{console.log((c?"  ok  ":"  FAIL ")+m);if(!c)fails++};
const open=async(o,seed,shell)=>{const p=await b.newPage({serviceWorkers:'block',...o});p.on('pageerror',e=>errs.push(e.message));
  if(shell)await p.addInitScript(()=>{const log=window.__log=[];let hr=-1;window.EGAndroid={systemDark:()=>false,takeAuthUrl:()=>"",canListen:()=>false,setDark(){},open(){},speak(){},stopSpeak(){},listen(){},stopListen(){},saveFile(){},reminder:()=>hr,setReminder(h){hr=h;log.push("r"+h)},practised(d){log.push("p"+d)}}});
  await p.addInitScript(s=>{if(s&&!localStorage.getItem("english-gym-v1"))localStorage.setItem("english-gym-v1",s)},seed?JSON.stringify(seed):"");await p.goto(F);await p.waitForTimeout(300);return p};
const nulls=p=>p.evaluate(()=>/(^|[^a-z])(null|undefined|NaN)([^a-z]|$)/.test(document.querySelector('main').innerText));
const S=p=>p.evaluate(()=>JSON.parse(localStorage.getItem("english-gym-v1")));
{ // earlier progress, a whole session
  const p=await open({viewport:{width:1280,height:900}},old,true);
  ok((await p.textContent('.hero h1')).endsWith(", Paulik"),"greets by name");ok((await p.textContent('.flame b'))==="7","7-day streak is kept");ok((await p.textContent('.weekt')).includes("1 rest day saved"),"rest day earned after 7 days");
  ok(await p.locator('dialog[open]').count()===0,"nothing pops up over old progress at the start");
  await p.click('text=Only 2 minutes?');
  for(let i=0;i<5;i++){const a=await p.evaluate(()=>{const q=document.querySelector('.ask').textContent;return[...GRAMMAR].filter(x=>x.q===q).map(x=>x.a)[0]});const n=a==null?1:1+await p.evaluate(a=>[...document.querySelectorAll('.opt')].findIndex(b=>b.dataset.k===String(a)),a);await p.keyboard.press(String(n));if(i===0)ok(await p.locator('.opt.right').count()===1,"number keys answer a question");await p.locator('.answer button').click()}
  await p.waitForTimeout(100);ok(/\+\d+ reps/.test(await p.textContent('.cheer')),"reward after a round: "+await p.textContent('.cheer b'));ok((await p.textContent('.cheer')).includes("8-day streak"),"streak goes to 8");
  ok((await p.evaluate(()=>__log)).includes("p"+iso(0)),"the phone reminder is told about today's practice");
  let s=await S(p);ok(s.missions[iso(0)].quick&&s.repsTop>=16&&s.badges.s7&&s.badges.t1,"round, reps and earned badges saved");
  ok(s.custom.length===1&&s.writings[0].title==="Old text"&&s.mistakes.some(m=>m.id==="m1")&&s.cards.d0.reps===2,"earlier progress is untouched");ok(JSON.stringify(s.skills)==="{}","no level appears from practice");
  // surprise opens only after all three quests
  await p.evaluate(()=>go('today'));ok(await p.locator('.gift').isDisabled(),"surprise is locked until the quests are done");
  await p.evaluate(()=>{const d=today();S.revStats[d]={n:9,ok:9};S.activity[d]=12;for(let i=0;i<9;i++)recordEvent(S,"articles",true,"quiz","z"+i,d);S.pron=[{d,id:"a"},{d,id:"b"}];S.fixStats[d]={n:2,ok:2};S.missions[d].cards=true;render()});
  await p.click('.gift.ready');ok(await p.locator('.phrase h3').count()===1,"surprise gives a phrase card");await p.click('.phrase >> text=Add to my word cards');
  s=await S(p);ok(Object.keys(s.boxes).length===1&&s.custom.length===2,"phrase and new word card saved");
  await p.reload();await p.waitForTimeout(300);ok(await p.locator('.phrase').count()===1&&await p.locator('.gift').count()===0,"one surprise a day, still there after a restart");
  // plan done: a celebration on Today, closed with one click
  await p.evaluate(()=>{const d=today(),st=planToday().steps;st.slice(1).forEach(x=>S.missions[d][x.key]=true);delete S.missions[d][st[0].key];render();finishActivity(st[0].key)});await p.waitForTimeout(50);await p.evaluate(()=>go('today'));
  await p.waitForSelector('dialog[open]');ok((await p.textContent('dialog')).includes("today's plan done"),"finishing the plan is celebrated");for(let i=0;i<6&&await p.locator('dialog[open]').count();i++){await p.click('dialog button');await p.waitForTimeout(150)}
  ok(await p.locator('dialog').count()===0,"celebration closes");ok((await p.textContent('.hero')).includes("One more quick round"),"finished day offers a bonus, not more duty");
  // settings
  await p.evaluate(()=>go('profile'));await p.click('text=Sounds off');ok(await p.evaluate(()=>!Fx.sound()),"sounds can be switched off");await p.selectOption('#remind','19');ok((await p.evaluate(()=>__log)).includes("r19"),"reminder time goes to the phone");await p.selectOption('#remind','');ok((await p.evaluate(()=>__log)).includes("r-1"),"reminder can be switched off");
  await p.close();
}
{ // brand-new person
  const p=await open({viewport:{width:390,height:844}},null);
  ok(await p.locator('text=Make it yours.').count()===1,"new person is invited to set up");ok((await p.textContent('.flame b'))==="0","starts at zero");ok(await p.locator('#remind').count()===0,"no reminder setting where it can't work");await p.close();
}
for(const [w,c] of [[390,"light"],[390,"dark"],[1280,"light"],[1280,"dark"]]){ // layout and contrast
  const p=await open({viewport:{width:w,height:844},colorScheme:c,reducedMotion:"reduce"},old);let bad=[];
  for(const v of ["today","learn","cards","quiz","weak","skills","write","speak","pron","progress","assess","profile"]){
    await p.evaluate(v=>go(v),v);await p.waitForTimeout(60);
    if(await nulls(p))bad.push(v+': shows null');if(v==='cards'){await p.click('.panel .btn.primary');if(await nulls(p))bad.push('card back shows null')}if(v==='quiz'){for(let i=0;i<4&&await p.locator('.opt').count();i++){await p.click('.opt >> nth=0');if(await nulls(p))bad.push('answer shows null');await p.click('.answer button')}}
    const r=await p.evaluate(()=>{
      const out=[],cv=document.createElement("canvas").getContext("2d",{willReadFrequently:true}),rgb=x=>{cv.clearRect(0,0,1,1);cv.fillStyle=x;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]};
      const lum=a=>{const f=a.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
      if(document.documentElement.scrollWidth>innerWidth)out.push("overflow "+document.documentElement.scrollWidth);
      for(const e of document.querySelectorAll("main *,header *")){
        if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||!e.offsetParent||e.closest("svg,select,:disabled,.future,.heror,nav.tabs"))continue;
        let bg=null,op=1;for(let x=e;x;x=x.parentElement){op*=+getComputedStyle(x).opacity;if(!bg){const q=rgb(getComputedStyle(x).backgroundColor);if(q[3]>.95)bg=q}}
        const f=rgb(getComputedStyle(e).color),z=f.slice(0,3).map((v,i)=>v*op+bg[i]*(1-op)),a=lum(z),b=lum(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),fs=parseFloat(getComputedStyle(e).fontSize);
        if(k<(fs>=24?3:4.5))out.push(`${k.toFixed(2)} "${e.textContent.trim().slice(0,24)}" .${e.className}`);
      }
      for(const e of document.querySelectorAll("main .tile")){if(e.scrollWidth>e.clientWidth+1||(innerWidth<500&&e.closest(".wide")&&e.clientWidth<300))out.push("squeezed tile "+e.textContent)}
      for(const e of document.querySelectorAll("main button")){const q=e.getBoundingClientRect();if(innerWidth<500&&q.height&&q.height<36&&!e.matches(".linkbtn,.speak,.seg button"))out.push("small button "+e.textContent)}
      return out});
    bad.push(...r.map(x=>v+": "+x));
  }
  bad=[...new Set(bad)];ok(!bad.length,`${w}px ${c}: readable text, no sideways scrolling${bad.length?"\n       "+bad.slice(0,14).join("\n       "):""}`);
  if(w===390){await p.evaluate(()=>go('progress'));const g=await p.evaluate(()=>{const a=document.querySelector(".navball").getBoundingClientRect(),b=document.querySelector('nav.tabs [aria-current] svg').getBoundingClientRect();return[a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2]});ok(Math.hypot(...g)<2.5,"the round marker sits on the active section ("+g.map(x=>x.toFixed(1))+"px)")}
  await p.close();
}
ok(!errs.length,"no page errors "+JSON.stringify(errs));console.log(fails?fails+" failed":"all passed");await b.close();process.exit(fails?1:0)})();
