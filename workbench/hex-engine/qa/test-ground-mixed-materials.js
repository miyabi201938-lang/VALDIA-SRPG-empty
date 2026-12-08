"use strict";
// WORKBENCH ONLY: synthetic adjacent ground materials; not connected to editor/runtime.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const W=513.4,H=592.777,S=2,B=.75;
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const materials=[
 {id:"grass",base:"#477b3e"},{id:"sand",base:"#c5a66a"},{id:"soil",base:"#80583d"},
 {id:"grass-dark",base:"#315b35"},{id:"sand-wet",base:"#9f9168"},{id:"soil-light",base:"#a06c45"}
];
const cells=[];
for(let r=0;r<3;r++)for(let c=0;c<3;c++)cells.push({c,r,x:c*W+(r%2?W/2:0),y:r*H*.75,material:materials[(r*3+c)%materials.length]});
const keyPoint=p=>p.map(v=>Number(v.toFixed(3))).join(",");
const edgeMap=new Map(),vertexMap=new Map();
for(const cell of cells){
 const poly=points.map(([x,y])=>[x+cell.x,y+cell.y]);cell.center=[cell.x+W/2,cell.y+H/2];
 for(let i=0;i<6;i++){
  const a=poly[i],b=poly[(i+1)%6],ak=keyPoint(a),bk=keyPoint(b),ek=[ak,bk].sort().join("|");
  if(!edgeMap.has(ek))edgeMap.set(ek,{a,b,cells:[]});edgeMap.get(ek).cells.push(cell);
  if(!vertexMap.has(ak))vertexMap.set(ak,{p:a,cells:[]});vertexMap.get(ak).cells.push(cell);
 }
}
const sharedEdges=[...edgeMap.values()].filter(e=>e.cells.length===2);
const tripleVertices=[...vertexMap.values()].filter(v=>new Set(v.cells.map(c=>c.c+","+c.r)).size>=3);
if(sharedEdges.length!==16)throw new Error("Expected 16 shared edges in 3x3 fixture, found "+sharedEdges.length);
if(!tripleVertices.length)throw new Error("No triple-cell vertices found in 3x3 fixture");
const edgeData=sharedEdges.map(e=>({a:e.a,b:e.b,cells:e.cells.map(c=>({c:c.c,r:c.r,cx:c.center[0],cy:c.center[1],color:c.material.base}))}));
const vertexData=tripleVertices.map(v=>({p:v.p,cells:v.cells.map(c=>({c:c.c,r:c.r,cx:c.center[0],cy:c.center[1],color:c.material.base}))}));
const html='<!doctype html><html><head><meta charset="utf-8"><title>PENDING</title></head><body><script>(async()=>{'+
'const NS="http://www.w3.org/2000/svg",W='+W+',H='+H+',S='+S+',B='+B+',points='+JSON.stringify(points)+',cells='+JSON.stringify(cells)+',edges='+JSON.stringify(edgeData)+',vertices='+JSON.stringify(vertexData)+',zooms=[.5,1,2];'+
'function el(n,a={}){const x=document.createElementNS(NS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,v);return x}'+
'const rgb=h=>h.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));'+
'async function render(zoom){const bleed=Math.min(4,Math.max(.5,.75/zoom)),svg=el("svg",{xmlns:NS,width:Math.ceil(3.5*W*S*zoom),height:Math.ceil(2.5*H*S*zoom),viewBox:"0 0 "+(3.5*W)+" "+(2.5*H)}),defs=el("defs");svg.append(defs);'+
'for(const a of cells){const cp=el("clipPath",{id:"clip"+a.c+"-"+a.r,clipPathUnits:"userSpaceOnUse"}),poly=el("polygon",{points:points.map(p=>p.join(",")).join(" ")});cp.append(poly);defs.append(cp);const g=el("g",{transform:"translate("+a.x+" "+a.y+")"}),im=el("rect",{x:-bleed,y:-bleed,width:W+2*bleed,height:H+2*bleed,fill:a.material.base,"clip-path":"url(#clip"+a.c+"-"+a.r+")"});g.append(im);svg.append(g);}'+
'const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();const cv=document.createElement("canvas");cv.width=svg.width.baseVal.value;cv.height=svg.height.baseVal.value;const ctx=cv.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0);'+
'const sample=(x,y)=>Array.from(ctx.getImageData(Math.max(0,Math.min(cv.width-1,Math.round(x*S*zoom))),Math.max(0,Math.min(cv.height-1,Math.round(y*S*zoom))),1,1).data);'+
'const exact=(rgba,color)=>rgba[3]===255&&rgba.slice(0,3).every((v,i)=>v===rgb(color)[i]),failures=[],edgeChecks=[],vertexChecks=[];'+
'for(const a of cells){const offsets=[[0,0],[-48,0],[48,0],[0,-48],[0,48],[-24,-24],[24,24]];for(const [ox,oy] of offsets){const rgba=sample(a.x+W/2+ox,a.y+H/2+oy);if(!exact(rgba,a.material.base))failures.push("cell "+a.c+","+a.r+" interior "+ox+","+oy+" got "+rgba);}}'+
'for(const e of edges){const a=e.cells[0],b=e.cells[1],mid=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],dx=b.cx-a.cx,dy=b.cy-a.cy,d=Math.hypot(dx,dy),normal=[dx/d,dy/d];for(const t of [.25,.5,.75]){const base=[mid[0]+(t-.5)*(e.b[0]-e.a[0]),mid[1]+(t-.5)*(e.b[1]-e.a[1])];for(const side of [-1,1])for(const px of [3,4]){const p=[base[0]+normal[0]*side*px/(S*zoom),base[1]+normal[1]*side*px/(S*zoom)],owner=side<0?a:b,rgba=sample(p[0],p[1]);if(!exact(rgba,owner.color))failures.push("shared edge "+a.c+","+a.r+" / "+b.c+","+b.r+" side "+side+" offset "+px+"px got "+rgba);edgeChecks.push(1);}}}'+
'for(const v of vertices){for(const a of v.cells){const dx=a.cx-v.p[0],dy=a.cy-v.p[1],d=Math.hypot(dx,dy),n=[dx/d,dy/d];for(const px of [3,4]){const p=[v.p[0]+n[0]*px/(S*zoom),v.p[1]+n[1]*px/(S*zoom)],rgba=sample(p[0],p[1]);if(!exact(rgba,a.color))failures.push("triple vertex "+v.p.join(",")+" owner "+a.c+","+a.r+" offset "+px+"px got "+rgba);vertexChecks.push(1);}}}'+
'return {zoom,bleed,cells:cells.length,sharedEdges:edges.length,tripleVertices:vertices.length,interiorSamples:cells.length*7,edgeOwnershipSamples:edgeChecks.length,tripleVertexOwnershipSamples:vertexChecks.length,failures:failures.length,details:failures.slice(0,12)};}'+
'const all=[];for(const z of zooms)all.push(await render(z));document.title="GROUND_MIX_QA:"+btoa(JSON.stringify(all));'+
'})().catch(e=>document.title="GROUND_MIX_ERROR:"+btoa(String(e.stack)));</script></body></html>';
const tmp=path.join(os.tmpdir(),"valdia-ground-mixed-materials.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=10000","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:60000,maxBuffer:16*1024*1024});
if(run.status!==0)throw Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const m=run.stdout.match(/<title>GROUND_MIX_QA:([^<]+)<\/title>/);
if(!m){const e=run.stdout.match(/<title>GROUND_MIX_ERROR:([^<]+)<\/title>/);throw Error("Mixed ground QA missing: "+(e?Buffer.from(e[1],"base64").toString("utf8"):run.stdout.slice(-3000)));}
const data=JSON.parse(Buffer.from(m[1],"base64").toString("utf8")),failures=data.flatMap(x=>x.details.map(d=>x.zoom+"x "+d));
if(failures.length)throw Error("Mixed ground seam ownership failed: "+failures.join("; "));
const report=[
"# Mixed synthetic ground material ownership and seam QA","",
"- Isolated SVG DOM renderer; strict pointy-top hex clip with image-only bleed expansion.",
"- Six distinct flat synthetic ground colors: grass, sand, soil, dark grass, wet sand, light soil.",
"- 3×3 staggered neighboring-cell fixture; 0.5× / 1× / 2× zoom; 2x raster sample scale.",
"- Corrected SVG output dimensions to preserve the fixture's 3.5W:2.5H viewBox aspect ratio at every zoom.",
"- Seven interior sample points per cell, both sides of all shared edges (16 edge pairs × 3 along-edge positions × 2 sides × 2 offsets), and all triple-cell vertex ownership samples were checked for exact RGB and full opacity.",
"",
"| Zoom | Image bleed | Cells | Shared edges | Triple vertices | Edge samples | Vertex samples | Failures |",
"|---:|---:|---:|---:|---:|---:|---:|---:|",
...data.map(x=>"| "+x.zoom+"× | "+x.bleed.toFixed(3)+" logical units | "+x.cells+" | "+x.sharedEdges+" | "+x.tripleVertices+" | "+x.edgeOwnershipSamples+" | "+x.tripleVertexOwnershipSamples+" | "+x.failures+" |"),
"",
"- Edge and vertex ownership samples are taken 3–4 output pixels inside each owning cell, avoiding treating the shared antialiased edge itself as an ownership error.",
"- This test checks material ownership and opaque coverage near seams; it does not certify texture quality, blending, exact antialiasing appearance, actual master PNGs, or physical devices.",
"- Synthetic flat colors only. Workbench only; official editor, game runtime, master PNGs, shared library, and user maps were not modified.",""
].join("\n");
fs.writeFileSync(path.join(__dirname,"ground-mixed-materials-qa.txt"),report);process.stdout.write(report);
