"use strict";
const assert=require("node:assert/strict");
const A=require("../adapters/readonly-editor-adapter.js");
const library={format:"valdia-hex-tile-library",version:3,tiles:[
{id:"grass",kind:"ground",type:"plain",width:560,height:440,image:"ground/grass.png"},
{id:"road-main",kind:"decal",type:"road",width:513,height:593,image:"middle/road.png",connection:{schemaVersion:"valdia-connection-overlay-v1",assetType:"road",logicalCanvas:{width:513.4,height:592.777},origin:"top-left",alphaPolicy:"transparent-outside-stroke",rasterScale:2,ports:[{direction:"NW",x:128.35,y:74.097,tangentDegrees:-150,bodyWidth:34},{direction:"SE",x:385.05,y:518.68,tangentDegrees:30,bodyWidth:34}],centerline:[{x:128.35,y:74.097},{x:256.7,y:296.3885},{x:385.05,y:518.68}]}},
{id:"river-main",kind:"decal",type:"river",width:513,height:593,image:"middle/river.png"},
{id:"tent",kind:"object",type:"structure",width:100,height:100,image:"objects/tent.png"}
]};
const map={format:"valdia-hex-map",version:3,name:"adapter fixture",cols:3,rows:2,
view:{zoom:1,panX:12,panY:-8},
geometry:{type:"regular-hex-flat-side",cellWidth:513.4,cellHeight:592.777},
createdWith:"Valdia Hex Map Editor MVP",
cells:{"0,0":"grass","1,0":"grass","2,1":"grass"},
objects:[
{id:"road-main",c:0,r:0,layer:"decoration",scale:100,flipX:false,customFlag:"keep"},
{id:"river-main",c:1,r:0,layer:"decoration"},
{id:"tent",c:2,r:1,layer:"object"}
]};
const fs=require("node:fs");
const path=require("node:path");
const actualLibrary=JSON.parse(fs.readFileSync(path.join(__dirname,"../../../maps/terrain/masters/library-index.json"),"utf8"));
const actualLibraryReport=A.inspectLibrary(actualLibrary);
assert.equal(actualLibraryReport.ok,true,"actual repository library-index must match the adapter contract");
assert.equal(actualLibraryReport.tiles.length,actualLibrary.tiles.length);
assert.ok(actualLibraryReport.tiles.every(t=>t.source.image && t.source.kind));
const before=JSON.stringify({library,map});
const lr=A.inspectLibrary(library);
assert.equal(lr.ok,true);
assert.equal(lr.tiles.find(t=>t.id==="road-main").connectionGroup,"road");
assert.equal(lr.tiles.find(t=>t.id==="road-main").connectionEligible,true);
assert.equal(lr.tiles.find(t=>t.id==="river-main").connectionCandidate,true);
assert.equal(lr.tiles.find(t=>t.id==="river-main").connectionEligible,false,"river name/type alone must not enable automatic connection");
const mr=A.inspectMap(map,lr);
assert.equal(mr.ok,true);
assert.equal(mr.cells.length,3);
assert.equal(mr.objects.length,3);
assert.equal(mr.connectionCandidates.length,1);
assert.equal(mr.unverifiedConnectionCandidates.length,1);
assert.equal(mr.unverifiedConnectionCandidates[0].masterId,"river-main");
assert.equal(mr.connectionCandidates[0].editorLayer,"middle");
assert.equal(mr.connectionCandidates[0].placement.customFlag,"keep");
assert.equal(mr.objects[2].connectionEligible,false);
assert.deepEqual(A.OPPOSITE,{NE:"SW",E:"W",SE:"NW",SW:"NE",W:"E",NW:"SE"});
assert.equal(JSON.stringify({library,map}),before,"inputs must not be mutated");
const bad=A.inspectMap({...map,objects:[{id:"x",c:9,r:0}]},lr);
assert.equal(bad.ok,false);
assert.ok(bad.errors.some(e=>e.code==="OBJECT_BOUNDS"));
assert.equal(A.roundTripSnapshot(map),JSON.stringify(map),"snapshot must preserve map JSON exactly");
const restored=JSON.parse(A.roundTripSnapshot(map));
assert.deepEqual(restored.view,map.view,"view state must survive a read-only adapter snapshot");
assert.equal(restored.createdWith,map.createdWith,"editor provenance must survive a read-only adapter snapshot");
assert.deepEqual(restored.geometry,map.geometry,"geometry metadata must survive a read-only adapter snapshot");
const report={status:"PASS",libraryTiles:lr.tiles.length,mapCells:mr.cells.length,mapObjects:mr.objects.length,connectionCandidates:mr.connectionCandidates.length,unverifiedConnectionCandidates:mr.unverifiedConnectionCandidates.length,roundTripFields:["view","geometry","createdWith"],errorsOnInvalidFixture:bad.errors.map(e=>e.code),sourceMutation:false};
require("node:fs").writeFileSync(require("node:path").join(__dirname,"../qa/readonly-editor-adapter-qa.txt"),JSON.stringify({...report,actualLibraryTiles:actualLibraryReport.tiles.length,actualLibraryFormat:actualLibrary.format},null,2)+"\n");
console.log(JSON.stringify(report,null,2));
