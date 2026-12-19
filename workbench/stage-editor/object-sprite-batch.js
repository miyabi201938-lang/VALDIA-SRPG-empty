/* Workbench candidate, not connected to public drawing yet.
 * Ordered Canvas sprite runs: special effects, units and selected silhouettes
 * are barriers, not flattened behind/above other sprites. Shared frames are
 * keyed by original URL; phase and depth are supplied by the existing engine. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaObjectSpriteBatch=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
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
return {supported,plan,frame,framesFor,draw};
});
