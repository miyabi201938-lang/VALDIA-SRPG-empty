'use strict';
// Research only. Samples an affine frame's apply() using origin and basis.
// Column-major 4x4 output; not proof of FK correctness or source provenance.
function sampleApplyMatrix(frame, eps=1e-7) {
  if (!frame || typeof frame.apply !== 'function') throw Error('missing apply');
  const at = p => { const v=frame.apply(p); if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite)) throw Error('nonfinite frame sample'); return v; };
  const o=at([0,0,0]), axes=[[1,0,0],[0,1,0],[0,0,1]].map(at);
  const col=axes.map(a=>a.map((v,i)=>v-o[i]));
  const mid=at([.25,.5,.75]);
  const predicted=o.map((v,i)=>v+.25*col[0][i]+.5*col[1][i]+.75*col[2][i]);
  if(mid.some((v,i)=>Math.abs(v-predicted[i])>eps)) throw Error('non-affine apply');
  return [...col[0],0,...col[1],0,...col[2],0,...o,1];
}
module.exports={sampleApplyMatrix};
if(require.main===module){
 const assert=require('node:assert/strict'); let passed=0;
 const frame=apply=>({apply});
 const identity=sampleApplyMatrix(frame(p=>p.slice()));
 assert.deepEqual(identity,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);passed++;
 assert.deepEqual(sampleApplyMatrix(frame(p=>[p[0]+2,p[1]-3,p[2]+4])).slice(12,15),[2,-3,4]);passed++;
 const reject=fn=>{assert.throws(fn);passed++};
 reject(()=>sampleApplyMatrix({}));
 reject(()=>sampleApplyMatrix(frame(()=>[NaN,0,0])));
 reject(()=>sampleApplyMatrix(frame(p=>[p[0]*p[0],p[1],p[2]])));
 reject(()=>sampleApplyMatrix(frame(()=>[0,0])));
 console.log(JSON.stringify({syntheticCasesPassed:passed,realU4Frames:0,actualSkullFKVerified:false,practicalPass:false}));
}
