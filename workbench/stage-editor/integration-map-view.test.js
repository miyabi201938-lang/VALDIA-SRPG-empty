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
