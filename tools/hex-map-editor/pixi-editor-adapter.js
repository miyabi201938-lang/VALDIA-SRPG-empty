/* Editor-only layout adapter; all texture and GPU rendering is shared with the stage. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaEditorPixiLayout=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function makeScene(raw,ground,middle=null){
 if(!raw||!ground||!raw.rows?.length||raw.rows.length>4096)return null;
 const {width,height,minX,minY,cellH,points,rows,night}=raw;
 if(![width,height,minX,minY,cellH].every(Number.isFinite)||width<=0||height<=0||cellH<=0)return null;
 // The same nominal cell resolution as stage rendering, independent of CSS
 // zoom. Cap the whole-map framebuffer; zoom only scales its displayed size.
 const scale=Math.min(72/cellH,Math.sqrt(3_000_000/(width*height)),3000/Math.max(width,height));
 const w=Math.max(1,Math.ceil(width*scale)),h=Math.max(1,Math.ceil(height*scale)),sx=w/width,sy=h/height;
 const scene={w,h,ground,groundNodes:rows.map(r=>r.node),groundLayout:{
  points:points.map(([x,y])=>[x*sx,y*sy]),
  rows:rows.map(r=>({position:[(r.x-minX)*sx,(r.y-minY)*sy],color:r.color,image:r.src||null,night:!!night}))
 }};
 if(middle){scene.middleEditing=!!middle.editing;
  if(middle.layer&&middle.sprites?.length&&middle.cells?.length){
   scene.middle=middle.layer;scene.middleNodes=middle.sprites.map(r=>r.node);scene.middleLayout={
    night:!!night,clip:middle.cells.map(([x,y])=>points.map(([u,v])=>[(x+u-minX)*sx,(y+v-minY)*sy])),
    sprites:middle.sprites.map(r=>({src:r.src,x:(r.x-minX)*sx,y:(r.y-minY)*sy,w:r.w*sx,h:r.h*sy,rotation:r.rotation,flipX:r.flipX,flipY:r.flipY}))
   };
  }
 }
 return scene;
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
function sameMiddle(a,b){
 const x=a?.middleLayout,y=b?.middleLayout;if(!x||!y)return !x&&!y;
 const samePoint=(p,q)=>p[0]===q[0]&&p[1]===q[1];
 return x.night===y.night&&x.clip.length===y.clip.length&&x.clip.every((poly,i)=>poly.every((pt,j)=>samePoint(pt,y.clip[i][j])))&&x.sprites.length===y.sprites.length&&x.sprites.every((r,i)=>["src","x","y","w","h","rotation","flipX","flipY"].every(k=>r[k]===y.sprites[i][k]));
}
function setMiddleVisible(scene,visible){for(const n of scene?.middleNodes||[])if(visible)n.removeAttribute("data-pixi-middle-hidden");else n.setAttribute("data-pixi-middle-hidden","true")}
return {makeScene,sameScene,sameMiddle,setGroundVisible,setMiddleVisible};
});
