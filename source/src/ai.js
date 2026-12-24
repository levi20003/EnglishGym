/* ================= ONE DOOR TO CLAUDE: daily limit, Stop, answer check, clear messages ================= */
/* The Claude version uses the viewer's own Claude account through the page's built-in access: no key, no server. */
const aiLimit=()=>P().aiLimit||AI_LIMIT;
const aiLeft=()=>Math.max(0,aiLimit()-aiUsed(S,today()));
const AI_NOT_SENT=["not_granted","sampling_disabled","not_declared","capability_disabled","capability_removed","invalid_request","prompt_too_large","rate_limited","session_expired"];
const AI_OFF=["not_granted","sampling_disabled","not_declared","capability_disabled","capability_removed"];
/* opts: tier, json, check(answer)->clean answer or null, signal, onText, cache. Never retries by itself. */
async function askClaude(input,opts){
  opts=opts||{};
  if(!sample)throw{code:"unavailable"};
  if(!aiLeft())throw{code:"daily_limit"};
  const o={modelTier:opts.tier||"default"},d=today();
  for(const k of["signal","onText","cache"])if(opts[k]!==undefined)o[k]=opts[k];
  aiCount(S,d,DEVICE_ID,1);save();
  let r;
  try{r=opts.json?await sample.json(input,o):await sample(input,o)}
  catch(e){
    const code=e&&e.code;
    if(AI_NOT_SENT.includes(code)){aiCount(S,d,DEVICE_ID,-1);save()}
    if(AI_OFF.includes(code))sample=null;
    throw e&&code?e:{code:"upstream_error"};
  }
  document.querySelectorAll(".aiuse").forEach(x=>x.textContent=aiUsageText());
  if(opts.check){r=opts.check(r);if(!r)throw{code:"invalid"}}
  return r;
}
function claudeErr(e){
  const c=e&&e.code;
  return c==="daily_limit"?T`You've used today's ${aiLimit()} Claude requests. Cards, quizzes, listening and mistake review still work. You can change the limit in Profile.`:
    c==="cancelled"?T("Stopped. Your work is kept."):
    c==="unavailable"||AI_OFF.includes(c)?T("Claude isn't available on this page right now. Everything else still works."):
    c==="rate_limited"?T("Claude is busy or your Claude plan's limit is reached. Your work is kept; try again later."):
    c==="session_expired"?T("You're signed out of Claude. Sign in again, then retry. Your work is kept."):
    c==="refused"?T("Claude couldn't answer this one. Change the text a little and try again."):
    c==="prompt_too_large"?T("That is too long for one request. Send a shorter text."):
    c==="invalid"||c==="invalid_json"||c==="empty_completion"?T("Claude's answer was incomplete, so nothing was saved from it. Your work is kept; try again."):
    T("The connection to Claude failed. Your work is kept; try again.");
}
/* "Working" line with a Stop button. Use one per request: w.signal goes into askClaude, w.done() removes it. */
function aiWait(label){
  const c=new AbortController(),el=h("div",{class:"row thinking"},h("span",{style:"flex:1 1 200px"},label),h("button",{class:"btn",type:"button",onclick:()=>c.abort()},T("Stop")));
  holdClock(90000);
  return{el,signal:c.signal,done(){el.remove();releaseClock()}};
}
const aiUsageText=()=>T`Claude requests today: ${aiUsed(S,today())} of ${aiLimit()}.`;
function aiUsage(){return sample?h("p",{class:"small muted"},h("span",{class:"aiuse"},aiUsageText())," ",h("button",{class:"linkbtn",type:"button",onclick:()=>go("profile")},T("Change limit"))):null}
