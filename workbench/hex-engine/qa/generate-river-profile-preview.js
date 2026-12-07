"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const profile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
const routes=[
 {name:"Straight river",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"right"},
  {col:2,row:0,entryDirection:"left",exitDirection:"right"}]},
 {name:"Curved river",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},
  {col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"},
  {col:2,row:1,entryDirection:"left",exitDirection:"right"}]}
];
const W=1400,H=760,parts=[
 `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
 '<rect width="100%" height="100%" fill="#eee9dc"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:2}.bank{fill:#b7a078}.water{fill:#548fae}</style>',
 '<text x="28" y="34" font-size="24" font-weight="bold">River profile QA · provisional test widths (not final asset standard)</text>'
];
routes.forEach((route,index)=>{
 const line=E.buildRouteCenterline(g,route.cells,{samples:48});
 const result=E.buildRiverBands(line,profile);
 const ox=index===0?60:730,oy=300,scale=.38,cx=ox+280,cy=oy;
 parts.push('<text x="'+ox+'" y="82" font-size="20" font-weight="bold">'+route.name+'</text>');
 const cells=route.cells;
 cells.forEach(cell=>{
  const poly=g.polygon(cell.col,cell.row).map(p=>({x:cx+(p.x-g.center(1,0).x)*scale,y:cy+(p.y-g.center(1,0).y)*scale}));
  parts.push('<polygon class="hex" points="'+poly.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ")+'"/>');
 });
 result.bands.forEach(band=>{
  parts.push('<polygon class="'+(band.kind==="water"?"water":"bank")+'" points="'+band.outline.map(p=>(cx+(p.x-g.center(1,0).x)*scale).toFixed(2)+","+(cy+(p.y-g.center(1,0).y)*scale).toFixed(2)).join(" ")+'"/>');
 });
 parts.push('<text x="'+ox+'" y="650" font-size="15">QA fixture: water 100px · banks 60px each (provisional)</text>');
});
parts.push("</svg>");
const out=path.join(__dirname,"river-profile-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
