'use strict';
const assert=require('node:assert/strict');
const {correctedPonytail}=require('./hair_corrected_route_v010');
const {createTailDynamics}=require('./hair_tail_dynamics_v016');
const model=correctedPonytail(),d=createTailDynamics(),baseline=JSON.stringify(model);
assert.equal(model.guides.length,48);
let peak=0;
for(let i=0;i<240;i++){
 const a=i<30?[400,0,0]:[0,0,0];
 const offset=d.step(1/120,a);peak=Math.max(peak,Math.hypot(...offset));
 const p=d.pose(model);
 for(let j=0;j<48;j++){
  const g=p.guides[j],original=model.guides[j];
  assert.deepEqual(g.root,original.root);assert.deepEqual(g.tieSlot,original.tieSlot);
  assert.deepEqual(g.scalpToTie,original.scalpToTie);
  assert.deepEqual(g.tail[0],g.tieSlot);
  assert(g.tail.every(v=>v.every(Number.isFinite)));
 }
}
const residual=Math.hypot(...d.state().offset);
assert(peak>0&&peak<=12+1e-9);
assert(residual<peak);
assert.equal(JSON.stringify(model),baseline);
assert.throws(()=>d.step(-1));assert.throws(()=>d.step(1,[0,0,0]));
assert.throws(()=>createTailDynamics({frequency:0}));
d.reset();assert.deepEqual(d.state().offset,[0,0,0]);
console.log(JSON.stringify({status:'PASS',guides:48,steps:240,peak,residual,modelUnchanged:true}));
