/* ================= INSTALLED APPS: account (email or Google) and sync =================
   Uses the owner's own Supabase project. Without a project in app/config.json none of this is shown. */
(function(){
const App=window.EG_APP,CFG=window.EG_CONFIG||{};
const sb=CFG.supabaseUrl&&CFG.supabaseKey&&window.supabase?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey,{auth:{flowType:"pkce",detectSessionInUrl:false,persistSession:true,autoRefreshToken:true,storageKey:"eg-auth"}}):null;
App.on=!!sb;App.user=null;
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){localStorage.setItem(k,v)},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const OWNER="eg-owner",stashKey=id=>LSKEY+"@"+id;
let mode="in",note="",recovering=false;

/* ---------- the account copy: the same documents the Claude version keeps, one row each, readable only by their owner ---------- */
function rows(uid){
  const T=()=>sb.from("eg_docs"),run=async q=>{const{data,error}=await q;if(error)throw{code:"unavailable",message:error.message};return data};
  const snap=(id,r)=>({id,exists:!!r,data:()=>r?r.data:undefined,metadata:{fromCache:false}});
  return{
    get:async()=>{const l=await run(T().select("id,data").eq("user_id",uid).order("id"));return{docs:l.map(r=>snap(r.id,r)),metadata:{fromCache:false}}},
    doc:id=>({
      get:async()=>snap(id,(await run(T().select("id,data").eq("user_id",uid).eq("id",id)))[0]),
      set:async v=>{await run(T().upsert({user_id:uid,id,data:v},{onConflict:"user_id,id"}))}
    })};
}
function disconnect(){
  clearTimeout(Store.timer);clearTimeout(Store.retryTimer);
  Object.assign(Store,{col:null,ready:false,dirty:false,seen:null,written:{},coreWritten:null,fails:0});setStatus("device");
}
/* Progress on this device belongs to nobody (it joins the account) or to an earlier account (it is set aside for that account). */
function claim(uid){
  const owner=ls.get(OWNER);
  if(owner&&owner!==uid){
    ls.set(stashKey(owner),JSON.stringify(S)); // throws when storage is full: then nothing is switched
    const mine=ls.get(stashKey(uid));
    const next=migrate(mine?JSON.parse(mine):null);if(!next.started)next.started=today();
    applyMerged(next);ls.del("eg-draft");ls.del("eg-talk");
  }
  ls.set(OWNER,uid);saveLocal();ls.del(stashKey(uid));
}
async function connect(user){
  if(App.user&&App.user.id===user.id&&Store.col){App.user=user;return}
  while(Store.busy)await Store.busy;
  try{claim(user.id)}catch(e){note=T("This device has no space left to keep the other account's progress, so you were not signed in. Export it first.");App.user=null;await sb.auth.signOut({scope:"local"});return}
  App.user=user;mode="in";Store.ready=false;Store.col=rows(user.id);
  paint();if(!touched||view==="account")render();
  syncNow();
}
const FAIL={invalid_credentials:"Wrong email or password. If you registered with Google, use the Google button.",email_not_confirmed:"Confirm your email first: open the link we sent you.",user_already_exists:"There is already an account with this email. Sign in instead.",weak_password:"Use a longer password: at least 8 characters.",over_email_send_rate_limit:"Too many emails were sent. Wait an hour, then try again.",over_request_rate_limit:"Too many tries. Wait a few minutes.",email_address_not_authorized:"This address can't receive emails from the app yet. Use Google, or ask the app's owner.",email_address_invalid:"Check the email address.",same_password:"Choose a password you haven't used here before.",signup_disabled:"New registrations are closed.",flow_state_not_found:"This link was opened too late or on another device. Try again here.",flow_state_expired:"This link has expired. Try again.",bad_code_verifier:"This link belongs to another try. Start again."};
const why=e=>T(FAIL[e&&e.code])||(e&&(e.name==="AuthRetryableFetchError"||/fetch|network/i.test(e.message||""))?T("No connection to the account service. Check your internet; your progress is safe on this device."):T("That didn't work. Try again in a moment."));
const must=async p=>{const{data,error}=await p;if(error)throw error;return data};

/* The browser or an email link comes back to the app with a one-time code. */
let lastBack="";
window.egAuthBack=async url=>{
  if(!sb||!url||url===lastBack)return;lastBack=url;
  const u=new URL(url),q=u.searchParams,h=new URLSearchParams(u.hash.slice(1)),err=q.get("error_code")||h.get("error_code")||q.get("error")||h.get("error"),code=q.get("code");
  if(code){
    try{const d=await must(sb.auth.exchangeCodeForSession(code));recovering=d.redirectType==="recovery"||recovering;note="";if(recovering)go("account");else{toast(T("Signed in"));if(view==="account")go("today")}}
    catch(e){note=e&&e.name==="AuthPKCECodeVerifierMissingError"?T("Your email is confirmed. Sign in with your password here."):why(e);go("account")}
  }else if(err){note=err==="access_denied"?T("Sign-in was cancelled."):err==="otp_expired"?T("This link has expired or was already used. Ask for a new one."):T("Sign-in didn't finish. Try again.");go("account")}
};

/* ---------- screens ---------- */
VIEW_LABEL.account="Account";PARENT.account="profile";
function field(label,attrs){return h("label",{class:"f"},label,h("input",attrs))}
function form(title,sub,fields,button,act,...more){
  const msg=h("p",{class:"small",role:"alert"},note);note="";
  const b=h("button",{class:"btn primary",type:"submit"},button);
  const f=h("form",{class:"panel authform",onsubmit:async e=>{e.preventDefault();b.disabled=true;msg.className="small";msg.textContent="";try{const r=await act(Object.fromEntries(new FormData(f)));if(r)msg.textContent=r}catch(x){msg.className="small bad-t";msg.textContent=why(x)}b.disabled=false}},
    h("h1",{},title),sub?h("p",{class:"muted small"},sub):null,...fields,msg,h("div",{class:"row"},b),...more);
  return f;
}
const tab=(m,l)=>h("button",{type:"button",class:"chipbtn"+(mode===m?" on":""),"aria-pressed":String(mode===m),onclick:()=>{mode=m;render()}},l);
const email=()=>field(T("Email"),{type:"email",name:"email",id:"acEmail",autocomplete:"email",required:true});
const pass=n=>field(n?T("Password (at least 8 characters)"):T("Password"),{type:"password",name:"password",id:"acPass",autocomplete:n?"new-password":"current-password",minlength:n?8:null,required:true});
const joinNote=()=>{const o=ls.get(OWNER);return o?T("Another account's progress on this device is kept separately and comes back when it signs in."):hasProgress(S)?T("The progress on this device is kept and added to your account."):T("Your progress will follow you between Windows and Android.")};
VIEWS.account=m=>{
  if(!sb){go("profile");return}
  if(recovering&&App.user){m.append(form(T("Choose a new password"),"",[pass(true)],T("Save password"),async d=>{await must(sb.auth.updateUser({password:d.password}));recovering=false;toast(T("Password changed"));go("profile")}));return}
  if(App.user){go("profile");return}
  if(mode==="forgot"){m.append(form(T("Reset your password"),T("We'll email you a link. Open it on this device."),[email()],T("Send link"),async d=>{await must(sb.auth.resetPasswordForEmail(d.email,{redirectTo:App.redirect}));returnT("If this address has an account, a link is on its way. Leave the app open.")},h("button",{class:"linkbtn",type:"button",onclick:()=>{mode="in";render()}},T("Back to sign in"))));return}
  const up=mode==="up";
  const g=h("button",{class:"btn big gbtn",type:"button",onclick:async()=>{
    g.disabled=true;
    try{const d=await must(sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:App.redirect,skipBrowserRedirect:true,queryParams:{prompt:"select_account"}}}));
      if(App.kind==="web")location.assign(d.url);else{App.open(d.url);wait.textContent=T("Finish signing in with Google in your browser. This app continues by itself.")}
    }catch(e){wait.textContent=why(e)}
    g.disabled=false}},T("Continue with Google")),wait=h("p",{class:"small",role:"status"});
  m.append(form(up?T("Create your account"):T("Sign in"),joinNote(),[h("div",{class:"lenpick",role:"group","aria-label":T("Account")},tab("in",T("Sign in")),tab("up",T("Create account"))),g,wait,h("p",{class:"small muted or"},T("or with email")),email(),pass(up)],up?T("Create account"):T("Sign in"),
    async d=>{
      if(up){const r=await must(sb.auth.signUp({email:d.email,password:d.password,options:{emailRedirectTo:App.redirect}}));if(!r.session)returnT("Check your inbox: open the link we sent to confirm your address. If you already have an account, sign in instead.");}
      else await must(sb.auth.signInWithPassword({email:d.email,password:d.password}));
      toast(T("Signed in"));go("today")},
    up?null:h("button",{class:"linkbtn",type:"button",onclick:()=>{mode="forgot";render()}},T("Forgot your password?")),
    h("p",{class:"small muted"},T("You can use the whole app without an account. Your password goes only to the account service, never into your progress file."))));
};
async function leave(){
  if(Store.dirty||Store.busy)await Promise.race([syncNow(),new Promise(r=>setTimeout(r,6000))]);
  await sb.auth.signOut({scope:"local"});
}
function accountPanel(){
  const box=h("div",{class:"panel"},h("h3",{},T("Account")));
  if(!sb)return null;
  if(!App.user){box.append(h("p",{class:"small muted"},T("Sign in to use the same progress on Windows and Android.")),h("div",{class:"row"},h("button",{class:"btn primary",onclick:()=>{mode="in";go("account")}},T("Sign in")),h("button",{class:"btn",onclick:()=>{mode="up";go("account")}},T("Create account"))));return box}
  const out=h("div",{});
  box.append(h("p",{},T("Signed in as "),h("b",{},App.user.email||T("your account"))),h("p",{class:"small muted"},T("Your progress is saved on this device and in your account. After signing out, a copy stays on this device.")),
    h("div",{class:"row"},h("button",{class:"btn",onclick:leave},T("Sign out")),h("button",{class:"btn ghost",onclick:()=>{out.innerHTML="";const i=h("input",{type:"text",id:"acDelete",autocomplete:"off"}),b=h("button",{class:"btn",onclick:async()=>{
        if(i.value.trim()!=="DELETE"){toast(T("Type DELETE to confirm."));return}
        b.disabled=true;while(Store.busy)await Store.busy;const col=Store.col;disconnect();const{error}=await sb.rpc("delete_my_account");
        if(error){toast(T("That didn't work. Your account is unchanged."));Store.col=col;syncNow();b.disabled=false;return}
        ls.del(OWNER);await sb.auth.signOut({scope:"local"});toast(T("Account deleted. The copy on this device stays."))}},T("Delete my account"));
      out.append(h("label",{class:"f"},T("This deletes your account and the progress saved in it, and can't be undone. The copy on this device stays. Type DELETE to confirm."),i),h("div",{class:"row"},b))}},T("Delete account…"))),out);
  return box;
}
function themePanel(){
  const row=h("div",{class:"lenpick",role:"group","aria-label":T("Colours")});
  const draw=()=>{row.innerHTML="";[["system",T("Like the device")],["light",T("Light")],["dark",T("Dark")]].forEach(([v,l])=>row.append(h("button",{type:"button",class:"chipbtn"+(App.theme===v?" on":""),"aria-pressed":String(App.theme===v),onclick:()=>{App.setTheme(v);draw()}},l)))};
  draw();return h("div",{class:"panel"},h("h3",{},T("Colours")),row);
}
const profile=VIEWS.profile;
VIEWS.profile=m=>{profile(m);m.prepend(...[accountPanel(),themePanel()].filter(Boolean))};

/* ---------- header: colour switch and sign-in ---------- */
const sun="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5",moon="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z";
ICONS.sun=sun;ICONS.moon=moon;
const themeB=h("button",{class:"iconbtn",type:"button",onclick:()=>{App.setTheme(App.dark()?"light":"dark");if(view==="profile"&&!touched)render()}});
const acctB=h("button",{class:"btn small-btn",type:"button",onclick:()=>{if(!App.user)mode="in";go(App.user?"profile":"account")}});
document.querySelector(".topin").append(themeB,acctB);
function paint(){
  const d=App.dark();themeB.innerHTML="";themeB.append(icon(d?"sun":"moon"));themeB.setAttribute("aria-label",d?T("Use light colours"):T("Use dark colours"));themeB.title=themeB.getAttribute("aria-label");
  acctB.hidden=!sb;acctB.textContent=App.user?T("Account"):T("Sign in");
}
App.onpaint=paint;paint();

if(sb){
  sb.auth.onAuthStateChange((ev,session)=>{setTimeout(()=>{ // never call the client inside its own callback
    if(ev==="PASSWORD_RECOVERY"){recovering=true}
    if(session&&session.user)connect(session.user).then(()=>{if(recovering)go("account")});
    else if(ev==="SIGNED_OUT"){App.user=null;disconnect();paint();render()}
  },0)});
  if(App.kind==="web"&&/[?&#](code|error)=/.test(location.search+location.hash)){const back=location.href;history.replaceState(null,"",location.pathname);window.egAuthBack(back)}
  if(window.EGAndroid){const b=window.EGAndroid.takeAuthUrl();if(b)window.egAuthBack(b)}
}
const hv=(location.hash||"").slice(1);if(isView(hv))view=hv;
render();
})();
