/* Battle-editor-only decoded sprite swap. Keeps the current sprite visible while the next loads. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaSpriteSwap=api})(globalThis,function(){
"use strict";
function localPose(poses,pose,allowFallback=true){
 if(poses[pose]?.length)return pose;
 const other=pose==="idle"?"ready":pose==="ready"?"idle":(pose==="followup"||pose==="critical")&&allowFallback?"attack":"";
 return other&&poses[other]?.length?other:"";
}
function standbyPose(poses){return poses.idle?.length?"idle":poses.ready?.length?"ready":""}
function create(makeImage=()=>new Image()){
 const slots=new WeakMap(),limit=32;
 function state(img){const parent=img.parentNode;let s=slots.get(parent);if(!s){s={img,cache:new Map(),requested:"",shown:"",fallback:null};slots.set(parent,s)}return s}
 function hide(s){s.img.hidden=true;s.img.style.display="none";s.shown="";if(s.fallback)s.fallback.hidden=false}
 function commit(s,entry){
  if(s.requested!==entry.src)return;
  if(entry.status==="error"){if(!s.shown)hide(s);return}
  if(entry.status!=="ready")return;
  const next=entry.image,previous=s.img;
  if(next!==previous){next.style.cssText=previous.style.cssText;next.alt=previous.alt;previous.replaceWith(next);s.img=next}
  next.hidden=false;next.style.display="block";s.shown=entry.src;if(s.fallback)s.fallback.hidden=true;
 }
 function entry(s,src){
  let e=s.cache.get(src);if(e){s.cache.delete(src);s.cache.set(src,e);return e}
  const image=makeImage();e={src,image,status:"loading"};s.cache.set(src,e);
  image.onload=()=>{e.status="ready";commit(s,e)};
  image.onerror=()=>{e.status="error";commit(s,e)};
  image.src=src;
  while(s.cache.size>limit){const old=[...s.cache.keys()].find(k=>k!==s.requested&&k!==s.shown);if(old===undefined)break;s.cache.delete(old)}
  return e;
 }
 function set(img,src,fallback){
  const s=state(img);s.fallback=fallback;const changed=s.requested!==(src||"");s.requested=src||"";if(changed&&s.cache.get(src)?.status==="error")s.cache.delete(src);
  if(!src){hide(s);return}
  if(s.shown===src)return;
  commit(s,entry(s,src))
 }
 function warm(img,frames){const s=state(img);for(const src of frames||[])if(src)entry(s,src)}
 return {set,warm};
}
return {create,localPose,standbyPose};
});


