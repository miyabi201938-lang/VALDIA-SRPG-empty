const assert=require("node:assert/strict");
const fs=require("node:fs");
const F=require("../object-asset-editor/firefly-layout.js");
const V=require("../../workbench/stage-editor/integration-map-view.js");
const index=require("../../maps/terrain/masters/library-index.json");
class Node{
 constructor(tag){this.tag=tag;this.attrs={};this.children=[]}
 setAttribute(k,v){this.attrs[k]=String(v)}
 append(...n){this.children.push(...n)}
 replaceChildren(...n){this.children=n}
}
global.document={createElementNS:(_,tag)=>new Node(tag)};
const walk=n=>[n,...n.children.flatMap(walk)];
const fly=index.tiles.find(t=>t.lightEffect==="firefly"&&t.fireflyCount===3);
const tree=index.tiles.find(t=>t.id==="obj-8ffbb6f41f62d13f365e658e");
assert.ok(fly&&tree?.animation);
const tiles=V.masterTiles(index,"https://example.test/masters/");
assert.equal(tiles.get(tree.id).animation.frame2Src,"https://example.test/masters/"+tree.animation.frame2Image);
assert.equal(index.tiles.filter(t=>t.image===tree.animation.frame2Image).length,0);
const svg=new Node("svg");
const map={cols:2,rows:2,cells:{},view:{night:true},objects:[{id:fly.id,c:0,r:0,layer:"object"},{id:tree.id,c:0,r:0,layer:"object"}]};
for(const depth of [null,{objectEntry:o=>({...o,occludes:true}),plan:entries=>entries.map(entry=>({entry,opacity:1})),apply:(parent,rows)=>parent.replaceChildren(...rows.map(r=>r.entry.node))}]){
 const before=JSON.stringify(map);
 const res=V.renderTerrain(svg,map,tiles,null,600,340,{firefly:F,depth});
 const all=walk(svg),dots=all.filter(n=>n.attrs["data-firefly-dot"]==="true");
 assert.equal(dots.length,3);assert.equal(res.frames.length,1);
 assert.equal(new Set(dots.map(n=>n.children[3].attrs.begin)).size,3);
 for(const n of dots){
  assert.equal(Number(n.children[1].attrs.r),fly.fireflyDotSize/2);
  assert.ok(Number(n.children[0].attrs.r)>=Number(n.children[1].attrs.r)*3.5);
  assert.equal(n.children[3].attrs.values,".28;1;.28");
 }
 assert.ok(all.indexOf(dots[0])>all.findIndex(n=>n.attrs.href===tiles.get(tree.id).image));
 assert.ok(!all.some(n=>n.attrs.href===tiles.get(fly.id).image));
 if(depth){const group=all.find(n=>n.attrs["data-depth-group"]==="true");assert.ok(!walk(group).some(n=>n.attrs["data-firefly-dot"]==="true"))}
 assert.equal(JSON.stringify(map),before);
 V.renderTerrain(svg,{...map,view:{night:false}},tiles,null,600,340,{firefly:F,depth});
 assert.equal(walk(svg).filter(n=>n.attrs["data-firefly-dot"]==="true").length,0);
}
const html=fs.readFileSync(__dirname+"/index.html","utf8");
assert.ok(html.includes('for(const cluster of Array.from(objectLayer.querySelectorAll(":scope > [data-firefly-cluster]")))objectLayer.append(cluster)'));
assert.ok(html.includes('アニメ素材は2枚で1項目'));
console.log("PASS: actual shared firefly, three staggered dots, halo, airborne order, night-only, unchanged map and one two-frame tree item");
