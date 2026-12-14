'use strict';
// v020: real-module regression. Run: node test_tail_length_integration_v020.js
// Research only; no formal art, palette or renderer changes.
const assert=require('node:assert/strict');
const {correctedPonytail}=require('./hair_corrected_route_v010');
const {createTailDynamics}=require('./hair_tail_dynamics_v016');
const {preserveTailLengths}=require('./hair_tail_length_v019');
const dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
const base=correctedPonytail();
assert.equal(base.guides.length,48);
const dyn=createTailDynamics();
let maxLengthError=0,maxTipMotion=0,changedFrames=0,segments=0;
for(let frame=0;frame<360;frame++){
 const t=frame/120;
 dyn.step(1/120,[110*Math.sin(t*7),25*Math.cos(t*4),60*Math.sin(t*3)]);
 const pose=dyn.pose(base);
 assert.equal(pose.guides.length,base.guides.length);
 let frameChanged=false;
 for(let g=0;g<48;g++){
  const reference=base.guides[g],deformed=pose.guides[g];
  assert.equal(deformed.id,reference.id);
  assert.deepEqual(deformed.root,reference.root);
  assert.deepEqual(deformed.tieSlot,reference.tieSlot);
  assert.deepEqual(deformed.scalpToTie,reference.scalpToTie);
  const projected=preserveTailLengths(reference.tail,pose.offset);
  assert.deepEqual(projected[0],reference.tail[0]);
  for(let j=1;j<projected.length;j++){
   const error=Math.abs(dist(projected[j],projected[j-1])-dist(reference.tail[j],reference.tail[j-1]));
   assert(Number.isFinite(error));
   maxLengthError=Math.max(maxLengthError,error);segments++;
  }
  const motion=dist(projected.at(-1),reference.tail.at(-1));
  maxTipMotion=Math.max(maxTipMotion,motion);
  if(motion>1e-6)frameChanged=true;
 }
 if(frameChanged)changedFrames++;
}
assert(maxLengthError<1e-8,'segment lengths must remain invariant');
assert(changedFrames>0,'dynamics must cause nonzero motion');
dyn.reset();
assert.deepEqual(dyn.state().offset,[0,0,0]);
console.log(JSON.stringify({status:'PASS',frames:360,guides:48,segments,maxLengthError,maxTipMotion,changedFrames,realModules:true,realFK:false,visual:false,collision:false}));
