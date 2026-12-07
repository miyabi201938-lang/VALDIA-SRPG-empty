"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const profile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
const route=[{col:0,row:0,entryDirection:"left",exitDirection:"right"},{col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},
 {col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"},{col:2,row:1,entryDirection:"left",exitDirection:"right"}];
const line=E.buildRouteCenterline(g,route,{samples:80});
const bands=E.buildRiverBands(line,profile,{bankVariation:{amplitude:7,wavelength:95,seed:42}}).bands;
const W=1440,H=680,scale=.34;
const panels=[{name:"SEA · 河口→海",body:"sea",x:20},{name:"LAKE · 河口→湖",body:"lake",x:730}];
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
 '<rect width="100%" height="100%" fill="#eee9dc"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.bank{fill:#b7a078;stroke:#927d57;stroke-width:1}.river{fill:#548fae;stroke:#356d8c;stroke-width:1}.body{fill:#7daec2}.shallow{fill:#b8d5d5;opacity:.82}</style>'];
panels.forEach(panel=>{
 const baseX=panel.x,baseY=320,origin=g.center(1,0);
 const map=p=>({x:baseX+240+(p.x-origin.x)*scale,y:baseY+(p.y-origin.y)*scale});
 const poly=pts=>pts.map(p=>{const q=map(p);return q.x.toFixed(2)+","+q.y.toFixed(2)}).join(" ");
 const mouth=E.buildRiverMouthTransition(line,profile,{waterBody:panel.body,mouthLength:170,expansion:1.8});
 const end=line.samples.at(-1),before=line.samples.at(-2);
 const tangent={x:(end.x-before.x)/Math.hypot(end.x-before.x,end.y-before.y),y:(end.y-before.y)/Math.hypot(end.x-before.x,end.y-before.y)};
 const shoreCenter={x:end.x+tangent.x*250,y:end.y+tangent.y*250};
 const shoreline=[];
 for(let i=0;i<=48;i++){
  const theta=-Math.PI/2+Math.PI*i/48;
  shoreline.push({x:shoreCenter.x-180*Math.cos(theta),y:shoreCenter.y+340*Math.sin(theta)});
 }
 shoreline.push({x:shoreCenter.x+900,y:shoreCenter.y+340},{x:shoreCenter.x+900,y:shoreCenter.y-340});
 const delta=E.buildRiverDeltaTransition(line,profile,{waterBody:panel.body,mouthLength:360,spread:340,distributaries:3,waterbodyPolygon:shoreline});
 const clippedMouth=E.buildRiverMouthTransition(line,profile,{waterBody:panel.body,mouthLength:170,expansion:1.8,waterbodyPolygon:shoreline});
 const shore=map(mouth.riverEnd),far=map(mouth.mouthEnd);
 parts.push('<text x="'+(baseX+24)+'" y="42" font-size="25" font-weight="bold">'+panel.name+'</text>');
 parts.push('<polygon class="body" points="'+poly(shoreline)+'"/>');
 bands.forEach(b=>parts.push('<polygon class="'+(b.kind==="water"?"river":"bank")+'" points="'+poly(b.outline)+'"/>'));
 if(clippedMouth.leftBankPolygon.length)parts.push('<polygon class="bank" points="'+poly(clippedMouth.leftBankPolygon)+'"/>');
 if(clippedMouth.rightBankPolygon.length)parts.push('<polygon class="bank" points="'+poly(clippedMouth.rightBankPolygon)+'"/>');
 parts.push('<polygon class="river" points="'+poly(clippedMouth.waterPolygon)+'"/>');
 if(delta.rootTransition.length)parts.push('<polygon class="river" points="'+poly(delta.rootTransition)+'"/>');
 delta.sandbars.forEach(z=>parts.push('<polygon class="bank" points="'+poly(z)+'"/>'));
 delta.distributaries.forEach(ch=>parts.push('<polygon class="river" points="'+poly(ch.outline)+'"/>'));
 delta.shallowZones.forEach(z=>parts.push('<polygon class="shallow" points="'+poly(z)+'"/>'));
 clippedMouth.shallowZones.forEach(z=>parts.push('<polygon class="shallow" points="'+poly(z)+'"/>'));
 parts.push('<text x="'+(baseX+24)+'" y="642" font-size="16">Curved convex shoreline · clipped distributaries · sandbars · shallows</text>');
});
parts.push("</svg>");
const out=path.join(__dirname,"river-mouth-transition-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
