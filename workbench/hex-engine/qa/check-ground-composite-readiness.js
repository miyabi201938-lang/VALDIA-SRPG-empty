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
"- Ground renderer: stretches the source image to the logical cell bounds with preserveAspectRatio=none, then clips to the current hex polygon.",
"- Consequence: a new pointy-top source image must have the same aspect ratio as the current cell to avoid geometric distortion; changing dimensions alone is insufficient while the upload validator remains fixed to 560×440.",
"- Road/decal renderer: road-like decoration images are also forced to the cell bounds with preserveAspectRatio=none; transparent decal dimensions and coordinate origin therefore need a separate explicit spec.",
"- Legacy 560×440 flat-top masters: incompatible; do not stretch or crop them to fit.",
"- New integer PNG dimensions / raster scale: pending. Candidate dimensions must be validated against the exact BASE ratio and upload path before approval.",
"- Pixel-level ground composite QA: blocked pending asset format and editor validation decision.",
"- Official editor, game runtime, and existing master PNGs: unchanged."
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"ground-composite-readiness.txt"),report,"utf8");
process.stdout.write(report);
