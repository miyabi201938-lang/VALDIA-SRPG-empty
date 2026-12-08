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
const widths=[84,140,220];
const baseLayers=[
 {material:"soil",spacing:29,lateralOffset:[-1,1],size:[18,25],rotationJitter:18,opacity:[.58,.88],seed:101,density:.86,color:"#8b5e34"},
 {material:"grass",spacing:25,lateralOffset:[-1,1],size:[7,12],rotationJitter:45,opacity:[.42,.76],seed:202,density:.72,color:"#547747"},
 {material:"sand",spacing:32,lateralOffset:[-1,1],size:[6,10],rotationJitter:28,opacity:[.38,.66],seed:303,density:.68,color:"#d5b979"}
];
const qa=[];
const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="980" viewBox="0 0 1600 980">',
'<rect width="100%" height="100%" fill="#f4f0e7"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:2}.road{fill:#b38a57;stroke:none}.head{font-weight:bold}</style>',
'<text x="35" y="38" font-size="25" class="head">Road width comparison — same texture recipe, wider edge distribution</text>'];
const scale=.245, colX=[25,550,1075], rowY=[65,520];
widths.forEach((width,col)=>{
 const factor=width/70;
 const profile={editorLayer:"middle",connectionGroup:"road",fadeLength:150,layers:baseLayers.map((layer,i)=>({
  ...layer,
  lateralOffset:i===0?[-width*.22,width*.22]:i===1?[-width*.47,width*.47]:[-width*.34,width*.34],
  size:i===0?[18*Math.sqrt(factor),25*Math.sqrt(factor)]:i===1?[7*Math.sqrt(factor),12*Math.sqrt(factor)]:[6*Math.sqrt(factor),10*Math.sqrt(factor)],
  spacing:i===0?29: i===1?25:32,
  seed:layer.seed
 }))};
 cases.forEach((item,row)=>{
  const ox=colX[col],oy=rowY[row],route=E.buildRouteCenterline(g,item.cells,{samples:48});
  const band=E.buildRibbon(route,width);
  const samples=[];for(let i=2;i<Math.min(band.left.length,band.right.length)-2;i++){const a=band.left[i],b=band.right[i];samples.push(Math.hypot(a.x-b.x,a.y-b.y));}
  const minWidth=Math.min(...samples),maxWidth=Math.max(...samples),meanWidth=samples.reduce((a,b)=>a+b,0)/samples.length;
  qa.push({route:item.name,width,sampleCount:samples.length,minWidth:+minWidth.toFixed(3),maxWidth:+maxWidth.toFixed(3),meanWidth:+meanWidth.toFixed(3),maxAbsError:+Math.max(Math.abs(minWidth-width),Math.abs(maxWidth-width)).toFixed(3)});
  const map=p=>({x:ox+p.x*scale,y:oy+p.y*scale});
  item.cells.forEach(cell=>{
   const pts=g.polygon(cell.col,cell.row).map(map).map(p=>p.x+","+p.y).join(" ");
   parts.push('<polygon class="hex" points="'+pts+'"/>');
  });
  const fade=E.buildEndpointFade(route,150);
  for(let i=0;i<band.left.length-1;i++){
   const quad=[map(band.left[i]),map(band.left[i+1]),map(band.right[i+1]),map(band.right[i])];
   const opacity=(fade.samples[i].opacity+fade.samples[i+1].opacity)/2;
   parts.push('<polygon class="road" points="'+quad.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ")+'" fill-opacity="'+opacity.toFixed(3)+'"/>');
  }
  const placements=E.buildMaterialPlacements(route,width,profile);
  placements.forEach(stamp=>{
   const color=profile.layers.find(layer=>layer.material===stamp.material).color;
   const p=map(stamp.point),w=stamp.sizeX*scale,h=stamp.sizeY*scale;
   const transform='rotate('+stamp.angleDegrees.toFixed(2)+' '+p.x+' '+p.y+')';
   if(stamp.shape==="ellipse"){
    parts.push('<ellipse cx="'+p.x.toFixed(2)+'" cy="'+p.y.toFixed(2)+'" rx="'+(w/2).toFixed(2)+'" ry="'+(h/2).toFixed(2)+'" fill="'+color+'" fill-opacity="'+stamp.opacity.toFixed(3)+'" transform="'+transform+'"/>');
   }else if(stamp.shape==="pebble"){
    const points=[[-.5,-.08],[-.28,-.48],[.2,-.42],[.5,-.05],[.3,.38],[-.22,.46]].map(([x,y])=>(p.x+x*w).toFixed(2)+","+(p.y+y*h).toFixed(2)).join(" ");
    parts.push('<polygon points="'+points+'" fill="'+color+'" fill-opacity="'+stamp.opacity.toFixed(3)+'" transform="'+transform+'"/>');
   }else{
    const points=[[-.5,0],[-.18,-.5],[.5,-.12],[.22,.42],[-.28,.34]].map(([x,y])=>(p.x+x*w).toFixed(2)+","+(p.y+y*h).toFixed(2)).join(" ");
    parts.push('<polygon points="'+points+'" fill="'+color+'" fill-opacity="'+stamp.opacity.toFixed(3)+'" transform="'+transform+'"/>');
   }
  });
  parts.push('<text x="'+(ox+8)+'" y="'+(oy+8)+'" font-size="19" class="head">'+item.name+'</text>');
  parts.push('<text x="'+(ox+8)+'" y="'+(oy+34)+'" font-size="15">Width '+width+'px · fade 150px · soil/grass/sand</text>');
 });
 parts.push('<text x="'+(colX[col]+8)+'" y="955" font-size="24" class="head">'+width+'px</text>');
});
parts.push('<text x="35" y="975" font-size="14">Diagnostic preview only: temporary colors and procedural stamps, not final master art.</text>');
parts.push("</svg>");
const out=path.join(__dirname,"material-profile-preview.svg");
fs.writeFileSync(out,parts.join("\n"),"utf8");
const report=["# Road ribbon width QA","- Distances between generated left/right ribbon vertices, excluding two endpoint samples; synthetic geometry only.",...qa.map(q=>"- "+q.route+" / "+q.width+"px: samples="+q.sampleCount+", min="+q.minWidth+", max="+q.maxWidth+", mean="+q.meanWidth+", max error="+q.maxAbsError+"px")].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"material-profile-width-qa.txt"),report);
process.stdout.write(out+"\n"+report);
