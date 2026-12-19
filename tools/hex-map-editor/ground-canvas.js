/* Optional editor Canvas ground preview, default off. No map/save mutations.
 * Paints only a bounded visible region; ordinary SVG hit targets and all upper
 * layers remain authoritative. Shared geometry comes from the existing editor. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaEditorCanvasGround=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const MAX_PIXELS=4_000_000,MAX_SIDE=4096,MAX_ASSET_PIXELS=16_000_000,MAX_ASSETS=32;
function regionFor(scene,view,dpr=1){
 const ratio=Math.min(2,Math.max(1,Number(dpr)||1)),w=scene.width*scene.zoom,h=scene.height*scene.zoom;
 if(![w,h,view.x,view.y,view.w,view.h].every(Number.isFinite)||w<=0||h<=0||view.w<=0||view.h<=0)return null;
 const pad=Math.max(120,Math.ceil(Math.max(scene.cellW,scene.cellH)*scene.zoom)+4);
 for(const extra of [pad,Math.floor(pad/2),0]){
  const x=Math.max(0,Math.floor(view.x-extra)),y=Math.max(0,Math.floor(view.y-extra)),
   right=Math.min(w,Math.ceil(view.x+view.w+extra)),bottom=Math.min(h,Math.ceil(view.y+view.h+extra));
  const width=right-x,height=bottom-y,pw=Math.ceil(width*ratio),ph=Math.ceil(height*ratio);
  if(width>0&&height>0&&pw<=MAX_SIDE&&ph<=MAX_SIDE&&pw*ph<=MAX_PIXELS)return {x,y,w:width,h:height,pw,ph};
 }
 return null;
}
function coveredRows(scene,region){
 const z=scene.zoom,bleed=scene.bleed;
 return scene.rows.flatMap((r,i)=>{
  const x=(r.x-scene.minX)*z,y=(r.y-scene.minY)*z,pad=r.src?bleed*z:0;
  return x-pad>=region.x-0.001&&y-pad>=region.y-0.001&&x+scene.cellW*z+pad<=region.x+region.w+0.001&&y+scene.cellH*z+pad<=region.y+region.h+0.001?[i]:[];
 });
}
function sameScene(a,b){
 return !!a&&!!b&&["minX","minY","width","height","zoom","bleed","night","cellW","cellH","geometry"].every(k=>a[k]===b[k])&&a.rows.length===b.rows.length&&a.rows.every((r,i)=>["x","y","color","src"].every(k=>r[k]===b.rows[i][k]));
}
function containsView(r,v){return v.x>=r.x-1&&v.y>=r.y-1&&v.x+v.w<=r.x+r.w+1&&v.y+v.h<=r.y+r.h+1}
function tonePixels(d){for(let i=0;i<d.length;i+=4){if(d[i+3]){d[i]*=.42;d[i+1]*=.47;d[i+2]=d[i+2]*.70+.035*255}}return d}
function path(ctx,points,x,y,sx=1,sy=1){ctx.beginPath();points.forEach(([a,b],i)=>ctx[i?"lineTo":"moveTo"](x+a*sx,y+b*sy));ctx.closePath()}
function drawRegion(ctx,scene,region,indices,images){
 const sx=region.pw/region.w*scene.zoom,sy=region.ph/region.h*scene.zoom;
 ctx.setTransform(sx,0,0,sy,-scene.minX*sx-region.x*region.pw/region.w,-scene.minY*sy-region.y*region.ph/region.h);
 const bleed=scene.bleed,w=scene.cellW,h=scene.cellH;
 for(const i of indices){const r=scene.rows[i];ctx.fillStyle=r.color;path(ctx,scene.points,r.x,r.y);ctx.fill();
  if(r.src){const im=images.get(r.src);if(!im)throw Error("画像未取得");
   ctx.save();path(ctx,scene.points,r.x-bleed,r.y-bleed,(w+2*bleed)/w,(h+2*bleed)/h);ctx.clip();ctx.drawImage(im,r.x-bleed,r.y-bleed,w+2*bleed,h+2*bleed);ctx.restore()}
 }
 if(scene.night){const pixels=ctx.getImageData(0,0,region.pw,region.ph);tonePixels(pixels.data);ctx.putImageData(pixels,0,0)}
}
function loadImage(src){
 return new Promise((resolve,reject)=>{const im=new Image();let timer;const finish=err=>{clearTimeout(timer);im.onload=im.onerror=null;err?reject(err):resolve(im)};
  im.onload=()=>finish(im.naturalWidth&&im.naturalHeight?null:Error("画像なし"));im.onerror=()=>finish(Error("画像取得失敗"));timer=setTimeout(()=>finish(Error("画像取得時間超過")),5000);im.src=src;
 });
}
function create({canvas,scene:readScene,viewport:readView,notify=()=>{},dpr=()=>globalThis.devicePixelRatio||1,requestFrame=fn=>requestAnimationFrame(fn),cancelFrame=id=>cancelAnimationFrame(id),makeCanvas=()=>document.createElement("canvas"),load=loadImage}){
 let enabled=false,generation=0,frame=null,last=null,sceneCache=null,hidden=[],images=new Map(),busy=false,pending=false;
 function showOriginal(){for(const n of hidden)n.removeAttribute("data-canvas-ground-hidden");hidden=[];canvas.hidden=true}
 function invalidate(){sceneCache=null;generation++;if(frame!==null){cancelFrame(frame);frame=null}showOriginal()}
 function reveal(scene,indices){const nodes=indices.map(i=>scene.rows[i].node);if(!canvas.hidden&&nodes.length===hidden.length&&nodes.every((n,i)=>n===hidden[i]))return;showOriginal();for(const n of nodes){n.setAttribute("data-canvas-ground-hidden","true");hidden.push(n)}canvas.hidden=false;notify("canvas","Canvas地面 "+indices.length+"枚")}
 function refresh(){if(!enabled)return;if(busy){pending=true;return}if(frame!==null)return;frame=requestFrame(()=>{frame=null;void render()})}
 async function render(){
  if(!enabled)return;let scene,view,region;
  try{scene=sceneCache||(sceneCache=readScene());view=readView();if(!scene||!view){showOriginal();notify("legacy","従来表示（準備中・動く地面）");return}region=regionFor(scene,view,dpr())}catch(e){showOriginal();notify("legacy","従来表示（描画条件）");return}
  if(last&&sameScene(last.scene,scene)&&last.dpr===dpr()&&containsView(last.region,view)){last.scene=scene;reveal(scene,last.indices);return}
  if(!region){showOriginal();last=null;notify("legacy","従来表示（描画範囲上限）");return}
  const indices=coveredRows(scene,region);
  if(!indices.length){showOriginal();last=null;notify("legacy","従来表示（拡大範囲）");return}
  const sources=[...new Set(indices.map(i=>scene.rows[i].src).filter(Boolean))];
  if(sources.length>MAX_ASSETS){showOriginal();last=null;notify("legacy","従来表示（素材数上限）");return}
  // Existing covered cells remain backed by the previous canvas during scroll.
  // Edits/zoom/night explicitly invalidate first, so no stale art survives.
  const token=++generation;busy=true;let scratch=null;
  try{
   const next=new Map();let px=0;
   for(const src of sources){const im=images.get(src)||await load(src);if(!enabled||generation!==token)return;px+=im.naturalWidth*im.naturalHeight;if(px>MAX_ASSET_PIXELS)throw Error("素材画素上限");next.set(src,im)}
   if(!enabled||generation!==token)return;
   scratch=makeCanvas();scratch.width=region.pw;scratch.height=region.ph;const ctx=scratch.getContext("2d",{willReadFrequently:scene.night});if(!ctx)throw Error("Canvas初期化失敗");
   drawRegion(ctx,scene,region,indices,next);
   if(!enabled||generation!==token)return;
   showOriginal();canvas.width=region.pw;canvas.height=region.ph;const dest=canvas.getContext("2d");if(!dest)throw Error("Canvas表示失敗");dest.drawImage(scratch,0,0);
   Object.assign(canvas.style,{left:region.x+"px",top:region.y+"px",width:region.w+"px",height:region.h+"px"});
   images=next;last={scene,region,indices,dpr:dpr()};reveal(scene,indices);
  }catch(e){if(generation===token){showOriginal();last=null;images.clear();notify("legacy","従来表示（"+(e.message||"Canvas失敗")+"）")}}
  finally{if(scratch){scratch.width=0;scratch.height=0}busy=false;if(pending){pending=false;refresh()}}
 }
 return {refresh,invalidate,setEnabled(on){enabled=!!on;invalidate();if(enabled)refresh();else{last=null;images.clear();canvas.width=0;canvas.height=0;notify("legacy","従来表示")}},isEnabled:()=>enabled};
}
return {regionFor,coveredRows,sameScene,containsView,tonePixels,drawRegion,create};
});
