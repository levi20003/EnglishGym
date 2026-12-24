/* The older tests look for English texts, so they open the app with English chosen. Hungarian is tested in hungarian.smoke.js and i18n.test.js. */
module.exports=b=>{
  // answered on reading: writing to the storage before the page starts makes the test browser lose later writes
  const set=()=>{const old=Storage.prototype.getItem;Storage.prototype.getItem=function(k){const v=old.call(this,k);return v===null&&k==="eg-lang"?"en":v}};
  for(const k of ["newContext","newPage"]){const old=b[k].bind(b);b[k]=async(...a)=>{const x=await old(...a);await x.addInitScript(set);return x}}
  return b;
};
