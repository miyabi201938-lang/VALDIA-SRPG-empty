"use strict";
const fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const E=require("../hex-terrain-connection-engine.js");
const Adapter=require("../adapters/connection-editor-adapter.js");
const root=path.resolve(__dirname,"../../..");
const index=JSON.parse(fs.readFileSync(path.join(root,"maps/terrain/masters/library-index.json"),"utf8"));
const geometry=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,
 oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const dirs=["NE","E","SE","SW","W","NW"];
const engineDirs={NE:"upperRight",E:"right",SE:"lowerRight",SW:"lowerLeft",W:"left",NW:"upperLeft"};
const portPoints={NE:[385.05,74.097],E:[513.4,296.3885],SE:[385.05,518.68],SW:[128.35,518.68],W:[0,296.3885],NW:[128.35,74.097]};
const tangents={NE:-30,E:0,SE:30,SW:150,W:180,NW:-150};
function makeRoute(assetType,name,row,bodyWidth,material){
 const cells=Array.from({length:5},(_,col)=>({col,row}));
 const placements=[],tiles=[];
 cells.forEach((cell,index)=>{
  const entry=index===0?"W":"W",exit=index===4?"E":"E";
  const segment=E.buildCenterline(geometry,cell.col,cell.row,engineDirs[entry],engineDirs[exit],{samples:48});
  const origin=geometry.origin(cell.col,cell.row);
  const centerline=segment.samples.map(p=>({x:p.x-origin.x,y:p.y-origin.y}));
  const metadata={
   schemaVersion:"valdia-connection-overlay-v1",assetType,
   logicalCanvas:{width:513.4,height:592.777},origin:"top-left",
   alphaPolicy:"transparent-outside-stroke",rasterScale:2,
   ports:[entry,exit].map(direction=>({direction,x:portPoints[direction][0],y:portPoints[direction][1],
    tangentDegrees:tangents[direction],bodyWidth})),
   centerline,material:{...material,bodyWidth}
  };
  const id=name+"-"+index;
  tiles.push({id,name:id,kind:"decal",type:assetType,width:513.4,height:592.777,
   image:"workbench-fixture/"+id+".png",connection:metadata});
  placements.push({id,c:cell.col,r:cell.row,layer:"decoration"});
 });
 return {tiles,placements,cells};
}
const road=makeRoute("road","fixture-road",0,80,{bodyWidth:80});
const river=makeRoute("river","fixture-river",4,90,{bodyWidth:90,waterWidth:48,leftBankWidth:18,rightBankWidth:24,
 waterMaterial:"diagnostic-water",leftBankMaterial:"diagnostic-left-bank",rightBankMaterial:"diagnostic-right-bank"});
const library={format:"valdia-hex-tile-library",version:3,tiles:[...index.tiles,...road.tiles,...river.tiles]};
const map={format:"valdia-hex-map",version:3,name:"5x5 connection adapter fixture",cols:5,rows:5,
 geometry:{type:"regular-hex-flat-side",cellWidth:513.4,cellHeight:592.777},
 cells:{},objects:[...road.placements,...river.placements]};
const before=JSON.stringify({library,map});
const report=Adapter.buildConnectionPreview(library,map,{meshOptions:{samples:48,miterLimit:2}});
if(!report.ok)throw new Error("Adapter preview failed: "+JSON.stringify(report.errors));
if(report.connections.length!==8)throw new Error("Expected eight connected edges, got "+report.connections.length);
if(report.meshes.length!==10)throw new Error("Expected ten renderer meshes, got "+report.meshes.length);
if(report.unconnectedPorts.length!==4)throw new Error("Expected four open route endpoints, got "+report.unconnectedPorts.length);
if(JSON.stringify({library,map})!==before)throw new Error("Adapter mutated source fixture data");
const width=2820,height=2440,scale=.40,parts=[
 `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1040" viewBox="0 0 ${width} ${height}">`,
 '<rect width="100%" height="100%" fill="#f3f0e8"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#dce4d0;stroke:#87937c;stroke-width:3}.road{fill:#b68b54;stroke:#8e6334;stroke-width:2}.left{fill:#b9a77d;stroke:#b9a77d}.right{fill:#9cae79;stroke:#9cae79}.water{fill:#5799ba;stroke:#5799ba}</style>',
 `<g transform="translate(90 65) scale(${scale})">`
];
const poly=points=>points.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ");
for(let row=0;row<5;row++)for(let col=0;col<5;col++){
 const origin=geometry.origin(col,row),vertices=geometry.vertices.map(v=>({x:v.x+origin.x,y:v.y+origin.y}));
 parts.push(`<polygon class="hex" points="${poly(vertices)}"/>`);
}
function outline(mesh){return mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right))}
for(const item of report.meshes){
 if(item.connectionGroup==="road"){
  parts.push(`<polygon class="road" points="${poly(outline(item.mesh))}"/>`);
 }else{
  parts.push(`<polygon class="left" points="${poly(outline(item.meshes.leftBank))}"/>`);
  parts.push(`<polygon class="right" points="${poly(outline(item.meshes.rightBank))}"/>`);
  parts.push(`<polygon class="water" points="${poly(outline(item.meshes.water))}"/>`);
 }
}
parts.push("</g>");
parts.push('<text x="90" y="2360" font-size="34" font-weight="bold">5×5 odd-r · Road top row · River bottom row · diagnostic colors</text>');
parts.push('<text x="90" y="2400" font-size="22">Fixture-only preview: not registered in the official master library or editor</text>');
parts.push("</svg>");
const svg=path.join(__dirname,"connection-editor-5x5-preview.svg");
const png=path.join(__dirname,"connection-editor-5x5-preview.png");
const qa=path.join(__dirname,"connection-editor-5x5-preview-qa.txt");
fs.writeFileSync(svg,parts.join("\n"));
const browser=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));
if(!browser)throw new Error("Chromium executable not found");
const shot=spawnSync(browser,["--headless","--no-sandbox","--disable-gpu","--hide-scrollbars","--window-size=1200,1040","--screenshot="+png,"file://"+svg],{encoding:"utf8",timeout:90000});
if(shot.status!==0||!fs.existsSync(png))throw new Error("Chromium preview failed: "+(shot.stderr||shot.stdout).slice(-2000));
const maxError=Math.max(...report.connections.map(c=>c.endpointError));
const lines=[
 "# 5x5 connection editor adapter preview QA","",
 "- Source library format/version: "+library.format+" / "+library.version+".",
 "- Existing registered master count preserved: "+index.tiles.length+".",
 "- Fixture overlay placements: "+report.placements.length+" (road 5, river 5).",
 "- Connected edges: "+report.connections.length+" (road "+report.connections.filter(c=>c.connectionGroup==="road").length+", river "+report.connections.filter(c=>c.connectionGroup==="river").length+").",
 "- Renderer-ready meshes: "+report.meshes.length+".",
 "- Open route endpoints: "+report.unconnectedPorts.length+".",
 "- Maximum connected port endpoint error: "+maxError.toExponential(3)+" logical px.",
 "- Adapter source mutation: none.",
 "- Official editor, IndexedDB, shared masters, game runtime and user maps: unchanged.",
 "- Materials: diagnostic flat colors only; road/river production texture blending not included.",
 "- Preview files: connection-editor-5x5-preview.svg / .png"
];
fs.writeFileSync(qa,lines.join("\n")+"\n");
process.stdout.write(lines.join("\n")+"\n");
