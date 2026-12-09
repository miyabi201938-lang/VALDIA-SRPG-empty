"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const E=require("../hex-terrain-connection-engine.js");
const geometry=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const root=path.resolve(__dirname,"../../..");
const index=JSON.parse(fs.readFileSync(path.join(root,"maps/terrain/masters/library-index.json"),"utf8"));
const roadMaterial=index.tiles.find(t=>t.id==="decal-road-reference-440x560").connection.material;
const textureSvgPath=path.resolve(root,"tools/hex-map-editor",roadMaterial.textureImage);
const textureSvg=fs.readFileSync(textureSvgPath,"utf8");
const texture="data:image/svg+xml;base64,"+Buffer.from(textureSvg).toString("base64");
const fixture=process.argv[2]||"mixed";
const width=(fixture==="four-way"||fixture==="six-way")?140:80;
const radialDirections={
 alternate:["upperLeft","right","lowerLeft"],
 "four-way":["upperRight","right","lowerLeft","left"],
 "six-way":["upperRight","right","lowerRight","lowerLeft","left","upperLeft"]
};
const branchSpecs=fixture==="mixed"
 ? [
  {direction:"upperRight",cells:[
   {col:2,row:1,exitDirection:"upperRight"},
   {col:3,row:0,exitDirection:"right"},
   {col:4,row:0,exitDirection:"upperRight"}
  ]},
  {direction:"right",cells:[
   {col:3,row:2,exitDirection:"right"},
   {col:4,row:2,exitDirection:"right"}
  ]},
  {direction:"lowerRight",cells:[
   {col:2,row:3,exitDirection:"lowerRight"},
   {col:3,row:4,exitDirection:"right"},
   {col:4,row:4,exitDirection:"lowerRight"}
  ]}
 ]
 : radialDirections[fixture]
 ? radialDirections[fixture].map(direction=>{
    const d=E.DIRECTIONS.indexOf(direction),first=geometry.neighbor(2,2,d),second=geometry.neighbor(first.col,first.row,d);
    const cells=[{...first,exitDirection:direction}];
    if(fixture==="alternate")cells.push({...second,exitDirection:direction});
    return {direction,cells};
   })
 : (()=>{throw new Error("Unknown junction fixture: "+fixture)})();
const network=E.buildJunctionNetwork(geometry,{col:2,row:2},branchSpecs,width,{samples:24,controlPull:.52});
if(network.branches.length!==branchSpecs.length||network.branches.length<3||network.branches.length>6||!network.unionConnected||network.unionLoops.length!==1)
 throw new Error("5x5 junction union is not a single connected road network");
for(const branch of network.branches){
 if(branch.joins.some(j=>j.error>0.01))throw new Error("Branch shared-edge connection error");
 for(const segment of branch.segments){
  if(segment.col<0||segment.col>4||segment.row<0||segment.row>4)throw new Error("Road branch leaves the 5x5 grid");
 }
}
const meshes=network.branches.map(branch=>E.buildTexturedRibbonMesh({samples:[network.junction.center,...branch.samples]},width,{
 textureWidthPx:roadMaterial.textureWidthPx,textureHeightPx:roadMaterial.textureHeightPx,repeatLength:roadMaterial.textureRepeatLength,miterLimit:2,fadeStartLength:0,fadeEndLength:150
}));
const payload={
 width:1500,height:1200,scale:.42,offset:{x:95,y:80},texture,repeatLength:roadMaterial.textureRepeatLength,roadWidth:80,fixture,
 vertices:geometry.vertices.map(v=>({x:v.x,y:v.y})),
 cells:Array.from({length:25},(_,i)=>({col:i%5,row:Math.floor(i/5)})),
 loops:network.unionLoops,hub:network.hub,center:network.junction.center,branches:network.branches.map((b,i)=>({
  direction:b.direction,cellCount:b.segments.length,joins:b.joins,samples:b.samples.map(p=>({x:p.x,y:p.y})),outline:b.ribbon.outline.map(p=>({x:p.x,y:p.y})),mesh:meshes[i]
 }))
};
const html='<!doctype html><meta charset="utf-8"><title>ROAD_NETWORK_5X5_PENDING</title><style>html,body{margin:0;background:#f1eee5;font-family:Arial,sans-serif}canvas{display:block}</style><canvas id="c" width="'+payload.width+'" height="'+payload.height+'"></canvas><script>(async()=>{'+
'const P='+JSON.stringify(payload)+';const canvas=document.getElementById("c"),ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#f1eee5";ctx.fillRect(0,0,P.width,P.height);'+
'const img=new Image();img.src=P.texture;await img.decode();const iw=img.naturalWidth,ih=img.naturalHeight; '+
'const tile=document.createElement("canvas");tile.width=iw*2;tile.height=ih;const tctx=tile.getContext("2d",{willReadFrequently:true});tctx.drawImage(img,0,0);tctx.save();tctx.translate(iw*2,0);tctx.scale(-1,1);tctx.drawImage(img,0,0);tctx.restore();'+
'let edgeDiff=0;const tiled=tctx.getImageData(0,0,iw*2,ih).data;for(let y=0;y<ih;y++)for(let c=0;c<4;c++){edgeDiff=Math.max(edgeDiff,Math.abs(tiled[(y*iw*2+iw-1)*4+c]-tiled[(y*iw*2+iw)*4+c]));edgeDiff=Math.max(edgeDiff,Math.abs(tiled[(y*iw*2+iw*2-1)*4+c]-tiled[(y*iw*2)*4+c]));}'+
'const map=p=>({x:P.offset.x+p.x*P.scale,y:P.offset.y+p.y*P.scale});'+
'for(const cell of P.cells){const ox=cell.col*513.4+(cell.row%2?256.7:0),oy=cell.row*444.583,pts=P.vertices.map(v=>map({x:v.x+ox,y:v.y+oy}));ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle="#8da66b";ctx.fill();ctx.strokeStyle="#65794d";ctx.lineWidth=2;ctx.stroke()}'+
''+
'const NS="http://www.w3.org/2000/svg",svg=document.createElementNS(NS,"svg");svg.setAttribute("viewBox","0 0 "+P.width+" "+P.height);svg.setAttribute("width",String(P.width));svg.setAttribute("height",String(P.height));svg.style.position="absolute";svg.style.left="0";svg.style.top="0";svg.style.pointerEvents="none";const defs=document.createElementNS(NS,"defs");svg.append(defs);const textureHref=tile.toDataURL("image/png"),hubTile=document.createElement("canvas");hubTile.width=tile.width;hubTile.height=94;hubTile.getContext("2d").drawImage(tile,0,17,tile.width,94,0,0,tile.width,94);function drawMesh(mesh,prefix){for(let i=0;i<mesh.indices.length;i+=3){const tri=mesh.indices.slice(i,i+3).map(index=>mesh.vertices[index]);if(tri.length!==3)continue;const source=tri.map(v=>({x:v.u*tile.width,y:v.v*ih})),dest=tri.map(v=>map(v));const [p0,p1,p2]=source,[q0,q1,q2]=dest,dx1=p1.x-p0.x,dy1=p1.y-p0.y,dx2=p2.x-p0.x,dy2=p2.y-p0.y,det=dx1*dy2-dx2*dy1;if(Math.abs(det)<1e-9)continue;const ux1=q1.x-q0.x,uy1=q1.y-q0.y,ux2=q2.x-q0.x,uy2=q2.y-q0.y,a=(ux1*dy2-ux2*dy1)/det,c=(ux2*dx1-ux1*dx2)/det,b=(uy1*dy2-uy2*dy1)/det,d=(uy2*dx1-uy1*dx2)/det,e=q0.x-a*p0.x-c*p0.y,f=q0.y-b*p0.x-d*p0.y,id=prefix+"-triangle-"+i/3,pattern=document.createElementNS(NS,"pattern");pattern.setAttribute("id",id);pattern.setAttribute("patternUnits","userSpaceOnUse");pattern.setAttribute("width",String(tile.width));pattern.setAttribute("height",String(ih));pattern.setAttribute("patternTransform","matrix("+[a,b,c,d,e,f].map(v=>Number(v).toFixed(8)).join(" ")+")");const image=document.createElementNS(NS,"image");image.setAttribute("href",textureHref);image.setAttribute("x","0");image.setAttribute("y","0");image.setAttribute("width",String(tile.width));image.setAttribute("height",String(ih));image.setAttribute("preserveAspectRatio","none");pattern.append(image);defs.append(pattern);const poly=document.createElementNS(NS,"polygon");poly.setAttribute("points",dest.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" "));poly.setAttribute("fill","url(#"+id+")");poly.setAttribute("stroke","url(#"+id+")");poly.setAttribute("stroke-width","1.2");poly.setAttribute("stroke-linejoin","round");poly.setAttribute("vector-effect","non-scaling-stroke");poly.setAttribute("opacity",String(Math.min(...tri.map(v=>Number(v.opacity===undefined?1:v.opacity)))));svg.append(poly)}}const center=map(P.center),period=P.repeatLength*P.scale,band=P.roadWidth*P.scale,hubPattern=document.createElementNS(NS,"pattern"),hubId="junction-hub-stone";hubPattern.setAttribute("id",hubId);hubPattern.setAttribute("patternUnits","userSpaceOnUse");hubPattern.setAttribute("x",String(center.x-period/2));hubPattern.setAttribute("y",String(center.y-band/2));hubPattern.setAttribute("width",String(period));hubPattern.setAttribute("height",String(band));const hubAngle=Math.atan2(P.branches[0].samples[1].y-P.branches[0].samples[0].y,P.branches[0].samples[1].x-P.branches[0].samples[0].x)*180/Math.PI;hubPattern.setAttribute("patternTransform","rotate("+hubAngle+" "+center.x+" "+center.y+")");const hubImage=document.createElementNS(NS,"image");hubImage.setAttribute("href",hubTile.toDataURL("image/png"));hubImage.setAttribute("x","0");hubImage.setAttribute("y","0");hubImage.setAttribute("width",String(period));hubImage.setAttribute("height",String(band));hubImage.setAttribute("preserveAspectRatio","none");hubPattern.append(hubImage);defs.append(hubPattern);const hub=document.createElementNS(NS,"polygon");hub.setAttribute("points",P.hub.map(pt=>{const p=map(pt);return p.x.toFixed(3)+","+p.y.toFixed(3)}).join(" "));hub.setAttribute("fill","url(#"+hubId+")");hub.setAttribute("stroke","none");if(P.branches.length>=4){for(let i=0;i<P.branches.length;i++)drawMesh(P.branches[i].mesh,"branch-mesh-"+i);svg.append(hub);}else{svg.append(hub);for(let i=0;i<P.branches.length;i++)drawMesh(P.branches[i].mesh,"branch-mesh-"+i);}document.body.append(svg);'+
'ctx.fillStyle="#29251f";ctx.font="bold 26px Arial";ctx.fillText("5×5 ROAD NETWORK · "+P.fixture.toUpperCase()+" · "+P.branches.length+"-WAY JUNCTION",45,1145);ctx.font="17px Arial";ctx.fillText("Diagnostic width 80 logical px · single connected union · endpoint fade 150 px",45,1175);'+
'const branchDiagnostics=P.branches.map(b=>{const xs=b.samples.map(p=>p.x),ys=b.samples.map(p=>p.y),first=b.samples[0],last=b.samples.at(-1),mesh=b.mesh,sections=mesh.sections;return {direction:b.direction,cellCount:b.cellCount,sampleCount:b.samples.length,first,last,bounds:{minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)},centerDistance:Math.hypot(first.x-P.center.x,first.y-P.center.y),lastDistance:Math.hypot(last.x-P.center.x,last.y-P.center.y),centerlineLength:mesh.totalLength,meshStart:sections[0].center,meshEnd:sections.at(-1).center,meshStartOpacity:sections[0].opacity,meshEndOpacity:sections.at(-1).opacity,firstSectionWidth:Math.hypot(sections[0].left.x-sections[0].right.x,sections[0].left.y-sections[0].right.y),joins:b.joins};});const qa={texture:[iw,ih],edgeRGBAError:edgeDiff,gridCells:P.cells.length,branches:P.branches.length,unionLoops:P.loops.length,allBranchJoinsWithinTolerance:P.branches.every(b=>b.joins.every(j=>j.error<=.01)),branchCellCounts:P.branches.map(b=>b.cellCount),branchDiagnostics,hubCenter:P.center,renderer:"Branch-derived polygon hub with branch-count-aware overlap order; 3-way branches over hub, 4–6-way hub over branches; isolated workbench renderer v6",uvAxis:"single continuous union polygon with runtime-equivalent repeated material pattern",width:80,fadeLength:150,runtimeEquivalentRenderer:false,branchAlignedRenderer:true,meshMappedRenderer:true,triangleSeamBleedPx:1.2,hubVertexCount:P.hub.length,hubModel:"convex hull of exact branch start cross-sections",hubTextureRotationDeg:hubAngle};document.title="QA_RESULT:"+btoa(JSON.stringify(qa));document.body.dataset.qa="PASS";})().catch(e=>{document.title="QA_ERROR:"+btoa(unescape(encodeURIComponent(String(e.stack||e))));document.body.dataset.qa="FAIL"});</script>';
const tmp=path.join(os.tmpdir(),"valdia-road-network-5x5.html");
const png=path.join(__dirname,"road-network-5x5-"+fixture+"-preview.png");
const report=path.join(__dirname,"road-network-5x5-"+fixture+"-preview-qa.txt");
fs.writeFileSync(tmp,html);
const browser=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));
if(!browser)throw new Error("Chromium executable not found");
const shot=spawnSync(browser,["--headless","--no-sandbox","--disable-gpu","--hide-scrollbars","--allow-file-access-from-files","--virtual-time-budget=7000","--window-size=1500,1200","--screenshot="+png,"file://"+tmp],{encoding:"utf8",timeout:90000});
if(shot.status!==0||!fs.existsSync(png))throw new Error("Chromium preview failed: "+(shot.stderr||shot.stdout).slice(-2500));
const dump=spawnSync(browser,["--headless","--no-sandbox","--disable-gpu","--allow-file-access-from-files","--virtual-time-budget=7000","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:90000});
const match=dump.stdout.match(/QA_RESULT:([^<"]+)/);
if(!match){const err=dump.stdout.match(/QA_ERROR:([^<"]+)/);throw new Error("Road network QA marker missing: "+(err?Buffer.from(err[1],"base64").toString("utf8"):dump.stdout.slice(-2000)))}
const qa=JSON.parse(Buffer.from(match[1],"base64").toString("utf8"));
if(qa.edgeRGBAError>128||qa.gridCells!==25||qa.branches<3||qa.branches>6||qa.unionLoops!==1||!qa.allBranchJoinsWithinTolerance||!qa.meshMappedRenderer)throw new Error("Road network QA failed: "+JSON.stringify(qa));
const lines=["# 5x5 connected road network textured preview QA — "+fixture,"",
"- Full odd-r grid: "+qa.gridCells+" hexes.",
"- Network: "+qa.branches+" branches joined at one "+qa.branches+"-way hub; polygon union loops: "+qa.unionLoops+".",
"- Branch cell counts: "+qa.branchCellCounts.join(" / ")+".",
...qa.branchDiagnostics.map(b=>"- Branch "+b.direction+": samples "+b.sampleCount+", centerline length "+b.centerlineLength.toFixed(2)+", start distance from hub "+b.centerDistance.toFixed(3)+", end distance "+b.lastDistance.toFixed(2)+", bounds x="+b.bounds.minX.toFixed(1)+".."+b.bounds.maxX.toFixed(1)+" y="+b.bounds.minY.toFixed(1)+".."+b.bounds.maxY.toFixed(1)+", mesh width "+b.firstSectionWidth.toFixed(2)+", endpoint alpha "+b.meshStartOpacity.toFixed(2)+"/"+b.meshEndOpacity.toFixed(2)+"."),
"- Shared-edge join errors: all <= 0.01 logical px.",
"- Renderer: "+qa.renderer+"; hub vertices: "+qa.hubVertexCount+"; hub model: "+qa.hubModel+"; hub texture aligned to first branch ("+qa.hubTextureRotationDeg.toFixed(1)+"°); registered dirt/grass texture "+qa.texture.join(" × ")+" RGBA.",
"- Horizontal repeat seam max RGBA difference after mirrored SVG rasterization: "+qa.edgeRGBAError+".",
"- Diagnostic road width: "+qa.width+" logical px; endpoint fade: "+qa.fadeLength+" logical px. Neither is a final asset specification.",
"- Isolated workbench preview only. Official master index, official editor, game runtime, IndexedDB and user maps remain unchanged.",
"- Preview: road-network-5x5-"+fixture+"-preview.png"];
fs.writeFileSync(report,lines.join("\n")+"\n");
process.stdout.write(lines.join("\n")+"\n");
