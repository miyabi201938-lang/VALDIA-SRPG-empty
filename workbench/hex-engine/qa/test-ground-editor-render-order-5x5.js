"use strict";
// WORKBENCH ONLY: reproduce the editor's ground cell paint order and compare safe clip variants.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const W=513.4,H=592.777,S=2;
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const colors=["#ff3020","#286cff","#39a84b","#e6b43c","#a44be0","#22b9b0"];
const backgrounds=["#101820","#f5f1e8","#477b3e","#c5a66a"];
const cells=[];
for(let c=0;c<5;c++)for(let r=0;r<5;r++)cells.push({c,r,x:c*W+(r%2?W/2:0),y:r*444.583,color:colors[(r*3+c)%colors.length]});
const key=p=>p.map(v=>Number(v.toFixed(3))).join(",");
const edges=new Map(),vertices=new Map();
for(const cell of cells){
 const poly=points.map(([x,y])=>[x+cell.x,y+cell.y]);cell.center=[cell.x+W/2,cell.y+H/2];
 for(let i=0;i<6;i++){const a=poly[i],b=poly[(i+1)%6],ak=key(a),bk=key(b),ek=[ak,bk].sort().join("|");if(!edges.has(ek))edges.set(ek,{a,b,cells:[]});edges.get(ek).cells.push(cell);if(!vertices.has(ak))vertices.set(ak,{p:a,cells:[]});vertices.get(ak).cells.push(cell);}
}
const sharedEdges=[...edges.values()].filter(e=>e.cells.length===2);
const tripleVertices=[...vertices.values()].filter(v=>new Set(v.cells.map(c=>c.c+","+c.r)).size===3);
if(sharedEdges.length!==56)throw new Error("Unexpected 5x5 odd-r fixture topology: "+sharedEdges.length+" shared edges");
const edgeData=sharedEdges.map(e=>({a:e.a,b:e.b,cells:e.cells.map(c=>({cx:c.center[0],cy:c.center[1],color:c.color,c:c.c,r:c.r}))}));
const vertexData=tripleVertices.map(v=>({p:v.p,cells:v.cells.map(c=>({cx:c.center[0],cy:c.center[1],color:c.color,c:c.c,r:c.r}))}));
const html='<!doctype html><html><head><meta charset="utf-8"><title>PENDING</title></head><body><script>(async()=>{'+
'const NS="http://www.w3.org/2000/svg",W='+W+',H='+H+',S='+S+',points='+JSON.stringify(points)+',cells='+JSON.stringify(cells)+',edges='+JSON.stringify(edgeData)+',vertices='+JSON.stringify(vertexData)+',backgrounds='+JSON.stringify(backgrounds)+',zooms=[.5,1,2],modes=["current-expanded-base","half-expanded-base","quarter-expanded-base","strict-base","strict-no-base"];'+
'function el(n,a={}){const x=document.createElementNS(NS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,v);return x}'+
'const rgb=h=>h.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));'+
'async function render(zoom,mode){const bleed=Math.min(4,Math.max(.5,.75/zoom)),clipFactor=mode==="current-expanded-base"?1:mode==="half-expanded-base"?.5:mode==="quarter-expanded-base"?.25:0,clipBleed=bleed*clipFactor,sx=(W+2*clipBleed)/W,sy=(H+2*clipBleed)/H,svg=el("svg",{xmlns:NS,width:Math.ceil(5.5*W*S*zoom),height:Math.ceil((4*444.583+H)*S*zoom),viewBox:"0 0 "+(5.5*W)+" "+(4*444.583+H)}),defs=el("defs");svg.append(defs);'+
'for(const a of cells){const cp=el("clipPath",{id:"clip"+a.c+"-"+a.r,clipPathUnits:"userSpaceOnUse"}),poly=el("polygon",{points:points.map(p=>p.join(",")).join(" ")});if(clipFactor>0)poly.setAttribute("transform","translate("+(-clipBleed)+" "+(-clipBleed)+") scale("+sx+" "+sy+")");cp.append(poly);defs.append(cp);const g=el("g",{transform:"translate("+a.x+" "+a.y+")"});if(mode!=="strict-no-base"){const base=el("polygon",{points:points.map(p=>p.join(",")).join(" "),fill:a.color});if(mode==="strict-base-stroke-1px-screen"){base.setAttribute("stroke",a.color);base.setAttribute("stroke-width",String(1/zoom));base.setAttribute("stroke-linejoin","round");}g.append(base);}const image=el("rect",{x:-bleed,y:-bleed,width:W+2*bleed,height:H+2*bleed,fill:a.color,"clip-path":"url(#clip"+a.c+"-"+a.r+")"});g.append(image);svg.append(g);}'+
'const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();const canvases=backgrounds.map(bg=>{const c=document.createElement("canvas");c.width=svg.width.baseVal.value;c.height=svg.height.baseVal.value;const x=c.getContext("2d",{willReadFrequently:true});x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0);return {bg,c,x};});'+
'const sample=(cv,x,y)=>Array.from(cv.x.getImageData(Math.max(0,Math.min(cv.c.width-1,Math.round(x*S*zoom))),Math.max(0,Math.min(cv.c.height-1,Math.round(y*S*zoom))),1,1).data.slice(0,3));'+
'const edgePositions=[];for(const e of edges){const a=e.cells[0],b=e.cells[1],mid=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],dx=b.cx-a.cx,dy=b.cy-a.cy,d=Math.hypot(dx,dy),n=[dx/d,dy/d];for(const t of [.3,.5,.7]){const base=[mid[0]+(t-.5)*(e.b[0]-e.a[0]),mid[1]+(t-.5)*(e.b[1]-e.a[1])];for(const side of [-1,1])for(const px of [1,2,3,4])edgePositions.push({px,x:base[0]+n[0]*side*px/(S*zoom),y:base[1]+n[1]*side*px/(S*zoom),owner:side<0?a:b});}}'+
'const vertexPositions=[];for(const v of vertices)for(const a of v.cells){const dx=a.cx-v.p[0],dy=a.cy-v.p[1],d=Math.hypot(dx,dy),n=[dx/d,dy/d];for(const px of [3,4])vertexPositions.push({x:v.p[0]+n[0]*px/(S*zoom),y:v.p[1]+n[1]*px/(S*zoom),owner:a});}'+
'const spread=(p)=>{const colors=canvases.map(cv=>sample(cv,p.x,p.y));let d=0;for(let k=0;k<3;k++){const v=colors.map(c=>c[k]);d=Math.max(d,Math.max(...v)-Math.min(...v));}return d};'+
'const stats={};for(const modeName of ["edge","vertex"]){const positions=modeName==="edge"?edgePositions:vertexPositions,ownerErrors=[];let maxSpread=0,over16=0;for(const p of positions){const actual=sample(canvases[0],p.x,p.y),expected=rgb(p.owner.color);if(!actual.every((v,i)=>v===expected[i]))ownerErrors.push({cell:p.owner.c+","+p.owner.r,px:p.px||0,actual,expected});const d=spread(p);maxSpread=Math.max(maxSpread,d);if(d>16)over16++;}stats[modeName]={samples:positions.length,ownerMismatches:ownerErrors.length,nearMismatches:ownerErrors.filter(e=>e.px<=2).length,innerMismatches:ownerErrors.filter(e=>e.px>=3).length,maxBackdropSpread:maxSpread,samplesOver16:over16,examples:ownerErrors.slice(0,4)};}return {zoom,mode,bleed,clipBleed,cells:cells.length,sharedEdges:edges.length,tripleVertices:vertices.length,edge:stats.edge,vertex:stats.vertex};}'+
'const all=[];for(const z of zooms)for(const mode of modes)all.push(await render(z,mode));document.title="EDITOR_ORDER_QA:"+btoa(JSON.stringify(all));'+
'})().catch(e=>document.title="EDITOR_ORDER_ERROR:"+btoa(String(e.stack)));</script></body></html>';
const tmp=path.join(os.tmpdir(),"valdia-editor-render-order.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=10000","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:60000,maxBuffer:16*1024*1024});
if(run.status!==0)throw Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const m=run.stdout.match(/<title>EDITOR_ORDER_QA:([^<]+)<\/title>/);
if(!m){const e=run.stdout.match(/<title>EDITOR_ORDER_ERROR:([^<]+)<\/title>/);throw Error("Editor-order QA result missing: "+(e?Buffer.from(e[1],"base64").toString("utf8"):run.stdout.slice(-3000)));}
const data=JSON.parse(Buffer.from(m[1],"base64").toString("utf8"));
const report=[
"# 5x5 Ground editor render-order comparison QA","",
"- Reproduces the current editor's column-major cell order, per-cell base polygon, image bleed, and clip transform.",
"- Compares 100% current clip expansion, 50% and 25% reduced expansion, strict clip + base, and strict clip without base. Image bleed remains unchanged in all modes.",
"- Six synthetic opaque material colors; four contrasting opaque backdrops; 0.5× / 1× / 2× zoom; Chromium SVG rasterization at 2x.",
"- Edge ownership is sampled 1–4 output pixels inside each side of all 56 shared edges; triple-vertex ownership is sampled 3–4 output pixels inside each of the detected triple-cell junctions.",
"- Backdrop spread compares the same pixel across dark, light, grass, and sand backdrops; it reveals remaining transparency after compositing.",
"",
"| Zoom | Render mode | Cells | Shared edges | Triple vertices | Edge mismatches (1–2px) | Edge mismatches (3–4px) | Triple mismatches | Edge max spread | Triple max spread |",
"|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|",
...data.map(x=>"| "+x.zoom+"× | "+x.mode+" | "+x.cells+" | "+x.sharedEdges+" | "+x.tripleVertices+" | "+x.edge.nearMismatches+" | "+x.edge.innerMismatches+" | "+x.vertex.ownerMismatches+" | "+x.edge.maxBackdropSpread+" | "+x.vertex.maxBackdropSpread+" |"),
"",
"- This is an isolated workbench simulation of the inspected editor drawing order, not a production screenshot or a change to the official renderer.",
"- If strict clip + base removes transparency and preserves material ownership, it is a candidate for a separate review; do not apply it to the official editor without explicit approval.",
"- No official editor, game runtime, master PNG, shared library, or user map was modified.",""
].join("\n");
fs.writeFileSync(path.join(__dirname,"ground-editor-render-order-5x5-qa.txt"),report);process.stdout.write(report);
