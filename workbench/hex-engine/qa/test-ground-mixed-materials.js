"use strict";
// WORKBENCH ONLY: synthetic adjacent ground materials; not connected to editor/runtime.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const W=513.4,H=592.777,S=2,B=.75;
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const materials=[
 {id:"grass",base:"#477b3e",speck:"#83a95a"},
 {id:"sand",base:"#c5a66a",speck:"#e3cc91"},
 {id:"soil",base:"#80583d",speck:"#b17c51"},
 {id:"grass-dark",base:"#315b35",speck:"#63834a"},
 {id:"sand-wet",base:"#9f9168",speck:"#d0bd8c"},
 {id:"soil-light",base:"#a06c45",speck:"#c18d5b"}
];
const cells=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++)cells.push({c,r,x:c*W+(r%2?W/2:0),y:r*H*.75,material:materials[(r*3+c)%materials.length]});
const html='<!doctype html><html><head><meta charset="utf-8"><title>PENDING</title></head><body><pre id="out">PENDING</pre><script>(async()=>{'+
'const NS="http://www.w3.org/2000/svg",W='+W+',H='+H+',S='+S+',B='+B+',points='+JSON.stringify(points)+',cells='+JSON.stringify(cells)+',zooms=[.5,1,2];'+
'function el(n,a={}){const x=document.createElementNS(NS,n);for(const [k,v] of Object.entries(a))x.setAttribute(k,v);return x}'+
'async function render(zoom){const bleed=Math.min(4,Math.max(.5,.75/zoom)),svg=el("svg",{xmlns:NS,width:Math.ceil((3.5*W)*S*zoom),height:Math.ceil((2.25*H)*S*zoom),viewBox:"0 0 "+(3.5*W)+" "+(2.5*H)}),defs=el("defs");svg.append(defs);'+
'for(const a of cells){const pat=el("pattern",{id:"p"+a.c+"-"+a.r,patternUnits:"userSpaceOnUse",width:24,height:24});pat.append(el("rect",{width:24,height:24,fill:a.material.base}));pat.append(el("circle",{cx:5+(a.c*3)%8,cy:7+(a.r*4)%8,r:2.1,fill:a.material.speck,opacity:.8}));pat.append(el("circle",{cx:17,cy:18,r:1.4,fill:a.material.speck,opacity:.55}));defs.append(pat);const cp=el("clipPath",{id:"clip"+a.c+"-"+a.r,clipPathUnits:"userSpaceOnUse"}),poly=el("polygon",{points:points.map(p=>p.join(",")).join(" ")});cp.append(poly);defs.append(cp);const g=el("g",{transform:"translate("+a.x+" "+a.y+")"}),im=el("rect",{x:-bleed,y:-bleed,width:W+2*bleed,height:H+2*bleed,fill:"url(#p"+a.c+"-"+a.r+")","clip-path":"url(#clip"+a.c+"-"+a.r+")"});g.append(im);svg.append(g);}'+
''+
'const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();const cv=document.createElement("canvas");cv.width=svg.width.baseVal.value;cv.height=svg.height.baseVal.value;const ctx=cv.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#ff00ff";ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(img,0,0);'+
'const sample=(x,y)=>Array.from(ctx.getImageData(Math.round(x*S),Math.round(y*S),1,1).data),results=[];for(const a of cells){const cx=W/2,cy=H/2,offsets=[[0,0],[-48,0],[48,0],[0,-48],[0,48],[-24,-24],[24,24]],samples=[];for(const [ox,oy] of offsets){const rgba=sample((a.x+cx+ox)*zoom,(a.y+cy+oy)*zoom);const expected=a.material.base.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));const rgbError=Math.max(...rgba.slice(0,3).map((v,i)=>Math.abs(v-expected[i])));if(rgba[3]!==255||rgbError>2)throw Error("material ownership mismatch "+a.material.id+" cell "+a.c+","+a.r+" zoom "+zoom+" offset "+ox+","+oy+" expected "+expected+" actual "+rgba);samples.push({offset:[ox,oy],rgba});}results.push({cell:a.c+","+a.r,material:a.material.id,expected:a.material.base,samples});}'+
'return {zoom,bleed,cells:results,internalSamplesPerCell:7,failures:0,svgImageLoaded:true};}'+
'const all=[];for(const z of zooms)all.push(await render(z));document.title="GROUND_MIX_QA:"+btoa(JSON.stringify(all));'+
'})().catch(e=>document.title="GROUND_MIX_ERROR:"+btoa(String(e.stack)));</script>';
const tmp=path.join(os.tmpdir(),"valdia-ground-mixed-materials.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=10000","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:60000});
if(run.status!==0)throw Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const m=run.stdout.match(/<title>GROUND_MIX_QA:([^<]+)<\/title>/);if(!m){const e=run.stdout.match(/<title>GROUND_MIX_ERROR:([^<]+)<\/title>/);throw Error("Mixed ground QA missing: "+(e?Buffer.from(e[1],"base64").toString("utf8"):run.stdout.slice(-3000)));}
const data=JSON.parse(Buffer.from(m[1],"base64").toString("utf8"));
const report=["# Mixed synthetic ground material adjacency QA","","- Isolated SVG DOM renderer; strict pointy-top hex clip with image-only bleed expansion.","- Six distinct synthetic ground patterns: grass, sand, soil, dark grass, wet sand, light soil.","- 3×3 staggered neighboring-cell fixture; 0.5× / 1× / 2× zoom; 2x raster sample scale.","- Seven interior sample points per cell were checked against that cell’s expected base RGB and full opacity after Chromium SVG rasterization.","","| Zoom | Image bleed | Cells | Center failures |","|---:|---:|---:|---:|",...data.map(x=>"| "+x.zoom+"× | "+x.bleed.toFixed(3)+" logical units | "+x.cells.length+" | 0 |"),"","## Material interior samples","",...data.map(x=>"### "+x.zoom+"×\n"+x.cells.map(c=>c.cell+" "+c.material+": RGBA("+c.samples[0].rgba.join(",")+")").join("; ")),"","- This verifies seven interior points per cell against the expected base color at all three zooms. Speckle-free sample coordinates are used; seam appearance and edge antialiasing are not yet certified.","- Synthetic patterns only; no actual grass/sand/soil master PNGs or physical devices were tested.","- Workbench only. Official editor, game runtime, master PNGs, shared library, and user maps were not modified.",""].join("\n");
fs.writeFileSync(path.join(__dirname,"ground-mixed-materials-qa.txt"),report);process.stdout.write(report);
