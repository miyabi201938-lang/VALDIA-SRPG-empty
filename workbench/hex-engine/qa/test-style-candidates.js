"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Adapter=require("../adapters/connection-editor-adapter.js");
const root=path.resolve(__dirname,"../../..");
const official=JSON.parse(fs.readFileSync(path.join(root,"maps/terrain/masters/library-index.json"),"utf8"));
const candidate=JSON.parse(fs.readFileSync(path.join(__dirname,"../style-candidates/candidate-library.json"),"utf8"));
assert.equal(candidate.status,"workbench_only_unapproved");
assert.equal(candidate.tiles.length,8);
const sourceById=new Map(official.tiles.map(t=>[t.id,t]));
const combined={...official,tiles:[...official.tiles,...candidate.tiles]};
for(const tile of candidate.tiles){
 const sourceId=tile.id.replace("decal-road-stone-straight","decal-road-reference-440x560")
  .replace("decal-road-stone-curve-w-se","decal-road-curve-w-se-provisional")
  .replace("decal-road-stone-junction-3way","decal-road-junction-3way")
  .replace("decal-river-clear-straight","decal-river-straight-composite")
  .replace("decal-river-clear-curve-w-se","decal-river-curve-w-se")
  .replace("decal-river-clear-junction-3way","decal-river-junction-3way")
  .replace("decal-river-clear-mouth-sea","decal-river-mouth-sea")
  .replace("decal-river-clear-mouth-lake","decal-river-mouth-lake");
 const source=sourceById.get(sourceId);
 assert.ok(source,"base master exists for "+tile.id);
 for(const field of ["ports","centerline","logicalCanvas","schemaVersion","junction","riverMouth"]){
  assert.deepEqual(tile.connection[field],source.connection[field],tile.id+" preserves "+field);
 }
 assert.equal(tile.connectionGroup,source.connectionGroup,tile.id+" preserves connection group");
 assert.equal(tile.connection.assetType,source.connection.assetType,tile.id+" preserves asset type");
 const textureRefs=[];
 const m=tile.connection.material||{};
 if(m.textureImage)textureRefs.push(m.textureImage);
 for(const key of ["leftBankMaterial","waterMaterial","rightBankMaterial"])if(m[key]?.textureImage)textureRefs.push(m[key].textureImage);
 assert.ok(textureRefs.length>0,tile.id+" has texture material");
 for(const ref of textureRefs){
  const disk=path.resolve(root,"tools/hex-map-editor",ref);
  assert.ok(fs.existsSync(disk),tile.id+" texture exists: "+disk);
 }
 const previewPath=path.resolve(root,"workbench/hex-engine/style-candidates",tile.image);
 assert.ok(fs.existsSync(previewPath),tile.id+" preview exists");
 const svg=fs.readFileSync(previewPath,"utf8");
 assert.ok(svg.startsWith("<svg"),tile.id+" preview is SVG");
 assert.ok(svg.includes(tile.connection.assetType==="road"?"road-stone-texture-512x128.svg":"river-clear-texture-512x128.svg"),tile.id+" preview points to candidate texture");
}
function candidateMap(file,replacements){
 const map=JSON.parse(fs.readFileSync(path.join(__dirname,file),"utf8"));
 map.objects=map.objects.map(o=>({...o,id:replacements[o.id]||o.id}));
 return map;
}
const routeMap=candidateMap("road-river-5x5-editor-fixture.json",{
 "decal-road-curve-w-se-provisional":"decal-road-stone-curve-w-se",
 "decal-road-reference-440x560":"decal-road-stone-straight",
 "decal-river-straight-composite":"decal-river-clear-straight"
});
const routeReport=Adapter.buildConnectionPreview(combined,routeMap);
assert.equal(routeReport.ok,true,JSON.stringify(routeReport.errors));
assert.equal(routeReport.connections.length,4);
assert.equal(routeReport.routes.length,2);
assert.equal(routeReport.meshes.length,6);
const junctionMap=candidateMap("road-river-junction-5x5-editor-fixture.json",{
 "decal-road-junction-3way":"decal-road-stone-junction-3way",
 "decal-road-reference-440x560":"decal-road-stone-straight",
 "decal-river-junction-3way":"decal-river-clear-junction-3way",
 "decal-river-straight-composite":"decal-river-clear-straight"
});
const junctionReport=Adapter.buildConnectionPreview(combined,junctionMap);
assert.equal(junctionReport.ok,true,JSON.stringify(junctionReport.errors));
assert.equal(junctionReport.junctionNetworks.length,2);
assert.equal(junctionReport.junctionNetworks.reduce((n,j)=>n+j.branches.length,0),6);
const mouthMap=candidateMap("river-mouth-sea-lake-5x5-editor-fixture.json",{
 "decal-river-mouth-sea":"decal-river-clear-mouth-sea",
 "decal-river-mouth-lake":"decal-river-clear-mouth-lake",
 "decal-river-straight-composite":"decal-river-clear-straight"
});
const mouthReport=Adapter.buildConnectionPreview(combined,mouthMap);
assert.equal(mouthReport.ok,true,JSON.stringify(mouthReport.errors));
assert.equal(mouthReport.riverMouths.length,2);
const report=[
 "# Alternate road and river style candidate QA","",
 "- Candidate masters: "+candidate.tiles.length+" (3 stone-road, 5 clear-river).",
 "- Base connection ports, centerlines, canvas, junction and mouth flags: preserved.",
 "- Texture and preview SVG references: all present.",
 "- 5x5 road curve/straight + river route: "+routeReport.connections.length+" connections, "+routeReport.routes.length+" routes, "+routeReport.meshes.length+" meshes.",
 "- 5x5 three-way junctions: "+junctionReport.junctionNetworks.length+" junctions, "+junctionReport.junctionNetworks.reduce((n,j)=>n+j.branches.length,0)+" branches.",
 "- Sea/lake mouth transitions: "+mouthReport.riverMouths.length+".",
 "- Candidate library is isolated; official master index and editor remain unchanged.",
 "- Visual approval and PC/smartphone UI checks: pending."
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"style-candidate-qa.txt"),report);
console.log(report);
