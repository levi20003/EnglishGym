/* ================= START ================= */
/* ---------- boot ---------- */
(function boot(){
  const local=loadLocal();keepBeforeV7(local);keepBeforeStrict(local);S=migrate(local);syncLang();paintLang();
  if(!S.started)S.started=today();
  if(local&&local.v!==2)saveLocal();
  const hv=(location.hash||"").slice(1);if(isView(hv))view=hv;
  S.repsTop=totalReps(S);grantBadges(S,today()); // earlier practice counts from the start; stored with the next save
  render();
  if(!window.claude||!window.claude.use){setStatus("device");return}
  const arrive=(name,set,views)=>window.claude.use(name).then(x=>{set(x);Can.asked[name]=true;if(x&&views.includes(view))softRender()}).catch(()=>{Can.asked[name]=true;if(views.includes(view))softRender()});
  arrive("sample",x=>sample=x,["today","write","speak","cards","assess","practice"]);
  arrive("dictation",x=>{dict=x;if(x)x.onState(({state})=>state==="listening"?holdClock(300000):releaseClock())},["write","speak","pron"]);
  arrive("downloads",x=>downloads=x,[]);
  arrive("tts",x=>tts=x,["today","listen","pron","assess","cards"]);
  if(STANDALONE){setStatus("device");return}
  Promise.all([window.claude.use("db"),window.claude.use("user")]).then(async([d,u])=>{
    const id=d&&u?await u.id():null;
    if(!id){setStatus("device");return}
    connectAccount(d,id);
  }).catch(()=>setStatus("device"));
})();
