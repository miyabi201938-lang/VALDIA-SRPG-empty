/* Mira field production v017: visibility/occlusion contract, no art generation.
 * Independent of common FK/face/hair engine; no approved asset is modified.
 * node docs/character-rig/mira-field-occlusion-order-v017.js
 */
'use strict';
const assert=require('node:assert/strict');
const PARTS=['undercloth','trousers','rearCape','scabbard','rearSword','bodyArmor','waistRear','legArmor','waistFront','frontSword','face','frontHair'];
// The order below is a *per-view visibility contract*, not a universal 3D depth order.
// Depth tests must still decide pixel visibility, especially when the sword crosses the body.
const constraints=[
 ['undercloth','trousers'],['undercloth','bodyArmor'],
 ['undercloth','waistRear'],['undercloth','waistFront'],
 ['rearCape','bodyArmor'],['scabbard','bodyArmor'],
 ['rearSword','bodyArmor'],['bodyArmor','waistFront'],
 ['trousers','legArmor'],['waistRear','waistFront'],
 ['face','frontHair']
];
function sortParts(parts=PARTS,edges=constraints){
 const ids=new Set(parts);assert.equal(ids.size,parts.length,'duplicate part');
 const incoming=new Map(parts.map(p=>[p,0]));
 const outgoing=new Map(parts.map(p=>[p,[]]));
 for(const [back,front] of edges){
  assert(ids.has(back)&&ids.has(front),'unknown part');
  assert.notEqual(back,front,'self overlap');
  outgoing.get(back).push(front);incoming.set(front,incoming.get(front)+1);
 }
 const ready=parts.filter(p=>incoming.get(p)===0);
 const result=[];
 while(ready.length){
  const p=ready.shift();result.push(p);
  for(const q of outgoing.get(p)){
   incoming.set(q,incoming.get(q)-1);
   if(incoming.get(q)===0)ready.push(q);
  }
 }
 assert.equal(result.length,parts.length,'cyclic visibility constraints');
 return result;
}
function validateAssetManifest(manifest){
 assert(manifest&&typeof manifest==='object');
 assert.equal(manifest.approved,false,'do not mark provisional art approved');
 for(const p of PARTS){
  const entry=manifest[p];
  if(entry===undefined)continue;
  assert(entry&&typeof entry==='object');
  assert(['missing','unverified','verified'].includes(entry.status));
  if(entry.status==='verified')assert(/^[a-f0-9]{64}$/.test(entry.sha256),'verified requires real SHA256');
 }
 return true;
}
if(require.main===module){
 const order=sortParts();
 for(const [back,front] of constraints)assert(order.indexOf(back)<order.indexOf(front));
 assert.throws(()=>sortParts(['a','b'],[['a','b'],['b','a']]),/cyclic/);
 assert.throws(()=>validateAssetManifest({approved:true}),/approved/);
 assert(validateAssetManifest({approved:false,undercloth:{status:'missing'}}));
 console.log(JSON.stringify({version:'v017',result:'PASS',order,checks:constraints.length+3,artApproved:false,originalPngVerified:false,warning:'Ordering is a visibility baseline only; pixel-depth, hidden surfaces, and 3D occlusion remain unverified.'},null,2));
}
module.exports={PARTS,constraints,sortParts,validateAssetManifest};
