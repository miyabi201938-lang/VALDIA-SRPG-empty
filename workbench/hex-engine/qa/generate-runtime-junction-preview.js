"use strict";
// Render the exact browser runtime on real SVG DOM; no replacement renderer.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const E=require("../hex-terrain-connection-engine.js");
const root=path.resolve(__dirname,"../../..");
const geometry=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const index=JSON.parse(fs.readFileSync(path.join(root,"maps/terrain/masters/library-index.json"),"utf8"));
const type=process.argv[3]||"road",isRiver=type==="river";
if(!["road","river"].includes(type))throw new Error("Unknown connection type "+type);
// Alternate artwork is isolated in workbench; no official library mutation.
const style=process.argv[4]||"base";
if(!["base","candidate"].includes(style))throw Error("Unknown style "+style);
const sourceLibrary=style==="candidate"?JSON.parse(fs.readFileSync(path.join(__dirname,"../style-candidates/candidate-library.json"),"utf8")):index;
const baseId=style==="candidate"?(isRiver?"decal-river-clear-straight":"decal-road-stone-straight"):(isRiver?"decal-river-straight-composite":"decal-road-reference-440x560");
let base=sourceLibrary.tiles.find(t=>t.id===baseId);
if(!base)throw Error("Missing source material "+baseId);
const requestedWidth=process.argv[5]?Number(process.argv[5]):null;
if(requestedWidth!==null&&(!Number.isFinite(requestedWidth)||requestedWidth<(isRiver?100:40)||requestedWidth>(isRiver?320:280)))throw Error("Unsupported diagnostic width");
if(isRiver&&requestedWidth!==null)base=require("../palette-authoring/river-width.js").withRiverWidths(base,{water:requestedWidth-60,left:30,right:30});
const material=JSON.parse(JSON.stringify(base.connection.material));
const dataImage=m=>"data:image/svg+xml;base64,"+fs.readFileSync(path.resolve(root,"tools/hex-map-editor",m.textureImage)).toString("base64");
const sourceImage=dataImage(isRiver?material.waterMaterial:material);
if(isRiver){for(const k of ["leftBankMaterial","rightBankMaterial","waterMaterial"])material[k].textureImage=sourceImage}
else material.textureImage=sourceImage;
const names=["NE","E","SE","SW","W","NW"],cases={mixed:[0,1,2],alternate:[1,3,5],"four-way":[0,1,3,4],"six-way":[0,1,2,3,4,5]};
const fixture=process.argv[2]||"mixed",dirs=cases[fixture];
if(!dirs)throw new Error("Unknown fixture "+fixture);
const width=requestedWidth??(isRiver?material.bodyWidth:dirs.length>3&&style==="base"?140:material.bodyWidth);
if(!isRiver){
 const originalWidth=Number(material.bodyWidth);
 material.bodyWidth=width;
 if(originalWidth>0&&Number(material.textureRepeatLength)>0)material.textureRepeatLength*=width/originalWidth;
}
const tiles=[],objects=[],center=geometry.center(0,0),origin=geometry.origin(0,0);
function port(d){const p=geometry.port(0,0,d);return {direction:names[d],x:p.x-origin.x,y:p.y-origin.y,tangentDegrees:Math.atan2(p.y-center.y,p.x-center.x)*180/Math.PI,bodyWidth:width}}
function addTile(c,r,ds,junction){
 const ports=ds.map(port),start=junction?{x:256.7,y:296.3885}:ports[0],end=junction?ports[0]:ports[1];
 const centerline=Array.from({length:25},(_,i)=>({x:start.x+(end.x-start.x)*i/24,y:start.y+(end.y-start.y)*i/24}));
 const id="qa-"+type+"-"+c+"-"+r;
 tiles.push({...base,id,name:id,src:sourceImage,connection:{...base.connection,ports,centerline,material:{...material},junction:!!junction}});
 objects.push({id,c,r,rotation:0,scale:100,offsetX:0,offsetY:0,layer:"decoration"});
}
addTile(2,2,dirs,true);
for(const d of dirs){
 const first=geometry.neighbor(2,2,d),entry=(d+3)%6,exit=fixture==="mixed"&&d!==1?1:d;
 addTile(first.col,first.row,[entry,exit],false);
 if(fixture==="mixed"||fixture==="alternate"){
  const next=geometry.neighbor(first.col,first.row,exit);
  addTile(next.col,next.row,[(exit+3)%6,exit],false);
 }
}
const state={cols:5,rows:5,cells:{},objects,tiles};
const scripts=["hex-terrain-connection-engine.js","adapters/readonly-editor-adapter.js","adapters/connection-editor-adapter.js","browser/connection-editor-runtime.js"].map(p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8")).join("\n");
const board=Array.from({length:25},(_,i)=>{const o=geometry.origin(i%5,Math.floor(i/5));return '<polygon points="'+geometry.vertices.map(v=>(v.x+o.x)+","+(v.y+o.y)).join(" ")+'" fill="#8da66b" stroke="#65794d" stroke-width="3"/>'}).join("");
const html='<!doctype html><meta charset="utf-8"><title>PENDING</title><style>body{margin:0;background:#f1eee5}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1100" viewBox="-60 -60 2900 2500"><defs><clipPath id="boardClip">'+board+'</clipPath></defs>'+board+'<g id="host"></g></svg><script>'+scripts+'\ntry{const state='+JSON.stringify(state)+',host=document.getElementById("host"),owner=host.ownerSVGElement;const t0=performance.now(),result=ValdiaHexConnectionRuntime.render(host,state,{cacheOwner:owner}),coldMs=performance.now()-t0;const g=result.group,n=result.report.junctionNetworks[0],nodeCount=g.querySelectorAll("*").length,patternCount=g.querySelectorAll("pattern").length,cacheSamples=[];for(let i=0;i<5;i++){state.zoom=0.2+i*0.1;state.selectedCell=i+",0";state.outline=i%2===0;const next=document.createElementNS("http://www.w3.org/2000/svg","g");const t=performance.now(),reuse=ValdiaHexConnectionRuntime.render(next,state,{cacheOwner:owner}),ms=performance.now()-t;cacheSamples.push({ms,hit:reuse.cacheHit,sameGroup:reuse.group===g});host.append(g)}const sorted=cacheSamples.map(x=>x.ms).sort((a,b)=>a-b),performanceReport={coldMs,cachedMedianMs:sorted[2],cachedMaxMs:sorted[4],cacheSamples,nodeCount,patternCount,scope:"synchronous connection calculation and SVG creation/reuse only; excludes browser painting and other board layers"};const qa={performance:performanceReport,ok:result.ok,errors:result.report.errors,branches:n?.branches.length,connected:n?.connectionGroup==="river"?!!(n.network?.waterConnected&&n.network?.leftBankConnected&&n.network?.rightBankConnected):n?.network?.unionConnected,polygons:Number(g?.getAttribute("data-textured-junction-polygons")),triangles:Number(g?.getAttribute("data-textured-"+n?.connectionGroup+"-triangles")),networks:Number(g?.getAttribute("data-junction-network-count")),ownedCells:Number(g?.getAttribute("data-"+n?.connectionGroup+"-junction-owned-cells")),duplicateCellPatterns:Array.from(g?.querySelectorAll("pattern")||[]).filter(p=>n?.connectionGroup==="river"?/^river-(left-bank|right-bank|water)-pattern-/.test(p.id):p.id.startsWith("road-cell-")).length,fadePolygons:Array.from(g?.querySelectorAll("polygon[opacity]")||[]).filter(p=>Number(p.getAttribute("opacity"))<1).length,images:g?.querySelectorAll("image").length};document.title="QA_RESULT:"+encodeURIComponent(JSON.stringify(qa))}catch(e){document.title="QA_ERROR:"+encodeURIComponent(String(e.stack||e))}</script>';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"valdia-runtime-")),file=path.join(tmp,"preview.html");
fs.writeFileSync(file,html);
const browser=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));
if(!browser)throw new Error("Chromium executable not found");
const args=["--headless","--no-sandbox","--disable-gpu","--hide-scrollbars","--allow-file-access-from-files","--virtual-time-budget=7000"];
const dump=spawnSync(browser,[...args.filter(a=>!a.startsWith("--virtual-time-budget")),"--dump-dom","file://"+file],{encoding:"utf8",timeout:180000,maxBuffer:128*1024*1024});
const match=dump.stdout.match(/QA_RESULT:([^<"]+)/);
if(!match)throw new Error("runtime result missing: "+(dump.error?.message||dump.stdout.match(/QA_ERROR:([^<"]+)/)?.[1]||dump.stderr.slice(-1000)));
const qa=JSON.parse(decodeURIComponent(match[1]));
if(!qa.performance.cacheSamples.every(x=>x.hit&&x.sameGroup)||qa.performance.nodeCount<=0||!qa.ok||qa.branches!==dirs.length||!qa.connected||qa.networks!==1||qa.polygons!==(isRiver?3:dirs.length+1)||qa.ownedCells!==dirs.length*((fixture==="mixed"||fixture==="alternate")?2:1)||qa.duplicateCellPatterns!==0||qa.triangles<=0||(!isRiver&&qa.fadePolygons<=0)||qa.images<=0)throw new Error("Runtime junction failed: "+JSON.stringify(qa));
const png=path.join(__dirname,"runtime-junction-"+(isRiver?"river-":"")+fixture+".png");
const shot=spawnSync(browser,[...args,"--window-size=1400,1100","--screenshot="+png,"file://"+file],{encoding:"utf8",timeout:90000});
if(shot.status!==0||!fs.existsSync(png))throw new Error("Runtime screenshot failed: "+shot.stderr.slice(-1000));
fs.writeFileSync(path.join(__dirname,"runtime-junction-"+(isRiver?"river-":"")+fixture+".json"),JSON.stringify({fixture,type,style,baseId,width,...(isRiver?{waterWidth:material.waterWidth,leftBankWidth:material.leftBankWidth,rightBankWidth:material.rightBankWidth}:{}),renderer:"ValdiaHexConnectionRuntime.render",...qa},null,2)+"\n");
console.log(JSON.stringify(qa));
fs.rmSync(tmp,{recursive:true,force:true});
