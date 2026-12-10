// 作業中／未採用。node workbench/terrain-effects/local-cleanup.test.js
const assert=require("node:assert/strict"),api=require("./local-cleanup.js");
const remote=id=>({id,name:id,remoteRegistered:true,remoteImage:"objects/"+id+".png"});
const tiles=["free","map","past","draft","part","edited","missing","mismatch"].map(remote);
tiles.find(t=>t.id==="edited").terrainEffectEdited=true;
tiles.push({id:"new",dataUrl:"image"},{...remote("engine"),connection:{}},{...remote("combined"),compositeParts:[{id:"part"}]});
const index={format:"valdia-hex-tile-library",version:3,tiles:tiles.filter(t=>t.remoteRegistered&&t.id!=="missing").map(t=>({id:t.id,image:t.id==="mismatch"?"wrong.png":t.remoteImage,...(t.connection?{connection:t.connection}:{})}))};
const maps=[{cells:{"0,0":"map"},objects:[]},JSON.stringify({cells:{},objects:[{tileId:"past"}]}),{cells:{},objects:[{masterId:"draft"}]}];
assert.deepEqual(api.plan(tiles,maps,["free"],index),["free"]);
for(const id of ["map","past","draft","part","edited","missing","mismatch","new","engine"])assert.throws(()=>api.plan(tiles,maps,[id],index));
assert.throws(()=>api.plan(tiles,maps,["free","new"],index));
assert.throws(()=>api.plan(tiles,maps,["free","free"],index));
assert.throws(()=>api.plan(tiles,[{cells:{}}],["free"],index));
assert.equal(tiles.length,11);
console.log("local cleanup: PASS");
