// Browser test for in-app updates, with stand-ins for the phone's and the Windows shell. Run after build-pwa.sh: node test/update.smoke.js
const {chromium}=require('playwright');const path=require('path'),http=require('http'),fs=require('fs'),D=path.resolve(__dirname,'../pwa/dist');
const srv=http.createServer((q,r)=>{const u=q.url==='/'?'/index.html':q.url.split('?')[0];fs.readFile(D+u,(e,b)=>{r.writeHead(e?404:200,{'content-type':u.endsWith('html')?'text/html':u.endsWith('js')?'text/javascript':'font/woff2'});r.end(b)})}).listen(0);
const F='http://127.0.0.1:'+srv.address().port+'/';
(async()=>{const b=await chromium.launch();let fails=0;const errs=[],ok=(c,m)=>{console.log((c?"  ok  ":"  FAIL ")+m);if(!c)fails++};
const open=async(kind,answer,copy,lang)=>{const cx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),p=await cx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(([kind,answer,copy,lang])=>{
    if(lang){const old=Storage.prototype.getItem;Storage.prototype.getItem=function(k){const v=old.call(this,k);return v===null&&k==="eg-lang"?lang:v}}
    const L=window.__log=[];window.__copy=copy;window.__answer=answer;
    const say=()=>setTimeout(()=>window.__answer&&window.egEvent("update",window.__answer),50);
    const check=()=>{L.push("check");say()},install=c=>{L.push("install");window.__copy=c},drop=()=>{L.push("drop");window.__copy=""};
    if(kind==="android")window.EGAndroid={systemDark:()=>false,takeAuthUrl:()=>"",canListen:()=>false,setDark(){},open(){},speak(){},stopSpeak(){},listen(){},stopListen(){},saveFile(){},setLang(){},reminder:()=>-1,setReminder(){},practised(){},checkUpdate:check,installUpdate:install,copy:()=>window.__copy,dropCopy:drop};
    if(kind==="windows"){window.egOpen=()=>{};window.egDark=()=>{};window.egUpdateCheck=async()=>check();window.egUpdateInstall=async c=>install(c);window.egCopy=async()=>window.__copy;window.egDropCopy=async()=>drop()}
  },[kind,answer,copy||"",lang||""]);
  await p.goto(F);await p.waitForTimeout(400);return p};
const ready={state:"ready",version:"7.0.1",notes:JSON.stringify({hu:["Magyar újdonság <b>"],en:["English news"]})},log=p=>p.evaluate(()=>__log),n=(p,s)=>p.locator(s).count();
for(const kind of ["android","windows"]){
  const p=await open(kind,ready);
  ok((await log(p))[0]==="check"&&await n(p,'#updateBanner')===1,kind+": opening the app finds the new version");
  const t=await p.textContent('#updateBanner');ok(t.includes("Elérhető az English Gym 7.0.1")&&t.includes("Magyar újdonság <b>")&&!t.includes("English news"),kind+": Hungarian banner with what's new");
  ok(t.includes(kind==="android"?"Utána nyisd meg újra":"magától újra megnyílik"),kind+": says what happens to the window");
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),kind+": fits a phone screen");
  if(process.env.SHOT&&kind==="android")await p.screenshot({path:process.env.SHOT});
  await p.evaluate(()=>{S.custom.push({id:"z",w:"kept",def:"x",ex:"y"})});await p.click('#updateBanner [data-update]');await p.waitForTimeout(100);
  const c=JSON.parse(await p.evaluate(()=>__copy));ok((await log(p)).includes("install")&&c.state.custom.some(x=>x.w==="kept"),kind+": progress is handed over with the update");
  ok(await p.locator('#updateBanner [data-update]').isDisabled(),kind+": can't be started twice");
  await p.evaluate(()=>egEvent("update",{state:"cancelled"}));ok(await p.locator('#updateBanner [data-update]').isEnabled()&&await p.evaluate(()=>__copy)==="",kind+": after a refusal everything carries on");
  await p.evaluate(()=>go('profile'));ok((await p.textContent('#updatePanel')).includes("7.0.1"),kind+": also offered in Profile");
  await p.evaluate(()=>egEvent("update",{state:"offline"}));ok(await n(p,'#updatePanel [data-update]')===1,kind+": a downloaded version stays ready offline");
  await p.evaluate(()=>go('today'));await p.click('#updateBanner >> text=Később');await p.evaluate(()=>{go('learn');go('today')});ok(await n(p,'#updateBanner')===0,kind+": Later hides it for today");
  await p.context().close();
}
for(const [st,text] of [["none","A legújabb verziót használod."],["offline","enélkül is működik"],["bad","nem ment át"]]){
  const p=await open("android",{state:st});ok(await n(p,'#updateBanner')===0&&await n(p,'.hero')===1,st+": Today opens as usual");
  await p.evaluate(()=>go('profile'));ok((await p.textContent('#updatePanel')).includes(text),st+": Profile explains it");await p.click('#updatePanel button');await p.waitForTimeout(120);ok((await log(p)).filter(x=>x==="check").length===2,st+": can be asked again");await p.context().close()}
{const p=await open("android",{state:"off"});await p.evaluate(()=>go('profile'));ok(!await p.isVisible('#updatePanel'),"no address: nothing is shown");await p.context().close()}
{const p=await open("android",ready,"","en");ok((await p.textContent('#updateBanner')).includes("English news"),"English interface shows the English notes");await p.context().close()}
{const p=await open(null,null);ok(await n(p,'#updatePanel')===0&&await n(p,'#updateBanner')===0,"the plain web version is unchanged");await p.context().close()}
{ // the web storage lost the last moments before the update
  const st={v:2,sv:6,ui:7,savedAt:Date.now()+1000,custom:[{id:"c1",w:"last word",def:"x",ex:"y"}],cards:{d0:{ease:2.5,interval:3,reps:2,lapses:0,due:"2026-12-30"}}};
  const p=await open("android",{state:"none"},JSON.stringify({owner:null,state:st}));
  ok(await p.evaluate(()=>JSON.parse(localStorage.getItem("english-gym-v1")).custom.some(x=>x.w==="last word")&&S.cards.d0.reps===2)&&(await log(p)).includes("drop"),"lost moments come back from the copy");await p.context().close();
  const q=await open("android",{state:"none"},JSON.stringify({owner:"someone else",state:st}));ok(await q.evaluate(()=>S.custom.length===1),"a fresh storage takes the copy");await q.context().close();
  const r=await open("android",{state:"none"},JSON.stringify({owner:null,state:Object.assign({},st,{savedAt:1})}));await r.evaluate(()=>save());
  await r.evaluate(()=>{localStorage.setItem("eg-owner","me")});await r.addInitScript(s=>{window.__copy=s;window.EGAndroid.copy=()=>s},JSON.stringify({owner:"someone else",state:Object.assign({},st,{savedAt:Date.now()+9e6,custom:[{id:"q",w:"foreign",def:"",ex:""}]})}));
  await r.reload();await r.waitForTimeout(400);ok(!await r.evaluate(()=>S.custom.some(x=>x.w==="foreign")),"another account's copy is never mixed in");await r.context().close();
}
ok(!errs.length,"no page errors "+JSON.stringify(errs));console.log(fails?fails+" failed":"all passed");await b.close();process.exit(fails?1:0)})();
