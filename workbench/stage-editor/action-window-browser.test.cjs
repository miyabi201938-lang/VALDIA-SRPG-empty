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
  await cell("5,2");await projection("5,3");assert.equal(await q("mapActionAttack").isDisabled(),true);assert.equal(await q("mapActionSkills").isDisabled(),true);assert.equal(await q("mapActionWait").isEnabled(),true);
  await blank();assert.equal(await q("mapActionMenu").isHidden(),true);assert.deepEqual(await snap(),initial);
  await projection("4,1");assert.equal(await q("mapActionSkills").isEnabled(),true);await tap("mapActionSkills");assert.equal(await q("mapMoveSkills").isVisible(),true);await inside("mapMoveSkills");
  const option=await q("mapSkillChoice").locator("option").evaluateAll(els=>els.find(el=>el.textContent.includes("【攻撃】")&&!el.disabled)?.value);assert.ok(option);await q("mapSkillChoice").selectOption(option);
  await tap("mapSkillCancel");assert.equal(await q("mapActionMenu").isVisible(),true);assert.deepEqual(await snap(),initial);
  await tap("mapActionSkills");await q("mapSkillChoice").selectOption(option);await tap("mapSkillConfirm");assert.equal(await q("mapActionBack").isVisible(),true);await blank();assert.equal(await q("mapActionBack").isHidden(),true);assert.deepEqual(await snap(),initial);
  await projection("4,3");await tap("mapActionAttack");await cell("4,2");assert.equal(await q("mapMovePrediction").isVisible(),true);await inside("mapMovePrediction");
  // A second tap on the target is never an attack confirmation.
  await q("canvas").evaluate(el=>{const [x,y]=ValdiaStageMapView.center("4,2"),b=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:b.left+x*b.width/el.width,clientY:b.top+y*b.height/el.height}))});
  assert.deepEqual(await snap(),initial);await tap("mapMoveAttackCancel");assert.equal(await q("mapActionMenu").isVisible(),true);
  await tap("mapActionAttack");await cell("4,2");await blank();assert.equal(await q("mapMovePrediction").isHidden(),true);assert.deepEqual(await snap(),initial);
  await projection("5,3");await p.setViewportSize({width:320,height:568});await inside("mapActionMenu");await tap("mapActionWait");assert.equal((await leader()).cell,"5,3");assert.equal((await leader()).acted,true);
  const committed=await snap();await tap("mapCancel");assert.deepEqual(await snap(),committed);if(await q("mapSystemMenu").isVisible())await tap("mapSystemClose");
  // Normal attack confirmation from the floating forecast must resolve exactly once.
  await p.setViewportSize({width:390,height:844});await tap("mapZoomFit");
  await cell("6,1");await cell("4,1");await tap("mapActionAttack");await cell("4,2");await inside("mapMovePrediction");await tap("mapMoveAttackConfirm");
  await p.waitForFunction(()=>{const s=actionQA.snapshot(),u=s.units.find(u=>u.id==="deploy-partner");return !s.busy&&u.acted&&u.cell==="4,1"},{},{timeout:15000});
  assert.equal(await q("mapMovePrediction").isHidden(),true);assert.deepEqual(errors,[]);
  console.log("PASS mobile touch: near/far eligibility, bounded overlay, skill back/blank cancel, attack explicit confirmation, blank rollback, narrow viewport, wait/attack irreversible commit");
 }catch(e){if(p)console.error(JSON.stringify(await p.evaluate(()=>({texts:Object.fromEntries(["state","status","mapActionHint","mapSkillPreview"].map(id=>[id,document.getElementById(id)?.textContent]))})).catch(()=>({})),null,2));throw e}finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
