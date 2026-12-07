<!-- 作業中・未採用。正式機能／公開画面から未接続。元ファイル: tools/hex-map-editor/tests/hex-terrain-connection-engine.test.js -->

/* Run: node tools/hex-map-editor/tests/hex-terrain-connection-engine.test.js */
"use strict";
const assert=require("node:assert/strict");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
assert.equal(g.polygon(0,0).length,6);
assert.equal(g.origin(0,1).x,256.7);
assert.equal(g.origin(0,0).x,0);
assert.equal(g.neighbors(3,0).length,6);
assert.deepEqual(E.DIRECTIONS,["upperRight","right","lowerRight","lowerLeft","left","upperLeft"]);
assert.equal(g.neighbors(3,1).length,6);
for (const row of [0,1]) {
  for (let d=0; d<6; d++) {
    const n=g.neighbor(3,row,d);
    const a=g.port(3,row,d), b=g.port(n.col,n.row,(d+3)%6);
    assert.equal(E.validateConnection(a,b,0.001).ok,true);
    assert.deepEqual(g.neighbor(n.col,n.row,(d+3)%6),{col:3,row});
  }
}
assert.equal(g.center(0,1).x-g.center(0,0).x,256.7);
const curve=E.buildCenterline(g,0,0,"upperLeft","lowerRight",{samples:64});
assert.equal(curve.samples.length,65);
assert.deepEqual(curve.samples[0],curve.start);
assert.deepEqual(curve.samples.at(-1),curve.end);
const ribbon=E.buildRibbon(curve,42);
assert.equal(ribbon.width,42);
assert.equal(ribbon.outline.length,130);
assert.equal(E.validateConnection({x:0,y:0},{x:0.001,y:0},0.01).ok,true);
console.log("hex-terrain-connection-engine: OK");
