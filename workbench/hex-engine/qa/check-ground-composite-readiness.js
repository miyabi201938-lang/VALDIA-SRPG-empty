"use strict";
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"../../..");
const editor=fs.readFileSync(path.join(root,"tools/hex-map-editor/index.html"),"utf8");
const engine=fs.readFileSync(path.join(root,"workbench/hex-engine/hex-terrain-connection-engine.js"),"utf8");
const tests=fs.readFileSync(path.join(root,"workbench/hex-engine/tests/hex-terrain-connection-engine.test.js"),"utf8");
const match=editor.match(/const BASE=\{w:([\d.]+),h:([\d.]+),dx:([\d.]+),dy:([\d.]+),odd:([\d.]+),points:"([^"]+)"\}/);
if(!match) throw new Error("現行エディタBASE定義を読み取れません");
const [,w,h,dx,dy,odd,points]=match;
const groundPath=path.join(root,"maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png");
const groundPng=fs.readFileSync(groundPath);
const sourceWidth=groundPng.readUInt32BE(16),sourceHeight=groundPng.readUInt32BE(20);
const cellRatio=Number(w)/Number(h),sourceRatio=sourceWidth/sourceHeight;
const scaleX=Number(w)/sourceWidth,scaleY=Number(h)/sourceHeight;
const relativeStretch=scaleY/scaleX;
const ratioMatchedHeight=Math.round(sourceWidth/cellRatio);
const expected={w:"513.4",h:"592.777",dx:"513.4",dy:"444.583",odd:"256.7",points:"256.7,0 513.4,148.194 513.4,444.583 256.7,592.777 0,444.583 0,148.194"};
for(const key of Object.keys(expected)) if(match[({w:1,h:2,dx:3,dy:4,odd:5,points:6})[key]]!==expected[key]) throw new Error("エディタ正六角形BASEが想定と異なります: "+key);
const checks={
 editorGroundValidator:editor.includes("w===560&&h===440&&opaque"),
 groundRendererNonUniform:editor.includes('setAttribute("preserveAspectRatio","none")'),
 engineGeometryFixture:tests.includes("width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7"),
 engineGenericGeometry:engine.includes("function createGeometry(config)")
};
if(!checks.editorGroundValidator||!checks.groundRendererNonUniform||!checks.engineGeometryFixture||!checks.engineGenericGeometry) throw new Error("描画・登録経路の監査対象コードが想定と異なります");
const report=[
"# Current editor hex geometry and asset-pipeline audit",
"",
"- Geometry result: PASS — editor and engine test fixture use the same regular pointy-top hex geometry.",
"- Cell logical bounds: "+w+" × "+h,
"- Vertices: "+points,
"- Placement pitch: "+dx+" × "+dy,
"- Odd-row X offset: "+odd,
"- Ground master upload validation: currently hard-coded to 560×440 PNG with every pixel opaque.",
"- Current source PNG: "+sourceWidth+"×"+sourceHeight+" (aspect "+sourceRatio.toFixed(6)+"); logical cell: "+w+"×"+h+" (aspect "+cellRatio.toFixed(6)+").",
"- Current non-uniform renderer scale: X "+scaleX.toFixed(6)+"×, Y "+scaleY.toFixed(6)+"×; relative vertical stretch "+relativeStretch.toFixed(4)+"× ("+((relativeStretch-1)*100).toFixed(1)+"%).",
"- A ratio-matched height at the existing "+sourceWidth+"px width would be approximately "+ratioMatchedHeight+"px. This is a future source-art candidate only, not an instruction to resize the existing master.",
"- Ground renderer: stretches the source image to the logical cell bounds with preserveAspectRatio=none, then clips to the current hex polygon.",
"- Consequence: the current grass master is substantially stretched by the renderer. Confirm whether this is intentional before creating more ground masters; future assets should be authored to the pointy-top cell ratio or use an explicitly documented mapping. The upload validator must be revised separately if dimensions change.",
"- Road/decal renderer: road-like decoration images are also forced to the cell bounds with preserveAspectRatio=none; transparent decal dimensions and coordinate origin therefore need a separate explicit spec.",
"- Legacy 560×440 flat-top masters: incompatible; do not stretch or crop them to fit.",
"- New integer PNG dimensions / raster scale: pending. Candidate dimensions must be validated against the exact BASE ratio and upload path before approval.",
"- Pixel-level ground composite QA: blocked pending asset format and editor validation decision.",
"- Official editor, game runtime, and existing master PNGs: unchanged."
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"ground-composite-readiness.txt"),report,"utf8");
process.stdout.write(report);
