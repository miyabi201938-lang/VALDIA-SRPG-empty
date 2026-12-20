/* Experimental, optional ground and static middle renderer. No game, save or editor dependencies.
 * Original SVG always remains available. Never use Pixi for hit testing or game state. */
(function(root){
 "use strict";
 const VERSION="8.12.0",INTEGRITY="sha384-wnR7YInkHLV7FqNLtaVVaPwNHeS2/lHk9D82+jHIOH/9ILkUeZXZlyDhv6me1UXn";
 const MAX_SIDE=4096,MAX_PIXELS=4_000_000,MAX_CELLS=4096,MAX_TEXTURES=64;
 const source=typeof document!=="undefined"&&document.currentScript?.src;
 let loading=null;
 function loadPixi(){
  if(root.PIXI?.VERSION===VERSION)return Promise.resolve(root.PIXI);
  if(root.PIXI)return Promise.reject(Error("別バージョンのPixiJSと競合"));
  if(!loading)loading=new Promise((resolve,reject)=>{
   const script=document.createElement("script");let timer;
   const finish=(error)=>{clearTimeout(timer);script.onload=script.onerror=null;if(error){script.remove();reject(error)}else resolve(root.PIXI)};
   script.src=new URL("vendor/pixi-8.12.0/pixi.min.js",source||document.baseURI).href;
   script.integrity=INTEGRITY;script.crossOrigin="anonymous";script.async=true;
   script.onload=()=>finish(root.PIXI?.VERSION!==VERSION?Error("PixiJSの版が不一致"):null);
   script.onerror=()=>finish(Error("PixiJS取得・整合性確認失敗"));
   timer=setTimeout(()=>finish(Error("PixiJS読み込み時間超過")),10000);
   document.head.append(script);
  }).catch(e=>{loading=null;throw e});
  return loading;
 }
 function makePlan({map,tiles,w,h,groundLayout},view){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>MAX_SIDE||h>MAX_SIDE||w*h>MAX_PIXELS)throw Error("試験描画の安全上限を超過");
  let points,rows;
  if(groundLayout){
   points=groundLayout.points;rows=groundLayout.rows;
  }else{
   if(!Number.isInteger(map.cols)||!Number.isInteger(map.rows)||map.cols<1||map.rows<1||map.cols*map.rows>MAX_CELLS)throw Error("試験描画の安全上限を超過");
   const pts=view.vertices("0,0"),[ox,oy]=view.origin("0,0");
   points=pts.map(([x,y])=>[x-ox,y-oy]);rows=[];
   for(let r=0;r<map.rows;r++)for(let c=0;c<map.cols;c++){
    const k=c+","+r,id=map.cells[k],t=tiles.get(id),image=t?.kind==="ground"?t.image:null;
    if(t?.kind==="ground"&&(t.animation?.frame2Src||t.connection))throw Error("動く地面は従来描画を維持");
    if(t?.kind==="ground"&&!image)throw Error("地面画像なし");
    rows.push({color:t?.color||"#38473e",image,night:!!(map.view?.night&&!t?.lightSource),position:view.origin(k)});
   }
  }
  if(!Array.isArray(points)||points.length!==6||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Array.isArray(rows)||!rows.length||rows.length>MAX_CELLS)throw Error("地面描画データの上限・形式");
  const width=Math.max(...points.map(p=>p[0])),height=Math.max(...points.map(p=>p[1]));
  if(width<=0||height<=0||width>1024||height>1024)throw Error("地面寸法上限");
  const assets=new Map(),cells=[];
  for(const {color,image,night,position} of rows){
   if(!Array.isArray(position)||position.length!==2||!position.every(Number.isFinite))throw Error("地面座標不正");
   const key=JSON.stringify([color,image,!!night]);
   if(!assets.has(key))assets.set(key,{color,image,night:!!night});
   cells.push({key,position});
  }
  if(assets.size>MAX_TEXTURES)throw Error("地面素材数が試験上限を超過");
  return {points,width,height,assets,cells};
 }
 function loadImage(src,editorSources=false){
  if(!src)return Promise.resolve(null);
  const u=new URL(src,document.baseURI),same=u.origin===location.origin;
  const localData=editorSources&&/^data:image\/(png|jpeg|webp);base64,/i.test(src)&&src.length<=12*1024*1024;
  const pinned=editorSources&&u.origin==="https://raw.githubusercontent.com"&&/^\/miyabi201938-lang\/VALDIA-SRPG-empty\/[0-9a-f]{40}\/maps\/terrain\/masters\//.test(u.pathname);
  if(!same&&!localData&&!pinned)return Promise.reject(Error("地面画像の取得元が試験範囲外"));
  return new Promise((resolve,reject)=>{
   const im=new Image();let timer;const finish=(e)=>{clearTimeout(timer);im.onload=im.onerror=null;if(e)reject(e);else resolve(im)};
   im.onload=()=>finish(im.naturalWidth&&im.naturalHeight?null:Error("地面画像が空"));
   im.onerror=()=>finish(Error("地面画像取得失敗"));if(pinned)im.crossOrigin="anonymous";timer=setTimeout(()=>finish(Error("地面画像取得時間超過")),8000);im.src=src
  });
 }
 // Rasterize each shared tile once, not one SVG filter/clip per placement.
 // Same sRGB night matrix as MapView.renderTerrain. Apply before alpha clipping.
 function rasterTile(plan,asset,im){
  const bleed=im ? .45 : 0,logicalWidth=plan.width+2*bleed,logicalHeight=plan.height+2*bleed;
  const canvas=document.createElement("canvas");canvas.width=Math.ceil(logicalWidth*2);canvas.height=Math.ceil(logicalHeight*2);
  const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("素材加工Canvas不可");
  ctx.fillStyle=asset.color;ctx.fillRect(0,0,canvas.width,canvas.height);
  if(im)ctx.drawImage(im,0,0,canvas.width,canvas.height);
  if(asset.night){const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),d=pixels.data;for(let i=0;i<d.length;i+=4){d[i]*=.42;d[i+1]*=.47;d[i+2]=d[i+2]*.70+.035*255}ctx.putImageData(pixels,0,0)}
  // Use a separate alpha mask so pixels outside the polygon are actually cleared.
  const mask=document.createElement("canvas");mask.width=canvas.width;mask.height=canvas.height;const m=mask.getContext("2d");
  if(!m)throw Error("地面マスク不可");m.beginPath();plan.points.forEach(([x,y],i)=>m[i?"lineTo":"moveTo"](x/plan.width*mask.width,y/plan.height*mask.height));m.closePath();m.fill();
  ctx.globalCompositeOperation="destination-in";ctx.drawImage(mask,0,0);ctx.globalCompositeOperation="source-over";
  return {canvas,bleed,logicalWidth,logicalHeight};
 }
 // The whole middle group must be eligible, otherwise preserve its SVG.
 // Routes managed in the separate connection group are not in middlePlacements.
 function makeMiddlePlan(scene,view){
  if(scene.groundLayout){
   const layout=scene.middleLayout;
   if(!scene.middle||!layout?.sprites?.length||layout.sprites.length>1024||!layout.clip?.length||layout.clip.length>MAX_CELLS)return null;
   if(!layout.clip.every(poly=>Array.isArray(poly)&&poly.length===6&&poly.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(Number.isFinite))))return null;
   const sources=new Set();
   for(const s of layout.sprites){if(!s.src||![s.x,s.y,s.w,s.h,s.rotation].every(Number.isFinite)||s.w<=0||s.h<=0)return null;sources.add(s.src)}
   if(sources.size>32)return null;
   return {sprites:layout.sprites,sources,night:!!layout.night,clip:layout.clip};
  }
  const rows=scene.middlePlacements;
  if(!scene.middle||!Array.isArray(rows)||!rows.length||rows.length>1024)return null;
  const sprites=[],sources=new Set();
  for(const {placement:o,tile:t} of rows){
   if(!t?.image||t.connection||t.type==="road"||t.animation?.frame2Src||t.compositeParts?.length||t.lightSource||t.lightEffect)return null;
   const b=view.placementBox(o,t),[x,y]=view.worldPoint(b.x,b.y),[right,bottom]=view.worldPoint(b.x+b.w,b.y+b.h);
   const w=right-x,h=bottom-y,rotation=Number(o.rotation)||0;
   if(![x,y,w,h,rotation].every(Number.isFinite)||w<=0||h<=0)return null;
   sources.add(t.image);sprites.push({src:t.image,x,y,w,h,rotation,flipX:!!o.flipX,flipY:!!o.flipY});
  }
  if(sources.size>32)return null;
  return {sprites,sources,night:scene.map.view?.night===true};
 }
 async function rasterMiddle(scene,view,plan,resolution,valid){
  const images=new Map();let pixels=0;
  for(const src of plan.sources){
   if(!valid())return null;
   const im=await loadImage(src,!!scene.groundLayout);pixels+=im.naturalWidth*im.naturalHeight;
   if(pixels>16_000_000)throw Error("中間素材の試験上限");
   images.set(src,im);
  }
  if(!valid())return null;
  const canvas=document.createElement("canvas");canvas.width=Math.ceil(scene.w*resolution);canvas.height=Math.ceil(scene.h*resolution);
  if(canvas.width*canvas.height>MAX_PIXELS)throw Error("中間描画の試験上限");
  const ctx=canvas.getContext("2d",{willReadFrequently:plan.night});if(!ctx)throw Error("中間Canvas不可");
  ctx.scale(canvas.width/scene.w,canvas.height/scene.h);
  // Nonzero winding: union of the same canonical cell polygons, not a rectangle.
  ctx.beginPath();
  const addClip=poly=>{poly.forEach(([x,y],i)=>ctx[i?"lineTo":"moveTo"](x,y));ctx.closePath()};
  if(plan.clip)plan.clip.forEach(addClip);else for(let r=0;r<scene.map.rows;r++)for(let c=0;c<scene.map.cols;c++)addClip(view.vertices(c+","+r));
  ctx.clip();
  for(const s of plan.sprites){
   const im=images.get(s.src),fit=Math.min(s.w/im.naturalWidth,s.h/im.naturalHeight),w=im.naturalWidth*fit,h=im.naturalHeight*fit;
   ctx.save();ctx.translate(s.x+s.w/2,s.y+s.h/2);ctx.rotate(s.rotation*Math.PI/180);ctx.scale(s.flipX?-1:1,s.flipY?-1:1);
   ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();
  }
  if(plan.night){const p=ctx.getImageData(0,0,canvas.width,canvas.height),d=p.data;for(let i=0;i<d.length;i+=4){if(d[i+3]){d[i]*=.42;d[i+1]*=.47;d[i+2]=d[i+2]*.70+.035*255}}ctx.putImageData(p,0,0)}
  return canvas;
 }
 async function build({scene,view,valid,lost,load=loadPixi}){
  const plan=makePlan(scene,view);const P=await load();if(!valid())return null;
  const prepared=[];let sourcePixels=0;
  for(const [key,a] of plan.assets){
   if(!valid())return null;
   const im=await loadImage(a.image,!!scene.groundLayout);
   if(!valid())return null;
   sourcePixels+=(im?.naturalWidth||0)*(im?.naturalHeight||0);
   if(sourcePixels>16_000_000)throw Error("地面素材の試験上限");
   prepared.push([key,rasterTile(plan,a,im)]);
  }
  if(!valid())return null;
  let renderer=null,world=null,canvas=null,middleTexture=null,middleLayer=null,disposed=false;const textures=new Map();
  function dispose(){if(disposed)return;disposed=true;canvas?.removeEventListener("webglcontextlost",lost);canvas?.remove();
   try{world?.destroy({children:true})}catch(e){console.warn("Pixi world dispose",e)}
   for(const t of textures.values())try{t.texture.destroy(true)}catch(e){console.warn("Pixi texture dispose",e)}
   textures.clear();try{middleTexture?.destroy(true)}catch(e){console.warn("Pixi middle dispose",e)}try{renderer?.destroy({removeView:true})}catch(e){console.warn("Pixi renderer dispose",e)}
  }
  try{
   renderer=new P.WebGLRenderer();
   // No ticker, RAF loop, input events, or DPR multiplier. Static ground drawn once.
   const resolution=Math.max(1,Math.min(1.5,Math.sqrt(MAX_PIXELS/(scene.w*scene.h)),MAX_SIDE/Math.max(scene.w,scene.h)));
   let middleCount=0,middleCanvas=null;
   try{const middlePlan=scene.middleEditing?null:makeMiddlePlan(scene,view);if(middlePlan){middleCanvas=await rasterMiddle(scene,view,middlePlan,resolution,valid);if(middleCanvas)middleCount=middlePlan.sprites.length}}catch(e){console.warn("中間描画はSVGを維持",e)}
   if(!valid()){dispose();return null}
   await renderer.init({width:scene.w,height:scene.h,resolution,antialias:false,backgroundAlpha:0,preserveDrawingBuffer:true,preference:"webgl",eventMode:"none",eventFeatures:{move:false,globalMove:false,click:false,wheel:false}});
   canvas=renderer.canvas;if(!valid()){dispose();return null}
   canvas.addEventListener("webglcontextlost",lost);world=new P.Container();
   for(const [key,a] of prepared)textures.set(key,{...a,texture:P.Texture.from(a.canvas,true)});
   for(const c of plan.cells){const a=textures.get(c.key),sprite=new P.Sprite(a.texture);sprite.position.set(c.position[0]-a.bleed,c.position[1]-a.bleed);sprite.width=a.logicalWidth;sprite.height=a.logicalHeight;world.addChild(sprite)}
   if(middleCanvas){middleTexture=P.Texture.from(middleCanvas,true);middleLayer=new P.Sprite(middleTexture);middleLayer.width=scene.w;middleLayer.height=scene.h;world.addChild(middleLayer)}
   function redraw(){renderer.render({container:world});const gl=renderer.gl;if(!gl||gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("WebGL描画失敗")}
   redraw();
   const result={canvas,dispose,count:plan.cells.length,textures:textures.size,middleCount,
    showMiddle(on){if(disposed||!middleLayer)return false;if(middleLayer.visible!==!!on){middleLayer.visible=!!on;redraw()}return true},
    async replaceMiddle(next,stillValid){
     const nextPlan=makeMiddlePlan(next,view);if(!nextPlan||disposed||!stillValid())return 0;
     const art=await rasterMiddle(next,view,nextPlan,resolution,()=>!disposed&&stillValid());
     if(!art||disposed||!stillValid()){if(art)art.width=art.height=0;return 0}
     let texture=null,layer=null;
     try{
      texture=P.Texture.from(art,true);layer=new P.Sprite(texture);layer.width=scene.w;layer.height=scene.h;
      world.addChild(layer);if(middleLayer)middleLayer.visible=false;redraw();
      if(middleLayer){world.removeChild(middleLayer);middleLayer.destroy();middleTexture.destroy(true)}
      middleLayer=layer;middleTexture=texture;result.middleCount=nextPlan.sprites.length;return result.middleCount;
     }catch(e){if(layer){world.removeChild(layer);layer.destroy()}texture?.destroy(true);if(middleLayer)middleLayer.visible=false;try{redraw()}catch(_){}throw e}
    }};
   return result;
  }catch(e){dispose();throw e}
 }
 function create({mount,view,notify,buildRenderer=build,setGroundVisible=(scene,visible)=>{if(scene?.ground)scene.ground.style.display=visible?"":"none"},setMiddleVisible=(scene,visible)=>{if(scene?.middle)scene.middle.style.display=visible?"":"none"},sameScene=null,sameMiddle=null}){
  let current=null,active=null,enabled=false,generation=0,closed=false,pending=false;
  let middleGeneration=0,middleOwner=null,middlePending=null,middleCount=0,middleShowing=false;
  function report(){if(active)notify("pixi","PixiJS 地面 "+active.count+"枚／共有テクスチャ "+active.textures+"種"+(middleShowing?"／中間 "+middleCount+"枚":current?.middleEditing?"／中間編集：SVG":""))}
  function cancelMiddle(){middleGeneration++;middlePending=null}
  function hideMiddle(){
   setMiddleVisible(current,true);
   active?.showMiddle?.(false);middleShowing=false
  }
  function syncMiddle(){
   if(!active||!sameMiddle)return;
   if(current.middleEditing||!current.middleLayout){cancelMiddle();hideMiddle();report();return}
   if(middleOwner&&sameMiddle(middleOwner,current)){
    cancelMiddle();
    if(middleCount){if(!middleShowing){active.showMiddle?.(true);middleShowing=true}setMiddleVisible(current,false)}else hideMiddle();
    report();return
   }
   hideMiddle();
   if(middlePending&&sameMiddle(middlePending,current)){report();return}
   cancelMiddle();const next=current,job=++middleGeneration,renderer=active;middlePending=next;
   const valid=()=>active===renderer&&middleGeneration===job&&enabled&&!closed;
   if(!renderer.replaceMiddle){middleOwner=next;middleCount=0;middlePending=null;report();return}
   Promise.resolve().then(()=>valid()?renderer.replaceMiddle(next,valid):0).then(count=>{
    if(!valid())return;middlePending=null;middleOwner=next;middleCount=count||0;middleShowing=!!count;
    if(middleShowing)setMiddleVisible(current,false);report();
   }).catch(e=>{if(valid()){try{hideMiddle();middleOwner=next;middleCount=0;middlePending=null;report()}catch(_){fallback("中間GPU描画失敗・従来描画へ復帰")}console.warn("中間描画はSVGを維持",e)}});
   report();
  }
  function detach(){
   generation++;pending=false;cancelMiddle();middleOwner=null;middleCount=0;middleShowing=false;
   // Restore SVG before removing the GPU layer.
   if(current?.ground)setGroundVisible(current,true);
   if(current?.middle)setMiddleVisible(current,true);
   const previous=active;active=null;
   mount.hidden=true;mount.replaceChildren();previous?.dispose();
  }
  function fallback(reason){enabled=false;detach();notify("legacy",reason)}
  function refresh(){
   detach();if(closed||!enabled){notify("legacy","従来描画");return}
   if(!current?.ground){notify("loading","地面読み込み待ち");return}
   const scene=current,token=generation,valid=()=>!closed&&enabled&&generation===token;
   notify("loading","PixiJS準備中（従来描画を維持）");pending=true;
   Promise.resolve().then(()=>valid()?buildRenderer({scene,view,valid,lost:()=>{if(valid())fallback("GPU接続喪失・従来描画へ復帰")}}):null).then(result=>{
    if(!result)return;if(!valid()){result.dispose();return}
    try{mount.replaceChildren(result.canvas);active=result;mount.hidden=false;setGroundVisible(current,false);
     middleOwner=scene.middleEditing?null:scene;middleCount=result.middleCount||0;middleShowing=!!middleCount;
     if(sameMiddle){syncMiddle()}else{if(middleShowing&&current.middle)setMiddleVisible(current,false);report()}
    }catch(e){active=result;fallback("PixiJS表示失敗・従来描画へ復帰")}
   }).catch(e=>{if(valid()){console.warn("Pixi ground fallback",e);fallback((e?.message||"描画失敗")+"・従来描画へ復帰")}}).finally(()=>{if(generation===token)pending=false});
  }
  return {
   isActive(){return !!active},
   setEnabled(on){if(closed)return;enabled=!!on;refresh()},
   setScene(scene){
    if((active||pending)&&sameScene?.(current,scene)){if(active){setGroundVisible(current,true);setMiddleVisible(current,true)}current=scene;if(active){try{setGroundVisible(current,false);syncMiddle()}catch(e){fallback("GPU描画失敗・従来描画へ復帰")}}return}
    detach();current=scene;refresh()
   },
   clear(){detach();current=null;if(enabled)notify("loading","地面読み込み待ち")},
   dispose(){closed=true;enabled=false;detach();current=null}
  };
 }
 const api={create,makePlan,makeMiddlePlan,build,rasterTile,rasterMiddle,loadPixi,loadImage};
 if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaPixiGround=api;
})(typeof globalThis!=="undefined"?globalThis:this);
