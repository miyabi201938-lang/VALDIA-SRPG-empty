"use strict";
const fs=require("node:fs"),path=require("node:path");
const p=path.join(__dirname,"connection-overlay-schema.sample.json"),d=JSON.parse(fs.readFileSync(p,"utf8"));
const fail=[];
const expected={
 NE:{x:385.05,y:74.097,opposite:"SW",tangent:-30},
 E:{x:513.4,y:296.3885,opposite:"W",tangent:0},
 SE:{x:385.05,y:518.68,opposite:"NW",tangent:30},
 SW:{x:128.35,y:518.68,opposite:"NE",tangent:150},
 W:{x:0,y:296.3885,opposite:"E",tangent:180},
 NW:{x:128.35,y:74.097,opposite:"SE",tangent:-150}
};
if(d.schemaVersion!=="valdia-connection-overlay-v1")fail.push("schemaVersion");
if(!["road","river"].includes(d.assetType))fail.push("assetType");
if(d.editorLayer!=="middle")fail.push("editorLayer");
if(d.connectionGroup!==d.assetType)fail.push("connectionGroup");
if(d.logicalCanvas?.width!==513.4||d.logicalCanvas?.height!==592.777)fail.push("logicalCanvas");
if(d.alphaPolicy!=="transparent-outside-stroke")fail.push("alphaPolicy");
if(d.origin!=="top-left")fail.push("origin");
if(!Number.isInteger(d.rasterScale)||d.rasterScale<1||d.rasterScale>4)fail.push("rasterScale");
if(d.rasterWidth!==Math.round(513.4*d.rasterScale)||d.rasterHeight!==Math.round(592.777*d.rasterScale))fail.push("rasterDimensions");
const seen=new Set();
for(const q of d.ports||[]){
 const e=expected[q.direction];if(!e){fail.push("unknown direction "+q.direction);continue;}
 if(seen.has(q.direction))fail.push("duplicate direction "+q.direction);seen.add(q.direction);
 if(Math.abs(q.x-e.x)>1e-6||Math.abs(q.y-e.y)>1e-6)fail.push("port coordinate "+q.direction);
 if(q.opposite!==e.opposite)fail.push("opposite direction "+q.direction);
 if(Math.abs(q.tangentDegrees-e.tangent)>1e-6||!(q.bodyWidth>0))fail.push("port tangent/width "+q.direction);
 if(q.bodyWidth!==d.material?.bodyWidth)fail.push("port/body width mismatch "+q.direction);
}
for(const name of Object.keys(expected))if(!seen.has(name))fail.push("missing "+name);
if(!d.center?.x===256.7||d.center?.y!==296.3885)fail.push("center");
if(!Array.isArray(d.centerline)||d.centerline.length<2)fail.push("centerline");
else{
 const first=expected[d.centerline[0].port],last=expected[d.centerline.at(-1).port];
 if(!first||Math.hypot(first.x-d.centerline[0].x,first.y-d.centerline[0].y)>1e-6)fail.push("centerline start port");
 if(!last||Math.hypot(last.x-d.centerline.at(-1).x,last.y-d.centerline.at(-1).y)>1e-6)fail.push("centerline end port");
}
if(!(d.material?.bodyWidth>0)||!(d.material?.surfaceWidth>0)||!(d.material?.fringeWidth>=0))fail.push("material dimensions");
const report=[
"# Connection overlay schema QA","",
"- Sample schema: "+d.schemaVersion+".",
"- Asset type/group: "+d.assetType+" / "+d.connectionGroup+".",
"- Editor layer: "+d.editorLayer+".",
"- Logical canvas: "+d.logicalCanvas.width+" × "+d.logicalCanvas.height+".",
"- Raster scale and dimensions: "+d.rasterScale+"× / "+d.rasterWidth+"×"+d.rasterHeight+".",
"- Direction ports: "+seen.size+"/6.",
"- Opposite-direction mapping: "+(fail.some(x=>x.startsWith("opposite"))?"FAIL":"PASS")+".",
"- Port coordinate/tangent/body-width checks: "+(fail.some(x=>x.startsWith("port"))?"FAIL":"PASS")+".",
"- Centerline endpoint-to-port contract: "+(fail.some(x=>x.startsWith("centerline"))?"FAIL":"PASS")+".",
"- Transparent exterior policy: "+d.alphaPolicy+".",
"- This is metadata contract validation only; no real road/river artwork or editor integration is claimed.",
"- Official editor, game runtime, existing assets, shared library, and maps were not modified.",
"- Failures: "+(fail.length?fail.join("; "):"none")
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"connection-overlay-schema-qa.txt"),report);
if(fail.length){process.stderr.write(report);process.exit(1)}
process.stdout.write(report);
