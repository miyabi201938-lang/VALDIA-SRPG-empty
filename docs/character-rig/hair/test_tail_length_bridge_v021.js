'use strict';
const assert=require('node:assert/strict');
const {correctedPonytail}=require('./hair_corrected_route_v010');
const {createTailDynamics}=require('./hair_tail_dynamics_v016');
const {projectDynamicsPose}=require('./hair_tail_length_bridge_v021');
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const base=correctedPonytail(),dyn=createTailDynamics();
let maxLengthError=0,maxTipMotion=0,changedFrames=0;
assert.equal(base.guides.length,48);
for(let frame=0;frame<360;frame++){
 const t=frame/120;
 dyn.step(1/120,[110*Math.sin(t*7),25*Math.cos(t*4),60*Math.sin(t*3)]);
 const result=projectDynamicsPose(base,dyn.pose(base));
 let moved=false;
 for(let i=0;i<48;i++){
  const g=base.guides[i],d=result.guides[i];
  assert.deepEqual(d.root,g.root);
  assert.deepEqual(d.tieSlot,g.tieSlot);
  assert.deepEqual(d.scalpToTie,g.scalpToTie);
  assert.deepEqual(d.tail[0],g.tail[0]);
  for(let j=1;j<g.tail.length;j++){
   const error=Math.abs(distance(d.tail[j],d.tail[j-1])-distance(g.tail[j],g.tail[j-1]));
   assert(Number.isFinite(error));maxLengthError=Math.max(maxLengthError,error);
  }
  const motion=distance(d.tail.at(-1),g.tail.at(-1));
  assert(Number.isFinite(motion));maxTipMotion=Math.max(maxTipMotion,motion);
  if(motion>1e-6)moved=true;
 }
 if(moved)changedFrames++;
}
assert(maxLengthError<1e-8);
assert(changedFrames>0);
dyn.reset();assert.deepEqual(dyn.state().offset,[0,0,0]);
assert.throws(()=>projectDynamicsPose(base,{offset:[0,0,0],guides:[]}));
console.log(JSON.stringify({status:'PASS',frames:360,guides:48,maxLengthError,maxTipMotion,changedFrames,realModules:true,realFK:false,visual:false,collision:false}));
