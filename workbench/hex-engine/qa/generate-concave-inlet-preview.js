"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const bay=[{x:0,y:0},{x:10,y:0},{x:10,y:3},{x:3,y:3},{x:3,y:7},{x:10,y:7},{x:10,y:10},{x:0,y:10}];
const line=[{x:6,y:5},{x:4,y:5}];
const profile=E.createRiverProfile({waterWidth:1.2,leftBankWidth:.55,rightBankWidth:.55});
const mainBands=E.buildRiverBands(line,profile).bands;
const delta=E.buildRiverDeltaTransition(line,profile,{waterBody:"sea",mouthLength:6,spread:6,distributaries:3,waterbodyPolygon:bay});
const mouth=E.buildRiverMouthTransition(line,profile,{waterBody:"sea",mouthLength:6,expansion:1.8,waterbodyPolygon:bay});
const W=900,H=720,scale=58,ox=150,oy=70;
const map=p=>({x:ox+p.x*scale,y:oy+p.y*scale});
const poly=pts=>pts.map(p=>{const q=map(p);return q.x.toFixed(2)+","+q.y.toFixed(2)}).join(" ");
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
'<rect width="100%" height="100%" fill="#eee9dc"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.water{fill:#7daec2;stroke:#7daec2;stroke-width:1}.river{fill:#397f9f;stroke:#397f9f;stroke-width:1}.bank{fill:#b7a078;stroke:#927d57;stroke-width:1}.shallow{fill:#b8d5d5;stroke:#b8d5d5;stroke-width:1}</style>',
'<text x="36" y="38" font-size="25" font-weight="bold">Concave bay / inlet · river-mouth clipping QA</text>',
'<polygon class="water" points="'+poly(bay)+'"/>'];
const drawFragments=(polys,cls)=>polys.forEach(p=>{if(p.length>=3)parts.push('<polygon class="'+cls+'" points="'+poly(p)+'"/>');});
mainBands.forEach(b=>drawFragments([b.outline],b.kind==="water"?"river":"bank"));
drawFragments(delta.rootTransitions,"river");
drawFragments(delta.rootConnection.length?[delta.rootConnection]:[],"river");
drawFragments(delta.distributaries.flatMap(ch=>ch.outlines),"river");
drawFragments(delta.sandbars,"bank");
drawFragments(delta.shallowZones,"shallow");
if(mouth.leftBankPolygon.length)drawFragments([mouth.leftBankPolygon],"bank");
if(mouth.rightBankPolygon.length)drawFragments([mouth.rightBankPolygon],"bank");
drawFragments(mouth.waterPolygons,"river");
drawFragments(mouth.shallowZones,"shallow");
const end=map(mouth.riverEnd),bank=map(mouth.bankEnd);
parts.push('<circle cx="'+end.x+'" cy="'+end.y+'" r="5" fill="#202020"/>',
'<circle cx="'+bank.x+'" cy="'+bank.y+'" r="5" fill="#d44"/>',
'<text x="36" y="670" font-size="17">Red dot: bank termination · shorelineReached='+mouth.shorelineReached+' · bankLength='+mouth.bankLength.toFixed(2)+'</text>',
'<text x="36" y="695" font-size="14">Separate clipped fragments are drawn independently; this is a geometry QA preview, not final art.</text>',
"</svg>");
const out=path.join(__dirname,"concave-inlet-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
