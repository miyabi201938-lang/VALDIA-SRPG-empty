'use strict';
// v024 research-only rigid FK -> world-space capsule clearance adapter.
// All coordinates and radii are hypothetical rig units; no body geometry is inferred.
const {capsuleClearance}=require('./hair_capsule_clearance_v023');
const valid=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function transformPoint(p,pose){
 if(!valid(p)||!pose||!valid(pose.translation)||!Array.isArray(pose.rotation)||pose.rotation.length!==3||!pose.rotation.every(valid))throw Error('invalid transform');
 const R=pose.rotation;
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  const d=R[i].reduce((s,x,k)=>s+x*R[j][k],0);
  if(Math.abs(d-(i===j?1:0))>1e-5)throw Error('non-orthonormal rotation');
 }
 const det=R[0][0]*(R[1][1]*R[2][2]-R[1][2]*R[2][1])-R[0][1]*(R[1][0]*R[2][2]-R[1][2]*R[2][0])+R[0][2]*(R[1][0]*R[2][1]-R[1][1]*R[2][0]);
 if(Math.abs(det-1)>1e-5)throw Error('reflection or invalid rotation');
 return R.map((row,i)=>pose.translation[i]+row.reduce((s,x,k)=>s+x*p[k],0));
}
function worldCapsule(c,pose){
 if(!c||!Number.isFinite(c.radius)||c.radius<0)throw Error('invalid radius');
 return {a:transformPoint(c.a,pose),b:transformPoint(c.b,pose),radius:c.radius};
}
function scanClearance(hairSegments,obstacles,skullPose,bodyPoses){
 if(!Array.isArray(hairSegments)||!Array.isArray(obstacles)||!bodyPoses||typeof bodyPoses!=='object')throw Error('invalid inputs');
 const worldHair=hairSegments.map(h=>({id:h.id,...worldCapsule(h,skullPose)}));
 const worldObstacles=obstacles.map(o=>{
  if(!Object.prototype.hasOwnProperty.call(bodyPoses,o.parent))throw Error('missing body FK');
  return {id:o.id,...worldCapsule(o,bodyPoses[o.parent])};
 });
 const hits=[];
 for(const h of worldHair)for(const o of worldObstacles){
  const result=capsuleClearance(h,o);
  hits.push({hairId:h.id,obstacleId:o.id,clearance:result.clearance,collision:result.collision});
 }
 return {pairCount:hits.length,minClearance:hits.length?Math.min(...hits.map(h=>h.clearance)):null,hits};
}
module.exports={transformPoint,worldCapsule,scanClearance};
