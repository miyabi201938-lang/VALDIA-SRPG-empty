/* Shared, render-only viewport culling for editor and stage.
 * No geometry, depth order, input or map data changes. Overscan is supplied by
 * callers; unknown bounds stay visible. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaViewportCull=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const keys=["x","y","w","h"],valid=b=>!!b&&keys.every(k=>Number.isFinite(b[k]))&&b.w>0&&b.h>0;
function intersects(a,b){return a.x<=b.x+b.w&&a.x+a.w>=b.x&&a.y<=b.y+b.h&&a.y+a.h>=b.y}
function rotatedBox(x,y,w,h,rotation=0){const a=rotation*Math.PI/180,ww=Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*h,hh=Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*h;return {x:x+(w-ww)/2,y:y+(h-hh)/2,w:ww,h:hh}}
function create({bucketSize=256,setHidden=(e,on)=>on?e.node.setAttribute("display","none"):e.node.removeAttribute("display"),onShow=()=>{}}={}){
 const entries=[],buckets=new Map(),wide=new Set();let last=null,visible=null,counts=null;
 const size=Math.max(1,Number(bucketSize)||256);
 function cells(b,fn){const l=Math.floor(b.x/size),r=Math.floor((b.x+b.w)/size),t=Math.floor(b.y/size),z=Math.floor((b.y+b.h)/size);if((r-l+1)*(z-t+1)>4096)return false;for(let y=t;y<=z;y++)for(let x=l;x<=r;x++)fn(x+","+y);return true}
 function add(node,b,kind){if(!node||!valid(b))return null;const e={node,b:{...b},kind,hidden:false};entries.push(e);if(!cells(b,k=>{let v=buckets.get(k);if(!v)buckets.set(k,v=[]);v.push(e)}))wide.add(e);last=null;return e}
 function update(view){
  if(!valid(view)){showAll();return null}
  if(last&&keys.every(k=>last[k]===view[k]))return null;
  const candidates=new Set(wide);if(!cells(view,k=>{for(const e of buckets.get(k)||[])candidates.add(e)}))for(const e of entries)candidates.add(e);
  const next=new Set(),stats={ground:0,object:0,connection:0};let checked=0,changed=0;
  for(const e of candidates){checked++;if(intersects(e.b,view)){next.add(e);if(e.kind in stats)stats[e.kind]++}}
  // Initial or newly extended index: all nodes were originally visible.
  // Subsequent camera moves compare visible sets; don't walk offscreen entries.
  const previous=last&&visible?visible:new Set(entries.filter(e=>!e.hidden));
  for(const e of previous)if(!next.has(e)){e.hidden=true;setHidden(e,true);changed++}
  for(const e of next)if(e.hidden){e.hidden=false;setHidden(e,false);onShow(e);changed++}
  visible=next;last={...view};counts={changed,visible:next.size,total:entries.length,visibleGround:stats.ground,visibleObjects:stats.object,visibleConnections:stats.connection,checked};return counts
 }
 function showAll(){for(const e of entries)if(e.hidden){e.hidden=false;setHidden(e,false);onShow(e)}last=null;visible=null;counts=null}
 return {add,update,entries,showAll,stats:()=>counts};
}
return {create,rotatedBox,intersects};
});
