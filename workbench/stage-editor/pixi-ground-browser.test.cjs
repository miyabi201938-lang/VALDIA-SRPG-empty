/* Browser QA for the optional renderer, using real first-chapter terrain coordinates.
 * Set PLAYWRIGHT_CHROMIUM_EXECUTABLE if Chromium is not installed by Playwright;
 * VALDIA_GROUND_FIXTURE optionally supplies the actual registered grass image.
 * All changes are isolated to the test browser and HTTP fixtures. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(__dirname,"../.."),dir="workbench/stage-editor/",stage=require("../../stages/stage-01-night-forest-ambush/stage.json");
const grass=require("../../maps/terrain/masters/library-index.json").tiles.find(t=>t.id===stage.map.cells["0,0"]);
const grassPath="/maps/terrain/masters/"+grass.image,overlayPath="/pixi-middle-fixture.svg";
const real=process.env.VALDIA_GROUND_FIXTURE||path.join(root,grassPath.slice(1)),useReal=fs.existsSync(real);
const image=useReal?fs.readFileSync(real):Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="560" height="440"><rect width="560" height="440" fill="#7e9650"/><rect width="280" height="220" fill="#b6a25a"/></svg>');
const testHTML=`<!doctype html><meta charset="utf-8"><style>body{margin:0}#surface{position:relative;width:1000px}#mount,#terrain,#input{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#input{pointer-events:auto}#mount canvas{width:100%;height:100%}[hidden]{display:none!important}</style>
<div id="surface"><div id="mount" hidden></div><svg id="terrain"></svg><canvas id="input"></canvas></div>
<script src="../hex-engine/adapters/readonly-editor-adapter.js"></script><script src="integration-map-view.js"></script><script src="pixi-ground-renderer.js"></script>`;
const mime={".html":"text/html",".js":"text/javascript",".json":"application/json",".png":"image/png",".webp":"image/webp",".css":"text/css",".svg":"image/svg+xml"};
const server=http.createServer((req,res)=>{
 const p=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
 if(p==="/"+dir+"pixi-ground-test-only.html"){res.setHeader("Content-Type","text/html");return res.end(testHTML)}
 if(p===overlayPath){res.setHeader("Content-Type","image/svg+xml");return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#c86432"/></svg>')}
 if(p===grassPath){res.setHeader("Content-Type",useReal?"image/png":"image/svg+xml");return res.end(image)}
 const f=path.resolve(root,"."+p);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.statusCode=404;return res.end("missing")}
 res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");res.end(fs.readFileSync(f))
});
(async()=>{
 let b;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
  b=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--single-process"]});
  const p=await b.newPage({viewport:{width:1100,height:900}}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base+dir+"pixi-ground-test-only.html");
  await p.evaluate(async({map,grass,grassPath,overlayPath})=>{
   const v=ValdiaStageMapView,{width:w,height:h}=v.size(map.cols,map.rows),terrain=document.querySelector("#terrain"),mount=document.querySelector("#mount"),input=document.querySelector("#input"),surface=document.querySelector("#surface");
   // Preserve real cells; one object proves the upper SVG remains intact.
   const local={...map,objects:[{id:"test-object",c:0,r:0,layer:"object"},{id:"test-decal",c:5,r:5,layer:"decoration",rotation:60,flipX:true}]},tiles=new Map([[grass.id,{...grass,image:grassPath}],[ "test-object",{kind:"object",image:grassPath,width:150,height:120}],["test-decal",{kind:"decal",image:overlayPath,width:300,height:200}]]);
   surface.style.width=w+"px";surface.style.height=h+"px";input.width=w;input.height=h;
   const scene=v.renderTerrain(terrain,local,tiles,null,w,h),controller=ValdiaPixiGround.create({mount,view:v,notify:(mode,status)=>{window.mode=mode;window.renderStatus=status}});
   controller.setScene({map:local,tiles,w,h,ground:scene.ground,middle:scene.middle,middlePlacements:scene.middlePlacements});
   window.qa={controller,scene,v,w,h,terrain,mount,input,surface,legacyCount:terrain.querySelectorAll("image").length};
   await Promise.all([...terrain.querySelectorAll("image")].slice(0,1).map(async n=>{const im=new Image();im.src=n.getAttribute("href");await im.decode()}));
   input.onclick=e=>{const r=input.getBoundingClientRect();window.pick=v.pick(local.cols,local.rows,(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height)};
  },{map:stage.map,grass,grassPath,overlayPath});
  assert.equal(await p.evaluate(()=>window.mode),"legacy");assert.equal(await p.evaluate(()=>typeof PIXI),"undefined");
  const sample=async()=>p.evaluate(async()=>{
   // Read the center from the GPU buffer; compare against the canonical source/night matrix.
   const {v,w,h,mount}=qa,gpu=mount.firstChild,gl=gpu.getContext("webgl2")||gpu.getContext("webgl"),[x,y]=v.center("3,3");
   const out=new Uint8Array(4);gl.readPixels(Math.floor(x/w*gpu.width),gpu.height-1-Math.floor(y/h*gpu.height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,out);return [...out]
  });
  await p.evaluate(()=>qa.controller.setEnabled(true));
  await p.waitForFunction(()=>window.mode==="pixi"||window.mode==="legacy",{},{timeout:20000});
  assert.equal(await p.evaluate(()=>window.mode),"pixi",await p.evaluate(()=>window.renderStatus));
  assert.match(await p.evaluate(()=>window.renderStatus),/352枚.*1種/);
  assert.equal(await p.evaluate(()=>qa.scene.ground.style.display),"none");
  assert.equal(await p.evaluate(()=>qa.scene.middle.style.display),"none");
  assert.match(await p.evaluate(()=>window.renderStatus),/中間 1枚/);
  const decalPixel=await p.evaluate(()=>{const {v,w,h,mount,scene}=qa,gpu=mount.firstChild,gl=gpu.getContext("webgl2")||gpu.getContext("webgl"),{placement,tile}=scene.middlePlacements[0],b=v.placementBox(placement,tile),[x,y]=v.worldPoint(b.x+b.w/2,b.y+b.h/2),out=new Uint8Array(4);gl.readPixels(Math.floor(x/w*gpu.width),gpu.height-1-Math.floor(y/h*gpu.height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,out);return [...out]});
  assert.ok(decalPixel.every((v,i)=>Math.abs(v-[84,47,44,255][i])<5),JSON.stringify(decalPixel));
  assert.equal(await p.evaluate(()=>qa.terrain.querySelectorAll("image").length===qa.legacyCount),true);
  const px=await sample();assert.ok(px[3]>245&&px.slice(0,3).some(v=>v>10),JSON.stringify(px));
  const expected=await p.evaluate(async(src)=>{
   const im=new Image();im.src=src;await im.decode();const c=document.createElement("canvas");c.width=c.height=1;const ctx=c.getContext("2d");ctx.drawImage(im,im.naturalWidth/2-4,im.naturalHeight/2-4,8,8,0,0,1,1);const x=ctx.getImageData(0,0,1,1).data;return [x[0]*.42,x[1]*.47,x[2]*.70+.035*255];
  },grassPath);
  if(useReal)assert.ok(px.slice(0,3).every((v,i)=>Math.abs(v-expected[i])<20),JSON.stringify({px,expected}));
  await p.evaluate(()=>{qa.surface.style.width=qa.w*.5+"px";qa.surface.style.height=qa.h*.5+"px"});
  await p.locator("#input").click({position:await p.evaluate(()=>{const [x,y]=qa.v.center("3,3");return {x:x*.5,y:y*.5}})});
  assert.equal(await p.evaluate(()=>window.pick),"3,3");
  await p.evaluate(()=>qa.controller.setEnabled(false));assert.equal(await p.evaluate(()=>qa.scene.ground.style.display),"");assert.equal(await p.evaluate(()=>qa.mount.childElementCount),0);assert.equal(await p.evaluate(()=>qa.scene.middle.style.display),"");
  await p.evaluate(()=>qa.controller.setEnabled(true));await p.waitForFunction(()=>window.mode==="pixi");
  await p.evaluate(()=>{const c=qa.mount.firstChild,gl=c.getContext("webgl2")||c.getContext("webgl");gl.getExtension("WEBGL_lose_context").loseContext()});
  await p.waitForFunction(()=>window.mode==="legacy");assert.match(await p.evaluate(()=>window.renderStatus),/GPU接続喪失/);
  assert.equal(await p.evaluate(()=>qa.scene.ground.style.display),"");assert.equal(await p.evaluate(()=>qa.mount.childElementCount),0);
  assert.deepEqual(errors,[]);console.log("PASS real WebGL, "+(useReal?"registered grass":"synthetic grass")+", 352 cells / one texture, color sample "+JSON.stringify({px,expected})+", SVG upper layer, zoom/pick, manual OFF, WebGL context loss fallback");
  // New page: block vendor URL; verify lazy load failure restores original SVG, no page error.
  const p2=await b.newPage();await p2.route("**/vendor/pixi-8.12.0/pixi.min.js",r=>r.abort());await p2.goto(base+dir+"pixi-ground-test-only.html");await p2.evaluate(()=>{
   const v=ValdiaStageMapView,map={cols:1,rows:1,cells:{}},tiles=new Map(),terrain=document.querySelector("#terrain"),mount=document.querySelector("#mount"),w=600,h=340,s=v.renderTerrain(terrain,map,tiles,null,w,h);
   window.qa2={s,mount};const c=ValdiaPixiGround.create({mount,view:v,notify:(mode,status)=>{window.mode=mode;window.renderStatus=status}});c.setScene({map,tiles,w,h,ground:s.ground});c.setEnabled(true);
  });await p2.waitForFunction(()=>window.mode==="legacy");assert.match(await p2.evaluate(()=>window.renderStatus),/取得・整合性確認失敗/);assert.equal(await p2.evaluate(()=>qa2.s.ground.style.display),"");assert.ok(await p2.evaluate(()=>qa2.mount.hidden));console.log("PASS library network/SRI failure fallback");
  // Real integration screen, mobile viewport; use the registered stage JSON.
  const p3=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const err3=[];p3.on("pageerror",e=>err3.push(e.message));
  await p3.route("**/stages/story-manifest.json",r=>r.fulfill({status:404,body:"isolated test"}));
  await p3.goto(base+dir+"integration-preview.html");
  await p3.waitForFunction(()=>document.querySelector("#storyInfo").textContent.includes("正式章順未登録"),{},{timeout:25000});
  assert.equal(await p3.locator("#mapRenderer").inputValue(),"legacy");
  await p3.locator("#authoredFile").evaluate(e=>e.closest("details").open=true);
  await p3.locator("#authoredFile").setInputFiles(path.join(root,"stages/stage-01-night-forest-ambush/stage.json"));
  await p3.locator("#authoredLoad").click();
  await p3.waitForFunction(()=>document.querySelector("#authoredStatus").textContent.startsWith("読込済み"),{},{timeout:25000});
  const stable=async()=>p3.evaluate(()=>({state:document.querySelector("#state").textContent,selection:document.querySelector("#selection").textContent,save:JSON.stringify({...localStorage})}));
  const before=await stable();
  await p3.locator("#mapRenderer").selectOption("pixi");await p3.waitForFunction(()=>document.querySelector("#mapRendererStatus").dataset.renderer==="pixi",{},{timeout:20000});
  assert.match(await p3.locator("#mapRendererStatus").textContent(),/352枚.*1種/);assert.deepEqual(await stable(),before);
  await p3.locator("#mapZoomFit").click();assert.equal(await p3.locator("#mapPixiGround").isVisible(),true);
  await p3.locator("#mapRenderer").selectOption("legacy");assert.equal(await p3.locator("#mapPixiGround").isHidden(),true);assert.deepEqual(await stable(),before);
  await p3.locator("#mapRenderer").selectOption("pixi");await p3.waitForFunction(()=>document.querySelector("#mapRendererStatus").dataset.renderer==="pixi");
  await p3.reload();await p3.waitForFunction(()=>document.querySelector("#storyInfo").textContent.includes("正式章順未登録"));assert.equal(await p3.locator("#mapRenderer").inputValue(),"legacy");
  assert.deepEqual(err3,[]);console.log("PASS integration screen mobile viewport, authored stage import, 352 cells, zoom, switch, unchanged state/save, reload defaults to legacy");
 }finally{await b?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
