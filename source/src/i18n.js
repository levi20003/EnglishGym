/* ================= INTERFACE LANGUAGE =================
   The English text in the code is the key; src/lang/<code>.js holds the other languages. Learning material (sentences, texts, questions) is never translated.
   T("Save")            fixed text or a label from a list
   T`Card ${i} of ${n}` text with values; the key is "Card {0} of {1}", and a translation may use the values in any order
   TX(text)             translate if it is known, otherwise show it as it is (notes and titles that may also come from Claude or from earlier versions)
   A new language: one more file in src/lang, one line in LANGS, and its name in AI_LANG. test/i18n.test.js lists anything missing. */
const LANGS=[["hu","Magyar"],["en","English"]];
const AI_LANG={hu:"Hungarian",en:"English"};
const DICT={};
const I18N_MISSING=new Set(); // read by the tests
let LANG=(()=>{try{const l=localStorage.getItem("eg-lang");if(LANGS.some(x=>x[0]===l))return l}catch(e){}return"hu"})();
function T(s,...v){
  const key=s&&s.raw?s.reduce((a,x,i)=>a+(i?"{"+(i-1)+"}":"")+x,""):s;
  if(typeof key!=="string"||!key)return key;
  let out=key;
  if(LANG!=="en"){const d=DICT[LANG]||{};if(key in d)out=d[key];else I18N_MISSING.add(key)}
  else out=key;
  return v.length?out.replace(/\{(\d+)\}/g,(m,i)=>v[i]==null?"":String(v[i])):out.replace(/\|[a-z]+$/,"");
}
function TX(s){const d=DICT[LANG];return d&&typeof s==="string"&&s in d?d[s]:s}
/* Decimal numbers follow the language: 7.5 or 7,5. */
const num=n=>n==null?n:LANG==="hu"?String(n).replace(".",","):String(n);
/* Added to every request whose answer explains something, so the explanations match the interface. */
function aiLang(parts){return LANG==="en"?"":`\nLanguage: write ${parts} in natural, simple ${AI_LANG[LANG]}. Keep every English example, quotation, correction, exercise sentence and answer option in English. JSON keys, categories and fixed values stay exactly as given above.`}
