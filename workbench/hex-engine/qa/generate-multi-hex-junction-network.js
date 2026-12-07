"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const dirs=["upperRight","lowerRight","left"];
const branches=dirs.map((direction,index)=>{
 const d=E.DIRECTIONS.indexOf(direction),first=g.neighbor(2,2,d),second=g.neighbor(first.col,first.row,d);
 if(index===0){
  const third=g.neighbor(second.col,second.row,1);
  return {direction,cells:[{...first,exitDirection:direction},{...second,exitDirection:"right"},{...third,exitDirection:"right"}]};
 }
 return {direction,cells:[{...first,exitDirection:direction},{...second,exitDirection:direction}]};
});
const widths=[140,220],W=1600,H=1050,parts=[
`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
'<rect width="100%" height="100%" fill="#f3efe6"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:2}.road{fill:#b58a58;stroke:none}.node{fill:#b58a58}</style>',
'<text x="30" y="34" font-size="24" font-weight="bold">Multi-hex shared-node network · branch routes · diagnostic geometry</text>'];
widths.forEach((width,wi)=>{
 const net=E.buildJunctionNetwork(g,{col:2,row:2},branches,width,{samples:48});
 const x0=40+wi*780,y0=100,scale=.26,cx=x0+390,cy=y0+350;
 parts.push('<text x="'+x0+'" y="78" font-size="20" font-weight="bold">Band width '+width+'px</text>');
 const cells=new Map();
 net.branches.forEach(b=>b.segments.forEach(s=>cells.set(s.col+","+s.row,{col:s.col,row:s.row})));
 cells.set("2,2",{col:2,row:2});
 cells.forEach(cell=>{
  const poly=g.polygon(cell.col,cell.row).map(p=>({x:cx+(p.x-g.center(2,2).x)*scale,y:cy+(p.y-g.center(2,2).y)*scale}));
  parts.push('<polygon class="hex" points="'+poly.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ")+'"/>');
 });
 net.branches.forEach(b=>{
  const pts=b.ribbon.outline.map(p=>({x:cx+(p.x-g.center(2,2).x)*scale,y:cy+(p.y-g.center(2,2).y)*scale}));
  parts.push('<polygon class="road" points="'+pts.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ")+'"/>');
 });
 const center=net.junction.center;
 parts.push('<circle class="node" cx="'+cx+'" cy="'+cy+'" r="'+(net.junction.nodeRadius*scale)+'"/>');
 parts.push('<text x="'+x0+'" y="850" font-size="15">1 curved branch + 2 straight branches · '+net.branches.map(b=>b.joins.map(j=>j.error.toFixed(4)).join(",")).join(" / ")+' join error</text>');
 parts.push('<text x="'+x0+'" y="878" font-size="13">Diagnostic overlay only; polygon union / terrain texture not yet applied</text>');
});
parts.push("</svg>");
const out=path.join(__dirname,"multi-hex-junction-network.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
