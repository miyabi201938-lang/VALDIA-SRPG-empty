"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
  width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
  vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const cases=[
  {name:"Straight route (3 hexes)",cells:[
    {col:0,row:0,entryDirection:"left",exitDirection:"right"},
    {col:1,row:0,entryDirection:"left",exitDirection:"right"},
    {col:2,row:0,entryDirection:"left",exitDirection:"right"}]},
  {name:"Turning route (3 hexes)",cells:[
    {col:0,row:0,entryDirection:"left",exitDirection:"right"},
    {col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},
    {col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"}]}
];
const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="820" viewBox="0 0 1200 820">',
'<rect width="100%" height="100%" fill="#f4f0e7"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:2}.road{fill:#b38a57;stroke:#634b31;stroke-width:2;stroke-linejoin:round}.center{fill:none;stroke:#8b1e16;stroke-width:1.4;stroke-dasharray:7 5;opacity:.38}.join{fill:#fff;stroke:#b3261e;stroke-width:3}</style>'];
cases.forEach((item,index)=>{
  const ox=70,oy=80+index*360,scale=.34;
  const route=E.buildRouteCenterline(g,item.cells,{samples:48});
  const band=E.buildRibbon(route,42);
  const map=p=>({x:ox+p.x*scale,y:oy+p.y*scale});
  item.cells.forEach(cell=>{
    const pts=g.polygon(cell.col,cell.row).map(map).map(p=>p.x+","+p.y).join(" ");
    parts.push('<polygon class="hex" points="'+pts+'"/>');
  });
  const fade=E.buildEndpointFade(route,150);
  for(let i=0;i<band.left.length-1;i++){
    const quad=[map(band.left[i]),map(band.left[i+1]),map(band.right[i+1]),map(band.right[i])];
    const opacity=(fade.samples[i].opacity+fade.samples[i+1].opacity)/2;
    const points=quad.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ");
    parts.push('<polygon points="'+points+'" fill="#b38a57" stroke="#634b31" stroke-width="0.6" stroke-linejoin="round" fill-opacity="'+opacity.toFixed(3)+'" stroke-opacity="'+opacity.toFixed(3)+'"/>');
  }
  parts.push('<path class="center" d="'+E.toSvgPath(route.samples.map(map),false)+'"/>');
  route.joins.forEach(j=>{const p=map(j.point);parts.push('<circle class="join" cx="'+p.x+'" cy="'+p.y+'" r="6"/>');});
  const angles=route.joins.map(j=>j.tangentAngleDegrees.toFixed(1)+"°").join(" / ");
  parts.push('<text x="650" y="'+(oy+40)+'" font-size="25">'+item.name+'</text>');
  parts.push('<text x="650" y="'+(oy+80)+'" font-size="18">Tangent delta: '+(angles||"なし")+'</text>');
  const crossings=E.findSelfIntersections(band.outline,true);
  parts.push('<text x="650" y="'+(oy+115)+'" font-size="18">Diagnostic width: 42px (not asset standard) / samples: '+route.samples.length+'</text>');
  parts.push('<text x="650" y="'+(oy+150)+'" font-size="18">Outline crossings: '+crossings.length+'</text>');
  parts.push('<text x="650" y="'+(oy+185)+'" font-size="18">Endpoint fade: 150px / opacity 0 → 1 → 0</text>');
  const stamps=E.buildTexturePlacements(route,90,{fadeLength:150});
  stamps.placements.forEach(stamp=>{
    const q=map(stamp.point);
    parts.push('<rect x="'+(q.x-3)+'" y="'+(q.y-3)+'" width="6" height="6" rx="1" fill="#3e3021" fill-opacity="'+stamp.opacity.toFixed(3)+'" transform="rotate('+stamp.angleDegrees.toFixed(2)+' '+q.x+' '+q.y+')"/>');
  });
  parts.push('<text x="650" y="'+(oy+220)+'" font-size="18">Texture stamps: '+stamps.placements.length+' / spacing 90px</text>');
});
parts.push("</svg>");
const out=path.join(__dirname,"multi-route-continuity.svg");
fs.writeFileSync(out,parts.join("\n"),"utf8");
process.stdout.write(out+"\n");
