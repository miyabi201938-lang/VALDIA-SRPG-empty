'use strict';
// Research-only: metadata completeness is not evidence of actual renderer capture.
function validateCaptureProvenance(a,b){
  for(const [i,f] of [a,b].entries()){
    if(!f || f.origin!=='u4-runtime' || typeof f.sourceRevision!=='string' || !/^[a-f0-9]{40}$/.test(f.sourceRevision)) throw Error('unverified origin/revision '+i);
    if(typeof f.captureId!=='string' || !f.captureId.trim() || !Number.isFinite(f.time)) throw Error('invalid capture identity/time');
    if(f.synthetic!==false || f.measuredAnatomy===true) throw Error('synthetic or ungrounded measurement');
    if(!Array.isArray(f.headToWorld) || f.headToWorld.length!==16 || !f.headToWorld.every(Number.isFinite)) throw Error('missing finite head transform');
    if(!Array.isArray(f.triangles) || f.triangles.length===0) throw Error('no captured triangles');
  }
  if(a.sourceRevision!==b.sourceRevision) throw Error('source revision mismatch');
  if(a.captureId===b.captureId || a.time>=b.time) throw Error('non-distinct or unordered captures');
  return {metadataContractPassed:true,actualRendererVerified:false,persistentIdentityVerified:false,practicalPass:false};
}
module.exports={validateCaptureProvenance};
if(require.main===module){
 const assert=require('node:assert/strict');
 const f={origin:'u4-runtime',sourceRevision:'a'.repeat(40),captureId:'frame0',time:0,synthetic:false,measuredAnatomy:false,headToWorld:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],triangles:[{v:[[0,0,0],[1,0,0],[0,1,0]],vertexIds:['a','b','c']}]};
 const g={...f,captureId:'frame1',time:1};
 let passed=0;
 assert.equal(validateCaptureProvenance(f,g).practicalPass,false);passed++;
 const reject=(x,y)=>{assert.throws(()=>validateCaptureProvenance(x,y));passed++};
 reject({...f,origin:'synthetic'},g);
 reject({...f,sourceRevision:'bad'},g);
 reject({...f,synthetic:true},g);
 reject({...f,headToWorld:[1]},g);
 reject(f,{...g,sourceRevision:'b'.repeat(40)});
 reject(f,{...g,captureId:'frame0'});
 reject(f,{...g,time:0});
 reject({...f,triangles:[]},g);
 console.log(JSON.stringify({syntheticCasesPassed:passed,realU4Frames:0,practicalPass:false}));
}
