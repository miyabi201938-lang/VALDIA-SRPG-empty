"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"../../..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
function element(name){return {name,attrs:{},children:[],setAttribute(k,v){this.attrs[k]=String(v)},append(child){this.children.push(child)}}}
function findElements(node,name,out=[]){if(node&&node.name===name)out.push(node);for(const child of node?.children||[])findElements(child,name,out);return out}
const context={console,document:{createElementNS(_ns,name){return element(name)}}};
context.globalThis=context;
vm.createContext(context);
for(const p of [
 "workbench/hex-engine/hex-terrain-connection-engine.js",
 "workbench/hex-engine/adapters/readonly-editor-adapter.js",
 "workbench/hex-engine/adapters/connection-editor-adapter.js",
 "workbench/hex-engine/browser/connection-editor-runtime.js"
])vm.runInContext(read(p),context,{filename:p});
assert.ok(context.ValdiaHexTerrain,"engine must expose a browser global");
assert.ok(context.ValdiaReadonlyEditorAdapter,"read-only adapter must expose a browser global");
assert.ok(context.ValdiaConnectionEditorAdapter,"connection adapter must expose a browser global");
assert.ok(context.ValdiaHexConnectionRuntime,"editor runtime must expose a browser global");
const dirs={W:{x:0,y:296.3885,tangentDegrees:180},E:{x:513.4,y:296.3885,tangentDegrees:0}};
function metadata(type,width,river){
 const material=river?{bodyWidth:width,waterWidth:22,leftBankWidth:8,rightBankWidth:9,waterMaterial:"water",leftBankMaterial:"left",rightBankMaterial:"right"}:{bodyWidth:width};
 return {schemaVersion:"valdia-connection-overlay-v1",assetType:type,logicalCanvas:{width:513.4,height:592.777},origin:"top-left",alphaPolicy:"transparent-outside-stroke",rasterScale:2,
  ports:["W","E"].map(direction=>({...dirs[direction],direction,bodyWidth:width})),
  centerline:Array.from({length:25},(_,i)=>({x:513.4*i/24,y:296.3885})),material:{...material,textureImage:"road.png",textureWidthPx:440,textureHeightPx:314,textureCrop:{x:0,y:116,width:440,height:314},textureRepeatMode:type==="road"?"mirror-x":"repeat-x"}};
}
const tiles=[
 {id:"road",name:"road",kind:"decal",type:"road",width:513.4,height:592.777,src:"road.png",connection:metadata("road",32,false)},
 {id:"river",name:"river",kind:"decal",type:"river",width:513.4,height:592.777,src:"river.png",connection:metadata("river",39,true)}
];
const curveMeta=metadata("road",32,false);
const curveStart={x:0,y:296.3885},curveEnd={x:385.05,y:518.68},curveC1={x:133.484,y:296.3885},curveC2={x:318.708,y:403.08042};
curveMeta.ports=[
 {direction:"W",x:0,y:296.3885,tangentDegrees:0,bodyWidth:32},
 {direction:"SE",x:385.05,y:518.68,tangentDegrees:60,bodyWidth:32}
];
curveMeta.centerline=Array.from({length:64},(_,i)=>{const t=i/63,u=1-t;return {x:u*u*u*curveStart.x+3*u*u*t*curveC1.x+3*u*t*t*curveC2.x+t*t*t*curveEnd.x,y:u*u*u*curveStart.y+3*u*u*t*curveC1.y+3*u*t*t*curveC2.y+t*t*t*curveEnd.y}});
const curveTile={id:"curve",name:"curve",kind:"decal",type:"road",width:513.4,height:592.777,src:"road.png",connection:curveMeta};
const state={cols:3,rows:2,mapName:"browser integration QA",cells:{},tiles,objects:[
 {id:"road",c:0,r:0,layer:"decoration"},{id:"road",c:1,r:0,layer:"decoration"},
 {id:"river",c:0,r:1,layer:"decoration"},{id:"river",c:1,r:1,layer:"decoration"}
]};
const host=element("host");
const result=context.ValdiaHexConnectionRuntime.render(host,state);
assert.equal(result.ok,true,JSON.stringify(result.report.errors));
assert.equal(result.report.connections.length,2);
assert.equal(result.report.routes.length,2);
assert.ok(Math.abs(result.report.routes[0].mesh.repeatLength-(2*32*440/314))<1e-9,"mirrored road texture must double its physical repeat length");
assert.equal(result.report.meshes.length,4);
assert.equal(host.children.length,1);
assert.equal(result.group.attrs["data-connected-routes"],"2");
assert.equal(result.group.attrs["data-eligible-placements"],"4");
assert.equal(result.group.children.filter(x=>x.name==="polygon"&&["#9a8a60","#4f91ad","#8c805e"].includes(x.attrs.fill)).length,3,"river water and two banks must remain three fallback polygons");
assert.ok(Number(result.group.attrs["data-textured-road-triangles"])>0,"road route must render its source texture through UV triangles");

// The actual editor uses a persistent board owner even though it rebuilds
// the surrounding SVG fragment on every selection and zoom.
const cacheOwner=element("persistent-board");
const cacheState=JSON.parse(JSON.stringify(state));
cacheState.tiles.push({id:"ground-cache-test",name:"ground",kind:"ground",width:513.4,height:592.777,src:"ground.png"},{id:"tree-cache-test",name:"tree",kind:"object",width:100,height:100,src:"tree.png"});
const initialCached=context.ValdiaHexConnectionRuntime.render(element("cache-host-1"),cacheState,{cacheOwner});
assert.equal(initialCached.ok,true);
assert.equal(initialCached.cacheHit,false);
cacheState.zoom=0.3;cacheState.selectedCell="0,0";cacheState.outline=true;
const selectedCached=context.ValdiaHexConnectionRuntime.render(element("cache-host-2"),cacheState,{cacheOwner});
assert.equal(selectedCached.cacheHit,true,"zoom and selection must reuse the already rendered SVG group");
assert.equal(selectedCached.group,initialCached.group,"no SVG clone or mesh rebuild is allowed on cache hit");
cacheState.cells["0,0"]="ground-cache-test";
cacheState.objects.push({id:"tree-cache-test",c:0,r:0,layer:"object",rotation:0});
const ordinaryCached=context.ValdiaHexConnectionRuntime.render(element("cache-host-3"),cacheState,{cacheOwner});
assert.equal(ordinaryCached.cacheHit,true,"valid ground and ordinary object changes do not change the connection layer");
const roadPlacement=cacheState.objects.find(o=>o.id==="road");
assert.ok(roadPlacement);
roadPlacement.rotation=60;
const changed=context.ValdiaHexConnectionRuntime.render(element("cache-host-4"),cacheState,{cacheOwner});
assert.equal(changed.cacheHit,false,"road rotations must invalidate the cache");
assert.notEqual(changed.group,initialCached.group);
cacheState.tiles.find(t=>t.id==="road").connection.material.textureImage="changed-road.png";
const materialChanged=context.ValdiaHexConnectionRuntime.render(element("cache-host-5"),cacheState,{cacheOwner});
assert.equal(materialChanged.cacheHit,false,"material changes must invalidate the cache");
cacheState.night=true;
assert.equal(context.ValdiaHexConnectionRuntime.render(element("cache-host-6"),cacheState,{cacheOwner}).cacheHit,false,"night mode must invalidate the cache");
cacheState.cols+=1;
assert.equal(context.ValdiaHexConnectionRuntime.render(element("cache-host-7"),cacheState,{cacheOwner}).cacheHit,false,"map dimensions must invalidate the cache");
cacheState.objects.push({id:"missing-master",c:0,r:0,layer:"decoration"});
assert.equal(context.ValdiaHexConnectionRuntime.render(element("cache-host-8"),cacheState,{cacheOwner}).cacheHit,false,"validation warnings must not be hidden by cache reuse");
console.log("PASS: persistent connection layer cache invalidation and reuse");
const daytimeRoadSurfaces=findElements(result.group,"g").filter(x=>x.attrs["data-road-night-surface"]);
assert.ok(daytimeRoadSurfaces.length>0);
assert.ok(daytimeRoadSurfaces.every(x=>x.attrs["data-night-tone"]==="true"&&!x.attrs.filter));
const roadTextureImages=findElements(result.group,"image");
assert.ok(roadTextureImages.some(x=>x.attrs.href==="road.png"),"road source image must be referenced directly by the live SVG pattern");
const roadCropViewports=findElements(result.group,"svg").filter(x=>x.attrs.viewBox==="0 116 440 314");
assert.ok(roadCropViewports.length>0,"cropped source texture must retain its vertical crop offset in the viewport");
assert.ok(roadCropViewports.every(x=>x.attrs.overflow==="hidden"&&x.attrs.width==="440"&&x.attrs.height==="314"),"each repeat must clip exactly to its crop");
assert.ok(roadCropViewports.every(x=>x.children.some(i=>i.name==="image"&&i.attrs.href==="road.png"&&i.attrs.y==="0")),"source image must remain unshifted inside the cropped viewport");
const opaqueRoadTriangles=findElements(result.group,"polygon").filter(x=>x.attrs.opacity==="1"&&String(x.attrs.fill).startsWith("url(#road-"));
assert.ok(opaqueRoadTriangles.length>0,"opaque road UV triangles must exist");
assert.ok(opaqueRoadTriangles.every(x=>x.attrs.stroke===x.attrs.fill&&x.attrs["stroke-width"]==="2.4"&&String(x.attrs["clip-path"]).includes("-seam-clip")),"opaque triangles must overlap only inside the ribbon clip");
assert.ok(findElements(result.group,"clipPath").some(x=>String(x.attrs.id).endsWith("-seam-clip")),"ribbon boundary must clip seam overlap");
const fadingRoadTriangles=findElements(result.group,"polygon").filter(x=>Number(x.attrs.opacity)<1&&String(x.attrs.fill).startsWith("url(#road-"));
assert.ok(fadingRoadTriangles.every(x=>x.attrs.stroke==="none"),"fading ends must not accumulate seam strokes");
const roadTexturePatterns=findElements(result.group,"pattern");
assert.ok(roadTexturePatterns.some(x=>x.attrs.width==="880"),"mirrored texture period must double the 440px source width");
function checkSharedPatterns(group,label){
 const patterns=findElements(group,"pattern"),byId=new Map(patterns.map(p=>[p.attrs.id,p]));
 const uv=patterns.filter(p=>/-pattern-\d+$/.test(String(p.attrs.id||"")));
 assert.ok(uv.length>0,label+" has UV triangles");
 for(const p of uv){
  const source=byId.get(String(p.attrs.href||"").slice(1));
  assert.ok(source&&String(source.attrs.id).endsWith("-repeat-source"),label+" every UV pattern references a local reusable source");
  assert.equal(p.children.length,0,label+" no copied image tree inside UV pattern");
  assert.equal(p.attrs.width,source.attrs.width);
  assert.equal(p.attrs.height,source.attrs.height);
 }
 return uv.length;
}
checkSharedPatterns(result.group,"road");
assert.ok(findElements(result.group,"g").some(x=>x.attrs.transform==="translate(880 0) scale(-1 1)"),"second texture half must be mirrored to avoid hard repeat seams");


// A 60-degree editor rotation must rotate the connection ports and centerline together.
const rotatedState={cols:4,rows:4,cells:{},tiles,objects:[
 {id:"road",c:1,r:1,layer:"decoration",rotation:60},
 {id:"road",c:2,r:2,layer:"decoration",rotation:60}
]};
const rotatedHost=element("rotated-host");
const rotatedResult=context.ValdiaHexConnectionRuntime.render(rotatedHost,rotatedState);
assert.equal(rotatedResult.ok,true,JSON.stringify(rotatedResult.report.errors));
assert.equal(rotatedResult.report.connections.length,1,"rotated road ports must connect across the matching odd-r neighbor");
assert.equal(rotatedResult.report.routes.length,1,"rotated road centerlines must merge into one route");
const geometry=context.ValdiaHexTerrain.createGeometry({...context.ValdiaReadonlyEditorAdapter.GEOMETRY,orientation:"odd-r"});
const engineDirection=context.ValdiaConnectionEditorAdapter.ENGINE_DIRECTION;
function rotatePortName(name,degrees){
 const index=context.ValdiaConnectionEditorAdapter.DIRECTIONS.indexOf(name),p=geometry.ports[index],center={x:geometry.width/2,y:geometry.height/2};
 const angle=degrees*Math.PI/180,x=p.x-center.x,y=p.y-center.y;
 const moved={x:center.x+x*Math.cos(angle)-y*Math.sin(angle),y:center.y+x*Math.sin(angle)+y*Math.cos(angle)};
 let best=Infinity,bestIndex=index;
 geometry.ports.forEach((q,i)=>{const e=Math.hypot(moved.x-q.x,moved.y-q.y);if(e<best){best=e;bestIndex=i}});
 return context.ValdiaConnectionEditorAdapter.DIRECTIONS[bestIndex];
}
for(const degrees of [0,60,120,180,240,300]){
 const exit=rotatePortName("E",degrees),entry=rotatePortName("W",degrees);
 const next=geometry.neighbor(1,1,engineDirection[exit]);
 const reverse=geometry.neighbor(next.col,next.row,engineDirection[entry]);
 assert.equal(reverse.col,1,"opposite transformed port column must return to source at "+degrees+" degrees");
 assert.equal(reverse.row,1,"opposite transformed port row must return to source at "+degrees+" degrees");
 const orientationState={cols:4,rows:4,cells:{},tiles:[tiles[0]],objects:[
  {id:"road",c:1,r:1,layer:"decoration",rotation:degrees},
  {id:"road",c:next.col,r:next.row,layer:"decoration",rotation:degrees}
 ]};
 const orientationResult=context.ValdiaHexConnectionRuntime.render(element("orientation-"+degrees),orientationState);
 assert.equal(orientationResult.report.connections.length,1,"road must connect at "+degrees+" degrees");
 assert.equal(orientationResult.report.routes.length,1,"road route must merge at "+degrees+" degrees");
}
// A horizontally mirrored curve must also connect to the matching -60-degree straight pieces.
const mirroredState={cols:4,rows:4,cells:{},tiles:[curveTile,tiles[0]],objects:[
 {id:"curve",c:1,r:1,layer:"decoration",flipX:true},
 {id:"road",c:1,r:2,layer:"decoration",rotation:-60},
 {id:"road",c:0,r:3,layer:"decoration",rotation:-60}
]};
const mirroredResult=context.ValdiaHexConnectionRuntime.render(element("mirrored-curve-host"),mirroredState);
assert.equal(mirroredResult.report.connections.length,2,"mirrored curve must connect at both shared edges");
assert.equal(mirroredResult.report.routes.length,1,"mirrored curve and straights must merge into one route");


// A curved W-to-SE tile must join two 60-degree-rotated straight tiles in one textured route.
const curveState={cols:4,rows:4,cells:{},tiles:[curveTile,tiles[0]],objects:[
 {id:"curve",c:1,r:1,layer:"decoration"},
 {id:"road",c:2,r:2,layer:"decoration",rotation:60},
 {id:"road",c:2,r:3,layer:"decoration",rotation:60}
]};
const curveHost=element("curve-host");
const curveResult=context.ValdiaHexConnectionRuntime.render(curveHost,curveState);
assert.equal(curveResult.ok,true,JSON.stringify(curveResult.report.errors));
assert.equal(curveResult.report.connections.length,2,"curve and straight cells must connect at both shared edges");
assert.equal(curveResult.report.routes.length,1,"curve plus straights must become one continuous route");
assert.equal(curveResult.report.routes[0].placements.length,3);
assert.ok(Number(curveResult.group.attrs["data-textured-road-triangles"])>0);

assert.equal(state.objects.length,4,"rendering must not mutate editor placements");
const realLibrary=JSON.parse(read("maps/terrain/masters/library-index.json"));
const measuredRoadMasters=realLibrary.tiles.filter(t=>t.type==="road");
assert.equal(measuredRoadMasters.length,3,"all three road masters must remain registered");
for(const road of measuredRoadMasters){
 const material=road.connection.material;
 assert.equal(material.bodyWidth,80,"road width must use the visually preferred 80px comparison candidate");
 assert.equal(material.textureWidthPx,512);
 assert.equal(material.textureHeightPx,128);
 assert.equal(material.textureImage,"../../maps/terrain/masters/decoration/road-dirt-grass-strip-512x128.svg");
 assert.deepEqual(material.textureCrop,{x:0,y:0,width:512,height:128});
 assert.deepEqual(material.sourceMeasuredAlphaBounds,{x:0,y:0,width:512,height:128});
 assert.ok(road.connection.ports.every(port=>port.bodyWidth===80),"port width must match the selected 80px ribbon width");
 assert.equal(material.textureRepeatLength,640,"mirrored texture repeat must preserve the 512×128 atlas aspect ratio at 80px width");
}

const realState={cols:5,rows:5,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),cells:{},objects:[]};
const realHost=element("real-master-host");
const realResult=context.ValdiaHexConnectionRuntime.render(realHost,realState);
assert.equal(realResult.ok,true,"the actual official master index must remain schema-valid");
assert.equal(realResult.status,"ready","approved road and river masters must be ready before map placements exist");
assert.deepEqual(JSON.parse(JSON.stringify(realResult.counts)),{roadCandidates:3,riverCandidates:5,eligibleRoad:0,eligibleRiver:0,approvedRoadMasters:3,approvedRiverMasters:5});
assert.equal(realResult.group.attrs["data-connection-status"],"ready");
assert.equal(realResult.group.attrs["data-road-candidates"],"3");
assert.equal(realResult.group.attrs["data-river-candidates"],"5");
assert.equal(realResult.group.attrs["data-eligible-road"],"0");
 assert.equal(realResult.group.attrs["data-approved-road-masters"],"3");
 assert.equal(realResult.group.attrs["data-approved-river-masters"],"5");
assert.equal(realHost.children.length,1,"the official editor still mounts the engine diagnostic layer");
assert.equal(realLibrary.tiles.filter(t=>t.type==="river").length,5,"straight, curve, junction and mouth river masters must all be registered");
const riverMaster=realLibrary.tiles.find(t=>t.id==="decal-river-straight-composite");
assert.ok(riverMaster,"the composite straight river master must be registered");
assert.equal(riverMaster.connection.material.waterWidth,48);
assert.equal(riverMaster.connection.material.leftBankWidth,18);
assert.equal(riverMaster.connection.material.rightBankWidth,24);
const riverPreview=read("maps/terrain/masters/decoration/river-straight-preview.svg");
assert.ok(riverPreview.includes("river-natural-texture-512x128.svg"),"river palette preview must use the composite source texture");
const riverState={cols:3,rows:2,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),cells:{},objects:[
 {id:riverMaster.id,c:0,r:0,layer:"decoration"},
 {id:riverMaster.id,c:1,r:0,layer:"decoration"}
]};
const riverHost=element("real-river-host");
const riverResult=context.ValdiaHexConnectionRuntime.render(riverHost,riverState);
assert.equal(riverResult.ok,true,JSON.stringify(riverResult.report.errors));
assert.equal(riverResult.report.connections.length,1,"two river masters must connect across their shared edge");
assert.equal(riverResult.report.routes.length,1,"connected river cells must form one route");
assert.ok(Number(riverResult.group.attrs["data-textured-river-triangles"])>0,"water and both banks must render from their texture bands");
const riverUV=checkSharedPatterns(riverResult.group,"river");
const riverImageCount=findElements(riverResult.group,"image").length;
assert.ok(riverImageCount>0&&riverImageCount<riverUV,"river source image nodes must be fewer than UV triangles");
const riverCurveMaster=realLibrary.tiles.find(t=>t.id==="decal-river-curve-w-se");
assert.ok(riverCurveMaster,"the W-to-SE curved river master must be registered");
assert.equal(riverCurveMaster.connection.ports.length,2);
assert.equal(riverCurveMaster.connection.centerline.length,64);
assert.ok(read("maps/terrain/masters/decoration/river-curve-w-se-preview.svg").includes("river-natural-texture-512x128.svg"));
const riverCurveState={cols:4,rows:4,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),cells:{},objects:[
 {id:riverCurveMaster.id,c:1,r:1,layer:"decoration"},
 {id:riverMaster.id,c:2,r:2,layer:"decoration",rotation:60},
 {id:riverMaster.id,c:2,r:3,layer:"decoration",rotation:60}
]};
const riverCurveResult=context.ValdiaHexConnectionRuntime.render(element("river-curve-host"),riverCurveState);
assert.equal(riverCurveResult.ok,true,JSON.stringify(riverCurveResult.report.errors));
assert.equal(riverCurveResult.report.connections.length,2,"curved river must connect to both rotated straight river cells");
assert.equal(riverCurveResult.report.routes.length,1,"curved and straight river cells must form one continuous route");
assert.ok(Number(riverCurveResult.group.attrs["data-textured-river-triangles"])>0);
const combinedFixture=JSON.parse(read("workbench/hex-engine/qa/road-river-5x5-editor-fixture.json"));
const combinedReport=context.ValdiaConnectionEditorAdapter.buildConnectionPreview(realLibrary,combinedFixture);
assert.equal(combinedReport.ok,true,JSON.stringify(combinedReport.errors));
assert.equal(combinedReport.connections.length,4,"combined fixture must have two road and two river joins");
assert.equal(combinedReport.routes.length,2,"combined fixture must form separate continuous road and river routes");
assert.equal(JSON.stringify(combinedReport.routes.map(route=>[route.connectionGroup,route.placements.length])),JSON.stringify([["road",3],["river",3]]));
const combinedResult=context.ValdiaHexConnectionRuntime.render(element("combined-5x5-host"),{
 cols:combinedFixture.cols,rows:combinedFixture.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),
 cells:combinedFixture.cells,objects:combinedFixture.objects
});
assert.equal(combinedResult.ok,true,JSON.stringify(combinedResult.report.errors));
const nightCombined=context.ValdiaHexConnectionRuntime.render(element("combined-night-host"),{
 cols:combinedFixture.cols,rows:combinedFixture.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),cells:combinedFixture.cells,objects:combinedFixture.objects,night:true
});
assert.equal(nightCombined.ok,true);
const dayRiverGroups=findElements(combinedResult.group,"g").filter(x=>x.attrs["data-river-night-surface"]);
const nightRiverGroups=findElements(nightCombined.group,"g").filter(x=>x.attrs["data-river-night-surface"]);
assert.ok(dayRiverGroups.length>0&&nightRiverGroups.length===dayRiverGroups.length);
assert.ok(dayRiverGroups.every(x=>!x.attrs.filter&&x.attrs["data-river-night"]));
assert.ok(nightRiverGroups.every(x=>x.attrs.filter==="url(#nightTone)"));
assert.ok(!findElements(nightCombined.group,"path").some(x=>x.attrs["data-river-tint"]));
assert.equal(nightCombined.group.attrs["data-textured-river-triangles"],combinedResult.group.attrs["data-textured-river-triangles"]);
assert.equal(combinedResult.report.connections.length,4);
assert.equal(combinedResult.report.routes.length,2);
assert.ok(Number(combinedResult.group.attrs["data-textured-road-triangles"])>0);
assert.ok(Number(combinedResult.group.attrs["data-textured-river-triangles"])>0);
assert.equal(combinedResult.group.attrs["data-eligible-road"],"3");
assert.equal(combinedResult.group.attrs["data-eligible-river"],"3");
const roadJunctionMaster=realLibrary.tiles.find(t=>t.id==="decal-road-junction-3way");
const riverJunctionMaster=realLibrary.tiles.find(t=>t.id==="decal-river-junction-3way");
assert.ok(roadJunctionMaster&&riverJunctionMaster,"three-way road and river junction masters must be registered");
assert.equal(roadJunctionMaster.connection.junction,true);
assert.equal(riverJunctionMaster.connection.junction,true);
assert.ok(read("maps/terrain/masters/decoration/road-junction-3way-preview.svg").includes("road-dirt-grass-strip-512x128.svg"));
assert.ok(read("maps/terrain/masters/decoration/road-junction-3way-preview.svg").includes('r="58"'),"road junction hub must overlap branch centerline starts");
assert.ok(read("maps/terrain/masters/decoration/road-junction-3way-preview.svg").includes("rotate(-60")&&read("maps/terrain/masters/decoration/road-junction-3way-preview.svg").includes("rotate(60"),"junction arms must align with upper-right, right and lower-right ports");
const roadTexture=read("maps/terrain/masters/decoration/road-dirt-grass-strip-512x128.svg");
assert.ok(roadTexture.includes('width="512" height="128"')&&roadTexture.includes('clipPath id="road"'),"road texture must be a self-contained 512×128 clipped SVG");
assert.ok((roadTexture.match(/<ellipse /g)||[]).length>=300&&(roadTexture.match(/<path /g)||[]).length>=200,"road texture must include varied soil grain, stones and grass edge detail");
assert.ok(roadTexture.includes("M0 10")&&roadTexture.includes("L512 120"),"opaque road and grass verges must occupy most of the mesh width");
assert.ok(!roadTexture.includes("<image"),"road texture must not depend on nested external image loading");
assert.equal(measuredRoadMasters.every(t=>t.connection.material.textureCandidate==="dirt-grass-procedural-v1"),true);
assert.ok(read("maps/terrain/masters/decoration/river-junction-3way-preview.svg").includes("river-natural-texture-512x128.svg"));
const junctionMap=JSON.parse(read("workbench/hex-engine/qa/road-river-junction-5x5-editor-fixture.json"));
const junctionReport=context.ValdiaConnectionEditorAdapter.buildConnectionPreview(realLibrary,junctionMap);
assert.equal(junctionReport.ok,true,JSON.stringify(junctionReport.errors));
assert.equal(junctionReport.connections.length,6,"road and river three-way junctions must each connect three branches");
assert.equal(junctionReport.junctions.length,2);
assert.equal(junctionReport.junctions.every(j=>j.branchCount===3),true);
assert.equal(junctionReport.junctionNetworks.length,2);
assert.equal(junctionReport.junctionNetworks.every(j=>j.branches.length===3&&!!j.network),true);
assert.equal(junctionReport.junctionNetworks.find(j=>j.connectionGroup==="road").network.unionConnected,true);
const riverJunctionNetwork=junctionReport.junctionNetworks.find(j=>j.connectionGroup==="river").network;
assert.equal(riverJunctionNetwork.waterConnected,true);
assert.equal(riverJunctionNetwork.leftBankConnected,true);
assert.equal(riverJunctionNetwork.rightBankConnected,true);

assert.equal(JSON.stringify(junctionReport.junctions.map(j=>j.connectionGroup)),JSON.stringify(["road","river"]));
const junctionResult=context.ValdiaHexConnectionRuntime.render(element("junction-5x5-host"),{
 cols:junctionMap.cols,rows:junctionMap.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),
 cells:junctionMap.cells,objects:junctionMap.objects
});
assert.equal(junctionResult.ok,true,JSON.stringify(junctionResult.report.errors));
const nightJunction=context.ValdiaHexConnectionRuntime.render(element("junction-night-host"),{
 cols:junctionMap.cols,rows:junctionMap.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),cells:junctionMap.cells,objects:junctionMap.objects,night:true
});
assert.equal(nightJunction.ok,true);
const nightJunctionGroups=findElements(nightJunction.group,"g").filter(x=>x.attrs["data-river-night-surface"]);
assert.ok(nightJunctionGroups.some(x=>x.attrs["data-river-night-surface"].includes("water-hub")));
assert.ok(nightJunctionGroups.every(x=>x.attrs.filter==="url(#nightTone)"));
assert.equal(junctionResult.group.attrs["data-junction-count"],"2");
assert.equal(junctionResult.group.attrs["data-junction-network-count"],"2");
assert.equal(junctionResult.group.attrs["data-junction-branch-count"],"6");
assert.equal(junctionResult.group.attrs["data-road-junction-owned-cells"],"3","connected road junction must exclusively own all three branch cells");
assert.equal(findElements(junctionResult.group,"pattern").filter(x=>String(x.attrs.id||"").startsWith("road-cell-")).length,0,"junction-owned road cells must not be drawn again");
const roadSurface=findElements(junctionResult.group,"g").find(x=>x.attrs["data-road-junction-surface"]);
assert.ok(roadSurface,"road junction branches must share one union-clipped surface");
assert.equal(roadSurface.attrs["data-night-tone"],"true","road junction participates in live night toggle");
assert.ok(String(roadSurface.attrs["clip-path"]).endsWith("-union-clip)"),"junction overlap must be clipped to its authoritative union");
assert.ok(findElements(junctionResult.group,"clipPath").some(x=>String(x.attrs.id).endsWith("-union-clip")),"junction union boundary must exist");
assert.ok(findElements(roadSurface,"polygon").length>0&&findElements(roadSurface,"path").some(x=>x.attrs["data-junction-texture"]),"both branches and hub must render within the union clip");
assert.equal(junctionResult.group.attrs["data-textured-junction-count"],"2","road and river junction overlays must render their continuous source textures");
assert.equal(junctionResult.group.attrs["data-textured-junction-polygons"],"7","road junction must render one shared hub plus three branch ribbons; river junction must render three continuous bands");
assert.ok(Number(junctionResult.group.attrs["data-textured-road-triangles"])>0,"road junction branch UV ribbons must be rendered by the editor runtime");
assert.equal(junctionReport.junctionNetworks.every(j=>j.material&&typeof j.material==="object"),true,"junction render data must retain each master material");
assert.ok(Number(junctionResult.group.attrs["data-textured-road-triangles"])>0);
assert.equal(junctionResult.group.attrs["data-river-junction-owned-cells"],"3","connected river junction exclusively owns its three branch cells");
assert.ok(Number(junctionResult.group.attrs["data-textured-river-triangles"])>0,"river junction must render branch-aligned UV triangles for all three bands");
assert.equal(findElements(junctionResult.group,"path").filter(x=>Boolean(x.attrs["data-junction-band"])).length,3,"river junction must retain all three continuous band underlays");
assert.equal(findElements(junctionResult.group,"pattern").filter(x=>/^river-(route-[0-9]+|cell-[0-9]+-[0-9]+)-(left-bank|right-bank|water)-pattern-/.test(String(x.attrs.id||""))).length,0,"junction-owned river cells must not be drawn again");
for(const band of ["leftBank","rightBank","water"])assert.ok(findElements(junctionResult.group,"pattern").some(x=>String(x.attrs.id||"").startsWith("river-junction-2-3-"+band+"-")),"river junction must draw a branch-aligned "+band+" texture");
assert.ok(findElements(junctionResult.group,"polygon").some(x=>Number(x.attrs.opacity)<1),"open road junction ends must fade");
const isolatedJunctionMap={...junctionMap,objects:junctionMap.objects.filter(o=>o.id==="decal-road-junction-3way"||o.id==="decal-river-junction-3way")};
const isolatedJunctionResult=context.ValdiaHexConnectionRuntime.render(element("isolated-junction-host"),{
 cols:isolatedJunctionMap.cols,rows:isolatedJunctionMap.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),
 cells:isolatedJunctionMap.cells,objects:isolatedJunctionMap.objects
});
assert.equal(isolatedJunctionResult.ok,true,JSON.stringify(isolatedJunctionResult.report.errors));
assert.equal(isolatedJunctionResult.group.attrs["data-standalone-junction-count"],"2","unconnected road and river junctions must show their registered preview artwork");
assert.equal(findElements(isolatedJunctionResult.group,"image").filter(x=>x.attrs["data-junction-fallback"]==="true").length,2);
const partialJunctionMap={...junctionMap,objects:junctionMap.objects.filter(o=>
 o.id==="decal-road-junction-3way"||o.id==="decal-river-junction-3way"||
 (o.id==="decal-road-reference-440x560"&&o.c===3&&o.r===1)||
 (o.id==="decal-river-straight-composite"&&o.c===3&&o.r===3)
)};
const partialJunctionResult=context.ValdiaHexConnectionRuntime.render(element("partial-junction-host"),{
 cols:partialJunctionMap.cols,rows:partialJunctionMap.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),
 cells:partialJunctionMap.cells,objects:partialJunctionMap.objects
});
assert.equal(partialJunctionResult.ok,true,JSON.stringify(partialJunctionResult.report.errors));
assert.equal(partialJunctionResult.report.junctionNetworks.every(x=>x.branches.length===1&&!x.network),true,"one connected branch must remain a partial junction, not a completed network");
assert.equal(partialJunctionResult.group.attrs["data-standalone-junction-count"],"2","partially connected junctions must keep their preview artwork visible");

// A partially connected river uses its preview image, not its placement
// object as the library. Preserve animation as branches are added/removed.
const animFirst="data:image/png;base64,iVBORw0KGgoAAA=",animSecond="data:image/png;base64,iVBORw0KGgoBBB=";
const animatedRiverTiles=realLibrary.tiles.filter(t=>["decal-river-junction-3way","decal-river-straight-composite"].includes(t.id)).map(t=>{
 const tile=JSON.parse(JSON.stringify(t));
 tile.dataUrl=animFirst;tile.animation={frameMs:500,frame2DataUrl:animSecond};
 tile.connection.material.waterMaterial.frame2TextureImage=animSecond;tile.connection.material.waterMaterial.frameMs=500;
 return tile;
});
const riverObjects=junctionMap.objects.filter(o=>o.id==="decal-river-junction-3way"||o.id==="decal-river-straight-composite");
for(const n of [0,1,2,3,2,1,0]){
 const result=context.ValdiaHexConnectionRuntime.render(element("animated-junction-"+n),{cols:junctionMap.cols,rows:junctionMap.rows,tiles:animatedRiverTiles,cells:{},objects:riverObjects.slice(0,n+1)},{meshTolerance:1,boundedRiverJunctions:true});
 assert.equal(result.ok,true,JSON.stringify(result.report.errors));
 assert.equal(result.report.connections.length,n);
 const nodes=findElements(result.group,"image").filter(node=>node.valdiaRiverAnimation);
 assert.ok(nodes.length>0&&nodes.every(node=>node.valdiaRiverAnimation.second===animSecond));
 if(n<3)assert.ok(nodes.some(node=>node.attrs["data-junction-fallback"]==="true"),"partial junction must animate its preview");
}

const mouthFixture=JSON.parse(read("workbench/hex-engine/qa/river-mouth-sea-lake-5x5-editor-fixture.json"));
const mouthReport=context.ValdiaConnectionEditorAdapter.buildConnectionPreview(realLibrary,mouthFixture);
assert.equal(mouthReport.ok,true,JSON.stringify(mouthReport.errors));
assert.equal(mouthReport.connections.length,4,"sea and lake mouths must each connect to two upstream river cells");
assert.equal(mouthReport.riverMouths.length,2);
assert.equal(JSON.stringify(mouthReport.riverMouths.map(m=>m.waterBody)),JSON.stringify(["sea","lake"]));
assert.equal(mouthReport.riverMouths.every(m=>m.transition.continuousWaterConnected&&m.transition.continuousBankConnected.left&&m.transition.continuousBankConnected.right&&m.transition.shallowZones.length===2),true);
assert.ok(read("maps/terrain/masters/decoration/river-mouth-sea-preview.svg").includes("river-natural-texture-512x128.svg"));
assert.ok(read("maps/terrain/masters/decoration/river-mouth-lake-preview.svg").includes("river-natural-texture-512x128.svg"));
const mouthResult=context.ValdiaHexConnectionRuntime.render(element("river-mouth-5x5-host"),{
 cols:mouthFixture.cols,rows:mouthFixture.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),
 cells:mouthFixture.cells,objects:mouthFixture.objects
});
assert.equal(mouthResult.ok,true,JSON.stringify(mouthResult.report.errors));
assert.equal(mouthResult.group.attrs["data-river-mouth-count"],"2");
assert.ok(Number(mouthResult.group.attrs["data-textured-river-triangles"])>0);
assert.equal(mouthResult.group.attrs["data-textured-river-mouths"],"2","both sea and lake mouths must render their textured banks and water");
const riverCurveFixture=JSON.parse(read("workbench/hex-engine/qa/river-curve-5x5-editor-fixture.json"));
const riverCurveReport=context.ValdiaConnectionEditorAdapter.buildConnectionPreview(realLibrary,riverCurveFixture);
assert.equal(riverCurveReport.ok,true,JSON.stringify(riverCurveReport.errors));
assert.equal(riverCurveReport.connections.length,3);
assert.equal(riverCurveReport.routes.length,1);
assert.equal(riverCurveReport.routes[0].connectionGroup,"river");
assert.equal(riverCurveReport.routes[0].placements.length,4);
assert.equal(riverCurveReport.meshes.length,4);
const riverCurveFixtureResult=context.ValdiaHexConnectionRuntime.render(element("river-curve-5x5-host"),{
 cols:riverCurveFixture.cols,rows:riverCurveFixture.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),
 cells:riverCurveFixture.cells,objects:riverCurveFixture.objects
});
assert.equal(riverCurveFixtureResult.ok,true,JSON.stringify(riverCurveFixtureResult.report.errors));
assert.ok(Number(riverCurveFixtureResult.group.attrs["data-textured-river-triangles"])>0);







// Display detail is opt-in to the runtime, never written into map data.
const lightState={cols:riverCurveFixture.cols,rows:riverCurveFixture.rows,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),cells:riverCurveFixture.cells,objects:riverCurveFixture.objects};
const lightOwner=element("light-owner");
const full=context.ValdiaHexConnectionRuntime.render(element("full-host"),lightState,{cacheOwner:lightOwner});
const light=context.ValdiaHexConnectionRuntime.render(element("light-host"),lightState,{cacheOwner:lightOwner,meshTolerance:1});
assert.equal(light.ok,true);
assert.equal(light.cacheHit,false,"detail change invalidates cache");
assert.equal(light.report.connections.length,full.report.connections.length);
assert.ok(Number(light.group.attrs["data-textured-river-triangles"])<Number(full.group.attrs["data-textured-river-triangles"]),"lightweight display must reduce triangles");
assert.equal(context.ValdiaHexConnectionRuntime.render(element("light-cache"),lightState,{cacheOwner:lightOwner,meshTolerance:1}).cacheHit,true);
const simplify=context.ValdiaHexConnectionRuntime.simplifyDisplayMesh;
const curveMesh=riverCurveReport.routes[0].meshes.water,reduced=simplify(curveMesh,1);
assert.equal(simplify(curveMesh,0),curveMesh);
assert.equal(reduced.sections[0],curveMesh.sections[0]);
assert.equal(reduced.sections.at(-1),curveMesh.sections.at(-1));
let segment=0;
for(const v of curveMesh.sections){
 while(segment<reduced.sections.length-2&&v.u>reduced.sections[segment+1].u)segment++;
 const a=reduced.sections[segment],b=reduced.sections[segment+1],t=(v.u-a.u)/(b.u-a.u);
 for(const k of ["left","right"])assert.ok(Math.hypot(v[k].x-a[k].x-(b[k].x-a[k].x)*t,v[k].y-a[k].y-(b[k].y-a[k].y)*t)<=1.000001,"preview edge error must stay bounded");
}
const editor=read("tools/hex-map-editor/index.html");
assert.ok(editor.includes('t.connection.assetType==="road"||t.connection.assetType==="river"'),"all valid road and river connection masters must be drawn by the textured engine overlay without duplicate preview SVGs");
const scripts=[
 "../../workbench/hex-engine/hex-terrain-connection-engine.js",
 "../../workbench/hex-engine/adapters/readonly-editor-adapter.js",
 "../../workbench/hex-engine/adapters/connection-editor-adapter.js",
 "../../workbench/hex-engine/browser/connection-editor-runtime.js"
];
let last=-1;
for(const src of scripts){const i=editor.indexOf('<script src="'+src);assert.ok(i>last,"engine dependencies must load in order: "+src);last=i}
assert.ok(editor.includes("renderConnectionsSafely(connectionLayer)")&&editor.includes("boundedRiverJunctions:true"),"official editor must invoke bounded runtime with fallback");
const longObjects=[{id:"decal-river-junction-3way",c:10,r:10,layer:"decoration",scale:100,rotation:0,offsetX:0,offsetY:0}];
const longGeo=context.ValdiaHexTerrain.createGeometry({...context.ValdiaReadonlyEditorAdapter.GEOMETRY,orientation:"odd-r"});
for(const [direction,rotation] of [["right",0],["lowerLeft",120],["upperLeft",240]]){
 let p={col:10,row:10};
 for(let i=0;i<8;i++){p=longGeo.neighbor(p.col,p.row,direction);longObjects.push({id:"decal-river-straight-composite",c:p.col,r:p.row,layer:"decoration",scale:100,rotation,offsetX:0,offsetY:0})}
}
const longState={cols:24,rows:24,tiles:realLibrary.tiles.map(t=>({...t,src:t.image})),cells:{},objects:longObjects};
const longResult=context.ValdiaHexConnectionRuntime.render(element("long-river"),longState,{meshTolerance:1,boundedRiverJunctions:true});
assert.equal(longResult.ok,true,JSON.stringify(longResult.report.errors));
assert.equal(longResult.report.connections.length,24);
assert.ok(longResult.report.junctionNetworks[0].branches.every(b=>b.cells.length===2));
assert.equal(longResult.group.attrs["data-river-junction-owned-cells"],"6");
assert.equal(longResult.report.meshes.length,24,"remaining cells retain individual meshes");
assert.ok(editor.indexOf("fragment.append(connectionLayer)")<editor.indexOf('const objectLayer='),"connection mesh must render between middle and object layers");
console.log([
 "PASS: engine, read-only adapter, connection adapter and browser runtime load as browser globals.",
 "PASS: official editor loads the four scripts in dependency order.",
 "PASS: 2 adjacent road cells and 2 adjacent river cells become continuous engine routes.",
 "PASS: renderer emits one road mesh and three independent river bands.",
 "PASS: connection layer is placed between middle decals and normal objects.",
 "PASS: runtime rendering does not mutate map placements.",
 "PASS: the official master index exposes three approved road masters and five approved river masters; runtime reports ready before placements and renders textured river mouths."
].join("\n"));
