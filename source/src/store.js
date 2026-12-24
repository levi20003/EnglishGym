/* ================= SAVING: this browser first, then the Claude account ================= */
const LSKEY="english-gym-v1";
const DEVICE_ID=(()=>{const mk=()=>"d"+Math.random().toString(36).slice(2,8);try{let x=localStorage.getItem("eg-device");if(!x){x=mk();localStorage.setItem("eg-device",x)}return x}catch(e){return mk()}})();
const Store={col:null,ready:false,busy:null,dirty:false,seen:null,written:{},coreWritten:null,timer:null,retryTimer:null,fails:0,localOk:true,status:window.claude&&!window.EG_STANDALONE?"loading":"device"};
/* A fraction of a millisecond that differs per device: two devices that save at the same moment still see that the other one saved. */
const DEVICE_TICK=(1+[...DEVICE_ID].reduce((x,c)=>(x*31+c.charCodeAt(0))%998,7))/1000;
const RETRY_MS=[5000,30000,120000,300000];
function loadLocal(){try{const r=localStorage.getItem(LSKEY);if(r)return JSON.parse(r)}catch(e){}return null}
/* The first time V7 runs, the progress as the earlier version left it is set aside once, unchanged. */
const BEFORE_V7="eg-before-v7";
function keepBeforeV7(local){
  if(!local||local.ui>=7||!hasProgress(local))return;
  try{const raw=localStorage.getItem(LSKEY);if(!localStorage.getItem(BEFORE_V7)&&raw.length<1800000)localStorage.setItem(BEFORE_V7,raw)}catch(e){} // a very large one stays out: it could fill the browser's storage
}
/* The same once more before mistakes are judged by rule (7.0.1). Skipped when both copies and the progress itself might not fit in the browser's storage. */
const BEFORE_STRICT="eg-before-7.0.1";
function keepBeforeStrict(local){
  if(!local||local.strictFrom||!hasProgress(local))return;
  try{const raw=localStorage.getItem(LSKEY);if(!localStorage.getItem(BEFORE_STRICT)&&raw.length*2.5+(localStorage.getItem(BEFORE_V7)||"").length<4500000)localStorage.setItem(BEFORE_STRICT,raw)}catch(e){}
}
const beforeStrict=()=>{try{return localStorage.getItem(BEFORE_STRICT)}catch(e){return null}};
const beforeV7=()=>{try{return localStorage.getItem(BEFORE_V7)}catch(e){return null}};
function saveLocal(){
  try{localStorage.setItem(LSKEY,JSON.stringify(S));Store.localOk=true}catch(e){Store.localOk=false}
  paintSync();return Store.localOk;
}
function save(){S.savedAt=Date.now();S.sv=SAVE_FORMAT;S.ui=7;saveLocal();queuePush(1200)}
function queuePush(ms){if(!Store.col)return;Store.dirty=true;clearTimeout(Store.timer);Store.timer=setTimeout(syncNow,ms)}
function setStatus(s){Store.status=s;paintSync()}
/* Status in the header; a bar with actions when something is actually wrong. */
function paintSync(){
  const e=document.getElementById("hdrSync"),bar=document.getElementById("savebar");if(!e||!bar)return;
  const bad=Store.status==="error"||(!Store.localOk&&Store.status!=="account"&&Store.status!=="saving");
  e.textContent=bad?T("Not fully saved"):T(({loading:"Connecting…",saving:"Saving…",account:"Saved to your account",device:"Saved on this device"})[Store.status]);
  e.className="pill"+(bad?" bad":"");
  const key=bad?(Store.localOk?"acct":"none"):"";if(bar.dataset.k===key)return;bar.dataset.k=key;bar.innerHTML="";bar.hidden=!bad;
  if(!bad)return;
  bar.append(h("span",{},Store.localOk?T("Your latest progress is saved in this browser but not in your account yet. The app keeps trying."):T("This browser isn't storing your progress. Export it before you close the page.")),
    Store.col?h("button",{class:"btn",onclick:()=>{Store.fails=0;syncNow()}},T("Try again")):null,h("button",{class:"btn",onclick:()=>go("profile")},T("Export")));
}
/* Bring a merged copy into the running app without breaking screens that hold a mistake or card in memory. */
function applyMerged(x){
  if(x===S)return;
  const old=new Map((S.mistakes||[]).map(m=>[m.id,m]));
  x.mistakes=x.mistakes.map(m=>{const o=old.get(m.id);return o&&o!==m?Object.assign(o,m):m});
  for(const k of Object.keys(S))if(!(k in x))delete S[k];
  Object.assign(S,x);syncLang();
}
const within=(p,ms)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r({code:"unavailable",message:"timeout"}),ms))]);
async function backup(id,json,updated){
  if(utf8Len(JSON.stringify({json}))<=DOC_LIMIT)return within(Store.col.doc(id).set({json,updated}),20000);
  const n=60000,of=Math.ceil(json.length/n); // 60,000 characters stay under the limit in any language
  for(let i=of-1;i>=0;i--)await within(Store.col.doc(id+"-"+i).set({part:json.slice(i*n,(i+1)*n),of,updated}),20000);
}
async function pull(){
  const snap=await within(Store.col.get(),20000);
  if(snap.metadata&&snap.metadata.fromCache)throw{code:"unavailable",message:"account copy not confirmed"};
  let core=null,data=null;const parts={};
  snap.docs.forEach(x=>{const v=x.data()||{};if(x.id==="state"){data=v;core=v.json?JSON.parse(v.json):null}else if(x.id.startsWith("p-"))parts[x.id]=v.json?JSON.parse(v.json):v.data||[]});
  Store.written={};for(const[n,l]of Object.entries(parts))Store.written[n]=JSON.stringify(l);
  Store.coreWritten=data&&data.json||null;Store.seen=data?data.updated:null;
  if(core){
    const has=id=>snap.docs.some(x=>x.id===id||x.id===id+"-0");
    // progress from an earlier version is copied, untouched, before it is joined: the account's and this browser's
    if(!core.sv&&hasProgress(core)&&!has("backup-v5"))await backup("backup-v5",data.json,data.updated||0);
    if(!S.sv&&hasProgress(S)&&!has("backup-"+DEVICE_ID))await backup("backup-"+DEVICE_ID,JSON.stringify(S),0);
    if(core.sv&&!(core.ui>=7)&&hasProgress(joinState(core,parts))&&!has("backup-v6"))await backup("backup-v6",JSON.stringify(joinState(core,parts)),data.updated||0);
    if(core.ui>=7&&!core.strictFrom&&hasProgress(joinState(core,parts))&&!has("backup-v7"))await backup("backup-v7",JSON.stringify(joinState(core,parts)),data.updated||0);
    const remote=migrate(joinState(core,parts));if(!remote.savedAt)remote.savedAt=data.updated||0;
    applyMerged(mergeStates(S,remote));saveLocal();
  }
  Store.ready=true;
}
async function push(){
  const cur=await within(Store.col.doc("state").get(),20000);
  if(cur.metadata&&cur.metadata.fromCache)throw{code:"unavailable",message:"account copy not confirmed"};
  const upd=cur.exists?cur.data().updated:null;
  if(upd!==Store.seen){await pull();softRender()} // another device saved in between: join first
  const{core,parts}=splitState(S);
  for(const[n,l]of Object.entries(parts)){const j=JSON.stringify(l);if(Store.written[n]===j)continue;Store.bump=true;await within(Store.col.doc(n).set({json:j}),20000);Store.written[n]=j}
  for(const n of Object.keys(Store.written))if(!parts[n]&&Store.written[n]!=="[]"){Store.bump=true;await within(Store.col.doc(n).set({json:"[]"}),20000);Store.written[n]="[]"}
  const json=JSON.stringify(core);
  // other devices look only at `updated`, so it must also change when just a history part was written
  if(json!==Store.coreWritten||Store.bump){const updated=Math.max(Date.now(),Math.floor(Store.seen||0)+1)+DEVICE_TICK;await within(Store.col.doc("state").set({json,updated,v:2}),20000);Store.coreWritten=json;Store.seen=updated;Store.bump=false}
}
/* One sync at a time. Never writes to the account before the account copy has been read. */
function syncNow(){
  if(!Store.col)return Promise.resolve();
  clearTimeout(Store.timer);clearTimeout(Store.retryTimer);
  if(Store.busy){Store.dirty=true;return Store.busy}
  Store.busy=(async()=>{
    setStatus(Store.ready?"saving":"loading");
    try{
      if(!Store.ready){await pull();softRender()}
      do{Store.dirty=false;await push()}while(Store.dirty);
      Store.fails=0;setStatus("account");
    }catch(e){
      Store.fails++;Store.dirty=true;
      setStatus(Store.fails<2?(Store.ready?"saving":"loading"):"error");
      Store.retryTimer=setTimeout(syncNow,RETRY_MS[Math.min(Store.fails-1,RETRY_MS.length-1)]);
    }finally{Store.busy=null}
  })();
  return Store.busy;
}
function connectAccount(db,id){Store.col=db.collection("data/users/"+id);return syncNow()}
/* Look for work done on another device when the page is opened again. */
async function refreshFromAccount(){
  if(!Store.col||Store.busy)return;
  if(!Store.ready||Store.dirty)return syncNow();
  try{const c=await within(Store.col.doc("state").get(),20000);if(c.exists&&!(c.metadata&&c.metadata.fromCache)&&c.data().updated!==Store.seen)await syncNow()}catch(e){}
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){saveLocal();if(Store.col&&Store.dirty)syncNow()}else refreshFromAccount()});
window.addEventListener("online",()=>{if(Store.dirty)syncNow()});
/* Same browser, second tab: join instead of letting the last tab win. */
window.addEventListener("storage",e=>{if(e.key!==LSKEY||!e.newValue)return;try{applyMerged(mergeStates(S,migrate(JSON.parse(e.newValue))));softRender()}catch(x){}});
