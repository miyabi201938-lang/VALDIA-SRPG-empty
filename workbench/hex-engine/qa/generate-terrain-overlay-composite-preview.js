"use strict";
const fs=require("node:fs"),path=require("node:path"),E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const panels=[
 {title:"ROAD · straight",kind:"road",cells:[{col:0,row:0,entryDirection:"left",exitDirection:"right"},{col:1,row:0,entryDirection:"left",exitDirection:"right"},{col:2,row:0,entryDirection:"left",exitDirection:"right"}]},
 {title:"ROAD · curve",kind:"road",cells:[{col:0,row:0,entryDirection:"left",exitDirection:"right"},{col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},{col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"}]},
 {title:"RIVER · curve + banks",kind:"river",cells:[{col:0,row:0,entryDirection:"left",exitDirection:"right"},{col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},{col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"}]}
];
const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="650" viewBox="0 0 1500 650">','<rect width="100%" height="100%" fill="#eee9dc"/>','<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#c4b994;stroke:#756b58;stroke-width:2}.road{fill:#a77a49;stroke:#775535;stroke-width:2;stroke-linejoin:round}.bank{fill:#b8a078;stroke:#927d57;stroke-width:1}.water{fill:#548fae;stroke:#356d8c;stroke-width:1}.center{fill:none;stroke:#fff;stroke-width:2;stroke-dasharray:8 6;opacity:.8}.join{fill:#fff;stroke:#a12d22;stroke-width:3}</style>'];
const reports=[];
panels.forEach((panel,index)=>{
 const x0=20+index*495,scale=.31,origin=g.center(1,0),map=p=>({x:x0+245+(p.x-origin.x)*scale,y:315+(p.y-origin.y)*scale});
 const poly=pts=>pts.map(p=>{const q=map(p);return q.x.toFixed(2)+","+q.y.toFixed(2)}).join(" ");
 panel.cells.forEach(c=>parts.push('<polygon class="hex" points="'+poly(g.polygon(c.col,c.row))+'"/>'));
 const route=E.buildRouteCenterline(g,panel.cells,{samples:72}),width=panel.kind==="road"?140:220;
 let crossings=0;
 if(panel.kind==="road"){
  const ribbon=E.buildRibbon(route,width);parts.push('<polygon class="road" points="'+poly(ribbon.outline)+'"/>');
  crossings=E.findSelfIntersections(ribbon.outline,true).length;
 }else{
  const profile=E.createRiverProfile({waterWidth:100,leftBankWidth:60,rightBankWidth:60});
  const bands=E.buildRiverBands(route,profile,{bankVariation:{amplitude:7,wavelength:95,seed:42}}).bands;
  bands.filter(b=>b.kind!=="water").forEach(b=>parts.push('<polygon class="bank" points="'+poly(b.outline)+'"/>'));
  bands.filter(b=>b.kind==="water").forEach(b=>parts.push('<polygon class="water" points="'+poly(b.outline)+'"/>'));
 }
 parts.push('<path class="center" d="'+E.toSvgPath(route.samples.map(map),false)+'"/>');
 route.joins.forEach(j=>{const q=map(j.point);parts.push('<circle class="join" cx="'+q.x+'" cy="'+q.y+'" r="5"/>');});
 const maxAngle=Math.max(0,...route.joins.map(j=>j.tangentAngleDegrees));
 reports.push({title:panel.title,width,joins:route.joins.length,maxAngle,crossings});
 parts.push('<text x="'+(x0+12)+'" y="38" font-size="22" font-weight="bold">'+panel.title+'</text>');
 parts.push('<text x="'+(x0+12)+'" y="570" font-size="15">width '+width+' logical px · joins '+route.joins.length+' · outline crossings '+crossings+'</text>');
 parts.push('<text x="'+(x0+12)+'" y="595" font-size="13">Synthetic terrain + middle-layer diagnostic overlay · not production art</text>');
});
parts.push("</svg>");
fs.writeFileSync(path.join(__dirname,"terrain-overlay-composite-preview.svg"),parts.join("\n"),"utf8");
const report=["# Terrain overlay composite preview QA","",...reports.map(r=>"- "+r.title+": width "+r.width+"px; joins "+r.joins+"; max tangent delta "+r.maxAngle.toFixed(2)+"°; self-crossings "+r.crossings),"","- Diagnostic SVG composite over synthetic terrain hexes only.","- Road 140px and river total 220px are candidates, not approved standards.","- No production editor, PNG, master library, or user map modified."].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"terrain-overlay-composite-qa.txt"),report);
process.stdout.write(report);
