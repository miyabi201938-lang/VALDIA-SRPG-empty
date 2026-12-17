'use strict';
// Research-only. Column-major 4x4, affine, right-handed rigid transform.
function validateHeadMatrix(m, tolerance=1e-5) {
  if (!Array.isArray(m) || m.length!==16 || !m.every(Number.isFinite)) throw Error('invalid matrix');
  if (![m[3],m[7],m[11],m[15]-1].every(x=>Math.abs(x)<=tolerance)) throw Error('non-affine matrix');
  const c=[0,1,2].map(i=>[m[i*4],m[i*4+1],m[i*4+2]]);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) if(Math.abs(dot(c[i],c[j])-(i===j?1:0))>tolerance) throw Error('scale/shear/nonorthogonal');
  const cross=[c[0][1]*c[1][2]-c[0][2]*c[1][1],c[0][2]*c[1][0]-c[0][0]*c[1][2],c[0][0]*c[1][1]-c[0][1]*c[1][0]];
  const det=dot(cross,c[2]);
  if(Math.abs(det-1)>tolerance) throw Error('reflection/handedness');
  return {matrixContractPassed:true,actualSkullFKVerified:false,practicalPass:false};
}
module.exports={validateHeadMatrix};
if(require.main===module){
 const assert=require('node:assert/strict');
 const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 let passed=0;
 assert.equal(validateHeadMatrix(I).practicalPass,false);passed++;
 assert.equal(validateHeadMatrix([...I.slice(0,12),2,3,4,1]).matrixContractPassed,true);passed++;
 const reject=m=>{assert.throws(()=>validateHeadMatrix(m));passed++};
 reject(I.slice(0,15));reject([...I.slice(0,15),NaN]);
 reject(I.map((x,i)=>i===3?0.1:x));
 reject(I.map((x,i)=>i===0?2:x));
 reject(I.map((x,i)=>i===4?0.2:x));
 reject(I.map((x,i)=>i===0?-1:x));
 reject(I.map((x,i)=>i===15?0:x));
 console.log(JSON.stringify({syntheticCasesPassed:passed,realU4Frames:0,practicalPass:false}));
}
