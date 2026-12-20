// Optional render-only adapter. Original SVG is retained until a validated
// static image is ready, and restored on cancellation, failure or disposal.
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaConnectionRasterCache=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const NS="http://www.w3.org/2000/svg",MAX_PIXELS=4_500_000,MAX_SIDE=4096,MAX_SOURCE_BYTES=8*1024*1024;
function rasterSize(box,logicalScale,density=2.5){
 if(!box||![box.x,box.y,box.width,box.height,logicalScale,density].every(Number.isFinite)||box.width<=0||box.height<=0||logicalScale<=0||density<=0)throw Error("接続範囲不正");
 const pad=16/logicalScale,x=box.x-pad,y=box.y-pad,w=box.width+pad*2,h=box.height+pad*2;
 const width=Math.ceil(w*logicalScale*density),height=Math.ceil(h*logicalScale*density);
 if(width>MAX_SIDE||height>MAX_SIDE||width*height>MAX_PIXELS)throw Error("接続キャッシュ上限");
 return {x,y,w,h,width,height};
}
function loadImage(src){return new Promise((resolve,reject)=>{const im=new Image(),timer=setTimeout(()=>finish(Error("画像準備時間超過")),10000);function finish(e){clearTimeout(timer);im.onload=im.onerror=null;e?reject(e):resolve(im)}im.onload=()=>finish();im.onerror=()=>finish(Error("画像読込失敗"));im.src=src})}
function asDataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error("素材変換失敗"));r.readAsDataURL(blob)})}
async function embedImages(root,signal,allowPinnedSources=false){
 const cache=new Map();let bytes=0,embeddedChars=0;
 for(const n of root.querySelectorAll("image")){
  if(signal.aborted)throw Error("中断");
  const src=n.getAttribute("href")||n.getAttributeNS("http://www.w3.org/1999/xlink","href");
  if(!src)throw Error("素材参照なし");
  if(/^data:image\/(png|jpeg|webp);base64,/i.test(src)){embeddedChars+=src.length;if(src.length>MAX_SOURCE_BYTES||embeddedChars>12*1024*1024)throw Error("素材上限");continue}
  const u=new URL(src,document.baseURI);
  const pinned=allowPinnedSources&&u.origin==="https://raw.githubusercontent.com"&&/^\/miyabi201938-lang\/VALDIA-SRPG-empty\/[0-9a-f]{40}\/maps\/terrain\/masters\//.test(u.pathname);
  if((u.origin!==location.origin&&!pinned)||!/^https?:$/.test(u.protocol))throw Error("同一オリジン・固定版の登録素材のみ");
  if(!cache.has(u.href)){
   const res=await fetch(u.href,{signal,credentials:"same-origin"});if(!res.ok)throw Error("素材取得失敗");const blob=await res.blob();
   bytes+=blob.size;if(bytes>MAX_SOURCE_BYTES||!/^image\/(png|jpeg|webp)$/i.test(blob.type))throw Error("未対応素材または上限");
   cache.set(u.href,await asDataURL(blob));
  }
  const embedded=cache.get(u.href);embeddedChars+=embedded.length;if(embeddedChars>12*1024*1024)throw Error("素材上限");
  n.removeAttributeNS("http://www.w3.org/1999/xlink","href");n.setAttribute("href",embedded)
 }
}
const motionOnly=typeof location!=="undefined"&&new URLSearchParams(location.search).get("routeMotion")==="1";
function motionSize(box,scale){
 for(const density of [1.5,1.25,1,.75,.5]){
  try{return rasterSize(box,scale,density)}catch(e){if(e.message!=="接続キャッシュ上限")throw e}
 }
 throw Error("接続キャッシュ上限")
}
function snapshot(group,svg,logicalScale,motion=motionOnly){
 // A cloned JS-driven river stays on the sampled frame. SMIL would keep running.
 if(group.querySelector("animate,animateTransform,animateMotion,set")||(!motion&&group.querySelector("[data-river-animation]")))throw Error("動く接続は従来表示");
 const hidden=[...group.children].filter(n=>n.getAttribute("display")==="none");
 let box,copy;try{
  for(const n of hidden)n.removeAttribute("display");
  box=group.getBBox();copy=group.cloneNode(true)
 }finally{for(const n of hidden)n.setAttribute("display","none")}
 const dimensions=(motion?motionSize:rasterSize)(box,logicalScale),root=document.createElementNS(NS,"svg"),defs=document.createElementNS(NS,"defs");
 for(const name of ["boardClip","exteriorSceneClip","exteriorClip","nightTone","riverMoonTone","riverBankTone"]){const src=svg.querySelector("#"+name);if(src)defs.append(src.cloneNode(true))}
 for(const [k,v] of Object.entries({width:dimensions.width,height:dimensions.height,viewBox:[dimensions.x,dimensions.y,dimensions.w,dimensions.h].join(" "),preserveAspectRatio:"none"}))root.setAttribute(k,String(v));
 root.append(defs,copy);
 return {root,dimensions};
}
async function bake(group,svg,logicalScale,signal,motion=motionOnly,allowPinnedSources=false){
 const {root,dimensions:d}=snapshot(group,svg,logicalScale,motion);
 await embedImages(root,signal,allowPinnedSources);if(signal.aborted)throw Error("中断");
 const source=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)],{type:"image/svg+xml;charset=utf-8"}));
 let canvas=null,probe=null,url=null;
 try{
  const im=await loadImage(source);if(signal.aborted)throw Error("中断");
  canvas=document.createElement("canvas");canvas.width=d.width;canvas.height=d.height;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas使用不可");ctx.drawImage(im,0,0,d.width,d.height);
  // Transparent/flat failure must not replace working SVG. This is a
  // sanity check, not a pixel-perfect browser comparison.
  probe=document.createElement("canvas");probe.width=probe.height=64;
  const p=probe.getContext("2d",{willReadFrequently:true});p.drawImage(canvas,0,0,64,64);
  const data=p.getImageData(0,0,64,64).data,colors=new Set();
  for(let i=0;i<data.length;i+=4)if(data[i+3]>64)colors.add((data[i]>>3)*1024+(data[i+1]>>3)*32+(data[i+2]>>3));
  if(colors.size<8)throw Error("変換結果の描画確認不足");
  const blob=await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error("PNG変換時間超過")),10000);canvas.toBlob(b=>{clearTimeout(t);b?resolve(b):reject(Error("PNG変換失敗"))},"image/png")});
  if(signal.aborted)throw Error("中断");
  url=URL.createObjectURL(blob);const check=await loadImage(url);if(check.naturalWidth!==d.width||check.naturalHeight!==d.height||signal.aborted)throw Error("画像検証失敗");
  const result={url,dimensions:d};url=null;return result
 }finally{URL.revokeObjectURL(source);if(url)URL.revokeObjectURL(url);if(canvas)canvas.width=canvas.height=1;if(probe)probe.width=probe.height=1}
}
async function attach(group,result,signal,motion=motionOnly){
 if(signal.aborted||!group.parentNode)throw Error("中断");
 const d=result.dimensions,n=document.createElementNS(NS,"image");
 for(const [k,v] of Object.entries({x:d.x,y:d.y,width:d.w,height:d.h,preserveAspectRatio:"none","data-connection-raster":"true","pointer-events":"none",opacity:0}))n.setAttribute(k,String(v));
 // An HTML Image decoding successfully is not sufficient: wait until the
 // actual SVG replacement is ready, leaving the original visible meanwhile.
 const ready=new Promise((resolve,reject)=>{
  let done=false;const timeout=setTimeout(()=>finish(Error("表示準備時間超過")),4000);
  const abort=()=>finish(Error("中断"));
  function finish(error){if(done)return;done=true;clearTimeout(timeout);signal.removeEventListener("abort",abort);n.onload=n.onerror=null;error?reject(error):resolve()}
  signal.addEventListener("abort",abort,{once:true});n.onload=()=>finish();n.onerror=()=>finish(Error("表示読込失敗"));
 });
 try{group.parentNode.insertBefore(n,group);n.setAttribute("href",result.url);await ready;if(signal.aborted||!group.isConnected)throw Error("中断")}
 catch(e){n.remove();throw e}
 const prior=group.getAttribute("display");
 if(motion){n.setAttribute("data-motion-route","true");group.setAttribute("data-motion-source","true")}
 else group.setAttribute("display","none");
 n.removeAttribute("opacity");
 return ()=>{n.remove();if(motion)group.removeAttribute("data-motion-source");else if(prior===null)group.removeAttribute("display");else group.setAttribute("display",prior)}
}
function create({convert=bake,mount=attach,revoke=url=>URL.revokeObjectURL(url),notify=()=>{},motion=motionOnly,allowPinnedSources=false}={}){
 let owner=null,controller=null,cleanup=null,url=null;
 function clear(){
  owner=null;controller?.abort();controller=null;cleanup?.();cleanup=null;if(url){revoke(url);url=null}
 }
 async function prepare(group,svg,scale){
  if(!group||owner===group)return false;clear();owner=group;const c=new AbortController();controller=c;notify("準備中");
  let item=null;
  try{
   item=await convert(group,svg,scale,c.signal,motion,allowPinnedSources);
   if(owner!==group||c.signal.aborted||!group.isConnected){revoke(item.url);return false}
   const dispose=await mount(group,item,c.signal,motion);
   if(owner!==group||c.signal.aborted||!group.isConnected){dispose?.();revoke(item.url);return false}
   cleanup=dispose;url=item.url;item=null;notify(motion?"移動用画像の準備完了":"キャッシュ表示中");return true
  }catch(e){if(item?.url)revoke(item.url);if(owner===group&&!c.signal.aborted)notify("従来表示（"+e.message+"）");return false}
 }
 return {prepare,clear};
}
return {create,rasterSize,motionSize,attach};
});
