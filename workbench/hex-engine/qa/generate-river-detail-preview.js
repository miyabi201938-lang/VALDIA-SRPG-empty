"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const profile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
const route={cells:[{col:0,row:0,entryDirection:"left",exitDirection:"right"},{col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},
 {col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"},{col:2,row:1,entryDirection:"left",exitDirection:"right"},
 {col:3,row:1,entryDirection:"left",exitDirection:"right"}]};
const line=E.buildRouteCenterline(g,route.cells,{samples:80});
const bands=E.buildRiverBands(line,profile,{bankVariation:{amplitude:8,wavelength:90,seed:42}}).bands;
const details=E.buildRiverDetailPlacements(line,profile,{seed:123,shallowSpacing:90,sandbarSpacing:210,stoneSpacing:65});
const W=1450,H=620,scale=.42,cx=725,cy=305;
const map=pts=>pts.map(p=>(cx+(p.x-g.center(1,0).x)*scale).toFixed(2)+","+(cy+(p.y-g.center(1,0).y)*scale).toFixed(2)).join(" ");
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
 '<rect width="100%" height="100%" fill="#eee9dc"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.bank{fill:#b7a078;stroke:#927d57;stroke-width:1}.water{fill:#548fae;stroke:#356d8c;stroke-width:1}.shallow{fill:#b8d5d5;opacity:.72}.sandbar{fill:#d7c18c;opacity:.86}.stone{fill:#665f55;stroke:#3f3a34;stroke-width:1}</style>',
 '<text x="28" y="34" font-size="25" font-weight="bold">River detail placement QA · diagnostic symbols, not final art</text>'];
bands.forEach(b=>parts.push('<polygon class="'+(b.kind==="water"?"water":"bank")+'" points="'+map(b.outline)+'"/>'));
details.forEach(d=>{
 const x=cx+(d.point.x-g.center(1,0).x)*scale,y=cy+(d.point.y-g.center(1,0).y)*scale;
 const cls=d.kind==="stone"?"stone":d.kind;
 parts.push('<ellipse class="'+cls+'" cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" rx="'+(d.sizeX*scale/2).toFixed(2)+'" ry="'+(d.sizeY*scale/2).toFixed(2)+'" transform="rotate('+d.angleDegrees.toFixed(1)+' '+x.toFixed(2)+' '+y.toFixed(2)+')" opacity="'+d.opacity.toFixed(2)+'"/>');
});
parts.push('<text x="35" y="570" font-size="17">Pale blue: shallows · Sand: sandbars · Dark gray: stones · Random seed: 123</text>');
parts.push("</svg>");
const out=path.join(__dirname,"river-detail-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
