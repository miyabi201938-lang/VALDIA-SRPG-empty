'use strict';
const crypto=require('node:crypto'),assert=require('node:assert/strict');
// Research-only; vertex and triangle indices must be captured from the actual source mesh.
function digest(m){
 assert(m&&typeof m.meshId==='string'&&m.meshId.length);
 assert(Number.isSafeInteger(m.vertexCount)&&m.vertexCount>=3);
 assert(Array.isArray(m.triangles)&&m.triangles.length);
 const ts=m.triangles.map(t=>{
  assert(Array.isArray(t)&&t.length===3);
  for(const i of t)assert(Number.isSafeInteger(i)&&i>=0&&i<m.vertexCount);
  assert(new Set(t).size===3,'degenerate triangle');return t;
 });
 return crypto.createHash('sha256').update(JSON.stringify(['VALDIA_U4_TOPOLOGY_V042',m.meshId,m.vertexCount,ts]),'utf8').digest('hex');
}
function verify(frames){
 assert(Array.isArray(frames)&&frames.length>=2);
 const first=frames[0],hash=digest(first);let prev=-Infinity;
 for(const f of frames){
  assert(f.source==='U4'&&f.meshId===first.meshId);
  assert(Number.isFinite(f.time)&&f.time>prev);prev=f.time;
  assert(Array.isArray(f.vertices)&&f.vertices.length===f.vertexCount);
  assert(f.vertices.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)));
  assert(digest(f)===hash,'topology mismatch');
  if(f.topologyHash!==undefined)assert(f.topologyHash===hash,'declared hash mismatch');
 }
 return {frames:frames.length,topologyHash:hash,actualU4Verified:false,dynamicHairVerified:false,practicalPass:false};
}
function selfTest(){
 const base={source:'U4',meshId:'synthetic-hair',vertexCount:4,triangles:[[0,1,2],[0,2,3]],vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]]};
 const frame=(time,extra={})=>({...base,time,...extra}),a=frame(0),b=frame(1,{vertices:[[0,0,0],[1,0,0],[1,1,.1],[0,1,0]]});
 const hash=digest(a);let passed=0;
 assert.equal(verify([a,b]).topologyHash,hash);passed++;
 assert.throws(()=>verify([a,frame(1,{triangles:[[0,2,1],[0,2,3]]})]));passed++;
 assert.throws(()=>verify([a,frame(1,{triangles:[[0,1,2],[0,3,2]]})]));passed++;
 assert.throws(()=>verify([a,frame(1,{topologyHash:'0'.repeat(64)})]));passed++;
 assert.throws(()=>verify([a,frame(0)]));passed++;
 assert.throws(()=>verify([a,frame(1,{vertices:[[0,0,0],[1,0,0],[NaN,0,0],[0,1,0]]})]));passed++;
 assert.throws(()=>digest({...base,triangles:[[0,1,4]]}));passed++;
 assert.throws(()=>digest({...base,triangles:[[0,1,1]]}));passed++;
 assert.notEqual(digest({...base,meshId:'different'}),hash);passed++;
 return {syntheticTestsPassed:passed,topologyHash:hash,actualU4Frames:0,practicalPass:false};
}
if(require.main===module)console.log(JSON.stringify(selfTest(),null,2));
module.exports={digest,verify,selfTest};
