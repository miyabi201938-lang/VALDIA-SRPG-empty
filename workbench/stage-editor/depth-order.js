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
function objectEntry({id,placement,tile,box,foot,node}){
 if(!placement||placement.layer==="decoration"||tile?.kind!=="object")throw Error("オブジェクト層のみ");
 return {id,kind:"object",foot:point(foot??cellFoot(placement.c,placement.r)),bounds:transformedBounds(box,Number(placement.rotation)||0),node,occludes:tile.type!=="bridge"&&!tile.lightSource}
}
function unitEntry({id,cell,foot,box,node}){
 const [c,r]=typeof cell==="string"&&/^\d+,\d+$/.test(cell)?cell.split(",").map(Number):[];
 return {id,kind:"unit",foot:point(foot??cellFoot(c,r)),bounds:bounds(box),node}
}
function overlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}
function compare(a,b){return a.foot.y-b.foot.y||(a.kind===b.kind?0:a.kind==="object"?-1:1)||a.foot.x-b.foot.x||(a.id<b.id?-1:a.id>b.id?1:0)}
function plan(entries,selectedId=null,{fade=.42}={}){
 if(!Array.isArray(entries)||!finite(fade)||fade<=0||fade>=1)throw Error("不正な描画設定");
 const ids=new Set();
 for(const e of entries){
  if(!e||typeof e.id!=="string"||!e.id||ids.has(e.id)||!["object","unit"].includes(e.kind))throw Error("不正な描画ID");ids.add(e.id);point(e.foot);bounds(e.bounds)
 }
 const ordered=entries.slice().sort(compare),selected=ordered.find(e=>e.kind==="unit"&&e.id===selectedId),index=ordered.indexOf(selected);
 const faded=new Set(selected?ordered.slice(index+1).filter(e=>e.kind==="object"&&e.occludes!==false&&overlap(e.bounds,selected.bounds)).map(e=>e.id):[]);
 // Bounds are intentionally conservative, not a per-pixel alpha test.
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
return {cellFoot,transformedBounds,objectEntry,unitEntry,overlap,plan,apply,interpolateFoot};
});
