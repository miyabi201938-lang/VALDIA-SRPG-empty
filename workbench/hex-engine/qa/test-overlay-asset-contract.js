"use strict";
const assert=require("node:assert/strict");
const E=require("../hex-terrain-connection-engine.js");
const BASE={width:513.4,height:592.777,center:{x:256.7,y:296.3885}};
const ports=[
 {direction:"NE",x:385.05,y:74.097,opposite:"SW",tangentDegrees:-30},
 {direction:"E",x:513.4,y:296.3885,opposite:"W",tangentDegrees:0},
 {direction:"SE",x:385.05,y:518.68,opposite:"NW",tangentDegrees:30},
 {direction:"SW",x:128.35,y:518.68,opposite:"NE",tangentDegrees:150},
 {direction:"W",x:0,y:296.3885,opposite:"E",tangentDegrees:180},
 {direction:"NW",x:128.35,y:74.097,opposite:"SE",tangentDegrees:-150}
];
function validateAsset(meta){
 const errors=[];
 if(meta.schemaVersion!=="valdia-connection-overlay-v1")errors.push("schemaVersion");
 if(!["road","river"].includes(meta.assetType))errors.push("assetType");
 if(meta.editorLayer!=="middle")errors.push("editorLayer");
 if(meta.connectionGroup!==meta.assetType)errors.push("connectionGroup");
 if(meta.logicalCanvas?.width!==BASE.width||meta.logicalCanvas?.height!==BASE.height)errors.push("logicalCanvas");
 if(meta.origin!=="top-left"||meta.alphaPolicy!=="transparent-outside-stroke")errors.push("origin/alphaPolicy");
 if(!Number.isInteger(meta.rasterScale)||meta.rasterScale<1||meta.rasterScale>4)errors.push("rasterScale");
 const expectedW=Math.round(BASE.width*meta.rasterScale),expectedH=Math.round(BASE.height*meta.rasterScale);
 if(meta.rasterWidth!==expectedW||meta.rasterHeight!==expectedH)errors.push("rasterDimensions");
 if(!Array.isArray(meta.ports)||meta.ports.length<1||meta.ports.length>6)errors.push("ports");
 const seen=new Set();
 for(const p of meta.ports||[]){
  const expected=ports.find(x=>x.direction===p.direction);
  if(!expected||seen.has(p.direction)){errors.push("portDirection/duplicate");continue;}
  seen.add(p.direction);
  if(Math.abs(p.x-expected.x)>1e-6||Math.abs(p.y-expected.y)>1e-6)errors.push("portCoordinate:"+p.direction);
  if(Math.abs(p.tangentDegrees-expected.tangentDegrees)>1e-6)errors.push("portTangent:"+p.direction);
  if(p.bodyWidth!==meta.material?.bodyWidth)errors.push("portWidth:"+p.direction);
 }
 if(!meta.material||!Number.isFinite(meta.material.bodyWidth)||meta.material.bodyWidth<=0)errors.push("material.bodyWidth");
 if(!Array.isArray(meta.centerline)||meta.centerline.length<2)errors.push("centerline");
 if(Array.isArray(meta.centerline)&&Array.isArray(meta.ports)){
  const first=meta.ports.find(p=>p.direction===meta.centerline[0].port);
  const last=meta.ports.find(p=>p.direction===meta.centerline.at(-1).port);
  if(!first||Math.hypot(first.x-meta.centerline[0].x,first.y-meta.centerline[0].y)>1e-6)errors.push("centerlineStart");
  if(!last||Math.hypot(last.x-meta.centerline.at(-1).x,last.y-meta.centerline.at(-1).y)>1e-6)errors.push("centerlineEnd");
 }
 return {ok:errors.length===0,errors};
}
function sample(type,scale,dirs){
 const rasterScale=scale;
 const selected=dirs.map(d=>{const p=ports.find(x=>x.direction===d);return {...p,bodyWidth:40};});
 return {schemaVersion:"valdia-connection-overlay-v1",assetType:type,editorLayer:"middle",connectionGroup:type,
 logicalCanvas:BASE,origin:"top-left",alphaPolicy:"transparent-outside-stroke",rasterScale,
 rasterWidth:Math.round(BASE.width*scale),rasterHeight:Math.round(BASE.height*scale),
 ports:selected,centerline:[{...selected[0],port:selected[0].direction},{...selected.at(-1),port:selected.at(-1).direction}],
 material:{bodyWidth:40}};
}
const cases=[
 ["road-2x",sample("road",2,["NW","SE"]),true],
 ["river-3x",sample("river",3,["NE","SW"]),true],
 ["wrong-group", {...sample("road",2,["NW","SE"]),connectionGroup:"river"},false],
 ["wrong-layer", {...sample("road",2,["NW","SE"]),editorLayer:"ground"},false],
 ["wrong-port", {...sample("road",2,["NW","SE"]),ports:[{...ports[0],x:999,bodyWidth:40},{...ports[2],bodyWidth:40}]},false],
 ["duplicate-port", {...sample("road",2,["NW","SE"]),ports:[{...ports[0],bodyWidth:40},{...ports[0],bodyWidth:40}]},false],
 ["wrong-raster-size", {...sample("road",2,["NW","SE"]),rasterWidth:1028},false],
 ["missing-alpha-policy", {...sample("river",2,["NE","SW"]),alphaPolicy:"opaque"},false]
];
for(const [name,meta,expected] of cases){const result=validateAsset(meta);assert.equal(result.ok,expected,`${name}: ${result.errors.join(",")}`);}
const geometry=E.createGeometry({
 width:BASE.width,height:BASE.height,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const directionNames=E.DIRECTIONS;
const adjacencyCases=[];
for(const row of [0,1]){
 for(let i=0;i<6;i++){
  const next=geometry.neighbor(3,row,i),opposite=(i+3)%6;
  const a=geometry.port(3,row,i),b=geometry.port(next.col,next.row,opposite);
  const error=Math.hypot(a.x-b.x,a.y-b.y);
  adjacencyCases.push({row,direction:directionNames[i],neighborDirection:directionNames[opposite],error});
  assert.ok(error<=1e-6,`shared port mismatch row=${row} direction=${directionNames[i]} error=${error}`);
 }
}
const report=["# Transparent road/river overlay metadata contract QA","","- Logical canvas: 513.4×592.777; origin top-left; center (256.7,296.3885).","- Required layer/group: editorLayer=middle; road→road and river→river; cross-group connection is rejected.","- Raster dimensions are derived from the declared integer rasterScale and logical canvas.","- Each port is checked against the canonical six edge-midpoint coordinates and outward tangent.","- Centerline endpoints must exactly match declared port coordinates.","- Transparent exterior policy: transparent-outside-stroke; ground-only opaque PNG rules are not reused.","","| Case | Expected | Actual | Result |","|---|---|---|---|",...cases.map(([n,m,e])=>{const a=validateAsset(m).ok;return `| ${n} | ${e?"accept":"reject"} | ${a?"accept":"reject"} | ${a===e?"PASS":"FAIL"} |`;}),"","- Adjacent-cell port QA: 12/12 PASS across even and odd rows; all six directions match the neighboring opposite port within 1e-6 logical units.","- These are metadata-contract tests only; they do not register assets or modify the editor/master library.","- Road/river body widths remain per-asset values and are not assigned a final production value here."].join("\n")+"\n";
require("node:fs").writeFileSync(require("node:path").join(__dirname,"overlay-asset-contract-qa.txt"),report);
process.stdout.write(report+`\\nAdjacent-cell port QA: ${adjacencyCases.length}/12 PASS; max error ${Math.max(...adjacencyCases.map(x=>x.error)).toFixed(8)}\\n`);
