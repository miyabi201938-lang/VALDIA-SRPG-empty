'use strict';
// Research-only regression of saved v017 + v018 dependencies. Fixture is NOT real U4.
// Run: node docs/character-rig/integration-research/u4_fk_bridge_dependency_regression_v019.js
const assert=require('node:assert/strict');
const {captureFromU4}=require('./u4_fk_live_bridge_v018.js');
const I=[[1,0,0],[0,1,0],[0,0,1]];
const body={N:{skull:{}},headCenter:[0,0,0],bodyRadius:1,sampleFK:(t,mode)=>({F:{skull:{apply:p=>[p[0]+t,p[1],p[2]]}}})};
const adapter=({frames})=>({origin:frames.skull.apply([0,0,0]),axes:I});
const cases=[
 ['five ordered snapshots',()=>{const r=captureFromU4(body,adapter,{rendererCommit:'fixture-only'});assert.deepEqual(r.frames.map(f=>f.t),[0,.25,.5,.75,1]);}],
 ['motion propagated',()=>{const r=captureFromU4(body,adapter,{rendererCommit:'fixture-only'});assert.equal(r.frames[3].origin[0],.75);}],
 ['missing commit rejected',()=>assert.throws(()=>captureFromU4(body,adapter,{}),/commit/)],
 ['nonmonotonic phases rejected',()=>assert.throws(()=>captureFromU4(body,adapter,{rendererCommit:'fixture-only',phases:[0,0]}),/times/)],
 ['nonfinite frame rejected',()=>assert.throws(()=>captureFromU4(body,()=>({origin:[NaN,0,0],axes:I}),{rendererCommit:'fixture-only'}),/sampled/)],
 ['defensive copy',()=>{const r=captureFromU4(body,adapter,{rendererCommit:'fixture-only'});I[0][0]=8;assert.equal(r.frames[0].axes[0][0],1);I[0][0]=1;}],
 ['provenance remains unverified',()=>{const r=captureFromU4(body,adapter,{rendererCommit:'fixture-only'});assert.equal(r.evidence.captureAuthenticity,'UNVERIFIED');assert.equal(r.evidence.practicalPass,false);}],
];
let passed=0;for(const [name,fn] of cases){try{fn();passed++;console.log('PASS '+name)}catch(e){console.error('FAIL '+name+': '+e.message);process.exitCode=1;}}
console.log(JSON.stringify({stage:'v019',passed,total:cases.length,fixture:'synthetic injected U4',realU4Frames:0,practicalPass:false}));
