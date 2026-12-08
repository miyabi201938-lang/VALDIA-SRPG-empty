"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const E=require("../hex-terrain-connection-engine.js");
const geometry=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const textureSvgPath=path.join(__dirname,"../../../maps/terrain/masters/decoration/road-texture-strip-2072x220.svg");
const sourceRoadPng=fs.readFileSync(path.join(__dirname,"../../../maps/terrain/masters/decoration/road-reference-440x560.png"));
const textureSvg=fs.readFileSync(textureSvgPath,"utf8").replaceAll('xlink:href="road-reference-440x560.png"','xlink:href="data:image/png;base64,'+sourceRoadPng.toString("base64")+'"');
const dataUrl="data:image/svg+xml;base64,"+Buffer.from(textureSvg).toString("base64");
const scenarios=[
 {name:"STRAIGHT → LOWER-RIGHT CURVE",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"}
 ],gridCells:[{col:0,row:0},{col:1,row:0}]},
 {name:"STRAIGHT → LOWER-LEFT TURN",cells:[
  {col:0,row:0,entryDirection:"left",exitDirection:"right"},
  {col:1,row:0,entryDirection:"left",exitDirection:"lowerLeft"}
 ],gridCells:[{col:0,row:0},{col:1,row:0}]}
];
const width=1800,height=1050,panels=[];
scenarios.forEach((scenario,index)=>{
 const route=E.buildRouteCenterline(geometry,scenario.cells,{samples:72,controlPull:.52});
 const joinAngles=route.joins.map(j=>j.tangentAngleDegrees);
 if(joinAngles.some(a=>!Number.isFinite(a)||a>1))throw new Error("Straight-to-curve shared-edge tangent mismatch: "+JSON.stringify(joinAngles));
 const mesh=E.buildTexturedRibbonMesh(route,80,{textureWidthPx:2072,textureHeightPx:220,repeatLength:1506.909090909091,miterLimit:2,fadeLength:180});
 const origin=index===0?{x:120,y:280}:{x:960,y:280};
 const scale=0.68;
 panels.push({name:scenario.name,origin,scale,route,mesh,cells:scenario.cells,gridCells:scenario.gridCells});
});
const payload={width,height,texture:dataUrl,panels,hex:{vertices:geometry.vertices}};
const html='<!doctype html><meta charset="utf-8"><title>ROAD_TEXTURE_MESH_PENDING</title><style>html,body{margin:0;background:#f1eee5;font-family:Arial,sans-serif}canvas{display:block}</style><canvas id="c" width="'+width+'" height="'+height+'"></canvas><script>(async()=>{'+
'const P='+JSON.stringify(payload)+';const canvas=document.getElementById("c"),ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#f1eee5";ctx.fillRect(0,0,P.width,P.height);'+
'const img=new Image();img.src=P.texture;await img.decode();const iw=img.naturalWidth,ih=img.naturalHeight;'+
'const tile=document.createElement("canvas");tile.width=iw*2;tile.height=ih;const tctx=tile.getContext("2d",{willReadFrequently:true});tctx.drawImage(img,0,0);tctx.save();tctx.translate(iw*2,0);tctx.scale(-1,1);tctx.drawImage(img,0,0);tctx.restore();'+
'let edgeDiff=0,edgeSamples=0;const tiled=tctx.getImageData(0,0,iw*2,ih).data;for(let y=0;y<ih;y++)for(let c=0;c<4;c++){edgeDiff=Math.max(edgeDiff,Math.abs(tiled[(y*iw*2+iw-1)*4+c]-tiled[(y*iw*2+iw)*4+c]));edgeDiff=Math.max(edgeDiff,Math.abs(tiled[(y*iw*2+iw*2-1)*4+c]-tiled[(y*iw*2)*4+c]));edgeSamples+=2;}'+
'const map=(p,o,s)=>({x:o.x+p.x*s,y:o.y+p.y*s});'+
'function triangle(s0,s1,s2,d0,d1,d2){const x0=s0.x,y0=s0.y,x1=s1.x,y1=s1.y,x2=s2.x,y2=s2.y,det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(det)<1e-8)return;const X0=d0.x,Y0=d0.y,X1=d1.x,Y1=d1.y,X2=d2.x,Y2=d2.y,a=((X1-X0)*(y2-y0)-(X2-X0)*(y1-y0))/det,c=((x1-x0)*(X2-X0)-(x2-x0)*(X1-X0))/det,b=((Y1-Y0)*(y2-y0)-(Y2-Y0)*(y1-y0))/det,d=((x1-x0)*(Y2-Y0)-(x2-x0)*(Y1-Y0))/det,e=X0-a*x0-c*y0,f=Y0-b*x0-d*y0;ctx.save();ctx.beginPath();ctx.moveTo(d0.x,d0.y);ctx.lineTo(d1.x,d1.y);ctx.lineTo(d2.x,d2.y);ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(tile,0,0);ctx.restore()}'+
'function interp(a,b,t){return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}}'+
'function drawMesh(mesh,o,s){for(let i=0;i<mesh.sections.length-1;i++){const a=mesh.sections[i],b=mesh.sections[i+1],du=b.u-a.u;if(du<=0)continue;let cur=a.u;while(cur<b.u-1e-9){const tileIndex=Math.floor(cur+1e-9),end=Math.min(b.u,tileIndex+1),t0=(cur-a.u)/du,t1=(end-a.u)/du;const la=map(interp(a.left,b.left,t0),o,s),ra=map(interp(a.right,b.right,t0),o,s),lb=map(interp(a.left,b.left,t1),o,s),rb=map(interp(a.right,b.right,t1),o,s);const sx0=Math.max(0,Math.min(tile.width,(cur-tileIndex)*tile.width)),sx1=Math.max(0,Math.min(tile.width,(end-tileIndex)*tile.width)),op0=a.opacity+(b.opacity-a.opacity)*t0,op1=a.opacity+(b.opacity-a.opacity)*t1;ctx.globalAlpha=Math.max(0,Math.min(1,(op0+op1)/2));triangle({x:sx0,y:0},{x:sx0,y:ih},{x:sx1,y:0},la,ra,lb);triangle({x:sx0,y:ih},{x:sx1,y:ih},{x:sx1,y:0},ra,rb,lb);ctx.globalAlpha=1;cur=end}}}'+
'for(const p of P.panels){ctx.fillStyle="#29251f";ctx.font="bold 24px Arial";ctx.fillText(p.name,p.origin.x,p.origin.y-30);for(const cell of (p.gridCells||p.cells)){const o=geometryOrigin(cell.col,cell.row);const pts=P.hex.vertices.map(v=>({x:p.origin.x+(v.x+o.x)*p.scale,y:p.origin.y+(v.y+o.y)*p.scale}));ctx.beginPath();pts.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.fillStyle="#8da66b";ctx.fill();ctx.strokeStyle="#65794d";ctx.lineWidth=2;ctx.stroke()}drawMesh(p.mesh,p.origin,p.scale);ctx.fillStyle="#29251f";ctx.font="16px Arial";ctx.fillText("Diagnostic width: 80 logical px · straight-to-curve shared-edge check",p.origin.x,p.origin.y+650)}'+
'function geometryOrigin(col,row){return {x:col*513.4+(Math.abs(row%2)===1?256.7:0),y:row*444.583}}'+
'const report={renderer:"Chromium Canvas2D triangle texture mapping",texture:[iw,ih],mirrorPeriodWidth:tile.width,mirrorSeamRGBAError:edgeDiff,edgeSamples,panels:P.panels.map(p=>({name:p.name,cells:p.cells,centerlineSamples:p.mesh.sections.length,joinTangentAngleDegrees:p.route.joins.map(j=>j.tangentAngleDegrees),meshVertices:p.mesh.vertices.length,triangles:p.mesh.indices.length/3,totalLength:p.mesh.totalLength,repeatLength:p.mesh.repeatLength,maxMiterOffset:Math.max(...p.mesh.sections.map(s=>s.offset)),fadeLength:p.mesh.fadeLength,endpointOpacity:[p.mesh.sections[0].opacity,p.mesh.sections.at(-1).opacity],uvEnd:p.mesh.sections.at(-1).u})),note:"Two-cell straight-to-curve adjacency diagnostic; 80px is the provisional visual candidate, final iPhone and PC approval pending."};document.title="QA_RESULT:"+btoa(unescape(encodeURIComponent(JSON.stringify(report))));document.body.dataset.qa="PASS";})().catch(e=>{document.title="QA_ERROR:"+btoa(unescape(encodeURIComponent(String(e.stack||e))));document.body.dataset.qa="FAIL"});</script>';
const tmp=path.join(os.tmpdir(),"valdia-road-straight-curve-adjacency.html");
const outPng=path.join(__dirname,"road-straight-curve-adjacency-preview.png");
fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));
if(!bin)throw new Error("Chromium executable not found");
const args=["--headless","--no-sandbox","--disable-gpu","--hide-scrollbars","--allow-file-access-from-files","--virtual-time-budget=5000","--window-size="+width+","+height,"--screenshot="+outPng,"file://"+tmp];
const shot=spawnSync(bin,args,{encoding:"utf8",timeout:90000});
if(shot.status!==0||!fs.existsSync(outPng))throw new Error("Chromium texture preview failed: "+(shot.stderr||shot.stdout).slice(-3000));
const dump=spawnSync(bin,["--headless","--no-sandbox","--disable-gpu","--allow-file-access-from-files","--virtual-time-budget=5000","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:90000});
const match=dump.stdout.match(/QA_RESULT:([^<"]+)/);
if(!match){const err=dump.stdout.match(/QA_ERROR:([^<"]+)/);throw new Error("Chromium did not return texture QA: "+(err?Buffer.from(err[1],"base64").toString("utf8"):dump.stdout.slice(-2000)))}
const report=JSON.parse(Buffer.from(match[1],"base64").toString("utf8"));
const out=["# Road straight-to-curve adjacency Chromium preview QA","","- Renderer: "+report.renderer,"- Derived texture: "+report.texture.join(" × ")+" RGBA","- Horizontal repeat seam: max left/right edge RGBA error "+report.maxLeftRightEdgeRGBAError+" across "+report.edgeSamples+" channel samples.","- Tileable edge blend width: "+report.tileableBlendWidth+" px.","- "+report.panels.map(p=>p.name+": "+p.centerlineSamples+" cross-sections, "+p.triangles+" triangles, path "+p.totalLength.toFixed(2)+" logical px, repeat "+p.repeatLength.toFixed(3)+" logical px, max miter "+p.maxMiterOffset.toFixed(2)+" logical px.").join("\n- "),
"- Preview: workbench/hex-engine/qa/road-straight-curve-adjacency-preview.png",
"- Both panels use the same two adjacent cells and straight W↔E lead-in. The second panel checks the alternate lower-left turn; both shared-edge joins are measured.",
"- Width 80 logical px is the provisional visual candidate; endpoint fade 180 logical px remains diagnostic. iPhone and PC visual approval is pending.",
"- Original reference JSON and extracted texture source remain unchanged.",
"- Join geometry is generated by the same multi-cell route builder used by the adapter; this remains isolated QA, not official editor/mobile integration.",""].join("\n");
fs.writeFileSync(path.join(__dirname,"road-straight-curve-adjacency-qa.txt"),out);
process.stdout.write(out+"\n");
