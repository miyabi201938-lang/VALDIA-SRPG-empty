"use strict";
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"../../..");
const editor=fs.readFileSync(path.join(root,"tools/hex-map-editor/index.html"),"utf8");
const match=editor.match(/const BASE=\{w:([\d.]+),h:([\d.]+),dx:([\d.]+),dy:([\d.]+),odd:([\d.]+),points:"([^"]+)"\}/);
if(!match) throw new Error("現行エディタBASE定義を読み取れません");
const [,w,h,dx,dy,odd,points]=match;
const expected={w:"513.4",h:"592.777",dx:"513.4",dy:"444.583",odd:"256.7",points:"256.7,0 513.4,148.194 513.4,444.583 256.7,592.777 0,444.583 0,148.194"};
for(const key of Object.keys(expected)) if(match[({w:1,h:2,dx:3,dy:4,odd:5,points:6})[key]]!==expected[key]) throw new Error("エディタ正六角形BASEが想定と異なります: "+key);
const report=[
"# Current editor hex geometry audit",
"",
"- Result: PASS — editor BASE matches the current regular pointy-top hex geometry.",
"- Cell logical bounds: "+w+" × "+h,
"- Vertices: "+points,
"- Placement pitch: "+dx+" × "+dy,
"- Odd-row X offset: "+odd,
"- Legacy 560×440 flat-top terrain masters: incompatible; do not stretch or crop them to fit.",
"- New integer PNG dimensions / raster scale: intentionally undecided pending a coordinate-preserving asset pipeline.",
"- Pixel-level ground composite QA: not yet performed.",
"- Official editor, game runtime, and existing master PNGs: unchanged."
].join("\n")+"\n";
const out=path.join(__dirname,"ground-composite-readiness.txt");
fs.writeFileSync(out,report,"utf8");
process.stdout.write(report);
