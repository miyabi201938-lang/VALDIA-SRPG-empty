'use strict';
// Research-only: additional independent affine probes; does not certify actual U4.
const assert = require('node:assert/strict');
const {sampleApplyMatrix} = require('./u4_frame_apply_matrix_adapter_v064.js');
const {validateHeadMatrix} = require('./u4_head_matrix_integrity_gate_v063.js');
const PROBES = [[-1,0,0],[0,-1,0],[0,0,-1],[.5,.25,.125],[-.75,.375,-.25],[2,-1,.5]];
function transform(m,p){return [0,1,2].map(i=>m[12+i]+m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]);}
function inspect(frame,tolerance=1e-7){
  const matrix=sampleApplyMatrix(frame,tolerance);
  validateHeadMatrix(matrix);
  for(const p of PROBES){const actual=frame.apply(p), expected=transform(matrix,p);
    if(!Array.isArray(actual)||actual.length!==3||!actual.every(Number.isFinite)||actual.some((x,i)=>Math.abs(x-expected[i])>tolerance)) throw Error('non-affine off-axis probe');
  }
  return {matrix,syntheticProbeCount:PROBES.length,realU4Frames:0,practicalPass:false};
}
function run(){let passed=0;
  const good=[p=>p.slice(),p=>[-p[1]+2,p[0]-3,p[2]+4]];
  for(const apply of good){assert.equal(inspect({apply}).practicalPass,false);passed++;}
  const bad=[p=>[p[0]+.1*p[0]*(p[0]-1)*(p[0]-.25),p[1],p[2]],p=>[p[0],p[1]+.01*p[1]*(p[1]-1)*(p[1]-.5),p[2]]];
  for(const apply of bad){assert.throws(()=>inspect({apply}));passed++;}
  assert.throws(()=>inspect({apply:p=>[p[0]*2,p[1],p[2]]}));passed++;
  return {syntheticCasesPassed:passed,realU4Frames:0,actualSkullFKVerified:false,faceHairMeshesCaptured:0,practicalPass:false};
}
if(require.main===module) console.log(JSON.stringify(run()));
module.exports={inspect,run};
