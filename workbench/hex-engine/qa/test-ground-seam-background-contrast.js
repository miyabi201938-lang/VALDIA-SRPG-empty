"use strict";
// WORKBENCH ONLY: determine whether partial SVG clip coverage exposes the map backdrop.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const W=513.4,H=592.777,S=4,B=.75;
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const materials=["#ff3020","#286cff","#39a84b","#e6b43c","#a44be0","#22b9b0"];
const backgrounds=["#101820","#f5f1e8","#477b3e","#c5a66a"];
const cells=[];
for(let r=0;r<3;r++)for(let c=0;c<3;c++)cells.push({c,r,x:c*W+(r%2?W/2:0),y:r*H*.75,color:materials[(r*3+c)%materials.length]});
const pointKey=p=>p.map(v=>Number(v.toFixed(3))).join(",");
const edges=new Map(),vertices=new Map();
for(const cell of cells){
 const poly=points.map(([x,y])=>[x+cell.x,y+cell.y]);cell.center=[cell.x+W/2,cell.y+H/2];
 for(let i=0;i<6;i++){
  const a=poly[i],b=poly[(i+1)%6],ak=pointKey(a),bk=pointKey(b),ek=[ak,bk].sort().join("|");
  if(!edges.has(ek))edges.set(ek,{a,b,cells:[]});edges.get(ek).cells.push(cell);
  if(!vertices.has(ak))vertices.set(ak,{p:a,cells:[]});vertices.get(ak).cells.push(cell);
 }
}
const sharedEdges=[...edges.values()].filter(e=>e.cells.length===2);
const tripleVertices=[...vertices.values()].filter(v=>new Set(v.cells.map(c=>c.c+","+c.r)).size===3);
if(sharedEdges.length!==16||tripleVertices.length!==8)throw new Error("Unexpected fixture topology");
const edgeData=sharedEdges.map(e=>({a:e.a,b:e.b,cells:e.cells.map(c=>({cx:c.center[0],cy:c.center[1]}))}));
const vertexData=tripleVertices.map(v=>({p:v.p}));
const html='<!doctype html><html><head><meta charset="utf-8"><title>PENDING</title></head><body><script>(async()=>{'+
'const NS="http://www.w3.org/2000/svg",W='+W+',H='+H+',S='+S+',B='+B+',points='+JSON.stringify(points)+',cells='+JSON.stringify(cells)+',edges='+JSON.stringify(edgeData)+',vertices='+JSON.stringify(vertexData)+',backgrounds='+JSON.stringify(backgrounds)+',zooms=[.5,1,2];'+
'function el(n,a={}){const x=document.createElementNS(NS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,v);return x}'+
'async function render(zoom,mode){const svg=el("svg",{xmlns:NS,width:Math.ceil(3.5*W*S*zoom),height:Math.ceil(2.5*H*S*zoom),viewBox:"0 0 "+(3.5*W)+" "+(2.5*H)}),defs=el("defs");svg.append(defs);'+
'for(const a of cells){const cp=el("clipPath",{id:"clip"+a.c+"-"+a.r,clipPathUnits:"userSpaceOnUse"}),poly=el("polygon",{points:points.map(p=>p.join(",")).join(" "),"shape-rendering":mode==="crisp"?"crispEdges":"auto"});cp.append(poly);defs.append(cp);const g=el("g",{transform:"translate("+a.x+" "+a.y+")"}),rect=el("rect",{x:-B,y:-B,width:W+2*B,height:H+2*B,fill:a.color,"clip-path":"url(#clip"+a.c+"-"+a.r+")"});g.append(rect);svg.append(g);}'+
'const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();const canvases=backgrounds.map(bg=>{const c=document.createElement("canvas");c.width=svg.width.baseVal.value;c.height=svg.height.baseVal.value;const x=c.getContext("2d",{willReadFrequently:true});x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0);return {bg,c,x};});'+
'const sample=(cv,x,y)=>Array.from(cv.x.getImageData(Math.max(0,Math.min(cv.c.width-1,Math.round(x*S*zoom))),Math.max(0,Math.min(cv.c.height-1,Math.round(y*S*zoom))),1,1).data.slice(0,3));'+
'const positions=[];for(const e of edges){const a=e.cells[0],b=e.cells[1],mid=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],dx=b.cx-a.cx,dy=b.cy-a.cy,d=Math.hypot(dx,dy),n=[dx/d,dy/d];for(const t of [.2,.5,.8]){const base=[mid[0]+(t-.5)*(e.b[0]-e.a[0]),mid[1]+(t-.5)*(e.b[1]-e.a[1])];for(const px of [-2,-1,0,1,2])positions.push({kind:"edge",x:base[0]+n[0]*px/(S*zoom),y:base[1]+n[1]*px/(S*zoom)});}}'+
'for(const v of vertices)for(let oy=-2;oy<=2;oy++)for(let ox=-2;ox<=2;ox++)positions.push({kind:"triple",x:v.p[0]+ox/(S*zoom),y:v.p[1]+oy/(S*zoom)});'+
'const stats={};for(const kind of ["edge","triple"]){const rows=positions.filter(p=>p.kind===kind),spreads=rows.map(p=>{const colors=canvases.map(cv=>sample(cv,p.x,p.y));let spread=0;for(let k=0;k<3;k++){const vals=colors.map(c=>c[k]);spread=Math.max(spread,Math.max(...vals)-Math.min(...vals));}return {spread,colors};});stats[kind]={samples:rows.length,maxBackdropSpread:Math.max(...spreads.map(x=>x.spread)),over3:spreads.filter(x=>x.spread>3).length,over16:spreads.filter(x=>x.spread>16).length,over64:spreads.filter(x=>x.spread>64).length,over200:spreads.filter(x=>x.spread>200).length,examples:spreads.filter(x=>x.spread>16).slice(0,4)};}return {zoom,mode,backdrops:backgrounds,edge:stats.edge,triple:stats.triple};}'+
'const all=[];for(const z of zooms)for(const mode of ["aa","crisp"])all.push(await render(z,mode));document.title="BACKDROP_QA:"+btoa(JSON.stringify(all));'+
'})().catch(e=>document.title="BACKDROP_ERROR:"+btoa(String(e.stack)));</script></body></html>';
const tmp=path.join(os.tmpdir(),"valdia-ground-seam-backdrop.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=10000","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:60000,maxBuffer:16*1024*1024});
if(run.status!==0)throw Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const m=run.stdout.match(/<title>BACKDROP_QA:([^<]+)<\/title>/);
if(!m){const e=run.stdout.match(/<title>BACKDROP_ERROR:([^<]+)<\/title>/);throw Error("Backdrop QA result missing: "+(e?Buffer.from(e[1],"base64").toString("utf8"):run.stdout.slice(-3000)));}
const data=JSON.parse(Buffer.from(m[1],"base64").toString("utf8"));
const report=[
"# Ground seam background contrast QA","",
"- Identical synthetic 3×3 hex scene rendered over four opaque backdrops: dark, light, grass-green, and sand.",
"- Compare normal SVG antialiasing against shape-rendering=crispEdges on each clip polygon.",
"- Chromium SVG rasterization at 4 samples per output pixel; zoom 0.5× / 1× / 2×.",
"- At shared edges, samples span ±2 output pixels at three positions per edge. At triple vertices, a 5×5 output-pixel patch is sampled.",
"- Backdrop spread is the maximum per-channel RGB difference between the four renders at the same pixel. Zero means the underlying backdrop is fully hidden; larger values indicate partial clip coverage exposes the backdrop.",
"",
"| Zoom | Raster mode | Edge max spread | Edge samples >16 | Triple max spread | Triple samples >16 |",
"|---:|---|---:|---:|---:|---:|",
...data.map(x=>"| "+x.zoom+"× | "+x.mode+" | "+x.edge.maxBackdropSpread+" | "+x.edge.over16+" | "+x.triple.maxBackdropSpread+" | "+x.triple.over16+" |"),
"",
"- This is a visibility diagnostic, not a claim that any one backdrop is the production map background. It compares the same pixels over multiple backdrops to isolate alpha leakage.",
"- If spread is limited to a narrow edge band, evaluate whether a board underlay or deterministic edge ownership can hide it without allowing neighboring materials to overpaint.",
"- Synthetic flat fills only. No official editor, game runtime, actual master PNG, shared library, or user map was modified.",""
].join("\n");
fs.writeFileSync(path.join(__dirname,"ground-seam-background-contrast-qa.txt"),report);process.stdout.write(report);
