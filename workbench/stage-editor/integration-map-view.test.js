const assert=require("node:assert/strict"),V=require("./integration-map-view.js"),G=require("../hex-engine/adapters/readonly-editor-adapter.js").GEOMETRY;
for(let r=0;r<8;r++)for(let col=0;col<12;col++){const k=col+","+r;assert.equal(V.pick(12,8,...V.center(k)),k);}
assert.equal(V.pick(12,8,0,0),null);
assert.equal(V.pick(12,8,-1,-1),null);
const [x,y]=V.origin("0,0"),[xx,yy]=V.origin("0,1");
assert.ok(Math.abs((xx-x)/(yy-y)-G.oddRowOffsetX/G.pitchY)<1e-9);
const pts=V.vertices("0,0");assert.equal(pts.length,6);
assert.equal(V.contains("0,0",x,y),false);
const b=V.size(12,8);for(const [a,z] of V.vertices("11,7"))assert.ok(a<=b.width&&z<=b.height);
console.log("Map geometry: center, corners, odd row and bounds passed");

assert.equal(V.cancelLevel({attack:true,move:true,selected:true}),"attack");
assert.equal(V.cancelLevel({move:true,selected:true}),"move");
assert.equal(V.cancelLevel({selected:true}),"selection");
assert.equal(V.cancelLevel({}),"system");
assert.equal(V.cancelLevel({busy:true,attack:true,move:true}),"none");
const raw={format:"valdia-hex-tile-library",version:3,tiles:[{id:"grass",kind:"ground",image:"ground/grass.png",color:"#556644"},{id:"road",kind:"decal",type:"road",width:G.width,height:G.height,image:"decoration/road.svg"},{id:"tree",kind:"object",width:240,height:480,image:"objects/tree.png",baseScalePercent:50,animation:{frame2Image:"objects/tree2.png",frameMs:800}},{id:"bad",kind:"object",image:"../bad.png"}],archivedTiles:[{id:"archived",kind:"object",image:"objects/archived.png"}]};
const before=JSON.stringify(raw),tiles=V.masterTiles(raw,"https://example.test/masters/");
assert.equal(tiles.size,4);
assert.equal(tiles.get("tree").animation.frame2Src,"https://example.test/masters/objects/tree2.png");
assert.equal(tiles.get("archived").image,"https://example.test/masters/objects/archived.png");
assert.equal(JSON.stringify(raw),before);
assert.equal(V.placementBox({c:0,r:0,scale:100},tiles.get("tree")).h,240);
assert.equal(V.placementBox({c:0,r:0,layer:"decoration"},tiles.get("road")).w,G.width);
class N{constructor(tag){this.tag=tag;this.attrs={};this.children=[]}setAttribute(k,v){this.attrs[k]=v}append(n){this.children.push(n)}replaceChildren(...nodes){this.children=nodes}}
global.document={createElementNS:(ns,name)=>new N(name)};
const svg=new N("svg"),map={cols:2,rows:1,cells:{"0,0":"grass","1,0":"missing"},view:{night:true},objects:[{id:"road",c:0,r:0,layer:"decoration"},{id:"tree",c:1,r:0,layer:"object"}]},mapBefore=JSON.stringify(map);
let engineCalls=0;const result=V.renderTerrain(svg,map,tiles,{render(host,state){engineCalls++;assert.equal(state.night,true);assert.equal(state.tiles.length,4);host.append(new N("connected"));return {ok:true,report:{placements:[{masterId:"road",col:0,row:0}]}}}},600,340);
const nodes=n=>[n,...n.children.flatMap(nodes)];assert.equal(engineCalls,1);assert.equal(result.connections,1);assert.deepEqual(result.missing,["missing"]);
assert.equal(nodes(svg).filter(n=>n.tag==="image"&&n.attrs.href.includes("road.svg")).length,0);
assert.equal(nodes(svg).filter(n=>n.tag==="image"&&n.attrs.href.includes("tree.png")).length,1);
assert.equal(JSON.stringify(map),mapBefore);
console.log("Cancellation, shared index, static terrain and existing connection runtime bridge passed");

const firefly=require("../../tools/object-asset-editor/firefly-layout.js");
const node=new N("image"),a=V.frameRecord(node,tiles.get("tree"),1,2,25);
const animation=require('../../tools/hex-map-editor/animation-phase.js');
assert.equal(a.ms,800);assert.equal(a.phase,animation.phase(tiles.get("tree"),1,2,1600,25));
const next=a.ms-a.phase+.01;
assert.equal(V.frameAt(a,next,false),a.first);
assert.equal(V.frameAt(a,next,true),a.second);
assert.equal(V.frameAt(a,next,true,false),a.first);
assert.equal(V.frameRecord(node,{...tiles.get("tree"),type:"water"},3,4).phase,0);
assert.equal(V.frameRecord(node,{...tiles.get("tree"),type:"water"},3,4,60).phase,960);
assert.equal(V.frameRecord(node,{...tiles.get("tree"),connection:{}},0,0),null);
let now=0,visible=true,active=0,loads=0;
const anim=V.createAnimator({now:()=>now,visible:()=>visible,loadImage:()=>{loads++;return {complete:true,naturalWidth:100}},setTimer:()=>++active,clearTimer:()=>active--});
anim.replace([a]);assert.equal(active,1);assert.equal(loads,1);
now=next;anim.tick();assert.equal(node.attrs.href,a.second);
anim.toggle(false);assert.equal(node.attrs.href,a.first);assert.equal(active,0);
anim.toggle(true);assert.equal(active,1);
visible=false;anim.refresh();assert.equal(active,0);
visible=true;anim.refresh();assert.equal(active,1);
anim.replace([]);assert.equal(active,0);anim.dispose();
const more=new Map(tiles);
more.set("firefly",{id:"firefly",kind:"object",image:"fly.png",width:360,height:300,lightSource:true,lightEffect:"firefly",fireflyCount:3,fireflyDotSize:24});
more.set("fire",{id:"fire",kind:"object",image:"fire.png",width:100,height:120,lightSource:true});
const scene={...map,objects:[...map.objects,{id:"firefly",c:0,r:0},{id:"fire",c:1,r:0}]};
const night=V.renderTerrain(svg,scene,more,null,600,340,{firefly});
assert.equal(night.frames.length,1);
assert.equal(nodes(svg).filter(n=>n.attrs["data-firefly-dot"]==="true").length,3);
assert.equal(nodes(svg).filter(n=>n.tag==="ellipse"&&n.attrs["data-night-glow"]==="true").length,1);
assert.equal(nodes(svg).filter(n=>n.tag==="image"&&n.attrs.href==="fly.png").length,0);
V.renderTerrain(svg,{...scene,view:{night:false}},more,null,600,340,{firefly});
assert.equal(nodes(svg).filter(n=>n.attrs["data-night-glow"]==="true").length,0);
assert.equal(nodes(svg).filter(n=>n.tag==="image"&&n.attrs.href==="fire.png").length,1);
svg.querySelectorAll=sel=>nodes(svg).filter(n=>n.attrs[sel.slice(1,-1)]!==undefined);
V.applyGroundBleed(svg,.1);assert.equal(nodes(svg).find(n=>n.attrs["data-trial-ground-image"]).attrs.x,"-4");
console.log("Map frame timing, preload, single timer, pause, night glow, firefly and bleed passed");

assert.deepEqual(V.cameraOffset([500,300],1000,600,320,240,1),{x:340,y:180});
assert.deepEqual(V.cameraOffset([0,0],1000,600,320,240,1),{x:0,y:0});
assert.deepEqual(V.cameraOffset([1000,600],1000,600,320,240,1),{x:680,y:360});
assert.deepEqual(V.cameraOffset([500,300],1000,600,320,240,.2),{x:0,y:0});
assert.equal(V.overviewZoom(1000,600,320,240,1000),.32);
assert.equal(V.introFrame(0),0);assert.equal(V.introFrame(1250),1);assert.equal(V.introFrame(3000),0);
const pan=V.createPan();
assert.equal(pan.down(1,"touch",0,10,10),false);
assert.equal(pan.move(1,12,12),null);pan.up(1);assert.equal(pan.blocked(),false);
pan.down(1,"touch",0,10,10);assert.equal(pan.down(2,"touch",0,30,10),true);
assert.deepEqual(pan.move(1,20,20),{dx:5,dy:5});
assert.deepEqual(pan.move(2,40,20),{dx:5,dy:5});
pan.up(1);assert.equal(pan.move(2,50,20),null);pan.up(2);assert.equal(pan.blocked(),true);
pan.down(3,"touch",0,5,5);assert.equal(pan.blocked(),false);assert.equal(pan.move(3,10,5),null);
assert.deepEqual(pan.move(3,30,5),{dx:25,dy:0});assert.equal(pan.active(),true);
assert.deepEqual(pan.move(3,31,9),{dx:1,dy:4});pan.up(3);assert.equal(pan.active(),false);assert.equal(pan.blocked(),true);
pan.down(6,"touch",0,0,0);pan.move(6,20,0);pan.down(7,"touch",0,30,0);assert.deepEqual(pan.move(7,40,0),{dx:5,dy:0});
pan.up(7);assert.equal(pan.move(6,30,0),null);pan.up(6);assert.equal(pan.blocked(),true);
pan.down(8,"touch",0,10,10);assert.equal(pan.blocked(),false);pan.up(8,true);assert.equal(pan.blocked(),true);
assert.deepEqual(V.visibleMapCenter(0,0,320,240,60,0,200,100,.5),[200,100]);
assert.deepEqual(V.visibleMapCenter(100,120,320,240,0,0,1000,600,1),[260,240]);
pan.clearClick();assert.equal(pan.down(4,"mouse",0,10,10),false);
assert.equal(pan.down(5,"mouse",1,10,10),true);assert.deepEqual(pan.move(5,40,25),{dx:30,dy:15});pan.up(5);assert.equal(pan.active(),false);assert.equal(pan.blocked(),true);
pan.reset();assert.equal(pan.active(),false);
console.log("Camera bounds, intro and touch/middle-button gesture state passed");

// Exact hit test parity on the actual chapter's 22 x 16 scale, including shared edges.
const cols=22,rows=16;
function oldPick(x,y){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const k=c+","+r;if(V.contains(k,x,y))return k}return null}
const dims=V.size(cols,rows);let checks=0;
for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
 const k=c+","+r,pts=V.vertices(k);
 for(const [x,y] of [V.center(k),...pts,...pts.map(([x,y],i)=>[(x+pts[(i+1)%6][0])/2,(y+pts[(i+1)%6][1])/2])]){
  assert.equal(V.pick(cols,rows,x,y),oldPick(x,y),"shared edge "+k+" "+x+","+y);checks++
 }
}
let seed=123;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
for(let i=0;i<2000;i++){const x=rand()*(dims.width+30)-15,y=rand()*(dims.height+30)-15;assert.equal(V.pick(cols,rows,x,y),oldPick(x,y));checks++}
console.log("Optimized exact pick parity:",checks,"points");
assert.ok(V.zoomBounds(dims.width,dims.height,320,210,dims.width).min<.6);
assert.deepEqual(V.actionMenuPosition(80,100,320,300,150,180),{x:88,y:10});
for(const [x,y] of [[0,0],[320,300],[160,150],[-100,600]]){
 const p=V.actionMenuPosition(x,y,320,300,150,180,54);
 assert.ok(p.x>=8&&p.x+150<=312&&p.y>=8&&p.y+180<=292);
}
let writes=0;for(const n of nodes(svg)){const original=n.setAttribute.bind(n);n.setAttribute=(k,v)=>{writes++;original(k,v)}}
assert.equal(V.applyGroundBleed(svg,.1),false);assert.equal(writes,0);
assert.equal(V.applyGroundBleed(svg,1),true);assert.ok(writes>0);writes=0;
assert.equal(V.applyGroundBleed(svg,1),false);assert.equal(writes,0);
V.renderTerrain(svg,map,more,null,600,340,{firefly});
assert.equal(V.applyGroundBleed(svg,1),true,"rebuild invalidates bleed cache");
global.document.createDocumentFragment=()=>new N("fragment");
let replacements=0;const rangeSvg=new N("svg"),replace=rangeSvg.replaceChildren.bind(rangeSvg);
rangeSvg.replaceChildren=(...a)=>{replacements++;replace(...a)};
V.overlay(rangeSvg,{move:["0,0"],attack:["1,1"]},600,340);
V.overlay(rangeSvg,{move:["0,0"],attack:["1,1"]},600,340);
assert.equal(replacements,1);
V.overlay(rangeSvg,{move:["0,0"],attack:["1,1"]},600,340,{steady:true});
assert.equal(replacements,2);
console.log("Fit zoom, menu bounds, ground-cache invalidation and range-cache reuse passed");
{
 const drag=V.createPan();
 for(let i=0;i<20;i++){
  drag.down(1,"touch",0,100,100,i>0);
  assert.equal(drag.move(1,103,100),null);
  assert.deepEqual(drag.move(1,i?105:110,100),{dx:i?5:10,dy:0});
  drag.up(1);assert.equal(drag.stats().points,0);
 }
 drag.down(1,"touch",0,0,0);assert.equal(drag.move(1,6,0),null);assert.equal(drag.blocked(),false)
}
