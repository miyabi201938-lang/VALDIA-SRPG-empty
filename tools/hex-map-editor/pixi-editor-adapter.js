/* Editor-only layout adapter; all texture and GPU rendering is shared with the stage. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaEditorPixiLayout=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function makeScene(raw,ground){
 if(!raw||!ground||!raw.rows?.length||raw.rows.length>4096)return null;
 const {width,height,minX,minY,cellH,points,rows,night}=raw;
 if(![width,height,minX,minY,cellH].every(Number.isFinite)||width<=0||height<=0||cellH<=0)return null;
 // The same nominal cell resolution as stage rendering, independent of CSS
 // zoom. Cap the whole-map framebuffer; zoom only scales its displayed size.
 const scale=Math.min(72/cellH,Math.sqrt(3_000_000/(width*height)),3000/Math.max(width,height));
 const w=Math.max(1,Math.ceil(width*scale)),h=Math.max(1,Math.ceil(height*scale)),sx=w/width,sy=h/height;
 return {w,h,ground,groundNodes:rows.map(r=>r.node),groundLayout:{
  points:points.map(([x,y])=>[x*sx,y*sy]),
  rows:rows.map(r=>({position:[(r.x-minX)*sx,(r.y-minY)*sy],color:r.color,image:r.src||null,night:!!night}))
 }};
}
function sameScene(a,b){
 if(!a||!b||a.w!==b.w||a.h!==b.h)return false;
 const x=a.groundLayout,y=b.groundLayout;
 const samePoint=(p,q)=>p[0]===q[0]&&p[1]===q[1];
 return x.points.length===y.points.length&&x.points.every((p,i)=>samePoint(p,y.points[i]))&&x.rows.length===y.rows.length&&x.rows.every((r,i)=>{const s=y.rows[i];return r.color===s.color&&r.image===s.image&&r.night===s.night&&samePoint(r.position,s.position)});
}
function setGroundVisible(scene,visible){
 for(const n of scene?.groundNodes||[])if(visible)n.removeAttribute("data-pixi-ground-hidden");else n.setAttribute("data-pixi-ground-hidden","true");
}
return {makeScene,sameScene,setGroundVisible};
});
