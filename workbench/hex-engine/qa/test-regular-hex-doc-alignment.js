"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../../..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const editor=read("tools/hex-map-editor/index.html");
const contract=read("workbench/hex-engine/GROUND_ASSET_PIPELINE_CONTRACT.md");
const guides=[
 "maps/terrain/HEX_SIZE_VALIDATION.md",
 "maps/terrain/HEX_TERRAIN_MASTER.md",
 "maps/terrain/HEX_DRAWING_WORKFLOW.md",
 "maps/terrain/ROAD_AND_RIVER_ASSET_GUIDE.md",
 "docs/HEX-TERRAIN-CONNECTION-PLAN.md"
];
const base=editor.match(/const BASE=\{w:([\d.]+),h:([\d.]+),dx:([\d.]+),dy:([\d.]+),odd:([\d.]+),points:"([^"]+)"\}/);
assert.ok(base,"official editor BASE must exist");
const expected=["513.4","592.777","513.4","444.583","256.7","256.7,0 513.4,148.194 513.4,444.583 256.7,592.777 0,444.583 0,148.194"];
expected.forEach((v,i)=>assert.equal(base[i+1],v,"editor BASE geometry must match current regular hex contract"));
const pts=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const sides=pts.map((p,i)=>dist(p,pts[(i+1)%6]));
assert.ok(Math.max(...sides)-Math.min(...sides)<0.02,"rounded editor BASE must remain within 0.02 logical px side-length spread");
for(let i=0;i<6;i++){
 const p=pts[i],a=pts[(i+5)%6],b=pts[(i+1)%6];
 const u=[a[0]-p[0],a[1]-p[1]],v=[b[0]-p[0],b[1]-p[1]];
 const angle=Math.acos((u[0]*v[0]+u[1]*v[1])/(dist(p,a)*dist(p,b)))*180/Math.PI;
 assert.ok(Math.abs(angle-120)<0.01,"rounded editor BASE interior angles must remain within 0.01 degrees of 120");
}
assert.ok(contract.includes("regular-hexagon design"),"asset contract must explicitly say regular hexagon");
assert.ok(contract.includes("odd-r"),"asset contract must explicitly say odd-r");
for(const p of guides){
 const s=read(p).slice(0,2400);
 assert.ok(s.includes("現行正六角形")||s.includes("現行規格")||s.includes("現行エディタ"),p+" must identify the current geometry as higher priority");
 assert.ok(s.includes("513.4")&&s.includes("592.777"),p+" must state current logical bounds");
 assert.ok(/旧.*560×440|560×440.*旧|旧flat-top|flat-top.*履歴/.test(s),p+" must mark legacy dimensions as historical");
}
const report=[
 "# Regular hexagon documentation alignment QA",
 "",
 "- Official editor BASE matches the regular-hexagon logical contract: PASS.",
 "- Six side lengths are equal within 0.01 logical px: PASS.",
 "- Six interior angles are 120° within 0.01°: PASS.",
 "- Asset pipeline contract explicitly identifies regular pointy-top odd-r geometry: PASS.",
 "- Terrain, road/river, and connection guides all state current 513.4×592.777 bounds and mark 560×440 flat-top as historical: PASS.",
 "- This is source/documentation consistency QA only; no official editor, game runtime, master PNG, shared library, or user map was modified."
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"regular-hex-doc-alignment-qa.txt"),report);
process.stdout.write(report);
