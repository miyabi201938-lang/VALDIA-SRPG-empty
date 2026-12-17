// Actual registered map, reference geometry and connection engine, with a
// DOM-shaped double. Counts render-eligible nodes, not GPU frame latency.
"use strict";
const assert=require("node:assert/strict");
global.ValdiaReadonlyEditorAdapter=require("../hex-engine/adapters/readonly-editor-adapter.js");
require("../hex-engine/adapters/connection-editor-adapter.js");
require("../hex-engine/browser/connection-editor-runtime.js");
const V=require("./integration-map-view.js"),G=ValdiaReadonlyEditorAdapter.GEOMETRY;
const map=require("../../stages/stage-01-night-forest-ambush/stage.json").map;
const index=require("../../maps/terrain/masters/library-index.json");
const tiles=V.masterTiles(index,"https://example.test/maps/terrain/masters/"),{width:w,height:h}=V.size(map.cols,map.rows);
const nodes=n=>[n,...n.children.flatMap(nodes)];
class N{constructor(tag){this.tag=this.localName=tag;this.attrs={};this.children=[];this.writes=0}
 setAttribute(k,v){this.attrs[k]=String(v);this.writes++}
 setAttributeNS(ns,k,v){this.setAttribute(k,v)}
 getAttribute(k){return this.attrs[k]??null}hasAttribute(k){return k in this.attrs}
 removeAttribute(k){delete this.attrs[k];this.writes++}
 append(...n){this.children.push(...n)}replaceChildren(...n){this.children=n}
 querySelectorAll(sel){return nodes(this).filter(n=>sel.startsWith("[")?n.attrs[sel.slice(1,-1)]!==undefined:n.tag===sel)}
}
global.document={baseURI:"https://example.test/test/",createElementNS:(ns,tag)=>new N(tag)};
const poly=d=>d.slice(1,-2).split(" L").map(s=>s.split(",").map(Number));
const area=p=>Math.abs(p.reduce((s,[x,y],i)=>{const [a,b]=p[(i+1)%p.length];return s+x*b-y*a},0)/2);
for(const [cols,rows] of [[1,1],[2,2],[3,4],[22,16]]){
 const outline=poly(V.boardOutline(cols,rows));
 const expected=area(G.vertices)*cols*rows;assert.ok(Math.abs(area(outline)-expected)/expected<1e-5);
 assert.ok(outline.length<=6*cols*rows)
}
const svg=new N("svg"),before=JSON.stringify(map);
const v=V.renderTerrain(svg,map,tiles,ValdiaHexConnectionRuntime,w,h,{optimized:true,viewportOptimized:true});
assert.equal(v.connections,17);assert.equal(v.frames.length,138);assert.equal(nodes(svg).filter(n=>n.attrs["data-board-outline"]==="true").length,1);
assert.equal(poly(V.boardOutline(22,16)).length,150);
const calc=(x,y,z)=>V.viewportBounds({left:-x*z,top:-y*z,width:w*z,height:h*z},{left:0,top:0,width:390,height:560},w,h);
const a=calc(510,150,1),s=v.cullViewport(a);
assert.ok(s.visibleGround<160&&s.visibleGround>0);
assert.ok(s.visibleObjects<100&&s.visibleObjects>0);
const hidden=v.frames.filter(f=>f.cull?.hidden),shown=v.frames.filter(f=>!f.cull?.hidden);assert.ok(hidden.length>shown.length);
assert.equal(v.cullViewport(a),null);
const b=v.cullViewport(calc(0,0,2));assert.ok(b.visibleGround<s.visibleGround);
const c=v.cullViewport(calc(0,0,.25));assert.equal(c.visibleGround,352);
assert.equal(v.frames.filter(f=>f.cull?.hidden).length,0);
assert.equal(JSON.stringify(map),before);
assert.equal(V.viewportBounds({left:0,top:0,width:0,height:0},{left:0,top:0,width:390,height:560},w,h),null);
const box=V.rotatedBox(0,0,20,10,90);assert.ok(Math.abs(box.w-10)<1e-9&&Math.abs(box.h-20)<1e-9);
let t=0,loads=0,paused=false;const anim=V.createAnimator({now:()=>t,suspended:()=>paused,setTimer:()=>1,clearTimer:()=>{},loadImage:()=>{loads++;return {complete:true,naturalWidth:10}}});
const frame={node:new N("image"),first:"a",second:"b",ms:200,phase:0,current:"a",cull:{hidden:true}};
anim.replace([frame]);t=210;anim.tick();assert.equal(frame.current,"a");frame.cull.hidden=false;paused=true;anim.tick();assert.equal(frame.current,"a");paused=false;anim.tick();assert.equal(frame.current,"b");frame.cull.hidden=true;anim.toggle(false);assert.equal(frame.current,"a");assert.equal(loads,1);
const connectionRoot=nodes(svg).find(n=>n.attrs.class==="connection-engine-layer");
connectionRoot.isConnected=true;connectionRoot.getClientRects=()=>[{}];
const child=connectionRoot.children.find(n=>n.tag==="g"&&!n.hasAttribute("transform"));assert.ok(child);
child.getBBox=()=>({x:0,y:0,width:100,height:100});child.contains=n=>nodes(child).includes(n);
v.cullViewport(calc(900,450,2));assert.equal(child.attrs.display,"none");
v.cullViewport(calc(0,0,1));assert.equal(child.attrs.display,undefined);
const legacy=V.renderTerrain(new N("svg"),map,tiles,ValdiaHexConnectionRuntime,w,h,{optimized:true});assert.equal(legacy.cullViewport(a),null);
console.log("Actual chapter with 390x560 logical viewport + 90px overscan:",JSON.stringify({map:[w,h],normal:s,zoom2:b,overview:c,animatedVisible:shown.length,animatedHidden:hidden.length,clipVertices:poly(V.boardOutline(22,16)).length}));
console.log("PASS boundary area, viewport and rotated bounds, zoom and pan restoration, offscreen animation pause/phase resume, legacy fallback, unchanged chapter");
