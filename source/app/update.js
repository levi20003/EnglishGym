/* ================= INSTALLED APPS: new versions =================
   The app's shell looks for a newer version and downloads it in the background; the person decides when to install it.
   Without an address in app/update-source.json none of this is shown. */
(function(){
const App=window.EG_APP,A=window.EGAndroid,W=App.kind==="windows"&&typeof window.egUpdateCheck==="function";
const N=A&&A.checkUpdate?{check:()=>A.checkUpdate(),install:c=>A.installUpdate(c),copy:async()=>A.copy(),drop:()=>A.dropCopy()}
  :W?{check:()=>egUpdateCheck(),install:c=>egUpdateInstall(c),copy:()=>egCopy(),drop:()=>egDropCopy()}:null;
if(!N)return;
const HOUR=3600000,LATER="eg-update-later";
const U=App.update={state:"idle",version:"",notes:{},busy:false,at:0};
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};

/* The copy made just before an update: joined only when the web storage missed the last moments. */
const restored=(async()=>{
  const raw=await N.copy();if(!raw)return;
  try{
    const c=JSON.parse(raw),owner=get("eg-owner");
    if((!owner||owner===c.owner)&&(c.state.savedAt||0)>(S.savedAt||0)){applyMerged(mergeStates(S,migrate(c.state)));if(!saveLocal())return;softRender()} // not stored: keep the copy for the next start
  }catch(e){}
  await N.drop();
})();

function check(){
  if(U.busy||U.state==="checking")return;
  U.at=Date.now();if(U.state!=="ready")U.state="checking";N.check();paint();
}
window.egOn("update",d=>{
  const ended=["failed","cancelled","notallowed"].includes(d.state);
  if(ended){
    U.busy=false;N.drop();
    toast(d.state==="failed"?T("The update didn't work. Nothing was changed; try again later."):d.state==="cancelled"?T("Not updated. You can do it any time."):T("Android needs your permission before the app can update itself."));
  }else if(d.state!=="offline"||U.state!=="ready"){ // one already downloaded stays ready without a connection
    U.state=d.state;
    if(d.state==="ready"){U.version=d.version;try{U.notes=JSON.parse(d.notes||"{}")||{}}catch(e){U.notes={}}}
  }
  paint();if(view==="today"&&!ended&&d.state==="ready")softRender();
});
async function install(){
  if(U.busy)return;U.busy=true;paint();
  await restored;save();
  N.install(JSON.stringify({owner:get("eg-owner"),state:S}));
}

/* ---------- on Today ---------- */
function buttons(){
  return h("button",{class:"btn primary",type:"button","data-update":"",disabled:U.busy,onclick:install},U.busy?T("Updating…"):T("Update now"));
}
const what=()=>App.kind==="android"?T("It takes a few seconds and closes the app. Open it again afterwards. Your progress stays."):T("It takes a few seconds. The app closes and opens again by itself. Your progress stays.");
function news(){const l=U.notes[LANG]||U.notes.en||[];return l.length?h("ul",{class:"small"},l.map(x=>h("li",{},x))):null}
function banner(){
  if(U.state!=="ready"||get(LATER)===U.version+" "+today())return null;
  const e=h("div",{class:"banner",id:"updateBanner"},h("div",{style:"flex:1 1 240px"},h("b",{},T`English Gym ${U.version} is ready`),news(),h("p",{class:"small muted"},what())),
    buttons(),h("button",{class:"btn ghost",type:"button",onclick:()=>{try{localStorage.setItem(LATER,U.version+" "+today())}catch(x){}e.remove()}},T("Later")));
  return e;
}
const day=VIEWS.today;VIEWS.today=m=>{day(m);const b=banner();if(b)m.prepend(b)};

/* ---------- in Profile ---------- */
const panel=h("div",{class:"panel",id:"updatePanel"});
function paint(){
  document.querySelectorAll("#updateBanner [data-update]").forEach(b=>{b.disabled=U.busy;b.textContent=U.busy?T("Updating…"):T("Update now")});
  panel.innerHTML="";if(U.state==="off"){panel.remove();return}
  const line=U.state==="ready"?T`English Gym ${U.version} is ready`:U.state==="checking"?T("Looking for a new version…"):U.state==="none"?T("You have the newest version."):U.state==="offline"?T("Couldn't look for a new version. Check your internet; the app works without it."):U.state==="bad"?T("The new version didn't pass the safety check, so it was not installed."):"";
  panel.append(h("h3",{},T("App version")),h("p",{class:"small"},"English Gym "+window.EG_VERSION),h("p",{class:"small muted",role:"status"},line));
  if(U.state==="ready")panel.append(...[news(),h("p",{class:"small muted"},what()),h("div",{class:"row"},buttons())].filter(Boolean));
  else panel.append(h("div",{class:"row"},h("button",{class:"btn",type:"button",disabled:U.state==="checking",onclick:check},T("Check for updates"))));
}
const prof=VIEWS.profile;VIEWS.profile=m=>{prof(m);m.append(panel);paint()};

/* Phones keep an app open for days, so coming back to it counts as opening it. */
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&Date.now()-U.at>HOUR)check()});
check();
})();
