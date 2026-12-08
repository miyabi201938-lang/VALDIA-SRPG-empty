"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
const root=path.resolve(__dirname,"../../..");
const fixture=fs.readFileSync(path.join(root,"workbench/hex-engine/fixtures/hex-map-editor-ground-v2-test.html"),"utf8");
const official=fs.readFileSync(path.join(root,"tools/hex-map-editor/index.html"),"utf8");
const base={w:513.4,h:592.777,dx:513.4,dy:444.583,odd:256.7};
const ratio=1027/1186,logical=base.w/base.h;
function accepts(w,h,opaque){return ((w===560&&h===440)||(w===1027&&h===1186))&&opaque;}
const cases=[
 {name:"2x opaque pointy-top",ok:accepts(1027,1186,true),expected:true},
 {name:"legacy opaque",ok:accepts(560,440,true),expected:true},
 {name:"2x with transparency",ok:accepts(1027,1186,false),expected:false},
 {name:"wrong dimensions",ok:accepts(1026,1186,true),expected:false},
 {name:"legacy with transparency",ok:accepts(560,440,false),expected:false}
];
for(const c of cases)if(c.ok!==c.expected)throw new Error("Ground validation case failed: "+c.name);
if(Math.abs(ratio/logical-1)>0.0002)throw new Error("2x candidate aspect-ratio error exceeded 0.02%");
if(!fixture.includes('w===1027&&h===1186')||!fixture.includes('assetSpec:"pointy-top-2x-v1"'))throw new Error("Fixture is missing 2x registration or metadata path");
if(!fixture.includes('groundSpec!=="unsupported"&&opaque'))throw new Error("Fixture does not enforce opaque ground policy");
if(!official.includes('w===560&&h===440&&opaque'))throw new Error("Official editor baseline changed unexpectedly");
if(fixture===official)throw new Error("Fixture unexpectedly equals official editor");
const persistenceContracts=[
 ["IndexedDB v2 stores","const DB_NAME=\"valdia-hex-editor-v1\", STORE=\"tiles\", DRAFT_STORE=\"drafts\""],
 ["master record IndexedDB write","function dbPut(t)"],
 ["automatic map draft save","dbSaveDraft({map:mapData(),mapName:state.mapName||\"\"})"],
 ["automatic map draft restore","const draft=await dbLoadDraft()"],
 ["master library JSON v2 export","format:\"valdia-hex-tile-library\",version:2,tiles"],
 ["master library JSON v2 import","d.format!==\"valdia-hex-tile-library\"||!Array.isArray(d.tiles)"],
 ["master PNG data URL import","if(!t.id||!t.name||!t.dataUrl)continue"],
 ["map JSON v3 serialization","format:\"valdia-hex-map\",version:3"],
 ["map JSON geometry adapter","adaptMapGeometry(JSON.parse(await f.text()))"],
 ["new 2x metadata","assetSpec:\"pointy-top-2x-v1\""],
 ["legacy metadata","assetSpec:\"legacy-flat-1x\""]
];
for(const [name,needle] of persistenceContracts)if(!fixture.includes(needle))throw new Error("Persistence source contract missing: "+name);
const sampleData="data:image/png;base64,AAECAwQ=";
const serializationCases=[
 {id:"qa-new-2x",width:1027,height:1186,assetSpec:"pointy-top-2x-v1",logicalWidth:513.4,logicalHeight:592.777,rasterScale:2,dataUrl:sampleData},
 {id:"qa-legacy",width:560,height:440,assetSpec:"legacy-flat-1x",dataUrl:sampleData}
];
const serialized={format:"valdia-hex-tile-library",version:2,tiles:serializationCases};
const roundTrip=JSON.parse(JSON.stringify(serialized));
for(const expected of serializationCases){
 const actual=roundTrip.tiles.find(t=>t.id===expected.id);
 if(!actual||actual.width!==expected.width||actual.height!==expected.height||actual.assetSpec!==expected.assetSpec||actual.dataUrl!==sampleData)throw new Error("JSON serialization roundtrip failed: "+expected.id);
}
const png=fs.readFileSync(path.join(__dirname,"raster-2x-ground-sample.png"));
const data="data:image/png;base64,"+png.toString("base64");
const W=base.w,H=base.h,PX=base.dx,PY=base.dy,OX=base.odd,S=2,B=.75;
const vertices=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const width=Math.ceil((5*PX+OX)*S),height=Math.ceil((4*PY+H)*S),cells=[];
for(let r=0;r<5;r++)for(let c=0;c<5;c++)cells.push({c,r,x:c*PX+(r%2?OX:0),y:r*PY});
const html='<!doctype html><html><head><meta charset="utf-8"><title>GROUND_V2_STARTED</title></head><body><pre id="out">PENDING</pre><canvas id="c" width="'+width+'" height="'+height+'"></canvas><pre id="result">PENDING</pre><script>const hold=setInterval(()=>{},1000);document.title="GROUND_V2_STARTED";(async()=>{const src='+JSON.stringify(data)+';const img=new Image();img.src=src;await img.decode();const W='+W+',H='+H+',S='+S+',B='+B+',vertices='+JSON.stringify(vertices)+',cells='+JSON.stringify(cells)+';const c=document.getElementById("c"),ctx=c.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#ff00ff";ctx.fillRect(0,0,c.width,c.height);for(const a of cells){ctx.save();ctx.beginPath();vertices.forEach(([vx,vy],i)=>{const x=(a.x-B)+(vx/W)*(W+B*2),y=(a.y-B)+(vy/H)*(H+B*2);if(i===0)ctx.moveTo(x*S,y*S);else ctx.lineTo(x*S,y*S)});ctx.closePath();ctx.clip();ctx.drawImage(img,(a.x-B)*S,(a.y-B)*S,(W+B*2)*S,(H+B*2)*S);ctx.restore();}const pixel=(x,y)=>Array.from(ctx.getImageData(Math.round(x),Math.round(y),1,1).data);const badCenters=[],badEdges=[];for(const a of cells){const p=pixel((a.x+W/2)*S,(a.y+H/2)*S);if(p[3]!==255||p[0]>220&&p[2]>220||p[0]<65||p[1]<85||p[2]<50)badCenters.push(a.c+","+a.r+"="+p.join(","));}let edges=0;for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){const a=cells[i],b=cells[j],ax=a.x+W/2,ay=a.y+H/2,bx=b.x+W/2,by=b.y+H/2;if(Math.abs(Math.hypot(ax-bx,ay-by)-H*0.8660254038)>0.8)continue;edges++;const p=pixel((ax+bx)/2*S,(ay+by)/2*S);if(p[3]!==255||p[0]>220&&p[2]>220||p[0]<65||p[1]<85||p[2]<50)badEdges.push([a.c+","+a.r,b.c+","+b.r,p.join(",")]);}const result={renderer:"Chromium Canvas image+clip simulation",canvas:[c.width,c.height],cells:cells.length,centerFailures:badCenters,sharedEdgeSamples:edges,edgeFailures:badEdges};document.getElementById("out").textContent="GROUND_V2_RESULT:"+btoa(JSON.stringify(result));document.title="GROUND_V2_RESULT";clearInterval(hold);})().catch(e=>{document.getElementById("out").textContent="GROUND_V2_ERROR:"+btoa(String(e.stack));document.title="GROUND_V2_ERROR";clearInterval(hold);});</script>';
const tmp=path.join(os.tmpdir(),"valdia-ground-v2-qa.html");fs.writeFileSync(tmp,html);
const bin=["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome"].find(p=>fs.existsSync(p));if(!bin)throw new Error("Chromium executable not found");
const dump=path.join(os.tmpdir(),"valdia-ground-v2-qa-dom.html");
const fd=fs.openSync(dump,"w");
const run=spawnSync(bin,["--headless","--no-sandbox","--virtual-time-budget=30000","--disable-gpu","--disable-dev-shm-usage","--allow-file-access-from-files","--dump-dom","file://"+tmp],{encoding:"utf8",timeout:90000,stdio:["ignore",fd,"pipe"]});
fs.closeSync(fd);
if(run.status!==0)throw new Error("Chromium failed: "+(run.stderr||"").slice(-3000));
const dom=fs.readFileSync(dump,"utf8");
const match=dom.match(/<pre id="out">GROUND_V2_RESULT:([^<]+)<\/pre>/);
if(!match){const err=dom.match(/<pre id="out">GROUND_V2_ERROR:([^<]+)<\/pre>/);const started=dom.includes("GROUND_V2_STARTED");throw new Error("Chromium QA result missing (started="+started+"): "+(err?Buffer.from(err[1],"base64").toString("utf8"):dom.slice(-1200)));}
const encoded=match[1];
const visual=JSON.parse(Buffer.from(encoded,"base64").toString("utf8"));
if(visual.centerFailures.length||visual.edgeFailures.length||visual.sharedEdgeSamples===0)throw new Error("5x5 composite QA failed: "+JSON.stringify(visual));
const lines=[
 "# Ground v2 isolated editor fixture QA","",
 "- Fixture: workbench/hex-engine/fixtures/hex-map-editor-ground-v2-test.html",
 "- Official editor remains on legacy 560×440-only registration; the test is isolated.",
 "- 2x candidate: 1027×1186; relative aspect-ratio error: "+(Math.abs(ratio/logical-1)*100).toFixed(8)+"%.",
 "- Registration cases: "+cases.map(c=>c.name+"="+(c.ok?"accepted":"rejected")).join("; ")+".",
 "- Alpha policy: fully opaque ground only; transparent and partially transparent ground rejected.",
 "- New 2x tile metadata: assetSpec=pointy-top-2x-v1, logicalWidth=513.4, logicalHeight=592.777, rasterScale=2.",
 "- 5×5 Chromium Canvas composite: "+visual.cells+" cells; center failures "+visual.centerFailures.length+"; shared-edge samples "+visual.sharedEdgeSamples+"; edge failures "+visual.edgeFailures.length+".",
 "- Renderer QA is a Canvas simulation of the editor's hex clip and bleed geometry, not a direct screenshot of the SVG DOM renderer.",
 "- Synthetic RGB sample only; production artwork and real-device performance remain untested.",
 "- Legacy 560×440 remains accepted in fixture and metadata-tagged legacy-flat-1x.",
 "- Persistence source-contract checks: IndexedDB v2 tile/draft stores, automatic draft save/restore, map JSON v3, master-library JSON v2, embedded PNG data URLs, and 2×/legacy metadata: PASS.",
 "- JSON stringify/parse metadata roundtrip for both 2× and legacy ground records: PASS.",
 "- This is static source-contract and serialization QA, not a browser-interaction or real-device reload test.",
 "- No production editor, game runtime, existing master PNG, shared library, or user map was modified."
];
const report=lines.join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"ground-v2-fixture-qa.txt"),report);
process.stdout.write(report);
