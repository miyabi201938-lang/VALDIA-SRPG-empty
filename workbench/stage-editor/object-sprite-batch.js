/* Workbench candidate, not connected to public drawing yet.
 * Ordered Canvas sprite runs: special effects, units and selected silhouettes
 * are barriers, not flattened behind/above other sprites. Shared frames are
 * keyed by original URL; phase and depth are supplied by the existing engine. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaObjectSpriteBatch=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
// Shared mobile Pixi trial policy; explicit opt-in/out takes precedence.
function trialEnabled({explicit=null,optimized=true,mobile=false,pixi=false}={}){return !!optimized&&(explicit===null?!!(mobile&&pixi):explicit===true)}
function ordinaryStatic(t,o){return !!t&&!!o&&o.bridgeState!=="destroyed"&&!t.animation&&!t.lightSource&&!t.lightEffect&&!t.compositeParts?.length&&!t.connection}
function supported(r){return !!r&&r.kind==="object"&&!r.special&&typeof r.first==="string"&&r.first&&[r.x,r.y,r.w,r.h,r.rotation??0].every(Number.isFinite)&&r.w>0&&r.h>0&&(!r.second||typeof r.second==="string"&&Number.isFinite(r.ms)&&r.ms>0&&Number.isFinite(r.phase))}
function plan(ordered){
 const out=[];let run=null;const sources=new Set();
 for(const r of ordered){if(!supported(r)){run=null;out.push({kind:"legacy",row:r});continue}
  if(!run){run={kind:"canvas",rows:[]};out.push(run)}
  run.rows.push(r);sources.add(r.first);if(r.second)sources.add(r.second);
 }
 return {runs:out,sources};
}
function frame(r,elapsed,animated=true){return animated&&r.second&&Math.floor((elapsed+r.phase)/r.ms)%2?r.second:r.first}
function framesFor(run,elapsed,images,animated=true){
 const frames=[];
 for(const r of run.rows){const wanted=frame(r,elapsed,animated),im=images.get(wanted)||images.get(r.first);if(!im||!(im.naturalWidth>0&&im.naturalHeight>0))return null;frames.push({r,im})}
 return frames;
}
// Caller clips the region using the canonical board outline and applies
// night-converted source images before composing. No per-sprite SVG filter.
function draw(ctx,run,elapsed,images,animated=true){
 const frames=framesFor(run,elapsed,images,animated);if(!frames)return false;
 for(const {r,im} of frames){const k=Math.min(r.w/im.naturalWidth,r.h/im.naturalHeight),w=im.naturalWidth*k,h=im.naturalHeight*k;
  ctx.save();ctx.translate(r.x+r.w/2,r.y+r.h/2);ctx.rotate((r.rotation||0)*Math.PI/180);ctx.scale(r.flipX?-1:1,r.flipY?-1:1);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore()
 }return true;
}

/* Static-only opt-in adapter. No persistent map/asset mutations. A run must
 * be contiguous in painter order; transparent hit targets may be omitted by
 * the caller. Never hide originals until the replacement image has loaded. */
// Only flatten the exact already-displayed source. Never flatten an SVG
// filter or apply night tone after compositing: translucent overlaps would differ.
function staticRasterSource(art,original,night,converted){
 if(!art||typeof original!=="string"||!original||art.hasAttribute("filter"))return null;
 const current=art.getAttribute("href"),expected=night?converted:original;
 return typeof expected==="string"&&expected&&(!night||expected!==original)&&current===expected?current:null;
}
// Partition in painter order, not by arbitrary spatial tiles. Splitting
// into disjoint raster chunks preserves every overlap across chunk boundaries.
// Partition in painter order, not by arbitrary spatial tiles. Splitting
// into disjoint raster chunks preserves every overlap across chunk boundaries.
function staticRuns(rows,scale,{maxPixels=1500000,totalPixels=3000000,maxRuns=8,minCount=3,view=null}={}){
 if(!Number.isFinite(scale)||scale<=0)return [];
 const limit=Math.min(maxPixels,totalPixels),validView=view&&[view.x,view.y,view.w,view.h].every(Number.isFinite)&&view.w>0&&view.h>0?view:null;
 const union=(a,b)=>({l:Math.min(a.l,b.l),t:Math.min(a.t,b.t),r:Math.max(a.r,b.r),b:Math.max(a.b,b.b)});
 const fits=b=>{const w=b.r-b.l,h=b.b-b.t;return Number.isFinite(w*h)&&w>0&&h>0&&w<=4096&&h<=4096&&w*h<=limit};
 function bounds(o){
  const a=(o.rotation||0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),hw=(c*o.w+s*o.h)/2,hh=(s*o.w+c*o.h)/2;
  return {l:Math.floor((o.x+o.w/2-hw)*scale)-1,t:Math.floor((o.y+o.h/2-hh)*scale)-1,r:Math.ceil((o.x+o.w/2+hw)*scale)+1,b:Math.ceil((o.y+o.h/2+hh)*scale)+1};
 }
 function visible(b){return !validView||b.l/scale<=validView.x+validView.w&&b.r/scale>=validView.x&&b.t/scale<=validView.y+validView.h&&b.b/scale>=validView.y}
 const specs=rows.map(row=>{if(!row?.node||row.second||!supported(row))return null;const box=bounds(row);return fits(box)?{row,box,visible:visible(box)}:null});
 function collect(onlyVisible){
  const candidates=[];let chunk=null;
  function flush(){
   if(chunk&&chunk.rows.length>=minCount&&chunk.visible>0){
    const {l,t,r,b}=chunk.box,width=r-l,height=b-t;
    candidates.push({kind:"canvas",rows:chunk.rows,x:l/scale,y:t/scale,width,height,scale,visible:chunk.visible,order:candidates.length});
   }
   chunk=null;
  }
  for(const spec of specs){
   // Unsupported, oversized or (for a viewport plan) offscreen sprites
   // remain SVG and are barriers. Never skip across an intervening row.
   if(!spec||onlyVisible&&!spec.visible){flush();continue}
   if(chunk&&!fits(union(chunk.box,spec.box)))flush();
   if(!chunk)chunk={rows:[],box:spec.box,visible:0};
   else chunk.box=union(chunk.box,spec.box);
   chunk.rows.push(spec.row);if(spec.visible)chunk.visible++;
  }
  flush();
  // Spend the unchanged total budget on chunks intersecting the current view,
  // preferring more visible objects. Return chosen chunks in original order.
  if(validView)candidates.sort((a,b)=>b.visible-a.visible||a.width*a.height-b.width*b.height||a.order-b.order);
  let used=0,shown=0;const result=[];
  for(const {order,visible,...run} of candidates){
   const pixels=run.width*run.height;
   if(result.length>=maxRuns)break;
   if(used+pixels>totalPixels)continue;
   result.push({order,run});used+=pixels;shown+=visible;
  }
  return {shown,used,runs:result.sort((a,b)=>a.order-b.order).map(e=>e.run)};
 }
 const full=collect(false);
 if(!validView)return full.runs;
 // Compare an alternative that keeps offscreen sprites in SVG. Do not
 // combine the two plans: that could paint the same sprite twice.
 const narrow=collect(true);
 return narrow.shown>full.shown||narrow.shown===full.shown&&narrow.used<full.used?narrow.runs:full.runs;
}
function createStaticController({notify=()=>{},wait=350,doc=globalThis.document,URLApi=globalThis.URL,ImageType=globalThis.Image,cacheMaxBytes=2*1024*1024,cacheMaxPixels=3000000,cacheMaxEntries=8}={}){
 const marker="data-object-batch-hidden",ns="http://www.w3.org/2000/svg";
 let generation=0,timer=null,installed=[],previews=new Set(),busy=false,pending=false,complete=false;
 // Keep only encoded PNG Blobs, never live raster canvases, DOM nodes or GPU
 // textures. Exact geometry, resolution, source URL and painter order form the key.
 const cache=new Map();let cacheBytes=0,cachePixels=0,hits=0,misses=0;
 function keyFor(run){
  if(run.rows.some(r=>r.first.startsWith("data:")||r.first.length>2048))return null;
  const key=JSON.stringify([run.x,run.y,run.width,run.height,run.scale,run.rows.map(r=>[r.first,r.x,r.y,r.w,r.h,r.rotation||0,!!r.flipX,!!r.flipY])]);
  return key.length<=65536?key:null;
 }
 function forget(key){const e=cache.get(key);if(e){cache.delete(key);cacheBytes-=e.blob.size;cachePixels-=e.pixels}}
 function clearCache(){cache.clear();cacheBytes=cachePixels=0}
 function reuse(key){const e=key&&cache.get(key);if(!e){misses++;return null}cache.delete(key);cache.set(key,e);hits++;return e.blob}
 function remember(key,blob,pixels){
  if(!key||!Number.isFinite(blob?.size)||blob.size<=0||blob.size>cacheMaxBytes||pixels>cacheMaxPixels||cacheMaxEntries<1)return;
  forget(key);
  while(cache.size&&(cache.size>=cacheMaxEntries||cacheBytes+blob.size>cacheMaxBytes||cachePixels+pixels>cacheMaxPixels))forget(cache.keys().next().value);
  cache.set(key,{blob,pixels});cacheBytes+=blob.size;cachePixels+=pixels;
 }
 function report(n){try{notify(n)}catch(_){}}
 function cancelPending(){
  generation++;clearTimeout(timer);timer=null;pending=false;
  for(const p of previews){p.cancel?.();p.image.remove();URLApi.revokeObjectURL(p.url)}previews.clear();
 }
 function restoreEntry(entry){for(const row of entry.rows)row.node.removeAttribute(marker);entry.image.remove();URLApi.revokeObjectURL(entry.url)}
 function invalidate(dropCache=false){
  if(dropCache)clearCache();
  cancelPending();complete=false;
  for(const entry of installed)restoreEntry(entry);
  installed=[];report(0);
 }
 // Keep already loaded images during navigation; only pending work is cancelled.
 function suspend(){cancelPending();complete=true}
 // Selection requires the original SVG sprite, but unrelated chunks can stay.
 function protect(node){
  if(!node)return;
  const affected=installed.filter(entry=>entry.rows.some(row=>row.node===node));
  if(!affected.length&&timer===null&&!pending)return;
  cancelPending();
  for(const entry of affected)restoreEntry(entry);
  installed=installed.filter(entry=>!affected.includes(entry));
  complete=installed.length>0;
  if(affected.length)report(installed.reduce((n,entry)=>n+entry.rows.length,0));
 }
 function decode(src){
  return new Promise((resolve,reject)=>{const im=new ImageType();let done=false;
   const finish=ok=>{if(done)return;done=true;clearTimeout(timeout);im.onload=im.onerror=null;ok?resolve(im):reject(new Error("image unavailable"))};
   const timeout=setTimeout(()=>finish(false),4000);im.onload=()=>finish(true);im.onerror=()=>finish(false);if(!/^(data:|blob:)/i.test(src))im.crossOrigin="anonymous";im.src=src;
  });
 }
 async function build(getRows,g){
  const images=new Map();let sourcePixels=0,count=0,attempted=false;
  try{
   const spec=getRows();if(!spec||generation!==g)return;attempted=true;
   for(const run of staticRuns(spec.rows,spec.scale,{view:spec.view})){
    if(generation!==g)return;
    const parent=run.rows[0].node.parentNode;
    if(!parent||!parent.isConnected||!run.rows.every(r=>r.node.parentNode===parent))continue;
    let canvas=null,url=null,image=null,preview=null,key=keyFor(run),blob=null;
    try{
     blob=reuse(key);
     if(!blob){
     const sources=[...new Set(run.rows.map(r=>r.first))];
     if(new Set([...images.keys(),...sources]).size>16)continue;
     for(const src of sources){if(images.has(src))continue;
      const im=await decode(src);if(generation!==g)return;
      const pixels=im.naturalWidth*im.naturalHeight;if(!pixels||sourcePixels+pixels>12000000)throw new Error("source budget");
      sourcePixels+=pixels;images.set(src,im);
     }
     canvas=doc.createElement("canvas");canvas.width=run.width;canvas.height=run.height;
     const ctx=canvas.getContext("2d");if(!ctx)continue;
     ctx.setTransform(run.scale,0,0,run.scale,-run.x*run.scale,-run.y*run.scale);
     if(!draw(ctx,run,0,images,false))continue;
     blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));if(!blob||generation!==g)return;
     canvas.width=canvas.height=0;canvas=null;
     }
     url=URLApi.createObjectURL(blob);
     // Wait for the actual SVG replacement to load (not just a separate HTML image).
     image=doc.createElementNS(ns,"image");
     for(const [k,v] of Object.entries({x:run.x,y:run.y,width:run.width/run.scale,height:run.height/run.scale,preserveAspectRatio:"none","pointer-events":"none","data-object-batch-image":"true",opacity:0}))image.setAttribute(k,String(v));
     let cancel;const loaded=new Promise(resolve=>{const timeout=setTimeout(()=>finish(false),3000);function finish(ok){clearTimeout(timeout);image.onload=image.onerror=null;resolve(ok)}cancel=()=>finish(false);image.onload=()=>finish(true);image.onerror=()=>finish(false)});
     preview={image,url,cancel};previews.add(preview);image.setAttribute("href",url);parent.insertBefore(image,run.rows[0].node);
     const ok=await loaded;if(generation!==g)return;if(!ok){forget(key);continue}if(!parent.isConnected||!run.rows.every(r=>r.node.parentNode===parent))continue;
     remember(key,blob,run.width*run.height);
     for(const row of run.rows)row.node.setAttribute(marker,"true");
     previews.delete(preview);image.removeAttribute("opacity");installed.push({image,url,rows:run.rows});image=null;url=null;
     count+=run.rows.length;report(count);
    }catch(_){}finally{if(canvas)canvas.width=canvas.height=0;if(image)image.remove();if(url&&(!preview||previews.delete(preview)))URLApi.revokeObjectURL(url)}
   }
  }catch(_){}finally{busy=false;if(generation===g){pending=false;complete=attempted}}
 }
 function schedule(getRows){
  if(timer!==null||pending||complete)return;
  const g=generation;timer=setTimeout(()=>{timer=null;if(g!==generation)return;if(busy){schedule(getRows);return}pending=true;busy=true;void build(getRows,g)},wait);
 }
 return {invalidate,suspend,protect,schedule,stats:()=>({hits,misses,entries:cache.size,bytes:cacheBytes,pixels:cachePixels})};
}

// Opt-in live two-frame trial: one additional bounded WebGL context and one
// contiguous painter-order run. Original SVG remains authoritative for input,
// phase, night, and export. ForeignObject compositing requires real-device QA.
function ordinaryAnimated(t,o){return !!t&&!!o&&o.bridgeState!=="destroyed"&&!!t.animation&&!t.lightSource&&!t.lightEffect&&!t.compositeParts?.length&&!t.connection}
function animatedRun(rows,scale,view=null){
 const prepared=[];let count=0,sources=new Set();
 for(const r of rows){
  if(!r?.node||!r.art||!r.second||!supported(r)){prepared.push(null);count=0;sources=new Set();continue}
  if(count>=24||new Set([...sources,r.first,r.second]).size>8){prepared.push(null);count=0;sources=new Set()}
  sources.add(r.first);sources.add(r.second);count++;prepared.push({...r,second:null,original:r});
 }
 const visibleRows=prepared.filter(Boolean);if(!view&&visibleRows.length){const x=Math.min(...visibleRows.map(r=>r.x)),y=Math.min(...visibleRows.map(r=>r.y));view={x,y,w:Math.max(...visibleRows.map(r=>r.x+r.w))-x,h:Math.max(...visibleRows.map(r=>r.y+r.h))-y}}
 const run=staticRuns(prepared,Math.min(1.5,scale),{maxPixels:1000000,totalPixels:1000000,maxRuns:1,minCount:2,view})[0];
 return run?{...run,rows:run.rows.map(r=>r.original)}:null
}
function createAnimatedController({notify=()=>{},doc=globalThis.document,load=()=>globalThis.ValdiaPixiGround.loadPixi(),loadImage=(src,editor)=>globalThis.ValdiaPixiGround.loadImage(src,editor),wait=550}={}){
 const ns="http://www.w3.org/2000/svg",marker="data-animated-gpu-hidden";
 let token=0,timer=null,pending=false,busy=false,active=null,complete=false,failed=false;
 function report(n,msg){try{notify(n,msg)}catch(_){}}
 function invalidate(){token++;clearTimeout(timer);timer=null;pending=false;complete=false;if(active){active.dispose();active=null;report(0,"従来描画")}}
 function schedule(getSpec){
  if(timer!==null||pending||active||complete||failed)return;
  const g=token;timer=setTimeout(()=>{timer=null;if(g!==token)return;if(busy){schedule(getSpec);return}pending=true;busy=true;void build(getSpec,g)},wait)
 }
 async function build(getSpec,g){
  let renderer=null,world=null,foreign=null,canvas=null,committed=false,marked=false,run=null,disposed=false;const textures=new Map(),sprites=[];
  const valid=()=>g===token;
  const lost=e=>{e.preventDefault?.();if(valid()){failed=true;invalidate();report(0,"GPU喪失・従来描画")}};
  function dispose(){if(disposed)return;disposed=true;
   if(marked)for(const r of run?.rows??[])r.art.removeAttribute(marker);
   foreign?.remove();canvas?.removeEventListener("webglcontextlost",lost);
   try{world?.destroy({children:true})}catch(_){}
   for(const t of textures.values())try{t.destroy(true)}catch(_){}
   try{renderer?.destroy({removeView:true})}catch(_){}
  }
  try{
   const spec=getSpec();if(!spec||!valid())return;
   run=animatedRun(spec.rows,spec.scale,spec.view);complete=true;if(!run){report(0,"対象の連続した動く物体なし");return}
   const parent=run.rows[0].node.parentNode;if(!parent?.isConnected||!run.rows.every(r=>r.node.parentNode===parent))return;
   const P=await load();if(!valid())return;
   const images=new Map();let pixels=0;
   for(const src of new Set(run.rows.flatMap(r=>[r.first,r.second]))){
    const im=await loadImage(src,!!spec.editor);if(!valid())return;
    const n=im.naturalWidth*im.naturalHeight;if(!n||n>2000000||pixels+n>6000000)throw Error("動く素材の画素上限");pixels+=n;images.set(src,im)
   }
   if(!run.rows.every(r=>{const a=images.get(r.first),b=images.get(r.second);return a.naturalWidth===b.naturalWidth&&a.naturalHeight===b.naturalHeight}))throw Error("2コマの寸法不一致");
   renderer=new P.WebGLRenderer();
   await renderer.init({width:run.width,height:run.height,resolution:1,antialias:false,backgroundAlpha:0,preserveDrawingBuffer:true,preference:"webgl",eventMode:"none",eventFeatures:{move:false,globalMove:false,click:false,wheel:false}});
   if(!valid())return;canvas=renderer.canvas;canvas.addEventListener("webglcontextlost",lost);world=new P.Container();
   for(const [src,im] of images)textures.set(src,P.Texture.from(im,true));
   for(const r of run.rows){
    const im=images.get(r.first),sprite=new P.Sprite(textures.get(r.first)),fit=Math.min(r.w/im.naturalWidth,r.h/im.naturalHeight)*run.scale;
    sprite.anchor.set(.5);sprite.position.set((r.x+r.w/2-run.x)*run.scale,(r.y+r.h/2-run.y)*run.scale);sprite.scale.set(fit*(r.flipX?-1:1),fit*(r.flipY?-1:1));sprite.rotation=(r.rotation||0)*Math.PI/180;world.addChild(sprite);sprites.push({r,sprite,current:null})
   }
   function drawFrames(force=false){
    let changed=force;
    for(const a of sprites){const src=a.r.art.getAttribute("href");if(src!==a.r.first&&src!==a.r.second)throw Error("素材変更");
     if(a.current!==src){a.sprite.texture=textures.get(src);a.current=src;changed=true}}
    if(changed){renderer.render({container:world});const gl=renderer.gl;if(!gl||gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("GPU描画失敗")}
   }
   drawFrames(true);
   if(!valid()||!parent.isConnected||!run.rows.every(r=>r.node.parentNode===parent&&r.art.isConnected&&!r.art.hasAttribute("filter")))return;
   foreign=doc.createElementNS(ns,"foreignObject");for(const [k,v] of Object.entries({x:run.x,y:run.y,width:run.width/run.scale,height:run.height/run.scale,"pointer-events":"none","data-animated-gpu-image":"true"}))foreign.setAttribute(k,String(v));
   canvas.style.width="100%";canvas.style.height="100%";canvas.style.display="block";canvas.style.pointerEvents="none";foreign.append(canvas);parent.insertBefore(foreign,run.rows[0].node);
   marked=true;for(const r of run.rows)r.art.setAttribute(marker,"true");
   active={dispose,tick(){if(!parent.isConnected||!run.rows.every(r=>r.node.parentNode===parent&&r.art.isConnected&&!r.art.hasAttribute("filter")))throw Error("描画順または素材変更");drawFrames()}};committed=true;report(run.rows.length,"GPU描画中");
  }catch(e){if(valid()){failed=true;report(0,"GPU試験失敗・従来描画")}}
  finally{if(!committed)dispose();busy=false;if(valid())pending=false}
 }
 function tick(){if(!active)return;try{active.tick()}catch(e){failed=true;invalidate();report(0,"GPU試験失敗・従来描画")}}
 return {schedule,invalidate,tick};
}
return {trialEnabled,ordinaryStatic,ordinaryAnimated,animatedRun,createAnimatedController,supported,plan,frame,framesFor,draw,staticRasterSource,staticRuns,createStaticController};
});
