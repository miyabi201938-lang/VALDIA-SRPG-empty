"use strict";
const fs=require("node:fs"),path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const A=require("../adapters/readonly-editor-adapter.js");
const Adapter=require("../adapters/connection-editor-adapter.js");
const root=path.resolve(__dirname,"../../..");
const sourcePath=path.join(root,"workbench/hex-engine/reference-assets/road/valdia-road-rotated-90-hex-440x560.json");
const texturePath=path.join(__dirname,"road-reference-derived/road-texture-strip-440x314.png");
if(!fs.existsSync(texturePath))throw new Error("Run derive-road-reference-strip.js before preparing the road candidate");
const source=JSON.parse(fs.readFileSync(sourcePath,"utf8"));
const texture=fs.readFileSync(texturePath);
const geometry=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,
 oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const centerlineResult=E.buildCenterline(geometry,0,0,"left","right",{samples:64});
const origin=geometry.origin(0,0);
const centerline=centerlineResult.samples.map(p=>({x:p.x-origin.x,y:p.y-origin.y}));
const bodyWidth=80;
const connection={
 schemaVersion:"valdia-connection-overlay-v1",assetType:"road",
 logicalCanvas:{width:513.4,height:592.777},origin:"top-left",
 alphaPolicy:"transparent-outside-stroke",rasterScale:1,
 ports:[
  {direction:"W",x:0,y:296.3885,tangentDegrees:180,bodyWidth},
  {direction:"E",x:513.4,y:296.3885,tangentDegrees:0,bodyWidth}
 ],
 centerline,
 material:{bodyWidth,textureWidthPx:440,textureHeightPx:314,
  textureMode:"repeat-along-centerline",fringeWidth:0,
  note:"Diagnostic starting width only; tune after visual review."}
};
const tile={
 id:"decal-valdia-road-straight-ew-candidate",name:"valdia_road_straight_ew_candidate",
 type:"road",size:"medium",kind:"decal",width:440,height:314,
 image:"candidate/road-texture-strip-440x314.png",
 connection
};
const library={format:"valdia-hex-tile-library",version:3,tiles:[tile]};
const libraryReport=A.inspectLibrary(library);
if(!libraryReport.ok||libraryReport.tiles[0]?.connectionEligible!==true)
 throw new Error("Candidate metadata failed adapter validation: "+JSON.stringify(libraryReport.errors));
const map={format:"valdia-hex-map",version:3,name:"road candidate two-cell fixture",cols:2,rows:1,
 geometry:{type:"regular-hex-flat-side",cellWidth:513.4,cellHeight:592.777},
 cells:{},objects:[
  {id:tile.id,c:0,r:0,layer:"decoration"},
  {id:tile.id,c:1,r:0,layer:"decoration"}
 ]};
const before=JSON.stringify({source,library,map});
const preview=Adapter.buildConnectionPreview(library,map,{meshOptions:{samples:64,miterLimit:2}});
if(!preview.ok||preview.connections.length!==1||preview.meshes.length!==2)
 throw new Error("Two-cell road candidate preview failed: "+JSON.stringify({errors:preview.errors,connections:preview.connections.length,meshes:preview.meshes.length}));
if(preview.unconnectedPorts.length!==2)throw new Error("Expected two open outer road ports");
if(JSON.stringify({source,library,map})!==before)throw new Error("Source reference or candidate data was mutated");
const pkg={
 format:"valdia-master-decal-transfer",version:1,
 decal:{...tile,addedAt:"2026-12-08T00:00:00.000Z"},
 textureRole:"repeatable-road-strip",
 imageDataUrl:"data:image/png;base64,"+texture.toString("base64")
};
const out=path.join(__dirname,"road-master-candidate-transfer.json");
fs.writeFileSync(out,JSON.stringify(pkg,null,2)+"\n");
const report=[
 "# Road master candidate preparation QA","",
 "- Source reference: "+path.relative(root,sourcePath)+".",
 "- Derived road texture: 440 × 314 px RGBA; extracted by alpha bounds without changing source pixels.",
 "- Candidate metadata: one straight W↔E road, 64 centerline samples, body width "+bodyWidth+" logical px.",
 "- Adapter eligibility: PASS; connection group road.",
 "- Two-cell adjacent fixture: 1 internal connection, 2 outer open ports, 2 renderer meshes.",
 "- Candidate transfer package generated: road-master-candidate-transfer.json.",
 "- Source reference JSON and official master index: unchanged.",
 "- Candidate is NOT registered in maps/terrain/masters/library-index.json.",
 "- Width and texture crop remain provisional; visual review required before any official registration.",
 "- River assets are not included; no river image was supplied for production candidate preparation."
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"road-master-candidate-qa.txt"),report);
process.stdout.write(report);
