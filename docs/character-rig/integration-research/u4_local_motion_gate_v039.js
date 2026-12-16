'use strict';
// v039 research-only. Skull-local displacement removes rigid head motion.
const assert=require('node:assert/strict');
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function inspect(frames){
 assert(Array.isArray(frames)&&frames.length>=2);
 const ids=frames[0].vertices.map(v=>v.id);
 assert(ids.length>=3&&ids.every(x=>typeof x==='string'&&x.length>0)&&new Set(ids).size===ids.length);
 const local=frames.map(f=>{
  assert(f.skull&&f.vertices.length===ids.length);
  const {origin,axes}=f.skull;
  assert(origin.length===3&&origin.every(Number.isFinite));
  assert(axes.length===3&&axes.every(a=>a.length===3&&a.every(Number.isFinite)));
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)assert(Math.abs(dot(axes[i],axes[j])-(i===j?1:0))<1e-8);
  assert(dot(cross(axes[0],axes[1]),axes[2])>0.999999);
  const result=new Map();
  for(const v of f.vertices){
   assert(ids.includes(v.id)&&!result.has(v.id));
   assert(v.xyz.length===3&&v.xyz.every(Number.isFinite));
   const delta=v.xyz.map((x,i)=>x-origin[i]);
   result.set(v.id,axes.map(a=>dot(delta,a)));
  }
  return result;
 });
 let maxLocalDisplacement=0;
 for(const f of local.slice(1))for(const id of ids)maxLocalDisplacement=Math.max(maxLocalDisplacement,dist(f.get(id),local[0].get(id)));
 return {frames:frames.length,vertices:ids.length,maxLocalDisplacement,unit:'provisional engine units',actualU4Verified:false,dynamicHairVerified:false,practicalPass:false};
}
function selfTest(){
 const I=[[1,0,0],[0,1,0],[0,0,1]],pts=[[0,0,0],[1,0,0],[0,1,0]];
 const mk=(origin,axes,points)=>({skull:{origin,axes},vertices:points.map((xyz,i)=>({id:'hair:'+i,xyz}))});
 const a=mk([0,0,0],I,pts);
 const b=mk([10,20,30],I,pts.map(p=>p.map((x,i)=>x+[10,20,30][i])));
 const c=mk([0,0,0],[[0,1,0],[-1,0,0],[0,0,1]],pts.map(p=>[-p[1],p[0],p[2]]));
 const d=mk([0,0,0],I,[[0,0,0],[2,0,0],[0,1,0]]);
 assert.equal(inspect([a,b]).maxLocalDisplacement,0);
 assert.equal(inspect([a,c]).maxLocalDisplacement,0);
 assert.equal(inspect([a,d]).maxLocalDisplacement,1);
 assert.throws(()=>inspect([a,mk([0,0,0],[[1,0,0],[1,0,0],[0,0,1]],pts)]));
 assert.throws(()=>inspect([a,mk([0,0,0],[[-1,0,0],[0,1,0],[0,0,1]],pts)]));
 assert.throws(()=>inspect([a,mk([0,0,0],I,[[0,0,0],[NaN,0,0],[0,1,0]])]));
 return {syntheticTestsPassed:6,rigidTranslationLocalDrift:0,rigidRotationLocalDrift:0,deformedLocalDrift:1};
}
if(require.main===module)console.log(JSON.stringify(selfTest(),null,2));
module.exports={inspect,selfTest};
