'use strict';
// v040 research-only: reject vertex-index correspondence without immutable topology evidence.
const assert=require('node:assert/strict');
function inspect(frames){
 assert(Array.isArray(frames)&&frames.length>=2,'two frames required');
 const base=frames[0];assert(base.source==='U4'&&typeof base.meshId==='string'&&base.meshId.length>0);
 assert(typeof base.topologyHash==='string'&&/^[a-f0-9]{64}$/.test(base.topologyHash));
 assert(Array.isArray(base.vertices)&&base.vertices.length>=3);
 const ids=base.vertices.map(v=>v.id);
 assert(ids.every(x=>typeof x==='string'&&x.length>0)&&new Set(ids).size===ids.length);
 let previous=-Infinity,maxLocalDisplacement=0;
 const reference=new Map(base.vertices.map(v=>[v.id,v.local]));
 for(const f of frames){
  assert(f.source==='U4'&&f.meshId===base.meshId&&f.topologyHash===base.topologyHash,'provenance/topology mismatch');
  assert(Number.isFinite(f.time)&&f.time>previous,'time order');previous=f.time;
  assert(f.vertices.length===ids.length);
  const seen=new Set();
  for(const v of f.vertices){
   assert(reference.has(v.id)&&!seen.has(v.id),'vertex identity');seen.add(v.id);
   assert(Array.isArray(v.local)&&v.local.length===3&&v.local.every(Number.isFinite),'finite local coordinates');
   maxLocalDisplacement=Math.max(maxLocalDisplacement,Math.hypot(...v.local.map((x,i)=>x-reference.get(v.id)[i])));
  }
 }
 return {frames:frames.length,vertices:ids.length,maxLocalDisplacement,topologyEvidence:'declared-only; independent topology hash verification required',actualU4Verified:false,dynamicHairVerified:false,practicalPass:false};
}
function selfTest(){
 const hash='a'.repeat(64),points=[[0,0,0],[1,0,0],[0,1,0]];
 const mk=(time,vertices=points.map((local,i)=>({id:'v'+i,local})))=>({source:'U4',meshId:'hair-test',topologyHash:hash,time,vertices});
 const a=mk(0),b=mk(1),d=mk(1,[{id:'v0',local:[0,0,0]},{id:'v1',local:[2,0,0]},{id:'v2',local:[0,1,0]}]);
 assert.equal(inspect([a,b]).maxLocalDisplacement,0);
 assert.equal(inspect([a,d]).maxLocalDisplacement,1);
 assert.throws(()=>inspect([a,{...b,topologyHash:'b'.repeat(64)}]));
 assert.throws(()=>inspect([a,{...b,meshId:'other'}]));
 assert.throws(()=>inspect([a,mk(0)]));
 assert.throws(()=>inspect([a,mk(1,[{id:'v0',local:points[0]},{id:'v0',local:points[1]},{id:'v2',local:points[2]}])]));
 assert.throws(()=>inspect([a,mk(1,[{id:'v0',local:points[0]},{id:'v1',local:[NaN,0,0]},{id:'v2',local:points[2]}])]));
 return {syntheticTestsPassed:7,actualU4Verified:false};
}
if(require.main===module)console.log(JSON.stringify(selfTest(),null,2));
module.exports={inspect,selfTest};
