"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const widths=[140,220], pairs=[];
for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)pairs.push({a,b});
const cellW=390,cellH=360,margin=30,gap=24;
const width=margin*2+cellW*widths.length+gap*(widths.length-1);
const height=margin*2+cellH*3;
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
'<rect width="100%" height="100%" fill="#f3efe6"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:1.5}.road{fill:#b58a58;stroke:#765633;stroke-width:1.2}</style>',
'<text x="28" y="24" font-size="18" font-weight="bold">Broad curve QA — 140px vs 220px · all 15 edge pairs · diagnostic only</text>'];
pairs.forEach((pair,index)=>{
 const row=Math.floor(index/5),col=index%5;
 widths.forEach((w,wi)=>{
  const ox=margin+wi*(cellW+gap)+col*(cellW/5),oy=margin+row*cellH+20;
  const line=E.buildCenterline(g,0,0,pair.a,pair.b,{samples:96});
  const band=E.buildRibbon(line,w);
  const scale=.42, cx=ox+cellW/10, cy=oy+cellH/2;
  const map=p=>({x:cx+p.x*scale,y:cy+p.y*scale});
  const hex=g.polygon(0,0).map(map).map(p=>p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ");
  const road=band.outline.map(map).map(p=>p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ");
  parts.push('<polygon class="hex" points="'+hex+'"/>');
  parts.push('<polygon class="road" points="'+road+'"/>');
  parts.push('<text x="'+(ox+4)+'" y="'+(oy+18)+'" font-size="12">'+E.DIRECTIONS[pair.a]+' → '+E.DIRECTIONS[pair.b]+'</text>');
  parts.push('<text x="'+(ox+4)+'" y="'+(oy+cellH-8)+'" font-size="12">'+w+'px · intersections '+E.findSelfIntersections(band.outline,true).length+'</text>');
 });
});
parts.push("</svg>");
const out=path.join(__dirname,"broad-curve-width-preview.svg");
fs.writeFileSync(out,parts.join("\n"),"utf8");
process.stdout.write(out+"\n");
