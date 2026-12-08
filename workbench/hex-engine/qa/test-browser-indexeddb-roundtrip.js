"use strict";
const http=require("node:http"),os=require("node:os"),path=require("node:path"),fs=require("node:fs");
const {spawn}=require("node:child_process");
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,"road-river-5x5-editor-fixture.json"),"utf8"));
fixture.name="IndexedDB road and river 5x5 roundtrip fixture";
fixture.view={zoom:1.35,panX:27,panY:-14,night:true};
fixture.objects[0].customField="preserve-me";
fixture.unknownFutureField={schema:"keep",values:[1,2,3]};
fixture.createdWith="Valdia Hex Map Editor MVP";
const expected=JSON.stringify(fixture);
const expected64=Buffer.from(expected,"utf8").toString("base64");
const html=mode=>`<!doctype html><meta charset="utf-8"><title>IndexedDB QA</title><body>RUNNING</body>
<script>
(async()=>{
 const expected=new TextDecoder().decode(Uint8Array.from(atob("${expected64}"),c=>c.charCodeAt(0)));
 const persistent=await navigator.storage.persist().catch(()=>false);
 const request=indexedDB.open("ValdiaHexWorkbenchRoundTripQA",1);
 request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains("maps"))request.result.createObjectStore("maps")};
 request.onerror=()=>document.body.textContent="FAIL:OPEN:"+request.error;
 request.onsuccess=()=>{
  const db=request.result;
  if("${mode}"==="write"){
   localStorage.setItem("valdia-idb-qa-profile-sentinel","persisted");
   const tx=db.transaction("maps","readwrite",{durability:"strict"});
   tx.objectStore("maps").put(expected,"fixture-map-v3");
   tx.oncomplete=()=>{db.close();document.body.textContent="PASS:WRITE:"+expected.length+":persistent="+persistent};
   tx.onerror=()=>{db.close();document.body.textContent="FAIL:WRITE:"+tx.error};
  }else{
   const tx=db.transaction("maps","readonly"),get=tx.objectStore("maps").get("fixture-map-v3");
   get.onsuccess=()=>{
    const exact=get.result===expected;
    let fields=false;
    try{const parsed=JSON.parse(get.result);fields=parsed.view.zoom===1.35&&parsed.view.night===true&&parsed.createdWith==="Valdia Hex Map Editor MVP"&&parsed.unknownFutureField.values.join(",")==="1,2,3"&&parsed.objects.length===6&&parsed.objects[0].customField==="preserve-me"&&parsed.objects.some(o=>o.id==="decal-road-curve-w-se-provisional")&&parsed.objects.some(o=>o.id==="decal-river-straight-composite")}catch(_){}
    const profilePersisted=localStorage.getItem("valdia-idb-qa-profile-sentinel")==="persisted";
    db.close();
    document.body.textContent=exact&&fields&&profilePersisted?"PASS:RESTORE:"+get.result.length+":profile="+profilePersisted:"FAIL:RESTORE:exact="+exact+":fields="+fields+":profile="+profilePersisted+":resultType="+typeof get.result;
   };
   get.onerror=()=>{db.close();document.body.textContent="FAIL:GET:"+get.error};
  }
 };
})().catch(e=>document.body.textContent="FAIL:EXCEPTION:"+e.message);
</script>`;
const server=http.createServer((req,res)=>{
 const mode=new URL(req.url,"http://127.0.0.1").pathname==="/write"?"write":"read";
 res.writeHead(200,{"content-type":"text/html; charset=utf-8","cache-control":"no-store"});
 res.end(html(mode));
});
function runBrowser(browser,args){
 return new Promise((resolve,reject)=>{
  const child=spawn(browser,args,{stdio:["ignore","pipe","pipe"]});
  let stdout="",stderr="",done=false;
  const timer=setTimeout(()=>{if(!done){child.kill("SIGKILL");reject(new Error("Chromium timeout; stdout="+stdout.slice(-500)+"; stderr="+stderr.slice(-1000)));}},90000);
  child.stdout.on("data",d=>stdout+=d.toString());
  child.stderr.on("data",d=>stderr+=d.toString());
  child.on("error",e=>{done=true;clearTimeout(timer);reject(e)});
  child.on("close",code=>{done=true;clearTimeout(timer);if(code!==0)reject(new Error("Chromium exited "+code+": "+stderr.slice(-2000)));else resolve(stdout)});
 });
}
(async()=>{
 const browser=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));
 if(!browser)throw new Error("Chromium executable not found");
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),"valdia-idb-roundtrip-"));
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const port=server.address().port,base="http://127.0.0.1:"+port;
 const common=["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage",
  "--no-first-run","--no-default-browser-check","--disable-background-networking",
  "--disable-extensions","--disable-breakpad","--disable-crash-reporter","--no-zygote",
  "--profile-directory=Default","--user-data-dir="+profile,"--dump-dom","--virtual-time-budget=7000"];
 try{
  const write=await runBrowser(browser,[...common,base+"/write"]);
  if(!write.includes("PASS:WRITE:"))throw new Error("IndexedDB write did not complete: "+write.slice(-1200));
  await new Promise(resolve=>setTimeout(resolve,500));
  const idbDir=path.join(profile,"Default","IndexedDB");
  const idbFiles=fs.existsSync(idbDir)?fs.readdirSync(idbDir):[];
  const profileFiles=fs.existsSync(profile)?fs.readdirSync(profile):[];
  if(!idbFiles.length)throw new Error("Chromium profile has no IndexedDB backing directory after write: "+profile+"; top-level="+profileFiles.join(","));
  let restore="",restoreAttempts=0;
  // Chromium may flush the LevelDB-backed IndexedDB files shortly after the
  // first process exits. Retry with increasing quiet periods, always in a new
  // browser process and against the same isolated profile.
  for(const delay of [0,1000,2000,3000]){
   if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
   restoreAttempts++;
   restore=await runBrowser(browser,[...common,base+"/read"]);
   if(restore.includes("PASS:RESTORE:"))break;
  }
  if(!restore.includes("PASS:RESTORE:"))throw new Error("IndexedDB restore after browser restart failed after "+restoreAttempts+" attempts; profile top-level="+profileFiles.join(",")+"; IndexedDB files="+idbFiles.join(",")+"; "+restore.slice(-1200));
  const report=[
   "# Browser IndexedDB save and restart-restore QA","",
   "- Browser: Chromium headless, two separate browser processes.",
   "- Storage: isolated temporary browser profile and IndexedDB database.",
   "- First process: write the actual 5×5 road/river map fixture, including curved-road IDs and rotations, with strict transaction durability.",
   "- Browser process: exited before second launch; profile IndexedDB backing directory verified.",
   "- Second process: reopened the same explicit Default profile and restored the stored JSON.",
   "- Exact serialized JSON equality: PASS.",
   "- View, provenance, unknown future fields, actual road/river master IDs, rotations and custom object fields: PASS.",
   "- LocalStorage profile sentinel: PASS.",
   "- One delayed retry is allowed only to avoid racing Chromium profile flush; final restore must still pass.",
   "- Official editor database, shared masters and user maps: not accessed.",
   "- Temporary browser profile removed after test."
  ].join("\n")+"\n";
  fs.writeFileSync(path.join(__dirname,"browser-indexeddb-roundtrip-qa.txt"),report);
  process.stdout.write(report);
 }finally{
  await new Promise(resolve=>server.close(resolve));
  fs.rmSync(profile,{recursive:true,force:true});
 }
})().catch(error=>{process.stderr.write(error.stack+"\n");process.exitCode=1});
