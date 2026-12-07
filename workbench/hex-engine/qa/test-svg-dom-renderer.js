"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const png=fs.readFileSync(path.join(__dirname,"raster-2x-ground-sample.png"));
const data="data:image/png;base64,"+png.toString("base64");
const W=513.4,H=592.777,DX=513.4,DY=444.583,ODD=256.7,S=2,B=.75;
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const cells=[];for(let r=0;r<5;r++)for(let c=0;c<5;c++)cells.push({c,r,x:c*DX+(r%2?ODD:0),y:r*DY});
const boardW=Math.ceil((4*DX+W+ODD)*S),boardH=Math.ceil((4*DY+H)*S);
const js="(async()=>{"+
"const NS='http://www.w3.org/2000/svg',src="+JSON.stringify(data)+",W="+W+",H="+H+",S="+S+",B="+B+",points="+JSON.stringify(points)+",cells="+JSON.stringify(cells)+",boardW="+boardW+",boardH="+boardH+";"+
"const svg=document.createElementNS(NS,'svg');svg.setAttribute('xmlns',NS);svg.setAttribute('width',boardW);svg.setAttribute('height',boardH);svg.setAttribute('viewBox','0 0 '+boardW/S+' '+boardH/S);"+
"const defs=document.createElementNS(NS,'defs');svg.append(defs);"+
"for(const a of cells){const id='clip-'+a.c+'-'+a.r,cp=document.createElementNS(NS,'clipPath');cp.id=id;const poly=document.createElementNS(NS,'polygon');poly.setAttribute('points',points.map(p=>p.join(',')).join(' '));poly.setAttribute('transform','translate('+(-B)+' '+(-B)+') scale('+((W+B*2)/W)+' '+((H+B*2)/H)+')');cp.append(poly);defs.append(cp);const g=document.createElementNS(NS,'g');g.setAttribute('transform','translate('+a.x+' '+a.y+')');const im=document.createElementNS(NS,'image');im.setAttribute('href',src);im.setAttribute('x',-B);im.setAttribute('y',-B);im.setAttribute('width',W+B*2);im.setAttribute('height',H+B*2);im.setAttribute('preserveAspectRatio','none');im.setAttribute('clip-path','url(#'+id+')');g.append(im);svg.append(g);}"+
"document.body.append(svg);const serialized=new XMLSerializer().serializeToString(svg),url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(serialized),img=new Image();img.src=url;await img.decode();"+
"const canvas=document.createElement('canvas');canvas.width=boardW;canvas.height=boardH;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#ff00ff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);"+
"const pixel=(x,y)=>Array.from(ctx.getImageData(Math.round(x*S),Math.round(y*S),1,1).data),badCenters=[],badEdges=[];for(const a of cells){const p=pixel(a.x+W/2,a.y+H/2);if(p[3]!==255||p[0]>220&&p[2]>220||p[0]<65||p[1]<85||p[2]<50)badCenters.push(a.c+','+a.r+'='+p.join(','));}"+
"let edges=0;for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){const a=cells[i],b=cells[j],ax=a.x+W/2,ay=a.y+H/2,bx=b.x+W/2,by=b.y+H/2;if(Math.abs(Math.hypot(ax-bx,ay-by)-H*.8660254038)>.8)continue;edges++;const p=pixel((ax+bx)/2,(ay+by)/2);if(p[3]!==255||p[0]>220&&p[2]>220||p[0]<65||p[1]<85||p[2]<50)badEdges.push([a.c+','+a.r,b.c+','+b.r,p.join(',')]);}"+
"const result={renderer:'actual SVG DOM image+clipPath serialized and rasterized in Chromium',clipPathUnits:'userSpaceOnUse default (SVG default)',imagePreserveAspectRatio:'none',bleed:B,cells:cells.length,centerFailures:badCenters,sharedEdgeSamples:edges,edgeFailures:badEdges,svgImageLoaded:true};document.getElementById('out').textContent='SVG_QA_RESULT:'+btoa(JSON.stringify(result));"+
"})().catch(e=>document.getElementById('out').textContent='SVG_QA_ERROR:'+btoa(String(e.stack)));";
const page='<!doctype html><meta charset="utf-8"><pre id="out">PENDING</pre><script>'+js+'<\/script>';
const tmp=path.join(os.tmpdir(),"valdia-svg-dom-qa.html");fs.writeFileSync(tmp,page);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw new Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=10000","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:60000});
if(run.status!==0)throw new Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const marker='id="out">SVG_QA_RESULT:';const markerIndex=run.stdout.lastIndexOf(marker);if(markerIndex<0)throw new Error("SVG DOM result missing: "+run.stdout.slice(-3000));
const encoded=run.stdout.slice(markerIndex+marker.length).split("</pre>")[0];
const result=JSON.parse(Buffer.from(encoded,"base64").toString("utf8"));
if(result.centerFailures.length||result.edgeFailures.length||!result.sharedEdgeSamples)throw new Error("SVG DOM pixel QA failed: "+JSON.stringify(result));
const report=["# Direct SVG DOM renderer QA","",
"- Renderer: "+result.renderer+".",
"- SVG image href uses an embedded PNG data URI; Chromium decoded and rasterized the serialized SVG.",
"- Per-cell clipPath polygon uses the fixture's pointy-top vertices and 0.75 logical-unit bleed expansion.",
"- Image uses preserveAspectRatio=none to match the current fixture's renderer.",
"- 5×5 composite: "+result.cells+" cells; center failures "+result.centerFailures.length+"; shared-edge samples "+result.sharedEdgeSamples+"; edge failures "+result.edgeFailures.length+".",
"- The clipPath omits clipPathUnits, matching the fixture; SVG default is userSpaceOnUse.",
"- This tests the isolated fixture's SVG image/clip mechanism with synthetic art, not a production map, actual master artwork, or physical phone.",
"- Official editor, game runtime, existing master PNGs, and user maps were not modified."].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"svg-dom-renderer-qa.txt"),report);process.stdout.write(report);
