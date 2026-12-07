"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const widths=[140,220],pairs=[];
for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)pairs.push({a,b});
const cardW=250,cardH=270,margin=28,panelGap=64;
const panelW=cardW*5;
const svgW=margin*2+panelW*2+panelGap,svgH=margin*2+cardH*3+34;
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">`,
'<rect width="100%" height="100%" fill="#f3efe6"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:1.5}.road{fill:#b58a58;stroke:#765633;stroke-width:1}</style>',
'<text x="28" y="24" font-size="20" font-weight="bold">Broad curve stress test — 140px vs 220px · all 15 edge pairs · not asset dimensions</text>'];
widths.forEach((w,wi)=>{
 const panelX=margin+wi*(panelW+panelGap);
 parts.push('<text x="'+panelX+'" y="54" font-size="18" font-weight="bold">'+w+'px road band</text>');
 pairs.forEach((pair,index)=>{
  const col=index%5,row=Math.floor(index/5);
  const cardX=panelX+col*cardW,cardY=margin+34+row*cardH;
  const line=E.buildCenterline(g,0,0,pair.a,pair.b,{samples:96});
  const band=E.buildRibbon(line,w);
  const scale=.30,cx=cardX+cardW/2,cy=cardY+132;
  const map=p=>({x:cx+(p.x-256.7)*scale,y:cy+(p.y-296.3885)*scale});
  const hex=g.polygon(0,0).map(map).map(p=>p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ");
  const road=band.outline.map(map).map(p=>p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ");
  parts.push('<rect x="'+(cardX+4)+'" y="'+(cardY+4)+'" width="'+(cardW-8)+'" height="'+(cardH-8)+'" rx="8" fill="#faf8f2" stroke="#d3cbbb"/>');
  parts.push('<text x="'+(cardX+12)+'" y="'+(cardY+25)+'" font-size="12">'+E.DIRECTIONS[pair.a]+' → '+E.DIRECTIONS[pair.b]+'</text>');
  parts.push('<polygon class="hex" points="'+hex+'"/>');
  parts.push('<polygon class="road" points="'+road+'"/>');
  parts.push('<text x="'+(cardX+12)+'" y="'+(cardY+cardH-14)+'" font-size="11">outline crossings: '+E.findSelfIntersections(band.outline,true).length+'</text>');
 });
});
parts.push("</svg>");
const out=path.join(__dirname,"broad-curve-width-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
