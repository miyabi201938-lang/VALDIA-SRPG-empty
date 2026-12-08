"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const E=require("../hex-terrain-connection-engine.js"),A=require("../adapters/connection-editor-adapter.js");
const root=path.resolve(__dirname,"../../..");
const index=JSON.parse(fs.readFileSync(path.join(root,"maps/terrain/masters/library-index.json"),"utf8"));
const textureSvgPath=path.join(root,"maps/terrain/masters/decoration/road-texture-strip-2072x220.svg");
const sourceRoadPng=fs.readFileSync(path.join(root,"maps/terrain/masters/decoration/road-reference-440x560.png"));
const textureSvg=fs.readFileSync(textureSvgPath,"utf8").replaceAll('xlink:href="road-reference-440x560.png"','xlink:href="data:image/png;base64,'+sourceRoadPng.toString("base64")+'"');
const roadTexture="data:image/svg+xml;base64,"+Buffer.from(textureSvg).toString("base64");
const geometry=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,
 oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const dirs={NE:"upperRight",E:"right",SE:"lowerRight",SW:"lowerLeft",W:"left",NW:"upperLeft"};
const xy={NE:[385.05,74.097],E:[513.4,296.3885],SE:[385.05,518.68],SW:[128.35,518.68],W:[0,296.3885],NW:[128.35,74.097]};
const angle={NE:-30,E:0,SE:30,SW:150,W:180,NW:-150};
function route(type,prefix,row,bodyWidth,material){
 const tiles=[],objects=[];
 for(let col=0;col<5;col++){
  const entry="W",exit="E",line=E.buildCenterline(geometry,col,row,dirs[entry],dirs[exit],{samples:64});
  const origin=geometry.origin(col,row);
  const metadata={schemaVersion:"valdia-connection-overlay-v1",assetType:type,
   logicalCanvas:{width:513.4,height:592.777},origin:"top-left",alphaPolicy:"transparent-outside-stroke",rasterScale:2,
   ports:[entry,exit].map(d=>({direction:d,x:xy[d][0],y:xy[d][1],tangentDegrees:angle[d],bodyWidth})),
   centerline:line.samples.map(p=>({x:p.x-origin.x,y:p.y-origin.y})),
   material:{...material,bodyWidth}};
  const id=prefix+"-"+col;
  tiles.push({id,name:id,kind:"decal",type,width:513.4,height:592.777,image:"fixture/"+id+".png",connection:metadata});
  objects.push({id,c:col,r:row,layer:"decoration"});
 }
 return {tiles,objects};
}
const roadMaterial=index.tiles.find(t=>t.id==="decal-road-reference-440x560").connection.material;
const road=route("road","road-fixture",0,80,roadMaterial);
const river=route("river","river-fixture",4,90,{bodyWidth:90,waterWidth:48,leftBankWidth:18,rightBankWidth:24,
 waterMaterial:"water",leftBankMaterial:"left-bank",rightBankMaterial:"right-bank"});
const library={format:"valdia-hex-tile-library",version:3,tiles:[...index.tiles,...road.tiles,...river.tiles]};
const map={format:"valdia-hex-map",version:3,name:"textured 5x5 fixture",cols:5,rows:5,
 geometry:{type:"regular-hex-flat-side",cellWidth:513.4,cellHeight:592.777},cells:{},
 objects:[...road.objects,...river.objects]};
const before=JSON.stringify({library,map});
const result=A.buildConnectionPreview(library,map,{meshOptions:{miterLimit:2,fadeLength:80}});
if(!result.ok||result.connections.length!==8||result.meshes.length!==10||result.routes.length!==2)throw new Error("Textured adapter fixture did not produce expected topology: "+JSON.stringify({errors:result.errors,connections:result.connections.length,meshes:result.meshes.length,routes:result.routes.length}));
if(JSON.stringify({library,map})!==before)throw new Error("Source fixture mutation detected");
const payload={
 width:1800,height:1250,scale:.42,offset:{x:75,y:45},texture:roadTexture,
 hex:{vertices:geometry.vertices.map(v=>({x:v.x,y:v.y}))},
 cells:Array.from({length:25},(_,i)=>({col:i%5,row:Math.floor(i/5)})),
 roadRepeatLength:result.routes.find(item=>item.connectionGroup==="road").material.textureRepeatLength,
 routes:result.routes.map(item=>({
  group:item.connectionGroup,placements:item.placements,
  road:item.mesh||null,
  river:item.meshes||null
 }))
};
const html='<!doctype html><meta charset="utf-8"><title>CONNECTION_TEXTURE_QA_PENDING</title><style>html,body{margin:0;background:#f3f0e8}canvas{display:block}</style><canvas id="c" width="'+payload.width+'" height="'+payload.height+'"></canvas><script>(async()=>{'+
'const P='+JSON.stringify(payload)+';const canvas=document.getElementById("c"),ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#f3f0e8";ctx.fillRect(0,0,P.width,P.height);'+
'const img=new Image();img.src=P.texture;await img.decode();const iw=img.naturalWidth,ih=img.naturalHeight;'+
'const tile=document.createElement("canvas");tile.width=iw*2;tile.height=ih;const tctx=tile.getContext("2d",{willReadFrequently:true});tctx.drawImage(img,0,0);tctx.save();tctx.translate(iw*2,0);tctx.scale(-1,1);tctx.drawImage(img,0,0);tctx.restore();'+
'let edgeDiff=0;const pixels=tctx.getImageData(0,0,iw*2,ih).data;for(let y=0;y<ih;y++)for(let c=0;c<4;c++){edgeDiff=Math.max(edgeDiff,Math.abs(pixels[(y*iw*2+iw-1)*4+c]-pixels[(y*iw*2+iw)*4+c]));edgeDiff=Math.max(edgeDiff,Math.abs(pixels[(y*iw*2+iw*2-1)*4+c]-pixels[(y*iw*2)*4+c]));}'+
'function map(p){return {x:P.offset.x+p.x*P.scale,y:P.offset.y+p.y*P.scale}}'+
'function outline(mesh){return mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right))}'+
'function poly(points,fill){ctx.beginPath();points.forEach((p,i)=>{const q=map(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)});ctx.closePath();ctx.fillStyle=fill;ctx.fill()}'+
'function triangle(s0,s1,s2,d0,d1,d2){const det=(s1.x-s0.x)*(s2.y-s0.y)-(s2.x-s0.x)*(s1.y-s0.y);if(Math.abs(det)<1e-8)return;const a=((d1.x-d0.x)*(s2.y-s0.y)-(d2.x-d0.x)*(s1.y-s0.y))/det,c=((s1.x-s0.x)*(d2.x-d0.x)-(s2.x-s0.x)*(d1.x-d0.x))/det,b=((d1.y-d0.y)*(s2.y-s0.y)-(d2.y-d0.y)*(s1.y-s0.y))/det,d=((s1.x-s0.x)*(d2.y-d0.y)-(s2.x-s0.x)*(d1.y-d0.y))/det,e=d0.x-a*s0.x-c*s0.y,f=d0.y-b*s0.x-d*s0.y;ctx.save();ctx.beginPath();ctx.moveTo(d0.x,d0.y);ctx.lineTo(d1.x,d1.y);ctx.lineTo(d2.x,d2.y);ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(tile,0,0);ctx.restore()}'+
'function lerp(a,b,t){return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}}'+
'function drawRoad(mesh){for(let i=0;i<mesh.sections.length-1;i++){const a=mesh.sections[i],b=mesh.sections[i+1],du=b.u-a.u;if(du<=0)continue;let cur=a.u;while(cur<b.u-1e-9){const k=Math.floor(cur+1e-9),end=Math.min(b.u,k+1),t0=(cur-a.u)/du,t1=(end-a.u)/du;const la=map(lerp(a.left,b.left,t0)),ra=map(lerp(a.right,b.right,t0)),lb=map(lerp(a.left,b.left,t1)),rb=map(lerp(a.right,b.right,t1));const sx0=Math.max(0,Math.min(tile.width,(cur-k)*tile.width)),sx1=Math.max(0,Math.min(tile.width,(end-k)*tile.width));ctx.globalAlpha=Math.max(0,Math.min(1,(a.opacity+b.opacity)/2));triangle({x:sx0,y:0},{x:sx0,y:ih},{x:sx1,y:0},la,ra,lb);triangle({x:sx0,y:ih},{x:sx1,y:ih},{x:sx1,y:0},ra,rb,lb);ctx.globalAlpha=1;cur=end}}}'+
'const water=document.createElement("canvas");water.width=160;water.height=64;const w=water.getContext("2d");w.fillStyle="#5d9fba";w.fillRect(0,0,160,64);w.strokeStyle="rgba(224,241,235,.45)";w.lineWidth=3;for(let y=12;y<64;y+=20){w.beginPath();for(let x=0;x<=160;x+=4){const yy=y+Math.sin(x/15+y)*3;x?w.lineTo(x,yy):w.moveTo(x,yy)}w.stroke()}'+
'const bank=document.createElement("canvas");bank.width=160;bank.height=64;const bctx=bank.getContext("2d");bctx.fillStyle="#a99a70";bctx.fillRect(0,0,160,64);bctx.fillStyle="rgba(76,99,60,.5)";for(let i=0;i<70;i++){const x=(i*47)%160,y=(i*29)%64;bctx.fillRect(x,y,2,2)}'+
'const waterPattern=ctx.createPattern(water,"repeat"),bankPattern=ctx.createPattern(bank,"repeat");'+
'for(let row=0;row<5;row++)for(let col=0;col<5;col++){const ox=col*513.4+(row%2?256.7:0),oy=row*444.583,pts=P.hex.vertices.map(v=>({x:v.x+ox,y:v.y+oy}));poly(pts,"#dce4d0");ctx.beginPath();pts.forEach((p,i)=>{const q=map(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)});ctx.closePath();ctx.strokeStyle="#87937c";ctx.lineWidth=2;ctx.stroke()}'+
'for(const item of P.routes){if(item.group==="road"){drawRoad(item.road)}else{poly(outline(item.river.leftBank),bankPattern);poly(outline(item.river.rightBank),bankPattern);poly(outline(item.river.water),waterPattern)}}'+
'ctx.fillStyle="#29251f";ctx.font="bold 24px Arial";ctx.fillText("5×5 odd-r · Road: reference PNG texture · River: temporary water/bank texture",40,1180);'+
'const qa={texture:[iw,ih],roadRepeatLength:P.roadRepeatLength,edgeRGBAError:edgeDiff,placements:P.routes.reduce((n,r)=>n+r.placements.length,0),routes:P.routes.length,road:P.routes.filter(m=>m.group==="road").length,river:P.routes.filter(m=>m.group==="river").length,render:"continuous Canvas2D triangle UV mapping for road routes; temporary patterns for river routes"};document.title="QA_RESULT:"+btoa(JSON.stringify(qa));document.body.dataset.qa="PASS";})().catch(e=>{document.title="QA_ERROR:"+btoa(String(e.stack||e));document.body.dataset.qa="FAIL"});</script>';
const tmp=path.join(os.tmpdir(),"valdia-connection-textured-preview.html");
const png=path.join(__dirname,"connection-editor-textured-5x5-preview.png");
const report=path.join(__dirname,"connection-editor-textured-5x5-preview-qa.txt");
fs.writeFileSync(tmp,html);
const browser=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));
if(!browser)throw new Error("Chromium executable not found");
const shot=spawnSync(browser,["--headless","--no-sandbox","--disable-gpu","--hide-scrollbars","--allow-file-access-from-files","--virtual-time-budget=7000","--window-size=1800,1250","--screenshot="+png,"file://"+tmp],{encoding:"utf8",timeout:90000});
if(shot.status!==0||!fs.existsSync(png))throw new Error("Chromium textured preview failed: "+(shot.stderr||shot.stdout).slice(-2500));
const dump=spawnSync(browser,["--headless","--no-sandbox","--disable-gpu","--allow-file-access-from-files","--virtual-time-budget=7000","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:90000});
const match=dump.stdout.match(/QA_RESULT:([^<"]+)/);
if(!match)throw new Error("Textured preview QA marker missing: "+dump.stdout.slice(-1500));
const qa=JSON.parse(Buffer.from(match[1],"base64").toString("utf8"));
if(qa.texture[0]!==2072||qa.texture[1]!==220||Math.abs(qa.roadRepeatLength-1506.909090909091)>0.001||qa.edgeRGBAError>5||qa.placements!==10||qa.routes!==2||qa.road!==1||qa.river!==1)throw new Error("Textured preview QA mismatch: "+JSON.stringify(qa));
const lines=["# Textured 5x5 road and river adapter preview QA","",
 "- Road image: long 2072×220 SVG atlas with five crossfaded reference-texture sections; UV repeat length "+qa.roadRepeatLength.toFixed(3)+" logical px.",
 "- Road rendering: Canvas2D triangle UV mapping through adapter-generated ribbon meshes.",
 "- River rendering: temporary procedural water and bank patterns over adapter-generated 3-band meshes.",
 "- Fixture placements: "+qa.placements+" across "+qa.routes+" continuous UV routes (road "+qa.road+", river "+qa.river+").",
 "- Road texture mirrored-period seam RGBA error: "+qa.edgeRGBAError+" (maximum tolerated 5).",
 "- Official master index, editor, IndexedDB, game runtime and user maps: unchanged.",
 "- River patterns are temporary diagnostics, not approved production assets.",
 "- Preview: connection-editor-textured-5x5-preview.png"
];
fs.writeFileSync(report,lines.join("\n")+"\n");
process.stdout.write(lines.join("\n")+"\n");
