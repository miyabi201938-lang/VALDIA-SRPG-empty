'use strict';
// v018: real-module integration harness. Synthetic FK motion, not measured anatomy.
const assert=require('node:assert/strict');
const {createKnotAcceleration}=require('./hair_fk_accel_v017');
const {createTailDynamics}=require('./hair_tail_dynamics_v016');
const {correctedPonytail}=require('./hair_corrected_route_v010');
const dt=1/120, I=[[1,0,0],[0,1,0],[0,0,1]];
const acc=createKnotAcceleration(), tail=createTailDynamics();
const base=correctedPonytail();
assert.equal(base.guides.length,48);
let maxOffset=0,nonzero=0,maxTieError=0,maxRootError=0;
for(let frame=0;frame<360;frame++){
 const t=frame*dt;
 // Controlled translation of a hypothetical skull knot; no real FK captured.
 const pos=[4*Math.sin(2*Math.PI*1.2*t),0,0];
 const a=acc.sample(pos,I,dt);
 const offset=tail.step(dt,a);
 assert(offset.every(Number.isFinite));
 maxOffset=Math.max(maxOffset,Math.hypot(...offset));
 if(Math.hypot(...offset)>1e-7)nonzero++;
 const posed=tail.pose(base);
 assert.equal(posed.guides.length,48);
 for(let k=0;k<48;k++){
  const before=base.guides[k],after=posed.guides[k];
  for(let axis=0;axis<3;axis++){
   maxTieError=Math.max(maxTieError,Math.abs(before.tieSlot[axis]-after.tieSlot[axis]));
   maxRootError=Math.max(maxRootError,Math.abs(before.root[axis]-after.root[axis]));
  }
  assert(after.tail.flat().every(Number.isFinite));
  assert.deepEqual(after.scalpToTie,before.scalpToTie);
 }
}
assert(nonzero>0,'motion response absent');
assert(maxOffset<=12+1e-9,'offset exceeds configured cap');
assert(maxTieError<1e-10&&maxRootError<1e-10,'fixed attachment drift');
acc.reset();tail.reset();
assert.deepEqual(tail.state().offset,[0,0,0]);
console.log(JSON.stringify({status:'PASS',kind:'synthetic-FK real-module integration',frames:360,guides:48,maxOffset,maxTieError,maxRootError,nonzeroFrames:nonzero,parameters:'hypothetical',visualCheck:false,collisionCheck:false}));
