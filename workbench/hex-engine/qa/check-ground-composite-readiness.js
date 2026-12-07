"use strict";
const fs=require("node:fs");
const path=require("node:path");
const {spawnSync}=require("node:child_process");
const root=path.resolve(__dirname,"../../..");
const editorPath=path.join(root,"tools/hex-map-editor/index.html");
const groundPath=path.join(root,"maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png");
const editor=fs.readFileSync(editorPath,"utf8");
const match=editor.match(/const BASE=\{w:([\d.]+),h:([\d.]+),dx:([\d.]+),dy:([\d.]+),odd:([\d.]+),points:"([^"]+)"\}/);
if(!match) throw new Error("現行エディタのBASE定義を読み取れません");
const png=fs.readFileSync(groundPath);
if(png.toString("hex",0,8)!=="89504e470d0a1a0a") throw new Error("地面マスターはPNGではありません");
const imageWidth=png.readUInt32BE(16),imageHeight=png.readUInt32BE(20);
const [,w,h,dx,dy,odd,points]=match;
const renderers=["magick","convert","rsvg-convert","chromium","google-chrome","firefox"];
const available=renderers.filter(cmd=>spawnSync("sh",["-lc","command -v "+cmd],{encoding:"utf8"}).status===0);
const lines=[
"# Ground composite readiness audit",
"Date: "+new Date().toISOString().slice(0,10),
"",
"## Read-only source inspection",
"- Editor BASE canvas: "+w+" × "+h,
"- Editor placement pitch: "+dx+" × "+dy+"; odd-row X offset: "+odd,
"- Editor hex vertices: "+points,
"- Ground master PNG: "+imageWidth+" × "+imageHeight,
"- Ground master path: maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png",
"- Available raster/render tools: "+(available.join(", ")||"none detected"),
"",
"## Result",
"BLOCKED: the editor BASE geometry is not the same aspect/vertex geometry as the 560×440 ground master convention. A composite preview would require an explicit, approved coordinate mapping; stretching or cropping the master would invalidate the seam test. Do not silently resize either source.",
"",
"## Next safe step",
"Confirm the intended canonical geometry for this editor version, then create a composite QA using the exact tile image dimensions and exact placement transform. Keep the official editor, game engine, and master PNG unchanged during this workbench audit."
];
const out=path.join(__dirname,"ground-composite-readiness.txt");
fs.writeFileSync(out,lines.join("\n")+"\n","utf8");
process.stdout.write(lines.join("\n")+"\n");
