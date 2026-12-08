"use strict";
// WORKBENCH ONLY: compare the actual opaque ground master in the current and strict-clip render orders.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const W=513.4,H=592.777,DX=513.4,DY=444.583,ODD=256.7,S=1,BG="#66765e";
const imagePath=path.resolve(__dirname,"../../../maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png");
const png=fs.readFileSync(imagePath);
if(png.readUInt32BE(16)!==560||png.readUInt32BE(20)!==440)throw new Error("Ground master dimensions differ from expected 560x440");
const dataUrl="data:image/png;base64,"+png.toString("base64");
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const cells=[];
for(let c=0;c<5;c++)for(let r=0;r<5;r++)cells.push({c,r,x:c*DX+(r%2)*ODD,y:r*DY});
const key=p=>p.map(v=>Number(v.toFixed(3))).join(",");
const edgeMap=new Map(),vertexMap=new Map();
for(const cell of cells){
 const poly=points.map(([x,y])=>[x+cell.x,y+cell.y]);cell.center=[cell.x+W/2,cell.y+H/2];
 for(let i=0;i<6;i++){const a=poly[i],b=poly[(i+1)%6],ak=key(a),bk=key(b),ek=[ak,bk].sort().join("|");if(!edgeMap.has(ek))edgeMap.set(ek,{a,b,cells:[]});edgeMap.get(ek).cells.push(cell);if(!vertexMap.has(ak))vertexMap.set(ak,{p:a,cells:[]});vertexMap.get(ak).cells.push(cell);}
}
const sharedEdges=[...edgeMap.values()].filter(e=>e.cells.length===2);
const tripleVertices=[...vertexMap.values()].filter(v=>new Set(v.cells.map(c=>c.c+","+c.r)).size===3);
if(sharedEdges.length!==56||tripleVertices.length!==32)throw new Error("Unexpected actual-editor 5x5 topology: edges="+sharedEdges.length+" vertices="+tripleVertices.length);
const edgeData=sharedEdges.map(e=>({a:e.a,b:e.b,cells:e.cells.map(c=>({c:c.c,r:c.r,x:c.x,y:c.y,cx:c.center[0],cy:c.center[1]}))}));
const vertexData=tripleVertices.map(v=>({p:v.p,cells:v.cells.map(c=>({c:c.c,r:c.r,x:c.x,y:c.y,cx:c.center[0],cy:c.center[1]}))}));
const html='<!doctype html><html><head><meta charset="utf-8"><title>PENDING</title></head><body><script>(async()=>{'+
'const NS="http://www.w3.org/2000/svg",W='+W+',H='+H+',DX='+DX+',DY='+DY+',ODD='+ODD+',S='+S+',BG="'+BG+'",points='+JSON.stringify(points)+',cells='+JSON.stringify(cells)+',edges='+JSON.stringify(edgeData)+',vertices='+JSON.stringify(vertexData)+',dataUrl="'+dataUrl+'",zooms=[.5,1,2],modes=["current-expanded","strict"];'+
'function el(n,a={}){const x=document.createElementNS(NS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,v);return x}'+
'async function imageFor(mode,zoom,allCells){const bleed=Math.min(4,Math.max(.5,.75/zoom)),sx=(W+2*bleed)/W,sy=(H+2*bleed)/H,sceneW=allCells?5.5*W:W,sceneH=allCells?4*DY+H:H,svg=el("svg",{xmlns:NS,width:Math.ceil(sceneW*S*zoom),height:Math.ceil(sceneH*S*zoom),viewBox:"0 0 "+sceneW+" "+sceneH,preserveAspectRatio:"none"}),defs=el("defs");svg.append(defs);'+
'const list=allCells?cells:[{c:0,r:0,x:0,y:0}];for(const a of list){const cp=el("clipPath",{id:"clip"+a.c+"-"+a.r,clipPathUnits:"userSpaceOnUse"}),poly=el("polygon",{points:points.map(p=>p.join(",")).join(" ")});if(mode==="current-expanded")poly.setAttribute("transform","translate("+(-bleed)+" "+(-bleed)+") scale("+sx+" "+sy+")");cp.append(poly);defs.append(cp);const g=el("g",{transform:"translate("+a.x+" "+a.y+")"}),base=el("polygon",{points:points.map(p=>p.join(" ")).join(" "),fill:BG}),im=el("image",{href:dataUrl,x:-bleed,y:-bleed,width:W+2*bleed,height:H+2*bleed,preserveAspectRatio:"none","clip-path":"url(#clip"+a.c+"-"+a.r+")"});g.append(base,im);svg.append(g);}'+
'const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();const cv=document.createElement("canvas");cv.width=Math.ceil(sceneW*S*zoom);cv.height=Math.ceil(sceneH*S*zoom);const ctx=cv.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0,sceneW*S*zoom,sceneH*S*zoom);return {cv,bleed};}'+
'const pixel=(cv,x,y,zoom)=>Array.from(cv.getContext("2d",{willReadFrequently:true}).getImageData(Math.max(0,Math.min(cv.width-1,Math.round(x*S*zoom))),Math.max(0,Math.min(cv.height-1,Math.round(y*S*zoom))),1,1).data);'+
'const diff=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[2]-b[2]),Math.abs(a[3]-b[3]));'+
'const all=[];for(const zoom of zooms){const refByMode={};for(const mode of modes)refByMode[mode]=await imageFor(mode,zoom,false);for(const mode of modes){const composite=await imageFor(mode,zoom,true),edgeErrors=[],vertexErrors=[],interiorErrors=[];for(const e of edges){const a=e.cells[0],b=e.cells[1],mid=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],dx=b.cx-a.cx,dy=b.cy-a.cy,d=Math.hypot(dx,dy),n=[dx/d,dy/d];for(const t of [.3,.5,.7]){const base=[mid[0]+(t-.5)*(e.b[0]-e.a[0]),mid[1]+(t-.5)*(e.b[1]-e.a[1])];for(const side of [-1,1])for(const px of [1,2,3,4]){const owner=side<0?a:b,p=[base[0]+n[0]*side*px/(S*zoom),base[1]+n[1]*side*px/(S*zoom)],actual=pixel(composite.cv,p[0],p[1],zoom),expected=pixel(refByMode[mode].cv,p[0]-owner.x,p[1]-owner.y,zoom),error=diff(actual,expected);if(error>2)edgeErrors.push({px,error,actual,expected});}}}'+
'for(const owner of cells)for(const [ox,oy] of [[0,0],[-48,0],[48,0],[0,-48],[0,48],[-24,-24],[24,24]]){const p=[owner.x+W/2+ox,owner.y+H/2+oy],actual=pixel(composite.cv,p[0],p[1],zoom),expected=pixel(refByMode[mode].cv,p[0]-owner.x,p[1]-owner.y,zoom),error=diff(actual,expected);if(error>2)interiorErrors.push({cell:owner.c+","+owner.r,error,actual,expected});}'+
'for(const v of vertices)for(const owner of v.cells)for(const px of [3,4]){const dx=owner.cx-v.p[0],dy=owner.cy-v.p[1],d=Math.hypot(dx,dy),p=[v.p[0]+dx/d*px/(S*zoom),v.p[1]+dy/d*px/(S*zoom)],actual=pixel(composite.cv,p[0],p[1],zoom),expected=pixel(refByMode[mode].cv,p[0]-owner.x,p[1]-owner.y,zoom),error=diff(actual,expected);if(error>2)vertexErrors.push({px,error,actual,expected});}'+
'const summarize=arr=>({samples:arr.length,maxError:arr.reduce((m,x)=>Math.max(m,x.error),0),over8:arr.filter(x=>x.error>8).length,over32:arr.filter(x=>x.error>32).length,examples:arr.slice(0,3)});all.push({zoom,mode,bleed:composite.bleed,interior:summarize(interiorErrors),edge:summarize(edgeErrors),vertex:summarize(vertexErrors)});}}'+
'document.title="REAL_MASTER_QA:"+btoa(JSON.stringify(all));'+
'})().catch(e=>document.title="REAL_MASTER_ERROR:"+btoa(String(e.stack)));</script></body></html>';
const tmp=path.join(os.tmpdir(),"valdia-real-ground-master-qa.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=15000","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:90000,maxBuffer:16*1024*1024});
if(run.status!==0)throw Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const m=run.stdout.match(/<title>REAL_MASTER_QA:([^<]+)<\/title>/);
if(!m){const e=run.stdout.match(/<title>REAL_MASTER_ERROR:([^<]+)<\/title>/);throw Error("Real ground master QA result missing: "+(e?Buffer.from(e[1],"base64").toString("utf8"):run.stdout.slice(-3000)));}
const data=JSON.parse(Buffer.from(m[1],"base64").toString("utf8"));
const report=[
"# Actual ground master PNG render-order QA","",
"- Source: maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png (read only; 560×440).",
"- The current editor scales this image non-uniformly to 513.4×592.777 with preserveAspectRatio=none; this test deliberately reproduces that existing behavior without modifying the source image.",
"- 5×5 odd-r board, 25 cells, 56 shared edges, 32 triple vertices; actual editor pitchY=444.583; four samples per output pixel are not used here to keep the 2× board within Chromium canvas limits.",
"- Each cell's isolated rendering is the per-cell reference. Composite samples are compared against the expected owning cell's own image pixels. Seven interior points per cell are also checked to validate the reference coordinate mapping.",
"- Compare the current expanded clip with strict clip while retaining the editor's opaque base polygon and image bleed. Zooms: 0.5× / 1× / 2×.",
"",
"| Zoom | Clip mode | Interior mismatches | Edge mismatches | Edge max error | Edge >32 | Triple mismatches | Triple max error |",
"|---:|---|---:|---:|---:|---:|---:|---:|",
...data.map(x=>"| "+x.zoom+"× | "+x.mode+" | "+x.interior.samples+" | "+x.edge.samples+" | "+x.edge.maxError+" | "+x.edge.over32+" | "+x.vertex.samples+" | "+x.vertex.maxError+" |"),
"",
"- This is a workbench Chromium simulation using the actual ground PNG, not a screenshot of the production editor or a physical-device test.",
"- No official editor, game runtime, master PNG, shared library, or user map was modified.",""
].join("\n");
fs.writeFileSync(path.join(__dirname,"ground-real-master-render-order-qa.txt"),report);process.stdout.write(report);
