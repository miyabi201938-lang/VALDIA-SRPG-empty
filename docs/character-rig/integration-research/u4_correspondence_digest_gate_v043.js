'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
// Research only. Mesh source tag is not cryptographic provenance.
function fingerprint(f){
 assert(typeof f.meshId==='string'&&f.meshId.length);
 assert(Array.isArray(f.vertices)&&f.vertices.length>=3);
 const ids=f.vertices.map(v=>v.id);
 assert(ids.every(id=>typeof id==='string'&&id.length)&&new Set(ids).size===ids.length,'vertex IDs');
 assert(Array.isArray(f.triangles)&&f.triangles.length);
 for(const t of f.triangles){assert(Array.isArray(t)&&t.length===3&&new Set(t).size===3);for(const i of t)assert(Number.isSafeInteger(i)&&i>=0&&i<ids.length);}
 return crypto.createHash('sha256').update(JSON.stringify(['VALDIA_U4_V043',f.meshId,ids,f.triangles])).digest('hex');
}
function verify(frames){
 assert(Array.isArray(frames)&&frames.length>=2);
 const hash=fingerprint(frames[0]),base=new Map(frames[0].vertices.map(v=>[v.id,v.local]));
 let previous=-Infinity,max=0;
 for(const f of frames){
  assert(f.source==='U4'&&Number.isFinite(f.time)&&f.time>previous);previous=f.time;
  assert.equal(fingerprint(f),hash,'topology or vertex ID order changed');
  for(const v of f.vertices){assert(Array.isArray(v.local)&&v.local.length===3&&v.local.every(Number.isFinite));const b=base.get(v.id);max=Math.max(max,Math.hypot(...v.local.map((x,i)=>x-b[i])));}
 }
 return {frames:frames.length,topologyHash:hash,maxLocalDisplacement:max,actualU4Verified:false,dynamicHairVerified:false,practicalPass:false};
}
function selfTest(){
 const mk=time=>({source:'U4',meshId:'synthetic',time,vertices:[{id:'a',local:[0,0,0]},{id:'b',local:[1,0,0]},{id:'c',local:[0,1,0]}],triangles:[[0,1,2]]});
 const a=mk(0),b=mk(1);let passed=0;
 assert.equal(verify([a,b]).maxLocalDisplacement,0);passed++;
 b.vertices[1].local=[2,0,0];assert.equal(verify([a,b]).maxLocalDisplacement,1);passed++;
 const reject=fn=>{const x=mk(1);fn(x);assert.throws(()=>verify([a,x]));passed++;};
 reject(x=>x.vertices[0].id='z');reject(x=>x.vertices[0].id='b');
 reject(x=>x.triangles=[[0,2,1]]);reject(x=>x.vertices[1].local=[NaN,0,0]);
 reject(x=>x.time=0);reject(x=>x.meshId='different');
 reject(x=>x.triangles=[[0,1,3]]);reject(x=>x.source='synthetic');
 return {syntheticTestsPassed:passed,actualU4Frames:0,practicalPass:false};
}
if(require.main===module)console.log(JSON.stringify(selfTest(),null,2));
module.exports={fingerprint,verify,selfTest};
