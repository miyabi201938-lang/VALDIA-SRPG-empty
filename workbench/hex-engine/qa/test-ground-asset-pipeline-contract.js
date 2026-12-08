"use strict";
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"../../..");
const editor=fs.readFileSync(path.join(root,"tools/hex-map-editor/index.html"),"utf8");
const contract=fs.readFileSync(path.join(root,"workbench/hex-engine/GROUND_ASSET_PIPELINE_CONTRACT.md"),"utf8");
const library=JSON.parse(fs.readFileSync(path.join(root,"maps/terrain/masters/library-index.json"),"utf8"));
const base=editor.match(/const BASE=\{w:([\d.]+),h:([\d.]+),dx:([\d.]+),dy:([\d.]+),odd:([\d.]+),points:"([^"]+)"\}/);
if(!base)throw new Error("Could not read official editor BASE");
const expected=["513.4","592.777","513.4","444.583","256.7","256.7,0 513.4,148.194 513.4,444.583 256.7,592.777 0,444.583 0,148.194"];
if(expected.some((v,i)=>base[i+1]!==v))throw new Error("Official editor geometry differs from the documented pointy-top contract");
const required=[
"Logical cell bounds: 513.4 × 592.777",
"pointy-top, odd-row offset",
"1027 × 1186",
"1540 × 1778",
"must remain unchanged",
"must not be stretched, cropped",
"legacy 560 × 440",
"iPhone Safari"
];
for(const item of required)if(!contract.includes(item))throw new Error("Ground asset contract missing: "+item);
const legacy=library.tiles.find(x=>x.id==="plain-grass-day-master-no-tufts-560x440");
if(!legacy||legacy.width!==560||legacy.height!==440||legacy.kind!=="ground")throw new Error("Legacy ground library record changed or missing");
const report=[
"# Ground asset pipeline contract QA",
"",
"- Official editor geometry matches the pointy-top logical contract: PASS.",
"- Legacy 560×440 ground master remains present in the library index: PASS.",
"- Contract documents 2×/3× candidates and prohibits destructive legacy conversion: PASS.",
"- This is documentation and compatibility guard QA only; it does not select a raster scale, approve artwork, or modify production assets.",
"- Official editor, game runtime, library index, existing PNGs, and user maps are read only."
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"ground-asset-pipeline-contract-qa.txt"),report);
process.stdout.write(report);
