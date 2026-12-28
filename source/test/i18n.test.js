// Run: node test/i18n.test.js   Every text of the interface has a Hungarian version with the same values in it, and the learning material stays English.
const fs=require("fs"),vm=require("vm"),path=require("path");
const src=path.join(__dirname,"../src"),rd=f=>fs.readFileSync(f,"utf8");
let pass=0,fail=0;const ok=(c,m,d)=>{c?pass++:fail++;console.log((c?"  ok  ":"  FAIL ")+m+(c||!d?"":"\n       "+d))};
const list=a=>a.length+" missing:\n       "+a.slice(0,60).map(x=>JSON.stringify(x)).join("\n       ");

/* T("…") and T`…` in the code. Templates may contain other templates. */
function skipCode(s,i){for(let d=0;i<s.length;i++){const c=s[i];if(c==="{")d++;else if(c==="}"){if(!d)return i;d--}else if(c==="`")i=template(s,i+1).end;else if(c==='"'||c==="'"){for(i++;s[i]!==c;i++)if(s[i]==="\\")i++}}return i}
function template(s,i){let key="",n=0;for(;s[i]!=="`";i++){if(s[i]==="\\"){key+=s[i]+s[++i]}else if(s[i]==="$"&&s[i+1]==="{"){key+="{"+n+++"}";i=skipCode(s,i+2)}else key+=s[i]}return{key:key.replace(/\\n/g,"\n").replace(/\\(.)/g,"$1"),end:i}}
function keysOf(s){const out=[];for(const m of s.matchAll(/(?<![\w$.])T(`|\((?="))/g)){const i=m.index+m[0].length;if(m[1]==="`")out.push(template(s,i).key);else out.push(JSON.parse(/^"(?:[^"\\]|\\.)*"/.exec(s.slice(i))[0]))}return out}
const files=fs.readdirSync(src).filter(f=>f.endsWith(".js")&&f!=="i18n.js").map(f=>path.join(src,f)).concat(["account","update"].map(f=>path.join(__dirname,"../app/"+f+".js")));
const keys=new Set();for(const f of files)keysOf(rd(f)).forEach(k=>keys.add(k));
for(const m of rd(path.join(__dirname,"../app/android/src/com/levi20003/englishgym/MainActivity.java")).matchAll(/T\('([^']+)'\)/g))keys.add(m[1]); // the Android shell asks the page to show these
for(const m of rd(path.join(src,"shell.html")).matchAll(/data-tl?="([^"]+)"/g))keys.add(m[1]);

const ctx={console,localStorage:{getItem:()=>null}};vm.createContext(ctx);
for(const f of ["i18n","lang/hu","content","content2","content3","content4","content5","lang/hu-notes","logic","logic2","logic3","logic4","logic5","logic6"])vm.runInContext(rd(path.join(src,f+".js")).replace(/^const /gm,"var ").replace(/^let /gm,"var "),ctx);
const L=ctx,hu=L.DICT.hu;
ok(L.LANG==="hu","Hungarian is the language when nothing was chosen");
ok(keys.size>650,"the texts of the interface were found ("+keys.size+")");
const miss=[...keys].filter(k=>!(k in hu));ok(!miss.length,"every text in the code is translated",list(miss));

/* Labels and explanations that live in data. */
const data=new Set(),add=(...a)=>a.flat(3).forEach(x=>typeof x==="string"&&x&&data.add(x));
add(L.CATS,"other",L.SKILLS.map(x=>x),L.PRON.map(p=>[p.focus,p.tip]),L.TEXT_TYPES.map(t=>[t[1],t[2]]),L.PROMPTS.map(p=>[p.title,p.task]),Object.values(L.ASSESS_WRITING),L.SCENARIOS.map(s=>[s.title,s.desc,s.who]),L.SITUATIONS.map(s=>s[1]),L.DECK.map(c=>[c.note,c.type]),L.GRAMMAR.map(q=>q.n),Object.values(L.RULES).map(r=>r[0]),L.RANKS.map(r=>Array.isArray(r)?r.filter(x=>isNaN(x)):r.name));
add(L.BADGES.map(b=>Array.isArray(b)?b.filter(x=>typeof x==="string"&&/[ A-Z]/.test(x)):[b.name,b.how]),Object.values(L.MODE_LABEL),L.REAL_AUDIO.map(r=>r[r.length-1]));
const dm=[...data].filter(k=>!(k in hu));ok(!dm.length,"every label and explanation in the data is translated ("+data.size+")",list(dm));
const notes=L.GRAMMAR.filter(q=>q.n&&!L.NOTES_HU[q.id]);ok(!notes.length,"every built-in question has its own Hungarian explanation",list(notes.map(q=>q.id)));
const ids=new Set(L.GRAMMAR.map(q=>q.id));ok(Object.keys(L.NOTES_HU).every(i=>ids.has(i)),"no explanation belongs to a question that doesn't exist",Object.keys(L.NOTES_HU).filter(i=>!ids.has(i)).join());
const instr=L.GRAMMAR.concat(...Object.values(L.ASSESS_GRAMMAR)).map(q=>q.q).filter(q=>/^(Which|What|Where|Choose|Pick)\b.*\?$/.test(q)&&!/___/.test(q)&&!q.startsWith("Which fits? ")&&!(q in hu));
ok(!instr.length,"questions that are instructions are translated",list(instr));

const ph=s=>[...new Set(s.match(/\{\d+\}/g)||[])].sort().join();
const bad=Object.keys(hu).filter(k=>ph(k)!==ph(hu[k]));ok(!bad.length,"translations keep every value",list(bad));
const dead=Object.keys(hu).filter(k=>!keys.has(k)&&!data.has(k)&&/\{\d/.test(k));ok(!dead.length,"no translation is left over from a changed text",list(dead));
ok(!Object.values(hu).some(v=>!v),"no empty translation");
const raw=rd(path.join(src,"lang/hu.js")).split("\n").flatMap(l=>[...l.matchAll(/(?:^|,)"((?:[^"\\]|\\.)*)":"/g)].map(m=>m[1]));const seen={},dup=raw.filter(k=>seen[k]||!(seen[k]=1));ok(!dup.length,"no text is translated twice",list(dup));

L.LANG="hu";ok(L.T`Card ${3} of ${8}`==="Kártya: 3/8"&&L.T("Open|col")==="Nyitott"&&L.num(7.5)==="7,5","Hungarian output");
L.LANG="en";ok(L.T`Card ${3} of ${8}`==="Card 3 of 8"&&L.T("Open|col")==="Open"&&L.aiLang("x")==="","English output");
L.LANG="hu";ok(/Hungarian/.test(L.aiLang("the explanations")),"Claude is asked for Hungarian explanations");
console.log("\n"+pass+" passed, "+fail+" failed");process.exit(fail?1:0);
