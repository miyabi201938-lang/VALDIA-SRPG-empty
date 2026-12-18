// 作業中／未採用／公開機能から未接続。
"use strict";
const assert=require("node:assert/strict"),V=require("./integration-map-view.js"),D=require("./depth-order.js");
class N{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.parent=null}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}
 append(...nodes){for(const n of nodes)this.insertBefore(n,null)} insertBefore(n,ref){if(n.parent)n.parent.removeChild(n);this.children.splice(ref===null?this.children.length:this.children.indexOf(ref),0,n);n.parent=this}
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
// Render integration: frame union stays constant; composites use actual child coverage.
const leftRGBA=new Uint8Array(16),rightRGBA=new Uint8Array(16);leftRGBA[3]=255;rightRGBA[15]=255;
const left=D.alphaMask(2,2,leftRGBA),right=D.alphaMask(2,2,rightRGBA);
const frameMasks=new Map([["tree.png",left],["tree2.png",right]]);
const animated=V.renderTerrain(new N("svg"),map,tiles,null,600,340,{depth:D,depthMasks:frameMasks});
const row=animated.scene.update([u],"a").find(x=>x.entry.id==="object:0");
check(JSON.stringify(row.entry.mask.rows)==="[[[0,1]],[[1,2]]]");
check(animated.frames.length===1);
const animMask=row.entry.mask;animated.frames[0].node.setAttribute("href","tree2.png");
check(animated.scene.update([u],"a").find(x=>x.entry.id==="object:0").entry.mask===animMask);
const incomplete=V.depthCoverage(D,tiles.get("tree"),b,map.objects[0],tiles,new Map([["tree.png",left]]),new Map());
check(incomplete.mask===null);
const parts=[{id:"tree",x:0,y:0,w:.2,h:.2,rotation:30},{id:"tree",x:1.1,y:.8,w:.2,h:.2,flipX:true}];
const comp={kind:"object",type:"house",image:"unused.png",width:1000,height:1000,compositeParts:parts};
const ct=new Map(tiles);ct.set("comp",comp);
const cp={id:"comp",c:2,r:2,rotation:90,flipX:true};
const cMap={...map,objects:[cp]},cSvg=new N("svg"),cr=V.renderTerrain(cSvg,cMap,ct,null,600,340,{depth:D,depthMasks:frameMasks});
const ce=cr.scene.update([])[0].entry;
check(ce.coverage.length===2);
check(ce.coverage[0].placement.rotation===60);
check(ce.coverage[0].mask===ce.coverage[1].mask);
check(cr.frames.length===2);
check(cSvg.querySelectorAll("[href]").filter(x=>x.getAttribute("href")==="tree.png").length===2);
check(!cSvg.querySelectorAll("[href]").some(x=>x.getAttribute("href")==="unused.png"));
check(JSON.stringify(map)===original);
// Cache work, not merely visible results: count planner and occlusion calls.
let plans=0,checks=0,applies=0;
const counted={...D,plan(...a){plans++;return D.plan(...a)},occludesTarget(...a){checks++;return D.occludesTarget(...a)},apply(...a){applies++;return D.apply(...a)}};
const perf=V.renderTerrain(new N("svg"),map,tiles,null,600,340,{depth:counted}),sc=perf.scene;
const first=sc.update([u],"a"),p0=plans,c0=checks,a0=applies;
check(sc.hiddenIds().has("a"));
for(let i=0;i<100;i++)check(sc.update([{...u}],"a")===first);
check(plans===p0&&checks===c0&&applies===a0);
sc.hiddenIds().clear();check(sc.hiddenIds().has("a"));
const selectedOff=sc.update([u],null);check(plans===p0+1&&checks===c0);
check(selectedOff.find(r=>r.entry.id==="object:0").opacity===1);
const recolor=sc.update([{...u,color:"red"}],null);check(checks===c0);
check(recolor.find(r=>r.entry.kind==="unit").entry.node.getAttribute("fill")==="red");
sc.update([{...u,cell:"2,3"}],"a");check(!sc.hiddenIds().has("a"));
sc.update([u,{id:"reinforcement",cell:"1,1",color:"red"}],"a");
check(sc.hiddenIds().has("a"));check(sc.update([u],"a").filter(r=>r.entry.kind==="unit").length===1);
sc.clear();check(sc.hiddenIds().size===0);sc.update([u],"a");check(sc.hiddenIds().has("a"));
console.log(n+" depth terrain integration assertions PASS");

 // Field mini-character frames share the terrain timer; no depth plan on a frame tick.
 let time=0,activeTimers=0,paused=false,shown=true,loads=new Map();
 const shared=V.createAnimator({now:()=>time,visible:()=>shown,suspended:()=>paused,loadImage:src=>{loads.set(src,(loads.get(src)||0)+1);return {complete:src!=="missing.png",naturalWidth:src==="missing.png"?0:32}},setTimer:()=>++activeTimers,clearTimer:()=>activeTimers--});
 const fixture=V.renderTerrain(new N("svg"),map,tiles,null,600,340,{depth:counted,animator:shared,viewportOptimized:true});
 shared.replace(fixture.frames);
 const clip={loop:true,frames:[{src:"idle-1.png",ms:80},{src:"idle-2.png",ms:100},{src:"idle-3.png",ms:120},{src:"idle-4.png",ms:80}]};
 const one={...u,sprite:"fallback.png",motion:clip},two={...one,id:"b",cell:"4,4"};
 const rr=fixture.scene.update([one,two]),art=id=>rr.find(r=>r.entry.id==="unit:"+id).entry.node.children[1];
 const a1=art("a"),a2=art("b");
 check(activeTimers===1&&shared.stats().units===2&&loads.get("idle-1.png")===1);
 check(a1.getAttribute("href")==="idle-1.png");
 const calls=plans;
 time=90;shared.tick();check(a1.getAttribute("href")==="idle-2.png"&&a2.getAttribute("href")==="idle-2.png");
 check(plans===calls);
 fixture.scene.setViewport({x:0,y:0,w:3,h:3});
 time=190;shared.tick();check(a1.getAttribute("href")==="idle-2.png");
 fixture.scene.setViewport(null);paused=true;shared.tick();check(a1.getAttribute("href")==="idle-3.png");
 const still=fixture.scene.update([one,two]);check(still===rr);
 check(fixture.scene.moveVisual("a",{x:1000,y:1000}));check(a1.getAttribute("href")==="idle-3.png");
 fixture.scene.update([one,two]);check(a1.getAttribute("href")==="idle-3.png");
 shared.toggle(false);check(activeTimers===0&&a1.getAttribute("href")==="fallback.png");
 shared.toggle(true);check(activeTimers===1&&a1.getAttribute("href")==="idle-3.png");
 shown=false;shared.refresh();check(activeTimers===0);
 shown=true;shared.refresh();check(activeTimers===1);
 const once={loop:false,frames:[{src:"ready.png",ms:80},{src:"missing.png",ms:80},{src:"ready-end.png",ms:80}]};
 fixture.scene.update([{...one,motion:once}]);check(shared.stats().units===1&&a1.getAttribute("href")==="ready.png");
 time=280;shared.tick();check(a1.getAttribute("href")==="ready.png");
 time=800;shared.tick();check(a1.getAttribute("href")==="ready-end.png");
 check(V.fieldClip({loop:true,frames:[{src:"x",ms:0}]})===null);
 check(V.unitFrameAt(V.fieldClip(clip),380)==="idle-1.png");
 fixture.scene.update([{...one,motion:null}]);check(shared.stats().units===0&&a1.getAttribute("href")==="fallback.png"&&shared.stats().preloads===1);
 fixture.scene.clear();shared.replace([]);check(activeTimers===0&&shared.stats().preloads===0);
 shared.dispose();check(JSON.stringify(map)===original);
 console.log((n-146)+" field mini-character shared animation checks PASS");
