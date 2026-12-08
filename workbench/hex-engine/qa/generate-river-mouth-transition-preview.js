"use strict";
const fs=require("node:fs"),path=require("node:path"),E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const profile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
const route=[{col:0,row:0,entryDirection:"left",exitDirection:"right"},{col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},{col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"},{col:2,row:1,entryDirection:"left",exitDirection:"right"}];
const line=E.buildRouteCenterline(g,route,{samples:80});
const bands=E.buildRiverBands(line,profile,{bankVariation:{amplitude:7,wavelength:95,seed:42}}).bands;
const W=1440,H=720,panels=[{name:"SEA — RIVER MOUTH",body:"sea",x:0},{name:"LAKE — RIVER MOUTH",body:"lake",x:720}];
const reports=[],parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,'<rect width="100%" height="100%" fill="#eee9dc"/>','<style>text{font-family:Arial,sans-serif;fill:#29251f}.bank{fill:#b7a078;stroke:#927d57;stroke-width:1}.river{fill:#548fae;stroke:#356d8c;stroke-width:1}.body{fill:#7daec2}.shallow{fill:#b8d5d5;opacity:.82}</style>'];
for(const panel of panels){
 const mouth=E.buildRiverMouthTransition(line,profile,{waterBody:panel.body,mouthLength:170,expansion:1.8});
 const end=line.samples.at(-1),before=line.samples.at(-2),len=Math.hypot(end.x-before.x,end.y-before.y);
 const tangent={x:(end.x-before.x)/len,y:(end.y-before.y)/len},shoreCenter={x:end.x+tangent.x*250,y:end.y+tangent.y*250};
 const shoreline=[];
 for(let i=0;i<=48;i++){const theta=-Math.PI/2+Math.PI*i/48;shoreline.push({x:shoreCenter.x-180*Math.cos(theta),y:shoreCenter.y+340*Math.sin(theta)});}
 shoreline.push({x:shoreCenter.x+900,y:shoreCenter.y+340},{x:shoreCenter.x+900,y:shoreCenter.y-340});
 const delta=E.buildRiverDeltaTransition(line,profile,{waterBody:panel.body,mouthLength:360,spread:340,distributaries:3,sandbars:true,waterbodyPolygon:shoreline});
 const clipped=E.buildRiverMouthTransition(line,profile,{waterBody:panel.body,mouthLength:170,expansion:1.8,waterbodyPolygon:shoreline});
 const shapes=[{kind:"body",pts:shoreline},...bands.map(b=>({kind:b.kind==="water"?"river":"bank",pts:b.outline})),
  ...[clipped.leftBankPolygon,clipped.rightBankPolygon].filter(p=>p.length).map(pts=>({kind:"bank",pts})),
  {kind:"river",pts:clipped.waterPolygon},...(delta.rootTransition.length?[{kind:"river",pts:delta.rootTransition}]:[]),
  ...delta.sandbars.map(pts=>({kind:"bank",pts})),...delta.distributaries.map(ch=>({kind:"river",pts:ch.outline})),
  ...delta.shallowZones.map(pts=>({kind:"shallow",pts})),...clipped.shallowZones.map(pts=>({kind:"shallow",pts}))];
 const all=shapes.flatMap(s=>s.pts),finite=all.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
 const minX=Math.min(...all.map(p=>p.x)),maxX=Math.max(...all.map(p=>p.x)),minY=Math.min(...all.map(p=>p.y)),maxY=Math.max(...all.map(p=>p.y));
 const box={x:panel.x+28,y:88,w:664,h:570},pad=12,s=Math.min((box.w-pad*2)/(maxX-minX),(box.h-pad*2)/(maxY-minY));
 const usedW=(maxX-minX)*s,usedH=(maxY-minY)*s,ox=box.x+(box.w-usedW)/2-minX*s,oy=box.y+(box.h-usedH)/2-minY*s;
 const map=p=>({x:ox+p.x*s,y:oy+p.y*s});
 const points=pts=>pts.map(p=>{const q=map(p);return q.x.toFixed(2)+","+q.y.toFixed(2)}).join(" ");
 parts.push('<text x="'+(panel.x+28)+'" y="48" font-size="24" font-weight="bold">'+panel.name+'</text>');
 parts.push('<rect x="'+box.x+'" y="'+box.y+'" width="'+box.w+'" height="'+box.h+'" fill="#e5dfd2" stroke="#b9ad98"/>');
 for(const shape of shapes)if(shape.pts.length>=3)parts.push('<polygon class="'+shape.kind+'" points="'+points(shape.pts)+'"/>');
 parts.push('<text x="'+(panel.x+28)+'" y="692" font-size="15">Water body · banks · mouth · shallows · sandbars · 3 distributaries</text>');
 reports.push({waterBody:panel.body,finite,shapeCount:shapes.length,distributaries:delta.distributaries.length,sandbars:delta.sandbars.length,deltaShallowZones:delta.shallowZones.length,mouthShallowZones:clipped.shallowZones.length,shorelineReached:clipped.shorelineReached,waterBridgeVertices:clipped.waterBridge.length,leftBankLength:+clipped.bankLength.toFixed(3),fitScale:s.toFixed(5),bounds:[minX,minY,maxX,maxY],allGeometryInsidePanel:all.every(p=>{const q=map(p);return q.x>=box.x-0.1&&q.x<=box.x+box.w+0.1&&q.y>=box.y-0.1&&q.y<=box.y+box.h+0.1})});
}
parts.push("</svg>");
const out=path.join(__dirname,"river-mouth-transition-preview.svg");fs.writeFileSync(out,parts.join("\n"),"utf8");
const report=["# River mouth transition preview QA","- Diagnostic geometry only; not final pixel art or editor integration.",...reports.map(r=>"- "+r.waterBody+": finite="+r.finite+", shapes="+r.shapeCount+", distributaries="+r.distributaries+", sandbars="+r.sandbars+", delta shallows="+r.deltaShallowZones+", mouth shallows="+r.mouthShallowZones+", shoreline reached="+r.shorelineReached+", water bridge vertices="+r.waterBridgeVertices+", bank length="+r.leftBankLength+", auto-fit="+r.allGeometryInsidePanel+", fit scale="+r.fitScale)].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"river-mouth-transition-qa.txt"),report);
if(reports.some(r=>!r.finite||!r.allGeometryInsidePanel||r.distributaries!==3||r.sandbars===0||!r.shorelineReached||r.waterBridgeVertices<4||r.leftBankLength<=0))throw new Error("River mouth preview geometry/fit QA failed: "+JSON.stringify(reports));
process.stdout.write(report);
