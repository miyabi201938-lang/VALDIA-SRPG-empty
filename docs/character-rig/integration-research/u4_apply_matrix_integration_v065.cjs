'use strict';
// Research-only: tests v064 -> v063 contract on synthetic frames. Never approves real FK.
const assert=require('node:assert/strict');
const {sampleApplyMatrix}=require('./u4_frame_apply_matrix_adapter_v064.js');
const {validateHeadMatrix}=require('./u4_head_matrix_integrity_gate_v063.js');
function inspectFrame(frame){const matrix=sampleApplyMatrix(frame);return {matrix,validation:validateHeadMatrix(matrix),realU4Frames:0,practicalPass:false};}
function run(){let passed=0;const ok=(apply,expected)=>{const r=inspectFrame({apply});assert.deepEqual(r.matrix,expected);assert.equal(r.validation.practicalPass,false);passed++;};const fail=apply=>{assert.throws(()=>inspectFrame({apply}));passed++;};
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
ok(p=>p.slice(),I);
ok(p=>[p[0]+3,p[1]-2,p[2]+5],[...I.slice(0,12),3,-2,5,1]);
ok(p=>[-p[1]+1,p[0]+2,p[2]-3],[0,1,0,0,-1,0,0,0,0,0,1,0,1,2,-3,1]);
fail(p=>[2*p[0],p[1],p[2]]); // scaling
fail(p=>[-p[0],p[1],p[2]]); // reflection
fail(p=>[p[0]+0.2*p[1],p[1],p[2]]); // shear
fail(p=>[p[0]**2,p[1],p[2]]); // non-affine
fail(()=>[NaN,0,0]);
return {syntheticCasesPassed:passed,realU4Frames:0,actualSkullFKVerified:false,faceHairMeshesCaptured:0,practicalPass:false};}
if(require.main===module)console.log(JSON.stringify(run()));
module.exports={inspectFrame,run};
