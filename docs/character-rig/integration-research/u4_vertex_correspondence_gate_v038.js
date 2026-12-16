'use strict';
// v038 research-only. Stable IDs required; synthetic tests do not prove U4 hair dynamics.
const assert=require('node:assert/strict');
function inspect(frames){
 assert(Array.isArray(frames)&&frames.length>=2);
 const first=frames[0].vertices,ids=first.map(v=>v.id);
 assert(ids.length>=3&&new Set(ids).size===ids.length);
 const base=new Map(first.map(v=>[v.id,v.xyz]));
 const center=vs=>[0,1,2].map(k=>vs.reduce((s,v)=>s+v.xyz[k],0)/vs.length);
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 let maxDisplacement=0,maxCentroidDrift=0;
 for(const frame of frames){
  assert(frame.vertices.length===ids.length);
  const seen=new Set();
  for(const v of frame.vertices){
   assert(typeof v.id==='string'&&base.has(v.id)&&!seen.has(v.id));seen.add(v.id);
   assert(Array.isArray(v.xyz)&&v.xyz.length===3&&v.xyz.every(Number.isFinite));
   maxDisplacement=Math.max(maxDisplacement,dist(v.xyz,base.get(v.id)));
  }
  maxCentroidDrift=Math.max(maxCentroidDrift,dist(center(frame.vertices),center(first)));
 }
 return {frames:frames.length,vertices:ids.length,maxDisplacement,maxCentroidDrift,source:'synthetic',actualU4Verified:false,dynamicHairVerified:false,practicalPass:false};
}
function selfTest(){
 const mk=a=>({vertices:a.map((xyz,i)=>({id:'v'+i,xyz}))});
 const a=mk([[0,0,0],[2,0,0],[1,1,0]]),b=mk([[1,0,0],[1,0,0],[1,1,0]]);
 const r=inspect([a,b]);assert.equal(r.maxCentroidDrift,0);assert.equal(r.maxDisplacement,1);
 assert.equal(inspect([a,a]).maxDisplacement,0);
 assert.throws(()=>inspect([a]));
 assert.throws(()=>inspect([a,mk([[0,0,0],[2,0,0]])]));
 assert.throws(()=>inspect([a,{vertices:[{id:'v0',xyz:[0,0,0]},{id:'v0',xyz:[2,0,0]},{id:'v2',xyz:[1,1,0]}]}]));
 assert.throws(()=>inspect([a,mk([[NaN,0,0],[2,0,0],[1,1,0]])]));
 return {syntheticTestsPassed:6,centroidBlindSpot:r};
}
if(require.main===module)console.log(JSON.stringify(selfTest(),null,2));
module.exports={inspect,selfTest};
