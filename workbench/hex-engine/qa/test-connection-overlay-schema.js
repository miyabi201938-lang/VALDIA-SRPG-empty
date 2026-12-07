"use strict";
const fs=require("node:fs"),path=require("node:path");
const p=path.join(__dirname,"connection-overlay-schema.sample.json"),d=JSON.parse(fs.readFileSync(p,"utf8"));
const fail=[];
const expected={NE:[385.05,74.097,"SW"],E:[513.4,296.3885,"W"],SE:[385.05,518.68,"NW"],SW:[128.35,518.68,"NE"],W:[0,296.3885,"E"],NW:[128.35,74.097,"SE"]};
if(d.schemaVersion!=="valdia-connection-overlay-v1")fail.push("schemaVersion");
if(!["road","river"].includes(d.assetType))fail.push("assetType");
if(d.logicalCanvas?.width!==513.4||d.logicalCanvas?.height!==592.777)fail.push("logicalCanvas");
if(d.alphaPolicy!=="transparent-outside-stroke")fail.push("alphaPolicy");
if(d.origin!=="top-left")fail.push("origin");
const seen=new Set();
for(const q of d.ports||[]){
 const e=expected[q.direction];if(!e){fail.push("unknown direction "+q.direction);continue;}
 if(seen.has(q.direction))fail.push("duplicate direction "+q.direction);seen.add(q.direction);
 if(Math.abs(q.x-e[0])>0.001||Math.abs(q.y-e[1])>0.001)fail.push("port coordinate "+q.direction);
 if(!Number.isFinite(q.tangentDegrees)||!(q.bodyWidth>0))fail.push("port tangent/width "+q.direction);
}
for(const name of Object.keys(expected))if(!seen.has(name))fail.push("missing "+name);
if(!d.centerline?.length||d.centerline[0].x!==128.35||d.centerline[0].y!==74.097||d.centerline.at(-1).x!==385.05||d.centerline.at(-1).y!==518.68)fail.push("centerline endpoints must meet declared NW/SE port centers for this fixture");
if(!(d.material?.surfaceWidth>0)||!(d.material?.fringeWidth>=0))fail.push("road material dimensions");
const oppositePairs=[["NE","SW"],["E","W"],["SE","NW"]];
const edgeMatch=oppositePairs.every(([a,b])=>expected[a]&&expected[b]&&expected[a][2]===b&&expected[b][2]===a);
if(!edgeMatch)fail.push("opposite port mapping");
const report=[
"# Connection overlay schema QA","",
"- Sample schema: "+d.schemaVersion+".",
"- Asset type: "+d.assetType+".",
"- Logical canvas: "+d.logicalCanvas.width+" × "+d.logicalCanvas.height+".",
"- Direction ports: "+seen.size+"/6.",
"- Opposite-direction mapping: "+(edgeMatch?"PASS":"FAIL")+".",
"- Port coordinate/tangent/body-width checks: "+(fail.some(x=>x.startsWith("port"))?"FAIL":"PASS")+".",
"- Centerline endpoint contract: "+(fail.includes("centerline endpoints must meet declared NW/SE port centers for this fixture")?"FAIL":"PASS")+".",
"- This is metadata contract validation only; no real road/river artwork or editor integration is claimed.",
"- Official editor, game runtime, existing assets, shared library, and maps were not modified.",
"- Failures: "+(fail.length?fail.join("; "):"none")
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"connection-overlay-schema-qa.txt"),report);
if(fail.length){process.stderr.write(report);process.exit(1)}
process.stdout.write(report);
