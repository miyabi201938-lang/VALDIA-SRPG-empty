// Render-only native-resolution night sprites; no original asset is modified.
// Sequential, bounded preparation. A failed conversion leaves the exact SVG filter.
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaNightTextureCache=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const MAX_IMAGE_PIXELS=2_000_000,MAX_CACHE_PIXELS=8_000_000,MAX_SIDE=2048;
function tonePixels(rgba){
 for(let i=0;i<rgba.length;i+=4){rgba[i]*=.42;rgba[i+1]*=.47;rgba[i+2]=rgba[i+2]*.70+.035*255}
 return rgba
}
async function bake(src,remaining){
 const resolved=new URL(src,document.baseURI);if(resolved.origin!==location.origin||!/^https?:$/.test(resolved.protocol))throw Error("同一オリジン素材のみ");
 const im=new Image();await new Promise((resolve,reject)=>{const t=setTimeout(()=>finish(Error("画像取得時間超過")),5000);function finish(error){clearTimeout(t);im.onload=im.onerror=null;error?reject(error):resolve()}im.onload=()=>finish();im.onerror=()=>finish(Error("画像取得不可"));im.src=resolved.href});
 const w=im.naturalWidth,h=im.naturalHeight,pixels=w*h;
 if(!w||!h||w>MAX_SIDE||h>MAX_SIDE||pixels>Math.min(remaining,MAX_IMAGE_PIXELS))throw Error("夜間素材キャッシュ上限");
 const c=document.createElement("canvas");c.width=w;c.height=h;
 try{
  const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Canvas使用不可");
  ctx.drawImage(im,0,0);const image=ctx.getImageData(0,0,w,h);tonePixels(image.data);ctx.putImageData(image,0,0);
  const blob=await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error("画像変換時間超過")),5000);c.toBlob(b=>{clearTimeout(t);b?resolve(b):reject(Error("PNG変換不可"))},"image/png")});
  const url=URL.createObjectURL(blob);
  // Confirm browser can decode the cached image before any original is replaced.
  try{const check=new Image();await new Promise((resolve,reject)=>{const t=setTimeout(()=>finish(Error("変換画像確認時間超過")),5000);function finish(error){clearTimeout(t);check.onload=check.onerror=null;error?reject(error):resolve()}check.onload=()=>finish();check.onerror=()=>finish(Error("変換画像読込不可"));check.src=url});if(check.naturalWidth!==w||check.naturalHeight!==h)throw Error("変換画像寸法不一致")}catch(e){URL.revokeObjectURL(url);throw e}
  return {url,pixels}
 }finally{c.width=c.height=1}
}
function create({convert=bake,revoke=url=>URL.revokeObjectURL(url)}={}){
 let generation=0,owner=null,used=0,queue=Promise.resolve(),entries=new Map(),pending=new Map(),failed=new Set();
 function reset(next){if(owner===next)return;generation++;owner=next;for(const e of entries.values())revoke(e.url);entries=new Map();pending=new Map();failed=new Set();used=0;queue=Promise.resolve()}
 function prepare(sources){
  const gen=generation;
  for(const src of new Set(sources)){
   if(entries.has(src)||pending.has(src)||failed.has(src))continue;
   const task=queue.then(async()=>{if(gen!==generation)return;try{
    const item=await convert(src,MAX_CACHE_PIXELS-used);
    if(gen!==generation){revoke(item.url);return}
    if(!item.url||!Number.isInteger(item.pixels)||item.pixels<1||item.pixels>Math.min(MAX_CACHE_PIXELS-used,MAX_IMAGE_PIXELS)){if(item.url)revoke(item.url);throw Error("キャッシュ上限")}
    entries.set(src,item);used+=item.pixels
   }catch(_){if(gen===generation)failed.add(src)}finally{if(gen===generation)pending.delete(src)}});pending.set(src,task);queue=task
  }
  return queue
 }
 return {reset,prepare,get:src=>entries.get(src)?.url,stats:()=>({assets:entries.size,pixels:used,failed:failed.size})}
}
return {create,tonePixels}
});
