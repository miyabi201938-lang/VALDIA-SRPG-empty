'use strict';
// Research-only: spatial rigidity audit for renderer.F.skull.apply.
// Probe coordinates are synthetic, dimensionless, NOT anatomical measurements.
const {sampleSkull}=require('./skull_fk_affinity_gate_v007');
const probes=[
 [0,0,0],[1,0,0],[0,1,0],[0,0,1],
 [-1,0,0],[0,-1,0],[0,0,-1],
 [1,1,0],[1,0,1],[0,1,1],[-1,-1,0],
 [0.37,-0.22,0.41],[-0.37,0.22,-0.41],
 [0.5,0.5,0.5],[-0.5,-0.5,-0.5],
 [0.17,0.63,-0.81]
];
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function auditSpatial(renderer,{tolerance=1e-6}={}){
 if(typeof tolerance!=='number'||!Number.isFinite(tolerance)||tolerance<=0)throw Error('invalid tolerance');
 const basis=sampleSkull(renderer,tolerance);
 const {origin,axes}=basis;
 let maxError=0,worst=-1;
 for(let k=0;k<probes.length;k++){
  const p=probes[k];
  const actual=renderer.F.skull.apply(p.slice());
  if(!Array.isArray(actual)||actual.length!==3||!actual.every(v=>typeof v==='number'&&Number.isFinite(v)))throw Error('nonfinite FK');
  const expected=origin.map((v,i)=>v+p.reduce((s,x,j)=>s+x*axes[j][i],0));
  const error=distance(actual,expected);
  if(error>maxError){maxError=error;worst=k;}
 }
 return {pass:maxError<=tolerance,maxError,worstProbe:worst,probeCount:probes.length,tolerance,source:'renderer.F.skull.apply',anatomicalMeasurement:false,visualValidation:false};
}
module.exports={auditSpatial,probes};
if(require.main===module){
 const assert=require('node:assert/strict');let n=0;
 const test=f=>{f();n++;};
 const make=fn=>({F:{skull:{apply:fn}}});
 const rigid=make(([x,y,z])=>[3-y,4+x,z-2]);
 test(()=>assert.equal(auditSpatial(rigid).pass,true));
 test(()=>assert.equal(auditSpatial(rigid).probeCount,16));
 test(()=>assert.equal(auditSpatial(make(([x,y,z])=>[x+0.2*x*y*(x-0.37),y,z])).pass,false));
 test(()=>assert.equal(auditSpatial(make(([x,y,z])=>[x,y,z+0.3*x*(x-1)*(x-0.37)])).pass,false));
 test(()=>assert.throws(()=>auditSpatial(make(([x,y,z])=>[2*x,y,z])),/nonrigid/));
 test(()=>assert.throws(()=>auditSpatial(make(([x,y,z])=>[-x,y,z])),/reflected/));
 test(()=>assert.throws(()=>auditSpatial(make(()=>[NaN,0,0])),/nonfinite/));
 test(()=>assert.throws(()=>auditSpatial(rigid,{tolerance:0}),/invalid tolerance/));
 console.log(JSON.stringify({stage:'v008',passed:n,total:8,scope:'synthetic FK only; renderer and visual validation outstanding'}));
}
