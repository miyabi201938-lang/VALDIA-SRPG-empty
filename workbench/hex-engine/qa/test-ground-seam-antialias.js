"use strict";
// WORKBENCH ONLY: measure SVG clip antialias coverage at shared hex edges and triple vertices.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const W=513.4,H=592.777,S=4,B=.75;
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const materials=["#ff3020","#286cff","#39a84b","#e6b43c","#a44be0","#22b9b0"];
const cells=[];
for(let r=0;r<3;r++)for(let c=0;c<3;c++)cells.push({c,r,x:c*W+(r%2?W/2:0),y:r*H*.75,color:materials[(r*3+c)%materials.length]});
const pointKey=p=>p.map(v=>Number(v.toFixed(3))).join(",");
const edges=new Map(),vertices=new Map();
for(const cell of cells){
 const poly=points.map(([x,y])=>[x+cell.x,y+cell.y]);
 cell.center=[cell.x+W/2,cell.y+H/2];
 for(let i=0;i<6;i++){
  const a=poly[i],b=poly[(i+1)%6],ak=pointKey(a),bk=pointKey(b),ek=[ak,bk].sort().join("|");
  if(!edges.has(ek))edges.set(ek,{a,b,cells:[]});edges.get(ek).cells.push(cell);
  if(!vertices.has(ak))vertices.set(ak,{p:a,cells:[]});vertices.get(ak).cells.push(cell);
 }
}
const sharedEdges=[...edges.values()].filter(e=>e.cells.length===2);
const tripleVertices=[...vertices.values()].filter(v=>new Set(v.cells.map(c=>c.c+","+c.r)).size===3);
if(sharedEdges.length!==16||tripleVertices.length!==8)throw new Error("Unexpected 3x3 topology: edges="+sharedEdges.length+" tripleVertices="+tripleVertices.length);
const html='<!doctype html><html><head><meta charset="utf-8"><title>PENDING</title></head><body><script>(async()=>{'+
'const NS="http://www.w3.org/2000/svg",W='+W+',H='+H+',S='+S+',B='+B+',points='+JSON.stringify(points)+',cells='+JSON.stringify(cells)+',edges='+JSON.stringify(sharedEdges.map(e=>({a:e.a,b:e.b,cells:e.cells.map(c=>({cx:c.center[0],cy:c.center[1],c:c.c,r:c.r}))})))+',vertices='+JSON.stringify(tripleVertices.map(v=>({p:v.p,cells:v.cells.map(c=>({c:c.c,r:c.r}))})))+',zooms=[.5,1,2];'+
'function el(n,a={}){const x=document.createElementNS(NS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,v);return x}'+
'async function render(zoom){const svg=el("svg",{xmlns:NS,width:Math.ceil(3.5*W*S*zoom),height:Math.ceil(2.5*H*S*zoom),viewBox:"0 0 "+(3.5*W)+" "+(2.5*H)}),defs=el("defs");svg.append(defs);'+
'for(const a of cells){const cp=el("clipPath",{id:"clip"+a.c+"-"+a.r,clipPathUnits:"userSpaceOnUse"}),poly=el("polygon",{points:points.map(p=>p.join(",")).join(" ")});cp.append(poly);defs.append(cp);const g=el("g",{transform:"translate("+a.x+" "+a.y+")"}),rect=el("rect",{x:-B,y:-B,width:W+2*B,height:H+2*B,fill:a.color,"clip-path":"url(#clip"+a.c+"-"+a.r+")"});g.append(rect);svg.append(g);}'+
'const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();const cv=document.createElement("canvas");cv.width=svg.width.baseVal.value;cv.height=svg.height.baseVal.value;const ctx=cv.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0);'+
'const sample=(x,y)=>Array.from(ctx.getImageData(Math.max(0,Math.min(cv.width-1,Math.round(x*S*zoom))),Math.max(0,Math.min(cv.height-1,Math.round(y*S*zoom))),1,1).data);'+
'let edgeMin=255,edgeLow=0,edgeSevere=0,maxBand=0,edgeLines=0;const edgeRows=[];'+
'for(const e of edges){const a=e.cells[0],b=e.cells[1],mid=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],dx=b.cx-a.cx,dy=b.cy-a.cy,d=Math.hypot(dx,dy),n=[dx/d,dy/d];for(const t of [.25,.5,.75]){const base=[mid[0]+(t-.5)*(e.b[0]-e.a[0]),mid[1]+(t-.5)*(e.b[1]-e.a[1])];let lineLow=0,lineMin=255;for(let px=-4;px<=4;px++){const p=[base[0]+n[0]*px/(S*zoom),base[1]+n[1]*px/(S*zoom)],rgba=sample(p[0],p[1]);lineMin=Math.min(lineMin,rgba[3]);edgeMin=Math.min(edgeMin,rgba[3]);if(rgba[3]<250){lineLow++;edgeLow++;}if(rgba[3]<64)edgeSevere++;}maxBand=Math.max(maxBand,lineLow);edgeLines++;edgeRows.push({pair:a.c+","+a.r+"-"+b.c+","+b.r,t,minAlpha:lineMin,lowCoveragePixels:lineLow});}}'+
'let vertexMin=255,vertexLow=0,vertexSevere=0;const vertexRows=[];for(const v of vertices){let min=255,low=0;for(let oy=-4;oy<=4;oy++)for(let ox=-4;ox<=4;ox++){const rgba=sample(v.p[0]+ox/(S*zoom),v.p[1]+oy/(S*zoom));min=Math.min(min,rgba[3]);vertexMin=Math.min(vertexMin,rgba[3]);if(rgba[3]<250){low++;vertexLow++;}if(rgba[3]<64)vertexSevere++;}vertexRows.push({point:v.p,minAlpha:min,lowCoveragePixels:low});}'+
'return {zoom,edgeSamples:edgeLines*9,edgeMinAlpha:edgeMin,edgePixelsBelow250:edgeLow,edgeSeverePixelsBelow64:edgeSevere,maxLowPixelsInOneEdgeLine:maxBand,tripleVertices:vertices.length,vertexMinAlpha:vertexMin,vertexPixelsBelow250:vertexLow,vertexSeverePixelsBelow64:vertexSevere,edgeRows,vertexRows};}'+
'const all=[];for(const z of zooms)all.push(await render(z));document.title="SEAM_AA_QA:"+btoa(JSON.stringify(all));'+
'})().catch(e=>document.title="SEAM_AA_ERROR:"+btoa(String(e.stack)));</script></body></html>';
const tmp=path.join(os.tmpdir(),"valdia-ground-seam-aa.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=10000","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:60000,maxBuffer:16*1024*1024});
if(run.status!==0)throw Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const m=run.stdout.match(/<title>SEAM_AA_QA:([^<]+)<\/title>/);
if(!m){const e=run.stdout.match(/<title>SEAM_AA_ERROR:([^<]+)<\/title>/);throw Error("Seam AA result missing: "+(e?Buffer.from(e[1],"base64").toString("utf8"):run.stdout.slice(-3000)));}
const data=JSON.parse(Buffer.from(m[1],"base64").toString("utf8"));
if(data.some(x=>x.edgeSeverePixelsBelow64||x.vertexSeverePixelsBelow64))throw Error("Severe transparent seam pixels detected: "+JSON.stringify(data.map(x=>({zoom:x.zoom,edgeSevere:x.edgeSeverePixelsBelow64,vertexSevere:x.vertexSeverePixelsBelow64}))));
const report=[
"# Ground seam antialias / raster coverage QA","",
"- Isolated 3×3 odd-r hex fixture; six contrasting synthetic opaque fills; strict per-hex clip and image-only bleed.",
"- Chromium SVG rasterization at 4 samples per output pixel; zoom 0.5× / 1× / 2×.",
"- Samples cover all 16 shared edges at three positions each, across a 9-pixel-wide strip; all 8 triple-cell vertices use a 9×9 pixel patch.",
"- Alpha below 250 is recorded as antialias/partial coverage; alpha below 64 is treated as a severe transparent gap and fails the run.",
"",
"| Zoom | Edge minimum alpha | Edge pixels below 250 | Widest low-coverage edge line | Triple-vertex minimum alpha | Triple pixels below 250 | Severe gaps |",
"|---:|---:|---:|---:|---:|---:|---:|",
...data.map(x=>"| "+x.zoom+"× | "+x.edgeMinAlpha+" | "+x.edgePixelsBelow250+" | "+x.maxLowPixelsInOneEdgeLine+" px | "+x.vertexMinAlpha+" | "+x.vertexPixelsBelow250+" | "+(x.edgeSeverePixelsBelow64+x.vertexSeverePixelsBelow64)+" |"),
"",
"- A low-alpha pixel is reported rather than automatically treated as a defect because SVG clip antialiasing can produce partial edge coverage. The output distinguishes a narrow AA band from a severe transparent gap.",
"- Synthetic diagnostic only; no actual master PNG, production renderer, official editor, game runtime, shared library, or user map was changed.",""
].join("\n");
fs.writeFileSync(path.join(__dirname,"ground-seam-antialias-qa.txt"),report);process.stdout.write(report);
