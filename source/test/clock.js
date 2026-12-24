/* Moves "today" for a test: EG_DAY=3 node test/hungarian.smoke.js runs it as if it were three days later, in Node and in the page. Load it before anything uses a date. */
const off=(Number(process.env.EG_DAY)||0)*864e5;
if(off){
  const shift=off=>{const D=Date;globalThis.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off)}static now(){return D.now()+off}}};
  shift(off);
  const {chromium}=require("playwright"),launch=chromium.launch.bind(chromium);
  chromium.launch=async(...a)=>{const b=await launch(...a);for(const k of ["newContext","newPage"]){const old=b[k].bind(b);b[k]=async(...x)=>{const c=await old(...x);await c.addInitScript(shift,off);return c}}return b};
}
