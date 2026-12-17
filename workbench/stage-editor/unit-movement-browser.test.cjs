// Isolated mobile-viewport QA of the real preview UI; never modifies actual stage or user save.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright"),root=path.resolve(__dirname,"../..");
const suffix="/workbench/stage-editor/integration-trial.js";
const server=http.createServer((req,res)=>{
 const p=decodeURIComponent(new URL(req.url,"http://localhost").pathname),f=path.resolve(root,"."+p);
 if(p==="/stages/story-manifest.json"||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.statusCode=404;return res.end("fixture missing")}
 res.setHeader("Content-Type",({".html":"text/html",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".css":"text/css"})[path.extname(f)]||"application/octet-stream");
 if(p===suffix)return res.end(fs.readFileSync(f,"utf8")+`;{const original=ValdiaStageTrial.sample;ValdiaStageTrial.sample=(...args)=>{const x=original(...args);x.stage.alertMode="immediate";x.stage.groups.forEach(g=>g.start={mode:"all",conditions:[{type:"immediate"}],delayRounds:0});x.stage.events=[];for(const [id,cell] of [["a1","0,0"],["a2","0,2"],["b1","0,4"]]){const p=x.stage.placements.find(p=>p.id===id);p.cell=cell;x.characters[p.characterId].move=3}return x};const create=ValdiaStageTrial.create;ValdiaStageTrial.create=(...args)=>window.motionQA=create(...args)};`);
 res.end(fs.readFileSync(f))
});
(async()=>{let browser;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:["--no-sandbox","--single-process"]});
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"no-preference"}),errors=[];
  p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="warning"&&m.text().includes("Movement presentation failed"))errors.push(m.text())});
  await p.addInitScript(()=>{localStorage.setItem("valdia_option_map_animation_v1","1");localStorage.setItem("valdia_audio_master_mute_v1","1")});
  await p.goto("http://127.0.0.1:"+server.address().port+"/workbench/stage-editor/integration-preview.html");
  await p.waitForFunction(()=>document.querySelector("#storyInfo").textContent.includes("正式章順未登録"));
  const q=id=>p.locator("#"+id);
  await q("combatMode").selectOption("simple");await p.waitForFunction(()=>!document.querySelector("#start").hidden&&document.querySelector("#state").textContent.includes("deploy"));
  await q("canvas").evaluate(el=>{const [x,y]=ValdiaStageMapView.center("6,1"),b=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:b.left+x*b.width/el.width,clientY:b.top+y*b.height/el.height}))});
  await q("start").click();await q("mapCameraStatus").waitFor({state:"hidden"});
  assert.equal(await q("mapAnimation").isChecked(),true);
  await p.evaluate(()=>{window.motionTrace=[];const svg=document.getElementById("mapMotion");new MutationObserver(()=>{const g=svg.firstElementChild;if(g&&!svg.hasAttribute("hidden")){const transform=g.getAttribute("transform");if(transform)window.motionTrace.push({id:g.dataset.motionUnit,transform})}}).observe(svg,{attributes:true,childList:true,subtree:true})});
  const initial=await p.evaluate(()=>motionQA.snapshot()),origin=initial.units.find(u=>u.id==="leader-fixed").cell;
  const destination=await p.evaluate(()=>{const u=motionQA.snapshot().units.find(v=>v.id==="leader-fixed");return motionQA.reachable(u.id).find(k=>k!==u.cell&&motionQA.previewMovePath(u.id,k).length>=3)||motionQA.reachable(u.id).find(k=>k!==u.cell)});
  const cell=async k=>q("canvas").evaluate((el,k)=>{const [x,y]=ValdiaStageMapView.center(k),r=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:r.left+x*r.width/el.width,clientY:r.top+y*r.height/el.height}))},k);
  await cell(origin);await cell(destination);
  await p.waitForFunction(()=>new Set(window.motionTrace.filter(v=>v.id==="leader-fixed").map(v=>v.transform)).size>=3);
  await q("mapActionMenu").waitFor({state:"visible"});
  assert.deepEqual(await p.evaluate(()=>motionQA.snapshot()),initial);
  await q("mapCancel").evaluate(el=>el.click());assert.deepEqual(await p.evaluate(()=>motionQA.snapshot()),initial);
  await q("mapCancel").evaluate(el=>el.click());
  await p.evaluate(()=>window.motionTrace=[]);
  const zoomBefore=await q("mapZoomValue").innerText();
  await q("turn").evaluate(el=>el.click());await q("mapTurnYes").click();
  await p.waitForFunction(()=>window.motionTrace.length>=2);
  await p.waitForFunction(()=>parseInt(document.getElementById("mapZoomValue").textContent)>=130);
  assert.equal(await q("mapMotion").evaluate(el=>getComputedStyle(el).display!=="none"),true);
  assert.equal(await q("turn").isDisabled(),true);
  await p.waitForFunction(()=>new Set(window.motionTrace.filter(v=>v.id===window.motionTrace[0].id).map(v=>v.transform)).size>=3);
  await q("mapMotionSkip").evaluate(el=>el.click());
  await p.waitForFunction(()=>!document.getElementById("turn").disabled);
  assert.equal(await q("mapMotion").evaluate(el=>el.hasAttribute("hidden")),true);assert.equal(await q("mapMotionSkip").isHidden(),true);
  const trace=await p.evaluate(()=>window.motionTrace);assert.equal(new Set(trace.map(v=>v.id)).size,1);
  assert.ok(new Set(trace.map(v=>v.transform)).size>=3);
  assert.equal(await q("mapZoomValue").innerText(),zoomBefore);assert.deepEqual(errors,[]);console.log("PASS mobile-size real UI: "+trace.length+" interpolated frames, SVG visible, turn input locked, skip remaining NPC animation, turn resumes");
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
