// Prepares an update for the installed apps: node app/release.js <folder>   (after building both apps)
// The folder then holds the two installers and update.json, the signed version list. Everything in it goes to the address in update-source.json, update.json last.
// EG_UPDATE_KEY points to update-key.pem. Never publish that file: whoever has it can offer updates to the installed apps.
const fs=require("fs"),path=require("path"),crypto=require("crypto");
const app=__dirname,to=process.argv[2],version=fs.readFileSync(path.join(app,"VERSION"),"utf8").trim();
if(!to||!process.env.EG_UPDATE_KEY)throw new Error("usage: EG_UPDATE_KEY=… node app/release.js <folder>");
const key=crypto.createPrivateKey(fs.readFileSync(process.env.EG_UPDATE_KEY));
const pub=crypto.createPublicKey(key).export({type:"spki",format:"der"}).toString("base64");
if(pub!==JSON.parse(fs.readFileSync(path.join(app,"update-source.json"),"utf8")).key)throw new Error("this key doesn't belong to update-source.json: the installed apps would refuse the update");
fs.mkdirSync(to,{recursive:true});
const part=(from,file)=>{const b=fs.readFileSync(path.join(app,"out",from));fs.writeFileSync(path.join(to,file),b);return{file,size:b.length,sha256:crypto.createHash("sha256").update(b).digest("hex")}};
const payload=Buffer.from(JSON.stringify({version,notes:JSON.parse(fs.readFileSync(path.join(app,"NOTES.json"),"utf8")),
  android:part("EnglishGym.apk",`EnglishGym-${version}.apk`),windows:part("EnglishGym-Setup.exe",`EnglishGym-Setup-${version}.exe`)}));
fs.writeFileSync(path.join(to,"update.json"),JSON.stringify({payload:payload.toString("base64"),sig:crypto.sign("sha256",payload,key).toString("base64")}));
console.log("English Gym "+version+" is ready in "+to);
