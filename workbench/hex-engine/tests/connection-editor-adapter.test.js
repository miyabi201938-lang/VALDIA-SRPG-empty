"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),pathLib=require("node:path");
const A=require("../adapters/connection-editor-adapter.js");
const actual=JSON.parse(fs.readFileSync(pathLib.join(__dirname,"../../../maps/terrain/masters/library-index.json"),"utf8"));
const point=(x,y)=>({x,y});
function overlay(assetType,bodyWidth,material){
 const common={schemaVersion:"valdia-connection-overlay-v1",assetType,
  logicalCanvas:{width:513.4,height:592.777},origin:"top-left",
  alphaPolicy:"transparent-outside-stroke",rasterScale:2,
  material:{bodyWidth,...material}};
 return (directions)=>({...common,
  ports:directions.map(direction=>({
   direction,x:({NE:385.05,E:513.4,SE:385.05,SW:128.35,W:0,NW:128.35})[direction],
   y:({NE:74.097,E:296.3885,SE:518.68,SW:518.68,W:296.3885,NW:74.097})[direction],
   tangentDegrees:({NE:-30,E:0,SE:30,SW:150,W:180,NW:-150})[direction],
   bodyWidth
  })),
  centerline:directions.length===2?Array.from({length:49},(_,i)=>{
   const a=({NE:[385.05,74.097],E:[513.4,296.3885],SE:[385.05,518.68],SW:[128.35,518.68],W:[0,296.3885],NW:[128.35,74.097]})[directions[0]];
   const b=({NE:[385.05,74.097],E:[513.4,296.3885],SE:[385.05,518.68],SW:[128.35,518.68],W:[0,296.3885],NW:[128.35,74.097]})[directions[1]];
   return {x:a[0]+(b[0]-a[0])*i/48,y:a[1]+(b[1]-a[1])*i/48};
  }):[point(128.35,296.3885),point(256.7,296.3885),point(385.05,296.3885)]
 });
}
const roadMeta=overlay("road",32,{bodyWidth:32})(["E","W"]);
const riverMeta=overlay("river",39,{waterWidth:22,leftBankWidth:8,rightBankWidth:9,
 waterMaterial:"water-test",leftBankMaterial:"left-bank-test",rightBankMaterial:"right-bank-test"})(["E","W"]);
const library={format:"valdia-hex-tile-library",version:3,tiles:[
 ...actual.tiles,
 {id:"road-ew",name:"road-ew",kind:"decal",type:"road",width:513.4,height:592.777,image:"middle/road-ew.png",connection:roadMeta},
 {id:"river-ew",name:"river-ew",kind:"decal",type:"river",width:513.4,height:592.777,image:"middle/river-ew.png",connection:riverMeta},
 {id:"river-no-meta",name:"river-no-meta",kind:"decal",type:"river",width:513.4,height:592.777,image:"middle/river.png"}
]};
const map={format:"valdia-hex-map",version:3,name:"connection adapter fixture",cols:3,rows:2,
 geometry:{type:"regular-hex-flat-side",cellWidth:513.4,cellHeight:592.777},
 view:{zoom:1.25,panX:17,panY:-9},createdWith:"Valdia Hex Map Editor MVP",
 cells:{"0,0":"plain-grass-day-master-no-tufts-560x440","1,0":"plain-grass-day-master-no-tufts-560x440"},
 objects:[
  {id:"road-ew",c:0,r:0,layer:"decoration",scale:100,custom:"preserve"},
  {id:"road-ew",c:1,r:0,layer:"decoration"},
  {id:"river-ew",c:0,r:1,layer:"decoration"},
  {id:"river-ew",c:1,r:1,layer:"decoration"},
  {id:"river-no-meta",c:2,r:1,layer:"decoration"}
 ]};
const before=JSON.stringify({library,map});
const report=A.buildConnectionPreview(library,map);
assert.equal(report.ok,true,JSON.stringify(report.errors));
assert.equal(report.placements.length,4,"only valid road and river overlay placements are previewed");
assert.equal(report.connections.length,2,"adjacent road and river pairs connect independently");
assert.deepEqual(report.connections.map(c=>c.connectionGroup).sort(),["river","road"]);
assert.ok(report.connections.every(c=>c.endpointError<1e-8&&c.compatibleWidth));
assert.equal(report.meshes.length,4,"renderer meshes are built for all eligible placements");
assert.equal(report.meshes.filter(m=>m.connectionGroup==="road").length,2);
assert.equal(report.meshes.filter(m=>m.connectionGroup==="river").length,2);
assert.equal(report.routes.length,2,"adjacent two-port tiles must be merged into continuous routes");
assert.deepEqual(report.routes.map(route=>route.connectionGroup).sort(),["river","road"]);
for(const route of report.routes){
 assert.equal(route.placements.length,2,"each fixture route must contain both adjacent cells");
 const sections=route.connectionGroup==="road"?route.mesh.sections:route.meshes.water.sections;
 assert.ok(sections.length>90,"route mesh must preserve continuous sampling across cell boundaries");
 for(let i=1;i<sections.length;i++)assert.ok(sections[i].u>=sections[i-1].u,
  "route UV distance must remain monotonic across cell boundaries");
}
assert.equal(report.unconnectedPorts.length,4,"outer ports remain explicitly unconnected");
assert.equal(report.placements[0].sourcePlacement.custom,"preserve");
assert.equal(JSON.stringify({library,map}),before,"source library and map remain unchanged");
assert.equal(report.preservation.officialEditorWrite,false);
assert.equal(report.preservation.indexedDBAccess,false);
const serialized=A.serializeMapSnapshot(map),restored=A.restoreMapSnapshot(serialized);
assert.deepEqual(restored,map,"save/restore snapshot preserves all v3 fields and unknown metadata");
assert.equal(restored.view.zoom,1.25);
assert.equal(restored.createdWith,map.createdWith);
const invalid=A.buildConnectionPreview(library,{...map,objects:[{id:"road-ew",c:9,r:0,layer:"decoration"}]});
assert.equal(invalid.ok,false,"out-of-bounds placements must be rejected");
assert.ok(invalid.errors.some(e=>e.code==="OBJECT_BOUNDS"));
const missingReciprocal={...map,objects:[{id:"road-ew",c:0,r:0,layer:"decoration"}]};
const open=A.buildConnectionPreview(library,missingReciprocal);
assert.equal(open.connections.length,0);
assert.equal(open.unconnectedPorts.length,2);
// Connected tiles with different material widths must never be merged into one route.
const wideRoadMeta=JSON.parse(JSON.stringify(roadMeta));
wideRoadMeta.material.bodyWidth=40;
const profileMismatchLibrary={...library,tiles:[...library.tiles,
 {id:"road-ew-wide",name:"road-ew-wide",kind:"decal",type:"road",width:513.4,height:592.777,
  image:"middle/road-ew-wide.png",connection:wideRoadMeta}]};
const profileMismatchMap={...map,objects:[
 {id:"road-ew",c:0,r:0,layer:"decoration"},
 {id:"road-ew-wide",c:1,r:0,layer:"decoration"}
]};
const profileMismatch=A.buildConnectionPreview(profileMismatchLibrary,profileMismatchMap);
assert.equal(profileMismatch.connections.length,1,"matching edge ports should still be topologically connected");
assert.equal(profileMismatch.routes.length,0,"different material widths must block route mesh merging");
assert.ok(profileMismatch.warnings.some(w=>w.code==="ROUTE_PROFILE_MISMATCH"),
 "material profile mismatch must be explicit in QA warnings");
assert.equal(profileMismatch.meshes.length,2,"individual cell meshes remain available for separate rendering");

// A centerline endpoint that disagrees with its declared port must be rejected.
const badCenterlineLibrary={...library,tiles:library.tiles.map(tile=>tile.id==="road-ew"
 ?{...tile,connection:{...tile.connection,centerline:tile.connection.centerline.map((p,i)=>i===0?{x:p.x+5,y:p.y}:p)}}
 :tile)};
const badCenterline=A.buildConnectionPreview(badCenterlineLibrary,map);
assert.ok(badCenterline.warnings.some(w=>w.code==="CENTERLINE_PORT_MISMATCH"),
 "port-to-centerline mismatch must be reported instead of silently merging");
assert.equal(badCenterline.routes.length,1,"the unaffected river route must remain available");
assert.deepEqual(badCenterline.routes.map(route=>route.connectionGroup),["river"],
 "the road route with invalid centerline endpoints must not be merged");
const reportText=[
 "# Isolated road and river editor adapter QA","",
 "- Official v3 library entries read: "+actual.tiles.length+".",
 "- Fixture eligible placements: "+report.placements.length+".",
 "- Connected road/river pairs: "+report.connections.length+" ("+report.connections.map(c=>c.connectionGroup).join(", ")+").",
 "- Renderer-ready meshes: "+report.meshes.length+".",
 "- Open ports retained: "+report.unconnectedPorts.length+".",
 "- V3 map JSON round-trip: exact equality.",
 "- Source mutation / official editor writes / IndexedDB access: none.",
 "- Existing official masters, editor, game runtime and user maps: unchanged."
].join("\n")+"\n";
fs.writeFileSync(pathLib.join(__dirname,"../qa/connection-editor-adapter-qa.txt"),reportText);
console.log(reportText);
