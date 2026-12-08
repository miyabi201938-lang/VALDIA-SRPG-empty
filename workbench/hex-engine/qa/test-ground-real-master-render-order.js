"use strict";
// WORKBENCH ONLY: compare the actual opaque ground master under current and strict clip modes.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const W=513.4,H=592.777,DX=513.4,DY=444.583,ODD=256.7,S=1,BG="#66765e";
const imagePath=path.resolve(__dirname,"../../../maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png");
const png=fs.readFileSync(imagePath);
if(png.readUInt32BE(16)!==560||png.readUInt32BE(20)!==440)throw new Error("Ground master dimensions differ from expected 560x440");
const dataUrl="data:image/png;base64,"+png.toString("base64");
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const cells=[];
for(let c=0;c<5;c++)for(let r=0;r<5;r++)cells.push({c,r,x:c*DX+(r%2)*ODD,y:r*DY,cx:c*DX+(r%2)*ODD+W/2,cy:r*DY+H/2});
const key=p=>p.map(v=>Number(v.toFixed(3))).join(",");
const edgeMap=new Map(),vertexMap=new Map();
for(const cell of cells){
 const poly=points.map(([x,y])=>[x+cell.x,y+cell.y]);
 for(let i=0;i<6;i++){const a=poly[i],b=poly[(i+1)%6],ak=key(a),bk=key(b),ek=[ak,bk].sort().join("|");if(!edgeMap.has(ek))edgeMap.set(ek,{a,b,cells:[]});edgeMap.get(ek).cells.push(cell);if(!vertexMap.has(ak))vertexMap.set(ak,{p:a,cells:[]});vertexMap.get(ak).cells.push(cell);}
}
const sharedEdges=[...edgeMap.values()].filter(e=>e.cells.length===2);
const tripleVertices=[...vertexMap.values()].filter(v=>new Set(v.cells.map(c=>c.c+","+c.r)).size===3);
if(sharedEdges.length!==56||tripleVertices.length!==32)throw new Error("Unexpected actual-editor 5x5 topology");
const edgeData=sharedEdges.map(e=>({a:e.a,b:e.b,cells:e.cells.map(c=>({c:c.c,r:c.r,cx:c.cx,cy:c.cy}))}));
const vertexData=tripleVertices.map(v=>({p:v.p,cells:v.cells.map(c=>({c:c.c,r:c.r,cx:c.cx,cy:c.cy}))}));
const html='<!doctype html><html><head><meta charset="utf-8"><title>PENDING</title></head><body><script>(async()=>{'+
'const NS="http://www.w3.org/2000/svg",W='+W+',H='+H+',S='+S+',BG="'+BG+'",points='+JSON.stringify(points)+',cells='+JSON.stringify(cells)+',edges='+JSON.stringify(edgeData)+',vertices='+JSON.stringify(vertexData)+',dataUrl="'+dataUrl+'",zooms=[.5,1,2];'+
'function el(n,a={}){const x=document.createElementNS(NS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,v);return x}'+
'async function render(mode,zoom){const bleed=Math.min(4,Math.max(.5,.75/zoom)),sx=(W+2*bleed)/W,sy=(H+2*bleed)/H,sceneW=5.5*W,sceneH=4*444.583+H,svg=el("svg",{xmlns:NS,width:Math.ceil(sceneW*S*zoom),height:Math.ceil(sceneH*S*zoom),viewBox:"0 0 "+sceneW+" "+sceneH,preserveAspectRatio:"none"}),defs=el("defs");svg.append(defs);'+
'for(const a of cells){const cp=el("clipPath",{id:"clip"+a.c+"-"+a.r,clipPathUnits:"userSpaceOnUse"}),poly=el("polygon",{points:points.map(p=>p.join(",")).join(" ")});if(mode==="current-expanded")poly.setAttribute("transform","translate("+(-bleed)+" "+(-bleed)+") scale("+sx+" "+sy+")");cp.append(poly);defs.append(cp);const g=el("g",{transform:"translate("+a.x+" "+a.y+")"}),base=el("polygon",{points:points.map(p=>p.join(" ")).join(" "),fill:BG}),im=el("image",{href:dataUrl,x:-bleed,y:-bleed,width:W+2*bleed,height:H+2*bleed,preserveAspectRatio:"none","clip-path":"url(#clip"+a.c+"-"+a.r+")"});g.append(base,im);svg.append(g);}'+
'const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();const cv=document.createElement("canvas");cv.width=Math.ceil(sceneW*S*zoom);cv.height=Math.ceil(sceneH*S*zoom);const ctx=cv.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0,sceneW*S*zoom,sceneH*S*zoom);return {cv,bleed};}'+
'const sample=(cv,x,y,zoom)=>Array.from(cv.getContext("2d",{willReadFrequently:true}).getImageData(Math.max(0,Math.min(cv.width-1,Math.round(x*S*zoom))),Math.max(0,Math.min(cv.height-1,Math.round(y*S*zoom))),1,1).data);'+
'const diff=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[2]-b[2]),Math.abs(a[3]-b[3]));'+
'const all=[];for(const zoom of zooms){const current=await render("current-expanded",zoom),strict=await render("strict",zoom),edgeSamples=[],vertexSamples=[],interiorSamples=[];'+
'for(const e of edges){const a=e.cells[0],b=e.cells[1],mid=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],dx=b.cx-a.cx,dy=b.cy-a.cy,d=Math.hypot(dx,dy),n=[dx/d,dy/d];for(const t of [.3,.5,.7]){const base=[mid[0]+(t-.5)*(e.b[0]-e.a[0]),mid[1]+(t-.5)*(e.b[1]-e.a[1])];for(const side of [-1,1])for(const px of [1,2,3,4]){const p=[base[0]+n[0]*side*px/(S*zoom),base[1]+n[1]*side*px/(S*zoom)],a0=sample(current.cv,p[0],p[1],zoom),b0=sample(strict.cv,p[0],p[1],zoom);edgeSamples.push({px,error:diff(a0,b0)});}}}'+
'for(const v of vertices)for(const owner of v.cells)for(const px of [3,4]){const dx=owner.cx-v.p[0],dy=owner.cy-v.p[1],d=Math.hypot(dx,dy),p=[v.p[0]+dx/d*px/(S*zoom),v.p[1]+dy/d*px/(S*zoom)],a0=sample(current.cv,p[0],p[1],zoom),b0=sample(strict.cv,p[0],p[1],zoom);vertexSamples.push({px,error:diff(a0,b0)});}'+
'for(const owner of cells)for(const [ox,oy] of [[0,0],[-48,0],[48,0],[0,-48],[0,48],[-24,-24],[24,24]]){const p=[owner.x+W/2+ox,owner.y+H/2+oy],a0=sample(current.cv,p[0],p[1],zoom),b0=sample(strict.cv,p[0],p[1],zoom);interiorSamples.push(diff(a0,b0));}'+
'const summarize=arr=>({samples:arr.length,over2:arr.filter(x=>(typeof x==="number"?x:x.error)>2).length,over32:arr.filter(x=>(typeof x==="number"?x:x.error)>32).length,maxError:arr.reduce((m,x)=>Math.max(m,typeof x==="number"?x:x.error),0)});const byOffset={};for(const px of [1,2,3,4])byOffset[px]=summarize(edgeSamples.filter(x=>x.px===px));'+
'all.push({zoom,bleed:current.bleed,interior:summarize(interiorSamples),edge:summarize(edgeSamples),edgeByOffset:byOffset,vertex:summarize(vertexSamples)});}'+
'document.title="REAL_MASTER_DIFF_QA:"+btoa(JSON.stringify(all));'+
'})().catch(e=>document.title="REAL_MASTER_DIFF_ERROR:"+btoa(String(e.stack)));</script></body></html>';
const tmp=path.join(os.tmpdir(),"valdia-real-ground-master-diff.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw new Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=15000","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:90000,maxBuffer:16*1024*1024});
if(run.status!==0)throw new Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const m=run.stdout.match(/<title>REAL_MASTER_DIFF_QA:([^<]+)<\/title>/);
if(!m){const e=run.stdout.match(/<title>REAL_MASTER_DIFF_ERROR:([^<]+)<\/title>/);throw new Error("Real ground master comparison missing: "+(e?Buffer.from(e[1],"base64").toString("utf8"):run.stdout.slice(-3000)));}
const data=JSON.parse(Buffer.from(m[1],"base64").toString("utf8"));
const report=[
"# Actual ground master PNG clip-mode difference QA","",
"- Source: maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png (read only; 560×440; PNG source unchanged).",
"- Reproduces the editor's non-uniform image scaling to 513.4×592.777, preserveAspectRatio=none, column-major 5×5 cell order, base polygon, and image bleed.",
"- Compares the same rendered pixel coordinates between current expanded clip and strict clip; no separate reference raster is used.",
"- 25 cells, 56 shared edges, 32 triple vertices; 0.5× / 1× / 2× zoom; Chromium SVG rasterization at 1x to stay within canvas limits.",
"- Edge samples: three positions per shared edge, both sides, offsets 1–4 output pixels. Triple samples: each of 32 junctions, each adjacent cell, offsets 3–4 output pixels. Interior controls: seven points per cell.",
"",
"| Zoom | Interior pixels changed | Edge pixels changed | Edge pixels >32 | Triple pixels changed | Triple pixels >32 | Max edge difference |",
"|---:|---:|---:|---:|---:|---:|---:|",
...data.map(x=>"| "+x.zoom+"× | "+x.interior.over2+" / "+x.interior.samples+" | "+x.edge.over2+" / "+x.edge.samples+" | "+x.edge.over32+" | "+x.vertex.over2+" / "+x.vertex.samples+" | "+x.vertex.over32+" | "+x.edge.maxError+" |"),
"",
"- Per-offset edge difference counts are included in the raw JSON payload in the Chromium page title for diagnostics.",
"- This measures only how the two clip modes differ on the real opaque ground PNG. It does not claim that strict clip is visually correct or that the current mode is acceptable.",
"- Workbench only. No official editor, game runtime, master PNG, shared library, or user map was modified.",""
].join("\n");
fs.writeFileSync(path.join(__dirname,"ground-real-master-render-order-qa.txt"),report);
const previewBleed=Math.min(4,Math.max(.5,.75)),previewSx=(W+2*previewBleed)/W,previewSy=(H+2*previewBleed)/H,sceneW=5.5*W,sceneH=4*DY+H,panelGap=80,titleH=42,pointList=points.map(p=>p.join(",")).join(" "),previewParts=[];
previewParts.push('<svg xmlns="http://www.w3.org/2000/svg" width="'+(sceneW*2+panelGap)+'" height="'+(sceneH+titleH)+'" viewBox="0 0 '+(sceneW*2+panelGap)+' '+(sceneH+titleH)+'">');
previewParts.push('<defs><image id="masterTile" href="'+dataUrl+'" x="0" y="0" width="'+(W+2*previewBleed)+'" height="'+(H+2*previewBleed)+'" preserveAspectRatio="none"/>');
for(const mode of ["current-expanded","strict"])for(const cell of cells){const id="clip-"+mode+"-"+cell.c+"-"+cell.r,transform=mode==="current-expanded"?' transform="translate('+(-previewBleed)+' '+(-previewBleed)+') scale('+previewSx+' '+previewSy+')"':"";previewParts.push('<clipPath id="'+id+'" clipPathUnits="userSpaceOnUse"><polygon points="'+pointList+'"'+transform+'/></clipPath>');}
previewParts.push('</defs><rect width="100%" height="100%" fill="#0b1016"/>');
previewParts.push('<text x="12" y="27" fill="#f0d79b" font-size="22" font-family="sans-serif">現行方式：拡張clip</text><text x="'+(sceneW+panelGap+12)+'" y="27" fill="#f0d79b" font-size="22" font-family="sans-serif">比較方式：正規六角形clip＋下地</text>');
for(const mode of ["current-expanded","strict"]){const panelX=mode==="current-expanded"?0:sceneW+panelGap;for(const cell of cells){const id="clip-"+mode+"-"+cell.c+"-"+cell.r;previewParts.push('<g transform="translate('+(panelX+cell.x)+' '+(titleH+cell.y)+')"><polygon points="'+pointList+'" fill="'+BG+'"/><use href="#masterTile" x="'+(-previewBleed)+'" y="'+(-previewBleed)+'" clip-path="url(#'+id+')"/></g>');}}
previewParts.push('</svg>');
fs.writeFileSync(path.join(__dirname,"ground-real-master-clip-comparison.svg"),previewParts.join(""));
process.stdout.write(report);
