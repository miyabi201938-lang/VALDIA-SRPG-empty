// 作業中／未採用／公開機能から未接続。
"use strict";
const assert=require("node:assert/strict"),V=require("./integration-map-view.js"),D=require("./depth-order.js");
class N{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.parent=null}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}
 append(n){this.insertBefore(n,null)} insertBefore(n,ref){if(n.parent)n.parent.removeChild(n);this.children.splice(ref===null?this.children.length:this.children.indexOf(ref),0,n);n.parent=this}
 removeChild(n){const i=this.children.indexOf(n);if(i<0)throw Error("not child");this.children.splice(i,1);n.parent=null}
 replaceChildren(...nodes){for(const n of this.children.slice())this.removeChild(n);for(const n of nodes)this.append(n)}
 querySelectorAll(sel){const key=sel.slice(1,-1),out=[];for(const n of this.children){if(n.getAttribute(key)!==null)out.push(n);out.push(...n.querySelectorAll(sel))}return out}
}
globalThis.document={createElementNS:(_,tag)=>new N(tag)};
const tiles=new Map([
 ["grass",{kind:"ground",image:"grass.png"}],
 ["tree",{kind:"object",type:"tree",image:"tree.png",width:900,height:1200,animation:{frame2Src:"tree2.png",frameMs:500}}],
 ["bridge",{kind:"object",type:"bridge",image:"bridge.png",width:300,height:300,destruction:{kind:"bridge",repairable:true,image:"broken.png"}}],
 ["torch",{kind:"object",type:"torch",image:"torch.png",width:200,height:400,lightSource:true}],
 ["road",{kind:"decal",type:"road",image:"road.png",width:400,height:400}],
 ["fly",{kind:"object",type:"light",image:"fly.png",width:200,height:200,lightSource:true,lightEffect:"firefly"}]
]);
const map={cols:6,rows:5,cells:{"0,0":"grass"},objects:[{id:"tree",c:2,r:2,offsetY:-296},{id:"bridge",c:3,r:2,bridgeState:"destroyed"},{id:"torch",c:4,r:2},{id:"road",c:1,r:1,layer:"decoration"},{id:"fly",c:5,r:2}],view:{night:true}};
const original=JSON.stringify(map),svg=new N("svg"),report=V.renderTerrain(svg,map,tiles,null,600,340,{depth:D});
const g=svg.querySelectorAll("[data-depth-group]")[0];let n=0;function check(v){assert.ok(v);n++}
check(!!g&&g.children.length===4);
check(svg.querySelectorAll("[href]").some(x=>x.getAttribute("href")==="broken.png"));
check(svg.querySelectorAll("[href]").some(x=>x.getAttribute("href")==="road.png"));
check(svg.querySelectorAll("[data-night-glow]").length>=1);
check(report.frames.length===1&&report.frames[0].second==="tree2.png");
const u={id:"a",cell:"2,1",color:"#447db1"},rows=report.scene.update([u],"a"),tree=rows.find(x=>x.entry.id==="object:0"),unit=rows.find(x=>x.entry.id==="unit:a");
check(rows.indexOf(unit)<rows.indexOf(tree));check(tree.opacity===.42);check(g.children.indexOf(unit.entry.node)<g.children.indexOf(tree.entry.node));
const front=report.scene.update([{...u,cell:"2,3"}],"a");
check(front.find(x=>x.entry.id==="object:0").opacity===1);check(front.find(x=>x.entry.id==="unit:a").entry.node===unit.entry.node);
check(front.indexOf(front.find(x=>x.entry.id==="object:0"))<front.indexOf(front.find(x=>x.entry.id==="unit:a")));
report.scene.update([u,{id:"b",cell:"1,1",color:"red"}],null);check(g.querySelectorAll("[data-depth-unit]").length===2);
report.scene.clear();check(g.querySelectorAll("[data-depth-unit]").length===0&&g.children.length===4);
check(JSON.stringify(map)===original);
const legacy=new N("svg"),old=V.renderTerrain(legacy,map,tiles,null,600,340);check(!old.scene&&legacy.querySelectorAll("[data-depth-group]").length===0);check(old.frames.length===report.frames.length);
const day=new N("svg"),dayReport=V.renderTerrain(day,{...map,view:{night:false}},tiles,null,600,340,{depth:D});check(dayReport.scene.update([]).length===3);check(day.querySelectorAll("[data-night-glow]").length===0);
const maskedTiles=new Map(tiles);maskedTiles.set("tree",{...tiles.get("tree"),animation:null,depthAnchor:{x:.5,y:.75}});
const mask=D.alphaMask(2,2,new Uint8Array(16)),maskedSvg=new N("svg");
const maskedReport=V.renderTerrain(maskedSvg,map,maskedTiles,null,600,340,{depth:D,depthMasks:new Map([["tree.png",mask]])});
const maskedRows=maskedReport.scene.update([u],"a"),maskedTree=maskedRows.find(x=>x.entry.id==="object:0");
check(maskedTree.opacity===1);check(maskedTree.entry.mask===mask);
const b=V.placementBox(map.objects[0],maskedTiles.get("tree"));check(maskedTree.entry.foot.y===b.y+b.h*.75);
check(!D.occludesTarget(maskedTree.entry,maskedRows.find(x=>x.entry.kind==="unit").entry));
check(JSON.stringify(map)===original);
console.log(n+" depth terrain integration assertions PASS");
