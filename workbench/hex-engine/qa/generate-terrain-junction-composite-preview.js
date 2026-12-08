"use strict";
const fs=require("node:fs"),path=require("node:path"),E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const specs=[
 {title:"ROAD · T junction",kind:"road",dirs:[0,3,4]},
 {title:"ROAD · Y junction",kind:"road",dirs:[0,2,4]},
 {title:"ROAD · four-way crossing",kind:"road",dirs:[0,1,3,4]},
 {title:"RIVER · Y junction",kind:"river",dirs:[0,2,4]},
 {title:"RIVER · four-way",kind:"river",dirs:[0,1,3,4]},
 {title:"RIVER · six-way",kind:"river",dirs:[0,1,2,3,4,5]}
];
const W=1800,H=1120,cardW=590,cardH=350,scale=.245,parts=[
 '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">',
 '<rect width="100%" height="100%" fill="#eee9dc"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#c4b994;stroke:#756b58;stroke-width:2}.road{fill:#a77a49;stroke:#775535;stroke-width:2;stroke-linejoin:round}.bank{fill:#b8a078;stroke:#927d57;stroke-width:1}.water{fill:#548fae;stroke:#356d8c;stroke-width:1}.port{fill:#fff;stroke:#a12d22;stroke-width:2}</style>',
 '<text x="28" y="34" font-size="25" font-weight="bold">Terrain composite junction QA · diagnostic only</text>'
],report=[];
specs.forEach((spec,index)=>{
 const col=index%3,row=Math.floor(index/3),x=18+col*cardW,y=55+row*cardH,cx=x+cardW/2,cy=y+150,origin=g.center(2,2);
 const map=p=>({x:cx+(p.x-origin.x)*scale,y:cy+(p.y-origin.y)*scale});
 const poly=pts=>pts.map(p=>{const q=map(p);return q.x.toFixed(2)+","+q.y.toFixed(2)}).join(" ");
 const branches=spec.dirs.map(direction=>{
  const first=g.neighbor(2,2,direction);
  return {direction,cells:[{...first,exitDirection:direction}]};
 });
 const cells=new Map([["2,2",{col:2,row:2}]]);
 branches.forEach(b=>b.cells.forEach(c=>cells.set(c.col+","+c.row,c)));
 cells.forEach(c=>parts.push('<polygon class="hex" points="'+poly(g.polygon(c.col,c.row))+'"/>'));
 let result,loopCount,joinErrors=[],crossings=0,nodeDiameter=0;
 if(spec.kind==="road"){
  result=E.buildJunctionNetwork(g,{col:2,row:2},branches,140,{samples:56});
  result.unionLoops.forEach(loop=>parts.push('<polygon class="road" points="'+poly(loop)+'"/>'));
  loopCount=result.unionLoops.length;
  nodeDiameter=result.junction.nodeDiameter;
  joinErrors=result.branches.flatMap(b=>b.joins.map(j=>j.error));
  crossings=result.unionLoops.reduce((n,l)=>n+E.findSelfIntersections(l,true).length,0);
 }else{
  const profile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
  result=E.buildRiverJunctionNetwork(g,{col:2,row:2},branches,profile,{samples:56});
  if(!result.bankConnected||!result.waterConnected)throw new Error(spec.title+" disconnected bank/water union");
  result.bankLoops.forEach(loop=>parts.push('<polygon class="bank" points="'+poly(loop)+'"/>'));
  result.waterLoops.forEach(loop=>parts.push('<polygon class="water" points="'+poly(loop)+'"/>'));
  loopCount=result.bankLoops.length+"/"+result.waterLoops.length;
  nodeDiameter=result.network.junction.nodeDiameter;
  joinErrors=[];
 }
 spec.dirs.forEach(d=>{const q=map(g.port(2,2,d));parts.push('<circle class="port" cx="'+q.x+'" cy="'+q.y+'" r="4"/>');});
 parts.push('<text x="'+(x+14)+'" y="'+(y+25)+'" font-size="19" font-weight="bold">'+spec.title+'</text>');
 const connected=spec.kind==="road"?result.unionConnected:(result.bankConnected&&result.waterConnected);
 const joinMax=Math.max(0,...joinErrors);
 parts.push('<text x="'+(x+14)+'" y="'+(y+310)+'" font-size="14">branches '+spec.dirs.length+' · loops '+loopCount+' · node dia '+nodeDiameter.toFixed(1)+' · join max '+joinMax.toFixed(4)+' · '+(connected?"connected":"DISCONNECTED")+'</text>');
 report.push({title:spec.title,branches:spec.dirs.length,loopCount,nodeDiameter,joinMax,connected,crossings});
});
parts.push("</svg>");
const svg=path.join(__dirname,"terrain-junction-composite-preview.svg");
fs.writeFileSync(svg,parts.join("\n"),"utf8");
if(report.some(r=>!r.connected)||report.some(r=>r.joinMax>0.01)||report.some(r=>r.crossings>0))throw new Error("junction composite QA failed: "+JSON.stringify(report));
const qa=["# Terrain junction composite QA","",...report.map(r=>"- "+r.title+": branches "+r.branches+"; loops "+r.loopCount+"; max join error "+r.joinMax.toFixed(6)+"; connected "+r.connected+"; self-crossings "+r.crossings),"","- Synthetic terrain hexes with diagnostic middle-layer road/river geometry.","- Road width 140 logical px; river water 100px + banks 60px each. Provisional comparison values only.","- T/Y/four-way/six-way are diagnostic direction sets; no final art approval.","- No production editor, PNG assets, master library, or user maps modified."].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"terrain-junction-composite-qa.txt"),qa);
process.stdout.write(qa);
