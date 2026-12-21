const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),A=require("./asset-hashes.js"),O=require("../object-asset-editor/object-assets.js");
const root=path.resolve(__dirname,"../.."),index=require("../../maps/terrain/masters/library-index.json"),master=path.join(root,"maps/terrain/masters"),base="../../maps/terrain/masters/";
const campfire={name:"valdia-campfire-v2-f1.png",size:50,lastModified:1},tree={name:"valdia-tree-static.png",size:100,lastModified:2},second={name:"valdia-tree-wind-02.png",size:90,lastModified:3};
const change=O.selectFirstFile(tree);assert.equal(change.name,"valdia-tree-static");assert.equal(change.files.first,tree);assert.equal(change.files.second,null);assert.equal(O.preparedName(tree,"valdia-campfire-v2-f1",O.sourceKey(campfire)),"valdia-tree-static");assert.equal(O.preparedName(tree,"大樹",change.nameSource),"大樹");
for(const id of ["obj-513c7410b8a74d3174176312","obj-8ffbb6f41f62d13f365e658e"]){
 const t=index.tiles.find(x=>x.id===id);assert.equal(t.name,t.sourceName.replace(/\.png$/,""));
 const data="data:image/png;base64,"+fs.readFileSync(path.join(master,t.image)).toString("base64");
 const secondData="data:image/png;base64,"+fs.readFileSync(path.join(master,t.animation.frame2Image)).toString("base64");
 assert.equal(A.pngHash(data),index.imageHashes[t.image]);assert.equal(A.pngHash(secondData),index.imageHashes[t.animation.frame2Image]);
 const original={...t,name:"valdia-campfire-v2-f1",dataUrl:data,remoteRegistered:false,baseScalePercent:133,defaultOffsetX:42};delete original.image;delete original.animation;
 const fixed=A.repairKnownSource(original,t,index,base);
 assert.equal(fixed.name,t.name);assert.equal(fixed.animation.frame2Src,base+t.animation.frame2Image);assert.equal(fixed.animation.frameMs,800);assert.equal(fixed.id,original.id);assert.equal(fixed.dataUrl,original.dataUrl);assert.equal(fixed.baseScalePercent,133);assert.equal(fixed.defaultOffsetX,42);assert.equal(original.animation,undefined);
 const own={...original,name:"自分の木",animation:{frameMs:400,frame2DataUrl:"data:image/png;base64,AAAA"}};
 assert.equal(A.repairKnownSource(own,t,index,base),own);
 const wrong={...original,dataUrl:"data:image/png;base64,AAAA"};assert.equal(A.repairKnownSource(wrong,t,index,base),wrong);
 const exact={...original,baseScalePercent:t.baseScalePercent,defaultOffsetX:t.defaultOffsetX};assert.ok(A.same(A.repairKnownSource(exact,t,index,base),t,index));
}
assert.equal(index.tiles.find(t=>t.id==="obj-valdia-campfire-v2-f1").name,"valdia-campfire-v2-f1");
const ui=fs.readFileSync(path.join(root,"tools/object-asset-editor/index.html"),"utf8");assert.match(ui,/api.selectFirstFile\(/);assert.match(ui,/\$\("second"\)\.value=""/);assert.match(ui,/api.preparedName\(/);
console.log("object source isolation and exact-image cache recovery PASS");
