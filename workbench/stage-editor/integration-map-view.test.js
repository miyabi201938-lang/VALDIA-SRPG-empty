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
