"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const cases=[
 {name:"T junction",directions:["upperRight","lowerRight","left"]},
 {name:"Y junction",directions:["upperRight","right","lowerLeft"]},
 {name:"Cross junction",directions:["upperRight","right","lowerLeft","left"]},
 {name:"Four-way alternate",directions:["upperRight","lowerRight","lowerLeft","upperLeft"]},
 {name:"Six-way junction",directions:[0,1,2,3,4,5]}
];
const W=1500,H=1000,cols=3,cardW=470,cardH=310;
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
'<rect width="100%" height="100%" fill="#f3efe6"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:2}.arm{fill:none;stroke:#b58a58;stroke-width:52;stroke-linecap:round;stroke-linejoin:round}.node{fill:#b58a58;stroke:#765633;stroke-width:2}.port{fill:#5b4630}</style>',
'<text x="30" y="32" font-size="24" font-weight="bold">Shared-node junction prototype · diagnostic geometry · width 140px</text>'];
cases.forEach((item,index)=>{
 const col=index%cols,row=Math.floor(index/cols),x=25+col*cardW,y=55+row*cardH;
 const junction=E.buildJunction(g,0,0,item.directions,140,{samples:40});
 const scale=.36,cx=x+cardW/2,cy=y+cardH/2+5;
 const map=p=>({x:cx+(p.x-256.7)*scale,y:cy+(p.y-296.3885)*scale});
 const hex=g.polygon(0,0).map(map).map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ");
 parts.push('<rect x="'+x+'" y="'+y+'" width="'+(cardW-12)+'" height="'+(cardH-12)+'" rx="10" fill="#faf8f2" stroke="#d3cbbb"/>');
 parts.push('<text x="'+(x+14)+'" y="'+(y+24)+'" font-size="17" font-weight="bold">'+item.name+'</text>');
 parts.push('<polygon class="hex" points="'+hex+'"/>');
 junction.arms.forEach(arm=>{
  const pts=[junction.center,...arm.samples].map(map);
  const d="M"+pts.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" L");
  parts.push('<path class="arm" d="'+d+'"/>');
 });
 const c=map(junction.center);
 parts.push('<circle class="node" cx="'+c.x+'" cy="'+c.y+'" r="'+(junction.nodeRadius*scale)+'"/>');
 junction.arms.forEach(arm=>{
  const p=map(arm.end);
  parts.push('<circle class="port" cx="'+p.x+'" cy="'+p.y+'" r="4"/>');
 });
 parts.push('<text x="'+(x+14)+'" y="'+(y+cardH-26)+'" font-size="13">arms: '+junction.arms.length+' · shared node · no branch merging yet</text>');
});
parts.push("</svg>");
const out=path.join(__dirname,"junction-network-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
