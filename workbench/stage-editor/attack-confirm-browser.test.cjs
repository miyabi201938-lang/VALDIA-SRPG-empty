// Real mobile-viewport, touch input, isolated sample and storage (not live saves).
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright"),root=path.resolve(__dirname,"../..");
const server=http.createServer((req,res)=>{
 const p=decodeURIComponent(new URL(req.url,"http://localhost").pathname),f=path.resolve(root,"."+p);
 if(p==="/stages/story-manifest.json"||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.statusCode=404;return res.end("fixture missing")}
 res.setHeader("Content-Type",({".html":"text/html",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".css":"text/css"})[path.extname(f)]||"application/octet-stream");
 if(p==="/workbench/stage-editor/integration-trial.js")return res.end(fs.readFileSync(f,"utf8")+'\n;{const orig=ValdiaStageTrial.create;ValdiaStageTrial.create=(...a)=>window.actionQA=orig(...a)}');
 res.end(fs.readFileSync(f))
});
(async()=>{let browser,p;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:["--no-sandbox","--single-process"]});
  p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
  await p.addInitScript(()=>{localStorage.setItem("valdia_option_map_animation_v1","0");localStorage.setItem("valdia_audio_master_mute_v1","1");localStorage.setItem("valdia_option_battle_animation_v1","0")});
  await p.goto("http://127.0.0.1:"+server.address().port+"/workbench/stage-editor/integration-preview.html");await p.waitForFunction(()=>document.querySelector("#storyInfo").textContent.includes("正式章順未登録"));
  const q=id=>p.locator("#"+id),snap=()=>p.evaluate(()=>actionQA.snapshot()),leader=async()=> (await snap()).units.find(u=>u.id==="leader-fixed"),tap=id=>q(id).tap({timeout:5000});
  const cellPoint=k=>p.evaluate(k=>{const b=document.getElementById("canvas"),r=b.getBoundingClientRect(),[x,y]=ValdiaStageMapView.center(k);return {x:r.left+x*r.width/b.width,y:r.top+y*r.height/b.height,offsetTop:visualViewport.offsetTop,offsetLeft:visualViewport.offsetLeft}},k);
  async function cell(k){await q("board").scrollIntoViewIfNeeded();const a=await cellPoint(k);assert.equal(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,a),"canvas","target must be a real visible canvas cell: "+k);await p.touchscreen.tap(a.x-a.offsetLeft,a.y-a.offsetTop)}
  async function blank(){await q("board").scrollIntoViewIfNeeded();const k=await p.evaluate(()=>{const b=document.getElementById("canvas"),r=b.getBoundingClientRect(),occupied=new Set(actionQA.snapshot().units.filter(u=>u.hp>0).map(u=>u.cell));for(let j=0;j<5;j++)for(let i=0;i<8;i++){const k=i+","+j,[x,y]=ValdiaStageMapView.center(k);if(!occupied.has(k)&&document.elementFromPoint(r.left+x*r.width/b.width,r.top+y*r.height/b.height)===b&& !["4,1","4,3","5,3"].includes(k))return k}});assert.ok(k);await cell(k)}
  async function inside(id){assert.equal(await q(id).evaluate(el=>{const a=document.getElementById("board").getBoundingClientRect(),b=el.getBoundingClientRect();return b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1}),true,id+" inside map")}
  async function projection(k){await cell(k);assert.equal(await q("mapActionMenu").isVisible(),true);await inside("mapActionMenu");assert.equal((await leader()).cell,"5,2")}
  await cell("6,1");await tap("start");await q("mapCameraStatus").waitFor({state:"hidden"});await tap("mapZoomFit");
  const initial=await snap();assert.equal(initial.phase,"ally");
  await cell("5,2");await cell("4,2");await q("prediction").waitFor({state:"visible"});await inside("prediction");assert.deepEqual(await snap(),initial);
  for(let i=0;i<2;i++)await q("canvas").evaluate(el=>{const [x,y]=ValdiaStageMapView.center("4,2"),b=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:b.left+x*b.width/el.width,clientY:b.top+y*b.height/el.height}))});
  assert.deepEqual(await snap(),initial);await tap("cancelAttack");assert.equal(await q("prediction").isHidden(),true);assert.deepEqual(await snap(),initial);
  await cell("4,2");await q("prediction").waitFor({state:"visible"});
  await p.waitForFunction(()=>!document.getElementById("confirmAttack").disabled);
  await p.evaluate(()=>{window.attackTapTrace=[];for(const type of ["pointerdown","pointerup","click"])document.addEventListener(type,e=>{window.attackTapTrace.push({type,target:e.target.id,disabled:document.getElementById("confirmAttack").disabled,time:performance.now()})},{capture:true})});
  await tap("confirmAttack");
  // The sample has a mandatory first-battle ADV event; attack completion waits for its last page.
  await q("dialogue").waitFor({state:"visible"});
  for(let n=0;n<40&&await q("dialogue").isVisible();n++)await tap("next");
  assert.equal(await q("dialogue").isHidden(),true,"first-battle dialogue completed");
  await p.waitForFunction(()=>{const s=actionQA.snapshot();return !s.busy&&s.units.find(u=>u.id==="leader-fixed").acted},{},{timeout:15000});
  assert.equal(await q("prediction").isHidden(),true);assert.ok((await snap()).experience.events.length>0);assert.deepEqual(errors,[]);
  console.log("PASS stationary attack target repeat is non-destructive, cancel leaves state identical, explicit confirm attacks");
 }catch(e){if(p)console.error(JSON.stringify(await p.evaluate(()=>({tapTrace:window.attackTapTrace,confirmDisabled:document.getElementById("confirmAttack")?.disabled,predictionHidden:document.getElementById("prediction")?.hidden,dialogueHidden:document.getElementById("dialogue")?.hidden,texts:Object.fromEntries(["state","status","mapActionHint","mapSkillPreview"].map(id=>[id,document.getElementById(id)?.textContent]))})).catch(()=>({})),null,2));throw e}finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
