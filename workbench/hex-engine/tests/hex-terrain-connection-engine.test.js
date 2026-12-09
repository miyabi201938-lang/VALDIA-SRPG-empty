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

// Mirror regression for genuine adjacent-port curves: left→lower-right
// must be the exact vertical reflection of right→lower-left.
const mirrorA=E.buildCenterline(g,0,0,"left","lowerRight",{samples:96,controlPull:0.52});
const mirrorB=E.buildCenterline(g,0,0,"right","lowerLeft",{samples:96,controlPull:0.52});
assert.equal(mirrorA.samples.length,mirrorB.samples.length);

const chordDistance=(p,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y;
  return Math.abs(dy*p.x-dx*p.y+b.x*a.y-b.y*a.x)/Math.hypot(dx,dy);
};
assert.ok(Math.max(...mirrorA.samples.map(p=>chordDistance(p,mirrorA.start,mirrorA.end)))>20,
  "curve fixture must be genuinely curved, not an opposite-port straight road");

for(let i=0;i<mirrorA.samples.length;i++){
  const a=mirrorA.samples[i],b=mirrorB.samples[i];
  assert.ok(Math.abs((2*g.center(0,0).x-a.x)-b.x)<1e-8,
    "mirrored road curve X coordinates must be mirror-symmetric");
  assert.ok(Math.abs(a.y-b.y)<1e-8,
    "mirrored road curve Y coordinates must match");
}
for(const width of [42,84,126]){
  const a=E.buildRibbon(mirrorA,width),b=E.buildRibbon(mirrorB,width);
  assert.equal(a.width,width);assert.equal(b.width,width);
  assert.deepEqual(E.findSelfIntersections(a.outline,true),[],
    "left-hand road curve ribbon must not self-intersect");
  assert.deepEqual(E.findSelfIntersections(b.outline,true),[],
    "right-hand road curve ribbon must not self-intersect");
  for(let i=0;i<a.left.length;i++){
    assert.ok(Math.abs(Math.hypot(a.left[i].x-a.right[i].x,a.left[i].y-a.right[i].y)-width)<1e-7);
    assert.ok(Math.abs(Math.hypot(b.left[i].x-b.right[i].x,b.left[i].y-b.right[i].y)-width)<1e-7);
  }
}
assert.deepEqual(mirrorA.start,g.port(0,0,"left"));
assert.deepEqual(mirrorA.end,g.port(0,0,"lowerRight"));
assert.deepEqual(mirrorB.start,g.port(0,0,"right"));
assert.deepEqual(mirrorB.end,g.port(0,0,"lowerLeft"));

const tangentErrorDegrees=(samples,target)=>{
  const first=samples[0],second=samples[1],last=samples.at(-1),before=samples.at(-2);
  const a={x:second.x-first.x,y:second.y-first.y};
  const b={x:last.x-before.x,y:last.y-before.y};
  const angle=(v,t)=>Math.acos(Math.max(-1,Math.min(1,(v.x*t.x+v.y*t.y)/(Math.hypot(v.x,v.y)*Math.hypot(t.x,t.y)))))*180/Math.PI;
  return [angle(a,target.start),angle(b,target.end)];
};
const center=g.center(0,0);
for(const [curve,startDirection,endDirection] of [
  [mirrorA,"left","lowerRight"],
  [mirrorB,"right","lowerLeft"]
]){
  const start=g.port(0,0,startDirection),end=g.port(0,0,endDirection);
  const errors=tangentErrorDegrees(curve.samples,{
    start:{x:center.x-start.x,y:center.y-start.y},
    end:{x:end.x-center.x,y:end.y-center.y}
  });
  assert.ok(errors[0]<0.5&&errors[1]<0.5,
    "curve endpoint tangents must align with the center-to-port direction");
}

const straightRoute=E.buildRouteCenterline(g,[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"right"},
  {col:2,row:0,entryDirection:"left",exitDirection:"right"}
],{samples:32});
assert.equal(straightRoute.segments.length,3);
assert.equal(straightRoute.joins.length,2);
assert.equal(straightRoute.samples.length,97);
assert.equal(E.validateConnection(straightRoute.segments[0].end,straightRoute.segments[1].start,0.001).ok,true);
assert.ok(straightRoute.joins.every(j=>j.tangentAngleDegrees<1), "straight route tangents should align");
const straightRibbon=E.buildRibbon(straightRoute,42);
assert.equal(straightRibbon.width,42);
assert.deepEqual(E.findSelfIntersections(straightRibbon.outline,true),[],
  "straight multi-cell ribbon must not self-intersect");
for(let i=0;i<straightRibbon.left.length;i++){
  const measured=Math.hypot(straightRibbon.left[i].x-straightRibbon.right[i].x,straightRibbon.left[i].y-straightRibbon.right[i].y);
  assert.ok(Math.abs(measured-42)<1e-6, "straight route ribbon width must remain 42");
}
const turningRoute=E.buildRouteCenterline(g,[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},
  {col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"}
],{samples:32});
assert.equal(turningRoute.segments.length,3);
assert.equal(turningRoute.joins.length,2);
assert.ok(turningRoute.joins.every(j=>Number.isFinite(j.tangentAngleDegrees)&&j.tangentAngleDegrees>=0&&j.tangentAngleDegrees<=180),
  "turning route tangent measurements must be valid");
const turningRibbon=E.buildRibbon(turningRoute,42);
assert.equal(turningRibbon.width,42);
const turningIntersections=E.findSelfIntersections(turningRibbon.outline,true);
assert.deepEqual(turningIntersections,[],
  "turning multi-cell ribbon must not self-intersect");
for(let i=0;i<turningRibbon.left.length;i++){
  const measured=Math.hypot(turningRibbon.left[i].x-turningRibbon.right[i].x,turningRibbon.left[i].y-turningRibbon.right[i].y);
  assert.ok(Math.abs(measured-42)<1e-6, "turning route ribbon width must remain 42");
}
assert.throws(()=>E.buildRouteCenterline(g,[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:2,row:0,entryDirection:"left",exitDirection:"right"}
]),/隣接セル/);

function orient(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
function segmentsCross(a,b,c,d){
  const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);
  return o1*o2 < -1e-8 && o3*o4 < -1e-8;
}
for(let a=0;a<6;a++){
  for(let b=a+1;b<6;b++){
    const line=E.buildCenterline(g,0,0,a,b,{samples:80});
    const band=E.buildRibbon(line,42);
    assert.equal(line.samples.length,81);
    for(let i=0;i<band.left.length;i++){
      assert.ok(Number.isFinite(band.left[i].x)&&Number.isFinite(band.right[i].y));
      assert.ok(Math.abs(Math.hypot(band.left[i].x-band.right[i].x,band.left[i].y-band.right[i].y)-42)<1e-6);
    }
    const outline=band.outline;
    for(let i=0;i<outline.length;i++){
      for(let j=i+2;j<outline.length;j++){
        if(i===0&&j===outline.length-1) continue;
        assert.equal(segmentsCross(outline[i],outline[(i+1)%outline.length],outline[j],outline[(j+1)%outline.length]),false, `ribbon self-intersection: ${E.DIRECTIONS[a]}-${E.DIRECTIONS[b]}`);
      }
    }
  }
}


const fadeRoute=E.buildEndpointFade(straightRoute,120);
assert.equal(fadeRoute.samples.length,straightRoute.samples.length);
assert.equal(fadeRoute.samples[0].opacity,0);
assert.equal(fadeRoute.samples.at(-1).opacity,0);
assert.ok(fadeRoute.samples.some(s=>Math.abs(s.opacity-1)<1e-12), "long route should reach full opacity");
assert.ok(fadeRoute.samples.every((s,i,a)=>i===0||s.distance>=a[i-1].distance));
const firstFade=fadeRoute.samples.filter(s=>s.distance<=120+1e-9);
assert.ok(firstFade.every((s,i,a)=>i===0||s.opacity>=a[i-1].opacity-1e-12),
  "fade-in opacity should be monotonic");
const shortFade=E.buildEndpointFade([{x:0,y:0},{x:10,y:0},{x:20,y:0}],30);
assert.equal(shortFade.samples.length,3);
assert.equal(shortFade.samples[0].opacity,0);
assert.equal(shortFade.samples.at(-1).opacity,0);
assert.ok(shortFade.samples.every(s=>Number.isFinite(s.opacity)&&s.opacity>=0&&s.opacity<=1),
  "overlapping endpoint fades must remain continuous and bounded");
assert.throws(()=>E.buildEndpointFade([{x:0,y:0}],20),/2点以上/);
assert.throws(()=>E.buildEndpointFade([{x:0,y:0},{x:1,y:0}],-1),/0以上/);


const textureLayout=E.buildTexturePlacements(turningRoute,60,{fadeLength:150});
assert.ok(textureLayout.placements.length>2);
assert.ok(textureLayout.placements.every((p,i,a)=>i===0||Math.abs((p.distance-a[i-1].distance)-60)<1e-8),
  "texture stamps must follow fixed arc-length spacing");
assert.ok(textureLayout.placements.every(p=>Number.isFinite(p.point.x)&&Number.isFinite(p.angleDegrees)&&p.opacity>=0&&p.opacity<=1));
assert.equal(textureLayout.placements[0].opacity,0);
assert.ok(textureLayout.placements.at(-1).opacity>=0&&textureLayout.placements.at(-1).opacity<1,
  "last regularly spaced stamp should be faded near the route endpoint");
assert.ok(textureLayout.placements.at(-1).distance<textureLayout.totalLength);
const straightTextures=E.buildTexturePlacements(straightRoute,50,{startOffset:10,endOffset:10});
assert.ok(straightTextures.placements.every(p=>Math.abs(p.angleDegrees)<1e-8),
  "straight road texture orientation must follow its tangent");
assert.ok(straightTextures.placements.every((p,i,a)=>i===0||Math.abs(p.distance-a[i-1].distance-50)<1e-8));
assert.throws(()=>E.buildTexturePlacements(straightRoute,0),/正の数値/);
assert.throws(()=>E.buildTexturePlacements(straightRoute,20,{startOffset:100000}),/端点オフセット/);


const roadProfile={editorLayer:"middle",connectionGroup:"road",fadeLength:150,layers:[
  {material:"土",spacing:26,lateralOffset:[-5,5],size:[4,7],rotationJitter:12,opacity:[0.48,0.78],seed:101},
  {material:"草",spacing:38,lateralOffset:[-17,17],size:[2,4],rotationJitter:35,opacity:[0.35,0.68],seed:202},
  {material:"砂",spacing:52,lateralOffset:[-12,12],size:[2,3],rotationJitter:20,opacity:[0.3,0.58],seed:303}
]};
const materialA=E.buildMaterialPlacements(turningRoute,42,roadProfile);
const materialB=E.buildMaterialPlacements(turningRoute,42,roadProfile);
assert.deepEqual(materialA,materialB,"same seeds must reproduce identical placement");
const changedSeed=E.buildMaterialPlacements(turningRoute,42,{...roadProfile,layers:roadProfile.layers.map(l=>({...l,seed:l.seed+1}))});
assert.notDeepEqual(materialA,changedSeed,"different seeds should change placement");
assert.deepEqual([...new Set(materialA.map(p=>p.material))],["土","草","砂"]);
assert.ok(materialA.every(p=>p.editorLayer==="middle"&&p.connectionGroup==="road"));
assert.equal(E.canConnectMaterialGroups({editorLayer:"middle",connectionGroup:"road"},{editorLayer:"middle",connectionGroup:"road"}),true);
assert.equal(E.canConnectMaterialGroups({editorLayer:"middle",connectionGroup:"river"},{editorLayer:"middle",connectionGroup:"river"}),true);
assert.equal(E.canConnectMaterialGroups({editorLayer:"middle",connectionGroup:"road"},{editorLayer:"middle",connectionGroup:"river"}),false);
assert.equal(E.canConnectMaterialGroups({editorLayer:"ground",connectionGroup:"road"},{editorLayer:"middle",connectionGroup:"road"}),false);
assert.equal(E.canConnectMaterialGroups({editorLayer:"object",connectionGroup:"road"},{editorLayer:"middle",connectionGroup:"road"}),false);
assert.throws(()=>E.buildMaterialPlacements(turningRoute,42,{editorLayer:"ground",connectionGroup:"road",layers:[{material:"道",spacing:10}]}),/中間レイヤー/);
assert.ok(materialA.every(p=>Math.abs(p.lateralOffset)+p.size/2<=21+1e-9),"stamps stay inside 42px band");
assert.ok(materialA.every(p=>Number.isFinite(p.angleDegrees)&&p.opacity>=0&&p.opacity<=1&&p.size>0));
assert.ok(materialA.some(p=>p.opacity===0),"endpoint fade applies to materials");
assert.throws(()=>E.buildMaterialPlacements(turningRoute,42,{editorLayer:"middle",connectionGroup:"road",layers:[{material:"土",spacing:0}]}),/正の数値/);
assert.throws(()=>E.buildMaterialPlacements(turningRoute,42,{editorLayer:"middle",connectionGroup:"road",layers:[{material:"草",spacing:10,lateralOffset:[40,30]}]}),/横方向オフセット/);


// Particle texture variation: deterministic shapes, density variation, and bounded stamps.
const particleProfile={editorLayer:"middle",connectionGroup:"road",fadeLength:150,layers:[
 {material:"soil",spacing:10,lateralOffset:[-5,5],size:[6,10],rotationJitter:12,opacity:[.6,.9],seed:919,density:.72},
 {material:"grass",spacing:12,lateralOffset:[-17,17],size:[3,5],rotationJitter:35,opacity:[.4,.8],seed:920,density:.8},
 {material:"sand",spacing:14,lateralOffset:[-12,12],size:[3,4],rotationJitter:20,opacity:[.4,.7],seed:921,density:.9}
]};
const particlesA=E.buildMaterialPlacements(turningRoute,42,particleProfile);
const particlesB=E.buildMaterialPlacements(turningRoute,42,particleProfile);
assert.deepEqual(particlesA,particlesB,"particle placements must be deterministic for fixed seeds");
assert.ok(particlesA.length>0&&particlesA.length<1000,"density variation should retain a varied but bounded particle count");
assert.ok(particlesA.every(p=>["ellipse","pebble","grain"].includes(p.shape)),"particle shapes must use supported variants");
assert.ok(particlesA.every(p=>p.sizeX>0&&p.sizeY>0&&p.sizeX<=p.size+1e-9&&p.sizeY<=p.size+1e-9));
assert.ok(particlesA.every(p=>Math.abs(p.lateralOffset)+p.size/2<=21+1e-9),"rotated particle bounding diameter stays within road band");
assert.throws(()=>E.buildMaterialPlacements(turningRoute,42,{editorLayer:"middle",connectionGroup:"road",layers:[{material:"soil",spacing:10,density:0}]}),/素材密度/);


for(const width of [84,140,220]){
 const wider=E.buildRibbon(turningRoute,width);
 assert.equal(wider.width,width,"ribbon should preserve each requested comparison width");
 for(let j=0;j<wider.left.length;j++){
  const actual=Math.hypot(wider.left[j].x-wider.right[j].x,wider.left[j].y-wider.right[j].y);
  assert.ok(Math.abs(actual-width)<1e-7,"each comparison ribbon must keep constant width");
 }
}


// Broad-width curve QA: test every two-port curve at road/river candidate widths.
for(const width of [140,220]){
 for(let a=0;a<6;a++){
  for(let b=a+1;b<6;b++){
   const line=E.buildCenterline(g,0,0,a,b,{samples:96});
   const band=E.buildRibbon(line,width);
   assert.equal(band.width,width);
   for(let i=0;i<band.left.length;i++){
    const measured=Math.hypot(band.left[i].x-band.right[i].x,band.left[i].y-band.right[i].y);
    assert.ok(Math.abs(measured-width)<1e-6, `broad ribbon width mismatch: ${width}px ${E.DIRECTIONS[a]}-${E.DIRECTIONS[b]}`);
   }
   assert.deepEqual(E.findSelfIntersections(band.outline,true),[],
    `broad ribbon self-intersection: ${width}px ${E.DIRECTIONS[a]}-${E.DIRECTIONS[b]}`);
  }
 }
}



// Shared-node junction geometry: T/Y, cross, and six-way branch prototypes.
for(const directions of [["upperRight","lowerRight","left"],["upperRight","right","lowerLeft","left"],[0,1,2,3,4,5]]){
 const junction=E.buildJunction(g,2,2,directions,140,{samples:40});
 assert.equal(junction.arms.length,directions.length);
 assert.equal(junction.width,140);
 assert.equal(junction.nodeDiameter,140);
 assert.ok(junction.arms.every(arm=>arm.samples.length===41));
 assert.ok(junction.arms.every(arm=>Math.abs(Math.hypot(arm.start.x-junction.center.x,arm.start.y-junction.center.y)-junction.nodeRadius)<1e-8));
 assert.ok(junction.arms.every(arm=>Math.hypot(arm.end.x-g.port(2,2,arm.directionIndex).x,arm.end.y-g.port(2,2,arm.directionIndex).y)<1e-9));
}
assert.throws(()=>E.buildJunction(g,0,0,["left","left","right"],140),/重複/);
assert.throws(()=>E.buildJunction(g,0,0,["left","right"],140),/3〜6方向/);
assert.throws(()=>E.buildJunction(g,0,0,["left","right","north"],140),/方向が不正/);
assert.throws(()=>E.buildJunction(g,0,0,["left","right","upperLeft"],0),/正の数値/);



// Multi-hex shared-node network: each branch continues through two adjacent hexes.
const networkDirections=["upperRight","lowerRight","left"];
const networkBranches=networkDirections.map(direction=>{
 const d=E.DIRECTIONS.indexOf(direction),first=g.neighbor(2,2,d),second=g.neighbor(first.col,first.row,d);
 return {direction,cells:[{...first,exitDirection:direction},{...second,exitDirection:direction}]};
});
for(const width of [140,220]){
 const network=E.buildJunctionNetwork(g,{col:2,row:2},networkBranches,width,{samples:48});
 assert.equal(network.branches.length,3);
 assert.equal(network.width,width);
 assert.ok(Math.abs(network.junction.nodeDiameter-width*Math.SQRT2)<1e-8);
 assert.ok(network.branches.every(branch=>branch.segments.length===3));
 assert.ok(network.branches.every(branch=>branch.samples.length===145));
 assert.ok(network.branches.every(branch=>branch.ribbon.width===width));
 assert.ok(network.branches.every(branch=>branch.joins.every(join=>join.error<1e-8)));
 assert.ok(network.branches.every(branch=>branch.samples.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
 assert.ok(network.hub.length>=6&&network.hub.length<20,
  "junction hub must be a compact branch-derived polygon, not a 96-point circular node");
 assert.notEqual(network.hub.length,96,"fixed circular hub must not be used");
 for(const branch of network.branches){
  const a=branch.samples[0],b=branch.samples[1],dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy),nx=-dy/n,ny=dx/n;
  for(const side of [-1,1]){
   const edge={x:a.x+nx*width/2*side,y:a.y+ny*width/2*side};
   assert.ok(network.hub.some(p=>Math.hypot(p.x-edge.x,p.y-edge.y)<1e-7),
    "hub polygon must use the exact branch start cross-section");
  }
 }
 assert.equal(network.unionLoops.length,1,"branch ribbons and hub must form one connected union outline");
 assert.equal(network.unionConnected,true);
 assert.deepEqual(E.findSelfIntersections(network.unionLoops[0],true),[],"union outline must not self-intersect");
}

const curvedBranches=networkBranches.map((branch,index)=>{
 if(index!==0)return branch;
 const first=branch.cells[0];
 const second=g.neighbor(first.col,first.row,E.DIRECTIONS.indexOf(branch.direction));
 const third=g.neighbor(second.col,second.row,1);
 return {direction:branch.direction,cells:[{...first,exitDirection:branch.direction},{...second,exitDirection:"right"},{...third,exitDirection:"right"}]};
});
const curvedNetwork=E.buildJunctionNetwork(g,{col:2,row:2},curvedBranches,140,{samples:48});
assert.equal(curvedNetwork.branches[0].segments.length,4);
assert.equal(curvedNetwork.branches[0].joins.length,3);
assert.ok(curvedNetwork.branches[0].joins.every(join=>join.error<1e-8));
assert.ok(curvedNetwork.branches[0].ribbon.width===140);
assert.deepEqual(E.findSelfIntersections(curvedNetwork.branches[0].ribbon.outline,true),[],
 "curved multi-hex branch ribbon must not self-intersect");

assert.equal(curvedNetwork.unionLoops.length,1,"curved branch network must produce one union outline");
assert.deepEqual(E.findSelfIntersections(curvedNetwork.unionLoops[0],true),[],"curved network union must not self-intersect");
for(const dirs of [[0,1,3,4],[0,1,2,3,4,5]]){
 const radial=dirs.map(direction=>{
  const cell=g.neighbor(2,2,direction);
  return {direction,cells:[{...cell,exitDirection:direction}]};
 });
 for(const width of [140,220]){
  const network=E.buildJunctionNetwork(g,{col:2,row:2},radial,width,{samples:48});
  assert.equal(network.unionLoops.length,1,"4/6-way branch must remain one polygon");
  assert.deepEqual(E.findSelfIntersections(network.unionLoops[0],true),[],
   "4/6-way union boundary must not self-intersect");
 }
}


assert.throws(()=>E.buildJunctionNetwork(g,{col:2,row:2},networkBranches.slice(0,2),140),/3〜6本/);
assert.throws(()=>E.buildJunctionNetwork(g,{col:2,row:2},[...networkBranches,{...networkBranches[0]}],140),/重複/);
const badFirst=[...networkBranches];
badFirst[0]={direction:"upperLeft",cells:networkBranches[0].cells};
assert.throws(()=>E.buildJunctionNetwork(g,{col:2,row:2},badFirst,140),/隣接していません/);
const badNext=[...networkBranches];
badNext[0]={direction:"upperRight",cells:[networkBranches[0].cells[0],{col:99,row:99,exitDirection:"upperRight"}]};
assert.throws(()=>E.buildJunctionNetwork(g,{col:2,row:2},badNext,140),/隣接していません/);


const riverProfile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
assert.equal(riverProfile.editorLayer,"middle");
assert.equal(riverProfile.connectionGroup,"river");
assert.equal(riverProfile.totalWidth,220);
const riverLine=E.buildRouteCenterline(g,[
 {col:0,row:0,entryDirection:"left",exitDirection:"right"},
 {col:1,row:0,entryDirection:"left",exitDirection:"right"}
]);
const riverBands=E.buildRiverBands(riverLine,riverProfile);
assert.equal(riverBands.bands.length,3);
assert.deepEqual(riverBands.bands.map(b=>b.kind),["bank","water","bank"]);
assert.deepEqual(riverBands.bands.map(b=>b.width),[60,100,60]);
assert.equal(riverBands.totalWidth,220);

// Cross-hex river seam QA: adjacent bank and water polygons must reuse the
// exact same boundary coordinates along the complete multi-hex centerline.
// This is stronger than checking only total widths or endpoint coincidence.
const samePoint=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-8;
const samePath=(a,b)=>a.length===b.length&&a.every((p,i)=>samePoint(p,b[i]));
const leftBankBand=riverBands.bands.find(b=>b.kind==="bank"&&b.side==="left");
const rightBankBand=riverBands.bands.find(b=>b.kind==="bank"&&b.side==="right");
const waterBand=riverBands.bands.find(b=>b.kind==="water");
const leftWaterEdge=waterBand.outline.slice(0,riverLine.samples.length);
const rightWaterEdge=waterBand.outline.slice(riverLine.samples.length).reverse();
const leftBankInner=leftBankBand.outline.slice(leftBankBand.outline.length-riverLine.samples.length).reverse();
const rightBankInner=rightBankBand.outline.slice(0,riverLine.samples.length);
assert.ok(samePath(leftBankInner,leftWaterEdge),
  "left bank must share every water boundary sample across the hex join");
assert.ok(samePath(rightBankInner,rightWaterEdge),
  "right bank must share every water boundary sample across the hex join");
for(const join of riverLine.joins){
  const index=join.index,center=riverLine.samples[index];
  assert.ok(Number.isInteger(index)&&index>=0&&index<riverLine.samples.length,
    "each hex join must map to a valid shared centerline sample");
  assert.ok(samePoint(center,join.point),
    "each join sample must coincide with the shared hex-edge point");
  assert.ok(Math.abs(Math.hypot(leftWaterEdge[index].x-center.x,leftWaterEdge[index].y-center.y)-riverProfile.waterWidth/2)<1e-6,
    "left water edge must preserve half-width at each hex join");
  assert.ok(Math.abs(Math.hypot(rightWaterEdge[index].x-center.x,rightWaterEdge[index].y-center.y)-riverProfile.waterWidth/2)<1e-6,
    "right water edge must preserve half-width at each hex join");
  assert.ok(samePoint(leftBankInner[index],leftWaterEdge[index]),
    "left bank must meet water exactly at each hex join");
  assert.ok(samePoint(rightBankInner[index],rightWaterEdge[index]),
    "right bank must meet water exactly at each hex join");
}
const variedRiverA=E.buildRiverBands(riverLine,riverProfile,{bankVariation:{amplitude:8,wavelength:90,seed:42}});
const variedRiverB=E.buildRiverBands(riverLine,riverProfile,{bankVariation:{amplitude:8,wavelength:90,seed:42}});
const variedRiverOtherSeed=E.buildRiverBands(riverLine,riverProfile,{bankVariation:{amplitude:8,wavelength:90,seed:43}});
assert.deepEqual(variedRiverA.bands,variedRiverB.bands,"same seed must produce identical natural bank contours");
assert.notDeepEqual(variedRiverA.bands[0].outline,variedRiverOtherSeed.bands[0].outline,"different seeds should vary bank contours");
assert.deepEqual(variedRiverA.bands[1].outline,riverBands.bands[1].outline,"bank variation must not move water boundaries");
assert.deepEqual(variedRiverA.bands[1].outline,riverBands.bands[1].outline,"water geometry remains unchanged");
const riverDetails=E.buildRiverDetailPlacements(riverLine,riverProfile,{seed:123,shallowSpacing:25,sandbarSpacing:35,stoneSpacing:20});
const riverDetailsAgain=E.buildRiverDetailPlacements(riverLine,riverProfile,{seed:123,shallowSpacing:25,sandbarSpacing:35,stoneSpacing:20});
assert.deepEqual(riverDetails,riverDetailsAgain,"river detail placement must be reproducible");
assert.ok(riverDetails.some(d=>d.kind==="shallow"));
assert.ok(riverDetails.some(d=>d.kind==="sandbar"));
assert.ok(riverDetails.some(d=>d.material==="river-stone-left"&&d.lateralOffset>0));
assert.ok(riverDetails.some(d=>d.material==="river-stone-right"&&d.lateralOffset<0));
assert.ok(riverDetails.filter(d=>d.kind==="shallow").every(d=>Math.abs(d.lateralOffset)<=riverProfile.waterWidth/2-8));
assert.ok(riverDetails.filter(d=>d.kind==="sandbar").every(d=>Math.abs(d.lateralOffset)<=riverProfile.waterWidth*.12));
assert.ok(riverDetails.filter(d=>d.kind==="shallow").every(d=>d.distance>=12.5));
assert.ok(riverDetails.filter(d=>d.kind==="sandbar").every(d=>d.distance>=17.5));
assert.ok(riverDetails.filter(d=>d.material.startsWith("river-stone")).every(d=>d.distance>=10));

assert.deepEqual(E.buildRiverDetailPlacements(riverLine,riverProfile,{shallowDensity:0,sandbarDensity:0,stoneDensity:0}),[]);
assert.throws(()=>E.buildRiverDetailPlacements(riverLine,riverProfile,{shallowDensity:1.2}),/密度/);

assert.throws(()=>E.buildRiverBands(riverLine,riverProfile,{bankVariation:{amplitude:31,wavelength:90}}),/岸の凹凸幅/);
assert.throws(()=>E.buildRiverBands(riverLine,riverProfile,{bankVariation:{amplitude:5,wavelength:0}}),/岸の凹凸間隔/);


const n=riverLine.samples.length;
const leftInner=riverBands.bands[0].outline.slice(n).reverse();
const waterLeft=riverBands.bands[1].outline.slice(0,n);
assert.ok(leftInner.every((point,index)=>Math.hypot(point.x-waterLeft[index].x,point.y-waterLeft[index].y)<1e-8));
const rightInner=riverBands.bands[2].outline.slice(0,n);
const waterRight=riverBands.bands[1].outline.slice(n).reverse();
assert.ok(rightInner.every((point,index)=>Math.hypot(point.x-waterRight[index].x,point.y-waterRight[index].y)<1e-8));

const asymmetricRiver=E.createRiverProfile({waterWidth:100,leftBankWidth:80,rightBankWidth:40});
const asymmetricBands=E.buildRiverBands(riverLine,asymmetricRiver);
assert.equal(asymmetricBands.totalWidth,220);
assert.throws(()=>E.createRiverProfile({waterWidth:0,leftBankWidth:60,rightBankWidth:60}),/不正/);
assert.throws(()=>E.buildRiverBands(riverLine,{editorLayer:"middle",connectionGroup:"road",waterWidth:100,leftBankWidth:60,rightBankWidth:60}),/河川専用/);

// Multi-hex river junction: water and banks are independently unified.
for(const directions of [[0,2,4],[0,1,3,4],[0,1,2,3,4,5]]){
 const branches=directions.map(direction=>{
  const first=g.neighbor(2,2,direction),second=g.neighbor(first.col,first.row,direction);
  return {direction,cells:[{...first,exitDirection:direction},{...second,exitDirection:direction}]};
 });
 const riverNetwork=E.buildRiverJunctionNetwork(g,{col:2,row:2},branches,riverProfile,{samples:48});
 assert.equal(riverNetwork.editorLayer,"middle");
 assert.equal(riverNetwork.connectionGroup,"river");
 assert.equal(riverNetwork.bankConnected,true,"river banks must form one shared junction surface");
 assert.equal(riverNetwork.waterConnected,true,"river water must form one continuous junction surface");
 assert.equal(riverNetwork.bankLoops.length,1);
 assert.equal(riverNetwork.waterLoops.length,1);
 assert.deepEqual(E.findSelfIntersections(riverNetwork.bankLoops[0],true),[],
  "river bank union must not self-intersect");
 assert.deepEqual(E.findSelfIntersections(riverNetwork.waterLoops[0],true),[],
  "river water union must not self-intersect");
 assert.deepEqual(riverNetwork.drawOrder,["bank","water"]);
 const variedNetwork=E.buildRiverJunctionNetwork(g,{col:2,row:2},branches,riverProfile,
  {samples:48,bankVariation:{amplitude:6,wavelength:90,seed:42}});
 assert.equal(variedNetwork.bankConnected,true,"natural bank variation must preserve connected bank network");
 assert.equal(variedNetwork.waterConnected,true,"natural bank variation must preserve connected water network");
 assert.deepEqual(variedNetwork.waterLoops,riverNetwork.waterLoops,"bank variation must not alter junction water geometry");
 assert.deepEqual(E.findSelfIntersections(variedNetwork.bankLoops[0],true),[],
  "varied bank union must not self-intersect");

}
// UV mesh adapter must preserve three separate material groups through 3/4/6-way junctions.
for(const directions of [[0,2,4],[0,1,3,4],[0,1,2,3,4,5]]){
 const branches=directions.map(direction=>{
  const first=g.neighbor(2,2,direction),second=g.neighbor(first.col,first.row,direction);
  return {direction,cells:[{...first,exitDirection:direction},{...second,exitDirection:direction}]};
 });
 const textured=E.buildRiverJunctionTexturedMeshes(g,{col:2,row:2},branches,riverProfile,{samples:48,miterLimit:2});
 assert.equal(textured.branchMeshes.length,directions.length);
 assert.equal(textured.leftBankConnected,true,"left bank UV groups must connect at junction");
 assert.equal(textured.rightBankConnected,true,"right bank UV groups must connect at junction");
 assert.equal(textured.waterConnected,true,"water UV groups must connect at junction");
 for(const loop of [...textured.leftBankLoops,...textured.rightBankLoops,...textured.waterLoops])
  assert.deepEqual(E.findSelfIntersections(loop,true),[],"textured junction loop must not self-intersect");
}
assert.throws(()=>E.buildRiverJunctionNetwork(g,{col:2,row:2},networkBranches,
 {editorLayer:"middle",connectionGroup:"road",totalWidth:220}),/河川専用/);



const curvedShore=Array.from({length:64},(_,i)=>({x:1100+250*Math.cos(i*Math.PI*2/64),y:296+210*Math.sin(i*Math.PI*2/64)}));
const clippedSample=E.clipPolygonToConvexPolygon(
 [{x:900,y:250},{x:1300,y:250},{x:1300,y:350},{x:900,y:350}],curvedShore);
assert.ok(clippedSample.length>=3,"polygon should intersect curved waterbody");
const shoreCross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
const shoreSign=Math.sign(shoreCross(curvedShore[0],curvedShore[1],curvedShore[2]));
assert.ok(clippedSample.every(p=>curvedShore.every((a,i)=>shoreSign*shoreCross(a,curvedShore[(i+1)%curvedShore.length],p)>=-1e-6)),
 "all clipped vertices must remain inside the curved waterbody");

const seaMouth=E.buildRiverMouthTransition(riverLine,riverProfile,{waterBody:"sea",mouthLength:150,expansion:1.8});
const lakeMouth=E.buildRiverMouthTransition(riverLine,riverProfile,{waterBody:"lake",mouthLength:120,expansion:1.4});
assert.equal(seaMouth.editorLayer,"middle");
assert.equal(seaMouth.connectionGroup,"river");
assert.equal(seaMouth.waterBody,"sea");
assert.equal(lakeMouth.waterBody,"lake");
assert.equal(seaMouth.waterPolygon.length,4);
assert.equal(seaMouth.shallowZones.length,2);
assert.equal(seaMouth.leftBankPolygon.length,4);
assert.equal(seaMouth.rightBankPolygon.length,4);

const clippedMouth=E.buildRiverMouthTransition(riverLine,riverProfile,
 {waterBody:"sea",mouthLength:150,expansion:1.8,waterbodyPolygon:curvedShore});
assert.equal(clippedMouth.clippedToWaterbody,true);
assert.ok(clippedMouth.waterPolygon.length>=3);
assert.ok(clippedMouth.waterPolygon.every(p=>curvedShore.every((a,i)=>
 shoreSign*shoreCross(a,curvedShore[(i+1)%curvedShore.length],p)>=-1e-6)));
assert.equal(clippedMouth.shorelineReached,true,"the bank terminator must report a detected shoreline crossing");
assert.equal(clippedMouth.waterUnionConnected,true,"river mouth water bridge and waterbody fragments must form one external boundary");
assert.equal(clippedMouth.continuousWaterConnected,true,"river channel and mouth must share one continuous water boundary");
assert.equal(clippedMouth.continuousBankConnected.left,true,"left river bank and mouth bank must form one boundary");
assert.equal(clippedMouth.continuousBankConnected.right,true,"right river bank and mouth bank must form one boundary");
assert.equal(clippedMouth.bankUnionComponentCount,clippedMouth.bankPolygons.length,"bank component count must match the non-degenerate shoreline bank strips");
assert.equal(clippedMouth.bankUnionLoops.length,clippedMouth.bankPolygons.length,"each non-degenerate bank strip must retain its independent closed boundary");
assert.ok(clippedMouth.bankLength<150,"river banks must stop at the shoreline rather than extend into the waterbody");
assert.ok(clippedMouth.bankLength>=0,"shoreline bank length should be non-negative");
assert.ok(Math.hypot(clippedMouth.bankEnd.x-clippedMouth.riverEnd.x,clippedMouth.bankEnd.y-clippedMouth.riverEnd.y)-clippedMouth.bankLength<1e-7,
 "bank length must match the measured river-axis distance to shore");
assert.ok(clippedMouth.leftBankPolygon.concat(clippedMouth.rightBankPolygon).every(p=>
 !curvedShore.every((a,i)=>shoreSign*shoreCross(a,curvedShore[(i+1)%curvedShore.length],p)>=-1e-5)),
 "bank endpoints should remain on the land side of the shoreline");

assert.ok(Math.abs(Math.hypot(seaMouth.mouthEnd.x-seaMouth.riverEnd.x,seaMouth.mouthEnd.y-seaMouth.riverEnd.y)-150)<1e-8);
assert.ok(Math.hypot(seaMouth.waterPolygon[1].x-seaMouth.waterPolygon[2].x,seaMouth.waterPolygon[1].y-seaMouth.waterPolygon[2].y)>
 Math.hypot(seaMouth.waterPolygon[0].x-seaMouth.waterPolygon[3].x,seaMouth.waterPolygon[0].y-seaMouth.waterPolygon[3].y),
 "river mouth should flare into the sea or lake");
assert.throws(()=>E.buildRiverMouthTransition(riverLine,riverProfile,{waterBody:"ocean"}),/sea または lake/);
assert.throws(()=>E.buildRiverMouthTransition(riverLine,riverProfile,{mouthLength:0}),/正の数値/);
assert.throws(()=>E.buildRiverMouthTransition(riverLine,riverProfile,{expansion:3.5}),/1〜3/);
const noLeftBank=E.createRiverProfile({waterWidth:90,leftBankWidth:0,rightBankWidth:35});
const oneBankMouth=E.buildRiverMouthTransition(riverLine,noLeftBank,{waterBody:"lake"});
assert.deepEqual(oneBankMouth.leftBankPolygon,[]);
assert.equal(oneBankMouth.rightBankPolygon.length,4);


const deltaSea=E.buildRiverDeltaTransition(riverLine,riverProfile,{waterBody:"sea",mouthLength:220,spread:180,distributaries:3});
const deltaLake=E.buildRiverDeltaTransition(riverLine,riverProfile,{waterBody:"lake",mouthLength:180,spread:140,distributaries:2});
assert.equal(deltaSea.waterBody,"sea");
assert.equal(deltaLake.waterBody,"lake");
assert.equal(deltaSea.distributaries.length,3);
assert.equal(deltaSea.sandbars.length,2);
assert.equal(deltaSea.shallowZones.length,6);
assert.ok(deltaSea.rootTransition.length>20,"delta root should use a smooth shared water transition");
assert.ok(new Set(deltaSea.distributaries.map(c=>c.centerline[0].x.toFixed(4)+","+c.centerline[0].y.toFixed(4))).size===3,
 "distributary roots should gently fan apart instead of sharing one angular point");
assert.ok(deltaSea.distributaries.every(c=>c.outline.length===66&&c.startWidth>c.endWidth));
assert.ok(deltaSea.distributaries[0].offset<0&&deltaSea.distributaries[2].offset>0,
 "distributaries should fan to both sides of the main flow");
assert.ok(deltaSea.sandbars.every(poly=>poly.length>8),"sandbars should follow the curved gap between distributary channels");
assert.ok(deltaSea.continuousWaterLoops.length>=1,
 "incoming river, shared delta root and distributaries must expose external water boundaries");
assert.ok(deltaSea.continuousWaterLoops.every(loop=>E.findSelfIntersections(loop,true).length===0),
 "each unified delta water boundary must not self-intersect");
assert.equal(deltaSea.continuousWaterConnected,deltaSea.continuousWaterLoops.length===1,
 "delta water connectivity flag must match the actual number of external loops");
assert.ok(deltaSea.continuousSandbarLoops.length>=1,
 "sandbar material must expose unified external boundaries");
assert.ok(deltaSea.shallowZones.every(poly=>Math.abs(poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p.x*q.y-q.x*p.y;},0))>1e-8),
 "each shallow-water strip must have measurable area rather than a degenerate line");
assert.ok(deltaSea.continuousShallowLoops.length>=1,
 "shallow-water material must expose unified external boundaries");
assert.ok(deltaSea.continuousSandbarLoops.every(loop=>E.findSelfIntersections(loop,true).length===0),
 "unified sandbar boundaries must not self-intersect");
assert.ok(deltaSea.continuousShallowLoops.every(loop=>E.findSelfIntersections(loop,true).length===0),
 "unified shallow-water boundaries must not self-intersect");
assert.throws(()=>E.buildRiverDeltaTransition(riverLine,riverProfile,{distributaries:1}),/分流数/);
assert.throws(()=>E.buildRiverDeltaTransition(riverLine,riverProfile,{spread:10}),/三角州の広がり/);
assert.throws(()=>E.buildRiverDeltaTransition(riverLine,riverProfile,{waterBody:"pond"}),/sea または lake/);

const clippedDelta=E.buildRiverDeltaTransition(riverLine,riverProfile,
 {waterBody:"sea",mouthLength:220,spread:180,distributaries:3,waterbodyPolygon:curvedShore});
assert.equal(clippedDelta.clippedToWaterbody,true);
assert.ok(clippedDelta.rootTransition.length>=3,"shared delta root must remain after shoreline clipping");
assert.ok(clippedDelta.distributaries.every(ch=>ch.outline.length===0||ch.outline.every(p=>
 curvedShore.every((a,i)=>shoreSign*shoreCross(a,curvedShore[(i+1)%curvedShore.length],p)>=-1e-6))));
assert.throws(()=>E.clipPolygonToConvexPolygon([{x:0,y:0},{x:1,y:0},{x:0,y:1}],
 [{x:0,y:0},{x:2,y:0},{x:1,y:1},{x:2,y:2},{x:0,y:2}]),/凸形状/);


// Concave shoreline / inlet clipping: a C-shaped waterbody intersects a
// horizontal subject strip in two disconnected components. Both must survive.
const concaveBay=[{x:0,y:0},{x:10,y:0},{x:10,y:3},{x:3,y:3},{x:3,y:7},{x:10,y:7},{x:10,y:10},{x:0,y:10}];
const acrossBay=[{x:5,y:2},{x:12,y:2},{x:12,y:8},{x:5,y:8}];
const bayPieces=E.clipPolygonToPolygon(acrossBay,concaveBay);
assert.ok(bayPieces.length>=2,"concave inlet clipping must preserve separate intersection fragments");
assert.ok(bayPieces.every(loop=>loop.length>=3&&E.findSelfIntersections(loop,true).length===0),
 "concave clipping outputs must be valid non-self-intersecting loops");
const bayInside=(p)=>{
 const x=p.x,y=p.y;
 return x>=-1e-7&&x<=10+1e-7&&y>=-1e-7&&y<=10+1e-7&&!(x>3+1e-7&&x<10-1e-7&&y>3+1e-7&&y<7-1e-7);
};
assert.ok(bayPieces.flat().every(bayInside),"every concave clipping vertex must remain inside the bay polygon");
const polygonArea=poly=>Math.abs(poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p.x*q.y-q.x*p.y;},0))/2;
assert.ok(Math.abs(bayPieces.reduce((sum,poly)=>sum+polygonArea(poly),0)-10)<1e-6,
 "concave clipping fragments must preserve the exact intersected area");
assert.throws(()=>E.clipPolygonToPolygon(acrossBay,[{x:0,y:0},{x:10,y:10},{x:0,y:10},{x:10,y:0}]),/自己交差/);

// Regression: reversing shoreline winding must not change concave clipping.
const reversedBay=[...concaveBay].reverse();
const reversedPieces=E.clipPolygonToPolygon(acrossBay,reversedBay);
assert.ok(Math.abs(reversedPieces.reduce((sum,poly)=>sum+polygonArea(poly),0)-10)<1e-6,
 "reversed concave shoreline winding must preserve the exact intersection area");
assert.ok(reversedPieces.flat().every(bayInside),"reversed-winding fragments must remain inside the bay");

// Regression: a narrow inlet throat must retain both separated water pockets.
const narrowBay=[{x:0,y:0},{x:12,y:0},{x:12,y:4.6},{x:2.5,y:4.6},
 {x:2.5,y:5.4},{x:12,y:5.4},{x:12,y:10},{x:0,y:10}];
const narrowStrip=[{x:4,y:4},{x:13,y:4},{x:13,y:6},{x:4,y:6}];
const narrowPieces=E.clipPolygonToPolygon(narrowStrip,narrowBay);
assert.ok(narrowPieces.length>=2,"narrow inlet throat must preserve separated water pockets");
assert.ok(narrowPieces.every(poly=>poly.length>=3&&E.findSelfIntersections(poly,true).length===0),
 "narrow inlet fragments must remain valid simple polygons");
const narrowInside=p=>p.x>=-1e-7&&p.x<=12+1e-7&&p.y>=-1e-7&&p.y<=10+1e-7&&
 !(p.x>2.5+1e-7&&p.x<12-1e-7&&p.y>4.6+1e-7&&p.y<5.4-1e-7);
assert.ok(narrowPieces.flat().every(narrowInside),"narrow inlet fragments must stay inside the waterbody");

// Regression: two sharp shoreline notches must split one crossing strip into
// three independent water fragments without dropping the middle channel.
const multiNotchBay=[{x:0,y:0},{x:12,y:0},{x:12,y:10},{x:9,y:10},
 {x:9,y:4},{x:7,y:4},{x:7,y:10},{x:5,y:10},{x:5,y:4},
 {x:3,y:4},{x:3,y:10},{x:0,y:10}];
const multiNotchStrip=[{x:-1,y:6},{x:13,y:6},{x:13,y:8},{x:-1,y:8}];
const multiNotchPieces=E.clipPolygonToPolygon(multiNotchStrip,multiNotchBay);
assert.ok(multiNotchPieces.length>=3,"two sharp shoreline notches must preserve three separate water fragments");
assert.ok(multiNotchPieces.every(poly=>poly.length>=3&&E.findSelfIntersections(poly,true).length===0),
 "multi-notch fragments must remain simple polygons");
const multiNotchInside=p=>p.x>=-1e-7&&p.x<=12+1e-7&&p.y>=-1e-7&&p.y<=10+1e-7&&
 !(p.x>3+1e-7&&p.x<5-1e-7&&p.y>4+1e-7)&&
 !(p.x>7+1e-7&&p.x<9-1e-7&&p.y>4+1e-7);
assert.ok(multiNotchPieces.flat().every(multiNotchInside),"multi-notch fragments must remain inside the waterbody");
assert.ok(Math.abs(multiNotchPieces.reduce((sum,poly)=>sum+polygonArea(poly),0)-16)<1e-6,
 "multi-notch clipping must preserve all three fragment areas");
const reversedNotchPieces=E.clipPolygonToPolygon(multiNotchStrip,[...multiNotchBay].reverse());
assert.ok(reversedNotchPieces.length>=3,"reversed multi-notch shoreline must retain all three fragments");
assert.ok(Math.abs(reversedNotchPieces.reduce((sum,poly)=>sum+polygonArea(poly),0)-16)<1e-6,
 "reversed multi-notch shoreline must preserve intersection area");

// A pointed headland creates a steep, acute shoreline corner. The crossing
// strip must be clipped into two clean components on either side of the tip.
const pointedBay=[{x:0,y:0},{x:12,y:0},{x:12,y:10},{x:8,y:10},
 {x:6,y:2},{x:4,y:10},{x:0,y:10}];
const pointedStrip=[{x:0,y:4},{x:12,y:4},{x:12,y:6},{x:0,y:6}];
const pointedPieces=E.clipPolygonToPolygon(pointedStrip,pointedBay);
assert.ok(pointedPieces.length>=2,"acute headland must separate the crossing water strip");
assert.ok(pointedPieces.every(poly=>poly.length>=3&&E.findSelfIntersections(poly,true).length===0),
 "acute shoreline fragments must remain simple polygons");

assert.ok(Math.abs(narrowPieces.reduce((sum,poly)=>sum+polygonArea(poly),0 )-9.6)<1e-6,
 "narrow inlet clipping must preserve the expected 9.6 area");

// A second concave outline with reversed winding must also stop the river banks
// at the first actual shoreline crossing and preserve the landward water bridge.
const reversedMouth=E.buildRiverMouthTransition([{x:6,y:5},{x:4,y:5}],
 {editorLayer:"middle",connectionGroup:"river",waterWidth:8,leftBankWidth:2,rightBankWidth:2,totalWidth:12},
 {waterBody:"sea",mouthLength:8,expansion:1.8,waterbodyPolygon:reversedBay});
assert.equal(reversedMouth.shorelineReached,true,"reversed shoreline winding must still detect the shore");
assert.ok(Math.abs(reversedMouth.bankLength-1)<1e-5,"reversed shoreline winding must stop both banks at the shore");
assert.equal(reversedMouth.waterBridge.length,4,"reversed shoreline winding must preserve the river-water bridge");
assert.ok(reversedMouth.waterBodyPolygons.flat().every(bayInside),"reversed shoreline water fragments must stay in the bay");


// Integrate the concave bay with the river-mouth and delta generators.
const concaveRiverLine=[{x:6,y:5},{x:4,y:5}];
const concaveMouth=E.buildRiverMouthTransition(concaveRiverLine,
 {editorLayer:"middle",connectionGroup:"river",waterWidth:8,leftBankWidth:2,rightBankWidth:2,totalWidth:12},
 {waterBody:"sea",mouthLength:8,expansion:1.8,waterbodyPolygon:concaveBay});
assert.equal(concaveMouth.clippedToWaterbody,true);
assert.equal(concaveMouth.shorelineReached,true,"concave shoreline crossing must stop the river banks");
assert.ok(Math.abs(concaveMouth.bankLength-1)<1e-5,"mouth banks must stop at the concave inlet shoreline");
assert.ok(concaveMouth.waterPolygons.length>=1,"concave mouth must expose all clipped water fragments");
assert.ok(concaveMouth.waterBodyPolygons.flat().every(bayInside),"all clipped concave mouth water fragments must stay inside the bay");
assert.equal(concaveMouth.waterBridge.length,4,"river-mouth water must bridge the river end to the shoreline");
assert.ok(Math.hypot(concaveMouth.waterBridge[0].x-concaveMouth.riverEnd.x,concaveMouth.waterBridge[0].y-concaveMouth.riverEnd.y)>0,
 "the mouth bridge must include a landward connection to the river");
assert.ok(concaveMouth.shallowZones.flat().every(bayInside),"all concave mouth shallow fragments must stay inside the bay");

const concaveDelta=E.buildRiverDeltaTransition(concaveRiverLine,
 {editorLayer:"middle",connectionGroup:"river",waterWidth:8,leftBankWidth:2,rightBankWidth:2,totalWidth:12},
 {waterBody:"sea",mouthLength:8,spread:8,distributaries:3,waterbodyPolygon:concaveBay});
assert.equal(concaveDelta.clippedToWaterbody,true);
assert.ok(concaveDelta.rootTransitions.length>=1,"concave delta root must retain all clipped fragments");
assert.ok(concaveDelta.rootTransitions.flat().every(bayInside),"concave delta root fragments must stay inside the bay");
assert.equal(concaveDelta.rootConnection.length,4,"delta root must bridge the incoming river to the shoreline");
assert.ok(concaveDelta.distributaries.every(ch=>ch.outlines.length>=1),"each surviving distributary must expose all clipped fragments");
assert.ok(concaveDelta.distributaries.flatMap(ch=>ch.outlines).flat().every(bayInside),"concave distributary fragments must stay inside the bay");
assert.ok(concaveDelta.sandbars.flat().every(bayInside),"concave sandbar fragments must stay inside the bay");
assert.ok(concaveDelta.shallowZones.flat().every(bayInside),"concave delta shallow fragments must stay inside the bay");




// Integration: the river mouth must stop its banks at the first inlet shore
// while retaining every disconnected water fragment inside the multi-notch bay.
const multiNotchRiverLine=[{x:-2,y:7},{x:-1,y:7}];
const multiNotchProfile=E.createRiverProfile({waterWidth:1.2,leftBankWidth:.55,rightBankWidth:.55});
const multiNotchMouth=E.buildRiverMouthTransition(multiNotchRiverLine,multiNotchProfile,
 {waterBody:"sea",mouthLength:12,expansion:1.5,waterbodyPolygon:multiNotchBay});
assert.equal(multiNotchMouth.shorelineReached,true,"multi-notch river mouth must detect the first shoreline");
assert.ok(Math.abs(multiNotchMouth.bankLength-1)<1e-5,"multi-notch banks must stop at the first shoreline crossing");
assert.ok(multiNotchMouth.waterBodyPolygons.length>=3,"multi-notch river mouth must preserve all separated water pockets");
assert.ok(multiNotchMouth.waterBodyPolygons.flat().every(multiNotchInside),"multi-notch mouth water must stay inside the bay");
assert.ok(multiNotchMouth.shallowZones.flat().every(multiNotchInside),"multi-notch mouth shallows must stay inside the bay");
assert.equal(multiNotchMouth.waterBridge.length,4,"multi-notch mouth must connect landward river water to the first shore");

// Integration: delta branches, sandbars and shallows must all clip against
// the same multi-notch shoreline without losing every distributary.
const multiNotchDelta=E.buildRiverDeltaTransition(multiNotchRiverLine,multiNotchProfile,
 {waterBody:"sea",mouthLength:12,spread:4,distributaries:3,waterbodyPolygon:multiNotchBay});
assert.equal(multiNotchDelta.clippedToWaterbody,true);
assert.ok(multiNotchDelta.distributaries.length>=2,"multi-notch delta must retain at least two distributaries");
assert.ok(multiNotchDelta.distributaries.every(ch=>ch.outlines.length>=1),"every retained multi-notch distributary must expose clipped fragments");
assert.ok(multiNotchDelta.distributaries.flatMap(ch=>ch.outlines).flat().every(multiNotchInside),
 "multi-notch distributary fragments must remain inside the waterbody");
assert.ok(multiNotchDelta.rootTransitions.flat().every(multiNotchInside),"multi-notch delta root fragments must remain inside the waterbody");
assert.ok(multiNotchDelta.sandbars.flat().every(multiNotchInside),"multi-notch sandbars must remain inside the waterbody");
assert.ok(multiNotchDelta.shallowZones.flat().every(multiNotchInside),"multi-notch delta shallows must remain inside the waterbody");
assert.equal(multiNotchDelta.rootConnection.length,4,"multi-notch delta root must connect to the first shoreline");

// Distributary spacing QA: compare paired centerline samples after the shared
// root fan. Adjacent channels must not collapse onto one centerline in the
// downstream half of the delta, even after concave-waterbody clipping.
function pointSegmentDistance(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;
  if(len2<1e-12)return Math.hypot(p.x-a.x,p.y-a.y);
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len2));
  return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
}
function sampledLineDistance(a,b,startFraction=.5){
  const startA=Math.floor((a.length-1)*startFraction),startB=Math.floor((b.length-1)*startFraction);
  let min=Infinity;
  for(let i=startA;i<a.length;i++){
    const p=a[i];
    for(let j=startB;j<b.length-1;j++)min=Math.min(min,pointSegmentDistance(p,b[j],b[j+1]));
  }
  for(let i=startB;i<b.length;i++){
    const p=b[i];
    for(let j=startA;j<a.length-1;j++)min=Math.min(min,pointSegmentDistance(p,a[j],a[j+1]));
  }
  return min;
}
for(let i=0;i<multiNotchDelta.distributaries.length;i++){
  for(let j=i+1;j<multiNotchDelta.distributaries.length;j++){
    const a=multiNotchDelta.distributaries[i],b=multiNotchDelta.distributaries[j];
    const gap=sampledLineDistance(a.centerline,b.centerline,.5);
    assert.ok(gap>multiNotchDelta.distributaries[i].startWidth*.55,
      "downstream distributary centerlines must retain visible separation; measured "+gap);
  }
}
assert.ok(multiNotchDelta.distributaries.every(ch=>ch.centerline.length>=20),
  "clipped distributaries must retain enough centerline samples for continuous drawing");

// Polygon-area QA: the shared fan root is intentionally allowed to overlap
// slightly while the channels merge into one mouth. Beyond the fan, channel
// polygons must remain separate by positive-area intersection testing.
const triangulateForArea=poly=>{
  const pts=poly.filter((p,i)=>i===0||Math.hypot(p.x-poly[i-1].x,p.y-poly[i-1].y)>1e-8);
  if(pts.length>2&&Math.hypot(pts[0].x-pts.at(-1).x,pts[0].y-pts.at(-1).y)<1e-8)pts.pop();
  let signed=pts.reduce((sum,p,i)=>{const q=pts[(i+1)%pts.length];return sum+p.x*q.y-q.x*p.y;},0);
  const orientation=Math.sign(signed),indices=pts.map((_,i)=>i),triangles=[];
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const inTri=(p,a,b,c)=>orientation*cross(a,b,p)>=-1e-8&&orientation*cross(b,c,p)>=-1e-8&&orientation*cross(c,a,p)>=-1e-8;
  let guard=0;
  while(indices.length>3&&guard++<pts.length*pts.length){
    let ear=-1;
    for(let k=0;k<indices.length;k++){
      const ia=indices[(k+indices.length-1)%indices.length],ib=indices[k],ic=indices[(k+1)%indices.length];
      const a=pts[ia],b=pts[ib],c=pts[ic];
      if(orientation*cross(a,b,c)<=1e-9)continue;
      if(indices.some(ix=>ix!==ia&&ix!==ib&&ix!==ic&&inTri(pts[ix],a,b,c)))continue;
      triangles.push([a,b,c]);ear=k;break;
    }
    if(ear<0)throw new Error("overlap QA could not triangulate a polygon");
    indices.splice(ear,1);
  }
  if(indices.length===3)triangles.push(indices.map(i=>pts[i]));
  return triangles;
};
const intersectionArea=(a,b)=>{
  const ta=triangulateForArea(a),tb=triangulateForArea(b);
  let area=0;
  for(const x of ta)for(const y of tb){
    const clipped=E.clipPolygonToConvexPolygon(x,y);
    if(clipped.length>=3)area+=polygonArea(clipped);
  }
  return area;
};
// Riverbank / water seam QA: both bank tips must meet the exact shoreline
// cross-section used by the landward water bridge, with no positive-area
// intrusion into the sea fragments and no unconnected endpoint.
const bankTipDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
assert.equal(multiNotchMouth.leftBankPolygon.length,4,"left bank must have a complete shoreline end");
assert.equal(multiNotchMouth.rightBankPolygon.length,4,"right bank must have a complete shoreline end");
const expectedShoreLeft=multiNotchMouth.waterBridge[1];
const expectedShoreRight=multiNotchMouth.waterBridge[2];
assert.ok(bankTipDistance(multiNotchMouth.leftBankPolygon[2],expectedShoreLeft)<1e-6,
  "left bank must meet the water bridge exactly at shoreline");
assert.ok(bankTipDistance(multiNotchMouth.rightBankPolygon[1],expectedShoreRight)<1e-6,
  "right bank must meet the water bridge exactly at shoreline");
for(const [label,bank] of [["left",multiNotchMouth.leftBankPolygon],["right",multiNotchMouth.rightBankPolygon]]){
  assert.equal(E.findSelfIntersections(bank,true).length,0,label+" bank must remain a simple polygon");
  for(const seaFragment of multiNotchMouth.waterBodyPolygons){
    const overlap=intersectionArea(bank,seaFragment);
    assert.ok(overlap<1e-5,label+" bank must not cover sea water; measured area "+overlap);
  }
}
const downstreamFragments=multiNotchDelta.distributaries.map(channel=>{
  const from=Math.floor(channel.centerline.length*.5);
  const downstream=channel.leftEdge.slice(from).concat(channel.rightEdge.slice(from).reverse());
  return E.clipPolygonToPolygon(downstream,multiNotchBay);
});
for(let i=0;i<downstreamFragments.length;i++){
  for(let j=i+1;j<downstreamFragments.length;j++){
    for(const pa of downstreamFragments[i])for(const pb of downstreamFragments[j]){
      const overlap=intersectionArea(pa,pb);
      assert.ok(overlap<1e-5,"downstream distributary polygons must not overlap; measured area "+overlap);
    }
  }
}
// Sandbars are placed between channel edges. A tiny numerical sliver is
// tolerated at shared boundaries, but broad overlap or crossing is rejected.
for(let i=0;i<multiNotchDelta.sandbars.length;i++){
  const sandbar=multiNotchDelta.sandbars[i];
  assert.ok(E.findSelfIntersections(sandbar,true).length===0,"sandbar "+i+" must remain a simple polygon");
  for(const channel of multiNotchDelta.distributaries){
    for(const outline of channel.outlines){
      const overlap=intersectionArea(sandbar,outline);
      assert.ok(overlap<1e-5,"sandbar "+i+" overlaps distributary "+channel.index+" by area "+overlap);
    }
  }
  for(let j=i+1;j<multiNotchDelta.sandbars.length;j++){
    const overlap=intersectionArea(sandbar,multiNotchDelta.sandbars[j]);
    assert.ok(overlap<1e-5,"sandbars must not overlap one another; measured area "+overlap);
  }
}






// Seam QA: each bank must share its complete inner edge with the landward
// water bridge, not merely touch it at the shoreline tip. This catches a
// wedge-shaped gap between the bank strip and river water.
const assertSharedEdge=(bank,a,b,label)=>{
  const has=(p,q)=>bank.some((v,i)=>{
    const n=bank[(i+1)%bank.length];
    return bankTipDistance(v,p)<1e-6&&bankTipDistance(n,q)<1e-6;
  })||bank.some((v,i)=>{
    const n=bank[(i+1)%bank.length];
    return bankTipDistance(v,q)<1e-6&&bankTipDistance(n,p)<1e-6;
  });
  assert.ok(has(a,b),label+" must share the full water-bridge edge");
};
assertSharedEdge(multiNotchMouth.leftBankPolygon,multiNotchMouth.waterBridge[0],
  multiNotchMouth.waterBridge[1],"left bank / river-water seam");
assertSharedEdge(multiNotchMouth.rightBankPolygon,multiNotchMouth.waterBridge[2],
  multiNotchMouth.waterBridge[3],"right bank / river-water seam");
for(const [label,bank] of [["left",multiNotchMouth.leftBankPolygon],["right",multiNotchMouth.rightBankPolygon]]){
  const seamOverlap=intersectionArea(bank,multiNotchMouth.waterBridge);
  assert.ok(seamOverlap<1e-5,label+" bank must meet bridge without area overlap; measured "+seamOverlap);
}

// Acute shoreline regression: a river approaching the vertical wall of a
// concave inlet must retain exact bank-to-bridge seams at the first crossing.
const acuteMouth=E.buildRiverMouthTransition([{x:12,y:2},{x:11,y:2}],
  {editorLayer:"middle",connectionGroup:"river",waterWidth:2,leftBankWidth:1,rightBankWidth:1,totalWidth:4},
  {waterBody:"sea",mouthLength:8,expansion:1.8,waterbodyPolygon:concaveBay});
assert.equal(acuteMouth.shorelineReached,true,"acute inlet mouth must reach the shoreline");
assert.ok(acuteMouth.bankLength>0.5,"acute inlet test must begin on land and cross a measurable shoreline distance");
assert.equal(acuteMouth.waterBridge.length,4,"acute inlet must retain the landward water bridge");
assertSharedEdge(acuteMouth.leftBankPolygon,acuteMouth.waterBridge[0],acuteMouth.waterBridge[1],
  "acute left bank / river-water seam");
assertSharedEdge(acuteMouth.rightBankPolygon,acuteMouth.waterBridge[2],acuteMouth.waterBridge[3],
  "acute right bank / river-water seam");

// Shoreline-to-waterbody and shallow-water QA. The landward bridge must meet
// at least one clipped sea fragment along the shoreline edge without area overlap.
const acuteShoreA=acuteMouth.waterBridge[1],acuteShoreB=acuteMouth.waterBridge[2];
const fragmentsCoverSegment=(polygons,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy,len=Math.sqrt(len2),intervals=[];
  for(const poly of polygons)for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length];
    const distance=(v)=>Math.abs(dx*(v.y-a.y)-dy*(v.x-a.x))/len;
    if(distance(p)>1e-6||distance(q)>1e-6)continue;
    const t1=((p.x-a.x)*dx+(p.y-a.y)*dy)/len2;
    const t2=((q.x-a.x)*dx+(q.y-a.y)*dy)/len2;
    const lo=Math.max(0,Math.min(t1,t2)),hi=Math.min(1,Math.max(t1,t2));
    if(hi-lo>1e-8)intervals.push([lo,hi]);
  }
  intervals.sort((x,y)=>x[0]-y[0]);
  let covered=0;
  for(const [lo,hi] of intervals){if(lo>covered+1e-6)return false;covered=Math.max(covered,hi);if(covered>=1-1e-6)return true;}
  return false;
};
assert.ok(fragmentsCoverSegment(acuteMouth.waterBodyPolygons,acuteShoreA,acuteShoreB),
  "clipped sea fragments together must cover the complete shoreline edge of the landward bridge");
for(const seaFragment of acuteMouth.waterBodyPolygons){
  assert.ok(intersectionArea(acuteMouth.waterBridge,seaFragment)<1e-5,
    "landward bridge must touch clipped sea fragments without area overlap");
}
for(let i=0;i<acuteMouth.shallowZones.length;i++){
  const shallow=acuteMouth.shallowZones[i];
  assert.ok(shallow.length>=3,"clipped shallow-water zone "+i+" must remain a valid polygon");
  assert.deepEqual(E.findSelfIntersections(shallow,true),[],
    "clipped shallow-water zone "+i+" must not self-intersect");
  assert.ok(shallow.every(bayInside),
    "shallow-water zone "+i+" must remain inside the concave waterbody");
  assert.ok(intersectionArea(shallow,acuteMouth.waterBridge)<1e-5,
    "shallow-water zone "+i+" must not overlap the landward river bridge");
  for(const bank of [acuteMouth.leftBankPolygon,acuteMouth.rightBankPolygon]){
    if(bank.length) assert.ok(intersectionArea(shallow,bank)<1e-5,
      "shallow-water zone "+i+" must not overlap a river bank");
  }
}


// Boundary-union seam QA: two edge-sharing water polygons must become one
// external outline with the shared internal edge removed.
const touchingA=[{x:0,y:0},{x:4,y:0},{x:4,y:4},{x:0,y:4}];
const touchingB=[{x:4,y:0},{x:8,y:0},{x:8,y:4},{x:4,y:4}];
const touchingUnion=E.polygonUnionBoundary([touchingA,touchingB]);
assert.equal(touchingUnion.length,1,"edge-sharing water polygons must union to one loop");
assert.equal(touchingUnion[0].length,6,"shared internal seam must be removed from the outer boundary");
assert.ok(!touchingUnion[0].some((p,j)=>p.x===4&&touchingUnion[0][(j+1)%touchingUnion[0].length].x===4&&p.y!==touchingUnion[0][(j+1)%touchingUnion[0].length].y),
 "union boundary must not retain the shared vertical edge");

// Regression coverage for separately shaped open-sea and enclosed-lake coasts (shoreline search and QA-report regression).
// Distinct sea / lake shoreline profiles: both must receive a continuous
// landward bridge whose full shoreline edge remains close to the curved coast.
const shorelineDistance=(p,poly)=>{
 let best=Infinity;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
  const t=den?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den)):0;
  best=Math.min(best,Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy)));
 }
 return best;
};
for(const coast of [
 {kind:"sea",halfWidth:100,sagitta:10,far:90},
 {kind:"lake",halfWidth:60,sagitta:25,far:65}
]){
 const shore=[];
 for(let i=0;i<=64;i++){
  const y=-coast.halfWidth+2*coast.halfWidth*i/64;
  const x=5+coast.sagitta*(1-(y/coast.halfWidth)**2);
  shore.push({x,y});
 }
 shore.push({x:coast.far,y:coast.halfWidth},{x:coast.far,y:-coast.halfWidth});
 const mouth=E.buildRiverMouthTransition([{x:-10,y:0},{x:0,y:0}],
  {editorLayer:"middle",connectionGroup:"river",waterWidth:40,leftBankWidth:8,rightBankWidth:8,totalWidth:56},
  {waterBody:coast.kind,mouthLength:40,expansion:1.8,waterbodyPolygon:shore});
 assert.equal(mouth.shorelineReached,true,coast.kind+" river mouth must reach its distinct coast");
 assert.equal(mouth.waterBridge.length,4,coast.kind+" must retain the landward water bridge");
 assert.ok(mouth.waterBodyPolygons.length>0,coast.kind+" must create waterbody intersection fragments");
 const a=mouth.waterBridge[1],b=mouth.waterBridge[2];
 const deviations=Array.from({length:17},(_,i)=>{
  const t=i/16,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  return shorelineDistance(p,shore);
 });
 assert.ok(Math.max(...deviations)<5,coast.kind+" full bridge shoreline edge must fit coast within 5 logical px; max="+Math.max(...deviations));
 assert.ok(mouth.waterPolygons.length>=2,coast.kind+" must retain landward bridge and waterbody fragments");
  const mouthProfile=E.createRiverProfile({waterWidth:40,leftBankWidth:8,rightBankWidth:8});
  const mouthAdapter=E.buildRiverMouthTextureAdapter([{x:-10,y:0},{x:0,y:0}],mouthProfile,
   {waterBody:coast.kind,mouthLength:40,expansion:1.8,waterbodyPolygon:shore});
  assert.equal(mouthAdapter.connectionGroup,"river");
  assert.equal(mouthAdapter.shorelineReached,true,coast.kind+" texture adapter must retain shoreline result");
  assert.ok(mouthAdapter.water.bridgePolygons.length===1,coast.kind+" adapter must expose the shoreline bridge");
  assert.ok(mouthAdapter.water.bodyPolygons.length>0,coast.kind+" adapter must expose clipped waterbody polygons");
  assert.equal(mouthAdapter.leftBank.connected,true,coast.kind+" left bank must remain continuous");
  assert.equal(mouthAdapter.rightBank.connected,true,coast.kind+" right bank must remain continuous");
  assert.equal(mouthAdapter.water.connected,true,coast.kind+" water must remain continuous");
  assert.equal(mouthAdapter.water.approach.connectionGroup,"river");
  assert.equal(mouthAdapter.leftBank.approach.connectionGroup,"river");
}

// UV texture-ribbon mesh QA: preserve road texture aspect ratio, constant
// straight width, monotonic distance coordinates and bounded curve miters.
const straightTextureMesh=E.buildTexturedRibbonMesh(
  [{x:0,y:0},{x:100,y:0},{x:200,y:0}],40,
  {textureWidthPx:440,textureHeightPx:314}
);
assert.equal(straightTextureMesh.vertices.length,6,"three centerline samples must create six ribbon vertices");
assert.equal(straightTextureMesh.indices.length,12,"two triangles per centerline segment");
assert.ok(Math.abs(straightTextureMesh.repeatLength-40*440/314)<1e-9,
  "natural texture repeat length must preserve the source strip aspect ratio");
assert.equal(straightTextureMesh.wrapS,"repeat");
assert.equal(straightTextureMesh.wrapT,"clamp");
for(const section of straightTextureMesh.sections){
  assert.ok(Math.abs(Math.hypot(section.left.x-section.right.x,section.left.y-section.right.y)-40)<1e-8,
    "straight road ribbon width must remain exact");
}
assert.ok(straightTextureMesh.vertices[4].u>straightTextureMesh.vertices[2].u,
  "texture U coordinate must increase with route distance");
assert.ok(straightTextureMesh.vertices.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.u)&&Number.isFinite(v.v)),
  "all UV mesh vertex fields must be finite");
const curvedTextureMesh=E.buildTexturedRibbonMesh(
  [{x:0,y:0},{x:40,y:0},{x:80,y:20},{x:100,y:60},{x:100,y:100}],32,
  {textureWidthPx:440,textureHeightPx:314,miterLimit:2,fadeLength:30}
);
assert.equal(curvedTextureMesh.sections.length,5,"curved road must retain all sampled cross sections");
assert.ok(curvedTextureMesh.sections.every(s=>s.offset<=32+1e-8),
  "curved road miter offsets must remain bounded by the configured limit");
assert.ok(curvedTextureMesh.sections.every((s,i,a)=>i===0||s.u>a[i-1].u),
  "curved road UV coordinate must increase strictly along the route");
assert.equal(curvedTextureMesh.sections[0].opacity,0,"road start endpoint must fade to transparent");
assert.equal(curvedTextureMesh.sections.at(-1).opacity,0,"road end endpoint must fade to transparent");
assert.ok(curvedTextureMesh.sections.some(s=>s.opacity>0.99),"road middle must retain full opacity");
assert.ok(curvedTextureMesh.vertices.every(v=>v.opacity>=0&&v.opacity<=1),
  "all texture mesh vertex opacity values must remain within 0..1");
assert.throws(()=>E.buildTexturedRibbonMesh([{x:0,y:0},{x:0,y:0}],20),
  /重複点/,"zero-length centerline segments must be rejected");
assert.throws(()=>E.buildTexturedRibbonMesh([{x:0,y:0},{x:10,y:0}],20,{textureWidthPx:440}),
  /縦横寸法/,"partial source texture dimensions must be rejected");
assert.throws(()=>E.buildTexturedRibbonMesh([{x:0,y:0},{x:10,y:0}],20,{repeatLength:0}),
  /繰り返し長/,"zero texture repeat length must be rejected");
assert.throws(()=>E.buildTexturedRibbonMesh([{x:0,y:0},{x:10,y:0}],20,{fadeLength:-1}),
  /端点フェード長/,"negative endpoint fade length must be rejected");
assert.throws(()=>E.buildTexturedRibbonMesh([{x:0,y:0},{x:10,y:0}],20,{fadeLength:6}),
  /端点フェード長/,"endpoint fade longer than half the route must be rejected");
const fadedTextureMesh=E.buildTexturedRibbonMesh(
  [{x:0,y:0},{x:50,y:0},{x:100,y:0},{x:150,y:0},{x:200,y:0}],40,
  {textureWidthPx:440,textureHeightPx:314,fadeLength:50}
);
assert.equal(fadedTextureMesh.fadeLength,50,"fade length must be retained in mesh metadata");
assert.equal(fadedTextureMesh.sections[0].opacity,0,"road texture must fade in from transparent at the first endpoint");
assert.equal(fadedTextureMesh.sections[1].opacity,1,"road texture must reach full opacity after the fade-in zone");
assert.equal(fadedTextureMesh.sections[3].opacity,1,"road texture must remain opaque before the fade-out zone");
assert.equal(fadedTextureMesh.sections.at(-1).opacity,0,"road texture must fade out to transparent at the final endpoint");
assert.ok(fadedTextureMesh.vertices.every(v=>Number.isFinite(v.opacity)&&v.opacity>=0&&v.opacity<=1),
  "all ribbon vertex alpha values must remain within 0..1");
const junctionStartOpaqueMesh=E.buildTexturedRibbonMesh(
  [{x:0,y:0},{x:50,y:0},{x:100,y:0},{x:150,y:0},{x:200,y:0}],40,
  {textureWidthPx:440,textureHeightPx:314,fadeStartLength:0,fadeEndLength:50}
);
assert.equal(junctionStartOpaqueMesh.sections[0].opacity,1,
  "junction-side start must remain fully opaque when only the outer endpoint fades");
assert.equal(junctionStartOpaqueMesh.sections[1].opacity,1,
  "junction-side ribbon must not fade in from its shared hub");
assert.equal(junctionStartOpaqueMesh.sections.at(-1).opacity,0,
  "outer branch endpoint must still fade out");
assert.equal(junctionStartOpaqueMesh.fadeStartLength,0);
assert.equal(junctionStartOpaqueMesh.fadeEndLength,50);
assert.throws(()=>E.buildTexturedRibbonMesh([{x:0,y:0},{x:10,y:0}],20,{fadeStartLength:8,fadeEndLength:8}),
  /端点フェード長/,"combined one-sided endpoint fades longer than the route must be rejected");
const unFadedTextureMesh=E.buildTexturedRibbonMesh([{x:0,y:0},{x:100,y:0}],40);
assert.ok(unFadedTextureMesh.sections.every(s=>s.opacity===1),
  "endpoint fade must remain disabled by default");
assert.throws(()=>E.buildTexturedRibbonMesh([{x:0,y:0},{x:10,y:0}],20,{fadeLength:6}),
  /端点フェード長/,"endpoint fade longer than half the route must be rejected");

// River texture mesh QA: water and left/right banks use separate widths,
// materials and texture scales while sharing exact internal seam coordinates.
const riverTextureProfile=E.createRiverProfile({
 waterWidth:40,leftBankWidth:12,rightBankWidth:20,
 waterMaterial:"water-test",leftBankMaterial:"bank-left-test",rightBankMaterial:"bank-right-test"
});
const riverTextureMeshes=E.buildRiverTexturedMeshes(
 [{x:0,y:0},{x:40,y:0},{x:80,y:20},{x:120,y:20}],
 riverTextureProfile,
 {waterTexture:{textureWidthPx:256,textureHeightPx:128},
  leftBankTexture:{textureWidthPx:440,textureHeightPx:314},
  rightBankTexture:{textureWidthPx:440,textureHeightPx:314},miterLimit:2}
);
assert.equal(riverTextureMeshes.connectionGroup,"river");
assert.equal(riverTextureMeshes.editorLayer,"middle");
assert.equal(riverTextureMeshes.water.material,"water-test");
assert.equal(riverTextureMeshes.leftBank.material,"bank-left-test");
assert.equal(riverTextureMeshes.rightBank.material,"bank-right-test");
assert.equal(riverTextureMeshes.water.width,40);
assert.equal(riverTextureMeshes.leftBank.width,12);
assert.equal(riverTextureMeshes.rightBank.width,20);
assert.ok(Math.abs(riverTextureMeshes.water.repeatLength-80)<1e-9,
  "water repeat scale must use its own texture aspect ratio");
assert.ok(Math.abs(riverTextureMeshes.leftBank.repeatLength-12*440/314)<1e-9,
  "left bank repeat scale must use its own texture aspect ratio");
for(let i=0;i<riverTextureMeshes.water.sections.length;i++){
 const w=riverTextureMeshes.water.sections[i],l=riverTextureMeshes.leftBank.sections[i],r=riverTextureMeshes.rightBank.sections[i];
 assert.ok(Math.hypot(w.left.x-l.right.x,w.left.y-l.right.y)<1e-8,
  "left bank inner edge must exactly meet water outer edge at section "+i);
 assert.ok(Math.hypot(w.right.x-r.left.x,w.right.y-r.left.y)<1e-8,
  "right bank inner edge must exactly meet water outer edge at section "+i);
}
assert.equal(E.buildRiverTexturedMeshes([{x:0,y:0},{x:20,y:0}],
 E.createRiverProfile({waterWidth:20,leftBankWidth:0,rightBankWidth:8})).leftBank,null,
 "zero-width left bank must be omitted rather than creating a degenerate mesh");
assert.throws(()=>E.buildRiverTexturedMeshes([{x:0,y:0},{x:20,y:0}],
 {editorLayer:"middle",connectionGroup:"road",waterWidth:20,leftBankWidth:8,rightBankWidth:8}),
 /河川専用/,"river texture mesh must reject a road profile");

console.log("hex-terrain-connection-engine: OK (15 edge pairs, multi-cell tangents, width, route and shoreline seam and UV road and river texture mesh QA)");
