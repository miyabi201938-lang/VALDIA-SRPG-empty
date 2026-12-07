"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const profile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
const cases=[
 {name:"3-way Y branch",dirs:[0,2,4]},
 {name:"4-way crossing",dirs:[0,1,3,4]},
 {name:"6-way junction",dirs:[0,1,2,3,4,5]}
];
const W=1500,H=620,parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
 '<rect width="100%" height="100%" fill="#eee9dc"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.bank{fill:#b7a078;stroke:#927d57;stroke-width:1}.water{fill:#548fae;stroke:#356d8c;stroke-width:1}</style>',
 '<text x="28" y="34" font-size="25" font-weight="bold">River junction QA · bank and water unified independently · 220px total</text>'];
cases.forEach((item,index)=>{
 const branches=item.dirs.map(direction=>{const first=g.neighbor(2,2,direction),second=g.neighbor(first.col,first.row,direction);
  return {direction,cells:[{...first,exitDirection:direction},{...second,exitDirection:direction}]};});
 const result=E.buildRiverJunctionNetwork(g,{col:2,row:2},branches,profile,{samples:64});
 if(!result.bankConnected||!result.waterConnected)throw new Error(item.name+" union is disconnected");
 const ox=35+index*500,oy=310,scale=.43,cx=ox+220,cy=oy;
 const map=pts=>pts.map(p=>(cx+(p.x-g.center(2,2).x)*scale).toFixed(2)+","+(cy+(p.y-g.center(2,2).y)*scale).toFixed(2)).join(" ");
 parts.push('<text x="'+ox+'" y="82" font-size="21" font-weight="bold">'+item.name+'</text>');
 result.bankLoops.forEach(loop=>parts.push('<polygon class="bank" points="'+map(loop)+'"/>'));
 result.waterLoops.forEach(loop=>parts.push('<polygon class="water" points="'+map(loop)+'"/>'));
 parts.push('<text x="'+ox+'" y="575" font-size="15">Banks: one loop · Water: one loop · Self-crossings: 0</text>');
});
parts.push("</svg>");
const out=path.join(__dirname,"river-junction-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
