// Isolated mobile viewport: actual touch drag via Chromium CDP and the real
// stage-author/export/import/audio UI. Music request fixture is silent PCM.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright"),root=path.resolve(__dirname,"../..");
const pcm=Buffer.alloc(44+16000);pcm.write("RIFF");pcm.writeUInt32LE(pcm.length-8,4);pcm.write("WAVEfmt ",8);pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(8000,24);pcm.writeUInt32LE(16000,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write("data",36);pcm.writeUInt32LE(pcm.length-44,40);
const server=http.createServer((req,res)=>{
 const p=decodeURIComponent(new URL(req.url,"http://localhost").pathname),f=path.resolve(root,"."+p);
 if(p.endsWith(".mp3")){res.setHeader("Content-Type","audio/wav");return res.end(pcm)}
 if(p==="/stages/story-manifest.json"||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.statusCode=404;return res.end("fixture missing")}
 res.setHeader("Content-Type",({".html":"text/html",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".css":"text/css"})[path.extname(f)]||"application/octet-stream");
 if(p==="/workbench/stage-editor/integration-trial.js")return res.end(fs.readFileSync(f,"utf8")+'\n;{const orig=ValdiaStageTrial.create;ValdiaStageTrial.create=(...a)=>window.mapOpsQA=orig(...a)}');
 res.end(fs.readFileSync(f))
});
(async()=>{let browser,p,author;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/workbench/stage-editor/";
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:["--no-sandbox","--single-process"]});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce",acceptDownloads:true}),errors=[];
  await context.addInitScript(()=>{localStorage.setItem("valdia_option_map_animation_v1","0");localStorage.setItem("valdia_audio_master_mute_v1","1");localStorage.setItem("valdia_audio_bgm_enabled_v1","0");localStorage.setItem("valdia_audio_respect_silent_v1","0")});
  p=await context.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"integration-preview.html");await p.waitForFunction(()=>document.querySelector("#storyInfo").textContent.includes("正式章順未登録"));
  const q=id=>p.locator("#"+id),tap=id=>q(id).tap({timeout:8000}),snapshot=()=>p.evaluate(()=>mapOpsQA.snapshot());
  const client=await context.newCDPSession(p);
  async function cell(k){await q("board").scrollIntoViewIfNeeded();const a=await p.evaluate(k=>{const b=document.getElementById("canvas"),r=b.getBoundingClientRect(),[x,y]=ValdiaStageMapView.center(k),px=r.left+x*r.width/b.width,py=r.top+y*r.height/b.height;return {x:px-visualViewport.offsetLeft,y:py-visualViewport.offsetTop,hit:document.elementFromPoint(px,py)?.id}},k);assert.equal(a.hit,"canvas");await p.touchscreen.tap(a.x,a.y)}
  await cell("6,1");await tap("start");await q("mapCameraStatus").waitFor({state:"hidden"});await tap("mapZoomFit");await cell("5,2");await cell("5,3");assert.equal(await q("mapActionMenu").isVisible(),true);
  const initial=await snapshot();
  for(let i=0;i<7;i++)await tap("mapZoomIn");
  const old=await q("board").evaluate(el=>({x:el.scrollLeft,y:el.scrollTop,max:el.scrollWidth-el.clientWidth}));
  assert.ok(old.max>50,"zoom created panning room");await q("board").scrollIntoViewIfNeeded();
  const start=await q("board").evaluate(el=>{const r=el.getBoundingClientRect();for(let y=r.top+25;y<Math.min(r.bottom,visualViewport.height)-40;y+=20)for(let x=r.left+25;x<r.right-30;x+=20)if(document.elementFromPoint(x,y)?.id==="canvas")return {x:x-visualViewport.offsetLeft,y:y-visualViewport.offsetTop}});assert.ok(start);
  const direction=old.x>old.max/2?1:-1,span=55;
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:start.x,y:start.y,id:1}]});
  for(let i=1;i<=5;i++)await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:start.x+direction*span*i/5,y:start.y,id:1}]});
  await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  const after=await q("board").evaluate(el=>el.scrollLeft);assert.ok(Math.abs(after-old.x)>20,"single touch drag changed camera");assert.equal(await q("mapActionMenu").isVisible(),true);assert.deepEqual(await snapshot(),initial);
  await tap("mapZoomFit");assert.equal(await q("mapActionMenu").isVisible(),true);
  // An actual short tap on accessible empty terrain still cancels the projection.
  await q("board").scrollIntoViewIfNeeded();const blank=await p.evaluate(()=>{const b=document.getElementById("canvas"),r=b.getBoundingClientRect(),occupied=new Set(mapOpsQA.snapshot().units.map(u=>u.cell));for(let j=0;j<5;j++)for(let i=0;i<8;i++){const k=i+","+j,[x,y]=ValdiaStageMapView.center(k);if(k!=="5,3"&&!occupied.has(k)&&document.elementFromPoint(r.left+x*r.width/b.width,r.top+y*r.height/b.height)===b)return k}});assert.ok(blank);await cell(blank);assert.equal(await q("mapActionMenu").isHidden(),true);assert.deepEqual(await snapshot(),initial);
  console.log("PASS single-finger drag, zoom, no phantom action/cancel, next tap rollback");
  // Actual stage authoring UI, based on an isolated copy of the registered chapter.
  author=await context.newPage();author.on("pageerror",e=>errors.push(e.message));author.on("dialog",d=>d.accept());await author.goto(base+"index.html");const aq=id=>author.locator("#"+id);
  await author.waitForFunction(()=>document.querySelector("#stageBattleBgm")?.options.length>0);
  const stagePath=path.join(root,"stages/stage-01-night-forest-ambush/stage.json"),stage=JSON.parse(fs.readFileSync(stagePath));
  await aq("stageFile").setInputFiles(stagePath);await author.waitForFunction(id=>document.querySelector("#stageId").value===id,stage.id);
  assert.equal(await aq("stageBattleBgm").inputValue(),"default");
  await aq("stageBattleBgm").selectOption("storm");await aq("meta").tap();assert.equal(await aq("stageBattleBgm").inputValue(),"storm");
  const exported=async()=>{const [file]=await Promise.all([author.waitForEvent("download"),aq("save").tap()]);return JSON.parse(fs.readFileSync(await file.path(),"utf8"))};
  const changed=await exported();assert.equal(changed.battleBgmId,"storm");assert.deepEqual({...changed,battleBgmId:undefined},{...stage,battleBgmId:undefined});
  await aq("stageBattleBgm").selectOption("default");await aq("meta").tap();assert.equal((await exported()).battleBgmId,undefined);
  console.log("PASS real stage editor export, default/alternate IDs, unchanged unrelated stage data");
  // Load the exported JSON into the real preview (new isolated page), opt into
  // trial audio, ensure global mute/BGM OFF is obeyed, then switch the map to silent.
  const b=await context.newPage();b.on("pageerror",e=>errors.push(e.message));await b.goto(base+"integration-preview.html");
  await b.waitForFunction(()=>document.querySelector("#storyInfo").textContent.includes("正式章順未登録"));const bq=id=>b.locator("#"+id);
  async function load(stage){await bq("authoredFile").evaluate(el=>el.closest("details").open=true);await bq("authoredFile").setInputFiles({name:"qa-stage.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(stage))});await bq("authoredLoad").tap();await b.waitForFunction(id=>window.mapOpsQA?.stage?.battleBgmId===id&&document.querySelector("#authoredStatus").textContent.startsWith("読込済み"),stage.battleBgmId)}
  await load(changed);await bq("playerOptions").evaluate(el=>el.open=true);
  assert.match(await bq("stageBgmInfo").innerText(),/Storm Before the Battle/);assert.equal(await bq("trialBgmPreview").isChecked(),false);
  await bq("trialBgmPreview").check();
  await b.waitForFunction(()=>!!ValdiaAudio.getBgm("battle-storm"));
  assert.deepEqual(await b.evaluate(()=>({mute:ValdiaAudio.getMasterMute(),bgm:ValdiaAudio.getBgmEnabled(),track:ValdiaAudio.getBgm("battle-storm").muted})),{mute:true,bgm:false,track:true});
  assert.match(await b.evaluate(()=>decodeURIComponent(ValdiaAudio.getBgm("battle-storm").src)),/music\/Storm Before the Battle.mp3$/);
  await bq("optionMasterMute").uncheck();await bq("optionBgm").check();await b.waitForFunction(()=>{const t=ValdiaAudio.getBgm("battle-storm");return ValdiaAudio.canPlayBgm()&&t&&!t.muted&&!t.paused});
  await bq("optionBgm").uncheck();assert.equal(await b.evaluate(()=>ValdiaAudio.getBgm("battle-storm").muted),true);
  await load({...changed,battleBgmId:"silent"});assert.match(await bq("stageBgmInfo").textContent(),/BGMなし/);assert.equal(await b.evaluate(()=>ValdiaAudio.getBgm("battle-storm").paused),true);
  assert.deepEqual(errors,[]);console.log("PASS authored test-play track, explicit opt-in, global mute/BGM OFF, silent stage stops previous track");
 }catch(e){for(const page of [p,author])if(page)console.error(await page.evaluate(()=>Object.fromEntries(["state","status","authoredStatus","draftStatus","stageBgmInfo"].map(id=>[id,document.getElementById(id)?.textContent]))).catch(()=>({})));throw e}finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
