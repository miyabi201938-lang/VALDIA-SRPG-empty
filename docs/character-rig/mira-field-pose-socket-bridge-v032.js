// Mira production v032: sword/sheath pose socket adapter (synthetic geometry only).
// v029 pelvis FK audit supplies pelvisDelta/angle. Hand socket must be supplied by actual rig.
'use strict';
function transform(points, pivot, angle, delta) {
  if (!Array.isArray(points)||!Array.isArray(pivot)||pivot.length!==2||!Array.isArray(delta)||delta.length!==2||![...pivot,...delta,angle].every(Number.isFinite)) throw Error('invalid pose');
  const c=Math.cos(angle),s=Math.sin(angle);
  return points.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('invalid geometry');const x=p[0]-pivot[0],y=p[1]-pivot[1];return [pivot[0]+delta[0]+c*x-s*y,pivot[1]+delta[1]+s*x+c*y];});
}
function connectPose({swordPoints,sheathPoints,hand,pelvis}) {
  if(!hand||!pelvis)throw Error('both real rig sockets required');
  return {sword:transform(swordPoints,hand.pivot,hand.angle,hand.delta),
    sheath:transform(sheathPoints,pelvis.pivot,pelvis.angle,pelvis.delta),
    artApproved:false,sourcePixelsVerified:false};
}
if(typeof module!=='undefined')module.exports={transform,connectPose};
if(typeof require!=='undefined'&&require.main===module){
 const a=require('node:assert/strict');
 const p=[[0,0],[0,10],[0,25]];
 const dist=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1]);
 const poses=[['stand',0,0],['ready',0,2.2737367544323206e-13],['walk',0.022129915829487694,2.2737367544323206e-13],['run',-0.015087994379575878,0]];
 for(const [name,angle,dy] of poses){
  const out=connectPose({swordPoints:p,sheathPoints:p,hand:{pivot:[0,0],angle:0,delta:[10,0]},pelvis:{pivot:[0,0],angle,delta:[0,dy]}});
  a.ok(Math.abs(dist(out.sheath[0],out.sheath[2])-25)<1e-9,name);
  a.deepEqual(out.sword,[[10,0],[10,10],[10,25]]);
  a.equal(out.artApproved,false);
 }
 a.throws(()=>connectPose({swordPoints:p,sheathPoints:p,pelvis:{pivot:[0,0],angle:0,delta:[0,0]}}));
 console.log('v032: 4 pose rigid sheath and sword isolation PASS; hand socket synthetic');
}
