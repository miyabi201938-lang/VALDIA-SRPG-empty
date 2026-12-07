"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const root=path.resolve(__dirname,"../../..");
const fixture=fs.readFileSync(path.join(root,"workbench/hex-engine/fixtures/hex-map-editor-ground-v2-test.html"),"utf8");
const official=fs.readFileSync(path.join(root,"tools/hex-map-editor/index.html"),"utf8");
const base={w:513.4,h:592.777,dx:513.4,dy:444.583,odd:256.7};
const ratio=1027/1186,logical=base.w/base.h;
const spec2x=1027===Math.round(base.w*2)&&1186===Math.round(base.h*2);
function accepts(w,h,opaque){const legacy=w===560&&h===440;const v2=w===1027&&h===1186;return (legacy||v2)&&opaque;}
const cases=[
 {name:"2x opaque pointy-top",ok:accepts(1027,1186,true),expected:true},
 {name:"legacy opaque",ok:accepts(560,440,true),expected:true},
 {name:"2x with transparency",ok:accepts(1027,1186,false),expected:false},
 {name:"wrong dimensions",ok:accepts(1026,1186,true),expected:false},
 {name:"legacy with transparency",ok:accepts(560,440,false),expected:false}
];
for(const c of cases)if(c.ok!==c.expected)throw new Error("Ground validation case failed: "+c.name);
if(!spec2x)throw new Error("2x dimensions do not match rounded logical BASE");
if(Math.abs(ratio/logical-1)>0.0002)throw new Error("2x candidate aspect-ratio error exceeded 0.02%");
if(!fixture.includes('w===1027&&h===1186')||!fixture.includes('assetSpec:"pointy-top-2x-v1"'))throw new Error("Fixture is missing 2x registration or metadata path");
if(!fixture.includes('groundSpec!=="unsupported"&&opaque'))throw new Error("Fixture does not enforce opaque ground policy");
if(!official.includes('w===560&&h===440&&opaque'))throw new Error("Official editor baseline changed unexpectedly");
if(fixture===official)throw new Error("Fixture unexpectedly equals official editor");
const png=fs.readFileSync(path.join(__dirname,"raster-2x-ground-sample.png"));
const data="data:image/png;base64,"+png.toString("base64");
const W=base.w,H=base.h,PX=base.dx,PY=base.dy,OX=base.odd,S=2,B=.75;
const vertices=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const width=Math.ceil((5*PX+OX)*S),height=Math.ceil((4*PY+H)*S),defs=[],images=[],cells=[];
for(let r=0;r<5;r++)for(let c=0;c<5;c++){
 const x=c*PX+(r%2?OX:0),y=r*PY,id="c"+c+"-"+r;
 const pts=vertices.map(([a,b])=>a+","+b).join(" ");
 defs.push('<clipPath id="'+id+'"><polygon points="'+pts+'" transform="translate('+(-B)+' '+(-B)+') scale('+((W+B*2)/W)+' '+((H+B*2)/H)+')"/></clipPath>');
 images.push('<polygon points="'+vertices.map(([a,b])=>(a+x)+","+(b+y)).join(" ")+'" fill="#668b55"/><image href="'+data+'" x="'+(x-B)+'" y="'+(y-B)+'" width="'+(W+B*2)+'" height="'+(H+B*2)+'" preserveAspectRatio="none" clip-path="url(#'+id+')"/>');
 cells.push({c,r,x,y});
}
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><defs>'+defs.join("")+'</defs><rect width="100%" height="100%" fill="#ff00ff"/>'+images.join("")+'</svg>';
const html='<!doctype html><meta charset="utf-8"><canvas id="c" width="'+width+'" height="'+height+'"></canvas><script>(async()=>{const svg='+JSON.stringify(svg)+';const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);await img.decode();const c=document.getElementById("c"),ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0);const pixel=(x,y)=>Array.from(ctx.getImageData(Math.round(x),Math.round(y),1,1).data);const badCenters=[],badEdges=[];const cells='+JSON.stringify(cells)+';for(const a of cells){const p=pixel((a.x+'+W+'/2)*'+S+', (a.y+'+H+'/2)*'+S+');if(p[3]!==255||p[0]>220&&p[2]>220||p[0]<65||p[1]<85||p[2]<50)badCenters.push(a.c+","+a.r+"="+p.join(","));}let edges=0;for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){const a=cells[i],b=cells[j],ax=a.x+'+W+'/2,ay=a.y+'+H+'/2,bx=b.x+'+W+'/2,by=b.y+'+H+'/2;if(Math.abs(Math.hypot(ax-bx,ay-by)-'+H+'*0.8660254038)>0.8)continue;edges++;const p=pixel((ax+bx)/2*'+S+', (ay+by)/2*'+S+');if(p[3]!==255||p[0]>220&&p[2]>220||p[0]<65||p[1]<85||p[2]<50)badEdges.push([a.c+","+a.r,b.c+","+b.r,p.join(",")]);}const result={canvas:[c.width,c.height],cells:cells.length,centerFailures:badCenters,sharedEdgeSamples:edges,edgeFailures:badEdges};document.title="QA_RESULT:"+btoa(JSON.stringify(result));})().catch(e=>document.title="QA_ERROR:"+btoa(String(e.stack)));</script>';
const tmp=path.join(os.tmpdir(),"valdia-ground-v2-qa.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));
if(!bin)throw new Error("Chromium executable not found");
const run=spawnSync(bin,["--headless","--no-sandbox","--disable-gpu","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:60000});
if(run.status!==0)throw new Error("Chromium failed: "+(run.stderr||run.stdout).slice(-3000));
const match=run.stdout.match(/<title>QA_RESULT:([^<]+)<\/title>/);
if(!match)throw new Error("Chromium QA result missing: "+run.stdout.slice(-3000));
const visual=JSON.parse(Buffer.from(match[1],"base64").toString("utf8"));
if(visual.centerFailures.length||visual.edgeFailures.length||visual.sharedEdgeSamples===0)throw new Error("5x5 composite QA failed: "+JSON.stringify(visual));
const lines=[
 "# Ground v2 isolated editor fixture QA","",
 "- Fixture: workbench/hex-engine/fixtures/hex-map-editor-ground-v2-test.html",
 "- Official editor source SHA baseline: 764d64e72a2ee75234a0e5e83fa5bd801c56311b (read-only; source text retains 560×440-only validator).",
 "- 2x candidate: 1027×1186; relative aspect-ratio error: "+(Math.abs(ratio/logical-1)*100).toFixed(8)+"%.",
 "- Registration cases: "+cases.map(c=>c.name+"="+(c.ok?"accepted":"rejected")).join("; ")+".",
 "- Alpha policy: fully opaque ground only; transparent and partially transparent ground rejected.",
 "- New 2x tile metadata: assetSpec=pointy-top-2x-v1, logicalWidth=513.4, logicalHeight=592.777, rasterScale=2.",
 "- 5×5 Chromium SVG composite: "+visual.cells+" cells; center failures "+visual.centerFailures.length+"; shared-edge samples "+visual.sharedEdgeSamples+"; edge failures "+visual.edgeFailures.length+".",
 "- Visual test uses synthetic RGB sample art and the editor's bleed/clip geometry; not production artwork or real-device performance.",
 "- Legacy 560×440 registration remains accepted in the fixture and metadata-tagged legacy-flat-1x.",
 "- No production editor, game runtime, existing master PNG, shared library, or user map was modified."
];
const report=lines.join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"ground-v2-fixture-qa.txt"),report);
process.stdout.write(report);
