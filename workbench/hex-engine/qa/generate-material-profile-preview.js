"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const cases=[
 {name:"Straight road",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"right"},
  {col:2,row:0,entryDirection:"left",exitDirection:"right"}]},
 {name:"Curved road",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},
  {col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"}]}
];
const profile={editorLayer:"middle",connectionGroup:"road",fadeLength:150,layers:[
 {material:"soil",spacing:34,lateralOffset:[-4,4],size:[18,25],rotationJitter:18,opacity:[.58,.88],seed:101,density:.82,color:"#8b5e34"},
 {material:"grass",spacing:25,lateralOffset:[-16,16],size:[7,12],rotationJitter:45,opacity:[.42,.76],seed:202,density:.72,color:"#547747"},
 {material:"sand",spacing:32,lateralOffset:[-11,11],size:[6,10],rotationJitter:28,opacity:[.38,.66],seed:303,density:.68,color:"#d5b979"}
]};
const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="820" viewBox="0 0 1200 820">',
'<rect width="100%" height="100%" fill="#f4f0e7"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:2}.road{fill:#b38a57;stroke:none}</style>'];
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
  parts.push('<polygon class="road" points="'+quad.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ")+'" fill-opacity="'+opacity.toFixed(3)+'" stroke-opacity="'+opacity.toFixed(3)+'"/>');
 }
 const placements=E.buildMaterialPlacements(route,42,profile);
 placements.forEach(stamp=>{
  const color=profile.layers.find(layer=>layer.material===stamp.material).color;
  const p=map(stamp.point),w=stamp.sizeX*scale,h=stamp.sizeY*scale;
  const transform='rotate('+stamp.angleDegrees.toFixed(2)+' '+p.x+' '+p.y+')';
  if(stamp.shape==="ellipse"){
   parts.push('<ellipse cx="'+p.x.toFixed(2)+'" cy="'+p.y.toFixed(2)+'" rx="'+(w/2).toFixed(2)+'" ry="'+(h/2).toFixed(2)+'" fill="'+color+'" fill-opacity="'+stamp.opacity.toFixed(3)+'" transform="'+transform+'"/>');
  }else if(stamp.shape==="pebble"){
   const points=[[-.5,-.08],[-.28,-.48],[.2,-.42],[.5,-.05],[.3,.38],[-.22,.46]].map(([x,y])=>(p.x+x*w).toFixed(2)+','+(p.y+y*h).toFixed(2)).join(' ');
   parts.push('<polygon points="'+points+'" fill="'+color+'" fill-opacity="'+stamp.opacity.toFixed(3)+'" transform="'+transform+'"/>');
  }else{
   const points=[[-.5,0],[-.18,-.5],[.5,-.12],[.22,.42],[-.28,.34]].map(([x,y])=>(p.x+x*w).toFixed(2)+','+(p.y+y*h).toFixed(2)).join(' ');
   parts.push('<polygon points="'+points+'" fill="'+color+'" fill-opacity="'+stamp.opacity.toFixed(3)+'" transform="'+transform+'"/>');
  }
 });
 parts.push('<text x="650" y="'+(oy+42)+'" font-size="26">'+item.name+'</text>');
 parts.push('<text x="650" y="'+(oy+82)+'" font-size="18">Road width: 42px / endpoint fade: 150px</text>');
 parts.push('<text x="650" y="'+(oy+118)+'" font-size="18">Soil: '+placements.filter(p=>p.material==="soil").length+' / Grass: '+placements.filter(p=>p.material==="grass").length+' / Sand: '+placements.filter(p=>p.material==="sand").length+'</text>');
 parts.push('<text x="650" y="'+(oy+154)+'" font-size="16">Temporary diagnostic colors — not final palette colors</text>');
});
parts.push("</svg>");
const out=path.join(__dirname,"material-profile-preview.svg");
fs.writeFileSync(out,parts.join("\n"),"utf8");
process.stdout.write(out+"\n");
