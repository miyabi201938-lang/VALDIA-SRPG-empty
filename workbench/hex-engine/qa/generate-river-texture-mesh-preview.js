"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const E=require("../hex-terrain-connection-engine.js");
const geometry=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const scenarios=[
 {name:"STRAIGHT · 3 HEXES",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"right"},
  {col:2,row:0,entryDirection:"left",exitDirection:"right"}
 ]},
 {name:"CURVED · 3 HEXES",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"lowerRight"},
  {col:0,row:1,entryDirection:"upperLeft",exitDirection:"right"},
  {col:1,row:1,entryDirection:"left",exitDirection:"upperRight"}
 ]},
 {name:"5×5 RIVER ROUTE",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},
  {col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"},
  {col:2,row:1,entryDirection:"left",exitDirection:"lowerLeft"},
  {col:2,row:2,entryDirection:"upperRight",exitDirection:"lowerRight"},
  {col:2,row:3,entryDirection:"upperLeft",exitDirection:"right"},
  {col:3,row:3,entryDirection:"left",exitDirection:"lowerLeft"},
  {col:3,row:4,entryDirection:"upperRight",exitDirection:"right"},
  {col:4,row:4,entryDirection:"left",exitDirection:"right"}
 ],gridCells:Array.from({length:25},(_,i)=>({col:i%5,row:Math.floor(i/5)}))}
];
const profile=E.createRiverProfile({waterWidth:48,leftBankWidth:18,rightBankWidth:24,
 waterMaterial:"diagnostic-water",leftBankMaterial:"diagnostic-left-bank",rightBankMaterial:"diagnostic-right-bank"});
const width=2000,height=1700,panels=[],metrics=[];
scenarios.forEach((scenario,index)=>{
 const route=E.buildRouteCenterline(geometry,scenario.cells,{samples:72,controlPull:.52});
 const meshes=E.buildRiverTexturedMeshes(route,profile,{miterLimit:2});
 const origin=index===0?{x:60,y:150}:index===1?{x:1050,y:150}:{x:700,y:1000};
 const scale=index===2?.22:.58;
 const count=meshes.water.sections.length;
 let maxLeft=0,maxRight=0;
 for(let i=0;i<count;i++){
  const w=meshes.water.sections[i],l=meshes.leftBank.sections[i],r=meshes.rightBank.sections[i];
  maxLeft=Math.max(maxLeft,Math.hypot(w.left.x-l.right.x,w.left.y-l.right.y));
  maxRight=Math.max(maxRight,Math.hypot(w.right.x-r.left.x,w.right.y-r.left.y));
 }
 const maxMiter=Math.max(...meshes.water.sections.map(s=>s.offset),...meshes.leftBank.sections.map(s=>s.offset),...meshes.rightBank.sections.map(s=>s.offset));
 metrics.push({name:scenario.name,crossSections:count,pathLength:meshes.water.totalLength,widths:meshes.widths,
  maxLeftSeamError:maxLeft,maxRightSeamError:maxRight,maxMiterOffset:maxMiter});
 panels.push({name:scenario.name,origin,scale,route,meshes,cells:scenario.cells,gridCells:scenario.gridCells});
});
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
 '<rect width="100%" height="100%" fill="#f1eee5"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#8da66b;stroke:#65794d;stroke-width:2}.left{fill:#bda77c;stroke:#bda77c;stroke-width:1}.right{fill:#a4ad70;stroke:#a4ad70;stroke-width:1}.water{fill:#4d91b2;stroke:#4d91b2;stroke-width:1}.center{fill:none;stroke:#174d6a;stroke-width:2;stroke-dasharray:7 5}</style>'];
const polyPoints=(points,panel)=>points.map(p=>(panel.origin.x+p.x*panel.scale).toFixed(2)+","+(panel.origin.y+p.y*panel.scale).toFixed(2)).join(" ");
const polygonFor=mesh=>mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right));
for(const panel of panels){
 parts.push(`<text x="${panel.origin.x}" y="${panel.origin.y-30}" font-size="24" font-weight="bold">${panel.name}</text>`);
 for(const cell of (panel.gridCells||panel.cells)){
  const origin=geometry.origin(cell.col,cell.row),pts=geometry.vertices.map(v=>({x:v.x+origin.x,y:v.y+origin.y}));
  parts.push(`<polygon class="hex" points="${polyPoints(pts,panel)}"/>`);
 }
 for(const [mesh,cls] of [[panel.meshes.leftBank,"left"],[panel.meshes.rightBank,"right"],[panel.meshes.water,"water"]]){
  parts.push(`<polygon class="${cls}" points="${polyPoints(polygonFor(mesh),panel)}"/>`);
 }
 parts.push(`<path class="center" d="${E.toSvgPath(panel.route.samples.map(p=>({x:panel.origin.x+p.x*panel.scale,y:panel.origin.y+p.y*panel.scale})),false)}"/>`);
 parts.push(`<text x="${panel.origin.x}" y="${panel.origin.y+(panel.name.startsWith("5×5")?560:650)}" font-size="16">Diagnostic widths: water 48 · left bank 18 · right bank 24 logical px</text>`);
}
parts.push("</svg>");
const svgPath=path.join(__dirname,"river-texture-mesh-preview.svg");
const pngPath=path.join(__dirname,"river-texture-mesh-preview.png");
const reportPath=path.join(__dirname,"river-texture-mesh-preview-qa.txt");
fs.writeFileSync(svgPath,parts.join("\n"));
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));
if(!bin)throw new Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--disable-gpu","--hide-scrollbars","--allow-file-access-from-files","--window-size="+width+","+height,"--screenshot="+pngPath,"file://"+svgPath],{encoding:"utf8",timeout:90000});
if(run.status!==0||!fs.existsSync(pngPath))throw new Error("River preview rasterization failed: "+(run.stderr||run.stdout).slice(-3000));
const failures=metrics.filter(m=>m.maxLeftSeamError>1e-7||m.maxRightSeamError>1e-7);
const lines=["# River texture mesh diagnostic preview QA","",
 "- Renderer: Chromium SVG rasterization of independent river UV mesh bands.",
 "- Material treatment: diagnostic colors only; no river master image or final water art is used.",
 ...metrics.map(m=>"- "+m.name+": "+m.crossSections+" cross-sections, path "+m.pathLength.toFixed(2)+" logical px; widths water/left/right "+m.widths.water+"/"+m.widths.leftBank+"/"+m.widths.rightBank+"; left seam error "+m.maxLeftSeamError.toExponential(2)+", right seam error "+m.maxRightSeamError.toExponential(2)+"."),
 "- Maximum miter offset across all bands: "+Math.max(...metrics.map(m=>m.maxMiterOffset)).toFixed(2)+" logical px.",
 "- Preview files: river-texture-mesh-preview.svg / .png",
 "- Widths 48/18/24 are diagnostic only, not approved river dimensions.",
 "- Failure count: "+failures.length,
 "- Limitation: geometry and diagnostic-color preview only; no real river texture, lake/sea mouth artwork, official editor or mobile runtime integration."];
fs.writeFileSync(reportPath,lines.join("\n")+"\n");
if(failures.length)throw new Error("River water/bank seam mismatch: "+JSON.stringify(failures));
process.stdout.write(lines.join("\n")+"\n");
