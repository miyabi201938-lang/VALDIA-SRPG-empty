"use strict";
// WORKBENCH ONLY: create a four-way real-master visual comparison. No production files are changed.
const fs=require("node:fs"),path=require("node:path");
const W=513.4,H=592.777,DX=513.4,DY=444.583,ODD=256.7,BG="#66765e";
const imagePath=path.resolve(__dirname,"../../../maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png");
const png=fs.readFileSync(imagePath);
if(png.readUInt32BE(16)!==560||png.readUInt32BE(20)!==440)throw new Error("Unexpected ground master PNG dimensions");
const dataUrl="data:image/png;base64,"+png.toString("base64");
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const cells=[];
for(let c=0;c<5;c++)for(let r=0;r<5;r++)cells.push({c,r,x:c*DX+(r%2)*ODD,y:r*DY});
const modes=[{id:"current",label:"CURRENT — 100% expansion",factor:1},{id:"half",label:"CANDIDATE — 50% expansion",factor:.5},{id:"quarter",label:"CANDIDATE — 25% expansion",factor:.25},{id:"strict",label:"CANDIDATE — strict clip",factor:0}];
const bleed=.75,sceneW=5.5*W,sceneH=4*DY+H,titleH=42,gap=36,panelW=sceneW;
const out=['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+(panelW*4+gap*3)+'" height="'+(sceneH+titleH)+'" viewBox="0 0 '+(panelW*4+gap*3)+' '+(sceneH+titleH)+'">'];
out.push('<defs><image id="ground" xlink:href="'+dataUrl+'" x="'+(-bleed)+'" y="'+(-bleed)+'" width="'+(W+2*bleed)+'" height="'+(H+2*bleed)+'" preserveAspectRatio="none"/>');
for(const mode of modes)for(const cell of cells){
 const b=bleed*mode.factor,sx=(W+2*b)/W,sy=(H+2*b)/H,id=mode.id+"-"+cell.c+"-"+cell.r;
 const transform=mode.factor>0?' transform="translate('+(-b)+' '+(-b)+') scale('+sx+' '+sy+')"':"";
 out.push('<clipPath id="'+id+'" clipPathUnits="userSpaceOnUse"><polygon points="'+points.map(p=>p.join(",")).join(" ")+'"'+transform+'/></clipPath>');
}
out.push('</defs><rect width="100%" height="100%" fill="#0b1016"/>');
for(let i=0;i<modes.length;i++){
 const mode=modes[i],panelX=i*(panelW+gap);
 out.push('<text x="'+(panelX+12)+'" y="27" fill="#f0d79b" font-size="22" font-family="sans-serif">'+mode.label+'</text>');
 for(const cell of cells){
  const id=mode.id+"-"+cell.c+"-"+cell.r,poly=points.map(p=>p.join(",")).join(" ");
  out.push('<g transform="translate('+(panelX+cell.x)+' '+(titleH+cell.y)+')"><polygon points="'+poly+'" fill="'+BG+'"/><use xlink:href="#ground" clip-path="url(#'+id+')"/></g>');
 }
}
out.push('</svg>');
const target=path.join(__dirname,"ground-real-master-clip-candidates.svg");
fs.writeFileSync(target,out.join(""));
process.stdout.write("Created "+target+" using the read-only 560x440 ground master; 4 modes, 5x5 cells each.\n");
