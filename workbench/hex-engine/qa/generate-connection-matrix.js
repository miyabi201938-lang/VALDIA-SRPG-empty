"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
  width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,
  oddRowOffsetX:256.7,orientation:"odd-r",
  vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const scale=0.22, cellW=190, cellH=185, cols=3;
const pairs=[];
for(let a=0;a<6;a++) for(let b=a+1;b<6;b++) pairs.push([a,b]);
const rows=Math.ceil(pairs.length/cols);
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${cols*cellW}" height="${rows*cellH}" viewBox="0 0 ${cols*cellW} ${rows*cellH}">`,
'<rect width="100%" height="100%" fill="#f4f0e7"/>',
'<style>text{font-family:Arial,sans-serif;font-size:10px;fill:#29251f}.hex{fill:#e4ddcd;stroke:#766e60;stroke-width:1.5}.road{fill:#a77b45;stroke:#59452f;stroke-width:1.2;stroke-linejoin:round}.port{fill:#b3261e}</style>'];
pairs.forEach(([a,b],idx)=>{
  const x=(idx%cols)*cellW, y=Math.floor(idx/cols)*cellH;
  const cx=x+cellW/2, cy=y+94;
  const poly=g.polygon(0,0).map(p=>`${cx+(p.x-256.7)*scale},${cy+(p.y-296.3885)*scale}`).join(" ");
  const curve=E.buildCenterline(g,0,0,a,b,{samples:64});
  const ribbon=E.buildRibbon(curve,42);
  const outline=ribbon.outline.map(p=>({x:cx+(p.x-256.7)*scale,y:cy+(p.y-296.3885)*scale}));
  const d=E.toSvgPath(outline,true);
  const pa=g.port(0,0,a), pb=g.port(0,0,b);
  parts.push(`<g><polygon class="hex" points="${poly}"/><path class="road" d="${d}"/><circle class="port" cx="${cx+(pa.x-256.7)*scale}" cy="${cy+(pa.y-296.3885)*scale}" r="2.5"/><circle class="port" cx="${cx+(pb.x-256.7)*scale}" cy="${cy+(pb.y-296.3885)*scale}" r="2.5"/><text x="${x+8}" y="${y+15}">${E.DIRECTIONS[a]} → ${E.DIRECTIONS[b]}</text></g>`);
});
parts.push("</svg>");
const out=path.join(__dirname,"connection-matrix.svg");
fs.writeFileSync(out,parts.join("\n"),"utf8");
process.stdout.write(out+"\n");
