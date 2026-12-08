"use strict";
// WORKBENCH ONLY. Diagnostic tint variants are NOT authentic sand/soil master assets.
const fs=require("node:fs"),path=require("node:path");
const W=513.4,H=592.777,DX=513.4,DY=444.583,ODD=256.7,BG="#66765e",bleed=.75;
const imagePath=path.resolve(__dirname,"../../../maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png");
const png=fs.readFileSync(imagePath);
if(png.readUInt32BE(16)!==560||png.readUInt32BE(20)!==440)throw new Error("Unexpected ground master PNG dimensions");
const href="data:image/png;base64,"+png.toString("base64");
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const cells=[];
for(let c=0;c<5;c++)for(let r=0;r<5;r++)cells.push({c,r,x:c*DX+(r%2)*ODD,y:r*DY});
const materials=[
 {id:"grass",label:"GRASS — original master",tint:null},
 {id:"sand",label:"SAND — diagnostic tint only",tint:"#d9bd78"},
 {id:"soil",label:"SOIL — diagnostic tint only",tint:"#956344"},
 {id:"dry",label:"DRY GRASS — diagnostic tint only",tint:"#a4a35a"}
];
const modes=[{id:"half",label:"50% EXPANDED CLIP",factor:.5},{id:"strict",label:"STRICT HEX CLIP",factor:0}];
const sceneW=5.5*W,sceneH=4*DY+H,titleH=58,gap=48,panelW=sceneW;
const out=['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+(panelW*2+gap)+'" height="'+(sceneH+titleH)+'" viewBox="0 0 '+(panelW*2+gap)+' '+(sceneH+titleH)+'">'];
out.push('<defs><image id="ground" xlink:href="'+href+'" x="'+(-bleed)+'" y="'+(-bleed)+'" width="'+(W+2*bleed)+'" height="'+(H+2*bleed)+'" preserveAspectRatio="none"/>');
for(const mode of modes)for(const cell of cells){
 const b=bleed*mode.factor,sx=(W+2*b)/W,sy=(H+2*b)/H,id=mode.id+"-"+cell.c+"-"+cell.r;
 const transform=mode.factor>0?' transform="translate('+(-b)+' '+(-b)+') scale('+sx+' '+sy+')"':"";
 out.push('<clipPath id="'+id+'" clipPathUnits="userSpaceOnUse"><polygon points="'+points.map(p=>p.join(",")).join(" ")+'"'+transform+'/></clipPath>');
}
out.push('</defs><rect width="100%" height="100%" fill="#0b1016"/>');
for(let i=0;i<modes.length;i++){
 const mode=modes[i],panelX=i*(panelW+gap);
 out.push('<text x="'+(panelX+12)+'" y="25" fill="#f0d79b" font-size="21" font-family="sans-serif">'+mode.label+'</text>');
 out.push('<text x="'+(panelX+12)+'" y="47" fill="#d2d7dc" font-size="13" font-family="sans-serif">Tinted cells are visual diagnostics, not real master assets</text>');
 for(const cell of cells){
  const id=mode.id+"-"+cell.c+"-"+cell.r,poly=points.map(p=>p.join(",")).join(" ");
  const mat=materials[(cell.c+2*cell.r)%materials.length];
  out.push('<g transform="translate('+(panelX+cell.x)+' '+(titleH+cell.y)+')"><polygon points="'+poly+'" fill="'+BG+'"/><use xlink:href="#ground" clip-path="url(#'+id+')"/>');
  if(mat.tint)out.push('<polygon points="'+poly+'" fill="'+mat.tint+'" opacity=".42" style="mix-blend-mode:multiply" clip-path="url(#'+id+')"/>');
  out.push('</g>');
 }
}
out.push('</svg>');
const target=path.join(__dirname,"ground-real-master-mixed-tint-preview.svg");
fs.writeFileSync(target,out.join(""));
const report=[
 "# Real ground master mixed-tint diagnostic preview","",
 "- Source master: maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png (read-only).",
 "- Repository audit: this is the only PNG under maps/terrain/masters/ground; authentic sand/soil ground master PNGs are not yet present.",
 "- 5×5 odd-r cell fixture; 50% expanded clip compared with strict hex clip.",
 "- Original grass master is reused in all cells. Sand/soil/dry-grass color overlays are diagnostic tints only, not substitutes for genuine master assets.",
 "- Purpose: visually inspect clipping and material-boundary ownership under adjacent contrasting color treatments. This does not validate authentic material texture continuity or production editor behavior.",
 "- Workbench only; no master PNG, official editor, game runtime, shared library, or user map modified.",""
].join("\n");
fs.writeFileSync(path.join(__dirname,"ground-real-master-mixed-tint-qa.txt"),report);
process.stdout.write(report);
