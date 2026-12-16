// Mira production-only rigid attachment v031. Technical coordinates; not approved art.
// A rigid item's every point uses one transform. No fabricated original pixels.
'use strict';
function rigidAttach(points, anchor, radians, translation=[0,0]) {
  if (!Array.isArray(points)||!Array.isArray(anchor)||anchor.length!==2||!Array.isArray(translation)||translation.length!==2||![...anchor,...translation,radians].every(Number.isFinite)) throw Error('invalid transform');
  const c=Math.cos(radians),s=Math.sin(radians);
  return points.map(p=>{
    if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('invalid point');
    const x=p[0]-anchor[0],y=p[1]-anchor[1];
    return [anchor[0]+translation[0]+c*x-s*y,anchor[1]+translation[1]+s*x+c*y];
  });
}
function attachSwordAndSheath({swordPoints,sheathPoints,handAnchor,pelvisAnchor,handAngle,pelvisAngle,handDelta=[0,0],pelvisDelta=[0,0]}) {
  return {sword:rigidAttach(swordPoints,handAnchor,handAngle,handDelta),
          sheath:rigidAttach(sheathPoints,pelvisAnchor,pelvisAngle,pelvisDelta),
          artApproved:false};
}
if(typeof module!=='undefined')module.exports={rigidAttach,attachSwordAndSheath};
if(typeof require!=='undefined'&&require.main===module){
 const assert=require('node:assert/strict');
 const eq=(a,b)=>Math.abs(a-b)<1e-9;
 const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const original=[[0,0],[0,10],[0,25]];
 const moved=rigidAttach(original,[0,0],Math.PI/3,[12,-5]);
 assert(eq(d(original[0],original[2]),d(moved[0],moved[2])));
 assert(eq(d(original[1],original[2]),d(moved[1],moved[2])));
 const out=attachSwordAndSheath({swordPoints:original,sheathPoints:original,handAnchor:[0,0],pelvisAnchor:[0,0],handAngle:Math.PI/2,pelvisAngle:0,handDelta:[10,0],pelvisDelta:[-10,0]});
 assert(eq(out.sword[2][0],-15));assert(eq(out.sheath[2][0],-10));assert.equal(out.artApproved,false);
 assert.throws(()=>rigidAttach([[NaN,0]],[0,0],0));
 console.log('v031 rigid attachment: 5 assertions PASS (synthetic coordinates only)');
}