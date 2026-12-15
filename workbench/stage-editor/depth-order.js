// 作業中／未採用／公開機能から未接続。
// Read-only presentation extension. All positions are in existing editor logical units.
(function(root,factory){
 const common=typeof module==="object"&&module.exports;
 const api=factory(common?require("../hex-engine/adapters/readonly-editor-adapter.js"):root.ValdiaReadonlyEditorAdapter);
 if(common)module.exports=api;else root.ValdiaDepthOrder=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(A){
"use strict";
const G=A.GEOMETRY,finite=Number.isFinite;
function point(p){if(!p||!finite(p.x)||!finite(p.y))throw Error("不正な足元座標");return {x:p.x,y:p.y}}
function cellFoot(c,r){
 if(!Number.isInteger(c)||!Number.isInteger(r)||c<0||r<0)throw Error("不正なセル");
 return {x:c*G.pitchX+(r%2)*G.oddRowOffsetX+G.width/2,y:r*G.pitchY+G.height/2}
}
function bounds(b){if(!b||![b.x,b.y,b.w,b.h].every(finite)||b.w<=0||b.h<=0)throw Error("不正な描画範囲");return {x:b.x,y:b.y,w:b.w,h:b.h}}
function transformedBounds(box,rotation=0){
 const b=bounds(box),a=rotation*Math.PI/180;if(!finite(a))throw Error("不正な回転角");
 const cx=b.x+b.w/2,cy=b.y+b.h/2,w=Math.abs(Math.cos(a))*b.w+Math.abs(Math.sin(a))*b.h,h=Math.abs(Math.sin(a))*b.w+Math.abs(Math.cos(a))*b.h;
 return {x:cx-w/2,y:cy-h/2,w,h}
}
// Optional per-image opaque runs, generated once from native RGBA pixels.
// A mask is presentation-only; it never changes the logical cell or terrain.
function alphaMask(width,height,rgba,threshold=1){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||!rgba||rgba.length!==width*height*4||!Number.isInteger(threshold)||threshold<1||threshold>255)throw Error("不正なアルファマスク");
 const rows=[];
 for(let y=0;y<height;y++){
  const runs=[];let start=-1;
  for(let x=0;x<=width;x++){
   const solid=x<width&&rgba[(y*width+x)*4+3]>=threshold;
   if(solid&&start<0)start=x;
   if(!solid&&start>=0){runs.push([start,x]);start=-1}
  }
  rows.push(runs)
 }
 return {width,height,rows}
}
function imageTransform(box,placement={}){
 const b=bounds(box),a=(Number(placement.rotation)||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),fx=placement.flipX?-1:1,fy=placement.flipY?-1:1,cx=b.x+b.w/2,cy=b.y+b.h/2;
 if(![c,s].every(finite))throw Error("不正な回転角");
 return {b,toWorld(u,v){const x=(u-.5)*b.w*fx,y=(v-.5)*b.h*fy;return {x:cx+c*x-s*y,y:cy+s*x+c*y}},toImage(x,y){const dx=x-cx,dy=y-cy;return {x:.5+(c*dx+s*dy)*fx/b.w,y:.5+(-s*dx+c*dy)*fy/b.h}},axes:[{x:c,y:s},{x:-s,y:c}]}
}
function imageFoot(box,placement,anchor){
 const a=point(anchor);
 if(a.x<0||a.x>1||a.y<0||a.y>1)throw Error("不正な画像接地点");
 return imageTransform(box,placement).toWorld(a.x,a.y)
}
function opaqueOverlap(mask,box,placement,target){
 const tr=imageTransform(box,placement),b=bounds(target),corners=[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]],uv=corners.map(([x,y])=>tr.toImage(x,y));
 const x0=Math.max(0,Math.floor(Math.min(...uv.map(p=>p.x))*mask.width)),x1=Math.min(mask.width,Math.ceil(Math.max(...uv.map(p=>p.x))*mask.width));
 const y0=Math.max(0,Math.floor(Math.min(...uv.map(p=>p.y))*mask.height)),y1=Math.min(mask.height,Math.ceil(Math.max(...uv.map(p=>p.y))*mask.height));
 if(x0>=x1||y0>=y1)return false;
 const center={x:b.x+b.w/2,y:b.y+b.h/2},axes=[{x:1,y:0},{x:0,y:1},...tr.axes];
 // SAT between the target rectangle and each transformed opaque horizontal run.
 for(let y=y0;y<y1;y++)for(const [start,end] of mask.rows[y]){
  const l=Math.max(start,x0),r=Math.min(end,x1);if(l>=r)continue;
  const p=tr.toWorld((l+r)/2/mask.width,(y+.5)/mask.height),hw=tr.b.w*(r-l)/mask.width/2,hh=tr.b.h/mask.height/2;
  if(axes.every(a=>{
   const dot=(u,v)=>u.x*v.x+u.y*v.y;
   const d=Math.abs(dot({x:p.x-center.x,y:p.y-center.y},a));
   return d < Math.abs(a.x)*b.w/2+Math.abs(a.y)*b.h/2+Math.abs(dot(tr.axes[0],a))*hw+Math.abs(dot(tr.axes[1],a))*hh-1e-9
  }))return true
 }
 return false
}
// Union of frames intentionally keeps selection visibility stable during animation.
function unionMasks(masks){
 if(!Array.isArray(masks)||!masks.length||masks.some(m=>!m||m.width!==masks[0].width||m.height!==masks[0].height))return null;
 if(masks.length===1)return masks[0];
 const {width,height}=masks[0],rows=[];
 for(let y=0;y<height;y++){
  const all=masks.flatMap(m=>m.rows[y]).sort((a,b)=>a[0]-b[0]),out=[];
  for(const [l,r] of all){const last=out[out.length-1];if(last&&l<=last[1])last[1]=Math.max(last[1],r);else out.push([l,r])}
  rows.push(out)
 }
 return {width,height,rows}
}
function componentBox(parent,placement,part){
 const b=bounds(parent),local=bounds({x:b.x+part.x*b.w,y:b.y+part.y*b.h,w:part.w*b.w,h:part.h*b.h});
 const center=imageTransform(b,placement).toWorld(part.x+part.w/2,part.y+part.h/2);
 const parity=!!placement.flipX===!!placement.flipY?1:-1;
 return {box:{x:center.x-local.w/2,y:center.y-local.h/2,w:local.w,h:local.h},placement:{rotation:(Number(placement.rotation)||0)+parity*(Number(part.rotation)||0),flipX:!!placement.flipX!==!!part.flipX,flipY:!!placement.flipY!==!!part.flipY}}
}
function coverageBounds(parts){
 const boxes=parts.map(p=>transformedBounds(p.box,Number(p.placement?.rotation)||0));
 const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));
 return {x,y,w:Math.max(...boxes.map(b=>b.x+b.w))-x,h:Math.max(...boxes.map(b=>b.y+b.h))-y}
}
// Visual depth adjustment is expressed in logical row pitches, not pixels.
function depthBias(placement){return Math.max(-2,Math.min(2,Number.isFinite(Number(placement?.depthBias))?Math.round(Number(placement.depthBias)):0))}
function objectFoot(placement,box,anchor,foot){
 const base=point(foot??(anchor?imageFoot(box,placement,anchor):cellFoot(placement.c,placement.r)));
 return {x:base.x,y:base.y+depthBias(placement)*G.pitchY};
}
function objectEntry({id,placement,tile,box,foot,node,mask,anchor,coverage}){
 if(!placement||placement.layer==="decoration"||tile?.kind!=="object")throw Error("オブジェクト層のみ");
 return {id,kind:"object",foot:objectFoot(placement,box,anchor,foot),order:/^object:\d+$/.test(id)?Number(id.slice(7)):undefined,bounds:coverage?.length?coverageBounds(coverage):transformedBounds(box,Number(placement.rotation)||0),node,...(coverage?.length?{coverage}:{}),...(mask?{mask,sourceBox:bounds(box),placement:{rotation:placement.rotation,flipX:placement.flipX,flipY:placement.flipY}}:{}),occludes:tile.type!=="bridge"&&!tile.lightSource}
}
function unitEntry({id,cell,foot,box,node}){
 const [c,r]=typeof cell==="string"&&/^\d+,\d+$/.test(cell)?cell.split(",").map(Number):[];
 return {id,kind:"unit",foot:point(foot??cellFoot(c,r)),bounds:bounds(box),node}
}
function overlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}
function occludesTarget(object,target){return object.kind==="object"&&object.occludes!==false&&overlap(object.bounds,target.bounds)&&(object.coverage?object.coverage.some(p=>overlap(transformedBounds(p.box,Number(p.placement?.rotation)||0),target.bounds)&&(!p.mask||opaqueOverlap(p.mask,p.box,p.placement,target.bounds))):!object.mask||opaqueOverlap(object.mask,object.sourceBox,object.placement,target.bounds))}
function compare(a,b){return a.foot.y-b.foot.y||(a.kind===b.kind?0:a.kind==="object"?-1:1)||(a.kind==="object"&&b.kind==="object"&&finite(a.order)&&finite(b.order)?a.order-b.order:0)||a.foot.x-b.foot.x||(a.id<b.id?-1:a.id>b.id?1:0)}
function plan(entries,selectedId=null,{fade=.42}={}){
 if(!Array.isArray(entries)||!finite(fade)||fade<=0||fade>=1)throw Error("不正な描画設定");
 const ids=new Set();
 for(const e of entries){
  if(!e||typeof e.id!=="string"||!e.id||ids.has(e.id)||!["object","unit"].includes(e.kind))throw Error("不正な描画ID");ids.add(e.id);point(e.foot);bounds(e.bounds)
 }
 const ordered=entries.slice().sort(compare),selected=ordered.find(e=>e.kind==="unit"&&e.id===selectedId),index=ordered.indexOf(selected);
 const faded=new Set(selected?ordered.slice(index+1).filter(e=>occludesTarget(e,selected)).map(e=>e.id):[]);
 // Missing masks retain conservative bounds fallback.
 return ordered.map(e=>({entry:e,opacity:faded.has(e.id)?fade:1,occluding:faded.has(e.id)}))
}
function apply(parent,rows){
 // A dedicated depth group only: never remove ground, range or UI nodes.
 const nodes=rows.map(r=>r.entry.node);if(nodes.some(n=>!n||typeof n.setAttribute!=="function")||new Set(nodes).size!==nodes.length)throw Error("描画ノード不正");
 const keep=new Set(nodes);for(const n of Array.from(parent.children))if(!keep.has(n))parent.removeChild(n);
 rows.forEach(({entry,opacity},i)=>{const n=entry.node;if(parent.children[i]!==n)parent.insertBefore(n,parent.children[i]??null);const value=String(opacity);if(n.getAttribute("opacity")!==value)n.setAttribute("opacity",value)});
 return rows.map(r=>r.entry.id)
}
function interpolateFoot(from,to,t){const a=point(from),b=point(to);if(!finite(t)||t<0||t>1)throw Error("不正な移動進捗");return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}}
return {cellFoot,objectFoot,depthBias,compare,transformedBounds,alphaMask,unionMasks,componentBox,imageFoot,opaqueOverlap,objectEntry,unitEntry,overlap,occludesTarget,plan,apply,interpolateFoot};
});
