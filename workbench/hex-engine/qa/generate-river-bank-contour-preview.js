"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const profile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
const routes=[
 {name:"Straight river",cells:[{col:0,row:0,entryDirection:"left",exitDirection:"right"},{col:1,row:0,entryDirection:"left",exitDirection:"right"},{col:2,row:0,entryDirection:"left",exitDirection:"right"},{col:3,row:0,entryDirection:"left",exitDirection:"right"}]},
 {name:"Curved river",cells:[{col:0,row:0,entryDirection:"left",exitDirection:"right"},{col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},{col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"},{col:2,row:1,entryDirection:"left",exitDirection:"right"}]}
];
const W=1500,H=850,parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
 '<rect width="100%" height="100%" fill="#eee9dc"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.bank{fill:#b7a078;stroke:#927d57;stroke-width:1}.water{fill:#548fae;stroke:#356d8c;stroke-width:1}</style>',
 '<text x="28" y="34" font-size="25" font-weight="bold">Natural bank contour QA · variation affects outer banks only</text>'];
routes.forEach((route,index)=>{
 const line=E.buildRouteCenterline(g,route.cells,{samples:64});
 const variants=[
  {label:"Smooth bank · amplitude 0",options:{}},
  {label:"Natural bank · amplitude 8 / wavelength 90",options:{bankVariation:{amplitude:8,wavelength:90,seed:42}}}
 ];
 variants.forEach((variant,j)=>{
  const result=E.buildRiverBands(line,profile,variant.options);
  const ox=35+j*730,oy=175+index*360,scale=.30,cx=ox+270,cy=oy;
  const map=pts=>pts.map(p=>(cx+(p.x-g.center(1,0).x)*scale).toFixed(2)+","+(cy+(p.y-g.center(1,0).y)*scale).toFixed(2)).join(" ");
  parts.push('<text x="'+ox+'" y="'+(oy-35)+'" font-size="20" font-weight="bold">'+route.name+' · '+variant.label+'</text>');
  result.bands.forEach(b=>parts.push('<polygon class="'+(b.kind==="water"?"water":"bank")+'" points="'+map(b.outline)+'"/>'));
 });
});
parts.push("</svg>");
const out=path.join(__dirname,"river-bank-contour-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
